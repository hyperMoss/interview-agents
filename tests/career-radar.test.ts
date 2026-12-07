import { describe, expect, it } from 'vitest';
import {
  averageRadarScore, buildCareerMatchRadar, computeHardFilterAxis, defaultCareerPostingFilter,
  extractGateWarnings, extractJdTerms, filterAndSortPostings, isFilterActive, isListNarrowingFilter,
  type CareerPostingFilter,
} from '../apps/web/src/career-match-radar';
import { assessment, matchFixture, postingFixture } from './fixtures/career-radar';

const localResume = '合成简历示例：用 React 维护智能体原型，以 pg 存储测试记录，负责可用性和故障回放。'.repeat(4);

function scores(radar: ReturnType<typeof buildCareerMatchRadar>) {
  return radar.dimensions.map(axis => axis.score);
}

describe('career match radar', () => {
  it('uses stored AI assessments, excludes uncertain items from clarity, and treats ungrounded AI yes/unknown as unavailable', () => {
    const unknownAi = postingFixture(1, { match: matchFixture([
      assessment('supported', 'React', 'required'), assessment('gap', 'Go', 'required'),
      assessment('uncertain', 'Redis', 'required'), assessment('supported', 'Agent', 'preferred'),
      assessment('gap', 'Kafka', 'preferred'),
    ], 'unknown') });
    const radar = buildCareerMatchRadar(unknownAi, { resumeText: 'synthetic override', resumeLabel: 'ignored' });
    expect(radar.source).toBe('ai_match');
    expect(radar.sourceLabel).toContain('radar-fixture-model');
    expect(radar.disclaimer).toContain('不作为自动排除或通过分数线');
    expect(scores(radar)).toEqual([33, 50, 80, null, 100]);
    expect(radar.dimensions[3]).toMatchObject({ status: 'unavailable', summary: '方向待核对' });
    expect(averageRadarScore(radar)).toBe(66);
    expect(radar.matchedTerms).toEqual(['React', 'Agent']);
    expect(radar.missingTerms).toEqual(['Go', 'Kafka']);

    const ungroundedYes = postingFixture(2, { match: matchFixture([assessment('supported', 'React', 'required')], 'yes', []) });
    const ungroundedRadar = buildCareerMatchRadar(ungroundedYes);
    expect(ungroundedRadar.dimensions[3]).toMatchObject({ score: null, status: 'unavailable', summary: '未附 JD 原文依据' });
  });

  it('leaves missing assessment categories unavailable and distinguishes measured zero', () => {
    const required = buildCareerMatchRadar(postingFixture(1, { match: matchFixture([assessment('gap', 'Go', 'required')], 'no') }));
    expect(required.dimensions[1]).toMatchObject({ score: null, status: 'unavailable', summary: '无加分项' });
    expect(required.dimensions[3]).toMatchObject({ score: 0, status: 'measured' });
    expect(averageRadarScore(required)).toBe(50);
    const preferred = buildCareerMatchRadar(postingFixture(2, { match: matchFixture([assessment('supported', 'Go', 'preferred')]) }));
    expect(preferred.dimensions[0]).toMatchObject({ score: null, status: 'unavailable', summary: '无必备项' });
    expect(preferred.dimensions[3]).toMatchObject({ score: 100, status: 'measured' });
    const empty = buildCareerMatchRadar({ ...postingFixture(3), match: matchFixture([]) });
    expect(empty.dimensions[2]).toMatchObject({ score: null, status: 'unavailable' });
  });

  it('uses recorded hard conditions, leaves all-unknown unavailable, and separates gate warnings', () => {
    const mixed = postingFixture(1, { reasons: ['role_matched', 'location_ambiguous', 'salary_qualified', 'employment_unknown'] });
    expect(computeHardFilterAxis(mixed.decision)).toMatchObject({ score: 75, status: 'partial' });
    expect(computeHardFilterAxis(mixed.decision).summary).toContain('2 项待核对');

    const excluded = postingFixture(2, { reasons: ['role_matched', 'city_matched', 'salary_qualified', 'owner_review_direct', 'company_blacklisted'] });
    expect(computeHardFilterAxis(excluded.decision)).toMatchObject({ score: 75, status: 'measured' });

    const reviewed = postingFixture(3, { reasons: ['role_matched', 'city_matched', 'salary_qualified', 'owner_review_direct'] });
    expect(computeHardFilterAxis(reviewed.decision)).toMatchObject({ score: 100, status: 'measured' });

    const allUnknown = postingFixture(4, { reasons: ['role_ambiguous', 'location_ambiguous', 'salary_needs_review', 'employment_unknown'] });
    expect(computeHardFilterAxis(allUnknown.decision)).toMatchObject({ score: null, status: 'unavailable', summary: '4 项均待核对' });

    const ownerExcludedWithDirect = postingFixture(5, {
      reasons: ['role_matched', 'city_matched', 'salary_qualified', 'employment_direct', 'owner_review_excluded', 'identity_missing', 'already_contacted'],
      disposition: 'excluded',
      identitySource: 'missing',
    });
    expect(computeHardFilterAxis(ownerExcludedWithDirect.decision)).toMatchObject({ score: 100, status: 'measured' });
    expect(extractGateWarnings(ownerExcludedWithDirect.decision)).toEqual([
      '你已复核排除该岗位',
      '缺少稳定岗位编号（不可批量投递）',
      '之前已联系或已确认附件（不可重复发起）',
    ]);
  });

  it('normalizes aliases, supports version suffixes, and matches Go without hyphenated false positives', () => {
    expect(extractJdTerms('good email react javascript pgpool go-to-market on-the-go')).toEqual(['React', 'JavaScript']);
    expect(extractJdTerms('React+TypeScript，AI+Agent')).toEqual(['React', 'TypeScript', 'AI', 'Agent']);
    expect(extractJdTerms('ASP.NET C++17 C#12 Java17 Go, golang，AI应用 c C++ C# Java javaScript React.js Node.js TS TypeScript PG PostgreSQL K8s Kubernetes LLM 大模型 Agent 智能体')).toEqual([
      '.NET', 'C++', 'C#', 'Java', 'Go', 'AI', 'C', 'JavaScript', 'React', 'Node.js', 'TypeScript', 'PostgreSQL', 'Kubernetes', 'LLM', 'Agent',
    ]);
  });

  it('compares selected resume text by terms and marks empty JD AI status as unavailable', () => {
    const radar = buildCareerMatchRadar(postingFixture(1), { resumeText: localResume, resumeLabel: '合成版本', customRoleKeywords: ['React', '可用性'] });
    expect(radar.source).toBe('local_resume_lexical');
    expect(radar.sourceLabel).toContain('合成版本 · 零模型调用');
    expect(radar.disclaimer).toContain('不代表完整语义评估');
    expect(scores(radar)).toEqual([75, 100, 100, 100, 100]);
    expect(radar.matchedTerms).toEqual(['React', 'Agent', 'PostgreSQL']);
    expect(radar.missingTerms).toEqual(['Go']);

    const incomplete = buildCareerMatchRadar(postingFixture(2, { title: '平台工程', jd: '新项目' }), { resumeText: 'React' });
    expect(incomplete.dimensions[0]).toMatchObject({ score: null, status: 'unavailable', summary: '无提取词' });
    expect(incomplete.dimensions[1]).toMatchObject({ score: null, status: 'unavailable' });
    expect(incomplete.dimensions[2].status).toBe('partial');
    expect(incomplete.dimensions[3]).toMatchObject({ score: 0, status: 'measured' });

    const emptyJd = buildCareerMatchRadar(postingFixture(3, { title: '平台工程', jd: '  ' }), { resumeText: localResume });
    expect(emptyJd.dimensions[3]).toMatchObject({ score: null, status: 'unavailable', summary: 'JD 正文为空，未提供' });

    const aiMissing = buildCareerMatchRadar(postingFixture(4), { resumeText: 'email and good examples' });
    expect(aiMissing.dimensions[3]).toMatchObject({ score: 50, status: 'partial' });
  });

  it('shows only rule evidence for an absent or blank comparison resume', () => {
    const radar = buildCareerMatchRadar(postingFixture(1), { resumeText: ' \n ' });
    expect(radar.source).toBe('hard_filter_only');
    expect(radar.sourceLabel).toContain('仅硬条件规则');
    expect(scores(radar)).toEqual([null, null, null, null, 100]);
    for (const axis of radar.dimensions.slice(0, 4)) expect(axis).toMatchObject({ status: 'unavailable', summary: '待选择简历' });
    expect(averageRadarScore(radar)).toBeNull();
  });
});

