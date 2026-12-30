import { useEffect, useRef } from 'react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';

interface ConfirmDialogProps {
  title: string;
  message: string;
  confirmLabel: string;
  /** Text of the safe button. Defaults to "Cancel". */
  cancelLabel?: string;
  /** Syncfusion button class of the confirming button. */
  confirmCss?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * A small modal question. Used before an edited document is replaced, so
 * unsaved changes are never dropped without the user agreeing to it.
 */
export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  confirmCss = 'e-danger',
  onConfirm,
  onCancel
}: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // The safe choice gets the focus first.
    cancelRef.current?.querySelector('button')?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCancel();
      }
    };

    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onCancel]);

  return (
    <div className="overlay confirm-overlay" onClick={onCancel}>
      <div
        className="confirm"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="confirm-title" className="confirm-title">
          {title}
        </h2>
        <p id="confirm-message" className="confirm-message">
          {message}
        </p>
        <div className="confirm-actions">
          <div ref={cancelRef}>
            <ButtonComponent cssClass="e-outline" content={cancelLabel} onClick={onCancel} />
          </div>
          <ButtonComponent cssClass={confirmCss} content={confirmLabel} onClick={onConfirm} />
        </div>
      </div>
    </div>
  );
}
