import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { VStack } from '@astryxdesign/core/Layout';
import { Selector } from '@astryxdesign/core/Selector';
import { Spinner } from '@astryxdesign/core/Spinner';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Tokenizer } from '@astryxdesign/core/Tokenizer';
import type { CareerJdCorpusItem } from '../../../packages/contracts/src/career-insights';
import {
  analyzeJdCorpus, analyzeJdCorpusIndex, buildJdInsightsExportJson, createJdCorpusIndex,
  DEFAULT_DRILLDOWN_POSTING_LIMIT, DEFAULT_DRILLDOWN_QUOTES_PER_POSTING,
  DEFAULT_JD_INSIGHTS_FILTER, extractDrilldownQuotes, formatJdInsightsMarkdown,
  normalizeCustomKeywords, projectItemForSource, REQUIREMENT_CATEGORIES, ROLE_PRESETS,
  toJdInsightsViewReport, type DrilldownPostingQuoteMeta, type JdCorpusIndex,
  type JdInsightsClause, type JdInsightsFilter, type JdInsightsReport,
  type JdInsightsViewPosting, type JdInsightsViewReport, type JdPriority,
  type RolePresetId,
} from '../../../packages/career/src/jd-insights';
import type { JdInsightsWorkerRequest, JdInsightsWorkerResponse } from './career-jd-insights.worker';
import { api } from './api';
import type { Route } from './navigation';
import { saveBlob } from './resume-library';
import './career-jd-insights.css';

const tabs = [
  { value: 'ranking', label: '看榜 · 高频共性榜' },
  { value: 'categories', label: 'JD 要求分类列表' },
  { value: 'roles', label: '岗位赛道对比榜' },
  { value: 'companies', label: '命中公司与岗位' },
];
const priorities = { required: '必备', responsibility: '职责', preferred: '加分' };
const sourceLabels = { crawl_task: '任务采集', boss_inbox: '已交换简历会话' };
const originLabels = { crawled: '采集 JD', inbox_snapshot: '会话快照 JD', inbox_manual: '手动补充 JD', missing: '缺少 JD' };
const dispositionLabels = { eligible: '可投递', excluded: '已排除', needs_review: '待复核' };
const noSuggestions = { search: () => [], bootstrap: () => [] };
const DRILLDOWN_PAGE_SIZE = DEFAULT_DRILLDOWN_POSTING_LIMIT;
const DRILLDOWN_QUOTES_INITIAL = DEFAULT_DRILLDOWN_QUOTES_PER_POSTING;
const DRILLDOWN_QUOTES_STEP = 20;
const COMPANIES_PAGE_SIZE = 20;
const COMPANY_BADGE_LIMIT = 30;
const options = <T extends string>(labels: Record<T, string>) =>
  Object.entries<string>(labels).map(([value, label]) => ({ value: value as T, label }));

type Actions = { navigate: (route: Route) => void; onPreparation: (title: string, jdText: string) => void };
type PendingPreparation = { postingId: string; title: string; company: string; jdText: string };
type Drilldown = { label: string; requirementIds: string[]; priority?: JdPriority };
type Quote = JdInsightsViewReport['categories'][number]['sampleClauses'][number];
type CompletedAnalysis = {
  items: readonly CareerJdCorpusItem[];
  filter: JdInsightsFilter;
  corpusVersion: number;
  requestId: number;
  report: JdInsightsViewReport;
};

function PostingActions({
  item, getJdText, navigate, onRequestPreparation, isDisabled = false,
}: {
  item: JdInsightsViewPosting;
  getJdText: () => string;
  navigate: (route: Route) => void;
  onRequestPreparation: (pending: PendingPreparation) => void;
  isDisabled?: boolean;
}) {
  const titleLen = item.title.trim().length;
  const jdLen = item.jdLength;
  const tooLongTitle = titleLen > 120;
  const tooLongJd = jdLen > 12000;
  const canPrepare = !isDisabled && titleLen >= 2 && !tooLongTitle && jdLen >= 20 && !tooLongJd;
  return <div className="jd-insights-actions">
    {item.taskId && <Button size="sm" label="打开原任务" isDisabled={isDisabled} onClick={() => navigate({ page: 'career', taskId: item.taskId! })} />}
    {item.conversationId && <Button size="sm" label="打开原会话" isDisabled={isDisabled} onClick={() => navigate({ page: 'bossInbox', conversationId: item.conversationId! })} />}
    <Button size="sm" label="带入 JD 备题" isDisabled={!canPrepare}
      onClick={() => onRequestPreparation({ postingId: item.id, title: item.title, company: item.company, jdText: getJdText() })} />
    {tooLongJd ? <small>JD 超过 12000 字上限，不支持截断带入</small> : tooLongTitle ? <small>岗位名称超过 120 字上限，不支持截断带入</small> : null}
  </div>;
}

function JdRawDetails({ getJdText }: { getJdText: () => string }) {
  const [isOpen, setIsOpen] = useState(false);
  return <details onToggle={event => setIsOpen(event.currentTarget.open)}>
    <summary>JD 原文</summary>
    {isOpen ? <pre>{getJdText()}</pre> : null}
  </details>;
}

function QuoteCard({ quote, showRequirement }: { quote: Quote; showRequirement?: (id: string) => void }) {
  return <figure className="jd-insights-quote">
    <figcaption>{quote.company} · {quote.title} <Badge label={priorities[quote.priority]} /></figcaption>
    <blockquote>{quote.text}</blockquote>
    {showRequirement && <div className="jd-insights-actions">
      {quote.requirementIds.map(id => <Button key={id} size="sm" label={id} onClick={() => showRequirement(id)} />)}
    </div>}
  </figure>;
}

