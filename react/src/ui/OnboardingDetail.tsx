import { useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { ListViewComponent, type SelectEventArgs } from '@syncfusion/ej2-react-lists';
import {
  documentStatusLabel,
  formatDateTime,
  formatDay,
  onboardingStatus,
  pendingSigners,
  recipientName,
  signatureProgress,
  type Onboarding,
  type OnboardingDoc
} from '../onboarding';
import { MAX_RECIPIENTS } from '../signing';
import { templatesFor, type TemplateInfo } from '../templates';
import { StatusChip, initialsOf } from './Dashboard';
import { SignatureProgress } from './SignatureProgress';
import { ThemeToggle } from './ThemeToggle';

interface OnboardingDetailProps {
  onboarding: Onboarding;
  /** Prepare needs the form designer, which phones do not have. */
  canPrepare: boolean;
  busy: boolean;
  onBack: () => void;
  onAddTemplate: (templateId: string) => void;
  onAddFile: (file: File) => void;
  onAddRecipient: (name: string, role: string) => void;
  onRemoveRecipient: (id: string) => void;
  onPrepare: (docId: string) => void;
  onSignAs: (docId: string, recipientId: string) => void;
  onViewFinal: (docId: string) => void;
  onDownload: (docId: string) => void;
  onCompare: (docId: string) => void;
  onShareSafe: (docId: string) => void;
  onRemoveDocument: (docId: string) => void;
  onDeleteOnboarding: () => void;
}

interface TemplateRecord {
  id: string;
  title: string;
  description: string;
}

const TEMPLATE_FIELDS = { id: 'id', text: 'title' };

const toTemplateRecord = (template: TemplateInfo): TemplateRecord => ({
  id: template.id,
  title: template.title,
  description: template.description
});

/** One "Add a document" choice. The ListView item is the control, so this is plain content. */
const templateTemplate = (template: TemplateRecord) => (
  <div className="template">
    <span className="template-plus" aria-hidden="true">
      <i className="e-icons e-plus" />
    </span>
    <span className="template-text">
      <span className="template-title">{template.title}</span>
      <span className="template-desc">{template.description}</span>
    </span>
  </div>
);

interface EventRecord {
  id: string;
  who: string;
  action: string;
  doc?: string;
  at: string;
  when: string;
}

const EVENT_FIELDS = { id: 'id', text: 'action' };

const eventTemplate = (entry: EventRecord) => (
  <div className="event">
    <span className="event-dot" aria-hidden="true" />
    <span className="event-text">
      <span className="event-action">
        <strong>{entry.who}</strong> {entry.action}
        {entry.doc ? <span className="event-doc"> {entry.doc}</span> : null}
      </span>
      <time className="event-time" dateTime={entry.at}>
        {entry.when}
      </time>
    </span>
  </div>
);

function DocCard({
  onboarding,
  entry,
  canPrepare,
  props
}: {
  onboarding: Onboarding;
  entry: OnboardingDoc;
  canPrepare: boolean;
  props: OnboardingDetailProps;
}) {
  const pending = pendingSigners(entry);

  return (
    <li className="e-card doc">
      <div className="e-card-header doc-head">
        <span className="doc-icon" aria-hidden="true">
          <i className="e-icons e-file-document" />
        </span>
        <div className="e-card-header-caption doc-title">
          <span className="e-card-header-title doc-name">{entry.name}</span>
          <span className="e-card-sub-title doc-meta">
            {entry.status === 'draft'
              ? entry.fields > 0
                ? `${entry.fields} ${entry.fields === 1 ? 'field' : 'fields'} placed`
                : 'No fields placed yet'
              : entry.status === 'out'
                ? `${entry.signers.length - pending.length} of ${entry.signers.length} signed`
                : `Signed by ${entry.signers.length} ${entry.signers.length === 1 ? 'person' : 'people'}`}
          </span>
        </div>
        <span className={`chip chip-${entry.status}`}>{documentStatusLabel(entry.status)}</span>
      </div>

      {entry.status !== 'draft' ? (
        <div className="e-card-content doc-body">
          <SignatureProgress
            signed={entry.signers.length - pending.length}
            total={entry.signers.length}
            label={`${entry.name}: ${entry.signers.length - pending.length} of ${entry.signers.length} signed`}
          />
        <ul className="signers" aria-label={`Signers of ${entry.name}`}>
          {entry.signers.map((id) => {
            const recipient = onboarding.recipients.find((candidate) => candidate.id === id);
            const signedAt = entry.signed[id];
            return (
              <li key={id} className={`signer${signedAt ? ' is-done' : ''}`}>
                <span className="dot" style={{ background: recipient?.color }} aria-hidden="true" />
                {recipientName(onboarding, id)}
                <span className="signer-state">{signedAt ? `signed ${formatDateTime(signedAt)}` : 'waiting'}</span>
              </li>
            );
          })}
        </ul>
        </div>
      ) : null}

      <div className="e-card-actions doc-actions">
        {entry.status === 'draft' ? (
          <>
            <ButtonComponent
              cssClass="e-primary"
              iconCss="e-icons e-edit"
              content="Prepare and send"
              disabled={!canPrepare || props.busy}
              onClick={() => props.onPrepare(entry.id)}
            />
            <ButtonComponent
              cssClass="e-flat"
              iconCss="e-icons e-trash"
              content="Remove"
              disabled={props.busy}
              onClick={() => props.onRemoveDocument(entry.id)}
            />
            {!canPrepare ? <span className="hint">Preparing a document needs a larger screen.</span> : null}
          </>
        ) : null}

        {entry.status === 'out'
          ? pending.map((id) => {
              const recipient = onboarding.recipients.find((candidate) => candidate.id === id);
              return (
                <ButtonComponent
                  key={id}
                  cssClass="e-outline sign-as"
                  iconCss="e-icons e-signature"
                  content={`Sign as ${recipientName(onboarding, id)}`}
                  disabled={props.busy}
                  style={recipient ? ({ '--who': recipient.color } as CSSProperties) : undefined}
                  onClick={() => props.onSignAs(entry.id, id)}
                />
              );
            })
          : null}

        {entry.status === 'completed' ? (
          <>
            <ButtonComponent
              cssClass="e-primary"
              iconCss="e-icons e-eye"
              content="View signed copy"
              disabled={props.busy}
              onClick={() => props.onViewFinal(entry.id)}
            />
            <ButtonComponent
              cssClass="e-outline"
              iconCss="e-icons e-download"
              content="Download"
              disabled={props.busy}
              onClick={() => props.onDownload(entry.id)}
            />
            <ButtonComponent
              cssClass="e-outline"
              iconCss="e-icons e-eye-slash"
              content="Share-safe copy"
              disabled={props.busy}
              onClick={() => props.onShareSafe(entry.id)}
            />
            <ButtonComponent
              cssClass="e-flat"
              iconCss="e-icons e-building-block"
              content="Compare with original"
              disabled={props.busy}
              onClick={() => props.onCompare(entry.id)}
            />
          </>
        ) : null}
      </div>
    </li>
  );
}

/** One onboarding: its documents, the people who sign, and what has happened so far. */
export function OnboardingDetail(props: OnboardingDetailProps) {
  const { onboarding, canPrepare, busy } = props;
  const fileInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const status = onboardingStatus(onboarding);
  const progress = signatureProgress(onboarding);
  const templates = useMemo(() => templatesFor(onboarding.kind), [onboarding.kind]);
  // Stable arrays: a new one on every render would make a ListView draw all its items again
  // (here, on each key typed in the new person's name).
  const activity = useMemo<EventRecord[]>(
    () =>
      [...onboarding.audit].reverse().map((entry, index) => ({
        id: `${entry.at}-${index}`,
        who: entry.who,
        action: entry.action,
        doc: entry.doc,
        at: entry.at,
        when: formatDateTime(entry.at)
      })),
    [onboarding.audit]
  );
  const templateRecords = useMemo(
    () => templates.map(toTemplateRecord) as unknown as { [key: string]: object }[],
    [templates]
  );
  const atLimit = onboarding.recipients.length >= MAX_RECIPIENTS;

  const submitRecipient = (event?: FormEvent) => {
    event?.preventDefault();
    if (name.trim() && role.trim() && !atLimit) {
      props.onAddRecipient(name.trim(), role.trim());
      setName('');
      setRole('');
    }
  };

  /** A recipient can leave while no document refers to them. */
  const inUse = (id: string) => onboarding.documents.some((entry) => entry.signers.includes(id));

  return (
    <div className="detail">
      <div className="detail-inner">
        <header className="detail-top">
          <ButtonComponent
            cssClass="e-flat"
            iconCss="e-icons e-chevron-left"
            content="All onboardings"
            onClick={props.onBack}
          />
          <ThemeToggle />
        </header>

        <div className="detail-head">
          <span className="avatar avatar-lg" aria-hidden="true">
            {initialsOf(onboarding.person)}
          </span>
          <div className="detail-head-text">
            <h1 className="detail-name">{onboarding.person}</h1>
            <p className="detail-meta">
              {onboarding.role} · {onboarding.kind === 'employee' ? 'Employee' : 'Client'} · starts{' '}
              {formatDay(onboarding.startDate)}
            </p>
          </div>
          <div className="detail-head-side">
            <StatusChip status={status} />
            {progress.total > 0 ? (
              <SignatureProgress
                signed={progress.signed}
                total={progress.total}
                label={`${progress.signed} of ${progress.total} signatures`}
              />
            ) : null}
            <span className="detail-progress">
              {progress.total === 0 ? 'Nothing sent yet' : `${progress.signed} of ${progress.total} signatures`}
            </span>
          </div>
        </div>

        <div className="detail-grid">
          <section className="e-card panel" aria-labelledby="docs-title">
            <div className="e-card-header">
              <div className="e-card-header-caption">
                <h2 id="docs-title" className="e-card-header-title panel-title">
                  Documents
                </h2>
              </div>
            </div>
            <div className="e-card-content">

            {onboarding.documents.length === 0 ? (
              <p className="panel-empty">No documents yet. Add one from a template, or upload a PDF.</p>
            ) : (
              <ul className="docs">
                {onboarding.documents.map((entry) => (
                  <DocCard key={entry.id} onboarding={onboarding} entry={entry} canPrepare={canPrepare} props={props} />
                ))}
              </ul>
            )}

            <div className="add-docs">
              <h3 className="panel-sub">Add a document</h3>
              <ListViewComponent
                cssClass="templates"
                dataSource={templateRecords}
                fields={TEMPLATE_FIELDS}
                template={templateTemplate}
                htmlAttributes={{ 'aria-label': 'Document templates' }}
                select={(args: SelectEventArgs) => {
                  if (!busy) {
                    props.onAddTemplate(String((args.data as { id: string }).id));
                  }
                }}
              />
              <ButtonComponent
                cssClass="e-outline"
                iconCss="e-icons e-upload-1"
                content="Upload a PDF"
                disabled={busy}
                onClick={() => fileInput.current?.click()}
              />
              <input
                ref={fileInput}
                type="file"
                accept=".pdf,application/pdf"
                className="visually-hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    props.onAddFile(file);
                  }
                  event.target.value = '';
                }}
              />
            </div>
            </div>
          </section>

          <div className="detail-side">
            <section className="e-card panel" aria-labelledby="people-title">
              <div className="e-card-header">
                <div className="e-card-header-caption">
                  <h2 id="people-title" className="e-card-header-title panel-title">
                    People who sign
                  </h2>
                </div>
              </div>
              <div className="e-card-content">
              <ul className="people">
                {onboarding.recipients.map((recipient) => (
                  <li key={recipient.id} className="person">
                    <span className="dot dot-lg" style={{ background: recipient.color }} aria-hidden="true" />
                    <span className="person-text">
                      <span className="person-name">{recipient.name}</span>
                      <span className="person-role">{recipient.role}</span>
                    </span>
                    {recipient.id !== 'r1' && recipient.id !== 'r2' && !inUse(recipient.id) ? (
                      <ButtonComponent
                        cssClass="e-flat"
                        iconCss="e-icons e-close"
                        title={`Remove ${recipient.name}`}
                        aria-label={`Remove ${recipient.name}`}
                        onClick={() => props.onRemoveRecipient(recipient.id)}
                      />
                    ) : null}
                  </li>
                ))}
              </ul>

              {atLimit ? (
                <p className="hint">An onboarding can have up to {MAX_RECIPIENTS} people.</p>
              ) : (
                <form className="person-form" onSubmit={submitRecipient}>
                  <input
                    className="field-input"
                    value={name}
                    placeholder="Name"
                    aria-label="Name of the new person"
                    maxLength={80}
                    onChange={(event) => setName(event.target.value)}
                  />
                  <input
                    className="field-input"
                    value={role}
                    placeholder="Role, for example Witness"
                    aria-label="Role of the new person"
                    maxLength={80}
                    onChange={(event) => setRole(event.target.value)}
                  />
                  <ButtonComponent
                    cssClass="e-outline"
                    iconCss="e-icons e-plus"
                    content="Add person"
                    disabled={!name.trim() || !role.trim()}
                    onClick={() => submitRecipient()}
                  />
                </form>
              )}
              </div>
            </section>

            <section className="e-card panel" aria-labelledby="activity-title">
              <div className="e-card-header">
                <div className="e-card-header-caption">
                  <h2 id="activity-title" className="e-card-header-title panel-title">
                    Activity
                  </h2>
                </div>
              </div>
              <div className="e-card-content">
              <ListViewComponent
                cssClass="timeline"
                dataSource={activity as unknown as { [key: string]: object }[]}
                fields={EVENT_FIELDS}
                template={eventTemplate}
                htmlAttributes={{ 'aria-label': 'Activity' }}
              />
              <p className="hint">
                This list is kept on this device. It records what was done here; it is not a tamper-proof log.
              </p>
              </div>
            </section>

            <section className="e-card panel panel-danger">
              <div className="e-card-content">
              {confirmDelete ? (
                <div className="danger-row">
                  <span>Delete this onboarding and its documents from this device?</span>
                  <ButtonComponent cssClass="e-outline" content="Keep it" onClick={() => setConfirmDelete(false)} />
                  <ButtonComponent cssClass="e-danger" content="Delete" onClick={props.onDeleteOnboarding} />
                </div>
              ) : (
                <ButtonComponent
                  cssClass="e-flat"
                  iconCss="e-icons e-trash"
                  content="Delete onboarding"
                  onClick={() => setConfirmDelete(true)}
                />
              )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
