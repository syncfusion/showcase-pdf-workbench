import { PdfDocument, PdfSignatureField } from '@syncfusion/ej2-pdf';

/**
 * Document properties of a PDF, and the "clean copy" that removes them.
 *
 * Why the clean copy is built in a new document: `PdfDocument.save()` appends
 * its changes to the original file (an incremental update). Blanking Title or
 * Author on the opened file therefore reads back as empty, but the old values
 * stay in the saved bytes. Pages imported into a new `PdfDocument` carry none
 * of the old file-level data (Info fields, custom keys, dates, XMP,
 * attachments), and the result is checked below, in the bytes themselves.
 *
 * Everything runs in memory. Property values and bytes are never logged,
 * stored or sent anywhere (SPEC FR-METADATA AC6).
 */

/** Read-only view of the file-level properties. See SPEC §9.1. */
export interface DocProperties {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  language: string;
  creationDate: Date | null;
  modificationDate: Date | null;
  /** Number of non-standard keys in the document information. */
  customProperties: number;
  /** True when the embedded XMP metadata carries a title, author, description or subject. */
  xmp: boolean;
  /** Number of files attached inside the PDF. */
  attachments: number;
}

/** The outcome of a clean copy. Lists hold property names, never values. */
export interface ClearResult {
  bytes: Uint8Array;
  cleared: string[];
  notCleared: string[];
  /** True when the original had a signature field with a signature in it. The copy is a new file, so that signature no longer verifies. */
  signed: boolean;
}

/** Shortest value (in characters) searched for in the saved bytes; shorter ones, such as "en-US", would give false hits. */
const MIN_SCAN_LENGTH = 5;

function text(value: string | undefined | null): string {
  return typeof value === 'string' ? value.trim() : '';
}

function readOpen(doc: PdfDocument): DocProperties {
  const info = doc.getDocumentInformation(false);
  const dc = info.xmpMetadata?.dublinCoreSchema;
  const custom = info.customMetadata?._customData?.size ?? 0;
  const xmp =
    !!dc &&
    (Object.keys(dc.title ?? {}).length > 0 ||
      Object.keys(dc.description ?? {}).length > 0 ||
      (dc.creator ?? []).length > 0 ||
      (dc.subject ?? []).length > 0);
  return {
    title: text(info.title),
    author: text(info.author),
    subject: text(info.subject),
    keywords: text(info.keywords),
    creator: text(info.creator),
    producer: text(info.producer),
    language: text(info.language),
    creationDate: info.creationDate ?? null,
    modificationDate: info.modificationDate ?? null,
    customProperties: custom,
    xmp,
    attachments: doc.attachments.count
  };
}

/** Reads the document properties from PDF bytes. The bytes are not changed. */
export function readProperties(bytes: Uint8Array): DocProperties {
  const doc = new PdfDocument(bytes);
  try {
    return readOpen(doc);
  } finally {
    doc.destroy();
  }
}

/** The text values worth looking for in the saved bytes, by property name. */
function scanTargets(doc: PdfDocument): Array<{ name: string; values: string[] }> {
  const info = doc.getDocumentInformation(false);
  const dc = info.xmpMetadata?.dublinCoreSchema;
  const xmpValues = dc
    ? [
        ...Object.values(dc.title ?? {}),
        ...Object.values(dc.description ?? {}),
        ...(dc.creator ?? []),
        ...(dc.subject ?? [])
      ]
    : [];
  const customValues: string[] = [];
  info.customMetadata?._customData?.forEach((value) => customValues.push(value));
  return [
    { name: 'Title', values: [text(info.title)] },
    { name: 'Author', values: [text(info.author)] },
    { name: 'Subject', values: [text(info.subject)] },
    { name: 'Keywords', values: [text(info.keywords)] },
    { name: 'Creator', values: [text(info.creator)] },
    { name: 'Producer', values: [text(info.producer)] },
    { name: 'Custom properties', values: customValues.map(text) },
    { name: 'XMP metadata', values: xmpValues.map(text) }
  ]
    .map((target) => ({ ...target, values: target.values.filter((v) => v.length >= MIN_SCAN_LENGTH) }))
    .filter((target) => target.values.length > 0);
}

/** `value` as the bytes of a PDF text string in UTF-16BE, read as Latin-1 characters. */
function utf16beAsLatin1(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    out += String.fromCharCode(code >> 8, code & 0xff);
  }
  return out;
}

/** True when `bytes` contain `value` as plain text or as a UTF-16BE PDF string. */
function containsText(latin1: string, value: string): boolean {
  return latin1.includes(value) || latin1.includes(utf16beAsLatin1(value));
}

interface Shape {
  pages: Array<{ width: number; height: number }>;
  fields: number;
}

