import type { IndicatorDescriptor, IndicatorDrawing, IndicatorIntervalRead, IndicatorValue, OHLCBar } from '@tradecanvas/commons';
import type { ScriptError } from '../outputs.js';
import type { ScriptAlert } from '../alerts.js';
import type { ScriptLog } from '../logs.js';
import type { ScriptRunOptions } from '../ScriptRun.js';
import type { LowerTail } from '../securityLower.js';

/** Run a script over all of `bars`, as a run of its own (`run`); one with that number before is dropped. */
export interface LoadRequest {
  type: 'load';
  run: number;
  seq: number;
  /** The script's id, as `serveScripts` was given it, or the page's id for one made of `source`. */
  script: string;
  /** What the worker's `resolve` makes the script of; unset: one of those served. */
  source?: string;
  params: Record<string, unknown>;
  options: ScriptRunOptions;
  bars: OHLCBar[];
}

/** Say what the script made of `source` draws: its descriptor, under the id `script`. */
export interface DescribeRequest {
  type: 'describe';
  seq: number;
  script: string;
  source: string;
}

/** The live bar again (`tick`), or a new bar (`next`), in a run loaded before. */
export interface BarRequest {
  type: 'tick' | 'next';
  run: number;
  seq: number;
  bar: OHLCBar;
  /**
   * Lower intervals' bars that went on, by their read's key: each the bars
   * from the last one the run was given on, which take the place of those
   * held from `from` on before the bar runs.
   */
  intervals?: Record<string, LowerTail>;
}

/** Forget a run. */
export interface DropRequest {
  type: 'drop';
  run: number;
}

export type ScriptWorkerRequest = LoadRequest | BarRequest | DropRequest | DescribeRequest;

/** What a request changed: the bars from `from` on, as the chart reads them, and what the run holds now. */
export interface PatchResponse {
  type: 'patch';
  run: number;
  seq: number;
  /** The first bar whose point is in `points`; the bars before are as they were. */
  from: number;
  /** A point a bar, from `from` to the run's last bar. */
  points: (IndicatorValue | null)[];
  /** What is drawn past the run's last bar, when plots are drawn on. */
  ahead?: (IndicatorValue | null)[];
  palette: string[];
  drawings: IndicatorDrawing[];
  errors: ScriptError[];
  /** A tick's or a new bar's answer: the alerts the script sent on it (`alert()`), when it sent any. */
  alerts?: ScriptAlert[];
  /** With `alerts`: when each alert of the run last sent, which a run loaded in its place is told. */
  alertsSentAt?: number[];
  /**
   * The lines the script wrote (`log`) on the bars from `logsFrom` on, which
   * take the place of what the page held for those bars: a tick sends its
   * bar's, not every line again. Left out by a run that holds no line.
   */
  logs?: ScriptLog[];
  /** With `logs`: the first bar they are of; `SETUP_BAR` when the setup's are among them, as in a load's answer. */
  logsFrom?: number;
  /** A load's answer: the other symbols the run reads (`request.security(…, { symbol })`), whose bars the chart is to give. */
  symbols?: string[];
  /** A load's answer: the lower intervals the run reads (`request.lower`), whose bars the chart is to give. */
  intervals?: IndicatorIntervalRead[];
}

/** What a script made of a source draws. */
export interface DescribedResponse {
  type: 'described';
  seq: number;
  descriptor: IndicatorDescriptor;
}

/** A request the worker could not run at all: no such script, a setup that threw, a run it does not hold. */
export interface FailedResponse {
  type: 'failed';
  /** The run asked of; 0 for a `describe`. */
  run: number;
  seq: number;
  message: string;
  /** The line of the source it stopped on, when known (`errorAtLine`). */
  line?: number;
}

export type ScriptWorkerResponse = PatchResponse | FailedResponse | DescribedResponse;
