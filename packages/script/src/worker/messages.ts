import type { IndicatorDrawing, IndicatorValue, OHLCBar } from '@tradecanvas/commons';
import type { ScriptError } from '../outputs.js';
import type { ScriptRunOptions } from '../ScriptRun.js';

/** Run a script over all of `bars`, as a run of its own (`run`); one with that number before is dropped. */
export interface LoadRequest {
  type: 'load';
  run: number;
  seq: number;
  /** The script's id, as `serveScripts` was given it. */
  script: string;
  params: Record<string, unknown>;
  options: ScriptRunOptions;
  bars: OHLCBar[];
}

/** The live bar again (`tick`), or a new bar (`next`), in a run loaded before. */
export interface BarRequest {
  type: 'tick' | 'next';
  run: number;
  seq: number;
  bar: OHLCBar;
}

/** Forget a run. */
export interface DropRequest {
  type: 'drop';
  run: number;
}

export type ScriptWorkerRequest = LoadRequest | BarRequest | DropRequest;

/** What a request changed: the bars from `from` on, as the chart reads them, and what the run holds now. */
export interface PatchResponse {
  type: 'patch';
  run: number;
  seq: number;
  /** The first bar whose point is in `points`; the bars before are as they were. */
  from: number;
  /** A point a bar, from `from` to the run's last bar. */
  points: (IndicatorValue | null)[];
  palette: string[];
  drawings: IndicatorDrawing[];
  errors: ScriptError[];
}

/** A request the worker could not run at all: no such script, a setup that threw, a run it does not hold. */
export interface FailedResponse {
  type: 'failed';
  run: number;
  seq: number;
  message: string;
}

export type ScriptWorkerResponse = PatchResponse | FailedResponse;
