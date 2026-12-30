/**
 * Form fields as the onboarding workflow uses them (SPEC FR-PREPARE, FR-SIGN).
 *
 * Who a field belongs to is kept in the field's own name, so it travels with
 * the PDF: `r2_sig_1` is the first signature field of recipient `r2`. Nothing
 * else has to be stored to know whose turn a field is.
 *
 * This file has no dependency on the PDF library; it only holds names, colours
 * and the shape of what the viewer reports.
 */

export type FieldKind = 'sig' | 'ini' | 'txt' | 'dat' | 'chk';

/** The viewer's field type names that the workflow adds. */
export type ViewerFieldType = 'SignatureField' | 'InitialField' | 'Textbox' | 'CheckBox';

export interface FieldKindInfo {
  kind: FieldKind;
  label: string;
  type: ViewerFieldType;
  /** Size in the viewer's page units (96 per inch). */
  width: number;
  height: number;
  /** A required field has to be completed before the recipient can finish. */
  required: boolean;
  tooltip: string;
}

export const FIELD_KINDS: FieldKindInfo[] = [
  { kind: 'sig', label: 'Signature', type: 'SignatureField', width: 200, height: 48, required: true, tooltip: 'Sign here' },
  { kind: 'ini', label: 'Initials', type: 'InitialField', width: 80, height: 48, required: true, tooltip: 'Initial here' },
  { kind: 'dat', label: 'Date', type: 'Textbox', width: 130, height: 28, required: false, tooltip: 'Pick the date. Today is used when it is left empty.' },
  { kind: 'txt', label: 'Text', type: 'Textbox', width: 220, height: 28, required: true, tooltip: 'Type here' },
  { kind: 'chk', label: 'Checkbox', type: 'CheckBox', width: 22, height: 22, required: false, tooltip: 'Check to confirm' }
];

export function kindInfo(kind: FieldKind): FieldKindInfo {
  return FIELD_KINDS.find((entry) => entry.kind === kind) ?? FIELD_KINDS[0];
}

/** Colours given to recipients, in order. Chosen to stay apart from each other and from the app accent. */
export const RECIPIENT_COLORS = ['#2563eb', '#d97706', '#059669', '#7c3aed', '#e11d48'];

export const MAX_RECIPIENTS = RECIPIENT_COLORS.length;

const NAME_PATTERN = /^(r\d+)_(sig|ini|txt|dat|chk)_(\d+)$/;

export interface ParsedFieldName {
  recipientId: string;
  kind: FieldKind;
  index: number;
}

export function fieldName(recipientId: string, kind: FieldKind, index: number): string {
  return `${recipientId}_${kind}_${index}`;
}

/** Null for a field that was not placed by the workflow (for example one that came with the uploaded PDF). */
export function parseFieldName(name: string | undefined): ParsedFieldName | null {
  const match = NAME_PATTERN.exec(name ?? '');
  return match ? { recipientId: match[1], kind: match[2] as FieldKind, index: Number(match[3]) } : null;
}

/** The next free number for new field names, so two fields never share a name. */
export function nextFieldIndex(names: Array<string | undefined>): number {
  let highest = 0;
  for (const name of names) {
    const parsed = parseFieldName(name);
    if (parsed && parsed.index > highest) {
      highest = parsed.index;
    }
  }
  return highest + 1;
}

export function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace('#', '');
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16)
  ];
}

/**
 * A pale version of a colour, for the background of that recipient's fields. It is
 * mixed with white instead of made translucent: a PDF field background has no
 * alpha, so a translucent colour would come back fully saturated after saving.
 */
export function tint(hex: string, strength = 0.16): string {
  const mix = (value: number) => Math.round(255 - (255 - value) * strength);
  const [r, g, b] = hexToRgb(hex);
  const part = (value: number) => mix(value).toString(16).padStart(2, '0');
  return `#${part(r)}${part(g)}${part(b)}`;
}

/** The part of a viewer field object that the workflow reads. */
export interface ViewerField {
  id?: string;
  name?: string;
  type?: string;
  value?: unknown;
  isChecked?: boolean;
  isRequired?: boolean;
  isReadOnly?: boolean;
  pageIndex?: number;
  /** In the viewer's page units. The viewer reports it with either letter case. */
  bounds?: { x?: number; y?: number; width?: number; height?: number; X?: number; Y?: number; Width?: number; Height?: number };
}

/** True when the recipient has put something into the field. */
export function isFilled(field: ViewerField): boolean {
  const type = String(field.type ?? '');
  if (type === 'Checkbox' || type === 'CheckBox') {
    return field.isChecked === true;
  }
  const value = field.value;
  if (typeof value === 'string') {
    return value.trim().length > 0;
  }
  return value !== undefined && value !== null && value !== '';
}
