import { useMemo, useState } from 'react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { ListViewComponent, type SelectEventArgs } from '@syncfusion/ej2-react-lists';
import {
  STATUS_LABEL,
  formatDay,
  onboardingStatus,
  signatureProgress,
  type Onboarding,
  type OnboardingStatus
} from '../onboarding';
import { AppMarkIcon } from './icons';
import { SignatureProgress } from './SignatureProgress';
import { ThemeToggle } from './ThemeToggle';

export const APP_NAME = 'Onboarding Desk';

type Filter = 'all' | OnboardingStatus;

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'draft', label: 'Draft' },
  { id: 'out', label: 'Out for signature' },
  { id: 'completed', label: 'Completed' }
];

interface DashboardProps {
  onboardings: Onboarding[];
  loading: boolean;
  onOpen: (id: string) => void;
  onNew: () => void;
  onSamples: () => void;
  onQuickTools: () => void;
  samplesBusy: boolean;
  /** Name of a document left open in the quick tools, so it can be picked up again. */
  continueWith?: string;
  onContinue?: () => void;
}

export function initialsOf(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('') || '?'
  );
}

export function StatusChip({ status }: { status: OnboardingStatus }) {
  return <span className={`chip chip-${status}`}>{STATUS_LABEL[status]}</span>;
}

/** What one dashboard row shows, worked out up front so the ListView template reads only these fields. */
interface RowRecord {
  id: string;
  person: string;
  initials: string;
  meta: string;
  docs: string;
  signed: number;
  total: number;
  progressText: string;
  status: OnboardingStatus;
}

const ROW_FIELDS = { id: 'id', text: 'person' };

function toRow(entry: Onboarding): RowRecord {
  const progress = signatureProgress(entry);
  return {
    id: entry.id,
    person: entry.person,
    initials: initialsOf(entry.person),
    meta: `${entry.role} · ${entry.kind === 'employee' ? 'Employee' : 'Client'} · starts ${formatDay(entry.startDate)}`,
    docs: `${entry.documents.length} ${entry.documents.length === 1 ? 'document' : 'documents'}`,
    signed: progress.signed,
    total: progress.total,
    progressText: progress.total === 0 ? 'Not sent yet' : `${progress.signed} of ${progress.total} signed`,
    status: onboardingStatus(entry)
  };
}

/** One row of the ListView. The ListView makes the row a selectable option, so there is no button inside it. */
function OnboardingRow(row: RowRecord) {
  return (
    <div className="row">
      <span className="avatar" aria-hidden="true">
        {row.initials}
      </span>
      <span className="row-main">
        <span className="row-name">{row.person}</span>
        <span className="row-meta">{row.meta}</span>
      </span>
      <span className="row-docs">{row.docs}</span>
      <span className="row-progress">
        <SignatureProgress
          signed={row.signed}
          total={row.total}
          label={`${row.person}: ${row.signed} of ${row.total} signatures`}
        />
        <span className="row-progress-text">{row.progressText}</span>
      </span>
      <StatusChip status={row.status} />
      <i className="e-icons e-chevron-right row-go" aria-hidden="true" />
    </div>
  );
}

const rowTemplate = (row: RowRecord) => <OnboardingRow {...row} />;

/**
 * The home screen: every onboarding on this device, with where each one
 * stands. Nothing here is loaded from a server.
 */
