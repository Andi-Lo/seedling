// Condenses a Claude Code session transcript into the turns a grader reads:
// `node condense-transcript.mjs <session.jsonl> <out.md>`.
import { readFileSync, writeFileSync } from 'node:fs';

const [input, out] = process.argv.slice(2);
const cut = (text, n) => {
  const s = typeof text === 'string' ? text : JSON.stringify(text);
  return s.length > n ? `${s.slice(0, n)} …[${s.length - n} more chars]` : s;
};
const lines = [];
for (const raw of readFileSync(input, 'utf8').split('\n')) {
  if (!raw.trim()) continue;
  const record = JSON.parse(raw);
  const content = record.message?.content;
  if (!content) continue;
  const parts = typeof content === 'string' ? [{ type: 'text', text: content }] : content;
  for (const part of parts) {
    if (part.type === 'text' && part.text.trim())
      lines.push(`\n[${record.type}] ${cut(part.text, 6000)}`);
    if (part.type === 'tool_use') lines.push(`\n[tool ${part.name}] ${cut(part.input, 1500)}`);
    if (part.type === 'tool_result') {
      const body = Array.isArray(part.content)
        ? part.content.map((c) => c.text ?? '').join('\n')
        : part.content;
      lines.push(`[result${part.is_error ? ' ERROR' : ''}] ${cut(body ?? '', 2500)}`);
    }
  }
}
writeFileSync(out, lines.join('\n'));
console.log(`${lines.length} entries`);
