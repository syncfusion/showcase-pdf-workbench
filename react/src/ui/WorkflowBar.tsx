import type { CSSProperties } from 'react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import type { Recipient } from '../onboarding';
import { FIELD_KINDS, type FieldKind } from '../signing';

/*
 * The bars above the viewer while a document of an onboarding is open:
 * Prepare (place fields and send), Sign (one recipient's turn) and the signed
 * copy. They only drive features the viewer already has; the editing itself
 * stays in the viewer.
 */

const who = (color: string): CSSProperties => ({ '--who': color }) as CSSProperties;

const KIND_ICON: Record<FieldKind, string> = {
  sig: 'e-icons e-signature',
  ini: 'e-icons e-edit',
  dat: 'e-icons e-month',
  txt: 'e-icons e-text-form',
  chk: 'e-icons e-check-box'
};

/* -------------------------------------------------------------- prepare */

interface PrepareBarProps {
  backLabel: string;
  docName: string;
  recipients: Recipient[];
  activeId: string;
  onActive: (id: string) => void;
  fieldsByRecipient: Record<string, number>;
  unassigned: number;
  onAdd: (kind: FieldKind) => void;
  /** The kind waiting for a click on the page, if any. */
  placing: FieldKind | null;
  /** Set when the document is a template, so its suggested fields can be placed. */
  onSuggest?: () => void;
  /** The field that is selected on the page, if any. */
  selected: { name: string; ownerId: string | null } | null;
  onAssignSelected: (recipientId: string) => void;
  onDeleteSelected: () => void;
  saveText: string;
  onSend: () => void;
  onBack: () => void;
}

