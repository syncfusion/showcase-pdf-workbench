export type AppPlatform = 'web' | 'desktop' | 'android' | 'ios';

const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;

/** True when running inside a Tauri shell (desktop or mobile). */
export const inTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

function detectPlatform(): AppPlatform {
  if (!inTauri) {
    return 'web';
  }

  if (/android/i.test(ua)) {
    return 'android';
  }

  // iPadOS reports a desktop Mac UA, so it is detected through the touch-capable
  // platform hints that Safari exposes instead.
  const isIpadOs =
    /iPad/i.test(ua) ||
    (/Macintosh/i.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1);

  if (isIpadOs) {
    return 'ios';
  }

  if (/iPhone|iPod/i.test(ua)) {
    return 'ios';
  }

  return 'desktop';
}

export const currentPlatform: AppPlatform = detectPlatform();

export function getPlatform(): AppPlatform {
  return currentPlatform;
}

/**
 * True on macOS.
 *
 * Only macOS needs the native print panel, because WKWebView has no
 * window.print. Every other platform prints through the WebView.
 */
export function isMacOs(): boolean {
  if (!inTauri) {
    return false;
  }

  return /mac/i.test(ua) || /mac/i.test(navigator.platform ?? '');
}

export function isPhone(): boolean {
  return typeof window !== 'undefined' && window.innerWidth <= 640;
}

/**
 * Folder that holds pdfium.js and pdfium.wasm.
 *
 * The viewer loads these files from a web worker, so the URL has to be
 * absolute. It must not end with a slash, because the viewer appends
 * "/pdfium.js" to it.
 */
export const viewerResourceUrl = new URL(
  `${import.meta.env.BASE_URL}ej2-pdfviewer-lib`,
  window.location.origin
).href;

/* Public files resolve under the Vite base, so they load at any app path. */
export const sampleDocumentUrl = `${import.meta.env.BASE_URL}sample.pdf`;
export const sampleDocumentUrlV2 = `${import.meta.env.BASE_URL}sample-v2.pdf`;
/* The Share-Safe sample: invented names, numbers and file properties. */
export const sampleDocumentUrlPii = `${import.meta.env.BASE_URL}sample-pii.pdf`;

/* -------------------------------------------------------------------------
   Theming
   -------------------------------------------------------------------------
   The app offers a light and a dark theme, switched with the theme toggle.
   The choice is kept in local storage. On the first visit, before anything
   is chosen, the app starts in the operating system colour scheme. The
   Syncfusion components read their colours from CSS variables that are
   defined twice: once for the light values on `:root` and once for the dark
   values on `.e-dark-mode`. Adding or removing that class on `<body>`
   therefore switches every Syncfusion component and the app tokens at the
   same time.
   ------------------------------------------------------------------------- */

const DARK_CLASS = 'e-dark-mode';
const THEME_STORAGE_KEY = 'pdf-editor.theme';

export type Theme = 'light' | 'dark';

let currentTheme: Theme = 'light';
const themeListeners = new Set<(theme: Theme) => void>();

function initialTheme(): Theme {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') {
      return stored;
    }
  } catch {
    // Storage can be blocked, for example in a private window.
  }

  const prefersDark =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;

  return prefersDark ? 'dark' : 'light';
}

function applyTheme(theme: Theme): void {
  currentTheme = theme;
  document.body.classList.toggle(DARK_CLASS, theme === 'dark');
}

/** Applies the saved theme, or the operating system scheme on a first visit. */
export function initTheme(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  applyTheme(initialTheme());
}

/** The theme in use. */
export function getTheme(): Theme {
  return currentTheme;
}

/** Switches the theme at once and keeps it for the next visit. */
export function setTheme(theme: Theme): void {
  applyTheme(theme);

  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // The choice still applies for this session.
  }

  themeListeners.forEach((listener) => listener(theme));
}

/** Calls the listener whenever the theme changes. */
export function onThemeChange(listener: (theme: Theme) => void): () => void {
  themeListeners.add(listener);
  return () => themeListeners.delete(listener);
}

/** True when the dark theme is currently applied. */
export function isDarkMode(): boolean {
  return currentTheme === 'dark';
}
