// Maintained local command: open the production Patchright BOSS session once, keep the single controller
// while a human logs in or clears a verification, observe it without navigating, and close on a signal.
// It never sends, never navigates after the first open, never prints URLs with query strings, cookies or
// profile contents, and never writes business tables: the Worker remains the only writer of app rows.
//
//   pnpm boss:login                          # newest owner profile recorded in app.career_browser_sessions
//   pnpm boss:login -- --owner <id>           # explicit owner (the interview_identity cookie value)
import { openDatabase } from '../packages/database/src/client';
import { careerDataDir, BrowserProfileStore } from '../packages/career/src/storage';
import { CareerStore } from '../packages/career/src/store';
import { readWorkerConfig } from '../packages/config/src/index';
import { BossBrowser, BrowserUnavailable, liveBossProfile, redactError, redactUrl, type ObservedSession } from '../apps/worker/src/boss-browser';

const config = readWorkerConfig();
const engine = config.BOSS_BROWSER_ENGINE;
const profileStore = new BrowserProfileStore(careerDataDir(config));
const profile = liveBossProfile(config.BOSS_SITE_ORIGIN);
const database = openDatabase(config.DATABASE_URL);
const careerStore = new CareerStore(database.pool);

function isMissingTable(error: unknown, table: string) {
  return error instanceof Error && new RegExp(`no such table:\\s*${table}\\b`, 'i').test(error.message);
}

async function throwPaused(): Promise<never> {
  await database.pool.end().catch(() => {});
  throw new Error('BOSS_AUTOMATION_PAUSED: human recovery required; no browser was opened.');
}

async function ownerArgument() {
  const index = process.argv.indexOf('--owner');
  if (index < 0) return undefined;
  const value = process.argv[index + 1];
  if (!value || value.startsWith('--')) {
    process.stderr.write('boss_login_invalid_owner: --owner requires an owner id\n');
    await database.pool.end().catch(() => {});
    process.exit(1);
  }
  return value;
}

/** The profile path is derived from an owner id, so an existing session row names the profile to reuse. */
async function newestOwner() {
  try {
    const result = await database.pool.query("SELECT owner FROM app_career_browser_sessions WHERE site='boss' ORDER BY observed_at DESC LIMIT 1");
    const owner = result.rows[0]?.owner;
    return typeof owner === 'string' ? owner : null;
  } catch (error) {
    if (isMissingTable(error, 'app_career_browser_sessions')) return null;
    await database.pool.end().catch(() => {});
    throw error;
  }
}

/** Redacted session line: state, driver, window and the fixed limitation text only. */
function describe(observed: ObservedSession) {
  return {
    state: observed.state,
    engine: observed.engine,
    humanWindow: observed.humanWindow,
    accountObserved: observed.accountMarker !== null,
    detail: observed.detail,
    limitation: observed.limitation,
  };
}

/** Fail closed on any unexpected DB or schema error so a persisted pause can never be bypassed. */
async function modeOverrideFor(owner: string) {
  try {
    return await careerStore.automationModeOverride(owner);
  } catch (error) {
    if (isMissingTable(error, 'app_career_automation_settings')) return null;
    await database.pool.end().catch(() => {});
    throw error;
  }
}

const owner = (await ownerArgument()) ?? await newestOwner();
if (!owner) {
  if (config.BOSS_AUTOMATION === 'paused') await throwPaused();
  process.stderr.write('boss_login_no_owner: open the app once so a BOSS session row exists, or pass --owner <id>\n');
  await database.pool.end();
  process.exit(1);
}
const effectiveMode = (await modeOverrideFor(owner)) ?? config.BOSS_AUTOMATION;
if (effectiveMode === 'paused') await throwPaused();

let browser: BossBrowser | null = null;
let closing = false;
let timer: NodeJS.Timeout | undefined;
async function shutdown(signal: string, code = 0) {
  if (closing) return;
  closing = true;
  if (timer) clearInterval(timer);
  process.stdout.write(`boss_login_closing ${JSON.stringify({ signal })}\n`);
  // Closing releases the persistent context and the profile lock, so no second controller stays behind.
  await browser?.close().catch(() => {});
  await database.pool.end().catch(() => {});
  process.exit(code);
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => void shutdown(signal));

let startupStage: 'startup' | 'opened' = 'startup';
try {
  // The private per-owner profile is prepared before the browser so a storage failure is a real startup
  // failure, not a page that merely cannot be classified.
  browser = new BossBrowser({
    engine,
    origin: config.BOSS_SITE_ORIGIN,
    profile,
    profileDirectory: await profileStore.prepare(owner, engine),
    moliExecutable: config.BOSS_MOLI_EXECUTABLE,
    headedFallback: config.BOSS_HEADED_FALLBACK === 'on',
  });
  const opened = await browser.openSession();
  // The open decision uses the lifecycle result recorded by the open itself, never the page URL: a
  // navigation can commit and still fail its DOMContentLoaded wait, and that is a startup failure.
  // No recorded lifecycle means the open never completed, so it can never be reported as opened.
  const lifecycle = browser.openLifecycle ?? { status: 'failed' as const, initialNavigation: 'not_required' as const, detail: null };
  if (lifecycle.status === 'failed') {
    process.stderr.write(`boss_login_failed ${JSON.stringify({ ...describe(opened), code: 'BROWSER_UNAVAILABLE', stage: 'startup', initialNavigation: lifecycle.initialNavigation })}\n`);
    await shutdown('startup_failure', 1);
  }
  startupStage = 'opened';
  process.stdout.write(`boss_login_opened ${JSON.stringify({ ...describe(opened), initialNavigation: lifecycle.initialNavigation, loadedPage: browser.managedPageLoaded, entry: redactUrl(profile.entryUrl), mutationsAllowed: browser.mutationsAllowed })}\n`);
  if (opened.state === 'unavailable') {
    process.stderr.write(`boss_login_unclassified ${JSON.stringify({ ...describe(opened), note: '页面已打开但选择器未能分类，保留窗口供人工处理；这不表示已登录或可操作。' })}\n`);
  }
  if (browser.mutationsAllowed) {
    process.stderr.write('boss_login_unverified_profile_changed: the live site profile must stay unverified\n');
    await shutdown('profile_mismatch', 1);
  }

  // Login and any verification happen in the held window. Repeated observations are read-only and never
  // lift a latched pause: only the app's explicit session check may do that. A state change prints once.
  let previous = opened.state;
  let observing = false;
  const controller = browser;
  timer = setInterval(() => {
    if (observing) return;
    observing = true;
    void (async () => {
      try {
        const mode = (await careerStore.automationModeOverride(owner)) ?? config.BOSS_AUTOMATION;
        if (mode === 'paused') return;
        const observed = await controller.inspectSession();
        if (observed.state !== previous) {
          previous = observed.state;
          process.stdout.write(`boss_login_state ${JSON.stringify(describe(observed))}\n`);
        }
      } catch {}
      finally { observing = false; }
    })();
  }, 10000);
} catch (error) {
  // Profile preparation or the open itself threw: a lifecycle failure, so nothing is claimed as opened.
  process.stderr.write(`boss_login_failed ${JSON.stringify({ ...describe({
    state: 'unavailable', detail: redactError(error), accountMarker: null, engine, humanWindow: 'none', limitation: null,
  }), code: error instanceof BrowserUnavailable ? error.code : 'UNEXPECTED', stage: startupStage, initialNavigation: browser?.openLifecycle?.initialNavigation ?? 'not_required' })}\n`);
  await shutdown('startup_failure', 1);
}
