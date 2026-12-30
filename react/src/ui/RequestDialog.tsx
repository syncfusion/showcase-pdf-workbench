import { useEffect, useState } from 'react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import type { Onboarding } from '../onboarding';
import { initialsOf } from './Dashboard';

interface RequestDialogProps {
  fileName: string;
  onboardings: Onboarding[];
  busy: boolean;
  onChoose: (onboardingId: string) => void;
  onNew: () => void;
  onClose: () => void;
}

/**
 * Asks whose onboarding the open PDF belongs to. The document is added to
 * that packet and opened for preparing, so the same Prepare, Send and Sign
 * steps apply as for a document that started in the packet.
 */
export function RequestDialog({ fileName, onboardings, busy, onChoose, onNew, onClose }: RequestDialogProps) {
  const [picked, setPicked] = useState<string>(onboardings[0]?.id ?? '');

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  return (
    <div className="overlay confirm-overlay" onClick={onClose}>
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="request-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="request-title" className="dialog-title">
          Send for signature
        </h2>
        <p className="dialog-text">
          Add <strong>{fileName}</strong> to an onboarding, then place the fields each person fills in.
        </p>

        {onboardings.length === 0 ? (
          <p className="dialog-text">There are no onboardings yet. Create one for the person who will sign.</p>
        ) : (
          <ul className="pick-list" role="radiogroup" aria-label="Onboarding">
            {onboardings.map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={picked === entry.id}
                  className={`pick${picked === entry.id ? ' is-active' : ''}`}
                  onClick={() => setPicked(entry.id)}
                >
                  <span className="avatar avatar-sm" aria-hidden="true">
                    {initialsOf(entry.person)}
                  </span>
                  <span className="pick-text">
                    <span className="pick-name">{entry.person}</span>
                    <span className="pick-sub">
                      {entry.role} · {entry.kind === 'employee' ? 'Employee' : 'Client'} · {entry.documents.length}{' '}
                      {entry.documents.length === 1 ? 'document' : 'documents'}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="dialog-actions dialog-actions-split">
          <ButtonComponent cssClass="e-flat" iconCss="e-icons e-plus" content="New onboarding" onClick={onNew} disabled={busy} />
          <span className="dialog-actions-gap" />
          <ButtonComponent cssClass="e-outline" content="Cancel" onClick={onClose} />
          <ButtonComponent
            cssClass="e-primary"
            content="Continue"
            disabled={!picked || busy}
            onClick={() => onChoose(picked)}
          />
        </div>
      </div>
    </div>
  );
}