export function PrepareBar({
  backLabel,
  docName,
  recipients,
  activeId,
  onActive,
  fieldsByRecipient,
  unassigned,
  onAdd,
  placing,
  onSuggest,
  selected,
  onAssignSelected,
  onDeleteSelected,
  saveText,
  onSend,
  onBack
}: PrepareBarProps) {
  const active = recipients.find((entry) => entry.id === activeId) ?? recipients[0];

  return (
    <section className="wbar" aria-label="Prepare the document">
      <div className="wbar-row">
        <ButtonComponent cssClass="e-flat" iconCss="e-icons e-chevron-left" content={backLabel} onClick={onBack} />
        <span className="wbar-title" title={docName}>
          Prepare · {docName}
        </span>
        <span className="wbar-save" role="status">
          {saveText}
        </span>
        <ButtonComponent cssClass="e-primary" iconCss="e-icons e-send" content="Send for signature" onClick={onSend} />
      </div>

      <div className="wbar-row wbar-wrap">
        <span className="wbar-label">Assign new fields to</span>
        <div className="chips" role="radiogroup" aria-label="Recipient for new fields">
          {recipients.map((recipient) => (
            <button
              key={recipient.id}
              type="button"
              role="radio"
              aria-checked={recipient.id === active.id}
              className={`who-chip${recipient.id === active.id ? ' is-active' : ''}`}
              style={who(recipient.color)}
              onClick={() => onActive(recipient.id)}
            >
              <span className="dot" aria-hidden="true" />
              {recipient.name}
              <span className="who-count">{fieldsByRecipient[recipient.id] ?? 0}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="wbar-row wbar-wrap">
        <span className="wbar-label">Add a field</span>
        <div className="palette" role="group" aria-label="Field types">
          {FIELD_KINDS.map((entry) => (
            <ButtonComponent
              key={entry.kind}
              cssClass={`e-outline palette-btn${placing === entry.kind ? ' is-armed' : ''}`}
              iconCss={KIND_ICON[entry.kind]}
              content={entry.label}
              style={who(active.color)}
              aria-pressed={placing === entry.kind}
              onClick={() => onAdd(entry.kind)}
            />
          ))}
        </div>
        {onSuggest ? (
          <ButtonComponent cssClass="e-flat" iconCss="e-icons e-magic-wand" content="Place suggested fields" onClick={onSuggest} />
        ) : null}
      </div>

      <div className="wbar-row wbar-wrap wbar-selected">
        {selected ? (
          <>
            <span className="wbar-label">Selected field</span>
            <label className="assign">
              <span className="visually-hidden">Assign the selected field to</span>
              <select
                className="field-input"
                value={selected.ownerId ?? ''}
                onChange={(event) => onAssignSelected(event.target.value)}
              >
                {selected.ownerId === null ? (
                  <option value="" disabled>
                    Not assigned
                  </option>
                ) : null}
                {recipients.map((recipient) => (
                  <option key={recipient.id} value={recipient.id}>
                    {recipient.name}
                  </option>
                ))}
              </select>
            </label>
            <ButtonComponent cssClass="e-flat" iconCss="e-icons e-trash" content="Delete field" onClick={onDeleteSelected} />
          </>
        ) : placing ? (
          <p className="wbar-hint wbar-hint-armed" role="status">
            Click on the page where the {FIELD_KINDS.find((entry) => entry.kind === placing)?.label ?? ''} field for{' '}
            {active.name} should go. Press Esc to cancel.
          </p>
        ) : (
          <p className="wbar-hint">
            Choose a field type, then click on the page to place it. Click a field to move, resize, reassign or delete it. Fields are filled in later, when each person takes their turn to sign.
            {unassigned > 0
              ? ` ${unassigned} ${unassigned === 1 ? 'field has' : 'fields have'} no person yet; select ${unassigned === 1 ? 'it' : 'each'} and choose who fills it in.`
              : ''}
          </p>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ sign */

interface SigningBarProps {
  backLabel: string;
  docName: string;
  recipient: Recipient;
  done: number;
  total: number;
  onNext: () => void;
  onFinish: () => void;
  onBack: () => void;
  /** Shown when Finish was pressed with required fields left. */
  message: string;
}

export function SigningBar({ backLabel, docName, recipient, done, total, onNext, onFinish, onBack, message }: SigningBarProps) {
  const left = total - done;

  return (
    <section className="wbar" aria-label="Sign the document" style={who(recipient.color)}>
      <div className="wbar-row wbar-wrap">
        <ButtonComponent cssClass="e-flat" iconCss="e-icons e-chevron-left" content={backLabel} onClick={onBack} />
        <span className="wbar-title" title={docName}>
          <span className="dot" aria-hidden="true" /> Signing as {recipient.name} · {docName}
        </span>
        <span className="wbar-progress" role="status">
          {total === 0 ? 'Nothing to fill in' : left === 0 ? 'All required fields done' : `${done} of ${total} required fields done`}
        </span>
        <ButtonComponent cssClass="e-outline" iconCss="e-icons e-arrow-right" content="Next required field" disabled={left === 0} onClick={onNext} />
        <ButtonComponent cssClass="e-primary" iconCss="e-icons e-check" content="Finish signing" onClick={onFinish} />
      </div>
      <p className={`wbar-hint${message ? ' is-error' : ''}`} role={message ? 'alert' : undefined}>
        {message ||
          'Only your own fields are shown. Click a signature or initials field to sign it. Click a date field to pick the date; an empty one gets the date of the day you finish.'}
      </p>
    </section>
  );
}

/* ----------------------------------------------------------- signed copy */

interface FinalBarProps {
  backLabel: string;
  docName: string;
  signedText: string;
  onDownload: () => void;
  onShareSafe: () => void;
  onCompare: () => void;
  onBack: () => void;
}

export function FinalBar({ backLabel, docName, signedText, onDownload, onShareSafe, onCompare, onBack }: FinalBarProps) {
  return (
    <section className="wbar" aria-label="Signed copy">
      <div className="wbar-row wbar-wrap">
        <ButtonComponent cssClass="e-flat" iconCss="e-icons e-chevron-left" content={backLabel} onClick={onBack} />
        <span className="wbar-title" title={docName}>
          Signed copy · {docName}
        </span>
        <span className="wbar-save">{signedText}</span>
        <ButtonComponent cssClass="e-outline" iconCss="e-icons e-building-block" content="Compare with original" onClick={onCompare} />
        <ButtonComponent cssClass="e-outline" iconCss="e-icons e-eye-slash" content="Share-safe copy" onClick={onShareSafe} />
        <ButtonComponent cssClass="e-primary" iconCss="e-icons e-download" content="Download" onClick={onDownload} />
      </div>
    </section>
  );
}