export function CareerJdInsightsPanel({ navigate, onPreparation }: Actions) {
  const [filter, setFilter] = useState(DEFAULT_JD_INSIGHTS_FILTER);
  const query = useQuery({
    queryKey: ['career-jd-corpus', filter.source],
    queryFn: () => api.careerJdCorpus(filter.source),
  });
  const [tab, setTab] = useState('ranking');
  const [drilldown, setDrilldown] = useState<Drilldown | null>(null);
  const [pendingPreparation, setPendingPreparation] = useState<PendingPreparation | null>(null);
  const [drilldownPage, setDrilldownPage] = useState(0);
  const [companiesPage, setCompaniesPage] = useState(0);
  const [showAllCompanies, setShowAllCompanies] = useState(false);
  const [completedAnalysis, setCompletedAnalysis] = useState<CompletedAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [workerError, setWorkerError] = useState<string | null>(null);
  const [workerGeneration, setWorkerGeneration] = useState(0);
  const [retryNonce, setRetryNonce] = useState(0);
  const [drilldownQuotes, setDrilldownQuotes] = useState<Record<string, JdInsightsClause[]>>({});
  const [drilldownQuoteMeta, setDrilldownQuoteMeta] = useState<Record<string, DrilldownPostingQuoteMeta>>({});
  const [isLoadingDrilldown, setIsLoadingDrilldown] = useState(false);
  const [loadingMorePostingId, setLoadingMorePostingId] = useState<string | null>(null);

  const workerRef = useRef<Worker | null>(null);
  const workerInitErrorRef = useRef<string | null>(null);
  const fallbackIndexRef = useRef<JdCorpusIndex | null>(null);
  const fallbackReportRef = useRef<JdInsightsReport | null>(null);
  const lastSentItemsRef = useRef<readonly CareerJdCorpusItem[] | null>(null);
  const latestRequestRef = useRef<{
    corpusVersion: number;
    requestId: number;
    items: readonly CareerJdCorpusItem[];
    filter: JdInsightsFilter;
  } | null>(null);
  const corpusVersionRef = useRef(0);
  const requestIdRef = useRef(0);
  const drilldownRequestIdRef = useRef(0);
  const appendQuoteRequestIdRef = useRef(0);

  function failWorkerAnalysis(message: string, terminateTarget?: Worker | null) {
    if (terminateTarget) {
      try {
        terminateTarget.terminate();
      } catch {
        // Ignore termination errors on broken worker instances.
      }
      if (workerRef.current === terminateTarget) workerRef.current = null;
    }
    lastSentItemsRef.current = null;
    latestRequestRef.current = null;
    setCompletedAnalysis(null);
    setDrilldown(null);
    setPendingPreparation(null);
    setDrilldownQuotes({});
    setDrilldownQuoteMeta({});
    setIsLoadingDrilldown(false);
    setLoadingMorePostingId(null);
    setIsAnalyzing(false);
    setWorkerError(message);
  }

  useEffect(() => {
    if (typeof Worker === 'undefined') return;
    let worker: Worker;
    try {
      worker = new Worker(new URL('./career-jd-insights.worker.ts', import.meta.url), { type: 'module' });
    } catch (error) {
      const message = error instanceof Error && error.message
        ? error.message
        : 'JD 分析后台线程初始化失败';
      workerRef.current = null;
      workerInitErrorRef.current = message;
      failWorkerAnalysis(message);
      return;
    }
    workerInitErrorRef.current = null;
    workerRef.current = worker;
    worker.onmessage = (event: MessageEvent<JdInsightsWorkerResponse>) => {
      const message = event.data;
      if (message.corpusVersion !== corpusVersionRef.current || message.requestId !== requestIdRef.current) return;
      if (message.type === 'report') {
        const pending = latestRequestRef.current;
        if (!pending || pending.corpusVersion !== message.corpusVersion || pending.requestId !== message.requestId) return;
        setCompletedAnalysis({
          items: pending.items,
          filter: pending.filter,
          corpusVersion: message.corpusVersion,
          requestId: message.requestId,
          report: message.report,
        });
        setIsAnalyzing(false);
        setWorkerError(null);
      } else if (message.type === 'drilldown_result') {
        if (message.mode === 'append_quotes') {
          if (message.drilldownRequestId !== appendQuoteRequestIdRef.current || !message.targetPostingId) return;
          const postingId = message.targetPostingId;
          const nextClauses = message.result.quotesByPostingId[postingId] ?? [];
          const nextMeta = message.result.quoteMetaByPostingId[postingId];
          setDrilldownQuotes(previous => ({
            ...previous,
            [postingId]: [...(previous[postingId] ?? []), ...nextClauses],
          }));
          if (nextMeta) {
            setDrilldownQuoteMeta(previous => ({ ...previous, [postingId]: nextMeta }));
          }
          setLoadingMorePostingId(null);
          return;
        }
        if (message.drilldownRequestId !== drilldownRequestIdRef.current) return;
        setDrilldownQuotes(message.result.quotesByPostingId);
        setDrilldownQuoteMeta(message.result.quoteMetaByPostingId);
        setIsLoadingDrilldown(false);
      } else if (message.type === 'error') {
        failWorkerAnalysis(message.message);
      }
    };
    worker.onerror = event => {
      failWorkerAnalysis(event.message || 'JD 分析后台线程运行失败', worker);
    };
    worker.onmessageerror = () => {
      failWorkerAnalysis('JD 分析后台线程消息解析失败', worker);
    };
    return () => {
      try {
        worker.terminate();
      } catch {
        // Ignore termination errors during unmount or retry cleanup.
      }
      if (workerRef.current === worker) workerRef.current = null;
      lastSentItemsRef.current = null;
    };
  }, [workerGeneration]);

  useEffect(() => {
    const items = query.data?.items;
    if (!items) return;
    if (items.length === 0) {
      corpusVersionRef.current += 1;
      requestIdRef.current += 1;
      lastSentItemsRef.current = items;
      latestRequestRef.current = null;
      fallbackIndexRef.current = null;
      fallbackReportRef.current = null;
      setCompletedAnalysis({
        items,
        filter,
        corpusVersion: corpusVersionRef.current,
        requestId: requestIdRef.current,
        report: toJdInsightsViewReport(analyzeJdCorpus([], filter)),
      });
      setIsAnalyzing(false);
      setWorkerError(null);
      return;
    }

    if (typeof Worker !== 'undefined') {
      if (!workerRef.current) {
        if (workerInitErrorRef.current) {
          failWorkerAnalysis(workerInitErrorRef.current);
        }
        return;
      }
      const isNewCorpus = items !== lastSentItemsRef.current;
      requestIdRef.current += 1;
      const requestId = requestIdRef.current;
      if (isNewCorpus) {
        corpusVersionRef.current += 1;
        lastSentItemsRef.current = items;
      }
      const corpusVersion = corpusVersionRef.current;
      latestRequestRef.current = { corpusVersion, requestId, items, filter };
      setIsAnalyzing(true);
      setWorkerError(null);
      const message: JdInsightsWorkerRequest = isNewCorpus
        ? { type: 'set_corpus', corpusVersion, requestId, items: [...items], filter }
        : { type: 'analyze', corpusVersion, requestId, filter };
      try {
        workerRef.current.postMessage(message);
      } catch (error) {
        failWorkerAnalysis(
          error instanceof Error && error.message ? error.message : 'JD 分析后台线程通信失败',
          workerRef.current,
        );
      }
      return;
    }

    const isNewCorpus = items !== lastSentItemsRef.current;
    requestIdRef.current += 1;
    const requestId = requestIdRef.current;
    if (isNewCorpus) {
      corpusVersionRef.current += 1;
      lastSentItemsRef.current = items;
    }
    const corpusVersion = corpusVersionRef.current;
    if (isNewCorpus || !fallbackIndexRef.current) {
      fallbackIndexRef.current = createJdCorpusIndex(items);
    }
    const fullReport = analyzeJdCorpusIndex(fallbackIndexRef.current, filter);
    fallbackReportRef.current = fullReport;
    setCompletedAnalysis({
      items,
      filter,
      corpusVersion,
      requestId,
      report: toJdInsightsViewReport(fullReport),
    });
    setIsAnalyzing(false);
    setWorkerError(null);
  }, [query.data?.items, filter, workerGeneration, retryNonce]);

  const isReportCurrent = completedAnalysis !== null
    && !query.isError
    && query.error === null
    && !query.isFetching
    && completedAnalysis.items === query.data?.items
    && completedAnalysis.filter === filter
    && !isAnalyzing
    && workerError === null;

  const detailItems = useMemo(() => {
    if (!drilldown || !isReportCurrent || !completedAnalysis) return [];
    return completedAnalysis.report.matchedPostings.filter(item =>
      drilldown.requirementIds.every(reqId =>
        item.requirements.some(hit => hit.id === reqId && (!drilldown.priority || hit.priorities.includes(drilldown.priority))),
      ),
    );
  }, [drilldown, isReportCurrent, completedAnalysis]);
  const detailPostingIds = useMemo(() => detailItems.map(item => item.id), [detailItems]);
  const totalDrilldownPages = Math.max(1, Math.ceil(detailItems.length / DRILLDOWN_PAGE_SIZE));
  const safeDrilldownPage = Math.min(drilldownPage, totalDrilldownPages - 1);

  useEffect(() => {
    if (!isReportCurrent) return;
    if (drilldownPage !== safeDrilldownPage) setDrilldownPage(safeDrilldownPage);
  }, [isReportCurrent, drilldownPage, safeDrilldownPage]);

  useEffect(() => {
    if (!query.isError && query.error === null) return;
    setDrilldown(null);
    setPendingPreparation(null);
    setDrilldownPage(0);
    setDrilldownQuotes({});
    setDrilldownQuoteMeta({});
    setIsLoadingDrilldown(false);
    setLoadingMorePostingId(null);
  }, [query.isError, query.error]);

  useEffect(() => {
    appendQuoteRequestIdRef.current += 1;
    if (!drilldown) {
      drilldownRequestIdRef.current += 1;
      setDrilldownQuotes({});
      setDrilldownQuoteMeta({});
      setIsLoadingDrilldown(false);
      setLoadingMorePostingId(null);
      return;
    }
    if (!isReportCurrent || !completedAnalysis || detailPostingIds.length === 0) {
      drilldownRequestIdRef.current += 1;
      setDrilldownQuotes({});
      setDrilldownQuoteMeta({});
      setIsLoadingDrilldown(false);
      setLoadingMorePostingId(null);
      return;
    }
    drilldownRequestIdRef.current += 1;
    const drilldownRequestId = drilldownRequestIdRef.current;
    const postingOffset = safeDrilldownPage * DRILLDOWN_PAGE_SIZE;
    const requestPayload = {
      postingIds: detailPostingIds,
      requirementIds: drilldown.requirementIds,
      ...(drilldown.priority ? { priority: drilldown.priority } : {}),
      postingOffset,
      postingLimit: DRILLDOWN_PAGE_SIZE,
      quoteOffset: 0,
      quotesPerPostingLimit: DRILLDOWN_QUOTES_INITIAL,
    };
    if (workerRef.current) {
      setIsLoadingDrilldown(true);
      setLoadingMorePostingId(null);
      const message: JdInsightsWorkerRequest = {
        type: 'drilldown',
        corpusVersion: completedAnalysis.corpusVersion,
        requestId: completedAnalysis.requestId,
        drilldownRequestId,
        mode: 'page',
        ...requestPayload,
      };
      try {
        workerRef.current.postMessage(message);
      } catch (error) {
        failWorkerAnalysis(
          error instanceof Error && error.message ? error.message : 'JD 分析后台线程通信失败',
          workerRef.current,
        );
      }
      return;
    }
    if (fallbackReportRef.current) {
      const result = extractDrilldownQuotes(fallbackReportRef.current, requestPayload);
      setDrilldownQuotes(result.quotesByPostingId);
      setDrilldownQuoteMeta(result.quoteMetaByPostingId);
      setIsLoadingDrilldown(false);
    }
  }, [drilldown, safeDrilldownPage, completedAnalysis, isReportCurrent, detailPostingIds]);

  const rawItemsById = useMemo(
    () => new Map((query.data?.items ?? []).map(item => [item.id, item])),
    [query.data?.items],
  );
  const activeSource = completedAnalysis?.filter.source ?? filter.source;
  function jdTextFor(postingId: string) {
    const raw = rawItemsById.get(postingId);
    if (!raw) return '';
    return projectItemForSource(raw, activeSource)?.jdText ?? '';
  }

  const report = !query.isError && query.error === null ? (completedAnalysis?.report ?? null) : null;
  const pendingPreparationPosting = pendingPreparation && isReportCurrent && report
    ? report.matchedPostings.find(item => item.id === pendingPreparation.postingId) ?? null
    : null;
  const pendingPreparationLiveJd = pendingPreparationPosting ? jdTextFor(pendingPreparationPosting.id) : '';
  const isPendingPreparationValid = Boolean(
    pendingPreparation
    && isReportCurrent
    && !query.isFetching
    && pendingPreparationPosting
    && pendingPreparationPosting.title === pendingPreparation.title
    && pendingPreparationPosting.company === pendingPreparation.company
    && pendingPreparationLiveJd === pendingPreparation.jdText
    && pendingPreparationLiveJd.trim().length >= 20,
  );

  useEffect(() => {
    if (!pendingPreparation || query.isFetching) return;
    if (query.isError || query.error !== null || workerError !== null || (isReportCurrent && !isPendingPreparationValid)) {
      setPendingPreparation(null);
    }
  }, [pendingPreparation, query.isFetching, query.isError, query.error, workerError, isReportCurrent, isPendingPreparationValid]);

  const activePreset = ROLE_PRESETS.find(preset => preset.id === filter.role);
  const actions = {
    navigate,
    onRequestPreparation: (pending: PendingPreparation) => {
      if (!isReportCurrent) return;
      setPendingPreparation(pending);
    },
  };

  function clearWorkerFailureForRetry() {
    if (workerError === null && (typeof Worker === 'undefined' || workerRef.current)) return;
    lastSentItemsRef.current = null;
    setWorkerError(null);
    if (typeof Worker !== 'undefined' && !workerRef.current) {
      setWorkerGeneration(previous => previous + 1);
    } else {
      setRetryNonce(previous => previous + 1);
    }
  }
  function retryAnalysis() {
    lastSentItemsRef.current = null;
    setCompletedAnalysis(null);
    setDrilldown(null);
    setPendingPreparation(null);
    setDrilldownPage(0);
    setDrilldownQuotes({});
    setDrilldownQuoteMeta({});
    setLoadingMorePostingId(null);
    setWorkerError(null);
    if (typeof Worker !== 'undefined') {
      setWorkerGeneration(previous => previous + 1);
    } else {
      setRetryNonce(previous => previous + 1);
    }
  }
  function refreshCorpus() {
    setDrilldown(null);
    setPendingPreparation(null);
    setDrilldownPage(0);
    setDrilldownQuotes({});
    setDrilldownQuoteMeta({});
    setIsLoadingDrilldown(false);
    setLoadingMorePostingId(null);
    void query.refetch().then(result => {
      if (result.isError) {
        lastSentItemsRef.current = null;
        latestRequestRef.current = null;
        setCompletedAnalysis(null);
        setIsAnalyzing(false);
        return;
      }
      lastSentItemsRef.current = null;
      setCompletedAnalysis(null);
      setWorkerError(null);
      if (typeof Worker !== 'undefined' && !workerRef.current) {
        setWorkerGeneration(previous => previous + 1);
      } else {
        setRetryNonce(previous => previous + 1);
      }
    });
  }
  function update<K extends keyof JdInsightsFilter>(key: K, value: JdInsightsFilter[K]) {
    setDrilldown(null);
    setPendingPreparation(null);
    setDrilldownPage(0);
    setCompaniesPage(0);
    clearWorkerFailureForRetry();
    setFilter(previous => ({ ...previous, [key]: value }));
  }
  function resetFilters() {
    setDrilldown(null);
    setPendingPreparation(null);
    setDrilldownPage(0);
    setCompaniesPage(0);
    setShowAllCompanies(false);
    clearWorkerFailureForRetry();
    setFilter({ ...DEFAULT_JD_INSIGHTS_FILTER });
  }
  function select<K extends keyof JdInsightsFilter>(key: K, label: string, labels: Record<Extract<JdInsightsFilter[K], string>, string>) {
    const choices = options(labels);
    return <Selector width="100%" label={label} value={String(filter[key])} options={choices}
      onChange={value => {
        const option = choices.find(choice => choice.value === value);
        if (option) update(key, option.value);
      }} />;
  }
  function openDrilldown(next: Drilldown) {
    if (!isReportCurrent) return;
    setDrilldownPage(0);
    setDrilldownQuotes({});
    setDrilldownQuoteMeta({});
    setLoadingMorePostingId(null);
    setDrilldown(next);
  }
  function changeDrilldownPage(nextPage: number) {
    setDrilldownQuotes({});
    setDrilldownQuoteMeta({});
    setLoadingMorePostingId(null);
    setDrilldownPage(nextPage);
  }
  function loadMoreQuotes(postingId: string, offset: number) {
    if (!drilldown || !isReportCurrent || !completedAnalysis) return;
    appendQuoteRequestIdRef.current += 1;
    const drilldownRequestId = appendQuoteRequestIdRef.current;
    const requestPayload = {
      postingIds: [postingId],
      requirementIds: drilldown.requirementIds,
      ...(drilldown.priority ? { priority: drilldown.priority } : {}),
      postingOffset: 0,
      postingLimit: 1,
      quoteOffset: offset,
      quotesPerPostingLimit: DRILLDOWN_QUOTES_STEP,
    };
    if (workerRef.current) {
      setLoadingMorePostingId(postingId);
      try {
        workerRef.current.postMessage({
          type: 'drilldown',
          corpusVersion: completedAnalysis.corpusVersion,
          requestId: completedAnalysis.requestId,
          drilldownRequestId,
          mode: 'append_quotes',
          targetPostingId: postingId,
          ...requestPayload,
        } satisfies JdInsightsWorkerRequest);
      } catch (error) {
        failWorkerAnalysis(
          error instanceof Error && error.message ? error.message : 'JD 分析后台线程通信失败',
          workerRef.current,
        );
      }
      return;
    }
    if (fallbackReportRef.current) {
      const result = extractDrilldownQuotes(fallbackReportRef.current, requestPayload);
      const nextClauses = result.quotesByPostingId[postingId] ?? [];
      const nextMeta = result.quoteMetaByPostingId[postingId];
      setDrilldownQuotes(previous => ({
        ...previous,
        [postingId]: [...(previous[postingId] ?? []), ...nextClauses],
      }));
      if (nextMeta) {
        setDrilldownQuoteMeta(previous => ({ ...previous, [postingId]: nextMeta }));
      }
    }
  }
  function showRequirement(id: string) {
    if (!isReportCurrent || !report) return;
    const requirement = report.categories.flatMap(category => category.items).find(item => item.id === id);
    if (requirement) openDrilldown({ label: requirement.label, requirementIds: [id] });
  }
  function drillIntoRole(role: RolePresetId) {
    setDrilldown(null);
    setPendingPreparation(null);
    setDrilldownPage(0);
    setCompaniesPage(0);
    clearWorkerFailureForRetry();
    setFilter(previous => ({ ...previous, role, customKeywords: [] }));
    setTab('ranking');
  }
  const stats = query.data?.stats;
  function download(format: 'md' | 'json') {
    if (!isReportCurrent || !completedAnalysis) return;
    const data = format === 'md'
      ? formatJdInsightsMarkdown(completedAnalysis.report, completedAnalysis.filter, stats)
      : JSON.stringify(buildJdInsightsExportJson(completedAnalysis.report, completedAnalysis.filter, stats), null, 2);
    saveBlob(new Blob([data], { type: format === 'md' ? 'text/markdown;charset=utf-8' : 'application/json' }), `jd-insights.${format}`);
  }

  const visibleDetailItems = useMemo(
    () => detailItems.slice(safeDrilldownPage * DRILLDOWN_PAGE_SIZE, (safeDrilldownPage + 1) * DRILLDOWN_PAGE_SIZE),
    [detailItems, safeDrilldownPage],
  );
  const totalCompaniesPages = report ? Math.max(1, Math.ceil(report.matchedPostings.length / COMPANIES_PAGE_SIZE)) : 1;
  const safeCompaniesPage = Math.min(companiesPage, totalCompaniesPages - 1);
  const visibleCompanyBadges = report
    ? (showAllCompanies ? report.companyBoard : report.companyBoard.slice(0, COMPANY_BADGE_LIMIT))
    : [];
  const visibleMatchedPostings = report
    ? report.matchedPostings.slice(safeCompaniesPage * COMPANIES_PAGE_SIZE, (safeCompaniesPage + 1) * COMPANIES_PAGE_SIZE)
    : [];
  const exportsDisabled = !isReportCurrent || !report || !report.matchedPostings.length;

  return <section className="jd-insights" aria-labelledby="jd-insights-title" aria-busy={isAnalyzing}>
    <VStack gap={6}>
      <header className="jd-insights-header">
        <div>
          <h1 id="jd-insights-title">JD 要求分类与看榜</h1>
          <p>跨任务汇总已保存的岗位，按 JD 原文统计要求与公司覆盖。</p>
        </div>
        <div className="jd-insights-actions">
          <Button label="刷新" isDisabled={query.isFetching} onClick={refreshCorpus} />
          <Button label="导出 Markdown" isDisabled={exportsDisabled} onClick={() => download('md')} />
          <Button label="导出 JSON" isDisabled={exportsDisabled} onClick={() => download('json')} />
          <Button label="前往 BOSS 求职" onClick={() => navigate({ page: 'career' })} />
        </div>
      </header>
      {query.isPending && <p role="status"><Spinner size="sm" /> 正在读取已保存的 JD</p>}
      {query.error && <Banner role="alert" status="error" title="JD 语料读取失败" description={query.error.message}
        endContent={<div className="jd-insights-actions">
          {filter.source !== 'all' && <Button label="切回全部来源" onClick={() => update('source', 'all')} />}
          <Button label="重新读取" isDisabled={query.isFetching} onClick={refreshCorpus} />
        </div>} />}
      {workerError && <Banner role="alert" status="error" title="JD 后台分析失败" description={workerError}
        endContent={<Button label="重试分析" onClick={retryAnalysis} />} />}
      {!query.error && stats?.truncated && <Banner status="warning" title={`共 ${stats.totalUniquePostings} 个岗位，本次分析最近 ${stats.returnedPostings} 个`} />}
      {!query.error && stats && !stats.returnedPostings && filter.source === 'all' && <EmptyState title="暂无已保存的岗位" description="完成 BOSS 求职任务或同步已交换简历会话后，可在这里查看 JD 要求。" />}
      {!query.error && stats && stats.returnedPostings > 0 && isAnalyzing && <p role="status"><Spinner size="sm" /> 正在后台分析 {stats.returnedPostings} 条岗位 JD…</p>}
      {!query.error && stats && (stats.returnedPostings > 0 || filter.source !== 'all') && <>
        {report && <div className="jd-insights-overview" aria-label="JD 概览">
          <article><h2>去重岗位</h2><strong>{stats.totalUniquePostings}</strong><small>{filter.source === 'boss_inbox' ? '已交换简历会话' : filter.source === 'crawl_task' ? `${stats.crawlTaskCount} 个采集任务 · 仅任务采集` : `${stats.crawlTaskCount} 个采集任务`}</small></article>
          <article><h2>命中岗位</h2><strong>{report.matchedPostings.length}</strong><small>{report.companyBoard.length} 家公司</small></article>
          <article><h2>有 JD 可分析</h2><strong>{report.analyzedJdCount}</strong><small>{report.analyzedCompanyCount} 家公司</small></article>
          <article><h2>月薪上限中位数</h2><strong>{report.salary.median?.toLocaleString('zh-CN') ?? '—'}</strong><small>{report.salary.sampleCount} 个有效月薪样本 · 元/月</small></article>
        </div>}
        <section className="jd-insights-card" aria-label="岗位筛选">
          <h2>岗位赛道</h2>
          <div className="jd-insights-actions">
            {ROLE_PRESETS.map(preset => {
              const count = report?.roleBoard.find(row => row.id === preset.id)?.postingCount;
              return <Button key={preset.id} aria-pressed={filter.role === preset.id}
                variant={filter.role === preset.id ? 'primary' : 'secondary'}
                label={count === undefined ? preset.label : `${preset.label} ${count}`}
                onClick={() => update('role', preset.id)} />;
            })}
          </div>
          {activePreset?.keywords.length ? <p>预设关键词：{activePreset.keywords.join('、')}</p> : null}
          <div className="jd-insights-filters">
            <div className="jd-insights-tokenizer"><Tokenizer label="自定义关键词" placeholder="输入关键词后按回车"
              value={filter.customKeywords.map(keyword => ({ id: keyword, label: keyword }))}
              searchSource={noSuggestions} debounceMs={0} hasCreate hasClear maxEntries={8}
              onChange={items => update('customKeywords', normalizeCustomKeywords(items.map(item => item.label)))} /></div>
            {select('customOperator', '关键词逻辑', { or: 'OR · 任一命中', and: 'AND · 全部命中' })}
            {select('matchScope', '匹配范围', { smart: '智能归类', title_only: '仅标题', title_and_jd: '标题与 JD' })}
            {select('source', '采集来源', { all: '全部来源', ...sourceLabels })}
            {select('disposition', '岗位状态', { all: '全部状态', eligible: '可投递', excluded: '已排除', contacted: '已联系' })}
            <TextInput label="城市" value={filter.city} onChange={value => update('city', value)} />
            <Button label="重置筛选" onClick={resetFilters} />
          </div>
        </section>
        {stats.returnedPostings === 0 && <EmptyState isCompact title="当前来源暂无已保存的岗位" />}
        {report && stats.returnedPostings > 0 && <>
          {report.analyzedJdCount > 0 && report.analyzedJdCount < 3 &&
            <Banner status="warning" title={`当前只有 ${report.analyzedJdCount} 份 JD，覆盖率容易受单条岗位影响`} />}
          {!report.matchedPostings.length && <EmptyState isCompact title="当前筛选没有匹配的岗位" />}
          {report.matchedPostings.length > 0 && !report.analyzedJdCount && <Banner status="warning" title="命中岗位暂无 JD 原文" />}
          <div className="jd-insights-tabs"><TabList role="tablist" aria-label="JD 分析视图" value={tab} onChange={value => { if (value) setTab(value); }}>
            {tabs.map(entry => <Tab key={entry.value} {...entry} panelId={`jd-insights-${entry.value}`} />)}
          </TabList></div>
          <div id={`jd-insights-${tab}`} role="tabpanel" aria-label={tabs.find(entry => entry.value === tab)?.label}>
            {tab === 'ranking' && <VStack gap={4}>
              <section className="jd-insights-card">
                <h2>高频共性榜</h2>
                <div className="jd-insights-actions">
                  <Badge label={`核心共性 ≥50% · ${report.commonalityTiers.core.length} 项`} />
                  <Badge label={`高频共性 ≥25% 且 <50% · ${report.commonalityTiers.high.length} 项`} />
                </div>
                {report.commonalityTiers.core.length > 0 && <div className="jd-insights-actions" aria-label="核心共性快速下钻">
                  {report.commonalityTiers.core.slice(0, 8).map(item => <Button key={item.id} size="sm"
                    isDisabled={!isReportCurrent}
                    label={`${item.label} · ${item.postingRate}%`}
                    onClick={() => openDrilldown({
                      label: item.label,
                      requirementIds: [item.id],
                      ...(filter.priorityFilter !== 'all' ? { priority: filter.priorityFilter } : {}),
                    })} />)}
                </div>}
                <div className="jd-insights-filters">
                  {select('categoryFilter', '要求分类', { all: '全部分类', ...Object.fromEntries(REQUIREMENT_CATEGORIES.map(category => [category.id, category.label])) } as Record<JdInsightsFilter['categoryFilter'], string>)}
                  {select('rankBy', '排序依据', { posting_rate: '岗位覆盖率', company_count: '命中公司数', required_count: '必备岗位数' })}
                  {select('priorityFilter', '要求优先级', { all: '全部优先级', ...priorities })}
                </div>
                {report.leaderboard.length ? <ol className="jd-insights-list">{report.leaderboard.map(row => <li key={row.id}>
                  <Button label={row.label} isDisabled={!isReportCurrent} onClick={() => openDrilldown({
                    label: row.label, requirementIds: [row.id],
                    ...(filter.priorityFilter !== 'all' ? { priority: filter.priorityFilter } : {}),
                  })} />
                  <progress aria-label={`${row.label} 岗位覆盖率`} max={100} value={row.postingRate} />
                  <small>{row.postingCount} 岗 · {row.postingRate}% · {row.companyCount} 家 · 公司覆盖 {row.companyRate}% · 必备 {row.requiredCount} · 职责 {row.responsibilityCount} · 加分 {row.preferredCount}</small>
                </li>)}</ol> : <EmptyState isCompact title="当前条件下未提取到要求" />}
              </section>
              <section className="jd-insights-card">
                <h2>高频技能组合榜</h2>
                {report.pairBoard.length ? <ol className="jd-insights-list">{report.pairBoard.map(pair => <li key={pair.id}>
                  <Button label={pair.label} isDisabled={!isReportCurrent} onClick={() => openDrilldown({
                    label: pair.label,
                    requirementIds: pair.requirementIds,
                    ...(filter.priorityFilter !== 'all' ? { priority: filter.priorityFilter } : {}),
                  })} />
                  <small>{pair.postingCount} 岗 · {pair.postingRate}% · {pair.companyCount} 家公司</small>
                </li>)}</ol> : <EmptyState isCompact title="暂无至少两个岗位共同要求的技能组合" />}
              </section>
            </VStack>}
            {tab === 'categories' && <VStack gap={4}>
              <nav aria-label="跳转要求分类" className="jd-insights-actions">
                {report.categories.map(category => <Button key={category.id} size="sm" label={category.label}
                  onClick={() => document.getElementById(`jd-category-${category.id}`)?.scrollIntoView({ block: 'start' })} />)}
              </nav>
              {report.categories.map(category => <section id={`jd-category-${category.id}`} key={category.id} className="jd-insights-card">
                <h2>{category.label}</h2>
                <p>{category.postingCount} 岗 · {category.coverageRate}% 岗位覆盖 · {category.companyCount} 家公司</p>
                <div className="jd-insights-actions">
                  {category.items.map(item => <Button key={item.id} size="sm" isDisabled={!isReportCurrent} label={`${item.label} ${item.postingRate}%`} onClick={() => showRequirement(item.id)} />)}
                </div>
                {category.sampleClauses.map((quote, index) => <QuoteCard key={index} quote={quote} showRequirement={isReportCurrent ? showRequirement : undefined} />)}
              </section>)}
            </VStack>}
            {tab === 'roles' && <div className="jd-insights-comparison">
              {[...report.roleBoard.slice(1), ...report.roleBoard.slice(0, 1)].map(role => <article className="jd-insights-card" key={role.id}>
                <h2>{role.label}</h2>
                <p>{role.postingCount} 岗（占当前样本 {role.shareOfCorpus}%）· {role.analyzedJdCount} 份 JD · {role.companyCount} 家公司</p>
                <p>{role.salary.sampleCount > 0 && role.salary.median !== null
                  ? `月薪上限中位 ${role.salary.median.toLocaleString('zh-CN')} 元/月（${role.salary.sampleCount} 样本）`
                  : '月薪样本未提供'}</p>
                {role.topRequirements.length > 0 && <ol>{role.topRequirements.map(item => <li key={item.id}>{item.label} · {item.postingRate}%</li>)}</ol>}
                <Button label="查看该赛道" onClick={() => drillIntoRole(role.id)} />
              </article>)}
            </div>}
            {tab === 'companies' && <VStack gap={4}>
              <div className="jd-insights-actions">
                {visibleCompanyBadges.map(group => <Badge key={group.company} label={`${group.company} · ${group.postingCount} 岗`} />)}
                {report.companyBoard.length > COMPANY_BADGE_LIMIT && <Button size="sm"
                  label={showAllCompanies ? '收起公司列表' : `展开全部 ${report.companyBoard.length} 家公司`}
                  onClick={() => setShowAllCompanies(previous => !previous)} />}
              </div>
              {report.matchedPostings.length > COMPANIES_PAGE_SIZE && <div className="jd-insights-actions" aria-label="公司岗位分页">
                <Button size="sm" label="上一页" isDisabled={safeCompaniesPage === 0} onClick={() => setCompaniesPage(safeCompaniesPage - 1)} />
                <small>第 {safeCompaniesPage + 1} / {totalCompaniesPages} 页（共 {report.matchedPostings.length} 个岗位）</small>
                <Button size="sm" label="下一页" isDisabled={safeCompaniesPage + 1 >= totalCompaniesPages} onClick={() => setCompaniesPage(safeCompaniesPage + 1)} />
              </div>}
              {visibleMatchedPostings.map(item => <article className="jd-insights-card" key={item.id}>
                <h2>{item.title}</h2>
                <p>{[item.company, item.location, item.salaryRaw].filter(Boolean).join(' · ')}</p>
                <div className="jd-insights-actions">
                  <Badge label={sourceLabels[item.source]} /><Badge label={originLabels[item.jdOrigin]} />
                  {item.taskCount > 0 && <Badge label={`${item.taskCount} 次任务采集`} />}
                  {item.contacted ? <Badge label="已联系" /> : item.disposition && <Badge label={dispositionLabels[item.disposition]} />}
                  {ROLE_PRESETS.filter(preset => preset.id !== 'all' && item.matchedRoles.includes(preset.id)).map(preset => <Badge key={preset.id} label={preset.label} />)}
                </div>
                <div className="jd-insights-actions">{item.requirements.map(requirement => <Button key={requirement.id} size="sm"
                  isDisabled={!isReportCurrent} label={requirement.id} onClick={() => showRequirement(requirement.id)} />)}</div>
                {item.customHits.length > 0 && <ul>{item.customHits.map((hit, index) =>
                  <li key={index}>{hit.keyword} · {hit.source === 'title' ? '标题' : 'JD'}：{hit.quote}</li>)}</ul>}
                {item.hasJd && <JdRawDetails getJdText={() => jdTextFor(item.id)} />}
                <PostingActions item={item} getJdText={() => jdTextFor(item.id)} isDisabled={!isReportCurrent} {...actions} />
              </article>)}
            </VStack>}
          </div>
        </>}
      </>}
      <Dialog isOpen={drilldown !== null && pendingPreparation === null} width={720} onOpenChange={open => { if (!open) setDrilldown(null); }}>
        <DialogHeader title={drilldown?.label ?? 'JD 原文依据'} onOpenChange={open => { if (!open) setDrilldown(null); }} />
        <section className="jd-insights-detail">
          {!isReportCurrent && <p role="status"><Spinner size="sm" /> 正在更新语料与原文依据…</p>}
          {isReportCurrent && detailItems.length === 0 && <>
            <p>0 个命中岗位 · 0 家公司</p>
            <EmptyState isCompact title="当前语料与筛选条件下已无命中该要求的岗位" />
          </>}
          {isReportCurrent && detailItems.length > 0 && <>
            <p>{detailItems.length} 个命中岗位 · {new Set(detailItems.map(item => item.company.normalize('NFKC').trim().toLowerCase())).size} 家公司</p>
            {detailItems.length > DRILLDOWN_PAGE_SIZE && <div className="jd-insights-actions" aria-label="原文下钻分页">
              <Button size="sm" label="上一页" isDisabled={safeDrilldownPage === 0 || isLoadingDrilldown} onClick={() => changeDrilldownPage(safeDrilldownPage - 1)} />
              <small>第 {safeDrilldownPage + 1} / {totalDrilldownPages} 页</small>
              <Button size="sm" label="下一页" isDisabled={safeDrilldownPage + 1 >= totalDrilldownPages || isLoadingDrilldown} onClick={() => changeDrilldownPage(safeDrilldownPage + 1)} />
            </div>}
            {isLoadingDrilldown && <p role="status"><Spinner size="sm" /> 正在读取原文依据…</p>}
            {visibleDetailItems.map(item => {
              const quotes = drilldownQuotes[item.id] ?? [];
              const meta = drilldownQuoteMeta[item.id];
              const totalQuotes = meta?.totalCount ?? quotes.length;
              const hasMoreQuotes = meta?.hasMore ?? false;
              return <article className="jd-insights-card" key={item.id}>
                <h3>{item.company} · {item.title}</h3>
                {quotes.map((clause, index) =>
                  <QuoteCard key={index} quote={{ ...clause, postingId: item.id, company: item.company, title: item.title }} />)}
                {hasMoreQuotes && <div className="jd-insights-actions">
                  <Button size="sm"
                    label={`显示更多依据（已展示 ${quotes.length} / ${totalQuotes} 条）`}
                    isDisabled={loadingMorePostingId === item.id || !isReportCurrent}
                    onClick={() => loadMoreQuotes(item.id, quotes.length)} />
                </div>}
                <PostingActions item={item} getJdText={() => jdTextFor(item.id)} isDisabled={!isReportCurrent} {...actions} />
              </article>;
            })}
          </>}
        </section>
      </Dialog>
      <Dialog isOpen={pendingPreparation !== null} width={720} onOpenChange={open => { if (!open) setPendingPreparation(null); }}>
        <DialogHeader title="带入前确认 · JD 备题" onOpenChange={open => { if (!open) setPendingPreparation(null); }} />
        {pendingPreparation ? <section className="jd-insights-detail">
          <dl>
            <dt>岗位</dt>
            <dd>{pendingPreparation.title}</dd>
            <dt>公司</dt>
            <dd>{pendingPreparation.company}</dd>
            <dt>JD</dt>
            <dd>
              <pre>{pendingPreparation.jdText.slice(0, 600)}{pendingPreparation.jdText.length > 600 ? '…' : ''}</pre>
              <small>共 {pendingPreparation.jdText.length} 字；带入时按原长度完整带入，不截断。</small>
            </dd>
          </dl>
          <p role="note">确认后会用本岗位的岗位名称与 JD 覆盖「JD 备题」页尚未提交的岗位和 JD 输入（已填写的备题重点、轮次、题量、已生成的题单与历史记录均保留）。取消不会写入任何草稿。</p>
          <div className="jd-insights-actions">
            <Button label="取消带入" onClick={() => setPendingPreparation(null)} />
            <Button variant="primary" label="确认带入" isDisabled={!isPendingPreparationValid} onClick={() => {
              if (!isPendingPreparationValid || !pendingPreparationPosting) {
                setPendingPreparation(null);
                return;
              }
              const nextTitle = pendingPreparationPosting.title;
              const nextJd = pendingPreparationLiveJd;
              setPendingPreparation(null);
              setDrilldown(null);
              onPreparation(nextTitle, nextJd);
            }} />
          </div>
        </section> : null}
      </Dialog>
    </VStack>
  </section>;
}
