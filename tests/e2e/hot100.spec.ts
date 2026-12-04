import { expectStatus } from './ui-helpers';
import { navigateModule } from './ui-helpers';
import { expectEditorValue } from './ui-helpers';
import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { hot100MetadataSchema } from '../../packages/contracts/src/hot100';
import { hot100Solutions } from '../../packages/interview/src/hot100-solutions';
import { annotateHot100Code, hot100Explanations } from '../../packages/interview/src/hot100-explanations';
import { bankListSchema, leetcodeBatchSchema } from '../../packages/contracts/src/bank';

const hot100Questions = hot100MetadataSchema.parse(JSON.parse(await readFile(new URL('../../packages/interview/data/hot100.json', import.meta.url), 'utf8'))).questions.map(question => {
  const referenceCode = hot100Solutions[question.id];
  const explanation = hot100Explanations[question.id];
  return { ...question, referenceCode, annotatedCode: referenceCode && explanation ? annotateHot100Code(referenceCode, explanation) : undefined };
});

test.setTimeout(90000);
test.use({ actionTimeout: 12000 });
const headers = (page: Page) => ({ Origin: new URL(page.url()).origin });
async function openHot100(page: Page) {
  await page.goto('/#/interviews/new');
  await navigateModule(page, '算法练习');
  await page.getByText('Hot 100 题单', { exact: true }).click();
  await expect(page.getByRole('heading', { name: '一题一练，把套路用起来。' })).toBeVisible();
}
async function select(page: Page, name: string, label: string) {
  await page.getByRole('combobox', { name, exact: true }).click();
  await page.getByRole('option', { name: label, exact: true }).click();
}

test('Hot 100 filters, independent Python drafts, self review and routine handoff work across reload', async ({ page }) => {
  await openHot100(page);
  const list = page.getByRole('list', { name: 'Hot 100 题目列表' });
  await expect(list.getByRole('listitem')).toHaveCount(100);
  await select(page, 'Hot 100 专题', '哈希');
  await expect(list.getByRole('listitem')).toHaveCount(3);
  await select(page, 'Hot 100 难度', '简单');
  await expect(list.getByRole('listitem')).toHaveCount(1);
  await page.getByRole('button', { name: '清除筛选', exact: true }).click();
  await page.getByRole('button', { name: '练习 49 字母异位词分组', exact: true }).click();
  await expect(page.locator('.hot100-practice-card h3')).toHaveText('49. 字母异位词分组');
  await page.getByRole('textbox', { name: '你的解题思路', exact: true }).fill('排序后的字符串作为字典键，将相同键的单词分组。');
  const code = page.getByRole('textbox', { name: 'Python 独立作答', exact: true });
  await code.fill('def group_anagrams(words):\n');
  await code.press('End'); await code.press('Tab');
  await expectEditorValue(code, 'def group_anagrams(words):\n    ');
  await page.getByRole('button', { name: '需要一点提示', exact: true }).click();
  await expect(page.locator('.hot100-hint')).toContainText('分组键');
  await page.locator('.hot100-review').getByText('已复习', { exact: true }).click();
  await page.getByRole('button', { name: '练习 1 两数之和', exact: true }).click();
  await expectEditorValue(code, ''); await code.fill('two sum draft');
  await page.getByRole('button', { name: '练习 49 字母异位词分组', exact: true }).click();
  await expectEditorValue(code, 'def group_anagrams(words):\n    ');
  await expect(page.getByRole('radio', { name: '已复习', exact: true })).toBeChecked();
  await page.reload(); await navigateModule(page, '算法练习');
  await expectEditorValue(code, 'def group_anagrams(words):\n    ');
  await expect(page.getByRole('radio', { name: '已复习', exact: true })).toBeChecked();
  await page.getByRole('button', { name: '练 哈希表', exact: true }).click();
  await expect(page.getByRole('textbox', { name: '题面或关键词', exact: true })).toHaveValue(/只改变字母顺序/);
  await expect(page.locator('.algorithm-example')).toContainText('模板例题 · 两数之和');
  await expect(page.locator('.algorithm-source')).toContainText('49. 字母异位词分组（Hot 100 学习摘要）');
  await page.getByText('Hot 100 题单', { exact: true }).click();
  await expectEditorValue(code, 'def group_anagrams(words):\n    ');
});