export function Dashboard({
  onboardings,
  loading,
  onOpen,
  onNew,
  onSamples,
  onQuickTools,
  samplesBusy,
  continueWith,
  onContinue
}: DashboardProps) {
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');

  const stats = useMemo(() => {
    let signed = 0;
    let total = 0;
    let documents = 0;
    for (const entry of onboardings) {
      const progress = signatureProgress(entry);
      signed += progress.signed;
      total += progress.total;
      documents += entry.documents.length;
    }
    return {
      people: onboardings.length,
      waiting: onboardings.filter((entry) => onboardingStatus(entry) === 'out').length,
      completed: onboardings.filter((entry) => onboardingStatus(entry) === 'completed').length,
      signed,
      total,
      documents
    };
  }, [onboardings]);

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return onboardings.filter((entry) => {
      if (filter !== 'all' && onboardingStatus(entry) !== filter) {
        return false;
      }
      return !needle || `${entry.person} ${entry.role}`.toLowerCase().includes(needle);
    });
  }, [onboardings, filter, query]);

  // A new array on every render would make the ListView draw all its rows (and their bars) again.
  const rows = useMemo(() => shown.map(toRow) as unknown as { [key: string]: object }[], [shown]);

  return (
    <div className="dash">
      <div className="dash-inner">
        <header className="dash-head">
          <div className="dash-brand">
            <AppMarkIcon size={30} />
            <span className="dash-brand-name">{APP_NAME}</span>
          </div>
          <div className="dash-head-actions">
            {continueWith ? (
              <ButtonComponent
                cssClass="e-flat"
                iconCss="e-icons e-arrow-left"
                content={`Continue editing ${continueWith}`}
                onClick={onContinue}
              />
            ) : null}
            <ButtonComponent
              cssClass="e-flat"
              iconCss="e-icons e-file-document"
              content="Quick PDF tools"
              onClick={onQuickTools}
            />
            <ThemeToggle />
          </div>
        </header>

        <div className="dash-title-row">
          <div>
            <h1 className="dash-title">Onboarding</h1>
            <p className="dash-sub">
              Prepare a packet, collect signatures, and share a clean copy. Everything stays on this device.
            </p>
          </div>
          <ButtonComponent cssClass="e-primary" iconCss="e-icons e-plus" content="New onboarding" onClick={onNew} />
        </div>

        <ul className="stats" aria-label="Summary">
          <li className="e-card stat">
            <div className="e-card-header">
              <div className="e-card-header-caption">
                <div className="e-card-sub-title stat-label">Onboardings</div>
              </div>
            </div>
            <div className="e-card-content">
              <div className="stat-value">{stats.people}</div>
            </div>
          </li>
          <li className="e-card stat">
            <div className="e-card-header">
              <div className="e-card-header-caption">
                <div className="e-card-sub-title stat-label">Out for signature</div>
              </div>
            </div>
            <div className="e-card-content">
              <div className="stat-value">{stats.waiting}</div>
            </div>
          </li>
          <li className="e-card stat">
            <div className="e-card-header">
              <div className="e-card-header-caption">
                <div className="e-card-sub-title stat-label">Completed</div>
              </div>
            </div>
            <div className="e-card-content">
              <div className="stat-value">{stats.completed}</div>
            </div>
          </li>
          <li
            className="e-card stat"
            title="Each person who has to sign each document sent counts as one signature, so one document can need several."
          >
            <div className="e-card-header">
              <div className="e-card-header-caption">
                <div className="e-card-sub-title stat-label">Signatures collected (one per signer, per document)</div>
              </div>
            </div>
            <div className="e-card-content">
              <div className="stat-value">
                {stats.signed}
                <span className="stat-of"> of {stats.total}</span>
              </div>
              <SignatureProgress
                signed={stats.signed}
                total={stats.total}
                label={`${stats.signed} of ${stats.total} signatures collected`}
              />
            </div>
          </li>
        </ul>

        <div className="dash-controls">
          <div className="segmented" role="group" aria-label="Filter by status">
            {FILTERS.map((entry) => (
              <button
                key={entry.id}
                type="button"
                className={`segment${filter === entry.id ? ' is-active' : ''}`}
                aria-pressed={filter === entry.id}
                onClick={() => setFilter(entry.id)}
              >
                {entry.label}
              </button>
            ))}
          </div>
          <input
            className="field-input dash-search"
            type="search"
            value={query}
            placeholder="Search by name or role"
            aria-label="Search onboardings"
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>

        {loading ? (
          <p className="dash-empty" role="status">
            Loading…
          </p>
        ) : onboardings.length === 0 ? (
          <div className="e-card dash-empty-card">
            <div className="e-card-header">
              <div className="e-card-header-caption">
                <h2 className="e-card-header-title">No onboardings yet</h2>
              </div>
            </div>
            <div className="e-card-content">
              <p>Create one for a new hire or a client, or add three sample onboardings to look around.</p>
            </div>
            <div className="e-card-actions dash-empty-actions">
              <ButtonComponent cssClass="e-primary" iconCss="e-icons e-plus" content="New onboarding" onClick={onNew} />
              <ButtonComponent
                cssClass="e-outline"
                iconCss="e-icons e-file-document"
                content="Add sample onboardings"
                disabled={samplesBusy}
                onClick={onSamples}
              />
            </div>
          </div>
        ) : shown.length === 0 ? (
          <p className="dash-empty">Nothing matches this filter.</p>
        ) : (
          <ListViewComponent
            cssClass="rows"
            dataSource={rows}
            fields={ROW_FIELDS}
            template={rowTemplate}
            htmlAttributes={{ 'aria-label': 'Onboardings' }}
            select={(args: SelectEventArgs) => onOpen(String((args.data as { id: string }).id))}
          />
        )}
      </div>
    </div>
  );
}
