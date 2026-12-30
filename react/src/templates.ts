import type { OnboardingKind } from './onboarding';
import type { FieldKind } from './signing';

/**
 * The sample documents an onboarding can start from (SPEC FR-DOCS).
 *
 * Each template is plain data. `layoutTemplate` turns it into drawing steps
 * and a plan of where the form fields go, using one fixed A4 page; pdfbuild.ts
 * draws it and the Prepare step reads the same plan for "Place suggested
 * fields". The wording is invented for the demonstration and is not legal
 * advice; it says so on every page.
 */

export interface TemplateContext {
  person: string;
  role: string;
  startDate: string;
  /** Whoever prepares the packet. */
  sender: string;
}

export interface TemplateInfo {
  id: string;
  kind: OnboardingKind;
  title: string;
  description: string;
  /** File name used when the document is added to an onboarding. */
  fileName: string;
}

interface Signer {
  /** Index into the onboarding's recipients (0 is the sender, 1 the person). */
  who: number;
  label: string;
  initials?: boolean;
}

interface TemplateDef extends TemplateInfo {
  banner: string;
  paragraphs: (c: TemplateContext) => { heading?: string; text: string }[];
  inputs?: { label: string; who: number }[];
  checks?: { label: string; who: number }[];
  signers: Signer[];
}

export const PAGE_WIDTH = 595;
export const PAGE_HEIGHT = 842;
const MARGIN = 56;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const ORG = 'Northwind Studio (sample company)';

const DEFS: TemplateDef[] = [
  {
    id: 'offer-letter',
    kind: 'employee',
    title: 'Offer letter',
    description: 'Role, start date and terms, signed by the hiring manager and the new hire',
    fileName: 'Offer letter.pdf',
    banner: 'Offer of employment',
    paragraphs: (c) => [
      { text: `Dear ${c.person},` },
      {
        text: `We are pleased to offer you the position of ${c.role} at ${ORG}. Your start date will be ${c.startDate}, and you will report to ${c.sender}.`
      },
      {
        heading: 'Terms of the offer',
        text: 'Pay, working hours, leave and benefits are set out in the compensation schedule that comes with this letter. This offer depends on the completion of the onboarding documents in this packet.'
      },
      {
        heading: 'Accepting this offer',
        text: 'To accept, sign and date below. Please return the signed letter within five working days. If you have questions before then, contact the hiring manager.'
      }
    ],
    signers: [
      { who: 0, label: 'Hiring manager signature' },
      { who: 1, label: 'New hire signature' }
    ]
  },
  {
    id: 'confidentiality',
    kind: 'employee',
    title: 'Confidentiality agreement',
    description: 'Signature and initials from the new hire, countersigned',
    fileName: 'Confidentiality agreement.pdf',
    banner: 'Confidentiality agreement',
    paragraphs: (c) => [
      {
        text: `This agreement is between ${ORG} and ${c.person}, who joins as ${c.role}. It starts on ${c.startDate}.`
      },
      {
        heading: '1. What is confidential',
        text: 'Information that the company shares with you, or that you learn through your work, and that is not public: plans, customer details, pricing, source material and internal documents.'
      },
      {
        heading: '2. Your promise',
        text: 'You will use confidential information only to do your work, keep it safe, and not share it with anyone outside the company without written permission.'
      },
      {
        heading: '3. When you leave',
        text: 'You will return or delete confidential material when your employment ends. This promise continues after you leave.'
      }
    ],
    signers: [
      { who: 1, label: 'New hire signature', initials: true },
      { who: 0, label: 'Company representative signature' }
    ]
  },
  {
    id: 'direct-deposit',
    kind: 'employee',
    title: 'Pay and emergency contact form',
    description: 'Text fields, a confirmation checkbox and a signature for the new hire',
    fileName: 'Pay and emergency contact form.pdf',
    banner: 'Pay and emergency contact details',
    paragraphs: (c) => [
      {
        text: `${c.person}, please fill in the details below before ${c.startDate}. Use the details of an account in your own name. These example fields hold no real data.`
      }
    ],
    inputs: [
      { label: 'Bank name', who: 1 },
      { label: 'Account holder name', who: 1 },
      { label: 'Emergency contact name', who: 1 },
      { label: 'Emergency contact phone', who: 1 }
    ],
    checks: [{ label: 'I confirm that these details are correct.', who: 1 }],
    signers: [{ who: 1, label: 'New hire signature' }]
  },
  {
    id: 'service-agreement',
    kind: 'client',
    title: 'Service agreement',
    description: 'Scope and terms, signed by the account manager and the client',
    fileName: 'Service agreement.pdf',
    banner: 'Service agreement',
    paragraphs: (c) => [
      {
        text: `This agreement is between ${ORG} and ${c.person} for the engagement "${c.role}", starting ${c.startDate}.`
      },
      {
        heading: 'Scope',
        text: 'The work, the people involved and the dates are described in the statement of work that comes with this agreement. Changes to the scope are agreed in writing by both sides.'
      },
      {
        heading: 'Fees and payment',
        text: 'Fees and the payment schedule are listed in the statement of work. Invoices are sent to the contact named by the client.'
      },
      {
        heading: 'Ending the agreement',
        text: 'Either side may end the agreement with written notice. Work done up to that day is still paid for.'
      }
    ],
    signers: [
      { who: 0, label: 'Account manager signature' },
      { who: 1, label: 'Client signature' }
    ]
  },
  {
    id: 'data-consent',
    kind: 'client',
    title: 'Data consent form',
    description: 'A checkbox and a signature for the client',
    fileName: 'Data consent form.pdf',
    banner: 'Consent to use your information',
    paragraphs: (c) => [
      {
        text: `${c.person}, we keep the information you give us during "${c.role}" in order to deliver the work and to contact you about it.`
      },
      {
        heading: 'What we do with it',
        text: 'We use it only for this engagement, keep it for as long as the work needs it, and do not sell it. You can ask to see it or to have it removed.'
      }
    ],
    checks: [
      { label: 'I agree that my information is used as described above.', who: 1 },
      { label: 'I agree to be contacted about this engagement.', who: 1 }
    ],
    signers: [{ who: 1, label: 'Client signature' }]
  },
  {
    id: 'intake-form',
    kind: 'client',
    title: 'Client intake form',
    description: 'Text fields for the client, then a signature',
    fileName: 'Client intake form.pdf',
    banner: 'Client intake',
    paragraphs: (c) => [
      { text: `${c.person}, a few details help us start "${c.role}" well. These example fields hold no real data.` }
    ],
    inputs: [
      { label: 'Organisation', who: 1 },
      { label: 'Main contact', who: 1 },
      { label: 'Contact phone', who: 1 },
      { label: 'Preferred way to be contacted', who: 1 }
    ],
    signers: [{ who: 1, label: 'Client signature' }]
  }
];