function shapeOf(doc: PdfDocument): Shape {
  const pages: Shape['pages'] = [];
  for (let i = 0; i < doc.pageCount; i++) {
    const size = doc.getPage(i).size;
    pages.push({ width: size.width, height: size.height });
  }
  return { pages, fields: doc.form.count };
}

/** True when a signature field of the document holds a signature. */
function hasSignature(doc: PdfDocument): boolean {
  for (let i = 0; i < doc.form.count; i++) {
    const field = doc.form.fieldAt(i);
    if (field instanceof PdfSignatureField && field.isSigned) {
      return true;
    }
  }
  return false;
}

function sameShape(a: Shape, b: Shape): boolean {
  return (
    a.fields === b.fields &&
    a.pages.length === b.pages.length &&
    a.pages.every(
      (page, i) => Math.abs(page.width - b.pages[i].width) < 0.5 && Math.abs(page.height - b.pages[i].height) < 0.5
    )
  );
}

/** Property names that had a value before and still show one in `after`. */
function remaining(before: DocProperties, after: DocProperties): string[] {
  const names: string[] = [];
  const check = (name: string, had: boolean, has: boolean) => {
    if (had && has) {
      names.push(name);
    }
  };
  check('Title', !!before.title, !!after.title);
  check('Author', !!before.author, !!after.author);
  check('Subject', !!before.subject, !!after.subject);
  check('Keywords', !!before.keywords, !!after.keywords);
  check('Creator', !!before.creator, !!after.creator);
  check('Producer', !!before.producer, !!after.producer);
  check('Language', !!before.language, !!after.language);
  check('Created', !!before.creationDate, !!after.creationDate);
  check('Modified', !!before.modificationDate, !!after.modificationDate);
  check('Custom properties', before.customProperties > 0, after.customProperties > 0);
  check('XMP metadata', before.xmp, after.xmp);
  check('Attachments', before.attachments > 0, after.attachments > 0);
  return names;
}

/** Property names that had a value in `before`. */
function present(before: DocProperties): string[] {
  const names: string[] = [];
  const add = (name: string, had: boolean) => {
    if (had) {
      names.push(name);
    }
  };
  add('Title', !!before.title);
  add('Author', !!before.author);
  add('Subject', !!before.subject);
  add('Keywords', !!before.keywords);
  add('Creator', !!before.creator);
  add('Producer', !!before.producer);
  add('Language', !!before.language);
  add('Created', !!before.creationDate);
  add('Modified', !!before.modificationDate);
  add('Custom properties', before.customProperties > 0);
  add('XMP metadata', before.xmp);
  add('Attachments', before.attachments > 0);
  return names;
}

/**
 * Returns a copy of the document without its file-level properties and
 * attachments: the pages and form fields are imported into a new document,
 * saved, and then checked.
 *
 * The check has two parts. The saved copy is read again, and its pages and
 * form fields must match the original (a mismatch throws). Then the saved
 * bytes are searched for the old text values; one that is still there is
 * reported as not cleared. That search can also flag a value that appears
 * again in the page text itself, which is the safe direction to be wrong in.
 *
 * Not carried over because they are not pages or form fields: bookmarks,
 * document-level scripts and layers. Annotations (including their authors and
 * comment text) stay, because they are page content.
 */
export function clearProperties(bytes: Uint8Array): ClearResult {
  const source = new PdfDocument(bytes);
  const target = new PdfDocument();
  try {
    const before = readOpen(source);
    const targets = scanTargets(source);
    const shape = shapeOf(source);
    const signed = hasSignature(source);
    if (source.pageCount === 0) {
      throw new Error('the document has no pages');
    }
    target.importPageRange(source, 0, source.pageCount - 1);
    const saved = target.save();

    const check = new PdfDocument(saved);
    let after: DocProperties;
    try {
      if (!sameShape(shape, shapeOf(check))) {
        throw new Error('the cleaned copy does not match the original pages or form fields');
      }
      after = readOpen(check);
    } finally {
      check.destroy();
    }

    const notCleared = new Set(remaining(before, after));
    let latin1 = '';
    for (let i = 0; i < saved.length; i += 0x8000) {
      latin1 += String.fromCharCode.apply(null, Array.from(saved.subarray(i, i + 0x8000)));
    }
    for (const { name, values } of targets) {
      if (values.some((value) => containsText(latin1, value))) {
        notCleared.add(name);
      }
    }
    const cleared = present(before).filter((name) => !notCleared.has(name));
    return { bytes: saved, cleared, notCleared: Array.from(notCleared), signed };
  } finally {
    // The source must outlive the save: imported pages read from it.
    target.destroy();
    source.destroy();
  }
}
