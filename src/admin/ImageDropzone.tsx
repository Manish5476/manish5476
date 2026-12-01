import { useRef, useState, type ClipboardEvent, type DragEvent } from 'react';

type ImageDropzoneProps = {
  label: string;
  disabled?: boolean;
  onFile: (file: File) => void;
};

const ACCEPTED_IMAGE_TYPES = 'image/jpeg,image/png,image/webp';

export function ImageDropzone({ label, disabled = false, onFile }: ImageDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function receiveFile(file?: File) {
    if (!disabled && file) onFile(file);
  }

  function handlePaste(event: ClipboardEvent<HTMLDivElement>) {
    const clipboardImage = Array.from(event.clipboardData.files).find((file) => file.type.startsWith('image/'))
      ?? Array.from(event.clipboardData.items)
        .find((item) => item.kind === 'file' && item.type.startsWith('image/'))
        ?.getAsFile();
    if (!clipboardImage) return;
    event.preventDefault();
    receiveFile(clipboardImage);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!disabled) {
      event.dataTransfer.dropEffect = 'copy';
      setDragging(true);
    }
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    const nextTarget = event.relatedTarget;
    if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
      setDragging(false);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    receiveFile(event.dataTransfer.files[0]);
  }

  return (
    <div
      className={`image-dropzone${dragging ? ' is-dragging' : ''}${disabled ? ' is-disabled' : ''}`}
      tabIndex={disabled ? -1 : 0}
      role="group"
      aria-label="Image upload area. Drop an image here, or focus this area and paste an image from the clipboard."
      aria-disabled={disabled}
      onPaste={handlePaste}
      onDragEnter={handleDragOver}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <input
        ref={inputRef}
        className="image-dropzone-input"
        type="file"
        accept={ACCEPTED_IMAGE_TYPES}
        tabIndex={-1}
        aria-hidden="true"
        disabled={disabled}
        onChange={(event) => {
          receiveFile(event.currentTarget.files?.[0]);
          event.currentTarget.value = '';
        }}
      />
      <div className="image-dropzone-copy">
        <strong>Drop an image or focus here and paste</strong>
        <span>JPG, PNG, or WebP · Focus here, then press Ctrl/Cmd + V</span>
      </div>
      <button
        className="button button-quiet image-dropzone-button"
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
      >
        {label}
      </button>
    </div>
  );
}