export const TEMPLATES: TemplateInfo[] = DEFS.map(({ id, kind, title, description, fileName }) => ({
  id,
  kind,
  title,
  description,
  fileName
}));

export function templatesFor(kind: OnboardingKind): TemplateInfo[] {
  return TEMPLATES.filter((entry) => entry.kind === kind);
}

/* --------------------------------------------------------------- layout */

export type RGB = [number, number, number];

export type DrawOp =
  | { op: 'rect'; x: number; y: number; w: number; h: number; fill: RGB }
  | { op: 'line'; x1: number; y1: number; x2: number; y2: number; color: RGB; width: number }
  | {
      op: 'text';
      x: number;
      y: number;
      w: number;
      h: number;
      text: string;
      size: number;
      bold?: boolean;
      italic?: boolean;
      script?: boolean;
      color: RGB;
      align?: 'left' | 'center' | 'right';
    };

/** A form field the template suggests, in PDF points from the top left of the page. */
export interface PlannedField {
  who: number;
  kind: FieldKind;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TemplateLayout {
  ops: DrawOp[];
  fields: PlannedField[];
  /** Where a signature, date or initials go when the sample is drawn already signed. */
  marks: PlannedField[];
}

const INK: RGB = [22, 32, 42];
const MUTED: RGB = [91, 107, 120];
const BAND: RGB = [10, 107, 98];
const WHITE: RGB = [255, 255, 255];

/** Height of wrapped text, estimated from the average width of a Helvetica character. */
function textHeight(text: string, size: number, width: number): number {
  const perLine = Math.max(1, Math.floor(width / (size * 0.5)));
  const lines = Math.max(1, Math.ceil(text.length / perLine));
  return lines * size * 1.4;
}

export function layoutTemplate(id: string, context: TemplateContext): TemplateLayout {
  const def = DEFS.find((entry) => entry.id === id);
  if (!def) {
    throw new Error(`Unknown template: ${id}`);
  }

  const ops: DrawOp[] = [];
  const fields: PlannedField[] = [];
  const marks: PlannedField[] = [];

  ops.push({ op: 'rect', x: 0, y: 0, w: PAGE_WIDTH, h: 84, fill: BAND });
  ops.push({ op: 'text', x: MARGIN, y: 22, w: CONTENT_WIDTH, h: 14, text: ORG, size: 9, color: [204, 251, 241] });
  ops.push({ op: 'text', x: MARGIN, y: 40, w: CONTENT_WIDTH, h: 30, text: def.banner, size: 22, bold: true, color: WHITE });

  let y = 116;

  for (const block of def.paragraphs(context)) {
    if (block.heading) {
      ops.push({ op: 'text', x: MARGIN, y, w: CONTENT_WIDTH, h: 16, text: block.heading, size: 11, bold: true, color: INK });
      y += 18;
    }
    const height = textHeight(block.text, 10, CONTENT_WIDTH);
    ops.push({ op: 'text', x: MARGIN, y, w: CONTENT_WIDTH, h: height, text: block.text, size: 10, color: INK });
    y += height + 12;
  }

  y += 6;

  for (const input of def.inputs ?? []) {
    ops.push({ op: 'text', x: MARGIN, y: y + 5, w: 170, h: 14, text: input.label, size: 10, color: INK });
    ops.push({ op: 'line', x1: MARGIN + 180, y1: y + 24, x2: PAGE_WIDTH - MARGIN, y2: y + 24, color: MUTED, width: 0.6 });
    fields.push({ who: input.who, kind: 'txt', x: MARGIN + 180, y, w: CONTENT_WIDTH - 180, h: 22 });
    y += 36;
  }

  for (const check of def.checks ?? []) {
    ops.push({ op: 'text', x: MARGIN + 26, y: y + 2, w: CONTENT_WIDTH - 26, h: 14, text: check.label, size: 10, color: INK });
    fields.push({ who: check.who, kind: 'chk', x: MARGIN, y, w: 14, h: 14 });
    y += 28;
  }

  y = Math.max(y + 18, 520);

  for (const signer of def.signers) {
    const signature: PlannedField = { who: signer.who, kind: 'sig', x: MARGIN, y, w: 190, h: 34 };
    const date: PlannedField = { who: signer.who, kind: 'dat', x: MARGIN + 220, y: y + 12, w: 100, h: 22 };

    ops.push({ op: 'line', x1: MARGIN, y1: y + 38, x2: MARGIN + 190, y2: y + 38, color: INK, width: 0.8 });
    ops.push({ op: 'text', x: MARGIN, y: y + 42, w: 190, h: 12, text: signer.label, size: 8, color: MUTED });
    ops.push({ op: 'line', x1: MARGIN + 220, y1: y + 38, x2: MARGIN + 320, y2: y + 38, color: INK, width: 0.8 });
    ops.push({ op: 'text', x: MARGIN + 220, y: y + 42, w: 100, h: 12, text: 'Date', size: 8, color: MUTED });

    fields.push(signature, date);
    marks.push(signature, date);

    if (signer.initials) {
      const initials: PlannedField = { who: signer.who, kind: 'ini', x: MARGIN + 350, y, w: 60, h: 34 };
      ops.push({ op: 'line', x1: MARGIN + 350, y1: y + 38, x2: MARGIN + 410, y2: y + 38, color: INK, width: 0.8 });
      ops.push({ op: 'text', x: MARGIN + 350, y: y + 42, w: 60, h: 12, text: 'Initials', size: 8, color: MUTED });
      fields.push(initials);
      marks.push(initials);
    }

    y += 76;
  }

  ops.push({ op: 'line', x1: MARGIN, y1: 796, x2: PAGE_WIDTH - MARGIN, y2: 796, color: [214, 221, 227], width: 0.6 });
  ops.push({
    op: 'text',
    x: MARGIN,
    y: 802,
    w: CONTENT_WIDTH,
    h: 12,
    text: 'Sample document for demonstration only. It is not legal advice.',
    size: 8,
    color: MUTED,
    align: 'center'
  });

  return { ops, fields, marks };
}

/** Points to the viewer's page units (96 per inch against 72). */
export const POINTS_TO_VIEWER = 96 / 72;
