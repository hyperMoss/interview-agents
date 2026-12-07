import type { CareerDecision, CareerMatch, CareerTaskPostingView } from '../../../packages/contracts/src/career';

export type RadarDimensionKey = 'required_coverage' | 'preferred_coverage' | 'evidence_clarity' | 'ai_application' | 'hard_filter';
export type RadarAxisStatus = 'measured' | 'partial' | 'unavailable';
export type RadarDimension = { key: RadarDimensionKey; label: string; score: number | null; status: RadarAxisStatus; summary: string; detail: string };
export type RadarSourceKind = 'ai_match' | 'local_resume_lexical' | 'hard_filter_only';
export type CareerMatchRadarData = {
  source: RadarSourceKind;
  sourceLabel: string;
  disclaimer: string;
  dimensions: [RadarDimension, RadarDimension, RadarDimension, RadarDimension, RadarDimension];
  matchedTerms: string[];
  missingTerms: string[];
  gateWarnings: string[];
};

type ReasonCode = CareerDecision['reasons'][number]['code'];

const hardConditions: { label: string; pass: ReasonCode[]; fail: ReasonCode[] }[] = [
  { label: '岗位方向', pass: ['role_matched'], fail: ['role_mismatch'] },
  { label: '城市地点', pass: ['city_matched'], fail: ['city_mismatch'] },
  { label: '薪资上限', pass: ['salary_qualified'], fail: ['salary_below_minimum'] },
  { label: '雇佣关系与黑名单', pass: ['employment_direct', 'owner_review_direct'], fail: ['employment_outsourcing', 'employment_intermediary', 'company_blacklisted'] },
];

const gateReasonMessages: Partial<Record<ReasonCode, string>> = {
  identity_missing: '缺少稳定岗位编号（不可批量投递）',
  identity_conflict: '岗位编号冲突（已排除）',
  duplicate_posting: '重复岗位（已排除）',
  already_contacted: '之前已联系或已确认附件（不可重复发起）',
  owner_review_excluded: '你已复核排除该岗位',
};

export function extractGateWarnings(decision: CareerDecision): string[] {
  const warnings: string[] = [];
  const seen = new Set<string>();
  for (const reason of decision.reasons) {
    const message = gateReasonMessages[reason.code];
    if (message && !seen.has(message)) {
      seen.add(message);
      warnings.push(message);
    }
  }
  return warnings;
}

export function computeHardFilterAxis(decision: CareerDecision): RadarDimension {
  const codes = new Set(decision.reasons.map(reason => reason.code));
  if (decision.blacklistMatches.length) codes.add('company_blacklisted');
  const conditions = hardConditions.map(({ label, pass, fail }) => ({
    label,
    score: fail.some(code => codes.has(code)) ? 0 : pass.some(code => codes.has(code)) ? 100 : 50,
  }));
  const confirmed = conditions.filter(condition => condition.score === 100).length;
  const failed = conditions.filter(condition => condition.score === 0).length;
  const unknown = conditions.filter(condition => condition.score === 50).length;
  const detail = conditions.map(({ label, score }) => `${label}：${score === 100 ? '符合' : score === 0 ? '不符' : '待核对'}`).join(' · ');
  if (confirmed === 0 && failed === 0) {
    return {
      key: 'hard_filter', label: '硬条件契合',
      score: null, status: 'unavailable', summary: `${conditions.length} 项均待核对`,
      detail,
    };
  }
  return {
    key: 'hard_filter', label: '硬条件契合',
    score: Math.round(conditions.reduce((sum, condition) => sum + condition.score, 0) / conditions.length),
    status: unknown ? 'partial' : 'measured',
    summary: unknown ? `${confirmed}/${conditions.length} 项明确符合 · ${unknown} 项待核对` : `${confirmed}/${conditions.length} 项明确符合`,
    detail,
  };
}

