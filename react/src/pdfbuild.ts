import {
  PdfBrush,
  PdfCheckBoxField,
  PdfDocument,
  PdfFontFamily,
  PdfFontStyle,
  PdfMargins,
  PdfPageSettings,
  PdfPen,
  PdfSignatureField,
  PdfStandardFont,
  PdfStringFormat,
  PdfTextAlignment,
  PdfTextBoxField,
  type PdfPage
} from '@syncfusion/ej2-pdf';
import { fieldName, hexToRgb, kindInfo } from './signing';
import { layoutTemplate, PAGE_HEIGHT, PAGE_WIDTH, type PlannedField, type RGB, type TemplateContext } from './templates';

/**
 * PDF library work for the onboarding workflow (SPEC FR-DOCS, FR-COMPLETE).
 * Loaded on demand, so the dashboard does not wait for the library.
 */

export interface BuildOptions {
  /** Recipient ids, in the order the template's `who` numbers refer to them. */
  recipientIds: string[];
  colors: string[];
  /** Put real form fields into the document (a document that is already prepared). */
  withFields?: boolean;
  /** Draw the signatures and dates instead of fields (a sample that is already complete). */
  signed?: boolean;
  /** Names to write for each `who` when `signed` is set. */
  signerNames?: string[];
  signedOn?: string;
}

const color = ([r, g, b]: RGB) => ({ r, g, b });

/** A light version of a colour on white, for the field background. */
function paleOf(hex: string): { r: number; g: number; b: number } {
  const [r, g, b] = hexToRgb(hex);
  const mix = (value: number) => Math.round(255 - (255 - value) * 0.16);
  return { r: mix(r), g: mix(g), b: mix(b) };
}

function drawFields(doc: PdfDocument, page: PdfPage, planned: PlannedField[], options: BuildOptions): void {
  const counter = new Map<string, number>();

  for (const entry of planned) {
    const recipientId = options.recipientIds[entry.who];
    if (!recipientId) {
      continue;
    }

    const next = (counter.get(recipientId) ?? 0) + 1;
    counter.set(recipientId, next);
    const name = fieldName(recipientId, entry.kind, next);
    const bounds = { x: entry.x, y: entry.y, width: entry.w, height: entry.h };
    const pale = paleOf(options.colors[entry.who] ?? '#2563eb');
    const info = kindInfo(entry.kind);

    if (entry.kind === 'sig' || entry.kind === 'ini') {
      const field = new PdfSignatureField(page, name, bounds);
      field.backColor = pale;
      field.required = true;
      field.toolTip = info.tooltip;
      doc.form.add(field);
    } else if (entry.kind === 'chk') {
      const field = new PdfCheckBoxField(name, bounds, page);
      field.backColor = pale;
      field.toolTip = info.tooltip;
      doc.form.add(field);
    } else {
      const field = new PdfTextBoxField(page, name, bounds);
      field.backColor = pale;
      field.required = info.required;
      field.toolTip = info.tooltip;
      doc.form.add(field);
    }
  }
}

/**
 * Draws a template into a new PDF. Without options the page has no form
 * fields: the person preparing the packet places them in the Prepare step.
 */
export function buildTemplate(id: string, context: TemplateContext, options: BuildOptions): Uint8Array {
  const layout = layoutTemplate(id, context);
  const doc = new PdfDocument();
  // No page margin: the layout in templates.ts places everything from the page corner.
  const settings = new PdfPageSettings();
  settings.margins = new PdfMargins(0);
  settings.size = { width: PAGE_WIDTH, height: PAGE_HEIGHT };
  const page = doc.addPage(settings);
  const graphics = page.graphics;

  const fonts = {
    regular: new PdfStandardFont(PdfFontFamily.helvetica, 10),
    cache: new Map<string, PdfStandardFont>()
  };

  const font = (size: number, bold?: boolean, italic?: boolean, script?: boolean): PdfStandardFont => {
    const key = `${size}${bold ? 'b' : ''}${italic ? 'i' : ''}${script ? 's' : ''}`;
    let cached = fonts.cache.get(key);
    if (!cached) {
      const style = bold ? PdfFontStyle.bold : italic || script ? PdfFontStyle.italic : PdfFontStyle.regular;
      cached = new PdfStandardFont(script ? PdfFontFamily.timesRoman : PdfFontFamily.helvetica, size, style);
      fonts.cache.set(key, cached);
    }
    return cached;
  };

  for (const op of layout.ops) {
    if (op.op === 'rect') {
      graphics.drawRectangle({ x: op.x, y: op.y, width: op.w, height: op.h }, new PdfBrush(color(op.fill)));
    } else if (op.op === 'line') {
      graphics.drawLine(new PdfPen(color(op.color), op.width), { x: op.x1, y: op.y1 }, { x: op.x2, y: op.y2 });
    } else {
      const align =
        op.align === 'center' ? PdfTextAlignment.center : op.align === 'right' ? PdfTextAlignment.right : PdfTextAlignment.left;
      graphics.drawString(
        op.text,
        font(op.size, op.bold, op.italic, op.script),
        { x: op.x, y: op.y, width: op.w, height: op.h },
        new PdfBrush(color(op.color)),
        new PdfStringFormat(align)
      );
    }
  }

  if (options.signed) {
    const names = options.signerNames ?? [];
    for (const mark of layout.marks) {
      const name = names[mark.who] ?? '';
      const text = mark.kind === 'dat' ? (options.signedOn ?? '') : mark.kind === 'ini' ? initialsOf(name) : name;
      const size = mark.kind === 'dat' ? 10 : mark.kind === 'ini' ? 16 : 18;
      graphics.drawString(
        text,
        font(size, false, false, mark.kind !== 'dat'),
        { x: mark.x + 2, y: mark.y + (mark.kind === 'dat' ? 4 : 8), width: mark.w, height: mark.h },
        new PdfBrush(color(mark.kind === 'dat' ? [22, 32, 42] : [30, 58, 138])),
        new PdfStringFormat(PdfTextAlignment.left)
      );
    }
  }

  if (options.withFields) {
    drawFields(doc, page, layout.fields, options);
  }

  const bytes = doc.save();
  doc.destroy();
  return bytes;
}

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase())
    .join('')
    .slice(0, 3);
}

/**
 * Bakes the form fields and signatures into the page content, so the result
 * can no longer be edited as a form. The signed PDF is built in a new
 * document: it holds the pages as they look, nothing else.
 */
export function flattenPdf(bytes: Uint8Array): Uint8Array {
  const doc = new PdfDocument(bytes);
  doc.flatten = true;
  const flattened = doc.save();
  doc.destroy();
  return flattened;
}
