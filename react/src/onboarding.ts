import { MAX_RECIPIENTS, RECIPIENT_COLORS } from './signing';
import { TEMPLATES, layoutTemplate, type TemplateContext } from './templates';

/**
 * The onboardings the app keeps on this device (SPEC §9.1, FR-ONBOARD).
 *
 * One onboarding is one person (a new hire or a client) with a packet of
 * documents to prepare, send for signature and collect. The records and the
 * PDF bytes live in the browser's IndexedDB; nothing leaves the device. When
 * IndexedDB is not available (some private windows), the same calls keep
 * their data in memory for the session.
 */

export type OnboardingKind = 'employee' | 'client';
export type DocStatus = 'draft' | 'out' | 'completed';
export type OnboardingStatus = 'draft' | 'out' | 'completed';

export interface Recipient {
  /** `r1`, `r2`, ... The id is part of the field names (see signing.ts). */
  id: string;
  name: string;
  /** What this person is in the packet, for example "Hiring manager". */
  role: string;
  color: string;
}

export interface OnboardingDoc {
  id: string;
  name: string;
  status: DocStatus;
  /** Recipients who have to sign. Set when the document is sent. */
  signers: string[];
  /** Recipient id to the time they finished (ISO). */
  signed: Record<string, string>;
  /** Number of fields placed on the document, counted when it was last saved. */
  fields: number;
  /** The template the document was made from, when it was. Used to suggest where fields go. */
  template?: string;
  updatedAt: string;
}

export interface AuditEntry {
  at: string;
  who: string;
  action: string;
  doc?: string;
}

export interface Onboarding {
  id: string;
  kind: OnboardingKind;
  person: string;
  /** Job title for an employee, engagement for a client. */
  role: string;
  /** The day the person starts, as typed (yyyy-mm-dd). */
  startDate: string;
  recipients: Recipient[];
  documents: OnboardingDoc[];
  audit: AuditEntry[];
  createdAt: string;
  updatedAt: string;
}

/** Which copy of a document's bytes: the one being worked on, the one first added, or the signed result. */
export type FileSlot = 'work' | 'orig' | 'final';

/* ------------------------------------------------------------------ ids */

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export const now = (): string => new Date().toISOString();

/* ------------------------------------------------------------ derived */

export function documentStatusLabel(status: DocStatus): string {
  return status === 'draft' ? 'Draft' : status === 'out' ? 'Out for signature' : 'Completed';
}

export const STATUS_LABEL: Record<OnboardingStatus, string> = {
  draft: 'Draft',
  out: 'Out for signature',
  completed: 'Completed'
};

export function onboardingStatus(onboarding: Onboarding): OnboardingStatus {
  const docs = onboarding.documents;
  if (docs.length === 0) {
    return 'draft';
  }
  // Waiting on someone wins; a packet is complete only when every document is; otherwise there is still work to prepare.
  if (docs.some((entry) => entry.status === 'out')) {
    return 'out';
  }
  return docs.every((entry) => entry.status === 'completed') ? 'completed' : 'draft';
}

/** Signatures collected against signatures asked for, over the documents that were sent. */
export function signatureProgress(onboarding: Onboarding): { signed: number; total: number } {
  let signed = 0;
  let total = 0;
  for (const entry of onboarding.documents) {
    if (entry.status === 'draft') {
      continue;
    }
    total += entry.signers.length;
    signed += entry.signers.filter((id) => entry.signed[id]).length;
  }
  return { signed, total };
}

export function pendingSigners(entry: OnboardingDoc): string[] {
  return entry.signers.filter((id) => !entry.signed[id]);
}

export function recipientName(onboarding: Onboarding, id: string): string {
  return onboarding.recipients.find((entry) => entry.id === id)?.name ?? 'Unknown';
}

/** The first free recipient id and colour, or null when the limit is reached. */
export function nextRecipientSlot(onboarding: Onboarding): { id: string; color: string } | null {
  if (onboarding.recipients.length >= MAX_RECIPIENTS) {
    return null;
  }
  let number = 1;
  while (onboarding.recipients.some((entry) => entry.id === `r${number}`)) {
    number += 1;
  }
  const used = new Set(onboarding.recipients.map((entry) => entry.color));
  const color = RECIPIENT_COLORS.find((entry) => !used.has(entry)) ?? RECIPIENT_COLORS[0];
  return { id: `r${number}`, color };
}

export function withAudit(onboarding: Onboarding, who: string, action: string, doc?: string): Onboarding {
  const at = now();
  return { ...onboarding, updatedAt: at, audit: [...onboarding.audit, { at, who, action, doc }] };
}

