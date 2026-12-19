import 'reflect-metadata';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BadRequestException } from '@nestjs/common';
import type { Request } from 'express';
import { expect, it } from 'vitest';
import { CareerController, CareerService } from '../apps/api/src/career';
import { BossInboxService } from '../apps/api/src/boss-inbox';
import { sqliteClient } from '../packages/database/src/sqlite';
import { apiConfig } from './fixtures';
import { migrateSqlite } from '../packages/database/src/migrate';
import { careerJdCorpusResponseSchema } from '../packages/contracts/src/career-insights';
import type { BossConversation } from '../packages/contracts/src/boss-inbox';
import { assessment, fixtureTime, hash, matchFixture, postingFixture } from './fixtures/career-radar';

it('reads deduplicated saved JD with inbox enrichment and deletion propagation while paused', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'jd-corpus-'));
  const DATABASE_URL = `file:${directory}/app.sqlite`;
  await migrateSqlite(DATABASE_URL, 'app');
  const service = new CareerService({ ...apiConfig(), DATABASE_URL, REDIS_URL: '', CAREER_LOCAL_DATA_DIR: directory, BOSS_AUTOMATION: 'paused' });
  const inbox = new BossInboxService({ DATABASE_URL, BOSS_AUTOMATION: 'paused' });
  const owner = crypto.randomUUID();
  const other = crypto.randomUUID();
  const policy = { roleTargets: ['fullstack'], cities: ['广州'], salaryUpperMinCnyMonthly: 18000, preferAiApplication: true, companyBlacklistKeywords: [] };
  async function task(identity: string) {
    return (await service.store.createTask(identity, { id: crypto.randomUUID(), requestId: crypto.randomUUID(), requestHash: hash, resume: null, model: null, policy })).id;
  }
  async function save(identity: string, taskId: string, item: ReturnType<typeof postingFixture>) {
    const postingId = await service.store.upsertPosting(identity, item.observed);
    await service.store.upsertTaskPosting(identity, { id: crypto.randomUUID(), taskId, postingId, observed: item.observed,
      snapshotHash: hash, disposition: item.decision.disposition, decision: item.decision,
      match: item.match, greeting: null, existingRevision: null });
    return (await service.store.taskPostingByTaskAndPosting(taskId, postingId))!.id;
  }
  function conversation(postingId: string, jdText: string | null): BossConversation {
    return { accountKey: 'synthetic', conversationKey: postingId, postingId, company: '合成会话公司', title: '会话工程师',
      sourceUrl: 'https://www.zhipin.com/web/geek/chat', postingUrl: null, exchangeEvidence: '已交换简历', observedAt: fixtureTime,
      scope: 'visible_window', jdText, messages: [{ sourceId: null, direction: 'self', text: 'PRIVATE_CHAT_TEXT', timeLabel: null }] };
  }
  try {
    const first = await task(owner);
    const second = await task(owner);
    const stranger = await task(other);
    const original = postingFixture(1, { title: '较早且有 JD', reasons: ['already_contacted'], disposition: 'needs_review',
      match: matchFixture([assessment('supported', 'PRIVATE_MODEL_TEXT', 'required')]) });
    await save(owner, first, original);
    await save(owner, second, postingFixture(1, { title: '较新但纯空白 JD', jd: '\u2003\n\t\u00a0\u3000' }));
    await save(owner, second, postingFixture(2, { jd: '' }));
    const olderWithJd = postingFixture(6, { title: '较早版本被编辑过', jd: '较早版本有效 JD：熟悉 PostgreSQL 和 Docker。' });
    const olderTpId = await save(owner, first, olderWithJd);
    await new Promise(resolve => setTimeout(resolve, 10));
    const newerWithJd = postingFixture(6, { title: '最新采集版本', jd: '最新采集有效 JD：熟悉 Rust 和 Kubernetes。' });
    await save(owner, second, newerWithJd);
    await service.store.updateTaskPosting(owner, olderTpId, 0, { greeting: { text: '修改招呼语不应覆盖最新采集顺序。', factualClaims: [], uncertainties: [], modelAttribution: { kind: 'manual', connectionId: null, model: '手动确认' } } });
    await service.store.setTaskState(first, { phase: 'review' });
    const reinspectWorkId = crypto.randomUUID();
    await service.store.enqueueWork({ id: reinspectWorkId, owner, kind: 'session', taskId: first, requestHash: `reinspect:${olderTpId}`, payload: { action: 'check' } });
    const claimed = await service.store.claimWork(['session'], 120, 'enabled');
    if (!claimed) throw new Error('Missing reinspect work');
    await new Promise(resolve => setTimeout(resolve, 10));
    const reinspectedFixture = postingFixture(7, { title: '旧任务重读前版本', jd: '重读前有效 JD：熟悉 Java。' });
    const reinspectOldTpId = await save(owner, first, reinspectedFixture);
    await new Promise(resolve => setTimeout(resolve, 10));
    const midCrawlFixture = postingFixture(7, { title: '中间采集版本', jd: '中间采集有效 JD：熟悉 Go。' });
    await save(owner, second, midCrawlFixture);
    await new Promise(resolve => setTimeout(resolve, 10));
    const reinspectedObserved = { ...reinspectedFixture.observed, title: '旧任务重读后最新观察', jdText: '重读后有效 JD：熟悉 TypeScript 和 NestJS。' };
    await service.store.replacePreviewObservation(owner, {
      workId: claimed.id, leaseGeneration: claimed.lease_generation, taskId: first, postingId: reinspectOldTpId,
      expectedRevision: 0, observed: reinspectedObserved, decision: reinspectedFixture.decision,
    });
    await save(other, stranger, postingFixture(1, { title: '另一身份私有岗位' }));
    await inbox.store.save(owner, conversation('fixture-1', '这是来自会话快照的合成岗位描述原文，需要编写自动化测试。'));
    const manual = await inbox.store.save(owner, conversation('fixture-2', null));
    const manualJd = '这是手动补充的合成岗位描述，需要开发并维护可观测性。';
    await inbox.store.updateJd(owner, manual!.id, manual!.revision, manualJd);
    const standalone = await inbox.store.save(owner, conversation('fixture-3', '这是独立会话的合成岗位描述，需要维护前端组件库。'));
    const uncontacted = postingFixture(5, { title: '已有 JD 但未在任务标记联系' });
    await save(owner, second, uncontacted);
    const matchedInbox = await inbox.store.save(owner, conversation('fixture-5', '这是已交换会话记录里的 JD，不应覆盖已有 crawled JD，但应标为已联系。'));
    await inbox.store.save(other, conversation('fixture-4', null));

    const corpus = careerJdCorpusResponseSchema.parse(await service.jdCorpus(owner));
    expect(corpus.stats).toMatchObject({ totalUniquePostings: 6, returnedPostings: 6, crawlTaskCount: 2, crawlPostingCount: 5, inboxPostingCount: 1, withJdCount: 6, truncated: false });
    expect(corpus.items.find(item => item.sitePostingId === 'fixture-1')).toMatchObject({ title: original.observed.title, taskId: first, taskCount: 2,
      jdText: original.observed.jdText, jdOrigin: 'crawled', disposition: 'eligible', contacted: true });
    expect(corpus.items.find(item => item.sitePostingId === 'fixture-6')).toMatchObject({ title: newerWithJd.observed.title, taskId: second, taskCount: 2,
      jdText: newerWithJd.observed.jdText, jdOrigin: 'crawled' });
    expect(corpus.items.find(item => item.sitePostingId === 'fixture-7')).toMatchObject({ title: reinspectedObserved.title, taskId: first, taskCount: 2,
      jdText: reinspectedObserved.jdText, jdOrigin: 'crawled' });
    expect(corpus.items.find(item => item.sitePostingId === 'fixture-2')).toMatchObject({ source: 'crawl_task', jdOrigin: 'inbox_manual', jdText: manualJd, contacted: true, conversationId: manual!.id });
    expect(corpus.items.find(item => item.sitePostingId === 'fixture-3')).toMatchObject({ source: 'boss_inbox', taskId: null, jdOrigin: 'inbox_snapshot' });
    expect(corpus.items.find(item => item.sitePostingId === 'fixture-5')).toMatchObject({
      source: 'crawl_task', jdOrigin: 'crawled', jdText: uncontacted.observed.jdText, contacted: true, conversationId: matchedInbox!.id,
      inboxJd: {
        conversationId: matchedInbox!.id,
        title: '会话工程师',
        company: '合成会话公司',
        jdText: '这是已交换会话记录里的 JD，不应覆盖已有 crawled JD，但应标为已联系。',
        jdOrigin: 'inbox_snapshot',
        observedAt: fixtureTime,
      },
    });
    expect(JSON.stringify(corpus)).not.toMatch(/PRIVATE_CHAT_TEXT|PRIVATE_MODEL_TEXT|aiAssessments|resumeSources|rationale|greeting/);
    expect((await service.jdCorpus(other)).items.map(item => item.sitePostingId).sort()).toEqual(['fixture-1', 'fixture-4']);
    expect((await service.jdCorpus(crypto.randomUUID())).items).toEqual([]);
    expect((await service.store.listOwnerJdCorpus(owner, 1)).stats).toMatchObject({ totalUniquePostings: 6, returnedPostings: 1, truncated: true, crawlTaskCount: 2, crawlPostingCount: 1 });

    await service.store.deleteTask(owner, first);
    expect((await service.jdCorpus(owner)).items.find(item => item.sitePostingId === 'fixture-1')).toMatchObject({ taskId: second, taskCount: 1, jdOrigin: 'inbox_snapshot' });
    expect((await service.jdCorpus(owner)).items.find(item => item.sitePostingId === 'fixture-7')).toMatchObject({ taskId: second, taskCount: 1, title: midCrawlFixture.observed.title });
    await inbox.remove(owner, standalone!.id, standalone!.revision);
    expect((await service.jdCorpus(owner)).items.map(item => item.sitePostingId).sort()).toEqual(['fixture-1', 'fixture-2', 'fixture-5', 'fixture-6', 'fixture-7']);
  } finally {
    await Promise.all([service.close(), inbox.onModuleDestroy()]);
    await rm(directory, { recursive: true, force: true });
  }
});

