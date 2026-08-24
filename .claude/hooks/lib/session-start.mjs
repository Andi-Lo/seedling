// SessionStart: pure decision logic for whether the environment is ready to edit files in — the
// required Node version and whether dependencies actually resolve. See
// .claude/hooks/session-start.mjs for the CLI wrapper. Deliberately dependency-free and with no
// import from scripts/lib/setup.mjs — see .claude/hooks/lib/paths.mjs's header comment for why
// .claude/hooks/ and other shipped bundles don't import across their boundary. That means
// meetsRequiredNodeVersion below is a second copy of scripts/lib/setup.mjs's own version of it;
// scripts/lib/node-version-parity.test.mjs is what keeps the two from silently drifting apart,
// the same way ticket-path-parity.test.mjs does for paths.mjs vs. seed-tracker.mjs.
function parseMajorVersion(version) {
  const match = /^v?(\d+)/.exec(version);
  return match ? Number(match[1]) : null;
}

export function meetsRequiredNodeVersion(currentVersion, requiredVersion) {
  const current = parseMajorVersion(currentVersion);
  const required = parseMajorVersion(requiredVersion);
  if (current === null || required === null) return true;
  return current >= required;
}

// `probeDependency` actually imports one of the packages format-and-index.mjs depends on
// (prettier), from the same location as that hook script — so this reproduces Node's real
// module resolution for the session, worktree-inherited node_modules included, rather than
// guessing from a `node_modules` existence check that a nested worktree would pass by accident.
export async function planSessionStart({ nodeVersion, requiredNodeVersion, probeDependency }) {
  const problems = [];

  if (requiredNodeVersion && !meetsRequiredNodeVersion(nodeVersion, requiredNodeVersion)) {
    problems.push(
      `Node ${requiredNodeVersion}+ is required; this session is running ${nodeVersion}.`,
    );
  }

  try {
    await probeDependency();
  } catch {
    problems.push('Dependencies are not installed.');
  }

  if (problems.length === 0) return { ok: true };

  return {
    ok: false,
    message: `${problems.join(' ')} Run \`npm run setup\` before editing any files.`,
  };
}