export function replaceDocument(
  onboarding: Onboarding,
  id: string,
  change: (entry: OnboardingDoc) => OnboardingDoc
): Onboarding {
  return {
    ...onboarding,
    updatedAt: now(),
    documents: onboarding.documents.map((entry) => (entry.id === id ? change(entry) : entry))
  };
}

/** "12 Jan 2027" from a yyyy-mm-dd string; the text as typed when it is not a date. */
export function formatDay(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : formatDate(date);
}

/** The text a date field holds, for example "Dec 23, 2026". */
export function formatDate(date: Date): string {
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/** Today as yyyy-mm-dd in the device's own time zone. */
export function today(): string {
  const date = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/* ---------------------------------------------------------------- store */

const DB_NAME = 'onboarding-desk';
const RECORDS = 'onboardings';
const FILES = 'files';

let dbPromise: Promise<IDBDatabase | null> | null = null;
const memoryRecords = new Map<string, Onboarding>();
const memoryFiles = new Map<string, Uint8Array>();

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) {
    return dbPromise;
  }

  dbPromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }

    try {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        db.createObjectStore(RECORDS, { keyPath: 'id' });
        db.createObjectStore(FILES);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

function request<T>(db: IDBDatabase, store: string, mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(store, mode);
    const result = run(transaction.objectStore(store));
    transaction.oncomplete = () => resolve(result.result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

export async function listOnboardings(): Promise<Onboarding[]> {
  const db = await openDb();
  const records = db
    ? await request<Onboarding[]>(db, RECORDS, 'readonly', (store) => store.getAll())
    : [...memoryRecords.values()];
  return records.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveOnboarding(onboarding: Onboarding): Promise<void> {
  const db = await openDb();
  if (!db) {
    memoryRecords.set(onboarding.id, onboarding);
    return;
  }
  await request(db, RECORDS, 'readwrite', (store) => store.put(onboarding));
}

const fileKey = (onboardingId: string, docId: string, slot: FileSlot) => `${onboardingId}/${docId}/${slot}`;

export async function putFile(onboardingId: string, docId: string, slot: FileSlot, bytes: Uint8Array): Promise<void> {
  const key = fileKey(onboardingId, docId, slot);
  const db = await openDb();
  if (!db) {
    memoryFiles.set(key, bytes);
    return;
  }
  await request(db, FILES, 'readwrite', (store) => store.put(bytes, key));
}

export async function getFile(onboardingId: string, docId: string, slot: FileSlot): Promise<Uint8Array | null> {
  const key = fileKey(onboardingId, docId, slot);
  const db = await openDb();
  if (!db) {
    return memoryFiles.get(key) ?? null;
  }
  const value = await request<Uint8Array | undefined>(db, FILES, 'readonly', (store) => store.get(key));
  return value ?? null;
}

export async function deleteDocumentFiles(onboardingId: string, docId: string): Promise<void> {
  const slots: FileSlot[] = ['work', 'orig', 'final'];
  const db = await openDb();
  for (const slot of slots) {
    const key = fileKey(onboardingId, docId, slot);
    if (!db) {
      memoryFiles.delete(key);
    } else {
      await request(db, FILES, 'readwrite', (store) => store.delete(key));
    }
  }
}

export async function deleteOnboarding(onboarding: Onboarding): Promise<void> {
  for (const entry of onboarding.documents) {
    await deleteDocumentFiles(onboarding.id, entry.id);
  }
  const db = await openDb();
  if (!db) {
    memoryRecords.delete(onboarding.id);
    return;
  }
  await request(db, RECORDS, 'readwrite', (store) => store.delete(onboarding.id));
}

/* ------------------------------------------------------------- creation */

export interface NewOnboardingInput {
  kind: OnboardingKind;
  person: string;
  role: string;
  startDate: string;
  sender: string;
}

/** The two people every onboarding starts with: whoever prepares it, and the person it is for. */
export function createOnboarding(input: NewOnboardingInput): Onboarding {
  const at = now();
  const senderRole = input.kind === 'employee' ? 'Hiring manager' : 'Account manager';
  const personRole = input.kind === 'employee' ? 'New hire' : 'Client';

  return {
    id: newId(),
    kind: input.kind,
    person: input.person,
    role: input.role,
    startDate: input.startDate,
    recipients: [
      { id: 'r1', name: input.sender, role: senderRole, color: RECIPIENT_COLORS[0] },
      { id: 'r2', name: input.person, role: personRole, color: RECIPIENT_COLORS[1] }
    ],
    documents: [],
    audit: [{ at, who: input.sender, action: 'Created the onboarding' }],
    createdAt: at,
    updatedAt: at
  };
}

export function newDocumentEntry(name: string, template?: string): OnboardingDoc {
  return { id: newId(), name, status: 'draft', signers: [], signed: {}, fields: 0, template, updatedAt: now() };
}

/* -------------------------------------------------------------- samples */

/** What a template needs to know about an onboarding. */
export function templateContext(onboarding: Onboarding): TemplateContext {
  return {
    person: onboarding.person,
    role: onboarding.role,
    startDate: formatDay(onboarding.startDate),
    sender: onboarding.recipients[0]?.name ?? ''
  };
}

export function buildOptions(onboarding: Onboarding) {
  return {
    recipientIds: onboarding.recipients.map((entry) => entry.id),
    colors: onboarding.recipients.map((entry) => entry.color)
  };
}

const daysFromNow = (days: number): Date => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
};

const dayText = (date: Date): string => {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/**
 * Five invented onboardings for looking around: one still to prepare, three
 * with documents out for signature, and one that is complete. Every name in
 * them is made up.
 */
export async function createSamples(): Promise<Onboarding[]> {
  const { buildTemplate } = await import('./pdfbuild');
  const made: Onboarding[] = [];

  const addDoc = async (onboarding: Onboarding, templateId: string, how: 'draft' | 'out' | 'completed', when: Date) => {
    const info = TEMPLATES.find((entry) => entry.id === templateId);
    if (!info) {
      return onboarding;
    }

    const context = templateContext(onboarding);
    const options = buildOptions(onboarding);
    const entry = newDocumentEntry(info.fileName, templateId);
    const plain = buildTemplate(templateId, context, options);
    // Only the people who have something to fill in or sign on this template are asked to.
    const involved = new Set(layoutTemplate(templateId, context).fields.map((planned) => planned.who));
    const signers = options.recipientIds.filter((_, index) => involved.has(index));
    await putFile(onboarding.id, entry.id, 'orig', plain);

    if (how === 'draft') {
      await putFile(onboarding.id, entry.id, 'work', plain);
      return { ...onboarding, documents: [...onboarding.documents, entry] };
    }

    if (how === 'out') {
      const prepared = buildTemplate(templateId, context, { ...options, withFields: true });
      await putFile(onboarding.id, entry.id, 'work', prepared);
      return {
        ...onboarding,
        documents: [...onboarding.documents, { ...entry, status: 'out' as const, signers, fields: 0 }]
      };
    }

    const signedOn = formatDay(dayText(when));
    const signed = buildTemplate(templateId, context, {
      ...options,
      signed: true,
      signerNames: onboarding.recipients.map((person) => person.name),
      signedOn
    });
    await putFile(onboarding.id, entry.id, 'work', signed);
    await putFile(onboarding.id, entry.id, 'final', signed);
    const at = when.toISOString();
    const earlier = new Date(when.getTime() - 24 * 60 * 60 * 1000).toISOString();
    return {
      ...onboarding,
      documents: [
        ...onboarding.documents,
        { ...entry, status: 'completed' as const, signers, signed: Object.fromEntries(signers.map((id, index) => [id, index === 0 ? earlier : at])), fields: 0 }
      ]
    };
  };

  const log = (onboarding: Onboarding, entries: Array<[number, string, string, string?]>): Onboarding => {
    const stamp = (days: number) => daysFromNow(days).toISOString();
    const base = onboarding.audit.slice(0, 1).map((entry) => ({ ...entry, at: stamp(entries[0]?.[0] ?? 0) }));
    return {
      ...onboarding,
      createdAt: base[0]?.at ?? onboarding.createdAt,
      updatedAt: stamp(entries[entries.length - 1]?.[0] ?? 0),
      audit: [...base, ...entries.slice(1).map(([days, who, action, doc]) => ({ at: stamp(days), who, action, doc }))]
    };
  };

  // 1. Employee, nothing prepared yet.
  let maya = createOnboarding({ kind: 'employee', person: 'Maya Patel', role: 'Software Engineer', startDate: dayText(daysFromNow(14)), sender: 'Alex Rivera' });
  maya = await addDoc(maya, 'offer-letter', 'draft', daysFromNow(-1));
  maya = await addDoc(maya, 'confidentiality', 'draft', daysFromNow(-1));
  maya = await addDoc(maya, 'direct-deposit', 'draft', daysFromNow(-1));
  maya = log(maya, [
    [-1, 'Alex Rivera', 'Created the onboarding'],
    [-1, 'Alex Rivera', 'Added', 'Offer letter.pdf'],
    [-1, 'Alex Rivera', 'Added', 'Confidentiality agreement.pdf'],
    [-1, 'Alex Rivera', 'Added', 'Pay and emergency contact form.pdf']
  ]);

  // 2. Employee, sent and waiting for signatures.
  let daniel = createOnboarding({ kind: 'employee', person: 'Daniel Okafor', role: 'Sales Associate', startDate: dayText(daysFromNow(9)), sender: 'Alex Rivera' });
  daniel = await addDoc(daniel, 'offer-letter', 'out', daysFromNow(-2));
  daniel = await addDoc(daniel, 'direct-deposit', 'out', daysFromNow(-2));
  daniel = log(daniel, [
    [-3, 'Alex Rivera', 'Created the onboarding'],
    [-3, 'Alex Rivera', 'Added', 'Offer letter.pdf'],
    [-3, 'Alex Rivera', 'Added', 'Pay and emergency contact form.pdf'],
    [-2, 'Alex Rivera', 'Sent for signature', 'Offer letter.pdf'],
    [-2, 'Alex Rivera', 'Sent for signature', 'Pay and emergency contact form.pdf']
  ]);

  // 3. Client, both documents signed: the completed example.
  let priya = createOnboarding({ kind: 'client', person: 'Priya Raman', role: 'Website redesign', startDate: dayText(daysFromNow(3)), sender: 'Jordan Lee' });
  priya = await addDoc(priya, 'service-agreement', 'completed', daysFromNow(-2));
  priya = await addDoc(priya, 'data-consent', 'completed', daysFromNow(-2));
  priya = log(priya, [
    [-6, 'Jordan Lee', 'Created the onboarding'],
    [-6, 'Jordan Lee', 'Added', 'Service agreement.pdf'],
    [-6, 'Jordan Lee', 'Added', 'Data consent form.pdf'],
    [-5, 'Jordan Lee', 'Sent for signature', 'Service agreement.pdf'],
    [-5, 'Jordan Lee', 'Sent for signature', 'Data consent form.pdf'],
    [-3, 'Jordan Lee', 'Signed', 'Service agreement.pdf'],
    [-2, 'Priya Raman', 'Signed', 'Service agreement.pdf'],
    [-2, 'Onboarding Desk', 'Completed the signed copy of', 'Service agreement.pdf'],
    [-2, 'Priya Raman', 'Signed', 'Data consent form.pdf'],
    [-2, 'Onboarding Desk', 'Completed the signed copy of', 'Data consent form.pdf']
  ]);

  // 4. Employee, a full packet of three documents out for signature.
  let liam = createOnboarding({ kind: 'employee', person: 'Liam Chen', role: 'Product Designer', startDate: dayText(daysFromNow(21)), sender: 'Alex Rivera' });
  liam = await addDoc(liam, 'offer-letter', 'out', daysFromNow(-1));
  liam = await addDoc(liam, 'confidentiality', 'out', daysFromNow(-1));
  liam = await addDoc(liam, 'direct-deposit', 'out', daysFromNow(-1));
  liam = log(liam, [
    [-2, 'Alex Rivera', 'Created the onboarding'],
    [-2, 'Alex Rivera', 'Added', 'Offer letter.pdf'],
    [-2, 'Alex Rivera', 'Added', 'Confidentiality agreement.pdf'],
    [-2, 'Alex Rivera', 'Added', 'Pay and emergency contact form.pdf'],
    [-1, 'Alex Rivera', 'Sent for signature', 'Offer letter.pdf'],
    [-1, 'Alex Rivera', 'Sent for signature', 'Confidentiality agreement.pdf'],
    [-1, 'Alex Rivera', 'Sent for signature', 'Pay and emergency contact form.pdf']
  ]);

  // 5. Client, agreement, consent and intake form out for signature.
  let amara = createOnboarding({ kind: 'client', person: 'Amara Okoye', role: 'Mobile app build', startDate: dayText(daysFromNow(6)), sender: 'Jordan Lee' });
  amara = await addDoc(amara, 'service-agreement', 'out', daysFromNow(0));
  amara = await addDoc(amara, 'data-consent', 'out', daysFromNow(0));
  amara = await addDoc(amara, 'intake-form', 'out', daysFromNow(0));
  amara = log(amara, [
    [-1, 'Jordan Lee', 'Created the onboarding'],
    [-1, 'Jordan Lee', 'Added', 'Service agreement.pdf'],
    [-1, 'Jordan Lee', 'Added', 'Data consent form.pdf'],
    [-1, 'Jordan Lee', 'Added', 'Client intake form.pdf'],
    [0, 'Jordan Lee', 'Sent for signature', 'Service agreement.pdf'],
    [0, 'Jordan Lee', 'Sent for signature', 'Data consent form.pdf'],
    [0, 'Jordan Lee', 'Sent for signature', 'Client intake form.pdf']
  ]);

  for (const entry of [maya, daniel, priya, liam, amara]) {
    await saveOnboarding(entry);
    made.push(entry);
  }

  return made;
}
