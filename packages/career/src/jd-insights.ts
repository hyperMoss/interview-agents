import type { CareerJdCorpusItem, CareerJdCorpusSource, CareerJdCorpusStats } from '../../contracts/src/career-insights';

export type RolePresetId = 'all' | 'fde' | 'ai' | 'fullstack' | 'backend' | 'frontend';
export type RoleMatchScope = 'smart' | 'title_only' | 'title_and_jd';
export type JdPriority = 'required' | 'responsibility' | 'preferred';

export const ROLE_PRESETS = [
  { id: 'all', label: '全部岗位', keywords: [] },
  { id: 'fde', label: 'FDE（前线部署）', keywords: ['FDE', 'Forward Deployed', '前线部署', '前置部署', '前线工程', '前线开发', 'Solutions Engineer', 'Solution Engineer', 'Solutions Architect', '解决方案工程师', '解决方案架构', 'AI解决方案', '客户工程', 'Field Application Engineer', 'Field Engineer'] },
  { id: 'ai', label: 'AI / 大模型 / Agent', keywords: ['AI', '人工智能', '大模型', '大语言模型', 'LLM', 'Agent', '智能体', 'RAG', 'AIGC', '多模态', '算法', '机器学习', '深度学习', 'NLP', 'CV', 'Prompt', 'GenAI', '模型应用'] },
  { id: 'fullstack', label: '全栈', keywords: ['全栈', 'Full Stack', '前后端'] },
  { id: 'backend', label: '后端', keywords: ['后端', '服务端', '后台开发', '后台工程', 'Backend', 'Back-End', 'Server Engineer', 'Server Developer', 'Java', 'Go', 'Golang', 'PHP', 'Rust', 'C++', 'Python后端', 'Python开发', 'Node.js后端', 'Node.js服务端', '中间件', '基础架构', '分布式'] },
  { id: 'frontend', label: '前端', keywords: ['前端', '大前端', 'Web前端', 'Web开发', 'Frontend', 'Front-End', 'H5', 'React开发', 'React工程', 'Vue开发', 'Vue工程', 'Angular开发', 'Angular工程', 'Next.js开发', 'Next.js工程', 'UI开发'] },
] as const satisfies readonly { id: RolePresetId; label: string; keywords: readonly string[] }[];

export const REQUIREMENT_CATEGORIES = [
  { id: 'languages_frameworks', label: '编程语言与核心框架' },
  { id: 'ai_agent', label: 'AI / 大模型与 Agent' },
  { id: 'architecture_infra', label: '系统架构与工程基建' },
  { id: 'frontend_experience', label: '前端工程与交互体验' },
  { id: 'delivery_business', label: '业务落地与 FDE 交付' },
  { id: 'engineering_quality', label: '工程质量与研发规范' },
  { id: 'qualifications', label: '学历、经验与综合门槛' },
] as const;
export type RequirementCategory = typeof REQUIREMENT_CATEGORIES[number]['id'];

const taxonomy: Record<RequirementCategory, string[]> = {
  languages_frameworks: [
    'Java', 'JavaScript|JS', 'TypeScript|TS', 'Python', 'Go|Golang', 'C', 'C++', 'C#', 'Rust', 'PHP', 'Kotlin', 'Swift',
    'SQL', 'Shell|Bash', 'Spring Boot|Spring', 'Node.js|NodeJS', 'FastAPI', 'Django', 'NestJS', 'Gin',
  ],
  ai_agent: [
    'AI|人工智能|AIGC|GenAI', 'LLM|大模型|大语言模型', 'Agent|智能体', 'RAG|检索增强生成', 'MCP|Model Context Protocol',
    'Prompt|提示词', '工具调用|Function Calling|Tool Calling', '模型评估|Eval|LLM Evaluation', '多模态|Multimodal',
    '模型微调|Fine Tuning|LoRA|SFT', '向量检索|向量数据库|Vector Search', 'Embedding|向量嵌入', 'LangChain',
    'LangGraph', '机器学习|Machine Learning', '深度学习|Deep Learning', '自然语言处理|NLP', '计算机视觉|CV',
    '模型推理|Inference|vLLM', 'PyTorch', '知识图谱|Knowledge Graph',
  ],
  architecture_infra: [
    '微服务|Microservices', '分布式|Distributed Systems', '系统设计|System Design', '高并发|High Concurrency',
    '高可用|High Availability', '缓存|Cache', 'Redis', 'MySQL', 'PostgreSQL|Postgres|PG', 'MongoDB', 'Elasticsearch',
    '消息队列|MQ|Kafka|RabbitMQ', 'Docker|容器化', 'Kubernetes|K8s', 'Linux', '云服务|Cloud Computing|AWS|Azure|GCP',
    'RPC|gRPC', 'REST API|RESTful', '数据管道|ETL', '可观测性|Observability|OpenTelemetry',
  ],
  frontend_experience: [
    'React|React.js', 'Vue|Vue.js', 'Angular', 'Next.js|NextJS', 'HTML|HTML5', 'CSS|CSS3', '跨端开发|跨平台|H5|小程序',
    '组件化|组件库|Design System', '前端构建|Vite|Webpack', '前端性能|Web Vitals', '响应式设计|Responsive Design',
    '无障碍|Accessibility|WCAG', '服务端渲染|SSR', '搜索引擎优化|SEO', '流式交互|SSE|Server-Sent Events', 'WebSocket',
  ],
  delivery_business: [
    'FDE|Forward Deployed|前线部署|前置部署', '解决方案|Solutions Engineering', '客户沟通|客户对接|Customer Communication',
    '需求分析|需求调研|Requirements Gathering', '概念验证|POC|Proof of Concept', '最小可行产品|MVP', '项目交付|项目落地|实施交付',
    '售前|Pre-sales|Presales', '私有化部署|On-Premises', '行业知识|业务理解', '跨团队协作|Cross-Functional',
  ],
  engineering_quality: [
    '单元测试|Unit Testing', '集成测试|Integration Testing', '端到端测试|E2E Testing', '持续集成|持续交付|CI/CD',
    '版本控制|Git', '代码审查|Code Review', '技术文档|Technical Documentation', '日志监控|Monitoring',
    '性能优化|Performance Optimization', '安全开发|Secure Coding', '故障排查|Troubleshooting', '自动化测试|Test Automation',
  ],
  qualifications: [
    '本科|Bachelor', '硕士|Master’s|Master\'s', '博士|PhD', '计算机相关专业|Computer Science|CS',
    '工作年限|年以上|Years of Experience', '英语沟通|英语能力|English Proficiency', '沟通能力|Communication Skills',
    '学习能力|快速学习', '独立解决问题|Problem Solving', '开源贡献|Open Source Contribution',
  ],
};

const normalizeApostrophes = (value: string) => value.replace(/[\u2018\u2019\u02bc\u2032\uff07]/gu, "'");
const normalized = (value: string) => normalizeApostrophes(value.normalize('NFKC')).trim().toLowerCase();
const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function termPatternSource(value: string) {
  const term = normalized(value);
  const isAscii = /^[\x20-\x7e]+$/.test(term);
  const body = escapeRegex(term).replace(/(?:\s|-)+/g, '[\\s-]+').replace(/\//g, '\\s*\\/\\s*')
    .replace(/([a-z0-9])(?=[\u3400-\u9fff])|([\u3400-\u9fff])(?=[a-z0-9])/gu, '$1$2\\s*');
  const left = term === 'go'
    ? '(?<![a-z0-9_-])'
    : term === 'c'
      ? '(?<![a-z0-9_+#])'
      : /^[a-z0-9.]/.test(term)
        ? '(?<![a-z0-9_])'
        : '';
  const right = term === 'go'
    ? '(?![a-z0-9_-])'
    : term === 'c'
      ? '(?![a-z0-9_+#])'
      : term === 'java' || term === 'c++' || term === 'c#'
        ? '(?![a-z_])'
        : isAscii && /[a-z0-9+#]$/.test(term)
          ? '(?![a-z0-9_])'
          : '';
  return `${left}${body}${right}`;
}

function termPattern(value: string) {
  return new RegExp(termPatternSource(value), 'u');
}

function compileUnionPattern(terms: readonly string[], flags = 'u') {
  const sources = terms.map(term => `(?:${termPatternSource(term)})`);
  return new RegExp(sources.join('|'), flags);
}

export const REQUIREMENT_TAXONOMY = REQUIREMENT_CATEGORIES.flatMap(({ id: category }) =>
  taxonomy[category].map(entry => {
    const [label = entry, ...aliases] = entry.split('|');
    return { id: label, label, category, aliases: [label, ...aliases] };
  }));
const requirementById = new Map(REQUIREMENT_TAXONOMY.map(requirement => [requirement.id, requirement]));
const categoryByRequirementId = new Map<string, RequirementCategory>(
  REQUIREMENT_TAXONOMY.map(requirement => [requirement.id, requirement.category]),
);

const compiledRequirements = REQUIREMENT_TAXONOMY.map(requirement => {
  const unionSource = requirement.aliases.map(alias => `(?:${termPatternSource(alias)})`).join('|');
  return {
    id: requirement.id,
    category: requirement.category,
    testPattern: new RegExp(unionSource, 'u'),
    globalPattern: new RegExp(unionSource, 'gu'),
    ciGlobalPattern: new RegExp(unionSource, 'giu'),
  };
});
const compiledAiAgentRequirements = compiledRequirements.filter(requirement => requirement.category === 'ai_agent');
const compiledRolePresets = ROLE_PRESETS.map(preset => ({
  id: preset.id,
  pattern: preset.keywords.length ? compileUnionPattern(preset.keywords, 'u') : null,
}));

export function normalizeCustomKeywords(keywords: readonly string[]) {
  const byKey = new Map<string, string>();
  for (const value of keywords) {
    const keyword = value.normalize('NFKC').trim();
    if (keyword.length >= 1 && keyword.length <= 40 && !byKey.has(normalized(keyword))) byKey.set(normalized(keyword), keyword);
    if (byKey.size === 8) break;
  }
  return [...byKey.values()];
}

const headings: [JdPriority, RegExp][] = [
  ['responsibility', /^(?:岗位职责|工作职责|工作内容|responsibilities)(?=\s|[:：]|$)/iu],
  ['required', /^(?:任职要求|岗位要求|任职资格|技能要求|requirements|qualifications)(?=\s|[:：]|$)/iu],
  ['preferred', /^(?:加分项|优先条件|优先考虑|可选项|preferred(?: qualifications)?|optional(?:\s+(?:qualifications?|skills?|requirements?))?|nice to have|bonus)(?=\s|[:：]|$)/iu],
];
const preferredCue = /(?<![深广]度)优先(?!级|权|队列|调度|排序|算法|策略|原则|搜索|遍历)|加分|更佳|\b(?:bonus|plus|nice to have|preferred)\b/iu;
const requiredCue = /熟悉|精通|掌握|具备|了解|(?<!(?:非|不是|并非|不(?:做|作)?|无|没有)(?:强制|硬性)?)要求|经验|本科|硕士|年以上|(?<!非|不是|并非|不)必[须需备]|务必|\b(?:must|required|proficiency|experience)\b/iu;
const numberedMarkerGuard = '(?!\\d|[xX](?![A-Za-z0-9]))';
const bullet = new RegExp(`^(?:\\d+(?:\\.${numberedMarkerGuard}|[、．)])|[（(]\\d+[）)]|[①-⑳]|[-•·*])\\s*`, 'u');

const headingTitles = '岗位职责|工作职责|工作内容|任职要求|岗位要求|任职资格|技能要求|加分项|优先条件|优先考虑|可选项|responsibilities|requirements|qualifications|preferred(?:\\s+qualifications)?|optional(?:\\s+(?:qualifications?|skills?|requirements?))?|nice\\s+to\\s+have|bonus';
const inlineHeadingBoundary = new RegExp(`(?:([。！？；;!?\\s])|(?<=[^\\s.])\\.)(?=(?:${headingTitles})\\s*[:：])`, 'giu');
const strongClauseSplitPattern = /\r?\n|[;；。！？]|(?=[①-⑳])|\s+(?=\d+[、．)]|[（(]\d+[）)]|[-•·*]\s)/u;
const strongClauseSplitGlobal = new RegExp(strongClauseSplitPattern.source, 'gu');
const sentenceSplitPattern = /(?<=[^\s.])\.\s+(?:\d+(?:\.(?!\d)|[、．)])\s+|(?=[A-Z\u3400-\u9fff]))/u;
const sentenceSplitGlobal = new RegExp(sentenceSplitPattern.source, 'gu');
const innerSubClauseBreakGlobal = /[;；。！？!?\r\n]+/gu;

type ParenSpan = { start: number; end: number; innerStart: number; innerEnd: number };

function findTopLevelParenSpans(text: string): ParenSpan[] {
  if (!text.includes('(') && !text.includes('（')) return [];
  const spans: ParenSpan[] = [];
  const stack: number[] = [];
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    if (ch === '(' || ch === '（') {
      stack.push(i);
    } else if ((ch === ')' || ch === '）') && stack.length > 0) {
      const openIdx = stack.pop()!;
      if (stack.length === 0) {
        spans.push({ start: openIdx, end: i + 1, innerStart: openIdx + 1, innerEnd: i });
      }
    } else if (ch === '\n' && stack.length > 0) {
      let j = i + 1;
      while (j < text.length && (text[j] === ' ' || text[j] === '\t' || text[j] === '\r')) j += 1;
      if (j < text.length && text[j] === '\n') {
        stack.length = 0;
      }
    }
  }
  return spans;
}

function prepareTopLevelHeadings(jdText: string): string {
  const spans = findTopLevelParenSpans(jdText);
  if (spans.length === 0) {
    return jdText.replace(inlineHeadingBoundary, (_match, sep: string | undefined) => (
      sep && /[\r\n]/u.test(sep) ? sep : `${sep ?? ''}\n`
    ));
  }
  let out = '';
  let last = 0;
  let spanIdx = 0;
  for (const match of matchAllFresh(jdText, inlineHeadingBoundary)) {
    const idx = match.index!;
    while (spanIdx < spans.length && spans[spanIdx]!.end <= idx) spanIdx += 1;
    if (spanIdx < spans.length && idx >= spans[spanIdx]!.start && idx < spans[spanIdx]!.end) continue;
    const sep = match[1];
    out += jdText.slice(last, idx);
    out += sep && /[\r\n]/u.test(sep) ? sep : `${sep ?? ''}\n`;
    last = idx + match[0].length;
  }
  out += jdText.slice(last);
  return out;
}
function splitTopLevelByPattern(text: string, pattern: RegExp): string[] {
  const spans = findTopLevelParenSpans(text);
  if (spans.length === 0) return text.split(pattern);
  const parts: string[] = [];
  let last = 0;
  let spanIdx = 0;
  for (const match of matchAllFresh(text, pattern)) {
    const idx = match.index!;
    while (spanIdx < spans.length && spans[spanIdx]!.end <= idx) spanIdx += 1;
    if (spanIdx < spans.length && idx >= spans[spanIdx]!.start && idx < spans[spanIdx]!.end) continue;
    parts.push(text.slice(last, idx));
    last = idx + match[0].length;
  }
  parts.push(text.slice(last));
  return parts;
}

const firstNumberedItemPattern = new RegExp(`(?:^|(?<=[\\s:：,，、]))1\\.${numberedMarkerGuard}\\s*`, 'u');
const markerPatternCache = new Map<number, { find: RegExp; trimLead: RegExp }>();
function getNumberedPatterns(next: number) {
  let cached = markerPatternCache.get(next);
  if (!cached) {
    cached = {
      find: new RegExp(`(?:(?<=[^\\s.])\\.\\s*|[\\s,，、]+)(?=${next}\\.${numberedMarkerGuard})`, 'u'),
      trimLead: new RegExp(`^${next}\\.${numberedMarkerGuard}\\s*`, 'u'),
    };
    markerPatternCache.set(next, cached);
  }
  return cached;
}

function splitSequentialNumberedItems(text: string): string[] {
  const firstMatch = firstNumberedItemPattern.exec(text);
  if (!firstMatch) return [text];
  const parts: string[] = [];
  const lead = text.slice(0, firstMatch.index).replace(/[\s,，、:：]+$/u, '').trim();
  let rest = text.slice(firstMatch.index + firstMatch[0].length);
  let next = 2;
  while (rest) {
    const { find, trimLead } = getNumberedPatterns(next);
    const marker = find.exec(rest);
    if (!marker) break;
    if (parts.length === 0 && lead) parts.push(lead);
    const segment = rest.slice(0, marker.index).trim();
    if (segment) parts.push(segment);
    rest = rest.slice(marker.index + marker[0].length).replace(trimLead, '');
    next += 1;
  }
  if (parts.length === 0) return [text];
  if (rest.trim()) parts.push(rest.trim());
  return parts;
}

