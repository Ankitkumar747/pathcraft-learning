import { type ElementType, type ReactNode } from 'react';
import { LessonCodeBlock } from './LessonCodeBlock';

function renderInline(text: string, keyPrefix: string) {
  const tokenPattern = /(\[[^\]]+\]\(https?:\/\/[^)\s]+\)|\*\*[^*]+\*\*|__[^_]+__|\*[^*\n]+\*|_[^_\n]+_|`[^`\n]+`)/g;
  return text.split(tokenPattern).map((part, index) => {
    const key = `${keyPrefix}-${index}`;
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={key}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('__') && part.endsWith('__')) return <strong key={key}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('*') && part.endsWith('*')) return <em key={key}>{part.slice(1, -1)}</em>;
    if (part.startsWith('_') && part.endsWith('_')) return <em key={key}>{part.slice(1, -1)}</em>;
    if (part.startsWith('`') && part.endsWith('`')) {
      return <code key={key} className="rounded bg-zinc-200/70 px-1 py-0.5 font-mono text-[0.92em] dark:bg-zinc-700">{part.slice(1, -1)}</code>;
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
    if (linkMatch) {
      return (
        <a key={key} href={linkMatch[2]} target="_blank" rel="noopener noreferrer" className="text-indigo-700 underline underline-offset-2 dark:text-indigo-300">
          {linkMatch[1]}
        </a>
      );
    }
    return part;
  });
}

function parseTableRow(line: string) {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim());
}

function isBlockStart(lines: string[], index: number) {
  const line = lines[index];
  return /^```/.test(line) || /^#{1,6}\s/.test(line) || /^\s*>/.test(line) ||
    /^\s*([-*+]|\d+[.)])\s+/.test(line) ||
    (line.includes('|') && index + 1 < lines.length && /^\s*\|?\s*:?-{3,}/.test(lines[index + 1]));
}

export function AssistantMessageContent({ text }: { text: string }) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let index = 0;
  let blockKey = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) {
      index += 1;
      continue;
    }

    const fence = line.match(/^```([\w+-]*)\s*$/);
    if (fence) {
      index += 1;
      const codeLines = [];
      while (index < lines.length && !/^```\s*$/.test(lines[index])) {
        codeLines.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      blocks.push(
        <div key={blockKey++} className="my-4 max-w-full overflow-x-auto">
          <LessonCodeBlock code={codeLines.join('\n')} title={fence[1] || undefined} />
        </div>
      );
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      const Heading = `h${level}` as ElementType;
      blocks.push(
        <Heading key={blockKey++} className="mb-2 mt-4 font-semibold text-zinc-950 first:mt-0 dark:text-white">
          {renderInline(heading[2], `h${blockKey}`)}
        </Heading>
      );
      index += 1;
      continue;
    }

    if (line.includes('|') && index + 1 < lines.length && /^\s*\|?\s*:?-{3,}/.test(lines[index + 1])) {
      const headers = parseTableRow(line);
      index += 2;
      const rows = [];
      while (index < lines.length && lines[index].includes('|') && lines[index].trim()) {
        rows.push(parseTableRow(lines[index]));
        index += 1;
      }
      blocks.push(
        <div key={blockKey++} className="my-4 max-w-full overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-zinc-100 dark:bg-zinc-800">
              <tr>{headers.map((cell, cellIndex) => <th key={cellIndex} className="border-b border-zinc-200 px-3 py-2 font-semibold dark:border-zinc-700">{renderInline(cell, `th${cellIndex}`)}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {headers.map((_, cellIndex) => <td key={cellIndex} className="border-b border-zinc-100 px-3 py-2 align-top dark:border-zinc-800">{renderInline(row[cellIndex] || '', `td${rowIndex}-${cellIndex}`)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    if (/^\s*>/.test(line)) {
      const quoteLines = [];
      while (index < lines.length && /^\s*>/.test(lines[index])) {
        quoteLines.push(lines[index].replace(/^\s*>\s?/, ''));
        index += 1;
      }
      blocks.push(
        <blockquote key={blockKey++} className="my-3 border-l-2 border-indigo-400 pl-4 text-zinc-600 dark:text-zinc-300">
          {quoteLines.map((quoteLine, quoteIndex) => <p key={quoteIndex}>{renderInline(quoteLine, `quote${quoteIndex}`)}</p>)}
        </blockquote>
      );
      continue;
    }

    const listMatch = line.match(/^\s*([-*+]|\d+[.)])\s+(.+)$/);
    if (listMatch) {
      const ordered = /^\d/.test(listMatch[1]);
      const items = [];
      while (index < lines.length) {
        const itemMatch = lines[index].match(/^\s*([-*+]|\d+[.)])\s+(.+)$/);
        if (!itemMatch || /^\d/.test(itemMatch[1]) !== ordered) break;
        items.push(itemMatch[2]);
        index += 1;
      }
      const List = ordered ? 'ol' : 'ul';
      blocks.push(
        <List key={blockKey++} className={`my-3 space-y-1.5 pl-6 ${ordered ? 'list-decimal' : 'list-disc'}`}>
          {items.map((item, itemIndex) => <li key={itemIndex}>{renderInline(item, `list${itemIndex}`)}</li>)}
        </List>
      );
      continue;
    }

    const paragraph = [line];
    index += 1;
    while (index < lines.length && lines[index].trim() && !isBlockStart(lines, index)) {
      paragraph.push(lines[index]);
      index += 1;
    }
    blocks.push(<p key={blockKey++} className="my-2 whitespace-pre-wrap">{renderInline(paragraph.join('\n'), `p${blockKey}`)}</p>);
  }

  return <div className="min-w-0 break-words leading-[1.7]">{blocks}</div>;
}
