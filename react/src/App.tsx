import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
// Types only: the viewer package itself is loaded lazily with the editor.
import type {
  AnnotationChangedEventArgs,
  DownloadStartEventArgs,
  ExportFailureEventArgs,
  ExportStartEventArgs,
  ExportSuccessEventArgs,
  FormFieldClickArgs,
  FormFieldSelectArgs,
  LoadEventArgs,
  LoadFailedEventArgs,
  PageOrganizerSavedEventArgs,
  PdfViewerComponent,
  PrintStartEventArgs,
  ToolbarItem
} from '@syncfusion/ej2-react-pdfviewer';
import { inTauri, isPhone, sampleDocumentUrl, sampleDocumentUrlPii, viewerResourceUrl } from './platform';
import { getNativeFeatures, onOpenFile, printPdf, saveFile, takeStartupFile } from './native';
import {
  applyMode,
  clearTermSearch,
  closeFeatureToolbars,
  closeOverlays,
  countFillableFields,
  countMatches,
  currentMode,
  documentBytes,
  fixToolbarLabels,
  focusNextEmptyField,
  hasMarkedRedactions,
  hideAppControlledToolbarItems,
  isCommentsPanelOpen,
  isCommentsPanelSupported,
  openOrganizer,
  pageTexts,
  searchForTerm,
  startSignature,
  toggleThumbnails
} from './viewer-modes';
import type { EditMode } from './viewer-modes';
import {
  baseName,
  bytesToBase64,
  downloadBytes,
  fetchToDocFile,
  fileToDocFile,
  type DocFile
} from './doc';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { PropertiesDialog, type PropertiesDialogState } from './ui/PropertiesDialog';
import { Rail, type RailItem } from './ui/Rail';
import { SanitizeFlow, type SanitizeStep, type TermResult } from './ui/SanitizeFlow';
import { SignBar } from './ui/SignBar';
import { StartScreen, type StartTask } from './ui/StartScreen';
import { TopBar } from './ui/TopBar';
import {
  buildOptions,
  createOnboarding,
  createSamples,
  deleteDocumentFiles,
  deleteOnboarding,
  formatDate,
  formatDay,
  getFile,
  listOnboardings,
  newDocumentEntry,
  nextRecipientSlot,
  now,
  putFile,
  replaceDocument,
  saveOnboarding,
  templateContext,
  today,
  withAudit,
  type NewOnboardingInput,
  type Onboarding
} from './onboarding';
import { TEMPLATES } from './templates';
import { parseFieldName, type FieldKind, type ViewerField } from './signing';
import {
  addField,
  allFields,
  assignField,
  countFields,
  fieldBox,
  finishRecipient,
  focusRemaining,
  pagePoint,
  placeSuggested,
  recipientProgress,
  remainingFields,
  removeField,
  setDesigning,
  setFieldValue,
  showToRecipient,
  type FieldBox,
  type RecipientLook
} from './viewer-fields';
import { APP_NAME, Dashboard } from './ui/Dashboard';
import { NewOnboardingDialog } from './ui/NewOnboardingDialog';
import { RequestDialog } from './ui/RequestDialog';
import { OnboardingDetail } from './ui/OnboardingDetail';
import { FinalBar, PrepareBar, SigningBar } from './ui/WorkflowBar';

/*
 * The editor and Compare are loaded when they are first needed, so the start
 * screen does not wait for the PDF Viewer. Both share the viewer package.
 */
const loadEditor = () => import('./ui/PdfEditor');
const PdfEditor = lazy(loadEditor);
const CompareView = lazy(() => import('./ui/CompareView'));
const DateFieldPicker = lazy(() => import('./ui/DateFieldPicker'));

type Screen = 'dashboard' | 'detail' | 'start' | 'editor' | 'compare';

/**
 * What the top bar says about the open document. Nothing is kept by the app
 * itself: the only way to keep edits is to export a copy.
 */
type SaveStatus = 'clean' | 'edited' | 'exported';

const STATUS_TEXT: Record<SaveStatus, string> = {
  clean: 'No changes',
  edited: 'Edited · not saved',
  exported: inTauri ? 'Copy saved · original unchanged' : 'Copy downloaded · original unchanged'
};

interface ConfirmRequest {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** Syncfusion button class of the confirming button. Defaults to the red one used for discarding. */
  confirmCss?: string;
  run: () => void;
}

const VIEWER_ID = 'pdf-viewer';

/**
 * A document of an onboarding that is open in the editor. While one is open the
 * rail and the viewer's own open, annotate and download buttons are left out,
 * so the only way through is the bar for that step (SPEC §7, FR-PREPARE, FR-SIGN).
 */
type Workflow =
  | { kind: 'prepare'; onboardingId: string; docId: string }
  | { kind: 'sign'; onboardingId: string; docId: string; recipientId: string }
  | { kind: 'final'; onboardingId: string; docId: string };

/** The name last typed as "you" in the new onboarding dialog. */
const SENDER_KEY = 'onboarding-desk.sender';

function rememberedSender(): string {
  try {
    return window.localStorage.getItem(SENDER_KEY) ?? '';
  } catch {
    return '';
  }
}

const TOOLBAR_ITEMS: ToolbarItem[] = [
  'OpenOption',
  'UndoRedoTool',
  'PageNavigationTool',
  'MagnificationTool',
  'PanTool',
  'SelectionTool',
  'CommentTool',
  'SearchOption',
  'AnnotationEditTool',
  'FormDesignerEditTool',
  'RedactionEditTool',
  'OrganizePagesTool',
  'PrintOption',
  'DownloadOption'
];

/*
 * The steps of an onboarding document keep the editor tools (annotate, redact,
 * organize) but not Open or the form designer: the packet owns which file is
 * open, and fields are placed from the Prepare bar.
 */
const WORKFLOW_TOOLBAR_ITEMS: ToolbarItem[] = [
  'UndoRedoTool',
  'PageNavigationTool',
  'MagnificationTool',
  'PanTool',
  'SelectionTool',
  'CommentTool',
  'SearchOption',
  'AnnotationEditTool',
  'RedactionEditTool',
  'OrganizePagesTool',
  'PrintOption',
  'DownloadOption'
];

/** Which rail tools each step of an onboarding document offers. */
const WORKFLOW_RAIL: Record<'prepare' | 'sign' | 'final', RailItem[]> = {
  prepare: ['view', 'annotate', 'redact', 'organize', 'pages'],
  sign: ['view', 'annotate', 'pages'],
  final: ['view', 'compare', 'sanitize', 'pages']
};

