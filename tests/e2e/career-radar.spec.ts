import { expect, test, type Page } from '@playwright/test';
import { careerTaskViewSchema, resumeVersionSchema } from '../../packages/contracts/src/career';
import { assessment, fixtureModelId, fixtureResumeId, fixtureTime, hash, matchFixture, postingFixture } from '../fixtures/career-radar';

const taskId = '55555555-5555-4555-8555-555555555555';
const high = postingFixture(1, { title: 'React Agent 开发', company: '合成映射实验室', upper: 26000, match: matchFixture([
  assessment('supported', 'React', 'required'), assessment('supported', 'Agent 编排', 'preferred'),
]) });
const low = postingFixture(2, { title: 'Java 服务开发', company: '合成服务样本', upper: 40000, match: matchFixture([assessment('gap', 'Java', 'required')], 'no') });
const excluded = postingFixture(3, { title: '合成中介岗位', disposition: 'excluded', reasons: ['employment_intermediary'] });
const preview = postingFixture(4, { title: 'React Agent 规则预览' });
const resume = resumeVersionSchema.parse({
  id: fixtureResumeId, label: '合成雷达简历', originalName: 'synthetic-radar.txt', contentType: 'text/plain', byteSize: 1200,
  attachmentSha256: hash, textSha256: hash, warnings: [], createdAt: fixtureTime,
  text: '合成测试文本：用 React 制作示例界面，维护智能体工作流与 pg 存储，核对样本记录与回归结果。'.repeat(4),
});

async function openTask(page: Page, mode: 'personalized' | 'preview') {
  const postings = mode === 'personalized' ? [high, low, excluded] : [preview];
  const task = careerTaskViewSchema.parse({
    id: taskId, mode, revision: 1, state: { status: 'active', phase: 'review' },
    policy: { roleTargets: ['fullstack'], customRoleKeywords: ['React'], cities: ['广州'], salaryUpperMinCnyMonthly: 18000, preferAiApplication: true, companyBlacklistKeywords: [] },
    resumeVersionId: mode === 'personalized' ? resume.id : null,
    resumeTextSha256: mode === 'personalized' ? hash : null,
    attachmentSha256: mode === 'personalized' ? hash : null,
    model: mode === 'personalized' ? { connectionId: fixtureModelId, label: 'radar-fixture-model' } : null,
    readCount: postings.length, shortlistCount: mode === 'personalized' ? 2 : 1,
    excludedCount: mode === 'personalized' ? 1 : 0, reviewCount: 0, duplicateCount: 0,
    createdAt: fixtureTime, updatedAt: fixtureTime, batches: [],
  });
  const { text, ...versionSummary } = resume;
  const fixtures: Record<string, unknown> = {
    [`/api/v1/career/tasks/${taskId}`]: task,
    [`/api/v1/career/tasks/${taskId}/postings`]: postings,
    [`/api/v1/career/tasks/${taskId}/contacts`]: [],
    '/api/v1/career/boss/session': {
      site: 'boss', automationMode: 'paused', engine: 'patchright', state: 'absent', reason: null,
      accountMarker: null, generation: 0, humanWindow: 'none', affectedTaskIds: [], updatedAt: null, limitation: null,
    },
    '/api/v1/resume-versions': [{ ...versionSummary, textPreview: text.slice(0, 80) }],
    [`/api/v1/resume-versions/${resume.id}`]: resume,
  };
  const reads: string[] = [];
  const unexpected: string[] = [];
  await page.route(/\/api\/v1\/(?:career\/|resume-versions(?:\/|$))/, async route => {
    const method = route.request().method();
    const path = new URL(route.request().url()).pathname;
    if (method !== 'GET' || !Object.hasOwn(fixtures, path)) {
      unexpected.push(`${method} ${path}`);
      await route.abort();
      return;
    }
    reads.push(path);
    await route.fulfill({ json: fixtures[path] });
  });
  await page.request.get('/api/v1/identity');
  await page.goto(`/#/career/tasks/${taskId}`);
  await expect(page.getByRole('heading', { name: '岗位复核' })).toBeVisible();
  return { reads, unexpected };
}

