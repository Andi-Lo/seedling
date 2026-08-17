#!/usr/bin/env node
// Stop glue, shared across projects: reads captured lint/test failure output as plain text from
// stdin and prints a blocking hook decision. A project's own Stop command chain (lint/typecheck/
// test — genuinely project-specific) pipes its failure text into this only when it actually
// failed; on success the chain should print `{}` directly without calling this. See
// docs/agents/quality-gate-hooks.md.
import { readStdin } from './lib/read-stdin.mjs';
import { buildGateFailureDecision } from './lib/report-gate-failure.mjs';

process.stdout.write(JSON.stringify(buildGateFailureDecision(readStdin())) + '\n');
