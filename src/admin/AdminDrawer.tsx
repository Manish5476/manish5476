import { useEffect, useRef, type ReactNode } from 'react';

type AdminDrawerProps = {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
};

export function AdminDrawer({ open, title, description, onClose, children, wide = false }: AdminDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return <dialog
    ref={dialogRef}
    className={`admin-drawer${wide ? ' admin-drawer-wide' : ''}`}
    aria-labelledby="admin-drawer-title"
    onClose={onClose}
    onClick={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}
  >
    <div className="admin-drawer-panel">
      <header className="admin-drawer-header">
        <div>
          <p className="eyebrow">EDIT CONTENT</p>
          <h2 id="admin-drawer-title">{title}</h2>
          {description && <p>{description}</p>}
        </div>
        <button className="visibility-control" type="button" onClick={onClose} aria-label="Close editor">Close</button>
      </header>
      <div className="admin-drawer-body">{children}</div>
    </div>
  </dialog>;
}
