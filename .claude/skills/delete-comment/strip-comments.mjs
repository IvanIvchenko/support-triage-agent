import { readFileSync, writeFileSync } from 'node:fs';

const plan = JSON.parse(readFileSync(process.argv[2], 'utf8')).filter((comment) => comment.remove);
const byFile = new Map();
for (const comment of plan) byFile.set(comment.file, [...(byFile.get(comment.file) ?? []), comment]);

const textAt = (lines, c) => {
  const span = lines.slice(c.line - 1, c.endLine);
  span[span.length - 1] = span[span.length - 1].slice(0, c.endCol - 1);
  span[0] = span[0].slice(c.col - 1);
  return span.join('\n');
};

for (const [file, comments] of byFile) {
  const lines = readFileSync(file, 'utf8').split('\n');
  const moved = comments.filter((c) => textAt(lines, c) !== c.text);
  if (moved.length > 0) {
    process.stderr.write(`${file}: source changed since listing (ids ${moved.map((c) => c.id)}); re-run list\n`);
    process.exitCode = 1;
    continue;
  }
  comments.sort((a, b) => b.line - a.line || b.col - a.col);
  for (const c of comments) {
    if (c.own) {
      lines.splice(c.line - 1, c.endLine - c.line + 1);
    } else if (c.line === c.endLine) {
      const line = lines[c.line - 1];
      lines[c.line - 1] = (line.slice(0, c.col - 1).trimEnd() + line.slice(c.endCol - 1)).trimEnd();
    } else {
      process.stderr.write(`${file}:${c.line}: multi-line comment shares a line with code; remove it by hand\n`);
      process.exitCode = 1;
    }
  }
  writeFileSync(file, lines.join('\n'));
}

process.stdout.write(`${[...byFile.keys()].join('\n')}\n`);
