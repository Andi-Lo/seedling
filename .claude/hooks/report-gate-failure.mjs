#!/usr/bin/env node
// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to .claude/hooks/lib/quality-gate-steps.mjs.
// Stop glue, shared across projects: reads captured lint/test failure output as plain text from
// stdin and prints a blocking hook decision. For a project whose Stop gate is a shell command
// chain rather than run-quality-gate.mjs's step runner, pipe the chain's captured failure text
// into this only when it actually failed; on success the chain should print `{}` directly
// without calling this. A shell chain doesn't know which of its steps failed by name (that's
// exactly what run-quality-gate.mjs's per-step isolation buys you instead), so this reports the
// whole chain generically rather than a specific step. See .seed/agents/docs/quality-gate-hooks.md.
import { readStdin } from './lib/read-stdin.mjs';
import { buildGateFailureDecision } from './lib/report-gate-failure.mjs';

process.stdout.write(JSON.stringify(buildGateFailureDecision('checks', readStdin())) + '\n');
