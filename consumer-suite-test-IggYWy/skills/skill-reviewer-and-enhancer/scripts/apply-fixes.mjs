#!/usr/bin/env node
/**
 * Apply the mechanical fixes from a skill review: second-person instruction voice
 * and emoji markers. Prints a diff and changes nothing unless --write is passed.
 *
 * Usage:
 *   node scripts/apply-fixes.mjs <skill-dir>            # dry run, shows the diff
 *   node scripts/apply-fixes.mjs <skill-dir> --write    # apply
 *   node scripts/apply-fixes.mjs <skill-dir> --write --only=voice
 *
 * Judgement calls are deliberately left alone: rewording a vague description or
 * deciding whether second person is intentional needs a human or the reviewing
 * agent, not a regex.
 */

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";

const EMOJI_MAP = [
  [/[✅\u{1F7E2}\u{1F44D}]/gu, "[OK]"],
  [/[❌\u{1F534}\u{1F6AB}]/gu, "[ERROR]"],
  [/[⚠️]?⚠️?/gu, "[WARN]"],
  [/[\u{1F4A1}]/gu, "[TIP]"],
  [/[ℹ️]/gu, "[INFO]"],
];

/**
 * Second-person rewrite: drop the pronoun, promote the verb, capitalize it.
 *
 * Restricted to a **sentence-initial** pronoun -- start of line, after a list
 * marker or bold run, or after sentence-ending punctuation. Mid-sentence second
 * person is left alone on purpose: "Note that you need to configure the path"
 * has no pronoun-free rewrite a regex can reach ("Note that configure the path"
 * is not English), and "Sometimes you have to wait" loses its meaning if the
 * obligation is stripped. Those cases are reported by validate-skill.mjs and
 * rewritten by hand.
 */
const VOICE_PREFIX = String.raw`(^[ \t]*(?:[-*+>]\s+|\d+\.\s+)?(?:\*\*)?|[.!?]\s+)`;
const VOICE_MODAL = String.raw`you\s+(?:should|can|must|need\s+to|have\s+to)\s+`;
const VOICE_RE = new RegExp(`${VOICE_PREFIX}${VOICE_MODAL}(\\w+)`, "gim");

function capitalize(word) {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/** Split into fenced and unfenced segments so code samples are never rewritten. */
function mapProse(content, transform) {
  const parts = content.split(/(^\s*```[\s\S]*?^\s*```)/gm);
  return parts
    .map((part) => (/^\s*```/.test(part) ? part : transform(part)))
    .join("");
}

function fixVoice(text) {
  return text.replace(
    VOICE_RE,
    (_match, prefix, verb) => `${prefix}${capitalize(verb)}`,
  );
}

function fixEmoji(text) {
  let out = text;
  for (const [pattern, ascii] of EMOJI_MAP) out = out.replace(pattern, ascii);
  return out;
}

/** Line-level diff, enough to eyeball a mechanical rewrite. */
function diff(before, after) {
  const a = before.split(/\r?\n/);
  const b = after.split(/\r?\n/);
  const lines = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i] !== b[i]) {
      if (a[i] !== undefined)
        lines.push(`  ${String(i + 1).padStart(4)} - ${a[i]}`);
      if (b[i] !== undefined)
        lines.push(`  ${String(i + 1).padStart(4)} + ${b[i]}`);
    }
  }
  return lines;
}

function main() {
  const argv = process.argv.slice(2);
  const write = argv.includes("--write");
  const onlyArg = argv.find((a) => a.startsWith("--only="));
  const only = onlyArg ? onlyArg.split("=")[1] : "all";
  const target = argv.find((a) => !a.startsWith("--"));

  if (!target) {
    console.error(
      "Usage: node apply-fixes.mjs <skill-dir> [--write] [--only=voice|emoji]",
    );
    process.exit(2);
  }

  const skillMd = join(resolve(target), "SKILL.md");
  if (!existsSync(skillMd)) {
    console.error(`[ERROR] SKILL.md not found at ${skillMd}`);
    process.exit(1);
  }

  const before = readFileSync(skillMd, "utf8");
  let after = before;

  if (only === "all" || only === "voice") after = mapProse(after, fixVoice);
  if (only === "all" || only === "emoji") after = mapProse(after, fixEmoji);

  if (after === before) {
    console.log("[OK] No mechanical fixes needed.");
    process.exit(0);
  }

  const changes = diff(before, after);
  console.log(`${changes.length / 2} line(s) would change in ${skillMd}:\n`);
  console.log(changes.join("\n"));

  if (write) {
    writeFileSync(skillMd, after, "utf8");
    console.log(`\n[OK] Written. Re-run validate-skill.mjs to confirm.`);
  } else {
    console.log(`\n[INFO] Dry run. Pass --write to apply.`);
  }
}

main();
