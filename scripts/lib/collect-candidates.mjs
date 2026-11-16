// Merges the improvement candidates of the consumer checkouts on this machine for seedling's own
// `/seed improve`; see .seed/issues/improvement-cycle/spec.md. Reads each checkout as it stands
// and writes nothing there.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { git } from './reap.mjs';
import {
  parseCandidates,
  rankCandidates,
} from '../../.claude/skills/seed/scripts/memory/candidates.mjs';

const SEED_ENTRY = path.resolve(
  import.meta.dirname,
  '..',
  '..',
  '.claude/skills/seed/scripts/seed.mjs',
);
const BUNDLE_VERSIONS = ['.claude/skills/seed/VERSION', '.pi/skills/seed/VERSION'];
const INACTIVE = /^memory: inactive/;

function installedVersion(checkout) {
  const file = BUNDLE_VERSIONS.map((relative) => path.join(checkout, relative)).find(existsSync);
  return file ? readFileSync(file, 'utf8').trim() : null;
}

// Seedling's own candidates code runs with the checkout as its working directory, since bundle
// code resolves the repository from there, so every consumer is ranked by the same code.
function readCheckout(checkout, seedEntry) {
  const consumer = path.basename(checkout);
  if (!existsSync(checkout)) return { report: { checkout, consumer, error: 'no checkout here' } };
  const branch = git(['rev-parse', '--abbrev-ref', 'HEAD'], checkout).trim();
  const version = installedVersion(checkout);
  const output = execFileSync(process.execPath, [seedEntry, 'lessons', '--candidates'], {
    cwd: checkout,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 1 << 26,
  });
  const inactive = INACTIVE.test(output);
  const records = inactive
    ? []
    : parseCandidates(output).map((record) => ({ ...record, consumer, branch, version }));
  return {
    records,
    report: { checkout, consumer, branch, version, inactive, count: records.length },
  };
}

/**
 * Returns `{ candidates, reports }`: every checkout's records, tagged with `consumer`, `branch`,
 * and `version`, ranked as one list, and one report per checkout. A checkout that is missing or
 * fails reports an `error` and the rest still run.
 */
export function collectCandidates(checkouts, { seedEntry = SEED_ENTRY } = {}) {
  const candidates = [];
  const reports = [];
  for (const checkout of checkouts) {
    try {
      const { records = [], report } = readCheckout(checkout, seedEntry);
      candidates.push(...records);
      reports.push(report);
    } catch (error) {
      const reason = `${error.stderr ?? ''}`.trim().split('\n')[0] || error.message;
      reports.push({ checkout, consumer: path.basename(checkout), error: reason });
    }
  }
  return { candidates: rankCandidates(candidates), reports };
}

export function formatReport(report) {
  if (report.error) return `${report.checkout}: skipped, ${report.error}`;
  const read = report.inactive ? 'memory inactive' : `${report.count} candidate(s)`;
  return `${report.checkout}: ${read} on ${report.branch}, bundle ${report.version ?? 'unknown'}`;
}
