import type { PdfViewerComponent } from '@syncfusion/ej2-react-pdfviewer';
import { currentPlatform, isPhone } from './platform';

/**
 * The feature that is currently open. Only one at a time.
 *
 * - `sign` is the app's own Fill & Sign bar: the form fields of the document
 *   are filled in place and signatures are added. No viewer toolbar is open.
 * - `design` is the viewer's form designer toolbar, which creates and edits
 *   form fields. It is reached from the Fill & Sign bar.
 */
export type EditMode = 'view' | 'annotate' | 'sign' | 'design' | 'redact';

/** A form field as `retrieveFormFields` returns it; only the parts the app reads. */
interface FormFieldInfo {
  name?: string;
  type?: string;
  value?: unknown;
  isChecked?: boolean;
  isSelected?: boolean;
  isReadOnly?: boolean;
  pageIndex?: number;
}

/** Toolbar item names accepted by `toolbar.showToolbarItem`. */
export type ToolbarItemList = string[];

interface FormDesignerToolbarModule {
  showFormDesignerToolbar(element?: HTMLElement | null, isInitialLoading?: boolean): void;
  resetFormDesignerToolbar(): void;
  isToolbarHidden: boolean;
  toolbarElement: HTMLElement;
}

interface AnnotationToolbarModule {
  showAnnotationToolbar(element?: HTMLElement | null, isInitialLoading?: boolean, isShow?: boolean): void;
  isToolbarHidden: boolean;
  toolbarElement: HTMLElement;
}

interface RedactionToolbarModule {
  showRedactionToolbar(element?: HTMLElement | null, isInitialLoading?: boolean, isShow?: boolean): void;
  isToolbarHidden: boolean;
  toolbarElement: HTMLElement;
}

/** The parts of the page organizer that the app reads. */
interface PageOrganizerModule {
  openPageOrganizer(): void;
  closePageOrganizer(): void;
  isOrganizeWindowOpen: boolean;
}

export interface ViewerHandle {
  element?: HTMLElement;
  /** True while form fields are edited as shapes instead of being filled in. */
  designerMode: boolean;
  isAnnotationToolbarVisible: boolean;
  isFormDesignerToolbarVisible: boolean;
  isRedactionToolbarVisible: boolean;
  /** Tells the viewer to show or hide the organizer dialog. */
  isPageOrganizerOpen: boolean;
  /** Tells the viewer to show or hide the comments (command) panel. */
  isCommandPanelOpen: boolean;
  toolbar: {
    showAnnotationToolbar(visible: boolean): void;
    showRedactionToolbar(visible: boolean): void;
    showToolbarItem(items: ToolbarItemList, isVisible: boolean): void;
  };
  toolbarModule: {
    formDesignerToolbarModule: FormDesignerToolbarModule;
    annotationToolbarModule: AnnotationToolbarModule;
    redactionToolbarModule: RedactionToolbarModule;
  };
  annotationModule: {
    showCommentsPanel(): void;
  };
  annotation?: {
    setAnnotationMode(type: string): void;
  };
  retrieveFormFields(): FormFieldInfo[];
  focusFormField(field: unknown): void;
  pageOrganizer: PageOrganizerModule;
  viewerBase: {
    navigationPane: {
      openThumbnailPane(): void;
      closeThumbnailPane(): void;
      isThumbnailOpen: boolean;
      closeCommentPanelContainer(): void;
    };
  };
}

type Viewer = PdfViewerComponent & ViewerHandle;

const TOOLBAR_ITEMS_TO_HIDE: ToolbarItemList = [
  'AnnotationEditTool',
  'FormDesignerEditTool',
  'RedactionEditTool',
  'OrganizePagesTool',
  'DownloadOption'
];

/** Hides the toolbar entries that the app drives from its own rail. */
export function hideAppControlledToolbarItems(viewer: Viewer | null): void {
  viewer?.toolbar.showToolbarItem(TOOLBAR_ITEMS_TO_HIDE, false);
}

/** Closes the comments panel. */
export function closeCommentsPanel(viewer: Viewer | null): void {
  viewer?.viewerBase?.navigationPane?.closeCommentPanelContainer();
}

/**
 * True when the comments panel should appear next to the editor.
 *
 * The panel is a side panel on web and desktop. Android and iOS use their
 * own comments view, and a narrow window uses the phone layout, so the
 * panel is left closed there.
 */