describe('local career posting filter', () => {
  const high = postingFixture(1, { title: 'React 平台开发', company: 'Orchid Labs', upper: 27000, match: matchFixture([assessment('supported', '消息编排', 'required')]) });
  const low = postingFixture(2, { title: 'Java 开发', upper: 40000, match: matchFixture([assessment('gap', 'Java', 'required')], 'no') });
  const noRequired = postingFixture(3, { upper: 27000, match: matchFixture([assessment('supported', 'React', 'preferred')], 'no') });
  const preview = postingFixture(4, { upper: null });
  const tiedHigh = postingFixture(5, { upper: 27000, match: high.match, disposition: 'excluded' });
  const unknownSalary = postingFixture(6, { upper: null });
  const lexical = postingFixture(7, { upper: 27000 });
  const ungroundedAi = postingFixture(8, { upper: 27000, match: matchFixture([assessment('supported', 'React', 'required')], 'yes', []) });
  const postings = [preview, low, high, tiedHigh, noRequired, unknownSalary, lexical, ungroundedAi];
  const getRadar = (posting: typeof high) => buildCareerMatchRadar(posting, { resumeText: posting === lexical ? localResume : undefined });
  const run = (filter: Partial<CareerPostingFilter>) => filterAndSortPostings(postings, { ...defaultCareerPostingFilter(), ...filter }, getRadar);

  it('matches title, company, location, salary, JD and model competency case-insensitively', () => {
    for (const term of ['  rEaCt 平台 ', 'orchid LABS']) expect(run({ query: term })).toEqual([high]);
    expect(run({ query: '消息编排' })).toEqual([high, tiedHigh]);
    expect(run({ query: '广州市' })).toEqual(postings);
    expect(run({ query: '40k' })).toEqual([low]);
    expect(run({ query: '负责示例系统' })).toEqual(postings);
    expect(run({ query: 'no result' })).toEqual([]);
  });

  it('separates model filters from local lexical filters and rejects ungrounded AI evidence', () => {
    expect(run({ matchMode: 'only_ai_match' })).toEqual([low, high, tiedHigh, noRequired, ungroundedAi]);
    expect(run({ matchMode: 'no_required_gap' })).toEqual([high, tiedHigh, ungroundedAi]);
    expect(run({ matchMode: 'lexical_high_overlap' })).toEqual([lexical]);
    expect(run({ matchMode: 'high_match' })).toEqual([high, tiedHigh, noRequired, lexical, ungroundedAi]);
    expect(run({ matchMode: 'has_ai_evidence' })).toEqual([high, tiedHigh, lexical]);
    expect(run({ matchMode: 'only_matched' })).toEqual([low, high, tiedHigh, noRequired, lexical, ungroundedAi]);
    expect(run({ matchMode: 'only_matched', minRadarScore: 96 })).toEqual([high, tiedHigh, ungroundedAi]);
    expect(run({ minRadarScore: 1 })).not.toContain(preview);
    const noGapButUncertain = postingFixture(9, { match: matchFixture([assessment('uncertain', 'Go', 'required')]) });
    expect(filterAndSortPostings([noGapButUncertain], { ...defaultCareerPostingFilter(), matchMode: 'no_required_gap' }, getRadar)).toEqual([noGapButUncertain]);
  });

  it('keeps original order by default and tiers AI matches above lexical matches when sorting by radar', () => {
    const before = JSON.stringify(postings);
    expect(run({})).toEqual(postings);
    // lexical scores 95 while noRequired/low score 75/50, yet AI-grounded postings stay in a higher tier.
    expect(run({ sortMode: 'radar_desc' })).toEqual([high, tiedHigh, ungroundedAi, noRequired, low, lexical, preview, unknownSalary]);
    expect(run({ sortMode: 'salary_desc' })).toEqual([low, high, tiedHigh, noRequired, lexical, ungroundedAi, preview, unknownSalary]);
    expect(JSON.stringify(postings)).toBe(before);
    expect(tiedHigh.decision.disposition).toBe('excluded');
  });

  it('distinguishes list-narrowing filters from sort-only changes', () => {
    const defaults = defaultCareerPostingFilter();
    expect(isFilterActive(defaults)).toBe(false);
    expect(isListNarrowingFilter(defaults)).toBe(false);
    expect(isFilterActive({ ...defaults, query: ' ' })).toBe(false);
    expect(isFilterActive({ ...defaults, sortMode: 'salary_desc' })).toBe(true);
    expect(isListNarrowingFilter({ ...defaults, sortMode: 'salary_desc' })).toBe(false);
    for (const patch of [{ query: 'React' }, { matchMode: 'high_match' }, { minRadarScore: 40 }] satisfies Partial<CareerPostingFilter>[]) {
      expect(isFilterActive({ ...defaults, ...patch })).toBe(true);
      expect(isListNarrowingFilter({ ...defaults, ...patch })).toBe(true);
    }
  });
});