async function selectOption(page: Page, label: string, option: string) {
  await page.getByRole('combobox', { name: label, exact: true }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

test('renders saved evidence, scopes select-all to visible postings, and keeps chart readable at 1024px', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  const { reads, unexpected } = await openTask(page, 'personalized');
  const chart = page.getByRole('img', { name: /React Agent 开发 简历匹配度雷达图/ });
  await expect(chart).toHaveAttribute('viewBox', '0 0 320 280');
  await expect(chart).toHaveAccessibleName(/必备覆盖 100%，加分匹配 100%，证据确定度 100%，AI 方向 100%，硬条件契合 100%/);
  await expect(chart.locator('circle[data-status="measured"]')).toHaveCount(5);
  const details = page.getByRole('list', { name: '五维匹配明细' });
  await expect(details.getByRole('listitem')).toHaveCount(5);
  await expect(details.getByRole('progressbar')).toHaveCount(5);
  const radar = page.getByRole('region', { name: '简历匹配度雷达图' });
  await expect(radar.getByText(/已保存的模型匹配.*radar-fixture-model/)).toBeVisible();
  await expect(radar.getByText('模型参考 100%')).toBeVisible();
  // Opening a personalized task does not implicitly fetch full resume text for lexical fallback.
  await expect(page.getByRole('combobox', { name: '本机对照简历（零模型）' })).toContainText('不对照简历');
  expect(reads).not.toContain(`/api/v1/resume-versions/${resume.id}`);

  const rows = page.locator('.career-posting-open > strong');
  const query = page.getByRole('textbox', { name: '筛选岗位' });
  const greeting = page.getByRole('textbox', { name: '招呼语（草稿版本 0）' });
  const groupNav = page.getByRole('navigation', { name: '岗位分组' });
  await expect(rows).toHaveText([high.observed.title, low.observed.title]);

  // Narrowing filter + select-all must only add visible postings, never hidden ones.
  await greeting.fill('这是一段尚未保存的合成招呼语草稿。');
  await query.fill('aGeNt 编排');
  await expect(rows).toHaveText([high.observed.title]);
  await expect(page.getByText('当前分组筛选显示 1 / 2 条')).toBeVisible();
  await expect(groupNav.getByRole('button', { name: '可投递 2' })).toBeVisible();
  await expect(groupNav.getByRole('button', { name: '已排除 1' })).toBeVisible();
  await page.getByRole('button', { name: '全选当前筛选可见岗位（1 个）', exact: true }).click();
  await expect(page.locator('.career-selection')).toContainText('已选 1/2 个可投递岗位');
  await expect(page.getByRole('button', { name: '确认所选 1 个岗位，仅立即沟通', exact: true })).toBeVisible();

  // When an already-selected posting is hidden by a filter, the hidden count notice stays visible
  // and the mounted GreetingEditor preserves unsaved draft text.
  await query.fill('Java 服务');
  await expect(rows).toHaveText([low.observed.title]);
  await expect(page.getByText(/其中 1 个已选岗位当前被筛选隐藏/)).toBeVisible();

  await query.fill('未出现的合成词');
  await expect(page.getByRole('heading', { name: '当前筛选没有匹配的岗位' })).toBeVisible();
  await expect(chart).toBeHidden();
  await expect(page.locator('.career-selection')).toContainText('已选 1/2');
  await page.getByRole('button', { name: '重置筛选' }).click();
  await expect(query).toHaveValue('');
  await expect(rows).toHaveText([high.observed.title, low.observed.title]);
  await expect(greeting).toHaveValue('这是一段尚未保存的合成招呼语草稿。');

  // Approval panel must receive only the 1 visible posting that was selected via scoped select-all.
  await page.getByRole('button', { name: '可选：自定义文案与本地附件审批', exact: true }).click();
  await expect(page.getByRole('heading', { name: '确认这一批', exact: true })).toBeVisible();
  await expect(page.locator('.career-approval-item')).toHaveCount(1);
  await expect(page.locator('.career-approval-item').first()).toContainText(high.observed.title);
  await page.getByRole('button', { name: '返回复核', exact: true }).click();
  await expect(page.getByRole('heading', { name: '岗位复核' })).toBeVisible();

  await selectOption(page, '匹配筛选', '模型：必备无缺口');
  await expect(rows).toHaveText([high.observed.title]);
  await selectOption(page, '匹配筛选', '全部匹配状态');
  await expect(rows).toHaveText([high.observed.title, low.observed.title]);
  await selectOption(page, '雷达参考下限', '≥80%');
  await expect(rows).toHaveText([high.observed.title]);
  await page.getByRole('button', { name: '重置筛选' }).click();
  await selectOption(page, '排序方式', '月薪上限从高到低');
  await expect(rows).toHaveText([low.observed.title, high.observed.title]);
  await selectOption(page, '排序方式', '雷达参考从高到低');
  await expect(rows).toHaveText([high.observed.title, low.observed.title]);
  await page.getByRole('button', { name: '重置筛选' }).click();
  await expect(page.getByRole('button', { name: '重置筛选' })).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: `选择 ${high.observed.company} ${high.observed.title}` })).toBeChecked();
  await expect(page.getByText('原生筛选证据（读取该岗位时的站点控件）')).toBeVisible();
  await expect(page.getByRole('button', { name: '保存招呼语草稿' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);

  // Medium desktop width (1024px) keeps the SVG wide enough via container query stacking.
  await page.setViewportSize({ width: 1024, height: 800 });
  const chartBox = await chart.boundingBox();
  expect(chartBox?.width ?? 0).toBeGreaterThanOrEqual(220);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1024);
  expect(unexpected).toEqual([]);
});

