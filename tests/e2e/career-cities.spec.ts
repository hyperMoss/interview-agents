import { test, expect, type Page } from '@playwright/test';

// Career city single-select & search-preference persistence UI.
// Only local page state is exercised: create-task submission is intercepted so this file never starts
// a real task, launches the BOSS browser, or contacts the site.

const cityFieldLabel = '城市（单选）';
const rolesGroupName = '添加自定义岗位方向';
const blacklistGroupName = /^公司黑名单关键词/;

async function openCareer(page: Page) {
  await page.request.get('/api/v1/identity');
  await page.goto('/#/career');
  await expect(page.getByRole('heading', { name: '本机 BOSS 求职', exact: true })).toBeVisible();
}

function cityField(page: Page) {
  return page.locator('.career-city-field');
}

async function clearSelectedCity(page: Page) {
  const field = cityField(page);
  await field.getByRole('button', { name: /清除|Clear|移除/i }).click();
}

async function pickCity(page: Page, query: string, name: string, province: string) {
  const field = cityField(page);
  // If a city token is currently shown, clear it or click into the combobox to edit.
  const combobox = field.getByRole('combobox', { name: cityFieldLabel });
  if (await combobox.count() === 0) {
    await clearSelectedCity(page);
  }
  await combobox.fill(query);
  await page.getByRole('option', { name: new RegExp(`^${name} · ${province}$`) }).click();
}

async function addTokenizerTag(page: Page, groupName: string | RegExp, value: string) {
  const group = page.getByRole('group', { name: groupName });
  const input = group.getByRole('combobox');
  await input.fill(value);
  await expect(page.getByRole('option', { name: new RegExp(value) })).toBeVisible();
  await input.press('Enter');
  await expect(group.getByRole('button', { name: `移除 ${value}`, exact: true })).toBeVisible();
}

test('single-select city picker defaults to 广州, replaces selection, rejects free text, and blocks submit when cleared', async ({ page }) => {
  await page.route('**/api/v1/career/boss/session', async route => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        automationMode: 'search',
        site: 'boss',
        engine: 'patchright',
        state: 'absent',
        reason: null,
        accountMarker: null,
        generation: 0,
        humanWindow: 'none',
        affectedTaskIds: [],
        updatedAt: null,
        limitation: null,
      }),
    });
  });

  await openCareer(page);
  const field = cityField(page);

  // Defaults to single city 广州 (no 深圳, no multi-select copy).
  await expect(field).toContainText('城市（单选）');
  await expect(field).toContainText('广州 · 广东');
  await expect(field).not.toContainText('深圳 · 广东');
  await expect(field).not.toContainText('多选');
  await expect(page.getByRole('button', { name: '开始本机搜索', exact: true })).toBeEnabled();

  // Clearing leaves no city selected and shows the single-select validation message + blocker.
  await clearSelectedCity(page);
  await expect(field).not.toContainText('广州 · 广东');
  await expect(field).toContainText('请选择一个城市。');
  await expect(page.locator('.career-blockers')).toContainText('请选择一个城市。');
  await expect(page.getByRole('button', { name: '开始本机搜索', exact: true })).toBeDisabled();

  // Free-text unknown city cannot be selected and keeps submit blocked.
  const input = field.getByRole('combobox', { name: cityFieldLabel });
  await input.fill('纽约');
  await expect(page.getByRole('option', { name: /纽约/ })).toHaveCount(0);
  await expect(page.getByRole('option', { name: '没有匹配的大陆城市；只能选择列表中的城市。', exact: true })).toBeVisible();
  await input.press('Enter');
  await expect(field).toContainText('请选择一个城市。');
  await expect(page.getByRole('button', { name: '开始本机搜索', exact: true })).toBeDisabled();

  // Selecting by city name picks 杭州 and unblocks submit.
  await pickCity(page, '杭州', '杭州', '浙江');
  await expect(field).toContainText('杭州 · 浙江');
  await expect(page.locator('.career-blockers')).toHaveCount(0);
  await expect(page.getByRole('button', { name: '开始本机搜索', exact: true })).toBeEnabled();

  // Selecting by province replaces 杭州 rather than accumulating multiple cities.
  await pickCity(page, '四川', '成都', '四川');
  await expect(field).toContainText('成都 · 四川');
  await expect(field).not.toContainText('杭州 · 浙江');
  await expect(field).not.toContainText('广州 · 广东');
});

