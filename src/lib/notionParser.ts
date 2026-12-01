import { safeHttpUrl } from './utils';

export type SmartPasteResult = {
  markdown: string;
  usedHtml: boolean;
};

function collapseInlineWhitespace(value: string): string {
  return value.replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ');
}

function normalizePlainText(value: string): string {
  return value.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ');
}

function renderInlineChildren(node: Node): string {
  return Array.from(node.childNodes).map(convertInlineNode).join('');
}

function wrapInline(marker: string, content: string): string {
  const trimmed = content.trim();
  if (!trimmed) return '';
  const lead = content.startsWith(' ') ? ' ' : '';
  const trail = content.endsWith(' ') ? ' ' : '';
  return `${lead}${marker}${trimmed}${marker}${trail}`;
}

function convertInlineNode(node: Node): string {
  if (node.nodeType === 3) {
    return collapseInlineWhitespace(node.textContent ?? '');
  }
  if (node.nodeType !== 1) return '';
  const el = node as Element;
  const tag = el.tagName.toLowerCase();

  if (tag === 'br') return '\n';
  if (tag === 'code') {
    const codeText = (el.textContent ?? '').replace(/\n+/g, ' ');
    return codeText ? `\`${codeText.replace(/`/g, '\\`')}\`` : '';
  }
  if (tag === 'strong' || tag === 'b') {
    return wrapInline('**', renderInlineChildren(el));
  }
  if (tag === 'em' || tag === 'i') {
    return wrapInline('*', renderInlineChildren(el));
  }
  if (tag === 's' || tag === 'del' || tag === 'strike') {
    return wrapInline('~~', renderInlineChildren(el));
  }
  if (tag === 'a') {
    const href = safeHttpUrl(el.getAttribute('href'));
    const label = renderInlineChildren(el).trim() || href || '';
    return href ? `[${label}](${href})` : label;
  }
  if (tag === 'img') {
    const src = safeHttpUrl(el.getAttribute('src'));
    const alt = (el.getAttribute('alt') ?? '').trim();
    return src ? `![${alt}](${src})` : '';
  }
  if (tag === 'input' && (el.getAttribute('type') ?? '').toLowerCase() === 'checkbox') {
    return '';
  }

  const inner = renderInlineChildren(el);
  const styleAttr = (el.getAttribute('style') ?? '').toLowerCase();
  let formatted = inner;
  if (/font-weight\s*:\s*(bold|[6-9]00)/.test(styleAttr)) {
    formatted = wrapInline('**', formatted);
  }
  if (/font-style\s*:\s*italic/.test(styleAttr)) {
    formatted = wrapInline('*', formatted);
  }
  if (/text-decoration[^;]*line-through/.test(styleAttr)) {
    formatted = wrapInline('~~', formatted);
  }
  return formatted;
}

function convertTable(table: Element): string {
  const rows = Array.from(table.querySelectorAll('tr'));
  if (!rows.length) return '';
  const matrix = rows.map((row) =>
    Array.from(row.querySelectorAll('th, td')).map((cell) =>
      renderInlineChildren(cell).replace(/\|/g, '\\|').replace(/\n+/g, ' ').trim(),
    ),
  );
  const columnCount = Math.max(...matrix.map((row) => row.length), 0);
  if (!columnCount) return '';
  const padRow = (row: string[]) =>
    Array.from({ length: columnCount }, (_, index) => row[index] ?? '');
  const header = padRow(matrix[0]);
  const separator = Array.from({ length: columnCount }, () => '---');
  const body = matrix.slice(1).map(padRow);
  const formatLine = (cells: string[]) => `| ${cells.join(' | ')} |`;
  return [formatLine(header), formatLine(separator), ...body.map(formatLine)].join('\n');
}

function convertList(list: Element, depth = 0): string {
  const ordered = list.tagName.toLowerCase() === 'ol';
  const indent = '  '.repeat(depth);
  let index = 1;
  const lines: string[] = [];

  for (const child of Array.from(list.children)) {
    if (child.tagName.toLowerCase() !== 'li') continue;
    const checkbox = child.querySelector(':scope > input[type="checkbox"], :scope > label > input[type="checkbox"]');
    const nestedLists = Array.from(child.children).filter((item) => {
      const tag = item.tagName.toLowerCase();
      return tag === 'ul' || tag === 'ol';
    });
    const inlineClone = child.cloneNode(true) as Element;
    Array.from(inlineClone.children).forEach((item) => {
      const tag = item.tagName.toLowerCase();
      if (tag === 'ul' || tag === 'ol') item.remove();
    });
    const text = renderInlineChildren(inlineClone).replace(/\n+/g, ' ').trim();
    const prefix = checkbox
      ? `${indent}- [${checkbox.hasAttribute('checked') || (checkbox as HTMLInputElement).checked ? 'x' : ' '}] `
      : ordered
        ? `${indent}${index}. `
        : `${indent}- `;
    lines.push(`${prefix}${text}`);
    index += 1;
    for (const nested of nestedLists) {
      const nestedText = convertList(nested, depth + 1);
      if (nestedText) lines.push(nestedText);
    }
  }

  return lines.join('\n');
}

