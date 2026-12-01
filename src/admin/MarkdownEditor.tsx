import { useRef, useState, type KeyboardEvent } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeSanitize from 'rehype-sanitize';
import { formatMarkdownSelection, type MarkdownFormat } from './markdown';

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  description?: string;
  placeholder?: string;
  rows?: number;
  outline?: string;
};

const toolbar: Array<{ label: string; format: MarkdownFormat }> = [
  { label: 'Heading', format: 'heading' },
  { label: 'Bold', format: 'bold' },
  { label: 'Italic', format: 'italic' },
  { label: 'Quote', format: 'quote' },
  { label: 'Bullets', format: 'bullets' },
  { label: 'Numbered list', format: 'numbered' },
  { label: 'Code', format: 'code' },
  { label: 'Link', format: 'link' },
];

export function MarkdownEditor({ label, value, onChange, description, placeholder, rows = 9, outline }: Props) {
  const [mode, setMode] = useState<'write' | 'split' | 'preview'>('write');
  const [spellcheck, setSpellcheck] = useState(false);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const wordCount = value.trim() ? value.trim().split(/\s+/).length : 0;

  function applyFormat(format: MarkdownFormat) {
    const input = textarea.current;
    if (!input) return;
    const edit = formatMarkdownSelection(value, input.selectionStart, input.selectionEnd, format);
    onChange(edit.value);
    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(edit.selectionStart, edit.selectionEnd);
    });
  }

  function handleEditorKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Tab' && !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      const input = event.currentTarget;
      const start = input.selectionStart;
      const end = input.selectionEnd;
      if (event.shiftKey) {
        const lineStart = value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
        const indentation = value.slice(lineStart, start).match(/^\s*/)?.[0] ?? '';
        const removeCount = Math.min(2, indentation.length);
        if (!removeCount) return;
        onChange(`${value.slice(0, lineStart)}${value.slice(lineStart + removeCount)}`);
        requestAnimationFrame(() => {
          input.focus();
          input.setSelectionRange(Math.max(lineStart, start - removeCount), Math.max(lineStart, end - removeCount));
        });
      } else if (start === end) {
        onChange(`${value.slice(0, start)}  ${value.slice(end)}`);
        requestAnimationFrame(() => {
          input.focus();
          input.setSelectionRange(start + 2, start + 2);
        });
      } else {
        const lineStart = value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
        const nextLine = value.indexOf('\n', end);
        const lineEnd = nextLine === -1 ? value.length : nextLine;
        const block = value.slice(lineStart, lineEnd);
        const indented = block.split('\n').map((line) => `  ${line}`).join('\n');
        onChange(`${value.slice(0, lineStart)}${indented}${value.slice(lineEnd)}`);
        requestAnimationFrame(() => {
          input.focus();
          input.setSelectionRange(lineStart, lineStart + indented.length);
        });
      }
      return;
    }

    if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
    const shortcuts: Record<string, MarkdownFormat> = { b: 'bold', i: 'italic', k: 'link' };
    const format = shortcuts[event.key.toLowerCase()];
    if (!format) return;
    event.preventDefault();
    applyFormat(format);
  }

  return <section className="markdown-editor" aria-label={`${label} editor`}>
    <div className="markdown-editor-heading">
      <div><strong>{label}</strong>{description && <span>{description}</span>}</div>
      <div className="markdown-view-tabs" role="group" aria-label={`${label} editor layout`}>
        {(['write', 'split', 'preview'] as const).map((view) => <button
          type="button"
          key={view}
          className={mode === view ? 'is-active' : ''}
          aria-pressed={mode === view}
          onClick={() => setMode(view)}
        >{view === 'write' ? 'Write' : view === 'split' ? 'Split' : 'Preview'}</button>)}
      </div>
    </div>
    <div className="markdown-toolbar" role="toolbar" aria-label={`${label} formatting`}>
      {toolbar.map(({ label: action, format }) => <button
        type="button"
        key={format}
        aria-label={`Insert ${action.toLowerCase()}`}
        title={action}
        disabled={mode === 'preview'}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => applyFormat(format)}
      >{action}</button>)}
      {outline && <button type="button" className="markdown-outline-button" onClick={() => {
        if (!value.trim() || window.confirm('Replace the current notes with the project outline?')) onChange(outline);
      }}>Insert outline</button>}
      <button
        type="button"
        className="markdown-spellcheck-button"
        aria-pressed={spellcheck}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setSpellcheck((enabled) => !enabled)}
      >Spell check {spellcheck ? 'on' : 'off'}</button>
    </div>
    <div className={`markdown-editor-panels is-${mode}`}>
      <div className="markdown-write-panel">
        <label className="sr-only" htmlFor={`markdown-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>{label} Markdown source</label>
        <textarea
          id={`markdown-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
          ref={textarea}
          rows={rows}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={handleEditorKeyDown}
          placeholder={placeholder}
          spellCheck={spellcheck}
        />
        <div className="markdown-editor-footer">
          <span className="markdown-word-count">{wordCount} words · {value.length} characters · {wordCount ? `${Math.max(1, Math.ceil(wordCount / 200))} min read` : 'Markdown supported'}</span>
          <span className="markdown-editor-shortcuts">Ctrl/⌘ + B, I, K to format</span>
        </div>
      </div>
      <div className="markdown-preview-panel" role="region" aria-label={`${label} rendered preview`}>
        {value.trim()
          ? <div className="markdown-body"><ReactMarkdown rehypePlugins={[rehypeSanitize]}>{value}</ReactMarkdown></div>
          : <p className="markdown-preview-empty">Start writing to see your {label.toLowerCase()} preview.</p>}
      </div>
    </div>
  </section>;
}
