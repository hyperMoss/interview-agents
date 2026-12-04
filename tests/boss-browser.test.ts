import { EventEmitter } from 'node:events';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { accountMarkerFor, BossBrowser, canonicalUrl, liveBossProfile, navigationLoopStatus, postingIdFromUrl, redactError, redactUrl, type ManagedContext, type ManagedLocator, type ManagedPage } from '../apps/worker/src/boss-browser';
import { reconcileLatchedSession } from '../apps/worker/src/career-worker';

function fakeBrowser(initialUrl = 'https://www.zhipin.com/') {
  const origin = 'https://www.zhipin.com';
  const profile = liveBossProfile(origin);
  const browser = new BossBrowser({ engine: 'playwright', origin, profile, profileDirectory: '', moliExecutable: '', headedFallback: false });
  const events = new EventEmitter();
  const mainFrame = {};
  let url = initialUrl;
  let closed = false;
  let onReadyRead: (() => void | Promise<void>) | null = null;
  function setUrl(path: string) {
    url = new URL(path, origin).href;
  }
  function emitRequest(options: { path: string; document: boolean; frame?: object; throwOnFrame?: boolean }) {
    const requestUrl = new URL(options.path, origin).href;
    const request = {
      isNavigationRequest: () => options.document,
      frame: () => {
        if (options.throwOnFrame) throw new Error('Request frame unavailable');
        return options.frame ?? mainFrame;
      },
      url: () => requestUrl,
      method: () => 'GET',
      headers: () => ({}),
      postData: () => null,
    };
    events.emit('request', request);
    return request;
  }
  function navigate(path: string, document: boolean) {
    setUrl(path);
    emitRequest({ path, document });
    events.emit('framenavigated', mainFrame);
  }
  const goto = vi.fn(async (path: string) => navigate(path, true));
  function unexpected(): never { throw new Error('Unexpected fake page operation'); }
  const page: ManagedPage = {
    url: () => url, mainFrame: () => mainFrame, isClosed: () => closed, goto,
    on: events.on.bind(events), off: events.off.bind(events), once: events.once.bind(events),
    bringToFront: unexpected, click: unexpected, content: unexpected, waitForFunction: unexpected,
    waitForLoadState: unexpected, waitForSelector: unexpected, waitForTimeout: unexpected,
    locator: (selector: string) => {
      const locator = {
        visible: () => locator,
        count: async () => {
          if (selector === profile.selectors.readyIndicator && onReadyRead) await onReadyRead();
          return Number(selector === profile.selectors.readyIndicator);
        },
        innerText: async () => '',
      };
      return locator as ManagedLocator;
    },
    close: async () => { closed = true; events.emit('close'); },
  };
  return {
    browser, page, events, mainFrame, setUrl, emitRequest, navigate, goto,
    setOnReadyRead(hook: (() => void | Promise<void>) | null) { onReadyRead = hook; },
  };
}