it('ignores Unicode-whitespace inbox snapshots and keeps winning JD provenance aligned', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'jd-corpus-inbox-edge-'));
  const DATABASE_URL = `file:${directory}/app.sqlite`;
  await migrateSqlite(DATABASE_URL, 'app');
  const service = new CareerService({ ...apiConfig(), DATABASE_URL, REDIS_URL: '', CAREER_LOCAL_DATA_DIR: directory, BOSS_AUTOMATION: 'paused' });
  const inbox = new BossInboxService({ DATABASE_URL, BOSS_AUTOMATION: 'paused' });
  const owner = crypto.randomUUID();
  const makeConv = (postingId: string, jdText: string | null, overrides: Partial<BossConversation> = {}): BossConversation => ({
    accountKey: 'synthetic', conversationKey: postingId, postingId, company: '合成会话公司', title: '会话工程师',
    sourceUrl: 'https://www.zhipin.com/web/geek/chat', postingUrl: null, exchangeEvidence: '已交换简历', observedAt: fixtureTime,
    scope: 'visible_window', jdText, messages: [{ sourceId: null, direction: 'self', text: 'PRIVATE_CHAT_TEXT', timeLabel: null }],
    ...overrides,
  });
  try {
    const manualWithBlankSnapshot = await inbox.store.save(owner, makeConv('fixture-ws-manual', '\u2003'.repeat(20)));
    const manualText = '这是手动补充 JD，不能被 20 个全角空白快照遮蔽。';
    await inbox.store.updateJd(owner, manualWithBlankSnapshot!.id, manualWithBlankSnapshot!.revision, manualText);
    await inbox.store.save(owner, makeConv('fixture-ws-empty', '\u2003'.repeat(20)));

    const olderWithJd = await inbox.store.save(owner, makeConv('fixture-dup-inbox', '较早会话的有效 JD：熟悉 TypeScript 与 React。', {
      conversationKey: 'conv-older', observedAt: '2026-12-01T08:00:00.000Z',
    }));
    await new Promise(resolve => setTimeout(resolve, 10));
    await inbox.store.save(owner, makeConv('fixture-dup-inbox', '\u2003'.repeat(20), {
      conversationKey: 'conv-newer-blank', observedAt: '2026-12-02T08:00:00.000Z',
    }));

    const taskId = (await service.store.createTask(owner, {
      id: crypto.randomUUID(), requestId: crypto.randomUUID(), requestHash: hash, resume: null, model: null,
      policy: { roleTargets: ['fullstack'], cities: ['广州'], salaryUpperMinCnyMonthly: 18000, preferAiApplication: true, companyBlacklistKeywords: [] },
    })).id;
    const crawlBlank = postingFixture(9, { title: '缺 JD 采集岗位', jd: '' });
    const postingId = await service.store.upsertPosting(owner, crawlBlank.observed);
    await service.store.upsertTaskPosting(owner, {
      id: crypto.randomUUID(), taskId, postingId, observed: crawlBlank.observed, snapshotHash: hash,
      disposition: crawlBlank.decision.disposition, decision: crawlBlank.decision, match: crawlBlank.match, greeting: null, existingRevision: null,
    });
    const olderForCrawl = await inbox.store.save(owner, makeConv('fixture-9', '较早会话补充了缺少 JD 的采集岗位：熟悉 Vue 与 CSS。', {
      conversationKey: 'crawl-conv-older', observedAt: '2026-12-01T09:00:00.000Z',
    }));
    await new Promise(resolve => setTimeout(resolve, 10));
    await inbox.store.save(owner, makeConv('fixture-9', null, {
      conversationKey: 'crawl-conv-newer-empty', observedAt: '2026-12-02T09:00:00.000Z',
    }));

    const corpus = careerJdCorpusResponseSchema.parse(await service.jdCorpus(owner));
    expect(corpus.stats).toMatchObject({ totalUniquePostings: 4, returnedPostings: 4, withJdCount: 3 });
    expect(corpus.items.find(item => item.sitePostingId === 'fixture-ws-manual')).toMatchObject({
      jdOrigin: 'inbox_manual', jdText: manualText, conversationId: manualWithBlankSnapshot!.id,
      inboxJd: { conversationId: manualWithBlankSnapshot!.id, title: '会话工程师', company: '合成会话公司', jdText: manualText, jdOrigin: 'inbox_manual', observedAt: fixtureTime },
    });
    expect(corpus.items.find(item => item.sitePostingId === 'fixture-ws-empty')).toMatchObject({
      jdOrigin: 'missing', jdText: '',
      inboxJd: { title: '会话工程师', company: '合成会话公司', jdText: '', jdOrigin: 'missing', observedAt: fixtureTime },
    });
    expect(corpus.items.find(item => item.sitePostingId === 'fixture-dup-inbox')).toMatchObject({
      id: `inbox:${olderWithJd!.id}`,
      conversationId: olderWithJd!.id,
      observedAt: '2026-12-01T08:00:00.000Z',
      jdOrigin: 'inbox_snapshot',
      jdText: '较早会话的有效 JD：熟悉 TypeScript 与 React。',
      inboxJd: {
        conversationId: olderWithJd!.id,
        title: '会话工程师',
        company: '合成会话公司',
        jdOrigin: 'inbox_snapshot',
        observedAt: '2026-12-01T08:00:00.000Z',
      },
    });
    expect(corpus.items.find(item => item.sitePostingId === 'fixture-9')).toMatchObject({
      source: 'crawl_task',
      title: '会话工程师',
      company: '合成会话公司',
      conversationId: olderForCrawl!.id,
      jdOrigin: 'inbox_snapshot',
      observedAt: '2026-12-01T09:00:00.000Z',
      jdText: '较早会话补充了缺少 JD 的采集岗位：熟悉 Vue 与 CSS。',
      inboxJd: {
        conversationId: olderForCrawl!.id,
        title: '会话工程师',
        company: '合成会话公司',
        jdOrigin: 'inbox_snapshot',
        observedAt: '2026-12-01T09:00:00.000Z',
      },
    });
  } finally {
    await Promise.all([service.close(), inbox.onModuleDestroy()]);
    await rm(directory, { recursive: true, force: true });
  }
});

