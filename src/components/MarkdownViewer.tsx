import { Fragment, useState, type ReactNode } from 'react';
import { safeHttpUrl } from '../lib/utils';

type MarkdownViewerProps = {
  content: string;
  className?: string;
  onToggleTodo?: (lineIndex: number, checked: boolean) => void;
};

type CalloutTone = 'tip' | 'note' | 'warning' | 'danger' | 'success';

type ListItemNode = {
  lineIndex: number;
  indent: number;
  ordered: boolean;
  checked: boolean | null;
  text: string;
};

function renderInline(text: string, keyPrefix = 'in'): ReactNode[] {
  const nodes: ReactNode[] = [];
  let remaining = text;
  let index = 0;

  const pattern = /(`[^`\n]+`|\$[^$\n]+\$|!\[[^\]]*\]\([^)]+\)|\[[^\]]+\]\([^)]+\)|\*\*[^*\n]+?\*\*|__[^_\n]+?__|~~[^~\n]+?~~|\*[^*\n]+?\*|_[^_\n]+?_)/;

  while (remaining.length > 0) {
    const match = remaining.match(pattern);
    if (!match || match.index === undefined) {
      nodes.push(remaining);
      break;
    }

    if (match.index > 0) {
      nodes.push(remaining.slice(0, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${index}`;
    index += 1;

    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(<code key={key}>{token.slice(1, -1)}</code>);
    } else if (token.startsWith('$') && token.endsWith('$')) {
      nodes.push(<span className="md-math-inline" key={key}>{token.slice(1, -1)}</span>);
    } else if (token.startsWith('![')) {
      const parts = token.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
      const src = parts ? safeHttpUrl(parts[2].trim()) : undefined;
      if (parts && src) {
        nodes.push(<img key={key} className="md-inline-image" src={src} alt={parts[1]} loading="lazy" />);
      } else {
        nodes.push(token);
      }
    } else if (token.startsWith('[')) {
      const parts = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      const href = parts ? safeHttpUrl(parts[2].trim()) : undefined;
      if (parts && href) {
        nodes.push(
          <a key={key} href={href} target="_blank" rel="noreferrer">
            {renderInline(parts[1], `${key}-a`)}
          </a>,
        );
      } else {
        nodes.push(parts ? parts[1] : token);
      }
    } else if ((token.startsWith('**') && token.endsWith('**')) || (token.startsWith('__') && token.endsWith('__'))) {
      nodes.push(<strong key={key}>{renderInline(token.slice(2, -2), `${key}-b`)}</strong>);
    } else if (token.startsWith('~~') && token.endsWith('~~')) {
      nodes.push(<del key={key}>{renderInline(token.slice(2, -2), `${key}-s`)}</del>);
    } else if ((token.startsWith('*') && token.endsWith('*')) || (token.startsWith('_') && token.endsWith('_'))) {
      nodes.push(<em key={key}>{renderInline(token.slice(1, -1), `${key}-i`)}</em>);
    } else {
      nodes.push(token);
    }

    remaining = remaining.slice(match.index + token.length);
  }

  return nodes;
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="md-code-block">
      <div className="md-code-header">
        <span>{language || 'code'}</span>
        <button type="button" onClick={() => void copyCode()}>
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

function detectCallout(lines: string[]): { tone: CalloutTone; icon: string; bodyLines: string[] } | null {
  if (!lines.length) return null;
  const first = lines[0].trim();

  const alertMatch = first.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i);
  if (alertMatch) {
    const kind = alertMatch[1].toUpperCase();
    const toneMap: Record<string, { tone: CalloutTone; icon: string }> = {
      NOTE: { tone: 'note', icon: 'ℹ️' },
      TIP: { tone: 'tip', icon: '💡' },
      IMPORTANT: { tone: 'note', icon: '📌' },
      WARNING: { tone: 'warning', icon: '⚠️' },
      CAUTION: { tone: 'danger', icon: '🚨' },
    };
    const meta = toneMap[kind] ?? { tone: 'note', icon: 'ℹ️' };
    const restFirst = alertMatch[2]?.trim();
    const bodyLines = restFirst ? [restFirst, ...lines.slice(1)] : lines.slice(1);
    return { ...meta, bodyLines };
  }

  const emojiRules: Array<{ prefix: string; tone: CalloutTone }> = [
    { prefix: '💡', tone: 'tip' },
    { prefix: 'ℹ️', tone: 'note' },
    { prefix: '📌', tone: 'note' },
    { prefix: '⚠️', tone: 'warning' },
    { prefix: '🚨', tone: 'danger' },
    { prefix: '✅', tone: 'success' },
  ];
  for (const rule of emojiRules) {
    if (first.startsWith(rule.prefix)) {
      const rest = first.slice(rule.prefix.length).trim();
      return {
        tone: rule.tone,
        icon: rule.prefix,
        bodyLines: rest ? [rest, ...lines.slice(1)] : lines.slice(1),
      };
    }
  }

  return null;
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split(/(?<!\\)\|/).map((cell) => cell.replace(/\\\|/g, '|').trim());
}