describe('main-frame navigation tracking', () => {
  afterEach(() => vi.useRealTimers());

  it('applies both loop thresholds within a 12-second window', () => {
    const now = 20000;
    const distinct = Array.from({ length: 6 }, (_, index) => ({ at: now - 12000 + index, path: `/${index}` }));
    expect(navigationLoopStatus(distinct, now)).toMatchObject({ total: 6, maxRepeated: 1, looping: true });
    expect(navigationLoopStatus(distinct.slice(0, 5), now)).toMatchObject({ total: 5, maxRepeated: 1, looping: false });
    expect(navigationLoopStatus(distinct.slice(0, 4).map(sample => ({ ...sample, path: '/same' })), now))
      .toMatchObject({ total: 4, maxRepeated: 4, looping: true });
    const recovery = [{ at: now + 12001, path: '/recover' }, { at: now + 12002, path: '/jobs' }];
    expect(navigationLoopStatus([...distinct, ...recovery], now + 12002))
      .toEqual({ recent: recovery, total: 2, maxRepeated: 1, looping: false });
  });

  it('ignores same-document navigations without a document request', async () => {
    const { browser, page, navigate } = fakeBrowser();
    browser['adoptPage'](page);
    for (let index = 0; index < 8; index++) navigate(`/web/geek/job?query=${index}`, false);
    expect((await browser.inspectSession()).state).toBe('ready');
    expect(browser.latchedPause).toBeNull();
  });

  it('drops failed document requests and isolates interleaved same-document updates and subframes', async () => {
    const { browser, page, events, setUrl, emitRequest, navigate } = fakeBrowser();
    browser['adoptPage'](page);

    // An aborted main-frame navigation request cannot make a later SPA pushState count as a document commit.
    const aborted = emitRequest({ path: '/aborted', document: true });
    events.emit('requestfailed', aborted);
    navigate('/spa-after-abort', false);
    expect(browser['navigations']).toEqual([]);

    // Sub-frame navigations and requests whose frame() throws are ignored.
    emitRequest({ path: '/subframe', document: true, frame: {} });
    emitRequest({ path: '/thrown-frame', document: true, throwOnFrame: true });
    setUrl('/main-stayed');
    events.emit('framenavigated', page.mainFrame());
    expect(browser['navigations']).toEqual([]);

    // An interleaved SPA update does not consume a real pending main-frame request; the real commit counts once.
    emitRequest({ path: '/real-target#section', document: true });
    setUrl('/spa-before-commit');
    events.emit('framenavigated', page.mainFrame());
    expect(browser['navigations']).toEqual([]);
    setUrl('/real-target#other');
    events.emit('framenavigated', page.mainFrame());
    expect(browser['navigations']).toHaveLength(1);
    expect(browser['navigations'][0]?.path).toBe('/real-target');
    expect(browser['pendingDocumentRequests'].size).toBe(0);
  });

  it('allows an explicit check after the loop ages out and one manual navigation remains', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01'));
    const { browser, page, navigate, goto } = fakeBrowser();
    browser['adoptPage'](page);
    for (let index = 0; index < 5; index++) navigate(`/loop/${index % 2}`, true);
    expect(browser.latchedPause).toBeNull();
    navigate('/loop/1', true);
    expect((await browser.inspectSession()).state).toBe('restricted');
    expect(browser.latchedPause?.reason).toBe('navigation_loop');
    vi.advanceTimersByTime(12001);
    navigate('/web/geek/job', true);
    const observed = await browser.inspectSession();
    expect(observed.state).toBe('ready');
    expect(browser.latchedPause?.reason).toBe('navigation_loop');
    expect(reconcileLatchedSession(observed, browser.latchedPause)).toMatchObject({
      state: 'restricted', accountMarker: null, detail: expect.stringContaining('我已完成，检查会话'),
    });
    expect((await browser.checkSession()).state).toBe('ready');
    expect(browser.latchedPause).toBeNull();
    expect(browser['navigations']).toEqual([]);
    expect(goto).not.toHaveBeenCalled();
  });

  it('refuses to lift a loop latch if navigation or close happens during checkSession DOM reads', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01'));
    const { browser, page, navigate, emitRequest, setOnReadyRead } = fakeBrowser();
    browser['adoptPage'](page);
    for (let index = 0; index < 6; index++) navigate(`/loop/${index % 2}`, true);
    expect(browser.latchedPause?.reason).toBe('navigation_loop');
    vi.advanceTimersByTime(12001);

    // Case 1: main-frame navigation commits during observePage() async DOM reads.
    setOnReadyRead(() => {
      setOnReadyRead(null);
      navigate('/mid-check-redirect', true);
    });
    expect((await browser.checkSession()).state).toBe('restricted');
    expect(browser.latchedPause?.reason).toBe('navigation_loop');

    // Case 2: a main-frame document request starts during observePage() and is still pending.
    setOnReadyRead(() => {
      setOnReadyRead(null);
      emitRequest({ path: '/pending-during-check', document: true });
    });
    expect((await browser.checkSession()).state).toBe('restricted');
    expect(browser.latchedPause?.reason).toBe('navigation_loop');

    // Case 3: page closes during observePage() async DOM reads.
    setOnReadyRead(async () => {
      setOnReadyRead(null);
      await page.close();
    });
    expect((await browser.checkSession()).state).toBe('absent');
    expect(browser.latchedPause?.reason).toBe('navigation_loop');
  });

  it('keeps pauseEvidence and clickPresetGreeting error sessions latched when live page looks ready', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01'));
    const { browser, page, navigate } = fakeBrowser('https://www.zhipin.com/job_detail/abc123XY.html');
    browser['adoptPage'](page);
    for (let index = 0; index < 6; index++) navigate(`/loop/${index % 2}`, true);
    vi.advanceTimersByTime(12001);
    expect((await browser.inspectSession()).state).toBe('ready');

    const evidence = await browser['pauseEvidence'](page);
    expect(evidence).toMatchObject({ state: 'restricted', accountMarker: null });

    browser['release'] = async () => {};
    try {
      const clicked = await browser.clickPresetGreeting(
        { postingUrl: 'https://www.zhipin.com/job_detail/abc123XY.html', sitePostingId: 'abc123XY' },
        { stillAllowed: async () => true },
      );
      expect(clicked.state).toBe('failed');
      expect(clicked.session).toMatchObject({ state: 'restricted', accountMarker: null });
    } finally {
      browser['release'] = null;
    }
  });

  it('ignores documents committed while a slow program navigation is in flight', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01'));
    const { browser, page, navigate, goto } = fakeBrowser('about:blank');
    goto.mockImplementationOnce(async path => {
      await new Promise(resolve => setTimeout(resolve, 3001));
      for (let index = 0; index < 6; index++) navigate(path, true);
    });
    const opening = browser['managePage']({ pages: () => [page] } as ManagedContext);
    await vi.advanceTimersByTimeAsync(3001);
    await opening;
    expect(goto).toHaveBeenCalledTimes(1);
    expect(browser['navigations']).toEqual([]);
    expect(browser.latchedPause).toBeNull();
  });

  it('removes navigation listeners on re-adoption, page close and browser close', async () => {
    const { browser, page, events } = fakeBrowser();
    const replacement = fakeBrowser();
    browser['adoptPage'](page);
    const requestListeners = events.listenerCount('request');
    expect(requestListeners).toBe(2); // Navigation tracking and the existing API observer.
    expect(events.listenerCount('requestfailed')).toBe(1);
    browser['adoptPage'](page);
    expect(events.listenerCount('request')).toBe(requestListeners);
    expect(events.listenerCount('requestfailed')).toBe(1);
    expect(events.listenerCount('framenavigated')).toBe(1);
    expect(events.listenerCount('close')).toBe(1);
    browser['adoptPage'](replacement.page);
    expect(events.listenerCount('request')).toBe(0);
    expect(events.listenerCount('requestfailed')).toBe(0);
    await page.close();
    expect(replacement.events.listenerCount('request')).toBe(requestListeners);
    expect(replacement.events.listenerCount('requestfailed')).toBe(1);
    await replacement.page.close();
    expect(replacement.events.listenerCount('request')).toBe(0);
    expect(replacement.events.listenerCount('requestfailed')).toBe(0);
    const last = fakeBrowser();
    browser['adoptPage'](last.page);
    await browser.close();
    expect(last.events.listenerCount('request')).toBe(0);
    expect(last.events.listenerCount('requestfailed')).toBe(0);
  });
});