it('ranks and preserves recent inbox JDs across the corpus limit cutoff', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'jd-corpus-cutoff-'));
  const DATABASE_URL = `file:${directory}/app.sqlite`;
  await migrateSqlite(DATABASE_URL, 'app');
  const service = new CareerService({ ...apiConfig(), DATABASE_URL, REDIS_URL: '', CAREER_LOCAL_DATA_DIR: directory, BOSS_AUTOMATION: 'paused' });
  const inbox = new BossInboxService({ DATABASE_URL, BOSS_AUTOMATION: 'paused' });
  const owner = crypto.randomUUID();
  const makeConv = (postingId: string, jdText: string, observedAt: string): BossConversation => ({
    accountKey: 'synthetic', conversationKey: `${postingId}-${observedAt}`, postingId, company: '合成会话公司', title: '会话工程师',
    sourceUrl: 'https://www.zhipin.com/web/geek/chat', postingUrl: null, exchangeEvidence: '已交换简历', observedAt,
    scope: 'visible_window', jdText, messages: [{ sourceId: null, direction: 'self', text: 'PRIVATE_CHAT_TEXT', timeLabel: null }],
  });
  try {
    const taskId = (await service.store.createTask(owner, {
      id: crypto.randomUUID(), requestId: crypto.randomUUID(), requestHash: hash, resume: null, model: null,
      policy: { roleTargets: ['fullstack'], cities: ['广州'], salaryUpperMinCnyMonthly: 18000, preferAiApplication: true, companyBlacklistKeywords: [] },
    })).id;
    const savePosting = async (item: ReturnType<typeof postingFixture>) => {
      const postingId = await service.store.upsertPosting(owner, item.observed);
      await service.store.upsertTaskPosting(owner, {
        id: crypto.randomUUID(), taskId, postingId, observed: item.observed, snapshotHash: hash,
        disposition: item.decision.disposition, decision: item.decision, match: item.match, greeting: null, existingRevision: null,
      });
    };
    await savePosting(postingFixture(10, { title: '老空采集+最新会话JD', jd: '' }));
    await savePosting(postingFixture(12, { title: '老有采集JD+更近会话JD', jd: '早期采集 JD：熟悉 Python 和 Redis。' }));
    await new Promise(resolve => setTimeout(resolve, 15));
    await savePosting(postingFixture(11, { title: '较新纯采集岗位', jd: '较新纯采集 JD：熟悉 Go 和 Docker。' }));

    const inboxTime10 = new Date(Date.now() + 60_000).toISOString();
    const inboxTime12 = new Date(Date.now() + 120_000).toISOString();
    await inbox.store.save(owner, makeConv('fixture-10', '最新会话补齐 JD：熟悉 TypeScript 与 React。', inboxTime10));
    await inbox.store.save(owner, makeConv('fixture-12', '更近会话独立 JD：熟悉 Rust 与 PostgreSQL。', inboxTime12));

    const top1 = careerJdCorpusResponseSchema.parse(await service.store.listOwnerJdCorpus(owner, 1));
    expect(top1.items).toHaveLength(1);
    expect(top1.items[0]).toMatchObject({
      sitePostingId: 'fixture-12',
      title: '会话工程师',
      company: '合成会话公司',
      jdOrigin: 'inbox_snapshot',
      jdText: '更近会话独立 JD：熟悉 Rust 与 PostgreSQL。',
      observedAt: inboxTime12,
    });

    const top2 = careerJdCorpusResponseSchema.parse(await service.store.listOwnerJdCorpus(owner, 2));
    expect(top2.items.map(item => item.sitePostingId)).toEqual(['fixture-12', 'fixture-10']);
    expect(top2.items[1]).toMatchObject({
      sitePostingId: 'fixture-10',
      title: '会话工程师',
      company: '合成会话公司',
      jdOrigin: 'inbox_snapshot',
      observedAt: inboxTime10,
    });

    const crawl12 = careerJdCorpusResponseSchema.parse(await service.store.listOwnerJdCorpus(owner, 3, 'crawl_task'));
    expect(crawl12.items.find(item => item.sitePostingId === 'fixture-12')).toMatchObject({
      sitePostingId: 'fixture-12',
      source: 'crawl_task',
      title: '老有采集JD+更近会话JD',
      jdOrigin: 'crawled',
      jdText: '早期采集 JD：熟悉 Python 和 Redis。',
      inboxJd: null,
    });
    const inbox12 = careerJdCorpusResponseSchema.parse(await service.store.listOwnerJdCorpus(owner, 3, 'boss_inbox'));
    expect(inbox12.items.find(item => item.sitePostingId === 'fixture-12')).toMatchObject({
      sitePostingId: 'fixture-12',
      source: 'boss_inbox',
      title: '会话工程师',
      company: '合成会话公司',
      jdOrigin: 'inbox_snapshot',
      jdText: '更近会话独立 JD：熟悉 Rust 与 PostgreSQL。',
      observedAt: inboxTime12,
    });
  } finally {
    await Promise.all([service.close(), inbox.onModuleDestroy()]);
    await rm(directory, { recursive: true, force: true });
  }
});