const mixedRequiredCue = /熟悉|精通|熟练|掌握|具备|擅长|(?<!非|不是|并非|不)必[须需备]|务必|了解|(?<!(?:非|不是|并非|不(?:做|作)?|无|没有)(?:强制|硬性)?)要求|经验|本科|硕士|年以上|\b(?:must|required|mandatory|essential|proficient|proficiency|familiar|familiarity|strong|solid|experience|know|knowing|need|needs)\b/iu;
const mixedResponsibilityCue = /负责|设计|构建|开发|训练|部署|研发|实现|优化|\b(?:build(?:ing)?|develop(?:ing)?|implement(?:ing)?|train(?:ing)?|deploy(?:ing)?|design(?:ing)?|maintain(?:ing)?|own(?:ing)?|responsible\s+for|accountable\s+for|in\s+charge\s+of|troubleshoot(?:ing)?|debug(?:ging)?|operat(?:e|ing)|manag(?:e|ing)|monitor(?:ing)?)\b/iu;
const mandatoryOverrideCue = /(?<!非|不是|并非|不)必[须需备]|(?<!无|不|非|并非|未)须(?=\s*(?:具备|熟悉|精通|熟练|掌握|了解|拥有|有))|务必|(?<!非|不是|并非|不|不做|不作|无|没有)硬性要求|不可或缺|\b(?:must|required|mandatory|essential)\b/iu;
const zhListConjunction = '\\s+(?:和|与|及|或)\\s+|(?<=[A-Za-z0-9+#.)）])\\s*(?:和|与|及|或)\\s*|\\s*(?:和|与|及|或)\\s*(?=[A-Za-z0-9+#.])';
const spacedListSlash = '(?<!\\b(?:CI|UI|TCP|I|B|C|R|A))\\s+\\/\\s+|\\s+\\/\\s+(?!(?:CD|UX|IP|O|S|W|B)\\b)';
const mixedPrioritySplit = new RegExp(`\\s*[,，]\\s*(?:(?:but(?!\\s+(?:also|not\\s+limited\\s+to)\\b)|however|while|whereas|and)\\s+|(?:但是|但|不过|然而|并且|而且|且))|\\s*[,，、]\\s*|(?<!\\bR)\\s*&\\s*(?!D\\b)|${spacedListSlash}|${zhListConjunction}|\\s+(?:but(?!\\s+(?:also|not\\s+limited\\s+to)\\b)|however|while|whereas|and)\\s+|(?:但是|但|不过|然而|并且|而且|且|(?<!高|合|归)并(?=(?:负责|主导|参与|承担|担任|协助|配合|设计|构建|开发|训练|部署|研发|实现|优化|维护|运维|排查|调试|监控|管理|搭建|编写|测试|交付|支持|必须|熟悉|精通|掌握|具备)))`, 'giu');
const isEnumSep = (sep: string) => /^\s*(?:、|和|与|及|或)\s*$/u.test(sep);
const isTightConjunction = (sep: string) => /^\s*(?:and|&|\/|并且|而且|且|、|和|与|及|或)\s*$/iu.test(sep);
const isContrastSep = (sep: string) => /\b(?:but|however|while|whereas)\b|但是|但|不过|然而/iu.test(sep);
const isCommaConjunctionSep = (sep: string) => /[,，]\s*(?:and|并且|而且|且)/iu.test(sep);
const enCopulaAdv = '(?:also|very|really|strongly|highly|greatly|especially|particularly|definitely|certainly|truly|always|often|generally|widely|clearly|distinctly|decidedly|undoubtedly|increasingly|much|more|most|quite|rather|extremely|super|strictly|necessarily|absolutely|both|all|equally|currently)';
const enCopulaJudgment = '(?:considered|deemed|viewed\\s+as|seen\\s+as|treated\\s+as|regarded\\s+as|counted\\s+as)(?:\\s+to\\s+be)?';
const enCopulaAdj = '(?:big|huge|major|strong|great|definite|real|added|additional|extra|nice|welcome|distinct|valuable|clear|helpful|useful|good|wonderful|solid|significant|desirable|beneficial|positive|distinctive|notable|key|important|sought-after)';
const enPredicateMod = `(?:${enCopulaAdv}\\s+){0,2}(?:${enCopulaJudgment}\\s+)?(?:(?:a|an|the)\\s+)?(?:${enCopulaAdv}\\s+)?(?:${enCopulaAdj}\\s+){0,2}`;
const enBenefitBoundary = '(?=\\s*(?:$|[.,;!?，。；！？)）]|\\b(?:and|or|but|however|while|whereas|though|although|yet|here|when|if|as\\s+well|for\\s+(?:this|the|our|a)\\s+(?:role|position|job|team|project|company|org)|to\\s+(?:this|the|our)\\s+(?:role|position|team|company|org)|in\\s+(?:this|the|our)\\s+(?:role|position|team|domain|area|field|context))\\b))';
const enNegatedReqMod = `(?:${enCopulaAdv}\\s+){0,2}(?:(?:a|an|the)\\s+)?(?:${enCopulaAdv}\\s+)?(?:(?:hard|strict|core|basic|minimum|mandatory|essential|real|formal|absolute)\\s+){0,2}`;
const enNegatedReqHead = '(?:required|necessary|needed|mandatory|essential|requirements?|prerequisites?|must(?:-have|\\s+have)?|necessit(?:y|ies))';
const enWaivablePreferredHead = `(?:(?:preferred|bonus|plus|nice(?:\\s+|-)to(?:\\s+|-)have|good(?:\\s+|-)to(?:\\s+|-)have)\\b|(?:advantages?|assets?|desirable|beneficial|helpful|appreciated|welcomed|valued|favorable|favourable)\\b${enBenefitBoundary})`;
const enPreferredHead = `(?:(?:preferred|bonus|plus|nice(?:\\s+|-)to(?:\\s+|-)have|good(?:\\s+|-)to(?:\\s+|-)have)\\b|(?:advantages?|assets?|optional|desirable|beneficial|helpful|appreciated|welcomed|valued|favorable|favourable)\\b${enBenefitBoundary})`;
const enSingularPreferredHead = `(?:(?:preferred|bonus|plus|nice(?:\\s+|-)to(?:\\s+|-)have|good(?:\\s+|-)to(?:\\s+|-)have)\\b|(?:advantage|asset|optional|desirable|beneficial|helpful|appreciated|welcomed|valued|favorable|favourable)\\b${enBenefitBoundary})`;
const zhOptionalCue = /(?<!不|非|并非)(?:为|属|是|作为)?可选(?:项)?(?=\s*(?:$|[)）\]】.。,，;；!！?？、]|(?:但|但是|不过|而|且|并)))/u;
const enStandalonePreferredCue = new RegExp(`\\b(?:optional|desirable|good(?:\\s+|-)to(?:\\s+|-)have)\\b${enBenefitBoundary}`, 'iu');
const trailingModifierCue = new RegExp(`(?:\\b(?:required|mandatory|essential|preferred|bonus|plus|nice(?:\\s+|-)to(?:\\s+|-)have|good(?:\\s+|-)to(?:\\s+|-)have)\\b|\\b(?:optional|desirable)\\b${enBenefitBoundary}|[（(]\\s*(?:optional|desirable|可选(?:项)?|必备)\\s*[)）]|\\b(?:is|are|be)\\s+${enPredicateMod}(?:advantages?|assets?|optional|desirable|beneficial|helpful|appreciated|welcomed|valued|favorable|favourable)\\b${enBenefitBoundary}|(?:优先(?:考虑)?|加分(?:项)?|更佳|为佳|(?<!不|非|不是|并非)可选(?:项)?|(?<!非|不是|并非|不)必[须需备]|(?<!非|不是|并非|不|不做|不作|无|没有)硬性要求))[)）.。\\s]*$`, 'iu');
const enAnaphoricNoun = '(?:skills?|technolog(?:y|ies)|tech(?:s)?|tools?|frameworks?|languages?|librar(?:y|ies)|platforms?|systems?|services?|components?|stacks?|items?|options?|ones?|areas?|topics?|concepts?|methods?|databases?|engines?|requirements?|qualifications?|experiences?|domains?|fields?|products?|modules?|packages?|solutions?|capabilit(?:y|ies)|competenc(?:y|ies)|disciplines?|subjects?|elements?|aspects?|features?)';
const enSmallCount = '(?:two|three|four|five|[2-5])';
const enAnaphoricMod = `(?:(?:${enSmallCount}|above|listed|mentioned|specific|particular|extra|additional|optional|latter|last|final)\\s+){0,2}`;
const enOfGroupRef = `(?:of\\s+(?:them|(?:the|these|those)(?:\\s+${enAnaphoricMod}${enAnaphoricNoun})?))`;
const enTheGroupRef = `(?:the\\s+(?:(?:latter|last|final|above|listed|mentioned)(?:\\s+(?:${enSmallCount}|one|${enAnaphoricNoun}))?(?:\\s+${enAnaphoricNoun})?|${enSmallCount}\\s+${enAnaphoricNoun}))`;
const enParenGroupRef = `(?:(?:both|neither|none|all|either)(?:\\s+${enOfGroupRef}|\\s+${enAnaphoricMod}${enAnaphoricNoun})?|(?:they|these|those|it|this|that)(?:\\s+${enAnaphoricMod}${enAnaphoricNoun})?|${enTheGroupRef})`;
const zhAnaphoricNoun = '(?:技能|技术|工具|框架|语言|方向|领域|经验|要求|内容|能力|模块|系统|平台|组件)';
const zhAnaphoricGroupRef = `(?:(?:这(?:[两二三四五几些]|[2-5])|后(?:两者|[两三四五2-5]项|者)|最后[两三四五2-5]项|上述|以上|该)(?:项|个|种|类)?${zhAnaphoricNoun}?)`;
const sharedPairQuantifier = /(?:两者|二者|这两项|后两者|后两项|最后两项|\b(?:both|neither|(?:(?:these|those|the)\s+)?(?:(?:latter|last|final|above|listed|mentioned)\s+)?two)\b)/iu;
const enExplicitCountPattern = /\b(?:(?:these|those|the)\s+(?:(?:latter|last|final|above|listed|mentioned)\s+)?|(?:latter|last|final)\s+)(two|three|four|five|[2-5])\b/iu;
const zhExplicitCountPattern = /(?:这|后|最后)(两|二|三|四|五|[2-5])(?:项|个|种|类|者)/u;
const smallCountValues: Record<string, number> = {
  two: 2, three: 3, four: 4, five: 5,
  '2': 2, '3': 3, '4': 4, '5': 5,
  两: 2, 二: 2, 三: 3, 四: 4, 五: 5,
};
function extractParenCountQuantifier(text: string): number | null {
  const enMatch = enExplicitCountPattern.exec(text);
  if (enMatch) return smallCountValues[enMatch[1]!.toLowerCase()] ?? null;
  const zhMatch = zhExplicitCountPattern.exec(text);
  if (zhMatch) return smallCountValues[zhMatch[1]!] ?? null;
  if (sharedPairQuantifier.test(text)) return 2;
  return null;
}
const sharedAllQuantifier = /(?:以上|全部|这几项|上述|\b(?:all|none|the\s+(?:above|listed|mentioned))\b)/iu;
const sharedPluralQuantifier = /(?:均|都|皆|它们|这些|\b(?:they|these|those)\b)/iu;
const enNorSubject = `(?:(?:it|they|either|both|any|all|none|neither)(?:\\s+${enOfGroupRef}|\\s+${enAnaphoricMod}${enAnaphoricNoun})?|(?:these|those|this|that)(?:\\s+${enAnaphoricMod}${enAnaphoricNoun})?)`;
const enNorAdv = '(?:ever|also|even|really|strictly|necessarily|generally|typically)';
const enNorModal = '(?:would|will|can|could|may|might|should|must|shall|need)';
const enNegatedModalBe = "(?:(?:would|will|can|could|may|might|should|must|shall|need)\\s+(?:not|never)\\s+be|cannot\\s+be|(?:wouldn't|won't|can't|couldn't|shouldn't|mustn't|needn't)\\s+be)";
const enQuantifierNegSubject = `(?:(?:neither|none)(?:\\s+${enOfGroupRef}|\\s+${enAnaphoricMod}${enAnaphoricNoun})?)`;
const enNorCopula = `nor(?:\\s+(?:(?:is|are)(?:\\s+${enNorSubject})?(?:\\s+${enNorAdv})?|${enNorModal}(?:\\s+${enNorSubject})?(?:\\s+${enNorAdv})?\\s+be))?`;
const enNegatedPreferredClause = new RegExp(`\\b(?:(?:is|are)\\s+(?:${enCopulaAdv}\\s+)?(?:not|never|no|neither)|(?:isn't|aren't)|${enNegatedModalBe}|${enQuantifierNegSubject}(?:\\s+(?:is|are|${enNorModal}\\s+be))?|${enNorCopula})\\s+${enPredicateMod}${enPreferredHead}|\\b(?:not(?!\\s+only\\b)|never)\\s+${enPredicateMod}${enPreferredHead}`, 'giu');
const enNegatedMandatoryClause = new RegExp(`\\b(?:(?:is|are)\\s+(?:${enCopulaAdv}\\s+)?(?:not|never|no|neither)|(?:isn't|aren't)|${enNegatedModalBe}|${enQuantifierNegSubject}(?:\\s+(?:is|are|${enNorModal}\\s+be))?|${enNorCopula})\\s+${enNegatedReqMod}${enNegatedReqHead}\\b|\\b(?:not(?!\\s+only\\b)|never)\\s+${enNegatedReqMod}${enNegatedReqHead}\\b`, 'giu');
const enSingularMandatoryCue = new RegExp(`\\bis\\s+${enNegatedReqMod}(?:required|mandatory|essential)\\b|[（(]\\s*(?:required|mandatory|essential|必备|必须)\\s*[)）]`, 'iu');
function hasMandatoryOverrideCue(text: string): boolean {
  return mandatoryOverrideCue.test(normalizeApostrophes(text).replace(enNegatedMandatoryClause, ' '));
}
const zhNegatedPreferredClause = /(?:(?:并)?不(?:作为|算|属于|是)?|非|无|未)(?:优先(?:考虑)?|加分(?:项)?|更佳|为佳|可选(?:项)?)/gu;
const pluralTrailingPredicateCue = new RegExp(`\\bare\\s+${enPredicateMod}(?:(?:required|mandatory|essential)\\b|${enPreferredHead})`, 'iu');
const pluralPreferredClauseCue = new RegExp(`\\bare\\s+${enPredicateMod}${enPreferredHead}`, 'iu');
const singularPreferredClauseCue = new RegExp(`\\b(?:is|would\\s+be|will\\s+be|can\\s+be|may\\s+be|might\\s+be)\\s+${enPredicateMod}${enSingularPreferredHead}`, 'iu');
const enTrailingNegatedReq = new RegExp(`\\b(?:(?:(?:is|are)\\s+)?(?:not|never)|(?:isn't|aren't)|${enNegatedModalBe}|${enQuantifierNegSubject}(?:\\s+(?:is|are|${enNorModal}\\s+be))?)\\s+${enNegatedReqMod}${enNegatedReqHead}\\s*$`, 'iu');
const enPurePreferredTail = new RegExp(`^(?:${enParenGroupRef}\\s+)?(?:(?:is|are|${enNorModal}\\s+be)\\s+)?${enPredicateMod}${enPreferredHead}[)）.。\\s]*$`, 'iu');
const zhNegatedReqPhrase = '(?:(?:并)?(?:非|不是)(?:必[须需备](?:项|条件)?|(?:强制|硬性)?要求)|(?:并)?不(?:必备|(?:做|作)?(?:强制|硬性)?要求)|(?:无|没有)(?:强制|硬性)要求)';
const zhTrailingNegatedReq = new RegExp(`(?:(?:均|都|皆|两者|二者|以上|全部|它们|这些|${zhAnaphoricGroupRef})\\s*)?${zhNegatedReqPhrase}\\s*$`, 'u');
const zhPurePreferredTail = new RegExp(`^(?:(?:均|都|皆|两者|二者|它们|这些|${zhAnaphoricGroupRef})\\s*)?(?:(?:可)?(?:优先(?:考虑)?|加分(?:项)?|更佳|为佳)|(?:为|属|是|作为)?可选(?:项)?)[)）.。\\s]*$`, 'u');
const enSingularNotReqButPref = new RegExp(`\\b(?:is\\s+not|isn't)\\s+${enNegatedReqMod}${enNegatedReqHead}(?:\\s*,)?\\s+(?:but|though|yet|however)\\s+(?:(?:is|${enNorModal}\\s+be)\\s+)?${enPredicateMod}${enPreferredHead}`, 'iu');
const zhNotReqButPrefCue = new RegExp(`(?:(?:均|都|皆|两者|二者|以上|全部|它们|这些|${zhAnaphoricGroupRef})\\s*)?${zhNegatedReqPhrase}(?:\\s*[,，])?\\s*(?:但是|但|不过|却)\\s*(?:(?:均|都|皆|两者|二者|它们|这些|${zhAnaphoricGroupRef})\\s*)?(?:(?:可)?(?:优先(?:考虑)?|加分(?:项)?|更佳|为佳)|(?:为|属|是|作为)?可选(?:项)?)`, 'u');
const enNotRequiredButPreferred = new RegExp(`\\b(?:(?:(?:is|are)\\s+)?(?:not|never)|(?:isn't|aren't)|${enNegatedModalBe}|${enQuantifierNegSubject}(?:\\s+(?:is|are|${enNorModal}\\s+be))?)\\s+${enNegatedReqMod}${enNegatedReqHead}(?:\\s*,)?\\s+(?:but|though|yet|however)\\s+(?:${enParenGroupRef}\\s+)?(?:(?:is|are|${enNorModal}\\s+be)\\s+)?${enPredicateMod}${enPreferredHead}`, 'giu');
const enNotReqButPrefCue = new RegExp(enNotRequiredButPreferred.source, 'iu');
const zhNotRequiredButPreferred = new RegExp(zhNotReqButPrefCue.source, 'gu');
const parenPreferredBenefitTagCue = new RegExp(`[（(][^()（）]*\\b(?:added|welcome|definite|valuable|nice|great|real|distinct|big|huge|major|strong)\\s+(?:advantages?|assets?)\\b${enBenefitBoundary}[^()（）]*[）)]`, 'iu');
const zhPreferredClauseCue = /^(?:有|熟悉|精通|熟练|掌握|具备|擅长|了解)/u;
const zhSharedPreferredCue = /(?:均|都|皆|同等|两者|二者)\s*(?:(?:为|属|是|作为)?可选(?:项)?|(?:可)?(?:优先|加分|更佳|为佳))/u;
const positivePreferredFillerCue = new RegExp(`${preferredCue.source}|\\b(?:advantages?|assets?|optional|desirable|good(?:\\s+|-)to(?:\\s+|-)have)\\b|可选`, 'giu');
const purePreferredModifierFiller = new RegExp(`^(?:[\\s/、,，·•+&:;.-]|(?:\\b(?:${enParenGroupRef}|is|are|be|would|will|can|could|may|might|should|a|an|the|of|them|big|huge|major|strong|strongly|highly|very|really|optional|optionally|considered|deemed|welcome|added|definite|valuable|nice|great|real|distinct|to|have|or|and)\\b)|${zhAnaphoricGroupRef}|项|条件|考虑|为佳|更好|可选|选修|更|均|都|皆|两者|二者|以上|全部|它们|这些)*$`, 'iu');
const parenPreferredGroupCue = new RegExp(`${sharedPairQuantifier.source}|${enExplicitCountPattern.source}|${zhExplicitCountPattern.source}|${sharedAllQuantifier.source}|${sharedPluralQuantifier.source}`, 'iu');
const parenPreferredPluralPronounCue = /(?:它们|这些|\b(?:they|these|those)\b)/iu;
const enPriorityQualNoun = '(?:qualifications?|skills?|experience|background|knowledge|proficiency|familiarity|expertise|candidates?|applicants?|requirements?|traits?|attributes?|bonus(?:es)?|stacks?|approach(?:es)?|choices?|options?|ways?|methods?|solutions?|patterns?|setups?|architectures?|designs?|strateg(?:y|ies)|practices?)';
const enAttributivePreferredAdv = '(?:(?:most|very|highly|strongly|widely|top|primary|main|internal|external|current|existing|globally|locally|internally)\\s+){0,3}';
const enCopulaDutyAdv = '(?:(?!and\\b|or\\b|but\\b|for\\b|with\\b|to\\b|of\\b|in\\b|on\\b|at\\b|by\\b|from\\b)[a-z][a-z-]{1,18}\\s+){0,3}';
const enDutyGerundAction = '(?!(?:having|knowing|being|getting|becoming|including|involving|requiring|needing|preferring|favoring|favouring)\\b)[a-z]{2,}ing';
const enPluralNonVerb = '(?:aws|k8s|css|ios|js|ts|ops|devops|mlops|aiops|gitops|secops|sysops|apis|sdks|llms|slas|slos|kpis|okrs|kubernetes|redis|postgres|jenkins|prometheus|rails|express|windows|nestjs|nextjs|nodejs|vuejs|reactjs|services|systems|tools|frameworks|libraries|clusters|containers|pipelines|databases|servers|models|agents|skills|apps|applications|platforms|components|modules|clients|nodes|pods|queues|caches|workers|jobs|tasks|metrics|logs|alerts|tests|scripts|docs|teams|roles|positions|projects|products|features|users|customers|solutions|environments|workflows|networks|architectures|interfaces|endpoints|microservices|deployments|releases|issues|incidents|tickets|bugs|requirements|qualifications|responsibilities|standards|practices|technologies|stacks|languages|clouds|images|charts|manifests|configs|configurations|policies|permissions|accounts|regions|zones|instances|volumes|buckets|tables|schemas|queries|indexes|events|streams|topics|messages|brokers|gateways|proxies|routers|balancers|firewalls|vpcs|subnets|secrets|tokens|keys|certs|certificates|dashboards|traces|spans|profiles|benchmarks|datasets|embeddings|prompts|evals|evaluations|guardrails|resources|requests|responses|workloads|operations|analytics|namespaces|ingresses|shards|replicas|tenants|daemons|controllers|schedulers|webhooks|plugins|adapters|connectors|collectors|exporters)';
const enAttributivePreferredNoun = new RegExp(
  `\\b(?:our|the|this|that|my|your|their|its|a|an|[a-z0-9][a-z0-9+#./&-]{0,18}'s?)\\s+${enAttributivePreferredAdv}(?:preferred|bonus|optional)\\s+(?!${enPriorityQualNoun}\\b)(?:(?:[.@#]?[a-z0-9][a-z0-9+#./'&-]{0,18}\\s+){0,3}(?:teams?|groups?|squads?|guilds?|chapters?|tribes?|committees?|councils?|boards?|cells?|crews?|departments?|divisions?|units?|offices?|bureaus?|centers?|centres?|labs?|studios?|branches?|hubs?|orgs?|organizations?|partners?|vendors?|providers?|customers?|clients?|accounts?|programs?|plans?|schemes?|benefits?|compensation|tooling|tools?|channels?|tiers?|status|engineers?|developers?|architects?|specialists?|leads?|members?|staff|administrators?|admins?|operators?|sres?|analysts?|scientists?|researchers?|designers?|managers?|consultants?|contractors?|personnel|workforce|practitioners?)\\b|(?:(?!${enPriorityQualNoun}\\b)[.@#]?[a-z0-9][a-z0-9+#./'&-]{0,18}\\s+){1,4}(?=${enCopulaDutyAdv}(?:does|do|did|will|would|can|could|may|might|has|have|maintains?|builds?|deploys?|develops?|manages?|owns?|operates?|handles?|supports?|runs?|leads?|uses?|works?|focuses?|involves?|covers?|includes?|drives?|delivers?|creates?|writes?|designs?|implements?|troubleshoots?|monitors?|needs?|requires?|(?!${enPluralNonVerb}\\b)[a-z]{3,}s|(?:is|are|was|were)\\s+${enCopulaDutyAdv}(?:responsible|accountable|in\\s+charge|tasked|focused|involved|dedicated|committed|not\\s+required|${enDutyGerundAction}))\\b))`,
  'giu',
);
const enRelativePronoun = /\b(?:that|which|who|whom|whose|where)\b/iu;
const enRelativePronounGlobal = /\b(that|which|who|whom|whose|where)\b/giu;
const enRelativeClauseAdv = '(?:(?:often|usually|typically|always|never|frequently|regularly|generally|mostly|mainly|commonly|actively|continuously|automatically|dynamically|constantly|widely|heavily|primarily|directly|also|already|still|just|only|even|[a-z]{3,}ly)\\s+){0,2}';
const enRelativeAuxVerb = new RegExp(`^\\s*${enRelativeClauseAdv}(?:is|are|was|were|will|would|shall|can|could|may|might|has|have|does|do)\\b`, 'iu');
const enRelativeLexVerb = new RegExp(`^\\s*${enRelativeClauseAdv}[a-z]{2,}\\b`, 'iu');
const enAttributivePluralMod = '(?:[a-z]{3,}ics|systems|operations|communications|devops|mlops|aiops|gitops|secops|sysops|services|events|logs|alerts|traces|secrets|payments|orders|users|accounts|assets|docs|tests|jobs|tasks|records|reports|settings|features|embeddings|prompts|evals|guardrails|workloads|resources|requests|responses|incidents|issues|tickets|deployments|releases|benchmarks|datasets|configs|policies|permissions)';
const enRelNonSubjVerb = `(?:runs?|serves?|uses?|handles?|maintains?|manages?|operates?|deploys?|builds?|hosts?|stores?|processes?|delivers?|supports?|provides?|takes?|makes?|completes?|restarts?|fails?|crashes?|drops?|scales?|expires?|recovers?|syncs?|lags?|spikes?|breaks?|stalls?|halts?|stops?|grows?|shrinks?|retries|retry|flushes?|hangs?|disconnects?|reconnects?|degrades?|drifts?|leaks?|blocks?|rotates?|refreshes?|reloads?|reboots?|starts?|exits?|terminates?|aborts?|panics?|triggers?|fires?|changes?|shifts?|moves?|rises?|falls?|peaks?|dips?|surges?|throttles?|rebalances?|autoscales?|(?!${enPluralNonVerb}\\b)[a-z]{3,}s)`;
const enRelMidSubjToken = `(?:(?:${enAttributivePluralMod}\\b|(?!${enRelNonSubjVerb}\\b|${enPluralNonVerb}\\b)[A-Za-z0-9+#./'&-]{1,18})\\s+)`;
const enRelFinalSubjToken = `(?:(?!${enRelNonSubjVerb}\\b)[A-Za-z0-9+#./'&-]{1,18}\\s+)`;
const enRelSubjAuxOnly = new RegExp(
  `^\\s*(?:(?:the|this|that|our|your|a|an|my|its|their)\\s+${enRelMidSubjToken}{0,3}?${enRelFinalSubjToken}|(?:we|you|they|it|he|she|[A-Z][A-Za-z0-9+#./'&-]{0,18})\\s+)${enRelativeClauseAdv}(?:is|are|was|were|will|would|shall|can|could|may|might|has|have|does|do)\\b`,
  'u',
);
const enRelSubjLexOnly = new RegExp(
  `^\\s*(?:(?:the|this|that|our|your|a|an|my|its|their)\\s+(?:[A-Za-z0-9+#./'&-]{1,18}\\s+){1,3}?|(?:we|you|they|it|he|she|[A-Z][A-Za-z0-9+#./'&-]{0,18})\\s+)${enRelativeClauseAdv}[a-z]{2,}\\b`,
  'u',
);
const enRelWhereSubjAuxOnly = new RegExp(
  `^\\s*(?:(?:the|this|that|our|your|a|an|my|its|their)\\s+)?${enRelMidSubjToken}{0,3}?${enRelFinalSubjToken}${enRelativeClauseAdv}(?:is|are|was|were|will|would|shall|can|could|may|might|has|have|does|do)\\b`,
  'u',
);
const enRelWhereSubjLexOnly = new RegExp(
  `^\\s*(?:(?:the|this|that|our|your|a|an|my|its|their)\\s+)?(?:[A-Za-z0-9+#./'&-]{1,18}\\s+){1,3}?${enRelativeClauseAdv}[a-z]{2,}\\b`,
  'u',
);
const enGerundMainPredicateSource = '\\b(?:is|are|was|were|will|would|shall|can|could|may|might|has|have|does|do|takes(?:\\s+up)?|makes(?:\\s+up)?|completes|accounts\\s+for|belongs|falls|involves|requires|includes|means|counts|forms|constitutes|represents|occupies|consumes|fills|rounds\\s+out|anchors|comprises|remains|becomes|stays|proves|seems|demands|needs|serves\\s+as|acts\\s+as|works\\s+as|functions\\s+as|operates\\s+as|contributes\\s+to|ties\\s+into|fits\\s+into|sits\\s+(?:with|in|under)|rests\\s+with|lies\\s+(?:with|in)|depends\\s+on|relies\\s+on|drives|defines|underpins|finishes|concludes)\\b(?=\\s+[.@#]?[A-Za-z0-9])';
const enGerundMainPredicate = new RegExp(enGerundMainPredicateSource, 'u');
const enGerundPostRelPredicate = new RegExp(
  '\\b(?:is|was|will|would|shall|can|could|may|might|has|does|takes(?:\\s+up)?|makes(?:\\s+up)?|completes|accounts\\s+for|belongs|falls|involves|requires|includes|means|counts|forms|constitutes|represents|occupies|consumes|fills|rounds\\s+out|anchors|comprises|remains|becomes|stays|proves|seems|demands|needs|serves\\s+as|acts\\s+as|works\\s+as|functions\\s+as|operates\\s+as|contributes\\s+to|ties\\s+into|fits\\s+into|sits\\s+(?:with|in|under)|rests\\s+with|lies\\s+(?:with|in)|depends\\s+on|relies\\s+on|drives|defines|underpins|finishes|concludes)\\b(?=\\s+[.@#]?[A-Za-z0-9])',
  'u',
);
function hasGerundMainClausePredicate(clause: string): boolean {
  const relMatches = [...matchAllFresh(clause, enRelativePronounGlobal)];
  if (relMatches.length === 0) {
    return enGerundMainPredicate.test(clause);
  }
  const beforeFirstRel = clause.slice(0, relMatches[0]!.index!);
  if (enGerundMainPredicate.test(beforeFirstRel)) return true;
  for (let i = 0; i < relMatches.length; i += 1) {
    const match = relMatches[i]!;
    const relWord = match[1]!.toLowerCase();
    const start = match.index! + match[0].length;
    const end = i + 1 < relMatches.length ? relMatches[i + 1]!.index! : clause.length;
    const segment = clause.slice(start, end);
    const relVerbMatch = relWord === 'where' || relWord === 'whose' || relWord === 'whom'
      ? (enRelWhereSubjAuxOnly.exec(segment) ?? enRelWhereSubjLexOnly.exec(segment) ?? enRelativeAuxVerb.exec(segment) ?? enRelativeLexVerb.exec(segment))
      : (enRelativeAuxVerb.exec(segment) ?? enRelSubjAuxOnly.exec(segment) ?? enRelSubjLexOnly.exec(segment) ?? enRelativeLexVerb.exec(segment));
    if (!relVerbMatch) continue;
    const remainder = segment.slice(relVerbMatch[0].length).replace(/\b(?:and|or)\s+[a-z]+\b/giu, ' ');
    if (enGerundPostRelPredicate.test(remainder)) return true;
  }
  return false;
}
function stripNegatedPreferred(text: string): string {
  return normalizeApostrophes(text)
    .replace(enNegatedPreferredClause, ' ')
    .replace(zhNegatedPreferredClause, ' ')
    .replace(enAttributivePreferredNoun, ' ');
}
function hasPreferredCue(text: string): boolean {
  const positive = stripNegatedPreferred(text);
  return preferredCue.test(positive)
    || zhOptionalCue.test(positive)
    || enStandalonePreferredCue.test(positive)
    || singularPreferredClauseCue.test(positive)
    || pluralPreferredClauseCue.test(positive)
    || parenPreferredBenefitTagCue.test(positive)
    || enNotReqButPrefCue.test(positive)
    || zhNotReqButPrefCue.test(positive);
}
function isPurePreferredTag(inner: string): boolean {
  const normalizedInner = normalizeApostrophes(inner);
  const positive = stripNegatedPreferred(normalizedInner);
  const isTag = hasPreferredCue(normalizedInner)
    || /\b(?:added|welcome|definite|valuable|nice|great|real|distinct|big|huge|major|strong)\s+(?:advantages?|assets?)\b/iu.test(positive)
    || /^(?:optional|desirable|good(?:\s+|-)to(?:\s+|-)have|可选)$/iu.test(positive.trim());
  if (!isTag) return false;
  const remainder = normalizedInner
    .replace(enNotRequiredButPreferred, ' ')
    .replace(zhNotRequiredButPreferred, ' ')
    .replace(positivePreferredFillerCue, ' ');
  return purePreferredModifierFiller.test(remainder);
}
function matchAllFresh(text: string, pattern: RegExp): RegExpStringIterator<RegExpExecArray> {
  pattern.lastIndex = 0;
  return text.matchAll(pattern);
}
function hasParenPreferredTag(text: string): boolean {
  for (const span of findTopLevelParenSpans(text)) {
    if (isPurePreferredTag(text.slice(span.innerStart, span.innerEnd).trim())) return true;
  }
  return false;
}
function hasGroupParenPreferredTag(text: string): boolean {
  for (const span of findTopLevelParenSpans(text)) {
    const inner = text.slice(span.innerStart, span.innerEnd).trim();
    if (isPurePreferredTag(inner) && parenPreferredGroupCue.test(inner)) return true;
  }
  return false;
}
function getParenPreferredCount(text: string): number | null {
  for (const span of findTopLevelParenSpans(text)) {
    const inner = text.slice(span.innerStart, span.innerEnd).trim();
    if (isPurePreferredTag(inner)) {
      const count = extractParenCountQuantifier(inner);
      if (count !== null) return count;
    }
  }
  return null;
}
function hasPluralPronounParenPreferredTag(text: string): boolean {
  for (const span of findTopLevelParenSpans(text)) {
    const inner = text.slice(span.innerStart, span.innerEnd).trim();
    if (isPurePreferredTag(inner) && parenPreferredPluralPronounCue.test(inner)) return true;
  }
  return false;
}
function stripParenTags(text: string): string {
  const spans = findTopLevelParenSpans(text);
  if (spans.length === 0) return text.trim();
  let out = '';
  let last = 0;
  for (const span of spans) {
    out += `${text.slice(last, span.start)} `;
    last = span.end;
  }
  out += text.slice(last);
  return out.trim();
}
function hasSingleParenPreferredTag(text: string): boolean {
  return hasParenPreferredTag(text) && !hasGroupParenPreferredTag(text);
}