test('questions without a general routine still offer their own typing reference and next question follows the selected topic', async ({ page }) => {
  await openHot100(page);
  await select(page, 'Hot 100 专题', '子串');
  await page.getByRole('button', { name: '练习 239 滑动窗口最大值', exact: true }).click();
  await expect(page.locator('.hot100-routines')).toContainText('暂无关联通用套路');
  await expect(page.locator('.hot100-routines').getByRole('button', { name: '本题代码跟打', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '需要一点提示', exact: true }).click();
  await expect(page.locator('.hot100-hint')).toContainText('单调双端队列');
  await page.getByRole('button', { name: '下一道待练习', exact: true }).click();
  await expect(page.locator('.hot100-practice-card h3')).toHaveText('76. 最小覆盖子串');
  await page.getByRole('textbox', { name: '搜索题号、标题或关键词', exact: true }).fill('没有这道题');
  await expect(page.getByRole('heading', { name: '没有符合筛选条件的题目', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '下一道待练习', exact: true }).click();
  await expectStatus(page, '暂无其他到期复习或待练习题');
});

test('exported one hundred cards import through the real bank boundary and repeated imports skip duplicates', async ({ page }) => {
  await openHot100(page);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '导出当前题单到题库 JSON', exact: true }).click();
  const path = await (await download).path();
  if (!path) throw new Error('Missing Hot 100 export');
  const exported = leetcodeBatchSchema.parse(JSON.parse(await readFile(path, 'utf8')));
  expect(exported.questions).toHaveLength(100);
  await navigateModule(page, '题库');
  const panel = page.locator('section[aria-labelledby="bank-title"]');
  try {
    await panel.getByRole('tab', { name: '导入题目', exact: true }).click();
    for (let attempt = 0; attempt < 2; attempt++) {
      await panel.getByLabel('导入 LeetCode JSON 题库').setInputFiles(path);
      await expectStatus(panel, attempt ? '导入 0 题，跳过 100' : '导入 100 题，跳过 0');
    }
    await panel.getByRole('tab', { name: '已保存题目', exact: true }).click();
    const question = panel.locator('.bank-card').filter({ hasText: '1. 两数之和' });
    await question.getByText('查看题面', { exact: true }).click();
    await expect(question).toContainText('并非官方完整题面');
    await expect(question.getByRole('link', { name: '查看原始来源' })).toHaveAttribute('href', 'https://leetcode.cn/problems/two-sum/');
    await question.getByRole('button', { name: '算法跟打 · 1. 两数之和', exact: true }).click();
    await expect(page.getByRole('textbox', { name: '题面或关键词', exact: true })).toHaveValue(/Hot 100 学习摘要/);
  } finally {
    const questions = bankListSchema.parse(await (await page.request.get('/api/v1/question-bank')).json()).filter(question => question.editable && question.tags.includes('Hot100'));
    for (let index = 0; index < questions.length; index += 10) await Promise.all(questions.slice(index, index + 10).map(question => page.request.delete(`/api/v1/question-bank/${question.id}`, { headers: headers(page) })));
  }
});

test('Hot 100 mobile layout and unavailable storage keep Python practice usable', async ({ page }) => {
  await openHot100(page);
  await page.getByRole('button', { name: '练习 1 两数之和', exact: true }).click();
  await page.getByRole('textbox', { name: '你的解题思路', exact: true }).fill('用字典查找目标减去当前值的补数。');
  await page.getByRole('textbox', { name: 'Python 独立作答', exact: true }).fill('def two_sum(nums, target):\n    seen = {}');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: 'docs/evidence/screenshots/hot100-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'docs/evidence/screenshots/hot100-mobile.png', fullPage: true });
  await page.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { value: undefined }); });
  await page.reload(); await navigateModule(page, '算法练习');
  await expect(page.locator('.workspace-save-status')).toContainText('本机保存失败');
  await page.getByRole('textbox', { name: 'Python 独立作答', exact: true }).pressSequentially('still editable');
  await expectEditorValue(page.getByRole('textbox', { name: 'Python 独立作答', exact: true }), 'still editable');
});


