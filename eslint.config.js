import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';
import eslintConfigPrettier from 'eslint-config-prettier';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/coverage/**',
      // Other Claude Code sessions' isolated worktrees (see `EnterWorktree`
      // / Agent `isolation: "worktree"`) live nested under here. ESLint's
      // flat-config `files` globs aren't root-anchored (an unprefixed
      // pattern like `src/**` matches anywhere in the tree —
      // https://eslint.org/docs/latest/use/configure/configuration-files#specifying-files-and-ignores),
      // so without this, files inside a worktree get linted a second time
      // from here and typescript-eslint's project-service errors with
      // "multiple candidate TSConfigRootDirs" (this tree's tsconfig vs. the
      // worktree's own).
      '.claude/worktrees/**',
      '.claude/skills/seed/scripts/ui/vendor/**',
    ],
  },
  {
    files: ['src/**/*.{ts,tsx}', 'test/**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      ...tseslint.configs.recommended,
      ...tseslint.configs.stylistic,
    ],
    languageOptions: {
      globals: { ...globals.node, ...globals.browser },
    },
  },
  {
    files: ['scripts/**/*.mjs', '.claude/skills/seed/scripts/**/*.mjs'],
    extends: [js.configs.recommended],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    files: ['.claude/skills/seed/scripts/ui/public/**/*.js'],
    extends: [js.configs.recommended],
    languageOptions: {
      globals: { ...globals.browser, Prism: 'readonly' },
      sourceType: 'module',
    },
  },
  {
    // Every bundle file opens with a blanket eslint-disable header for the consumer's linter.
    files: ['.claude/skills/seed/**/*.{mjs,js}'],
    linterOptions: { reportUnusedDisableDirectives: 'off' },
  },
  eslintConfigPrettier,
);
