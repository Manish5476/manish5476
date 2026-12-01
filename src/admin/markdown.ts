export type MarkdownFormat = 'heading' | 'bold' | 'italic' | 'quote' | 'bullets' | 'numbered' | 'code' | 'link';

export type MarkdownEdit = {
  value: string;
  selectionStart: number;
  selectionEnd: number;
};

export function formatMarkdownSelection(
  value: string,
  start: number,
  end: number,
  format: MarkdownFormat,
): MarkdownEdit {
  const selected = value.slice(start, end);
  if (format === 'heading' || format === 'quote' || format === 'bullets' || format === 'numbered') {
    const lineStart = value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
    const lineEnd = value.indexOf('\n', end);
    const endOfSelection = lineEnd === -1 ? value.length : lineEnd;
    const block = value.slice(lineStart, endOfSelection);
    const marker = format === 'heading' ? '## ' : format === 'quote' ? '> ' : format === 'bullets' ? '- ' : '1. ';
    const replacement = block.split('\n').map((line) => `${marker}${line}`).join('\n');
    return {
      value: `${value.slice(0, lineStart)}${replacement}${value.slice(endOfSelection)}`,
      selectionStart: lineStart,
      selectionEnd: lineStart + replacement.length,
    };
  }

  const wrappers: Record<Exclude<MarkdownFormat, 'heading' | 'quote' | 'bullets' | 'numbered'>, [string, string, string]> = {
    bold: ['**', '**', 'bold text'],
    italic: ['_', '_', 'italic text'],
    code: ['`', '`', 'code'],
    link: ['[', '](https://)', 'link text'],
  };
  const [before, after, placeholder] = wrappers[format];
  const text = selected || placeholder;
  const insertion = `${before}${text}${after}`;
  const selectionStart = start + before.length;
  return {
    value: `${value.slice(0, start)}${insertion}${value.slice(end)}`,
    selectionStart,
    selectionEnd: selectionStart + text.length,
  };
}
