import { expect, test, type Page } from '@playwright/test';
import { jdItem } from '../fixtures/career-jd-insights';

test.use({ actionTimeout: 8000 });

const items = [
  jdItem('fde', 'AI FDE 前线部署工程师', '任职要求：熟悉 RAG、MCP 与 Python，能独立完成客户交付。', { company: '合成部署公司' }),
  jdItem('fullstack', '全栈工程师', '任职要求：熟悉 React 和 Python，负责交付业务平台。', { company: '合成全栈公司' }),
  jdItem('frontend', '前端架构师', '任职要求：熟悉 React 和 TypeScript，配合后端联调。', { company: '合成交互公司' }),
  jdItem('backend', '后端工程师', '任职要求：熟悉 Java 和 Redis，负责维护服务稳定性。', { company: '合成平台公司' }),
];

async function select(page: Page, label: string, option: string) {
  await page.getByRole('combobox', { name: label, exact: true }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

test('supports scoped JD analysis, evidence drilldown and responsive tabs using only corpus reads', async ({ page }) => {
  const unexpected: string[] = [];
  let reads = 0;
  await page.route('**/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname;
    const method = route.request().method();
    if (method === 'GET' && path === '/api/v1/career/jd-corpus') {
      reads++;
      await route.fulfill({ json: { items, stats: {
        totalUniquePostings: 4, returnedPostings: 4, truncated: false, crawlTaskCount: 1,
        crawlPostingCount: 4, inboxPostingCount: 0, withJdCount: 4, uniqueCompanies: 4,
      } } });
    } else if (method === 'GET' && [
      '/api/v1/identity', '/api/v1/models/settings', '/api/v1/search/settings', '/api/v1/interviews', '/api/v1/resume-drafts', '/api/v1/preparations/history', '/api/v1/boss-conversations',
    ].some(prefix => path === prefix || path.startsWith(prefix + '/'))) {
      await route.continue();
    } else {
      unexpected.push(`${method} ${path}`);
      await route.abort();
    }
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.request.get('/api/v1/identity');
  await page.goto('/#/home');
  await page.getByRole('menuitem', { name: /JD 要求看榜/ }).click();
  await expect(page).toHaveURL(/#\/career\/insights$/);
  await expect(page.getByRole('heading', { name: 'JD 要求分类与看榜' })).toBeVisible();

  for (const label of ['FDE（前线部署） 1', 'AI / 大模型 / Agent 1', '全栈 1', '后端 1', '前端 1', '全部岗位 4']) {
    const preset = page.getByRole('button', { name: label, exact: true });
    await preset.click();
    await expect(preset).toHaveAttribute('aria-pressed', 'true');
  }
  const tokens = page.getByRole('group', { name: '自定义关键词', exact: true });
  const keyword = tokens.getByRole('combobox');
  for (const value of ['React', 'Python']) {
    await keyword.fill(value);
    await expect(page.getByRole('option', { name: new RegExp(value) })).toBeVisible();
    await keyword.press('Enter');
    await expect(tokens.getByRole('button', { name: `移除 ${value}` })).toBeVisible();
  }
  const kpi = page.locator('.jd-insights-overview article').filter({ hasText: '命中岗位' });
  await expect(kpi.locator('strong')).toHaveText('3');
  await select(page, '关键词逻辑', 'AND · 全部命中');
  await expect(kpi.locator('strong')).toHaveText('1');
  await select(page, '匹配范围', '仅标题');
  await expect(kpi.locator('strong')).toHaveText('0');
  await page.getByRole('button', { name: '重置筛选' }).click();

  await page.getByRole('button', { name: 'React', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('合成全栈公司');
  await expect(dialog.getByText('熟悉 React 和 Python，负责交付业务平台', { exact: true })).toBeVisible();
  await expect(dialog.getByRole('button', { name: '打开原任务' })).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  await page.getByRole('tab', { name: 'JD 要求分类列表' }).click();
  await expect(page.getByRole('heading', { name: 'AI / 大模型与 Agent' })).toBeVisible();
  await page.getByRole('tab', { name: '岗位赛道对比榜' }).click();
  await page.locator('article').filter({ has: page.getByRole('heading', { name: 'FDE（前线部署）' }) })
    .getByRole('button', { name: '查看该赛道' }).click();
  await expect(page.getByRole('button', { name: 'FDE（前线部署） 1' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('tab', { name: '看榜 · 高频共性榜' })).toHaveAttribute('aria-selected', 'true');

  const tabNames = ['看榜 · 高频共性榜', 'JD 要求分类列表', '岗位赛道对比榜', '命中公司与岗位'];
  for (const viewport of [{ width: 1440, height: 1000 }, { width: 1024, height: 800 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    for (const name of tabNames) {
      await page.getByRole('tab', { name }).click();
      await expect(page.getByRole('tabpanel', { name })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    }
  }
  await page.getByText('JD 原文', { exact: true }).click();
  await expect(page.getByText(items[0]!.jdText, { exact: true })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '导出 JSON' }).click();
  expect((await download).suggestedFilename()).toBe('jd-insights.json');
  expect(reads).toBe(1);
  expect(unexpected).toEqual([]);
});

test('disables stale exports on worker failure and recovers on retry', async ({ page }) => {
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    let shouldFailAnalyze = true;
    class WrappedWorker extends NativeWorker {
      override postMessage(message: unknown, transfer: Transferable[]): void;
      override postMessage(message: unknown, options?: StructuredSerializeOptions): void;
      override postMessage(message: unknown, transferOrOptions?: Transferable[] | StructuredSerializeOptions) {
        const payload = typeof message === 'object' && message !== null
          ? (message as Record<string, unknown>)
          : null;
        if (
          shouldFailAnalyze
          && payload?.type === 'analyze'
          && typeof payload.corpusVersion === 'number'
          && typeof payload.requestId === 'number'
        ) {
          shouldFailAnalyze = false;
          const { corpusVersion, requestId } = payload;
          queueMicrotask(() => {
            this.onmessage?.(new MessageEvent('message', {
              data: { type: 'error', corpusVersion, requestId, message: '模拟分析失败' },
            }));
          });
          return;
        }
        if (Array.isArray(transferOrOptions)) {
          super.postMessage(message, transferOrOptions);
        } else {
          super.postMessage(message, transferOrOptions);
        }
      }
    }
    window.Worker = WrappedWorker as unknown as typeof Worker;
  });

  await page.route('**/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname;
    const method = route.request().method();
    if (method === 'GET' && path === '/api/v1/career/jd-corpus') {
      await route.fulfill({ json: { items: [items[0]!], stats: {
        totalUniquePostings: 1, returnedPostings: 1, truncated: false, crawlTaskCount: 1,
        crawlPostingCount: 1, inboxPostingCount: 0, withJdCount: 1, uniqueCompanies: 1,
      } } });
    } else if (method === 'GET' && [
      '/api/v1/identity', '/api/v1/models/settings', '/api/v1/search/settings', '/api/v1/interviews', '/api/v1/resume-drafts', '/api/v1/preparations/history', '/api/v1/boss-conversations',
    ].some(prefix => path === prefix || path.startsWith(prefix + '/'))) {
      await route.continue();
    } else {
      await route.abort();
    }
  });

  await page.goto('/#/career/insights');
  await expect(page.getByRole('button', { name: '导出 JSON' })).toBeEnabled();
  await expect(page.locator('.jd-insights-overview article').filter({ hasText: '命中岗位' }).locator('strong')).toHaveText('1');

  await page.getByRole('textbox', { name: '城市', exact: true }).fill('不存在的城市');
  const alert = page.getByRole('alert').filter({ hasText: 'JD 后台分析失败' });
  await expect(alert).toBeVisible();
  await expect(alert).toContainText('模拟分析失败');
  await expect(page.getByRole('button', { name: '导出 JSON' })).toBeDisabled();
  await expect(page.getByRole('button', { name: '导出 Markdown' })).toBeDisabled();
  await expect(page.locator('.jd-insights-overview')).toHaveCount(0);

  await page.getByRole('button', { name: '重试分析' }).click();
  await expect(page.getByRole('heading', { name: '当前筛选没有匹配的岗位' })).toBeVisible();
  await expect(page.getByRole('button', { name: '导出 JSON' })).toBeDisabled();

  await page.getByRole('button', { name: '重置筛选' }).click();
  await expect(page.locator('.jd-insights-overview article').filter({ hasText: '命中岗位' }).locator('strong')).toHaveText('1');
  await expect(page.getByRole('button', { name: '导出 JSON' })).toBeEnabled();
});

test('recovers via refresh when initial worker load fails with unchanged corpus and paginates dense drilldown', async ({ page }) => {
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    let shouldFailFirstSetCorpus = true;
    class WrappedWorker extends NativeWorker {
      override postMessage(message: unknown, transfer: Transferable[]): void;
      override postMessage(message: unknown, options?: StructuredSerializeOptions): void;
      override postMessage(message: unknown, transferOrOptions?: Transferable[] | StructuredSerializeOptions) {
        const payload = typeof message === 'object' && message !== null
          ? (message as Record<string, unknown>)
          : null;
        if (
          shouldFailFirstSetCorpus
          && payload?.type === 'set_corpus'
          && typeof payload.corpusVersion === 'number'
          && typeof payload.requestId === 'number'
        ) {
          shouldFailFirstSetCorpus = false;
          const { corpusVersion, requestId } = payload;
          queueMicrotask(() => {
            this.onmessage?.(new MessageEvent('message', {
              data: { type: 'error', corpusVersion, requestId, message: '初次加载模拟失败' },
            }));
          });
          return;
        }
        if (Array.isArray(transferOrOptions)) {
          super.postMessage(message, transferOrOptions);
        } else {
          super.postMessage(message, transferOrOptions);
        }
      }
    }
    window.Worker = WrappedWorker as unknown as typeof Worker;
  });

  const manyItems = Array.from({ length: 25 }, (_, i) =>
    jdItem(
      `bulk-${i}`,
      '后端工程师',
      Array.from({ length: 8 }, (__, j) => `${j + 1}. 熟悉 Python 实践 ${j + 1}（岗位 ${i}）。`).join('\n'),
      { company: `公司-${i}` },
    ));
  await page.route('**/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname;
    const method = route.request().method();
    if (method === 'GET' && path === '/api/v1/career/jd-corpus') {
      await route.fulfill({ json: { items: manyItems, stats: {
        totalUniquePostings: 25, returnedPostings: 25, truncated: false, crawlTaskCount: 1,
        crawlPostingCount: 25, inboxPostingCount: 0, withJdCount: 25, uniqueCompanies: 25,
      } } });
    } else if (method === 'GET' && [
      '/api/v1/identity', '/api/v1/models/settings', '/api/v1/search/settings', '/api/v1/interviews', '/api/v1/resume-drafts', '/api/v1/preparations/history', '/api/v1/boss-conversations',
    ].some(prefix => path === prefix || path.startsWith(prefix + '/'))) {
      await route.continue();
    } else {
      await route.abort();
    }
  });

  await page.goto('/#/career/insights');
  const alert = page.getByRole('alert').filter({ hasText: 'JD 后台分析失败' });
  await expect(alert).toBeVisible();
  await expect(page.getByRole('button', { name: '导出 JSON' })).toBeDisabled();

  await page.getByRole('button', { name: '刷新', exact: true }).click();
  await expect(page.locator('.jd-insights-overview article').filter({ hasText: '命中岗位' }).locator('strong')).toHaveText('25');
  await expect(page.getByRole('button', { name: '导出 JSON' })).toBeEnabled();

  await page.getByRole('button', { name: 'Python', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('第 1 / 2 页')).toBeVisible();
  await expect(dialog.locator('article.jd-insights-card')).toHaveCount(20);
  const firstCard = dialog.locator('article.jd-insights-card').first();
  await expect(firstCard.locator('figure.jd-insights-quote')).toHaveCount(5);
  await firstCard.getByRole('button', { name: '显示更多依据（已展示 5 / 8 条）' }).click();
  await expect(firstCard.locator('figure.jd-insights-quote')).toHaveCount(8);

  await dialog.getByRole('button', { name: '下一页', exact: true }).click();
  await expect(dialog.getByText('第 2 / 2 页')).toBeVisible();
  await expect(dialog.locator('article.jd-insights-card')).toHaveCount(5);
});

test('stays recoverable inside the page when Worker construction throws SecurityError', async ({ page }) => {
  await page.addInitScript(() => {
    type WorkerTestWindow = Window & { __blockWorkerCtor?: boolean; __workerCtorCalls?: number };
    const testWindow = window as WorkerTestWindow;
    testWindow.__blockWorkerCtor = true;
    testWindow.__workerCtorCalls = 0;
    const NativeWorker = window.Worker;
    window.Worker = class ThrowingWorker extends NativeWorker {
      constructor(scriptURL: string | URL, options?: WorkerOptions) {
        testWindow.__workerCtorCalls = (testWindow.__workerCtorCalls ?? 0) + 1;
        if (testWindow.__blockWorkerCtor) {
          throw new DOMException('Worker blocked by CSP', 'SecurityError');
        }
        super(scriptURL, options);
      }
    } as unknown as typeof Worker;
  });

  await page.route('**/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname;
    const method = route.request().method();
    if (method === 'GET' && path === '/api/v1/career/jd-corpus') {
      await route.fulfill({ json: { items: [items[0]!], stats: {
        totalUniquePostings: 1, returnedPostings: 1, truncated: false, crawlTaskCount: 1,
        crawlPostingCount: 1, inboxPostingCount: 0, withJdCount: 1, uniqueCompanies: 1,
      } } });
    } else if (method === 'GET' && [
      '/api/v1/identity', '/api/v1/models/settings', '/api/v1/search/settings', '/api/v1/interviews', '/api/v1/resume-drafts', '/api/v1/preparations/history', '/api/v1/boss-conversations',
    ].some(prefix => path === prefix || path.startsWith(prefix + '/'))) {
      await route.continue();
    } else {
      await route.abort();
    }
  });

  await page.goto('/#/career/insights');
  await expect(page.getByText('页面暂时遇到了问题')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'JD 要求分类与看榜' })).toBeVisible();
  const alert = page.getByRole('alert').filter({ hasText: 'JD 后台分析失败' });
  await expect(alert).toBeVisible();
  await expect(alert).toContainText('Worker blocked by CSP');
  await expect(page.getByRole('button', { name: '导出 JSON' })).toBeDisabled();
  await expect(page.getByRole('button', { name: '导出 Markdown' })).toBeDisabled();
  await expect(page.getByRole('button', { name: '重试分析' })).toBeEnabled();
  await expect(page.getByRole('button', { name: '刷新', exact: true })).toBeEnabled();

  const callsBeforeRetry = await page.evaluate(() => (window as { __workerCtorCalls?: number }).__workerCtorCalls ?? 0);
  await page.getByRole('button', { name: '重试分析' }).click();
  await expect.poll(() => page.evaluate(() => (window as { __workerCtorCalls?: number }).__workerCtorCalls ?? 0)).toBeGreaterThan(callsBeforeRetry);
  await expect(page.getByText('页面暂时遇到了问题')).toHaveCount(0);
  await expect(alert).toBeVisible();
  await expect(alert).toContainText('Worker blocked by CSP');
  await expect(page.getByRole('button', { name: '导出 JSON' })).toBeDisabled();

  await page.evaluate(() => {
    (window as { __blockWorkerCtor?: boolean }).__blockWorkerCtor = false;
  });
  await page.getByRole('button', { name: '刷新', exact: true }).click();
  await expect(alert).toHaveCount(0);
  await expect(page.locator('.jd-insights-overview article').filter({ hasText: '命中岗位' }).locator('strong')).toHaveText('1');
  await expect(page.getByRole('button', { name: '导出 JSON' })).toBeEnabled();
});

test('blocks stale exports and drilldown when corpus refresh returns 503 and recovers on retry', async ({ page }) => {
  let failRefresh = false;
  await page.route('**/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname;
    const method = route.request().method();
    if (method === 'GET' && path === '/api/v1/career/jd-corpus') {
      if (failRefresh) {
        await route.fulfill({ status: 503, json: { error: '语料服务暂不可用' } });
        return;
      }
      await route.fulfill({ json: { items: [items[0]!], stats: {
        totalUniquePostings: 1, returnedPostings: 1, truncated: false, crawlTaskCount: 1,
        crawlPostingCount: 1, inboxPostingCount: 0, withJdCount: 1, uniqueCompanies: 1,
      } } });
    } else if (method === 'GET' && [
      '/api/v1/identity', '/api/v1/models/settings', '/api/v1/search/settings', '/api/v1/interviews', '/api/v1/resume-drafts', '/api/v1/preparations/history', '/api/v1/boss-conversations',
    ].some(prefix => path === prefix || path.startsWith(prefix + '/'))) {
      await route.continue();
    } else {
      await route.abort();
    }
  });

  await page.goto('/#/career/insights');
  await expect(page.locator('.jd-insights-overview article').filter({ hasText: '命中岗位' }).locator('strong')).toHaveText('1');
  await expect(page.getByRole('button', { name: '导出 JSON' })).toBeEnabled();

  failRefresh = true;
  await page.getByRole('button', { name: '刷新', exact: true }).click();
  const alert = page.getByRole('alert').filter({ hasText: 'JD 语料读取失败' });
  await expect(alert).toBeVisible();
  await expect(page.getByRole('button', { name: '导出 JSON' })).toBeDisabled();
  await expect(page.getByRole('button', { name: '导出 Markdown' })).toBeDisabled();
  await expect(page.locator('.jd-insights-overview')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Python', exact: true })).toHaveCount(0);

  failRefresh = false;
  await page.getByRole('button', { name: '重新读取' }).click();
  await expect(alert).toHaveCount(0);
  await expect(page.locator('.jd-insights-overview article').filter({ hasText: '命中岗位' }).locator('strong')).toHaveText('1');
  await expect(page.getByRole('button', { name: '导出 JSON' })).toBeEnabled();

  await page.getByRole('button', { name: 'Python', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Python', exact: true })).toBeVisible();
  await expect(dialog.getByText('1 个命中岗位 · 1 家公司')).toBeVisible();
  await expect(dialog.getByText('熟悉 RAG、MCP 与 Python，能独立完成客户交付')).toBeVisible();
});

test('recomputes open drilldown on visibilitychange refresh when posting drops requirement', async ({ page }) => {
  let corpusVersion = 1;
  await page.route('**/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname;
    const method = route.request().method();
    if (method === 'GET' && path === '/api/v1/career/jd-corpus') {
      const current = corpusVersion === 1
        ? jdItem('same-id', '前端工程师', '任职要求：熟悉 React 与 TypeScript。', { company: '旧命中公司' })
        : jdItem('same-id', '前端工程师', '任职要求：必须掌握 Python。', { company: '变更后的公司' });
      await route.fulfill({ json: { items: [current], stats: {
        totalUniquePostings: 1, returnedPostings: 1, truncated: false, crawlTaskCount: 1,
        crawlPostingCount: 1, inboxPostingCount: 0, withJdCount: 1, uniqueCompanies: 1,
      } } });
    } else if (method === 'GET' && [
      '/api/v1/identity', '/api/v1/models/settings', '/api/v1/search/settings', '/api/v1/interviews', '/api/v1/resume-drafts', '/api/v1/preparations/history', '/api/v1/boss-conversations',
    ].some(prefix => path === prefix || path.startsWith(prefix + '/'))) {
      await route.continue();
    } else {
      await route.abort();
    }
  });

  await page.goto('/#/career/insights');
  await page.getByRole('button', { name: 'React', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('1 个命中岗位 · 1 家公司')).toBeVisible();
  await expect(dialog).toContainText('旧命中公司');

  corpusVersion = 2;
  const refreshed = page.waitForResponse(response =>
    response.url().includes('/api/v1/career/jd-corpus') && response.request().method() === 'GET');
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    window.dispatchEvent(new Event('visibilitychange'));
  });
  await refreshed;

  await expect(dialog.getByText('0 个命中岗位 · 0 家公司')).toBeVisible();
  await expect(dialog.getByRole('heading', { name: '当前语料与筛选条件下已无命中该要求的岗位' })).toBeVisible();
  await expect(dialog).not.toContainText('变更后的公司');
});

test('requests source-scoped corpus on source switch even when combined feed was truncated', async ({ page }) => {
  const requestedSources: string[] = [];
  await page.route('**/api/v1/**', async route => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const method = route.request().method();
    if (method === 'GET' && path === '/api/v1/career/jd-corpus') {
      const source = url.searchParams.get('source') ?? 'all';
      requestedSources.push(source);
      if (source === 'crawl_task') {
        await route.fulfill({ json: {
          items: [jdItem('older-crawl', '后端工程师', '任职要求：熟悉 Rust 与 PostgreSQL。', { company: '被截断采集公司' })],
          stats: {
            totalUniquePostings: 1, returnedPostings: 1, truncated: false, crawlTaskCount: 1,
            crawlPostingCount: 1, inboxPostingCount: 0, withJdCount: 1, uniqueCompanies: 1,
          },
        } });
        return;
      }
      if (source === 'boss_inbox') {
        await route.fulfill({ json: {
          items: [],
          stats: {
            totalUniquePostings: 0, returnedPostings: 0, truncated: false, crawlTaskCount: 1,
            crawlPostingCount: 0, inboxPostingCount: 0, withJdCount: 0, uniqueCompanies: 0,
          },
        } });
        return;
      }
      await route.fulfill({ json: {
        items: [jdItem('newer-inbox', '会话后端工程师', '熟悉 Go 和 Redis。', {
          company: '较新会话公司', source: 'boss_inbox', jdOrigin: 'inbox_snapshot', contacted: true,
        })],
        stats: {
          totalUniquePostings: 2, returnedPostings: 1, truncated: true, crawlTaskCount: 1,
          crawlPostingCount: 0, inboxPostingCount: 1, withJdCount: 1, uniqueCompanies: 1,
        },
      } });
    } else if (method === 'GET' && [
      '/api/v1/identity', '/api/v1/models/settings', '/api/v1/search/settings', '/api/v1/interviews', '/api/v1/resume-drafts', '/api/v1/preparations/history', '/api/v1/boss-conversations',
    ].some(prefix => path === prefix || path.startsWith(prefix + '/'))) {
      await route.continue();
    } else {
      await route.abort();
    }
  });

  await page.goto('/#/career/insights');
  await expect(page.getByText('共 2 个岗位，本次分析最近 1 个')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Go', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Rust', exact: true })).toHaveCount(0);

  await select(page, '采集来源', '任务采集');
  await expect(page.getByRole('button', { name: 'Rust', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Go', exact: true })).toHaveCount(0);

  await select(page, '采集来源', '已交换简历会话');
  await expect(page.getByRole('heading', { name: '当前来源暂无已保存的岗位' })).toBeVisible();
  await page.getByRole('button', { name: '重置筛选' }).click();
  await expect(page.getByRole('button', { name: 'Go', exact: true })).toBeVisible();
  expect(requestedSources).toEqual(['all', 'crawl_task', 'boss_inbox', 'all']);
});

test('preserves drilldown page on identical visibilitychange refresh and clamps when list shrinks', async ({ page }) => {
  const pageItems = Array.from({ length: 21 }, (_, index) =>
    jdItem(`page-item-${index}`, '后端工程师', `任职要求：熟悉 Python 与微服务开发，第 ${index + 1} 岗。`, {
      company: `分页公司-${String(index).padStart(2, '0')}`,
    }),
  );
  let visibleCount = 21;
  await page.route('**/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname;
    const method = route.request().method();
    if (method === 'GET' && path === '/api/v1/career/jd-corpus') {
      const current = pageItems.slice(0, visibleCount);
      await route.fulfill({ json: { items: current, stats: {
        totalUniquePostings: current.length, returnedPostings: current.length, truncated: false, crawlTaskCount: 1,
        crawlPostingCount: current.length, inboxPostingCount: 0, withJdCount: current.length, uniqueCompanies: current.length,
      } } });
    } else if (method === 'GET' && [
      '/api/v1/identity', '/api/v1/models/settings', '/api/v1/search/settings', '/api/v1/interviews', '/api/v1/resume-drafts', '/api/v1/preparations/history', '/api/v1/boss-conversations',
    ].some(prefix => path === prefix || path.startsWith(prefix + '/'))) {
      await route.continue();
    } else {
      await route.abort();
    }
  });

  await page.goto('/#/career/insights');
  await page.getByRole('button', { name: 'Python', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('21 个命中岗位 · 21 家公司')).toBeVisible();
  await expect(dialog.getByText('第 1 / 2 页')).toBeVisible();
  await dialog.getByRole('button', { name: '下一页' }).click();
  await expect(dialog.getByText('第 2 / 2 页')).toBeVisible();
  await expect(dialog).toContainText('分页公司-20');

  const unchangedRefresh = page.waitForResponse(response =>
    response.url().includes('/api/v1/career/jd-corpus') && response.request().method() === 'GET');
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    window.dispatchEvent(new Event('visibilitychange'));
  });
  await unchangedRefresh;

  await expect(dialog.getByText('第 2 / 2 页')).toBeVisible();
  await expect(dialog).toContainText('分页公司-20');

  visibleCount = 5;
  const shrunkRefresh = page.waitForResponse(response =>
    response.url().includes('/api/v1/career/jd-corpus') && response.request().method() === 'GET');
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    window.dispatchEvent(new Event('visibilitychange'));
  });
  await shrunkRefresh;

  await expect(dialog.getByText('5 个命中岗位 · 5 家公司')).toBeVisible();
  await expect(dialog.getByRole('button', { name: '下一页' })).toHaveCount(0);
  await expect(dialog).toContainText('分页公司-04');
});

