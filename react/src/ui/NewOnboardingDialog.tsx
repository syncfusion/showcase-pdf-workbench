import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { today, type NewOnboardingInput, type OnboardingKind } from '../onboarding';

interface NewOnboardingDialogProps {
  defaultSender: string;
  onCreate: (input: NewOnboardingInput) => void;
  onClose: () => void;
}

const MAX_TEXT = 80;

/** Asks for the few details an onboarding starts from. */
export function NewOnboardingDialog({ defaultSender, onCreate, onClose }: NewOnboardingDialogProps) {
  const [kind, setKind] = useState<OnboardingKind>('employee');
  const [person, setPerson] = useState('');
  const [role, setRole] = useState('');
  const [startDate, setStartDate] = useState(today());
  const [sender, setSender] = useState(defaultSender);
  const [tried, setTried] = useState(false);
  const first = useRef<HTMLInputElement>(null);

  useEffect(() => {
    first.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const roleLabel = kind === 'employee' ? 'Job title' : 'Engagement';
  const personLabel = kind === 'employee' ? 'New hire name' : 'Client name';
  const senderLabel = kind === 'employee' ? 'Hiring manager' : 'Account manager';

  const missing = !person.trim() || !role.trim() || !sender.trim();

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    setTried(true);

    if (missing) {
      return;
    }

    onCreate({
      kind,
      person: person.trim().slice(0, MAX_TEXT),
      role: role.trim().slice(0, MAX_TEXT),
      startDate,
      sender: sender.trim().slice(0, MAX_TEXT)
    });
  };

  const invalid = (value: string) => tried && !value.trim();

  return (
    <div className="overlay confirm-overlay" onClick={onClose}>
      <form
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-title"
        onClick={(event) => event.stopPropagation()}
        onSubmit={submit}
        onKeyDown={(event) => {
          // A form without a submit button does not send on Enter by itself.
          if (event.key === 'Enter' && (event.target as HTMLElement).tagName === 'INPUT') {
            submit(event);
          }
        }}
        noValidate
      >
        <h2 id="new-title" className="dialog-title">
          New onboarding
        </h2>

        <div className="segmented segmented-block" role="group" aria-label="Type of onboarding">
          {(['employee', 'client'] as const).map((entry) => (
            <button
              key={entry}
              type="button"
              className={`segment${kind === entry ? ' is-active' : ''}`}
              aria-pressed={kind === entry}
              onClick={() => setKind(entry)}
            >
              {entry === 'employee' ? 'Employee' : 'Client'}
            </button>
          ))}
        </div>

        <label className="field">
          <span className="field-label">{personLabel}</span>
          <input
            ref={first}
            className={`field-input${invalid(person) ? ' is-invalid' : ''}`}
            value={person}
            maxLength={MAX_TEXT}
            aria-invalid={invalid(person)}
            onChange={(event) => setPerson(event.target.value)}
          />
        </label>

        <label className="field">
          <span className="field-label">{roleLabel}</span>
          <input
            className={`field-input${invalid(role) ? ' is-invalid' : ''}`}
            value={role}
            maxLength={MAX_TEXT}
            aria-invalid={invalid(role)}
            onChange={(event) => setRole(event.target.value)}
          />
        </label>

        <div className="field-row">
          <label className="field">
            <span className="field-label">Start date</span>
            <input
              className="field-input"
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
            />
          </label>
          <label className="field">
            <span className="field-label">{senderLabel} (you)</span>
            <input
              className={`field-input${invalid(sender) ? ' is-invalid' : ''}`}
              value={sender}
              maxLength={MAX_TEXT}
              aria-invalid={invalid(sender)}
              onChange={(event) => setSender(event.target.value)}
            />
          </label>
        </div>

        {tried && missing ? (
          <p className="field-error" role="alert">
            Fill in the name, the {roleLabel.toLowerCase()} and your name.
          </p>
        ) : null}

        <div className="dialog-actions">
          <ButtonComponent cssClass="e-outline" content="Cancel" onClick={onClose} />
          <ButtonComponent cssClass="e-primary" content="Create onboarding" onClick={() => submit()} />
        </div>
      </form>
    </div>
  );
}
