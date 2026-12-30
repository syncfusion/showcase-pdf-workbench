import type { PdfViewerComponent } from '@syncfusion/ej2-react-pdfviewer';
import { layoutTemplate, POINTS_TO_VIEWER, type TemplateContext } from './templates';
import {
  fieldName,
  isFilled,
  kindInfo,
  nextFieldIndex,
  parseFieldName,
  tint,
  type FieldKind,
  type ViewerField,
  type ViewerFieldType
} from './signing';

/**
 * The viewer's form designer, as the Prepare and Sign steps use it
 * (SPEC FR-PREPARE, FR-SIGN). Which recipient a field belongs to is read from
 * the field's name (see signing.ts); the colour and the locks are set here.
 */

interface FieldSettings {
  name?: string;
  bounds?: { X: number; Y: number; Width: number; Height: number };
  pageNumber?: number;
  isRequired?: boolean;
  isReadOnly?: boolean;
  backgroundColor?: string;
  tooltip?: string;
  value?: string;
  visibility?: 'visible' | 'hidden';
}

interface FormDesignerHandle {
  addFormField(type: ViewerFieldType, options: FieldSettings): HTMLElement;
  updateFormField(field: string | object, options: FieldSettings): void;
  deleteFormField(field: string | object): void;
  selectFormField(field: string | object): void;
}

type Viewer = PdfViewerComponent & {
  formDesignerModule: FormDesignerHandle;
  formFieldCollections: ViewerField[];
  retrieveFormFields(): ViewerField[];
  designerMode: boolean;
  currentPageNumber: number;
  focusFormField(field: unknown): void;
  viewerBase?: { pageSize?: Array<{ width: number; height: number }> };
};

/** A point on a page, in the viewer's page units (96 per inch, at 100% zoom). */
export interface PagePoint {
  /** 1-based. */
  page: number;
  x: number;
  y: number;
}

/**
 * Turns a click on the page into a point on that page, whatever the zoom is.
 * Returns null when the click was not on a page.
 */
export function pagePoint(viewer: Viewer | null, target: EventTarget | null, clientX: number, clientY: number): PagePoint | null {
  const el = target instanceof Element ? target.closest('[id*="_pageDiv_"]') : null;
  const match = el ? /_pageDiv_(\d+)$/.exec(el.id) : null;
  if (!viewer || !el || !match) {
    return null;
  }

  const index = Number(match[1]);
  const size = viewer.viewerBase?.pageSize?.[index];
  const rect = el.getBoundingClientRect();
  if (!size || !rect.width) {
    return null;
  }

  const ratio = rect.width / size.width;
  return { page: index + 1, x: (clientX - rect.left) / ratio, y: (clientY - rect.top) / ratio };
}

/** Where a field is, in pixels inside `frame`, whatever the zoom or scroll is. Null when its page is not drawn. */
export interface FieldBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function fieldBox(viewer: Viewer | null, field: ViewerField, frame: HTMLElement | null): FieldBox | null {
  const page = field.pageIndex ?? 0;
  const el = frame?.querySelector(`[id$="_pageDiv_${page}"]`);
  const size = viewer?.viewerBase?.pageSize?.[page];
  const bounds = field.bounds;
  if (!frame || !el || !size || !bounds) {
    return null;
  }

  const pageRect = el.getBoundingClientRect();
  const frameRect = frame.getBoundingClientRect();
  const ratio = pageRect.width / size.width;
  const x = bounds.X ?? bounds.x;
  const y = bounds.Y ?? bounds.y;
  const width = bounds.Width ?? bounds.width;
  const height = bounds.Height ?? bounds.height;
  if (!ratio || x === undefined || y === undefined || !width || !height) {
    return null;
  }

  return {
    left: pageRect.left - frameRect.left + x * ratio,
    top: pageRect.top - frameRect.top + y * ratio,
    width: width * ratio,
    height: height * ratio
  };
}