function isTableSeparator(line: string): boolean {
  const cells = splitTableRow(line);
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

function parseTableAlignments(line: string): Array<'left' | 'center' | 'right'> {
  return splitTableRow(line).map((cell) => {
    if (cell.startsWith(':') && cell.endsWith(':')) return 'center';
    if (cell.endsWith(':')) return 'right';
    return 'left';
  });
}

function parseListLine(line: string): Omit<ListItemNode, 'lineIndex'> | null {
  const todoMatch = line.match(/^(\s*)[-*+]\s+\[([ xX])\]\s+(.*)$/);
  if (todoMatch) {
    return {
      indent: todoMatch[1].length,
      ordered: false,
      checked: todoMatch[2].toLowerCase() === 'x',
      text: todoMatch[3],
    };
  }
  const bulletMatch = line.match(/^(\s*)[-*+]\s+(.*)$/);
  if (bulletMatch) {
    return {
      indent: bulletMatch[1].length,
      ordered: false,
      checked: null,
      text: bulletMatch[2],
    };
  }
  const orderedMatch = line.match(/^(\s*)\d+\.\s+(.*)$/);
  if (orderedMatch) {
    return {
      indent: orderedMatch[1].length,
      ordered: true,
      checked: null,
      text: orderedMatch[2],
    };
  }
  return null;
}

function isBlockStarter(line: string): boolean {
  const trimmed = line.trim();
  return (
    !trimmed ||
    /^#{1,6}\s+/.test(trimmed) ||
    trimmed.startsWith('```') ||
    trimmed.startsWith('$$') ||
    trimmed.startsWith('>') ||
    trimmed.startsWith('▶ ') ||
    /^<details\b/i.test(trimmed) ||
    /^([-*_])\1{2,}$/.test(trimmed) ||
    parseListLine(line) !== null
  );
}

function renderBlocks(
  lines: string[],
  offset: number,
  onToggleTodo?: (lineIndex: number, checked: boolean) => void,
): ReactNode[] {
  const elements: ReactNode[] = [];
  let cursor = 0;

  while (cursor < lines.length) {
    const line = lines[cursor];
    const trimmed = line.trim();
    const blockKey = `blk-${offset}-${cursor}`;

    if (!trimmed) {
      cursor += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      cursor += 1;
      while (cursor < lines.length && !lines[cursor].trim().startsWith('```')) {
        codeLines.push(lines[cursor]);
        cursor += 1;
      }
      if (cursor < lines.length) cursor += 1;
      elements.push(<CodeBlock key={blockKey} language={lang} code={codeLines.join('\n')} />);
      continue;
    }

    // Math block ($$ ... $$)
    if (trimmed.startsWith('$$')) {
      if (trimmed.length > 4 && trimmed.endsWith('$$')) {
        elements.push(
          <div className="md-math-block" key={blockKey}>
            <code>{trimmed.slice(2, -2).trim()}</code>
          </div>,
        );
        cursor += 1;
        continue;
      }
      const mathLines: string[] = [];
      const firstAfter = trimmed.slice(2).trim();
      if (firstAfter) mathLines.push(firstAfter);
      cursor += 1;
      while (cursor < lines.length && !lines[cursor].trim().endsWith('$$')) {
        mathLines.push(lines[cursor]);
        cursor += 1;
      }
      if (cursor < lines.length) {
        const lastBefore = lines[cursor].trim().slice(0, -2).trim();
        if (lastBefore) mathLines.push(lastBefore);
        cursor += 1;
      }
      elements.push(
        <div className="md-math-block" key={blockKey}>
          <code>{mathLines.join('\n')}</code>
        </div>,
      );
      continue;
    }

    // Notion-style toggle (▶ Title + indented lines)
    if (trimmed.startsWith('▶ ')) {
      const title = trimmed.slice(2).trim();
      const bodyStart = cursor + 1;
      const bodyLines: string[] = [];
      cursor += 1;
      while (cursor < lines.length) {
        const nextLine = lines[cursor];
        if (!nextLine.trim()) {
          if (cursor + 1 < lines.length && /^\s{2,}/.test(lines[cursor + 1])) {
            bodyLines.push('');
            cursor += 1;
            continue;
          }
          break;
        }
        if (/^\s{2,}|\t/.test(nextLine)) {
          bodyLines.push(nextLine.replace(/^(\s{2}|\t)/, ''));
          cursor += 1;
        } else {
          break;
        }
      }
      elements.push(
        <details className="md-toggle" key={blockKey}>
          <summary>{renderInline(title, `${blockKey}-sum`)}</summary>
          <div className="md-toggle-body">
            {bodyLines.length ? renderBlocks(bodyLines, offset + bodyStart, onToggleTodo) : <p>No details yet.</p>}
          </div>
        </details>,
      );
      continue;
    }

    // HTML <details><summary>...</summary>...</details> toggle
    if (/^<details\b/i.test(trimmed)) {
      const rawLines: string[] = [line];
      cursor += 1;
      while (cursor < lines.length && !/<\/details>/i.test(rawLines[rawLines.length - 1])) {
        rawLines.push(lines[cursor]);
        cursor += 1;
      }
      const joined = rawLines.join('\n');
      const summaryMatch = joined.match(/<summary[^>]*>([\s\S]*?)<\/summary>/i);
      const summary = summaryMatch?.[1]?.trim() || 'Details';
      const inner = joined
        .replace(/^<details[^>]*>/i, '')
        .replace(/<\/details>$/i, '')
        .replace(/<summary[^>]*>[\s\S]*?<\/summary>/i, '')
        .trim();
      elements.push(
        <details className="md-toggle" key={blockKey}>
          <summary>{renderInline(summary, `${blockKey}-dsum`)}</summary>
          <div className="md-toggle-body">
            {inner ? renderBlocks(inner.split('\n'), offset + cursor, onToggleTodo) : null}
          </div>
        </details>,
      );
      continue;
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const contentNodes = renderInline(headingMatch[2], `${blockKey}-h`);
      if (level === 1) elements.push(<h1 key={blockKey}>{contentNodes}</h1>);
      else if (level === 2) elements.push(<h2 key={blockKey}>{contentNodes}</h2>);
      else if (level === 3) elements.push(<h3 key={blockKey}>{contentNodes}</h3>);
      else if (level === 4) elements.push(<h4 key={blockKey}>{contentNodes}</h4>);
      else if (level === 5) elements.push(<h5 key={blockKey}>{contentNodes}</h5>);
      else elements.push(<h6 key={blockKey}>{contentNodes}</h6>);
      cursor += 1;
      continue;
    }

    // Horizontal rule
    if (/^([-*_])\1{2,}$/.test(trimmed)) {
      elements.push(<hr key={blockKey} />);
      cursor += 1;
      continue;
    }

    // Blockquote / Callout
    if (trimmed.startsWith('>')) {
      const quoteStart = cursor;
      const quoteLines: string[] = [];
      while (cursor < lines.length && lines[cursor].trim().startsWith('>')) {
        quoteLines.push(lines[cursor].trim().replace(/^>\s?/, ''));
        cursor += 1;
      }
      const callout = detectCallout(quoteLines);
      if (callout) {
        elements.push(
          <aside className={`md-callout md-callout-${callout.tone}`} key={blockKey}>
            <span className="md-callout-icon" aria-hidden="true">{callout.icon}</span>
            <div className="md-callout-body">
              {renderBlocks(callout.bodyLines, offset + quoteStart, onToggleTodo)}
            </div>
          </aside>,
        );
      } else {
        elements.push(
          <blockquote key={blockKey}>
            {renderBlocks(quoteLines, offset + quoteStart, onToggleTodo)}
          </blockquote>,
        );
      }
      continue;
    }

    // Markdown table
    if (trimmed.includes('|') && cursor + 1 < lines.length && isTableSeparator(lines[cursor + 1])) {
      const headers = splitTableRow(lines[cursor]);
      const alignments = parseTableAlignments(lines[cursor + 1]);
      cursor += 2;
      const rows: string[][] = [];
      while (cursor < lines.length && lines[cursor].trim().includes('|') && !isBlockStarter(lines[cursor])) {
        rows.push(splitTableRow(lines[cursor]));
        cursor += 1;
      }
      elements.push(
        <div className="md-table-wrap" key={blockKey}>
          <table className="md-table">
            <thead>
              <tr>
                {headers.map((cell, cellIndex) => (
                  <th key={`${blockKey}-th-${cellIndex}`} data-align={alignments[cellIndex] ?? 'left'}>
                    {renderInline(cell, `${blockKey}-th-${cellIndex}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => (
                <tr key={`${blockKey}-tr-${rowIndex}`}>
                  {headers.map((_, cellIndex) => (
                    <td key={`${blockKey}-td-${rowIndex}-${cellIndex}`} data-align={alignments[cellIndex] ?? 'left'}>
                      {renderInline(row[cellIndex] ?? '', `${blockKey}-td-${rowIndex}-${cellIndex}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // Lists (bullets, numbered, to-do checkboxes)
    const parsedList = parseListLine(line);
    if (parsedList) {
      const listItems: ListItemNode[] = [];
      while (cursor < lines.length) {
        const item = parseListLine(lines[cursor]);
        if (!item) break;
        listItems.push({ ...item, lineIndex: offset + cursor });
        cursor += 1;
      }
      const isOrdered = listItems[0].ordered;
      const ListTag = isOrdered ? 'ol' : 'ul';
      const hasTodos = listItems.some((item) => item.checked !== null);

      elements.push(
        <ListTag key={blockKey} className={hasTodos ? 'md-todo-list' : undefined}>
          {listItems.map((item, itemIndex) => {
            const nestedLevel = Math.min(3, Math.floor(item.indent / 2));
            return (
              <li
                key={`${blockKey}-li-${itemIndex}`}
                className={item.checked !== null ? `md-todo-item${item.checked ? ' is-checked' : ''}` : undefined}
                data-indent={nestedLevel > 0 ? nestedLevel : undefined}
              >
                {item.checked !== null && (
                  <input
                    type="checkbox"
                    checked={item.checked}
                    disabled={!onToggleTodo}
                    aria-label={item.text}
                    onChange={(event) => onToggleTodo?.(item.lineIndex, event.target.checked)}
                  />
                )}
                <span>{renderInline(item.text, `${blockKey}-li-${itemIndex}`)}</span>
              </li>
            );
          })}
        </ListTag>,
      );
      continue;
    }

    // Paragraph (join consecutive plain lines until next blank or block starter)
    const paraLines: string[] = [trimmed];
    cursor += 1;
    while (cursor < lines.length) {
      const nextLine = lines[cursor];
      if (!nextLine.trim() || isBlockStarter(nextLine)) break;
      if (nextLine.includes('|') && cursor + 1 < lines.length && isTableSeparator(lines[cursor + 1])) break;
      paraLines.push(nextLine.trim());
      cursor += 1;
    }
    elements.push(
      <p key={blockKey}>
        {paraLines.map((paraLine, idx) => (
          <Fragment key={`${blockKey}-p-${idx}`}>
            {idx > 0 && ' '}
            {renderInline(paraLine, `${blockKey}-p-${idx}`)}
          </Fragment>
        ))}
      </p>,
    );
  }

  return elements;
}

export function MarkdownViewer({ content, className, onToggleTodo }: MarkdownViewerProps) {
  const normalized = content.replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  const classes = ['markdown-body', className].filter(Boolean).join(' ');

  return <div className={classes}>{renderBlocks(lines, 0, onToggleTodo)}</div>;
}
