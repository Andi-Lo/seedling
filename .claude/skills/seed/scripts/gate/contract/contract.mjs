/* eslint-disable */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const LINK = /\[[^\]]*\]\(([^)\s]+)\)/g;

export function headingSlug(heading) {
  return heading
    .trim()
    .toLowerCase()
    .replace(/[`*_]/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s/g, '-');
}

function withoutFences(text) {
  return text.replace(/^```[\s\S]*?^```/gm, '');
}

function withoutCode(text) {
  return withoutFences(text).replace(/`[^`\n]*`/g, '');
}

function anchorsOf(text) {
  const seen = new Map();
  const anchors = new Set();
  for (const [, heading] of withoutFences(text).matchAll(/^#{1,6} (.+)$/gm)) {
    const base = headingSlug(heading);
    const count = seen.get(base) ?? 0;
    anchors.add(count === 0 ? base : `${base}-${count}`);
    seen.set(base, count + 1);
  }
  return anchors;
}

function linkTargets(text) {
  return [...withoutCode(text).matchAll(LINK)].map(([, target]) => {
    const [filePart, anchor] = target.split('#');
    return { target, filePart, anchor };
  });
}

function tableRows(text, heading) {
  const start = text.indexOf(`\n## ${heading}\n`);
  if (start < 0) return [];
  const end = text.indexOf('\n## ', start + 1);
  return text
    .slice(start, end < 0 ? undefined : end)
    .split('\n')
    .filter((line) => /^\|\s*`[^`]+`/.test(line))
    .map((line) => {
      const [, name] = line.match(/^\|\s*`([^`]+)`/);
      const reference = line.match(/\]\(([^)]+)\)/)?.[1];
      return { name, reference };
    });
}

function frontmatterDescription(text) {
  const frontmatter = text.startsWith('---\n') ? text.slice(4, text.indexOf('\n---', 4)) : '';
  return frontmatter.match(/^description:\s*(.+)$/m)?.[1] ?? '';
}

function markdownFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith('.md') && statSync(path.join(dir, name)).isFile())
    .map((name) => path.join(dir, name));
}

// The bundle's failure mode is a command that is present, invoked, and quietly broken, so every
// problem is reported, not only the first.
export function checkBundle(bundleDir) {
  const problems = [];
  const routerPath = path.join(bundleDir, 'SKILL.md');
  if (!existsSync(routerPath)) return [`${routerPath}: missing`];
  const router = readFileSync(routerPath, 'utf8');

  if (!/\bremember\b/.test(frontmatterDescription(router))) {
    problems.push("SKILL.md: the description does not name the remember command's job");
  }

  const commands = tableRows(router, 'Commands');
  const methods = tableRows(router, 'Methods');
  if (commands.length === 0) problems.push('SKILL.md: no command table under "## Commands"');

  const listed = new Set();
  for (const { name, reference } of [...commands, ...methods]) {
    const expected = `reference/${name}.md`;
    if (reference !== expected) {
      problems.push(`SKILL.md: "${name}" must point at ${expected}, not ${reference ?? 'nothing'}`);
    }
    if (!existsSync(path.join(bundleDir, expected))) {
      problems.push(`SKILL.md: "${name}" has no reference file ${expected}`);
    }
    listed.add(`${name}.md`);
  }

  // A branch file holds one path of a listed reference, which links to it and lends it its name.
  const referenceDir = path.join(bundleDir, 'reference');
  const parentsOf = new Map();
  for (const name of listed) {
    const file = path.join(referenceDir, name);
    if (!existsSync(file)) continue;
    for (const { filePart } of linkTargets(readFileSync(file, 'utf8'))) {
      if (!filePart) continue;
      const sibling = path.posix.normalize(filePart);
      if (sibling.includes('/')) continue;
      if (!parentsOf.has(sibling)) parentsOf.set(sibling, []);
      parentsOf.get(sibling).push(path.basename(name, '.md'));
    }
  }
  for (const file of markdownFiles(referenceDir)) {
    const name = path.basename(file);
    if (listed.has(name)) continue;
    const parents = parentsOf.get(name);
    if (!parents) {
      problems.push(
        `reference/${name}: not listed in the router or linked from a listed reference`,
      );
    } else if (!parents.some((parent) => name.startsWith(`${parent}-`))) {
      problems.push(
        `reference/${name}: a branch file is named <parent>-<branch>.md after a listed file that links to it`,
      );
    }
  }

  const commandNames = new Set(commands.map((command) => command.name));
  const documents = [
    routerPath,
    ...markdownFiles(referenceDir),
    ...markdownFiles(path.join(bundleDir, 'docs')),
  ];
  for (const file of documents) {
    const label = path.relative(bundleDir, file).split(path.sep).join('/');
    const text = readFileSync(file, 'utf8');
    for (const { target, filePart, anchor } of linkTargets(text)) {
      if (/^[a-z]+:/i.test(target)) continue;
      const resolved = filePart ? path.resolve(path.dirname(file), filePart) : file;
      if (!existsSync(resolved)) {
        problems.push(`${label}: link to ${target} does not resolve`);
        continue;
      }
      if (
        anchor &&
        resolved.endsWith('.md') &&
        !anchorsOf(readFileSync(resolved, 'utf8')).has(anchor)
      ) {
        problems.push(`${label}: link to ${target} names no heading in that file`);
      }
    }
    for (const [, command] of text.matchAll(/`\/seed ([a-z-]+)/g)) {
      if (!commandNames.has(command)) problems.push(`${label}: /seed ${command} is not a command`);
    }
  }
  return problems;
}