function convertBlockChildren(node: Node, listDepth = 0): string {
  const blocks: string[] = [];
  let inlineBuffer = '';

  const flushInline = () => {
    const trimmed = inlineBuffer.trim();
    if (trimmed) blocks.push(trimmed);
    inlineBuffer = '';
  };

  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === 3) {
      inlineBuffer += collapseInlineWhitespace(child.textContent ?? '');
      continue;
    }
    if (child.nodeType !== 1) continue;
    const el = child as Element;
    const tag = el.tagName.toLowerCase();

    if (tag === 'script' || tag === 'style' || tag === 'meta' || tag === 'link') continue;

    if (/^h[1-6]$/.test(tag)) {
      flushInline();
      const level = Number(tag[1]);
      const heading = renderInlineChildren(el).replace(/\n+/g, ' ').trim();
      if (heading) blocks.push(`${'#'.repeat(level)} ${heading}`);
      continue;
    }
    if (tag === 'p') {
      flushInline();
      const paragraph = renderInlineChildren(el).trim();
      if (paragraph) blocks.push(paragraph);
      continue;
    }
    if (tag === 'hr') {
      flushInline();
      blocks.push('---');
      continue;
    }
    if (tag === 'pre') {
      flushInline();
      const codeEl = el.querySelector('code');
      const className = codeEl?.getAttribute('class') ?? el.getAttribute('class') ?? '';
      const langMatch = className.match(/(?:language-|lang-)([a-z0-9_+-]+)/i);
      const lang = langMatch?.[1] ?? '';
      const rawCode = (codeEl?.textContent ?? el.textContent ?? '').replace(/\r\n?/g, '\n').replace(/\n+$/, '');
      blocks.push(`\`\`\`${lang}\n${rawCode}\n\`\`\``);
      continue;
    }
    if (tag === 'blockquote' || tag === 'aside') {
      flushInline();
      const inner = convertBlockChildren(el, listDepth) || renderInlineChildren(el).trim();
      if (inner) {
        const quoted = inner.split('\n').map((line) => (line ? `> ${line}` : '>')).join('\n');
        blocks.push(quoted);
      }
      continue;
    }
    if (tag === 'details') {
      flushInline();
      const summary = el.querySelector('summary');
      const title = summary ? renderInlineChildren(summary).trim() : 'Toggle Title';
      const clone = el.cloneNode(true) as Element;
      clone.querySelector('summary')?.remove();
      const body = convertBlockChildren(clone, listDepth) || renderInlineChildren(clone).trim();
      const bodyLines = body
        ? body.split('\n').map((line) => `  ${line}`).join('\n')
        : '  Toggle details...';
      blocks.push(`▶ ${title}\n${bodyLines}`);
      continue;
    }
    if (tag === 'ul' || tag === 'ol') {
      flushInline();
      const listText = convertList(el, listDepth);
      if (listText) blocks.push(listText);
      continue;
    }
    if (tag === 'table') {
      flushInline();
      const tableText = convertTable(el);
      if (tableText) blocks.push(tableText);
      continue;
    }
    if (tag === 'div' || tag === 'section' || tag === 'article' || tag === 'main' || tag === 'figure') {
      flushInline();
      const nested = convertBlockChildren(el, listDepth);
      if (nested) blocks.push(nested);
      continue;
    }

    inlineBuffer += convertInlineNode(el);
  }

  flushInline();
  return blocks.join('\n\n');
}

export function smartNotionConvert(html: string, plainText: string): string {
  const trimmedHtml = html.trim();
  if (!trimmedHtml || typeof DOMParser === 'undefined') {
    return normalizePlainText(plainText);
  }

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(trimmedHtml, 'text/html');
    const converted = convertBlockChildren(doc.body)
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    return converted || normalizePlainText(plainText);
  } catch {
    return normalizePlainText(plainText);
  }
}

export function smartNotionConvertWithFallback(html: string, plainText: string): SmartPasteResult {
  const trimmedHtml = html.trim();
  if (!trimmedHtml || typeof DOMParser === 'undefined') {
    return { markdown: normalizePlainText(plainText), usedHtml: false };
  }
  const markdown = smartNotionConvert(trimmedHtml, plainText);
  const usedHtml = Boolean(markdown) && markdown !== normalizePlainText(plainText);
  return { markdown, usedHtml };
}
