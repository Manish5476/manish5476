export type MarkdownFormat =
  | 'h1'
  | 'h2'
  | 'heading'
  | 'bold'
  | 'italic'
  | 'quote'
  | 'bullets'
  | 'numbered'
  | 'todo'
  | 'callout'
  | 'toggle'
  | 'math'
  | 'table'
  | 'code'
  | 'codeblock'
  | 'link';

export type MarkdownEdit = {
  value: string;
  selectionStart: number;
  selectionEnd: number;
};

const linePrefixes: Partial<Record<MarkdownFormat, string>> = {
  h1: '# ',
  h2: '## ',
  heading: '## ',
  quote: '> ',
  bullets: '- ',
  numbered: '1. ',
  todo: '- [ ] ',
};

export function formatMarkdownSelection(
  value: string,
  start: number,
  end: number,
  format: MarkdownFormat,
): MarkdownEdit {
  const selected = value.slice(start, end);
  const linePrefix = linePrefixes[format];

  if (linePrefix) {
    const lineStart = value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
    const lineEnd = value.indexOf('\n', end);
    const endOfSelection = lineEnd === -1 ? value.length : lineEnd;
    const block = value.slice(lineStart, endOfSelection);
    const replacement = block.split('\n').map((line) => `${linePrefix}${line}`).join('\n');
    return {
      value: `${value.slice(0, lineStart)}${replacement}${value.slice(endOfSelection)}`,
      selectionStart: lineStart,
      selectionEnd: lineStart + replacement.length,
    };
  }

  if (format === 'callout') {
    const body = selected || 'Write your callout note here.';
    const snippet = `> 💡 **Tip**: ${body}`;
    const offset = '> 💡 **Tip**: '.length;
    return {
      value: `${value.slice(0, start)}${snippet}${value.slice(end)}`,
      selectionStart: start + offset,
      selectionEnd: start + offset + body.length,
    };
  }

  if (format === 'toggle') {
    const title = selected || 'Toggle Title';
    const snippet = `▶ ${title}\n  Details inside this toggle...`;
    return {
      value: `${value.slice(0, start)}${snippet}${value.slice(end)}`,
      selectionStart: start + 2,
      selectionEnd: start + 2 + title.length,
    };
  }

  if (format === 'math') {
    const body = selected || 'E = mc^2';
    const snippet = `$$\n${body}\n$$`;
    return {
      value: `${value.slice(0, start)}${snippet}${value.slice(end)}`,
      selectionStart: start + 3,
      selectionEnd: start + 3 + body.length,
    };
  }

  if (format === 'table') {
    const header = selected || 'Column 1';
    const snippet = `| ${header} | Column 2 |\n| --- | --- |\n| Cell 1 | Cell 2 |`;
    return {
      value: `${value.slice(0, start)}${snippet}${value.slice(end)}`,
      selectionStart: start + 2,
      selectionEnd: start + 2 + header.length,
    };
  }

  if (format === 'codeblock') {
    const code = selected || '// Your code here';
    const snippet = `\`\`\`ts\n${code}\n\`\`\``;
    return {
      value: `${value.slice(0, start)}${snippet}${value.slice(end)}`,
      selectionStart: start + 6,
      selectionEnd: start + 6 + code.length,
    };
  }

  const wrappers: Partial<Record<MarkdownFormat, [string, string, string]>> = {
    bold: ['**', '**', 'bold text'],
    italic: ['_', '_', 'italic text'],
    code: ['`', '`', 'code'],
    link: ['[', '](https://)', 'link text'],
  };
  const wrapper = wrappers[format];
  if (!wrapper) return { value, selectionStart: start, selectionEnd: end };
  const [before, after, placeholder] = wrapper;
  const text = selected || placeholder;
  const insertion = `${before}${text}${after}`;
  const selectionStart = start + before.length;
  return {
    value: `${value.slice(0, start)}${insertion}${value.slice(end)}`,
    selectionStart,
    selectionEnd: selectionStart + text.length,
  };
}

export function toggleTodoLine(value: string, lineIndex: number, checked: boolean): string {
  const lines = value.replace(/\r\n?/g, '\n').split('\n');
  if (lineIndex < 0 || lineIndex >= lines.length) return value;
  lines[lineIndex] = lines[lineIndex].replace(/^(\s*[-*+]\s+\[)[ xX](\]\s+)/, `$1${checked ? 'x' : ' '}$2`);
  return lines.join('\n');
}