export function isCommentsPanelSupported(): boolean {
  if (currentPlatform === 'android' || currentPlatform === 'ios') {
    return false;
  }

  return !isPhone();
}

/**
 * Reads whether the comments panel is on screen.
 *
 * The panel hides itself through its own ✕ button, so the element's
 * visibility is the only place the real state is kept.
 */
export function isCommentsPanelOpen(viewer: Viewer | null): boolean {
  const id = (viewer as unknown as { element?: { id?: string } })?.element?.id;

  if (!id) {
    return false;
  }

  const panel = document.getElementById(`${id}_commantPanel`);

  return !!panel && panel.style.display !== 'none';
}

/** Closes the page organizer and the comments panel. */
export function closeOverlays(viewer: Viewer | null): void {
  if (!viewer) {
    return;
  }

  /*
   * The flag is cleared first. The viewer opens the organizer by itself when
   * the last preview image arrives, so an open request that is still waiting
   * for those images has to be cancelled here. Without it the organizer would
   * appear later, after the user had already moved on to another tool.
   */
  viewer.isPageOrganizerOpen = false;

  if (viewer.pageOrganizer?.isOrganizeWindowOpen) {
    viewer.pageOrganizer.closePageOrganizer();
  }

  closeCommentsPanel(viewer);
}

/** Closes every feature toolbar. Used by the "View" rail item. */
export function closeFeatureToolbars(viewer: Viewer | null): void {
  if (!viewer) {
    return;
  }

  const modules = viewer.toolbarModule;

  /*
   * On mobile the viewer builds the feature toolbars only when they are
   * opened, so their element can be missing. The public toggle reads that
   * element directly and would fail when it is absent.
   */
  const annotation = modules?.annotationToolbarModule;
  if (annotation?.toolbarElement) {
    viewer.toolbar.showAnnotationToolbar(false);
  }

  const redaction = modules?.redactionToolbarModule;
  if (redaction?.toolbarElement) {
    viewer.toolbar.showRedactionToolbar(false);
  }

  if (annotation && viewer.isAnnotationToolbarVisible) {
    // The toggle only hides the toolbar when its own flag allows it, so the
    // element is hidden directly here as well.
    annotation.toolbarElement.style.display = 'none';
    annotation.isToolbarHidden = false;
    viewer.isAnnotationToolbarVisible = false;
  }

  if (redaction && viewer.isRedactionToolbarVisible) {
    redaction.toolbarElement.style.display = 'none';
    redaction.isToolbarHidden = false;
    viewer.isRedactionToolbarVisible = false;
  }

  const formDesigner = modules?.formDesignerToolbarModule;
  if (formDesigner && viewer.isFormDesignerToolbarVisible) {
    formDesigner.toolbarElement.style.display = 'none';
    formDesigner.isToolbarHidden = true;
    viewer.isFormDesignerToolbarVisible = false;
  }

  // Closing the form designer returns the fields to fill-in mode. Without
  // this they stay selectable shapes and typing into them does nothing.
  if (viewer.designerMode) {
    viewer.designerMode = false;
  }

  hideEmptyMobileToolbars(viewer);
}

/**
 * On mobile the viewer destroys the content of a feature toolbar but leaves
 * the empty container behind, which still takes up space above the document.
 * Those containers are hidden here.
 */
function hideEmptyMobileToolbars(viewer: Viewer): void {
  const element = (viewer as unknown as { element?: { id?: string } }).element;

  if (!element?.id) {
    return;
  }

  const ids = [
    `${element.id}_mobileAnnotationToolbar`,
    `${element.id}_mobileRedactionToolbar`
  ];

  for (const id of ids) {
    const container = document.getElementById(id);

    if (container && container.children.length === 0) {
      container.style.display = 'none';
    }
  }
}

/**
 * Opens the toolbar that matches the mode and closes the others (N2).
 * The "view" mode closes every feature toolbar.
 */
export function applyMode(viewer: Viewer | null, mode: EditMode): void {
  if (!viewer) {
    return;
  }

  closeFeatureToolbars(viewer);

  switch (mode) {
    case 'annotate':
      viewer.toolbar.showAnnotationToolbar(true);
      break;
    case 'redact':
      viewer.toolbar.showRedactionToolbar(true);
      break;
    case 'design': {
      const formDesigner = viewer.toolbarModule?.formDesignerToolbarModule;
      // The form designer toolbar is not created on mobile, so there is
      // nothing to open there.
      if (formDesigner?.toolbarElement) {
        formDesigner.isToolbarHidden = true;
        formDesigner.showFormDesignerToolbar(null, false);
      }
      break;
    }
    case 'sign':
      // Fill & Sign has no viewer toolbar: the fields are filled in place
      // and the app's own bar offers the signature tools.
      break;
    case 'view':
      break;
  }
}

