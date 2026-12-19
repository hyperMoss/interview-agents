import { expect, test } from '@playwright/test';

test('switches BOSS automation mode from paused to contact and back with owner isolation', async ({ page, browser }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.request.get('/api/v1/identity');
  await page.goto('/#/career');

  // Strict paused state from isolated test env: clear banner, warning badge, disabled browser/search actions.
  const sessionCard = page.locator('.career-session');
  await expect(sessionCard.getByText('自动化已暂停（不打开浏览器）', { exact: true })).toBeVisible();
  await expect(sessionCard.getByText('BOSS 自动化当前处于严格暂停状态', { exact: true })).toBeVisible();
  await expect(sessionCard.getByRole('button', { name: '打开 BOSS 登录/验证', exact: true })).toBeDisabled();
  await expect(sessionCard.getByRole('button', { name: '我已完成，检查会话', exact: true })).toBeDisabled();
  await expect(sessionCard.getByRole('button', { name: '清除 BOSS 会话', exact: true })).toBeEnabled();
  await expect(page.getByRole('button', { name: '开始本机搜索', exact: true })).toBeDisabled();
  await expect(page.locator('.career-blockers')).toContainText('BOSS 自动化当前已暂停');

  // Default target mode when paused is contact (recommended). Cancel leaves paused state unchanged.
  const modePicker = sessionCard.getByRole('combobox', { name: 'BOSS 自动化模式', exact: true });
  await expect(modePicker).toContainText('搜索与仅立即沟通（推荐）');
  const resumeButton = sessionCard.getByRole('button', { name: '解除暂停并切换为「搜索与仅立即沟通（推荐）」', exact: true });
  await resumeButton.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('确认解除暂停并切换为「搜索与仅立即沟通（推荐）」？')).toBeVisible();
  await dialog.getByRole('button', { name: '取消', exact: true }).click();
  await expect(sessionCard.getByText('自动化已暂停（不打开浏览器）', { exact: true })).toBeVisible();

  // Confirming persists the override through the real API without opening any browser window.
  await resumeButton.click();
  const patched = page.waitForResponse(response =>
    response.url().includes('/api/v1/career/boss/session/automation-mode') && response.request().method() === 'PATCH',
  );
  await page.getByRole('dialog').getByRole('button', { name: '确认解除暂停并切换', exact: true }).click();
  expect((await patched).ok()).toBe(true);

  await expect(sessionCard.getByText('允许搜索与仅立即沟通，不追加消息或附件', { exact: true })).toBeVisible();
  await expect(sessionCard.getByText('BOSS 自动化当前处于严格暂停状态')).toHaveCount(0);
  await expect(sessionCard.getByText(/环境配置默认：已暂停（严格停止）/)).toBeVisible();
  await expect(sessionCard.getByRole('button', { name: '打开 BOSS 登录/验证', exact: true })).toBeEnabled();
  await expect(sessionCard.getByRole('button', { name: '我已完成，检查会话', exact: true })).toBeEnabled();
  await expect(page.getByRole('button', { name: '开始本机搜索', exact: true })).toBeEnabled();

  // Persists across reload.
  await page.reload();
  await expect(sessionCard.getByText('允许搜索与仅立即沟通，不追加消息或附件', { exact: true })).toBeVisible();

  // A separate anonymous browser identity still sees the env paused default.
  const otherContext = await browser.newContext();
  try {
    const otherPage = await otherContext.newPage();
    await otherPage.request.get('/api/v1/identity');
    await otherPage.goto('/#/career');
    await expect(otherPage.locator('.career-session').getByText('自动化已暂停（不打开浏览器）', { exact: true })).toBeVisible();
    await expect(otherPage.locator('.career-session').getByRole('button', { name: '打开 BOSS 登录/验证', exact: true })).toBeDisabled();
  } finally {
    await otherContext.close();
  }

  // Emergency pause button returns immediately to strict paused state and stays readable on 390px mobile.
  await sessionCard.getByRole('button', { name: '立即暂停自动化', exact: true }).click();
  await expect(page.getByRole('dialog').getByText('确认立即暂停 BOSS 自动化？')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: '确认暂停自动化', exact: true }).click();
  await expect(sessionCard.getByText('自动化已暂停（不打开浏览器）', { exact: true })).toBeVisible();
  await expect(sessionCard.getByRole('button', { name: '打开 BOSS 登录/验证', exact: true })).toBeDisabled();

  await page.reload();
  await expect(sessionCard.getByText('自动化已暂停（不打开浏览器）', { exact: true })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