test('starts with only rule evidence, then compares a synthetic local resume at 390px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { reads, unexpected } = await openTask(page, 'preview');
  const chart = page.getByRole('img', { name: /React Agent 规则预览 简历匹配度雷达图/ });
  const radar = page.getByRole('region', { name: '简历匹配度雷达图' });
  await expect(chart).toHaveAccessibleName(/必备覆盖 未提供，加分匹配 未提供，证据确定度 未提供，AI 方向 未提供，硬条件契合 100%/);
  await expect(chart.locator('circle[data-status="unavailable"]')).toHaveCount(4);
  await expect(radar.getByText(/仅硬条件规则/)).toBeVisible();
  await expect(radar.getByText('待绑定简历或开启 AI')).toBeVisible();
  await expect(radar.getByText(/(?:模型参考|词项参考|综合参考) \d/)).toHaveCount(0);
  await expect(page.getByText(/(?:模型参考|词项参考|匹配参考) \d/)).toHaveCount(0);
  expect(reads).not.toContain(`/api/v1/resume-versions/${resume.id}`);

  await selectOption(page, '本机对照简历（零模型）', resume.label);
  await expect(chart).toHaveAccessibleName(/JD 技能命中 75%，岗位标题契合 100%，文本完整度 100%，AI 方向 100%，硬条件契合 100%/);
  await expect(radar.getByText(/本机词项对照.*合成雷达简历 · 零模型调用/)).toBeVisible();
  await expect(radar.getByRole('list', { name: '命中词项', exact: true })).toContainText('PostgreSQL');
  await expect(radar.getByRole('list', { name: '未命中词项', exact: true })).toContainText('Go');
  await expect(radar.getByText('词项参考 95%')).toBeVisible();
  expect(reads).toContain(`/api/v1/resume-versions/${resume.id}`);
  const mobileChartBox = await chart.boundingBox();
  expect(mobileChartBox?.width ?? 0).toBeGreaterThanOrEqual(220);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(await page.locator('.career-filter-bar').evaluate(node => getComputedStyle(node).gridTemplateColumns.split(' ').length)).toBe(1);
  expect(await page.locator('.career-radar-body').evaluate(node => getComputedStyle(node).gridTemplateColumns.split(' ').length)).toBe(1);
  await selectOption(page, '本机对照简历（零模型）', '不对照简历');
  await expect(radar.getByText(/仅硬条件规则/)).toBeVisible();
  expect(unexpected).toEqual([]);
});