test('confirms before overwriting JD preparation draft and preserves focus and settings', async ({ page }) => {
  await page.route('**/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname;
    const method = route.request().method();
    if (method === 'GET' && path === '/api/v1/career/jd-corpus') {
      await route.fulfill({ json: { items: [items[0]!], stats: {
        totalUniquePostings: 1, returnedPostings: 1, truncated: false, crawlTaskCount: 1,
        crawlPostingCount: 1, inboxPostingCount: 0, withJdCount: 1, uniqueCompanies: 1,
      } } });
    } else if (method === 'GET' && [
      '/api/v1/identity', '/api/v1/models/settings', '/api/v1/search/settings', '/api/v1/interviews', '/api/v1/resume-drafts', '/api/v1/preparations/history', '/api/v1/boss-conversations',
    ].some(prefix => path === prefix || path.startsWith(prefix + '/'))) {
      await route.continue();
    } else {
      await route.abort();
    }
  });

  await page.goto('/#/preparation');
  const existingRole = '已有草稿岗位';
  const existingJd = '这是尚未提交的原有岗位 JD 描述，至少需要二十个字符用于验证草稿保护。';
  const existingFocus = '重点考察分布式锁与并发控制';
  const roleInput = page.getByRole('textbox', { name: '备题岗位', exact: true });
  const jdInput = page.getByRole('textbox', { name: '备题 JD', exact: true });
  const focusInput = page.getByRole('textbox', { name: '备题重点', exact: true });
  await roleInput.fill(existingRole);
  await jdInput.fill(existingJd);
  await focusInput.fill(existingFocus);
  await select(page, '备题轮次', '二面');

  await page.goto('/#/career/insights');
  await page.getByRole('tab', { name: '命中公司与岗位' }).click();
  await page.getByRole('button', { name: '带入 JD 备题' }).click();
  const confirmDialog = page.getByRole('dialog');
  await expect(confirmDialog.getByRole('heading', { name: '带入前确认 · JD 备题' })).toBeVisible();
  await expect(confirmDialog).toContainText(items[0]!.title);
  await expect(confirmDialog).toContainText(items[0]!.company);
  await expect(page).toHaveURL(/#\/career\/insights$/);

  await confirmDialog.getByRole('button', { name: '取消带入' }).click();
  await expect(confirmDialog).toBeHidden();
  await page.goto('/#/preparation');
  await expect(roleInput).toHaveValue(existingRole);
  await expect(jdInput).toHaveValue(existingJd);
  await expect(focusInput).toHaveValue(existingFocus);

  await page.goto('/#/career/insights');
  await page.getByRole('tab', { name: '命中公司与岗位' }).click();
  await page.getByRole('button', { name: '带入 JD 备题' }).click();
  await page.getByRole('dialog').getByRole('button', { name: '确认带入' }).click();
  await expect(page).toHaveURL(/#\/preparation$/);
  await expect(roleInput).toHaveValue(items[0]!.title);
  await expect(jdInput).toHaveValue(items[0]!.jdText);
  await expect(focusInput).toHaveValue(existingFocus);
  await expect(page.getByRole('combobox', { name: '备题轮次', exact: true })).toContainText('二面');

  const editedRole = '带入后手动编辑的岗位';
  const editedJd = '带入后再手动编辑的岗位 JD 描述，至少二十个字符，用于验证浏览器后退再前进不会覆盖草稿。';
  await roleInput.fill(editedRole);
  await jdInput.fill(editedJd);

  await page.goBack();
  await expect(page).toHaveURL(/#\/career\/insights$/);
  await page.goForward();
  await expect(page).toHaveURL(/#\/preparation$/);
  await expect(roleInput).toHaveValue(editedRole);
  await expect(jdInput).toHaveValue(editedJd);
  await expect(focusInput).toHaveValue(existingFocus);
  await expect(page.getByRole('combobox', { name: '备题轮次', exact: true })).toContainText('二面');

  await page.reload();
  await expect(roleInput).toHaveValue(editedRole);
  await expect(jdInput).toHaveValue(editedJd);
  await expect(focusInput).toHaveValue(existingFocus);
  await expect(page.getByRole('combobox', { name: '备题轮次', exact: true })).toContainText('二面');
});

test('closes stale preparation confirmation when corpus refresh removes the posting', async ({ page }) => {
  let emptyCorpus = false;
  await page.route('**/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname;
    const method = route.request().method();
    if (method === 'GET' && path === '/api/v1/career/jd-corpus') {
      const currentItems = emptyCorpus ? [] : [items[0]!];
      await route.fulfill({ json: { items: currentItems, stats: {
        totalUniquePostings: currentItems.length, returnedPostings: currentItems.length, truncated: false,
        crawlTaskCount: currentItems.length, crawlPostingCount: currentItems.length, inboxPostingCount: 0,
        withJdCount: currentItems.length, uniqueCompanies: currentItems.length,
      } } });
    } else if (method === 'GET' && [
      '/api/v1/identity', '/api/v1/models/settings', '/api/v1/search/settings', '/api/v1/interviews', '/api/v1/resume-drafts', '/api/v1/preparations/history', '/api/v1/boss-conversations',
    ].some(prefix => path === prefix || path.startsWith(prefix + '/'))) {
      await route.continue();
    } else {
      await route.abort();
    }
  });

  await page.goto('/#/preparation');
  const existingRole = '原草稿岗位';
  const existingJd = '原有未提交草稿 JD，至少二十个字符，用于确认刷新清空后不会误覆写。';
  await page.getByRole('textbox', { name: '备题岗位', exact: true }).fill(existingRole);
  await page.getByRole('textbox', { name: '备题 JD', exact: true }).fill(existingJd);

  await page.goto('/#/career/insights');
  await page.getByRole('tab', { name: '命中公司与岗位' }).click();
  await page.getByRole('button', { name: '带入 JD 备题' }).click();
  const confirmDialog = page.getByRole('dialog');
  await expect(confirmDialog.getByRole('heading', { name: '带入前确认 · JD 备题' })).toBeVisible();

  emptyCorpus = true;
  const refreshResponse = page.waitForResponse(response =>
    response.url().includes('/api/v1/career/jd-corpus') && response.request().method() === 'GET');
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    window.dispatchEvent(new Event('visibilitychange'));
  });
  await refreshResponse;

  await expect(confirmDialog).toBeHidden();
  await expect(page.getByRole('heading', { name: '暂无已保存的岗位' })).toBeVisible();
  await page.goto('/#/preparation');
  await expect(page.getByRole('textbox', { name: '备题岗位', exact: true })).toHaveValue(existingRole);
  await expect(page.getByRole('textbox', { name: '备题 JD', exact: true })).toHaveValue(existingJd);
});
