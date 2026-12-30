import { ButtonComponent } from '@syncfusion/ej2-react-buttons';

interface SignBarProps {
  /** Number of fields in the document that can be filled in. */
  fieldCount: number;
  /** The form designer toolbar does not exist on phones, so its button is left out. */
  canDesign: boolean;
  onNextField: () => void;
  onSignature: () => void;
  onInitials: () => void;
  onDesign: () => void;
  onClose: () => void;
}

/**
 * The Fill & Sign bar. Form fields are filled in place on the page, so the
 * bar only explains that and offers the signature tools. Editing the fields
 * themselves is a separate step behind "Edit form fields".
 */
export function SignBar({
  fieldCount,
  canDesign,
  onNextField,
  onSignature,
  onInitials,
  onDesign,
  onClose
}: SignBarProps) {
  const hint =
    fieldCount > 0
      ? `Click a field to fill it in. This document has ${fieldCount} ${fieldCount === 1 ? 'field' : 'fields'}.`
      : 'This document has no form fields. You can still add a signature anywhere.';

  return (
    <div className="signbar" role="toolbar" aria-label="Fill and sign">
      <p className="signbar-hint">{hint}</p>

      <div className="signbar-actions">
        {fieldCount > 0 ? (
          <ButtonComponent
            cssClass="e-outline"
            iconCss="e-icons e-arrow-right"
            content="Next empty field"
            onClick={onNextField}
          />
        ) : null}
        <ButtonComponent
          cssClass="e-primary"
          iconCss="e-icons e-signature"
          content="Add signature"
          onClick={onSignature}
        />
        <ButtonComponent cssClass="e-outline" content="Add initials" onClick={onInitials} />
        {canDesign ? (
          <ButtonComponent
            cssClass="e-flat"
            iconCss="e-icons e-edit"
            content="Edit form fields"
            onClick={onDesign}
          />
        ) : null}
        <ButtonComponent
          cssClass="e-flat signbar-close"
          iconCss="e-icons e-close"
          title="Close Fill & Sign"
          aria-label="Close Fill & Sign"
          onClick={onClose}
        />
      </div>
    </div>
  );
}
