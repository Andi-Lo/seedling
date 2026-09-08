#!/usr/bin/env node
/**
 * Validate a skill against the Anthropic skill standards.
 *
 * Usage:
 *   node scripts/validate-skill.mjs <skill-dir> [<skill-dir> ...]
 *   node scripts/validate-skill.mjs <skill-dir> --json
 *   node scripts/validate-skill.mjs --all <skills-root>
 *
 * Exit code 0 when every skill passes, 1 when any has a critical issue.
 */

import { readFileSync, existsSync, statSync, readdirSync } from "node:fs";
import { join, resolve, dirname, basename } from "node:path";

// --- frontmatter ------------------------------------------------------------

/**
 * Minimal YAML-frontmatter reader. Handles `key: value`, quoted values, and the
 * `>-` / `|` block scalars that long descriptions use. Full YAML is deliberately
 * out of scope: skill frontmatter is a flat string map by convention, and a real
 * parser would be a dependency this script does not otherwise need.
 */
function parseFrontmatter(content) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(content);
  if (!match) return { frontmatter: null, body: content };

  const [, raw, body] = match;
  const frontmatter = {};
  const lines = raw.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const kv = /^([A-Za-z0-9_-]+)\s*:\s*(.*)$/.exec(line);
    if (!kv) continue;

    const key = kv[1];
    let value = kv[2].trim();

    if (value === ">" || value === ">-" || value === "|" || value === "|-") {
      // Block scalar: consume the following indented lines.
      const fold = value.startsWith(">");
      const collected = [];
      while (i + 1 < lines.length && /^\s+\S/.test(lines[i + 1])) {
        collected.push(lines[++i].trim());
      }
      value = collected.join(fold ? " " : "\n");
    } else if (
      (value.startsWith('"') && value.endsWith('"') && value.length > 1) ||
      (value.startsWith("'") && value.endsWith("'") && value.length > 1)
    ) {
      value = value.slice(1, -1);
    }

    frontmatter[key] = value;
  }

  return { frontmatter, body };
}

// --- checks -----------------------------------------------------------------

function checkName(name) {
  const issues = [];
  if (!/^[a-z0-9-]+$/.test(name)) {
    issues.push(
      `Name '${name}' must use only lowercase letters, digits, and hyphens`,
    );
  }
  if (name.startsWith("-") || name.endsWith("-")) {
    issues.push(`Name '${name}' cannot start or end with a hyphen`);
  }
  if (name.includes("--")) {
    issues.push(`Name '${name}' cannot contain consecutive hyphens`);
  }
  return issues;
}

function checkNameMatchesDir(name, skillDir) {
  const dir = basename(resolve(skillDir));
  return dir === name
    ? []
    : [
        `Frontmatter name '${name}' does not match directory '${dir}'; the runtime keys off the directory`,
      ];
}

function checkDescription(description, { modelInvocable }) {
  const critical = [];
  const warnings = [];

  if (description.length > 1024) {
    critical.push(`Description is ${description.length} characters (max 1024)`);
  }
  if (description.includes("<") || description.includes(">")) {
    critical.push("Description cannot contain angle brackets");
  }
  if (/\b(I|we|our|my)\b/i.test(description)) {
    warnings.push(
      "Description should use third-person voice, not first-person",
    );
  }

  // Trigger terms only matter when the model is allowed to auto-invoke the skill.
  // For `disable-model-invocation: true` the description is shown to a human in the
  // command list and never matched against prompt text, so keyword stuffing is dead weight.
  if (modelInvocable && description.length < 80) {
    warnings.push(
      `Description is ${description.length} characters and model-invocable; it likely lacks the WHEN and the trigger terms the matcher needs`,
    );
  }

  return { critical, warnings };
}

/** Strip fenced code blocks so prose checks do not fire on sample code. */
function stripFences(body) {
  const out = [];
  let inFence = false;
  for (const line of body.split(/\r?\n/)) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      out.push("");
      continue;
    }
    out.push(inFence ? "" : line);
  }
  return out;
}