test('custom role keywords and company blacklist keywords survive page reload and submit with single city', async ({ page }) => {
  await page.route('**/api/v1/career/boss/session', async route => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        automationMode: 'search',
        site: 'boss',
        engine: 'patchright',
        state: 'absent',
        reason: null,
        accountMarker: null,
        generation: 0,
        humanWindow: 'none',
        affectedTaskIds: [],
        updatedAt: null,
        limitation: null,
      }),
    });
  });

  await openCareer(page);

  await addTokenizerTag(page, rolesGroupName, 'Python');
  await addTokenizerTag(page, rolesGroupName, '前端');
  await addTokenizerTag(page, blacklistGroupName, '人才服务');
  await addTokenizerTag(page, blacklistGroupName, '劳务派遣');
  await expect(page.locator('.workspace-save-status')).toContainText('已保存到本机');

  // Reloading restores both cached keyword lists without mount-time race clobbering.
  await page.reload();
  await expect(page.getByRole('heading', { name: '本机 BOSS 求职', exact: true })).toBeVisible();
  const rolesGroup = page.getByRole('group', { name: rolesGroupName });
  const blacklistGroup = page.getByRole('group', { name: blacklistGroupName });
  await expect(rolesGroup.getByRole('button', { name: '移除 Python', exact: true })).toBeVisible();
  await expect(rolesGroup.getByRole('button', { name: '移除 前端', exact: true })).toBeVisible();
  await expect(blacklistGroup.getByRole('button', { name: '移除 人才服务', exact: true })).toBeVisible();
  await expect(blacklistGroup.getByRole('button', { name: '移除 劳务派遣', exact: true })).toBeVisible();

  // Removing single tags persists immediately and survives reload.
  await rolesGroup.getByRole('button', { name: '移除 Python', exact: true }).click();
  await blacklistGroup.getByRole('button', { name: '移除 劳务派遣', exact: true }).click();
  await expect(page.locator('.workspace-save-status')).toContainText('已保存到本机');

  await page.reload();
  await expect(page.getByRole('heading', { name: '本机 BOSS 求职', exact: true })).toBeVisible();
  await expect(rolesGroup.getByRole('button', { name: '移除 Python', exact: true })).toHaveCount(0);
  await expect(rolesGroup.getByRole('button', { name: '移除 前端', exact: true })).toBeVisible();
  await expect(blacklistGroup.getByRole('button', { name: '移除 劳务派遣', exact: true })).toHaveCount(0);
  await expect(blacklistGroup.getByRole('button', { name: '移除 人才服务', exact: true })).toBeVisible();

  // Replacing default city and submitting sends single city + restored cached keywords.
  await pickCity(page, '杭州', '杭州', '浙江');
  let submittedBody: Record<string, unknown> | null = null;
  await page.route('**/api/v1/career/tasks', async route => {
    if (route.request().method() === 'POST') {
      submittedBody = route.request().postDataJSON() as Record<string, unknown>;
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({ code: 'TEST_INTERCEPT', message: '测试拦截提交，未创建真实任务。' }),
      });
      return;
    }
    await route.continue();
  });

  await page.getByRole('button', { name: '开始本机搜索', exact: true }).click();
  await expect.poll(() => submittedBody).not.toBeNull();
  expect(submittedBody).toMatchObject({
    mode: 'preview',
    policy: {
      cities: ['杭州'],
      customRoleKeywords: ['前端'],
      companyBlacklistKeywords: ['人才服务'],
    },
  });

  // Clearing all tags also persists across reload.
  await rolesGroup.getByRole('button', { name: '移除 前端', exact: true }).click();
  await blacklistGroup.getByRole('button', { name: '移除 人才服务', exact: true }).click();
  await expect(page.locator('.workspace-save-status')).toContainText('已保存到本机');
  await page.reload();
  await expect(page.getByRole('heading', { name: '本机 BOSS 求职', exact: true })).toBeVisible();
  await expect(rolesGroup.getByRole('button', { name: /^移除 / })).toHaveCount(0);
  await expect(blacklistGroup.getByRole('button', { name: /^移除 / })).toHaveCount(0);
});

test('historical multi-city tasks still render in task history', async ({ page }) => {
  await page.route('**/api/v1/career/tasks', async route => {
    if (route.request().method() === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([{
          id: '11111111-1111-4111-8111-111111111111',
          mode: 'preview',
          revision: 1,
          createdAt: '2026-12-01T08:00:00.000Z',
          updatedAt: '2026-12-01T08:05:00.000Z',
          state: { status: 'active', phase: 'review' },
          policy: {
            roleTargets: ['fullstack'],
            customRoleKeywords: ['前端'],
            cities: ['广州', '深圳', '东莞', '佛山'],
            salaryUpperMinCnyMonthly: 18000,
            preferAiApplication: true,
            companyBlacklistKeywords: ['外包'],
          },
          resumeVersionId: null,
          resumeTextSha256: null,
          attachmentSha256: null,
          model: null,
          readCount: 10,
          shortlistCount: 3,
          reviewCount: 2,
          excludedCount: 4,
          duplicateCount: 1,
          batches: [],
        }]),
      });
      return;
    }
    await route.continue();
  });

  await openCareer(page);
  await expect(page.getByRole('list', { name: '求职任务列表', exact: true })).toContainText('广州 / 深圳 / 东莞 / 佛山');
});
