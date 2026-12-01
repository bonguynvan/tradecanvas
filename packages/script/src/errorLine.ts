/**
 * The line of its source each error stopped on. Not a property of the error:
 * some browsers put a `line` of their own there, of the JavaScript run.
 */
const lines = new WeakMap<Error, number>();

/**
 * Say which line of a script's source an error stopped on, for a script
 * made of a source in another language (`serveScripts`, `resolve`): throw
 * what it returns. `ScriptError.line` tells it. The first line said of an
 * error, the one nearest it, stays; what is thrown and is no error becomes
 * one.
 */
export function errorAtLine(error: unknown, line: number): Error {
  const made = error instanceof Error ? error : new Error(String(error));
  if (Number.isInteger(line) && line > 0 && !lines.has(made)) lines.set(made, line);
  return made;
}

/** `{ line }` of an error said to be on one, for what reports it; nothing of others. */
export function lineOf(error: unknown): { line?: number } {
  const line = error instanceof Error ? lines.get(error) : undefined;
  return line === undefined ? {} : { line };
}