it('keeps newer crawl observations ahead of older crawls even when enriched by an older inbox JD', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'jd-corpus-cutoff-older-inbox-'));
  const DATABASE_URL = `file:${directory}/app.sqlite`;
  await migrateSqlite(DATABASE_URL, 'app');
  const service = new CareerService({ ...apiConfig(), DATABASE_URL, REDIS_URL: '', CAREER_LOCAL_DATA_DIR: directory, BOSS_AUTOMATION: 'paused' });
  const inbox = new BossInboxService({ DATABASE_URL, BOSS_AUTOMATION: 'paused' });
  const owner = crypto.randomUUID();
  try {
    const taskId = (await service.store.createTask(owner, {
      id: crypto.randomUUID(), requestId: crypto.randomUUID(), requestHash: hash, resume: null, model: null,
      policy: { roleTargets: ['fullstack'], cities: ['广州'], salaryUpperMinCnyMonthly: 18000, preferAiApplication: true, companyBlacklistKeywords: [] },
    })).id;
    const savePosting = async (item: ReturnType<typeof postingFixture>) => {
      const postingId = await service.store.upsertPosting(owner, item.observed);
      await service.store.upsertTaskPosting(owner, {
        id: crypto.randomUUID(), taskId, postingId, observed: item.observed, snapshotHash: hash,
        disposition: item.decision.disposition, decision: item.decision, match: item.match, greeting: null, existingRevision: null,
      });
    };
    await savePosting(postingFixture(13, { title: '较早采集岗位', company: '早采集公司', jd: '早期采集 JD：熟悉 Python。' }));
    await new Promise(resolve => setTimeout(resolve, 20));
    await savePosting(postingFixture(14, { title: '前端工程师', company: '采集公司', jd: '' }));

    await inbox.store.save(owner, {
      accountKey: 'synthetic', conversationKey: 'conv-fixture-14', postingId: 'fixture-14',
      company: '会话公司', title: '后端工程师',
      sourceUrl: 'https://www.zhipin.com/web/geek/chat', postingUrl: null, exchangeEvidence: '已交换简历',
      observedAt: '2026-12-01T08:00:00.000Z', scope: 'visible_window',
      jdText: '较早会话 JD：熟悉 Rust 与 PostgreSQL。',
      messages: [{ sourceId: null, direction: 'self', text: 'PRIVATE_CHAT_TEXT', timeLabel: null }],
    });

    const top1 = careerJdCorpusResponseSchema.parse(await service.store.listOwnerJdCorpus(owner, 1));
    expect(top1.items).toHaveLength(1);
    expect(top1.items[0]).toMatchObject({
      sitePostingId: 'fixture-14',
      source: 'crawl_task',
      title: '后端工程师',
      company: '会话公司',
      jdOrigin: 'inbox_snapshot',
      jdText: '较早会话 JD：熟悉 Rust 与 PostgreSQL。',
      observedAt: '2026-12-01T08:00:00.000Z',
      inboxJd: {
        title: '后端工程师',
        company: '会话公司',
        jdOrigin: 'inbox_snapshot',
        jdText: '较早会话 JD：熟悉 Rust 与 PostgreSQL。',
        observedAt: '2026-12-01T08:00:00.000Z',
      },
    });
    const crawlOnly = careerJdCorpusResponseSchema.parse(await service.store.listOwnerJdCorpus(owner, 1, 'crawl_task'));
    expect(crawlOnly.items[0]).toMatchObject({
      sitePostingId: 'fixture-14',
      source: 'crawl_task',
      title: '前端工程师',
      company: '采集公司',
      jdOrigin: 'missing',
      jdText: '',
      inboxJd: null,
    });
  } finally {
    await Promise.all([service.close(), inbox.onModuleDestroy()]);
    await rm(directory, { recursive: true, force: true });
  }
});