const enQualAdv = '(?:(?:also|actively|deeply|thoroughly|clearly|fully|really|strictly|truly)\\s+)?';
const enBeAdv = '(?:(?:also|actively|deeply|thoroughly|clearly|fully|really|strictly|truly|very|highly|strongly|extremely|reasonably|fairly|quite|solidly|broadly|well)[\\s-]+){0,2}';
const enBeQualHead = `be\\s+${enBeAdv}(?:able\\s+to|capable\\s+of|proficient|familiar|experienced|skilled|fluent|comfortable|knowledgeable|versed|adept|competent|certified|strong|hands-on|(?:an?\\s+)?expert)\\b`;
const explicitMandatoryQualificationCue = new RegExp(`(?:(?<!非|不是|并非|不)必[须需备]|(?<!无|不|非|并非|未)须|务必|(?<!非|不是|并非|不|不做|不作|无|没有)硬性要求|不可或缺)\\s*(?:具备|熟悉|精通|熟练|掌握|了解|拥有|有)|\\b(?:must|required(?:\\s+to)?|mandatory(?:\\s+to)?|essential(?:\\s+to)?)\\s+${enQualAdv}(?:have|possess|demonstrate|know(?:\\s+how\\s+to)?|understand|${enBeQualHead})\\b|\\b(?:experience|proficiency|familiarity|knowledge|expertise|background|ability|skills?)\\b[^,.;]{0,30}\\b(?:required|mandatory|essential)\\b|(?:经验|能力|背景|基础)\\s*(?:(?<!非|不是|并非|不)必[须需备]|(?<!非|不是|并非|不|不做|不作|无|没有)硬性要求)`, 'iu');
const enRequiredToNonQualAction = new RegExp(`\\b(?:(?:required|mandatory|essential)\\s+to|must)\\s+(?!${enQualAdv}(?:have|possess|demonstrate|know|understand|${enBeQualHead})\\b)[a-z][a-z-]{1,24}\\b`, 'iu');
const zhDutyActionAfterMandatory = /(?:(?<!非|不是|并非|不)必[须需备]|(?<!无|不|非|并非|未)须|务必)\s*(?:负责|主导|参与|承担|担任|协助|配合|设计|构建|开发|训练|部署|研发|实现|优化|维护|运维|排查|调试|监控|管理|搭建|编写|测试|交付|支持|保障|推进|落地|处理|解决|迁移|升级|压测|调优)/u;
function isDutyUnderMandatory(text: string): boolean {
  const cleaned = normalizeApostrophes(text).replace(enNegatedMandatoryClause, ' ');
  if (explicitMandatoryQualificationCue.test(cleaned)) return false;
  return enRequiredToNonQualAction.test(cleaned) || zhDutyActionAfterMandatory.test(cleaned);
}
function isMandatoryOverDuty(text: string): boolean {
  if (!hasMandatoryOverrideCue(text)) return false;
  const cleaned = normalizeApostrophes(text).replace(enNegatedMandatoryClause, ' ');
  if (explicitMandatoryQualificationCue.test(cleaned)) return true;
  if (enRequiredToNonQualAction.test(cleaned) || zhDutyActionAfterMandatory.test(cleaned)) return false;
  return !mixedResponsibilityCue.test(cleaned);
}
function classifySinglePriority(text: string, section: JdPriority | undefined): JdPriority {
  if (section === 'preferred') {
    return !hasPreferredCue(text) && hasMandatoryOverrideCue(text) ? 'required' : 'preferred';
  }
  if (section === 'responsibility' && !hasPreferredCue(text) && isMandatoryOverDuty(text)) {
    return 'required';
  }
  if (hasPreferredCue(text)) return 'preferred';
  if (section !== undefined) return section;
  if (isDutyUnderMandatory(text)) return 'responsibility';
  if (bareDutyLeadPattern.test(text) && !zhNominalizedQualEnd.test(text) && !hasMandatoryOverrideCue(text)) {
    return 'responsibility';
  }
  return requiredCue.test(text) ? 'required' : 'responsibility';
}

function splitMixedCommaOrContrast(text: string, section: JdPriority | undefined): { text: string; priority: JdPriority }[] {
  const hasMandatoryOverride = section === 'preferred' && hasMandatoryOverrideCue(text);
  if (section === 'preferred' && !hasMandatoryOverride) {
    return [{ text, priority: 'preferred' }];
  }
  const hasResponsibilityMandatory = section === 'responsibility' && hasMandatoryOverrideCue(text);
  const hasHeadinglessMixedDuty = section === undefined && mixedResponsibilityCue.test(text) && (hasMandatoryOverrideCue(text) || mixedRequiredCue.test(text));
  if (section !== 'preferred' && !hasPreferredCue(text) && !hasResponsibilityMandatory && !hasHeadinglessMixedDuty) {
    return [{ text, priority: classifySinglePriority(text, section) }];
  }
  const segments: string[] = [];
  const seps: string[] = [];
  const parenSpans = findTopLevelParenSpans(text);
  let last = 0;
  let spanIdx = 0;
  for (const match of matchAllFresh(text, mixedPrioritySplit)) {
    const idx = match.index!;
    while (spanIdx < parenSpans.length && parenSpans[spanIdx]!.end <= idx) spanIdx += 1;
    if (spanIdx < parenSpans.length && idx >= parenSpans[spanIdx]!.start && idx < parenSpans[spanIdx]!.end) continue;
    segments.push(text.slice(last, idx));
    seps.push(match[0]);
    last = idx + match[0].length;
  }
  segments.push(text.slice(last));
  const rawSegments = segments;
  const rawSeps = seps;
  const mergedSegments: string[] = [];
  const mergedSeps: string[] = [];
  const hasExplicitCountParenTag = rawSegments.some(seg => getParenPreferredCount(seg) !== null);
  const isEnumBoundary = (prev: string, next: string) =>
    hasExplicitCountParenTag
    || trailingModifierCue.test(stripNegatedPreferred(prev.trim()))
    || hasParenPreferredTag(prev)
    || hasParenPreferredTag(next)
    || zhPreferredClauseCue.test(next.trim())
    || (hasMandatoryOverrideCue(prev) && hasPreferredCue(next))
    || hasMandatoryOverrideCue(next)
    || (section !== 'required' && hasMandatoryOverrideCue(prev) && bareDutyLeadPattern.test(next) && !zhNominalizedQualEnd.test(next));
  for (let i = 0; i < rawSegments.length; i += 1) {
    let combined = rawSegments[i]!;
    while (
      i < rawSeps.length
      && (
        (
          isContrastSep(rawSeps[i]!)
          && (
            (enTrailingNegatedReq.test(normalizeApostrophes(combined)) && enPurePreferredTail.test(rawSegments[i + 1]!.trim()))
            || (zhTrailingNegatedReq.test(combined) && zhPurePreferredTail.test(rawSegments[i + 1]!.trim()))
          )
        )
        || (isEnumSep(rawSeps[i]!) && !isEnumBoundary(combined, rawSegments[i + 1]!))
      )
    ) {
      combined = `${combined}${rawSeps[i]!}${rawSegments[i + 1]!}`;
      i += 1;
    }
    mergedSegments.push(combined);
    if (i < rawSeps.length) mergedSeps.push(rawSeps[i]!);
  }
  segments.length = 0;
  segments.push(...mergedSegments);
  seps.length = 0;
  seps.push(...mergedSeps);
  if (segments.length <= 1) {
    return [{ text, priority: classifySinglePriority(text, section) }];
  }
  const enQualGerundLead = /\b(?:experience|familiarity|proficiency|background|skills?|knowledge)\b[^,.;]*\b[a-z]{3,}ing\b/iu;
  const enBareGerundStart = /^\s*[a-z]{3,}ing\b/iu;
  const enGerundListSep = /^(?:\s*,\s*(?:(?:and|or)\s+)?|\s+(?:and|or)\s+)$/iu;
  let inQualGerundChain = false;
  const explicitCues: (JdPriority | null)[] = segments.map((segment, segIdx) => {
    const trimmed = segment.trim();
    if (!trimmed) {
      inQualGerundChain = false;
      return null;
    }
    const normTrimmed = normalizeApostrophes(trimmed);
    if (hasPreferredCue(normTrimmed)) {
      inQualGerundChain = false;
      return 'preferred';
    }
    if (section === 'preferred') {
      inQualGerundChain = false;
      if (hasMandatoryOverrideCue(normTrimmed)) return 'required';
      if (mixedRequiredCue.test(normTrimmed.replace(enNegatedMandatoryClause, ' ')) || mixedResponsibilityCue.test(normTrimmed)) return 'preferred';
      return null;
    }
    const sepBefore = segIdx > 0 ? (seps[segIdx - 1] ?? '') : '';
    const continuesGerundChain =
      segIdx > 0
      && inQualGerundChain
      && enGerundListSep.test(sepBefore)
      && enBareGerundStart.test(normTrimmed)
      && !hasGerundMainClausePredicate(normTrimmed);
    if (continuesGerundChain) return null;
    const continuesGerundInternalAnd =
      segIdx > 0
      && inQualGerundChain
      && /^\s*(?:and|or)\s*$/iu.test(sepBefore)
      && !hasMandatoryOverrideCue(normTrimmed)
      && !hasGerundMainClausePredicate(normTrimmed)
      && (
        !bareDutyLeadPattern.test(normTrimmed)
        || enRelativePronoun.test(segments[segIdx - 1] ?? '')
      );
    if (continuesGerundInternalAnd) return null;
    inQualGerundChain = enQualGerundLead.test(normTrimmed) && !isDutyUnderMandatory(normTrimmed);
    if (section === 'responsibility') {
      if (isMandatoryOverDuty(normTrimmed)) return 'required';
      if (mixedResponsibilityCue.test(normTrimmed)) return 'responsibility';
      return null;
    }
    if (section === undefined && isDutyUnderMandatory(normTrimmed)) return 'responsibility';
    if (section === undefined && bareDutyLeadPattern.test(normTrimmed) && !zhNominalizedQualEnd.test(normTrimmed) && !hasMandatoryOverrideCue(normTrimmed)) return 'responsibility';
    if (mixedRequiredCue.test(normTrimmed.replace(enNegatedMandatoryClause, ' '))) return 'required';
    if (mixedResponsibilityCue.test(normTrimmed)) return 'responsibility';
    return null;
  });
  const hasPreferred = explicitCues.includes('preferred');
  const hasNonPreferredExplicit = explicitCues.some(cue => cue === 'required' || cue === 'responsibility');
  const hasSectionPreferenceComma = (boundaryIdx: number, unitClosedByAnd: boolean): boolean => {
    if (section === 'preferred') return false;
    const sep = seps[boundaryIdx] ?? '';
    const nextSeg = segments[boundaryIdx + 1] ?? '';
    const prevSeg = segments[boundaryIdx] ?? '';
    if (section !== undefined && (
      (explicitCues[boundaryIdx + 1] === 'preferred' && hasSingleParenPreferredTag(nextSeg))
      || (explicitCues[boundaryIdx] === 'preferred' && hasSingleParenPreferredTag(prevSeg))
    )) {
      return true;
    }
    const isCountEligibleSep = (/[,，、]/u.test(sep) || isEnumSep(sep)) && !isCommaConjunctionSep(sep);
    if (isCountEligibleSep) {
      let targetIdx = boundaryIdx + 1;
      let totalItems = 0;
      let validChain = true;
      while (targetIdx < segments.length) {
        totalItems += countItemsInGroup(stripParenTags(segments[targetIdx]!));
        const targetCue = explicitCues[targetIdx];
        if (targetCue === 'preferred') {
          const parenCount = getParenPreferredCount(segments[targetIdx]!);
          if (parenCount !== null && totalItems === parenCount) return true;
          break;
        }
        if (targetCue !== null) break;
        const midSep = seps[targetIdx] ?? '';
        if (isContrastSep(midSep)) {
          validChain = false;
          break;
        }
        targetIdx += 1;
      }
      if (section === undefined) return false;
      if (!/[,，]/u.test(sep)) return false;
      if (
        validChain
        && explicitCues[boundaryIdx + 1] === 'preferred'
        && hasPluralPronounParenPreferredTag(nextSeg)
        && hasInternalGroupConjunction(stripParenTags(nextSeg))
      ) {
        return true;
      }
      if (
        validChain
        && explicitCues[boundaryIdx + 1] === null
        && boundaryIdx + 2 < segments.length
        && explicitCues[boundaryIdx + 2] === 'preferred'
        && isTightConjunction(seps[boundaryIdx + 1]!)
        && hasPluralPronounParenPreferredTag(segments[boundaryIdx + 2]!)
      ) {
        return true;
      }
    }
    if (section === undefined || !/[,，]/u.test(sep)) return false;
    const nextIsSharedZhPreferred = zhSharedPreferredCue.test(nextSeg) && !/[和及与、]/u.test(nextSeg);
    if (
      explicitCues[boundaryIdx + 1] === 'preferred'
      && !nextIsSharedZhPreferred
      && (
        singularPreferredClauseCue.test(nextSeg)
        || enSingularNotReqButPref.test(normalizeApostrophes(nextSeg))
        || zhNotReqButPrefCue.test(nextSeg)
        || hasSingleParenPreferredTag(nextSeg)
        || sep.includes('，')
        || zhPreferredClauseCue.test(nextSeg.trim())
      )
    ) {
      return true;
    }
    if (nextIsSharedZhPreferred) return false;
    return !isCommaConjunctionSep(sep) && (unitClosedByAnd || /[和及与、]/u.test(prevSeg));
  };
  let seenTightBefore = false;
  let hasSectionPreferenceBreak = false;
  for (let i = 0; i < seps.length; i += 1) {
    if (hasSectionPreferenceComma(i, seenTightBefore)) {
      hasSectionPreferenceBreak = true;
      break;
    }
    if (isTightConjunction(seps[i]!) || isCommaConjunctionSep(seps[i]!)) {
      seenTightBefore = true;
    } else if (/[,，]/u.test(seps[i]!)) {
      seenTightBefore = false;
    }
  }
  const hasSectionContrastSplit =
    section !== undefined
    && section !== 'preferred'
    && hasPreferred
    && (seps.some(isContrastSep) || hasSectionPreferenceBreak);
  const hasResponsibilityMandatorySplit = section === 'responsibility' && explicitCues.includes('required');
  const hasHeadinglessMixedDutySplit = section === undefined && explicitCues.includes('required') && explicitCues.includes('responsibility');
  if (section === 'preferred') {
    if (!hasNonPreferredExplicit) {
      return [{ text, priority: 'preferred' }];
    }
  } else if (!hasResponsibilityMandatorySplit && !hasHeadinglessMixedDutySplit && (!hasPreferred || (!hasNonPreferredExplicit && !hasSectionContrastSplit))) {
    return [{ text, priority: classifySinglePriority(text, section) }];
  }

  const resolveExplicit = (cue: 'required' | 'responsibility' | 'preferred'): JdPriority =>
    cue === 'preferred'
      ? 'preferred'
      : (section === 'preferred'
        ? 'required'
        : (section === 'responsibility' && cue === 'required' ? 'required' : (section ?? cue)));

  const startsFollowingTrailingList = (boundaryIdx: number, currentPriority: JdPriority): boolean => {
    const boundarySep = seps[boundaryIdx] ?? '';
    let k = boundaryIdx + 1;
    while (k < segments.length && explicitCues[k] === null) {
      const midSep = seps[k] ?? '';
      if (isContrastSep(midSep)) return false;
      k += 1;
    }
    if (k >= segments.length) return false;
    const targetCue = explicitCues[k];
    if (targetCue === null || targetCue === undefined || resolveExplicit(targetCue) === currentPriority) return false;
    const targetSeg = segments[k]!.trim();
    const hasPluralTrailing = pluralTrailingPredicateCue.test(targetSeg);
    const hasTrailing = trailingModifierCue.test(stripNegatedPreferred(targetSeg));
    if (!hasPluralTrailing && !hasTrailing) return false;
    if (k === boundaryIdx + 2) {
      const linkSep = seps[boundaryIdx + 1] ?? '';
      if (isTightConjunction(linkSep) && (hasPluralTrailing || !isTightConjunction(boundarySep))) {
        return true;
      }
      if (hasPluralTrailing && !isTightConjunction(boundarySep)) {
        return true;
      }
      return false;
    }
    if (!hasPluralTrailing || isTightConjunction(boundarySep)) return false;
    for (let m = boundaryIdx + 1; m < k - 1; m += 1) {
      const midSep = seps[m] ?? '';
      if (isContrastSep(midSep) || isTightConjunction(midSep) || isCommaConjunctionSep(midSep)) {
        return false;
      }
    }
    return isCommaConjunctionSep(seps[k - 1] ?? '');
  };

  type PriorityUnit = {
    start: number;
    end: number;
    hasComma: boolean;
    closedByAnd: boolean;
    splitByContrast: boolean;
    priority: JdPriority | null;
  };
  const units: PriorityUnit[] = [];
  let currentUnit: PriorityUnit = {
    start: 0,
    end: 0,
    hasComma: false,
    closedByAnd: false,
    splitByContrast: false,
    priority: explicitCues[0] !== null ? resolveExplicit(explicitCues[0]!) : null,
  };

  for (let i = 0; i < seps.length; i += 1) {
    const sep = seps[i]!;
    const nextIdx = i + 1;
    const nextCue = explicitCues[nextIdx]!;
    const nextPriority = nextCue !== null ? resolveExplicit(nextCue) : null;
    const prevTrimmed = segments[i]!.trim();
    const isSectionPreferenceBoundary = hasSectionPreferenceComma(i, currentUnit.closedByAnd);
    const prevHasParenPreferredTag = section !== undefined && section !== 'preferred' && hasParenPreferredTag(prevTrimmed);
    const nextSeg = segments[nextIdx] ?? '';
    const normNextSeg = normalizeApostrophes(nextSeg);
    const normPrevTrimmed = normalizeApostrophes(prevTrimmed);
    const nextHasSectionMandatoryOverride = (section === 'preferred' || section === 'responsibility') && (
      (isEnumSep(sep) && (section === 'preferred' ? hasMandatoryOverrideCue(normNextSeg) : isMandatoryOverDuty(normNextSeg)))
      || (enSingularMandatoryCue.test(normNextSeg.replace(enNegatedMandatoryClause, ' ')) && hasMandatoryOverrideCue(normNextSeg))
      || (section === 'responsibility' && /[,，]/u.test(sep) && isMandatoryOverDuty(normNextSeg) && !pluralTrailingPredicateCue.test(normNextSeg))
    );
    const prevHasClauseWaiver =
      normPrevTrimmed.replace(enNegatedMandatoryClause, '') !== normPrevTrimmed
      || normPrevTrimmed.replace(enNegatedPreferredClause, '') !== normPrevTrimmed;

    const shouldSplit =
      isContrastSep(sep)
      || isSectionPreferenceBoundary
      || nextHasSectionMandatoryOverride
      || prevHasClauseWaiver
      || trailingModifierCue.test(stripNegatedPreferred(prevTrimmed))
      || (currentUnit.closedByAnd && currentUnit.priority !== null && /[,，]/u.test(sep))
      || (isCommaConjunctionSep(sep) && !currentUnit.hasComma && currentUnit.priority !== null)
      || (currentUnit.priority !== null && nextPriority !== null && nextPriority !== currentUnit.priority)
      || (currentUnit.priority !== null && nextCue === null && startsFollowingTrailingList(i, currentUnit.priority));

    if (shouldSplit) {
      units.push(currentUnit);
      currentUnit = {
        start: nextIdx,
        end: nextIdx,
        hasComma: false,
        closedByAnd: false,
        splitByContrast: isContrastSep(sep) || isSectionPreferenceBoundary || prevHasParenPreferredTag || nextHasSectionMandatoryOverride || prevHasClauseWaiver,
        priority: nextPriority,
      };
    } else {
      currentUnit.end = nextIdx;
      if (/[,，]/u.test(sep)) currentUnit.hasComma = true;
      if (isTightConjunction(sep) || isCommaConjunctionSep(sep)) currentUnit.closedByAnd = true;
      if (currentUnit.priority === null && nextPriority !== null) {
        currentUnit.priority = nextPriority;
      }
    }
  }
  units.push(currentUnit);

  const resolvedCues: JdPriority[] = new Array(segments.length);
  for (let uIdx = 0; uIdx < units.length; uIdx += 1) {
    const unit = units[uIdx]!;
    let unitPriority = unit.priority;
    if (unitPriority === null) {
      for (let k = uIdx + 1; k < units.length; k += 1) {
        if (units[k]!.splitByContrast) break;
        if (units[k]!.priority !== null) {
          unitPriority = units[k]!.priority;
          break;
        }
      }
    }
    if (unitPriority === null) {
      for (let k = uIdx - 1; k >= 0; k -= 1) {
        if (units[k + 1]!.splitByContrast) break;
        if (units[k]!.priority !== null) {
          unitPriority = units[k]!.priority;
          break;
        }
      }
    }
    for (let segIdx = unit.start; segIdx <= unit.end; segIdx += 1) {
      resolvedCues[segIdx] = unitPriority ?? classifySinglePriority(segments[segIdx]!, section);
    }
  }

  const merged: { text: string; priority: JdPriority }[] = [];
  for (let i = 0; i < segments.length; i += 1) {
    const partText = segments[i]!;
    if (!partText.trim()) continue;
    const priority = resolvedCues[i]!;
    const current = merged.at(-1);
    if (current && current.priority === priority) {
      const sep = seps[i - 1] ?? ', ';
      current.text = `${current.text}${sep}${partText}`.trim();
    } else {
      merged.push({ text: partText.trim(), priority });
    }
  }
  return merged.length > 0 ? merged : [{ text, priority: classifySinglePriority(text, section) }];
}