/**
 * Opens the page organizer dialog.
 *
 * The organizer shows a preview image of every page, so the viewer can only
 * open it once all of those images have arrived. When they are still on their
 * way, the request is remembered by the viewer and the dialog appears as soon
 * as the last image comes in.
 */
export function openOrganizer(viewer: Viewer | null): void {
  if (!viewer) {
    return;
  }

  // The viewer opens the organizer by itself when the images arrive.
  viewer.isPageOrganizerOpen = true;

  // This covers the case where the images are already there.
  viewer.pageOrganizer.openPageOrganizer();
}

export function closeOrganizer(viewer: Viewer | null): void {
  if (!viewer) {
    return;
  }

  viewer.isPageOrganizerOpen = false;

  if (viewer.pageOrganizer?.isOrganizeWindowOpen) {
    viewer.pageOrganizer.closePageOrganizer();
  }
}

/* ------------------------------------------------ Share-Safe (Sanitize) */

/** The document as it is now, with every edit applied (DF17, DF18). */
export async function documentBytes(viewer: Viewer | null): Promise<Uint8Array> {
  if (!viewer) {
    throw new Error('the viewer is not ready');
  }

  const blob = await viewer.saveAsBlob();
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * True when redactions are marked on the document but not applied yet. Applying
 * them (the viewer's own Apply action) turns the marks into removed content,
 * so a mark that is still listed has not removed anything.
 */
export function hasMarkedRedactions(viewer: Viewer | null): boolean {
  const marks = (viewer as unknown as { annotationCollection?: Array<{ shapeAnnotationType?: string }> } | null)
    ?.annotationCollection;
  return Array.isArray(marks) && marks.some((mark) => mark.shapeAnnotationType === 'Redaction');
}

/**
 * The text of every page, in page order. The viewer is imported here, not at
 * the top of the file, because it is loaded lazily with the editor and this
 * file is part of the start screen's bundle.
 */
export async function pageTexts(viewer: Viewer | null): Promise<string[]> {
  if (!viewer) {
    throw new Error('the viewer is not ready');
  }

  const { ExtractTextOption } = await import('@syncfusion/ej2-react-pdfviewer');
  const texts: string[] = [];

  for (let page = 0; page < viewer.pageCount; page++) {
    const { pageText } = await viewer.extractText(page, ExtractTextOption.TextOnly);
    texts.push(pageText ?? '');
  }

  return texts;
}

/** Lower case, with every run of white space (line breaks included) as one space. */
function normalized(value: string): string {
  return value.replace(/\s+/g, ' ').trim().toLowerCase();
}

/**
 * How often `term` appears in the page texts, and on which pages (numbered
 * from 1). The match ignores case and line breaks, as the viewer's search does.
 */
export function countMatches(texts: string[], term: string): { count: number; pages: number[] } {
  const needle = normalized(term);
  const pages: number[] = [];
  let count = 0;

  if (needle === '') {
    return { count, pages };
  }

  texts.forEach((text, index) => {
    const haystack = normalized(text);
    let found = 0;
    for (let at = haystack.indexOf(needle); at !== -1; at = haystack.indexOf(needle, at + needle.length)) {
      found++;
    }
    if (found > 0) {
      count += found;
      pages.push(index + 1);
    }
  });

  return { count, pages };
}

/**
 * Highlights `term` with the viewer's text search. Asking for the term that is
 * already highlighted moves to its next match.
 */
export function searchForTerm(viewer: Viewer | null, term: string, again: boolean): void {
  const search = viewer?.textSearchModule;

  if (!search) {
    return;
  }

  if (again) {
    search.searchNext();
    return;
  }

  search.cancelTextSearch();
  search.searchText(term, false);
}

/** Removes the search highlights. */
export function clearTermSearch(viewer: Viewer | null): void {
  try {
    viewer?.textSearchModule?.cancelTextSearch();
  } catch {
    // Nothing was searched, or the document is gone.
  }
}

/** Toggles the thumbnail pane and reports the state the viewer ended up in. */
export function toggleThumbnails(viewer: Viewer | null): boolean {
  if (!viewer) {
    return false;
  }

  const pane = viewer.viewerBase?.navigationPane;
  if (!pane) {
    return false;
  }

  if (pane.isThumbnailOpen) {
    pane.closeThumbnailPane();
    return false;
  }

  pane.openThumbnailPane();
  return true;
}

/** Reads the toolbar state back from the viewer, used to keep the rail in sync (N3). */
export function currentMode(viewer: Viewer | null): EditMode {
  if (!viewer) {
    return 'view';
  }

  if (viewer.isAnnotationToolbarVisible) {
    return 'annotate';
  }

  if (viewer.isRedactionToolbarVisible) {
    return 'redact';
  }

  if (viewer.isFormDesignerToolbarVisible) {
    return 'design';
  }

  return 'view';
}

/** The fields a user can fill in, in page order. */
export function fillableFields(viewer: Viewer | null): FormFieldInfo[] {
  if (!viewer) {
    return [];
  }

  try {
    return viewer
      .retrieveFormFields()
      .filter((field) => !field.isReadOnly && !['buttonfield', 'button', 'barcode'].includes(fieldType(field)));
  } catch {
    // The viewer throws when no document is loaded yet.
    return [];
  }
}

/*
 * The viewer's runtime type names differ from its typings in case and
 * wording ("Checkbox" and "DropdownList" against "CheckBox" and "DropDown"),
 * so they are compared in lower case.
 */
function fieldType(field: FormFieldInfo): string {
  return String(field.type ?? '').toLowerCase();
}

/** Number of fields to fill in. The buttons of a radio group count once. */
export function countFillableFields(viewer: Viewer | null): number {
  return new Set(fillableFields(viewer).map((field) => field.name ?? '')).size;
}

/**
 * Moves the focus to the next field that is still empty, so the form can be
 * filled one field after another. Returns false when every field is filled.
 */
export function focusNextEmptyField(viewer: Viewer | null): boolean {
  const fields = fillableFields(viewer);

  // A radio group is filled when any of its buttons is selected.
  const answeredGroups = new Set(
    fields.filter((field) => fieldType(field) === 'radiobutton' && field.isSelected).map((field) => field.name)
  );

  const next = fields.find((field) => {
    switch (fieldType(field)) {
      case 'checkbox':
        return !field.isChecked;
      case 'radiobutton':
        return !answeredGroups.has(field.name);
      default:
        return field.value === undefined || field.value === null || field.value === '';
    }
  });

  if (!viewer || !next) {
    return false;
  }

  viewer.focusFormField(next);
  return true;
}

/**
 * Starts placing a signature (`HandWrittenSignature`) or initials
 * (`Initial`). The viewer opens its signature dialog; the result is placed
 * where the user clicks next.
 */
export function startSignature(viewer: Viewer | null, kind: 'HandWrittenSignature' | 'Initial'): void {
  viewer?.annotation?.setAnnotationMode(kind);
}

/**
 * Gives the viewer's toolbar buttons a proper accessible name.
 *
 * Drop-down buttons without visible text are named "dropdownbutton" by the
 * viewer, and the redaction toolbar's close button reuses the annotation
 * toolbar's label. The name is taken from the button's tooltip text.
 */
export function fixToolbarLabels(viewer: Viewer | null): void {
  const root = viewer?.element;

  if (!root) {
    return;
  }

  const redactionClose = document.getElementById(`${root.id}_redaction_close`);
  if (redactionClose && redactionClose.getAttribute('aria-label') !== 'Close Redaction Toolbar') {
    redactionClose.setAttribute('aria-label', 'Close Redaction Toolbar');
  }

  root.querySelectorAll<HTMLElement>('[aria-label="dropdownbutton"]').forEach((button) => {
    const item = button.closest<HTMLElement>('.e-toolbar-item');
    const name =
      button.getAttribute('title') ||
      item?.getAttribute('title') ||
      item?.getAttribute('aria-label') ||
      button.dataset.tooltipText ||
      readableId(button.id);

    if (name) {
      button.setAttribute('aria-label', name);
    }
  });
}

/** Turns an id such as "pdf-viewer_annotation_shapes" into "Shapes". */
function readableId(id: string): string {
  const last = id.split('_').filter(Boolean).pop() ?? '';
  const words = last.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/-/g, ' ').trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : '';
}
