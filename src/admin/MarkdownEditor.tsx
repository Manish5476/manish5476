import { useRef, useState } from 'react';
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
  const [mode, setMode] = useState<'write' | 'split' | 'preview'>(() =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 620px)').matches ? 'write' : 'split',
  );
  const textarea = useRef<HTMLTextAreaElement>(null);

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
          placeholder={placeholder}
          spellCheck
        />
        <span className="markdown-word-count">{value.trim() ? value.trim().split(/\s+/).length : 0} words · Markdown supported</span>
      </div>
      <div className="markdown-preview-panel" role="region" aria-label={`${label} rendered preview`}>
        {value.trim()
          ? <div className="markdown-body"><ReactMarkdown rehypePlugins={[rehypeSanitize]}>{value}</ReactMarkdown></div>
          : <p className="markdown-preview-empty">Start writing to preview your case study.</p>}
      </div>
    </div>
  </section>;
}