function isPureMandatoryTag(inner: string): boolean {
  const norm = normalizeApostrophes(inner).trim();
  return /^(?:required|mandatory|essential|必备|必须)$/iu.test(norm);
}

function collectStrippedTargetsFromInner(
  inner: string,
  innerClauses: readonly { text: string; priority: JdPriority }[],
  outerPriority: JdPriority,
): RegExp[] {
  const patterns: RegExp[] = [];
  const normInner = normalized(inner);
  const cleanedInner = stripWaivedRequirements(normInner);
  if (cleanedInner !== normInner) {
    for (const req of compiledRequirements) {
      if (req.testPattern.test(normInner) && !req.testPattern.test(cleanedInner)) {
        patterns.push(req.ciGlobalPattern);
      }
    }
    for (const token of extractExplicitWaivedTokens(normalizeApostrophes(inner))) {
      patterns.push(new RegExp(termPatternSource(token), 'giu'));
    }
  }
  for (const clause of innerClauses) {
    const isRequiredPreferredOverride =
      (outerPriority === 'required' && clause.priority === 'preferred')
      || (outerPriority === 'preferred' && clause.priority === 'required');
    if (!isRequiredPreferredOverride) continue;
    const cleaned = stripWaivedRequirements(normalized(clause.text));
    if (!cleaned.trim()) continue;
    for (const req of compiledRequirements) {
      if (req.testPattern.test(cleaned)) {
        patterns.push(req.ciGlobalPattern);
      }
    }
  }
  return patterns;
}

function applyAnalysisOverrides(
  clauses: readonly { text: string; priority: JdPriority }[],
  patterns: readonly RegExp[],
): ParsedClause[] {
  if (patterns.length === 0) return clauses.map(clause => ({ text: clause.text, priority: clause.priority }));
  return clauses.map(clause => {
    let analysisText = clause.text;
    for (const pattern of patterns) {
      analysisText = analysisText.replace(pattern, ' ');
    }
    return analysisText !== clause.text
      ? { text: clause.text, priority: clause.priority, analysisText }
      : { text: clause.text, priority: clause.priority };
  });
}

const innerHeadingPattern = new RegExp(`(?:^|[\\r\\n;；。！？!?(（.\\s])(?:${headingTitles})\\s*[:：]`, 'iu');

function splitInnerClauses(inner: string, section: JdPriority | undefined): ParsedClause[] {
  const result: ParsedClause[] = [];
  let localSection = section;
  for (const part of splitTopLevelByPattern(prepareTopLevelHeadings(inner), innerSubClauseBreakGlobal)) {
    const trimmedPart = part.trim();
    if (!trimmedPart) continue;
    const probe = trimmedPart.replace(bullet, '').trim();
    const header = headings.find(([, pattern]) => pattern.test(probe));
    const body = header
      ? probe.replace(header[1], '').replace(/^\s*[:：]?\s*/u, '').trim()
      : trimmedPart;
    if (header) localSection = header[0];
    if (!body) continue;
    for (const sentence of splitTopLevelByPattern(body, sentenceSplitGlobal)) {
      const trimmed = sentence.trim();
      if (!trimmed) continue;
      result.push(...splitMixedPriorityClause(trimmed, localSection));
    }
  }
  return result;
}

const continuationCoordinator = '(?:and\\b|or\\b|&|as\\s+well\\s+as\\b|和|与|及|以及|或(?:者)?|并且|并(?!发|行|列|购|网|联|入)|、)';
const coordinatedLeadPattern = new RegExp(`^\\s*${continuationCoordinator}`, 'iu');
const bareDutyLeadPattern = new RegExp(
  `^\\s*(?:${continuationCoordinator}\\s*)?(?:(?:(?:be\\s+)?(?:responsible\\s+for|accountable\\s+for|in\\s+charge\\s+of|on[\\s-]?call\\s+for|involved\\s+in|tasked\\s+with)|be\\s+(?:working|building|maintaining|deploying|troubleshooting|supporting|developing|operating)|build|building|develop|developing|implement|implementing|train|training|deploy|deploying|design|designing|maintain|maintaining|own|owning|troubleshoot|troubleshooting|debug|debugging|operate|operating|manage|managing|monitor|monitoring|run|running|support|supporting|lead|leading|deliver|delivering|write|writing|create|creating|ship|shipping|handle|handling|help|helping|assist|assisting|collaborate|collaborating|participate|participating|contribute|contributing|ensure|ensuring|improve|improving|optimize|optimizing|scale|scaling|migrate|migrating|review|reviewing|test|testing)\\b|(?:负责|主导|参与|承担|担任|协助|配合|设计|构建|开发|训练|部署|研发|实现|优化|维护|运维|排查|调试|监控|管理|搭建|编写|测试|交付|支持|保障|推进|落地|处理|解决|迁移|升级|压测|调优))`,
  'iu',
);
const qualificationNounCue = /经验|能力|背景|基础|知识|\b(?:experience|knowledge|proficiency|familiarity|expertise|background|skills?|ability|understanding)\b/iu;
const zhNominalizedQualEnd = /的\s*(?:经验|能力|背景|基础|知识)\s*[。.]?$/u;
const prepositionalContinuationLead = /^\s*(?:(?:for|in|with|on|of|by|using|through|via|across|around|regarding|about|into|onto|toward|towards|under|over)\b|(?:用于|针对|以|来|在|对))/iu;
const continuationBoundaryGlobal = /\s*[,，]\s*(?:(?:but(?!\s+(?:also|not\s+limited\s+to)\b)|however|while|whereas)\s+|(?:但是|但|不过|然而))|\s*[,，]\s*|\s+(?:but(?!\s+(?:also|not\s+limited\s+to)\b)|however|while|whereas)\s+|(?:但是|但|不过|然而)/giu;
const continuationContrastSep = /\b(?:but|however|while|whereas)\b|但是|但|不过|然而/iu;

function splitTopLevelContinuationTokens(
  rawPart: string,
): { sep: string; text: string; isContrast: boolean; rawStart: number }[] {
  const spans = findTopLevelParenSpans(rawPart);
  const tokens: { sep: string; text: string; isContrast: boolean; rawStart: number }[] = [];
  let last = 0;
  let pendingSep = '';
  let spanIdx = 0;
  for (const match of matchAllFresh(rawPart, continuationBoundaryGlobal)) {
    const idx = match.index!;
    while (spanIdx < spans.length && spans[spanIdx]!.end <= idx) spanIdx += 1;
    if (spanIdx < spans.length && idx >= spans[spanIdx]!.start && idx < spans[spanIdx]!.end) continue;
    const text = rawPart.slice(last, idx);
    if (text.trim()) {
      tokens.push({
        sep: pendingSep,
        text,
        isContrast: continuationContrastSep.test(pendingSep),
        rawStart: last,
      });
    }
    pendingSep = match[0];
    last = idx + match[0].length;
  }
  const tail = rawPart.slice(last);
  if (tail.trim()) {
    tokens.push({
      sep: pendingSep,
      text: tail,
      isContrast: continuationContrastSep.test(pendingSep),
      rawStart: last,
    });
  }
  return tokens;
}

function splitMixedPriorityClause(text: string, section: JdPriority | undefined): ParsedClause[] {
  if (section === 'preferred') {
    const topSpans = (hasMandatoryOverrideCue(text) || innerHeadingPattern.test(text))
      ? findTopLevelParenSpans(text)
      : [];
    if (topSpans.length > 0) {
      const extraClauses: ParsedClause[] = [];
      const outerParts: string[] = [];
      const overridePatterns: RegExp[] = [];
      let last = 0;
      for (const span of topSpans) {
        const inner = text.slice(span.innerStart, span.innerEnd).trim();
        const isNamedMandatory = hasMandatoryOverrideCue(inner) && !isPureMandatoryTag(inner);
        const isNamedPreferred = hasPreferredCue(inner) && !isPurePreferredTag(inner);
        if (isNamedMandatory || isNamedPreferred || innerHeadingPattern.test(inner)) {
          outerParts.push(text.slice(last, span.start));
          const innerClauses = splitInnerClauses(inner, 'preferred');
          overridePatterns.push(...collectStrippedTargetsFromInner(inner, innerClauses, 'preferred'));
          for (const clause of innerClauses) {
            if (stripWaivedRequirements(normalized(clause.analysisText ?? clause.text)).trim()) {
              extraClauses.push(clause);
            }
          }
          last = span.end;
        }
      }
      if (last > 0) {
        outerParts.push(text.slice(last));
        const rawSlices = outerParts
          .map(slice => slice.replace(/^[\s,，.。!！?？;；]+|[\s,，.。!！?？;；]+$/gu, '').trim())
          .filter(Boolean);
        if (rawSlices.length === 0 && extraClauses.length > 0) {
          return extraClauses;
        }
        const resolvedOuter: ParsedClause[] = [];
        for (const slice of rawSlices) {
          resolvedOuter.push(...applyAnalysisOverrides(splitMixedCommaOrContrast(slice, 'preferred'), overridePatterns));
        }
        return [...resolvedOuter, ...extraClauses];
      }
    }
    return splitMixedCommaOrContrast(text, section);
  }
  const hasMandatoryInResponsibility = section === 'responsibility' && hasMandatoryOverrideCue(text);
  const hasHeadinglessMixedDuty = section === undefined && mixedResponsibilityCue.test(text) && (hasMandatoryOverrideCue(text) || mixedRequiredCue.test(text));
  const hasInnerMandatoryInNonRequired =
    section !== 'required' && hasMandatoryOverrideCue(text) && (text.includes('(') || text.includes('（'));
  if (!hasPreferredCue(text) && !innerHeadingPattern.test(text) && !hasMandatoryInResponsibility && !hasHeadinglessMixedDuty && !hasInnerMandatoryInNonRequired) {
    return [{ text, priority: classifySinglePriority(text, section) }];
  }
  const topSpans = findTopLevelParenSpans(text);
  if (topSpans.length > 0) {
    const extraPreferred: ParsedClause[] = [];
    const outerParts: string[] = [];
    const extractedInners: { inner: string; clauses: ParsedClause[] }[] = [];
    let last = 0;
    for (const span of topSpans) {
      const inner = text.slice(span.innerStart, span.innerEnd).trim();
      const isNamedPreferred = hasPreferredCue(inner) && !isPurePreferredTag(inner);
      const isNamedMandatory = hasMandatoryOverrideCue(inner) && !isPureMandatoryTag(inner);
      if (isNamedPreferred || isNamedMandatory || innerHeadingPattern.test(inner)) {
        outerParts.push(text.slice(last, span.start));
        const innerClauses = splitInnerClauses(inner, section);
        extractedInners.push({ inner, clauses: innerClauses });
        for (const clause of innerClauses) {
          if (stripWaivedRequirements(normalized(clause.analysisText ?? clause.text)).trim()) {
            extraPreferred.push(clause);
          }
        }
        last = span.end;
      }
    }
    if (extractedInners.length > 0) {
      outerParts.push(text.slice(last));
      const outerCombined = outerParts.join(' ').replace(/\s{2,}/g, ' ').replace(/^[\s,，.。!！?？;；]+|[\s,，.。!！?？;；]+$/gu, '').trim();
      if (!outerCombined && extraPreferred.length > 0) {
        return extraPreferred;
      }
      const outerExplicit = mixedRequiredCue.test(outerCombined) || mixedResponsibilityCue.test(outerCombined) || hasPreferredCue(outerCombined);
      const extractedHasExplicitSectionOrMandatory = extractedInners.some(({ inner }) =>
        innerHeadingPattern.test(inner) || (hasMandatoryOverrideCue(inner) && !isPureMandatoryTag(inner)),
      );
      if (outerCombined && (section !== undefined || outerExplicit || extractedHasExplicitSectionOrMandatory)) {
        const rawSliceEntries = outerParts
          .map(rawPart => ({
            rawPart,
            slice: rawPart.replace(/^[\s,，]+|[\s,，]+$/gu, '').trim(),
          }))
          .filter(entry => entry.slice.length > 0);
        const outerPriority: JdPriority =
          hasPreferredCue(outerCombined) && !mixedRequiredCue.test(outerCombined) && !mixedResponsibilityCue.test(outerCombined)
            ? 'preferred'
            : (section === 'responsibility' && isMandatoryOverDuty(outerCombined)
              ? 'required'
              : (section ?? (isDutyUnderMandatory(outerCombined) ? 'responsibility' : (mixedRequiredCue.test(outerCombined) ? 'required' : 'responsibility'))));
        const overridePatterns = extractedInners.flatMap(({ inner, clauses }) =>
          collectStrippedTargetsFromInner(inner, clauses, outerPriority),
        );
        const resolvedOuterSlices: ParsedClause[] = [];
        let prevSlicePriority: JdPriority | null = null;
        for (const { rawPart, slice } of rawSliceEntries) {
          let effectiveSlice = slice;
          let peeledLeading = false;
          if (prevSlicePriority === 'required' && section !== 'required') {
            const tokens = splitTopLevelContinuationTokens(rawPart);
            let peelCount = 0;
            while (peelCount < tokens.length) {
              const tok = tokens[peelCount]!;
              const tokTrim = tok.text.replace(/^[\s,，]+|[\s,，]+$/gu, '').trim();
              if (!tokTrim || tok.isContrast) break;
              if (
                hasPreferredCue(tokTrim)
                || (section === 'responsibility' && hasMandatoryOverrideCue(tokTrim))
                || hasWaiverCue.test(tokTrim)
              ) {
                break;
              }
              const remText = rawPart.slice(tok.rawStart);
              const remGroupCount = getParenPreferredCount(remText);
              if (remGroupCount !== null && (tokens.length - peelCount) <= remGroupCount) break;
              if (hasGroupParenPreferredTag(remText) && remGroupCount === null && !qualificationNounCue.test(tokTrim)) break;
              const isDirectPostParen = peelCount === 0 && tok.sep === '';
              const startsWithCoordinator = coordinatedLeadPattern.test(tok.text);
              const isBareDuty = bareDutyLeadPattern.test(tok.text) && !zhNominalizedQualEnd.test(tokTrim);
              const continues = !isBareDuty && (
                startsWithCoordinator
                  ? (isDirectPostParen || tok.sep.includes(',') || tok.sep.includes('，'))
                  : qualificationNounCue.test(tokTrim)
              );
              if (!continues) break;
              resolvedOuterSlices.push(...applyAnalysisOverrides([{ text: tokTrim, priority: 'required' }], overridePatterns));
              prevSlicePriority = 'required';
              peelCount += 1;
            }
            if (peelCount >= tokens.length) continue;
            if (peelCount > 0) {
              peeledLeading = true;
              effectiveSlice = rawPart.slice(tokens[peelCount]!.rawStart).replace(/^[\s,，]+|[\s,，]+$/gu, '').trim();
              if (!effectiveSlice) continue;
            }
          }
          const sliceNeedsSplit =
            hasPreferredCue(effectiveSlice)
            || (section === 'responsibility' && hasMandatoryOverrideCue(effectiveSlice));
          if (sliceNeedsSplit) {
            const subClauses = applyAnalysisOverrides(splitMixedCommaOrContrast(effectiveSlice, section), overridePatterns);
            resolvedOuterSlices.push(...subClauses);
            prevSlicePriority = subClauses.at(-1)?.priority ?? prevSlicePriority;
          } else {
            const independentHeadingless =
              section === undefined
              && (
                peeledLeading
                || /^\s*[,，]/u.test(rawPart)
                || (
                  (bareDutyLeadPattern.test(effectiveSlice) || isDutyUnderMandatory(effectiveSlice))
                  && !prepositionalContinuationLead.test(rawPart)
                )
              );
            const slicePriority: JdPriority = section !== undefined || independentHeadingless
              ? classifySinglePriority(effectiveSlice, section)
              : outerPriority;
            resolvedOuterSlices.push(...applyAnalysisOverrides([{ text: effectiveSlice, priority: slicePriority }], overridePatterns));
            prevSlicePriority = slicePriority;
          }
        }
        return [...resolvedOuterSlices, ...extraPreferred];
      }
    }
  }
  return splitMixedCommaOrContrast(text, section);
}

export function parseJdClauses(jdText: string): ParsedClause[] {
  const clauses: ParsedClause[] = [];
  let section: JdPriority | undefined;
  const prepared = prepareTopLevelHeadings(jdText);
  for (const raw of splitTopLevelByPattern(prepared, strongClauseSplitGlobal)) {
    const trimmed = raw.trim();
    const probe = trimmed.replace(bullet, '').trim();
    const header = headings.find(([, pattern]) => pattern.test(probe));
    const body = header
      ? probe.replace(header[1], '').replace(/^\s*[:：]?\s*/u, '').trim()
      : trimmed;
    if (header) section = header[0];
    if (!body) continue;
    for (const rawPiece of splitSequentialNumberedItems(body)) {
      const piece = rawPiece.replace(bullet, '').trim();
      if (!piece) continue;
      for (const part of splitTopLevelByPattern(piece, sentenceSplitGlobal)) {
        const text = part.trim().replace(bullet, '').trim();
        if (text) clauses.push(...splitMixedPriorityClause(text, section));
      }
    }
  }
  return clauses;
}

const rolePeerBase = '(?:产品|设计|测试|前后端|前端|后端|服务端|算法|运维|客户|业务)';
const rolePeerSuffix = '(?:工程师|开发人员|开发者|开发|研发|经理|人员|同事|同学|团队|小组|部门)';
const rolePeer = `${rolePeerBase}${rolePeerSuffix}{0,2}`;
const rolePeerStrict = `${rolePeerBase}(?:开发|研发)?(?:工程师|开发人员|开发者|经理|人员|同事|同学|团队|小组|部门)`;
const genericPeerToken = '(?!(?:负责|设计|构建|开发|训练|部署|研发|实现|优化))(?:[a-z]{1,6}|[\\u3400-\\u9fff]{1,6})(?:\\s*(?:工程师|开发人员|开发者|开发|研发|经理|人员|同事|同学|团队|小组|部门|方|侧))?';
const peerSep = '(?:\\s*[、,，/]\\s*|\\s*[和与跟及]\\s*)';
const peerList = (core: string) =>
  `(?:${genericPeerToken}${peerSep}){0,4}${core}(?:(?:${peerSep}|\\s+(?=${rolePeer}))(?:${rolePeer}|${genericPeerToken})){0,6}`;
const collaborationVerbs = '(?:协作|配合|对接|沟通|联调|对齐|协调|拉通|合作|协同|联动|联合|交流|一起|共同|完成|推进|落实|开展|讨论|评审|接口|团队)';
const comitativeCollaborationVerbs = '(?:协作|配合|对接|沟通|联调|对齐|协调|拉通|合作|协同|联动|联合|交流|一起|共同|完成|推进|落实|开展|讨论|评审)';
const enRoleBase = '(?:front[\\s-]?end|back[\\s-]?end|server[\\s-]?side|full[\\s-]?stack|product|design|ui|ux|qa|test|testing|data|ml|ai|algorithm|devops|sre|infra|infrastructure|platform|mobile|ios|android|client|security|ops|operations|business|customer|sales|marketing|cross[\\s-]?functional|engineering|software|web|systems?)';
const enRoleNoun = '(?:engineers?|developers?|devs?|teams?|squads?|groups?|colleagues?|peers?|members?|managers?|leads?|designers?|architects?|analysts?|specialists?|partners?|staff|folks|org|organizations?)';
const enDet = '(?:\\b(?:a|an|the|our|your|their|my|its|this|that|these|those)\\s+)?';
const enMod = '(?:\\b(?:other|internal|external|various|multiple|different|several|many|key|senior|sr\\.?|junior|jr\\.?|staff|principal|lead|chief|associate|mid[\\s-]?level|experienced|dedicated|core|partner|remote|distributed|global|local|regional|customer[\\s-]?facing|client[\\s-]?facing|cross[\\s-]?functional)\\s+){0,3}';
const enQualifier = `${enDet}${enMod}`;
const enRolePeer = `${enQualifier}\\b${enRoleBase}(?:\\s+${enRoleNoun}){0,2}\\b`;
const enRolePeerStrict = `${enQualifier}\\b${enRoleBase}(?:\\s+(?:engineering|development|dev|r&d|tech|technical))?\\s+${enRoleNoun}\\b`;
const enGenericPeer = `${enQualifier}\\b(?!(?:to|for|on|in|by|at|from|and|or|with|build|develop|implement|design|train|deploy|deliver|ship|create|maintain|own|lead)\\b)[a-z][a-z-]{1,14}(?:\\s+${enRoleNoun})?\\b`;
const enPeerSep = '(?:\\s*,\\s*(?:and|or|&)?\\s*|\\s*/\\s*|\\s+(?:and|or|&)\\s+)';
const enPeerList = `(?:${enGenericPeer}${enPeerSep}){0,4}${enRolePeer}(?:${enPeerSep}(?:${enRolePeer}|${enGenericPeer})){0,6}`;
const enPeerListStrict = `(?:(?:${enGenericPeer}${enPeerSep}){0,4}${enRolePeer}(?:${enPeerSep}(?:${enRolePeer}|${enGenericPeer})){0,6}(?:\\s+(?:engineering|development|dev|r&d|tech|technical))?\\s+${enRoleNoun}\\b|(?:${enGenericPeer}${enPeerSep}){0,4}${enRolePeerStrict}(?:${enPeerSep}(?:${enRolePeer}|${enGenericPeer})){0,6})`;
const enCollabAdverb = '(?:\\s+(?:closely|directly|actively|effectively|seamlessly|cross[\\s-]?functionally))?';
const enPureCollabPrefix = `(?:\\b(?:collaborat(?:e|es|ed|ing)|partner(?:s|ed|ing)?|coordinat(?:e|es|ed|ing)|cooperat(?:e|es|ed|ing)|liais(?:e|es|ed|ing)|sync(?:s|ed|ing)?|align(?:s|ed|ing)?|communicat(?:e|es|ed|ing)|interfac(?:e|es|ed|ing)|team(?:s|ed|ing)?\\s+up)${enCollabAdverb}\\s+with|\\bin\\s+(?:close\\s+)?(?:collaboration|partnership|coordination|alignment)\\s+with)`;
const enStrictCollabPrefix = `(?:\\b(?:work(?:s|ed|ing)?|engag(?:e|es|ed|ing)|interact(?:s|ed|ing)?)${enCollabAdverb}\\s+with|\\b(?:alongside|assist(?:s|ed|ing)?|support(?:s|ed|ing)?))`;