/** Writes a value into a field, for example the date that was picked. */
export function setFieldValue(viewer: Viewer | null, fieldId: string, value: string): void {
  viewer?.formDesignerModule.updateFormField(fieldId, { value });
}

export interface RecipientLook {
  id: string;
  color: string;
}

/** Every field on the open document. */
export function allFields(viewer: Viewer | null): ViewerField[] {
  try {
    // retrieveFormFields reads the values as they are now; the collection can lag behind.
    return (viewer?.retrieveFormFields() as ViewerField[] | undefined) ?? viewer?.formFieldCollections ?? [];
  } catch {
    return [];
  }
}

/** Fields placed per recipient id, and the number that do not belong to any recipient. */
export function countFields(viewer: Viewer | null): { byRecipient: Record<string, number>; total: number; unassigned: number } {
  const byRecipient: Record<string, number> = {};
  let unassigned = 0;
  const fields = allFields(viewer);

  for (const field of fields) {
    const parsed = parseFieldName(field.name);
    if (parsed) {
      byRecipient[parsed.recipientId] = (byRecipient[parsed.recipientId] ?? 0) + 1;
    } else {
      unassigned += 1;
    }
  }

  return { byRecipient, total: fields.length, unassigned };
}

/** Lets fields be selected, moved and resized (true), or filled in (false). */
export function setDesigning(viewer: Viewer | null, on: boolean): void {
  if (viewer) {
    viewer.designerMode = on;
  }
}

/**
 * Adds one field for a recipient, centred on `at` when a point is given, or
 * else near the top of the page that is on screen, stepping down so new
 * fields do not land on top of each other. Returns the field's name.
 */
export function addField(viewer: Viewer | null, recipient: RecipientLook, kind: FieldKind, at?: PagePoint): string | null {
  if (!viewer) {
    return null;
  }

  const info = kindInfo(kind);
  const fields = allFields(viewer);
  const page = at ? at.page : Math.max(1, viewer.currentPageNumber || 1);
  const onPage = fields.filter((field) => (field.pageIndex ?? 0) === page - 1).length;
  const name = fieldName(recipient.id, kind, nextFieldIndex(fields.map((field) => field.name)));

  viewer.formDesignerModule.addFormField(info.type, {
    name,
    pageNumber: page,
    bounds: at
      ? { X: Math.max(0, at.x - info.width / 2), Y: Math.max(0, at.y - info.height / 2), Width: info.width, Height: info.height }
      : { X: 120 + (onPage % 6) * 14, Y: 160 + (onPage % 12) * 40, Width: info.width, Height: info.height },
    isRequired: info.required,
    backgroundColor: tint(recipient.color),
    tooltip: info.tooltip
  });

  return name;
}

/**
 * Places the fields a template suggests, for the recipients of this
 * onboarding. Returns how many were added.
 */
export function placeSuggested(
  viewer: Viewer | null,
  templateId: string,
  context: TemplateContext,
  recipients: RecipientLook[]
): number {
  if (!viewer) {
    return 0;
  }

  const planned = layoutTemplate(templateId, context).fields;
  let added = 0;

  for (const entry of planned) {
    const recipient = recipients[entry.who];
    if (!recipient) {
      continue;
    }

    const info = kindInfo(entry.kind);
    const fields = allFields(viewer);
    const name = fieldName(recipient.id, entry.kind, nextFieldIndex(fields.map((field) => field.name)));

    viewer.formDesignerModule.addFormField(info.type, {
      name,
      pageNumber: 1,
      bounds: {
        X: entry.x * POINTS_TO_VIEWER,
        Y: entry.y * POINTS_TO_VIEWER,
        Width: entry.w * POINTS_TO_VIEWER,
        Height: entry.h * POINTS_TO_VIEWER
      },
      isRequired: info.required,
      backgroundColor: tint(recipient.color),
      tooltip: info.tooltip
    });
    added += 1;
  }

  return added;
}

