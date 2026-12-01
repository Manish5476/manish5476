import { describe, expect, it } from 'vitest';
import { formatMarkdownSelection } from '../../src/admin/markdown';

describe('formatMarkdownSelection', () => {
  it('wraps selected text and selects the formatted content', () => {
    const result = formatMarkdownSelection('Build with React', 11, 16, 'bold');
    expect(result.value).toBe('Build with **React**');
    expect(result.value.slice(result.selectionStart, result.selectionEnd)).toBe('React');
  });

  it('adds Markdown list markers to every selected line', () => {
    const result = formatMarkdownSelection('First\nSecond', 0, 12, 'bullets');
    expect(result.value).toBe('- First\n- Second');
  });

  it('inserts a usable link when there is no selection', () => {
    const result = formatMarkdownSelection('', 0, 0, 'link');
    expect(result.value).toBe('[link text](https://)');
  });
});
