import 'reflect-metadata';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CareerService } from '../apps/api/src/career';
import { BossInboxService } from '../apps/api/src/boss-inbox';
import { CareerWorker } from '../apps/worker/src/career-worker';
import { CareerStore } from '../packages/career/src/store';
import { readApiConfig, readWorkerConfig } from '../packages/config/src/index';
import { migrateSqlite } from '../packages/database/src/migrate';
import { openDatabase } from '../packages/database/src/client';
import { digest } from '../packages/career/src/domain';
import { evaluatePosting } from '../packages/career/src/filters';
import type { BossBrowser } from '../apps/worker/src/boss-browser';

const cleanup: Array<() => Promise<unknown>> = [];
afterEach(async () => {
  while (cleanup.length) await cleanup.pop()?.();
});

const baseEnv = {
  NODE_ENV: 'test',
  AGENT_URL: 'http://127.0.0.1:4111',
  INTERNAL_SERVICE_TOKEN: 'local-only-change-before-deploy-123456',
  COOKIE_SECRET: 'local-only-cookie-secret-change-123456',
  MODEL_MODE: 'demo',
  REDIS_URL: '',
};

async function createFixture() {
  const dir = await mkdtemp(join(tmpdir(), 'career-mode-'));
  cleanup.push(() => rm(dir, { recursive: true, force: true }));
  const url = `file:${dir}/app.sqlite`;
  await migrateSqlite(url, 'app');
  const db = openDatabase(url);
  cleanup.push(() => db.pool.end());
  return { dir, url, pool: db.pool, store: new CareerStore(db.pool) };
}

function makeApi(url: string, dir: string, envMode: 'paused' | 'contact' | 'search' | 'manual' | 'enabled') {
  const service = new CareerService({
    ...readApiConfig({ ...baseEnv, DATABASE_URL: url, CAREER_LOCAL_DATA_DIR: dir, BOSS_AUTOMATION: envMode }),
  });
  cleanup.push(() => service.close());
  return service;
}

function makeInbox(url: string, envMode: 'paused' | 'contact' | 'search' | 'manual' | 'enabled') {
  const inbox = new BossInboxService({ DATABASE_URL: url, BOSS_AUTOMATION: envMode });
  cleanup.push(() => inbox.onModuleDestroy());
  return inbox;
}

function previewInput() {
  return {
    mode: 'preview' as const,
    requestId: crypto.randomUUID(),
    policy: {
      roleTargets: ['fullstack'] as const,
      cities: ['广州'] as const,
      salaryUpperMinCnyMonthly: 18000,
      preferAiApplication: true,
      companyBlacklistKeywords: [],
    },
  };
}

