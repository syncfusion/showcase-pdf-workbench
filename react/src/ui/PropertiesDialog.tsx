import { useEffect, useRef, type ReactNode } from 'react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import type { ClearResult, DocProperties } from '../sanitize';

/**
 * What the dialog shows. One dialog, four views (SPEC FR-METADATA):
 *
 * - `info`: the properties the open document carries today. Changes nothing.
 * - `busy`: shown while the clean copy is built; the library works
 *   synchronously, so this is drawn first and the work starts after it.
 * - `result`: the outcome of the clean copy, shown before anything is saved.
 * - `error`: the clean copy could not be made.
 *
 * The result view lists property names only, never their values.
 */
export type PropertiesDialogState =
  | { kind: 'info'; properties: DocProperties }
  | { kind: 'busy' }
  | { kind: 'result'; result: Pick<ClearResult, 'cleared' | 'notCleared'>; signed?: boolean }
  | { kind: 'error'; reason: string };

interface PropertiesDialogProps {
  state: PropertiesDialogState;
  /** Save, "Export anyway" or "Export without clearing", depending on the view. */
  onConfirm: () => void;
  onClose: () => void;
}

const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });

function text(value: string): string {
  return value.trim() === '' ? '—' : value;
}

function date(value: Date | null): string {
  return value && !Number.isNaN(value.getTime()) ? dateFormat.format(value) : '—';
}

function rowsOf(p: DocProperties): Array<[string, string]> {
  return [
    ['Title', text(p.title)],
    ['Author', text(p.author)],
    ['Subject', text(p.subject)],
    ['Keywords', text(p.keywords)],
    ['Creator', text(p.creator)],
    ['Producer', text(p.producer)],
    ['Language', text(p.language)],
    ['Created', date(p.creationDate)],
    ['Modified', date(p.modificationDate)],
    ['Custom properties', String(p.customProperties)],
    ['XMP metadata', p.xmp ? 'present' : 'none'],
    ['Attachments', String(p.attachments)]
  ];
}

const MARKUP_NOTE = 'Comments and markup stay in the file. Their authors and text are page content.';

/** The "Document properties" dialog. See SPEC FR-METADATA AC1, AC3 and AC4. */
export function PropertiesDialog({ state, onConfirm, onClose }: PropertiesDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const busy = state.kind === 'busy';

  useEffect(() => {
    // The safe choice gets the focus first: Close, or Cancel. Without a button
    // (the busy view) the dialog itself takes it, so the keys do not act on the
    // page behind. `preventScroll` keeps a long list on its first row on phones.
    (actionsRef.current?.querySelector('button') ?? dialogRef.current)?.focus({ preventScroll: true });

    if (busy) {
      return undefined;
    }

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [busy, state.kind, onClose]);

  let title: string;
  let body: ReactNode;
  let actions: ReactNode;

  switch (state.kind) {
    case 'info':
      title = 'Document properties';
      body = (
        <>
          <p className="props-lead">What this file carries besides its pages. "Export clean copy" can remove these.</p>
          <dl className="props-list">
            {rowsOf(state.properties).map(([label, value]) => (
              <div className="props-row" key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <p className="props-note">{MARKUP_NOTE}</p>
        </>
      );
      actions = <ButtonComponent cssClass="e-outline" content="Close" onClick={onClose} />;
      break;

    case 'busy':
      title = 'Cleaning…';
      body = (
        <p className="props-lead" role="status">
          Making the clean copy on your device. Large files can take a few seconds.
        </p>
      );
      actions = null;
      break;

    case 'result': {
      const { cleared, notCleared } = state.result;
      const partial = notCleared.length > 0;
      title = partial
        ? 'Some properties were not removed'
        : cleared.length > 0
          ? 'Properties removed'
          : 'Nothing to remove';
      body = (
        <>
          {cleared.length > 0 && (
            <p className="props-result">
              <strong>Cleared:</strong> {cleared.join(', ')}
            </p>
          )}
          {partial && (
            <p className="props-result props-result-warn">
              <strong>Not cleared:</strong> {notCleared.join(', ')}
            </p>
          )}
          {cleared.length === 0 && !partial && (
            <p className="props-result">This file has no document properties to remove.</p>
          )}
          {state.signed && (
            <p className="props-result props-result-warn">Clearing properties will invalidate digital signatures.</p>
          )}
          <p className="props-note">{MARKUP_NOTE}</p>
        </>
      );
      actions = (
        <>
          <ButtonComponent cssClass="e-outline" content="Cancel" onClick={onClose} />
          {partial ? (
            <ButtonComponent cssClass="e-danger" content="Export anyway" onClick={onConfirm} />
          ) : (
            <ButtonComponent isPrimary content="Save" onClick={onConfirm} />
          )}
        </>
      );
      break;
    }

    case 'error':
      title = 'Could not clear document properties';
      body = (
        <p className="props-result props-result-warn" role="alert">
          Could not clear document properties: {state.reason}
        </p>
      );
      actions = (
        <>
          <ButtonComponent cssClass="e-outline" content="Cancel" onClick={onClose} />
          <ButtonComponent cssClass="e-danger" content="Export without clearing" onClick={onConfirm} />
        </>
      );
      break;
  }

  return (
    <div className="overlay confirm-overlay" onClick={busy ? undefined : onClose}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="confirm props"
        role="dialog"
        aria-modal="true"
        aria-labelledby="props-title"
        aria-busy={busy}
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="props-title" className="confirm-title">
          {title}
        </h2>
        {body}
        {actions && (
          <div className="confirm-actions" ref={actionsRef}>
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}
