import type { CareerJdCorpusItem } from '../../../packages/contracts/src/career-insights';
import {
  analyzeJdCorpusIndex,
  createJdCorpusIndex,
  extractDrilldownQuotes,
  toJdInsightsViewReport,
  type DrilldownQuotesResult,
  type JdCorpusIndex,
  type JdInsightsFilter,
  type JdInsightsReport,
  type JdInsightsViewReport,
  type JdPriority,
} from '../../../packages/career/src/jd-insights';

export type JdInsightsWorkerRequest =
  | { type: 'set_corpus'; corpusVersion: number; requestId: number; items: CareerJdCorpusItem[]; filter: JdInsightsFilter }
  | { type: 'analyze'; corpusVersion: number; requestId: number; filter: JdInsightsFilter }
  | {
    type: 'drilldown';
    corpusVersion: number;
    requestId: number;
    drilldownRequestId: number;
    mode: 'page' | 'append_quotes';
    targetPostingId?: string;
    postingIds: string[];
    requirementIds: string[];
    priority?: JdPriority;
    postingOffset?: number;
    postingLimit?: number;
    quoteOffset?: number;
    quotesPerPostingLimit?: number;
  };

export type JdInsightsWorkerResponse =
  | { type: 'report'; corpusVersion: number; requestId: number; report: JdInsightsViewReport }
  | {
    type: 'drilldown_result';
    corpusVersion: number;
    requestId: number;
    drilldownRequestId: number;
    mode: 'page' | 'append_quotes';
    targetPostingId?: string;
    result: DrilldownQuotesResult;
  }
  | { type: 'error'; corpusVersion: number; requestId: number; message: string };

interface WorkerScope {
  onmessage: ((event: MessageEvent<JdInsightsWorkerRequest>) => void) | null;
  postMessage: (message: JdInsightsWorkerResponse) => void;
}

const workerScope = self as unknown as WorkerScope;

let activeCorpusVersion = -1;
let activeIndex: JdCorpusIndex | null = null;
let activeRequestId = -1;
let activeReport: JdInsightsReport | null = null;

workerScope.onmessage = event => {
  const message = event.data;
  try {
    if (message.type === 'set_corpus') {
      activeCorpusVersion = message.corpusVersion;
      activeIndex = createJdCorpusIndex(message.items);
      activeRequestId = message.requestId;
      activeReport = analyzeJdCorpusIndex(activeIndex, message.filter);
      workerScope.postMessage({
        type: 'report',
        corpusVersion: message.corpusVersion,
        requestId: message.requestId,
        report: toJdInsightsViewReport(activeReport),
      });
      return;
    }

    if (message.type === 'analyze') {
      if (!activeIndex || activeCorpusVersion !== message.corpusVersion) return;
      activeRequestId = message.requestId;
      activeReport = analyzeJdCorpusIndex(activeIndex, message.filter);
      workerScope.postMessage({
        type: 'report',
        corpusVersion: message.corpusVersion,
        requestId: message.requestId,
        report: toJdInsightsViewReport(activeReport),
      });
      return;
    }

    if (message.type === 'drilldown') {
      if (!activeReport || activeCorpusVersion !== message.corpusVersion || activeRequestId !== message.requestId) return;
      workerScope.postMessage({
        type: 'drilldown_result',
        corpusVersion: message.corpusVersion,
        requestId: message.requestId,
        drilldownRequestId: message.drilldownRequestId,
        mode: message.mode,
        ...(message.targetPostingId !== undefined ? { targetPostingId: message.targetPostingId } : {}),
        result: extractDrilldownQuotes(activeReport, message),
      });
    }
  } catch (error) {
    workerScope.postMessage({
      type: 'error',
      corpusVersion: message.corpusVersion,
      requestId: message.requestId,
      message: error instanceof Error ? error.message : 'JD 分析计算失败',
    });
  }
};
