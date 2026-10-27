---
Title: Ship seedling as an agent plugin after v5
Status: needs-triage
Blocked by: none
---

Parked during the v5 zero-shared-files grill (2026-10-27). Build only after v5 lands.

Layer idea, most to least stable: (1) git + markdown data, (2) the seed CLI, (3) AGENTS.md/CLAUDE.md instructions, (4) SKILL.md folders, (5) hooks, (6) plugin manifests and marketplaces. v5 puts seedling's value in 1-4 with 5 as acceleration; a plugin is layer 6: an optional delivery channel generated from the same tree, never a dependency.

Facts gathered: Claude Code plugins give hooks via ${CLAUDE_PLUGIN_ROOT}, bin/ on the agent PATH, namespaced skills. VS Code Copilot and Copilot CLI read the Claude plugin format (.claude-plugin/plugin.json, marketplace.json) and honour enabledPlugins/extraKnownMarketplaces in .claude/settings.json; VS Code hooks are preview, marketplaces experimental. Org policy can block plugins (chat.plugins.enabled) or plugin hooks (allowManagedHooksOnly). pi has its own package format ("pi" key in package.json) and reads Agent Skills.

Risks that kept it out of v5: two plugin systems to track, org-managed access at work, preview APIs churning.
