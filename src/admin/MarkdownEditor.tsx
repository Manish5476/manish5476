import { useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import { MarkdownViewer } from '../components/MarkdownViewer';
import { smartNotionConvertWithFallback } from '../lib/notionParser';
import { formatMarkdownSelection, toggleTodoLine, type MarkdownFormat } from './markdown';

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  description?: string;
  placeholder?: string;
  rows?: number;
  outline?: string;
};

const snippetToolbar: Array<{
  badge: string;
  label: string;
  format: MarkdownFormat;
  tone?: 'callout' | 'math';
}> = [
  { badge: 'H1', label: 'H1', format: 'h1' },
  { badge: 'H2', label: 'H2', format: 'h2' },
  { badge: '•', label: 'Bullet', format: 'bullets' },
  { badge: '☑', label: 'To-Do', format: 'todo' },
  { badge: '💡', label: 'Callout', format: 'callout', tone: 'callout' },
  { badge: '▶', label: 'Toggle', format: 'toggle' },
  { badge: '$$', label: 'Math', format: 'math', tone: 'math' },
  { badge: '⊞', label: 'Table', format: 'table' },
  { badge: '</>', label: 'Code', format: 'codeblock' },
  { badge: '❞', label: 'Quote', format: 'quote' },
];

export function MarkdownEditor({ label, value, onChange, description, placeholder, rows = 9, outline }: Props) {
  const [mode, setMode] = useState<'write' | 'split' | 'preview'>('write');
  const [smartPaste, setSmartPaste] = useState(true);
  const [pasteNotice, setPasteNotice] = useState('');
  const [spellcheck, setSpellcheck] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const wordCount = value.trim() ? value.trim().split(/\s+/).length : 0;

  function insertSnippet(format: MarkdownFormat) {
    const input = textareaRef.current;
    if (!input) return;
    const edit = formatMarkdownSelection(value, input.selectionStart, input.selectionEnd, format);
    onChange(edit.value);
    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(edit.selectionStart, edit.selectionEnd);
    });
  }

  function handleSmartPaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    if (!smartPaste) return;
    const html = event.clipboardData.getData('text/html');
    const plain = event.clipboardData.getData('text/plain');
    if (!html.trim()) return;

    const { markdown, usedHtml } = smartNotionConvertWithFallback(html, plain);
    if (!usedHtml) return;

    event.preventDefault();
    const input = event.currentTarget;
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const nextValue = `${value.slice(0, start)}${markdown}${value.slice(end)}`;
    onChange(nextValue);
    setPasteNotice('Smart Notion paste converted rich text');
    window.setTimeout(() => setPasteNotice(''), 2200);
    requestAnimationFrame(() => {
      input.focus();
      const caret = start + markdown.length;
      input.setSelectionRange(caret, caret);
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
    insertSnippet(format);
  }

  return (
    <section className="markdown-editor" aria-label={`${label} editor`}>
      <div className="markdown-editor-heading">
        <div>
          <strong>{label}</strong>
          {description && <span>{description}</span>}
        </div>
        <div className="markdown-view-tabs" role="group" aria-label={`${label} editor layout`}>
          {(['write', 'split', 'preview'] as const).map((view) => (
            <button
              type="button"
              key={view}
              className={mode === view ? 'is-active' : ''}
              aria-pressed={mode === view}
              onClick={() => setMode(view)}
            >
              {view === 'write' ? 'Write' : view === 'split' ? 'Split' : 'Preview'}
            </button>
          ))}
        </div>
      </div>

      <div className="markdown-toolbar" role="toolbar" aria-label={`${label} formatting`}>
        <div className="markdown-snippet-group">
          {snippetToolbar.map(({ badge, label: action, format, tone }) => (
            <button
              type="button"
              key={format}
              className={tone ? `is-tone-${tone}` : undefined}
              aria-label={`Insert ${action}`}
              title={`Insert ${action}`}
              disabled={mode === 'preview'}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => insertSnippet(format)}
            >
              <span aria-hidden="true">{badge}</span>
              <span>{action}</span>
            </button>
          ))}
        </div>
        <div className="markdown-toolbar-controls">
          {outline && (
            <button
              type="button"
              className="markdown-outline-button"
              disabled={mode === 'preview'}
              onClick={() => {
                if (!value.trim() || window.confirm('Replace the current notes with the project outline?')) {
                  onChange(outline);
                }
              }}
            >
              Outline
            </button>
          )}
          <button
            type="button"
            className={`markdown-paste-toggle${smartPaste ? ' is-smart' : ''}`}
            aria-pressed={smartPaste}
            title="Toggle Smart Notion rich-text HTML conversion on paste"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => setSmartPaste((enabled) => !enabled)}
          >
            <span className="markdown-paste-label">Paste:</span>
            <span>{smartPaste ? '✨ Smart Notion' : 'Raw Text'}</span>
          </button>
          <button
            type="button"
            className="markdown-spellcheck-button"
            aria-pressed={spellcheck}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => setSpellcheck((enabled) => !enabled)}
          >
            Spell {spellcheck ? 'on' : 'off'}
          </button>
        </div>
      </div>

      <div className={`markdown-editor-panels is-${mode}`}>
        <div className="markdown-write-panel">
          <label className="sr-only" htmlFor={`markdown-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>
            {label} Markdown source
          </label>
          <textarea
            id={`markdown-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
            ref={textareaRef}
            className="font-mono"
            rows={rows}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onPaste={handleSmartPaste}
            onKeyDown={handleEditorKeyDown}
            placeholder={placeholder}
            spellCheck={spellcheck}
          />
          <div className="markdown-editor-footer">
            <span className="markdown-word-count">
              {wordCount} words · {value.length} chars · md
              {pasteNotice && <em className="markdown-paste-notice"> · {pasteNotice}</em>}
            </span>
            <span className="markdown-editor-shortcuts">Ctrl/⌘ + B, I, K · Tab indents</span>
          </div>
        </div>
        <div className="markdown-preview-panel" role="region" aria-label={`${label} rendered preview`}>
          {value.trim() ? (
            <MarkdownViewer
              content={value}
              onToggleTodo={(lineIndex, checked) => onChange(toggleTodoLine(value, lineIndex, checked))}
            />
          ) : (
            <p className="markdown-preview-empty">Start writing to see your {label.toLowerCase()} preview.</p>
          )}
        </div>
      </div>
    </section>
  );
}