function reason(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('dashboard');
  const [doc, setDoc] = useState<DocFile | null>(null);
  /** Changes on every document the app opens, so the viewer always reloads. */
  const [docKey, setDocKey] = useState(0);
  const [mode, setMode] = useState<EditMode>('view');
  const [thumbsOpen, setThumbsOpen] = useState(false);
  const [organizing, setOrganizing] = useState(false);
  const [status, setStatus] = useState<SaveStatus>('clean');
  const [fieldCount, setFieldCount] = useState(0);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [toast, setToast] = useState('');
  const [phone, setPhone] = useState(isPhone());
  /*
   * The comments panel sits next to the annotation toolbar on web and
   * desktop. Mobile keeps its own comments view, so the panel stays closed
   * there.
   */
  const [commentsPanelOpen, setCommentsPanelOpen] = useState(false);

  /* Share-Safe (Sanitize) flow, SPEC FR-SANITIZE. */
  const [sanitizeStep, setSanitizeStep] = useState<SanitizeStep | null>(null);
  const [terms, setTerms] = useState<string[]>([]);
  const [activeTerm, setActiveTerm] = useState<string | null>(null);
  const [termResults, setTermResults] = useState<TermResult[] | null>(null);
  const [checking, setChecking] = useState(false);
  const [clearProps, setClearProps] = useState(true);
  const [propsDialog, setPropsDialog] = useState<PropertiesDialogState | null>(null);
  /** Set while Compare is opened from the Verify step; the pair is original, then current. */
  const [compareSeed, setCompareSeed] = useState<{ original: DocFile; modified: DocFile } | null>(null);

  /* Onboarding workflow, SPEC FR-ONBOARD. */
  const [onboardings, setOnboardings] = useState<Onboarding[]>([]);
  const [onboardingsLoaded, setOnboardingsLoaded] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [newDialog, setNewDialog] = useState(false);
  // "Send for signature" from the editor: which onboarding the open PDF goes into.
  const [requestOpen, setRequestOpen] = useState(false);
  const pendingRequestNew = useRef(false);
  const attachRef = useRef<(onboardingId: string, fresh?: Onboarding) => Promise<void>>(async () => {});
  const [samplesBusy, setSamplesBusy] = useState(false);
  const [working, setWorking] = useState(false);
  const [workflow, setWorkflow] = useState<Workflow | null>(null);
  const [fieldStats, setFieldStats] = useState<{ byRecipient: Record<string, number>; total: number; unassigned: number }>({
    byRecipient: {},
    total: 0,
    unassigned: 0
  });
  // The field kind waiting for a click on the page (Prepare).
  const [placing, setPlacing] = useState<FieldKind | null>(null);
  const [newFieldFor, setNewFieldFor] = useState('r2');
  const [selectedField, setSelectedField] = useState<{ id: string; name: string; ownerId: string | null } | null>(null);
  const [saveText, setSaveText] = useState('Saved');
  const [signProgress, setSignProgress] = useState({ done: 0, total: 0 });
  const [signMessage, setSignMessage] = useState('');

  /** The date field being filled in, with where to draw the picker over it. */
  const [datePick, setDatePick] = useState<{ fieldId: string; box: FieldBox; value: Date | null } | null>(null);

  const viewerRef = useRef<PdfViewerComponent | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const pendingTask = useRef<StartTask | null>(null);
  /** True from the moment a new document is requested until it has loaded. */
  const expectingLoad = useRef(false);
  const exportingNatively = useRef(false);
  const toastTimer = useRef<number | undefined>(undefined);
  const nativePrint = useRef(false);
  const organizerWasOpen = useRef(false);
  const commentsPanelWasOpen = useRef(false);
  /** The document as it was when the Sanitize flow started (DF17). Memory only. */
  const snapshot = useRef<Uint8Array | null>(null);
  /** The copy the dialog is about to save (FR-SANITIZE AC8). Dropped when the dialog closes. */
  const pendingCopy = useRef<{ bytes: Uint8Array; name: string } | null>(null);
  const autosaveTimer = useRef<number | undefined>(undefined);
  const progressTimer = useRef<number | undefined>(undefined);
  /** Where Compare goes back to when it was opened from an onboarding. */
  const compareReturn = useRef<Screen>('start');
  /** Set on every render so the viewer's load event always runs the latest setup. */
  const setupFlowRef = useRef<() => void>(() => undefined);

  // Event listeners registered once read the latest values from these.
  const statusRef = useRef(status);
  statusRef.current = status;
  const docRef = useRef(doc);
  docRef.current = doc;
  const workflowRef = useRef(workflow);
  workflowRef.current = workflow;
  const onboardingsRef = useRef(onboardings);
  onboardingsRef.current = onboardings;
  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2600);
  }, []);

  const markEdited = useCallback(() => setStatus('edited'), []);

  const refreshFieldCount = useCallback(() => {
    setFieldCount(countFillableFields(viewerRef.current));
  }, []);

  /**
   * Something was typed, signed or ticked. While a recipient is signing, the
   * count of required fields left is read again once the viewer has stored the value.
   */
  const scheduleProgress = useCallback(() => {
    if (workflowRef.current?.kind !== 'sign') {
      return;
    }

    window.clearTimeout(progressTimer.current);
    progressTimer.current = window.setTimeout(() => {
      const flow = workflowRef.current;
      if (flow?.kind === 'sign') {
        setSignProgress(recipientProgress(viewerRef.current, flow.recipientId));
        setSignMessage('');
      }
    }, 350);
  }, []);

  const onFillChange = useCallback(() => {
    markEdited();
    scheduleProgress();
  }, [markEdited, scheduleProgress]);

  // The onboardings were kept on this device by earlier visits.
  // If none exist yet, auto-load sample onboardings.
  useEffect(() => {
    let alive = true;
    listOnboardings()
      .then(async (list) => {
        if (alive) {
          setOnboardings(list);
          if (list.length === 0) {
            try {
              const made = await createSamples();
              setOnboardings(made);
            } catch {
              // Silent fail: dashboard will show the empty state.
            }
          }
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (alive) {
          setOnboardingsLoaded(true);
        }
      });
    return () => {
      alive = false;
    };
  }, []);

  /* ------------------------------------------------------ prefetching */

  // The editor is fetched while the start screen is idle, so opening a
  // document does not wait for it.
  useEffect(() => {
    const timer = window.setTimeout(() => void loadEditor(), 1500);
    return () => window.clearTimeout(timer);
  }, []);

  /* ---------------------------------------------------------------- phone */

  useEffect(() => {
    const onResize = () => setPhone(isPhone());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  /*
   * The Share-Safe bar changes height with each step and with the terms and
   * results in it. The viewer measures itself only on a window resize, so it
   * is told to measure again whenever the room it has changes (and once more
   * after the bar closes). Without this its inner area keeps the old height
   * and runs over the phone rail.
   */
  const sanitizing = sanitizeStep !== null;
  useEffect(() => {
    const frame = document.getElementById(VIEWER_ID)?.parentElement;
    if (!sanitizing || !frame) return undefined;
    let raf = 0;
    const remeasure = () => {
      window.cancelAnimationFrame(raf);
      raf = window.requestAnimationFrame(() => viewerRef.current?.updateViewerContainer());
    };
    const observer = new ResizeObserver(remeasure);
    observer.observe(frame);
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(raf);
      window.setTimeout(() => viewerRef.current?.updateViewerContainer(), 80);
    };
  }, [sanitizing, docKey]);

  /*
   * The phone layout has no comments side panel, no thumbnail pane and no
   * form designer toolbar. Whatever of those was open on a wider window is
   * closed, so the bottom bar always shows the feature that is on screen.
   */
  useEffect(() => {
    if (!phone) {
      return;
    }

    const viewer = viewerRef.current;
    commentsPanelWasOpen.current = false;
    setCommentsPanelOpen(false);

    if (viewer?.viewerBase?.navigationPane?.isThumbnailOpen) {
      toggleThumbnails(viewer);
    }
    setThumbsOpen(false);

    setMode((current) => {
      if (current === 'design') {
        closeFeatureToolbars(viewer);
        return 'sign';
      }
      return current;
    });
  }, [phone]);

  /* ------------------------------------------------ replacing documents */

  /**
   * Runs `replace` straight away, or first asks the user when the open
   * document has edits that were not exported.
   */
  const guardReplace = useCallback((nextName: string, replace: () => void) => {
    const current = docRef.current;

    if (!current || statusRef.current !== 'edited') {
      replace();
      return;
    }

    setConfirm({
      title: `Discard your changes to ${current.name}?`,
      message:
        nextName === current.name
          ? `Opening ${nextName} again starts over from the original file. Your edits have not been exported, so they will be lost.`
          : `Opening ${nextName} closes ${current.name}. Your edits have not been exported, so they will be lost.`,
      confirmLabel: 'Discard and open',
      run: replace
    });
  }, []);

  const openDocument = useCallback((file: DocFile, task?: StartTask, flow: Workflow | null = null) => {
    pendingTask.current = task ?? null;
    setWorkflow(flow);
    expectingLoad.current = true;
    closeOverlays(viewerRef.current);
    setDoc(file);
    setDocKey((key) => key + 1);
    setMode('view');
    setThumbsOpen(false);
    setOrganizing(false);
    setCommentsPanelOpen(false);
    setStatus('clean');
    setScreen('editor');

    // N5: another document ends the Sanitize flow and drops its snapshot.
    snapshot.current = null;
    setSanitizeStep(null);
    setTerms([]);
    setActiveTerm(null);
    setTermResults(null);
    setCompareSeed(null);
    setPropsDialog(null);
    pendingCopy.current = null;
  }, []);

  const openFile = useCallback(
    async (file: File, task?: StartTask) => {
      try {
        const next = await fileToDocFile(file);
        guardReplace(next.name, () => openDocument(next, task));
      } catch {
        showToast('Could not read that file');
      }
    },
    [guardReplace, openDocument, showToast]
  );

  const openSample = useCallback(
    async (task?: StartTask) => {
      try {
        // The Sanitize tile starts from the sample that has something to redact.
        const sample =
          task === 'sanitize'
            ? await fetchToDocFile(sampleDocumentUrlPii, 'sample-pii.pdf')
            : await fetchToDocFile(sampleDocumentUrl, 'sample.pdf');
        guardReplace(sample.name, () => openDocument(sample, task));
      } catch {
        showToast('Could not load the sample');
      }
    },
    [guardReplace, openDocument, showToast]
  );

  const goHome = useCallback(() => {
    // A focused form field would keep its tooltip on top of the start screen.
    (document.activeElement as HTMLElement | null)?.blur?.();
    closeOverlays(viewerRef.current);
    setOrganizing(false);
    setScreen('dashboard');
  }, []);

  /* -------------------------------------------------------- native setup */

  useEffect(() => {
    if (!inTauri) {
      return;
    }

    void getNativeFeatures().then((features) => {
      nativePrint.current = features.print;
    });

    void takeStartupFile().then((file) => {
      if (file) {
        openDocument(file);
      }
    });

    return onOpenFile((file) => guardReplace(file.name, () => openDocument(file)));
  }, [guardReplace, openDocument]);

  /* ----------------------------------------------- unsaved-edit guards */

  // Leaving or reloading the page with unexported edits asks first.
  useEffect(() => {
    if (status !== 'edited') {
      return;
    }

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Older browsers need a return value to show the prompt.
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [status]);

  /*
   * The viewer has its own Open button (and Ctrl+O). With unexported edits,
   * those ask first too; after the user agrees, the viewer's file picker is
   * opened as usual.
   */
  useEffect(() => {
    if (screen !== 'editor') {
      return;
    }

    const ask = () => {
      const current = docRef.current;
      setConfirm({
        title: `Discard your changes to ${current?.name ?? 'this document'}?`,
        message: 'Opening another PDF closes this one. Your edits have not been exported, so they will be lost.',
        confirmLabel: 'Discard and choose a file',
        run: () => document.getElementById(`${VIEWER_ID}_fileUploadElement`)?.click()
      });
    };

    const onClick = (event: MouseEvent) => {
      const target = event.target as Element | null;
      if (statusRef.current === 'edited' && target?.closest?.(`#${VIEWER_ID}_open`)) {
        event.preventDefault();
        event.stopPropagation();
        ask();
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (
        statusRef.current === 'edited' &&
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === 'o'
      ) {
        event.preventDefault();
        event.stopPropagation();
        ask();
      }
    };

    // A file picked in the viewer's own picker is a new document.
    const onChange = (event: Event) => {
      if ((event.target as Element | null)?.id === `${VIEWER_ID}_fileUploadElement`) {
        expectingLoad.current = true;
      }
    };

    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('change', onChange, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('change', onChange, true);
    };
  }, [screen]);

  /*
   * Filling in a form field is an edit. The viewer does not report every
   * typed value as an event, so the fields' own input and change events are
   * used. Only controls drawn on a page count: the page number box and the
   * search box live in the toolbar, outside the pages.
   */
  useEffect(() => {
    if (!doc) {
      return;
    }

    const onFieldEdit = (event: Event) => {
      const target = event.target as Element | null;
      if (target?.closest?.(`[id^="${VIEWER_ID}_pageDiv_"]`)) {
        // Leaving a field is not an edit, but it is when the viewer has the typed value.
        if (event.type === 'focusout') {
          scheduleProgress();
        } else {
          onFillChange();
        }
      }
    };

    document.addEventListener('input', onFieldEdit, true);
    document.addEventListener('change', onFieldEdit, true);
    // The viewer stores a typed value when the field is left.
    document.addEventListener('focusout', onFieldEdit, true);
    return () => {
      document.removeEventListener('input', onFieldEdit, true);
      document.removeEventListener('change', onFieldEdit, true);
      document.removeEventListener('focusout', onFieldEdit, true);
    };
  }, [doc, onFillChange, scheduleProgress]);

  /* ------------------------------------------------------- Share-Safe */

  /** Shows one step of the flow and opens the viewer feature that goes with it. */
  const enterSanitizeStep = useCallback((step: SanitizeStep) => {
    const viewer = viewerRef.current;

    closeOverlays(viewer);
    setOrganizing(false);
    commentsPanelWasOpen.current = false;

    if (pendingTask.current === 'organize') {
      pendingTask.current = null;
    }

    setSanitizeStep(step);

    if (step === 'review') {
      setMode('annotate');
      setCommentsPanelOpen(isCommentsPanelSupported());
      applyMode(viewer, 'annotate');
    } else if (step === 'redact') {
      setMode('redact');
      setCommentsPanelOpen(false);
      applyMode(viewer, 'redact');
    } else {
      setMode('view');
      setCommentsPanelOpen(false);
      applyMode(viewer, 'view');
    }

    // Results and highlights describe the document as it was when they were made.
    if (step === 'review' || step === 'redact') {
      setTermResults(null);
    }
    if (step !== 'redact') {
      clearTermSearch(viewer);
      setActiveTerm(null);
    }
  }, []);

  /** FR-SANITIZE AC2: the snapshot is taken first, then the flow opens at Review. */
  const startSanitize = useCallback(async () => {
    const viewer = viewerRef.current;
    if (!viewer) {
      return;
    }

    setScreen('editor');

    try {
      snapshot.current = await documentBytes(viewer);
    } catch {
      snapshot.current = null;
      showToast('Could not keep a copy of the original for comparing');
    }

    setTermResults(null);
    setActiveTerm(null);
    enterSanitizeStep('review');
  }, [enterSanitizeStep, showToast]);

  const endSanitize = useCallback(() => {
    const viewer = viewerRef.current;

    snapshot.current = null;
    clearTermSearch(viewer);
    setSanitizeStep(null);
    setTermResults(null);
    setActiveTerm(null);
    setPropsDialog(null);
    pendingCopy.current = null;
    setMode('view');
    closeFeatureToolbars(viewer);
    closeOverlays(viewer);
    commentsPanelWasOpen.current = false;
    setCommentsPanelOpen(false);
  }, []);

  const addTerm = useCallback((term: string) => {
    setTerms((current) =>
      current.some((entry) => entry.toLowerCase() === term.toLowerCase()) ? current : [...current, term]
    );
    setTermResults(null);
  }, []);

  const removeTerm = useCallback((term: string) => {
    setTerms((current) => current.filter((entry) => entry !== term));
    setTermResults(null);
    setActiveTerm((current) => {
      if (current === term) {
        clearTermSearch(viewerRef.current);
        return null;
      }
      return current;
    });
  }, []);

  const searchTerm = useCallback(
    (term: string) => {
      searchForTerm(viewerRef.current, term, term === activeTerm);
      setActiveTerm(term);
    },
    [activeTerm]
  );

  /** FR-SANITIZE AC7: looks for each term in the document as it is now. */
  const checkTerms = useCallback(async () => {
    setChecking(true);

    try {
      const texts = await pageTexts(viewerRef.current);
      setTermResults(terms.map((term) => ({ term, ...countMatches(texts, term) })));
    } catch {
      showToast('Could not check the document');
    } finally {
      setChecking(false);
    }
  }, [terms, showToast]);

  /** FR-METADATA AC1: what the open document carries, read from its current bytes (DF18). */
  const showProperties = useCallback(async () => {
    try {
      const bytes = await documentBytes(viewerRef.current);
      // Loaded here: the PDF library is not part of the start screen's bundle.
      const { readProperties } = await import('./sanitize');
      setPropsDialog({ kind: 'info', properties: readProperties(bytes) });
    } catch (error) {
      showToast(`Could not read the document properties: ${reason(error)}`);
    }
  }, [showToast]);

  /* ------------------------------------------------- Export clean copy */

  /** DF19 (web download) and DF20 (Tauri save dialog). */
  const saveCopy = useCallback(
    async (bytes: Uint8Array, name: string) => {
      try {
        if (inTauri) {
          const saved = await saveFile(name, bytesToBase64(bytes));
          if (saved) {
            showToast(`Saved ${name}`);
            setStatus('exported');
          }
          return;
        }

        downloadBytes(bytes, name);
        showToast(`Downloaded ${name}`);
        setStatus('exported');
      } catch {
        showToast('Could not save the PDF');
      }
    },
    [showToast]
  );

  const closePropsDialog = useCallback(() => {
    pendingCopy.current = null;
    setPropsDialog(null);
  }, []);

  /** The dialog's Save, "Export anyway" and "Export without clearing" buttons. */
  const confirmPropsDialog = useCallback(() => {
    const copy = pendingCopy.current;
    closePropsDialog();

    if (copy) {
      void saveCopy(copy.bytes, copy.name);
    }
  }, [closePropsDialog, saveCopy]);

  /** FR-SANITIZE AC8: the document as it is, with its properties removed when the option is on. */
  const makeCleanCopy = useCallback(async () => {
    const viewer = viewerRef.current;
    const current = docRef.current;
    if (!viewer || !current) {
      return;
    }

    const name = `${baseName(current.name)} (share-safe).pdf`;
    let bytes: Uint8Array;

    try {
      bytes = await documentBytes(viewer);
    } catch {
      showToast('Could not save the PDF');
      return;
    }

    if (!clearProps) {
      await saveCopy(bytes, name);
      return;
    }

    // The library works without pausing, so the busy view is drawn before it starts.
    setPropsDialog({ kind: 'busy' });
    await new Promise<void>((resolve) => window.requestAnimationFrame(() => window.setTimeout(resolve, 0)));

    try {
      // Loaded here: the PDF library is not part of the start screen's bundle.
      const { clearProperties } = await import('./sanitize');
      const result = clearProperties(bytes);
      pendingCopy.current = { bytes: result.bytes, name };
      setPropsDialog({
        kind: 'result',
        result: { cleared: result.cleared, notCleared: result.notCleared },
        signed: result.signed
      });
    } catch (error) {
      // Nothing was cleaned. "Export without clearing" saves the document as it is.
      pendingCopy.current = { bytes, name };
      setPropsDialog({ kind: 'error', reason: reason(error) });
      showToast(`Could not clear document properties: ${reason(error)}`);
    }
  }, [clearProps, saveCopy, showToast]);

  const exportCleanCopy = useCallback(() => {
    if (hasMarkedRedactions(viewerRef.current)) {
      setConfirm({
        title: 'Redactions not applied',
        message: 'Some redactions are marked but not applied. Export anyway?',
        confirmLabel: 'Export anyway',
        cancelLabel: 'Go back',
        run: () => void makeCleanCopy()
      });
      return;
    }

    void makeCleanCopy();
  }, [makeCleanCopy]);

  /* ---------------------------------------------------------- Onboarding */

  const activeOnboarding = onboardings.find((entry) => entry.id === activeId) ?? null;

  /** Saves the record and puts it first in the list. */
  const commit = useCallback(async (next: Onboarding) => {
    await saveOnboarding(next);
    setOnboardings((current) => [next, ...current.filter((entry) => entry.id !== next.id)]);
  }, []);

  const findOnboarding = useCallback(
    (id: string) => onboardingsRef.current.find((entry) => entry.id === id),
    []
  );

  const actorOf = (onboarding: Onboarding) => onboarding.recipients[0]?.name ?? 'Someone';

  const openOnboarding = useCallback((id: string) => {
    setActiveId(id);
    setScreen('detail');
  }, []);

  const createNew = useCallback(
    async (input: NewOnboardingInput) => {
      try {
        window.localStorage.setItem(SENDER_KEY, input.sender);
      } catch {
        // Storage can be blocked; the name is then just not remembered.
      }

      const created = createOnboarding(input);
      await commit(created);
      setNewDialog(false);

      // Started from "Send for signature" in the editor: the open PDF goes into it.
      if (pendingRequestNew.current) {
        pendingRequestNew.current = false;
        await attachRef.current(created.id, created);
        return;
      }

      openOnboarding(created.id);
    },
    [commit, openOnboarding]
  );

  const addSamples = useCallback(async () => {
    setSamplesBusy(true);
    try {
      const made = await createSamples();
      setOnboardings(await listOnboardings());
      showToast('Added ' + made.length + ' sample onboardings');
    } catch {
      showToast('Could not add the samples');
    } finally {
      setSamplesBusy(false);
    }
  }, [showToast]);

  /** Adds " (2)" and so on when the packet already has a document of that name. */
  const uniqueName = (onboarding: Onboarding, name: string) => {
    const taken = new Set(onboarding.documents.map((entry) => entry.name));
    if (!taken.has(name)) {
      return name;
    }
    const base = baseName(name);
    for (let n = 2; ; n++) {
      const candidate = base + ' (' + n + ').pdf';
      if (!taken.has(candidate)) {
        return candidate;
      }
    }
  };

  const addTemplate = useCallback(
    async (templateId: string) => {
      const current = activeIdRef.current ? findOnboarding(activeIdRef.current) : undefined;
      const info = TEMPLATES.find((entry) => entry.id === templateId);
      if (!current || !info) {
        return;
      }

      setWorking(true);
      try {
        // Loaded here: the PDF library is not part of the dashboard's bundle.
        const { buildTemplate } = await import('./pdfbuild');
        const bytes = buildTemplate(templateId, templateContext(current), buildOptions(current));
        const entry = newDocumentEntry(uniqueName(current, info.fileName), templateId);
        await putFile(current.id, entry.id, 'orig', bytes);
        await putFile(current.id, entry.id, 'work', bytes);
        await commit(withAudit({ ...current, documents: [...current.documents, entry] }, actorOf(current), 'Added', entry.name));
      } catch {
        showToast('Could not add the document');
      } finally {
        setWorking(false);
      }
    },
    [commit, findOnboarding, showToast]
  );

  const addUploaded = useCallback(
    async (file: File) => {
      const current = activeIdRef.current ? findOnboarding(activeIdRef.current) : undefined;
      if (!current) {
        return;
      }

      setWorking(true);
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (String.fromCharCode(...bytes.subarray(0, 5)) !== '%PDF-') {
          showToast('That file is not a PDF');
          return;
        }

        const entry = newDocumentEntry(uniqueName(current, file.name));
        await putFile(current.id, entry.id, 'orig', bytes);
        await putFile(current.id, entry.id, 'work', bytes);
        await commit(withAudit({ ...current, documents: [...current.documents, entry] }, actorOf(current), 'Uploaded', entry.name));
      } catch {
        showToast('Could not add that file');
      } finally {
        setWorking(false);
      }
    },
    [commit, findOnboarding, showToast]
  );

  const removeDocument = useCallback(
    async (docId: string) => {
      const current = activeIdRef.current ? findOnboarding(activeIdRef.current) : undefined;
      const entry = current?.documents.find((item) => item.id === docId);
      if (!current || !entry) {
        return;
      }

      setWorking(true);
      try {
        await deleteDocumentFiles(current.id, docId);
        await commit(
          withAudit(
            { ...current, documents: current.documents.filter((item) => item.id !== docId) },
            actorOf(current),
            'Removed',
            entry.name
          )
        );
      } catch {
        showToast('Could not remove the document');
      } finally {
        setWorking(false);
      }
    },
    [commit, findOnboarding, showToast]
  );

  const addRecipient = useCallback(
    async (name: string, role: string) => {
      const current = activeIdRef.current ? findOnboarding(activeIdRef.current) : undefined;
      const slot = current ? nextRecipientSlot(current) : null;
      if (!current || !slot) {
        return;
      }

      await commit(
        withAudit(
          { ...current, recipients: [...current.recipients, { id: slot.id, name, role, color: slot.color }] },
          actorOf(current),
          'Added ' + name + ' as ' + role
        )
      );
    },
    [commit, findOnboarding]
  );

  const removeRecipient = useCallback(
    async (id: string) => {
      const current = activeIdRef.current ? findOnboarding(activeIdRef.current) : undefined;
      const person = current?.recipients.find((entry) => entry.id === id);
      if (!current || !person) {
        return;
      }

      await commit(
        withAudit(
          { ...current, recipients: current.recipients.filter((entry) => entry.id !== id) },
          actorOf(current),
          'Removed ' + person.name + ' from the people who sign'
        )
      );
    },
    [commit, findOnboarding]
  );

  const deleteActive = useCallback(async () => {
    const current = activeIdRef.current ? findOnboarding(activeIdRef.current) : undefined;
    if (!current) {
      return;
    }

    try {
      await deleteOnboarding(current);
      setOnboardings((list) => list.filter((entry) => entry.id !== current.id));
      setActiveId(null);
      setScreen('dashboard');
      showToast('Deleted ' + current.person);
    } catch {
      showToast('Could not delete the onboarding');
    }
  }, [findOnboarding, showToast]);

  /* --------------------------------------------- Onboarding: opening documents */

  const openWorkflowDocument = useCallback(
    (flow: Workflow, name: string, bytes: Uint8Array, task?: StartTask) => {
      setSignMessage('');
      setSelectedField(null);
      openDocument({ name, base64: bytesToBase64(bytes) }, task, flow);
    },
    [openDocument]
  );

  const signedName = (entry: { name: string }) => baseName(entry.name) + ' (signed).pdf';

  const startPrepare = useCallback(
    async (docId: string) => {
      const current = activeIdRef.current ? findOnboarding(activeIdRef.current) : undefined;
      const entry = current?.documents.find((item) => item.id === docId);
      if (!current || !entry) {
        return;
      }

      const bytes = await getFile(current.id, docId, 'work');
      if (!bytes) {
        showToast('Could not open that document');
        return;
      }

      setNewFieldFor(current.recipients[1]?.id ?? current.recipients[0].id);
      setFieldStats({ byRecipient: {}, total: 0, unassigned: 0 });
      setSaveText('Saved');
      openWorkflowDocument({ kind: 'prepare', onboardingId: current.id, docId }, entry.name, bytes);
    },
    [findOnboarding, openWorkflowDocument, showToast]
  );

  /** Asks which onboarding the open PDF goes into (not on phones: preparing needs the form designer). */
  const requestSignatures = useCallback(() => {
    if (phone) {
      showToast('Preparing a document needs a larger screen.');
      return;
    }
    setRequestOpen(true);
  }, [phone, showToast]);

  /** Adds the open PDF, with its edits, to an onboarding as a draft and opens it for preparing. */
  const attachOpenDocument = useCallback(
    async (onboardingId: string, fresh?: Onboarding) => {
      const viewer = viewerRef.current;
      const open = docRef.current;
      const current = fresh ?? findOnboarding(onboardingId);
      if (!viewer || !open || !current) {
        return;
      }

      setWorking(true);
      try {
        const bytes = new Uint8Array(await (await viewer.saveAsBlob()).arrayBuffer());
        const entry = newDocumentEntry(uniqueName(current, /\.pdf$/i.test(open.name) ? open.name : open.name + '.pdf'));
        await putFile(current.id, entry.id, 'orig', bytes);
        await putFile(current.id, entry.id, 'work', bytes);
        await commit(withAudit({ ...current, documents: [...current.documents, entry] }, actorOf(current), 'Added', entry.name));

        setRequestOpen(false);
        setActiveId(current.id);
        setNewFieldFor(current.recipients[1]?.id ?? current.recipients[0].id);
        setFieldStats({ byRecipient: {}, total: 0, unassigned: 0 });
        setSaveText('Saved');
        openWorkflowDocument({ kind: 'prepare', onboardingId: current.id, docId: entry.id }, entry.name, bytes);
      } catch {
        showToast('Could not add the document');
      } finally {
        setWorking(false);
      }
    },
    [commit, findOnboarding, openWorkflowDocument, showToast]
  );
  attachRef.current = attachOpenDocument;

  const startSign = useCallback(
    async (docId: string, recipientId: string) => {
      const current = activeIdRef.current ? findOnboarding(activeIdRef.current) : undefined;
      const entry = current?.documents.find((item) => item.id === docId);
      if (!current || !entry) {
        return;
      }

      const bytes = await getFile(current.id, docId, 'work');
      if (!bytes) {
        showToast('Could not open that document');
        return;
      }

      setSignProgress({ done: 0, total: 0 });
      openWorkflowDocument({ kind: 'sign', onboardingId: current.id, docId, recipientId }, entry.name, bytes);
    },
    [findOnboarding, openWorkflowDocument, showToast]
  );

  const viewFinal = useCallback(
    async (docId: string, task?: StartTask) => {
      const current = activeIdRef.current ? findOnboarding(activeIdRef.current) : undefined;
      const entry = current?.documents.find((item) => item.id === docId);
      if (!current || !entry) {
        return;
      }

      const bytes = await getFile(current.id, docId, 'final');
      if (!bytes) {
        showToast('Could not open the signed copy');
        return;
      }

      openWorkflowDocument({ kind: 'final', onboardingId: current.id, docId }, signedName(entry), bytes, task);
    },
    [findOnboarding, openWorkflowDocument, showToast]
  );

  const downloadFinal = useCallback(
    async (docId: string) => {
      const current = activeIdRef.current ? findOnboarding(activeIdRef.current) : undefined;
      const entry = current?.documents.find((item) => item.id === docId);
      const bytes = current ? await getFile(current.id, docId, 'final') : null;
      if (!current || !entry || !bytes) {
        showToast('Could not find the signed copy');
        return;
      }

      await saveCopy(bytes, signedName(entry));
      await commit(withAudit(current, actorOf(current), 'Downloaded the signed copy of', entry.name));
    },
    [commit, findOnboarding, saveCopy, showToast]
  );

  const compareFinal = useCallback(
    async (docId: string) => {
      const current = activeIdRef.current ? findOnboarding(activeIdRef.current) : undefined;
      const entry = current?.documents.find((item) => item.id === docId);
      const original = current ? await getFile(current.id, docId, 'orig') : null;
      const signed = current ? await getFile(current.id, docId, 'final') : null;
      if (!current || !entry || !original || !signed) {
        showToast('Could not find both copies to compare');
        return;
      }

      compareReturn.current = 'detail';
      setCompareSeed({
        original: { name: baseName(entry.name) + ' (original).pdf', base64: bytesToBase64(original) },
        modified: { name: signedName(entry), base64: bytesToBase64(signed) }
      });
      setScreen('compare');
    },
    [findOnboarding, showToast, saveCopy]
  );

  /* -------------------------------------- Onboarding: preparing a document */

  const refreshStats = useCallback(() => setFieldStats(countFields(viewerRef.current)), []);

  /** Writes the document as it is now to this device (autosave and Back). */
  const saveDraft = useCallback(async () => {
    const flow = workflowRef.current;
    const viewer = viewerRef.current;
    if (flow?.kind !== 'prepare' || !viewer) {
      return;
    }

    try {
      const bytes = await documentBytes(viewer);
      await putFile(flow.onboardingId, flow.docId, 'work', bytes);
      const current = findOnboarding(flow.onboardingId);
      if (current) {
        const total = countFields(viewer).total;
        await commit(replaceDocument(current, flow.docId, (entry) => ({ ...entry, fields: total, updatedAt: now() })));
      }
      setSaveText('Saved');
      setStatus('clean');
    } catch {
      setSaveText('Could not save');
    }
  }, [commit, findOnboarding]);

  const scheduleSave = useCallback(() => {
    if (workflowRef.current?.kind !== 'prepare') {
      return;
    }
    setSaveText('Saving…');
    window.clearTimeout(autosaveTimer.current);
    autosaveTimer.current = window.setTimeout(() => void saveDraft(), 900);
  }, [saveDraft]);

  const looksOf = (onboarding: Onboarding): RecipientLook[] =>
    onboarding.recipients.map((entry) => ({ id: entry.id, color: entry.color }));

  const flowOnboarding = workflow ? findOnboarding(workflow.onboardingId) : undefined;

  /** Choosing a field type waits for a click on the page; choosing it again cancels. */
  const addFieldOfKind = useCallback((kind: FieldKind) => {
    setSelectedField(null);
    setPlacing((current) => (current === kind ? null : kind));
  }, []);

  // A click on the page drops the field there (Esc cancels).
  useEffect(() => {
    if (!placing || workflow?.kind !== 'prepare') {
      return undefined;
    }

    const person = flowOnboarding?.recipients.find((entry) => entry.id === newFieldFor);
    document.body.classList.add('placing');

    const onClick = (event: MouseEvent) => {
      const viewer = viewerRef.current;
      const point = person ? pagePoint(viewer, event.target, event.clientX, event.clientY) : null;
      if (!person || !point) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      addField(viewer, { id: person.id, color: person.color }, placing, point);
      setPlacing(null);
      refreshStats();
      scheduleSave();
    };

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPlacing(null);
      }
    };

    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('placing');
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [placing, workflow, flowOnboarding, newFieldFor, refreshStats, scheduleSave]);

  // Leaving Prepare, or the rail's other tools, drops a pending placement.
  useEffect(() => {
    if (workflow?.kind !== 'prepare' || mode !== 'view') {
      setPlacing(null);
    }
  }, [workflow, mode]);

  // Fields are only moved and resized in the View tool; Annotate and Redact work on the page itself.
  useEffect(() => {
    if (workflow?.kind === 'prepare') {
      setDesigning(viewerRef.current, mode === 'view');
    }
  }, [workflow, mode]);

  const suggestFields = useCallback(() => {
    const flow = workflowRef.current;
    const current = flow ? findOnboarding(flow.onboardingId) : undefined;
    const entry = current?.documents.find((item) => item.id === flow?.docId);
    if (!current || !entry?.template) {
      return;
    }

    const added = placeSuggested(viewerRef.current, entry.template, templateContext(current), looksOf(current));
    refreshStats();
    scheduleSave();
    showToast(added + ' suggested ' + (added === 1 ? 'field' : 'fields') + ' placed');
  }, [findOnboarding, refreshStats, scheduleSave, showToast]);

  const selectedFieldRecord = (): ViewerField | undefined =>
    selectedField ? allFields(viewerRef.current).find((entry) => entry.id === selectedField.id) : undefined;

  const assignSelected = useCallback(
    (recipientId: string) => {
      const field = selectedFieldRecord();
      const person = flowOnboarding?.recipients.find((entry) => entry.id === recipientId);
      if (!field || !person) {
        return;
      }

      const name = assignField(viewerRef.current, field, { id: person.id, color: person.color });
      if (name && selectedField) {
        setSelectedField({ id: selectedField.id, name, ownerId: person.id });
      }
      refreshStats();
      scheduleSave();
    },
    [flowOnboarding, selectedField, refreshStats, scheduleSave]
  );

  const deleteSelected = useCallback(() => {
    const field = selectedFieldRecord();
    if (!field) {
      return;
    }
    removeField(viewerRef.current, field);
    setSelectedField(null);
    window.setTimeout(refreshStats, 150);
    scheduleSave();
  }, [selectedField, refreshStats, scheduleSave]);

  /** Leaves the open packet document and returns to its onboarding. */
  const leaveWorkflow = useCallback(
    async (skipSave = false) => {
      const flow = workflowRef.current;
      if (!flow) {
        return;
      }

      window.clearTimeout(autosaveTimer.current);
      if (flow.kind === 'prepare' && !skipSave) {
        await saveDraft();
      }

      endSanitize();
      closeOverlays(viewerRef.current);
      setOrganizing(false);
      setWorkflow(null);
      setDoc(null);
      setStatus('clean');
      setCompareSeed(null);
      setActiveId(flow.onboardingId);
      setScreen('detail');
    },
    [endSanitize, saveDraft]
  );

  const requestLeave = useCallback(() => {
    if (workflowRef.current?.kind === 'sign' && statusRef.current === 'edited') {
      setConfirm({
        title: 'Leave without finishing?',
        message: 'What you filled in is not saved. You can sign again from the onboarding.',
        confirmLabel: 'Leave',
        cancelLabel: 'Keep signing',
        run: () => void leaveWorkflow(true)
      });
      return;
    }

    void leaveWorkflow();
  }, [leaveWorkflow]);

  const sendForSignature = useCallback(() => {
    const flow = workflowRef.current;
    const viewer = viewerRef.current;
    const current = flow ? findOnboarding(flow.onboardingId) : undefined;
    if (flow?.kind !== 'prepare' || !viewer || !current) {
      return;
    }

    const stats = countFields(viewer);
    if (stats.total === 0) {
      showToast('Add at least one field before sending');
      return;
    }
    if (stats.unassigned > 0) {
      showToast('Some fields have no person yet. Select each one and choose who fills it in.');
      return;
    }

    const fields = allFields(viewer);
    const signers = current.recipients.filter((entry) => (stats.byRecipient[entry.id] ?? 0) > 0);
    const without = signers.find(
      (entry) =>
        !fields.some((field) => {
          const parsed = parseFieldName(field.name);
          return parsed?.recipientId === entry.id && (parsed.kind === 'sig' || parsed.kind === 'ini');
        })
    );
    if (without) {
      showToast(without.name + ' has no signature or initials field yet');
      return;
    }

    const send = async () => {
      window.clearTimeout(autosaveTimer.current);
      try {
        const bytes = await documentBytes(viewerRef.current);
        await putFile(current.id, flow.docId, 'work', bytes);
        const name = current.documents.find((item) => item.id === flow.docId)?.name;
        const next = withAudit(
          replaceDocument(current, flow.docId, (entry) => ({
            ...entry,
            status: 'out',
            signers: signers.map((item) => item.id),
            signed: {},
            fields: stats.total,
            updatedAt: now()
          })),
          actorOf(current),
          'Sent for signature',
          name
        );
        await commit(next);
        await leaveWorkflow(true);
        showToast('Sent for signature');
      } catch {
        showToast('Could not send the document');
      }
    };

    setConfirm({
      title: 'Send for signature?',
      message:
        signers.map((entry) => entry.name).join(', ') +
        ' will each get their own turn to sign. Fields cannot be changed after sending.',
      confirmLabel: 'Send',
      cancelLabel: 'Keep editing',
      confirmCss: 'e-primary',
      run: () => void send()
    });
  }, [commit, findOnboarding, leaveWorkflow, showToast]);

  /* ---------------------------------------- Onboarding: signing a document */

  const finishSigning = useCallback(async () => {
    const flow = workflowRef.current;
    const viewer = viewerRef.current;
    const current = flow ? findOnboarding(flow.onboardingId) : undefined;
    if (flow?.kind !== 'sign' || !viewer || !current) {
      return;
    }

    const left = remainingFields(viewer, flow.recipientId);
    if (left.length > 0) {
      setSignMessage(
        left.length + ' required ' + (left.length === 1 ? 'field is' : 'fields are') + ' still empty. Fill them in to finish.'
      );
      focusRemaining(viewer, flow.recipientId);
      return;
    }

    const person = current.recipients.find((entry) => entry.id === flow.recipientId);
    const entry = current.documents.find((item) => item.id === flow.docId);
    if (!person || !entry) {
      return;
    }

    try {
      finishRecipient(viewer, flow.recipientId, formatDay(today()));
      // The viewer applies the updates before it saves the document.
      await new Promise<void>((resolve) => window.setTimeout(resolve, 150));
      const bytes = await documentBytes(viewer);

      const at = now();
      const signed = { ...entry.signed, [flow.recipientId]: at };
      const everyone = entry.signers.every((id) => signed[id]);

      await putFile(current.id, flow.docId, 'work', bytes);

      let next = replaceDocument(current, flow.docId, (item) => ({
        ...item,
        signed,
        status: everyone ? 'completed' : 'out',
        updatedAt: at
      }));
      next = withAudit(next, person.name, 'Signed', entry.name);

      if (everyone) {
        // Loaded here: the PDF library is not part of the dashboard's bundle.
        const { flattenPdf } = await import('./pdfbuild');
        await putFile(current.id, flow.docId, 'final', flattenPdf(bytes));
        next = withAudit(next, APP_NAME, 'Completed the signed copy of', entry.name);
      }

      await commit(next);
      await leaveWorkflow(true);
      showToast(everyone ? 'Signed by everyone. The signed copy is ready.' : 'Thank you, ' + person.name + '. Your part is done.');
    } catch {
      showToast('Could not finish signing');
    }
  }, [commit, findOnboarding, leaveWorkflow, showToast]);

  /** A recipient's own date field opens a date picker over it, in place of typing the date. */
  const onFieldClick = useCallback((args: FormFieldClickArgs) => {
    const flow = workflowRef.current;
    const viewer = viewerRef.current;
    const clicked = args.field as { id?: string; name?: string };
    const parsed = parseFieldName(clicked.name);
    if (flow?.kind !== 'sign' || parsed?.kind !== 'dat' || parsed.recipientId !== flow.recipientId || !clicked.id) {
      return;
    }

    const field = allFields(viewer).find((entry) => entry.id === clicked.id);
    const box = field && !field.isReadOnly ? fieldBox(viewer, field, frameRef.current) : null;
    if (!field || !box) {
      return;
    }

    const held = typeof field.value === 'string' ? new Date(field.value) : null;
    setDatePick({ fieldId: clicked.id, box, value: held && !Number.isNaN(held.getTime()) ? held : null });
  }, []);

  const onDatePicked = useCallback(
    (date: Date) => {
      if (datePick) {
        setFieldValue(viewerRef.current, datePick.fieldId, formatDate(date));
        markEdited();
      }
      setDatePick(null);
    },
    [datePick, markEdited]
  );

  const onFieldSelect = useCallback((args: FormFieldSelectArgs) => {
    if (workflowRef.current?.kind !== 'prepare') {
      return;
    }
    const field = args.field as { id?: string; name?: string };
    setSelectedField({
      id: field.id ?? '',
      name: field.name ?? '',
      ownerId: parseFieldName(field.name)?.recipientId ?? null
    });
  }, []);

  /** Sets the viewer up for the open packet document once it has loaded. */
  setupFlowRef.current = () => {
    const flow = workflowRef.current;
    const viewer = viewerRef.current;
    const current = flow ? findOnboarding(flow.onboardingId) : undefined;
    if (!flow || !viewer || !current) {
      return;
    }

    if (flow.kind === 'prepare') {
      setDesigning(viewer, true);
      refreshStats();

      // A template that was never prepared starts with the fields it suggests.
      const entry = current.documents.find((item) => item.id === flow.docId);
      if (entry?.template && entry.fields === 0 && countFields(viewer).total === 0) {
        const added = placeSuggested(viewer, entry.template, templateContext(current), looksOf(current));
        if (added > 0) {
          refreshStats();
          scheduleSave();
          showToast(added + ' suggested ' + (added === 1 ? 'field' : 'fields') + ' placed. Move, resize or delete them as needed.');
        }
      }
    } else if (flow.kind === 'sign') {
      showToRecipient(viewer, flow.recipientId);
      setSignProgress(recipientProgress(viewer, flow.recipientId));
      setStatus('clean');
    }
  };

  /* ------------------------------------------------------------- tasks */

  /** Opens a feature on the document that is already loaded. */
  const runTask = useCallback(
    (task: StartTask) => {
      const viewer = viewerRef.current;

      if (task === 'organize') {
        setMode('view');
        setOrganizing(true);
        openOrganizer(viewer);
        return;
      }

      if (task === 'compare' || task === 'view') {
        return;
      }

      if (task === 'request') {
        requestSignatures();
        return;
      }

      if (task === 'sanitize') {
        void startSanitize();
        return;
      }

      const next = task as EditMode;
      setMode(next);
      setCommentsPanelOpen(next === 'annotate' && isCommentsPanelSupported());
      applyMode(viewer, next);

      if (next === 'sign') {
        refreshFieldCount();
      }
    },
    [refreshFieldCount, startSanitize, requestSignatures]
  );

  /* ------------------------------------------------------- viewer events */

  const onDocumentLoad = useCallback(
    (args: LoadEventArgs) => {
      const viewer = viewerRef.current;
      hideAppControlledToolbarItems(viewer);
      fixToolbarLabels(viewer);
      refreshFieldCount();

      /*
       * A load the app asked for (or one from the viewer's own Open button)
       * is a fresh document. The viewer also reloads internally, for example
       * after a page organizer save; that keeps its edited status.
       */
      if (expectingLoad.current) {
        expectingLoad.current = false;
        setStatus('clean');
      }

      // The viewer can open a document on its own through the Open button in
      // its toolbar. The app bar then has to show the name of that document.
      // A document that was loaded from a base64 string has no name, and the
      // viewer reports "undefined.pdf" for it, so that value is ignored.
      const loadedName = args.documentName;

      if (loadedName && loadedName !== 'undefined.pdf') {
        setDoc((current) =>
          current && current.name !== loadedName ? { ...current, name: loadedName } : current
        );
      }

      const task = pendingTask.current;
      pendingTask.current = null;

      if (task) {
        /*
         * For "organize", the organizer needs a preview image of every page.
         * Those images are requested while the document loads, so they are
         * usually not ready yet. The viewer opens the organizer by itself
         * once the last image arrives, which is why openOrganizer also sets
         * the viewer's flag.
         */
        runTask(task);
      }

      // A document of an onboarding is set up once the viewer has its fields ready.
      if (workflowRef.current) {
        window.setTimeout(() => setupFlowRef.current(), 300);
      }
    },
    [refreshFieldCount, runTask]
  );

  const onDocumentLoadFailed = useCallback(
    (args: LoadFailedEventArgs) => {
      // A password-protected file is not a failure: the viewer asks for the
      // password in its own dialog.
      if (args.isPasswordRequired) {
        return;
      }

      showToast('Could not open this PDF. The file may be damaged or not a PDF.');
    },
    [showToast]
  );

  // A redaction dialog that was cancelled reports a change without an action.
  /** An annotation or redaction changed: while preparing, it is saved with the rest. */
  const onAnnotationEdit = useCallback(() => {
    markEdited();
    scheduleSave();
  }, [markEdited, scheduleSave]);

  const onAnnotationChanged = useCallback(
    (args: AnnotationChangedEventArgs) => {
      if (args.action || args.isRedacted) {
        onAnnotationEdit();
      }
    },
    [onAnnotationEdit]
  );

  const onFormFieldsChanged = useCallback(() => {
    markEdited();
    refreshFieldCount();

    if (workflowRef.current?.kind === 'prepare') {
      refreshStats();
      scheduleSave();
    }
  }, [markEdited, refreshFieldCount, refreshStats, scheduleSave]);

  /** A field was moved, resized or changed while preparing a document. */
  const onFieldLayoutChanged = useCallback(() => {
    markEdited();

    if (workflowRef.current?.kind === 'prepare') {
      refreshStats();
      scheduleSave();
    }
  }, [markEdited, refreshStats, scheduleSave]);

  // Cancelling the organizer's apply step reports a save without changes.
  const onPageOrganizerSaved = useCallback(
    (args: PageOrganizerSavedEventArgs) => {
      if (!String(args.organizePageActions ?? '').includes('applyCancelled')) {
        markEdited();
        scheduleSave();
      }
    },
    [markEdited, scheduleSave]
  );

  /* ----------------------------------------------------------- exporting */

  const exportPdf = useCallback(async () => {
    const viewer = viewerRef.current;
    if (!viewer || !doc) {
      return;
    }

    if (!inTauri) {
      // The status changes when the viewer reports the download (downloadEnd).
      viewer.download();
      return;
    }

    try {
      const blob = await viewer.saveAsBlob();
      const base64 = bytesToBase64(await blob.arrayBuffer());
      const saved = await saveFile(doc.name, base64);

      if (saved) {
        showToast(`Saved ${doc.name}`);
        setStatus('exported');
      }
    } catch {
      showToast('Could not save the PDF');
    }
  }, [doc, showToast]);

  const onDownloadStart = useCallback(
    (args: DownloadStartEventArgs) => {
      if (!inTauri) {
        return;
      }

      // Tauri cannot use the browser download, so the native save flow takes over.
      args.cancel = true;
      void exportPdf();
    },
    [exportPdf]
  );

  const onDownloadEnd = useCallback(() => {
    if (!inTauri) {
      setStatus('exported');
      showToast(`Downloaded ${docRef.current?.name ?? 'the PDF'}`);
    }
  }, [showToast]);

  /* -------------------------------------------------------------- print */

  const onPrintStart = useCallback(
    (args: PrintStartEventArgs) => {
      const viewer = viewerRef.current;
      if (!viewer || !doc || !nativePrint.current) {
        return;
      }

      args.cancel = true;
      showToast('Opening the print screen…');

      void (async () => {
        try {
          const blob = await viewer.saveAsBlob();
          const base64 = bytesToBase64(await blob.arrayBuffer());
          const printed = await printPdf(doc.name, base64);

          if (printed) {
            showToast(`Sent ${doc.name} to print`);
          } else {
            showToast('Printing cancelled');
          }
        } catch (error) {
          showToast(`Could not print: ${reason(error)}`);
        }
      })();
    },
    [doc, showToast]
  );

  /* -------------------------------------------------- annotation export */

  const onExportStart = useCallback(
    (args: ExportStartEventArgs) => {
      if (!inTauri) {
        return;
      }

      // The nested export started by exportAnnotationsAsObject must not be
      // cancelled, otherwise its promise never resolves.
      if (exportingNatively.current) {
        return;
      }

      exportingNatively.current = true;
      args.cancel = true;
      showToast('Preparing annotations…');

      void (async () => {
        try {
          const viewer = viewerRef.current;
          if (!viewer) {
            throw new Error('the viewer is not ready');
          }

          const json = await viewer.exportAnnotationsAsObject();

          if (!json) {
            throw new Error('no annotations were returned');
          }

          const base64 = bytesToBase64(new TextEncoder().encode(String(json)));
          const saved = await saveFile(`${baseName(doc?.name ?? 'document')}.json`, base64);

          showToast(saved ? 'Annotations exported' : 'Export cancelled');
        } catch (error) {
          showToast(`Could not export annotations: ${reason(error)}`);
        } finally {
          exportingNatively.current = false;
        }
      })();
    },
    [doc, showToast]
  );

  const onExportSuccess = useCallback(
    (args: ExportSuccessEventArgs) => {
      // In Tauri the native save flow owns the message.
      if (!inTauri) {
        showToast(`Annotations exported (${args.fileName})`);
      }
    },
    [showToast]
  );

  const onExportFailed = useCallback(
    (args: ExportFailureEventArgs) => {
      if (exportingNatively.current) {
        return;
      }

      showToast(`Could not export annotations: ${args.errorDetails}`);
    },
    [showToast]
  );

  /* ---------------------------------------------------------- Compare */

  /** The open document with every edit applied, for "Use the open document". */
  const getOpenDocument = useCallback(async (): Promise<DocFile> => {
    const viewer = viewerRef.current;
    const current = docRef.current;

    if (!viewer || !current) {
      throw new Error('No document is open');
    }

    const blob = await viewer.saveAsBlob();
    const name =
      statusRef.current === 'edited' ? `${baseName(current.name)} (edited).pdf` : current.name;

    return { name, base64: bytesToBase64(await blob.arrayBuffer()) };
  }, []);

  /** FR-SANITIZE AC7: Original is the snapshot, Modified is the document as it is now. */
  const compareWithOriginal = useCallback(async () => {
    const original = snapshot.current;
    const current = docRef.current;

    if (!original || !current) {
      return;
    }

    try {
      const modified = await getOpenDocument();
      closeOverlays(viewerRef.current);
      setOrganizing(false);
      setCompareSeed({
        original: { name: `${baseName(current.name)} (original).pdf`, base64: bytesToBase64(original) },
        modified
      });
      setScreen('compare');
    } catch {
      showToast('Could not compare with the original');
    }
  }, [getOpenDocument, showToast]);

  /* --------------------------------------------------------------- rail */

  const onRailSelect = useCallback(
    (item: RailItem) => {
      const viewer = viewerRef.current;

      // The Sanitize item starts the flow, or ends it when it is already open.
      if (item === 'sanitize') {
        if (sanitizeStep) {
          endSanitize();
        } else {
          void startSanitize();
        }
        return;
      }

      // N5: any other tool ends the flow. The thumbnail pane does not.
      if (sanitizeStep && item !== 'pages') {
        endSanitize();
      }

      // Send for signature asks which onboarding the document goes into.
      if (item === 'request') {
        closeOverlays(viewer);
        setOrganizing(false);
        requestSignatures();
        return;
      }

      if (item === 'compare') {
        closeOverlays(viewer);
        setOrganizing(false);
        setCompareSeed(null);
        setScreen('compare');
        return;
      }

      // N1: opening any rail item first closes the organizer.
      closeOverlays(viewer);

      /*
       * A pending "organize" task is replaced here. The landing-page tile sets
       * it before the viewer has loaded the document, so the user can pick
       * another tool while the file is still loading. The pending task would
       * otherwise re-open the organizer once `documentLoad` fires.
       */
      if (pendingTask.current === 'organize' && item !== 'organize') {
        pendingTask.current = null;
      }

      if (item === 'organize') {
        setMode('view');
        openOrganizer(viewer);
        setOrganizing(true);
        return;
      }

      // Any other tool replaces the organizer, so its highlight goes away.
      setOrganizing(false);

      // The comments panel belongs to the annotation tool.
      commentsPanelWasOpen.current = false;
      setCommentsPanelOpen(item === 'annotate' && isCommentsPanelSupported());

      if (item === 'pages') {
        setMode('view');
        setThumbsOpen(toggleThumbnails(viewer));
        return;
      }

      if (item === 'view') {
        setMode('view');
        closeFeatureToolbars(viewer);
        return;
      }

      const next = item as EditMode;

      // Selecting the active rail item again closes it (FR-ANNOT AC1). The
      // form designer counts as part of Fill & Sign. The flow's own toolbar
      // does not count: choosing a tool after it ends the flow opens the tool.
      const openMode = sanitizeStep ? 'view' : mode;
      if (openMode === next || (next === 'sign' && openMode === 'design')) {
        setMode('view');
        closeFeatureToolbars(viewer);
        return;
      }

      setMode(next);
      applyMode(viewer, next);

      if (next === 'sign') {
        refreshFieldCount();
      }
    },
    [mode, refreshFieldCount, sanitizeStep, endSanitize, startSanitize, requestSignatures]
  );

  /* ---------------------------------------------- keeping the rail in sync */

  /*
   * The viewer can close its own toolbars, the organizer, the comments panel
   * and the thumbnail pane from buttons inside it. It raises no event for
   * those, so the app reads the state back after each click or key press
   * (once the viewer has handled it), instead of on a timer.
   */
  const syncFromViewer = useCallback(() => {
    const viewer = viewerRef.current;
    if (!viewer) {
      return;
    }

    const next = currentMode(viewer);
    setMode((current) => {
      if (next !== 'view') {
        return next;
      }
      // Fill & Sign has no viewer toolbar. Closing the form designer
      // returns to Fill & Sign, where it was opened from.
      if (current === 'sign' || current === 'design') {
        return 'sign';
      }
      return 'view';
    });

    const thumbs = viewer.viewerBase?.navigationPane?.isThumbnailOpen ?? false;
    setThumbsOpen((current) => (current === thumbs ? current : thumbs));

    /*
     * The flag is only cleared when the organizer was open and has closed
     * since the last check. A request that is still waiting for the preview
     * images keeps the highlight, because the organizer opens later on.
     */
    const organizerOpen = viewer.pageOrganizer?.isOrganizeWindowOpen ?? false;
    if (organizerWasOpen.current && !organizerOpen) {
      setOrganizing(false);
    }
    organizerWasOpen.current = organizerOpen;

    /*
     * The comments panel's ✕ button resets the flag, so that the panel opens
     * again the next time the annotation tool is picked. The check waits for
     * the panel to have been open first, so that the request is not undone
     * before the viewer has shown it.
     */
    const panelOpen = isCommentsPanelOpen(viewer);
    if (panelOpen) {
      commentsPanelWasOpen.current = true;
    } else if (commentsPanelWasOpen.current) {
      commentsPanelWasOpen.current = false;
      setCommentsPanelOpen(false);
    }

    // Toolbars are built when first opened, so their labels are fixed here.
    fixToolbarLabels(viewer);
  }, []);

  useEffect(() => {
    if (!doc) {
      return;
    }

    let frame = 0;
    let timer = 0;

    // Once on the next frame, and once after the viewer's own animations.
    const schedule = () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      frame = window.requestAnimationFrame(syncFromViewer);
      timer = window.setTimeout(syncFromViewer, 400);
    };

    document.addEventListener('click', schedule);
    document.addEventListener('keyup', schedule);
    return () => {
      document.removeEventListener('click', schedule);
      document.removeEventListener('keyup', schedule);
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [doc, syncFromViewer]);

  /* ------------------------------------------------------------- render */

  // N4: Home and Compare never unmount the viewer while a document is open.
  const showStartOverlay = screen === 'start' && doc !== null;
  const showCompare = screen === 'compare';

  // The app bar belongs to the editor. It is hidden on the start screen and
  // while the start screen is shown as an overlay on top of the editor.
  const showTopBar = screen === 'editor' && doc !== null;

  // The document of an onboarding that is open, with the person it belongs to.
  const flowDocument = workflow ? flowOnboarding?.documents.find((entry) => entry.id === workflow.docId) : undefined;
  const signer =
    workflow?.kind === 'sign' ? flowOnboarding?.recipients.find((entry) => entry.id === workflow.recipientId) : undefined;
  const backLabel = 'Back to ' + (flowOnboarding?.person ?? 'the onboarding');

  // The rail highlights the feature that is currently open.
  const railActive: RailItem = sanitizeStep
    ? 'sanitize'
    : organizing
    ? 'organize'
    : thumbsOpen
      ? 'pages'
      : mode === 'design'
        ? 'sign'
        : mode;

  const onTask = (task: StartTask) => {
    if (task === 'compare') {
      compareReturn.current = 'start';
      setScreen('compare');
      return;
    }

    // A tile on the start screen shown over an open document runs its task
    // on that document.
    closeOverlays(viewerRef.current);
    setOrganizing(false);
    setScreen('editor');
    runTask(task);
  };

  const startScreenProps = {
    onOpenFile: (file: File, task?: StartTask) => void openFile(file, task),
    onOpenSample: (task?: StartTask) => void openSample(task),
    onBack: () => setScreen('dashboard'),
    onTask
  };
  const continueDocumentName =
    doc && status !== 'exported' && !workflow ? doc.name : undefined;

  return (
    <>
      {doc ? (
        <div className={`app editor${phone ? ' phone' : ''}${organizing ? ' organizing' : ''}`}>
          {showTopBar ? (
            <TopBar
              fileName={doc.name}
              saveState={workflow?.kind === 'prepare' ? saveText : STATUS_TEXT[status]}
              edited={status === 'edited'}
              onHome={workflow ? requestLeave : goHome}
              onExport={() => void exportPdf()}
              homeLabel={workflow ? 'Back to ' + (flowOnboarding?.person ?? 'the onboarding') : 'Home'}
              hideExport={workflow !== null}
            />
          ) : null}

          <div className="workspace">
            {!phone ? (
              <Rail
                active={railActive}
                onSelect={onRailSelect}
                variant="desktop"
                only={workflow ? WORKFLOW_RAIL[workflow.kind] : undefined}
              />
            ) : null}

            <main className="viewer-host">
              {workflow?.kind === 'prepare' && flowOnboarding && flowDocument && showTopBar ? (
                <PrepareBar
                  backLabel={backLabel}
                  docName={flowDocument.name}
                  recipients={flowOnboarding.recipients}
                  activeId={newFieldFor}
                  onActive={setNewFieldFor}
                  fieldsByRecipient={fieldStats.byRecipient}
                  unassigned={fieldStats.unassigned}
                  onAdd={addFieldOfKind}
                  placing={placing}
                  onSuggest={flowDocument.template && fieldStats.total === 0 ? suggestFields : undefined}
                  selected={selectedField ? { name: selectedField.name, ownerId: selectedField.ownerId } : null}
                  onAssignSelected={assignSelected}
                  onDeleteSelected={deleteSelected}
                  saveText={saveText}
                  onSend={sendForSignature}
                  onBack={requestLeave}
                />
              ) : null}

              {workflow?.kind === 'sign' && flowOnboarding && flowDocument && signer && showTopBar ? (
                <SigningBar
                  backLabel={backLabel}
                  docName={flowDocument.name}
                  recipient={signer}
                  done={signProgress.done}
                  total={signProgress.total}
                  message={signMessage}
                  onNext={() => {
                    if (!focusRemaining(viewerRef.current, signer.id)) {
                      showToast('Every required field is done');
                    }
                  }}
                  onFinish={() => void finishSigning()}
                  onBack={requestLeave}
                />
              ) : null}

              {workflow?.kind === 'final' && flowOnboarding && flowDocument && !sanitizeStep && showTopBar ? (
                <FinalBar
                  backLabel={backLabel}
                  docName={flowDocument.name}
                  signedText={'Signed by ' + flowDocument.signers.map((id) => flowOnboarding.recipients.find((entry) => entry.id === id)?.name ?? '').join(', ')}
                  onDownload={() => void downloadFinal(flowDocument.id)}
                  onShareSafe={() => void startSanitize()}
                  onCompare={() => void compareFinal(flowDocument.id)}
                  onBack={requestLeave}
                />
              ) : null}

              {!workflow && mode === 'sign' && showTopBar ? (
                <SignBar
                  fieldCount={fieldCount}
                  canDesign={!phone}
                  onNextField={() => {
                    if (!focusNextEmptyField(viewerRef.current)) {
                      showToast('Every field is filled in');
                    }
                  }}
                  onSignature={() => startSignature(viewerRef.current, 'HandWrittenSignature')}
                  onInitials={() => startSignature(viewerRef.current, 'Initial')}
                  onDesign={() => {
                    setMode('design');
                    applyMode(viewerRef.current, 'design');
                  }}
                  onClose={() => setMode('view')}
                />
              ) : null}

              {sanitizeStep && showTopBar ? (
                <SanitizeFlow
                  step={sanitizeStep}
                  onStep={(step) => {
                    if (step !== sanitizeStep) {
                      enterSanitizeStep(step);
                    }
                  }}
                  onClose={endSanitize}
                  terms={terms}
                  activeTerm={activeTerm}
                  onAddTerm={addTerm}
                  onRemoveTerm={removeTerm}
                  onSearchTerm={searchTerm}
                  canCompare={snapshot.current !== null}
                  onCompare={() => void compareWithOriginal()}
                  results={termResults}
                  checking={checking}
                  onCheck={() => void checkTerms()}
                  clearProps={clearProps}
                  onClearProps={setClearProps}
                  onProperties={() => void showProperties()}
                  onExport={exportCleanCopy}
                />
              ) : null}

              <div className="viewer-frame" ref={frameRef}>
                <Suspense
                  fallback={
                    <div className="viewer-loading" role="status">
                      Loading the editor…
                    </div>
                  }
                >
                  <PdfEditor
                    key={docKey}
                    id={VIEWER_ID}
                    viewerRef={viewerRef}
                    resourceUrl={viewerResourceUrl}
                    documentPath={doc.base64}
                    downloadFileName={doc.name}
                    exportAnnotationFileName={baseName(doc.name)}
                    toolbarSettings={{ toolbarItems: workflow ? WORKFLOW_TOOLBAR_ITEMS : TOOLBAR_ITEMS }}
                    isCommandPanelOpen={commentsPanelOpen}
                    enablePageOrganizer
                    enableFormDesigner
                    enableNavigationToolbar={false}
                    enableThumbnail
                    documentLoad={onDocumentLoad}
                    documentLoadFailed={onDocumentLoadFailed}
                    annotationAdd={onAnnotationEdit}
                    annotationRemove={onAnnotationEdit}
                    annotationPropertiesChange={onAnnotationEdit}
                    annotationMove={onAnnotationEdit}
                    annotationResize={onAnnotationEdit}
                    annotationChanged={onAnnotationChanged}
                    addSignature={onFillChange}
                    removeSignature={onFillChange}
                    moveSignature={markEdited}
                    resizeSignature={markEdited}
                    signaturePropertiesChange={markEdited}
                    commentAdd={markEdited}
                    commentEdit={markEdited}
                    commentDelete={markEdited}
                    commentStatusChanged={markEdited}
                    formFieldAdd={onFormFieldsChanged}
                    formFieldRemove={onFormFieldsChanged}
                    formFieldMove={onFieldLayoutChanged}
                    formFieldResize={onFieldLayoutChanged}
                    formFieldPropertiesChange={onFieldLayoutChanged}
                    formFieldClick={onFieldClick}
                    formFieldSelect={onFieldSelect}
                    formFieldUnselect={() => setSelectedField(null)}
                    pageOrganizerSaved={onPageOrganizerSaved}
                    downloadStart={onDownloadStart}
                    downloadEnd={onDownloadEnd}
                    printStart={onPrintStart}
                    exportStart={onExportStart}
                    exportSuccess={onExportSuccess}
                    exportFailed={onExportFailed}
                    style={{ height: '100%', width: '100%' }}
                  />
                </Suspense>
                {datePick && workflow?.kind === 'sign' ? (
                  <Suspense fallback={null}>
                    <DateFieldPicker
                      box={datePick.box}
                      value={datePick.value}
                      onPick={onDatePicked}
                      onClose={() => setDatePick(null)}
                    />
                  </Suspense>
                ) : null}
              </div>
            </main>
          </div>

          {phone && !workflow ? (
            <Rail active={railActive} onSelect={onRailSelect} variant="phone" hidden={organizing} />
          ) : null}
        </div>
      ) : null}

      {showStartOverlay ? (
        <div className="overlay start-overlay">
          <StartScreen
            {...startScreenProps}
            continueWith={continueDocumentName}
            onContinue={() => setScreen('editor')}
          />
        </div>
      ) : null}

      {screen === 'start' && doc === null ? <StartScreen {...startScreenProps} /> : null}

      {screen === 'dashboard' ? (
        <div className="overlay">
          <Dashboard
            onboardings={onboardings}
            loading={!onboardingsLoaded}
            onOpen={openOnboarding}
            onNew={() => setNewDialog(true)}
            onSamples={() => void addSamples()}
            onQuickTools={() => setScreen('start')}
            samplesBusy={samplesBusy}
            continueWith={continueDocumentName}
            onContinue={() => setScreen('editor')}
          />
        </div>
      ) : null}

      {screen === 'detail' && activeOnboarding ? (
        <div className="overlay">
          <OnboardingDetail
            onboarding={activeOnboarding}
            canPrepare={!phone}
            busy={working}
            onBack={() => setScreen('dashboard')}
            onAddTemplate={(id) => void addTemplate(id)}
            onAddFile={(file) => void addUploaded(file)}
            onAddRecipient={(name, role) => void addRecipient(name, role)}
            onRemoveRecipient={(id) => void removeRecipient(id)}
            onPrepare={(id) => void startPrepare(id)}
            onSignAs={(id, who) => void startSign(id, who)}
            onViewFinal={(id) => void viewFinal(id)}
            onDownload={(id) => void downloadFinal(id)}
            onCompare={(id) => void compareFinal(id)}
            onShareSafe={(id) => void viewFinal(id, 'sanitize')}
            onRemoveDocument={(id) => void removeDocument(id)}
            onDeleteOnboarding={() => void deleteActive()}
          />
        </div>
      ) : null}

      {newDialog ? (
        <NewOnboardingDialog
          defaultSender={rememberedSender()}
          onCreate={(input) => void createNew(input)}
          onClose={() => {
            pendingRequestNew.current = false;
            setNewDialog(false);
          }}
        />
      ) : null}

      {requestOpen && !newDialog && doc ? (
        <RequestDialog
          fileName={doc.name}
          onboardings={onboardings}
          busy={working}
          onChoose={(id) => void attachOpenDocument(id)}
          onNew={() => {
            pendingRequestNew.current = true;
            setNewDialog(true);
          }}
          onClose={() => setRequestOpen(false)}
        />
      ) : null}

      {showCompare ? (
        <Suspense
          fallback={
            <div className="overlay compare-overlay viewer-loading" role="status">
              Loading Compare…
            </div>
          }
        >
          <CompareView
            openDocumentName={doc?.name}
            getOpenDocument={doc ? getOpenDocument : undefined}
            initialPair={compareSeed ?? undefined}
            onClose={() => {
              setCompareSeed(null);
              setScreen(doc ? 'editor' : compareReturn.current);
            }}
            onToast={showToast}
          />
        </Suspense>
      ) : null}

      {propsDialog ? (
        <PropertiesDialog
          state={propsDialog}
          onConfirm={confirmPropsDialog}
          onClose={closePropsDialog}
        />
      ) : null}

      {confirm ? (
        <ConfirmDialog
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirm.confirmLabel}
          cancelLabel={confirm.cancelLabel}
          confirmCss={confirm.confirmCss}
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            const { run } = confirm;
            setConfirm(null);
            run();
          }}
        />
      ) : null}

      {toast ? (
        <div className="toast" role="status">
          {toast}
        </div>
      ) : null}
    </>
  );
}