// The list stays small so lexical scores are traceable to the displayed vocabulary.
const termVocabulary: Record<string, string[]> = {
  TypeScript: ['ts'], JavaScript: ['js'], React: ['react.js', 'reactjs'], Vue: ['vue.js', 'vuejs'],
  'Next.js': ['nextjs'], 'Node.js': ['nodejs'], 'NestJS': ['nest.js'], HTML: ['html5'], CSS: ['css3'],
  Python: [], Go: ['golang'], Java: [], Kotlin: [], Swift: [], Rust: [], C: [], 'C++': ['cpp'], 'C#': [],
  '.NET': ['dotnet', 'asp.net'], 'Spring Boot': ['springboot'], Django: [], FastAPI: [], Android: [], iOS: [],
  SQL: [], PostgreSQL: ['postgres', 'pg'], MySQL: [], Redis: [], SQLite: [], MongoDB: [], Kafka: [],
  Docker: [], Kubernetes: ['k8s'], Linux: [], 'CI/CD': [], Git: [], GraphQL: [], gRPC: [], REST: ['restful'],
  前端: ['frontend', 'front-end'], 后端: ['backend', 'back-end'], 全栈: ['fullstack', 'full-stack', 'full stack'],
  微服务: ['microservices'], 分布式系统: ['distributed systems'], 数据工程: ['data engineering'],
  自动化测试: ['automated testing'], 可观测性: ['observability'], 云原生: ['cloud native', 'cloud-native'],
  AI: ['人工智能', '生成式 AI', 'genai'], LLM: ['llms', '大语言模型', '大模型', 'large language model', 'large language models'],
  Agent: ['agents', '智能体'], RAG: ['检索增强生成'], LangChain: [], LangGraph: [], MCP: [],
  机器学习: ['machine learning'], 深度学习: ['deep learning'], NLP: ['自然语言处理'], 计算机视觉: ['computer vision'],
};
const aiTerms = new Set(['AI', 'LLM', 'Agent', 'RAG', 'LangChain', 'LangGraph', 'MCP', '机器学习', '深度学习', 'NLP', '计算机视觉']);

function normalized(text: string): string {
  return text.normalize('NFKC').toLowerCase();
}