const zhCollabTrigger = /配合|协同|对接|联动|协助|协调|沟通|拉通|与|跟|同|和/u;
const zhPeerTrigger = new RegExp(rolePeerBase, 'u');
const enCollabTrigger = /\b(?:collaborat|partner|coordinat|cooperat|liais|sync|align|communicat|interfac|team\w*\s+up|work|engag|interact|alongside|assist|support)/iu;
const enPeerTrigger = new RegExp(`\\b${enRoleBase}\\b`, 'iu');

const zhCollaborationPatterns = [
  new RegExp(`(?:配合|协同|对接|联动|协助|协调|沟通|拉通)\\s*${peerList(rolePeer)}(?:\\s*(?:紧密|高效|深度|密切))?(?:\\s*${collaborationVerbs})?`, 'giu'),
  new RegExp(`(?<![端术试维品计])(?:与|跟|同|和)\\s*${peerList(rolePeer)}(?:\\s*(?:紧密|高效|深度|密切))?\\s*${comitativeCollaborationVerbs}`, 'giu'),
  new RegExp(`(?<![端术试维品计])(?:与|跟|同|和)\\s*${peerList(rolePeerStrict)}`, 'giu'),
];
const enCollaborationPatterns = [
  new RegExp(`${enPureCollabPrefix}\\s+${enPeerList}`, 'giu'),
  new RegExp(`${enStrictCollabPrefix}\\s+${enPeerListStrict}`, 'giu'),
];
function stripCollaboration(text: string) {
  let current = text;
  if (zhCollabTrigger.test(current) && zhPeerTrigger.test(current)) {
    for (const pattern of zhCollaborationPatterns) current = current.replace(pattern, '');
  }
  if (enCollabTrigger.test(current) && enPeerTrigger.test(current)) {
    for (const pattern of enCollaborationPatterns) current = current.replace(pattern, '');
  }
  return current;
}

