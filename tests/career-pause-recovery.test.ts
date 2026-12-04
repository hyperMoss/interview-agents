import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CareerService } from '../apps/api/src/career';
import { BossBrowser, liveBossProfile, type EffectObservation, type LatchedPause, type ObservedSession } from '../apps/worker/src/boss-browser';
import { CareerWorker } from '../apps/worker/src/career-worker';
import { digest, textSha256 } from '../packages/career/src/domain';
import { ResumeFileStore } from '../packages/career/src/storage';
import type { ObservedPosting } from '../packages/contracts/src/career';
import { migrateSqlite } from '../packages/database/src/migrate';
import { apiConfig, workerConfig } from './fixtures';

const ready: ObservedSession = {
  state: 'ready', engine: 'playwright', accountMarker: '0123456789abcdef', detail: '已检测到登录。',
  humanWindow: 'open', limitation: null,
};

class LatchedTestBrowser extends BossBrowser {
  blocked = true;
  nextConversationPause: EffectObservation | null = null;
  nextPresetResult: Awaited<ReturnType<BossBrowser['clickPresetGreeting']>> | null = null;

  override get latchedPause(): LatchedPause | null {
    return this.blocked ? { reason: 'navigation_loop', sessionState: 'restricted', detail: '检测到跳转循环。' } : null;
  }

  override assertOwned() {}
  override async inspectSession() { return ready; }
  override async openSession() { return ready; }
  override async checkSession() {
    this.blocked = false;
    return ready;
  }
  override async observeControls() {
    return {
      observedAt: new Date().toISOString(), pagePath: '/web/geek/jobs',
      authenticatedNavigation: [], loginForms: [], inputs: [], forms: [], controls: [], scripts: [],
    };
  }
  override async initiateConversation() {
    this.blocked = true;
    return this.nextConversationPause ?? {
      outcome: 'pause_session', reason: 'site_restricted',
      evidence: [{ observedAt: new Date().toISOString(), url: 'www.zhipin.com/job_detail/demo.html', summary: '暂停' }],
      session: ready,
    };
  }
  override async clickPresetGreeting() {
    this.blocked = true;
    return this.nextPresetResult ?? {
      state: 'unknown', reason: 'page_action_failed', session: ready,
      evidence: [{ observedAt: new Date().toISOString(), url: 'www.zhipin.com/job_detail/demo.html', summary: '跳转异常' }],
    };
  }
}

