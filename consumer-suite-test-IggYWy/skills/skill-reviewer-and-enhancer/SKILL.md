---
name: skill-reviewer-and-enhancer
description: This skill should be used when reviewing, auditing, or improving existing Claude Code skills to ensure they follow Anthropic best practices, have proper structure, use current domain-specific patterns, and include all necessary resources. It analyzes skill quality, identifies gaps, suggests improvements, and can automatically enhance skills with updated best practices. Trigger terms include review skill, audit skill, improve skill, enhance skill, update skill, check skill quality, skill best practices, fix skill, optimize skill, validate skill structure.
allowed-tools: Read, Grep, Glob, Edit, Write
---

# Skill Reviewer and Enhancer

Review, audit, and enhance existing Claude Code skills to ensure they follow Anthropic best practices and current domain-specific patterns.

## Overview

To improve skill quality and ensure adherence to official standards, this skill performs comprehensive analysis of existing skills, identifies structural issues, verifies domain-specific best practices, and automatically applies improvements.

## When to Use This Skill

Apply this skill when:

- Reviewing an existing skill for quality and compliance
- Auditing skills before deployment to production
- Updating skills to follow latest Anthropic guidelines
- Ensuring skills use current framework/library patterns
- Identifying missing resources or incomplete implementations
- Enhancing skill descriptions for better discoverability
- Fixing structural or formatting issues
- Modernizing outdated skill instructions

## Step 1: Locate and Read the Skill

1. Ask user for the skill path or name if not provided
2. Read the SKILL.md file completely
3. Note the skill's category and purpose

## Step 2: Analyze Skill Structure

To verify proper skill structure, check for:

### Frontmatter Validation

**Required Fields:**

- `name`: Must be present, hyphen-case, no angle brackets
- `description`: Must be present, third-person voice, includes trigger terms, under 1024 characters

**Optional Fields:**

- `allowed-tools`: Present for read-only/analysis skills

**Validation Script:**

```bash
node scripts/validate-skill.mjs <skill-dir>
```

Add `--json` for machine-readable output, or sweep a whole skills root with `--all <root>`. Critical issues fail the run (exit 1); warnings and suggestions do not.

The highest-value check is **referenced-path resolution**: every skill-local `scripts/`, `references/`, and `assets/` path named in SKILL.md must exist on disk. A skill promising a script it never shipped is the most common real defect, and prose review never catches it.

### Name Convention Check

Verify name follows hyphen-case:

- [OK] Correct: `skill-reviewer-and-enhancer`, `nextjs-fullstack-scaffold`
- [WRONG] Incorrect: `SkillReviewer`, `skill_reviewer`, `skillReviewer`

Check for invalid patterns:

- Starts or ends with hyphen
- Contains consecutive hyphens (`--`)
- Contains uppercase letters
- Contains underscores or other special characters

### Description Quality Check

Verify description:

- **Voice**: Uses third-person ("This skill should be used when...")
- **Content**: Explains WHAT it does and WHEN to use it
- **Trigger Terms**: Includes specific keywords users would search for
- **Length**: Under 1024 characters
- **Format**: No angle brackets, proper grammar

## Step 3: Review Instruction Style

To verify proper instruction format, scan the SKILL.md body for:

### Imperative Form Check

Instructions should use imperative/infinitive form:

- [OK] Correct: "To create a form, use the generator script"
- [OK] Correct: "Generate schemas using the Zod validator"
- [WRONG] Incorrect: "You should create forms using the generator"
- [WRONG] Incorrect: "You can generate schemas with Zod"

`validate-skill.mjs` reports these, skipping fenced code and lines marked as counter-examples.

Treat the result as a prompt for judgement, not a defect list. Second person is correct when the document addresses the **user** rather than the agent — router and interview skills read better that way. The genuine defect is an **ambiguous referent**: "you" meaning the user in one paragraph and the agent in the next. Fix the ambiguity; leave a deliberate voice alone.

### Section Structure Check

Verify logical organization:

- Overview/Introduction
- When to Use (optional but recommended)
- Prerequisites (if applicable)
- Step-by-step implementation
- Resource references (scripts, references, assets)
- Best practices
- Troubleshooting (optional)

## Step 4: Verify Domain-Specific Claims

A skill that names versions, APIs, or tools makes **checkable claims**, and those are what rot. Extract every such claim and verify it against a primary source -- the tool's own docs, its `--help` output, the installed `package.json` -- rather than against recollection.

Common rot:

- Pinned framework or library versions that have moved on
- Deprecated APIs and superseded patterns
- Tool or command names that changed, merged, or were retired
- Flags that no longer exist

Verify at the source, and do not cache a version table in this skill. A table of "current" versions is stale the moment it is written, and a wrong table is worse than none because it gets consulted with confidence.

The durable exception is the skill-authoring standard this skill enforces, which lives in `references/anthropic-skill-standards.md`.


## Step 5: Check Resource References

`validate-skill.mjs` already resolves every referenced path and fails the run on a dead one. This step is the judgement pass over what it found:

- **Dead path** -- decide whether to write the missing file or delete the promise. Deleting is usually right: a reference invented during authoring and never filled in is aspiration, not documentation.
- **Orphan file** -- a file in `scripts/`, `references/`, or `assets/` that no SKILL.md line points at is unreachable. Either point at it or remove it.
- **Scripts** need a usage example with real arguments, and must run on the machine at hand. Check the interpreter actually present rather than assuming.
- **Large references** (>5k words) need grep patterns in SKILL.md so they load selectively.


## Step 6: Generate Improvement Report

Use `assets/review-report-template.md` as the output structure.

## Step 7: Apply Improvements (If Approved)

Get user approval before writing. Then apply the mechanical fixes with:

```bash
node scripts/apply-fixes.mjs <skill-dir>
```

It prints a line diff and changes nothing. Add `--write` to apply, and `--only=voice` or `--only=emoji` to narrow the pass. Fenced code blocks are never rewritten.

The script handles exactly two things: second-person instruction voice and emoji markers. Everything else is a judgement call and belongs in an Edit made deliberately:

- **Frontmatter gaps** -- add `name`, `description`, or `allowed-tools` by hand; the right values depend on what the skill does.
- **Name convention** -- update the frontmatter, then tell the user the directory needs renaming to match. The runtime keys off the directory, so a rename the user does not perform leaves the skill broken.
- **Vague descriptions** -- rewrite against what the skill actually does, not against a template.


## Step 8: Validate and Summarise

Re-run `node scripts/validate-skill.mjs <skill-dir>` and confirm it exits 0. Report what changed using the structure in `assets/review-report-template.md`, including any finding deliberately left unfixed and why.


## Resources

- `scripts/validate-skill.mjs` -- structural validation; `--json`, `--all <root>`, exit 1 on critical issues
- `scripts/apply-fixes.mjs` -- mechanical voice and emoji fixes; dry run unless `--write`
- `references/anthropic-skill-standards.md` -- the standard being enforced
- `assets/review-report-template.md` -- output structure for the review report


## Implementation Checklist

When reviewing and enhancing skills:

- [ ] Read complete SKILL.md file
- [ ] Validate frontmatter structure
- [ ] Check naming convention
- [ ] Verify description quality
- [ ] Scan for second-person usage
- [ ] Verify section organization
- [ ] Verify version/API claims against primary sources
- [ ] Verify all resource references
- [ ] Generate improvement report
- [ ] Get user approval for changes
- [ ] Apply automated fixes
- [ ] Resolve dead paths (write the file or delete the promise)
- [ ] Validate enhanced skill
- [ ] Generate enhancement summary
- [ ] Offer to update CATALOG.md