const hasEnWaiverCue = /\b(?:no|not|neither|none|without|never|cannot|don't|doesn't|needn't|isn't|aren't|wouldn't|won't|can't|couldn't|shouldn't|mustn't)\b/iu;
const hasZhWaiverCue = /[不无没非未]/u;
const hasWaiverCue = /\b(?:no|not|neither|none|without|never|cannot|don't|doesn't|needn't|isn't|aren't|wouldn't|won't|can't|couldn't|shouldn't|mustn't)\b|[不无没非未]/iu;
const waiverSentenceBreak = /[\r\n;；。！？!?]+|(?<!\b(?:sr|jr|dr|mr|ms|vs|etc|e\.g|i\.e))\.(?=\s|$)/giu;
const smartClauseBreak = /[\r\n;；。！？!?，,]+|(?<!\b(?:sr|jr|dr|mr|ms|vs|etc|e\.g|i\.e))\.(?=\s|$)/giu;
const waiverContrastBreak = /\b(?:but(?!\s+(?:also|not\s+limited\s+to)\b)|however|yet|though|although|whereas|while|instead)\b|但是|但|不过|而是|然而|却/giu;
const enPositivePredicate = /\b(?:must|should|mandatory|essential|required|necessary|needed|preferred|bonus|plus|proficient|proficiency|familiar|familiarity|strong|solid|deep|proven|expert|expertise|hands-on|experience\s+(?:with|in|of)|knowledge\s+of|know|knowing|build|building|develop|developing|implement|implementing|design|designing|maintain|maintaining|deploy|deploying|train|training|own|owning|lead|leading|require|requires|need|needs)\b/iu;
const enPositiveQualifier = /\b(?:strong|solid|deep|proven|hands-on|must|should|proficient|proficiency|familiar|familiarity|expert|expertise|\d+\+?\s*years?)\b/iu;
const enClauseVerb = /\b(?:must|should|required|mandatory|essential|necessary|needed|expected|critical|vital|proficient|familiar|know|knowing|build|building|develop|developing|implement|implementing|design|designing|maintain|maintaining|deploy|deploying|train|training|require|requires|need|needs)\b/iu;
const enListItemGuard = /\b(?:years?|experience|preferred|bonus|plus)\b/iu;
const enBareSkillPart = /^\s*(?:(?:or|and)\s+)?[a-z0-9+#./\s-]{1,25}$/iu;
const enPrefixNoLead = /^\s*(?:(?:requirements?|qualifications?)\s*[:：]\s*)?no\s+(?:prior\s+|previous\s+)?/iu;
const enSuffixRequired = /\b(?:(?:is|are)\s+)?(?:required|necessary|needed|mandatory|essential|expected)\b/iu;
const enWaiverTail = `(?:${enNegatedReqMod}${enNegatedReqHead}\\b(?!\\s+to\\b)|${enPredicateMod}${enWaivablePreferredHead})`;
const enOptionalNorTail = `(?:(?:\\s*,)?\\s+${enNorCopula}\\s+${enWaiverTail})?`;
const enSuffixNotRequired = new RegExp(`\\b(?:(?:(?:is|are)\\s+(?:${enCopulaAdv}\\s+)?(?:not|never|no)|(?:isn't|aren't)|${enNegatedModalBe})\\s+${enWaiverTail}${enOptionalNorTail}|(?:not(?!\\s+only\\b)|never)\\s+${enWaiverTail}${enOptionalNorTail}|(?:(?:is|are)\\s+)?${enQuantifierNegSubject}\\s+(?:(?:is|are|${enNorModal}\\s+be)\\s+)?${enWaiverTail}${enOptionalNorTail})`, 'iu');
const enSubjectHeadNoun = '(?:candidates?|applicants?|engineers?|developers?|hires?|new\\s+hires?|roles?|positions?|jobs?|teams?|tracks?|levels?|members?|leads?|architects?|specialists?|owners?|incumbents?|person|people|company|org|organization|group|squad|departments?|divisions?|units?|platforms?|services?|systems?|products?)';
const enSubjectModToken = "[.@#]?[a-z0-9][a-z0-9+#./'&-]{0,20}";
const enSubjectDet = "(?:the|this|that|our|your|a|an|my|its|their|[a-z0-9][a-z0-9+#./&-]{0,18}'s?)";
const enClauseSubject = `(?:${enSubjectDet}\\s+(?:(?!and\\b|or\\b)${enSubjectModToken}\\s+){0,3}${enSubjectHeadNoun}|(?:(?!and\\b|or\\b|the\\b|this\\b|that\\b|our\\b|your\\b|its\\b|their\\b|my\\b|a\\b|an\\b)${enSubjectModToken}\\s+)?${enSubjectHeadNoun}|we|you|they|it|he|she)`;
const enDirectWaiverVerb = /\b(?:do(?:es)?\s+not|don't|doesn't|need\s+not|needn't)\s+(?:require|need)\b/iu;
const enDirectWaiverNonSubject = /\b(?:no\s+(?:prior\s+|previous\s+)?(?:need\s+(?:for|of)|requirement\s+(?:for|of)|knowledge\s+of|experience\s+(?:with|in|of))|without\s+(?:requiring|needing)|not\s+(?:(?:a\s+)?(?:requirement|prerequisite|must(?:-have|\s+have)?)|required|necessary|needed|mandatory)\s*[:：])/iu;
const enPositiveBeforeWaiver = /\b(?:must|should|(?:is|are)\s+(?:required|mandatory|essential|preferred|bonus|a\s+plus|proficient|familiar)|needs?\s+to|requires?)\b/iu;
function isEnDirectPrefixWaiver(part: string): boolean {
  const body = part.replace(/^[^:：]{0,40}[:：]\s*/u, '');
  if (enDirectWaiverNonSubject.test(body)) return true;
  const match = enDirectWaiverVerb.exec(body);
  if (!match) return false;
  const before = body.slice(0, match.index);
  const lastAnd = [...matchAllFresh(before, /\band\b/giu)].at(-1);
  const subjectBefore = lastAnd ? before.slice(lastAnd.index! + lastAnd[0].length) : before;
  return !enPositiveBeforeWaiver.test(subjectBefore);
}

const enFiniteActionVerb = `(?:must|should|will|would|can|could|may|might|need\\s+to|needs\\s+to|is|are|was|were|has|have|does|do|maintains?|builds?|deploys?|develops?|manages?|owns?|operates?|handles?|supports?|runs?|leads?|focuses?|involves?|covers?|includes?|drives?|delivers?|creates?|writes?|designs?|implements?|troubleshoots?|monitors?|uses?|works?|requires?|needs?|(?!${enPluralNonVerb}\\b)[a-z]{3,}s)\\b`;
const enDeterminerFiniteClause = `${enSubjectDet}\\s+(?:(?!and\\b|or\\b)${enSubjectModToken}\\s+){1,4}(?:is|are|was|were|will|would|must|should|can|could|may|might|has|have|does|do|(?!${enPluralNonVerb}\\b)[a-z]{3,}s)\\b(?=\\s+[.@#]?[a-z0-9])`;
const enSubjectFiniteClause = `(?:${enClauseSubject}\\s+${enFiniteActionVerb}(?=\\s+[.@#]?[a-z0-9])|${enDeterminerFiniteClause})`;

const enPositiveStop = '(?:\\b(?:and\\s+)?(?:must|should|mandatory|essential|required|necessary|needed|preferred|bonus|plus|proficient|proficiency|familiar|strong|know|knowing|build|develop|implement|design|maintain|own|lead|require[sd]?|needs?\\s+to)\\b|$)';
const enInfinitivePositiveStop = `(?:\\band\\s+${enSubjectFiniteClause}|\\b(?:and\\s+)?(?:must|should|needs?\\s+to|mandatory|essential|required|necessary|needed|preferred|bonus|plus|require[sd]?)|\\band\\s+[a-z0-9+#./-]+(?:\\s+[a-z0-9+#./-]+){0,2}(?:\\s+(?:is|are))?\\s+(?:required|mandatory|essential|preferred|expected|necessary|needed|a\\s+plus)\\b|$)`;
const enInfinitiveWaiverLead = new RegExp(
  `\\b(?:(?:(?:is|are)\\s+(?:${enCopulaAdv}\\s+)?(?:not|never)|(?:isn't|aren't)|${enNegatedModalBe}|not(?!\\s+only\\b)|never)\\s+(?:required|needed|expected|obligated)\\s+to|(?:need\\s+not|needn't|do(?:es)?\\s+not\\s+(?:need|have)\\s+to|don't\\s+(?:need|have)\\s+to|doesn't\\s+(?:need|have)\\s+to))\\b`,
  'iu',
);
const enInfinitiveClauseStop = new RegExp(
  `^\\s*(?:(?:and|or)\\s+)?(?:${enSubjectFiniteClause}|(?:must|should|needs?\\s+to|will|require[sd]?)\\b)`,
  'iu',
);
const enInfinitiveEndsBareVerb = /\b(?:build|develop|implement|design|maintain|deploy|train|operate|manage|troubleshoot|debug|monitor|run|support|lead|deliver|write|create|ship|handle|help|assist|test|install|configure|use|know|have|possess|understand)\s*$/iu;
const enPrefixWaiverPatterns = [
  new RegExp(`\\b(?:(?:(?:is|are)\\s+(?:${enCopulaAdv}\\s+)?(?:not|never)|(?:isn't|aren't)|${enNegatedModalBe}|not(?!\\s+only\\b)|never)\\s+(?:required|needed|expected|obligated)\\s+to|(?:need\\s+not|needn't|do(?:es)?\\s+not\\s+(?:need|have)\\s+to|don't\\s+(?:need|have)\\s+to|doesn't\\s+(?:need|have)\\s+to))\\s+[\\s\\S]{1,220}?(?=${enInfinitivePositiveStop})`, 'giu'),
  new RegExp(`\\bno\\s+(?:prior\\s+|previous\\s+)?(?:need\\s+(?:for|of)|requirement\\s+(?:for|of)|knowledge\\s+of|experience\\s+(?:with|in|of))\\s+[\\s\\S]{1,120}?(?=${enPositiveStop})`, 'giu'),
  /\bno\s+(?:prior\\s+|previous\\s+)?[\s\S]{1,120}?\s+(?:(?:is|are)\s+)?(?:required|necessary|needed|mandatory|expected)\b/giu,
  new RegExp(`\\bneither\\s+(?!(?:${enOfGroupRef}\\b|${enAnaphoricMod}${enAnaphoricNoun}\\b|(?:is|are|${enNorModal}\\s+be)\\b|${enNegatedReqMod}${enNegatedReqHead}\\b|${enPredicateMod}${enWaivablePreferredHead}))[\\s\\S]{1,80}?\\bnor\\s+[\\s\\S]{1,80}?(?:\\s+(?:(?:is|are|${enNorModal}\\s+be)\\s+)?(?:${enNegatedReqMod}${enNegatedReqHead}\\b|${enPredicateMod}${enWaivablePreferredHead})|(?=${enPositiveStop}))`, 'giu'),
  new RegExp(`\\b(?:do(?:es)?\\s+not|don't|doesn't|need\\s+not|needn't|not)\\s+(?:require|need)\\s+[\\s\\S]{1,200}?(?=${enPositiveStop})`, 'giu'),
  new RegExp(`\\bwithout\\s+(?:requiring|needing)\\s+[\\s\\S]{1,200}?(?=${enPositiveStop})`, 'giu'),
  new RegExp(`\\bnot\\s+(?:(?:a\\s+)?(?:requirement|prerequisite|must(?:-have|\\s+have)?)|required|necessary|needed|mandatory)\\s*[:：]\\s*[\\s\\S]{1,200}?(?=${enPositiveStop})`, 'giu'),
];

const zhPositiveStop = '(?:(?:并|且|而且|同时)?(?:(?<!非|不是|并非|不)必[须需备]|务必|需要|(?<!不|无)需|(?<!(?:非|不是|并非|不(?:做|作)?|无|没有)(?:强制|硬性)?)要求|精通|熟练|熟悉|掌握|具备|擅长|负责|优先|加分))';
const zhPositivePredicate = new RegExp(zhPositiveStop, 'u');
const zhWaiverInnerVerbs = '(?:\\s*(?:非常|十分|特别|格外|极其|极度|极为|极|很|太|颇|较(?:为)?|比较|相当|高度|深度|深入|深刻|全面|完全|彻底|充分|过度|过于|过多|过深|提前|预先|事先|事前|亲自|独立|专门|特意|暂(?:时)?|立刻|马上|立即|直接|全部|全都|全盘|都|均|皆|再|还|一定|非得|长期|多年|丰富|扎实|熟练|精通|熟悉|掌握|具备|擅长|了解|使用|运用|拥有|有|会|负责|主导|参与|承担|担任|协助|帮助|维护|运维|部署|开发|设计|构建|实现|排查|调试|管理|搭建|操作|处理)(?:地)?){0,6}';
const zhPrefixWaiverPatterns = [
  new RegExp(`(?:${zhNegatedReqPhrase}|不需要|不需|不必|不须)${zhWaiverInnerVerbs}[\\s\\S]{1,80}?(?=${zhPositiveStop}|$)`, 'gu'),
  new RegExp(`(?:(?:并)?不(?:作为|算|属于|是)?(?:优先(?:考虑)?|加分(?:项)?)|非优先(?:考虑)?)${zhWaiverInnerVerbs}[\\s\\S]{1,80}?(?=${zhPositiveStop}|$)`, 'gu'),
  new RegExp(`(?:无需|无须|不用)${zhWaiverInnerVerbs}[^的]{1,40}?(?=(?:的|${zhPositiveStop}|$))`, 'gu'),
  new RegExp(`(?:可(?:以)?|允许)\\s*(?:暂\\s*)?(?:不\\s*(?:熟悉|会|了解|掌握|懂|具备)|没有|无|未接触过?)${zhWaiverInnerVerbs}[\\s\\S]{1,80}?(?=${zhPositiveStop}|$)`, 'gu'),
  /(?:即使|就算|哪怕)?(?:无|没有|未接触过?|不熟悉|不会|不了解|不掌握)[\s\S]{1,80}?(?:经验要求|要求|(?:经验)?(?:也|亦|都)?(?:可|可以|行|没关系|无妨|ok))/giu,
];
const zhSuffixWaiverMarker = new RegExp(`(?:(?:${zhNegatedReqPhrase}|(?:可(?:以)?|允许)(?:不熟悉|不了解|不掌握|不会)(?:也|亦)?(?:可|可以|行)?|(?:并)?不(?:作为|算|属于|是)?(?:优先(?:考虑)?|加分(?:项)?)|非优先(?:考虑)?)(?:\\s*[)）]|[。.\s]*$|(?=\\s*、)))`, 'u');
const enAndBoundary = /\band\b|&/giu;
const enParenItemBoundary = new RegExp(`\\band\\b|\\bor\\b|&|${spacedListSlash}`, 'giu');
const zhJoinBoundary = /(?:对(?!接|象|齐|比|应|话|等|端)|且|(?<!高|合|归)并(?!发|行|列|购|网|联|入)|、)/gu;
const zhParenStrongBoundary = new RegExp(`(?:并且|而且|且|、|${spacedListSlash}|(?<=[)）])\\s*(?:和|与|及|或)\\s*)`, 'giu');
const zhParenSpacedBoundary = /\s+(?:和|与|及|或)\s+/gu;
const zhParenTightBoundary = /(?<=[A-Za-z0-9+#.])\s*(?:和|与|及|或)\s*|\s*(?:和|与|及|或)\s*(?=[A-Za-z0-9+#.])/gu;
const parenWaiverFiller = new RegExp(`^(?:均|都|皆|两者|二者|以上|这两项|这几项|后两者|后两项|最后两项|后者|全部|它们|这些|${zhAnaphoricGroupRef}|暂|目前|当前|原则上|\\b(?:${enParenGroupRef}|currently|strictly|necessarily|really|actually|generally|typically)\\b|\\s)*$`, 'iu');
const parenPairQuantifier = sharedPairQuantifier;
const parenAllQuantifier = sharedAllQuantifier;
const parenPluralQuantifier = sharedPluralQuantifier;
const internalGroupConjunction = /(?:和|与|及|或|\band\b|\bor\b|&|\s+\/\s+)/iu;
const groupItemSplitPattern = /(?:和|与|及|或|\band\b|\bor\b|&|\s+\/\s+)/giu;
const singleTokenSlashTerms = /\b(?:ci\s*\/\s*cd|ui\s*\/\s*ux|tcp\s*\/\s*ip|i\s*\/\s*o|b\s*\/\s*s|c\s*\/\s*s|r\s*\/\s*w|a\s*\/\s*b)\b/giu;
const slashSkillPair = /[a-z0-9+#\u3400-\u9fff]\s*\/\s*[a-z0-9+#\u3400-\u9fff]/iu;
const tightSlashCountPattern = /(?<=[a-z0-9+#\u3400-\u9fff])\s*\/\s*(?=[a-z0-9+#\u3400-\u9fff])/giu;
function hasInternalGroupConjunction(text: string): boolean {
  const masked = text.includes('/') ? text.replace(singleTokenSlashTerms, 'token') : text;
  if (internalGroupConjunction.test(masked)) return true;
  return masked.includes('/') && slashSkillPair.test(masked);
}
function countItemsInGroup(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  const masked = trimmed.includes('/') ? trimmed.replace(singleTokenSlashTerms, 'token') : trimmed;
  let count = 1;
  groupItemSplitPattern.lastIndex = 0;
  while (groupItemSplitPattern.exec(masked) !== null) count += 1;
  if (count === 1 && masked.includes('/')) {
    const tightSlashes = masked.match(tightSlashCountPattern);
    if (tightSlashes) count += tightSlashes.length;
  }
  return count;
}
const enStandaloneNoSkill = /^\s*(?:(?:requirements?|qualifications?)\s*[:：]\s*)?no\s+(?:prior\s+|previous\s+)?(?!(?:need\b|requirement\b|sql\b|code\b|op\b|ops\b|downtime\b|matter\b|limit\b|less\b|fewer\b|more\b|longer\b|doubt\b|exception\b))[a-z0-9+#./-]+(?:\s*(?:\/|&|\bor\b|\band\b)\s*[a-z0-9+#./-]+){0,3}(?:\s+(?:experience|knowledge|background|skills?|needed|required))?\.?\s*$/iu;

const enCompleteNoPhrase = /^\s*(?:(?:requirements?|qualifications?)\s*[:：]\s*)?no\s+(?:prior\s+|previous\s+)?[\s\S]+?\b(?:experience|knowledge|background|skills?|needed|required|necessary|mandatory|expected)\s*$/iu;
const enClausePositiveStart = /^\s*(?:must|should|need\s+to|needs\s+to|proficient|proficiency|familiar|familiarity|strong|solid|deep|proven|hands-on|expert|expertise|\d+\+?\s*years?|experience\s+(?:with|in|of)|knowledge\s+of|know|knowing|build|building|develop|developing|implement|implementing|design|designing|maintain|maintaining|deploy|deploying|train|training|own|owning|lead|leading|require|requires)\b/iu;
const enSingularIsRequired = /\bis\s+(?:required|necessary|needed|mandatory|essential|expected)\b/iu;
const enSharedExpBeforeIs = /\b(?:experience|knowledge|background|skills?)\s+is\s+(?:required|necessary|needed|mandatory|essential|expected)\b/iu;
const enBareListItem = '[a-z0-9+#./-]+(?:\\s+[a-z0-9+#./-]+){0,2}';
const enNonOxfordListClosing = new RegExp(
  `^\\s*${enBareListItem}\\s+(?:or|and)\\s+${enBareListItem}(?:\\s+(?:experience|knowledge|background|skills?))?\\s+(?:(?:is|are)\\s+)?(?:required|necessary|needed|mandatory|essential|expected)\\b`,
  'iu',
);
const enPositiveTrailingPredicate = /\b(?:(?:is|are)\s+)?(?:required|necessary|needed|mandatory|essential|expected|preferred|bonus|plus|a\s+plus|nice\s+to\s+have)\b/iu;
const enWaiverClauseStart = /^\s*(?:no\s+(?!(?:sql|code|op|ops|downtime|matter|limit|less|fewer|more|longer|doubt|exception)\b)|not\s+(?!only\b)|without\s+(?:requiring|needing)\b|(?:do(?:es)?\s+not|don't|doesn't|need\s+not|needn't)\s+(?:require|need)\b)/iu;

function splitEnWaiverAndClause(part: string): string[] {
  if (!/\band\b/iu.test(part)) return [part];
  const result: string[] = [];
  let current = part;
  while (true) {
    const andPattern = /\s+\band\b\s+/giu;
    let splitAt = -1;
    let splitLen = 0;
    let match: RegExpExecArray | null;
    while ((match = andPattern.exec(current)) !== null) {
      const left = current.slice(0, match.index);
      const right = current.slice(match.index + match[0].length);
      const leftIsDirectOrComplete = isEnDirectPrefixWaiver(left) || enCompleteNoPhrase.test(left);
      const leftIsNoLead = leftIsDirectOrComplete || enPrefixNoLead.test(left);
      if (leftIsNoLead) {
        const rightStartsIndependent =
          enClausePositiveStart.test(right)
          || enPositiveQualifier.test(right)
          || hasPreferredCue(right)
          || enSuffixNotRequired.test(right)
          || enWaiverClauseStart.test(right)
          || (leftIsDirectOrComplete && (enPositiveTrailingPredicate.test(right) || enPositivePredicate.test(right)))
          || (enSingularIsRequired.test(right) && !enSharedExpBeforeIs.test(right));
        if (rightStartsIndependent) {
          splitAt = match.index;
          splitLen = match[0].length;
          break;
        }
      } else if (!hasEnWaiverCue.test(left) && enStandaloneNoSkill.test(right)) {
        splitAt = match.index;
        splitLen = match[0].length;
        break;
      }
    }
    if (splitAt < 0) {
      result.push(current);
      break;
    }
    result.push(current.slice(0, splitAt));
    current = current.slice(splitAt + splitLen);
  }
  return result;
}

function findBoundarySpans(text: string, patterns: readonly RegExp[]): { start: number; end: number }[] {
  for (const pattern of patterns) {
    pattern.lastIndex = 0;
    const spans: { start: number; end: number }[] = [];
    let boundaryMatch: RegExpExecArray | null;
    while ((boundaryMatch = pattern.exec(text)) !== null) {
      spans.push({ start: boundaryMatch.index, end: boundaryMatch.index + boundaryMatch[0].length });
    }
    if (spans.length > 0) return spans;
  }
  return [];
}

function findEnclosingOpenParen(prefix: string): number {
  let depth = 0;
  for (let i = prefix.length - 1; i >= 0; i -= 1) {
    const ch = prefix[i]!;
    if (ch === ')' || ch === '）') depth += 1;
    else if (ch === '(' || ch === '（') {
      if (depth === 0) return i;
      depth -= 1;
    }
  }
  return -1;
}

function stripSuffixWaiver(
  text: string,
  marker: RegExp,
  hasPositive: (prefix: string) => boolean,
  boundaryPattern: RegExp,
  parenBoundaryTiers: readonly RegExp[] = [boundaryPattern],
  groupBoundaryTiers: readonly RegExp[] = parenBoundaryTiers.slice(0, 1),
) {
  let current = text;
  while (true) {
    const match = marker.exec(current);
    if (!match) break;
    const end = match.index + match[0].length;
    const prefix = current.slice(0, match.index);
    let cutFrom = 0;
    const parenIdx = findEnclosingOpenParen(prefix);
    const insideParen = parenIdx >= 0 ? prefix.slice(parenIdx + 1) : '';
    const hasOpenParen = parenIdx >= 0;
    const hasParenSubject = hasOpenParen && !parenWaiverFiller.test(insideParen);
    const isPureParenTag = hasOpenParen && !hasParenSubject;
    const parenScopeText = `${insideParen} ${match[0]}`;
    const parenCount = isPureParenTag ? extractParenCountQuantifier(parenScopeText) : null;
    const isCountGroupTag = parenCount !== null;
    const isAllGroupTag = isPureParenTag && !isCountGroupTag && parenAllQuantifier.test(parenScopeText);
    const isPluralGroupTag = isPureParenTag && !isAllGroupTag && !isCountGroupTag && parenPluralQuantifier.test(parenScopeText);
    const isGroupParenTag = isAllGroupTag || isCountGroupTag || isPluralGroupTag;
    if (isPureParenTag) {
      const beforeParen = prefix.slice(0, parenIdx);
      const safeBoundarySpans = findBoundarySpans(beforeParen, parenBoundaryTiers);
      const tiers = isCountGroupTag
        ? (groupBoundaryTiers.length > 0 && findBoundarySpans(beforeParen, groupBoundaryTiers).length > 0 ? groupBoundaryTiers : parenBoundaryTiers)
        : (isGroupParenTag ? groupBoundaryTiers : parenBoundaryTiers);
      const boundarySpans = findBoundarySpans(beforeParen, tiers);
      let minSafeCut = 0;
      if (hasPositive(beforeParen)) {
        let segStart = 0;
        for (const span of safeBoundarySpans) {
          if (hasPositive(beforeParen.slice(segStart, span.start))) minSafeCut = span.start;
          segStart = span.start;
        }
      }
      let target = 0;
      if (!isAllGroupTag && boundarySpans.length > 0) {
        const lastBoundary = boundarySpans.at(-1)!;
        const tailAfterLast = beforeParen.slice(lastBoundary.end);
        if (isCountGroupTag) {
          const tailItems = Math.max(1, countItemsInGroup(tailAfterLast));
          const extraDrops = Math.max(0, parenCount - tailItems);
          const targetIdx = boundarySpans.length - 1 - extraDrops;
          target = targetIdx >= 0 ? boundarySpans[targetIdx]!.start : 0;
        } else if (isPluralGroupTag) {
          target = hasInternalGroupConjunction(tailAfterLast) ? lastBoundary.start : 0;
        } else {
          target = lastBoundary.start;
        }
      }
      cutFrom = Math.max(minSafeCut, target);
      const colonIdx = Math.max(beforeParen.lastIndexOf(':'), beforeParen.lastIndexOf('：'));
      if (colonIdx >= 0 && cutFrom <= colonIdx && !hasPositive(beforeParen.slice(colonIdx + 1))) {
        cutFrom = colonIdx + 1;
      }
    } else if (hasPositive(prefix)) {
      boundaryPattern.lastIndex = 0;
      let boundaryMatch: RegExpExecArray | null;
      while ((boundaryMatch = boundaryPattern.exec(prefix)) !== null) {
        if (hasPositive(prefix.slice(0, boundaryMatch.index))) cutFrom = boundaryMatch.index;
      }
      const colonIdx = Math.max(prefix.lastIndexOf(':'), prefix.lastIndexOf('：'));
      if (colonIdx >= 0 && cutFrom <= colonIdx) {
        if (!hasPositive(prefix.slice(colonIdx + 1))) cutFrom = colonIdx + 1;
      }
      if (hasParenSubject && cutFrom <= parenIdx && !hasPositive(insideParen)) {
        cutFrom = parenIdx + 1;
      }
    } else if (hasParenSubject) {
      cutFrom = parenIdx + 1;
    }
    const closeParenMatch = isPureParenTag ? /^\s*[)）]/u.exec(current.slice(end)) : null;
    const next = `${current.slice(0, cutFrom)} ${current.slice(closeParenMatch ? end + closeParenMatch[0].length : end)}`.trim();
    if (next === current) break;
    current = next;
  }
  return current;
}

function stripWaivedSinglePart(part: string): string {
  let current = part;
  if (hasEnWaiverCue.test(current)) {
    if (enStandaloneNoSkill.test(current)) return '';
    for (const pattern of enPrefixWaiverPatterns) current = current.replace(pattern, '');
    if (enSuffixNotRequired.test(current)) {
      current = stripSuffixWaiver(
        current,
        enSuffixNotRequired,
        prefix => enClauseVerb.test(prefix) || hasPreferredCue(prefix),
        enAndBoundary,
        [enParenItemBoundary],
        [enParenItemBoundary],
      );
    }
  }
  if (hasZhWaiverCue.test(current)) {
    if (zhSuffixWaiverMarker.test(current)) {
      current = stripSuffixWaiver(
        current,
        zhSuffixWaiverMarker,
        prefix => zhPositivePredicate.test(prefix),
        zhJoinBoundary,
        [zhParenStrongBoundary, zhParenSpacedBoundary, zhParenTightBoundary],
        [zhParenStrongBoundary, zhParenSpacedBoundary],
      );
    }
    for (const pattern of zhPrefixWaiverPatterns) current = current.replace(pattern, '');
  }
  return current;
}

function stripWaivedFromPart(part: string): string {
  if (hasEnWaiverCue.test(part)) {
    const clauses = splitEnWaiverAndClause(part);
    if (clauses.length > 1) {
      return clauses.map(clause => stripWaivedSinglePart(clause)).filter(Boolean).join(' ');
    }
  }
  return stripWaivedSinglePart(part);
}

const explicitParenWaiverPattern = /[（(]([^()（）]+)(?:[）)]|$)/gu;
const explicitWaiverTokenStopwords = /^(?:for|with|in|of|to|from|at|by|on|about|this|that|these|those|the|a|an|role|position|job|team|track|level|candidate|candidates|intern|junior|senior|experience|knowledge|background|years?|skills?|technologies?|tools?|frameworks?|prior|previous|hands-on|strong|solid|deep|经验|知识|背景|能力|技能|技术|工具|框架|岗位|职位|团队|要求|条件)$/iu;
const explicitWaiverTokenSplit = /\s*(?:[,，、&/]|\band\b|\bor\b|和|与|及|或)\s*/iu;

function isPureAnaphoricParenWaiver(inner: string): boolean {
  const enMatch = enSuffixNotRequired.exec(inner);
  if (enMatch && parenWaiverFiller.test(inner.slice(0, enMatch.index))) return true;
  const zhMatch = hasZhWaiverCue.test(inner) ? zhSuffixWaiverMarker.exec(inner) : null;
  if (zhMatch && parenWaiverFiller.test(inner.slice(0, zhMatch.index))) return true;
  return false;
}

function extractExplicitWaivedTokens(inner: string): string[] {
  const tokens: string[] = [];
  const enMatch = enSuffixNotRequired.exec(inner);
  const zhMatch = !enMatch && hasZhWaiverCue.test(inner) ? zhSuffixWaiverMarker.exec(inner) : null;
  const suffixMatch = enMatch ?? zhMatch;
  if (!suffixMatch) return tokens;
  const subjectPart = inner.slice(0, suffixMatch.index).trim();
  for (const rawToken of subjectPart.split(explicitWaiverTokenSplit)) {
    const token = rawToken.trim();
    if (
      token.length >= 2
      && token.length <= 30
      && !parenWaiverFiller.test(token)
      && !explicitWaiverTokenStopwords.test(token)
      && token.split(/\s+/).length <= 3
      && !token.split(/\s+/).some(word => explicitWaiverTokenStopwords.test(word))
    ) {
      tokens.push(token);
    }
  }
  return tokens;
}

function stripExplicitParenWaivedSubjects(chunk: string, strippedChunk: string): string {
  const spans = findTopLevelParenSpans(chunk);
  const inners: string[] = spans.length > 0
    ? spans.map(span => chunk.slice(span.innerStart, span.innerEnd).trim())
    : [...matchAllFresh(chunk, explicitParenWaiverPattern)].map(match => match[1]!.trim());
  if (inners.length === 0) return strippedChunk;
  let result = strippedChunk;
  for (const inner of inners) {
    if (!inner || !hasWaiverCue.test(inner) || isPureAnaphoricParenWaiver(inner)) continue;
    const cleanedInner = stripWaivedRequirements(inner);
    if (cleanedInner === inner) continue;
    const lowerInner = inner.toLowerCase();
    const lowerCleaned = cleanedInner.toLowerCase();
    for (const req of compiledRequirements) {
      if (req.testPattern.test(lowerInner) && !req.testPattern.test(lowerCleaned)) {
        result = result.replace(req.ciGlobalPattern, ' ');
      }
    }
    for (const token of extractExplicitWaivedTokens(inner)) {
      result = result.replace(new RegExp(termPatternSource(token), 'giu'), ' ');
    }
  }
  return result;
}

function splitTopLevelCommas(text: string): { parts: string[]; seps: string[] } {
  const spans = findTopLevelParenSpans(text);
  const parts: string[] = [];
  const seps: string[] = [];
  let last = 0;
  let spanIdx = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    if (ch !== ',' && ch !== '，') continue;
    while (spanIdx < spans.length && spans[spanIdx]!.end <= i) spanIdx += 1;
    if (spanIdx < spans.length && i >= spans[spanIdx]!.start && i < spans[spanIdx]!.end) continue;
    parts.push(text.slice(last, i));
    seps.push(ch);
    last = i + 1;
  }
  parts.push(text.slice(last));
  return { parts, seps };
}

function stripWaivedFromContrastChunk(chunk: string): string {
  if (!hasWaiverCue.test(chunk)) return chunk;
  const { parts, seps } = splitTopLevelCommas(chunk);
  if (parts.length === 1) return stripExplicitParenWaivedSubjects(chunk, stripWaivedFromPart(chunk));

  const hasEnPositiveClause = (segment: string) => enPositivePredicate.test(segment) || hasPreferredCue(segment);
  const stripped = parts.map(() => false);
  for (let i = 0; i < parts.length; i += 1) {
    if (stripped[i]) continue;
    const part = parts[i]!;
    if (
      enPrefixNoLead.test(part)
      && !enSuffixRequired.test(part)
      && !hasEnPositiveClause(part)
    ) {
      let endIdx = -1;
      for (let j = i + 1; j < parts.length; j += 1) {
        const candidate = parts[j]!;
        if (enPositiveQualifier.test(candidate)) break;
        if (
          enSuffixRequired.test(candidate)
          && (
            /^\s*or\b/iu.test(candidate)
            || (
              /^\s*and\b/iu.test(candidate)
              && j >= i + 2
              && (!enSingularIsRequired.test(candidate) || enSharedExpBeforeIs.test(candidate))
            )
            || (
              enNonOxfordListClosing.test(candidate)
              && (
                /\bor\b/iu.test(candidate)
                || !enSingularIsRequired.test(candidate)
                || enSharedExpBeforeIs.test(candidate)
              )
            )
          )
        ) {
          endIdx = j;
          break;
        }
        if (hasEnPositiveClause(candidate) || hasWaiverCue.test(candidate)) break;
      }
        if (endIdx > i) {
        for (let j = i; j < endIdx; j += 1) stripped[j] = true;
        parts[endIdx] = parts[endIdx]!.replace(/^[\s\S]*?\b(?:(?:is|are)\s+)?(?:required|necessary|needed|mandatory|expected)\b/iu, '');
        i = endIdx - 1;
        continue;
      }
    }
    if (enInfinitiveWaiverLead.test(part) || isEnDirectPrefixWaiver(part)) {
      const isInfinitive = enInfinitiveWaiverLead.test(part);
      const stopsWaiverList = (seg: string) =>
        !seg.trim()
        || hasWaiverCue.test(seg)
        || hasPreferredCue(seg)
        || enSuffixRequired.test(seg)
        || enPositiveQualifier.test(seg)
        || enInfinitiveClauseStop.test(seg);
      let endIdx = i;
      for (let j = i + 1; j < parts.length; j += 1) {
        const candidate = parts[j]!;
        if (stopsWaiverList(candidate)) break;
        if (!isInfinitive && enPositivePredicate.test(candidate)) break;
        if (/\b(?:and|or)\b/iu.test(candidate)) {
          endIdx = j;
          break;
        }
        if (isInfinitive && enInfinitiveEndsBareVerb.test(parts[j - 1]!)) {
          endIdx = j;
        }
      }
      if (endIdx > i) {
        let combined = part;
        for (let j = i + 1; j <= endIdx; j += 1) {
          combined += `${seps[j - 1] ?? ','}${parts[j]!}`;
          stripped[j] = true;
        }
        parts[i] = combined;
      }
    }
    const enSuffixMatch = enSuffixNotRequired.exec(part);
    const zhSuffixMatch = !enSuffixMatch && hasZhWaiverCue.test(part) ? zhSuffixWaiverMarker.exec(part) : null;
    const suffixMatch = enSuffixMatch ?? zhSuffixMatch;
    if (suffixMatch) {
      const suffixPrefix = part.slice(0, suffixMatch.index);
      const parenIdx = findEnclosingOpenParen(suffixPrefix);
      const insideParen = parenIdx >= 0 ? suffixPrefix.slice(parenIdx + 1) : '';
      const hasOpenParen = parenIdx >= 0;
      const isPureParenWaiver = hasOpenParen && parenWaiverFiller.test(insideParen);
      const parenScopeText = `${insideParen} ${suffixMatch[0]}`;
      const parenCount = isPureParenWaiver ? extractParenCountQuantifier(parenScopeText) : null;
      const isCountParen = parenCount !== null;
      const isAllParen = isPureParenWaiver && !isCountParen && parenAllQuantifier.test(parenScopeText);
      const isPluralParen = isPureParenWaiver && !isAllParen && !isCountParen && parenPluralQuantifier.test(parenScopeText);
      const partBeforeParen = isPureParenWaiver ? suffixPrefix.slice(0, parenIdx).replace(/^\s*(?:or|and)\b/iu, '') : '';
      const hasInternalGroup = isPureParenWaiver && hasInternalGroupConjunction(partBeforeParen);
      const itemsInCurrentPart = isPureParenWaiver ? Math.max(1, countItemsInGroup(partBeforeParen)) : 1;
      const enSharedListLead = Boolean(enSuffixMatch)
        && !hasOpenParen
        && (/^\s*(?:or|and)\b/iu.test(part) || /\b(?:are\s+(?:(?:also|currently|really|strictly|necessarily)\s+)?(?:not|never|no)|aren't)\b/iu.test(part));
      const maxBack = enSharedListLead || isAllParen || (isPluralParen && !hasInternalGroup)
        ? i
        : (isCountParen ? Math.max(0, parenCount - itemsInCurrentPart) : 0);
      if (maxBack > 0) {
        let startIdx = i;
        for (let j = i - 1; j >= Math.max(0, i - maxBack); j -= 1) {
          const prev = parts[j]!;
          if (
            stripped[j]
            || hasEnPositiveClause(prev)
            || zhPositivePredicate.test(prev)
            || hasWaiverCue.test(prev)
          ) break;
          startIdx = j;
        }
        if (startIdx < i) {
          for (let j = startIdx; j < i; j += 1) stripped[j] = true;
        }
      }
    }
    if ((isEnDirectPrefixWaiver(part) || enStandaloneNoSkill.test(part)) && i + 1 < parts.length) {
      let endIdx = i;
      while (
        endIdx + 1 < parts.length
        && seps[endIdx] === ','
        && enBareSkillPart.test(parts[endIdx + 1]!)
        && !hasEnPositiveClause(parts[endIdx + 1]!)
        && !enListItemGuard.test(parts[endIdx + 1]!)
        && !hasWaiverCue.test(parts[endIdx + 1]!)
      ) {
        endIdx += 1;
      }
      if (endIdx > i) {
        for (let j = i + 1; j <= endIdx; j += 1) stripped[j] = true;
      }
    }
  }

  let output = '';
  for (let i = 0; i < parts.length; i += 1) {
    const piece = stripped[i] ? '' : stripWaivedFromPart(parts[i]!);
    output += piece;
    if (i < seps.length) output += seps[i]!;
  }
  return stripExplicitParenWaivedSubjects(chunk, output);
}

function stripWaivedRequirements(rawText: string): string {
  const input = normalizeApostrophes(rawText);
  if (!hasWaiverCue.test(input)) return rawText;
  const normalizedInput = input
    .replace(enNotRequiredButPreferred, ' preferred ')
    .replace(zhNotRequiredButPreferred, ' 优先 ');
  if (!hasWaiverCue.test(normalizedInput)) return normalizedInput;
  const sentences = splitTopLevelByPattern(normalizedInput, waiverSentenceBreak);
  const outSentences: string[] = [];
  for (const sentence of sentences) {
    if (!sentence) continue;
    if (!hasWaiverCue.test(sentence)) {
      outSentences.push(sentence);
      continue;
    }
    const chunks = splitTopLevelByPattern(sentence, waiverContrastBreak);
    if (chunks.length === 1) {
      outSentences.push(stripWaivedFromContrastChunk(sentence));
    } else {
      outSentences.push(chunks.map(chunk => stripWaivedFromContrastChunk(chunk)).join(' '));
    }
  }
  return outSentences.join('\n');
}

const priorityOrder: Record<JdPriority, number> = { required: 3, responsibility: 2, preferred: 1 };
const coreAi = ['大模型', '大语言模型', 'LLM', 'Agent', '智能体', 'RAG', '多模态', '机器学习', '深度学习', 'NLP', '模型应用', '人工智能'];
const responsibilityVerb = /负责|设计|构建|开发|训练|部署|研发|实现|优化|\b(?:build|develop|implement|train|deploy|design)\b/u;
const smartFdeSignals = ['FDE', 'Forward Deployed', 'Forward-Deployed', '前线部署', '前置部署', '前线工程师', '前线开发', 'Solutions Engineer', 'Solution Engineer', 'AI解决方案'];
const smartFullstackPattern = /全栈|full[\s-]?stack|独立负责前后端|同时具备前端.*后端|兼顾前后端/iu;
const smartBackendRoleTerms = ['后端', '服务端', '后台系统', '后台服务', '接口服务', '微服务', '核心服务', 'backend', 'back-end', 'server-side'];
const smartFrontendRoleTerms = ['前端', 'web端', 'web 端', '页面交互', '组件库', 'h5', '小程序', '管理后台页面', '可视化界面', 'frontend', 'front-end'];

const smartFdePattern = compileUnionPattern(smartFdeSignals, 'u');
const coreAiPattern = compileUnionPattern(coreAi, 'u');
const smartBackendPattern = compileUnionPattern(smartBackendRoleTerms, 'u');
const smartFrontendPattern = compileUnionPattern(smartFrontendRoleTerms, 'u');

type SmartPreparedText = {
  strippedJoined: string;
  strippedMultiline: string;
  smartClauses: string[];
};

function buildSmartPreparedText(
  normalizedClauseTexts: readonly string[],
  waivedSegments?: readonly string[],
): SmartPreparedText {
  const strippedLines: string[] = [];
  const smartClauses: string[] = [];
  for (let i = 0; i < normalizedClauseTexts.length; i += 1) {
    const normClause = normalizedClauseTexts[i]!;
    const collab = stripCollaboration(normClause);
    const stripped = waivedSegments && collab === normClause
      ? waivedSegments[i]!
      : stripWaivedRequirements(collab);
    if (!stripped) continue;
    strippedLines.push(stripped);
    for (const part of stripped.split(smartClauseBreak)) {
      const trimmed = part.trim();
      if (trimmed) smartClauses.push(trimmed);
    }
  }
  return {
    strippedJoined: strippedLines.join('\u0000'),
    strippedMultiline: strippedLines.join('\n'),
    smartClauses,
  };
}

function smartJdRoleHit(id: Exclude<RolePresetId, 'all'>, smart: SmartPreparedText): boolean {
  switch (id) {
    case 'fde':
      return smartFdePattern.test(smart.strippedJoined)
        || (/客户现场/u.test(smart.strippedJoined) && /部署|交付|落地/u.test(smart.strippedJoined));
    case 'ai': {
      let aiHits = 0;
      for (const requirement of compiledAiAgentRequirements) {
        if (requirement.testPattern.test(smart.strippedJoined)) {
          aiHits += 1;
          if (aiHits >= 2) return true;
        }
      }
      return smart.smartClauses.some(clause => responsibilityVerb.test(clause) && coreAiPattern.test(clause));
    }
    case 'fullstack':
      return smartFullstackPattern.test(smart.strippedMultiline);
    case 'backend':
      return smart.smartClauses.some(clause => responsibilityVerb.test(clause) && smartBackendPattern.test(clause));
    case 'frontend':
      return smart.smartClauses.some(clause => responsibilityVerb.test(clause) && smartFrontendPattern.test(clause));
  }
}

function classifyJdRolesFromPrepared(
  normalizedTitle: string,
  normalizedJd: string | null,
  smartPrepared: SmartPreparedText | null,
  scope: RoleMatchScope,
) {
  const sources: Partial<Record<RolePresetId, ('title' | 'jd')[]>> = { all: [] };
  const titleHasFrontendOnlySeed = normalizedTitle.includes('前端')
    && !/后端|服务端|全栈|前后端|backend|back-end/i.test(normalizedTitle);
  for (const preset of compiledRolePresets) {
    if (preset.id === 'all' || !preset.pattern) continue;
    const titleHit = !(preset.id === 'backend' && titleHasFrontendOnlySeed) && preset.pattern.test(normalizedTitle);
    let jdHit = false;
    if (scope === 'title_and_jd' && normalizedJd) jdHit = preset.pattern.test(normalizedJd);
    if (scope === 'smart' && smartPrepared) jdHit = smartJdRoleHit(preset.id, smartPrepared);
    if (titleHit || jdHit) {
      sources[preset.id] = [
        ...(titleHit ? ['title' as const] : []), ...(jdHit ? ['jd' as const] : []),
      ];
    }
  }
  return { matchedRoles: Object.keys(sources) as RolePresetId[], roleMatchSources: sources };
}

export function classifyJdRoles(item: Pick<CareerJdCorpusItem, 'title' | 'jdText'>, scope: RoleMatchScope) {
  const normalizedTitle = normalized(item.title);
  if (scope === 'title_only') {
    return classifyJdRolesFromPrepared(normalizedTitle, null, null, scope);
  }
  if (scope === 'title_and_jd') {
    return classifyJdRolesFromPrepared(normalizedTitle, normalized(item.jdText), null, scope);
  }
  const parsedClauses = parseJdClauses(item.jdText);
  return classifyJdRolesFromPrepared(
    normalizedTitle,
    null,
    buildSmartPreparedText(parsedClauses.map(clause => normalized(clause.analysisText ?? clause.text))),
    scope,
  );
}

export type JdInsightsFilter = {
  role: RolePresetId;
  matchScope: RoleMatchScope;
  customKeywords: string[];
  customOperator: 'or' | 'and';
  source: 'all' | CareerJdCorpusSource;
  disposition: 'all' | 'eligible' | 'excluded' | 'contacted';
  city: string;
  categoryFilter: 'all' | RequirementCategory;
  priorityFilter: 'all' | JdPriority;
  rankBy: 'posting_rate' | 'company_count' | 'required_count';
};
export const DEFAULT_JD_INSIGHTS_FILTER: JdInsightsFilter = {
  role: 'all', matchScope: 'smart', customKeywords: [], customOperator: 'or',
  source: 'all', disposition: 'all', city: '', categoryFilter: 'all', priorityFilter: 'all', rankBy: 'posting_rate',
};

type ParsedClause = { text: string; priority: JdPriority; analysisText?: string };
type Clause = ParsedClause & { requirementIds: string[] };
type Quote = Clause & { postingId: string; company: string; title: string };
type PostingRequirement = { id: string; priority: JdPriority; priorities: JdPriority[] };
type CustomHit = { keyword: string; source: 'title' | 'jd'; quote: string };

function extractFromClauses(
  parsedClauses: readonly ParsedClause[],
  normalizedClauseTexts: readonly string[],
) {
  if (parsedClauses.length === 0) {
    return {
      requirements: [] as PostingRequirement[],
      clauses: [] as Clause[],
      waivedSegments: [] as string[],
    };
  }
  const clauseCount = parsedClauses.length;
  const cleanedSegments: string[] = [];
  const clauseEnds: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < clauseCount; i += 1) {
    const cleaned = stripWaivedRequirements(normalizedClauseTexts[i]!).replace(/\u0000/g, ' ');
    cleanedSegments.push(cleaned);
    totalLen += cleaned.length;
    clauseEnds.push(totalLen);
    totalLen += 1;
  }
  const combinedJd = cleanedSegments.join('\u0000');
  const clauseReqIds: string[][] = Array.from({ length: clauseCount }, () => []);
  const requirements: PostingRequirement[] = [];

  for (const requirement of compiledRequirements) {
    if (!requirement.testPattern.test(combinedJd)) continue;
    requirement.globalPattern.lastIndex = 0;
    let clauseIdx = 0;
    let bestPriority: JdPriority | null = null;
    const prioritySet = new Set<JdPriority>();
    let match: RegExpExecArray | null;
    while ((match = requirement.globalPattern.exec(combinedJd)) !== null) {
      const pos = match.index;
      while (clauseIdx < clauseCount && pos >= clauseEnds[clauseIdx]!) {
        clauseIdx += 1;
      }
      if (clauseIdx >= clauseCount) break;
      clauseReqIds[clauseIdx]!.push(requirement.id);
      const priority = parsedClauses[clauseIdx]!.priority;
      prioritySet.add(priority);
      if (!bestPriority || priorityOrder[priority] > priorityOrder[bestPriority]) {
        bestPriority = priority;
      }
      if (clauseIdx + 1 >= clauseCount) break;
      requirement.globalPattern.lastIndex = clauseEnds[clauseIdx]! + 1;
      clauseIdx += 1;
    }
    if (bestPriority) {
      requirements.push({
        id: requirement.id,
        priority: bestPriority,
        priorities: [...prioritySet].sort((a, b) => priorityOrder[b] - priorityOrder[a]),
      });
    }
  }

  const clauses: Clause[] = [];
  for (let i = 0; i < clauseCount; i += 1) {
    const requirementIds = clauseReqIds[i]!;
    if (requirementIds.length > 0) {
      clauses.push({ text: parsedClauses[i]!.text, priority: parsedClauses[i]!.priority, requirementIds });
    }
  }
  return { requirements, clauses, waivedSegments: cleanedSegments };
}

type ExtractionResult = { requirements: PostingRequirement[]; clauses: Clause[] };
type AnalyzedPosting = CareerJdCorpusItem & ReturnType<typeof classifyJdRoles> & ExtractionResult;
export type JdInsightsPosting = AnalyzedPosting & { customHits: CustomHit[] };
const percent = (count: number, total: number) => total ? Math.floor((100 * count) / total) : 0;

export const MAX_CUSTOM_HITS_PER_KEYWORD = 3;

function customHitsFromPrepared(
  item: CareerJdCorpusItem,
  normalizedTitle: string,
  parsedClauses: readonly ParsedClause[],
  normalizedClauseTexts: readonly string[],
  keywords: readonly { keyword: string; term: string; pattern: RegExp | null }[],
  scope: RoleMatchScope,
): CustomHit[] {
  if (!keywords.length) return [];
  const hits: CustomHit[] = [];
  for (const { keyword, term, pattern } of keywords) {
    let keywordHits = 0;
    const seenQuotes = new Set<string>();
    if (pattern ? pattern.test(normalizedTitle) : normalizedTitle.includes(term)) {
      hits.push({ keyword, source: 'title', quote: item.title });
      keywordHits += 1;
      seenQuotes.add(item.title);
    }
    if (scope !== 'title_only' && keywordHits < MAX_CUSTOM_HITS_PER_KEYWORD) {
      for (let i = 0; i < parsedClauses.length; i += 1) {
        const normClause = normalizedClauseTexts[i]!;
        if (!(pattern ? pattern.test(normClause) : normClause.includes(term))) continue;
        const rawQuote = parsedClauses[i]!.text;
        if (seenQuotes.has(rawQuote)) continue;
        seenQuotes.add(rawQuote);
        hits.push({ keyword, source: 'jd', quote: rawQuote });
        keywordHits += 1;
        if (keywordHits >= MAX_CUSTOM_HITS_PER_KEYWORD) break;
      }
    }
  }
  return hits;
}

function quoteFor(item: CareerJdCorpusItem, clause: Clause): Quote {
  return { ...clause, postingId: item.id, company: item.company, title: item.title };
}

type PostingMeta = { normalizedCompany: string; hasJd: boolean };

function requirementsFor(
  items: readonly AnalyzedPosting[],
  companyTotal: number,
  metaById: Map<string, PostingMeta>,
  priority: 'all' | JdPriority = 'all',
) {
  const buckets = new Map<string, {
    postings: AnalyzedPosting[];
    companies: Set<string>;
    primaryQuotes: Quote[];
    secondaryQuotes: Quote[];
    quoteCompanies: Set<string>;
    counts: Record<JdPriority, number>;
  }>();
  const quoteLimit = 6;
  const ensureBucket = (id: string) => {
    let bucket = buckets.get(id);
    if (!bucket) {
      bucket = {
        postings: [],
        companies: new Set(),
        primaryQuotes: [],
        secondaryQuotes: [],
        quoteCompanies: new Set(),
        counts: { required: 0, responsibility: 0, preferred: 0 },
      };
      buckets.set(id, bucket);
    }
    return bucket;
  };
  for (const item of items) {
    const companyKey = metaById.get(item.id)!.normalizedCompany;
    for (const hit of item.requirements) {
      if (priority !== 'all' && !hit.priorities.includes(priority)) continue;
      const bucket = ensureBucket(hit.id);
      bucket.postings.push(item);
      bucket.companies.add(companyKey);
      if (priority === 'all') {
        for (const level of hit.priorities) bucket.counts[level] += 1;
      } else {
        bucket.counts[priority] += 1;
      }
    }
    for (const clause of item.clauses) {
      if (priority !== 'all' && clause.priority !== priority) continue;
      for (const reqId of clause.requirementIds) {
        const bucket = buckets.get(reqId);
        if (!bucket) continue;
        if (!bucket.quoteCompanies.has(companyKey)) {
          bucket.quoteCompanies.add(companyKey);
          if (bucket.primaryQuotes.length < quoteLimit) {
            bucket.primaryQuotes.push(quoteFor(item, clause));
          }
        } else if (bucket.primaryQuotes.length < quoteLimit && bucket.secondaryQuotes.length < quoteLimit) {
          bucket.secondaryQuotes.push(quoteFor(item, clause));
        }
      }
    }
  }
  return [...buckets].map(([id, bucket]) => {
    const postingCount = bucket.postings.length;
    const companies = bucket.companies.size;
    const postingRate = percent(postingCount, items.length);
    const tier: 'core' | 'high' | 'niche' = items.length > 0 && postingCount * 2 >= items.length
      ? 'core'
      : items.length > 0 && postingCount * 4 >= items.length
        ? 'high'
        : 'niche';
    const sampleQuotes = bucket.primaryQuotes.length >= quoteLimit
      ? bucket.primaryQuotes
      : [...bucket.primaryQuotes, ...bucket.secondaryQuotes].slice(0, quoteLimit);
    return {
      ...requirementById.get(id)!,
      postingCount, postingRate, companyCount: companies, companyRate: percent(companies, companyTotal),
      requiredCount: bucket.counts.required, responsibilityCount: bucket.counts.responsibility, preferredCount: bucket.counts.preferred,
      tier,
      postingIds: bucket.postings.map(item => item.id),
      sampleQuotes,
    };
  });
}
type RankedRequirement = ReturnType<typeof requirementsFor>[number];

function rank(items: RankedRequirement[], by: JdInsightsFilter['rankBy']) {
  if (by === 'posting_rate') {
    return [...items].sort((a, b) => b.postingCount - a.postingCount || b.companyCount - a.companyCount
      || b.requiredCount - a.requiredCount || a.label.localeCompare(b.label));
  }
  const field = { company_count: 'companyCount', required_count: 'requiredCount' } as const;
  return [...items].sort((a, b) => b[field[by]] - a[field[by]] || b.postingCount - a.postingCount
    || b.companyCount - a.companyCount || b.requiredCount - a.requiredCount || a.label.localeCompare(b.label));
}

function salaryStats(items: readonly AnalyzedPosting[]) {
  const salaries = items.flatMap(({ salary }) => salary?.status === 'monthly' && salary.monthlyUpperCny !== null ? [salary.monthlyUpperCny] : []).sort((a, b) => a - b);
  const sampleCount = salaries.length;
  const upperMiddle = salaries[Math.floor(sampleCount / 2)];
  const lowerMiddle = salaries[Math.floor((sampleCount - 1) / 2)];
  return {
    sampleCount, min: salaries[0] ?? null, max: salaries.at(-1) ?? null,
    avg: sampleCount ? salaries.reduce((sum, value) => sum + value, 0) / sampleCount : null,
    median: upperMiddle === undefined || lowerMiddle === undefined ? null : (upperMiddle + lowerMiddle) / 2,
  };
}

function pairsFor(items: readonly AnalyzedPosting[], metaById: Map<string, PostingMeta>, priorityFilter?: JdPriority) {
  const pairs = new Map<string, { first: string; second: string; companies: Set<string>; postingIds: string[] }>();
  for (const item of items) {
    const companyKey = metaById.get(item.id)!.normalizedCompany;
    const ids = item.requirements
      .filter(hit => !priorityFilter || hit.priorities.includes(priorityFilter))
      .map(hit => hit.id)
      .sort();
    for (let i = 0; i < ids.length; i += 1) {
      const first = ids[i]!;
      for (let j = i + 1; j < ids.length; j += 1) {
        const second = ids[j]!;
        const key = `${first}\u0000${second}`;
        let pair = pairs.get(key);
        if (!pair) {
          pair = { first, second, companies: new Set([companyKey]), postingIds: [item.id] };
          pairs.set(key, pair);
        } else {
          pair.postingIds.push(item.id);
          pair.companies.add(companyKey);
        }
      }
    }
  }
  return [...pairs.values()]
    .filter(pair => pair.postingIds.length >= 2)
    .map(pair => {
      const requirementIds: [string, string] = [pair.first, pair.second];
      return {
        id: JSON.stringify(requirementIds),
        requirementIds,
        label: `${pair.first} + ${pair.second}`,
        postingCount: pair.postingIds.length,
        postingRate: percent(pair.postingIds.length, items.length),
        companyCount: pair.companies.size,
        postingIds: pair.postingIds,
      };
    })
    .sort((a, b) => b.postingCount - a.postingCount || b.companyCount - a.companyCount || a.label.localeCompare(b.label));
}

function buildCategoriesBase(analyzed: readonly AnalyzedPosting[], metaById: Map<string, PostingMeta>) {
  const quoteLimit = 8;
  const buckets = new Map<RequirementCategory, {
    postingCount: number;
    companies: Set<string>;
    quoteCompanies: Set<string>;
    primaryQuotes: Quote[];
    secondaryQuotes: Quote[];
  }>();
  for (const category of REQUIREMENT_CATEGORIES) {
    buckets.set(category.id, {
      postingCount: 0,
      companies: new Set(),
      quoteCompanies: new Set(),
      primaryQuotes: [],
      secondaryQuotes: [],
    });
  }
  for (const posting of analyzed) {
    const companyKey = metaById.get(posting.id)!.normalizedCompany;
    const seenPostingCategories = new Set<RequirementCategory>();
    for (const clause of posting.clauses) {
      const seenClauseCategories = new Set<RequirementCategory>();
      for (const reqId of clause.requirementIds) {
        const cat = categoryByRequirementId.get(reqId);
        if (!cat || seenClauseCategories.has(cat)) continue;
        seenClauseCategories.add(cat);
        const bucket = buckets.get(cat)!;
        if (!seenPostingCategories.has(cat)) {
          seenPostingCategories.add(cat);
          bucket.postingCount += 1;
          bucket.companies.add(companyKey);
        }
        if (!bucket.quoteCompanies.has(companyKey)) {
          bucket.quoteCompanies.add(companyKey);
          if (bucket.primaryQuotes.length < quoteLimit) {
            bucket.primaryQuotes.push(quoteFor(posting, clause));
          }
        } else if (bucket.primaryQuotes.length < quoteLimit && bucket.secondaryQuotes.length < quoteLimit) {
          bucket.secondaryQuotes.push(quoteFor(posting, clause));
        }
      }
    }
  }
  return REQUIREMENT_CATEGORIES.map(category => {
    const bucket = buckets.get(category.id)!;
    const sampleClauses = bucket.primaryQuotes.length >= quoteLimit
      ? bucket.primaryQuotes
      : [...bucket.primaryQuotes, ...bucket.secondaryQuotes].slice(0, quoteLimit);
    return {
      ...category,
      postingCount: bucket.postingCount,
      coverageRate: percent(bucket.postingCount, analyzed.length),
      companyCount: bucket.companies.size,
      sampleClauses,
    };
  });
}

function projectCorpusItem(item: CareerJdCorpusItem): CareerJdCorpusItem {
  return {
    id: item.id,
    source: item.source,
    sitePostingId: item.sitePostingId,
    taskId: item.taskId,
    taskPostingId: item.taskPostingId,
    conversationId: item.conversationId,
    taskCount: item.taskCount,
    title: item.title,
    company: item.company,
    location: item.location,
    salaryRaw: item.salaryRaw,
    salary: item.salary ? {
      raw: item.salary.raw,
      status: item.salary.status,
      currency: item.salary.currency,
      monthlyLowerCny: item.salary.monthlyLowerCny,
      monthlyUpperCny: item.salary.monthlyUpperCny,
      monthsPerYear: item.salary.monthsPerYear,
    } : null,
    url: item.url,
    jdText: item.jdText,
    jdOrigin: item.jdOrigin,
    inboxJd: item.inboxJd ? {
      conversationId: item.inboxJd.conversationId,
      title: item.inboxJd.title,
      company: item.inboxJd.company,
      url: item.inboxJd.url,
      jdText: item.inboxJd.jdText,
      jdOrigin: item.inboxJd.jdOrigin,
      observedAt: item.inboxJd.observedAt,
    } : null,
    disposition: item.disposition,
    contacted: item.contacted,
    observedAt: item.observedAt,
  };
}

export function projectItemForSource(
  rawItem: CareerJdCorpusItem,
  source: 'all' | CareerJdCorpusSource,
): CareerJdCorpusItem | null {
  if (source === 'crawl_task' && rawItem.source !== 'crawl_task') return null;
  if (
    source === 'boss_inbox'
    && rawItem.source !== 'boss_inbox'
    && rawItem.conversationId === null
    && !rawItem.inboxJd
    && rawItem.jdOrigin !== 'inbox_snapshot'
    && rawItem.jdOrigin !== 'inbox_manual'
  ) {
    return null;
  }
  const projected = projectCorpusItem(rawItem);
  if (source === 'crawl_task') {
    return projected.jdOrigin === 'inbox_snapshot' || projected.jdOrigin === 'inbox_manual'
      ? { ...projected, jdText: '', jdOrigin: 'missing' as const, inboxJd: null }
      : { ...projected, inboxJd: null };
  }
  if (source === 'boss_inbox') {
    return {
      ...projected,
      source: 'boss_inbox' as const,
      ...(projected.inboxJd
        ? {
          conversationId: projected.inboxJd.conversationId,
          title: projected.inboxJd.title,
          company: projected.inboxJd.company,
          url: projected.inboxJd.url,
          jdText: projected.inboxJd.jdText,
          jdOrigin: projected.inboxJd.jdOrigin,
          observedAt: projected.inboxJd.observedAt,
        }
        : projected.jdOrigin === 'crawled'
          ? { jdText: '', jdOrigin: 'missing' as const }
          : {}),
    };
  }
  return projected;
}

type PreparedPosting = {
  item: CareerJdCorpusItem;
  normalizedTitle: string;
  normalizedCompany: string;
  normalizedLocation: string;
  hasJd: boolean;
  parsedClauses: ParsedClause[];
  normalizedClauseTexts: string[];
  extraction: ExtractionResult;
  waivedSegments?: string[];
  normalizedJd?: string;
  smartPrepared?: SmartPreparedText;
  rolesByScope: Partial<Record<RoleMatchScope, ReturnType<typeof classifyJdRoles>>>;
};

type RoleBoardEntry = {
  id: RolePresetId;
  label: string;
  postingCount: number;
  analyzedJdCount: number;
  companyCount: number;
  shareOfCorpus: number;
  salary: ReturnType<typeof salaryStats>;
  topRequirements: RankedRequirement[];
};

type Level1CacheEntry = {
  scoped: AnalyzedPosting[];
  preparedById: Map<string, PreparedPosting>;
  roleBoard: RoleBoardEntry[];
};

type CategoryBase = {
  id: RequirementCategory;
  label: string;
  postingCount: number;
  coverageRate: number;
  companyCount: number;
  sampleClauses: Quote[];
};

type Level2CacheEntry = {
  matchedPostings: JdInsightsPosting[];
  analyzed: AnalyzedPosting[];
  analyzedCompanyCount: number;
  metaById: Map<string, PostingMeta>;
  salary: ReturnType<typeof salaryStats>;
  allRequirementsUnranked: RankedRequirement[];
  priorityRequirementsCache: Map<JdPriority, RankedRequirement[]>;
  priorityPairsCache: Map<JdPriority, ReturnType<typeof pairsFor>>;
  categoriesBase: CategoryBase[];
  companyBoard: { company: string; postingCount: number; postingIds: string[] }[];
  pairBoard: ReturnType<typeof pairsFor>;
};

function cloneClause(clause: Clause): Clause {
  return { text: clause.text, priority: clause.priority, requirementIds: [...clause.requirementIds] };
}

function cloneQuote(quote: Quote): Quote {
  return { ...quote, requirementIds: [...quote.requirementIds] };
}

function cloneRankedRequirement(requirement: RankedRequirement): RankedRequirement {
  return {
    ...requirement,
    aliases: [...requirement.aliases],
    postingIds: [...requirement.postingIds],
    sampleQuotes: requirement.sampleQuotes.map(cloneQuote),
  };
}

function cloneInsightPosting(posting: JdInsightsPosting): JdInsightsPosting {
  const roleMatchSources: Partial<Record<RolePresetId, ('title' | 'jd')[]>> = {};
  for (const [role, sources] of Object.entries(posting.roleMatchSources) as [RolePresetId, ('title' | 'jd')[] | undefined][]) {
    if (sources) roleMatchSources[role] = [...sources];
  }
  return {
    ...projectCorpusItem(posting),
    matchedRoles: [...posting.matchedRoles],
    roleMatchSources,
    requirements: posting.requirements.map(requirement => ({
      ...requirement,
      priorities: [...requirement.priorities],
    })),
    clauses: posting.clauses.map(cloneClause),
    customHits: posting.customHits.map(hit => ({ ...hit })),
  };
}

export interface JdCorpusIndex {
  readonly size: number;
}

class PreparedJdCorpusIndex implements JdCorpusIndex {
  private readonly snapshotItems: CareerJdCorpusItem[];
  private readonly preparedBySource: Partial<Record<'all' | CareerJdCorpusSource, PreparedPosting[]>> = {};
  private readonly level1Cache = new Map<string, Level1CacheEntry>();
  private readonly level2Cache = new Map<string, Level2CacheEntry>();

  constructor(items: readonly CareerJdCorpusItem[]) {
    this.snapshotItems = items.map(projectCorpusItem);
  }

  get size() {
    return this.snapshotItems.length;
  }

  private getPreparedForSource(source: 'all' | CareerJdCorpusSource): PreparedPosting[] {
    const cached = this.preparedBySource[source];
    if (cached) return cached;

    const allPrepared = source === 'all' ? undefined : this.preparedBySource.all;
    const allById = allPrepared ? new Map(allPrepared.map(entry => [entry.item.id, entry])) : null;
    const prepared: PreparedPosting[] = [];

    for (const rawItem of this.snapshotItems) {
      const item = projectItemForSource(rawItem, source);
      if (!item) continue;
      const base = allById?.get(item.id);
      if (base && base.item.jdText === item.jdText) {
        const sameTitle = base.item.title === item.title;
        const sameCompany = base.item.company === item.company;
        const sameLocation = base.item.location === item.location;
        prepared.push({
          item,
          normalizedTitle: sameTitle ? base.normalizedTitle : normalized(item.title),
          normalizedCompany: sameCompany ? base.normalizedCompany : normalized(item.company),
          normalizedLocation: sameLocation ? base.normalizedLocation : normalized(item.location),
          hasJd: base.hasJd,
          parsedClauses: base.parsedClauses,
          normalizedClauseTexts: base.normalizedClauseTexts,
          extraction: base.extraction,
          waivedSegments: base.waivedSegments,
          normalizedJd: base.normalizedJd,
          smartPrepared: base.smartPrepared,
          rolesByScope: sameTitle ? { ...base.rolesByScope } : {},
        });
        continue;
      }
      const parsedClauses = parseJdClauses(item.jdText);
      const normalizedClauseTexts = parsedClauses.map(clause => normalized(clause.analysisText ?? clause.text));
      const { requirements, clauses, waivedSegments } = extractFromClauses(parsedClauses, normalizedClauseTexts);
      prepared.push({
        item,
        normalizedTitle: normalized(item.title),
        normalizedCompany: normalized(item.company),
        normalizedLocation: normalized(item.location),
        hasJd: item.jdText.trim().length > 0,
        parsedClauses,
        normalizedClauseTexts,
        extraction: { requirements, clauses },
        waivedSegments,
        rolesByScope: {},
      });
    }

    this.preparedBySource[source] = prepared;
    return prepared;
  }

  private rolesFor(entry: PreparedPosting, scope: RoleMatchScope) {
    const cached = entry.rolesByScope[scope];
    if (cached) return cached;
    let computed: ReturnType<typeof classifyJdRoles>;
    if (scope === 'title_only') {
      computed = classifyJdRolesFromPrepared(entry.normalizedTitle, null, null, scope);
    } else if (scope === 'title_and_jd') {
      entry.normalizedJd ??= normalized(entry.item.jdText);
      computed = classifyJdRolesFromPrepared(entry.normalizedTitle, entry.normalizedJd, null, scope);
    } else {
      entry.smartPrepared ??= buildSmartPreparedText(entry.normalizedClauseTexts, entry.waivedSegments);
      entry.waivedSegments = undefined;
      computed = classifyJdRolesFromPrepared(entry.normalizedTitle, null, entry.smartPrepared, scope);
    }
    entry.rolesByScope[scope] = computed;
    return computed;
  }

  private setBounded<K, V>(map: Map<K, V>, key: K, value: V, maxSize = 4) {
    if (map.size >= maxSize) {
      const oldestKey = map.keys().next().value;
      if (oldestKey !== undefined) map.delete(oldestKey);
    }
    map.set(key, value);
  }

  analyze(settings: Partial<JdInsightsFilter> = {}) {
    const filter: JdInsightsFilter = { ...DEFAULT_JD_INSIGHTS_FILTER, ...settings };
    const city = normalized(filter.city);
    const keywords = normalizeCustomKeywords(filter.customKeywords);
    const level1Key = `${filter.source}\u0000${filter.disposition}\u0000${city}\u0000${filter.matchScope}`;

    let level1 = this.level1Cache.get(level1Key);
    if (!level1) {
      const preparedList = this.getPreparedForSource(filter.source);
      const scoped: AnalyzedPosting[] = [];
      const preparedById = new Map<string, PreparedPosting>();
      const metaById = new Map<string, PostingMeta>();
      for (const entry of preparedList) {
        const { item } = entry;
        if (filter.disposition !== 'all') {
          if (filter.disposition === 'contacted' ? !item.contacted : (item.contacted || item.disposition !== filter.disposition)) continue;
        }
        if (city && !entry.normalizedLocation.includes(city)) continue;
        const roles = this.rolesFor(entry, filter.matchScope);
        const analyzedPosting: AnalyzedPosting = { ...item, ...roles, ...entry.extraction };
        scoped.push(analyzedPosting);
        preparedById.set(item.id, entry);
        metaById.set(item.id, { normalizedCompany: entry.normalizedCompany, hasJd: entry.hasJd });
      }
      const roleBoard: RoleBoardEntry[] = ROLE_PRESETS.map(({ id, label }) => {
        const postings = scoped.filter(posting => posting.matchedRoles.includes(id));
        const analyzedRolePostings = postings.filter(posting => metaById.get(posting.id)!.hasJd);
        const companies = new Set<string>();
        const analyzedCompanies = new Set<string>();
        for (const posting of postings) {
          const meta = metaById.get(posting.id)!;
          companies.add(meta.normalizedCompany);
          if (meta.hasJd) analyzedCompanies.add(meta.normalizedCompany);
        }
        return {
          id, label,
          postingCount: postings.length,
          analyzedJdCount: analyzedRolePostings.length,
          companyCount: companies.size,
          shareOfCorpus: percent(postings.length, scoped.length),
          salary: salaryStats(postings),
          topRequirements: rank(requirementsFor(analyzedRolePostings, analyzedCompanies.size, metaById), 'posting_rate').slice(0, 5),
        };
      });
      level1 = { scoped, preparedById, roleBoard };
      this.setBounded(this.level1Cache, level1Key, level1);
    }

    const level2Key = `${level1Key}\u0000${filter.role}\u0000${filter.customOperator}\u0000${keywords.join('\u0001')}`;
    let level2 = this.level2Cache.get(level2Key);
    if (!level2) {
      const compiledKeywords = keywords.map(keyword => {
        const term = normalized(keyword);
        return { keyword, term, pattern: /^[\x20-\x7e]+$/.test(term) ? termPattern(term) : null };
      });
      const matchedPostings: JdInsightsPosting[] = [];
      const analyzed: AnalyzedPosting[] = [];
      const analyzedCompanies = new Set<string>();
      const metaById = new Map<string, PostingMeta>();
      const companies = new Map<string, { company: string; postings: JdInsightsPosting[] }>();

      for (const posting of level1.scoped) {
        if (!posting.matchedRoles.includes(filter.role)) continue;
        const prepared = level1.preparedById.get(posting.id)!;
        const hits = compiledKeywords.length
          ? customHitsFromPrepared(posting, prepared.normalizedTitle, prepared.parsedClauses, prepared.normalizedClauseTexts, compiledKeywords, filter.matchScope)
          : [];
        if (compiledKeywords.length) {
          if (filter.customOperator === 'or') {
            if (hits.length === 0) continue;
          } else {
            const matchedKeywordCount = new Set(hits.map(hit => hit.keyword)).size;
            if (matchedKeywordCount !== compiledKeywords.length) continue;
          }
        }
        const matchedPosting: JdInsightsPosting = { ...posting, customHits: hits };
        matchedPostings.push(matchedPosting);
        metaById.set(posting.id, { normalizedCompany: prepared.normalizedCompany, hasJd: prepared.hasJd });
        if (prepared.hasJd) {
          analyzed.push(posting);
          analyzedCompanies.add(prepared.normalizedCompany);
        }
        let group = companies.get(prepared.normalizedCompany);
        if (!group) {
          group = { company: posting.company, postings: [matchedPosting] };
          companies.set(prepared.normalizedCompany, group);
        } else {
          group.postings.push(matchedPosting);
        }
      }

      const analyzedCompanyCount = analyzedCompanies.size;
      const allRequirementsUnranked = requirementsFor(analyzed, analyzedCompanyCount, metaById);
      const companyBoard = [...companies.values()].map(({ company, postings }) => ({
        company, postingCount: postings.length, postingIds: postings.map(item => item.id),
      })).sort((a, b) => b.postingCount - a.postingCount || a.company.localeCompare(b.company));

      level2 = {
        matchedPostings,
        analyzed,
        analyzedCompanyCount,
        metaById,
        salary: salaryStats(matchedPostings),
        allRequirementsUnranked,
        priorityRequirementsCache: new Map(),
        priorityPairsCache: new Map(),
        categoriesBase: buildCategoriesBase(analyzed, metaById),
        companyBoard,
        pairBoard: pairsFor(analyzed, metaById),
      };
      this.setBounded(this.level2Cache, level2Key, level2);
    }

    const allRequirements = rank(level2.allRequirementsUnranked, filter.rankBy);
    let ranked = allRequirements;
    let pairBoard = level2.pairBoard;
    if (filter.priorityFilter !== 'all') {
      let priorityUnranked = level2.priorityRequirementsCache.get(filter.priorityFilter);
      if (!priorityUnranked) {
        priorityUnranked = requirementsFor(level2.analyzed, level2.analyzedCompanyCount, level2.metaById, filter.priorityFilter);
        level2.priorityRequirementsCache.set(filter.priorityFilter, priorityUnranked);
      }
      ranked = rank(priorityUnranked, filter.rankBy);
      let priorityPairs = level2.priorityPairsCache.get(filter.priorityFilter);
      if (!priorityPairs) {
        priorityPairs = pairsFor(level2.analyzed, level2.metaById, filter.priorityFilter);
        level2.priorityPairsCache.set(filter.priorityFilter, priorityPairs);
      }
      pairBoard = priorityPairs;
    }
    const leaderboard = ranked.filter(requirement => filter.categoryFilter === 'all' || requirement.category === filter.categoryFilter);
    const filteredPairBoard = (
      filter.categoryFilter === 'all'
        ? pairBoard
        : pairBoard.filter(pair => pair.requirementIds.some(id => requirementById.get(id)?.category === filter.categoryFilter))
    ).slice(0, 15);
    const itemsByCategory = new Map<RequirementCategory, RankedRequirement[]>();
    for (const requirement of allRequirements) {
      let list = itemsByCategory.get(requirement.category);
      if (!list) {
        list = [];
        itemsByCategory.set(requirement.category, list);
      }
      list.push(requirement);
    }
    const categories = level2.categoriesBase.map(category => ({
      ...category,
      sampleClauses: category.sampleClauses.map(cloneQuote),
      items: (itemsByCategory.get(category.id) ?? []).map(cloneRankedRequirement),
    }));
    return {
      matchedPostings: level2.matchedPostings.map(cloneInsightPosting),
      analyzedJdCount: level2.analyzed.length,
      analyzedCompanyCount: level2.analyzedCompanyCount,
      salary: { ...level2.salary },
      leaderboard: leaderboard.map(cloneRankedRequirement),
      categories,
      roleBoard: level1.roleBoard.map(role => ({
        ...role,
        salary: { ...role.salary },
        topRequirements: role.topRequirements.map(cloneRankedRequirement),
      })),
      companyBoard: level2.companyBoard.map(group => ({
        ...group,
        postingIds: [...group.postingIds],
      })),
      pairBoard: filteredPairBoard.map(pair => ({
        ...pair,
        requirementIds: [...pair.requirementIds] as [string, string],
        postingIds: [...pair.postingIds],
      })),
      commonalityTiers: {
        core: leaderboard.filter(requirement => requirement.tier === 'core').map(cloneRankedRequirement),
        high: leaderboard.filter(requirement => requirement.tier === 'high').map(cloneRankedRequirement),
        niche: leaderboard.filter(requirement => requirement.tier === 'niche').map(cloneRankedRequirement),
      },
    };
  }
}

export function createJdCorpusIndex(items: readonly CareerJdCorpusItem[]): JdCorpusIndex {
  return new PreparedJdCorpusIndex(items);
}

export function analyzeJdCorpusIndex(index: JdCorpusIndex, settings: Partial<JdInsightsFilter> = {}) {
  if (index instanceof PreparedJdCorpusIndex) {
    return index.analyze(settings);
  }
  throw new TypeError('Invalid JdCorpusIndex');
}

export function analyzeJdCorpus(items: readonly CareerJdCorpusItem[], settings: Partial<JdInsightsFilter> = {}) {
  return new PreparedJdCorpusIndex(items).analyze(settings);
}

export type JdInsightsReport = ReturnType<typeof analyzeJdCorpus>;
export type JdInsightsClause = Clause;
export const DEFAULT_DRILLDOWN_POSTING_LIMIT = 20;
export const DEFAULT_DRILLDOWN_QUOTES_PER_POSTING = 5;
const MAX_VIEW_CUSTOM_HITS_PER_POSTING = 8;
const MAX_VIEW_QUOTE_CHARS = 300;
const clipViewQuote = (text: string) =>
  text.length <= MAX_VIEW_QUOTE_CHARS ? text : `${text.slice(0, MAX_VIEW_QUOTE_CHARS - 1).trimEnd()}…`;

export type JdInsightsViewPosting = Pick<
  JdInsightsPosting,
  | 'id'
  | 'source'
  | 'taskId'
  | 'conversationId'
  | 'taskCount'
  | 'title'
  | 'company'
  | 'location'
  | 'salaryRaw'
  | 'jdOrigin'
  | 'disposition'
  | 'contacted'
  | 'matchedRoles'
  | 'requirements'
  | 'customHits'
> & {
  hasJd: boolean;
  jdLength: number;
};
export type JdInsightsViewReport = Omit<JdInsightsReport, 'matchedPostings'> & {
  matchedPostings: JdInsightsViewPosting[];
};

function boundViewCustomHits(hits: readonly CustomHit[]): CustomHit[] {
  if (hits.length === 0) return [];
  const picked: CustomHit[] = [];
  const seenIdx = new Set<number>();
  const seenKeywords = new Set<string>();
  for (let i = 0; i < hits.length && picked.length < MAX_VIEW_CUSTOM_HITS_PER_POSTING; i += 1) {
    const hit = hits[i]!;
    if (!seenKeywords.has(hit.keyword)) {
      seenKeywords.add(hit.keyword);
      seenIdx.add(i);
      picked.push({ keyword: hit.keyword, source: hit.source, quote: clipViewQuote(hit.quote) });
    }
  }
  for (let i = 0; i < hits.length && picked.length < MAX_VIEW_CUSTOM_HITS_PER_POSTING; i += 1) {
    if (seenIdx.has(i)) continue;
    const hit = hits[i]!;
    picked.push({ keyword: hit.keyword, source: hit.source, quote: clipViewQuote(hit.quote) });
  }
  return picked;
}

const clipViewQuoteObj = (quote: Quote): Quote => ({ ...quote, text: clipViewQuote(quote.text) });
const clipViewRequirement = (requirement: RankedRequirement): RankedRequirement => ({
  ...requirement,
  sampleQuotes: requirement.sampleQuotes.map(clipViewQuoteObj),
});

export function toJdInsightsViewReport(report: JdInsightsReport): JdInsightsViewReport {
  return {
    matchedPostings: report.matchedPostings.map(posting => {
      const trimmedLen = posting.jdText.trim().length;
      return {
        id: posting.id,
        source: posting.source,
        taskId: posting.taskId,
        conversationId: posting.conversationId,
        taskCount: posting.taskCount,
        title: posting.title,
        company: posting.company,
        location: posting.location,
        salaryRaw: posting.salaryRaw,
        jdOrigin: posting.jdOrigin,
        disposition: posting.disposition,
        contacted: posting.contacted,
        matchedRoles: posting.matchedRoles,
        requirements: posting.requirements,
        customHits: boundViewCustomHits(posting.customHits),
        hasJd: trimmedLen > 0,
        jdLength: trimmedLen,
      };
    }),
    analyzedJdCount: report.analyzedJdCount,
    analyzedCompanyCount: report.analyzedCompanyCount,
    salary: report.salary,
    leaderboard: report.leaderboard.map(clipViewRequirement),
    categories: report.categories.map(category => ({
      ...category,
      items: category.items.map(clipViewRequirement),
      sampleClauses: category.sampleClauses.map(clipViewQuoteObj),
    })),
    roleBoard: report.roleBoard.map(role => ({
      ...role,
      topRequirements: role.topRequirements.map(clipViewRequirement),
    })),
    companyBoard: report.companyBoard,
    pairBoard: report.pairBoard,
    commonalityTiers: {
      core: report.commonalityTiers.core.map(clipViewRequirement),
      high: report.commonalityTiers.high.map(clipViewRequirement),
      niche: report.commonalityTiers.niche.map(clipViewRequirement),
    },
  };
}

export type DrilldownQuotesRequest = {
  postingIds: readonly string[];
  requirementIds: readonly string[];
  priority?: JdPriority;
  postingOffset?: number;
  postingLimit?: number;
  quoteOffset?: number;
  quotesPerPostingLimit?: number;
};

export type DrilldownPostingQuoteMeta = {
  totalCount: number;
  offset: number;
  shownCount: number;
  hasMore: boolean;
};

export type DrilldownQuotesResult = {
  totalPostingCount: number;
  postingOffset: number;
  postingLimit: number;
  hasMorePostings: boolean;
  postingIds: string[];
  quotesByPostingId: Record<string, JdInsightsClause[]>;
  quoteMetaByPostingId: Record<string, DrilldownPostingQuoteMeta>;
};

export function extractDrilldownQuotes(
  report: JdInsightsReport,
  request: DrilldownQuotesRequest,
): DrilldownQuotesResult {
  const postingSet = new Set(request.postingIds);
  const requirementSet = new Set(request.requirementIds);
  const postingOffset = Math.max(0, Math.floor(request.postingOffset ?? 0));
  const postingLimit = Math.max(1, Math.min(Math.floor(request.postingLimit ?? DEFAULT_DRILLDOWN_POSTING_LIMIT), 100));
  const quoteOffset = Math.max(0, Math.floor(request.quoteOffset ?? 0));
  const quotesPerPostingLimit = Math.max(1, Math.min(Math.floor(request.quotesPerPostingLimit ?? DEFAULT_DRILLDOWN_QUOTES_PER_POSTING), 100));

  const matchingPostings = report.matchedPostings.filter(posting => postingSet.has(posting.id));
  const pagePostings = matchingPostings.slice(postingOffset, postingOffset + postingLimit);
  const quotesByPostingId: Record<string, JdInsightsClause[]> = {};
  const quoteMetaByPostingId: Record<string, DrilldownPostingQuoteMeta> = {};

  for (const posting of pagePostings) {
    const matchedClauses = posting.clauses.filter(clause =>
      clause.requirementIds.some(id => requirementSet.has(id))
      && (!request.priority || clause.priority === request.priority));
    const slice = matchedClauses.slice(quoteOffset, quoteOffset + quotesPerPostingLimit);
    if (slice.length > 0) quotesByPostingId[posting.id] = slice;
    const shownCount = Math.min(matchedClauses.length, quoteOffset + slice.length);
    quoteMetaByPostingId[posting.id] = {
      totalCount: matchedClauses.length,
      offset: quoteOffset,
      shownCount,
      hasMore: shownCount < matchedClauses.length,
    };
  }

  return {
    totalPostingCount: matchingPostings.length,
    postingOffset,
    postingLimit,
    hasMorePostings: postingOffset + pagePostings.length < matchingPostings.length,
    postingIds: pagePostings.map(posting => posting.id),
    quotesByPostingId,
    quoteMetaByPostingId,
  };
}

const exportRequirement = ({ sampleQuotes: _sampleQuotes, postingIds: _postingIds, ...summary }: RankedRequirement) => summary;

export function buildJdInsightsExportJson(
  report: JdInsightsReport | JdInsightsViewReport,
  filter: JdInsightsFilter,
  corpusStats?: CareerJdCorpusStats,
) {
  const { analyzedJdCount, analyzedCompanyCount, salary, leaderboard, categories, roleBoard, companyBoard, pairBoard, commonalityTiers } = report;
  const normalizedKeywords = normalizeCustomKeywords(filter.customKeywords);
  return {
    filter: {
      role: filter.role,
      matchScope: filter.matchScope,
      customKeywordCount: normalizedKeywords.length,
      customOperator: filter.customOperator,
      source: filter.source,
      disposition: filter.disposition,
      hasCityFilter: normalized(filter.city).length > 0,
      categoryFilter: filter.categoryFilter,
      priorityFilter: filter.priorityFilter,
      rankBy: filter.rankBy,
    },
    corpusStats: corpusStats ?? null,
    sectionScopes: {
      leaderboard: 'matched_postings_with_category_and_priority_filters',
      pairBoard: 'matched_postings_with_priority_and_category_involvement_filters',
      commonalityTiers: 'matched_postings_with_category_and_priority_filters',
      categories: 'matched_postings_all_categories_and_priorities',
      roleBoard: 'all_roles_under_non_role_filters_all_priorities',
    },
    matchedPostingCount: report.matchedPostings.length,
    companyCount: companyBoard.length,
    analyzedJdCount,
    analyzedCompanyCount,
    salary,
    leaderboard: leaderboard.map(exportRequirement),
    categories: categories.map(({ sampleClauses: _sampleClauses, items, ...category }) => ({
      ...category,
      items: items.map(exportRequirement),
    })),
    roleBoard: roleBoard.map(({ topRequirements, ...role }) => ({
      ...role,
      topRequirements: topRequirements.map(exportRequirement),
    })),
    companyDistribution: companyBoard.map((group, index) => ({
      rank: index + 1,
      postingCount: group.postingCount,
    })),
    pairBoard: pairBoard.map(({ postingIds: _postingIds, ...pair }) => pair),
    commonalityTiers: {
      core: commonalityTiers.core.map(exportRequirement),
      high: commonalityTiers.high.map(exportRequirement),
      niche: commonalityTiers.niche.map(exportRequirement),
    },
    matchedPostings: report.matchedPostings.map(({ source, jdOrigin, requirements, matchedRoles }) =>
      ({ source, jdOrigin, requirements, matchedRoles })),
  };
}

export function formatJdInsightsMarkdown(
  report: JdInsightsReport | JdInsightsViewReport,
  filter: JdInsightsFilter,
  corpusStats?: CareerJdCorpusStats,
) {
  const role = ROLE_PRESETS.find(preset => preset.id === filter.role)?.label ?? filter.role;
  const sourceLabel = filter.source === 'crawl_task' ? '任务采集' : filter.source === 'boss_inbox' ? '已交换简历会话' : '全部来源';
  const categoryLabel = filter.categoryFilter === 'all'
    ? '全部分类'
    : (REQUIREMENT_CATEGORIES.find(item => item.id === filter.categoryFilter)?.label ?? filter.categoryFilter);
  const priorityLabel = filter.priorityFilter === 'required'
    ? '仅必备'
    : filter.priorityFilter === 'responsibility'
      ? '仅职责'
      : filter.priorityFilter === 'preferred'
        ? '仅加分'
        : '全部优先级';
  const cell = (text: string) => text.replace(/\|/g, '\\|').replace(/[\r\n]+/g, ' ');
  const scopeLines = corpusStats ? [
    corpusStats.truncated
      ? `语料加载范围（${sourceLabel}）：共 ${corpusStats.totalUniquePostings} 条去重岗位，已按上限截断，仅加载最近 ${corpusStats.returnedPostings} 条（采集任务 ${corpusStats.crawlTaskCount} 个）。`
      : `语料加载范围（${sourceLabel}）：共 ${corpusStats.totalUniquePostings} 条去重岗位，已加载全部 ${corpusStats.returnedPostings} 条（采集任务 ${corpusStats.crawlTaskCount} 个）。`,
  ] : [];
  return [
    '# JD 要求分类与看榜', '',
    ...scopeLines,
    `当前筛选统计样本：赛道 ${role} · 来源 ${sourceLabel} · 命中岗位 ${report.matchedPostings.length} · 有 JD 的岗位 ${report.analyzedJdCount} · 有 JD 的公司 ${report.analyzedCompanyCount}`,
    `区块口径：高频共性榜应用当前赛道（${role}）、分类（${categoryLabel}）与优先级（${priorityLabel}）筛选；高频技能组合榜应用当前赛道与优先级筛选（选定分类时仅保留包含该分类要求的组合）；JD 要求分类汇总展示当前命中样本下的全部分类与优先级明细；岗位赛道对比榜横向对比全部赛道（不受当前赛道与优先级筛选限制）。`,
    '', '## 高频共性榜', '', '| 要求 | 岗位覆盖 | 公司 | 必备 | 职责 | 加分 |', '| --- | ---: | ---: | ---: | ---: | ---: |',
    ...report.leaderboard.map(item => `| ${cell(item.label)} | ${item.postingCount}（${item.postingRate}%） | ${item.companyCount} | ${item.requiredCount} | ${item.responsibilityCount} | ${item.preferredCount} |`),
    '', '## JD 要求分类汇总',
    ...report.categories.flatMap(category => ['', `### ${category.label}（${category.coverageRate}% · ${category.postingCount} 岗 · ${category.companyCount} 家公司）`,
      ...category.items.map(item => `- ${cell(item.label)}：${item.postingCount} 岗（${item.postingRate}%）· 必备 ${item.requiredCount} · 职责 ${item.responsibilityCount} · 加分 ${item.preferredCount}`)]),
    '', '## 高频技能组合榜', ...report.pairBoard.map(pair => `- ${pair.label} · ${pair.postingCount} 岗位 · ${pair.companyCount} 公司`),
    '', '## 岗位赛道对比榜', ...report.roleBoard.map(entry => `- ${entry.label} · ${entry.postingCount} 岗位 · ${entry.topRequirements.map(item => item.label).join('、')}`),
    '',
  ].join('\n');
}