describe('BOSS automation mode override', () => {
  it('follows env paused mode when no override exists and blocks API, inbox sync and queue claims', async () => {
    const { dir, url, pool, store } = await createFixture();
    const service = makeApi(url, dir, 'paused');
    const inbox = makeInbox(url, 'paused');
    const owner = crypto.randomUUID();

    const session = await service.session(owner);
    expect(session.automationMode).toBe('paused');
    expect(session.automationModeSource).toBe('env');
    expect(session.envAutomationMode).toBe('paused');

    await expect(service.openSession(owner)).rejects.toThrow('已暂停');
    await expect(service.checkSession(owner)).rejects.toThrow('已暂停');
    await expect(service.createTask(owner, previewInput())).rejects.toThrow('已暂停');
    await expect(service.approveContacts(owner, crypto.randomUUID(), {})).rejects.toThrow('已暂停');
    await expect(service.approve(owner, crypto.randomUUID(), {})).rejects.toThrow('已暂停');
    await expect(service.reinspectPosting(owner, crypto.randomUUID(), crypto.randomUUID(), {})).rejects.toThrow('已暂停');
    await expect(service.inspectSiteResume(owner, { expectedName: '合成姓名' })).rejects.toThrow('已暂停');
    await expect(service.resumeTask(owner, crypto.randomUUID(), {})).rejects.toThrow('已暂停');
    await expect(service.resumeBatch(owner, crypto.randomUUID(), {})).rejects.toThrow('已暂停');
    await expect(service.retryItem(owner, crypto.randomUUID(), crypto.randomUUID(), {})).rejects.toThrow('已暂停');
    await expect(service.reconcileItem(owner, crypto.randomUUID(), crypto.randomUUID())).rejects.toThrow('已暂停');
    await expect(service.resumeAttachment(owner, crypto.randomUUID(), crypto.randomUUID(), {})).rejects.toThrow('已暂停');
    await expect(service.retryGeneration(owner, crypto.randomUUID(), {})).rejects.toThrow('已暂停');
    await expect(inbox.sync(owner, crypto.randomUUID())).rejects.toThrow('已暂停');

    for (const [kind, payload] of [
      ['session', { action: 'open' }],
      ['session', { action: 'check' }],
      ['scan', {}],
      ['delivery', { action: 'site_preset' }],
      ['delivery', { action: 'deliver' }],
    ] as const) {
      const id = crypto.randomUUID();
      await store.enqueueWork({ id, owner, kind, requestHash: id, payload });
    }
    expect(await store.claimWork(['session', 'scan', 'delivery'], 120, 'paused')).toBeNull();
    expect((await pool.query('SELECT status FROM app_career_work')).rows.every(row => row.status === 'queued')).toBe(true);
  });

  it('rejects unconfirmed or invalid mode updates', async () => {
    const { dir, url } = await createFixture();
    const service = makeApi(url, dir, 'paused');
    const owner = crypto.randomUUID();

    await expect(service.updateAutomationMode(owner, { requestId: crypto.randomUUID(), mode: 'contact', confirmed: false })).rejects.toThrow();
    await expect(service.updateAutomationMode(owner, { requestId: crypto.randomUUID(), mode: 'invalid', confirmed: true })).rejects.toThrow();
    expect((await service.session(owner)).automationMode).toBe('paused');
  });

  it('isolates owner override, gates claimWork accurately, passes inbox pause check and survives clearSession', async () => {
    const { dir, url, store } = await createFixture();
    const service = makeApi(url, dir, 'paused');
    const inbox = makeInbox(url, 'paused');
    const ownerA = crypto.randomUUID();
    const ownerB = crypto.randomUUID();

    const updated = await service.updateAutomationMode(ownerA, { requestId: crypto.randomUUID(), mode: 'contact', confirmed: true });
    expect(updated.automationMode).toBe('contact');
    expect(updated.automationModeSource).toBe('override');
    expect(updated.envAutomationMode).toBe('paused');

    const other = await service.session(ownerB);
    expect(other.automationMode).toBe('paused');
    expect(other.automationModeSource).toBe('env');
    await expect(service.openSession(ownerB)).rejects.toThrow('已暂停');
    await expect(service.createTask(ownerB, previewInput())).rejects.toThrow('已暂停');

    // ownerA can create preview tasks and pass inbox pause gate (failing only on session readiness),
    // while full attachment/custom-greeting approval stays blocked outside enabled mode.
    const task = await service.createTask(ownerA, previewInput());
    expect(task.mode).toBe('preview');
    await expect(service.approve(ownerA, task.id, {})).rejects.toThrow('自动投递未启用');
    await expect(inbox.sync(ownerA, crypto.randomUUID())).rejects.toThrow('打开专用窗口');

    const enqueue = async (owner: string, kind: 'session' | 'scan' | 'delivery', payload: Record<string, unknown>) => {
      const id = crypto.randomUUID();
      await store.enqueueWork({ id, owner, kind, requestHash: id, payload });
      return id;
    };

    // ownerB's queued jobs remain blocked while ownerA's contact-allowed jobs are claimed.
    await enqueue(ownerB, 'session', { action: 'open' });
    await enqueue(ownerB, 'scan', {});
    await enqueue(ownerB, 'delivery', { action: 'site_preset' });
    const aOpen = await enqueue(ownerA, 'session', { action: 'open' });
    const aCheck = await enqueue(ownerA, 'session', { action: 'check' });
    const aPreset = await enqueue(ownerA, 'delivery', { action: 'site_preset' });
    const aFullDelivery = await enqueue(ownerA, 'delivery', { action: 'deliver' });

    const claimedIds: string[] = [];
    while (true) {
      const next = await store.claimWork(['session', 'scan', 'delivery'], 120, 'paused');
      if (!next) break;
      claimedIds.push(next.id);
    }
    expect(claimedIds).toContain(aOpen);
    expect(claimedIds).toContain(aCheck);
    expect(claimedIds).toContain(aPreset);
    expect(claimedIds).not.toContain(aFullDelivery);
    expect(claimedIds.some(id => id !== aOpen && id !== aCheck && id !== aPreset)).toBe(true); // ownerA's created preview scan

    // clearSession must not wipe the saved automation mode override.
    await service.clearSession(ownerA);
    const afterClear = await service.session(ownerA);
    expect(afterClear.automationMode).toBe('contact');
    expect(afterClear.automationModeSource).toBe('override');
  });

  it('re-pausing overrides a permissive env mode and stops API, claimWork and CareerWorker without invoking browser', async () => {
    const { dir, url, store } = await createFixture();
    const service = makeApi(url, dir, 'contact');
    const owner = crypto.randomUUID();

    await service.updateAutomationMode(owner, { requestId: crypto.randomUUID(), mode: 'paused', confirmed: true });
    const session = await service.session(owner);
    expect(session.automationMode).toBe('paused');
    expect(session.automationModeSource).toBe('override');
    expect(session.envAutomationMode).toBe('contact');

    await expect(service.openSession(owner)).rejects.toThrow('已暂停');
    await expect(service.checkSession(owner)).rejects.toThrow('已暂停');
    await expect(service.createTask(owner, previewInput())).rejects.toThrow('已暂停');

    const openWorkId = crypto.randomUUID();
    const clearWorkId = crypto.randomUUID();
    await store.enqueueWork({ id: openWorkId, owner, kind: 'session', requestHash: openWorkId, payload: { action: 'open' } });
    await store.enqueueWork({ id: clearWorkId, owner, kind: 'session', requestHash: clearWorkId, payload: { action: 'clear' } });

    const claimed = await store.claimWork(['session', 'scan', 'delivery'], 120, 'contact');
    expect(claimed?.id).toBe(clearWorkId);
    expect(await store.claimWork(['session', 'scan', 'delivery'], 120, 'contact')).toBeNull();

    // Even if an open work row was already claimed before pause took effect, CareerWorker holds it
    // without touching the browser adapter.
    await store.finishWork(clearWorkId, claimed!.lease_generation, 'completed');
    const openSession = vi.fn();
    const checkSession = vi.fn();
    const fakeBrowser = { openSession, checkSession, inspectSession: vi.fn(), clearSession: vi.fn(), close: vi.fn(async () => {}), ownsProfile: false } as unknown as BossBrowser;
    const worker = new CareerWorker(
      readWorkerConfig({ ...baseEnv, DATABASE_URL: url, CAREER_LOCAL_DATA_DIR: dir, BOSS_AUTOMATION: 'contact' }),
      { browserFor: () => fakeBrowser },
    );
    cleanup.push(() => worker.close());

    // Simulate the race where claimWork returned the row right before the user toggled paused.
    vi.spyOn(store, 'claimWork').mockResolvedValueOnce({
      id: openWorkId, owner, kind: 'session', task_id: null, batch_id: null, batch_item_id: null, preparation_id: null,
      request_hash: openWorkId, payload: { action: 'open' }, generation: 0, status: 'processing', attempts: 1,
      lease_until: new Date(Date.now() + 60000), lease_generation: 1, failure: null,
    });
    const workerAny = worker as unknown as { store: CareerStore };
    workerAny.store = store;
    await worker.tick();

    expect(openSession).not.toHaveBeenCalled();
    expect(checkSession).not.toHaveBeenCalled();
  });

  it('replays requestId idempotently so an out-of-order contact retry cannot unpause', async () => {
    const { dir, url } = await createFixture();
    const service = makeApi(url, dir, 'paused');
    const owner = crypto.randomUUID();
    const contactRequestId = crypto.randomUUID();
    const pauseRequestId = crypto.randomUUID();

    await service.updateAutomationMode(owner, { requestId: contactRequestId, mode: 'contact', confirmed: true });
    expect((await service.session(owner)).automationMode).toBe('contact');

    await service.updateAutomationMode(owner, { requestId: pauseRequestId, mode: 'paused', confirmed: true });
    expect((await service.session(owner)).automationMode).toBe('paused');

    // Delayed replay of the earlier contact requestId must NOT revert paused -> contact.
    const replayed = await service.updateAutomationMode(owner, { requestId: contactRequestId, mode: 'contact', confirmed: true });
    expect(replayed.automationMode).toBe('paused');

    // Reusing the same requestId with a different mode must conflict.
    await expect(service.updateAutomationMode(owner, { requestId: contactRequestId, mode: 'search', confirmed: true })).rejects.toMatchObject({ code: 'IDEMPOTENCY_CONFLICT' });
  });

  it('does not claim reinspectPosting in manual mode and holds mid-scan/mid-pace switches cleanly', async () => {
    const { dir, url, pool, store } = await createFixture();
    const service = makeApi(url, dir, 'search');
    const owner = crypto.randomUUID();

    // 1. manual mode must not claim reinspectPosting session work.
    await service.updateAutomationMode(owner, { requestId: crypto.randomUUID(), mode: 'manual', confirmed: true });
    const reinspectId = crypto.randomUUID();
    await store.enqueueWork({ id: reinspectId, owner, kind: 'session', requestHash: reinspectId, payload: { action: 'check', inspectCompanyPostingId: crypto.randomUUID() } });
    expect(await store.claimWork(['session'], 120, 'manual')).toBeNull();
    await service.updateAutomationMode(owner, { requestId: crypto.randomUUID(), mode: 'search', confirmed: true });
    expect((await store.claimWork(['session'], 120, 'search'))?.id).toBe(reinspectId);

    // 2. Switching to paused mid-scan holds work queued without incrementing page_failure_count.
    const task = await service.createTask(owner, previewInput());
    await store.writeSession(owner, { state: 'ready', engine: 'patchright', accountMarker: null, reason: null });
    const fakeScanBrowser = {
      inspectSession: async () => ({ state: 'ready', engine: 'patchright', humanWindow: 'open', accountMarker: null, detail: null, limitation: null }),
      latchedPause: null,
      async *searchPostings() {
        await store.setAutomationMode(owner, 'paused');
        yield {
          evidence: { method: 'search_url' as const, searchKey: 'k', controls: [{ label: 'city', selected: '广州', url: 'https://example.test/' }] },
          cards: [{ sitePostingId: 'p1', url: 'https://example.test/job_detail/p1.html', title: '全栈', company: '合成公司', location: '广州', salary: '20-30K' }],
        };
      },
      reserveDetailRead: vi.fn(),
      readPosting: vi.fn(),
      close: async () => {},
    } as unknown as BossBrowser;
    const scanWorker = new CareerWorker(
      readWorkerConfig({ ...baseEnv, DATABASE_URL: url, CAREER_LOCAL_DATA_DIR: dir, BOSS_AUTOMATION: 'search' }),
      { browserFor: () => fakeScanBrowser },
    );
    cleanup.push(() => scanWorker.close());
    await scanWorker.tick();

    const afterScanTask = await store.getTask(owner, task.id);
    expect(afterScanTask?.status).toBe('active');
    expect(afterScanTask?.page_failure_count).toBe(0);
    expect(fakeScanBrowser.readPosting).not.toHaveBeenCalled();
    const scanWork = (await pool.query("SELECT status, failure FROM app_career_work WHERE task_id=$1 AND kind='scan'", [task.id])).rows[0];
    expect(scanWork?.status).toBe('queued');
    expect(scanWork?.failure).toBe('SEARCH_MODE_DISABLED');

    // 3. Switching out of enabled during delivery pacing holds work queued (never marked completed).
    const ownerD = crypto.randomUUID();
    await store.setAutomationMode(ownerD, 'enabled');
    const upload = await store.createUpload(ownerD, { filename: 'f.txt', text: '合成简历文本，仅用于验证中断保护，不代表真实经历。', warnings: [], storageKey: 'f.txt', sha256: 'a'.repeat(64), byteSize: 80, contentType: 'text/plain' });
    const resume = await store.saveResumeVersion(ownerD, { requestId: crypto.randomUUID(), requestHash: 'r-hash', stagingId: upload.id, label: 'fixture', text: '合成简历文本，仅用于验证中断保护，不代表真实经历。', attachmentSha256: upload.sha256, byteSize: upload.byte_size, contentType: upload.content_type, originalName: upload.filename, storageKey: upload.storage_key, warnings: [], textSha256: 'b'.repeat(64) });
    const deliveryApi = makeApi(url, dir, 'enabled');
    const dTask = await deliveryApi.createTask(ownerD, { mode: 'preview', requestId: crypto.randomUUID(), policy: previewInput().policy });
    await pool.query("UPDATE app_career_work SET status='completed' WHERE task_id=$1", [dTask.id]);
    await store.setTaskState(dTask.id, { phase: 'review' });
    const observed = { site: 'boss' as const, sitePostingId: 'd1', url: 'https://example.test/job_detail/d1.html', title: '全栈工程师', company: '合成自研', location: '广州', salaryRaw: '20-30K', jdText: 'React 与 NestJS 开发，公司直招。', companyProfileText: '公司直招', identitySource: 'detail_link' as const, nativeFilterEvidence: { method: 'search_url' as const, searchKey: 'k', controls: [{ label: 'city', selected: '广州', url: 'https://example.test/' }] } };
    const postingId = await store.upsertPosting(ownerD, observed);
    const tpId = crypto.randomUUID();
    const snap = digest(observed);
    const basePolicy = previewInput().policy;
    const decision = evaluatePosting({ policy: { ...basePolicy, roleTargets: [...basePolicy.roleTargets], cities: [...basePolicy.cities] }, posting: observed });
    await store.upsertTaskPosting(ownerD, { id: tpId, taskId: dTask.id, postingId, observed, snapshotHash: snap, disposition: decision.disposition, decision, match: null, greeting: null, existingRevision: null });
    const bound = await deliveryApi.bindResume(ownerD, dTask.id, { requestId: crypto.randomUUID(), expectedRevision: 0, resumeVersionId: resume.id });
    const patched = await deliveryApi.patchPosting(ownerD, dTask.id, tpId, { requestId: crypto.randomUUID(), expectedRevision: 0, greetingText: '您好，希望进一步了解这个全栈岗位，期待与您沟通。' });
    await store.writeSession(ownerD, { state: 'ready', engine: 'patchright', accountMarker: null, reason: null });
    const batch = await deliveryApi.approve(ownerD, dTask.id, { requestId: crypto.randomUUID(), expectedTaskRevision: bound.revision, resumeVersionId: resume.id, items: [{ taskPostingId: tpId, postingSnapshotHash: snap, greetingDraftRevision: patched.greetingRevision, finalGreeting: patched.greeting?.text }] });
    await store.setNextDeliveryAfter(ownerD, Date.now() + 2000);
    const deliveryBrowser = {
      inspectSession: async () => ({ state: 'ready', engine: 'patchright', humanWindow: 'open', accountMarker: null, detail: null, limitation: null }),
      latchedPause: null,
      mutationsAllowed: true,
      ownsProfile: false,
      assertOwned: () => {},
      initiateConversation: vi.fn(),
      close: async () => {},
    } as unknown as BossBrowser;
    const deliveryWorker = new CareerWorker(
      readWorkerConfig({ ...baseEnv, DATABASE_URL: url, CAREER_LOCAL_DATA_DIR: dir, BOSS_AUTOMATION: 'enabled' }),
      {
        browserFor: () => deliveryBrowser,
        sleep: async () => { await store.setAutomationMode(ownerD, 'paused'); },
      },
    );
    cleanup.push(() => deliveryWorker.close());
    await deliveryWorker.tick();
    expect(deliveryBrowser.initiateConversation).not.toHaveBeenCalled();
    const deliveryWork = (await pool.query("SELECT status, failure FROM app_career_work WHERE batch_id=$1 AND kind='delivery'", [batch.id])).rows[0];
    expect(deliveryWork?.status).toBe('queued');
    expect(deliveryWork?.failure).toBe('DELIVERY_MODE_DISABLED');
  });

  it('boss:login handles unmigrated DBs cleanly and fails closed on corrupt override rows', async () => {
    const emptyDir = await mkdtemp(join(tmpdir(), 'boss-login-empty-'));
    cleanup.push(() => rm(emptyDir, { recursive: true, force: true }));
    const emptyRun = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/boss-login.ts'], {
      cwd: process.cwd(),
      env: { ...process.env, ...baseEnv, DATABASE_URL: `file:${emptyDir}/unmigrated.sqlite`, CAREER_LOCAL_DATA_DIR: emptyDir, BOSS_AUTOMATION: 'paused' },
      encoding: 'utf8',
    });
    expect(emptyRun.status).not.toBe(0);
    expect(emptyRun.stderr).toContain('BOSS_AUTOMATION_PAUSED');
    expect(emptyRun.stdout).not.toContain('boss_login_opened');

    // Corrupt mode value in SQLite must NOT fall back to permissive env BOSS_AUTOMATION='contact'.
    const { dir, url, pool } = await createFixture();
    const owner = crypto.randomUUID();
    await pool.query('PRAGMA ignore_check_constraints = ON');
    await pool.query("INSERT INTO app_career_automation_settings(owner, site, mode) VALUES($1, 'boss', 'corrupt-value')", [owner]);
    await pool.query('PRAGMA ignore_check_constraints = OFF');
    const corruptRun = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/boss-login.ts', '--owner', owner], {
      cwd: process.cwd(),
      env: { ...process.env, ...baseEnv, DATABASE_URL: url, CAREER_LOCAL_DATA_DIR: dir, BOSS_AUTOMATION: 'contact' },
      encoding: 'utf8',
    });
    expect(corruptRun.status).not.toBe(0);
    expect(corruptRun.stdout).not.toContain('boss_login_opened');
  });
});