/** Moves a field to another recipient: new name, new colour. The kind and the position stay. */
export function assignField(viewer: Viewer | null, field: ViewerField, recipient: RecipientLook): string | null {
  const parsed = parseFieldName(field.name);
  if (!viewer || !field.id) {
    return null;
  }

  const kind: FieldKind = parsed?.kind ?? 'txt';
  const name = fieldName(recipient.id, kind, nextFieldIndex(allFields(viewer).map((entry) => entry.name)));
  viewer.formDesignerModule.updateFormField(field.id, { name, backgroundColor: tint(recipient.color) });
  return name;
}

export function removeField(viewer: Viewer | null, field: ViewerField): void {
  if (viewer && field.id) {
    viewer.formDesignerModule.deleteFormField(field.id);
  }
}

/* ----------------------------------------------------------------- sign */

/**
 * Sets the document up for one recipient: their fields can be filled in, and
 * the other recipients' fields are locked. A field of someone else that is
 * still empty is hidden, so the recipient only sees what they have to do.
 * Fields that came with the PDF and belong to nobody are left as they are.
 */
export function showToRecipient(viewer: Viewer | null, recipientId: string): void {
  if (!viewer) {
    return;
  }

  for (const field of allFields(viewer)) {
    const parsed = parseFieldName(field.name);
    if (!parsed || !field.id) {
      continue;
    }

    const own = parsed.recipientId === recipientId;

    if (own) {
      viewer.formDesignerModule.updateFormField(field.id, { isReadOnly: false, visibility: 'visible' });
    } else {
      viewer.formDesignerModule.updateFormField(field.id, {
        isReadOnly: true,
        visibility: isFilled(field) ? 'visible' : 'hidden'
      });
    }
  }
}

/** The recipient's required fields that are still empty. Date fields do not count: they are filled in on finish. */
export function remainingFields(viewer: Viewer | null, recipientId: string): ViewerField[] {
  return allFields(viewer).filter((field) => {
    const parsed = parseFieldName(field.name);
    return (
      parsed?.recipientId === recipientId &&
      parsed.kind !== 'dat' &&
      field.isRequired === true &&
      !isFilled(field)
    );
  });
}

/** How many fields the recipient has, and how many of those are done. */
export function recipientProgress(viewer: Viewer | null, recipientId: string): { done: number; total: number } {
  const own = allFields(viewer).filter((field) => {
    const parsed = parseFieldName(field.name);
    return parsed?.recipientId === recipientId && parsed.kind !== 'dat' && field.isRequired === true;
  });
  return { total: own.length, done: own.filter(isFilled).length };
}

/** Moves the focus to the recipient's next required field that is empty. */
export function focusRemaining(viewer: Viewer | null, recipientId: string): boolean {
  const next = remainingFields(viewer, recipientId)[0];
  if (!viewer || !next) {
    return false;
  }
  viewer.focusFormField(next);
  return true;
}

/**
 * Closes the recipient's turn: dates are written, their fields are locked so
 * they cannot be changed afterwards, and every field is made visible again so
 * the next recipient's view starts from a known state.
 */
export function finishRecipient(viewer: Viewer | null, recipientId: string, dateText: string): void {
  if (!viewer) {
    return;
  }

  for (const field of allFields(viewer)) {
    const parsed = parseFieldName(field.name);
    if (!parsed || !field.id) {
      continue;
    }

    if (parsed.recipientId === recipientId) {
      viewer.formDesignerModule.updateFormField(field.id, {
        isReadOnly: true,
        visibility: 'visible',
        // A date the recipient picked stays; an empty one gets today's date.
        ...(parsed.kind === 'dat' && !isFilled(field) ? { value: dateText } : {})
      });
    } else {
      viewer.formDesignerModule.updateFormField(field.id, { visibility: 'visible' });
    }
  }
}