// Pure profile and URL facts of the browser adapter. Nothing here launches a browser, opens a page or
// touches a profile: these cases pin what the live scan may claim before any real session exists.

describe('live BOSS profile', () => {
  const profile = liveBossProfile('https://www.zhipin.com');

  it('stays unverified and opens only the public home entry before authenticated observation', () => {
    expect(profile.verified).toBe(false);
    expect(profile.entryUrl).toBe('https://www.zhipin.com/');
    expect(profile.surface).toBe('rendered');
  });

  it('recognizes explicit verification widgets without matching arbitrary verify classes', () => {
    const selectors = profile.selectors.verificationIndicator.split(', ');
    expect(selectors).not.toContain('[class*="verify"]');
    expect(selectors).toEqual(expect.arrayContaining([
      '.captcha', 'iframe[src*="captcha"]', 'iframe[src*="verify"]', '.verify-slider', '.verify-box',
      '.verify-dialog', '[class*="geetest"]',
    ]));
  });

  it('declares rendered labels and curated selectors only, so no search URL or filter parameter can be built', () => {
    if (profile.surface !== 'rendered') throw new Error('EXPECTED_RENDERED_SURFACE');
    // The live scan addresses the site's own widgets; it has no search-URL builder and no `<select>` filters.
    expect('searchUrl' in profile).toBe(false);
    expect('filters' in profile).toBe(false);
    const labels = [profile.rendered.keywordPlaceholder, profile.rendered.submitName, profile.rendered.cityPanelTitle, profile.rendered.salaryControlLabel, profile.rendered.broadSalaryBand];
    expect(labels.every(label => label.length > 0 && !/[?&=]/.test(label))).toBe(true);
    expect(profile.rendered.keywordPlaceholder).toBe('搜索职位、公司');
    expect(profile.rendered.cityPanelTitle).toBe('请选择城市');
    expect(profile.rendered.salaryControlLabel).toBe('薪资待遇');
    // Only the broad state is accepted; every other selection would narrow the result set.
    expect(profile.rendered.broadSalaryBand).toBe('不限');
  });

  it('carries the curated list surface and no unobserved encoding or success fact', () => {
    if (profile.surface !== 'rendered') throw new Error('EXPECTED_RENDERED_SURFACE');
    expect(profile.surfaceSelectors).toEqual({
      keyword: `.job-search-form input[placeholder='搜索职位、公司']`,
      submit: '.job-search-form a.search-btn',
      cardList: '.rec-job-list',
      card: '.rec-job-list .job-card-wrap',
      activeCard: '.rec-job-list .job-card-wrap.active',
      cardLink: 'a.job-name[href*="/job_detail/"]',
      loading: '.job-rec-loading',
      empty: '.job-empty',
      cityLabel: '.c-filter-condition .city-label .cur-city-label',
      cityDialog: '.city-select-dialog',
      salarySelect: '.condition-filter-select',
      salaryCurrent: '.current-select',
      pane: '.job-detail-box',
    });
    // No live request established the form field names or the submitted city's encoded value, so nothing may
    // be mapped by guess.
    expect(profile.encoding).toBeNull();
    // No live successful envelope established an application-success discriminator, so no envelope is accepted.
    expect(profile.success).toEqual({ status: 'unknown' });
    expect(profile.verified).toBe(false);
  });
});

