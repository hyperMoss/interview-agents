import { careerTaskPostingViewSchema, type CareerMatch, type CareerTaskPostingView } from '../../packages/contracts/src/career';

export const hash = 'a'.repeat(64);
export const fixtureResumeId = '11111111-1111-4111-8111-111111111111';
export const fixtureModelId = '22222222-2222-4222-8222-222222222222';
export const fixtureTime = '2026-12-01T08:00:00.000Z';

export const jdSource = { kind: 'jd', snapshotHash: hash, start: 0, end: 5, quote: 'React' } as const;
const resumeSource = { kind: 'resume', resumeVersionId: fixtureResumeId, resumeTextHash: hash, start: 0, end: 5, quote: 'React' } as const;

export function assessment(kind: 'supported' | 'gap' | 'uncertain', competency: string, priority: 'required' | 'preferred'): CareerMatch['assessments'][number] {
  const base = { competency, priority, jdSources: [jdSource] };
  return kind === 'supported'
    ? { ...base, kind, resumeSources: [resumeSource], rationale: '合成简历中有可核对的记录。' }
    : { ...base, kind, explanation: '合成简历中缺少明确的相关记录。' };
}

export function matchFixture(
  assessments: CareerMatch['assessments'],
  ai: CareerMatch['aiApplication']['value'] = 'yes',
  aiJdSources?: CareerMatch['aiApplication']['jdSources'],
): CareerMatch {
  return {
    assessments, strengths: [], gaps: [], uncertainties: [],
    aiApplication: { value: ai, jdSources: aiJdSources ?? (ai === 'yes' ? [jdSource] : []) },
    modelAttribution: { kind: 'connection', connectionId: fixtureModelId, model: 'radar-fixture-model' },
  };
}

export function postingFixture(index: number, options: {
  match?: CareerMatch | null; title?: string; company?: string; jd?: string; upper?: number | null;
  reasons?: CareerTaskPostingView['decision']['reasons'][number]['code'][];
  disposition?: CareerTaskPostingView['decision']['disposition'];
  identitySource?: CareerTaskPostingView['observed']['identitySource'];
} = {}): CareerTaskPostingView {
  const upper = options.upper === undefined ? 28000 : options.upper;
  const salary = upper === null ? '面议' : `18–${upper / 1000}K`;
  return careerTaskPostingViewSchema.parse({
    id: `33333333-3333-4333-8333-${String(index).padStart(12, '0')}`,
    postingId: `44444444-4444-4444-8444-${String(index).padStart(12, '0')}`,
    revision: 1, snapshotHash: hash,
    observed: {
      site: 'boss', sitePostingId: `fixture-${index}`, url: `https://example.test/job/${index}`,
      title: options.title ?? `React Agent 开发 ${index}`, company: options.company ?? '合成测试公司', location: '广州市', salaryRaw: salary,
      jdText: options.jd ?? 'React Agent 应用使用 PostgreSQL 和 Go，负责示例系统的技术设计、维护及性能监测。'.repeat(4),
      companyProfileText: '合成公司直招', identitySource: options.identitySource ?? 'detail_link',
      nativeFilterEvidence: { method: 'native_controls', searchKey: 'fixture', controls: [{ label: '城市', selected: '广州', url: 'https://example.test' }] },
    },
    decision: {
      disposition: options.disposition ?? 'eligible',
      reasons: (options.reasons ?? ['role_matched', 'city_matched', 'salary_qualified', 'employment_direct']).map(code => ({ code, evidence: [] })),
      salary: { raw: salary, status: upper === null ? 'negotiable' : 'monthly', currency: 'CNY', monthlyLowerCny: upper === null ? null : 18000, monthlyUpperCny: upper, monthsPerYear: null },
      blacklistMatches: [],
    },
    match: options.match ?? null, greeting: null, greetingRevision: 0, ownerReview: null, preparation: null,
  });
}