it('preserves per-source latest observation timestamps when duplicate crawl or inbox snapshots lack a JD', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'jd-corpus-per-source-max-'));
  const DATABASE_URL = `file:${directory}/app.sqlite`;
  await migrateSqlite(DATABASE_URL, 'app');
  const service = new CareerService({ ...apiConfig(), DATABASE_URL, REDIS_URL: '', CAREER_LOCAL_DATA_DIR: directory, BOSS_AUTOMATION: 'paused' });
  const inbox = new BossInboxService({ DATABASE_URL, BOSS_AUTOMATION: 'paused' });
  const ownerA = crypto.randomUUID();
  const ownerB = crypto.randomUUID();
  try {
    const createTask = async (owner: string) => (await service.store.createTask(owner, {
      id: crypto.randomUUID(), requestId: crypto.randomUUID(), requestHash: hash, resume: null, model: null,
      policy: { roleTargets: ['fullstack'], cities: ['广州'], salaryUpperMinCnyMonthly: 18000, preferAiApplication: true, companyBlacklistKeywords: [] },
    })).id;
    const savePosting = async (owner: string, taskId: string, item: ReturnType<typeof postingFixture>) => {
      const postingId = await service.store.upsertPosting(owner, item.observed);
      await service.store.upsertTaskPosting(owner, {
        id: crypto.randomUUID(), taskId, postingId, observed: item.observed, snapshotHash: hash,
        disposition: item.decision.disposition, decision: item.decision, match: item.match, greeting: null, existingRevision: null,
      });
    };

    const task1 = await createTask(ownerA);
    const task2 = await createTask(ownerA);
    const posting15WithJd = postingFixture(15, { title: '老有JD+新空采集', jd: '早期采集有效 JD：熟悉 Go 和 Kafka。' });
    await savePosting(ownerA, task1, posting15WithJd);
    await new Promise(resolve => setTimeout(resolve, 20));
    await savePosting(ownerA, task1, postingFixture(16, { title: '中间采集岗位', jd: '中间采集 JD：熟悉 Python 和 Redis。' }));
    await new Promise(resolve => setTimeout(resolve, 20));
    await savePosting(ownerA, task2, postingFixture(15, { title: '老有JD+新空采集', jd: '' }));

    const top1Crawl = careerJdCorpusResponseSchema.parse(await service.store.listOwnerJdCorpus(ownerA, 1));
    expect(top1Crawl.items).toHaveLength(1);
    expect(top1Crawl.items[0]).toMatchObject({
      sitePostingId: 'fixture-15',
      jdOrigin: 'crawled',
      jdText: posting15WithJd.observed.jdText,
      taskCount: 2,
    });

    const convOlderWithJd = await inbox.store.save(ownerB, {
      accountKey: 'synthetic', conversationKey: 'c-older-jd', postingId: 'fixture-17',
      company: '合成会话公司', title: '前端工程师',
      sourceUrl: 'https://www.zhipin.com/web/geek/chat', postingUrl: null, exchangeEvidence: '已交换简历',
      observedAt: '2026-12-01T08:00:00.000Z', scope: 'visible_window',
      jdText: '较早会话 JD：熟悉 TypeScript 与 React。',
      messages: [{ sourceId: null, direction: 'self', text: 'PRIVATE_CHAT_TEXT', timeLabel: null }],
    });
    await inbox.store.save(ownerB, {
      accountKey: 'synthetic', conversationKey: 'c-other', postingId: 'fixture-18',
      company: '合成会话公司', title: '后端工程师',
      sourceUrl: 'https://www.zhipin.com/web/geek/chat', postingUrl: null, exchangeEvidence: '已交换简历',
      observedAt: '2026-12-02T08:00:00.000Z', scope: 'visible_window',
      jdText: '较新其他岗位 JD：熟悉 Java 与 Spring。',
      messages: [{ sourceId: null, direction: 'self', text: 'PRIVATE_CHAT_TEXT', timeLabel: null }],
    });
    await inbox.store.save(ownerB, {
      accountKey: 'synthetic', conversationKey: 'c-newer-empty', postingId: 'fixture-17',
      company: '合成会话公司', title: '前端工程师',
      sourceUrl: 'https://www.zhipin.com/web/geek/chat', postingUrl: null, exchangeEvidence: '已交换简历',
      observedAt: '2026-12-03T08:00:00.000Z', scope: 'visible_window',
      jdText: null,
      messages: [{ sourceId: null, direction: 'self', text: 'PRIVATE_CHAT_TEXT', timeLabel: null }],
    });

    const top1Inbox = careerJdCorpusResponseSchema.parse(await service.store.listOwnerJdCorpus(ownerB, 1));
    expect(top1Inbox.items).toHaveLength(1);
    expect(top1Inbox.items[0]).toMatchObject({
      id: `inbox:${convOlderWithJd!.id}`,
      sitePostingId: 'fixture-17',
      conversationId: convOlderWithJd!.id,
      observedAt: '2026-12-01T08:00:00.000Z',
      jdOrigin: 'inbox_snapshot',
      jdText: '较早会话 JD：熟悉 TypeScript 与 React。',
    });
  } finally {
    await Promise.all([service.close(), inbox.onModuleDestroy()]);
    await rm(directory, { recursive: true, force: true });
  }
});

