import { describe, expect, it } from 'vitest';
import { formatMarkdownSelection, toggleTodoLine } from '../../src/admin/markdown';
import { smartNotionConvertWithFallback } from '../../src/lib/notionParser';

describe('formatMarkdownSelection', () => {
  it('wraps selected text and selects the formatted content', () => {
    const result = formatMarkdownSelection('Build with React', 11, 16, 'bold');
    expect(result.value).toBe('Build with **React**');
    expect(result.value.slice(result.selectionStart, result.selectionEnd)).toBe('React');
  });

  it('adds Markdown list markers and todo checkboxes to every selected line', () => {
    expect(formatMarkdownSelection('First\nSecond', 0, 12, 'bullets').value).toBe('- First\n- Second');
    expect(formatMarkdownSelection('Task A\nTask B', 0, 13, 'todo').value).toBe('- [ ] Task A\n- [ ] Task B');
    expect(formatMarkdownSelection('Title', 0, 5, 'h1').value).toBe('# Title');
  });

  it('inserts callout, toggle, math, table, and codeblock snippets', () => {
    expect(formatMarkdownSelection('Check this', 0, 10, 'callout').value).toBe('> 💡 **Tip**: Check this');
    expect(formatMarkdownSelection('Section', 0, 7, 'toggle').value).toBe('▶ Section\n  Details inside this toggle...');
    expect(formatMarkdownSelection('a^2 + b^2 = c^2', 0, 15, 'math').value).toBe('$$\na^2 + b^2 = c^2\n$$');
    expect(formatMarkdownSelection('Name', 0, 4, 'table').value).toContain('| Name | Column 2 |');
    expect(formatMarkdownSelection('const x = 1;', 0, 12, 'codeblock').value).toBe('```ts\nconst x = 1;\n```');
  });

  it('toggles todo checkbox state on a specific line', () => {
    const doc = '- [ ] First task\n- [x] Done task';
    expect(toggleTodoLine(doc, 0, true)).toBe('- [x] First task\n- [x] Done task');
    expect(toggleTodoLine(doc, 1, false)).toBe('- [ ] First task\n- [ ] Done task');
  });

  it('inserts a usable link when there is no selection', () => {
    const result = formatMarkdownSelection('', 0, 0, 'link');
    expect(result.value).toBe('[link text](https://)');
  });
});

describe('smartNotionConvertWithFallback', () => {
  it('falls back cleanly to normalized plain text when DOMParser is unavailable or HTML is empty', () => {
    const result = smartNotionConvertWithFallback('', 'Line 1\r\nLine 2');
    expect(result).toEqual({ markdown: 'Line 1\nLine 2', usedHtml: false });
  });
});
