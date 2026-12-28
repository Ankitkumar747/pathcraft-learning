import { useMemo, useState } from 'react';
import { AlertTriangle, Check, Copy } from 'lucide-react';

type CodeLanguage =
  | 'html'
  | 'javascript'
  | 'typescript'
  | 'python'
  | 'css'
  | 'sql'
  | 'kotlin'
  | 'java'
  | 'c'
  | 'cpp'
  | 'csharp'
  | 'go'
  | 'rust'
  | 'pseudocode'
  | 'code';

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
  kotlin: [
    'as', 'break', 'class', 'continue', 'do', 'else', 'false', 'for', 'fun', 'if', 'in',
    'interface', 'is', 'null', 'object', 'package', 'return', 'super', 'this', 'throw',
    'true', 'try', 'typealias', 'val', 'var', 'when', 'while',
  ],
  java: [
    'abstract', 'boolean', 'break', 'case', 'catch', 'char', 'class', 'continue', 'default',
    'do', 'double', 'else', 'extends', 'false', 'final', 'finally', 'float', 'for', 'if',
    'implements', 'import', 'int', 'interface', 'long', 'new', 'null', 'package', 'private',
    'protected', 'public', 'return', 'static', 'super', 'switch', 'this', 'throw', 'throws',
    'true', 'try', 'void', 'while',
  ],
  c: [
    'auto', 'break', 'case', 'char', 'const', 'continue', 'default', 'do', 'double', 'else',
    'enum', 'extern', 'float', 'for', 'if', 'include', 'int', 'long', 'register', 'return',
    'short', 'signed', 'sizeof', 'static', 'struct', 'switch', 'typedef', 'union', 'unsigned',
    'void', 'volatile', 'while',
  ],
  cpp: [
    'auto', 'bool', 'break', 'case', 'catch', 'char', 'class', 'const', 'continue', 'default',
    'delete', 'do', 'double', 'else', 'enum', 'false', 'float', 'for', 'if', 'include', 'int',
    'namespace', 'new', 'nullptr', 'private', 'protected', 'public', 'return', 'short', 'signed',
    'sizeof', 'static', 'std', 'struct', 'switch', 'template', 'this', 'throw', 'true', 'try',
    'using', 'void', 'while',
  ],
  csharp: [
    'abstract', 'bool', 'break', 'byte', 'case', 'catch', 'char', 'class', 'const', 'continue',
    'decimal', 'default', 'do', 'double', 'else', 'enum', 'false', 'finally', 'float', 'for',
    'if', 'int', 'interface', 'internal', 'long', 'namespace', 'new', 'null', 'private',
    'protected', 'public', 'return', 'short', 'static', 'string', 'switch', 'this', 'throw',
    'true', 'try', 'using', 'var', 'void', 'while',
  ],
  go: [
    'break', 'case', 'chan', 'const', 'continue', 'default', 'defer', 'else', 'fallthrough',
    'for', 'func', 'go', 'goto', 'if', 'import', 'interface', 'map', 'package', 'range',
    'return', 'select', 'struct', 'switch', 'type', 'var',
  ],
  rust: [
    'as', 'async', 'await', 'break', 'const', 'continue', 'crate', 'else', 'enum', 'false',
    'fn', 'for', 'if', 'impl', 'in', 'let', 'loop', 'match', 'mod', 'move', 'mut', 'pub',
    'ref', 'return', 'self', 'Self', 'static', 'struct', 'super', 'trait', 'true', 'type',
    'use', 'where', 'while',
  ],
  pseudocode: [
    'and', 'else', 'end', 'false', 'for', 'function', 'if', 'in', 'not', 'or', 'print',
    'repeat', 'return', 'then', 'true', 'until', 'while',
  ],
  code: [],
};

function detectLanguage(code: string): CodeLanguage {
  if (/<\s*!doctype|<\/?[a-z][\w:-]*[\s>]/i.test(code)) return 'html';
  if (/\bfun\s+\w+|\b(?:val|var)\s+\w+\s*=|println\s*\(/.test(code)) return 'kotlin';
  if (/\bpublic\s+class\b|\bSystem\.out\.print/.test(code)) return 'java';
  if (/#include\s*<[^>]+>/.test(code)) return 'cpp';
  if (/\busing\s+System\b|\bConsole\.Write/.test(code)) return 'csharp';
  if (/\bpackage\s+main\b|\bfunc\s+\w+/.test(code)) return 'go';
  if (/\bfn\s+main\s*\(|\blet\s+mut\b/.test(code)) return 'rust';
  if (/^\s*(from\s+\w+\s+import|import\s+\w+|def\s+\w+\s*\(|class\s+\w+\s*[:(])/m.test(code)) {
    return 'python';
  }
  if (/^\s*#include\s+<stdio\.h>/.test(code) || /\bprintf\s*\(/.test(code)) return 'c';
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
  language?: string;
  title?: string;
}

function declaredLanguage(language?: string): CodeLanguage | null {
  const normalized = language?.trim().toLocaleLowerCase().replace(/[\s_-]+/g, '');
  const aliases: Record<string, CodeLanguage> = {
    html: 'html',
    javascript: 'javascript',
    js: 'javascript',
    typescript: 'typescript',
    ts: 'typescript',
    python: 'python',
    css: 'css',
    sql: 'sql',
    kotlin: 'kotlin',
    java: 'java',
    c: 'c',
    'c++': 'cpp',
    cpp: 'cpp',
    'c#': 'csharp',
    csharp: 'csharp',
    go: 'go',
    golang: 'go',
    rust: 'rust',
    pseudocode: 'pseudocode',
  };
  return normalized ? aliases[normalized] || null : null;
}

function getLanguageLabel(language: CodeLanguage): string {
  const labels: Record<CodeLanguage, string> = {
    html: 'HTML',
    javascript: 'JavaScript',
    typescript: 'TypeScript',
    python: 'Python',
    css: 'CSS',
    sql: 'SQL',
    kotlin: 'Kotlin',
    java: 'Java',
    c: 'C',
    cpp: 'C++',
    csharp: 'C#',
    go: 'Go',
    rust: 'Rust',
    pseudocode: 'Pseudocode',
    code: 'Code',
  };
  return labels[language];
}

export function LessonCodeBlock({ code, language: declaredLanguageName, title }: LessonCodeBlockProps) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle');
  const language = useMemo(
    () => declaredLanguage(declaredLanguageName) || detectLanguage(code),
    [code, declaredLanguageName]
  );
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
          <span className="lesson-code-language">{getLanguageLabel(language)}</span>
          {title && <span className="lesson-code-title">{title}</span>}
        </div>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className={`lesson-code-copy ${copyState === 'copied' ? 'lesson-code-copy-success' : ''}`}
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
