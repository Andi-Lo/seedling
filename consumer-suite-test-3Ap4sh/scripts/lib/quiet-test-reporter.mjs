// Custom node:test reporter for `npm run test:scripts` (harness-hardening/35). The
// built-in `dot` reporter prints one character per test -- hundreds of them across this
// repo's suite -- with pass/fail distinguished only by `.` vs `X` in a stream a terminal
// or tool output cap can truncate before the run finishes. This reporter prints nothing
// for a passing test and always ends with one summary line, so a truncated capture is
// visibly incomplete rather than silently misread as green.
import path from 'node:path';

function describeValue(value) {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  if (text === undefined) return String(value);
  return text.length > 300 ? `${text.slice(0, 300)}…` : text;
}

function formatError(error) {
  if (!error) return [];
  const lines = [error.cause?.message ?? error.message ?? String(error)];
  const cause = error.cause;
  if (cause && typeof cause === 'object') {
    if ('actual' in cause) lines.push(`actual:   ${describeValue(cause.actual)}`);
    if ('expected' in cause) lines.push(`expected: ${describeValue(cause.expected)}`);
  }
  return lines;
}

function formatSummary(counts) {
  const { tests, passed, failed, skipped, cancelled, todo } = counts;
  const extras = [
    skipped ? `${skipped} skipped` : null,
    cancelled ? `${cancelled} cancelled` : null,
    todo ? `${todo} todo` : null,
  ].filter(Boolean);
  const suffix = extras.length > 0 ? ` (${extras.join(', ')})` : '';
  return failed === 0
    ? `PASS  ${passed}/${tests} tests passed${suffix}`
    : `FAIL  ${passed}/${tests} tests passed, ${failed} failed${suffix}`;
}

export default async function* quietTestReporter(source) {
  const cwd = process.cwd();

  for await (const event of source) {
    if (event.type === 'test:fail') {
      const { name, file } = event.data;
      const relFile = file ? path.relative(cwd, file) : '(unknown file)';
      yield `\n✖ ${relFile} > ${name}\n`;
      for (const line of formatError(event.data.details?.error)) {
        yield `  ${line}\n`;
      }
    } else if (event.type === 'test:summary' && !event.data.file) {
      // The one summary event with no `file` is the aggregate across the whole run --
      // every other file's own test:summary is redundant with it, so only this one prints.
      yield `\n${formatSummary(event.data.counts)}\n`;
    }
  }
}
