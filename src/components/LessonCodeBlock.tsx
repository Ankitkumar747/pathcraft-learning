import { useMemo, useState } from 'react';
import { AlertTriangle, Check, Copy } from 'lucide-react';

type CodeLanguage = 'html' | 'javascript' | 'typescript' | 'python' | 'css' | 'sql' | 'code';

const KEYWORDS: Record<CodeLanguage, string[]> = {
  html: ['doctype'],
  javascript: [
    'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'default',
    'else', 'export', 'extends', 'false', 'finally', 'for', 'from', 'function', 'if',
    'import', 'in', 'let', 'new', 'null', 'return', 'static', 'switch', 'this', 'throw',
    'true', 'try', 'typeof', 'undefined', 'var', 'while',
  ],
  typescript: [
    'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'default',
    'else', 'export', 'extends', 'false', 'finally', 'for', 'from', 'function', 'if',
    'implements', 'import', 'in', 'interface', 'let', 'new', 'null', 'private', 'public',
    'return', 'static', 'switch', 'this', 'throw', 'true', 'try', 'type', 'typeof',
    'undefined', 'var', 'while',
  ],
  python: [
    'and', 'as', 'assert', 'async', 'await', 'class', 'def', 'elif', 'else', 'except',
    'False', 'finally', 'for', 'from', 'if', 'import', 'in', 'is', 'lambda', 'None',
    'not', 'or', 'pass', 'raise', 'return', 'True', 'try', 'while', 'with', 'yield',
  ],
  css: [
    'important', 'absolute', 'block', 'fixed', 'flex', 'grid', 'hidden', 'inherit',
    'inline', 'none', 'relative', 'sticky',
  ],
  sql: [
    'alter', 'and', 'as', 'by', 'create', 'delete', 'desc', 'drop', 'from', 'group',
    'insert', 'into', 'join', 'limit', 'not', 'null', 'on', 'or', 'order', 'select',
    'set', 'table', 'update', 'values', 'where',
  ],
  code: [],
};

function detectLanguage(code: string): CodeLanguage {
  if (/<\s*!doctype|<\/?[a-z][\w:-]*[\s>]/i.test(code)) return 'html';
  if (/^\s*(from\s+\w+\s+import|import\s+\w+|def\s+\w+\s*\(|class\s+\w+\s*[:(])/m.test(code)) {
    return 'python';
  }
  if (/\b(select|insert\s+into|update\s+\w+\s+set|create\s+table|delete\s+from)\b/i.test(code)) {
    return 'sql';
  }
  if (/\b(interface|type)\s+[A-Za-z_$][\w$]*\s*(?:=|{)/.test(code)) return 'typescript';
  if (/^\s*[\w.#@][^{]*\{[\s\S]*?:[\s\S]*?;/m.test(code)) return 'css';
  if (/\b(const|let|var|function|console\.|export|import|=>)\b/.test(code)) return 'javascript';
  return 'code';
}

function tokenize(code: string, language: CodeLanguage) {
  const comments =
    language === 'python'
      ? String.raw`#[^\n]*`
      : language === 'sql'
        ? String.raw`--[^\n]*|\/\*[\s\S]*?\*\/`
        : language === 'html'
          ? String.raw`<!--[\s\S]*?-->`
          : String.raw`\/\/[^\n]*|\/\*[\s\S]*?\*\/`;
  const keywords = KEYWORDS[language].join('|');
  const pattern = new RegExp(
    [
      comments,
      String.raw`"(?:\\.|[^"\\])*"`,
      String.raw`'(?:\\.|[^'\\])*'`,
      String.raw`\x60(?:\\.|[^\x60\\])*\x60`,
      String.raw`<!doctype`,
      String.raw`<\/?[A-Za-z][\w:-]*`,
      String.raw`\/?>`,
      keywords ? String.raw`\b(?:${keywords})\b` : String.raw`(?!)`,
      String.raw`\b\d+(?:\.\d+)?\b`,
      String.raw`\b[A-Za-z_$][\w$]*(?=\s*\()`,
    ].join('|'),
    'gi'
  );
  const tokens: Array<{ text: string; kind: string }> = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(code)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ text: code.slice(lastIndex, match.index), kind: '' });
    }

    const text = match[0];
    let kind = '';
    if (
      (language === 'python' && text.startsWith('#')) ||
      (language === 'sql' && text.startsWith('--')) ||
      (language === 'html' && text.startsWith('<!--')) ||
      text.startsWith('//') ||
      text.startsWith('/*')
    ) {
      kind = 'comment';
    } else if (/^["'`\x60]/.test(text)) {
      kind = 'string';
    } else if (/^<\/?|^\/?>|^<!doctype/i.test(text)) {
      kind = 'tag';
    } else if (/^\d/.test(text)) {
      kind = 'number';
    } else if (
      KEYWORDS[language].some((keyword) => keyword.toLowerCase() === text.toLowerCase())
    ) {
      kind = 'keyword';
    } else {
      kind = 'function';
    }
    tokens.push({ text, kind });
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < code.length) tokens.push({ text: code.slice(lastIndex), kind: '' });
  return tokens;
}

interface LessonCodeBlockProps {
  code: string;
  title?: string;
}

export function LessonCodeBlock({ code, title }: LessonCodeBlockProps) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle');
  const language = useMemo(() => detectLanguage(code), [code]);
  const tokens = useMemo(() => tokenize(code, language), [code, language]);
  const lineCount = useMemo(() => code.split('\n').length, [code]);

  const handleCopy = async () => {
    if (!navigator.clipboard?.writeText) {
      setCopyState('error');
      return;
    }

    try {
      await navigator.clipboard.writeText(code);
      setCopyState('copied');
    } catch {
      setCopyState('error');
    }
  };

  return (
    <div className="lesson-code">
      <div className="lesson-code-toolbar">
        <div className="min-w-0">
          <span className="lesson-code-language">{language}</span>
          {title && <span className="lesson-code-title">{title}</span>}
        </div>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="lesson-code-copy"
          aria-label={copyState === 'copied' ? 'Code copied' : 'Copy code'}
        >
          {copyState === 'copied' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          <span>{copyState === 'copied' ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="lesson-code-content">
        <span className="lesson-code-line-numbers" aria-hidden="true">
          {Array.from({ length: lineCount }, (_, index) => (
            <span key={index}>{index + 1}</span>
          ))}
        </span>
        <code>
          {tokens.map((token, index) =>
            token.kind ? (
              <span key={index} className={`lesson-token-${token.kind}`}>
                {token.text}
              </span>
            ) : (
              <span key={index}>{token.text}</span>
            )
          )}
        </code>
      </pre>
      {copyState === 'error' && (
        <p role="status" className="lesson-code-error">
          Clipboard access is unavailable. You can still select and copy the code.
          <AlertTriangle aria-hidden="true" />
        </p>
      )}
    </div>
  );
}
