import { useState, type FormEvent } from 'react';
import { ButtonComponent, SwitchComponent, type ChangeEventArgs } from '@syncfusion/ej2-react-buttons';

/** The four steps of the Share-Safe flow (SPEC FR-SANITIZE). */
export type SanitizeStep = 'review' | 'redact' | 'verify' | 'export';

/** What the Verify step found for one term. */
export interface TermResult {
  term: string;
  count: number;
  /** Pages the term is on, numbered from 1. */
  pages: number[];
}

const STEPS: { id: SanitizeStep; label: string }[] = [
  { id: 'review', label: 'Review' },
  { id: 'redact', label: 'Redact' },
  { id: 'verify', label: 'Verify' },
  { id: 'export', label: 'Export' }
];

const HINTS: Record<SanitizeStep, string> = {
  review: 'Mark up the document and add comments. Nothing is removed in this step.',
  redact:
    'Find the text to remove, mark it with the redaction tools, then apply the redactions. Redaction is applied only through the viewer’s Apply action.',
  verify: 'Check that the redacted text is gone, and see what changed against the original.',
  export: 'Visible content you redacted, the document properties and attachments are removed. Comments and markup stay in the file. Hidden layers and embedded scripts are not checked.'
};

export const MAX_TERM_LENGTH = 200;

interface SanitizeFlowProps {
  step: SanitizeStep;
  onStep: (step: SanitizeStep) => void;
  onClose: () => void;

  /** Redact: the terms to look for, and the one that is highlighted now. */
  terms: string[];
  activeTerm: string | null;
  onAddTerm: (term: string) => void;
  onRemoveTerm: (term: string) => void;
  onSearchTerm: (term: string) => void;

  /** Verify. `results` is null until the check has run. */
  canCompare: boolean;
  onCompare: () => void;
  results: TermResult[] | null;
  checking: boolean;
  onCheck: () => void;

  /** Export. `onExport` is left out until the clean copy can be made. */
  clearProps: boolean;
  onClearProps: (value: boolean) => void;
  onProperties: () => void;
  onExport?: () => void;
}

function describe(result: TermResult): string {
  if (result.count === 0) {
    return 'No matches found';
  }

  const matches = `${result.count} ${result.count === 1 ? 'match' : 'matches'}`;
  const pages = `${result.pages.length === 1 ? 'page' : 'pages'} ${result.pages.join(', ')}`;
  return `${matches} on ${pages}`;
}

/**
 * The Share-Safe bar: the four steps, Back and Next, and the controls of the
 * current step. It only opens features that already exist (annotation,
 * redaction, search, Compare, export); the editing itself stays in the viewer.
 */
