import { z } from 'zod';
import { careerDispositionSchema, salaryRangeSchema } from './career';

export const CAREER_JD_CORPUS_LIMIT = 1000;
export const careerJdCorpusSourceSchema = z.enum(['crawl_task', 'boss_inbox']);
export const careerJdCorpusSourceFilterSchema = z.enum(['all', 'crawl_task', 'boss_inbox']);
export type CareerJdCorpusSourceFilter = z.infer<typeof careerJdCorpusSourceFilterSchema>;
export const careerJdOriginSchema = z.enum(['crawled', 'inbox_snapshot', 'inbox_manual', 'missing']);
export const careerJdInboxVariantSchema = z.strictObject({
  conversationId: z.uuid(),
  title: z.string().min(1).max(200),
  company: z.string().min(1).max(200),
  url: z.url().max(500).nullable().default(null),
  jdText: z.string().max(20000),
  jdOrigin: z.enum(['inbox_snapshot', 'inbox_manual', 'missing']),
  observedAt: z.iso.datetime(),
});
export const careerJdCorpusItemSchema = z.strictObject({
  id: z.string().min(1).max(160),
  source: careerJdCorpusSourceSchema,
  sitePostingId: z.string().min(1).max(200),
  taskId: z.uuid().nullable(),
  taskPostingId: z.uuid().nullable(),
  conversationId: z.uuid().nullable(),
  taskCount: z.number().int().nonnegative(),
  title: z.string().min(1).max(200),
  company: z.string().min(1).max(200),
  location: z.string().max(120),
  salaryRaw: z.string().max(120),
  salary: salaryRangeSchema.nullable(),
  url: z.url().max(500).nullable(),
  jdText: z.string().max(20000),
  jdOrigin: careerJdOriginSchema,
  inboxJd: careerJdInboxVariantSchema.nullable().default(null),
  disposition: careerDispositionSchema.nullable(),
  contacted: z.boolean(),
  observedAt: z.iso.datetime(),
});
export const careerJdCorpusStatsSchema = z.strictObject({
  totalUniquePostings: z.number().int().nonnegative(),
  returnedPostings: z.number().int().nonnegative(),
  truncated: z.boolean(),
  crawlTaskCount: z.number().int().nonnegative(),
  crawlPostingCount: z.number().int().nonnegative(),
  inboxPostingCount: z.number().int().nonnegative(),
  withJdCount: z.number().int().nonnegative(),
  uniqueCompanies: z.number().int().nonnegative(),
});
export const careerJdCorpusResponseSchema = z.strictObject({
  items: z.array(careerJdCorpusItemSchema),
  stats: careerJdCorpusStatsSchema,
});

export type CareerJdCorpusSource = z.infer<typeof careerJdCorpusSourceSchema>;
export type CareerJdOrigin = z.infer<typeof careerJdOriginSchema>;
export type CareerJdInboxVariant = z.infer<typeof careerJdInboxVariantSchema>;
export type CareerJdCorpusItem = z.infer<typeof careerJdCorpusItemSchema>;
export type CareerJdCorpusStats = z.infer<typeof careerJdCorpusStatsSchema>;
export type CareerJdCorpusResponse = z.infer<typeof careerJdCorpusResponseSchema>;
