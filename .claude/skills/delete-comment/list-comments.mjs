import { readFileSync } from 'node:fs';
import { relative } from 'node:path';

import { ESLint } from 'eslint';

const RULE = 'local/no-comments';
const cwd = process.cwd();
const results = await new ESLint({ cwd }).lintFiles(process.argv.length > 2 ? process.argv.slice(2) : ['.']);

const comments = [];
for (const result of results) {
  const messages = result.messages.filter((message) => message.ruleId === RULE);
  if (messages.length === 0) continue;
  const lines = readFileSync(result.filePath, 'utf8').split('\n');
  for (const { line, endLine, column, endColumn } of messages) {
    const span = lines.slice(line - 1, endLine);
    span[span.length - 1] = span[span.length - 1].slice(0, endColumn - 1);
    span[0] = span[0].slice(column - 1);
    const ownLine =
      lines[line - 1].slice(0, column - 1).trim() === '' && lines[endLine - 1].slice(endColumn - 1).trim() === '';
    comments.push({
      id: comments.length + 1,
      file: relative(cwd, result.filePath),
      line,
      endLine,
      col: column,
      endCol: endColumn,
      own: ownLine,
      text: span.join('\n'),
      category: null,
      ref: null,
      remove: true,
    });
  }
}

process.stdout.write(`${JSON.stringify(comments, null, 1)}\n`);
process.stderr.write(`${comments.length} comments in ${new Set(comments.map((c) => c.file)).size} files\n`);