export function SanitizeFlow({
  step,
  onStep,
  onClose,
  terms,
  activeTerm,
  onAddTerm,
  onRemoveTerm,
  onSearchTerm,
  canCompare,
  onCompare,
  results,
  checking,
  onCheck,
  clearProps,
  onClearProps,
  onProperties,
  onExport
}: SanitizeFlowProps) {
  const [draft, setDraft] = useState('');
  const index = STEPS.findIndex((entry) => entry.id === step);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const term = draft.trim().slice(0, MAX_TERM_LENGTH);

    if (term) {
      onAddTerm(term);
      setDraft('');
    }
  };

  return (
    <section className="sanitize" aria-label="Share-Safe PDF">
      <div className="sanitize-head">
        <ol className="sanitize-steps">
          {STEPS.map((entry, i) => (
            <li key={entry.id}>
              <ButtonComponent
                cssClass={`sanitize-step${entry.id === step ? ' is-active' : ''}`}
                content={`${i + 1} ${entry.label}`}
                aria-current={entry.id === step ? 'step' : undefined}
                onClick={() => onStep(entry.id)}
              />
            </li>
          ))}
        </ol>

        <p className="sanitize-private">Processed on your device. Nothing is uploaded.</p>

        <div className="sanitize-nav">
          <ButtonComponent
            cssClass="e-outline"
            iconCss="e-icons e-chevron-left"
            content="Back"
            disabled={index === 0}
            onClick={() => onStep(STEPS[index - 1].id)}
          />
          <ButtonComponent
            cssClass="e-outline"
            iconCss="e-icons e-chevron-right"
            content="Next"
            disabled={index === STEPS.length - 1}
            onClick={() => onStep(STEPS[index + 1].id)}
          />
          <ButtonComponent
            cssClass="e-flat sanitize-close"
            iconCss="e-icons e-close"
            title="Close Share-Safe"
            aria-label="Close Share-Safe"
            onClick={onClose}
          />
        </div>
      </div>

      <div className="sanitize-body">
        <p className="sanitize-hint">{HINTS[step]}</p>

        {step === 'redact' ? (
          <div className="sanitize-panel" role="group" aria-label="Find sensitive text">
            <form className="sanitize-add" onSubmit={submit}>
              <label className="sanitize-label" htmlFor="sanitize-term">
                Find sensitive text
              </label>
              <input
                id="sanitize-term"
                className="sanitize-input"
                type="text"
                value={draft}
                maxLength={MAX_TERM_LENGTH}
                placeholder="Type text to find, then press Enter"
                autoComplete="off"
                onChange={(event) => setDraft(event.target.value)}
              />
              <ButtonComponent cssClass="e-outline" content="Add" type="submit" disabled={draft.trim() === ''} />
            </form>

            {terms.length > 0 ? (
              <ul className="sanitize-chips">
                {terms.map((term) => (
                  <li key={term} className={`sanitize-chip${term === activeTerm ? ' is-active' : ''}`}>
                    <button
                      type="button"
                      className="sanitize-chip-term"
                      title={term === activeTerm ? `Next match for ${term}` : `Highlight ${term}`}
                      onClick={() => onSearchTerm(term)}
                    >
                      {term}
                    </button>
                    <button
                      type="button"
                      className="sanitize-chip-remove"
                      title={`Remove ${term}`}
                      aria-label={`Remove ${term}`}
                      onClick={() => onRemoveTerm(term)}
                    >
                      <i className="e-icons e-close" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        {step === 'verify' ? (
          <div className="sanitize-panel">
            <div className="sanitize-actions">
              <ButtonComponent
                cssClass="e-outline"
                iconCss="e-icons e-building-block"
                content="Compare with the original"
                disabled={!canCompare}
                onClick={onCompare}
              />
              <ButtonComponent
                cssClass="e-outline"
                iconCss="e-icons e-search"
                content="Check for remaining terms"
                disabled={checking}
                onClick={onCheck}
              />
              {!canCompare ? <span className="sanitize-aside">No original to compare</span> : null}
            </div>

            {results ? (
              results.length === 0 ? (
                <p className="sanitize-aside" role="status">
                  Add terms in step 2 to check them here.
                </p>
              ) : (
                <ul className="sanitize-results" role="status">
                  {results.map((result) => (
                    <li key={result.term} className={result.count === 0 ? 'is-clear' : 'is-found'}>
                      <i
                        className={`e-icons ${result.count === 0 ? 'e-circle-check' : 'e-warning'}`}
                        aria-hidden="true"
                      />
                      <span className="sanitize-result-term">{result.term}</span>
                      <span>{describe(result)}</span>
                    </li>
                  ))}
                </ul>
              )
            ) : null}
          </div>
        ) : null}

        {step === 'export' ? (
          <div className="sanitize-panel">
            <div className="sanitize-actions">
              <span className="sanitize-switch">
                <SwitchComponent
                  checked={clearProps}
                  aria-label="Remove document properties and attachments"
                  onChange={(args: ChangeEventArgs & { target?: { checked?: boolean } }) =>
                    onClearProps(args.target?.checked === true)
                  }
                />
                <span>Remove document properties and attachments</span>
              </span>
              <ButtonComponent cssClass="e-flat" iconCss="e-icons e-file-document" content="Document properties" onClick={onProperties} />
              <ButtonComponent
                cssClass="e-primary"
                iconCss="e-icons e-download"
                content="Export clean copy"
                disabled={!onExport}
                title={onExport ? undefined : 'Not available yet'}
                onClick={onExport}
              />
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