it('retains the latest valid JD from snapshot history when resyncing the same conversation with an empty JD', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'jd-corpus-resync-'));
  const DATABASE_URL = `file:${directory}/app.sqlite`;
  await migrateSqlite(DATABASE_URL, 'app');
  const service = new CareerService({ ...apiConfig(), DATABASE_URL, REDIS_URL: '', CAREER_LOCAL_DATA_DIR: directory, BOSS_AUTOMATION: 'paused' });
  const inbox = new BossInboxService({ DATABASE_URL, BOSS_AUTOMATION: 'paused' });
  const owner = crypto.randomUUID();
  const otherOwner = crypto.randomUUID();
  const makeConv = (postingId: string, conversationKey: string, observedAt: string, jdText: string | null): BossConversation => ({
    accountKey: 'synthetic', conversationKey, postingId, company: '合成重同步公司', title: '前端工程师',
    sourceUrl: 'https://www.zhipin.com/web/geek/chat', postingUrl: 'https://www.zhipin.com/job_detail/resync.html', exchangeEvidence: '已交换简历', observedAt,
    scope: 'visible_window', jdText, messages: [
      { sourceId: null, direction: 'self', text: 'PRIVATE_CHAT_TEXT_1', timeLabel: null },
      { sourceId: null, direction: 'recruiter', text: 'PRIVATE_CHAT_TEXT_2', timeLabel: null },
    ],
  });
  try {
    const initial = await inbox.store.save(owner, makeConv('fixture-resync', 'same-chat', '2026-12-01T08:00:00.000Z', '初始会话 JD：熟悉 React 和 TypeScript。'));
    await inbox.store.save(owner, makeConv('fixture-resync', 'same-chat', '2026-12-02T08:00:00.000Z', '更新会话 JD：熟悉 React、TypeScript 与 GraphQL。'));
    await inbox.store.save(owner, makeConv('fixture-resync-other', 'other-chat', '2026-12-02T12:00:00.000Z', '其他岗位 JD：熟悉 Java 与 Spring。'));
    await inbox.store.save(owner, makeConv('fixture-resync', 'same-chat', '2026-12-03T08:00:00.000Z', null));
    const latest = await inbox.store.save(owner, makeConv('fixture-resync', 'same-chat', '2026-12-04T08:00:00.000Z', '\u2003'.repeat(20)));
    await inbox.store.save(otherOwner, makeConv('fixture-resync', 'same-chat', '2026-12-05T08:00:00.000Z', '其他身份会话 JD：熟悉 Rust 与 Go。'));

    const top1 = careerJdCorpusResponseSchema.parse(await service.store.listOwnerJdCorpus(owner, 1));
    expect(top1.items).toHaveLength(1);
    expect(top1.items[0]).toMatchObject({
      sitePostingId: 'fixture-resync',
      conversationId: initial!.id,
      url: 'https://www.zhipin.com/job_detail/resync.html',
      jdOrigin: 'inbox_snapshot',
      jdText: '更新会话 JD：熟悉 React、TypeScript 与 GraphQL。',
      observedAt: '2026-12-02T08:00:00.000Z',
    });
    expect(JSON.stringify(top1)).not.toMatch(/PRIVATE_CHAT_TEXT/);

    await inbox.remove(owner, latest!.id, latest!.revision);
    const afterRemove = careerJdCorpusResponseSchema.parse(await service.jdCorpus(owner));
    expect(afterRemove.items.map(item => item.sitePostingId)).toEqual(['fixture-resync-other']);
  } finally {
    await Promise.all([service.close(), inbox.onModuleDestroy()]);
    await rm(directory, { recursive: true, force: true });
  }
});

