import type { ReactNode } from 'react';

/**
 * Minimal, safe Markdown renderer: headings, paragraphs, bold, italics,
 * inline code, fenced code blocks, unordered/ordered lists and http(s) links.
 * Builds React elements directly — user text is never injected as HTML.
 */
const SAFE_URL = /^(https?:\/\/|mailto:)/i;

// code | link (URL may hold one level of balanced parens, e.g. wiki/Foo_(bar)) | bold | italic
const INLINE =
  /(`[^`]+`)|(\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\))|(\*\*([^*]+)\*\*|__([^_]+)__)|(\*([^*]+)\*|_([^_]+)_)/g;

function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = new RegExp(INLINE.source, 'g');
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${keyBase}-${i++}`;
    if (m[1]) out.push(<code key={k}>{m[1].slice(1, -1)}</code>);
    else if (m[2]) {
      const href = m[4];
      out.push(
        SAFE_URL.test(href) ? (
          <a key={k} href={href} target="_blank" rel="noopener noreferrer">
            {inline(m[3], k)}
          </a>
        ) : (
          <span key={k}>{inline(m[3], k)}</span>
        ),
      );
    } else if (m[5]) out.push(<strong key={k}>{inline(m[6] ?? m[7], k)}</strong>);
    else if (m[8]) out.push(<em key={k}>{inline(m[9] ?? m[10], k)}</em>);
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const FENCE = /^\s*(```|~~~)\s*([\w+-]*)/;

export function Markdown({ source }: { source: string }) {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let para: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let code: { fence: string; lang: string; lines: string[] } | null = null;

  const flushPara = () => {
    if (para.length) {
      const k = `p${blocks.length}`;
      blocks.push(<p key={k}>{inline(para.join(' '), k)}</p>);
      para = [];
    }
  };
  const flushList = () => {
    if (list) {
      const k = `l${blocks.length}`;
      const items = list.items.map((it, j) => <li key={j}>{inline(it, `${k}-${j}`)}</li>);
      blocks.push(list.ordered ? <ol key={k}>{items}</ol> : <ul key={k}>{items}</ul>);
      list = null;
    }
  };
  const flushCode = () => {
    if (code) {
      const k = `c${blocks.length}`;
      blocks.push(
        <pre key={k} className="md-code" data-lang={code.lang || undefined}>
          <code>{code.lines.join('\n')}</code>
        </pre>,
      );
      code = null;
    }
  };

  for (const raw of lines) {
    const fence = FENCE.exec(raw);
    if (code) {
      if (fence && fence[1] === code.fence) flushCode();
      else code.lines.push(raw);
      continue;
    }
    if (fence) {
      flushPara();
      flushList();
      code = { fence: fence[1], lang: fence[2], lines: [] };
      continue;
    }
    const line = raw.trimEnd();
    const h = /^(#{1,6})\s+(.*)$/.exec(line);
    const ul = /^\s*[-*+]\s+(.*)$/.exec(line);
    const ol = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (!line.trim()) {
      flushPara();
      flushList();
    } else if (h) {
      flushPara();
      flushList();
      const level = Math.min(h[1].length, 4);
      const k = `h${blocks.length}`;
      const content = inline(h[2], k);
      blocks.push(level === 1 ? <h3 key={k}>{content}</h3> : level === 2 ? <h4 key={k}>{content}</h4> : <h5 key={k}>{content}</h5>);
    } else if (ul || ol) {
      flushPara();
      const ordered = !!ol;
      if (list && list.ordered !== ordered) flushList();
      if (!list) list = { ordered, items: [] };
      list.items.push((ul ?? ol)![1]);
    } else {
      flushList();
      para.push(line.trim());
    }
  }
  flushPara();
  flushList();
  flushCode(); // an unclosed fence runs to the end

  return <div className="md">{blocks.length ? blocks : <p className="muted">Nothing to preview yet.</p>}</div>;
}
