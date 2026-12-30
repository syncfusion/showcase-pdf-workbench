import { ButtonComponent } from '@syncfusion/ej2-react-buttons';

export type RailItem =
  | 'view'
  | 'annotate'
  | 'sign'
  | 'redact'
  | 'organize'
  | 'compare'
  | 'pages'
  | 'sanitize'
  | 'request';

interface RailProps {
  active: RailItem;
  onSelect: (item: RailItem) => void;
  variant: 'desktop' | 'phone';
  hidden?: boolean;
  /** Shows only these items (the steps of an onboarding document offer fewer tools). */
  only?: RailItem[];
}

interface RailEntry {
  id: RailItem;
  label: string;
  /** Syncfusion icon font class. */
  iconCss: string;
  group?: boolean;
}

const DESKTOP_ITEMS: RailEntry[] = [
  { id: 'view', label: 'View', iconCss: 'e-icons e-home' },
  { id: 'annotate', label: 'Annotate', iconCss: 'e-icons e-annotation-edit' },
  { id: 'sign', label: 'Fill & Sign', iconCss: 'e-icons e-signature' },
  { id: 'request', label: 'Send to sign', iconCss: 'e-icons e-send' },
  { id: 'redact', label: 'Redact', iconCss: 'e-icons e-text-redact' },
  { id: 'organize', label: 'Organize', iconCss: 'e-icons e-organize-pdf', group: true },
  { id: 'compare', label: 'Compare', iconCss: 'e-icons e-building-block' },
  { id: 'sanitize', label: 'Sanitize', iconCss: 'e-icons e-eye-slash' },
  { id: 'pages', label: 'Pages', iconCss: 'e-icons e-thumbnail' }
];

/*
 * Phones have no page thumbnail pane and no form designer toolbar, so
 * "Pages" is left out. Fill & Sign works there, because it fills the fields
 * in place and its bar is the app's own. Organize goes straight on the bar
 * instead of behind a "More" sheet.
 */
const PHONE_ITEMS: RailEntry[] = [
  { id: 'view', label: 'View', iconCss: 'e-icons e-home' },
  { id: 'annotate', label: 'Annotate', iconCss: 'e-icons e-annotation-edit' },
  { id: 'sign', label: 'Sign', iconCss: 'e-icons e-signature' },
  { id: 'redact', label: 'Redact', iconCss: 'e-icons e-text-redact' },
  { id: 'organize', label: 'Organize', iconCss: 'e-icons e-organize-pdf' },
  { id: 'compare', label: 'Compare', iconCss: 'e-icons e-building-block' },
  { id: 'sanitize', label: 'Sanitize', iconCss: 'e-icons e-eye-slash' }
];

/** True when the phone bar has an entry for the item. */
export function isOnPhoneRail(item: RailItem): boolean {
  return PHONE_ITEMS.some((entry) => entry.id === item);
}

export function Rail({ active, onSelect, variant, hidden, only }: RailProps) {
  if (hidden) {
    return null;
  }

  const all = variant === 'phone' ? PHONE_ITEMS : DESKTOP_ITEMS;
  const items = only ? all.filter((entry) => only.includes(entry.id)) : all;

  return (
    <nav
      className={`rail rail-${variant}`}
      aria-label={variant === 'phone' ? 'Primary' : 'Tools'}
    >
      {items.map((item) => {
        const isActive = active === item.id;

        return (
          <ButtonComponent
            key={item.id}
            cssClass={`rail-item${isActive ? ' is-active' : ''}${
              item.group ? ' rail-group-start' : ''
            }`}
            iconCss={item.iconCss}
            content={item.label}
            title={item.id === 'sign' ? 'Fill & Sign' : item.id === 'request' ? 'Send for signature' : item.label}
            aria-pressed={isActive}
            onClick={() => onSelect(item.id)}
          />
        );
      })}
    </nav>
  );
}