describe('stored and logged URL facts', () => {
  it('keeps only the origin and path of a stored posting link', () => {
    expect(canonicalUrl('https://www.zhipin.com/job_detail/abc123XY.html?securityId=TOKEN#recent')).toBe('https://www.zhipin.com/job_detail/abc123XY.html');
    expect(postingIdFromUrl(canonicalUrl('https://www.zhipin.com/job_detail/abc123XY.html?securityId=TOKEN'))).toBe('abc123XY');
  });

  it('redacts query strings from observations and from driver error text', () => {
    expect(redactUrl('https://www.zhipin.com/web/geek/jobs?query=全栈&city=广州')).toBe('www.zhipin.com/web/geek/jobs');
    expect(redactUrl('not a url')).toBe('');
    const redacted = redactError(new Error('Timeout 30000ms exceeded at https://www.zhipin.com/job_detail/x.html?securityId=TOKEN'));
    expect(redacted).not.toContain('?');
    expect(redacted).toContain('www.zhipin.com/job_detail/x.html');
  });

  it('extracts an identity only from an actual posting path', () => {
    expect(postingIdFromUrl('https://www.zhipin.com/job_detail/abc123XY.html')).toBe('abc123XY');
    expect(postingIdFromUrl('https://www.zhipin.com/web/geek/jobs')).toBeNull();
  });
});

describe('account marker', () => {
  it('is a stable opaque marker that never carries the site account id', () => {
    const marker = accountMarkerFor('uid-12345');
    expect(marker).toMatch(/^[0-9a-f]{16}$/);
    expect(accountMarkerFor('uid-12345')).toBe(marker);
    expect(accountMarkerFor('uid-12346')).not.toBe(marker);
    expect(marker).not.toContain('uid');
    expect(marker).not.toContain('12345');
  });
});