describe('career task pause recovery', () => {
  let directory: string;
  let databaseUrl: string;
  let api: CareerService;
  let owner: string;
  let worker: CareerWorker | undefined;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'career-pause-recovery-'));
    databaseUrl = `file:${join(directory, 'app.sqlite')}`;
    await migrateSqlite(databaseUrl, 'app');
    api = new CareerService({ ...apiConfig(), DATABASE_URL: databaseUrl, CAREER_LOCAL_DATA_DIR: directory });
    owner = crypto.randomUUID();
  });

  afterEach(async () => {
    await worker?.close();
    worker = undefined;
    await api?.close();
    await rm(directory, { recursive: true, force: true });
  });

  async function createTask() {
    const id = crypto.randomUUID();
    return api.store.createTask(owner, {
      id, resume: null, model: null, requestId: id, requestHash: `test-task:${id}`,
      policy: { roleTargets: ['fullstack'], cities: ['广州'], salaryUpperMinCnyMonthly: 18000, preferAiApplication: false, companyBlacklistKeywords: [] },
    });
  }

  it.each([
    ['site_restricted', 'restricted'],
    ['login_required', 'login_required'],
    ['verification_required', 'verification_required'],
  ] as const)('requires a ready session to resume a task paused for %s', async (pauseReason, sessionState) => {
    const task = await createTask();
    await api.store.setTaskState(task.id, { phase: 'review', status: 'paused', pauseReason, pauseDetail: '合成暂停状态' });
    const command = { requestId: crypto.randomUUID(), expectedRevision: task.revision };
    await expect(api.resumeTask(owner, task.id, command)).rejects.toMatchObject({ status: 409 });
    await api.store.writeSession(owner, { state: sessionState, engine: ready.engine, reason: '合成会话状态' });
    await expect(api.resumeTask(owner, task.id, command)).rejects.toMatchObject({ status: 409 });
    expect((await api.getTask(owner, task.id)).state).toMatchObject({ status: 'paused', reason: pauseReason });
    await api.store.writeSession(owner, { state: 'ready', engine: ready.engine, reason: null, accountMarker: ready.accountMarker });
    await expect(api.resumeTask(owner, task.id, command)).resolves.toMatchObject({ state: { status: 'active', phase: 'review' } });
  });

  it('allows a page failure to resume without a ready session', async () => {
    const task = await createTask();
    await api.store.setTaskState(task.id, { phase: 'review', status: 'paused', pauseReason: 'page_failures', pauseDetail: '合成读取失败' });
    expect(await api.store.session(owner)).toBeNull();
    await expect(api.resumeTask(owner, task.id, { requestId: crypto.randomUUID(), expectedRevision: task.revision }))
      .resolves.toMatchObject({ state: { status: 'active', phase: 'review' } });
  });

  it('persists the pause on open and scan until explicit check lifts the latch', async () => {
    const origin = 'https://www.zhipin.com';
    const browser = new LatchedTestBrowser({
      engine: ready.engine, origin, profile: liveBossProfile(origin),
      profileDirectory: directory, moliExecutable: '', headedFallback: false,
    });
    const inspect = vi.spyOn(browser, 'inspectSession');
    const search = vi.spyOn(browser, 'searchPostings');
    const actor = new CareerWorker(
      { ...workerConfig(), DATABASE_URL: databaseUrl, CAREER_LOCAL_DATA_DIR: directory, BOSS_AUTOMATION: 'enabled' },
      { browserFor: () => browser },
    );
    worker = actor;

    async function runSessionCommand(action: 'open' | 'check') {
      const id = crypto.randomUUID();
      await api.store.enqueueWork({ id, owner, kind: 'session', requestHash: id, payload: { action } });
      await actor.tick();
    }

    await runSessionCommand('open');
    await expect(api.session(owner)).resolves.toMatchObject({
      state: 'restricted', accountMarker: null, reason: expect.stringContaining('我已完成，检查会话'),
    });

    // Reproduce a stale ready row from before the fix. The scan must correct it before searching.
    await api.store.writeSession(owner, { state: 'ready', engine: ready.engine, reason: null, accountMarker: ready.accountMarker });
    const task = await createTask();
    await actor.tick();
    expect(inspect).toHaveBeenCalledOnce();
    expect(search).not.toHaveBeenCalled();
    await expect(api.session(owner)).resolves.toMatchObject({ state: 'restricted', accountMarker: null });
    await expect(api.getTask(owner, task.id)).resolves.toMatchObject({ state: { status: 'paused', reason: 'site_restricted' } });

    await runSessionCommand('check');
    expect(browser.latchedPause).toBeNull();
    await expect(api.session(owner)).resolves.toMatchObject({ state: 'ready', accountMarker: ready.accountMarker });
    await expect(api.getTask(owner, task.id)).resolves.toMatchObject({ state: { status: 'paused' } });
  });

  it('keeps the latch intact during auxiliary check commands like captureControls', async () => {
    const origin = 'https://www.zhipin.com';
    const browser = new LatchedTestBrowser({
      engine: ready.engine, origin, profile: liveBossProfile(origin),
      profileDirectory: directory, moliExecutable: '', headedFallback: false,
    });
    const inspect = vi.spyOn(browser, 'inspectSession');
    const check = vi.spyOn(browser, 'checkSession');
    const actor = new CareerWorker(
      { ...workerConfig(), DATABASE_URL: databaseUrl, CAREER_LOCAL_DATA_DIR: directory, BOSS_AUTOMATION: 'enabled' },
      { browserFor: () => browser },
    );
    worker = actor;

    const id = crypto.randomUUID();
    await api.store.enqueueWork({ id, owner, kind: 'session', requestHash: id, payload: { action: 'check', captureControls: true } });
    await actor.tick();

    expect(check).not.toHaveBeenCalled();
    expect(inspect).toHaveBeenCalledOnce();
    expect(browser.latchedPause).not.toBeNull();
    await expect(api.session(owner)).resolves.toMatchObject({ state: 'restricted', accountMarker: null });
  });

  it('normalizes latched sessions during batch delivery pause and preset contact settlement', async () => {
    const origin = 'https://www.zhipin.com';
    const profile = { ...liveBossProfile(origin), verified: true };
    const browser = new LatchedTestBrowser({
      engine: ready.engine, origin, profile,
      profileDirectory: directory, moliExecutable: '', headedFallback: false,
    });
    browser.blocked = false;
    const actor = new CareerWorker(
      { ...workerConfig(), DATABASE_URL: databaseUrl, CAREER_LOCAL_DATA_DIR: directory, BOSS_AUTOMATION: 'enabled' },
      { browserFor: () => browser, deliveryDelayMs: () => 0 },
    );
    worker = actor;

    const files = new ResumeFileStore(directory);
    const resumeText = '合成简历：全栈研发经历，熟悉 React 与 NestJS。';
    const stored = await files.put(owner, { bytes: Buffer.from(`${resumeText}\n`, 'utf8'), extension: 'txt' });
    const upload = await api.store.createUpload(owner, {
      filename: 'resume.txt', text: resumeText, warnings: [], storageKey: stored.storageKey,
      sha256: stored.sha256, byteSize: stored.byteSize, contentType: 'text/plain',
    });
    const resume = await api.store.saveResumeVersion(owner, {
      requestId: crypto.randomUUID(), requestHash: digest({ stagingId: upload.id }),
      stagingId: upload.id, label: '合成简历', text: resumeText,
      attachmentSha256: upload.sha256, byteSize: upload.byte_size, contentType: upload.content_type,
      originalName: upload.filename, storageKey: upload.storage_key, warnings: [], textSha256: textSha256(resumeText),
    });

    await api.store.writeSession(owner, { state: 'ready', engine: ready.engine, reason: null, accountMarker: ready.accountMarker });
    const sessionRow = await api.store.session(owner);
    const taskId = crypto.randomUUID();
    const task = await api.store.createTask(owner, {
      id: taskId, resume, policy: { roleTargets: ['fullstack'], cities: ['广州'], salaryUpperMinCnyMonthly: 18000, preferAiApplication: false, companyBlacklistKeywords: [] },
      model: { connectionId: crypto.randomUUID(), label: 'fixture-model' }, requestId: taskId, requestHash: `task:${taskId}`,
    });
    await api.store.pool.query("UPDATE app_career_work SET status='cancelled' WHERE task_id=$1 AND kind='scan'", [task.id]);
    await api.store.setTaskState(task.id, { phase: 'review' });

    const seedPosting = async (sitePostingId: string) => {
      const observed: ObservedPosting = {
        site: 'boss', sitePostingId, url: profile.postingUrl(sitePostingId),
        title: '全栈工程师', company: '示例自研公司', location: '广州·天河', salaryRaw: '18-25K',
        jdText: '负责全栈系统研发与测试。', companyProfileText: '公司直招。', identitySource: 'detail_link',
        nativeFilterEvidence: { searchKey: '广州:fullstack', controls: [{ label: 'city', selected: '广州', url: origin }] },
      };
      const snapshotHash = digest(observed);
      const postingId = await api.store.upsertPosting(owner, observed);
      const taskPostingId = crypto.randomUUID();
      await api.store.upsertTaskPosting(owner, {
        id: taskPostingId, taskId: task.id, postingId, observed, snapshotHash, disposition: 'eligible',
        decision: { disposition: 'eligible', reasons: [{ code: 'role_matched', evidence: [] }], salary: { raw: '18-25K', status: 'monthly', currency: 'CNY', monthlyLowerCny: 18000, monthlyUpperCny: 25000, monthsPerYear: null }, blacklistMatches: [] },
        match: null, greeting: { text: '您好，我对全栈开发岗位很感兴趣，期待进一步沟通。', factualClaims: [], uncertainties: [], modelAttribution: { kind: 'connection', connectionId: crypto.randomUUID(), model: 'fixture-model' } },
        existingRevision: null,
      });
      return { taskPostingId, snapshotHash };
    };

    // Part A: deliverConversation receives pause_session with live ready observation while browser latched.
    const p1 = await seedPosting('posting-batch-1');
    const latestTask = await api.store.getTask(owner, task.id);
    const approved = await api.store.approve(owner, {
      id: crypto.randomUUID(), requestId: crypto.randomUUID(), taskId: task.id, expectedTaskRevision: latestTask!.revision,
      resumeVersionId: resume.id,
      items: [{ id: crypto.randomUUID(), taskPostingId: p1.taskPostingId, postingSnapshotHash: p1.snapshotHash, greetingDraftRevision: 0, finalGreeting: '您好，我对全栈开发岗位很感兴趣，期待进一步沟通。', position: 0 }],
    });
    await api.store.pool.query("UPDATE app_career_work SET status='cancelled' WHERE task_id=$1 AND kind='preparation'", [task.id]);
    await actor.tick();
    await expect(api.session(owner)).resolves.toMatchObject({ state: 'restricted', accountMarker: null });
    await expect(api.batchView(owner, approved.batch.id)).resolves.toMatchObject({ state: 'paused', pauseReason: 'site_restricted' });
    await expect(api.resumeBatch(owner, approved.batch.id, { requestId: crypto.randomUUID(), expectedRevision: latestTask!.revision }))
      .rejects.toMatchObject({ status: 409 });

    // Part B: runPresetContact reconciles a returned ready session when latched.
    await api.store.cancelBatch(owner, approved.batch.id);
    browser.blocked = false;
    await api.store.writeSession(owner, {
      state: 'ready', engine: ready.engine, reason: null, accountMarker: ready.accountMarker, profileGeneration: sessionRow!.profile_generation,
    });
    const p2 = await seedPosting('posting-preset-2');
    await api.store.approveContacts(owner, task.id, {
      requestId: crypto.randomUUID(), expectedTaskRevision: (await api.store.getTask(owner, task.id))!.revision,
      items: [{ taskPostingId: p2.taskPostingId, snapshotHash: p2.snapshotHash }],
    });
    await actor.tick();
    await expect(api.session(owner)).resolves.toMatchObject({ state: 'restricted', accountMarker: null });
    await expect(api.listContacts(owner, task.id)).resolves.toMatchObject([{ state: 'unknown' }]);
  });
});
