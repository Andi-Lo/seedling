import fs from 'node:fs';
const files = process.argv.slice(2);
for (const f of files) {
  console.log('=== ' + f.split(/[\\/]/).pop());
  const tools = {},
    fam = {},
    results = {};
  const lines = fs.readFileSync(f, 'utf8').split('\n').filter(Boolean);
  const uses = [];
  for (const l of lines) {
    let o;
    try {
      o = JSON.parse(l);
    } catch {
      continue;
    }
    const c = o.message?.content;
    if (!Array.isArray(c)) continue;
    for (const b of c) {
      if (b.type === 'tool_use') {
        tools[b.name] = (tools[b.name] || 0) + 1;
        uses.push(b);
        if (b.name === 'Bash' || b.name === 'PowerShell') {
          const cmd = b.input.command;
          // split on && ; | newline and take first word of each segment (rough)
          const segs = cmd.replace(/<<'?EOF'?[\s\S]*?\nEOF/g, '<<HEREDOC').split(/&&|\|\||;|\||\n/);
          const seen = new Set();
          for (let s of segs) {
            s = s
              .trim()
              .replace(/^\(+/, '')
              .replace(/^[A-Z_]+=\S+\s+/, '');
            if (!s || s.startsWith('#')) continue;
            const w = s.split(/\s+/)[0].replace(/^"|"$/g, '');
            if (!w || /^[)}{]|^do$|^done$|^then$|^fi$|^else$/.test(w)) continue;
            seen.add(w);
          }
          for (const w of seen) fam[w] = (fam[w] || 0) + 1;
        }
      }
      if (b.type === 'tool_result') {
        const t = typeof b.content === 'string' ? b.content : JSON.stringify(b.content);
        if (b.is_error) results[b.tool_use_id] = t.slice(0, 300);
      }
    }
  }
  console.log('tools', tools);
  console.log(
    'bash families',
    Object.entries(fam).sort((a, b) => b[1] - a[1]),
  );
  console.log('--- errored tool results');
  for (const u of uses)
    if (results[u.id])
      console.log(
        u.name,
        JSON.stringify(u.input).slice(0, 250),
        '\n  ->',
        results[u.id].replace(/\s+/g, ' '),
      );
  if (process.env.ALL)
    for (const u of uses) console.log('#', u.name, JSON.stringify(u.input).slice(0, 220));
}