it('migrates legacy app_career_task_postings without observed_at and backfills from created_at', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'jd-corpus-legacy-'));
  const DATABASE_URL = `file:${directory}/app.sqlite`;
  const owner = crypto.randomUUID();
  const taskId = crypto.randomUUID();
  const item = postingFixture(8, { title: '旧库迁移岗位', jd: '旧表字段验证：熟悉 TypeScript 与 SQLite。' });
  const postingId = crypto.randomUUID();
  const client = sqliteClient(DATABASE_URL);
  try {
    client.exec(`
      CREATE TABLE app_career_tasks (id text PRIMARY KEY, owner text NOT NULL, revision integer NOT NULL DEFAULT 0, resume_version_id text, resume_text_sha256 text, attachment_sha256 text, policy text NOT NULL, model_source text, phase text NOT NULL, status text NOT NULL, pause_reason text, pause_detail text, error text, read_count integer NOT NULL DEFAULT 0, page_failure_count integer NOT NULL DEFAULT 0, created_at text NOT NULL, updated_at text NOT NULL);
      CREATE TABLE app_career_postings (id text PRIMARY KEY, owner text NOT NULL, site text NOT NULL, site_posting_id text NOT NULL, url text NOT NULL, title text NOT NULL, company text NOT NULL, location text NOT NULL, salary_raw text NOT NULL, first_seen_at text NOT NULL, updated_at text NOT NULL, UNIQUE (owner, site, site_posting_id));
      CREATE TABLE app_career_task_postings (id text PRIMARY KEY, owner text NOT NULL, task_id text NOT NULL, posting_id text NOT NULL, observed text NOT NULL, snapshot_hash text NOT NULL, disposition text NOT NULL, decision text NOT NULL, match text, greeting text, greeting_revision integer NOT NULL DEFAULT 0, owner_review text, revision integer NOT NULL DEFAULT 0, created_at text NOT NULL, updated_at text NOT NULL, UNIQUE (task_id, posting_id));
    `);
    const createdAt = '2026-11-01T08:00:00.000Z';
    const policy = { roleTargets: ['fullstack'], cities: ['广州'], salaryUpperMinCnyMonthly: 18000, preferAiApplication: true, companyBlacklistKeywords: [] };
    client.prepare('INSERT INTO app_career_tasks(id,owner,policy,phase,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?)')
      .run(taskId, owner, JSON.stringify(policy), 'review', 'active', createdAt, createdAt);
    client.prepare('INSERT INTO app_career_postings(id,owner,site,site_posting_id,url,title,company,location,salary_raw,first_seen_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)')
      .run(postingId, owner, 'boss', item.observed.sitePostingId, item.observed.url, item.observed.title, item.observed.company, item.observed.location, item.observed.salaryRaw, createdAt, createdAt);
    client.prepare('INSERT INTO app_career_task_postings(id,owner,task_id,posting_id,observed,snapshot_hash,disposition,decision,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
      .run(crypto.randomUUID(), owner, taskId, postingId, JSON.stringify(item.observed), hash, item.decision.disposition, JSON.stringify(item.decision), createdAt, '2026-12-09T08:00:00.000Z');
  } finally {
    client.close();
  }
  await migrateSqlite(DATABASE_URL, 'app');
  const service = new CareerService({ ...apiConfig(), DATABASE_URL, REDIS_URL: '', CAREER_LOCAL_DATA_DIR: directory, BOSS_AUTOMATION: 'paused' });
  try {
    const corpus = careerJdCorpusResponseSchema.parse(await service.jdCorpus(owner));
    expect(corpus.items).toHaveLength(1);
    expect(corpus.items[0]).toMatchObject({ sitePostingId: 'fixture-8', observedAt: '2026-11-01T08:00:00.000Z' });
  } finally {
    await service.close();
    await rm(directory, { recursive: true, force: true });
  }
});

