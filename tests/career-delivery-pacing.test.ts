import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CareerWorker, randomDeliveryDelayMs } from '../apps/worker/src/career-worker';
import { CareerService } from '../apps/api/src/career';
import type { BossBrowser } from '../apps/worker/src/boss-browser';
import { ResumeFileStore } from '../packages/career/src/storage';
import { openDatabase } from '../packages/database/src/client';
import { migrateSqlite } from '../packages/database/src/migrate';
import { sqliteClient } from '../packages/database/src/sqlite';
import { digest, textSha256 } from '../packages/career/src/domain';
import { evaluatePosting } from '../packages/career/src/filters';
import {
  CAREER_DELIVERY_DELAY_MAX_MS, CAREER_DELIVERY_DELAY_MIN_MS, type CareerPolicy, type ObservedPosting,
} from '../packages/contracts/src/career';
import { apiConfig, workerConfig } from './fixtures';

const TEST_DATABASE = process.env.SQLITE_TEST_APP_URL ?? 'file:/tmp/interview-tests-app.sqlite';
const policy: CareerPolicy = {
  roleTargets: ['fullstack'], cities: ['广州'], salaryUpperMinCnyMonthly: 18000,
  preferAiApplication: false, companyBlacklistKeywords: [],
};

describe('career delivery pacing', () => {
  let dataDir: string;

  beforeAll(async () => {
    dataDir = await mkdtemp(join(tmpdir(), 'career-pacing-'));
  });

  afterAll(async () => {
    if (dataDir) await rm(dataDir, { recursive: true, force: true });
  });

  it('generates random inter-posting delays within 1–8 seconds inclusive', () => {
    expect(CAREER_DELIVERY_DELAY_MIN_MS).toBe(1000);
    expect(CAREER_DELIVERY_DELAY_MAX_MS).toBe(8000);
    for (let index = 0; index < 200; index += 1) {
      const delay = randomDeliveryDelayMs();
      expect(Number.isInteger(delay)).toBe(true);
      expect(delay).toBeGreaterThanOrEqual(1000);
      expect(delay).toBeLessThanOrEqual(8000);
    }
  });

  function createStubBrowser(events: Array<{ kind: string; sitePostingId: string; at: number }>, now: () => number) {
    const stub = {
      mutationsAllowed: true,
      ownsProfile: true,
      async inspectSession() {
        return { state: 'ready' as const, engine: 'moli' as const, detail: null, accountMarker: '0123456789abcdef', humanWindow: 'none' as const, limitation: null };
      },
      assertOwned() {},
      async closeBrowser() {
        events.push({ kind: 'close_browser', sitePostingId: '', at: now() });
      },
      async close() {
        events.push({ kind: 'close', sitePostingId: '', at: now() });
      },
      async initiateConversation(input: { postingUrl: string; sitePostingId: string }) {
        events.push({ kind: 'conversation', sitePostingId: input.sitePostingId, at: now() });
        return { outcome: 'confirmed' as const, reason: null, evidence: [{ observedAt: new Date().toISOString(), url: input.postingUrl, summary: 'confirmed' }] };
      },
      async sendOriginalResume(input: { postingUrl: string; sitePostingId: string }) {
        events.push({ kind: 'attachment', sitePostingId: input.sitePostingId, at: now() });
        return { outcome: 'confirmed' as const, reason: null, evidence: [{ observedAt: new Date().toISOString(), url: input.postingUrl, summary: 'confirmed' }] };
      },
      async clickPresetGreeting(input: { postingUrl: string; sitePostingId: string }) {
        events.push({ kind: 'preset_contact', sitePostingId: input.sitePostingId, at: now() });
        return { state: 'confirmed' as const, reason: null, evidence: [{ observedAt: new Date().toISOString(), url: input.postingUrl, summary: 'confirmed' }] };
      },
      async reconcileEffect(input: { postingUrl: string; sitePostingId: string }) {
        events.push({ kind: 'reconcile', sitePostingId: input.sitePostingId, at: now() });
        return { outcome: 'unknown' as const, reason: null, evidence: [] };
      },
    };
    return stub as unknown as BossBrowser;
  }

  async function seedOwnerTask(worker: CareerWorker, owner: string, count: number) {
    const store = worker.store;
    const files = new ResumeFileStore(dataDir);
    const text = '合成简历\n在全栈项目中负责 React 与 NestJS 接口、PostgreSQL 数据建模，并为关键功能编写自动化测试。';
    const bytes = Buffer.from(`${text}\n`, 'utf8');
    const stored = await files.put(owner, { bytes, extension: 'txt' });
    const upload = await store.createUpload(owner, {
      filename: 'synthetic-resume.txt', text, warnings: [], storageKey: stored.storageKey,
      sha256: stored.sha256, byteSize: stored.byteSize, contentType: 'text/plain',
    });
    const resume = await store.saveResumeVersion(owner, {
      requestId: crypto.randomUUID(),
      requestHash: digest({ kind: 'save-resume-version', stagingId: upload.id, label: '节流测试简历', text }),
      stagingId: upload.id, label: '节流测试简历', text,
      attachmentSha256: upload.sha256, byteSize: upload.byte_size, contentType: upload.content_type,
      originalName: upload.filename, storageKey: upload.storage_key, warnings: [], textSha256: textSha256(text),
    });
    await store.writeSession(owner, { state: 'ready', engine: 'moli', accountMarker: '0123456789abcdef', reason: null });
    const task = await store.createTask(owner, {
      id: crypto.randomUUID(), resume, policy, model: { connectionId: crypto.randomUUID(), label: 'fixture-model' },
      requestId: crypto.randomUUID(), requestHash: digest({ kind: 'create-career-task', owner }),
    });
    await store.pool.query("UPDATE app_career_work SET status='cancelled' WHERE task_id=$1 AND kind='scan'", [task.id]);
    const review = await store.setTaskState(task.id, { phase: 'review' });
    if (!review) throw new Error('TASK_REVIEW_FAILED');
    const seeded = [];
    for (let index = 0; index < count; index += 1) {
      const sitePostingId = `pacing-${owner.slice(0, 6)}-${index + 1}`;
      const observed: ObservedPosting = {
        site: 'boss', sitePostingId, url: `https://example.test/job_detail/${sitePostingId}.html`,
        title: `全栈工程师 ${index + 1}`, company: `示例自研科技 ${index + 1}`, location: '广州·天河',
        salaryRaw: '15-25K', jdText: '负责全栈应用开发：React 前端与 NestJS 后端，PostgreSQL 数据建模，编写自动化测试。',
        companyProfileText: '示例自研科技，自有研发团队，公司直招。', identitySource: 'detail_link',
        nativeFilterEvidence: { searchKey: '广州:fullstack', controls: [{ label: 'city', selected: '广州', url: 'https://example.test/' }] },
      };
      const snapshotHash = digest(observed);
      const postingId = await store.upsertPosting(owner, observed);
      const taskPostingId = crypto.randomUUID();
      const decision = evaluatePosting({ policy, posting: observed });
      await store.upsertTaskPosting(owner, {
        id: taskPostingId, taskId: task.id, postingId, observed, snapshotHash,
        disposition: decision.disposition, decision, match: null,
        greeting: { text: '您好，我在简历中说明了全栈开发经历，希望进一步沟通这个岗位。', factualClaims: [], uncertainties: [], modelAttribution: { kind: 'connection', connectionId: crypto.randomUUID(), model: 'fixture-model' } },
        existingRevision: null,
      });
      seeded.push({ taskPostingId, postingId, snapshotHash, sitePostingId });
    }
    return { resume, task: review, seeded };
  }

  it('paces consecutive batch deliveries without delaying between conversation and attachment of the same posting, and skips delay on reconcile', async () => {
    const owner = crypto.randomUUID();
    let clock = 10_000;
    const events: Array<{ kind: string; sitePostingId: string; at: number }> = [];
    const sleeps: number[] = [];
    const delays = [3500, 6200];
    const worker = new CareerWorker(
      { ...workerConfig(), DATABASE_URL: TEST_DATABASE, CAREER_LOCAL_DATA_DIR: dataDir, BOSS_AUTOMATION: 'enabled' },
      {
        browserFor: () => createStubBrowser(events, () => clock),
        deliveryDelayMs: () => delays.shift() ?? 4000,
        now: () => clock,
        sleep: async ms => { sleeps.push(ms); clock += ms; },
      },
    );
    try {
      const { resume, task, seeded } = await seedOwnerTask(worker, owner, 3);
      const approved = await worker.store.approve(owner, {
        id: crypto.randomUUID(), requestId: crypto.randomUUID(), taskId: task.id,
        expectedTaskRevision: task.revision, resumeVersionId: resume.id,
        items: seeded.slice(0, 2).map((item, position) => ({
          id: crypto.randomUUID(), position, taskPostingId: item.taskPostingId, postingSnapshotHash: item.snapshotHash,
          greetingDraftRevision: 0, finalGreeting: '您好，我在简历中说明了全栈开发经历，希望进一步沟通这个岗位。',
        })),
      });
      await worker.store.pool.query("UPDATE app_career_work SET status='cancelled' WHERE task_id=$1 AND kind='preparation'", [task.id]);

      await worker.tick();
      await worker.tick();
      expect(events).toHaveLength(4);
      // Posting 1 starts immediately (clock = 10_000) and sends attachment immediately without inter-posting delay.
      expect(events[0]).toMatchObject({ kind: 'conversation', at: 10_000 });
      expect(events[1]).toMatchObject({ kind: 'attachment', sitePostingId: events[0]!.sitePostingId, at: 10_000 });
      // Posting 2 waits the scheduled 3500ms after posting 1 finished.
      expect(events[2]).toMatchObject({ kind: 'conversation', at: 13_500 });
      expect(events[3]).toMatchObject({ kind: 'attachment', sitePostingId: events[2]!.sitePostingId, at: 13_500 });
      expect(sleeps.reduce((sum, item) => sum + item, 0)).toBe(3500);

      // Read-only reconcile executes immediately without waiting for the 6200ms post-delivery cooldown.
      const reconcileItemId = (await worker.store.batchItems(owner, approved.batch.id))[0]!.id;
      await worker.store.enqueueWork({
        id: crypto.randomUUID(), owner, kind: 'delivery', taskId: task.id, batchId: approved.batch.id,
        batchItemId: reconcileItemId, requestHash: `reconcile:${reconcileItemId}`, payload: { action: 'reconcile' },
      });
      await worker.tick();
      expect(events[4]).toMatchObject({ kind: 'reconcile', at: 13_500 });
      expect(events.filter(event => event.kind === 'close_browser' || event.kind === 'close')).toHaveLength(0);
    } finally {
      await worker.store.pool.query("UPDATE app_career_work SET status='cancelled' WHERE owner=$1 AND status IN ('queued','processing')", [owner]);
      await worker.close();
    }
  });

  it('paces consecutive preset contact deliveries and aborts cleanly when cancelled or closing during wait', async () => {
    const owner = crypto.randomUUID();
    let clock = 20_000;
    const events: Array<{ kind: string; sitePostingId: string; at: number }> = [];
    let worker!: CareerWorker;
    let onSleep: (() => Promise<void> | void) | null = null;
    worker = new CareerWorker(
      { ...workerConfig(), DATABASE_URL: TEST_DATABASE, CAREER_LOCAL_DATA_DIR: dataDir, BOSS_AUTOMATION: 'enabled' },
      {
        browserFor: () => createStubBrowser(events, () => clock),
        deliveryDelayMs: () => 5000,
        now: () => clock,
        sleep: async ms => {
          clock += ms;
          if (onSleep) await onSleep();
        },
      },
    );
    try {
      const { resume, task, seeded } = await seedOwnerTask(worker, owner, 3);
      await worker.store.approveContacts(owner, task.id, {
        requestId: crypto.randomUUID(),
        expectedTaskRevision: task.revision,
        items: seeded.slice(0, 2).map(item => ({ taskPostingId: item.taskPostingId, snapshotHash: item.snapshotHash })),
      });

      await worker.tick();
      await worker.tick();
      expect(events).toHaveLength(2);
      expect(events[0]).toMatchObject({ kind: 'preset_contact', at: 20_000 });
      expect(events[1]).toMatchObject({ kind: 'preset_contact', at: 25_000 });

      // Cancelling the batch during the wait aborts before dispatching the posting.
      const batch = await worker.store.approve(owner, {
        id: crypto.randomUUID(), requestId: crypto.randomUUID(), taskId: task.id,
        expectedTaskRevision: task.revision, resumeVersionId: resume.id,
        items: [{
          id: crypto.randomUUID(), position: 0, taskPostingId: seeded[2]!.taskPostingId,
          postingSnapshotHash: seeded[2]!.snapshotHash, greetingDraftRevision: 0,
          finalGreeting: '您好，我在简历中说明了全栈开发经历，希望进一步沟通这个岗位。',
        }],
      });
      await worker.store.pool.query("UPDATE app_career_work SET status='cancelled' WHERE task_id=$1 AND kind='preparation'", [task.id]);
      onSleep = async () => {
        onSleep = null;
        await worker.store.cancelBatch(owner, batch.batch.id);
      };
      await worker.tick();
      expect(events).toHaveLength(2);
      expect(events.filter(event => event.kind === 'close_browser' || event.kind === 'close')).toHaveLength(0);
    } finally {
      await worker.store.pool.query("UPDATE app_career_work SET status='cancelled' WHERE owner=$1 AND status IN ('queued','processing')", [owner]);
      await worker.close();
    }

    // Closing the worker during the wait returns the work row to 'queued' via CareerWorkRetry.
    const closingOwner = crypto.randomUUID();
    let closingClock = 30_000;
    const closingEvents: Array<{ kind: string; sitePostingId: string; at: number }> = [];
    let closingWorker!: CareerWorker;
    let firstSleep = true;
    let closePromise: Promise<void> | null = null;
    closingWorker = new CareerWorker(
      { ...workerConfig(), DATABASE_URL: TEST_DATABASE, CAREER_LOCAL_DATA_DIR: dataDir, BOSS_AUTOMATION: 'enabled' },
      {
        browserFor: () => createStubBrowser(closingEvents, () => closingClock),
        deliveryDelayMs: () => 5000,
        now: () => closingClock,
        sleep: async ms => {
          closingClock += ms;
          if (!firstSleep) {
            firstSleep = true;
            closePromise = closingWorker.close();
          }
        },
      },
    );
    const verifyDb = openDatabase(TEST_DATABASE);
    try {
      const { task, seeded } = await seedOwnerTask(closingWorker, closingOwner, 2);
      await closingWorker.store.approveContacts(closingOwner, task.id, {
        requestId: crypto.randomUUID(),
        expectedTaskRevision: task.revision,
        items: seeded.map(item => ({ taskPostingId: item.taskPostingId, snapshotHash: item.snapshotHash })),
      });
      await closingWorker.tick();
      firstSleep = false;
      await closingWorker.tick();
      if (closePromise) await closePromise;
      expect(closingEvents.filter(event => event.kind === 'preset_contact')).toHaveLength(1);
      const queued = await verifyDb.pool.query(
        "SELECT status, failure FROM app_career_work WHERE owner=$1 AND kind='delivery' AND status='queued'",
        [closingOwner],
      );
      expect(queued.rows).toHaveLength(1);
      expect(queued.rows[0]?.failure).toBe('WORKER_CLOSING');
    } finally {
      await verifyDb.pool.query("UPDATE app_career_work SET status='cancelled' WHERE owner=$1 AND status IN ('queued','processing')", [closingOwner]).catch(() => {});
      await verifyDb.pool.end();
      await closingWorker.close().catch(() => {});
    }
  });

  it('keeps browser open after delivery finishes even with short heartbeat, and only closes when a competing actor steals the lease', async () => {
    const owner = crypto.randomUUID();
    const events: Array<{ kind: string; sitePostingId: string; at: number }> = [];
    const worker = new CareerWorker(
      { ...workerConfig(), DATABASE_URL: TEST_DATABASE, CAREER_LOCAL_DATA_DIR: dataDir, BOSS_AUTOMATION: 'enabled' },
      {
        browserFor: () => createStubBrowser(events, () => Date.now()),
        leaseSeconds: 0.1,
        deliveryDelayMs: () => 0,
      },
    );
    try {
      const { resume, task, seeded } = await seedOwnerTask(worker, owner, 2);
      await worker.store.approve(owner, {
        id: crypto.randomUUID(), requestId: crypto.randomUUID(), taskId: task.id,
        expectedTaskRevision: task.revision, resumeVersionId: resume.id,
        items: [{
          id: crypto.randomUUID(), position: 0, taskPostingId: seeded[0]!.taskPostingId,
          postingSnapshotHash: seeded[0]!.snapshotHash, greetingDraftRevision: 0,
          finalGreeting: '您好，我在简历中说明了全栈开发经历，希望进一步沟通这个岗位。',
        }],
      });
      await worker.store.pool.query("UPDATE app_career_work SET status='cancelled' WHERE task_id=$1 AND kind='preparation'", [task.id]);
      await worker.tick();
      await new Promise(resolve => setTimeout(resolve, 350));
      expect(events.filter(event => event.kind === 'close_browser' || event.kind === 'close')).toHaveLength(0);

      // Simulate another worker stealing the lease while delivery is waiting to pace.
      const thiefOwner = crypto.randomUUID();
      let thiefClock = 40_000;
      const thiefEvents: Array<{ kind: string; sitePostingId: string; at: number }> = [];
      let stole = false;
      const thiefWorker = new CareerWorker(
        { ...workerConfig(), DATABASE_URL: TEST_DATABASE, CAREER_LOCAL_DATA_DIR: dataDir, BOSS_AUTOMATION: 'enabled' },
        {
          browserFor: () => createStubBrowser(thiefEvents, () => thiefClock),
          deliveryDelayMs: () => 1000,
          now: () => thiefClock,
          sleep: async ms => {
            thiefClock += ms;
            if (!stole) {
              stole = true;
              await thiefWorker.store.pool.query(
                "UPDATE app_career_work SET lease_generation=lease_generation+1 WHERE owner=$1 AND kind='delivery' AND status='processing'",
                [thiefOwner],
              );
            }
          },
        },
      );
      try {
        const seededThief = await seedOwnerTask(thiefWorker, thiefOwner, 2);
        await thiefWorker.store.approveContacts(thiefOwner, seededThief.task.id, {
          requestId: crypto.randomUUID(),
          expectedTaskRevision: seededThief.task.revision,
          items: seededThief.seeded.map(item => ({ taskPostingId: item.taskPostingId, snapshotHash: item.snapshotHash })),
        });
        await thiefWorker.tick();
        await thiefWorker.tick();
        expect(thiefEvents.filter(event => event.kind === 'close_browser')).toHaveLength(1);
        expect(thiefEvents.filter(event => event.kind === 'preset_contact')).toHaveLength(1);
      } finally {
        await thiefWorker.store.pool.query("UPDATE app_career_work SET status='cancelled' WHERE owner=$1 AND status IN ('queued','processing')", [thiefOwner]);
        await thiefWorker.close();
      }
    } finally {
      await worker.store.pool.query("UPDATE app_career_work SET status='cancelled' WHERE owner=$1 AND status IN ('queued','processing')", [owner]);
      await worker.close();
    }
  });

  it('settles queued and dispatching contacts on session clear and allows fresh re-approval', async () => {
    const owner = crypto.randomUUID();
    const events: Array<{ kind: string; sitePostingId: string; at: number }> = [];
    const worker = new CareerWorker(
      { ...workerConfig(), DATABASE_URL: TEST_DATABASE, CAREER_LOCAL_DATA_DIR: dataDir, BOSS_AUTOMATION: 'enabled' },
      { browserFor: () => createStubBrowser(events, () => Date.now()), deliveryDelayMs: () => 0 },
    );
    try {
      const { task, seeded } = await seedOwnerTask(worker, owner, 2);
      await worker.store.approveContacts(owner, task.id, {
        requestId: crypto.randomUUID(),
        expectedTaskRevision: task.revision,
        items: seeded.map(item => ({ taskPostingId: item.taskPostingId, snapshotHash: item.snapshotHash })),
      });
      const contacts = await worker.store.contacts(owner, task.id);
      expect(contacts).toHaveLength(2);
      await worker.store.pool.query("UPDATE app_career_contacts SET state='dispatching' WHERE id=$1", [contacts[0]!.id]);

      await worker.store.beginSessionClear(owner);
      const settled = await worker.store.contacts(owner, task.id);
      const first = settled.find(row => row.id === contacts[0]!.id);
      const second = settled.find(row => row.id === contacts[1]!.id);
      expect(first).toMatchObject({ state: 'unknown', reason: 'session_cleared' });
      expect(second).toMatchObject({ state: 'cancelled', reason: 'session_cleared' });
      expect(await worker.store.applicationState(owner, contacts[0]!.posting_id)).toBe('unknown');
      expect(await worker.store.applicationState(owner, contacts[1]!.posting_id)).toBe('conversation_failed');
      const remainingWork = await worker.store.pool.query(
        "SELECT count(*) AS total FROM app_career_work WHERE owner=$1 AND kind='delivery' AND status IN ('queued','processing')",
        [owner],
      );
      expect(remainingWork.rows[0]?.total).toBe(0);

      // After session recovery, the cancelled posting can be re-approved while the unknown one stays blocked.
      await worker.store.bumpSessionGeneration(owner);
      await worker.store.writeSession(owner, { state: 'ready', engine: 'moli', accountMarker: 'fedcba9876543210', reason: null });
      await expect(worker.store.approveContacts(owner, task.id, {
        requestId: crypto.randomUUID(),
        expectedTaskRevision: task.revision,
        items: [{ taskPostingId: seeded[0]!.taskPostingId, snapshotHash: seeded[0]!.snapshotHash }],
      })).rejects.toMatchObject({ code: 'ALREADY_RESERVED' });
      const reapproved = await worker.store.approveContacts(owner, task.id, {
        requestId: crypto.randomUUID(),
        expectedTaskRevision: task.revision,
        items: [{ taskPostingId: seeded[1]!.taskPostingId, snapshotHash: seeded[1]!.snapshotHash }],
      });
      expect(reapproved).toBeTruthy();
    } finally {
      await worker.store.pool.query("UPDATE app_career_work SET status='cancelled' WHERE owner=$1 AND status IN ('queued','processing')", [owner]);
      await worker.close();
    }
  });

  it('settles contact and work as failed when BOSS account switches during pacing and allows re-approval', async () => {
    const owner = crypto.randomUUID();
    let clock = 50_000;
    const events: Array<{ kind: string; sitePostingId: string; at: number }> = [];
    let switched = false;
    let worker!: CareerWorker;
    worker = new CareerWorker(
      { ...workerConfig(), DATABASE_URL: TEST_DATABASE, CAREER_LOCAL_DATA_DIR: dataDir, BOSS_AUTOMATION: 'enabled' },
      {
        browserFor: () => createStubBrowser(events, () => clock),
        deliveryDelayMs: () => 2000,
        now: () => clock,
        sleep: async ms => {
          clock += ms;
          if (!switched) {
            switched = true;
            await worker.store.writeSession(owner, { state: 'ready', engine: 'moli', accountMarker: 'aaaaaaaaaaaaaaaa', reason: null });
          }
        },
      },
    );
    try {
      const { task, seeded } = await seedOwnerTask(worker, owner, 2);
      await worker.store.approveContacts(owner, task.id, {
        requestId: crypto.randomUUID(),
        expectedTaskRevision: task.revision,
        items: seeded.map(item => ({ taskPostingId: item.taskPostingId, snapshotHash: item.snapshotHash })),
      });
      await worker.tick();
      switched = false;
      await worker.tick();
      expect(events.filter(event => event.kind === 'preset_contact')).toHaveLength(1);
      const contacts = await worker.store.contacts(owner, task.id);
      const second = contacts[1]!;
      expect(second.state).toBe('failed');
      expect(second.reason).toBe('approval_session_changed');
      expect(await worker.store.applicationState(owner, second.posting_id)).toBe('conversation_failed');
      const works = await worker.store.pool.query(
        "SELECT status, failure FROM app_career_work WHERE owner=$1 AND kind='delivery' AND payload->>'contactId'=$2",
        [owner, second.id],
      );
      expect(works.rows[0]).toMatchObject({ status: 'failed', failure: 'approval_session_changed' });

      // Can re-approve the failed contact under the new account.
      await expect(worker.store.approveContacts(owner, task.id, {
        requestId: crypto.randomUUID(),
        expectedTaskRevision: task.revision,
        items: [{ taskPostingId: seeded[1]!.taskPostingId, snapshotHash: seeded[1]!.snapshotHash }],
      })).resolves.toBeTruthy();
    } finally {
      await worker.store.pool.query("UPDATE app_career_work SET status='cancelled' WHERE owner=$1 AND status IN ('queued','processing')", [owner]);
      await worker.close();
    }
  });

  it('persists delivery pacing across worker restarts and updates contacted counts after initiating contact', async () => {
    const owner = crypto.randomUUID();
    let clock = 100_000;
    const events: Array<{ kind: string; sitePostingId: string; at: number }> = [];
    const api = new CareerService({ ...apiConfig(), DATABASE_URL: TEST_DATABASE, CAREER_LOCAL_DATA_DIR: dataDir, BOSS_AUTOMATION: 'enabled' });
    const worker1 = new CareerWorker(
      { ...workerConfig(), DATABASE_URL: TEST_DATABASE, CAREER_LOCAL_DATA_DIR: dataDir, BOSS_AUTOMATION: 'enabled' },
      {
        browserFor: () => createStubBrowser(events, () => clock),
        deliveryDelayMs: () => 5000,
        now: () => clock,
        sleep: async ms => { clock += ms; },
      },
    );
    let worker2: CareerWorker | null = null;
    try {
      const { task, seeded } = await seedOwnerTask(worker1, owner, 2);
      const beforeTask = await api.getTask(owner, task.id);
      expect(beforeTask.shortlistCount).toBe(2);
      expect(beforeTask.duplicateCount).toBe(0);

      await api.approveContacts(owner, task.id, {
        requestId: crypto.randomUUID(),
        expectedTaskRevision: task.revision,
        items: seeded.map(item => ({ taskPostingId: item.taskPostingId, snapshotHash: item.snapshotHash })),
      });
      await worker1.tick();
      expect(events.filter(event => event.kind === 'preset_contact')).toHaveLength(1);
      expect(events[0]!.at).toBe(100_000);
      await worker1.close();

      // Simulate restart 200ms later on a fresh CareerWorker instance sharing the same SQLite database.
      clock += 200;
      worker2 = new CareerWorker(
        { ...workerConfig(), DATABASE_URL: TEST_DATABASE, CAREER_LOCAL_DATA_DIR: dataDir, BOSS_AUTOMATION: 'enabled' },
        {
          browserFor: () => createStubBrowser(events, () => clock),
          deliveryDelayMs: () => 5000,
          now: () => clock,
          sleep: async ms => { clock += ms; },
        },
      );
      await worker2.tick();
      const contactEvents = events.filter(event => event.kind === 'preset_contact');
      expect(contactEvents).toHaveLength(2);
      expect(contactEvents[1]!.at).toBe(105_000);

      const afterTask = await api.getTask(owner, task.id);
      expect(afterTask.shortlistCount).toBe(0);
      expect(afterTask.duplicateCount).toBe(2);
      const afterPostings = await api.listPostings(owner, task.id);
      expect(afterPostings.every(row => row.decision.reasons.some(reason => reason.code === 'already_contacted'))).toBe(true);
    } finally {
      await api.store.pool.query("UPDATE app_career_work SET status='cancelled' WHERE owner=$1 AND status IN ('queued','processing')", [owner]).catch(() => {});
      await worker1.close().catch(() => {});
      await worker2?.close().catch(() => {});
      await api.close();
    }
  });

  it('isolates pre-dispatch errors in runPresetContact so the task stays active and the contact can be retried', async () => {
    const owner = crypto.randomUUID();
    const clock = 200_000;
    const events: Array<{ kind: string; sitePostingId: string; at: number }> = [];
    const worker = new CareerWorker(
      { ...workerConfig(), DATABASE_URL: TEST_DATABASE, CAREER_LOCAL_DATA_DIR: dataDir, BOSS_AUTOMATION: 'enabled' },
      {
        browserFor: () => createStubBrowser(events, () => clock),
        deliveryDelayMs: () => 1000,
        now: () => clock,
        sleep: async () => {},
      },
    );
    const originalNextDeliveryAfter = worker.store.nextDeliveryAfter.bind(worker.store);
    try {
      const { task, seeded } = await seedOwnerTask(worker, owner, 1);
      await worker.store.approveContacts(owner, task.id, {
        requestId: crypto.randomUUID(),
        expectedTaskRevision: task.revision,
        items: [{ taskPostingId: seeded[0]!.taskPostingId, snapshotHash: seeded[0]!.snapshotHash }],
      });

      worker.store.nextDeliveryAfter = async () => {
        throw new Error('no such table: app_career_delivery_pacing');
      };
      await worker.tick();

      expect(events.filter(event => event.kind === 'preset_contact')).toHaveLength(0);
      const taskAfterFailure = await worker.store.getTask(owner, task.id);
      expect(taskAfterFailure?.status).toBe('active');
      expect(taskAfterFailure?.phase).toBe('review');
      expect(taskAfterFailure?.error).toBeNull();

      const contactsAfterFailure = await worker.store.contacts(owner, task.id);
      expect(contactsAfterFailure).toHaveLength(1);
      const failedContact = contactsAfterFailure[0]!;
      expect(failedContact.state).toBe('failed');
      expect(failedContact.reason).toBe('pre_dispatch_error');
      expect(failedContact.evidence.length).toBeGreaterThan(0);
      expect(await worker.store.applicationState(owner, failedContact.posting_id)).toBe('conversation_failed');

      const works = await worker.store.pool.query(
        "SELECT status, failure FROM app_career_work WHERE owner=$1 AND kind='delivery' AND payload->>'contactId'=$2",
        [owner, failedContact.id],
      );
      expect(works.rows[0]).toMatchObject({ status: 'failed', failure: 'no such table: app_career_delivery_pacing' });

      worker.store.nextDeliveryAfter = originalNextDeliveryAfter;
      await worker.store.retryContact(owner, task.id, failedContact.id, {
        requestId: crypto.randomUUID(),
        expectedUpdatedAt: failedContact.updated_at.toISOString(),
      });
      await worker.tick();

      expect(events.filter(event => event.kind === 'preset_contact')).toHaveLength(1);
      const contactsAfterRetry = await worker.store.contacts(owner, task.id);
      expect(contactsAfterRetry[0]?.state).toBe('confirmed');
    } finally {
      worker.store.nextDeliveryAfter = originalNextDeliveryAfter;
      await worker.store.pool.query("UPDATE app_career_work SET status='cancelled' WHERE owner=$1 AND status IN ('queued','processing')", [owner]).catch(() => {});
      await worker.close();
    }
  });

  it('runs concurrent migrateSqlite calls safely and creates missing app_career_delivery_pacing', async () => {
    const dbUrl = `file:${join(dataDir, 'concurrent-migrate.sqlite')}`;
    await migrateSqlite(dbUrl, 'app');
    const client = sqliteClient(dbUrl);
    try {
      client.exec('DROP TABLE app_career_delivery_pacing');
    } finally {
      client.close();
    }

    await Promise.all([migrateSqlite(dbUrl, 'app'), migrateSqlite(dbUrl, 'app')]);

    const verifyClient = sqliteClient(dbUrl);
    try {
      const row = verifyClient.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='app_career_delivery_pacing'").get();
      expect(row).toEqual({ name: 'app_career_delivery_pacing' });
    } finally {
      verifyClient.close();
    }
  });
});
