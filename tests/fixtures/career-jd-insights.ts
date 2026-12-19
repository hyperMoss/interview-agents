import { careerJdCorpusItemSchema, type CareerJdCorpusItem } from '../../packages/contracts/src/career-insights';

export function jdItem(id: string, title: string, jdText: string, overrides: Partial<CareerJdCorpusItem> = {}) {
  return careerJdCorpusItemSchema.parse({
    id, title, jdText, company: `合成公司 ${id}`, source: 'crawl_task', sitePostingId: id,
    taskId: '55555555-5555-4555-8555-555555555555', taskPostingId: null, conversationId: null, taskCount: 1,
    location: '广州市', salaryRaw: '', salary: null, url: null, jdOrigin: jdText.trim() ? 'crawled' : 'missing', inboxJd: null,
    disposition: 'eligible', contacted: false, observedAt: '2026-12-01T08:00:00.000Z', ...overrides,
  });
}