it('isolates source cutoffs so newer inbox chats never evict older crawl postings and rejects invalid source queries', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'jd-corpus-source-cutoff-'));
  const DATABASE_URL = `file:${directory}/app.sqlite`;
  await migrateSqlite(DATABASE_URL, 'app');
  const service = new CareerService({ ...apiConfig(), DATABASE_URL, REDIS_URL: '', CAREER_LOCAL_DATA_DIR: directory, BOSS_AUTOMATION: 'paused' });
  const controller = new CareerController(service);
  const inbox = new BossInboxService({ DATABASE_URL, BOSS_AUTOMATION: 'paused' });
  const owner = crypto.randomUUID();
  const sharedOwner = crypto.randomUUID();
  try {
    const createTask = async (identity: string) => (await service.store.createTask(identity, {
      id: crypto.randomUUID(), requestId: crypto.randomUUID(), requestHash: hash, resume: null, model: null,
      policy: { roleTargets: ['fullstack'], cities: ['广州'], salaryUpperMinCnyMonthly: 18000, preferAiApplication: true, companyBlacklistKeywords: [] },
    })).id;
    const saveCrawl = async (identity: string, taskId: string, item: ReturnType<typeof postingFixture>) => {
      const postingId = await service.store.upsertPosting(identity, item.observed);
      await service.store.upsertTaskPosting(identity, {
        id: crypto.randomUUID(), taskId, postingId, observed: item.observed, snapshotHash: hash,
        disposition: item.decision.disposition, decision: item.decision, match: item.match, greeting: null, existingRevision: null,
      });
    };

    const taskId = await createTask(owner);
    const olderCrawl = postingFixture(21, { title: '较早采集岗位', jd: '较早采集 JD：熟悉 Rust 与 PostgreSQL。' });
    await saveCrawl(owner, taskId, olderCrawl);
    await new Promise(resolve => setTimeout(resolve, 25));
    await inbox.store.save(owner, {
      accountKey: 'synthetic', conversationKey: 'inbox-newer', postingId: 'fixture-22',
      company: '较新会话公司', title: '较新会话岗位',
      sourceUrl: 'https://www.zhipin.com/web/geek/chat', postingUrl: null, exchangeEvidence: '已交换简历',
      observedAt: new Date(Date.now() + 60_000).toISOString(), scope: 'visible_window',
      jdText: '较新会话有效 JD：熟悉 Python 与 TypeScript。',
      messages: [{ sourceId: null, direction: 'self', text: 'PRIVATE_CHAT_TEXT', timeLabel: null }],
    });

    const allTop1 = careerJdCorpusResponseSchema.parse(await service.store.listOwnerJdCorpus(owner, 1, 'all'));
    expect(allTop1.stats).toMatchObject({ totalUniquePostings: 2, returnedPostings: 1, truncated: true });
    expect(allTop1.items[0]).toMatchObject({ sitePostingId: 'fixture-22', source: 'boss_inbox' });

    const crawlTop1 = careerJdCorpusResponseSchema.parse(await service.store.listOwnerJdCorpus(owner, 1, 'crawl_task'));
    expect(crawlTop1.stats).toMatchObject({
      totalUniquePostings: 1, returnedPostings: 1, truncated: false, crawlPostingCount: 1, inboxPostingCount: 0,
    });
    expect(crawlTop1.items[0]).toMatchObject({ sitePostingId: 'fixture-21', source: 'crawl_task', jdOrigin: 'crawled', inboxJd: null });

    const inboxTop1 = careerJdCorpusResponseSchema.parse(await service.store.listOwnerJdCorpus(owner, 1, 'boss_inbox'));
    expect(inboxTop1.stats).toMatchObject({
      totalUniquePostings: 1, returnedPostings: 1, truncated: false, crawlPostingCount: 0, inboxPostingCount: 1,
    });
    expect(inboxTop1.items[0]).toMatchObject({ sitePostingId: 'fixture-22', source: 'boss_inbox', jdOrigin: 'inbox_snapshot' });

    const sharedTask = await createTask(sharedOwner);
    await saveCrawl(sharedOwner, sharedTask, postingFixture(23, { title: '缺JD采集岗位', jd: '' }));
    await inbox.store.save(sharedOwner, {
      accountKey: 'synthetic', conversationKey: 'shared-conv', postingId: 'fixture-23',
      company: '共享会话公司', title: '共享会话标题',
      sourceUrl: 'https://www.zhipin.com/web/geek/chat', postingUrl: null, exchangeEvidence: '已交换简历',
      observedAt: new Date(Date.now() + 60_000).toISOString(), scope: 'visible_window',
      jdText: '仅存在于会话中的有效 JD：熟悉 Kubernetes 与 Docker。',
      messages: [{ sourceId: null, direction: 'self', text: 'PRIVATE_CHAT_TEXT', timeLabel: null }],
    });
    const sharedCrawl = careerJdCorpusResponseSchema.parse(await controller.jdCorpus({ headers: { 'x-owner-id': sharedOwner } } as unknown as Request, 'crawl_task'));
    expect(sharedCrawl.items[0]).toMatchObject({ sitePostingId: 'fixture-23', jdOrigin: 'missing', jdText: '', inboxJd: null });
    const sharedInbox = careerJdCorpusResponseSchema.parse(await controller.jdCorpus({ headers: { 'x-owner-id': sharedOwner } } as unknown as Request, 'boss_inbox'));
    expect(sharedInbox.items[0]).toMatchObject({
      sitePostingId: 'fixture-23',
      source: 'boss_inbox',
      jdOrigin: 'inbox_snapshot',
      jdText: '仅存在于会话中的有效 JD：熟悉 Kubernetes 与 Docker。',
    });
    expect(() => controller.jdCorpus({ headers: { 'x-owner-id': owner } } as unknown as Request, 'invalid_source')).toThrow(BadRequestException);
  } finally {
    await Promise.all([service.close(), inbox.onModuleDestroy()]);
    await rm(directory, { recursive: true, force: true });
  }
});
