import type { Scope } from './scope.js';

/** How far a run may go before the script is stopped, at the bar that went past. */
export interface ScriptLimits {
  /** The most loop steps one bar takes, each counted by `loop()`. Default 1,000,000. */
  loopSteps?: number;
  /** The most numbers one `state.array` holds. Default 100,000. */
  arraySize?: number;
  /**
   * The most ms one `load`, `tick` or `next` runs for, read after each bar.
   * Unset: no limit. A bar that never returns is not stopped by this: only
   * a worker can be stopped from outside.
   */
  runMs?: number;
}

/** Which limit a script went past. */
export type ScriptLimit = 'loop' | 'array' | 'time';

export const DEFAULT_LIMITS: Readonly<Required<ScriptLimits>> = {
  loopSteps: 1_000_000,
  arraySize: 100_000,
  runMs: Number.POSITIVE_INFINITY,
};

/** A limit gone past: what stops the bar. */
export class ScriptLimitError extends Error {
  constructor(readonly limit: ScriptLimit, message: string) {
    super(message);
    this.name = 'ScriptLimitError';
  }
}

/** The limits given, each checked, the rest at their defaults. */
export function limitsOf(given: ScriptLimits = {}): Required<ScriptLimits> {
  // A key given as undefined is unset, not a value to check.
  const set = Object.fromEntries(Object.entries(given).filter(([, value]) => value !== undefined));
  const limits = { ...DEFAULT_LIMITS, ...set };
  for (const key of Object.keys(DEFAULT_LIMITS) as (keyof ScriptLimits)[]) {
    const value = limits[key];
    if (typeof value !== 'number' || Number.isNaN(value) || value <= 0) {
      throw new RangeError(`script limits: ${key} must be a positive number, not ${String(value)}`);
    }
  }
  return limits;
}

/** Count `steps` loop steps on the bar; past the run's `loopSteps` the bar is stopped. */
export function countSteps(scope: Scope, steps: number): void {
  scope.steps += steps;
  if (scope.steps > scope.limits.loopSteps) overLimit(scope, 'loop', `a bar takes at most ${scope.limits.loopSteps} loop steps`);
}

/**
 * Stop the bar for `limit`. The run keeps it too, so a script that catches
 * the error and goes on is stopped all the same once the bar returns.
 */
export function overLimit(scope: Scope, limit: ScriptLimit, message: string): never {
  const error = new ScriptLimitError(limit, message);
  scope.breach ??= error;
  throw error;
}