function termPattern(term: string): string {
  const literal = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  // ASCII boundaries allow mixed Chinese text, version suffixes like Java17/C++17/C#12, and React+TypeScript,
  // while blocking hyphenated phrases like go-to-market or on-the-go from matching Go.
  const before = term === 'go' ? '(?<![a-z0-9_-])' : /^[a-z0-9.]/.test(term) ? '(?<![a-z0-9_])' : '';
  const after = term === 'c'
    ? '(?![a-z0-9_+#])'
    : term === 'go'
      ? '(?![a-z0-9_-])'
      : term === 'java' || term === 'c++' || term === 'c#'
        ? '(?![a-z_])'
        : /[a-z0-9+#]$/.test(term)
          ? '(?![a-z0-9_])'
          : '';
  return `${before}${literal}${after}`;
}

const termAliases = new Map(Object.entries(termVocabulary).flatMap(([display, aliases]) =>
  [display, ...aliases].map(alias => [normalized(alias), display] as const),
));
const vocabularyPattern = new RegExp([...termAliases.keys()].sort((a, b) => b.length - a.length).map(termPattern).join('|'), 'g');

export function extractJdTerms(text: string): string[] {
  const terms = new Set<string>();
  for (const [match] of normalized(text).replace(/\s+/g, ' ').matchAll(vocabularyPattern)) {
    const display = termAliases.get(match);
    if (display) terms.add(display);
  }
  return [...terms];
}

function dimensionByCount(key: RadarDimensionKey, label: string, count: number, total: number, empty: string, detail: string): RadarDimension {
  return {
    key, label, score: total ? Math.round(100 * count / total) : null,
    status: total ? 'measured' : 'unavailable', summary: total ? `${count}/${total} 项` : empty, detail,
  };
}

function modelAiAxis(aiApplication: CareerMatch['aiApplication']): RadarDimension {
  const quotes = aiApplication.jdSources.map(source => `「${source.quote}」`).join('、');
  if (aiApplication.value === 'yes') {
    if (!aiApplication.jdSources.length) {
      return {
        key: 'ai_application', label: 'AI 方向', score: null, status: 'unavailable',
        summary: '未附 JD 原文依据', detail: '模型标记为 AI 方向但未提供 JD 原文引用，需人工核对。',
      };
    }
    return {
      key: 'ai_application', label: 'AI 方向', score: 100, status: 'measured',
      summary: '已有岗位证据', detail: quotes,
    };
  }
  if (aiApplication.value === 'unknown') {
    return {
      key: 'ai_application', label: 'AI 方向', score: null, status: 'unavailable',
      summary: '方向待核对', detail: quotes || '当前 JD 未明确体现是否为 AI 应用方向。',
    };
  }
  return {
    key: 'ai_application', label: 'AI 方向', score: 0, status: 'measured',
    summary: '岗位未体现', detail: quotes || '已保存的模型判断未体现 AI 应用方向。',
  };
}

function modelRadar(match: CareerMatch, hardFilter: RadarDimension, gateWarnings: string[]): CareerMatchRadarData {
  const { assessments, aiApplication } = match;
  const required = assessments.filter(assessment => assessment.priority === 'required');
  const preferred = assessments.filter(assessment => assessment.priority === 'preferred');
  const supported = assessments.filter(assessment => assessment.kind === 'supported');
  const uncertainCount = assessments.filter(assessment => assessment.kind === 'uncertain').length;
  return {
    source: 'ai_match', sourceLabel: `已保存的模型匹配（${match.modelAttribution.model}）+ 硬条件规则`,
    disclaimer: '雷达图仅汇总已有匹配依据与硬条件判定用于横向对比，不作为自动排除或通过分数线。',
    dimensions: [
      dimensionByCount('required_coverage', '必备覆盖', supported.filter(item => item.priority === 'required').length, required.length, '无必备项', '已有简历证据的必备项占比。'),
      dimensionByCount('preferred_coverage', '加分匹配', supported.filter(item => item.priority === 'preferred').length, preferred.length, '无加分项', '已有简历证据的加分项占比。'),
      dimensionByCount('evidence_clarity', '证据确定度', assessments.length - uncertainCount, assessments.length, '无匹配依据', '明确有证据或明确存在缺口的能力项占比。'),
      modelAiAxis(aiApplication),
      hardFilter,
    ],
    matchedTerms: [...new Set(supported.map(assessment => assessment.competency))],
    missingTerms: [...new Set(assessments.filter(assessment => assessment.kind === 'gap').map(assessment => assessment.competency))],
    gateWarnings,
  };
}

type RadarOptions = { resumeText?: string | null; resumeLabel?: string | null; customRoleKeywords?: string[] };

function lexicalAiAxis(jdText: string, jdHasAi: boolean, resumeHasAi: boolean): RadarDimension {
  if (!jdText.trim() && !jdHasAi) {
    return {
      key: 'ai_application', label: 'AI 方向', score: null, status: 'unavailable',
      summary: 'JD 正文为空，未提供', detail: '未读到 JD 正文，无法判断岗位是否涉及 AI 方向。',
    };
  }
  if (!jdHasAi) {
    return {
      key: 'ai_application', label: 'AI 方向', score: 0, status: 'measured',
      summary: '岗位未体现', detail: '依据岗位与简历中的 AI、Agent、大模型等词项。',
    };
  }
  if (resumeHasAi) {
    return {
      key: 'ai_application', label: 'AI 方向', score: 100, status: 'measured',
      summary: '岗位和简历均体现', detail: '依据岗位与简历中的 AI、Agent、大模型等词项。',
    };
  }
  return {
    key: 'ai_application', label: 'AI 方向', score: 50, status: 'partial',
    summary: '岗位体现，简历未命中', detail: '依据岗位与简历中的 AI、Agent、大模型等词项。',
  };
}

function lexicalRadar({ title, jdText }: CareerTaskPostingView['observed'], resume: string, options: RadarOptions, hardFilter: RadarDimension, gateWarnings: string[]): CareerMatchRadarData {
  const jdTerms = extractJdTerms(`${title}\n${jdText}`);
  const resumeTerms = new Set(extractJdTerms(resume));
  const matchedTerms = jdTerms.filter(term => resumeTerms.has(term));
  const missingTerms = jdTerms.filter(term => !resumeTerms.has(term));
  const titleTerms = new Map(extractJdTerms(title).map(term => [normalized(term), term]));
  for (const keyword of options.customRoleKeywords ?? []) {
    const cleaned = normalized(keyword.trim()).replace(/\s+/g, ' ');
    if (cleaned) {
      const term = termAliases.get(cleaned) ?? cleaned;
      titleTerms.set(normalized(term), term);
    }
  }
  const normalizedResume = normalized(resume);
  const titleMatches = [...titleTerms.values()].filter(term => resumeTerms.has(term) ||
    (!termAliases.has(normalized(term)) && new RegExp(termPattern(term)).test(normalizedResume)));
  const completenessRatios = [jdText.trim().length / 120, resume.length / 120, jdTerms.length / 3];
  const complete = completenessRatios.every(ratio => ratio >= 1);
  const completeness = Math.round(100 * completenessRatios.reduce((sum, ratio) => sum + Math.min(1, ratio), 0) / completenessRatios.length);
  const jdHasAi = jdTerms.some(term => aiTerms.has(term));
  const resumeHasAi = [...resumeTerms].some(term => aiTerms.has(term));
  return {
    source: 'local_resume_lexical', sourceLabel: `本机词项对照（${options.resumeLabel ?? '已选本地简历'} · 零模型调用）+ 硬条件规则`,
    disclaimer: '本机字面词项对照，不调用模型、不代表完整语义评估，也不作为自动排除或通过分数线。',
    dimensions: [
      dimensionByCount('required_coverage', 'JD 技能命中', matchedTerms.length, jdTerms.length, '无提取词', '岗位标题和 JD 中的技术词项在简历中的命中比例。'),
      dimensionByCount('preferred_coverage', '岗位标题契合', titleMatches.length, titleTerms.size, '无可对照词', '岗位标题词项和任务自定义方向词在简历中的命中比例。'),
      {
        key: 'evidence_clarity', label: '文本完整度', score: complete ? 100 : Math.min(99, completeness),
        status: complete ? 'measured' : 'partial', summary: complete ? '文本可对照' : '对照文本偏少',
        detail: `JD ${jdText.trim().length} 字符、简历 ${resume.length} 字符、提取 ${jdTerms.length} 个词项。参考量为两份文本各 120 字符和 3 个词项。`,
      },
      lexicalAiAxis(jdText, jdHasAi, resumeHasAi),
      hardFilter,
    ],
    matchedTerms, missingTerms, gateWarnings,
  };
}

export function buildCareerMatchRadar(posting: CareerTaskPostingView, options: RadarOptions = {}): CareerMatchRadarData {
  const hardFilter = computeHardFilterAxis(posting.decision);
  const gateWarnings = extractGateWarnings(posting.decision);
  if (posting.match) return modelRadar(posting.match, hardFilter, gateWarnings);
  const resume = options.resumeText?.trim();
  if (resume) return lexicalRadar(posting.observed, resume, options, hardFilter, gateWarnings);

  function pending(key: RadarDimensionKey, label: string): RadarDimension {
    return { key, label, score: null, status: 'unavailable', summary: '待选择简历', detail: '选择本机对照简历后可查看词项依据。' };
  }
  return {
    source: 'hard_filter_only', sourceLabel: '仅硬条件规则（未运行 AI 匹配且未选择本机对照简历）',
    disclaimer: '当前仅汇总已有硬条件判定用于横向对比，不作为自动排除或通过分数线。',
    dimensions: [pending('required_coverage', '必备覆盖'), pending('preferred_coverage', '加分匹配'),
      pending('evidence_clarity', '证据确定度'), pending('ai_application', 'AI 方向'), hardFilter],
    matchedTerms: [], missingTerms: [], gateWarnings,
  };
}

export function averageRadarScore(radar: CareerMatchRadarData): number | null {
  if (radar.source === 'hard_filter_only') return null;
  const scores = radar.dimensions.flatMap(dimension => dimension.score === null ? [] : [dimension.score]);
  return scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : null;
}

export type MatchFilterMode = 'all' | 'only_ai_match' | 'no_required_gap' | 'lexical_high_overlap' | 'high_match' | 'has_ai_evidence' | 'only_matched';
export type PostingSortMode = 'default' | 'radar_desc' | 'salary_desc';
export type CareerPostingFilter = { query: string; matchMode: MatchFilterMode; sortMode: PostingSortMode; minRadarScore: number };

export function defaultCareerPostingFilter(): CareerPostingFilter {
  return { query: '', matchMode: 'all', sortMode: 'default', minRadarScore: 0 };
}

export function isListNarrowingFilter(filter: CareerPostingFilter): boolean {
  return Boolean(filter.query.trim() || filter.matchMode !== 'all' || filter.minRadarScore > 0);
}

export function isFilterActive(filter: CareerPostingFilter): boolean {
  return isListNarrowingFilter(filter) || filter.sortMode !== 'default';
}

function matchesQuery(posting: CareerTaskPostingView, query: string): boolean {
  const { title, company, location, salaryRaw, jdText } = posting.observed;
  return [title, company, location, salaryRaw, jdText, ...(posting.match?.assessments.map(item => item.competency) ?? [])]
    .some(field => normalized(field).includes(query));
}

function matchesMode(posting: CareerTaskPostingView, radar: CareerMatchRadarData, mode: MatchFilterMode, average: number | null): boolean {
  switch (mode) {
    case 'all': return true;
    case 'only_ai_match': return radar.source === 'ai_match';
    case 'high_match': return average !== null && average >= 70;
    case 'no_required_gap': {
      const required = posting.match?.assessments.filter(item => item.priority === 'required') ?? [];
      return radar.source === 'ai_match' && required.length > 0 && !required.some(item => item.kind === 'gap');
    }
    case 'lexical_high_overlap':
      return radar.source === 'local_resume_lexical' && radar.dimensions[0].score !== null && radar.dimensions[0].score >= 60;
    case 'has_ai_evidence':
      return radar.dimensions.some(axis => axis.key === 'ai_application' && axis.score === 100 && axis.status === 'measured');
    case 'only_matched': return radar.source !== 'hard_filter_only';
  }
}

function radarSortTier(source: RadarSourceKind): number {
  if (source === 'ai_match') return 2;
  if (source === 'local_resume_lexical') return 1;
  return 0;
}

export function filterAndSortPostings<T extends CareerTaskPostingView>(postings: T[], filter: CareerPostingFilter, getRadar: (posting: T) => CareerMatchRadarData): T[] {
  const query = normalized(filter.query.trim());
  const needsRadar = filter.matchMode !== 'all' || filter.sortMode === 'radar_desc' || filter.minRadarScore > 0;
  const results: { posting: T; tier: number; sortScore: number | null }[] = [];
  for (const posting of postings) {
    if (query && !matchesQuery(posting, query)) continue;
    let average: number | null = null;
    let tier = 0;
    if (needsRadar) {
      const radar = getRadar(posting);
      average = averageRadarScore(radar);
      tier = radarSortTier(radar.source);
      if (!matchesMode(posting, radar, filter.matchMode, average)) continue;
      if (filter.minRadarScore > 0 && (average === null || average < filter.minRadarScore)) continue;
    }
    results.push({
      posting,
      tier: filter.sortMode === 'radar_desc' ? tier : 0,
      sortScore: filter.sortMode === 'salary_desc' ? posting.decision.salary.monthlyUpperCny : average,
    });
  }
  if (filter.sortMode === 'radar_desc') {
    // Rank AI-grounded matches above local lexical comparisons so distinct scales never compete directly.
    results.sort((a, b) => b.tier - a.tier || (b.sortScore ?? -1) - (a.sortScore ?? -1));
  } else if (filter.sortMode === 'salary_desc') {
    results.sort((a, b) => (b.sortScore ?? -1) - (a.sortScore ?? -1));
  }
  return results.map(result => result.posting);
}
