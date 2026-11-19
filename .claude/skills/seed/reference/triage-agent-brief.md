# Writing Agent Briefs

An agent brief, appended to an Issue's `## Comments` when it moves to `ready-for-agent`, is the contract: it states what an AFK agent builds, starting from nothing. The Issue's body and discussion are context.

## Principles

### Durability over precision

The Issue may wait weeks while the codebase changes, so write a brief that survives renames, moves, and refactors. Describe interfaces, types, and behavioral contracts, and name the types, function signatures, or config shapes to look for or modify. Never cite file paths or line numbers, and never assume the current implementation structure survives.

### Behavioral, not procedural

Describe **what** the system should do, not **how** to implement it; the agent explores the codebase fresh and makes its own implementation decisions.

- **Good:** "The `SkillConfig` type should accept an optional `schedule` field of type `CronExpression`"
- **Bad:** "Open src/types/skill.ts and add a schedule field on line 42"

### Complete acceptance criteria

Give every brief concrete acceptance criteria, each one testable on its own, such as "`seed.mjs validate` rejects an Issue whose `Status:` is not a listed value".

### Explicit scope boundaries

State what is out of scope, so the agent neither gold-plates nor assumes anything about adjacent features.

## Template

```markdown
## Agent Brief

**Category:** bug / enhancement
**Summary:** one-line description of what needs to happen

**Current behavior:**
Describe what happens now. For bugs, this is the broken behavior.
For enhancements, this is the status quo the feature builds on.

**Desired behavior:**
Describe what should happen after the agent's work is complete.
Be specific about edge cases and error conditions.

**Key interfaces:**

- `TypeName` — what needs to change and why
- `functionName()` return type — what it currently returns vs what it should return
- Config shape — any new configuration options needed

**Acceptance criteria:**

- [ ] Specific, testable criterion 1
- [ ] Specific, testable criterion 2
- [ ] Specific, testable criterion 3

**Out of scope:**

- Thing that should NOT be changed or addressed in this issue
- Adjacent feature that might seem related but is separate
```

## Example

A good brief, for a bug:

```markdown
## Agent Brief

**Category:** bug
**Summary:** Skill description truncation drops mid-word, producing broken output

**Current behavior:**
When a skill description exceeds 1024 characters, it is truncated at exactly
1024 characters regardless of word boundaries. This produces descriptions
that end mid-word (e.g. "Use when the user wants to confi").

**Desired behavior:**
Truncation should break at the last word boundary before 1024 characters
and append "..." to indicate truncation.

**Key interfaces:**

- The `SkillMetadata` type's `description` field — no type change needed,
  but the validation/processing logic that populates it needs to respect
  word boundaries
- Any function that reads SKILL.md frontmatter and extracts the description

**Acceptance criteria:**

- [ ] Descriptions under 1024 chars are unchanged
- [ ] Descriptions over 1024 chars are truncated at the last word boundary
      before 1024 chars
- [ ] Truncated descriptions end with "..."
- [ ] The total length including "..." does not exceed 1024 chars

**Out of scope:**

- Changing the 1024 char limit itself
- Multi-line description support
```
