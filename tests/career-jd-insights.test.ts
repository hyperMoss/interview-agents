import { describe, expect, it } from 'vitest';
import {
  analyzeJdCorpus, analyzeJdCorpusIndex, buildJdInsightsExportJson, classifyJdRoles,
  createJdCorpusIndex, DEFAULT_JD_INSIGHTS_FILTER, extractDrilldownQuotes,
  formatJdInsightsMarkdown, MAX_CUSTOM_HITS_PER_KEYWORD, normalizeCustomKeywords,
  parseJdClauses, REQUIREMENT_TAXONOMY, toJdInsightsViewReport, type JdInsightsFilter,
} from '../packages/career/src/jd-insights';
import { jdItem } from './fixtures/career-jd-insights';

describe('JD classification', () => {
  it.each([
    ['AI FDE 前线部署工程师', ['fde', 'ai']],
    ['Forward-Deployed Engineer', ['fde']],
    ['AI 全栈工程师', ['ai', 'fullstack']],
    ['Backend Developer', ['backend']],
    ['前端架构师', ['frontend']],
    ['React 开发工程师', ['frontend']],
    ['Solutions Architect', ['fde']],
  ])('classifies %s from its title', (title, roles) => {
    expect(classifyJdRoles({ title, jdText: '' }, 'smart').matchedRoles).toEqual(['all', ...roles]);
  });

  it('handles smart responsibility signals and strips cross-team collaboration', () => {
    const noisy = { title: '产品工程', jdText: '配合前端联调；对接后端接口；与算法团队沟通；可使用 AI 提效' };
    expect(classifyJdRoles(noisy, 'smart').matchedRoles).toEqual(['all']);
    expect(classifyJdRoles(noisy, 'title_only').matchedRoles).toEqual(['all']);
    expect(classifyJdRoles(noisy, 'title_and_jd').matchedRoles).toEqual(['all', 'ai', 'backend', 'frontend']);
    expect(classifyJdRoles({ title: '工程师', jdText: '负责研发大模型应用。' }, 'smart').roleMatchSources.ai).toEqual(['jd']);
    expect(classifyJdRoles({ title: '工程师', jdText: '了解 RAG 和 MCP' }, 'smart').matchedRoles).toContain('ai');
    expect(classifyJdRoles({ title: '前端工程师', jdText: '负责前端页面交互开发；了解 Go 或分布式加分' }, 'smart').matchedRoles).toEqual(['all', 'frontend']);
    expect(classifyJdRoles({ title: '工程师', jdText: '负责后端接口服务研发，熟悉高并发设计。' }, 'smart').matchedRoles).toEqual(['all', 'backend']);
    expect(classifyJdRoles({ title: '后端工程师', jdText: '负责业务开发，与前端工程师协作' }, 'smart').matchedRoles).toEqual(['all', 'backend']);
    expect(classifyJdRoles({ title: '前端工程师', jdText: '负责界面开发，跟后端研发同事对接接口' }, 'smart').matchedRoles).toEqual(['all', 'frontend']);
    expect(classifyJdRoles({ title: '产品工程师', jdText: '配合前端工程师完成需求开发。' }, 'smart').matchedRoles).toEqual(['all']);
    expect(classifyJdRoles({ title: '产品工程师', jdText: '与前端工程师、后端研发同事联合开发业务功能。' }, 'smart').matchedRoles).toEqual(['all']);
    expect(classifyJdRoles({ title: '产品工程师', jdText: '与前端开发、后端研发完成需求开发。' }, 'smart').matchedRoles).toEqual(['all']);
    expect(classifyJdRoles({ title: '研发工程师', jdText: '负责协调前端同事完成联调' }, 'smart').matchedRoles).toEqual(['all']);
    expect(classifyJdRoles({ title: '研发工程师', jdText: '负责拉通前后端、测试团队推进需求' }, 'smart').matchedRoles).toEqual(['all']);
    expect(classifyJdRoles({ title: '研发工程师', jdText: '负责协调 UI、前端和后端团队开展联调' }, 'smart').matchedRoles).toEqual(['all']);
    expect(classifyJdRoles({ title: '研发工程师', jdText: '负责协调前端、UI 和后端团队开展联调' }, 'smart').matchedRoles).toEqual(['all']);
    expect(classifyJdRoles({ title: '前端架构师', jdText: '负责推动前端架构升级与组件库建设' }, 'smart').matchedRoles).toContain('frontend');
    expect(classifyJdRoles({ title: '工程师', jdText: '负责核心开发，和产品一起优化前端性能' }, 'smart').matchedRoles).toEqual(['all', 'frontend']);
    expect(classifyJdRoles({ title: '工程师', jdText: '负责前端和后端接口开发' }, 'smart').matchedRoles).toEqual(['all', 'backend', 'frontend']);
    expect(classifyJdRoles({ title: '数据分析师', jdText: 'Develop reports and collaborate with frontend engineers' }, 'smart').matchedRoles).toEqual(['all']);
    expect(classifyJdRoles({ title: 'Data Analyst', jdText: 'Build dashboards and work closely with UI, frontend, and backend teams' }, 'smart').matchedRoles).toEqual(['all']);
    expect(classifyJdRoles({ title: 'Engineer', jdText: 'Develop frontend apps and collaborate with backend engineers' }, 'smart').matchedRoles).toEqual(['all', 'frontend']);
    expect(classifyJdRoles({ title: 'Engineer', jdText: 'Build and work with frontend frameworks and backend services' }, 'smart').matchedRoles).toEqual(['all', 'backend', 'frontend']);
    expect(classifyJdRoles({ title: 'Engineer', jdText: 'Build and collaborate with product managers to develop frontend features' }, 'smart').matchedRoles).toEqual(['all', 'frontend']);
    expect(classifyJdRoles({ title: 'Data Analyst', jdText: 'Develop reports and collaborate with senior frontend engineers' }, 'smart').matchedRoles).toEqual(['all']);
    expect(classifyJdRoles({ title: 'Data Analyst', jdText: 'Build dashboards and collaborate with a frontend engineer' }, 'smart').matchedRoles).toEqual(['all']);
    expect(classifyJdRoles({ title: 'Data Analyst', jdText: 'Build dashboards and collaborate with product managers and our backend engineers' }, 'smart').matchedRoles).toEqual(['all']);
    expect(classifyJdRoles({ title: 'Data Analyst', jdText: 'Build dashboards and work closely with a senior UI designer, our frontend leads, and external back-end engineers' }, 'smart').matchedRoles).toEqual(['all']);
    expect(classifyJdRoles({ title: 'Engineer', jdText: 'Develop frontend apps and collaborate with our senior backend engineers' }, 'smart').matchedRoles).toEqual(['all', 'frontend']);
    expect(classifyJdRoles({ title: 'Engineer', jdText: 'Build and work with frontend frameworks and our backend services' }, 'smart').matchedRoles).toEqual(['all', 'backend', 'frontend']);
    expect(classifyJdRoles({ title: 'Reporting Specialist', jdText: 'Build dashboards and work with our internal frontend engineers' }, 'smart').matchedRoles).toEqual(['all']);
    expect(classifyJdRoles({ title: 'Reporting Specialist', jdText: 'Build dashboards and work with our senior internal frontend engineers' }, 'smart').matchedRoles).toEqual(['all']);
    expect(classifyJdRoles({ title: 'Engineer', jdText: 'Build and work with our internal frontend frameworks' }, 'smart').matchedRoles).toEqual(['all', 'frontend']);
  });

  it('normalizes custom terms, returns original quotes and applies OR, AND and scope', () => {
    const items = [jdItem('a', 'ＡＩ 平台工程师', '需要 Python 经验'), jdItem('b', 'Python 工程师', 'email good asset')];
    expect(normalizeCustomKeywords([' ＡＩ ', 'ai', '', 'x'.repeat(41), ...Array.from({ length: 9 }, (_, i) => String(i))])).toHaveLength(8);
    const report = analyzeJdCorpus(items, { customKeywords: ['AI', 'Python'] });
    expect(report.matchedPostings.map(item => item.id)).toEqual(['a', 'b']);
    expect(report.matchedPostings[0]?.customHits).toContainEqual({ keyword: 'AI', source: 'title', quote: 'ＡＩ 平台工程师' });
    expect(analyzeJdCorpus(items, { customKeywords: ['AI', 'Python'], customOperator: 'and' }).matchedPostings.map(item => item.id)).toEqual(['a']);
    expect(analyzeJdCorpus(items, { customKeywords: ['AI', 'Python'], customOperator: 'and', matchScope: 'title_only' }).matchedPostings).toEqual([]);
    expect(analyzeJdCorpus(items, { customKeywords: ['Go'] }).matchedPostings).toEqual([]);
  });

  it('guards ASCII taxonomy boundaries and preserves section and inline priority', () => {
    const noise = jdItem('a', '工程师', 'good email drag epoch asset go-to-market on-the-go go-live pgpool JavaScript CSS ES');
    expect(analyzeJdCorpus([noise]).leaderboard.map(row => row.label).sort()).toEqual(['CSS', 'JavaScript']);
    expect(analyzeJdCorpus([jdItem('b', '工程师', '熟悉 Java17、C++17 与 C#12')]).leaderboard.map(row => row.label).sort()).toEqual(['C#', 'C++', 'Java']);
    expect(REQUIREMENT_TAXONOMY.length).toBeGreaterThanOrEqual(95);
    expect(REQUIREMENT_TAXONOMY.length).toBeLessThanOrEqual(115);
    expect(parseJdClauses('Responsibilities: 1. 负责 React；(2) 维护服务\n任职要求：① 熟悉 React ② Go 优先\n加分项\n• 掌握 MCP')).toEqual([
      { text: '负责 React', priority: 'responsibility' },
      { text: '维护服务', priority: 'responsibility' },
      { text: '熟悉 React', priority: 'required' },
      { text: 'Go 优先', priority: 'preferred' },
      { text: '掌握 MCP', priority: 'preferred' },
    ]);
    const inlineSections = jdItem('inline', '后端工程师', '岗位职责：维护服务。任职要求：必须掌握 Java。加分项：熟悉 Go。');
    expect(parseJdClauses(inlineSections.jdText)).toEqual([
      { text: '维护服务', priority: 'responsibility' },
      { text: '必须掌握 Java', priority: 'required' },
      { text: '熟悉 Go', priority: 'preferred' },
    ]);
    const inlineReport = analyzeJdCorpus([inlineSections]);
    expect(inlineReport.leaderboard.find(row => row.label === 'Java')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(inlineReport.leaderboard.find(row => row.label === 'Go')).toMatchObject({ requiredCount: 0, preferredCount: 1 });
    expect(parseJdClauses('Requirements: 1. Build React apps. 2. Maintain Node.js and Next.js 1.5x pipelines.')).toEqual([
      { text: 'Build React apps', priority: 'required' },
      { text: 'Maintain Node.js and Next.js 1.5x pipelines.', priority: 'required' },
    ]);
    const dotHeading = jdItem('dot', '后端工程师', '岗位职责：维护服务.任职要求：掌握 Java。');
    expect(parseJdClauses(dotHeading.jdText)).toEqual([
      { text: '维护服务', priority: 'responsibility' },
      { text: '掌握 Java', priority: 'required' },
    ]);
    expect(analyzeJdCorpus([dotHeading]).leaderboard.find(row => row.label === 'Java')).toMatchObject({ requiredCount: 1, responsibilityCount: 0 });
    expect(parseJdClauses('任职要求：掌握 Python 3. 熟悉 Docker。')).toEqual([
      { text: '掌握 Python 3', priority: 'required' },
      { text: '熟悉 Docker', priority: 'required' },
    ]);
    expect(parseJdClauses('任职要求：1.熟悉 React 2.有 Redis 经验优先。')).toEqual([
      { text: '熟悉 React', priority: 'required' },
      { text: '有 Redis 经验优先', priority: 'preferred' },
    ]);
    const numberedReport = analyzeJdCorpus([jdItem('num', '后端工程师', '任职要求：1.熟悉 React 2.有 Redis 经验优先。')]);
    expect(numberedReport.leaderboard.find(row => row.label === 'React')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(numberedReport.leaderboard.find(row => row.label === 'Redis')).toMatchObject({ requiredCount: 0, preferredCount: 1 });
    expect(parseJdClauses('任职要求：1. 熟悉 React 2. 3 年 Redis 经验优先。')).toEqual([
      { text: '熟悉 React', priority: 'required' },
      { text: '3 年 Redis 经验优先', priority: 'preferred' },
    ]);
    const expCountReport = analyzeJdCorpus([jdItem('expnum', '后端工程师', '任职要求：1. 熟悉 React 2. 3 年 Redis 经验优先。')]);
    expect(expCountReport.leaderboard.find(row => row.label === 'React')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(expCountReport.leaderboard.find(row => row.label === 'Redis')).toMatchObject({ requiredCount: 0, preferredCount: 1 });
    expect(parseJdClauses('任职要求：1. 熟悉 Python 2.x 2. 熟悉 Redis。')).toEqual([
      { text: '熟悉 Python 2.x', priority: 'required' },
      { text: '熟悉 Redis', priority: 'required' },
    ]);
    expect(parseJdClauses('任职要求：1. 熟悉 Python 2.X 2. 熟悉 Redis。')).toEqual([
      { text: '熟悉 Python 2.X', priority: 'required' },
      { text: '熟悉 Redis', priority: 'required' },
    ]);
    expect(parseJdClauses('Requirements: 1.react development 2.redis experience preferred')).toEqual([
      { text: 'react development', priority: 'required' },
      { text: 'redis experience preferred', priority: 'preferred' },
    ]);
    const lowercaseNumberedReport = analyzeJdCorpus([jdItem('lowernum', '前端工程师', 'Requirements: 1.react development 2.redis experience preferred')]);
    expect(lowercaseNumberedReport.leaderboard.find(row => row.label === 'React')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(lowercaseNumberedReport.leaderboard.find(row => row.label === 'Redis')).toMatchObject({ requiredCount: 0, preferredCount: 1 });
    expect(parseJdClauses('任职要求：熟悉 Redis，理解缓存优先级与失效策略。')).toEqual([
      { text: '熟悉 Redis，理解缓存优先级与失效策略', priority: 'required' },
    ]);
    const priorityWordReport = analyzeJdCorpus([jdItem('cache', '后端工程师', '任职要求：熟悉 Redis，理解缓存优先级与失效策略。')]);
    expect(priorityWordReport.leaderboard.find(row => row.label === 'Redis')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
  });

  it('tracks per-clause priorities without dropping preferred items present in required clauses', () => {
    const dual = jdItem('dual', '前端工程师', '任职要求：熟悉 React。加分项：有 React SSR 实践经验。');
    const allReport = analyzeJdCorpus([dual]);
    expect(allReport.leaderboard.find(row => row.label === 'React')).toMatchObject({ postingCount: 1, requiredCount: 1, preferredCount: 1 });
    const preferredOnly = analyzeJdCorpus([dual], { priorityFilter: 'preferred' });
    const preferredReact = preferredOnly.leaderboard.find(row => row.label === 'React');
    expect(preferredReact).toMatchObject({ postingCount: 1, preferredCount: 1 });
    expect(preferredReact?.sampleQuotes.map(quote => quote.text)).toEqual(['有 React SSR 实践经验']);
    const requiredOnly = analyzeJdCorpus([dual], { priorityFilter: 'required' });
    expect(requiredOnly.leaderboard.find(row => row.label === 'React')?.sampleQuotes.map(quote => quote.text)).toEqual(['熟悉 React']);

    const mixedEn = jdItem('mixed-en', 'Backend Engineer', 'Python is required, Docker is preferred.');
    expect(parseJdClauses(mixedEn.jdText)).toEqual([
      { text: 'Python is required', priority: 'required' },
      { text: 'Docker is preferred.', priority: 'preferred' },
    ]);
    const mixedEnReport = analyzeJdCorpus([mixedEn]);
    expect(mixedEnReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(mixedEnReport.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 1 });
    expect(analyzeJdCorpus([mixedEn], { priorityFilter: 'required' }).leaderboard.map(row => row.label)).toEqual(['Python']);
    expect(analyzeJdCorpus([mixedEn], { priorityFilter: 'preferred' }).leaderboard.map(row => row.label)).toEqual(['Docker']);

    const mixedCases: [string, string[], string[]][] = [
      ['任职要求：熟悉 Python，有 Docker 经验优先。', ['Python'], ['Docker']],
      ['Python is required but Docker is preferred.', ['Python'], ['Docker']],
      ['Python required and Docker preferred.', ['Python'], ['Docker']],
      ['加分项：Docker 优先，但必须熟悉 Python。', ['Python'], ['Docker']],
      ['加分项：熟悉 Docker，但必须熟悉 Python。', ['Python'], ['Docker']],
      ['加分项：Docker 优先，但必须熟悉 Python, Go。', ['Go', 'Python'], ['Docker']],
      ['加分项：Docker, Kubernetes 优先，但必须熟悉 Python, Go。', ['Go', 'Python'], ['Docker', 'Kubernetes']],
      ['Preferred: Docker is a plus, but Python is required.', ['Python'], ['Docker']],
      ['Preferred: Docker is a plus, but must know Python and Go.', ['Go', 'Python'], ['Docker']],
      ['Preferred: Docker is a plus, but Python and Go are required.', ['Go', 'Python'], ['Docker']],
      ['Preferred: Python, Go and Rust are required.', ['Go', 'Python', 'Rust'], []],
      ['Docker is preferred, Python is required.', ['Python'], ['Docker']],
      ['Requirements: Python, Go required, Docker, Kubernetes preferred.', ['Go', 'Python'], ['Docker', 'Kubernetes']],
      ['Must know Python and TypeScript, Docker preferred.', ['Python', 'TypeScript'], ['Docker']],
      ['Must know Python, Docker and Kubernetes preferred.', ['Python'], ['Docker', 'Kubernetes']],
      ['Must know Python (Docker preferred)', ['Python'], ['Docker']],
      ['Python (preferred), Go required.', ['Go'], ['Python']],
      ['Python (strongly preferred), Go required.', ['Go'], ['Python']],
      ['Python (bonus / plus), Go required.', ['Go'], ['Python']],
      ['Python（加分项），Go 必须掌握。', ['Go'], ['Python']],
      ['Python (preferred) and Go and Rust are required.', ['Go', 'Rust'], ['Python']],
      ['Preferred: Docker (preferred) and Python and Go are required.', ['Go', 'Python'], ['Docker']],
      ['Preferred: Docker (preferred) and Python, Go and Rust are required.', ['Go', 'Python', 'Rust'], ['Docker']],
      ['Preferred: Familiar with Docker and Python and Go are required.', ['Go', 'Python'], ['Docker']],
      ['Preferred: Familiar with Docker, but Python, Go are required.', ['Go', 'Python'], ['Docker']],
      ['加分项：熟悉 Docker，但 Python, Go 必须掌握。', ['Go', 'Python'], ['Docker']],
      ['Must know Python (Docker preferred), Go (preferred), Rust required.', ['Python', 'Rust'], ['Docker', 'Go']],
      ['Must know Python, Docker, Kubernetes are preferred.', ['Python'], ['Docker', 'Kubernetes']],
      ['Must know Python and TypeScript, Docker and Kubernetes are preferred.', ['Python', 'TypeScript'], ['Docker', 'Kubernetes']],
      ['Python (required), Docker (preferred).', ['Python'], ['Docker']],
      ['Python (preferred), Go, Rust, and Java are required.', ['Go', 'Java', 'Rust'], ['Python']],
      ['Python (preferred), Go, Rust and Java are required.', ['Go', 'Java', 'Rust'], ['Python']],
      ['Preferred: Familiar with Docker, and Python, Go, and Rust are required.', ['Go', 'Python', 'Rust'], ['Docker']],
      ['Must know Python, TypeScript, and Go, but Docker is preferred.', ['Go', 'Python', 'TypeScript'], ['Docker']],
      ['Requirements: Python, Go required, Docker, Kubernetes, and Redis preferred.', ['Go', 'Python'], ['Docker', 'Kubernetes', 'Redis']],
      ['Requirements: Must know Python, Go, and Rust, Docker preferred.', ['Go', 'Python', 'Rust'], ['Docker']],
      ['Preferred: Familiar with Docker and Kubernetes, and Python, Go, and Rust are required.', ['Go', 'Python', 'Rust'], ['Docker', 'Kubernetes']],
      ['Preferred: Familiar with Docker, Kubernetes, and Redis, and Python, Go, and Rust are required.', ['Go', 'Python', 'Rust'], ['Docker', 'Kubernetes', 'Redis']],
      ['Requirements: Must know Python, Go, and Rust, and Docker and Kubernetes are preferred.', ['Go', 'Python', 'Rust'], ['Docker', 'Kubernetes']],
      ['Requirements: Must know Python, Docker, Kubernetes, and Redis are preferred.', ['Python'], ['Docker', 'Kubernetes', 'Redis']],
      ['Requirements: Must know Python and Go and Rust, but Docker is preferred.', ['Go', 'Python', 'Rust'], ['Docker']],
      ['Requirements: Must know Python and Go and Rust, Docker preferred.', ['Go', 'Python', 'Rust'], ['Docker']],
      ['Requirements: Must know Python and Go and Rust and Docker is preferred.', ['Go', 'Python', 'Rust'], ['Docker']],
      ['Preferred: Familiar with Docker and Kubernetes and Python and Go are required.', ['Go', 'Python'], ['Docker', 'Kubernetes']],
      ['Requirements: Python and Go, but Docker is preferred.', ['Go', 'Python'], ['Docker']],
      ['任职要求：Python 和 Go，但 Docker 优先。', ['Go', 'Python'], ['Docker']],
      ['Requirements: Docker is preferred, but Python and Go.', ['Go', 'Python'], ['Docker']],
      ['Requirements: Python and Go, while Docker is a plus.', ['Go', 'Python'], ['Docker']],
      ['Requirements: Python and Go, Docker is preferred.', ['Go', 'Python'], ['Docker']],
      ['Requirements: Python and Go, Docker is strongly preferred.', ['Go', 'Python'], ['Docker']],
      ['Requirements: Python and Go, Docker would be a plus.', ['Go', 'Python'], ['Docker']],
      ['Requirements: Python, Docker is strongly preferred.', ['Python'], ['Docker']],
      ['Requirements: Python, Docker would be a big plus.', ['Python'], ['Docker']],
      ['任职要求：Python 和 Go，Docker 优先。', ['Go', 'Python'], ['Docker']],
      ['任职要求：Python、Go, Docker 优先。', ['Go', 'Python'], ['Docker']],
      ['Requirements: Python and Go, Docker preferred.', ['Go', 'Python'], ['Docker']],
      ['Requirements: Python and Go, Docker and Kubernetes are preferred.', ['Go', 'Python'], ['Docker', 'Kubernetes']],
      ['Requirements: Python, Docker is a welcome bonus.', ['Python'], ['Docker']],
      ['Requirements: Docker, Kubernetes are a welcome bonus.', [], ['Docker', 'Kubernetes']],
      ['Requirements: Python and Go, Docker and Kubernetes are strong assets.', ['Go', 'Python'], ['Docker', 'Kubernetes']],
      ['任职要求：Python 和 Go，Docker 和 Kubernetes 均优先考虑。', ['Go', 'Python'], ['Docker', 'Kubernetes']],
      ['任职要求：Docker，Kubernetes 均优先考虑。', [], ['Docker', 'Kubernetes']],
    ];
    for (const [jdText, expectedReq, expectedPref] of mixedCases) {
      const entry = jdItem('mixed-case', 'Backend Engineer', jdText);
      expect(analyzeJdCorpus([entry], { priorityFilter: 'required' }).leaderboard.map(row => row.label).sort()).toEqual(expectedReq);
      expect(analyzeJdCorpus([entry], { priorityFilter: 'preferred' }).leaderboard.map(row => row.label).sort()).toEqual(expectedPref);
    }

    const sharedPref = jdItem('shared-pref', 'Backend Engineer', 'Requirements: Docker, Kubernetes preferred.');
    expect(analyzeJdCorpus([sharedPref], { priorityFilter: 'required' }).leaderboard).toEqual([]);
    expect(analyzeJdCorpus([sharedPref], { priorityFilter: 'preferred' }).leaderboard.map(row => row.label).sort()).toEqual(['Docker', 'Kubernetes']);
    const sharedAndPref = jdItem('shared-and-pref', 'Backend Engineer', 'Requirements: Python and Docker preferred.');
    expect(analyzeJdCorpus([sharedAndPref], { priorityFilter: 'required' }).leaderboard).toEqual([]);
    expect(analyzeJdCorpus([sharedAndPref], { priorityFilter: 'preferred' }).leaderboard.map(row => row.label).sort()).toEqual(['Docker', 'Python']);
    const sharedArePref = jdItem('shared-are-pref', 'Backend Engineer', 'Requirements: Docker, Kubernetes are preferred.');
    expect(analyzeJdCorpus([sharedArePref], { priorityFilter: 'required' }).leaderboard).toEqual([]);
    expect(analyzeJdCorpus([sharedArePref], { priorityFilter: 'preferred' }).leaderboard.map(row => row.label).sort()).toEqual(['Docker', 'Kubernetes']);
    const sharedOxfordPref = jdItem('shared-oxford-pref', 'Backend Engineer', 'Requirements: Docker, Kubernetes, and Redis are preferred.');
    expect(analyzeJdCorpus([sharedOxfordPref], { priorityFilter: 'required' }).leaderboard).toEqual([]);
    expect(analyzeJdCorpus([sharedOxfordPref], { priorityFilter: 'preferred' }).leaderboard.map(row => row.label).sort()).toEqual(['Docker', 'Kubernetes', 'Redis']);

    const prefPairPostings = [
      jdItem('pref-pair-1', 'Backend Engineer', 'Preferred: Python and Docker.'),
      jdItem('pref-pair-2', 'Backend Engineer', 'Preferred: Python and Docker.'),
    ];
    expect(analyzeJdCorpus(prefPairPostings, { priorityFilter: 'all' }).pairBoard).toMatchObject([
      { label: 'Docker + Python', postingCount: 2 },
    ]);
    expect(analyzeJdCorpus(prefPairPostings, { priorityFilter: 'preferred' }).pairBoard).toMatchObject([
      { label: 'Docker + Python', postingCount: 2 },
    ]);
    expect(analyzeJdCorpus(prefPairPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);

    const mixedCommaPairPostings = [
      jdItem('mixed-pair-1', 'Backend Engineer', 'Requirements: Python and Go, Docker is strongly preferred.'),
      jdItem('mixed-pair-2', 'Backend Engineer', 'Requirements: Python and Go, Docker is strongly preferred.'),
    ];
    expect(analyzeJdCorpus(mixedCommaPairPostings, { priorityFilter: 'required' }).pairBoard).toMatchObject([
      { label: 'Go + Python', postingCount: 2 },
    ]);
    expect(analyzeJdCorpus(mixedCommaPairPostings, { priorityFilter: 'preferred' }).pairBoard).toEqual([]);

    const sharedZhPreferredPairPostings = [
      jdItem('zh-shared-pair-1', 'Backend Engineer', '任职要求：Docker，Kubernetes 均优先考虑。'),
      jdItem('zh-shared-pair-2', 'Backend Engineer', '任职要求：Docker，Kubernetes 均优先考虑。'),
    ];
    expect(analyzeJdCorpus(sharedZhPreferredPairPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);
    expect(analyzeJdCorpus(sharedZhPreferredPairPostings, { priorityFilter: 'preferred' }).pairBoard).toMatchObject([
      { label: 'Docker + Kubernetes', postingCount: 2 },
    ]);

    const welcomeBonusPairPostings = [
      jdItem('welcome-bonus-pair-1', 'Backend Engineer', 'Requirements: Python, Docker is a welcome bonus.'),
      jdItem('welcome-bonus-pair-2', 'Backend Engineer', 'Requirements: Python, Docker is a welcome bonus.'),
    ];
    expect(analyzeJdCorpus(welcomeBonusPairPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);
    expect(analyzeJdCorpus(welcomeBonusPairPostings, { priorityFilter: 'preferred' }).pairBoard).toEqual([]);
    expect(analyzeJdCorpus(welcomeBonusPairPostings, { priorityFilter: 'all' }).pairBoard).toMatchObject([
      { label: 'Docker + Python', postingCount: 2 },
    ]);

    const negatedPreferredPostings = [
      jdItem('neg-pref-1', 'Backend Engineer', 'Requirements: Python, Docker is not preferred.'),
      jdItem('neg-pref-2', 'Backend Engineer', 'Requirements: Python, Docker is not preferred.'),
    ];
    const negatedPreferredReport = analyzeJdCorpus(negatedPreferredPostings);
    expect(negatedPreferredReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({
      requiredCount: 2,
      preferredCount: 0,
    });
    expect(negatedPreferredReport.leaderboard.find(row => row.label === 'Docker')).toBeUndefined();
    for (const level of ['all', 'required', 'preferred'] as const) {
      expect(analyzeJdCorpus(negatedPreferredPostings, { priorityFilter: level }).pairBoard).toEqual([]);
    }

    for (const emptyNegated of [
      'Requirements: Docker, Kubernetes are not preferred.',
      "Requirements: Docker, Kubernetes aren't preferred.",
    ]) {
      expect(analyzeJdCorpus([jdItem('neg-plural', 'Backend Engineer', emptyNegated)]).leaderboard).toEqual([]);
    }
    for (const pythonOnlyNegated of [
      'Requirements: Python is required and Docker is not preferred.',
      'Requirements: Python (Docker is not preferred).',
      '任职要求：熟悉 Python，Docker 不作为加分项。',
    ]) {
      const report = analyzeJdCorpus([jdItem('neg-single', 'Backend Engineer', pythonOnlyNegated)]);
      expect(report.leaderboard.find(row => row.label === 'Python')).toMatchObject({
        requiredCount: 1,
        preferredCount: 0,
      });
      expect(report.leaderboard.find(row => row.label === 'Docker')).toBeUndefined();
    }

    const addedAdvantagePostings = [
      jdItem('adv-pair-1', 'Backend Engineer', 'Requirements: Python, knowledge of Docker is an added advantage.'),
      jdItem('adv-pair-2', 'Backend Engineer', 'Requirements: Python, knowledge of Docker is an added advantage.'),
    ];
    const addedAdvantageReport = analyzeJdCorpus(addedAdvantagePostings);
    expect(addedAdvantageReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({
      requiredCount: 2,
      preferredCount: 0,
    });
    expect(addedAdvantageReport.leaderboard.find(row => row.label === 'Docker')).toMatchObject({
      requiredCount: 0,
      preferredCount: 2,
    });
    expect(analyzeJdCorpus(addedAdvantagePostings, { priorityFilter: 'all' }).pairBoard).toMatchObject([
      { label: 'Docker + Python', postingCount: 2 },
    ]);
    expect(analyzeJdCorpus(addedAdvantagePostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);
    expect(analyzeJdCorpus(addedAdvantagePostings, { priorityFilter: 'preferred' }).pairBoard).toEqual([]);

    const nonPreferredAssetReport = analyzeJdCorpus([
      jdItem('resp-asset', 'Frontend Engineer', 'Responsibilities: Build static assets with React and take advantage of TypeScript.'),
    ]);
    expect(nonPreferredAssetReport.leaderboard.find(row => row.label === 'React')).toMatchObject({
      responsibilityCount: 1,
      requiredCount: 0,
      preferredCount: 0,
    });
    expect(nonPreferredAssetReport.leaderboard.find(row => row.label === 'TypeScript')).toMatchObject({
      responsibilityCount: 1,
      requiredCount: 0,
      preferredCount: 0,
    });

    const staticAssetVerbPostings = [
      jdItem('static-asset-1', 'Frontend Engineer', 'Responsibilities: React and Vue are used to build static assets.'),
      jdItem('static-asset-2', 'Frontend Engineer', 'Responsibilities: React and Vue are used to build static assets.'),
    ];
    const staticAssetVerbReport = analyzeJdCorpus(staticAssetVerbPostings);
    expect(staticAssetVerbReport.leaderboard.find(row => row.label === 'React')).toMatchObject({
      responsibilityCount: 2,
      requiredCount: 0,
      preferredCount: 0,
    });
    expect(staticAssetVerbReport.leaderboard.find(row => row.label === 'Vue')).toMatchObject({
      responsibilityCount: 2,
      requiredCount: 0,
      preferredCount: 0,
    });
    expect(analyzeJdCorpus(staticAssetVerbPostings, { priorityFilter: 'preferred' }).pairBoard).toEqual([]);
    expect(analyzeJdCorpus(staticAssetVerbPostings, { priorityFilter: 'responsibility' }).pairBoard).toMatchObject([
      { label: 'React + Vue', postingCount: 2 },
    ]);
    const staticAssetNegatedVerb = analyzeJdCorpus([
      jdItem('static-asset-neg', 'Frontend Engineer', 'Responsibilities: React is not used to serve static assets.'),
    ]);
    expect(staticAssetNegatedVerb.leaderboard.find(row => row.label === 'React')).toMatchObject({
      responsibilityCount: 1,
      requiredCount: 0,
      preferredCount: 0,
    });

    const pluralNegatedAfterAdvPostings = [
      jdItem('adv-then-neg-1', 'Backend Engineer', 'Requirements: SQL is mandatory, Python is an advantage, Docker and Kubernetes are not preferred.'),
      jdItem('adv-then-neg-2', 'Backend Engineer', 'Requirements: SQL is mandatory, Python is an advantage, Docker and Kubernetes are not preferred.'),
    ];
    const pluralNegatedAfterAdvReport = analyzeJdCorpus(pluralNegatedAfterAdvPostings);
    expect(pluralNegatedAfterAdvReport.leaderboard.find(row => row.label === 'SQL')).toMatchObject({
      requiredCount: 2,
      preferredCount: 0,
    });
    expect(pluralNegatedAfterAdvReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({
      requiredCount: 0,
      preferredCount: 2,
    });
    expect(pluralNegatedAfterAdvReport.leaderboard.find(row => row.label === 'Docker')).toBeUndefined();
    expect(pluralNegatedAfterAdvReport.leaderboard.find(row => row.label === 'Kubernetes')).toBeUndefined();
    expect(analyzeJdCorpus(pluralNegatedAfterAdvPostings, { priorityFilter: 'all' }).pairBoard).toMatchObject([
      { label: 'Python + SQL', postingCount: 2 },
    ]);
    expect(analyzeJdCorpus(pluralNegatedAfterAdvPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);
    expect(analyzeJdCorpus(pluralNegatedAfterAdvPostings, { priorityFilter: 'preferred' }).pairBoard).toEqual([]);

    const commaNegatedAfterAdv = analyzeJdCorpus([
      jdItem('adv-then-comma-neg', 'Backend Engineer', 'Requirements: SQL is mandatory, Python is an advantage, Docker, Kubernetes are not preferred.'),
    ]);
    expect(commaNegatedAfterAdv.leaderboard.find(row => row.label === 'SQL')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(commaNegatedAfterAdv.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 0, preferredCount: 1 });
    expect(commaNegatedAfterAdv.leaderboard.find(row => row.label === 'Docker')).toBeUndefined();
    expect(commaNegatedAfterAdv.leaderboard.find(row => row.label === 'Kubernetes')).toBeUndefined();

    const sharedSubjectContrastJd = 'Requirements: Python is required and Docker is not required but preferred.';
    const sharedSubjectContrastPostings = [
      jdItem('shared-subj-1', 'Backend Engineer', sharedSubjectContrastJd),
      jdItem('shared-subj-2', 'Backend Engineer', sharedSubjectContrastJd),
    ];
    const sharedSubjectContrastReport = analyzeJdCorpus(sharedSubjectContrastPostings);
    expect(sharedSubjectContrastReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({
      requiredCount: 2,
      preferredCount: 0,
    });
    expect(sharedSubjectContrastReport.leaderboard.find(row => row.label === 'Docker')).toMatchObject({
      requiredCount: 0,
      preferredCount: 2,
    });
    expect(analyzeJdCorpus(sharedSubjectContrastPostings, { priorityFilter: 'all' }).pairBoard).toMatchObject([
      { label: 'Docker + Python', postingCount: 2 },
    ]);
    expect(analyzeJdCorpus(sharedSubjectContrastPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);
    expect(analyzeJdCorpus(sharedSubjectContrastPostings, { priorityFilter: 'preferred' }).pairBoard).toEqual([]);
    for (const quote of sharedSubjectContrastReport.leaderboard.find(row => row.label === 'Docker')?.sampleQuotes ?? []) {
      expect(sharedSubjectContrastJd.includes(quote.text)).toBe(true);
    }
    const sharedSubjectDrilldown = extractDrilldownQuotes(sharedSubjectContrastReport, {
      postingIds: ['shared-subj-1'],
      requirementIds: ['Docker'],
    });
    for (const quote of sharedSubjectDrilldown.quotesByPostingId['shared-subj-1'] ?? []) {
      expect(sharedSubjectContrastJd.includes(quote.text)).toBe(true);
    }

    const commaSharedContrast = analyzeJdCorpus([
      jdItem('comma-shared-contrast', 'Backend Engineer', 'Requirements: Python, Docker is not required but preferred.'),
    ]);
    expect(commaSharedContrast.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(commaSharedContrast.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 1 });

    const pluralSharedContrast = analyzeJdCorpus([
      jdItem('plural-shared-contrast', 'Backend Engineer', 'Requirements: Docker and Kubernetes are not required, but preferred.'),
    ]);
    expect(pluralSharedContrast.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 1 });
    expect(pluralSharedContrast.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, preferredCount: 1 });

    const zhSharedContrast = analyzeJdCorpus([
      jdItem('zh-shared-contrast', 'Backend Engineer', '任职要求：熟悉 Python，Docker 非必须但优先。'),
    ]);
    expect(zhSharedContrast.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(zhSharedContrast.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 1 });

    const diffSubjectContrast = analyzeJdCorpus([
      jdItem('diff-subj-contrast', 'Backend Engineer', 'Requirements: Docker is not required, but Kubernetes is preferred.'),
    ]);
    expect(diffSubjectContrast.leaderboard.find(row => row.label === 'Docker')).toBeUndefined();
    expect(diffSubjectContrast.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, preferredCount: 1 });

    expect(analyzeJdCorpus([
      jdItem('double-neg-contrast', 'Backend Engineer', 'Requirements: Docker is not required but not preferred.'),
    ]).leaderboard).toEqual([]);

    const benefitAssetsPostings = [
      jdItem('assets-use-1', 'Frontend Engineer', 'Responsibilities: React and Vue are assets used to build static assets.'),
      jdItem('assets-use-2', 'Frontend Engineer', 'Responsibilities: React and Vue are assets used to build static assets.'),
    ];
    const benefitAssetsReport = analyzeJdCorpus(benefitAssetsPostings);
    expect(benefitAssetsReport.leaderboard.find(row => row.label === 'React')).toMatchObject({
      responsibilityCount: 2,
      requiredCount: 0,
      preferredCount: 0,
    });
    expect(benefitAssetsReport.leaderboard.find(row => row.label === 'Vue')).toMatchObject({
      responsibilityCount: 2,
      requiredCount: 0,
      preferredCount: 0,
    });
    expect(analyzeJdCorpus(benefitAssetsPostings, { priorityFilter: 'preferred' }).pairBoard).toEqual([]);
    expect(analyzeJdCorpus(benefitAssetsPostings, { priorityFilter: 'responsibility' }).pairBoard).toMatchObject([
      { label: 'React + Vue', postingCount: 2 },
    ]);

    const positiveTeamAsset = analyzeJdCorpus([
      jdItem('asset-team', 'Backend Engineer', 'Requirements: Docker is an asset to our team.'),
    ]);
    expect(positiveTeamAsset.leaderboard.find(row => row.label === 'Docker')).toMatchObject({
      requiredCount: 0,
      preferredCount: 1,
    });

    const shortAdvantageContrast = analyzeJdCorpus([
      jdItem('short-adv-only', 'Backend Engineer', 'Requirements: Docker is not required but an advantage.'),
    ]);
    expect(shortAdvantageContrast.leaderboard.find(row => row.label === 'Docker')).toMatchObject({
      requiredCount: 0,
      preferredCount: 1,
    });
    const reqAndShortAdv = analyzeJdCorpus([
      jdItem('req-and-short-adv', 'Backend Engineer', 'Requirements: Python is required and Docker is not required but an advantage.'),
    ]);
    expect(reqAndShortAdv.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(reqAndShortAdv.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 1 });
    const pluralShortAssets = analyzeJdCorpus([
      jdItem('plural-short-assets', 'Backend Engineer', 'Requirements: Docker and Kubernetes are not required, but strong assets.'),
    ]);
    expect(pluralShortAssets.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 1 });
    expect(pluralShortAssets.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, preferredCount: 1 });
    const diffShortAdv = analyzeJdCorpus([
      jdItem('diff-short-adv', 'Backend Engineer', 'Requirements: Docker is not required, but Kubernetes is an advantage.'),
    ]);
    expect(diffShortAdv.leaderboard.find(row => row.label === 'Docker')).toBeUndefined();
    expect(diffShortAdv.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, preferredCount: 1 });

    const optionalPostings = [
      jdItem('opt-1', 'Backend Engineer', 'Requirements: Python is essential and Docker is optional.'),
      jdItem('opt-2', 'Backend Engineer', 'Requirements: Python is essential and Docker is optional.'),
    ];
    const optionalReqView = analyzeJdCorpus(optionalPostings, { priorityFilter: 'required' });
    expect(optionalReqView.leaderboard.map(row => row.label)).toEqual(['Python']);
    expect(optionalReqView.leaderboard[0]).toMatchObject({ postingCount: 2, postingRate: 100, requiredCount: 2 });
    expect(optionalReqView.pairBoard).toEqual([]);
    const optionalPrefView = analyzeJdCorpus(optionalPostings, { priorityFilter: 'preferred' });
    expect(optionalPrefView.leaderboard.map(row => row.label)).toEqual(['Docker']);
    expect(optionalPrefView.pairBoard).toEqual([]);

    const notAReqPostings = [
      jdItem('not-a-req-1', 'Backend Engineer', 'Requirements: Python is essential and Docker is not a requirement.'),
      jdItem('not-a-req-2', 'Backend Engineer', 'Requirements: Python is essential and Docker is not a requirement.'),
    ];
    const notAReqReport = analyzeJdCorpus(notAReqPostings);
    expect(notAReqReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(notAReqReport.leaderboard.find(row => row.label === 'Docker')).toBeUndefined();
    for (const level of ['all', 'required', 'preferred'] as const) {
      expect(analyzeJdCorpus(notAReqPostings, { priorityFilter: level }).pairBoard).toEqual([]);
    }

    const highlyDesirablePostings = [
      jdItem('desirable-1', 'Backend Engineer', 'Requirements: Python is essential and Docker is not required but highly desirable.'),
      jdItem('desirable-2', 'Backend Engineer', 'Requirements: Python is essential and Docker is not required but highly desirable.'),
    ];
    const highlyDesirableReport = analyzeJdCorpus(highlyDesirablePostings);
    expect(highlyDesirableReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(highlyDesirableReport.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(analyzeJdCorpus(highlyDesirablePostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);
    expect(analyzeJdCorpus(highlyDesirablePostings, { priorityFilter: 'preferred' }).pairBoard).toEqual([]);
    expect(analyzeJdCorpus(highlyDesirablePostings, { priorityFilter: 'all' }).pairBoard).toMatchObject([
      { label: 'Docker + Python', postingCount: 2 },
    ]);
    expect(analyzeJdCorpus([
      jdItem('desirable-only', 'Backend Engineer', 'Requirements: Docker is not required but highly desirable.'),
    ]).leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 1 });

    const parenOptional = analyzeJdCorpus([
      jdItem('paren-opt', 'Backend Engineer', 'Requirements: Python, Docker (optional).'),
    ]);
    expect(parenOptional.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(parenOptional.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 1 });

    const notOptional = analyzeJdCorpus([
      jdItem('not-opt', 'Backend Engineer', 'Requirements: Python is essential and Docker is not optional.'),
    ]);
    expect(notOptional.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(notOptional.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 1, preferredCount: 0 });

    const optionalChainingResp = analyzeJdCorpus([
      jdItem('opt-chaining', 'Frontend Engineer', 'Responsibilities: Use TypeScript optional chaining and build helpful tools for valued customers.'),
    ]);
    expect(optionalChainingResp.leaderboard.find(row => row.label === 'TypeScript')).toMatchObject({
      responsibilityCount: 1,
      requiredCount: 0,
      preferredCount: 0,
    });

    const zhEnumTaggedPostings = [
      jdItem('zh-enum-1', '后端工程师', '任职要求：Python（必备）、Docker（可选）、Kubernetes（必备）。'),
      jdItem('zh-enum-2', '后端工程师', '任职要求：Python（必备）、Docker（可选）、Kubernetes（必备）。'),
    ];
    const zhEnumTaggedReport = analyzeJdCorpus(zhEnumTaggedPostings);
    expect(zhEnumTaggedReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(zhEnumTaggedReport.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(zhEnumTaggedReport.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(analyzeJdCorpus(zhEnumTaggedPostings, { priorityFilter: 'required' }).pairBoard).toMatchObject([
      { label: 'Kubernetes + Python', postingCount: 2 },
    ]);
    expect(analyzeJdCorpus(zhEnumTaggedPostings, { priorityFilter: 'preferred' }).pairBoard).toEqual([]);

    const zhTrailingOptional = analyzeJdCorpus([
      jdItem('zh-trailing-opt', '后端工程师', '任职要求：熟悉 Python，Docker 可选。'),
    ]);
    expect(zhTrailingOptional.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(zhTrailingOptional.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 1 });

    const zhEnumUntaggedNeighbors = analyzeJdCorpus([
      jdItem('zh-enum-untagged', '后端工程师', '任职要求：Python、Docker（可选）、Kubernetes。'),
    ]);
    expect(zhEnumUntaggedNeighbors.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(zhEnumUntaggedNeighbors.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 1 });
    expect(zhEnumUntaggedNeighbors.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 1, preferredCount: 0 });

    for (const sharedEnumJd of [
      '任职要求：Docker、Kubernetes 可选。',
      '任职要求：熟悉 Docker、Kubernetes 优先。',
    ]) {
      const sharedReport = analyzeJdCorpus([jdItem('zh-shared-enum', '后端工程师', sharedEnumJd)]);
      expect(sharedReport.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 1 });
      expect(sharedReport.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, preferredCount: 1 });
    }

    const zhNotOptional = analyzeJdCorpus([
      jdItem('zh-not-opt', '后端工程师', '任职要求：Python 不可选，Docker 可选。'),
    ]);
    expect(zhNotOptional.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(zhNotOptional.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 1 });

    const zhOptionalChaining = analyzeJdCorpus([
      jdItem('zh-opt-chain', '前端工程师', '岗位职责：使用 TypeScript 可选链与可选参数开发前端组件。'),
    ]);
    expect(zhOptionalChaining.leaderboard.find(row => row.label === 'TypeScript')).toMatchObject({
      responsibilityCount: 1,
      requiredCount: 0,
      preferredCount: 0,
    });

    const enStandaloneOptional = analyzeJdCorpus([
      jdItem('en-standalone-opt', 'Backend Engineer', 'Requirements: Python required, Docker optional.'),
    ]);
    expect(enStandaloneOptional.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(enStandaloneOptional.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 1 });

    const enParenOptionalMid = analyzeJdCorpus([
      jdItem('en-paren-mid', 'Backend Engineer', 'Requirements: Python, Docker (optional), Kubernetes.'),
    ]);
    expect(enParenOptionalMid.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(enParenOptionalMid.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 1 });
    expect(enParenOptionalMid.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 1, preferredCount: 0 });

    const parenTechPostings = [
      jdItem('paren-tech-1', '前端工程师', '岗位职责：使用 TypeScript（支持可选链）、React（处理可选参数）。'),
      jdItem('paren-tech-2', '前端工程师', '岗位职责：使用 TypeScript（支持可选链）、React（处理可选参数）。'),
    ];
    const parenTechReport = analyzeJdCorpus(parenTechPostings);
    expect(parenTechReport.leaderboard.find(row => row.label === 'TypeScript')).toMatchObject({
      responsibilityCount: 2,
      requiredCount: 0,
      preferredCount: 0,
    });
    expect(parenTechReport.leaderboard.find(row => row.label === 'React')).toMatchObject({
      responsibilityCount: 2,
      requiredCount: 0,
      preferredCount: 0,
    });
    expect(analyzeJdCorpus(parenTechPostings, { priorityFilter: 'preferred' }).pairBoard).toEqual([]);
    expect(analyzeJdCorpus(parenTechPostings, { priorityFilter: 'responsibility' }).pairBoard).toMatchObject([
      { label: 'React + TypeScript', postingCount: 2 },
    ]);
    expect(analyzeJdCorpus([
      jdItem('en-paren-tech', 'Frontend Engineer', 'Use TypeScript (optional chaining)'),
    ]).leaderboard.find(row => row.label === 'TypeScript')).toMatchObject({
      responsibilityCount: 1,
      requiredCount: 0,
      preferredCount: 0,
    });

    const zhNegatedMandatoryPostings = [
      jdItem('zh-neg-mand-1', '后端工程师', '任职要求：Python 非必备、Docker（可选）、Kubernetes（必备）。'),
      jdItem('zh-neg-mand-2', '后端工程师', '任职要求：Python 非必备、Docker（可选）、Kubernetes（必备）。'),
    ];
    const zhNegatedMandatoryReport = analyzeJdCorpus(zhNegatedMandatoryPostings);
    expect(zhNegatedMandatoryReport.leaderboard.find(row => row.label === 'Python')).toBeUndefined();
    expect(zhNegatedMandatoryReport.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(zhNegatedMandatoryReport.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(analyzeJdCorpus(zhNegatedMandatoryPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);
    expect(analyzeJdCorpus([
      jdItem('zh-neg-mand-pref', '后端工程师', '加分项：Python 非必备。'),
    ]).leaderboard).toEqual([]);
    const zhNegatedMandatoryParen = analyzeJdCorpus([
      jdItem('zh-neg-mand-paren', '后端工程师', '任职要求：Python（非必备）、Docker（可选）、Kubernetes（必备）。'),
    ]);
    expect(zhNegatedMandatoryParen.leaderboard.find(row => row.label === 'Python')).toBeUndefined();
    expect(zhNegatedMandatoryParen.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 1 });
    expect(zhNegatedMandatoryParen.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    const zhNegatedMandatoryNoMid = analyzeJdCorpus([
      jdItem('zh-neg-mand-nomid', '后端工程师', '任职要求：Python 非必备、Kubernetes（必备）。'),
    ]);
    expect(zhNegatedMandatoryNoMid.leaderboard.find(row => row.label === 'Python')).toBeUndefined();
    expect(zhNegatedMandatoryNoMid.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(analyzeJdCorpus([
      jdItem('zh-neg-mand-but-pref', '后端工程师', '任职要求：Python 非必备，但优先考虑。'),
    ]).leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 0, preferredCount: 1 });

    const enAndInlineOptionalPostings = [
      jdItem('en-and-opt-1', 'Backend Engineer', 'Requirements: Python and Docker (optional) and Kubernetes.'),
      jdItem('en-and-opt-2', 'Backend Engineer', 'Requirements: Python and Docker (optional) and Kubernetes.'),
    ];
    const enAndInlineOptionalReport = analyzeJdCorpus(enAndInlineOptionalPostings);
    expect(enAndInlineOptionalReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(enAndInlineOptionalReport.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(enAndInlineOptionalReport.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(analyzeJdCorpus(enAndInlineOptionalPostings, { priorityFilter: 'required' }).pairBoard).toMatchObject([
      { label: 'Kubernetes + Python', postingCount: 2 },
    ]);
    expect(analyzeJdCorpus(enAndInlineOptionalPostings, { priorityFilter: 'preferred' }).pairBoard).toEqual([]);
    const enAndOptionalLead = analyzeJdCorpus([
      jdItem('en-and-opt-lead', 'Backend Engineer', 'Requirements: Docker (optional) and Python.'),
    ]);
    expect(enAndOptionalLead.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 1 });
    expect(enAndOptionalLead.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    const enAndSharedOptional = analyzeJdCorpus([
      jdItem('en-and-shared-opt', 'Backend Engineer', 'Requirements: Docker and Kubernetes are optional.'),
    ]);
    expect(enAndSharedOptional.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 1 });
    expect(enAndSharedOptional.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, preferredCount: 1 });

    const enAndParenWaiverPostings = [
      jdItem('en-and-waive-1', 'Backend Engineer', 'Requirements: Python and Docker (not required) and Kubernetes.'),
      jdItem('en-and-waive-2', 'Backend Engineer', 'Requirements: Python and Docker (not required) and Kubernetes.'),
    ];
    const enAndParenWaiverReport = analyzeJdCorpus(enAndParenWaiverPostings);
    expect(enAndParenWaiverReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(enAndParenWaiverReport.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(enAndParenWaiverReport.leaderboard.find(row => row.label === 'Docker')).toBeUndefined();
    expect(analyzeJdCorpus(enAndParenWaiverPostings, { priorityFilter: 'required' }).pairBoard).toMatchObject([
      { label: 'Kubernetes + Python', postingCount: 2 },
    ]);

    for (const zhHardReqWaiverJd of [
      '任职要求：Python 不是硬性要求、Kubernetes（必备）。',
      '任职要求：Python（非硬性要求）、Kubernetes（必备）。',
    ]) {
      const report = analyzeJdCorpus([jdItem('zh-hard-req-waive', '后端工程师', zhHardReqWaiverJd)]);
      expect(report.leaderboard.find(row => row.label === 'Python')).toBeUndefined();
      expect(report.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    }
    const zhMidParenWaiver = analyzeJdCorpus([
      jdItem('zh-mid-paren-waive', '后端工程师', '任职要求：Java、Python（非硬性要求）、Kubernetes（必备）。'),
    ]);
    expect(zhMidParenWaiver.leaderboard.find(row => row.label === 'Java')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(zhMidParenWaiver.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(zhMidParenWaiver.leaderboard.find(row => row.label === 'Python')).toBeUndefined();
    expect(analyzeJdCorpus([
      jdItem('zh-hard-req-but-pref', '后端工程师', '任职要求：Python 不是硬性要求，但优先考虑。'),
    ]).leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 0, preferredCount: 1 });
    expect(analyzeJdCorpus([
      jdItem('zh-hard-req-pref-sec', '后端工程师', '加分项：Python 不是硬性要求。'),
    ]).leaderboard).toEqual([]);

    const enAmpParenWaiverPostings = [
      jdItem('en-amp-waive-1', 'Backend Engineer', 'Requirements: Python & Docker (not required) & Kubernetes.'),
      jdItem('en-amp-waive-2', 'Backend Engineer', 'Requirements: Python & Docker (not required) & Kubernetes.'),
    ];
    const enAmpParenWaiverReport = analyzeJdCorpus(enAmpParenWaiverPostings);
    expect(enAmpParenWaiverReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(enAmpParenWaiverReport.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(enAmpParenWaiverReport.leaderboard.find(row => row.label === 'Docker')).toBeUndefined();
    expect(analyzeJdCorpus(enAmpParenWaiverPostings, { priorityFilter: 'required' }).pairBoard).toMatchObject([
      { label: 'Kubernetes + Python', postingCount: 2 },
    ]);
    expect(analyzeJdCorpus([
      jdItem('en-amp-shared-waive', 'Backend Engineer', 'Requirements: Experience with PHP & Ruby is not required.'),
    ]).leaderboard).toEqual([]);
    const enAmpOptionalPostings = [
      jdItem('en-amp-opt-1', 'Backend Engineer', 'Requirements: Python & Docker (optional) & Kubernetes.'),
      jdItem('en-amp-opt-2', 'Backend Engineer', 'Requirements: Python & Docker (optional) & Kubernetes.'),
    ];
    expect(analyzeJdCorpus(enAmpOptionalPostings, { priorityFilter: 'required' }).pairBoard).toMatchObject([
      { label: 'Kubernetes + Python', postingCount: 2 },
    ]);
    expect(analyzeJdCorpus(enAmpOptionalPostings).leaderboard.find(row => row.label === 'Docker')).toMatchObject({
      requiredCount: 0,
      preferredCount: 2,
    });
    const enSlashCicdWaiver = analyzeJdCorpus([
      jdItem('en-cicd-waive', 'Backend Engineer', 'Requirements: CI/CD (not required) & Python.'),
    ]);
    expect(enSlashCicdWaiver.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(enSlashCicdWaiver.leaderboard.find(row => row.label === '持续集成')).toBeUndefined();

    const zhNoHardReqCompoundPostings = [
      jdItem('zh-no-hard-1', '后端工程师', '任职要求：Java、Python（不作硬性要求）、Kubernetes（必备）。'),
      jdItem('zh-no-hard-2', '后端工程师', '任职要求：Java、Python（不作硬性要求）、Kubernetes（必备）。'),
    ];
    const zhNoHardReqCompoundReport = analyzeJdCorpus(zhNoHardReqCompoundPostings);
    expect(zhNoHardReqCompoundReport.leaderboard.find(row => row.label === 'Java')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(zhNoHardReqCompoundReport.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(zhNoHardReqCompoundReport.leaderboard.find(row => row.label === 'Python')).toBeUndefined();
    expect(analyzeJdCorpus(zhNoHardReqCompoundPostings, { priorityFilter: 'required' }).pairBoard).toEqual([
      expect.objectContaining({ label: 'Java + Kubernetes', postingCount: 2 }),
    ]);
    for (const variantJd of [
      '任职要求：Java、Python（不做硬性要求）、Kubernetes（必备）。',
      '任职要求：Java、Python（无硬性要求）、Kubernetes（必备）。',
      '任职要求：Java 和 Python（不作硬性要求）和 Kubernetes（必备）。',
      '任职要求：Java 和 Python（不作硬性要求 ）和 Kubernetes（必备）。',
    ]) {
      const report = analyzeJdCorpus([jdItem('zh-no-hard-variant', '后端工程师', variantJd)]);
      expect(report.leaderboard.find(row => row.label === 'Java')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
      expect(report.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
      expect(report.leaderboard.find(row => row.label === 'Python')).toBeUndefined();
    }

    const enSlashOptionalPostings = [
      jdItem('en-slash-opt-1', 'Backend Engineer', 'Requirements: Python / Docker (optional) / Kubernetes.'),
      jdItem('en-slash-opt-2', 'Backend Engineer', 'Requirements: Python / Docker (optional) / Kubernetes.'),
    ];
    const enSlashOptionalReport = analyzeJdCorpus(enSlashOptionalPostings);
    expect(enSlashOptionalReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(enSlashOptionalReport.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(enSlashOptionalReport.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(analyzeJdCorpus(enSlashOptionalPostings, { priorityFilter: 'required' }).pairBoard).toMatchObject([
      { label: 'Kubernetes + Python', postingCount: 2 },
    ]);
    expect(analyzeJdCorpus(enSlashOptionalPostings, { priorityFilter: 'preferred' }).pairBoard).toEqual([]);
    const enSlashCicdOptional = analyzeJdCorpus([
      jdItem('en-slash-cicd-opt', 'Backend Engineer', 'Requirements: CI/CD / Docker (optional) / Python.'),
    ]);
    expect(enSlashCicdOptional.leaderboard.find(row => row.label === '持续集成')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(enSlashCicdOptional.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(enSlashCicdOptional.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 1 });
    const enSpaceBeforeCloseParen = analyzeJdCorpus([
      jdItem('en-paren-space-waive', 'Backend Engineer', 'Requirements: Python and Docker (not required ) and Kubernetes.'),
    ]);
    expect(enSpaceBeforeCloseParen.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(enSpaceBeforeCloseParen.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(enSpaceBeforeCloseParen.leaderboard.find(row => row.label === 'Docker')).toBeUndefined();

    const zhCompoundWaiverPostings = [
      jdItem('zh-compound-waive-1', '后端工程师', '任职要求：Java 和 持续集成与持续交付（不作硬性要求）和 Kubernetes（必备）。'),
      jdItem('zh-compound-waive-2', '后端工程师', '任职要求：Java 和 持续集成与持续交付（不作硬性要求）和 Kubernetes（必备）。'),
    ];
    const zhCompoundWaiverReport = analyzeJdCorpus(zhCompoundWaiverPostings);
    expect(zhCompoundWaiverReport.leaderboard.find(row => row.label === 'Java')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(zhCompoundWaiverReport.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(zhCompoundWaiverReport.leaderboard.find(row => row.label === '持续集成')).toBeUndefined();
    expect(analyzeJdCorpus(zhCompoundWaiverPostings, { priorityFilter: 'required' }).pairBoard).toEqual([
      expect.objectContaining({ label: 'Java + Kubernetes', postingCount: 2 }),
    ]);

    const zhHighConcurrencyWaiverPostings = [
      jdItem('zh-hc-waive-1', '后端工程师', '任职要求：Java、消息队列与高并发（不作硬性要求）、Kubernetes（必备）。'),
      jdItem('zh-hc-waive-2', '后端工程师', '任职要求：Java、消息队列与高并发（不作硬性要求）、Kubernetes（必备）。'),
    ];
    const zhHighConcurrencyWaiverReport = analyzeJdCorpus(zhHighConcurrencyWaiverPostings);
    expect(zhHighConcurrencyWaiverReport.leaderboard.find(row => row.label === 'Java')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(zhHighConcurrencyWaiverReport.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(zhHighConcurrencyWaiverReport.leaderboard.find(row => row.label === '消息队列')).toBeUndefined();
    expect(zhHighConcurrencyWaiverReport.leaderboard.find(row => row.label === '高并发')).toBeUndefined();
    expect(analyzeJdCorpus(zhHighConcurrencyWaiverPostings, { priorityFilter: 'required' }).pairBoard).toEqual([
      expect.objectContaining({ label: 'Java + Kubernetes', postingCount: 2 }),
    ]);

    const zhHeInlineBonusPostings = [
      jdItem('zh-he-bonus-1', '后端工程师', '任职要求：Java 和 Docker（加分）和 Kubernetes（必备）。'),
      jdItem('zh-he-bonus-2', '后端工程师', '任职要求：Java 和 Docker（加分）和 Kubernetes（必备）。'),
    ];
    const zhHeInlineBonusReport = analyzeJdCorpus(zhHeInlineBonusPostings);
    expect(zhHeInlineBonusReport.leaderboard.find(row => row.label === 'Java')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(zhHeInlineBonusReport.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(zhHeInlineBonusReport.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(analyzeJdCorpus(zhHeInlineBonusPostings, { priorityFilter: 'required' }).pairBoard).toEqual([
      expect.objectContaining({ label: 'Java + Kubernetes', postingCount: 2 }),
    ]);
    expect(analyzeJdCorpus(zhHeInlineBonusPostings, { priorityFilter: 'preferred' }).pairBoard).toEqual([]);

    const zhHeCompoundBonus = analyzeJdCorpus([
      jdItem('zh-he-compound-bonus', '后端工程师', '任职要求：Java 和 消息队列与高并发（加分）和 Kubernetes。'),
    ]);
    expect(zhHeCompoundBonus.leaderboard.find(row => row.label === 'Java')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(zhHeCompoundBonus.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(zhHeCompoundBonus.leaderboard.find(row => row.label === '消息队列')).toMatchObject({ requiredCount: 0, preferredCount: 1 });
    expect(zhHeCompoundBonus.leaderboard.find(row => row.label === '高并发')).toMatchObject({ requiredCount: 0, preferredCount: 1 });

    for (const groupWaiverJd of [
      '任职要求：Java、消息队列与Redis（均不作硬性要求）、Kubernetes（必备）。',
      '任职要求：Java、消息队列与Redis（不作硬性要求）、Kubernetes（必备）。',
    ]) {
      const groupWaiverPostings = [
        jdItem('zh-group-waive-1', '后端工程师', groupWaiverJd),
        jdItem('zh-group-waive-2', '后端工程师', groupWaiverJd),
      ];
      const groupWaiverReport = analyzeJdCorpus(groupWaiverPostings);
      expect(groupWaiverReport.leaderboard.find(row => row.label === 'Java')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
      expect(groupWaiverReport.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
      expect(groupWaiverReport.leaderboard.find(row => row.label === '消息队列')).toBeUndefined();
      expect(groupWaiverReport.leaderboard.find(row => row.label === 'Redis')).toBeUndefined();
      expect(analyzeJdCorpus(groupWaiverPostings, { priorityFilter: 'required' }).pairBoard).toEqual([
        expect.objectContaining({ label: 'Java + Kubernetes', postingCount: 2 }),
      ]);
    }
    const enBothParenWaiver = analyzeJdCorpus([
      jdItem('en-both-paren', 'Backend Engineer', 'Requirements: Python, Docker and Kubernetes (both not required).'),
    ]);
    expect(enBothParenWaiver.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(enBothParenWaiver.leaderboard.find(row => row.label === 'Docker')).toBeUndefined();
    expect(enBothParenWaiver.leaderboard.find(row => row.label === 'Kubernetes')).toBeUndefined();

    const zhUnspacedParenBonus = analyzeJdCorpus([
      jdItem('zh-unspaced-paren-1', '后端工程师', '任职要求：微服务（加分）和分布式（必备）。'),
      jdItem('zh-unspaced-paren-2', '后端工程师', '任职要求：微服务（加分）和分布式（必备）。'),
    ]);
    expect(zhUnspacedParenBonus.leaderboard.find(row => row.label === '微服务')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(zhUnspacedParenBonus.leaderboard.find(row => row.label === '分布式')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(analyzeJdCorpus([
      jdItem('zh-unspaced-paren-rev', '后端工程师', '任职要求：微服务（必备）和分布式（加分）。'),
    ]).leaderboard.find(row => row.label === '微服务')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(analyzeJdCorpus([
      jdItem('zh-unspaced-paren-waive', '后端工程师', '任职要求：微服务（必备）和分布式（不作硬性要求）。'),
    ]).leaderboard.map(row => row.label)).toEqual(['微服务']);

    const zhEarlierEnumPostings = [
      jdItem('zh-earlier-enum-1', '后端工程师', '任职要求：Java（必备）、微服务（必备）和分布式（不作硬性要求）。'),
      jdItem('zh-earlier-enum-2', '后端工程师', '任职要求：Java（必备）、微服务（必备）和分布式（不作硬性要求）。'),
    ];
    const zhEarlierEnumReport = analyzeJdCorpus(zhEarlierEnumPostings);
    expect(zhEarlierEnumReport.leaderboard.find(row => row.label === 'Java')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(zhEarlierEnumReport.leaderboard.find(row => row.label === '微服务')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(zhEarlierEnumReport.leaderboard.find(row => row.label === '分布式')).toBeUndefined();
    expect(analyzeJdCorpus(zhEarlierEnumPostings, { priorityFilter: 'required' }).pairBoard).toEqual([
      expect.objectContaining({ label: 'Java + 微服务', postingCount: 2 }),
    ]);

    const enOxfordBothWaiver = analyzeJdCorpus([
      jdItem('en-oxford-both', 'Backend Engineer', 'Requirements: Python, Docker, and Kubernetes (both not required).'),
    ]);
    expect(enOxfordBothWaiver.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(enOxfordBothWaiver.leaderboard.find(row => row.label === 'Docker')).toBeUndefined();
    expect(enOxfordBothWaiver.leaderboard.find(row => row.label === 'Kubernetes')).toBeUndefined();

    expect(analyzeJdCorpus([
      jdItem('en-oxford-all', 'Backend Engineer', 'Requirements: Python, Docker, and Kubernetes (all not required).'),
    ]).leaderboard).toEqual([]);

    const enOxfordSingleParenWaiver = analyzeJdCorpus([
      jdItem('en-oxford-single', 'Backend Engineer', 'Requirements: Python, Docker, and Kubernetes (not required).'),
    ]);
    expect(enOxfordSingleParenWaiver.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(enOxfordSingleParenWaiver.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(enOxfordSingleParenWaiver.leaderboard.find(row => row.label === 'Kubernetes')).toBeUndefined();

    for (const zhAllListWaiverJd of [
      '任职要求：Java、Redis、Kubernetes（以上均不作硬性要求）。',
      '任职要求：Java、Redis、Kubernetes（均不作硬性要求）。',
    ]) {
      expect(analyzeJdCorpus([jdItem('zh-all-waive', '后端工程师', zhAllListWaiverJd)]).leaderboard).toEqual([]);
    }
    const zhPairListWaiver = analyzeJdCorpus([
      jdItem('zh-pair-waive', '后端工程师', '任职要求：Java、Redis、Kubernetes（两者不作硬性要求）。'),
    ]);
    expect(zhPairListWaiver.leaderboard.map(row => row.label)).toEqual(['Java']);

    const zhPositivePrefixPairPostings = [
      jdItem('zh-pos-pair-1', '后端工程师', '任职要求：Java（必备）、Redis、Kubernetes（两者不作硬性要求）。'),
      jdItem('zh-pos-pair-2', '后端工程师', '任职要求：Java（必备）、Redis、Kubernetes（两者不作硬性要求）。'),
    ];
    const zhPositivePrefixPairReport = analyzeJdCorpus(zhPositivePrefixPairPostings);
    expect(zhPositivePrefixPairReport.leaderboard.map(row => row.label)).toEqual(['Java']);
    expect(zhPositivePrefixPairReport.leaderboard[0]).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(analyzeJdCorpus(zhPositivePrefixPairPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);

    for (const enAllEmptyJd of [
      'Requirements: Python, Docker, Kubernetes (all not required).',
      'Requirements: Python, Docker and Kubernetes (all not required).',
    ]) {
      expect(analyzeJdCorpus([jdItem('en-all-no-conj', 'Backend Engineer', enAllEmptyJd)]).leaderboard).toEqual([]);
    }
    const enCommaNoConjBoth = analyzeJdCorpus([
      jdItem('en-both-no-conj', 'Backend Engineer', 'Requirements: Python, Docker, Kubernetes (both not required).'),
    ]);
    expect(enCommaNoConjBoth.leaderboard.map(row => row.label)).toEqual(['Python']);
    expect(enCommaNoConjBoth.leaderboard[0]).toMatchObject({ requiredCount: 1, preferredCount: 0 });

    expect(analyzeJdCorpus([
      jdItem('zh-comma-all', '后端工程师', '任职要求：Java，Redis，Kubernetes（以上均不作硬性要求）。'),
    ]).leaderboard).toEqual([]);
    expect(analyzeJdCorpus([
      jdItem('zh-comma-both', '后端工程师', '任职要求：Java，Redis，Kubernetes（两者不作硬性要求）。'),
    ]).leaderboard.map(row => row.label)).toEqual(['Java']);

    const enNeitherPostings = [
      jdItem('en-neither-1', 'Backend Engineer', 'Requirements: Python, Docker and Kubernetes (neither is required).'),
      jdItem('en-neither-2', 'Backend Engineer', 'Requirements: Python, Docker and Kubernetes (neither is required).'),
    ];
    const enNeitherReport = analyzeJdCorpus(enNeitherPostings);
    expect(enNeitherReport.leaderboard.map(row => row.label)).toEqual(['Python']);
    expect(enNeitherReport.leaderboard[0]).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(analyzeJdCorpus(enNeitherPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);
    expect(analyzeJdCorpus([
      jdItem('en-none-all', 'Backend Engineer', 'Requirements: Python, Docker, Kubernetes (none are required).'),
    ]).leaderboard).toEqual([]);

    for (const enOrSlashBothJd of [
      'Requirements: Python, Docker or Kubernetes (both not required).',
      'Requirements: Python, Docker / Kubernetes (both not required).',
    ]) {
      const report = analyzeJdCorpus([jdItem('en-or-slash-both', 'Backend Engineer', enOrSlashBothJd)]);
      expect(report.leaderboard.map(row => row.label)).toEqual(['Python']);
      expect(report.leaderboard[0]).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    }

    const enMixedAndSlashPostings = [
      jdItem('en-mixed-and-slash-1', 'Backend Engineer', 'Requirements: Python is required and Docker / Kubernetes (both not required).'),
      jdItem('en-mixed-and-slash-2', 'Backend Engineer', 'Requirements: Python is required and Docker / Kubernetes (both not required).'),
    ];
    const enMixedAndSlashReport = analyzeJdCorpus(enMixedAndSlashPostings);
    expect(enMixedAndSlashReport.leaderboard.map(row => row.label)).toEqual(['Python']);
    expect(enMixedAndSlashReport.leaderboard[0]).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(analyzeJdCorpus(enMixedAndSlashPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);

    const enNeitherNorPostings = [
      jdItem('en-neither-nor-1', 'Backend Engineer', 'Requirements: Python is required and neither Docker nor Kubernetes is required.'),
      jdItem('en-neither-nor-2', 'Backend Engineer', 'Requirements: Python is required and neither Docker nor Kubernetes is required.'),
    ];
    const enNeitherNorReport = analyzeJdCorpus(enNeitherNorPostings);
    expect(enNeitherNorReport.leaderboard.map(row => row.label)).toEqual(['Python']);
    expect(enNeitherNorReport.leaderboard[0]).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(analyzeJdCorpus(enNeitherNorPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);

    const enParenNeitherButBothPrefPostings = [
      jdItem('en-paren-neither-pref-1', 'Backend Engineer', 'Requirements: Python, Docker and Kubernetes (neither is required, but both are preferred).'),
      jdItem('en-paren-neither-pref-2', 'Backend Engineer', 'Requirements: Python, Docker and Kubernetes (neither is required, but both are preferred).'),
    ];
    const enParenNeitherButBothPrefReport = analyzeJdCorpus(enParenNeitherButBothPrefPostings);
    expect(enParenNeitherButBothPrefReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(enParenNeitherButBothPrefReport.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(enParenNeitherButBothPrefReport.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(analyzeJdCorpus(enParenNeitherButBothPrefPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);
    expect(analyzeJdCorpus(enParenNeitherButBothPrefPostings, { priorityFilter: 'preferred' }).pairBoard).toEqual([
      expect.objectContaining({ label: 'Docker + Kubernetes', postingCount: 2 }),
    ]);

    const enTightSlashPair = analyzeJdCorpus([
      jdItem('en-tight-slash-pair', 'Backend Engineer', 'Requirements: Python, Docker/Kubernetes (both not required).'),
    ]);
    expect(enTightSlashPair.leaderboard.map(row => row.label)).toEqual(['Python']);
    expect(enTightSlashPair.leaderboard[0]).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(analyzeJdCorpus([
      jdItem('en-cicd-both', 'Backend Engineer', 'Requirements: Python, CI/CD (both not required).'),
    ]).leaderboard).toEqual([]);
    expect(analyzeJdCorpus([
      jdItem('en-cicd-three-both', 'Backend Engineer', 'Requirements: Python, React, CI/CD (both not required).'),
    ]).leaderboard.map(row => row.label)).toEqual(['Python']);

    const enOxfordParenNeitherPrefPostings = [
      jdItem('en-oxford-neither-pref-1', 'Backend Engineer', 'Requirements: Python, Docker, and Kubernetes (neither is required, but both are preferred).'),
      jdItem('en-oxford-neither-pref-2', 'Backend Engineer', 'Requirements: Python, Docker, and Kubernetes (neither is required, but both are preferred).'),
    ];
    const enOxfordParenNeitherPrefReport = analyzeJdCorpus(enOxfordParenNeitherPrefPostings);
    expect(enOxfordParenNeitherPrefReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(enOxfordParenNeitherPrefReport.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(enOxfordParenNeitherPrefReport.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(analyzeJdCorpus(enOxfordParenNeitherPrefPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);
    expect(analyzeJdCorpus(enOxfordParenNeitherPrefPostings, { priorityFilter: 'preferred' }).pairBoard).toEqual([
      expect.objectContaining({ label: 'Docker + Kubernetes', postingCount: 2 }),
    ]);

    for (const slashPairJd of [
      'Requirements: Python, Docker/CI/CD (both not required).',
      'Requirements: Python, Docker /Kubernetes (both not required).',
      'Requirements: Python, Docker/ Kubernetes (both not required).',
    ]) {
      const report = analyzeJdCorpus([jdItem('en-slash-edge', 'Backend Engineer', slashPairJd)]);
      expect(report.leaderboard.map(row => row.label)).toEqual(['Python']);
      expect(report.leaderboard[0]).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    }

    const enSlashGroupPrefPostings = [
      jdItem('en-slash-pref-1', 'Backend Engineer', 'Requirements: Python, Docker/CI/CD (both are preferred).'),
      jdItem('en-slash-pref-2', 'Backend Engineer', 'Requirements: Python, Docker/CI/CD (both are preferred).'),
    ];
    const enSlashGroupPrefReport = analyzeJdCorpus(enSlashGroupPrefPostings);
    expect(enSlashGroupPrefReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(enSlashGroupPrefReport.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(enSlashGroupPrefReport.leaderboard.find(row => row.label === '持续集成')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(analyzeJdCorpus(enSlashGroupPrefPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);
    expect(analyzeJdCorpus(enSlashGroupPrefPostings, { priorityFilter: 'preferred' }).pairBoard).toEqual([
      expect.objectContaining({ label: 'Docker + 持续集成', postingCount: 2 }),
    ]);
    const enSingleCicdBothPref = analyzeJdCorpus([
      jdItem('en-cicd-both-pref', 'Backend Engineer', 'Requirements: Python, CI/CD (both are preferred).'),
    ]);
    expect(enSingleCicdBothPref.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 0, preferredCount: 1 });
    expect(enSingleCicdBothPref.leaderboard.find(row => row.label === '持续集成')).toMatchObject({ requiredCount: 0, preferredCount: 1 });

    const enNeitherReqNorPrefPostings = [
      jdItem('en-neither-nor-pref-1', 'Backend Engineer', 'Requirements: Docker and Kubernetes (neither is required nor preferred).'),
      jdItem('en-neither-nor-pref-2', 'Backend Engineer', 'Requirements: Docker and Kubernetes (neither is required nor preferred).'),
    ];
    expect(analyzeJdCorpus(enNeitherReqNorPrefPostings).leaderboard).toEqual([]);
    for (const level of ['all', 'required', 'preferred'] as const) {
      expect(analyzeJdCorpus(enNeitherReqNorPrefPostings, { priorityFilter: level }).pairBoard).toEqual([]);
    }
    const enNeitherReqNorPrefWithPython = analyzeJdCorpus([
      jdItem('en-neither-nor-pref-py', 'Backend Engineer', 'Requirements: Python, Docker and Kubernetes (neither is required nor preferred).'),
    ]);
    expect(enNeitherReqNorPrefWithPython.leaderboard.map(row => row.label)).toEqual(['Python']);
    expect(enNeitherReqNorPrefWithPython.leaderboard[0]).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(analyzeJdCorpus([
      jdItem('en-bare-neither-nor-pref', 'Backend Engineer', 'Requirements: Python is required and Docker is neither required nor preferred.'),
    ]).leaderboard.map(row => row.label)).toEqual(['Python']);

    const enSpacedCicdBothPrefPostings = [
      jdItem('en-spaced-cicd-pref-1', 'Backend Engineer', 'Requirements: Python, Docker / CI / CD (both are preferred).'),
      jdItem('en-spaced-cicd-pref-2', 'Backend Engineer', 'Requirements: Python, Docker / CI / CD (both are preferred).'),
    ];
    const enSpacedCicdBothPrefReport = analyzeJdCorpus(enSpacedCicdBothPrefPostings);
    expect(enSpacedCicdBothPrefReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(enSpacedCicdBothPrefReport.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(enSpacedCicdBothPrefReport.leaderboard.find(row => row.label === '持续集成')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(analyzeJdCorpus(enSpacedCicdBothPrefPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);
    expect(analyzeJdCorpus(enSpacedCicdBothPrefPostings, { priorityFilter: 'preferred' }).pairBoard).toEqual([
      expect.objectContaining({ label: 'Docker + 持续集成', postingCount: 2 }),
    ]);
    const enSingleSpacedCicdBothPref = analyzeJdCorpus([
      jdItem('en-single-spaced-cicd-pref', 'Backend Engineer', 'Requirements: Python, CI / CD (both are preferred).'),
    ]);
    expect(enSingleSpacedCicdBothPref.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 0, preferredCount: 1 });
    expect(enSingleSpacedCicdBothPref.leaderboard.find(row => row.label === '持续集成')).toMatchObject({ requiredCount: 0, preferredCount: 1 });

    const enNorIsPreferredPostings = [
      jdItem('en-nor-is-pref-1', 'Backend Engineer', 'Requirements: Python, Docker and Kubernetes (neither is required nor is preferred).'),
      jdItem('en-nor-is-pref-2', 'Backend Engineer', 'Requirements: Python, Docker and Kubernetes (neither is required nor is preferred).'),
    ];
    const enNorIsPreferredReport = analyzeJdCorpus(enNorIsPreferredPostings);
    expect(enNorIsPreferredReport.leaderboard.map(row => row.label)).toEqual(['Python']);
    expect(enNorIsPreferredReport.leaderboard[0]).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(analyzeJdCorpus(enNorIsPreferredPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);

    const enPreferredSectionWaiver = analyzeJdCorpus([
      jdItem('en-pref-sec-waive', 'Backend Engineer', 'Preferred: Python, Docker and Kubernetes (neither is required nor preferred).'),
    ]);
    expect(enPreferredSectionWaiver.leaderboard.map(row => row.label)).toEqual(['Python']);
    expect(enPreferredSectionWaiver.leaderboard[0]).toMatchObject({ requiredCount: 0, preferredCount: 1 });
    expect(analyzeJdCorpus([
      jdItem('en-pref-sec-not-req', 'Backend Engineer', 'Preferred: Python, Docker (not required).'),
    ]).leaderboard).toEqual([
      expect.objectContaining({ label: 'Python', requiredCount: 0, preferredCount: 1 }),
    ]);

    const enNorAreTheyPrefPostings = [
      jdItem('en-nor-are-they-1', 'Backend Engineer', 'Requirements: Python, Docker and Kubernetes (neither is required nor are they preferred).'),
      jdItem('en-nor-are-they-2', 'Backend Engineer', 'Requirements: Python, Docker and Kubernetes (neither is required nor are they preferred).'),
    ];
    const enNorAreTheyPrefReport = analyzeJdCorpus(enNorAreTheyPrefPostings);
    expect(enNorAreTheyPrefReport.leaderboard.map(row => row.label)).toEqual(['Python']);
    expect(enNorAreTheyPrefReport.leaderboard[0]).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(analyzeJdCorpus(enNorAreTheyPrefPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);

    const enNeverRequiredPostings = [
      jdItem('en-never-req-1', 'Backend Engineer', 'Preferred: Python, Docker (never required).'),
      jdItem('en-never-req-2', 'Backend Engineer', 'Preferred: Python, Docker (never required).'),
    ];
    const enNeverRequiredReport = analyzeJdCorpus(enNeverRequiredPostings);
    expect(enNeverRequiredReport.leaderboard.map(row => row.label)).toEqual(['Python']);
    expect(enNeverRequiredReport.leaderboard[0]).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(analyzeJdCorpus(enNeverRequiredPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);

    const enPrefWaiverThenReqPostings = [
      jdItem('en-pref-waive-req-1', 'Backend Engineer', 'Preferred: Python, Docker (not required), and Go is required.'),
      jdItem('en-pref-waive-req-2', 'Backend Engineer', 'Preferred: Python, Docker (not required), and Go is required.'),
    ];
    const enPrefWaiverThenReqReport = analyzeJdCorpus(enPrefWaiverThenReqPostings);
    expect(enPrefWaiverThenReqReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(enPrefWaiverThenReqReport.leaderboard.find(row => row.label === 'Go')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(enPrefWaiverThenReqReport.leaderboard.find(row => row.label === 'Docker')).toBeUndefined();
    expect(analyzeJdCorpus(enPrefWaiverThenReqPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);

    const enNorShouldEitherPrefPostings = [
      jdItem('en-nor-should-either-1', 'Backend Engineer', 'Requirements: Python, Docker and Kubernetes (neither is required nor should either be preferred).'),
      jdItem('en-nor-should-either-2', 'Backend Engineer', 'Requirements: Python, Docker and Kubernetes (neither is required nor should either be preferred).'),
    ];
    const enNorShouldEitherPrefReport = analyzeJdCorpus(enNorShouldEitherPrefPostings);
    expect(enNorShouldEitherPrefReport.leaderboard.map(row => row.label)).toEqual(['Python']);
    expect(enNorShouldEitherPrefReport.leaderboard[0]).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(enNorShouldEitherPrefReport.pairBoard).toEqual([]);
    expect(analyzeJdCorpus(enNorShouldEitherPrefPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);

    const enPronounGroupWaiverPostings = [
      jdItem('en-they-never-req-1', 'Backend Engineer', 'Preferred: Python, Docker and Kubernetes (they are never required), and Go is required.'),
      jdItem('en-they-never-req-2', 'Backend Engineer', 'Preferred: Python, Docker and Kubernetes (they are never required), and Go is required.'),
    ];
    const enPronounGroupWaiverReport = analyzeJdCorpus(enPronounGroupWaiverPostings);
    expect(enPronounGroupWaiverReport.leaderboard.map(row => row.label).sort()).toEqual(['Go', 'Python']);
    expect(enPronounGroupWaiverReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(enPronounGroupWaiverReport.leaderboard.find(row => row.label === 'Go')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(enPronounGroupWaiverReport.leaderboard.find(row => row.label === 'Docker')).toBeUndefined();
    expect(enPronounGroupWaiverReport.leaderboard.find(row => row.label === 'Kubernetes')).toBeUndefined();
    expect(analyzeJdCorpus(enPronounGroupWaiverPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);
    expect(analyzeJdCorpus(enPronounGroupWaiverPostings, { priorityFilter: 'preferred' }).pairBoard).toEqual([]);

    const enNeitherOfThemReport = analyzeJdCorpus([
      jdItem('en-neither-of-them', 'Backend Engineer', 'Preferred: Python, Docker and Kubernetes (neither of them is required), and Go is required.'),
    ]);
    expect(enNeitherOfThemReport.leaderboard.map(row => row.label).sort()).toEqual(['Go', 'Python']);
    expect(enNeitherOfThemReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 0, preferredCount: 1 });
    expect(enNeitherOfThemReport.leaderboard.find(row => row.label === 'Go')).toMatchObject({ requiredCount: 1, preferredCount: 0 });

    const enSingularPronounWaiverReport = analyzeJdCorpus([
      jdItem('en-it-never-req', 'Backend Engineer', 'Preferred: Python, Docker and Kubernetes (it is never required), and Go is required.'),
    ]);
    expect(enSingularPronounWaiverReport.leaderboard.map(row => row.label).sort()).toEqual(['Docker', 'Go', 'Python']);
    expect(enSingularPronounWaiverReport.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 1 });
    expect(enSingularPronounWaiverReport.leaderboard.find(row => row.label === 'Kubernetes')).toBeUndefined();

    const enPronounPreferredGroupReport = analyzeJdCorpus([
      jdItem('en-they-preferred', 'Backend Engineer', 'Requirements: Python, Docker and Kubernetes (they are preferred).'),
    ]);
    expect(enPronounPreferredGroupReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(enPronounPreferredGroupReport.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 1 });
    expect(enPronounPreferredGroupReport.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, preferredCount: 1 });

    const zhPronounGroupWaiverReport = analyzeJdCorpus([
      jdItem('zh-zhexie-waive', 'Backend Engineer', '任职要求：Java，Docker 和 Kubernetes（这些均不作硬性要求）。'),
    ]);
    expect(zhPronounGroupWaiverReport.leaderboard.map(row => row.label)).toEqual(['Java']);
    expect(zhPronounGroupWaiverReport.leaderboard[0]).toMatchObject({ requiredCount: 1, preferredCount: 0 });

    const curlyArentJd = 'Requirements: Python, Docker and Kubernetes (they aren’t required).';
    const curlyArentPostings = [
      jdItem('curly-arent-1', 'Backend Engineer', curlyArentJd),
      jdItem('curly-arent-2', 'Backend Engineer', curlyArentJd),
    ];
    const curlyArentReport = analyzeJdCorpus(curlyArentPostings);
    expect(curlyArentReport.leaderboard.map(row => row.label)).toEqual(['Python']);
    expect(curlyArentReport.leaderboard[0]).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(curlyArentReport.leaderboard[0]!.sampleQuotes[0]!.text).toContain('aren’t');
    expect(curlyArentJd.includes(curlyArentReport.leaderboard[0]!.sampleQuotes[0]!.text)).toBe(true);
    expect(curlyArentReport.pairBoard).toEqual([]);
    expect(analyzeJdCorpus(curlyArentPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);

    const curlyCantJd = 'Requirements: Python, Docker and Kubernetes (they can’t be required).';
    const curlyCantPostings = [
      jdItem('curly-cant-1', 'Backend Engineer', curlyCantJd),
      jdItem('curly-cant-2', 'Backend Engineer', curlyCantJd),
    ];
    const curlyCantReport = analyzeJdCorpus(curlyCantPostings);
    expect(curlyCantReport.leaderboard.map(row => row.label)).toEqual(['Python']);
    expect(curlyCantReport.leaderboard[0]).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(curlyCantReport.leaderboard[0]!.sampleQuotes[0]!.text).toContain('can’t');
    expect(curlyCantReport.pairBoard).toEqual([]);
    expect(analyzeJdCorpus(curlyCantPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);

    const quantifierNounPostings = [
      jdItem('neither-these-tech-1', 'Backend Engineer', 'Requirements: Python, Docker and Kubernetes (neither of these technologies is required).'),
      jdItem('neither-these-tech-2', 'Backend Engineer', 'Requirements: Python, Docker and Kubernetes (neither of these technologies is required).'),
    ];
    const quantifierNounReport = analyzeJdCorpus(quantifierNounPostings);
    expect(quantifierNounReport.leaderboard.map(row => row.label)).toEqual(['Python']);
    expect(quantifierNounReport.leaderboard[0]).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(quantifierNounReport.pairBoard).toEqual([]);
    expect(analyzeJdCorpus(quantifierNounPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);

    const singularNounWaiverReport = analyzeJdCorpus([
      jdItem('this-tech-single', 'Backend Engineer', 'Requirements: Python, Docker and Kubernetes (this technology isn’t required).'),
    ]);
    expect(singularNounWaiverReport.leaderboard.map(row => row.label).sort()).toEqual(['Docker', 'Python']);
    expect(singularNounWaiverReport.leaderboard.find(row => row.label === 'Kubernetes')).toBeUndefined();

    const zhNounGroupWaiverReport = analyzeJdCorpus([
      jdItem('zh-two-tech', 'Backend Engineer', '任职要求：Java、Docker 和 Kubernetes（这两项技术不作硬性要求）。'),
    ]);
    expect(zhNounGroupWaiverReport.leaderboard.map(row => row.label)).toEqual(['Java']);
    expect(zhNounGroupWaiverReport.leaderboard[0]).toMatchObject({ requiredCount: 1, preferredCount: 0 });

    const namedParenWaiverJd = 'Requirements: Python, Docker and Kubernetes (Docker isn’t required).';
    const namedParenWaiverPostings = [
      jdItem('named-paren-en-1', 'Backend Engineer', namedParenWaiverJd),
      jdItem('named-paren-en-2', 'Backend Engineer', namedParenWaiverJd),
    ];
    const namedParenWaiverReport = analyzeJdCorpus(namedParenWaiverPostings);
    expect(namedParenWaiverReport.leaderboard.map(row => row.label).sort()).toEqual(['Kubernetes', 'Python']);
    expect(namedParenWaiverReport.leaderboard.find(row => row.label === 'Docker')).toBeUndefined();
    expect(namedParenWaiverReport.leaderboard.find(row => row.label === 'Python')!.sampleQuotes[0]!.text).toContain('Docker isn’t required');
    expect(analyzeJdCorpus(namedParenWaiverPostings, { priorityFilter: 'required' }).pairBoard.map(row => row.label)).toEqual(['Kubernetes + Python']);

    const namedParenZhPostings = [
      jdItem('named-paren-zh-1', 'Backend Engineer', '任职要求：Python、Docker 和 Kubernetes（Docker不作硬性要求）。'),
      jdItem('named-paren-zh-2', 'Backend Engineer', '任职要求：Python、Docker 和 Kubernetes（Docker不作硬性要求）。'),
    ];
    const namedParenZhReport = analyzeJdCorpus(namedParenZhPostings);
    expect(namedParenZhReport.leaderboard.map(row => row.label).sort()).toEqual(['Kubernetes', 'Python']);
    expect(namedParenZhReport.leaderboard.find(row => row.label === 'Docker')).toBeUndefined();
    expect(analyzeJdCorpus(namedParenZhPostings, { priorityFilter: 'required' }).pairBoard.map(row => row.label)).toEqual(['Kubernetes + Python']);

    const namedParenMultiPostings = [
      jdItem('named-paren-multi-1', 'Backend Engineer', 'Requirements: Python, Docker and Kubernetes (Docker and Kubernetes are not required).'),
      jdItem('named-paren-multi-2', 'Backend Engineer', 'Requirements: Python, Docker and Kubernetes (Docker and Kubernetes are not required).'),
    ];
    expect(analyzeJdCorpus(namedParenMultiPostings).leaderboard.map(row => row.label)).toEqual(['Python']);
    expect(analyzeJdCorpus(namedParenMultiPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);

    const latterTwoWaiverPostings = [
      jdItem('latter-two-waive-1', 'Backend Engineer', 'Requirements: Python, Docker and Kubernetes (the latter two technologies are not required).'),
      jdItem('latter-two-waive-2', 'Backend Engineer', 'Requirements: Python, Docker and Kubernetes (the latter two technologies are not required).'),
    ];
    const latterTwoWaiverReport = analyzeJdCorpus(latterTwoWaiverPostings);
    expect(latterTwoWaiverReport.leaderboard.map(row => row.label)).toEqual(['Python']);
    expect(latterTwoWaiverReport.leaderboard[0]).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(latterTwoWaiverReport.pairBoard).toEqual([]);
    expect(analyzeJdCorpus(latterTwoWaiverPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);

    const latterTwoPrefPostings = [
      jdItem('latter-two-pref-1', 'Backend Engineer', 'Requirements: Python, Docker and Kubernetes (the latter two technologies are preferred).'),
      jdItem('latter-two-pref-2', 'Backend Engineer', 'Requirements: Python, Docker and Kubernetes (the latter two technologies are preferred).'),
    ];
    const latterTwoPrefReport = analyzeJdCorpus(latterTwoPrefPostings);
    expect(latterTwoPrefReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(latterTwoPrefReport.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(latterTwoPrefReport.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(analyzeJdCorpus(latterTwoPrefPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);
    expect(analyzeJdCorpus(latterTwoPrefPostings, { priorityFilter: 'preferred' }).pairBoard.map(row => row.label)).toEqual(['Docker + Kubernetes']);

    const parenCommaNamedWaiveJd = 'Requirements: Python, Docker and Kubernetes (Docker, Kubernetes are not required).';
    const parenCommaNamedWaivePostings = [
      jdItem('paren-comma-waive-1', 'Backend Engineer', parenCommaNamedWaiveJd),
      jdItem('paren-comma-waive-2', 'Backend Engineer', parenCommaNamedWaiveJd),
    ];
    const parenCommaNamedWaiveReport = analyzeJdCorpus(parenCommaNamedWaivePostings);
    expect(parenCommaNamedWaiveReport.leaderboard.map(row => row.label)).toEqual(['Python']);
    expect(parenCommaNamedWaiveReport.leaderboard[0]).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(parenCommaNamedWaiveJd.includes(parenCommaNamedWaiveReport.leaderboard[0]!.sampleQuotes[0]!.text)).toBe(true);
    expect(analyzeJdCorpus(parenCommaNamedWaivePostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);

    const parenMixedOverrideJd = 'Requirements: Python, Docker and Kubernetes (Docker is not required, and Kubernetes is preferred).';
    const parenMixedOverridePostings = [
      jdItem('paren-mixed-override-1', 'Backend Engineer', parenMixedOverrideJd),
      jdItem('paren-mixed-override-2', 'Backend Engineer', parenMixedOverrideJd),
    ];
    const parenMixedOverrideReport = analyzeJdCorpus(parenMixedOverridePostings);
    expect(parenMixedOverrideReport.leaderboard.map(row => row.label).sort()).toEqual(['Kubernetes', 'Python']);
    expect(parenMixedOverrideReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(parenMixedOverrideReport.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(parenMixedOverrideReport.leaderboard.find(row => row.label === 'Docker')).toBeUndefined();
    expect(analyzeJdCorpus(parenMixedOverridePostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);
    expect(analyzeJdCorpus(parenMixedOverridePostings, { priorityFilter: 'preferred' }).pairBoard).toEqual([]);
    for (const row of parenMixedOverrideReport.leaderboard) {
      for (const quote of row.sampleQuotes) {
        expect(parenMixedOverrideJd.includes(quote.text)).toBe(true);
      }
    }

    const lastThreeWaiveJd = 'Requirements: Python, Docker, Kubernetes and Terraform (the last three tools are not required).';
    const lastThreeWaivePostings = [
      jdItem('last-three-waive-1', 'Backend Engineer', lastThreeWaiveJd),
      jdItem('last-three-waive-2', 'Backend Engineer', lastThreeWaiveJd),
    ];
    const lastThreeWaiveReport = analyzeJdCorpus(lastThreeWaivePostings);
    expect(lastThreeWaiveReport.leaderboard.map(row => row.label)).toEqual(['Python']);
    expect(lastThreeWaiveReport.leaderboard[0]).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(analyzeJdCorpus(lastThreeWaivePostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);

    const lastThreePrefJd = 'Requirements: Python, Docker, Kubernetes and Terraform (the last three tools are preferred).';
    const lastThreePrefPostings = [
      jdItem('last-three-pref-1', 'Backend Engineer', lastThreePrefJd),
      jdItem('last-three-pref-2', 'Backend Engineer', lastThreePrefJd),
    ];
    const lastThreePrefReport = analyzeJdCorpus(lastThreePrefPostings);
    expect(lastThreePrefReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(lastThreePrefReport.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(lastThreePrefReport.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(analyzeJdCorpus(lastThreePrefPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);
    expect(analyzeJdCorpus(lastThreePrefPostings, { priorityFilter: 'preferred' }).pairBoard.map(row => row.label)).toEqual(['Docker + Kubernetes']);

    const lastThreeFourSkillsPrefPostings = [
      jdItem('last-three-4-pref-1', 'Backend Engineer', 'Requirements: Python, Docker, Kubernetes and Redis (the last three tools are preferred).'),
      jdItem('last-three-4-pref-2', 'Backend Engineer', 'Requirements: Python, Docker, Kubernetes and Redis (the last three tools are preferred).'),
    ];
    expect(analyzeJdCorpus(lastThreeFourSkillsPrefPostings, { priorityFilter: 'required' }).leaderboard.map(row => row.label)).toEqual(['Python']);
    expect(analyzeJdCorpus(lastThreeFourSkillsPrefPostings, { priorityFilter: 'preferred' }).leaderboard.map(row => row.label).sort()).toEqual(['Docker', 'Kubernetes', 'Redis']);
    expect(analyzeJdCorpus(lastThreeFourSkillsPrefPostings, { priorityFilter: 'preferred' }).pairBoard.map(row => row.label).sort()).toEqual([
      'Docker + Kubernetes',
      'Docker + Redis',
      'Kubernetes + Redis',
    ]);

    const parenSemicolonOverrideJd = 'Requirements: Python, Docker and Kubernetes (Docker is not required; Kubernetes is preferred).';
    const parenSemicolonOverridePostings = [
      jdItem('paren-semi-override-1', 'Backend Engineer', parenSemicolonOverrideJd),
      jdItem('paren-semi-override-2', 'Backend Engineer', parenSemicolonOverrideJd),
    ];
    const parenSemicolonOverrideReport = analyzeJdCorpus(parenSemicolonOverridePostings);
    expect(parenSemicolonOverrideReport.leaderboard.map(row => row.label).sort()).toEqual(['Kubernetes', 'Python']);
    expect(parenSemicolonOverrideReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(parenSemicolonOverrideReport.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(parenSemicolonOverrideReport.leaderboard.find(row => row.label === 'Docker')).toBeUndefined();
    expect(analyzeJdCorpus(parenSemicolonOverridePostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);
    expect(analyzeJdCorpus(parenSemicolonOverridePostings, { priorityFilter: 'preferred' }).pairBoard).toEqual([]);
    for (const row of parenSemicolonOverrideReport.leaderboard) {
      for (const quote of row.sampleQuotes) {
        expect(parenSemicolonOverrideJd.includes(quote.text)).toBe(true);
      }
    }

    const zhDunhaoLastThreePrefJd = '任职要求：Python、Docker、Kubernetes 和 Redis（最后三项加分）。';
    const zhDunhaoLastThreePrefPostings = [
      jdItem('zh-dunhao-last3-pref-1', 'Backend Engineer', zhDunhaoLastThreePrefJd),
      jdItem('zh-dunhao-last3-pref-2', 'Backend Engineer', zhDunhaoLastThreePrefJd),
    ];
    const zhDunhaoLastThreePrefReport = analyzeJdCorpus(zhDunhaoLastThreePrefPostings);
    expect(zhDunhaoLastThreePrefReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(zhDunhaoLastThreePrefReport.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(zhDunhaoLastThreePrefReport.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(zhDunhaoLastThreePrefReport.leaderboard.find(row => row.label === 'Redis')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(analyzeJdCorpus(zhDunhaoLastThreePrefPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);
    expect(analyzeJdCorpus(zhDunhaoLastThreePrefPostings, { priorityFilter: 'preferred' }).pairBoard.map(row => row.label).sort()).toEqual([
      'Docker + Kubernetes',
      'Docker + Redis',
      'Kubernetes + Redis',
    ]);

    const zhSemicolonOverridePostings = [
      jdItem('zh-semi-override-1', 'Backend Engineer', '任职要求：Python、Docker 和 Kubernetes（Docker 不作硬性要求；Kubernetes 加分）。'),
      jdItem('zh-semi-override-2', 'Backend Engineer', '任职要求：Python、Docker 和 Kubernetes（Docker 不作硬性要求；Kubernetes 加分）。'),
    ];
    expect(analyzeJdCorpus(zhSemicolonOverridePostings).leaderboard.map(row => row.label).sort()).toEqual(['Kubernetes', 'Python']);
    expect(analyzeJdCorpus(zhSemicolonOverridePostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);

    for (const [tag, multilineJd] of [
      ['lf', 'Requirements: Python, Docker and Kubernetes (Docker is not required;\nKubernetes is preferred).'],
      ['crlf', 'Requirements: Python, Docker and Kubernetes (Docker is not required;\r\nKubernetes is preferred).'],
      ['zh-lf', '任职要求：Python、Docker 和 Kubernetes（Docker 不作硬性要求；\nKubernetes 加分）。'],
      ['zh-crlf', '任职要求：Python、Docker 和 Kubernetes（Docker 不作硬性要求；\r\nKubernetes 加分）。'],
    ] as const) {
      const posts = [
        jdItem(`multiline-paren-${tag}-1`, 'Backend Engineer', multilineJd),
        jdItem(`multiline-paren-${tag}-2`, 'Backend Engineer', multilineJd),
      ];
      const report = analyzeJdCorpus(posts);
      expect(report.leaderboard.map(row => row.label).sort()).toEqual(['Kubernetes', 'Python']);
      expect(report.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
      expect(report.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
      expect(report.leaderboard.find(row => row.label === 'Docker')).toBeUndefined();
      expect(analyzeJdCorpus(posts, { priorityFilter: 'required' }).pairBoard).toEqual([]);
      expect(analyzeJdCorpus(posts, { priorityFilter: 'preferred' }).pairBoard).toEqual([]);
      for (const row of report.leaderboard) {
        for (const quote of row.sampleQuotes) {
          expect(multilineJd.includes(quote.text)).toBe(true);
        }
      }
    }

    const unclosedParenRecoveryReport = analyzeJdCorpus([
      jdItem('unclosed-paren-1', 'Backend Engineer', 'Requirements: Python (unclosed note\nPreferred: Kubernetes'),
    ]);
    expect(unclosedParenRecoveryReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(unclosedParenRecoveryReport.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, preferredCount: 1 });

    const nestedParenOverrideJd = 'Requirements: Python, Docker and Kubernetes (Docker is not required; Kubernetes is preferred (production experience)).';
    const nestedParenOverridePostings = [
      jdItem('nested-paren-override-1', 'Backend Engineer', nestedParenOverrideJd),
      jdItem('nested-paren-override-2', 'Backend Engineer', nestedParenOverrideJd),
    ];
    const nestedParenOverrideReport = analyzeJdCorpus(nestedParenOverridePostings);
    expect(nestedParenOverrideReport.leaderboard.map(row => row.label).sort()).toEqual(['Kubernetes', 'Python']);
    expect(nestedParenOverrideReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(nestedParenOverrideReport.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(nestedParenOverrideReport.leaderboard.find(row => row.label === 'Docker')).toBeUndefined();
    expect(analyzeJdCorpus(nestedParenOverridePostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);
    expect(analyzeJdCorpus(nestedParenOverridePostings, { priorityFilter: 'preferred' }).pairBoard).toEqual([]);
    for (const row of nestedParenOverrideReport.leaderboard) {
      for (const quote of row.sampleQuotes) {
        expect(nestedParenOverrideJd.includes(quote.text)).toBe(true);
      }
    }

    const nestedWaiverOnlyPostings = [
      jdItem('nested-waiver-only-1', 'Backend Engineer', 'Requirements: Python, Docker and Kubernetes (Docker (v2) is not required).'),
      jdItem('nested-waiver-only-2', 'Backend Engineer', 'Requirements: Python, Docker and Kubernetes (Docker (v2) is not required).'),
    ];
    expect(analyzeJdCorpus(nestedWaiverOnlyPostings).leaderboard.map(row => row.label).sort()).toEqual(['Kubernetes', 'Python']);
    expect(analyzeJdCorpus(nestedWaiverOnlyPostings, { priorityFilter: 'required' }).pairBoard.map(row => row.label)).toEqual(['Kubernetes + Python']);

    for (const [tag, headingInParenJd] of [
      ['lf', 'Requirements: Python (production experience;\nPreferred: Kubernetes).\nDocker'],
      ['crlf', 'Requirements: Python (production experience;\r\nPreferred: Kubernetes).\r\nDocker'],
      ['zh-lf', '任职要求：Python（生产经验；\n加分项：Kubernetes）。\nDocker'],
      ['zh-crlf', '任职要求：Python（生产经验；\r\n加分项：Kubernetes）。\r\nDocker'],
      ['zh-opt', '任职要求：Python（生产经验；\n可选项：Kubernetes）。\nDocker'],
    ] as const) {
      const posts = [
        jdItem(`heading-in-paren-${tag}-1`, 'Backend Engineer', headingInParenJd),
        jdItem(`heading-in-paren-${tag}-2`, 'Backend Engineer', headingInParenJd),
      ];
      const report = analyzeJdCorpus(posts);
      expect(report.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
      expect(report.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
      expect(report.leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
      expect(analyzeJdCorpus(posts, { priorityFilter: 'required' }).pairBoard.map(row => row.label)).toEqual(['Docker + Python']);
      expect(analyzeJdCorpus(posts, { priorityFilter: 'preferred' }).pairBoard).toEqual([]);
      for (const row of report.leaderboard) {
        expect(row.sampleQuotes.length).toBeGreaterThan(0);
        for (const quote of row.sampleQuotes) {
          expect(headingInParenJd.includes(quote.text)).toBe(true);
        }
      }
    }

    const nestedPrefReqPrefJd = 'Preferred: Python (Docker is required (Kubernetes is preferred)).';
    const nestedPrefReqPrefPostings = [
      jdItem('nested-pref-req-pref-1', 'Backend Engineer', nestedPrefReqPrefJd),
      jdItem('nested-pref-req-pref-2', 'Backend Engineer', nestedPrefReqPrefJd),
    ];
    const nestedPrefReqPrefReport = analyzeJdCorpus(nestedPrefReqPrefPostings);
    const nestedDockerRow = nestedPrefReqPrefReport.leaderboard.find(row => row.label === 'Docker');
    const nestedK8sRow = nestedPrefReqPrefReport.leaderboard.find(row => row.label === 'Kubernetes');
    const nestedPyRow = nestedPrefReqPrefReport.leaderboard.find(row => row.label === 'Python');
    expect(nestedDockerRow).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(nestedK8sRow).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(nestedPyRow).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(nestedDockerRow!.sampleQuotes[0]!.text).toBe('Docker is required');
    expect(nestedK8sRow!.sampleQuotes[0]!.text).toBe('Kubernetes is preferred');
    expect(nestedPrefReqPrefJd.includes(nestedDockerRow!.sampleQuotes[0]!.text)).toBe(true);
    expect(nestedPrefReqPrefJd.includes(nestedK8sRow!.sampleQuotes[0]!.text)).toBe(true);
    expect(analyzeJdCorpus(nestedPrefReqPrefPostings, { priorityFilter: 'required' }).pairBoard).toEqual([]);
    expect(analyzeJdCorpus(nestedPrefReqPrefPostings, { priorityFilter: 'preferred' }).pairBoard.map(row => row.label)).toEqual(['Kubernetes + Python']);

    const nestedReqPrefReqPostings = [
      jdItem('nested-req-pref-req-1', 'Backend Engineer', 'Requirements: Python (Kubernetes is preferred (Docker is required)).'),
      jdItem('nested-req-pref-req-2', 'Backend Engineer', 'Requirements: Python (Kubernetes is preferred (Docker is required)).'),
    ];
    expect(analyzeJdCorpus(nestedReqPrefReqPostings).leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(analyzeJdCorpus(nestedReqPrefReqPostings).leaderboard.find(row => row.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, preferredCount: 2 });
    expect(analyzeJdCorpus(nestedReqPrefReqPostings, { priorityFilter: 'required' }).pairBoard.map(row => row.label)).toEqual(['Docker + Python']);

    for (const [tag, respInParenJd] of [
      ['lf', 'Requirements: Python (production experience;\nResponsibilities: Deploy Kubernetes).\nDocker'],
      ['crlf', 'Requirements: Python (production experience;\r\nResponsibilities: Deploy Kubernetes).\r\nDocker'],
    ] as const) {
      const posts = [
        jdItem(`resp-in-paren-${tag}-1`, 'Backend Engineer', respInParenJd),
        jdItem(`resp-in-paren-${tag}-2`, 'Backend Engineer', respInParenJd),
      ];
      const report = analyzeJdCorpus(posts);
      expect(report.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
      expect(report.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
      const k8sRow = report.leaderboard.find(row => row.label === 'Kubernetes');
      expect(k8sRow).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
      expect(analyzeJdCorpus(posts, { priorityFilter: 'required' }).pairBoard.map(row => row.label)).toEqual(['Docker + Python']);
      expect(analyzeJdCorpus(posts, { priorityFilter: 'responsibility' }).pairBoard).toEqual([]);
      const k8sReqDrilldown = extractDrilldownQuotes(report, {
        postingIds: posts.map(p => p.id),
        requirementIds: [k8sRow!.id],
        priority: 'required',
      });
      expect(k8sReqDrilldown.quotesByPostingId).toEqual({});
      const k8sRespDrilldown = extractDrilldownQuotes(report, {
        postingIds: posts.map(p => p.id),
        requirementIds: [k8sRow!.id],
        priority: 'responsibility',
      });
      for (const post of posts) {
        expect(k8sRespDrilldown.quotesByPostingId[post.id]).toEqual([
          expect.objectContaining({ text: 'Deploy Kubernetes', priority: 'responsibility' }),
        ]);
        expect(respInParenJd.includes('Deploy Kubernetes')).toBe(true);
      }
    }

    const zhDotOptInParenJd = '任职要求：Python（生产经验。可选项：Kubernetes）。Docker';
    const zhDotOptInParenPostings = [
      jdItem('zh-dot-opt-1', 'Backend Engineer', zhDotOptInParenJd),
      jdItem('zh-dot-opt-2', 'Backend Engineer', zhDotOptInParenJd),
    ];
    const zhDotOptReport = analyzeJdCorpus(zhDotOptInParenPostings);
    expect(zhDotOptReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    expect(zhDotOptReport.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 2, preferredCount: 0 });
    const zhOptK8sRow = zhDotOptReport.leaderboard.find(row => row.label === 'Kubernetes');
    expect(zhOptK8sRow).toMatchObject({ requiredCount: 0, responsibilityCount: 0, preferredCount: 2 });
    expect(analyzeJdCorpus(zhDotOptInParenPostings, { priorityFilter: 'required' }).pairBoard.map(row => row.label)).toEqual(['Docker + Python']);
    expect(analyzeJdCorpus(zhDotOptInParenPostings, { priorityFilter: 'preferred' }).pairBoard).toEqual([]);
    expect(extractDrilldownQuotes(zhDotOptReport, {
      postingIds: zhDotOptInParenPostings.map(p => p.id),
      requirementIds: [zhOptK8sRow!.id],
      priority: 'required',
    }).quotesByPostingId).toEqual({});
    const zhOptK8sPrefDrilldown = extractDrilldownQuotes(zhDotOptReport, {
      postingIds: zhDotOptInParenPostings.map(p => p.id),
      requirementIds: [zhOptK8sRow!.id],
      priority: 'preferred',
    });
    for (const post of zhDotOptInParenPostings) {
      expect(zhOptK8sPrefDrilldown.quotesByPostingId[post.id]).toEqual([
        expect.objectContaining({ text: 'Kubernetes', priority: 'preferred' }),
      ]);
    }

    const respOuterMixedInnerPostings = [
      jdItem('resp-outer-1', 'Backend Engineer', 'Responsibilities: Build Go services (Requirements: Python;\nPreferred: Redis).\nDeploy Docker'),
      jdItem('resp-outer-2', 'Backend Engineer', 'Responsibilities: Build Go services (Requirements: Python;\nPreferred: Redis).\nDeploy Docker'),
    ];
    const respOuterReport = analyzeJdCorpus(respOuterMixedInnerPostings);
    expect(respOuterReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
    expect(respOuterReport.leaderboard.find(row => row.label === 'Redis')).toMatchObject({ requiredCount: 0, responsibilityCount: 0, preferredCount: 2 });
    expect(respOuterReport.leaderboard.find(row => row.label === 'Go')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(respOuterReport.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(analyzeJdCorpus(respOuterMixedInnerPostings, { priorityFilter: 'responsibility' }).pairBoard.map(row => row.label)).toEqual(['Docker + Go']);

    const bareReqParenJd = 'Python (Requirements: Docker).';
    const bareReqParenPosts = [jdItem('bare-req-paren-1', 'Backend Engineer', bareReqParenJd)];
    const bareReqParenReport = analyzeJdCorpus(bareReqParenPosts);
    const bareDockerRow = bareReqParenReport.leaderboard.find(row => row.label === 'Docker');
    expect(bareDockerRow).toMatchObject({ requiredCount: 1, responsibilityCount: 0, preferredCount: 0 });
    expect(bareReqParenReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 0, responsibilityCount: 1, preferredCount: 0 });
    expect(extractDrilldownQuotes(bareReqParenReport, {
      postingIds: ['bare-req-paren-1'],
      requirementIds: [bareDockerRow!.id],
      priority: 'required',
    }).quotesByPostingId['bare-req-paren-1']).toEqual([
      expect.objectContaining({ text: 'Docker', priority: 'required' }),
    ]);

    const respReqParenJd = 'Responsibilities: Build Go services (Python is required).';
    const respReqParenPosts = [jdItem('resp-req-paren-1', 'Backend Engineer', respReqParenJd)];
    const respReqParenReport = analyzeJdCorpus(respReqParenPosts);
    const respPyRow = respReqParenReport.leaderboard.find(row => row.label === 'Python');
    expect(respPyRow).toMatchObject({ requiredCount: 1, responsibilityCount: 0, preferredCount: 0 });
    expect(respReqParenReport.leaderboard.find(row => row.label === 'Go')).toMatchObject({ requiredCount: 0, responsibilityCount: 1, preferredCount: 0 });
    expect(extractDrilldownQuotes(respReqParenReport, {
      postingIds: ['resp-req-paren-1'],
      requirementIds: [respPyRow!.id],
      priority: 'required',
    }).quotesByPostingId['resp-req-paren-1']).toEqual([
      expect.objectContaining({ text: 'Python is required', priority: 'required' }),
    ]);

    const sameSkillReqRespJd = 'Requirements: Kubernetes (Responsibilities: Deploy Kubernetes).';
    const sameSkillReqRespPosts = [jdItem('same-skill-rr-1', 'Backend Engineer', sameSkillReqRespJd)];
    const sameSkillReqRespReport = analyzeJdCorpus(sameSkillReqRespPosts);
    const sameK8sRow = sameSkillReqRespReport.leaderboard.find(row => row.label === 'Kubernetes');
    expect(sameK8sRow).toMatchObject({ requiredCount: 1, responsibilityCount: 1, preferredCount: 0 });
    expect(extractDrilldownQuotes(sameSkillReqRespReport, {
      postingIds: ['same-skill-rr-1'],
      requirementIds: [sameK8sRow!.id],
      priority: 'required',
    }).quotesByPostingId['same-skill-rr-1']).toEqual([
      expect.objectContaining({ text: 'Kubernetes', priority: 'required' }),
    ]);
    expect(extractDrilldownQuotes(sameSkillReqRespReport, {
      postingIds: ['same-skill-rr-1'],
      requirementIds: [sameK8sRow!.id],
      priority: 'responsibility',
    }).quotesByPostingId['same-skill-rr-1']).toEqual([
      expect.objectContaining({ text: 'Deploy Kubernetes', priority: 'responsibility' }),
    ]);

    const companyCountTieReport = analyzeJdCorpus(
      [jdItem('company-tie-1', 'Backend Engineer', 'Requirements: Python.\nPreferred: Docker.')],
      { rankBy: 'company_count' },
    );
    expect(companyCountTieReport.leaderboard.map(row => row.label)).toEqual(['Python', 'Docker']);

    for (const [tag, soloParenJd, skill, expectedPriority, expectedQuote] of [
      ['en-no-dot', 'Responsibilities: (Requirements: Docker)', 'Docker', 'required', 'Docker'],
      ['en-dot', 'Responsibilities: (Requirements: Docker).', 'Docker', 'required', 'Docker'],
      ['zh-dot', '任职要求：（岗位职责：部署 Kubernetes）。', 'Kubernetes', 'responsibility', '部署 Kubernetes'],
      ['zh-no-dot', '任职要求：（岗位职责：部署 Kubernetes）', 'Kubernetes', 'responsibility', '部署 Kubernetes'],
    ] as const) {
      const id = `solo-paren-${tag}`;
      const report = analyzeJdCorpus([jdItem(id, 'Backend Engineer', soloParenJd)]);
      const row = report.leaderboard.find(entry => entry.label === skill);
      expect(row).toMatchObject({
        requiredCount: expectedPriority === 'required' ? 1 : 0,
        responsibilityCount: expectedPriority === 'responsibility' ? 1 : 0,
        preferredCount: 0,
      });
      expect(extractDrilldownQuotes(report, {
        postingIds: [id],
        requirementIds: [row!.id],
        priority: expectedPriority,
      }).quotesByPostingId[id]).toEqual([
        expect.objectContaining({ text: expectedQuote, priority: expectedPriority }),
      ]);
    }

    for (const [tag, respCommaJd, expectedPyQuote] of [
      ['en', 'Responsibilities: Build Go services, Python is required.', 'Python is required.'],
      ['zh', '岗位职责：开发 Go 服务，必须熟悉 Python。', '必须熟悉 Python'],
    ] as const) {
      const id = `resp-comma-req-${tag}`;
      const report = analyzeJdCorpus([jdItem(id, 'Backend Engineer', respCommaJd)]);
      const pyRow = report.leaderboard.find(entry => entry.label === 'Python');
      const goRow = report.leaderboard.find(entry => entry.label === 'Go');
      expect(pyRow).toMatchObject({ requiredCount: 1, responsibilityCount: 0, preferredCount: 0 });
      expect(goRow).toMatchObject({ requiredCount: 0, responsibilityCount: 1, preferredCount: 0 });
      expect(extractDrilldownQuotes(report, {
        postingIds: [id],
        requirementIds: [pyRow!.id],
        priority: 'required',
      }).quotesByPostingId[id]).toEqual([
        expect.objectContaining({ text: expectedPyQuote, priority: 'required' }),
      ]);
      expect(extractDrilldownQuotes(report, {
        postingIds: [id],
        requirementIds: [goRow!.id],
        priority: 'responsibility',
      }).quotesByPostingId[id]).toHaveLength(1);
    }

    for (const [tag, threeWayJd, goQuote, pyQuote, dockerQuote] of [
      ['en', 'Responsibilities: Build Go services, Python is required (Docker is preferred).', 'Build Go services', 'Python is required', 'Docker is preferred'],
      ['zh', '岗位职责：开发 Go 服务，必须熟悉 Python（Docker 加分）。', '开发 Go 服务', '必须熟悉 Python', 'Docker 加分'],
    ] as const) {
      const id = `resp-three-way-${tag}`;
      const report = analyzeJdCorpus([jdItem(id, 'Backend Engineer', threeWayJd)]);
      const goRow = report.leaderboard.find(entry => entry.label === 'Go');
      const pyRow = report.leaderboard.find(entry => entry.label === 'Python');
      const dockerRow = report.leaderboard.find(entry => entry.label === 'Docker');
      expect(goRow).toMatchObject({ requiredCount: 0, responsibilityCount: 1, preferredCount: 0 });
      expect(pyRow).toMatchObject({ requiredCount: 1, responsibilityCount: 0, preferredCount: 0 });
      expect(dockerRow).toMatchObject({ requiredCount: 0, responsibilityCount: 0, preferredCount: 1 });
      expect(extractDrilldownQuotes(report, { postingIds: [id], requirementIds: [goRow!.id], priority: 'responsibility' }).quotesByPostingId[id]).toEqual([
        expect.objectContaining({ text: goQuote, priority: 'responsibility' }),
      ]);
      expect(extractDrilldownQuotes(report, { postingIds: [id], requirementIds: [pyRow!.id], priority: 'required' }).quotesByPostingId[id]).toEqual([
        expect.objectContaining({ text: pyQuote, priority: 'required' }),
      ]);
      expect(extractDrilldownQuotes(report, { postingIds: [id], requirementIds: [dockerRow!.id], priority: 'preferred' }).quotesByPostingId[id]).toEqual([
        expect.objectContaining({ text: dockerQuote, priority: 'preferred' }),
      ]);
    }

    for (const [tag, qualJd, expectedDockerQuote] of [
      ['zh', '岗位职责：开发 Go 服务，必须具备 Docker 部署经验。', '必须具备 Docker 部署经验'],
      ['en', 'Responsibilities: Build Go services, must know how to deploy Docker.', 'must know how to deploy Docker.'],
    ] as const) {
      const id = `qual-with-duty-verb-${tag}`;
      const report = analyzeJdCorpus([jdItem(id, 'Backend Engineer', qualJd)]);
      const dockerRow = report.leaderboard.find(entry => entry.label === 'Docker');
      const goRow = report.leaderboard.find(entry => entry.label === 'Go');
      expect(dockerRow).toMatchObject({ requiredCount: 1, responsibilityCount: 0, preferredCount: 0 });
      expect(goRow).toMatchObject({ requiredCount: 0, responsibilityCount: 1, preferredCount: 0 });
      expect(extractDrilldownQuotes(report, { postingIds: [id], requirementIds: [dockerRow!.id], priority: 'required' }).quotesByPostingId[id]).toEqual([
        expect.objectContaining({ text: expectedDockerQuote, priority: 'required' }),
      ]);
    }

    for (const [tag, dutyJd] of [
      ['en', 'Responsibilities: Build Go services, must deploy Docker.'],
      ['zh', '岗位职责：开发 Go 服务，必须部署 Docker。'],
      ['en-req-to-deploy', 'Responsibilities: Build Go services, candidates are required to deploy Docker.'],
    ] as const) {
      const id = `genuine-duty-must-${tag}`;
      const report = analyzeJdCorpus([jdItem(id, 'Backend Engineer', dutyJd)]);
      expect(report.leaderboard.find(entry => entry.label === 'Docker')).toMatchObject({ requiredCount: 0, responsibilityCount: 1, preferredCount: 0 });
      expect(report.leaderboard.find(entry => entry.label === 'Go')).toMatchObject({ requiredCount: 0, responsibilityCount: 1, preferredCount: 0 });
    }

    for (const [tag, qualParenDutyJd, pyQuote, dockerQuote, k8sQuote] of [
      ['en', 'Responsibilities: Must have Python experience (Docker preferred), deploy Kubernetes.', 'Must have Python experience', 'Docker preferred', 'deploy Kubernetes.'],
      ['zh', '岗位职责：必须具备 Python 开发经验（Docker 加分），部署 Kubernetes。', '必须具备 Python 开发经验', 'Docker 加分', '部署 Kubernetes'],
    ] as const) {
      const id = `qual-paren-duty-${tag}`;
      const report = analyzeJdCorpus([jdItem(id, 'Backend Engineer', qualParenDutyJd)]);
      const pyRow = report.leaderboard.find(entry => entry.label === 'Python');
      const dockerRow = report.leaderboard.find(entry => entry.label === 'Docker');
      const k8sRow = report.leaderboard.find(entry => entry.label === 'Kubernetes');
      expect(pyRow).toMatchObject({ requiredCount: 1, responsibilityCount: 0, preferredCount: 0 });
      expect(dockerRow).toMatchObject({ requiredCount: 0, responsibilityCount: 0, preferredCount: 1 });
      expect(k8sRow).toMatchObject({ requiredCount: 0, responsibilityCount: 1, preferredCount: 0 });
      expect(extractDrilldownQuotes(report, { postingIds: [id], requirementIds: [pyRow!.id], priority: 'required' }).quotesByPostingId[id]).toEqual([
        expect.objectContaining({ text: pyQuote, priority: 'required' }),
      ]);
      expect(extractDrilldownQuotes(report, { postingIds: [id], requirementIds: [dockerRow!.id], priority: 'preferred' }).quotesByPostingId[id]).toEqual([
        expect.objectContaining({ text: dockerQuote, priority: 'preferred' }),
      ]);
      expect(extractDrilldownQuotes(report, { postingIds: [id], requirementIds: [k8sRow!.id], priority: 'responsibility' }).quotesByPostingId[id]).toEqual([
        expect.objectContaining({ text: k8sQuote, priority: 'responsibility' }),
      ]);
    }

    for (const [tag, reqQualJd, expectedDockerQuote] of [
      ['en-req-to-know', 'Responsibilities: Build Go services, candidates are required to know how to deploy Docker.', 'candidates are required to know how to deploy Docker.'],
      ['zh-xu-jubei', '岗位职责：开发 Go 服务，须具备 Docker 部署经验。', '须具备 Docker 部署经验'],
    ] as const) {
      const id = `req-qual-extra-${tag}`;
      const report = analyzeJdCorpus([jdItem(id, 'Backend Engineer', reqQualJd)]);
      const dockerRow = report.leaderboard.find(entry => entry.label === 'Docker');
      const goRow = report.leaderboard.find(entry => entry.label === 'Go');
      expect(dockerRow).toMatchObject({ requiredCount: 1, responsibilityCount: 0, preferredCount: 0 });
      expect(goRow).toMatchObject({ requiredCount: 0, responsibilityCount: 1, preferredCount: 0 });
      expect(extractDrilldownQuotes(report, { postingIds: [id], requirementIds: [dockerRow!.id], priority: 'required' }).quotesByPostingId[id]).toEqual([
        expect.objectContaining({ text: expectedDockerQuote, priority: 'required' }),
      ]);
    }

    for (const [tag, coordQualJd] of [
      ['en', 'Responsibilities: Must have Python experience (Docker preferred) and knowledge of Kubernetes.'],
      ['zh', '岗位职责：须具备 Python 开发经验（Docker 加分）和 Kubernetes 部署经验。'],
    ] as const) {
      const id = `coord-qual-paren-${tag}`;
      const report = analyzeJdCorpus([jdItem(id, 'Backend Engineer', coordQualJd)]);
      const pyRow = report.leaderboard.find(entry => entry.label === 'Python');
      const k8sRow = report.leaderboard.find(entry => entry.label === 'Kubernetes');
      const dockerRow = report.leaderboard.find(entry => entry.label === 'Docker');
      expect(pyRow).toMatchObject({ requiredCount: 1, responsibilityCount: 0, preferredCount: 0 });
      expect(k8sRow).toMatchObject({ requiredCount: 1, responsibilityCount: 0, preferredCount: 0 });
      expect(dockerRow).toMatchObject({ requiredCount: 0, responsibilityCount: 0, preferredCount: 1 });
      expect(extractDrilldownQuotes(report, { postingIds: [id], requirementIds: [k8sRow!.id], priority: 'required' }).quotesByPostingId[id]).toHaveLength(1);
    }

    for (const [tag, waivedDutyJd] of [
      ['en', 'Responsibilities: Build Go services, candidates are not required to know how to deploy Docker.'],
      ['zh', '岗位职责：开发 Go 服务，不须具备 Docker 部署经验。'],
    ] as const) {
      const id = `waived-duty-qual-${tag}`;
      const report = analyzeJdCorpus([jdItem(id, 'Backend Engineer', waivedDutyJd)]);
      expect(report.leaderboard.map(entry => entry.label)).toEqual(['Go']);
      expect(report.leaderboard[0]).toMatchObject({ requiredCount: 0, responsibilityCount: 1, preferredCount: 0 });
      expect(report.leaderboard.find(entry => entry.label === 'Docker')).toBeUndefined();
    }

    const reqToTroubleshootReport = analyzeJdCorpus([
      jdItem('req-to-troubleshoot', 'Backend Engineer', 'Responsibilities: Candidates are required to troubleshoot Docker.'),
    ]);
    expect(reqToTroubleshootReport.leaderboard.find(entry => entry.label === 'Docker')).toMatchObject({
      requiredCount: 0, responsibilityCount: 1, preferredCount: 0,
    });
    const reqToKnowTroubleshootReport = analyzeJdCorpus([
      jdItem('req-to-know-troubleshoot', 'Backend Engineer', 'Responsibilities: Candidates are required to know how to troubleshoot Docker.'),
    ]);
    expect(reqToKnowTroubleshootReport.leaderboard.find(entry => entry.label === 'Docker')).toMatchObject({
      requiredCount: 1, responsibilityCount: 0, preferredCount: 0,
    });

    // v55 regressions: cross-paren `or` + comma-separated independent duty after coordinated qualification
    const orCoordItems = [
      jdItem('or-coord-1', 'Backend Engineer', 'Responsibilities: Must have Python experience (Docker preferred) or knowledge of Kubernetes.'),
      jdItem('or-coord-2', 'Backend Engineer', 'Responsibilities: Must have Python experience (Docker preferred) or knowledge of Kubernetes.'),
    ];
    const orCoordReport = analyzeJdCorpus(orCoordItems);
    expect(orCoordReport.leaderboard.find(entry => entry.label === 'Python')).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
    expect(orCoordReport.leaderboard.find(entry => entry.label === 'Kubernetes')).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
    expect(orCoordReport.leaderboard.find(entry => entry.label === 'Docker')).toMatchObject({ requiredCount: 0, responsibilityCount: 0, preferredCount: 2 });
    expect(analyzeJdCorpus(orCoordItems, { priorityFilter: 'required' }).pairBoard.map(pair => pair.label)).toEqual(['Kubernetes + Python']);

    for (const [tag, mixedTailJd] of [
      ['en', 'Responsibilities: Must have Python experience (Docker preferred) and knowledge of Kubernetes, deploy Redis.'],
      ['en-or', 'Responsibilities: Must have Python experience (Docker preferred) or knowledge of Kubernetes, and deploy Redis.'],
      ['zh', '岗位职责：须具备 Python 开发经验（Docker 加分）或 Kubernetes 部署经验，部署 Redis。'],
    ] as const) {
      const items = [
        jdItem(`mixed-tail-${tag}-1`, 'Backend Engineer', mixedTailJd),
        jdItem(`mixed-tail-${tag}-2`, 'Backend Engineer', mixedTailJd),
      ];
      const report = analyzeJdCorpus(items);
      const reqReport = analyzeJdCorpus(items, { priorityFilter: 'required' });
      const pyRow = report.leaderboard.find(entry => entry.label === 'Python');
      const k8sRow = report.leaderboard.find(entry => entry.label === 'Kubernetes');
      const dockerRow = report.leaderboard.find(entry => entry.label === 'Docker');
      const redisRow = report.leaderboard.find(entry => entry.label === 'Redis');
      expect(pyRow).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
      expect(k8sRow).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
      expect(dockerRow).toMatchObject({ requiredCount: 0, responsibilityCount: 0, preferredCount: 2 });
      expect(redisRow).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
      expect(reqReport.pairBoard.map(pair => pair.label)).toEqual(['Kubernetes + Python']);
      expect(extractDrilldownQuotes(report, { postingIds: [`mixed-tail-${tag}-1`], requirementIds: [redisRow!.id], priority: 'required' }).quotesByPostingId[`mixed-tail-${tag}-1`]).toBeUndefined();
      expect(extractDrilldownQuotes(report, { postingIds: [`mixed-tail-${tag}-1`], requirementIds: [redisRow!.id], priority: 'responsibility' }).quotesByPostingId[`mixed-tail-${tag}-1`]).toHaveLength(1);
      const reqFilter = { ...DEFAULT_JD_INSIGHTS_FILTER, priorityFilter: 'required' as const };
      const mdExport = formatJdInsightsMarkdown(reqReport, reqFilter);
      expect(mdExport).toContain('Kubernetes + Python');
      expect(mdExport).not.toContain('| Redis |');
      expect(mdExport).not.toContain('Kubernetes + Redis');
      expect(mdExport).toContain('Redis：2 岗（100%）· 必备 0 · 职责 2 · 加分 0');
      const jsonExport = buildJdInsightsExportJson(reqReport, reqFilter);
      expect(jsonExport.leaderboard.map(row => row.label)).toEqual(['Kubernetes', 'Python']);
    }

    // v55 regressions: multi-verb infinitive waivers and spaced Chinese prefix waivers
    for (const [tag, waivedJd] of [
      ['en-help-maintain', 'Responsibilities: Build Go services, candidates are not required to help maintain Docker.'],
      ['zh-spaced-xu', '岗位职责：开发 Go 服务，不须 具备 Docker 部署经验。'],
      ['zh-shulian', '岗位职责：开发 Go 服务，不须熟练掌握 Docker。'],
    ] as const) {
      const report = analyzeJdCorpus([
        jdItem(`waived-v55-${tag}-1`, 'Backend Engineer', waivedJd),
        jdItem(`waived-v55-${tag}-2`, 'Backend Engineer', waivedJd),
      ]);
      expect(report.leaderboard.map(entry => entry.label)).toEqual(['Go']);
      expect(report.leaderboard[0]).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
      expect(report.pairBoard).toEqual([]);
    }
    const waivedThenPositive = analyzeJdCorpus([
      jdItem('waived-then-pos', 'Backend Engineer', 'Requirements: Candidates are not required to help maintain Docker and must know Python.'),
    ]);
    expect(waivedThenPositive.leaderboard.map(entry => entry.label)).toEqual(['Python']);
    expect(waivedThenPositive.leaderboard[0]).toMatchObject({ requiredCount: 1, responsibilityCount: 0, preferredCount: 0 });

    // v55 regressions: `required to be responsible for` stays responsibility while `be able to` / `be familiar with` stay required
    const reqBeRespItems = [
      jdItem('req-be-resp-1', 'Backend Engineer', 'Responsibilities: Candidates are required to be responsible for troubleshooting Docker and maintaining Kubernetes.'),
      jdItem('req-be-resp-2', 'Backend Engineer', 'Responsibilities: Candidates are required to be responsible for troubleshooting Docker and maintaining Kubernetes.'),
    ];
    const reqBeRespReport = analyzeJdCorpus(reqBeRespItems);
    expect(reqBeRespReport.leaderboard.find(entry => entry.label === 'Docker')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(reqBeRespReport.leaderboard.find(entry => entry.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(reqBeRespReport.leaderboard.find(entry => entry.label === '故障排查')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(analyzeJdCorpus(reqBeRespItems, { priorityFilter: 'required' }).leaderboard).toEqual([]);
    expect(analyzeJdCorpus(reqBeRespItems, { priorityFilter: 'required' }).pairBoard).toEqual([]);

    for (const [tag, qualBeJd] of [
      ['be-able-to', 'Responsibilities: Candidates are required to be able to deploy Docker.'],
      ['be-familiar-with', 'Responsibilities: Candidates are required to be familiar with Kubernetes.'],
      ['be-highly-familiar', 'Responsibilities: Candidates are required to be highly familiar with Docker.'],
      ['be-very-proficient', 'Responsibilities: Candidates are required to be very proficient in Python.'],
    ] as const) {
      const report = analyzeJdCorpus([jdItem(`req-be-qual-${tag}`, 'Backend Engineer', qualBeJd)]);
      expect(report.leaderboard).toHaveLength(1);
      expect(report.leaderboard[0]).toMatchObject({ requiredCount: 1, responsibilityCount: 0, preferredCount: 0 });
    }

    // v56 regressions: headingless cross-paren duty tail + duty verb with trailing `skills`/`experience`
    for (const [tag, jd] of [
      ['headingless-deploy', 'Must have Python experience (Docker preferred) and knowledge of Kubernetes, deploy Redis.'],
      ['heading-maintain-skills', 'Responsibilities: Must have Python experience (Docker preferred) and knowledge of Kubernetes, maintain Redis to build team skills.'],
      ['headingless-maintain-skills', 'Must have Python experience (Docker preferred) and knowledge of Kubernetes, maintain Redis to build team skills.'],
      ['headingless-deploy-ux', 'Must have Python experience (Docker preferred) and knowledge of Kubernetes, deploy Redis to improve user experience.'],
    ] as const) {
      const items = [
        jdItem(`v56-tail-${tag}-1`, 'Backend Engineer', jd),
        jdItem(`v56-tail-${tag}-2`, 'Backend Engineer', jd),
      ];
      const report = analyzeJdCorpus(items);
      const reqReport = analyzeJdCorpus(items, { priorityFilter: 'required' });
      const redisRow = report.leaderboard.find(entry => entry.label === 'Redis');
      expect(report.leaderboard.find(entry => entry.label === 'Python')).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
      expect(report.leaderboard.find(entry => entry.label === 'Kubernetes')).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
      expect(report.leaderboard.find(entry => entry.label === 'Docker')).toMatchObject({ requiredCount: 0, responsibilityCount: 0, preferredCount: 2 });
      expect(redisRow).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
      expect(reqReport.pairBoard.map(pair => pair.label)).toEqual(['Kubernetes + Python']);
      expect(extractDrilldownQuotes(report, { postingIds: [`v56-tail-${tag}-1`], requirementIds: [redisRow!.id], priority: 'required' }).quotesByPostingId[`v56-tail-${tag}-1`]).toBeUndefined();
      const reqFilter = { ...DEFAULT_JD_INSIGHTS_FILTER, priorityFilter: 'required' as const };
      expect(formatJdInsightsMarkdown(reqReport, reqFilter)).not.toContain('| Redis |');
      expect(buildJdInsightsExportJson(reqReport, reqFilter).leaderboard.map(row => row.label)).toEqual(['Kubernetes', 'Python']);
    }

    // v56 regressions: comma-listed infinitive waivers & Chinese degree-adverb prefix waivers
    for (const [tag, waivedJd] of [
      ['en-comma-verbs', 'Requirements: Candidates are not required to help maintain, monitor and deploy Docker, but must know Python.'],
      ['en-comma-direct', 'Requirements: Do not require Docker, Kubernetes, or Redis, but must know Python.'],
      ['zh-feichang-shuxi', '候选人无需非常熟悉 Docker，但须具备 Python 开发经验。'],
      ['zh-shifen-jingtong', '候选人不需要十分精通 Docker，但必须熟悉 Python。'],
    ] as const) {
      const report = analyzeJdCorpus([
        jdItem(`v56-waive-${tag}-1`, 'Backend Engineer', waivedJd),
        jdItem(`v56-waive-${tag}-2`, 'Backend Engineer', waivedJd),
      ]);
      expect(report.leaderboard.map(entry => entry.label)).toEqual(['Python']);
      expect(report.leaderboard[0]).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
    }

    // v56 regression: headingless `required to be responsible for` classifies as responsibility
    const headinglessReqBeRespItems = [
      jdItem('v56-headless-resp-1', 'Backend Engineer', 'Candidates are required to be responsible for Docker and Kubernetes.'),
      jdItem('v56-headless-resp-2', 'Backend Engineer', 'Candidates are required to be responsible for Docker and Kubernetes.'),
    ];
    const headinglessReqBeResp = analyzeJdCorpus(headinglessReqBeRespItems);
    expect(headinglessReqBeResp.leaderboard.find(entry => entry.label === 'Docker')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(headinglessReqBeResp.leaderboard.find(entry => entry.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(analyzeJdCorpus(headinglessReqBeRespItems, { priorityFilter: 'required' }).leaderboard).toEqual([]);

    // v57 regressions: subject-led direct waiver lists, new-subject positive clause after infinitive waiver, headingless mixed qual + duty
    for (const [tag, subjectWaiverJd] of [
      ['we-do-not-require', 'We do not require Docker, Kubernetes, or Redis, but must know Python.'],
      ['this-role-does-not-require', 'This role does not require Docker, Kubernetes, or Redis, but must know Python.'],
    ] as const) {
      const items = [
        jdItem(`v57-subj-waive-${tag}-1`, 'Backend Engineer', subjectWaiverJd),
        jdItem(`v57-subj-waive-${tag}-2`, 'Backend Engineer', subjectWaiverJd),
      ];
      const report = analyzeJdCorpus(items);
      const reqReport = analyzeJdCorpus(items, { priorityFilter: 'required' });
      expect(report.leaderboard.map(entry => entry.label)).toEqual(['Python']);
      expect(report.leaderboard[0]).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
      expect(reqReport.pairBoard).toEqual([]);
      const reqFilter = { ...DEFAULT_JD_INSIGHTS_FILTER, priorityFilter: 'required' as const };
      expect(formatJdInsightsMarkdown(reqReport, reqFilter)).not.toContain('Kubernetes');
      expect(buildJdInsightsExportJson(reqReport, reqFilter).leaderboard.map(row => row.label)).toEqual(['Python']);
    }

    const newSubjectDutyItems = [
      jdItem('v57-new-subj-1', 'Backend Engineer', 'Responsibilities: Applicants are not required to deploy Docker, this role maintains Kubernetes and Redis.'),
      jdItem('v57-new-subj-2', 'Backend Engineer', 'Responsibilities: Applicants are not required to deploy Docker, this role maintains Kubernetes and Redis.'),
    ];
    const newSubjectDutyReport = analyzeJdCorpus(newSubjectDutyItems);
    expect(newSubjectDutyReport.leaderboard.map(entry => entry.label)).toEqual(['Kubernetes', 'Redis']);
    expect(newSubjectDutyReport.leaderboard.find(entry => entry.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(newSubjectDutyReport.leaderboard.find(entry => entry.label === 'Redis')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(newSubjectDutyReport.leaderboard.find(entry => entry.label === 'Docker')).toBeUndefined();

    const headinglessMixedQualDutyItems = [
      jdItem('v57-hl-mixed-1', 'Backend Engineer', 'Candidates are required to be very familiar with Docker and be responsible for Kubernetes.'),
      jdItem('v57-hl-mixed-2', 'Backend Engineer', 'Candidates are required to be very familiar with Docker and be responsible for Kubernetes.'),
    ];
    const headinglessMixedQualDutyReport = analyzeJdCorpus(headinglessMixedQualDutyItems);
    const headinglessMixedReqReport = analyzeJdCorpus(headinglessMixedQualDutyItems, { priorityFilter: 'required' });
    const k8sMixedRow = headinglessMixedQualDutyReport.leaderboard.find(entry => entry.label === 'Kubernetes');
    expect(headinglessMixedQualDutyReport.leaderboard.find(entry => entry.label === 'Docker')).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
    expect(k8sMixedRow).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(headinglessMixedReqReport.pairBoard).toEqual([]);
    expect(extractDrilldownQuotes(headinglessMixedQualDutyReport, { postingIds: ['v57-hl-mixed-1'], requirementIds: [k8sMixedRow!.id], priority: 'required' }).quotesByPostingId['v57-hl-mixed-1']).toBeUndefined();
    expect(extractDrilldownQuotes(headinglessMixedQualDutyReport, { postingIds: ['v57-hl-mixed-1'], requirementIds: [k8sMixedRow!.id], priority: 'responsibility' }).quotesByPostingId['v57-hl-mixed-1']).toHaveLength(1);
    const hlReqFilter = { ...DEFAULT_JD_INSIGHTS_FILTER, priorityFilter: 'required' as const };
    expect(formatJdInsightsMarkdown(headinglessMixedReqReport, hlReqFilter)).not.toContain('| Kubernetes |');
    expect(buildJdInsightsExportJson(headinglessMixedReqReport, hlReqFilter).leaderboard.map(row => row.label)).toEqual(['Docker']);

    // Parallel gerunds under `experience` stay required even without a heading (including comma enumerations)
    const parallelGerundItems = [
      jdItem('v58-gerund-1', 'Backend Engineer', 'Must have experience deploying Docker, maintaining Kubernetes, and monitoring Redis.'),
      jdItem('v58-gerund-2', 'Backend Engineer', 'Must have experience deploying Docker, maintaining Kubernetes, and monitoring Redis.'),
    ];
    const parallelGerundReport = analyzeJdCorpus(parallelGerundItems);
    const parallelGerundReqReport = analyzeJdCorpus(parallelGerundItems, { priorityFilter: 'required' });
    for (const label of ['Docker', 'Kubernetes', 'Redis', '日志监控']) {
      expect(parallelGerundReport.leaderboard.find(entry => entry.label === label)).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
    }
    expect(parallelGerundReqReport.pairBoard.map(pair => pair.label).sort()).toEqual([
      'Docker + Kubernetes',
      'Docker + Redis',
      'Docker + 日志监控',
      'Kubernetes + Redis',
      'Kubernetes + 日志监控',
      'Redis + 日志监控',
    ]);
    const k8sGerundRow = parallelGerundReport.leaderboard.find(entry => entry.label === 'Kubernetes');
    expect(extractDrilldownQuotes(parallelGerundReport, { postingIds: ['v58-gerund-1'], requirementIds: [k8sGerundRow!.id], priority: 'required' }).quotesByPostingId['v58-gerund-1']).toHaveLength(1);
    const gerundReqFilter = { ...DEFAULT_JD_INSIGHTS_FILTER, priorityFilter: 'required' as const };
    expect(buildJdInsightsExportJson(parallelGerundReqReport, gerundReqFilter).leaderboard.map(row => row.label).sort()).toEqual(['Docker', 'Kubernetes', 'Redis', '日志监控']);

    // v58 regressions: long-subject direct waiver lists & `and`-joined new-subject duty clause after infinitive waiver
    const longSubjectWaiverItems = [
      jdItem('v58-long-subj-1', 'Backend Engineer', 'Our infrastructure platform and engineering team does not require Docker, Kubernetes, or Redis, but must know Python.'),
      jdItem('v58-long-subj-2', 'Backend Engineer', 'Our infrastructure platform and engineering team does not require Docker, Kubernetes, or Redis, but must know Python.'),
    ];
    const longSubjectWaiverReport = analyzeJdCorpus(longSubjectWaiverItems);
    expect(longSubjectWaiverReport.leaderboard.map(entry => entry.label)).toEqual(['Python']);
    expect(longSubjectWaiverReport.leaderboard[0]).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
    expect(analyzeJdCorpus(longSubjectWaiverItems, { priorityFilter: 'required' }).pairBoard).toEqual([]);

    const andPlatformDutyItems = [
      jdItem('v58-and-platform-1', 'Backend Engineer', 'Responsibilities: Applicants are not required to deploy Docker and our platform runs Kubernetes and Redis.'),
      jdItem('v58-and-platform-2', 'Backend Engineer', 'Responsibilities: Applicants are not required to deploy Docker and our platform runs Kubernetes and Redis.'),
    ];
    const andPlatformDutyReport = analyzeJdCorpus(andPlatformDutyItems);
    expect(andPlatformDutyReport.leaderboard.map(entry => entry.label)).toEqual(['Kubernetes', 'Redis']);
    expect(andPlatformDutyReport.leaderboard.find(entry => entry.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(andPlatformDutyReport.leaderboard.find(entry => entry.label === 'Redis')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(andPlatformDutyReport.pairBoard.map(pair => pair.label)).toEqual(['Kubernetes + Redis']);
    expect(andPlatformDutyReport.leaderboard.find(entry => entry.label === 'Docker')).toBeUndefined();

    // v58/v59 minor: export annotates section filter scopes accurately and pairBoard respects category involvement
    const scopedFilter: JdInsightsFilter = { ...DEFAULT_JD_INSIGHTS_FILTER, role: 'backend', priorityFilter: 'required' };
    const scopedExportReport = analyzeJdCorpus([
      jdItem('v58-scope-be', 'Backend Engineer', 'Requirements: Python. Preferred: Docker.'),
      jdItem('v58-scope-fe', 'Frontend Engineer', 'Requirements: React.'),
    ], scopedFilter);
    const scopedMd = formatJdInsightsMarkdown(scopedExportReport, scopedFilter);
    expect(scopedMd).toContain('区块口径：高频共性榜应用当前赛道（后端）、分类（全部分类）与优先级（仅必备）筛选；高频技能组合榜应用当前赛道与优先级筛选（选定分类时仅保留包含该分类要求的组合）');
    expect(scopedMd).toContain('岗位赛道对比榜横向对比全部赛道');
    const scopedJson = buildJdInsightsExportJson(scopedExportReport, scopedFilter);
    expect(scopedJson.sectionScopes).toEqual({
      leaderboard: 'matched_postings_with_category_and_priority_filters',
      pairBoard: 'matched_postings_with_priority_and_category_involvement_filters',
      commonalityTiers: 'matched_postings_with_category_and_priority_filters',
      categories: 'matched_postings_all_categories_and_priorities',
      roleBoard: 'all_roles_under_non_role_filters_all_priorities',
    });

    const catPairFilter: JdInsightsFilter = { ...DEFAULT_JD_INSIGHTS_FILTER, categoryFilter: 'languages_frameworks' };
    const catPairReport = analyzeJdCorpus([
      jdItem('v59-cat-pair-1', 'Backend Engineer', 'Requirements: Python, Docker, Kubernetes.'),
      jdItem('v59-cat-pair-2', 'Backend Engineer', 'Requirements: Python, Docker, Kubernetes.'),
    ], catPairFilter);
    expect(catPairReport.leaderboard.map(row => row.label)).toEqual(['Python']);
    expect(catPairReport.pairBoard.map(pair => pair.label).sort()).toEqual(['Docker + Python', 'Kubernetes + Python']);
    expect(formatJdInsightsMarkdown(catPairReport, catPairFilter)).not.toContain('Docker + Kubernetes');
    expect(buildJdInsightsExportJson(catPairReport, catPairFilter).pairBoard.map(pair => pair.label).sort()).toEqual(['Docker + Python', 'Kubernetes + Python']);

    // v59 regressions: subject containing `experience`, slash modifier `CI/CD` in subject, long modifier before gerund chain
    const devExpWaiverItems = [
      jdItem('v59-dev-exp-1', 'Backend Engineer', 'Our developer experience team does not require Docker, Kubernetes, or Redis, but must know Python.'),
      jdItem('v59-dev-exp-2', 'Backend Engineer', 'Our developer experience team does not require Docker, Kubernetes, or Redis, but must know Python.'),
    ];
    const devExpWaiverReport = analyzeJdCorpus(devExpWaiverItems);
    expect(devExpWaiverReport.leaderboard.map(entry => entry.label)).toEqual(['Python']);
    expect(devExpWaiverReport.leaderboard[0]).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
    expect(analyzeJdCorpus(devExpWaiverItems, { priorityFilter: 'required' }).pairBoard).toEqual([]);

    for (const [tag, cicdJd] of [
      ['and', 'Responsibilities: Applicants are not required to deploy Docker and our CI/CD platform runs Kubernetes and Redis.'],
      ['comma', 'Responsibilities: Applicants are not required to deploy Docker, our CI/CD platform runs Kubernetes and Redis.'],
    ] as const) {
      const report = analyzeJdCorpus([
        jdItem(`v59-cicd-${tag}-1`, 'Backend Engineer', cicdJd),
        jdItem(`v59-cicd-${tag}-2`, 'Backend Engineer', cicdJd),
      ]);
      expect(report.leaderboard.find(entry => entry.label === 'Docker')).toBeUndefined();
      expect(report.leaderboard.find(entry => entry.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
      expect(report.leaderboard.find(entry => entry.label === 'Redis')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
      expect(report.pairBoard.map(pair => pair.label)).toContain('Kubernetes + Redis');
    }

    const longModGerundItems = [
      jdItem('v59-long-gerund-1', 'Backend Engineer', 'Responsibilities: Must have experience in cross-functional production environments deploying Docker, maintaining Kubernetes, and monitoring Redis.'),
      jdItem('v59-long-gerund-2', 'Backend Engineer', 'Responsibilities: Must have experience in cross-functional production environments deploying Docker, maintaining Kubernetes, and monitoring Redis.'),
    ];
    const longModGerundReport = analyzeJdCorpus(longModGerundItems);
    const longModGerundReqReport = analyzeJdCorpus(longModGerundItems, { priorityFilter: 'required' });
    for (const label of ['Docker', 'Kubernetes', 'Redis', '日志监控', '跨团队协作']) {
      expect(longModGerundReport.leaderboard.find(entry => entry.label === label)).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
    }
    expect(longModGerundReqReport.pairBoard.map(pair => pair.label)).toEqual(expect.arrayContaining([
      'Docker + Kubernetes',
      'Docker + Redis',
      'Docker + 日志监控',
      'Kubernetes + Redis',
      'Kubernetes + 日志监控',
      'Redis + 日志监控',
    ]));
    expect(buildJdInsightsExportJson(longModGerundReqReport, { ...DEFAULT_JD_INSIGHTS_FILTER, priorityFilter: 'required' }).leaderboard.map(row => row.label).sort()).toEqual(['Docker', 'Kubernetes', 'Redis', '日志监控', '跨团队协作']);

    // v60 regressions: attributive `preferred` in waiver subject, `.NET` subject token, finite-predicate gerund clauses, category-before-top15 pairBoard
    const preferredToolingItems = [
      jdItem('v60-pref-tool-1', 'Backend Engineer', 'Our preferred tooling team does not require Docker, Kubernetes, or Redis, but must know Python.'),
      jdItem('v60-pref-tool-2', 'Backend Engineer', 'Our preferred tooling team does not require Docker, Kubernetes, or Redis, but must know Python.'),
    ];
    const preferredToolingReport = analyzeJdCorpus(preferredToolingItems);
    expect(preferredToolingReport.leaderboard.map(entry => entry.label)).toEqual(['Python']);
    expect(preferredToolingReport.leaderboard[0]).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
    expect(preferredToolingReport.pairBoard).toEqual([]);

    for (const [tag, dotNetJd] of [
      ['and', 'Responsibilities: Applicants are not required to deploy Docker and our .NET platform runs Kubernetes and Redis.'],
      ['comma', 'Responsibilities: Applicants are not required to deploy Docker, our .NET platform runs Kubernetes and Redis.'],
    ] as const) {
      const report = analyzeJdCorpus([
        jdItem(`v60-dotnet-${tag}-1`, 'Backend Engineer', dotNetJd),
        jdItem(`v60-dotnet-${tag}-2`, 'Backend Engineer', dotNetJd),
      ]);
      expect(report.leaderboard.find(entry => entry.label === 'Docker')).toBeUndefined();
      expect(report.leaderboard.find(entry => entry.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
      expect(report.leaderboard.find(entry => entry.label === 'Redis')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
      expect(report.pairBoard.map(pair => pair.label)).toContain('Kubernetes + Redis');
    }

    const gerundOwnPredicateJd = 'Responsibilities: Must have experience with Docker across multiple regulated production environments spanning multiple regions, maintaining Kubernetes is part of the job, and monitoring Redis is part of the job.';
    const gerundOwnPredItems = [
      jdItem('v60-gerund-pred-1', 'Backend Engineer', gerundOwnPredicateJd),
      jdItem('v60-gerund-pred-2', 'Backend Engineer', gerundOwnPredicateJd),
    ];
    const gerundOwnPredReport = analyzeJdCorpus(gerundOwnPredItems);
    const gerundOwnPredReqReport = analyzeJdCorpus(gerundOwnPredItems, { priorityFilter: 'required' });
    expect(gerundOwnPredReport.leaderboard.find(entry => entry.label === 'Docker')).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
    expect(gerundOwnPredReport.leaderboard.find(entry => entry.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(gerundOwnPredReport.leaderboard.find(entry => entry.label === 'Redis')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(gerundOwnPredReport.leaderboard.find(entry => entry.label === '日志监控')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(gerundOwnPredReqReport.pairBoard).toEqual([]);
    expect(buildJdInsightsExportJson(gerundOwnPredReqReport, { ...DEFAULT_JD_INSIGHTS_FILTER, priorityFilter: 'required' }).leaderboard.map(row => row.label)).toEqual(['Docker']);

    // v60 minor: pairBoard filters by category before truncating to top 15
    const infraHeavyItems = [
      ...Array.from({ length: 4 }, (_, idx) =>
        jdItem(`v60-infra-${idx}`, 'Backend Engineer', 'Requirements: Docker, Kubernetes, Redis, MySQL, PostgreSQL, Linux, Kafka.')),
      jdItem('v60-py-1', 'Backend Engineer', 'Requirements: Python, Docker.'),
      jdItem('v60-py-2', 'Backend Engineer', 'Requirements: Python, Docker.'),
    ];
    const infraAllPairs = analyzeJdCorpus(infraHeavyItems).pairBoard;
    expect(infraAllPairs).toHaveLength(15);
    expect(infraAllPairs.some(pair => pair.label === 'Docker + Python')).toBe(false);
    const langCatFilter: JdInsightsFilter = { ...DEFAULT_JD_INSIGHTS_FILTER, categoryFilter: 'languages_frameworks' };
    const langCatReport = analyzeJdCorpus(infraHeavyItems, langCatFilter);
    expect(langCatReport.pairBoard.map(pair => pair.label)).toEqual(['Docker + Python']);
    expect(formatJdInsightsMarkdown(langCatReport, langCatFilter)).toContain('Docker + Python');
    expect(buildJdInsightsExportJson(langCatReport, langCatFilter).pairBoard.map(pair => pair.label)).toEqual(['Docker + Python']);

    // v61 regressions: org names with `preferred` / `most preferred`, possessive tech subjects, main-clause vs relative-clause gerund predicates, Markdown responsibility column
    for (const [tag, prefOrgJd, expectedMap] of [
      ['dept', 'Responsibilities: Our preferred engineering department maintains Docker and Kubernetes.', { Docker: 'resp', Kubernetes: 'resp' }],
      ['most-pref-waiver', 'Our most preferred tooling team does not require Docker, Kubernetes, or Redis, but must know Python.', { Python: 'req' }],
      ['keep-pref-exp', 'Requirements: Preferred experience with Docker.', { Docker: 'pref' }],
      ['keep-is-pref', 'Requirements: Docker is preferred.', { Docker: 'pref' }],
    ] as const) {
      const report = analyzeJdCorpus([
        jdItem(`v61-pref-org-${tag}-1`, 'Backend Engineer', prefOrgJd),
        jdItem(`v61-pref-org-${tag}-2`, 'Backend Engineer', prefOrgJd),
      ]);
      expect(report.leaderboard.map(row => row.label).sort()).toEqual(Object.keys(expectedMap).sort());
      for (const [label, kind] of Object.entries(expectedMap)) {
        expect(report.leaderboard.find(row => row.label === label)).toMatchObject({
          requiredCount: kind === 'req' ? 2 : 0,
          responsibilityCount: kind === 'resp' ? 2 : 0,
          preferredCount: kind === 'pref' ? 2 : 0,
        });
      }
    }

    const possessiveSubjJd = "Responsibilities: Applicants are not required to deploy Docker and the company's .NET platform runs Kubernetes and Redis.";
    const possessiveSubjReport = analyzeJdCorpus([
      jdItem('v61-poss-1', 'Backend Engineer', possessiveSubjJd),
      jdItem('v61-poss-2', 'Backend Engineer', possessiveSubjJd),
    ]);
    expect(possessiveSubjReport.leaderboard.find(entry => entry.label === 'Docker')).toBeUndefined();
    expect(possessiveSubjReport.leaderboard.find(entry => entry.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(possessiveSubjReport.leaderboard.find(entry => entry.label === 'Redis')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(possessiveSubjReport.pairBoard.map(pair => pair.label)).toContain('Kubernetes + Redis');

    const gerundTakesJd = 'Responsibilities: Must have experience deploying Docker, maintaining Kubernetes takes up half the job, and monitoring Redis completes the role.';
    const gerundTakesReport = analyzeJdCorpus([
      jdItem('v61-takes-1', 'Backend Engineer', gerundTakesJd),
      jdItem('v61-takes-2', 'Backend Engineer', gerundTakesJd),
    ]);
    expect(gerundTakesReport.leaderboard.find(entry => entry.label === 'Docker')).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
    expect(gerundTakesReport.leaderboard.find(entry => entry.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(gerundTakesReport.leaderboard.find(entry => entry.label === 'Redis')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(gerundTakesReport.leaderboard.find(entry => entry.label === '日志监控')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });

    const gerundRelAdvJd = 'Responsibilities: Must have experience deploying Docker, maintaining Kubernetes clusters that often are geographically distributed, and monitoring Redis.';
    const gerundRelAdvReport = analyzeJdCorpus([
      jdItem('v61-reladv-1', 'Backend Engineer', gerundRelAdvJd),
      jdItem('v61-reladv-2', 'Backend Engineer', gerundRelAdvJd),
    ]);
    for (const label of ['Docker', 'Kubernetes', 'Redis', '日志监控']) {
      expect(gerundRelAdvReport.leaderboard.find(entry => entry.label === label)).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
    }

    // v61 minor: Markdown leaderboard includes responsibilityCount column
    const respOnlyFilter: JdInsightsFilter = { ...DEFAULT_JD_INSIGHTS_FILTER, priorityFilter: 'responsibility' };
    const respOnlyMd = formatJdInsightsMarkdown(analyzeJdCorpus([
      jdItem('v61-md-resp-1', 'Backend Engineer', 'Responsibilities: Maintain Kubernetes.'),
      jdItem('v61-md-resp-2', 'Backend Engineer', 'Responsibilities: Maintain Kubernetes.'),
    ], respOnlyFilter), respOnlyFilter);
    expect(respOnlyMd).toContain('| 要求 | 岗位覆盖 | 公司 | 必备 | 职责 | 加分 |');
    expect(respOnlyMd).toContain('| Kubernetes | 2（100%） | 2 | 0 | 2 | 0 |');

    // v62 regressions: `preferred` with `is responsible for` & multi-adverb chains; gerund relative-clause + main-clause predicate vs plural noun (`namespaces`)
    for (const [tag, prefDutyJd] of [
      ['guild-resp', 'Responsibilities: Our preferred engineering guild is responsible for Docker and Kubernetes.'],
      ['most-highly-pref', 'Responsibilities: Our most highly preferred tooling team maintains Docker and Kubernetes.'],
    ] as const) {
      const items = [
        jdItem(`v62-pref-${tag}-1`, 'Backend Engineer', prefDutyJd),
        jdItem(`v62-pref-${tag}-2`, 'Backend Engineer', prefDutyJd),
      ];
      const report = analyzeJdCorpus(items);
      expect(report.leaderboard.find(entry => entry.label === 'Docker')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
      expect(report.leaderboard.find(entry => entry.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
      expect(analyzeJdCorpus(items, { priorityFilter: 'preferred' }).leaderboard).toEqual([]);
      expect(analyzeJdCorpus(items, { priorityFilter: 'responsibility' }).pairBoard.map(pair => pair.label)).toEqual(['Docker + Kubernetes']);
    }
    const prefCandReport = analyzeJdCorpus([
      jdItem('v62-pref-cand', 'Backend Engineer', 'Requirements: Our preferred candidate has Docker experience.'),
    ]);
    expect(prefCandReport.leaderboard.find(entry => entry.label === 'Docker')).toMatchObject({ requiredCount: 0, responsibilityCount: 0, preferredCount: 1 });

    const relThenMainJd = 'Must have experience deploying Docker, maintaining Kubernetes clusters that serve production traffic takes up half the job, and monitoring Redis completes the role.';
    const relThenMainItems = [
      jdItem('v62-rel-main-1', 'Backend Engineer', relThenMainJd),
      jdItem('v62-rel-main-2', 'Backend Engineer', relThenMainJd),
    ];
    const relThenMainReport = analyzeJdCorpus(relThenMainItems);
    const relThenMainReqReport = analyzeJdCorpus(relThenMainItems, { priorityFilter: 'required' });
    expect(relThenMainReport.leaderboard.find(entry => entry.label === 'Docker')).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
    expect(relThenMainReport.leaderboard.find(entry => entry.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(relThenMainReport.leaderboard.find(entry => entry.label === 'Redis')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(relThenMainReport.leaderboard.find(entry => entry.label === '日志监控')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(relThenMainReqReport.pairBoard).toEqual([]);
    expect(buildJdInsightsExportJson(relThenMainReqReport, { ...DEFAULT_JD_INSIGHTS_FILTER, priorityFilter: 'required' }).leaderboard.map(row => row.label)).toEqual(['Docker']);

    const namespacesGerundJd = 'Must have experience deploying Docker, maintaining Kubernetes namespaces across regions, and monitoring Redis.';
    const namespacesGerundItems = [
      jdItem('v62-ns-1', 'Backend Engineer', namespacesGerundJd),
      jdItem('v62-ns-2', 'Backend Engineer', namespacesGerundJd),
    ];
    const namespacesGerundReport = analyzeJdCorpus(namespacesGerundItems);
    for (const label of ['Docker', 'Kubernetes', 'Redis', '日志监控']) {
      expect(namespacesGerundReport.leaderboard.find(entry => entry.label === label)).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
    }
    expect(analyzeJdCorpus(namespacesGerundItems, { priorityFilter: 'required' }).pairBoard.map(pair => pair.label)).toContain('Docker + Kubernetes');

    // v63 regressions: copula + adverb before duty predicate (`is directly responsible for`); nested relative clauses with/without main-clause predicate
    const committeeDirectlyRespItems = [
      jdItem('v63-comm-1', 'Backend Engineer', 'Responsibilities: Our preferred platform committee is directly responsible for Docker and Kubernetes.'),
      jdItem('v63-comm-2', 'Backend Engineer', 'Responsibilities: Our preferred platform committee is directly responsible for Docker and Kubernetes.'),
    ];
    const committeeDirectlyRespReport = analyzeJdCorpus(committeeDirectlyRespItems);
    expect(committeeDirectlyRespReport.leaderboard.find(entry => entry.label === 'Docker')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(committeeDirectlyRespReport.leaderboard.find(entry => entry.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(analyzeJdCorpus(committeeDirectlyRespItems, { priorityFilter: 'preferred' }).leaderboard).toEqual([]);
    expect(analyzeJdCorpus(committeeDirectlyRespItems, { priorityFilter: 'responsibility' }).pairBoard.map(pair => pair.label)).toEqual(['Docker + Kubernetes']);
    const prefStackReport = analyzeJdCorpus([
      jdItem('v63-pref-stack', 'Backend Engineer', 'Requirements: Our preferred stack is Docker and Kubernetes.'),
    ]);
    expect(prefStackReport.leaderboard.find(entry => entry.label === 'Docker')).toMatchObject({ requiredCount: 0, responsibilityCount: 0, preferredCount: 1 });
    expect(prefStackReport.leaderboard.find(entry => entry.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, responsibilityCount: 0, preferredCount: 1 });

    const nestedRelKeepJd = 'Must have experience deploying Docker, maintaining Kubernetes clusters that serve traffic where Redis is available, and monitoring Prometheus.';
    const nestedRelKeepItems = [
      jdItem('v63-nested-keep-1', 'Backend Engineer', nestedRelKeepJd),
      jdItem('v63-nested-keep-2', 'Backend Engineer', nestedRelKeepJd),
    ];
    const nestedRelKeepReport = analyzeJdCorpus(nestedRelKeepItems);
    for (const label of ['Docker', 'Kubernetes', 'Redis', '日志监控']) {
      expect(nestedRelKeepReport.leaderboard.find(entry => entry.label === label)).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
    }
    expect(analyzeJdCorpus(nestedRelKeepItems, { priorityFilter: 'required' }).pairBoard.map(pair => pair.label)).toContain('Docker + Kubernetes');

    const nestedRelBreakJd = 'Must have experience deploying Docker, maintaining Kubernetes clusters that serve traffic where Redis is available takes up half the job, and monitoring Prometheus completes the role.';
    const nestedRelBreakItems = [
      jdItem('v63-nested-break-1', 'Backend Engineer', nestedRelBreakJd),
      jdItem('v63-nested-break-2', 'Backend Engineer', nestedRelBreakJd),
    ];
    const nestedRelBreakReport = analyzeJdCorpus(nestedRelBreakItems);
    expect(nestedRelBreakReport.leaderboard.find(entry => entry.label === 'Docker')).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
    expect(nestedRelBreakReport.leaderboard.find(entry => entry.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(nestedRelBreakReport.leaderboard.find(entry => entry.label === 'Redis')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(nestedRelBreakReport.leaderboard.find(entry => entry.label === '日志监控')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(analyzeJdCorpus(nestedRelBreakItems, { priorityFilter: 'required' }).pairBoard).toEqual([]);

    // v64 regressions: multi-word subject inside nested `where` clause (`where the Redis cache is available`) + `very directly responsible for`
    const nestedMultiWordSubjKeepJd = 'Must have experience deploying Docker, maintaining Kubernetes clusters that serve traffic where the Redis cache is available, and monitoring Prometheus.';
    const nestedMultiWordSubjKeepItems = [
      jdItem('v64-nested-mw-keep-1', 'Backend Engineer', nestedMultiWordSubjKeepJd),
      jdItem('v64-nested-mw-keep-2', 'Backend Engineer', nestedMultiWordSubjKeepJd),
    ];
    const nestedMultiWordSubjKeepReport = analyzeJdCorpus(nestedMultiWordSubjKeepItems);
    for (const label of ['Docker', 'Kubernetes', 'Redis', '日志监控']) {
      expect(nestedMultiWordSubjKeepReport.leaderboard.find(entry => entry.label === label)).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
    }
    expect(analyzeJdCorpus(nestedMultiWordSubjKeepItems, { priorityFilter: 'required' }).pairBoard.map(pair => pair.label)).toContain('Docker + Kubernetes');

    const nestedMultiWordSubjBreakJd = 'Must have experience deploying Docker, maintaining Kubernetes clusters that serve traffic where the Redis cache is available takes up half the job, and monitoring Prometheus completes the role.';
    const nestedMultiWordSubjBreakItems = [
      jdItem('v64-nested-mw-break-1', 'Backend Engineer', nestedMultiWordSubjBreakJd),
      jdItem('v64-nested-mw-break-2', 'Backend Engineer', nestedMultiWordSubjBreakJd),
    ];
    const nestedMultiWordSubjBreakReport = analyzeJdCorpus(nestedMultiWordSubjBreakItems);
    expect(nestedMultiWordSubjBreakReport.leaderboard.find(entry => entry.label === 'Docker')).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
    expect(nestedMultiWordSubjBreakReport.leaderboard.find(entry => entry.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(nestedMultiWordSubjBreakReport.leaderboard.find(entry => entry.label === 'Redis')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(nestedMultiWordSubjBreakReport.leaderboard.find(entry => entry.label === '日志监控')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(analyzeJdCorpus(nestedMultiWordSubjBreakItems, { priorityFilter: 'required' }).pairBoard).toEqual([]);

    const veryDirectlyRespItems = [
      jdItem('v64-very-direct-1', 'Backend Engineer', 'Responsibilities: Our preferred platform engineers are very directly responsible for Docker and Kubernetes.'),
      jdItem('v64-very-direct-2', 'Backend Engineer', 'Responsibilities: Our preferred platform engineers are very directly responsible for Docker and Kubernetes.'),
    ];
    const veryDirectlyRespReport = analyzeJdCorpus(veryDirectlyRespItems);
    expect(veryDirectlyRespReport.leaderboard.find(entry => entry.label === 'Docker')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(veryDirectlyRespReport.leaderboard.find(entry => entry.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(analyzeJdCorpus(veryDirectlyRespItems, { priorityFilter: 'preferred' }).leaderboard).toEqual([]);
    expect(analyzeJdCorpus(veryDirectlyRespItems, { priorityFilter: 'responsibility' }).pairBoard.map(pair => pair.label)).toEqual(['Docker + Kubernetes']);

    // v65 regressions: relative-clause lexical verb (`fails`) followed by outer `is` vs pure relative-clause control; `almost entirely responsible for`
    const relFailsOuterIsJd = 'Must have experience deploying Docker, and maintaining Kubernetes clusters where the Redis cache fails is also part of the role.';
    const relFailsOuterIsItems = [
      jdItem('v65-rel-fails-1', 'Backend Engineer', relFailsOuterIsJd),
      jdItem('v65-rel-fails-2', 'Backend Engineer', relFailsOuterIsJd),
    ];
    const relFailsOuterIsReport = analyzeJdCorpus(relFailsOuterIsItems);
    expect(relFailsOuterIsReport.leaderboard.find(entry => entry.label === 'Docker')).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
    expect(relFailsOuterIsReport.leaderboard.find(entry => entry.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(relFailsOuterIsReport.leaderboard.find(entry => entry.label === 'Redis')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(analyzeJdCorpus(relFailsOuterIsItems, { priorityFilter: 'required' }).pairBoard).toEqual([]);

    const relFailsControlJd = 'Must have experience deploying Docker, and maintaining Kubernetes clusters where the Redis cache fails during peak traffic.';
    const relFailsControlItems = [
      jdItem('v65-rel-ctrl-1', 'Backend Engineer', relFailsControlJd),
      jdItem('v65-rel-ctrl-2', 'Backend Engineer', relFailsControlJd),
    ];
    const relFailsControlReport = analyzeJdCorpus(relFailsControlItems);
    for (const label of ['Docker', 'Kubernetes', 'Redis']) {
      expect(relFailsControlReport.leaderboard.find(entry => entry.label === label)).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
    }
    expect(analyzeJdCorpus(relFailsControlItems, { priorityFilter: 'required' }).pairBoard.map(pair => pair.label)).toContain('Docker + Kubernetes');

    const almostEntirelyRespItems = [
      jdItem('v65-almost-1', 'Backend Engineer', 'Responsibilities: Our preferred platform engineers are almost entirely responsible for Docker and Kubernetes.'),
      jdItem('v65-almost-2', 'Backend Engineer', 'Responsibilities: Our preferred platform engineers are almost entirely responsible for Docker and Kubernetes.'),
    ];
    const almostEntirelyRespReport = analyzeJdCorpus(almostEntirelyRespItems);
    expect(almostEntirelyRespReport.leaderboard.find(entry => entry.label === 'Docker')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(almostEntirelyRespReport.leaderboard.find(entry => entry.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(analyzeJdCorpus(almostEntirelyRespItems, { priorityFilter: 'preferred' }).leaderboard).toEqual([]);
    expect(analyzeJdCorpus(almostEntirelyRespItems, { priorityFilter: 'responsibility' }).pairBoard.map(pair => pair.label)).toEqual(['Docker + Kubernetes']);

    // v66 regressions: plural-subject relative clause (`where the Redis nodes restart`) + outer `is` vs control; general `-ing` duty verbs (`optimizing`) with `preferred` agent subject
    const relPluralRestartIsJd = 'Must have experience deploying Docker, and maintaining Kubernetes clusters where the Redis nodes restart is also part of the role.';
    const relPluralRestartIsItems = [
      jdItem('v66-rel-plural-1', 'Backend Engineer', relPluralRestartIsJd),
      jdItem('v66-rel-plural-2', 'Backend Engineer', relPluralRestartIsJd),
    ];
    const relPluralRestartIsReport = analyzeJdCorpus(relPluralRestartIsItems);
    expect(relPluralRestartIsReport.leaderboard.find(entry => entry.label === 'Docker')).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
    expect(relPluralRestartIsReport.leaderboard.find(entry => entry.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(relPluralRestartIsReport.leaderboard.find(entry => entry.label === 'Redis')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(analyzeJdCorpus(relPluralRestartIsItems, { priorityFilter: 'required' }).pairBoard).toEqual([]);

    const relPluralRestartCtrlJd = 'Must have experience deploying Docker, and maintaining Kubernetes clusters where the Redis nodes restart during peak traffic.';
    const relPluralRestartCtrlItems = [
      jdItem('v66-rel-plural-ctrl-1', 'Backend Engineer', relPluralRestartCtrlJd),
      jdItem('v66-rel-plural-ctrl-2', 'Backend Engineer', relPluralRestartCtrlJd),
    ];
    const relPluralRestartCtrlReport = analyzeJdCorpus(relPluralRestartCtrlItems);
    for (const label of ['Docker', 'Kubernetes', 'Redis']) {
      expect(relPluralRestartCtrlReport.leaderboard.find(entry => entry.label === label)).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
    }
    expect(analyzeJdCorpus(relPluralRestartCtrlItems, { priorityFilter: 'required' }).pairBoard.map(pair => pair.label)).toContain('Docker + Kubernetes');

    for (const [tag, optJd] of [
      ['engineers-optimizing', 'Responsibilities: Our preferred platform engineers are primarily optimizing Docker and Kubernetes.'],
      ['collective-optimizing', 'Responsibilities: Our preferred platform collective is primarily optimizing Docker and Kubernetes.'],
      ['collective-using', 'Responsibilities: Our preferred platform collective is using Docker and Kubernetes.'],
    ] as const) {
      const items = [
        jdItem(`v66-opt-${tag}-1`, 'Backend Engineer', optJd),
        jdItem(`v66-opt-${tag}-2`, 'Backend Engineer', optJd),
      ];
      const report = analyzeJdCorpus(items);
      expect(report.leaderboard.find(entry => entry.label === 'Docker')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
      expect(report.leaderboard.find(entry => entry.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
      expect(analyzeJdCorpus(items, { priorityFilter: 'preferred' }).leaderboard).toEqual([]);
      expect(analyzeJdCorpus(items, { priorityFilter: 'responsibility' }).pairBoard.map(pair => pair.label)).toEqual(['Docker + Kubernetes']);
    }

    // v67 regressions: attributive plural modifier (`metrics pipeline`) in relative clause; `sentinels` bidirectional controls; `preferred approach is using` preservation
    const metricsPipelineJd = 'Must have experience deploying Docker, and maintaining Kubernetes clusters where the metrics pipeline is backed by Redis.';
    const metricsPipelineItems = [
      jdItem('v67-metrics-1', 'Backend Engineer', metricsPipelineJd),
      jdItem('v67-metrics-2', 'Backend Engineer', metricsPipelineJd),
    ];
    const metricsPipelineReport = analyzeJdCorpus(metricsPipelineItems);
    for (const label of ['Docker', 'Kubernetes', 'Redis']) {
      expect(metricsPipelineReport.leaderboard.find(entry => entry.label === label)).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
    }
    expect(analyzeJdCorpus(metricsPipelineItems, { priorityFilter: 'required' }).pairBoard.map(pair => pair.label)).toContain('Docker + Kubernetes');

    const sentinelsBreakJd = 'Must have experience deploying Docker, and maintaining Kubernetes clusters where the Redis sentinels restart is also part of the role.';
    const sentinelsBreakItems = [
      jdItem('v67-sent-break-1', 'Backend Engineer', sentinelsBreakJd),
      jdItem('v67-sent-break-2', 'Backend Engineer', sentinelsBreakJd),
    ];
    const sentinelsBreakReport = analyzeJdCorpus(sentinelsBreakItems);
    expect(sentinelsBreakReport.leaderboard.find(entry => entry.label === 'Docker')).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
    expect(sentinelsBreakReport.leaderboard.find(entry => entry.label === 'Kubernetes')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(sentinelsBreakReport.leaderboard.find(entry => entry.label === 'Redis')).toMatchObject({ requiredCount: 0, responsibilityCount: 2, preferredCount: 0 });
    expect(analyzeJdCorpus(sentinelsBreakItems, { priorityFilter: 'required' }).pairBoard).toEqual([]);

    const sentinelsKeepJd = 'Must have experience deploying Docker, and maintaining Kubernetes clusters where the Redis sentinels are available.';
    const sentinelsKeepItems = [
      jdItem('v67-sent-keep-1', 'Backend Engineer', sentinelsKeepJd),
      jdItem('v67-sent-keep-2', 'Backend Engineer', sentinelsKeepJd),
    ];
    const sentinelsKeepReport = analyzeJdCorpus(sentinelsKeepItems);
    for (const label of ['Docker', 'Kubernetes', 'Redis']) {
      expect(sentinelsKeepReport.leaderboard.find(entry => entry.label === label)).toMatchObject({ requiredCount: 2, responsibilityCount: 0, preferredCount: 0 });
    }
    expect(analyzeJdCorpus(sentinelsKeepItems, { priorityFilter: 'required' }).pairBoard.map(pair => pair.label)).toContain('Docker + Kubernetes');

    const prefApproachUsingReport = analyzeJdCorpus([
      jdItem('v67-pref-approach', 'Backend Engineer', 'Requirements: Our preferred approach is using Docker.'),
    ]);
    expect(prefApproachUsingReport.leaderboard.find(entry => entry.label === 'Docker')).toMatchObject({ requiredCount: 0, responsibilityCount: 0, preferredCount: 1 });

    const inlineParenJd = 'Must know Python (Go is preferred) for deploying distributed systems.';
    const inlineParenReport = analyzeJdCorpus([jdItem('inline-paren-verbatim', 'Backend Engineer', inlineParenJd)]);
    expect(inlineParenReport.leaderboard.find(row => row.label === 'Python')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(inlineParenReport.leaderboard.find(row => row.label === '分布式')).toMatchObject({ requiredCount: 1, preferredCount: 0 });
    expect(inlineParenReport.leaderboard.find(row => row.label === 'Go')).toMatchObject({ requiredCount: 0, preferredCount: 1 });
    for (const row of inlineParenReport.leaderboard) {
      for (const quote of row.sampleQuotes) {
        expect(inlineParenJd.includes(quote.text)).toBe(true);
      }
    }
    const inlineDrilldown = extractDrilldownQuotes(inlineParenReport, {
      postingIds: ['inline-paren-verbatim'],
      requirementIds: ['Python'],
    });
    for (const quote of inlineDrilldown.quotesByPostingId['inline-paren-verbatim'] ?? []) {
      expect(inlineParenJd.includes(quote.text)).toBe(true);
    }

    const tierFilterPostings = [
      jdItem('p-req', 'Backend Engineer', 'Requirements: Must know Python.'),
      jdItem('p-pref', 'Backend Engineer', 'Preferred: Python is a plus.'),
    ];
    const allTierReport = analyzeJdCorpus(tierFilterPostings, { priorityFilter: 'all' });
    expect(allTierReport.commonalityTiers.core.find(item => item.label === 'Python')).toMatchObject({
      postingCount: 2,
      postingRate: 100,
      postingIds: ['p-req', 'p-pref'],
    });
    const reqTierReport = analyzeJdCorpus(tierFilterPostings, { priorityFilter: 'required' });
    expect(reqTierReport.leaderboard.find(item => item.label === 'Python')).toMatchObject({
      postingCount: 1,
      postingRate: 50,
      postingIds: ['p-req'],
    });
    expect(reqTierReport.commonalityTiers.core.find(item => item.label === 'Python')).toMatchObject({
      postingCount: 1,
      postingRate: 50,
      postingIds: ['p-req'],
    });

    const catTierFilter = { ...DEFAULT_JD_INSIGHTS_FILTER, categoryFilter: 'languages_frameworks' as const, priorityFilter: 'required' as const };
    const catTierReport = analyzeJdCorpus(
      [jdItem('p-cat', 'Backend Engineer', 'Requirements: Must know Python and Docker.')],
      catTierFilter,
    );
    expect(catTierReport.leaderboard.map(item => item.label)).toEqual(['Python']);
    expect(catTierReport.commonalityTiers.core.map(item => item.label)).toEqual(['Python']);
    expect(
      buildJdInsightsExportJson(catTierReport, catTierFilter).commonalityTiers.core.map(item => item.label),
    ).toEqual(['Python']);
  });

  it('excludes explicitly waived skills without dropping positive requirements', () => {
    const basicWaiver = analyzeJdCorpus([
      jdItem('waive-en', 'Backend Engineer', 'Requirements: No Java experience required. Must be proficient in Python.'),
    ]);
    expect(basicWaiver.leaderboard.find(row => row.label === 'Python')).toMatchObject({ postingCount: 1, requiredCount: 1 });
    expect(basicWaiver.leaderboard.find(row => row.label === 'Java')).toBeUndefined();
    expect(basicWaiver.pairBoard).toEqual([]);

    const mixedEnglishWaiver = analyzeJdCorpus([
      jdItem('waive-en-mixed', 'Backend Engineer', 'Requirements: Must know Python but Java is not required. Does not require Go.'),
    ]);
    expect(mixedEnglishWaiver.leaderboard.find(row => row.label === 'Python')).toMatchObject({ postingCount: 1, requiredCount: 1 });
    expect(mixedEnglishWaiver.leaderboard.find(row => row.label === 'Java')).toBeUndefined();
    expect(mixedEnglishWaiver.leaderboard.find(row => row.label === 'Go')).toBeUndefined();

    const contrastEnglishWaiver = analyzeJdCorpus([
      jdItem('waive-en-contrast', 'Backend Engineer', 'Requirements: Does not require Go but must know Python.'),
    ]);
    expect(contrastEnglishWaiver.leaderboard.find(row => row.label === 'Python')).toMatchObject({ postingCount: 1, requiredCount: 1 });
    expect(contrastEnglishWaiver.leaderboard.find(row => row.label === 'Go')).toBeUndefined();

    for (const jdText of ['Build frontend apps. Java is not required.', 'build frontend apps. java is not required.']) {
      expect(classifyJdRoles({ title: 'Engineer', jdText }, 'smart').matchedRoles).toEqual(['all', 'frontend']);
      expect(analyzeJdCorpus([jdItem('waive-sent', 'Engineer', jdText)]).leaderboard.find(row => row.label === 'Java')).toBeUndefined();
    }

    const chineseWaiver = analyzeJdCorpus([
      jdItem('waive-zh', '后端工程师', '任职要求：精通 Python 但 Java 非必须；不要求掌握 Go；无需 Rust 经验；没有 Kubernetes 经验也可。'),
    ]);
    expect(chineseWaiver.leaderboard.find(row => row.label === 'Python')).toMatchObject({ postingCount: 1, requiredCount: 1 });
    expect(chineseWaiver.leaderboard.find(row => row.label === 'Java')).toBeUndefined();
    expect(chineseWaiver.leaderboard.find(row => row.label === 'Go')).toBeUndefined();
    expect(chineseWaiver.leaderboard.find(row => row.label === 'Rust')).toBeUndefined();
    expect(chineseWaiver.leaderboard.find(row => row.label === 'Kubernetes')).toBeUndefined();

    const chinesePermissivePrefix = analyzeJdCorpus([
      jdItem('waive-zh-perm', '后端工程师', '可以不熟悉 Docker，但必须精通 Python。可不熟悉 Go，对 Redis 不做要求。'),
    ]);
    expect(chinesePermissivePrefix.leaderboard.find(row => row.label === 'Python')).toMatchObject({ postingCount: 1, requiredCount: 1 });
    expect(chinesePermissivePrefix.leaderboard.find(row => row.label === 'Docker')).toBeUndefined();
    expect(chinesePermissivePrefix.leaderboard.find(row => row.label === 'Go')).toBeUndefined();
    expect(chinesePermissivePrefix.leaderboard.find(row => row.label === 'Redis')).toBeUndefined();

    const listWaiver = analyzeJdCorpus([
      jdItem('waive-en-list', 'Backend Engineer', 'Requirements: No Java, Go, or Rust experience required. Does not require Docker, must know Python. Must know TypeScript and C++ is not required. Experience with PHP and Ruby is not required.'),
      jdItem('waive-en-list-and', 'Backend Engineer', 'Requirements: No Java, Go, and Rust are required. Must know Python.'),
    ]);
    expect(listWaiver.leaderboard.find(row => row.label === 'Python')).toMatchObject({ postingCount: 2, requiredCount: 2 });
    expect(listWaiver.leaderboard.find(row => row.label === 'TypeScript')).toMatchObject({ postingCount: 1, requiredCount: 1 });
    for (const waived of ['Java', 'Go', 'Rust', 'Docker', 'C++', 'PHP']) {
      expect(listWaiver.leaderboard.find(row => row.label === waived)).toBeUndefined();
    }

    for (const mandatoryPlusTrailingWaiver of [
      'Requirements: Python is essential and Docker is not required.',
      'Requirements: Python is necessary and Docker is not required.',
      'Requirements: Python is needed and Docker is not required.',
      'Requirements: Proficient in Python and Docker is not required.',
    ]) {
      const preserved = analyzeJdCorpus([jdItem('preserve-mandatory', 'Backend Engineer', mandatoryPlusTrailingWaiver)]);
      expect(preserved.leaderboard.find(row => row.label === 'Python')).toMatchObject({ postingCount: 1, requiredCount: 1 });
      expect(preserved.leaderboard.find(row => row.label === 'Docker')).toBeUndefined();
    }

    const dottedWaivers = analyzeJdCorpus([
      jdItem('waive-node', 'Backend Engineer', 'Requirements: No Node.js experience is required. Must know Python.'),
      jdItem('waive-next', 'Frontend Engineer', 'Requirements: No Next.js or React.js experience required. Must know TypeScript.'),
      jdItem('waive-comma-pos', 'Backend Engineer', 'No Node.js, Python is required.'),
      jdItem('waive-comma-exp-pos', 'Backend Engineer', 'No Node.js, Python experience is required.'),
      jdItem('waive-semi-and-pos', 'Backend Engineer', 'No Node.js; Python and Go are required.'),
      jdItem('waive-comma-strong-pos', 'Backend Engineer', 'No Node.js, strong Python experience required.'),
      jdItem('waive-comma-years-pos', 'Backend Engineer', 'No Node.js, 3+ years Python experience required.'),
      jdItem('waive-comma-leading-and-pos', 'Backend Engineer', 'No Node.js, and Python is required.'),
      jdItem('waive-comma-but-pos', 'Backend Engineer', 'No Node.js, but Python is required.'),
      jdItem('waive-comma-multi-but-pos', 'Backend Engineer', 'No Node.js, Next.js, but Python is required.'),
    ]);
    expect(dottedWaivers.leaderboard.find(row => row.label === 'Python')).toMatchObject({ postingCount: 9, requiredCount: 9 });
    expect(dottedWaivers.leaderboard.find(row => row.label === 'Go')).toMatchObject({ postingCount: 1, requiredCount: 1 });
    expect(dottedWaivers.leaderboard.find(row => row.label === 'TypeScript')).toMatchObject({ postingCount: 1, requiredCount: 1 });
    for (const waived of ['Node.js', 'Next.js', 'React', 'JavaScript']) {
      expect(dottedWaivers.leaderboard.find(row => row.label === waived)).toBeUndefined();
    }

    const andWaivers = analyzeJdCorpus([
      jdItem('waive-and-basic', 'Backend Engineer', 'Requirements: No Node.js and Python is required.'),
      jdItem('waive-and-exp', 'Backend Engineer', 'Requirements: No Node.js experience and Python is required.'),
      jdItem('waive-and-strong', 'Backend Engineer', 'Requirements: No Node.js and strong Python experience is required.'),
      jdItem('waive-and-must', 'Backend Engineer', 'Requirements: No Node.js and must know Python.'),
      jdItem('waive-and-doesnot', 'Backend Engineer', 'Requirements: Does not require Node.js and Python is required.'),
      jdItem('waive-and-multi-req', 'Backend Engineer', 'Requirements: Does not require Node.js and Python and Go are required.'),
      jdItem('waive-and-expwith', 'Backend Engineer', 'Requirements: No experience with Node.js and Python is required.'),
      jdItem('waive-and-orlist', 'Backend Engineer', 'Requirements: No Node.js or Next.js and Python is required.'),
      jdItem('waive-and-two-waivers', 'Backend Engineer', 'Requirements: No Node.js and no Next.js and Python is required.'),
      jdItem('waive-and-trailing-waiver', 'Backend Engineer', 'Requirements: Must know Python and no Node.js.'),
      jdItem('waive-and-pref', 'Backend Engineer', 'Requirements: No Node.js and Docker is preferred.'),
      jdItem('waive-and-shared-plural', 'Backend Engineer', 'Requirements: No Java and Go are required. Must know Python.'),
      jdItem('waive-and-shared-exp', 'Backend Engineer', 'Requirements: No Java and Go experience is required. Must know Python.'),
    ]);
    expect(andWaivers.leaderboard.find(row => row.label === 'Python')).toMatchObject({ postingCount: 12, requiredCount: 12 });
    expect(andWaivers.leaderboard.find(row => row.label === 'Go')).toMatchObject({ postingCount: 1, requiredCount: 1 });
    expect(andWaivers.leaderboard.find(row => row.label === 'Docker')).toMatchObject({
      postingCount: 1,
      requiredCount: 0,
      preferredCount: 1,
    });
    for (const waived of ['Node.js', 'Next.js', 'JavaScript', 'Java']) {
      expect(andWaivers.leaderboard.find(row => row.label === waived)).toBeUndefined();
    }

    const nonOxfordSharedWaivers = analyzeJdCorpus([
      jdItem('waive-nonoxford-3', 'Backend Engineer', 'Requirements: No HTML, CSS and JavaScript are required. Must know Python.'),
      jdItem('waive-nonoxford-4', 'Backend Engineer', 'Requirements: No HTML, CSS, TypeScript and JavaScript are required. Must know Python.'),
      jdItem('waive-nonoxford-or-exp', 'Backend Engineer', 'Requirements: No HTML, CSS or JavaScript experience is required. Must know Python.'),
      jdItem('waive-nonoxford-and-exp', 'Backend Engineer', 'Requirements: No HTML, CSS and JavaScript experience is required. Must know Python.'),
      jdItem('waive-but-plural', 'Backend Engineer', 'No Node.js, but Python and Go are required.'),
    ]);
    expect(nonOxfordSharedWaivers.leaderboard.find(row => row.label === 'Python')).toMatchObject({ postingCount: 5, requiredCount: 5 });
    expect(nonOxfordSharedWaivers.leaderboard.find(row => row.label === 'Go')).toMatchObject({ postingCount: 1, requiredCount: 1 });
    for (const waived of ['HTML', 'CSS', 'JavaScript', 'TypeScript', 'Node.js']) {
      expect(nonOxfordSharedWaivers.leaderboard.find(row => row.label === waived)).toBeUndefined();
    }

    const waivedAi = classifyJdRoles({ title: 'Backend Engineer', jdText: 'Requirements: No LLM or RAG experience required. Must build Python APIs.' }, 'smart');
    expect(waivedAi.matchedRoles).not.toContain('ai');

    const positiveGuards = analyzeJdCorpus([
      jdItem(
        'positive-guards',
        '后端工程师',
        '任职要求：熟悉 NoSQL、MongoDB、Python 或 Go 均可；不少于 3 年 Java 经验；including but not limited to React and TypeScript；not only Docker but also Kubernetes；not only Redis, also Linux；负责构建无需人工干预的 CI/CD 流水线。',
      ),
    ]);
    expect(positiveGuards.leaderboard.find(row => row.label === 'SQL')).toBeUndefined();
    for (const label of ['MongoDB', 'Python', 'Go', 'Java', 'React', 'TypeScript', 'Docker', 'Kubernetes', 'Redis', 'Linux', '持续集成']) {
      expect(positiveGuards.leaderboard.find(row => row.label === label)).toBeDefined();
    }
  });
});

it('uses JD denominators, deduplicates companies and computes tiers, pairs, salary and role scope', () => {
  const items = [
    jdItem('a', '前端', '职责：React\n任职要求：熟悉 React 和 TypeScript；Go 优先', { company: ' Ａ公司 ' }),
    jdItem('b', '全栈', '熟悉 React、TypeScript 和 Python', { company: 'a公司' }),
    jdItem('c', '后端', '熟悉 PostgreSQL'),
    jdItem('d', '后端', '熟悉 Redis'),
    jdItem('e', '后端', '精通 Java'),
    jdItem('f', '后端', '熟悉 Go'),
    jdItem('g', '后端', '熟悉 C#'),
    jdItem('h', 'AI', '熟悉 LLM'),
    jdItem('i', 'AI', '   '),
  ];
  function salary(upper: number, status: 'monthly' | 'non_monthly' = 'monthly') {
    return { raw: String(upper), currency: 'CNY' as const, status, monthlyUpperCny: upper, monthlyLowerCny: null, monthsPerYear: null };
  }
  items[0]!.salary = salary(20000);
  items[1]!.salary = salary(40000);
  items[2]!.salary = salary(999999, 'non_monthly');
  const report = analyzeJdCorpus(items, { categoryFilter: 'frontend_experience' });
  expect(report.analyzedJdCount).toBe(8);
  expect(report.analyzedCompanyCount).toBe(7);
  expect(report.leaderboard.find(row => row.label === 'React')).toMatchObject({ postingCount: 2, postingRate: 25, companyCount: 1, companyRate: 14, requiredCount: 2, tier: 'high' });
  expect(report.commonalityTiers.niche.map(item => item.label)).not.toContain('Java');
  expect(report.commonalityTiers.high.map(item => item.label)).toContain('React');
  expect(analyzeJdCorpus(items).commonalityTiers.niche.map(item => item.label)).toContain('Java');
  expect(report.pairBoard[0]).toMatchObject({ label: 'React + TypeScript', postingCount: 2, postingRate: 25, companyCount: 1, postingIds: ['a', 'b'] });
  expect(report.salary).toEqual({ sampleCount: 2, median: 30000, avg: 30000, min: 20000, max: 40000 });
  expect(analyzeJdCorpus(items.slice(0, 3)).commonalityTiers.core.map(item => item.label)).toContain('React');
  const ai = analyzeJdCorpus(items, { role: 'ai', customKeywords: ['LLM'] });
  expect(ai.matchedPostings.map(item => item.id)).toEqual(['h']);
  expect(ai.roleBoard.find(role => role.id === 'all')).toMatchObject({ postingCount: 9, shareOfCorpus: 100 });
  expect(ai.roleBoard.find(role => role.id === 'frontend')).toMatchObject({ postingCount: 1, shareOfCorpus: 11 });
  expect(ai.salary.sampleCount).toBe(0);
});

it('classifies commonality tiers using exact unrounded coverage thresholds', () => {
  const items = Array.from({ length: 101 }, (_, index) => {
    const skills = [
      ...(index < 50 ? ['Redis'] : []),
      ...(index < 25 ? ['Docker'] : []),
      'Linux',
    ];
    return jdItem(`tier-${index}`, '后端工程师', `熟悉 ${skills.join('、')}`);
  });
  const report = analyzeJdCorpus(items);
  expect(report.leaderboard.find(row => row.label === 'Linux')).toMatchObject({ postingCount: 101, postingRate: 100, tier: 'core' });
  expect(report.leaderboard.find(row => row.label === 'Redis')).toMatchObject({ postingCount: 50, postingRate: 49, tier: 'high' });
  expect(report.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ postingCount: 25, postingRate: 24, tier: 'niche' });
  const markdown = formatJdInsightsMarkdown(report, DEFAULT_JD_INSIGHTS_FILTER);
  expect(markdown).toContain('50（49%）');
  expect(markdown).toContain('25（24%）');
  expect(markdown).not.toContain('50（50%）');
  expect(markdown).not.toContain('25（25%）');
  const exact100 = analyzeJdCorpus(items.slice(0, 100));
  expect(exact100.leaderboard.find(row => row.label === 'Redis')).toMatchObject({ postingCount: 50, postingRate: 50, tier: 'core' });
  expect(exact100.leaderboard.find(row => row.label === 'Docker')).toMatchObject({ postingCount: 25, postingRate: 25, tier: 'high' });
});

it('scopes contacted and inbox-enriched JD sources cleanly and exports only JD-derived data with corpus stats', () => {
  const items = [
    jdItem('a', 'AI', '熟悉 React 和 RAG', { contacted: true }),
    jdItem('b', '前端', '熟悉 React'),
    jdItem('c', '后端', '熟悉 Go 和 Docker', { source: 'crawl_task', jdOrigin: 'inbox_manual', contacted: true }),
    jdItem('d', '前端工程师', '熟悉 Java 和 MySQL', {
      company: '采集公司',
      source: 'crawl_task',
      jdOrigin: 'crawled',
      contacted: true,
      conversationId: '77777777-7777-4777-8777-777777777777',
      inboxJd: {
        conversationId: '77777777-7777-4777-8777-777777777777',
        title: '后端工程师',
        company: '会话公司',
        url: null,
        jdText: '熟悉 Rust 和 PostgreSQL',
        jdOrigin: 'inbox_snapshot',
        observedAt: '2026-12-03T09:00:00.000Z',
      },
    }),
    jdItem('e', '全栈工程师', '熟悉 Python', {
      company: '采集公司B',
      source: 'crawl_task',
      jdOrigin: 'crawled',
      contacted: true,
      conversationId: '88888888-8888-4888-8888-888888888888',
      inboxJd: {
        conversationId: '88888888-8888-4888-8888-888888888888',
        title: '后端工程师',
        company: '会话公司B',
        url: null,
        jdText: '',
        jdOrigin: 'missing',
        observedAt: '2026-12-04T09:00:00.000Z',
      },
    }),
  ];
  Object.assign(items[0]!, { resumeText: 'PRIVATE_RESUME', greeting: 'PRIVATE_GREETING', apiKey: 'PRIVATE_SECRET' });
  expect(analyzeJdCorpus(items, { disposition: 'eligible', city: '广州' }).matchedPostings.map(item => item.id)).toEqual(['b']);
  expect(analyzeJdCorpus(items, { disposition: 'contacted' }).matchedPostings.map(item => item.id)).toEqual(['a', 'c', 'd', 'e']);
  const crawlOnly = analyzeJdCorpus(items, { source: 'crawl_task' });
  expect(crawlOnly.analyzedJdCount).toBe(4);
  expect(crawlOnly.matchedPostings.find(item => item.id === 'c')).toMatchObject({ jdText: '', jdOrigin: 'missing', inboxJd: null });
  expect(crawlOnly.matchedPostings.find(item => item.id === 'd')).toMatchObject({
    title: '前端工程师',
    company: '采集公司',
    jdText: '熟悉 Java 和 MySQL',
    jdOrigin: 'crawled',
    inboxJd: null,
  });
  expect(crawlOnly.matchedPostings.find(item => item.id === 'd')?.matchedRoles).toContain('frontend');
  expect(crawlOnly.matchedPostings.find(item => item.id === 'e')).toMatchObject({ jdText: '熟悉 Python', jdOrigin: 'crawled', inboxJd: null });
  expect(crawlOnly.leaderboard.find(row => row.label === 'Go')).toBeUndefined();
  expect(crawlOnly.leaderboard.find(row => row.label === 'Rust')).toBeUndefined();
  const inboxOnly = analyzeJdCorpus(items, { source: 'boss_inbox' });
  expect(inboxOnly.matchedPostings.map(item => item.id)).toEqual(['c', 'd', 'e']);
  expect(inboxOnly.matchedPostings.every(item => item.source === 'boss_inbox')).toBe(true);
  const inboxD = inboxOnly.matchedPostings.find(item => item.id === 'd');
  expect(inboxD).toMatchObject({
    source: 'boss_inbox',
    title: '后端工程师',
    company: '会话公司',
    jdText: '熟悉 Rust 和 PostgreSQL',
    jdOrigin: 'inbox_snapshot',
    conversationId: '77777777-7777-4777-8777-777777777777',
    observedAt: '2026-12-03T09:00:00.000Z',
  });
  expect(inboxD?.matchedRoles).toEqual(['all', 'backend']);
  expect(inboxOnly.matchedPostings.find(item => item.id === 'e')).toMatchObject({
    source: 'boss_inbox',
    title: '后端工程师',
    company: '会话公司B',
    jdText: '',
    jdOrigin: 'missing',
    conversationId: '88888888-8888-4888-8888-888888888888',
    observedAt: '2026-12-04T09:00:00.000Z',
  });
  expect(inboxOnly.companyBoard.map(group => group.company)).toContain('会话公司');
  expect(inboxOnly.companyBoard.map(group => group.company)).toContain('会话公司B');
  expect(inboxOnly.companyBoard.map(group => group.company)).not.toContain('采集公司');
  expect(inboxOnly.companyBoard.map(group => group.company)).not.toContain('采集公司B');
  expect(inboxOnly.analyzedJdCount).toBe(2);
  expect(inboxOnly.leaderboard.find(row => row.label === 'Rust')).toMatchObject({ postingCount: 1 });
  expect(inboxOnly.leaderboard.find(row => row.label === 'Rust')?.sampleQuotes[0]).toMatchObject({ company: '会话公司', title: '后端工程师' });
  expect(inboxOnly.leaderboard.find(row => row.label === 'Java')).toBeUndefined();
  expect(inboxOnly.leaderboard.find(row => row.label === 'Python')).toBeUndefined();
  expect(buildJdInsightsExportJson(inboxOnly, { ...DEFAULT_JD_INSIGHTS_FILTER, source: 'boss_inbox' }).matchedPostings.map(item => item.source))
    .toEqual(['boss_inbox', 'boss_inbox', 'boss_inbox']);
  const exportItems = [
    ...items,
    jdItem('SYNTHETIC_SECRET_ID', 'Backend SYNTHETIC_SECRET Engineer', 'Must know Python, use API key SYNTHETIC_SECRET', {
      company: 'SYNTHETIC_SECRET Corp',
      sitePostingId: 'SYNTHETIC_SECRET_ID',
      source: 'boss_inbox',
      jdOrigin: 'inbox_manual',
      contacted: true,
      location: '广州_PRIVATE_CITY',
    }),
  ];
  const exportReport = analyzeJdCorpus(exportItems);
  expect(exportReport.leaderboard.find(row => row.label === 'Python')?.sampleQuotes.some(quote => quote.text.includes('SYNTHETIC_SECRET'))).toBe(true);
  expect(JSON.stringify(exportReport)).not.toMatch(/PRIVATE_RESUME|PRIVATE_GREETING|PRIVATE_SECRET/);
  const stats = {
    totalUniquePostings: 1200, returnedPostings: 1000, truncated: true,
    crawlTaskCount: 5, crawlPostingCount: 950, inboxPostingCount: 50, withJdCount: 980, uniqueCompanies: 300,
  };
  const markdown = formatJdInsightsMarkdown(exportReport, DEFAULT_JD_INSIGHTS_FILTER, stats);
  const json = JSON.stringify(buildJdInsightsExportJson(exportReport, DEFAULT_JD_INSIGHTS_FILTER, stats));
  for (const data of [markdown, json]) {
    expect(data).toContain('React');
    expect(data).toContain('RAG');
    expect(data).toContain('Python');
    expect(data).not.toContain('熟悉 React 和 RAG');
    expect(data).not.toContain('SYNTHETIC_SECRET');
    expect(data).not.toContain('SYNTHETIC_SECRET Corp');
    expect(data).not.toContain('Backend SYNTHETIC_SECRET Engineer');
    expect(data).not.toContain('use API key');
    expect(data).not.toContain('采集公司');
    expect(data).not.toMatch(/PRIVATE_/);
  }
  expect(json).not.toContain('sampleQuotes');
  expect(json).not.toContain('sampleClauses');
  expect(json).not.toContain('postingIds');
  expect(markdown).toContain('已按上限截断');
  expect(markdown).toContain('1200');
  expect(JSON.parse(json).corpusStats).toEqual(stats);

  const activeSecretFilter: JdInsightsFilter = {
    ...DEFAULT_JD_INSIGHTS_FILTER,
    customKeywords: ['SYNTHETIC_SECRET'],
    city: '广州_PRIVATE_CITY',
  };
  const secretSearchReport = analyzeJdCorpus(exportItems, activeSecretFilter);
  expect(secretSearchReport.matchedPostings.map(item => item.id)).toEqual(['SYNTHETIC_SECRET_ID']);
  const secretMarkdown = formatJdInsightsMarkdown(secretSearchReport, activeSecretFilter, stats);
  const secretExportObj = buildJdInsightsExportJson(secretSearchReport, activeSecretFilter, stats);
  const secretJson = JSON.stringify(secretExportObj);
  expect(secretMarkdown).not.toContain('SYNTHETIC_SECRET');
  expect(secretMarkdown).not.toContain('广州_PRIVATE_CITY');
  expect(secretMarkdown).not.toContain('use API key');
  expect(secretJson).not.toContain('SYNTHETIC_SECRET');
  expect(secretJson).not.toContain('广州_PRIVATE_CITY');
  expect(secretJson).not.toContain('use API key');
  expect(secretJson).not.toContain('title');
  expect(secretExportObj.matchedPostingCount).toBe(1);
  expect(secretExportObj.companyCount).toBe(1);
  expect(secretExportObj.companyDistribution).toEqual([{ rank: 1, postingCount: 1 }]);
  expect(secretExportObj.matchedPostings).toEqual([
    expect.objectContaining({ source: 'boss_inbox', jdOrigin: 'inbox_manual' }),
  ]);
  expect(secretExportObj.filter).toEqual({
    role: 'all',
    matchScope: 'smart',
    customKeywordCount: 1,
    customOperator: 'or',
    source: 'all',
    disposition: 'all',
    hasCityFilter: true,
    categoryFilter: 'all',
    priorityFilter: 'all',
    rankBy: 'posting_rate',
  });

  const fullLoadedStats = {
    totalUniquePostings: 4, returnedPostings: 4, truncated: false,
    crawlTaskCount: 1, crawlPostingCount: 4, inboxPostingCount: 0, withJdCount: 4, uniqueCompanies: 4,
  };
  const filteredScopeMarkdown = formatJdInsightsMarkdown(secretSearchReport, activeSecretFilter, fullLoadedStats);
  expect(filteredScopeMarkdown).toContain('语料加载范围（全部来源）：共 4 条去重岗位，已加载全部 4 条（采集任务 1 个）。');
  expect(filteredScopeMarkdown).toContain('当前筛选统计样本：赛道 全部岗位 · 来源 全部来源 · 命中岗位 1');
  expect(filteredScopeMarkdown).not.toContain('已统计全部 4 条');
});

it('reuses pre-extracted corpus index with exact filter parity, isolated reports, and compact view projections', () => {
  const mutableItems = [
    jdItem('a', 'AI 全栈工程师', '任职要求：熟悉 React、TypeScript 与 Python。加分项：熟悉 React SSR 与 RAG。', { company: '公司甲' }),
    jdItem('b', '后端工程师', '任职要求：精通 Python 和 PostgreSQL，熟悉 Docker。', {
      company: '公司乙',
      source: 'crawl_task',
      jdOrigin: 'inbox_manual',
      contacted: true,
      conversationId: '77777777-7777-4777-8777-777777777777',
      inboxJd: {
        conversationId: '77777777-7777-4777-8777-777777777777',
        title: '后端工程师',
        company: '公司乙',
        url: null,
        jdText: 'INBOX_SECRET_FULL_TEXT_MARKER',
        jdOrigin: 'inbox_snapshot',
        observedAt: '2026-12-01T00:00:00.000Z',
      },
    }),
    jdItem('c', '前端工程师', '任职要求：熟悉 React 和 TypeScript。', { company: '公司甲', location: '深圳' }),
  ];
  const index = createJdCorpusIndex(mutableItems);
  mutableItems[0]!.title = 'MUTATED_TITLE';
  mutableItems[0]!.jdText = 'MUTATED_JD';
  mutableItems.pop();

  const filters: Partial<JdInsightsFilter>[] = [
    {},
    { role: 'backend', rankBy: 'company_count' },
    { priorityFilter: 'preferred', categoryFilter: 'frontend_experience' },
    { customKeywords: ['Python', 'React'], customOperator: 'or', matchScope: 'title_and_jd' },
    { source: 'crawl_task', disposition: 'contacted' },
    { city: '深圳', rankBy: 'required_count' },
  ];
  const baselineItems = [
    jdItem('a', 'AI 全栈工程师', '任职要求：熟悉 React、TypeScript 与 Python。加分项：熟悉 React SSR 与 RAG。', { company: '公司甲' }),
    jdItem('b', '后端工程师', '任职要求：精通 Python 和 PostgreSQL，熟悉 Docker。', {
      company: '公司乙',
      source: 'crawl_task',
      jdOrigin: 'inbox_manual',
      contacted: true,
      conversationId: '77777777-7777-4777-8777-777777777777',
      inboxJd: {
        conversationId: '77777777-7777-4777-8777-777777777777',
        title: '后端工程师',
        company: '公司乙',
        url: null,
        jdText: 'INBOX_SECRET_FULL_TEXT_MARKER',
        jdOrigin: 'inbox_snapshot',
        observedAt: '2026-12-01T00:00:00.000Z',
      },
    }),
    jdItem('c', '前端工程师', '任职要求：熟悉 React 和 TypeScript。', { company: '公司甲', location: '深圳' }),
  ];
  for (const filter of filters) {
    expect(analyzeJdCorpusIndex(index, filter)).toEqual(analyzeJdCorpus(baselineItems, filter));
  }

  const full = analyzeJdCorpusIndex(index, DEFAULT_JD_INSIGHTS_FILTER);
  const mutatedCopy = analyzeJdCorpusIndex(index, DEFAULT_JD_INSIGHTS_FILTER);
  mutatedCopy.matchedPostings[0]!.requirements.length = 0;
  mutatedCopy.matchedPostings[0]!.matchedRoles.length = 0;
  mutatedCopy.leaderboard.length = 0;
  mutatedCopy.roleBoard[0]!.topRequirements.length = 0;
  mutatedCopy.companyBoard[0]!.postingIds.length = 0;
  mutatedCopy.salary.median = -1;
  expect(analyzeJdCorpusIndex(index, DEFAULT_JD_INSIGHTS_FILTER)).toEqual(full);

  const view = toJdInsightsViewReport({
    ...full,
    matchedPostings: full.matchedPostings.map(posting => ({
      ...posting,
      url: 'https://user:SECRET_URL_CRED@example.com/job/1',
    })),
  });
  expect(view.matchedPostings[0]).not.toHaveProperty('jdText');
  expect(view.matchedPostings[0]).not.toHaveProperty('clauses');
  expect(view.matchedPostings[0]).not.toHaveProperty('inboxJd');
  expect(view.matchedPostings[0]).not.toHaveProperty('url');
  expect(JSON.stringify(view)).not.toContain('INBOX_SECRET_FULL_TEXT_MARKER');
  expect(JSON.stringify(view)).not.toContain('SECRET_URL_CRED');
  expect(view.matchedPostings[0]).toMatchObject({ hasJd: true, jdLength: baselineItems[0]!.jdText.length });
  expect(buildJdInsightsExportJson(view, DEFAULT_JD_INSIGHTS_FILTER)).toEqual(buildJdInsightsExportJson(full, DEFAULT_JD_INSIGHTS_FILTER));
  expect(formatJdInsightsMarkdown(view, DEFAULT_JD_INSIGHTS_FILTER)).toBe(formatJdInsightsMarkdown(full, DEFAULT_JD_INSIGHTS_FILTER));

  const preferredQuotes = extractDrilldownQuotes(full, {
    postingIds: ['a', 'c'],
    requirementIds: ['React'],
    priority: 'preferred',
  });
  expect(preferredQuotes).toEqual({
    totalPostingCount: 2,
    postingOffset: 0,
    postingLimit: 20,
    hasMorePostings: false,
    postingIds: ['a', 'c'],
    quotesByPostingId: {
      a: [{ text: '熟悉 React SSR 与 RAG', priority: 'preferred', requirementIds: ['RAG', 'React', '服务端渲染'] }],
    },
    quoteMetaByPostingId: {
      a: { totalCount: 1, offset: 0, shownCount: 1, hasMore: false },
      c: { totalCount: 0, offset: 0, shownCount: 0, hasMore: false },
    },
  });

  const denseClauses = Array.from({ length: 50 }, (_, i) => `${i + 1}. 熟悉 Python、React 与 Docker，第 ${i + 1} 项要求。`).join('\n');
  const denseItems = Array.from({ length: 30 }, (_, i) =>
    jdItem(`dense-${i}`, '全栈工程师', i === 0 ? denseClauses : Array.from({ length: 12 }, (__, j) => `${j + 1}. 熟悉 Python 第 ${j + 1} 项。`).join('\n')));
  const denseReport = analyzeJdCorpus(denseItems, { customKeywords: ['Python', 'React', 'Docker'], customOperator: 'and' });
  expect(denseReport.matchedPostings).toHaveLength(1);
  expect(denseReport.matchedPostings[0]!.customHits.length).toBe(3 * MAX_CUSTOM_HITS_PER_KEYWORD);
  const denseView = toJdInsightsViewReport(denseReport);
  expect(denseView.matchedPostings[0]!.customHits.length).toBeLessThanOrEqual(8);

  const pythonAll = analyzeJdCorpus(denseItems);
  const pythonPostingIds = pythonAll.leaderboard.find(row => row.label === 'Python')!.postingIds;
  const page1 = extractDrilldownQuotes(pythonAll, { postingIds: pythonPostingIds, requirementIds: ['Python'] });
  expect(page1.totalPostingCount).toBe(30);
  expect(page1.hasMorePostings).toBe(true);
  expect(page1.postingIds).toHaveLength(20);
  expect(page1.quotesByPostingId['dense-0']).toHaveLength(5);
  expect(page1.quoteMetaByPostingId['dense-0']).toEqual({ totalCount: 50, offset: 0, shownCount: 5, hasMore: true });

  const page2 = extractDrilldownQuotes(pythonAll, { postingIds: pythonPostingIds, requirementIds: ['Python'], postingOffset: 20 });
  expect(page2.postingIds).toHaveLength(10);
  expect(page2.hasMorePostings).toBe(false);

  const moreQuotes = extractDrilldownQuotes(pythonAll, {
    postingIds: ['dense-0'],
    requirementIds: ['Python'],
    quoteOffset: 5,
    quotesPerPostingLimit: 20,
  });
  expect(moreQuotes.quotesByPostingId['dense-0']).toHaveLength(20);
  expect(moreQuotes.quoteMetaByPostingId['dense-0']).toEqual({ totalCount: 50, offset: 5, shownCount: 25, hasMore: true });
});