test('all 100 questions enter typing with their own exact Python reference', async ({ page }) => {
  test.setTimeout(180000);
  await openHot100(page);
  for (const question of hot100Questions) {
    await page.getByRole('button', { name: `练习 ${question.id} ${question.title}`, exact: true }).click();
    await page.getByRole('button', { name: '本题代码跟打', exact: true }).click();
    await expect(page.getByRole('heading', { name: `02 / 本题参考解法 · ${question.id}. ${question.title}`, exact: true })).toBeVisible();
    const lines = await page.getByLabel('跟打参考文本', { exact: true }).locator('code').allTextContents();
    expect(lines.map(line => line === '\u00a0' ? '' : line).join('\n')).toBe(question.annotatedCode);
    await page.getByRole('button', { name: `← 返回 Hot 100 第 ${question.id} 题`, exact: true }).click();
  }
});

test('question typing survives refresh and isolates shared routines, statements and independent work', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await openHot100(page);
  await page.getByRole('button', { name: '练习 1 两数之和', exact: true }).click();
  const independent = page.getByRole('textbox', { name: 'Python 独立作答', exact: true });
  await independent.fill('my independent answer');
  await page.getByRole('button', { name: '本题代码跟打', exact: true }).click();
  const typing = page.getByRole('textbox', { name: '你的代码', exact: true });
  await typing.fill('class Solution:');
  await page.reload();
  await expectEditorValue(typing, 'class Solution:');
  await page.getByRole('button', { name: '复制核心代码', exact: true }).click();
  const reference = hot100Questions.find(question => question.id === 1)?.annotatedCode;
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(reference);
  if (!reference) throw new Error('Missing two sum reference');
  await typing.fill(reference);
  await page.getByRole('button', { name: '核对跟打', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: '跟打一致' })).toBeVisible();
  const conciseReference = hot100Questions.find(question => question.id === 1)?.referenceCode;
  if (!conciseReference) throw new Error('Missing two sum concise reference');
  await page.getByText('精简版', { exact: true }).click();
  const conciseLines = await page.getByLabel('跟打参考文本', { exact: true }).locator('code').allTextContents();
  expect(conciseLines.map(line => line === '\u00a0' ? '' : line).join('\n')).toBe(conciseReference);
  await expectEditorValue(typing, '');
  await page.getByText('讲解注释版', { exact: true }).click();
  await expectEditorValue(typing, reference);
  await page.getByRole('switch', { name: '显示参考', exact: true }).click();
  await expect(page.getByText('参考已隐藏。试着默写，完成后再核对。', { exact: true })).toBeVisible();
  await page.getByRole('switch', { name: '显示参考', exact: true }).click();
  await page.getByText('题面跟打', { exact: true }).click();
  const statement = page.getByRole('textbox', { name: '你的题面', exact: true });
  await statement.fill('statement draft');
  await page.reload();
  await expectEditorValue(statement, 'statement draft');
  await page.getByRole('button', { name: '← 返回 Hot 100 第 1 题', exact: true }).click();
  await expectEditorValue(independent, 'my independent answer');
  await page.getByRole('button', { name: '练习 49 字母异位词分组', exact: true }).click();
  await page.getByRole('button', { name: '本题代码跟打', exact: true }).click();
  await expectEditorValue(typing, '');
  await typing.fill('anagrams draft');
  await page.getByRole('button', { name: '← 返回 Hot 100 第 49 题', exact: true }).click();
  await page.getByRole('button', { name: '练习 1 两数之和', exact: true }).click();
  await page.getByRole('button', { name: '本题代码跟打', exact: true }).click();
  await expectEditorValue(typing, reference);
  await page.getByRole('button', { name: '重置本次跟打', exact: true }).click();
  await page.getByRole('button', { name: '确认清空', exact: true }).click();
  await expectEditorValue(typing, '');
  await page.getByRole('button', { name: '← 返回 Hot 100 第 1 题', exact: true }).click();
  await page.getByRole('button', { name: '练 哈希表', exact: true }).click();
  await expectEditorValue(typing, '');
  await expect(page.locator('.algorithm-example')).toContainText('模板例题 · 两数之和');
  await typing.fill('routine draft');
  await page.getByRole('button', { name: '← 返回 Hot 100 第 1 题', exact: true }).click();
  await page.getByRole('button', { name: '练习 49 字母异位词分组', exact: true }).click();
  await page.getByRole('button', { name: '本题代码跟打', exact: true }).click();
  await expectEditorValue(typing, 'anagrams draft');
  await expect(page.getByRole('heading', { name: '没有命中现有模式。补充题意，或在下方手动选择；仅凭关键词不能确定解法。', exact: true })).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/hot100-question-typing-mobile.png', fullPage: true });
});