const SECOND_PERSON = [
  /\byou\s+should\b/i,
  /\byou\s+can\b/i,
  /\byou\s+need\s+to\b/i,
  /\byou\s+have\s+to\b/i,
  /\byou\s+must\b/i,
  /\byou\s+will\b/i,
];

/**
 * A skill that teaches voice quotes bad voice on purpose. Lines flagged as a
 * counter-example are the lesson, not the defect.
 */
const COUNTER_EXAMPLE =
  /\b(incorrect|wrong|avoid|bad|don't|do not|instead of)\b|\[(WRONG|ERROR|BAD)\]/i;

function checkSecondPerson(body) {
  const hits = [];
  stripFences(body).forEach((line, idx) => {
    if (COUNTER_EXAMPLE.test(line)) return;
    if (SECOND_PERSON.some((re) => re.test(line))) {
      hits.push({ line: idx + 1, text: line.trim().slice(0, 120) });
    }
  });
  return hits;
}

const EMOJI =
  /[\u{1F300}-\u{1F9FF}\u{1F1E0}-\u{1F1FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

function checkEmoji(content) {
  const hits = [];
  content.split(/\r?\n/).forEach((line, idx) => {
    if (EMOJI.test(line))
      hits.push({ line: idx + 1, text: line.trim().slice(0, 100) });
  });
  return hits;
}

/**
 * Resolve every in-repo path the skill points at and report the dead ones.
 * This is the check that catches a SKILL.md promising `scripts/foo.py` that was
 * never written -- the most common real defect, and invisible to the prose checks.
 */
function checkReferencedPaths(body, skillDir) {
  const missing = [];
  const seen = new Set();

  const record = (ref) => {
    // Ignore URLs, anchors, and placeholder segments like <command>.
    if (
      /^(https?:|mailto:|#)/.test(ref) ||
      ref.includes("<") ||
      ref.includes("*")
    )
      return;
    const clean = ref.split("#")[0].trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);

    const target = resolve(skillDir, clean);
    if (!existsSync(target)) missing.push(clean);
  };

  // Markdown links: [text](path)
  for (const m of body.matchAll(/\]\(([^)]+)\)/g)) record(m[1]);
  // Backticked paths that look like bundled resources.
  for (const m of body.matchAll(/`((?:scripts|references|assets)\/[^`]+)`/g))
    record(m[1]);
  // Paths named in fenced command examples.
  for (const m of body.matchAll(
    /(?:^|\s)((?:scripts|references|assets)\/[\w./-]+)/g,
  ))
    record(m[1]);

  return missing;
}

// --- driver -----------------------------------------------------------------

function validateSkill(skillDir) {
  const result = {
    skill: skillDir,
    valid: true,
    critical: [],
    warnings: [],
    suggestions: [],
    secondPerson: [],
    emoji: [],
    missingPaths: [],
  };

  const skillMd = join(skillDir, "SKILL.md");
  if (!existsSync(skillMd)) {
    result.valid = false;
    result.critical.push("SKILL.md not found");
    return result;
  }

  const content = readFileSync(skillMd, "utf8");
  const { frontmatter, body } = parseFrontmatter(content);

  if (!frontmatter) {
    result.valid = false;
    result.critical.push("No YAML frontmatter found");
    return result;
  }

  if (!frontmatter.name) {
    result.critical.push('Missing "name" field in frontmatter');
  } else {
    result.critical.push(...checkName(frontmatter.name));
    result.warnings.push(...checkNameMatchesDir(frontmatter.name, skillDir));
  }

  if (!frontmatter.description) {
    result.critical.push('Missing "description" field in frontmatter');
  } else {
    const modelInvocable =
      String(frontmatter["disable-model-invocation"]) !== "true";
    const { critical, warnings } = checkDescription(frontmatter.description, {
      modelInvocable,
    });
    result.critical.push(...critical);
    result.warnings.push(...warnings);
  }

  result.secondPerson = checkSecondPerson(body);
  if (result.secondPerson.length) {
    result.warnings.push(
      `Found ${result.secondPerson.length} instance(s) of second-person instruction voice`,
    );
  }

  result.emoji = checkEmoji(content);
  if (result.emoji.length) {
    result.critical.push(
      `Found ${result.emoji.length} emoji character(s); use ASCII markers such as [OK] / [ERROR] / [WARN]`,
    );
  }

  result.missingPaths = checkReferencedPaths(body, skillDir);
  if (result.missingPaths.length) {
    result.critical.push(
      `SKILL.md references ${result.missingPaths.length} path(s) that do not exist`,
    );
  }

  for (const dir of ["scripts", "references", "assets"]) {
    // Only skill-local mentions count. A path like `../impeccable/scripts/x.json`
    // points into a sibling skill and says nothing about this one's layout.
    const localMention = new RegExp(`(^|[\\s\`(])${dir}/`, "m");
    if (localMention.test(body) && !existsSync(join(skillDir, dir))) {
      result.suggestions.push(
        `Skill mentions ${dir}/ but the directory does not exist`,
      );
    }
  }

  result.valid = result.critical.length === 0;
  return result;
}

function report(result) {
  const lines = [];
  lines.push(`Analyzing skill: ${result.skill}`);
  lines.push("=".repeat(60));
  lines.push(
    result.valid
      ? "[PASS] Skill structure is valid"
      : "[FAIL] Skill has critical issues",
  );
  lines.push("");

  if (result.critical.length) {
    lines.push("CRITICAL ISSUES:");
    result.critical.forEach((i) => lines.push(`  [ERROR] ${i}`));
    lines.push("");
  }
  if (result.missingPaths.length) {
    lines.push("MISSING REFERENCED PATHS:");
    result.missingPaths.forEach((p) => lines.push(`  [ERROR] ${p}`));
    lines.push("");
  }
  if (result.warnings.length) {
    lines.push("WARNINGS:");
    result.warnings.forEach((w) => lines.push(`  [WARN] ${w}`));
    lines.push("");
  }
  if (result.secondPerson.length) {
    lines.push("SECOND-PERSON USAGE (first 5):");
    result.secondPerson
      .slice(0, 5)
      .forEach((v) => lines.push(`  Line ${v.line}: ${v.text}`));
    lines.push("");
  }
  if (result.emoji.length) {
    lines.push("EMOJI USAGE (first 5):");
    result.emoji
      .slice(0, 5)
      .forEach((v) => lines.push(`  Line ${v.line}: ${v.text}`));
    lines.push("");
  }
  if (result.suggestions.length) {
    lines.push("SUGGESTIONS:");
    result.suggestions.forEach((s) => lines.push(`  [TIP] ${s}`));
    lines.push("");
  }
  return lines.join("\n");
}

function discoverSkills(root) {
  const found = [];
  for (const entry of readdirSync(root)) {
    const path = join(root, entry);
    try {
      // statSync throws on a dangling symlink; a broken link is not a skill,
      // and one of them must not abort the whole sweep.
      if (statSync(path).isDirectory() && existsSync(join(path, "SKILL.md"))) {
        found.push(path);
      }
    } catch {
      continue;
    }
  }
  return found;
}

function main() {
  const argv = process.argv.slice(2);
  const json = argv.includes("--json");
  const all = argv.includes("--all");
  const paths = argv.filter((a) => !a.startsWith("--"));

  if (!paths.length) {
    console.error("Usage: node validate-skill.mjs <skill-dir> [...] [--json]");
    console.error(
      "       node validate-skill.mjs --all <skills-root> [--json]",
    );
    process.exit(2);
  }

  const targets = all ? discoverSkills(paths[0]) : paths;
  const results = targets.map((t) => validateSkill(resolve(t)));

  if (json) {
    console.log(JSON.stringify(results, null, 2));
  } else {
    console.log(results.map(report).join("\n"));
    if (results.length > 1) {
      const failed = results.filter((r) => !r.valid).length;
      console.log(
        `${results.length - failed}/${results.length} skill(s) passed.`,
      );
    }
  }

  process.exit(results.every((r) => r.valid) ? 0 : 1);
}

main();
