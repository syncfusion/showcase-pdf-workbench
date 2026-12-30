# Share-Safe PDF (Syncfusion PDF Editor) — End-to-End Specification

Version: 1.2 (2026-12-17) · Owner: PDF Viewer team · Status: living document

Version 1.1 adds the **Share-Safe PDF** use case (FR-SANITIZE, FR-METADATA): review, redact, verify and export a copy that is safer to share, processed on the device. "Share-Safe PDF" is a placeholder name (TODO-01). The web build of the flow (start tile, rail item, four steps, clean export) is built and was checked in a desktop browser (§15 Phase 7); Tauri and Android were not run. Items marked **Open** below are not built yet.

Version 1.2 adds the **Onboarding Desk** use case (FR-ONBOARD, FR-DOCS, FR-PREPARE, FR-SIGNING, FR-COMPLETE): the app opens on a list of onboardings (a new hire or a client, each with a packet of PDFs); documents are prepared with signature, initials, date, text and checkbox fields for each person, sent for signature (each person takes a turn on the device), signed, and finished as a flattened signed copy that can be downloaded, compared with the original or made share-safe (v1.1). "Onboarding Desk" is a placeholder name (TODO-01). The web build is built and was checked in a desktop browser and at phone width (§12 Phase 8); Tauri and Android were not run. Nothing is sent anywhere: records and PDFs stay in the browser's IndexedDB (§11).

Project: `D:\Analysis\PDFrig\SyncfusionPdfEditor-Tauri`

---

## 0. How to use this document (read first)

Rules for any person or AI model working from this spec:

| # | Rule |
|---|---|
| R1 | Follow the phases in order (§12). Do one step at a time. Run that step's check before the next step. |
| R2 | Do NOT install, add or recommend any npm, NuGet, Cargo or other third-party package. Use only the dependencies listed in §3. (v1.1: §3.1 lists `@syncfusion/ej2-pdf`, which the viewer already installs; it is now declared directly. No other package was added.) |
| R3 | Prefer Syncfusion PDF Viewer / PDF Comparer APIs. Then browser APIs. Then Tauri APIs from the installed plugins. Write custom code only when none of these covers the need. |
| R4 | Reuse existing files, types and helpers (§5, §9). Create a new file only if §16 lists it as "new". |
| R5 | Do NOT invent business rules. Where this spec says `TODO-xx` (register in §17), stop and ask the owner. Do not guess. |
| R6 | Do not change behaviour that is marked **Done** unless a step says so. |
| R7 | Keep UI text exactly as written in this spec (quoted strings). |
| R8 | Every change must keep these working: `npm run build` (type-check + web build) and `cargo check` in `src-tauri`. |
| R9 | No code in this document. Steps name files, APIs and expected results only. |

Status words used below:

- **Done** — built, and tested on Web and Linux desktop.
- **Done (untested)** — built, but not yet tested on the named platform.
- **Open** — not built.
- **TODO-xx** — needs a decision from the owner (§17).

---

## 1. Purpose and scope

### 1.1 Purpose

A free PDF editor app, published to promote Syncfusion PDF Viewer and the Syncfusion brand (requirement from the PDF Viewer team). It is built entirely on Syncfusion PDF Viewer for React, inspired by PDFrig, and ships from one codebase to six targets.

**Use case (v1.1): Share-Safe PDF.** Someone reviews a PDF, redacts the sensitive parts, checks that they are gone, and exports a clean copy with its document properties removed. All of it runs on the device; nothing is uploaded. The app does not certify compliance with any law or policy, and its wording never says so (§10, FR-SANITIZE).

**Use case (v1.2): Onboarding Desk.** Someone preparing a new hire or a client keeps one packet of PDFs per person: adds documents from templates or uploads them, places the fields each person has to fill in, sends the document for signature, collects each person's signature on the device, and ends with a signed copy. The v1.1 Sanitize flow is reused for a share-safe copy of the signed document. Signatures are images placed on the page, not certificate-based digital signatures, and the app makes no claim that they are legally binding (§10, FR-COMPLETE).

### 1.2 Targets

| Target | Shell | Engine | Status |
|---|---|---|---|
| Web | Browser | Browser | Done |
| Windows 10/11 | Tauri 2 | WebView2 (Edge) | Done (untested) |
| macOS 11+ | Tauri 2 | WKWebView | Done (untested) |
| Linux (x64) | Tauri 2 | WebKitGTK 4.1 | Done |
| Android 7+ (API 24+) | Tauri 2 | Android System WebView | Done (untested) |
| iOS / iPadOS 15+ | Tauri 2 | WKWebView | Done (untested) |

### 1.3 In scope

View, Annotate, Fill & Sign (forms and signatures, form designer), Redact, Organize pages, Compare two PDFs (semantic text compare), Search, Print, Export the edited PDF, Export and import annotations, Thumbnails, Comments panel, Dark mode (follows the OS), and opening PDFs from the OS.

Added in v1.2: the **onboarding list and detail view**, document templates and upload, **Prepare** (field placement per person), **Send for signature**, **Sign as one person**, the **signed copy** (flattened) with download, compare and share-safe copy, and local storage of all of it on the device.

Added in v1.1: the guided **Sanitize** flow (Review, Redact, Verify, Export) and **document properties removal** on export (title, author, subject, keywords, creator, producer, language, dates, custom properties, XMP metadata, and embedded file attachments).

### 1.4 Out of scope (decided)

| Item | Reason |
|---|---|
| Merge PDFs | Removed by the PDF Viewer team |
| Office to PDF | Removed by the PDF Viewer team |
| Recent files | Removed by the PDF Viewer team |
| Share button | Removed by the PDF Viewer team |
| Cloud storage, accounts, sign-in | Not requested. Documents never leave the device. From v1.2 the onboarding records and PDFs are kept in the browser's own storage on the device (§11), and can be deleted from the app. |
| Sending a request for signature (mail, link, notification) | Needs a server, which is out of scope. "Send for signature" only changes the document's state; each person signs on this device. See TODO-31. |
| Digital (certificate) signatures and legal claims about signatures | The signatures are images; the signed copy is flattened, not signed. The app never calls them verified, certified or legally binding. See TODO-29. |
| A tamper-proof audit trail | The activity list is kept on the device and can be changed or deleted by anyone who has the device. See TODO-28. |
| Server-side processing | The viewer runs fully client-side (PDFium WebAssembly) |
| Auto-update | Needs a new plugin, which is not allowed (R2). See TODO-08. |
| Compliance claims (GDPR, HIPAA, "certified", "guaranteed secure") | The app cannot prove a document is free of all sensitive data. Copy says "processed on your device" only. |
| Proving that hidden content other than document properties and attachments is gone (layers, embedded scripts, bookmarks, text typed into form fields) | The clean copy does not carry bookmarks, document-level scripts or layers over, but this was not verified. Listed as a known limit in the UI and README. |
| Removing annotation authors and comment text from the clean copy | They are page content and stay in the file. See TODO-25. |
| Preserving digital signatures on a sanitized copy | Re-saving the file changes its bytes. See FR-METADATA edge. |

---

## 2. Glossary

| Term | Meaning |
|---|---|
| Viewer | `PdfViewerComponent` from `@syncfusion/ej2-react-pdfviewer` |
| Comparer | `PdfComparerComponent` from the same package |
| Main toolbar | The viewer's built-in top toolbar (trimmed by the app) |
| Feature toolbar | The viewer's annotation, form designer or redaction toolbar |
| Rail | The app's left feature bar (desktop/tablet) or bottom tabs (phone) |
| Overlay | A screen or dialog drawn on top of the editor (start screen, Compare, organizer, confirm dialog) |
| Native print plugin | Local Tauri plugin `src-tauri/plugins/native-print` |
| Phone | Viewport width ≤ 640 px (CSS media query `(max-width: 640px)`) |
| Device | `Browser.isDevice` from `@syncfusion/ej2-base` is true (touch phone or tablet) |

---

## 3. Frozen dependencies (do not add or change)

### 3.1 JavaScript (`package.json`, all in devDependencies)

| Package | Version | Used for |
|---|---|---|
| @syncfusion/ej2-react-pdfviewer | 35.1.40 | Viewer and Comparer React components |
| @syncfusion/ej2-pdf | ^35.2.0 (installed 35.2.15) | v1.1: `PdfDocument` (read document information, import pages into a new document, save), used by FR-METADATA only. Same release line as the viewer, which already installs it. |
| @syncfusion/ej2-tailwind3-theme | 35.1.40 | Theme CSS (`styles/pdfviewer/index.css`) |
| @tauri-apps/api | 2.12.3 | `invoke`, `isTauri`, events |
| @tauri-apps/cli | 2.12.2 | Build, run and bundle |
| @tauri-apps/plugin-dialog | 2.8.2 | Save As dialog |
| @tauri-apps/plugin-fs | 2.7.0 | Write the chosen file |
| react, react-dom | 19.2.8 | UI |
| @types/react, @types/react-dom | 19.2.18 / 19.2.4 | Types |
| @vitejs/plugin-react | 6.1.2 | Build |
| typescript | 6.0.3 | Type-check |
| vite | 8.3.4 | Dev server and bundler |

Note (v1.1): the version column of the older rows predates the move to the 35.2 line; `package.json` is the source of truth for them. `@syncfusion/ej2-pdf` must stay on the same version as `@syncfusion/ej2-react-pdfviewer`, so the two never load as different copies.

### 3.2 Rust (`src-tauri/Cargo.toml` and `src-tauri/plugins/native-print/Cargo.toml`)

| Crate | Version | Used for |
|---|---|---|
| tauri | 2.12.x | Shell |
| tauri-build | 2.7.x | Build script |
| tauri-plugin-dialog | 2.8.x | Save As |
| tauri-plugin-fs | 2.7.x | File write |
| tauri-plugin (build) | 2.7.x | Native print plugin build |
| serde, serde_json | 1 | Command arguments |
| base64 | 0.22 | Startup file and plugin data |
| objc2 0.6, objc2-foundation 0.3, objc2-app-kit 0.3, objc2-pdf-kit 0.3 | — | macOS printing only |

### 3.3 Native (no extra packages)

- **Android** (Kotlin): `android.print.*`, plus the Tauri Android API that `tauri android init` creates.
- **iOS** (Swift): UIKit (`UIPrintInteractionController`, `UIDocumentPickerViewController`), plus the Tauri iOS API.

---

## 4. Architecture overview

```
React UI (src/)  ──props/events──▶  Syncfusion Viewer / Comparer (PDFium WASM, client-side)
     │
     └─ native.ts ──invoke──▶ Tauri core (src-tauri/src/lib.rs)
                              ├─ tauri-plugin-dialog  (Save As: Win/macOS/Linux/Android)
                              ├─ tauri-plugin-fs      (write chosen file)
                              └─ native-print plugin  (print: macOS/iOS/Android; save: iOS)
```

Principles:

1. One React codebase. Platform differences live only in `platform.ts`, `native.ts`, `viewer-modes.ts` and the native print plugin.
2. Documents are held in memory as base64 (`DocFile`). Nothing is uploaded.
3. The viewer's own toolbars do the editing. The app's UI only opens and closes them.
4. On web, everything uses the viewer's built-in behaviour. In Tauri, save, print and export are intercepted where the WebView cannot do them.

---

## 5. Folder structure

Generated, ignored or copied folders are marked (gen).

```
cross-platform-pdf-editor/
├─ docs/SPEC.md                         this file (new)
├─ README.md                            setup, scripts, troubleshooting, test checklist
├─ .env.example                         VITE_SYNCFUSION_LICENSE_KEY, VITE_DISABLE_TELEMETRY
├─ index.html, vite.config.ts, tsconfig.json, package.json, package-lock.json
├─ scripts/copy-viewer-assets.mjs       copies PDFium to public/ej2-pdfviewer-lib on npm install
├─ scripts/make-samples.py              writes public/sample.pdf, sample-v2.pdf and (v1.1) sample-pii.pdf by hand, with no packages
├─ public/
│  ├─ sample.pdf                        3-page sample (text with markup, floor plan to scale with shape and measurement annotations, fillable form)
│  ├─ sample-v2.pdf                     changed copy for the Compare sample pair
│  ├─ sample-pii.pdf                    (new, v1.1) 2 pages of invented names, emails, phone and account numbers, with fake file properties, an XMP packet and an attached file, for the Sanitize flow
│  └─ ej2-pdfviewer-lib/ (gen)          pdfium.js, pdfium.wasm
├─ src/
│  ├─ main.tsx                          entry: license, theme CSS, styles, <App/>
│  ├─ license.ts                        registerLicense, Telemetry.disable
│  ├─ App.tsx                           screens, viewer config and events, all actions
│  ├─ viewer-modes.ts                   wrappers around viewer toolbar, panel and organizer APIs
│  ├─ native.ts                         Tauri bridge: open, save, print, features
│  ├─ platform.ts                       inTauri, getPlatform, asset URLs
│  ├─ sanitize.ts                       (new, v1.1) read document properties, and make a clean copy of PDF bytes without them (FR-METADATA)
│  ├─ signing.ts                        (new, v1.2) field kinds, sizes, colours per person, field-name format `r<n>_<kind>_<m>` (pure, no PDF library)
│  ├─ templates.ts                      (new, v1.2) six sample document layouts and the fields planned for each (pure)
│  ├─ pdfbuild.ts                       (new, v1.2) draws a template into a PDF and flattens a signed PDF (`@syncfusion/ej2-pdf`, loaded on demand)
│  ├─ onboarding.ts                     (new, v1.2) onboarding, person, document and activity records; IndexedDB store; sample data
│  ├─ viewer-fields.ts                  (new, v1.2) wrappers around the viewer's form-field API for placing, assigning and signing
│  ├─ styles.css                        tokens, layout, Syncfusion theme overrides
│  └─ ui/
│     ├─ TopBar.tsx                     home, file name, save state, Export
│     ├─ Rail.tsx                       desktop rail / phone bottom tabs
│     ├─ StartScreen.tsx                drop zone, Open, sample, task tiles, Continue
│     ├─ CompareView.tsx                two-document picker + PdfComparerComponent
│     ├─ SanitizeFlow.tsx               (new, v1.1) four-step bar: Review, Redact, Verify, Export
│     ├─ PropertiesDialog.tsx           (new, v1.1) "Document properties" dialog and clear result
│     ├─ Dashboard.tsx                  (new, v1.2) onboarding list, counts, filter, search
│     ├─ NewOnboardingDialog.tsx        (new, v1.2) "New onboarding" dialog
│     ├─ OnboardingDetail.tsx           (new, v1.2) documents, people who sign, activity
│     ├─ WorkflowBar.tsx                (new, v1.2) Prepare, Signing and Signed copy bars
│     ├─ RequestDialog.tsx              (new, v1.2) "Send for signature" dialog: which onboarding the open PDF goes into
│     └─ icons.tsx                      inline SVG icons for app UI
└─ src-tauri/
   ├─ tauri.conf.json                   app id, window, CSP, bundle, file associations
   ├─ capabilities/default.json         core, dialog:allow-save, fs:allow-write-file, native-print:default
   ├─ Cargo.toml, Cargo.lock, build.rs
   ├─ src/main.rs, src/lib.rs           startup file, Opened event, plugin registration
   ├─ icons/                            app icons (all sizes)
   ├─ gen/android/ (gen)                created by `npm run android:init`
   ├─ gen/apple/ (gen)                  created by `npm run ios:init`
   └─ plugins/native-print/
      ├─ Cargo.toml, build.rs
      ├─ src/lib.rs                     commands: features, is_supported, print_pdf, save_file
      ├─ src/macos.rs                   PDFKit print panel
      ├─ src/mobile.rs                  bridge to Kotlin/Swift
      ├─ permissions/                   default.toml + autogenerated
      ├─ android/src/main/java/NativePrintPlugin.kt
      └─ ios/Sources/NativePrintPlugin.swift
```

---

## 6. Component hierarchy

```
main.tsx
└─ App                                  (state owner; see §9.2)
   ├─ [no document]
   │  ├─ StartScreen                    (screen = start)
   │  └─ CompareView (lazy)             (screen = compare, getOpenDocument = undefined)
   └─ [document open]  div.app.editor[.phone][.organizing]
      ├─ TopBar                         onHome, onExport
      ├─ div.workspace
      │  ├─ Rail (desktop)              items: View, Annotate, Fill & Sign, Redact | Organize, Compare | Pages
      │  └─ main.viewer-host            document click/keyup → syncFromViewer (no timer)
      │     ├─ SignBar                  mode = sign: Next empty field, Add signature, Add initials, Edit form fields
      │     ├─ SanitizeFlow             (v1.1) while the Sanitize flow is active: steps Review, Redact, Verify, Export
      │     └─ PdfEditor (lazy) → PdfViewerComponent#pdf-viewer   key = docKey (remounts per opened document)
      │        ├─ Inject: Toolbar, Magnification, Navigation, LinkAnnotation, BookmarkView,
      │        │          ThumbnailView, Print, TextSelection, TextSearch, Annotation,
      │        │          FormFields, FormDesigner, PageOrganizer
      │        └─ (viewer-owned) main toolbar, feature toolbars, thumbnails, comments, organizer dialog
      ├─ Rail (phone)                   items: View, Annotate, Sign, Redact, Organize, Compare; hidden while organizing
      ├─ CompareView (overlay, lazy)    getOpenDocument = current doc via saveAsBlob (edits included)
      │  ├─ Slot "Original" / Slot "Modified"
      │  └─ PdfComparerComponent        (result step)
      ├─ PropertiesDialog (overlay)     (v1.1) one dialog, four views: info (read from saveAsBlob bytes), busy, result, error; opened from the Sanitize Export step
      ├─ StartScreen in .start-overlay  continueWith = current doc name
      └─ Toast                          role=status, auto-hide 2.6 s
```

---

## 7. Navigation flow

### 7.1 Screens and overlays

| From | Action | To |
|---|---|---|
| App launch | — | Dashboard (v1.2; the Start screen is reached with "Quick PDF tools") |
| Dashboard | A row / "New onboarding" | Detail view / New onboarding dialog (FR-ONBOARD) |
| Dashboard | "Quick PDF tools" | Start (+ "Back to onboardings") |
| Detail | "Prepare and send" | Editor with the Prepare bar (FR-PREPARE) |
| Detail | "Sign as <name>" | Editor with the Signing bar (FR-SIGNING) |
| Detail | "View signed copy" | Editor with the Signed copy bar (FR-COMPLETE) |
| Detail | "Compare with original" | Compare; Close returns to the detail view |
| Prepare / Signing / Signed copy bar | Back to <name> | Detail (Signing asks first if something was filled in) |
| App launch (no file) | — | Start (before v1.2) |
| App launch with a PDF from the OS | — | Editor (file loaded) |
| Start | "Open PDF" / drop file / tile | Editor (+ the tile's task) |
| Start | "Try the sample" | Editor with sample.pdf |
| Start | Compare tile | Compare (setup) |
| Start (doc open) | "Continue editing <file>" | Editor (same doc, edits kept) |
| Editor | Home (TopBar mark) | Dashboard overlay (v1.2; before that Start; editor stays mounted) |
| Editor | Rail Compare / More → Compare | Compare overlay (organizer and comments closed first) |
| Editor | Rail Organize / phone "Pages" | Organizer dialog (viewer) |
| Editor | Rail Pages / More → Thumbnails | Thumbnail pane toggle |
| Editor | Rail Annotate / Fill & Sign / Redact | Matching feature toolbar (one at a time) |
| Editor | Same rail item again | Toolbar closes → View |
| Start | Sanitize tile (v1.1) | Editor (+ the Sanitize flow at step Review) |
| Editor | Rail Sanitize (desktop and phone, v1.1) | Sanitize flow at step Review |
| Editor | Rail "Send to sign" (desktop, v1.2) | "Send for signature" dialog, then the Prepare bar (FR-PREPARE AC9) |
| Start | "Send for signature" tile (v1.2) | Editor (+ the same dialog) |
| Sanitize flow | Next / Back, or a step | Steps Review, Redact, Verify, Export (FR-SANITIZE) |
| Sanitize flow, Verify | "Compare with the original" | Compare overlay (Original = snapshot, Modified = current document) |
| Sanitize flow, Export | "Document properties" | Properties dialog |
| Compare setup | Both slots filled → "Compare" | Compare result |
| Compare result | "Change documents" | Compare setup |
| Compare | Close | Editor (doc open) or Start (no doc) |
| Organizer | ✕ / Save / Save As | Editor |
| OS "Open with" while running (macOS/iOS) | — | Editor with the new file |

### 7.2 Rules

- N1: Opening any rail item first closes the organizer (`closeOverlays`).
- N2: Only one feature toolbar is open at a time (`applyMode`).
- N3: If the viewer's own ✕ closes a toolbar, the rail updates within 150 ms (`syncFromViewer`).
- N4: Home and Compare never unmount the viewer while a document is open.
- N6 (v1.2): While a document of an onboarding is open (Prepare, Signing, Signed copy) the top bar shows "Back to <name>" instead of Home and has no Export, the viewer's toolbar leaves out Open and the form designer, and the rail (desktop) offers the editor tools that fit the step: Prepare: View, Annotate, Redact, Organize, Pages; Signing: View, Annotate, Pages; Signed copy: View, Compare, Sanitize, Pages. On a phone the rail is not shown. The Sanitize flow started from "Share-safe copy" shows its own bar and the rail; closing it restores the Signed copy bar.
- N5 (v1.1): Opening any rail item other than Sanitize and Pages ends the Sanitize flow (Pages is a side pane that does not change the document). Compare opened from the Verify step returns to the Verify step on close. The snapshot (FR-SANITIZE AC2) is dropped when the flow ends or another document opens.

---

## 8. Data flow

| ID | Flow | Path |
|---|---|---|
| DF1 | Open file (web) | `File` → `fileBase64` → `DocFile` → `documentPath` (raw base64, no `data:` prefix) |
| DF2 | Open file (desktop, start-up) | OS args → Rust `take_startup_file` → `OpenedFile{name, base64}` → DF1 |
| DF3 | Open file (macOS/iOS, running) | `RunEvent::Opened` → event `open-file` → `onOpenFile` → DF1 |
| DF4 | Sample | `fetch(sampleDocumentUrl)` → base64 → DF1 |
| DF5 | Edit state | Annotation, signature, comment and form-field events, `annotationChanged` (incl. applied redactions), `pageOrganizerSaved`, and input/change events of fields on a page → status "Edited · not saved". A new document (DF1–DF4 or the viewer's Open) → "No changes". Replacing an edited document asks first; leaving the page with one shows the browser's leave prompt |
| DF6 | Export PDF (web) | Viewer `download()` → browser download → `downloadEnd` → status "Copy downloaded · original unchanged" |
| DF7 | Export PDF (Tauri) | `downloadStart` cancel → `saveAsBlob()` → `savePdf` → `saveFile` → (iOS: plugin `save_file`; others: dialog `save` + fs `writeFile`) → toast "Saved <name>", status "Copy saved · original unchanged" |
| DF8 | Print (web, Windows, Linux) | Viewer `print.print()` → `window.print()` → OS dialog |
| DF9 | Print (macOS, iOS, Android) | `printStart` cancel → `saveAsBlob()` → `printPdf` → plugin `print_pdf {name, data(base64)}` → OS print screen → toast |
| DF10 | Export annotations (web) | Viewer download → `exportSuccess` → toast "Annotations exported (<file>)" |
| DF11 | Export annotations (Tauri) | `exportStart` cancel → `exportAnnotationsAsBase64String(Json/Xfdf)` → bytes → `saveFile` → toast "Annotations exported to <file>" |
| DF12 | Export failure | `exportFailed` or a caught error → toast "Could not export annotations: <reason>" |
| DF13 | Import annotations | Viewer comment panel menu (built-in file input) — no app code |
| DF14 | Compare | Two `DocFile` → Comparer `originalDocumentPath` / `modifiedDocumentPath` (base64). "Use the open document" takes `saveAsBlob()` of the viewer, so edits are compared too |
| DF15 | Theme | `prefers-color-scheme` → `body.e-dark-mode` |
| DF16 | License | `.env` `VITE_SYNCFUSION_LICENSE_KEY` → `registerLicense` at start-up |
| DF17 | Sanitize snapshot (v1.1) | Start of the flow → viewer `saveAsBlob()` → bytes held in memory (never written to disk, never logged) → Compare "Original" at the Verify step |
| DF18 | Read document properties (v1.1) | Viewer `saveAsBlob()` → bytes → `PdfDocument` (`@syncfusion/ej2-pdf`) → `getDocumentInformation`, `attachments` → Properties dialog. The bytes are not modified |
| DF19 | Export clean copy, web (v1.1) | `saveAsBlob()` → `sanitize.ts` imports the pages into a new document and saves it → re-read and byte check (FR-METADATA AC3) → browser download of `<base> (share-safe).pdf` → status "Copy downloaded · original unchanged" |
| DF21 | Add a template (v1.2) | `templates.ts` layout → `pdfbuild.ts` `buildTemplate` (zero page margin, A4) → bytes → IndexedDB `files` store as `orig` and `work` |
| DF22 | Prepare (v1.2) | Viewer `formDesignerModule` add/update/delete → events → debounce 0.9 s → `saveAsBlob()` → IndexedDB `work` |
| DF23 | Send (v1.2) | Checks (FR-PREPARE AC7) → document status `out`, signers recorded, activity entry → IndexedDB. No network |
| DF24 | Sign (v1.2) | `work` bytes → viewer → person fills own fields → "Finish signing" → `finishRecipient` → `saveAsBlob()` → `work`; `signed[person]` set; activity entry |
| DF25 | Complete (v1.2) | Last signer → `work` → `flattenPdf` (`PdfDocument.flatten`) → `final`; status `completed` |
| DF26 | Download signed copy (v1.2) | `final` bytes → browser download or `saveFile` (DF7 path) of `<base> (signed).pdf`; activity entry |
| DF20 | Export clean copy, Tauri (v1.1) | Same as DF19 up to the confirmation, then `savePdf` → `saveFile` as DF7 → toast "Saved <name>", status "Copy saved · original unchanged" |

---

## 9. Data models

All of these already exist. Reuse them; do not duplicate them.

### 9.1 Types

| Type | File | Shape | Notes |
|---|---|---|---|
| `DocFile` | doc.ts | `{ name: string; base64: string }` | Used for every open document |
| `OpenedFile` | native.ts | `{ name: string; base64: string }` | Same shape as DocFile; from Rust |
| `EditMode` | viewer-modes.ts | `'view' \| 'annotate' \| 'sign' \| 'design' \| 'redact'` | One feature at a time. `sign` is the app's Fill & Sign bar (no viewer toolbar); `design` is the viewer's form designer toolbar |
| `RailItem` | ui/Rail.tsx | `'view' \| 'annotate' \| 'sign' \| 'redact' \| 'organize' \| 'compare' \| 'pages' \| 'sanitize'` | `'sanitize'` is new in v1.1; `'request'` (label "Send to sign", desktop only) is added to the union in v1.2 |
| `StartTask` | ui/StartScreen.tsx | `'view' \| 'annotate' \| 'sign' \| 'organize' \| 'redact' \| 'compare' \| 'sanitize'` | Applied after load. `'sanitize'` is new in v1.1; `'request'` is added to the union in v1.2 |
| `Screen` | App.tsx | `'start' \| 'editor' \| 'compare'` | |
| `PropertiesDialogState` | ui/PropertiesDialog.tsx | `{ kind: 'info'; properties: DocProperties } \| { kind: 'busy' } \| { kind: 'result'; result: { cleared: string[]; notCleared: string[] }; signed?: boolean } \| { kind: 'error'; reason: string }` | v1.1 |
| `SanitizeStep` | ui/SanitizeFlow.tsx | `'review' \| 'redact' \| 'verify' \| 'export'` | v1.1 |
| `DocProperties` | sanitize.ts | `{ title, author, subject, keywords, creator, producer, language: string; creationDate, modificationDate: Date \| null; customProperties: number; xmp: boolean; attachments: number }` | v1.1. Read-only view of the file-level properties; no content of the document pages. `customProperties` counts non-standard keys; `xmp` is true when the XMP packet has a title, author, description or subject |
| `ClearResult` | sanitize.ts | `{ bytes: Uint8Array; cleared: string[]; notCleared: string[] }` | v1.1. Names of properties, never their values. Only properties that had a value are listed |
| `Screen` (v1.2) | App.tsx | `'dashboard' \| 'detail' \| 'start' \| 'editor' \| 'compare'` | Replaces the three-value `Screen` above; the initial value is `'dashboard'` |
| `FieldKind` | signing.ts | `'sig' \| 'ini' \| 'txt' \| 'dat' \| 'chk'` | v1.2. Field name format `r<n>_<kind>_<m>` (person number, kind, running index) |
| `Onboarding` | onboarding.ts | `{ id, kind: 'employee' \| 'client', name, role, startDate, recipients: Recipient[], documents: OnboardingDoc[], audit: AuditEntry[], createdAt, updatedAt }` | v1.2 |
| `Recipient` | onboarding.ts | `{ id: 'r<n>', name, role, color }` | v1.2. `r1` uses the app; `r2` is the new hire or client |
| `OnboardingDoc` | onboarding.ts | `{ id, name, status: 'draft' \| 'out' \| 'completed', signers: string[], signed: Record<string, string>, fields: number, template?: string }` | v1.2. `signed` maps a person to the time they finished |
| `AuditEntry` | onboarding.ts | `{ at, who, action, docName }` | v1.2. Never holds PDF content or field values |
| `FileSlot` | onboarding.ts | `'work' \| 'orig' \| 'final'` | v1.2. Key in the files store: `<onboardingId>/<docId>/<slot>` |
| `Workflow` | App.tsx | `{ step: 'prepare' \| 'sign' \| 'final'; onboardingId; docId; recipientId? }` | v1.2. Set while a document of an onboarding is open in the editor |
| `AppPlatform` | platform.ts | `'web' \| 'desktop' \| 'android' \| 'ios'` | iPadOS reports 'desktop' (Mac UA) |
| `NativeFeatures` | native.ts | `{ print: boolean; saveFile: boolean }` | From plugin `features` |
| `ToolbarItemList` | viewer-modes.ts | viewer `showToolbarItem` arg | |

### 9.2 App state (App.tsx)

| State | Type | Default | Purpose |
|---|---|---|---|
| screen | Screen | 'start' | Current screen |
| doc | DocFile \| null | null | Open document |
| mode | EditMode | 'view' | Open feature toolbar |
| thumbsOpen | boolean | false | Thumbnail pane |
| organizing | boolean | false | Organizer open (phone hides bottom tabs) |
| docKey | number | 0 | Increments per opened document, so the viewer reloads even for identical bytes |
| status | 'clean' \| 'edited' \| 'exported' | 'clean' | TopBar subtitle: "No changes", "Edited · not saved", "Copy downloaded · original unchanged" (web) / "Copy saved · original unchanged" (Tauri) |
| fieldCount | number | 0 | Fillable fields (a radio group counts once), shown in the Fill & Sign bar |
| confirm | request \| null | null | Open "Discard your changes?" dialog |
| toast | string | '' | Message; clears after 2.6 s |
| pendingTask (ref) | StartTask \| null | null | Task to apply on documentLoad |
| exportingNatively (ref) | boolean | false | Stops export events from looping back into the handlers |
| sanitizeStep | SanitizeStep \| null | null | v1.1. Active step of the Sanitize flow; null when the flow is not active |
| snapshot (ref) | Uint8Array \| null | null | v1.1. Document as it was when the flow started (DF17); dropped per N5 |
| clearProps | boolean | true | v1.1. "Remove document properties and attachments" option on the Export step |
| onboardings | Onboarding[] | [] | v1.2. Loaded from IndexedDB at start |
| activeId | string \| null | null | v1.2. Onboarding open in the detail view |
| workflow | Workflow \| null | null | v1.2. Prepare / Signing / Signed copy state; null otherwise |
| fieldStats, selectedField, newFieldFor, saveText, signProgress, signMessage | — | — | v1.2. Prepare and Signing bar state: field counts per person, selected field, the person new fields go to, "Saving…/Saved", required-field progress, the hint under the bar |
| propsDialog | PropertiesDialogState \| null | null | v1.1. Which view of the Properties dialog is open (`info`, `busy`, `result` or `error`, FR-METADATA); null when closed |

### 9.3 Native commands (contract)

| Command | Args | Returns | Platforms |
|---|---|---|---|
| `take_startup_file` | — | `OpenedFile \| null` | Desktop |
| event `open-file` | payload `OpenedFile` | — | macOS, iOS |
| `plugin:native-print\|features` | — | `NativeFeatures` | All Tauri |
| `plugin:native-print\|is_supported` | — | boolean | All Tauri (legacy; keep) |
| `plugin:native-print\|print_pdf` | `{ name, data }` (base64 PDF) | boolean printed | macOS, iOS, Android |
| `plugin:native-print\|save_file` | `{ name, data }` (base64 any) | boolean saved | iOS |
| Swift `printPdf` / Kotlin `printPdf` | `{ path, name }` | `{ printed }` | iOS / Android |
| Swift `exportFile` | `{ path }` | `{ saved }` | iOS |

Temp files go in the app cache dir, in `print/` and `export/`. Each folder is cleared at the start of the next call.

### 9.4 Viewer configuration (fixed)

| Prop | Value |
|---|---|
| id | "pdf-viewer" |
| resourceUrl | `viewerResourceUrl` (platform.ts) |
| documentPath | `doc.base64` |
| downloadFileName | `doc.name` |
| exportAnnotationFileName | base name of `doc.name` |
| toolbarSettings.toolbarItems | OpenOption, UndoRedoTool, PageNavigationTool, MagnificationTool, PanTool, SelectionTool, CommentTool, SearchOption, AnnotationEditTool, FormDesignerEditTool, RedactionEditTool, OrganizePagesTool, PrintOption, DownloadOption |
| hidden after load | AnnotationEditTool, FormDesignerEditTool, RedactionEditTool, OrganizePagesTool, DownloadOption |
| enablePageOrganizer / enableFormDesigner | true / true |
| enableNavigationToolbar | false |
| events | documentLoad, annotationAdd, formFieldAdd, downloadStart, printStart, exportStart, exportSuccess, exportFailed |

---

## 10. Functional requirements

Format for each feature: **API** used · **Platform notes** · **AC** (acceptance criteria, all must pass) · **Edge** (edge cases and the required result).

### FR-START — Start screen (Done)

- API: browser `File`, drag-and-drop, `<input type=file accept=.pdf>`.
- AC1: The screen shows a drop zone, "Open PDF", "Try the sample", and the tiles Annotate, Fill & Sign, Organize, Redact, Compare. (v1.1: plus the tile "Sanitize", FR-SANITIZE AC1. "Try the sample" keeps opening sample.pdf; the Sanitize chooser's "Use the sample" opens sample-pii.pdf.)
- AC2: With no document open, a tile shows a chooser ("Open PDF", "Use the sample", "Cancel"); the editor opens with that task applied after `documentLoad`. With a document open, a tile runs its task on that document.
- AC3: When a document is open, "Continue editing <file>" returns to the editor with all edits kept.
- Edge: a non-PDF file → the viewer shows its own load error and the app stays on the editor. TODO-11: decide whether to block non-PDFs before loading.

### FR-VIEW — View (Done)

- API: main toolbar (page navigation, zoom, pan/select, search, comments, print, open), `magnification`, `navigation`.
- AC1: The main toolbar shows only the items in §9.4 minus the hidden ones.
- AC2: The "View" rail item closes any open feature toolbar.
- Edge: a password-protected PDF → the viewer shows its built-in password dialog.

### FR-ANNOT — Annotate (Done)

- API: `toolbar.showAnnotationToolbar(true|false)`, `annotationModule`.
- AC1: Rail "Annotate" opens the viewer's annotation toolbar; selecting it again closes it.
- AC2: Closing with the viewer's ✕ updates the rail to View (N3).
- AC3: Adding, changing or deleting an annotation sets the status to "Edited · not saved".

### FR-SIGN — Fill & Sign (Done)

- API: `FormFields`, `retrieveFormFields`, `focusFormField`, `annotation.setAnnotationMode('HandWrittenSignature' | 'Initial')`; `FormDesigner` and `formDesignerToolbarModule.showFormDesignerToolbar` for "Edit form fields".
- AC1: Rail "Fill & Sign" (phone: "Sign") opens the app's Fill & Sign bar, not the form designer. Fields are filled in place; the bar shows the field count and offers "Next empty field", "Add signature", "Add initials" and (desktop) "Edit form fields".
- AC2: The sample's page 3 has real fields: three text boxes, a drop-down, a signature field, a multi-line comment, a radio group and a check box.
- AC3: Filling a field, signing, or adding/changing a field sets the status to "Edited · not saved".
- AC4: Closing the form designer returns to Fill & Sign with `designerMode` off, so fields can be filled again.

### FR-REDACT — Redact (Done)

- API: `toolbar.showRedactionToolbar(true|false)`.
- AC1: Rail "Redact" opens the redaction toolbar (desktop rail and phone bottom bar).
- AC2: Redaction is applied only through the viewer's own Apply action.
- Edge: TODO-13 (v1.1): the warning before saving a document with redactions that are marked but not yet applied is specified in FR-SANITIZE AC6, for the "Export clean copy" action. Plain "Export" is unchanged (R6) until the owner decides.

### FR-ORG — Organize pages (Done; phone layout untested on device)

- API: `pageOrganizer.openPageOrganizer`, `closePageOrganizer`, `isOrganizeWindowOpen`.
- AC1: Rail "Organize" opens the organizer dialog.
- AC5: Saving page changes sets the status to "Edited · not saved"; cancelling the apply step does not.
- AC2: On phones the bottom tabs are hidden while the organizer is open.
- AC3: Opening any other rail item, or Compare, closes the organizer first.
- AC4: Desktop shows the footer "Save As", "Save", "Total N Pages". Mobile shows "Save" and "Save As" in the ⋮ menu.
- Edge: the user switches app or screen while the organizer is open → it closes cleanly and desktop mode is restored.

### FR-THUMB — Thumbnails (Done)

- API: `thumbnailViewModule.openThumbnailPane` / `closeThumbnailPane`, `navigationPane.isThumbnailOpen`.
- AC1: Rail "Pages" (desktop only) toggles the pane, and the rail state matches the pane after the viewer's own close. Narrowing the window to the phone layout closes the pane.

### FR-COMMENTS — Comments panel (Done)

- API: viewer CommentTool, `annotationModule.showCommentsPanel`, `isCommandPanelOpen`.
- AC1: The panel opens from the main toolbar, and closes before Compare opens.

### FR-SEARCH — Search (Done)

- API: main toolbar SearchOption (`textSearch`).
- AC1: Searching "Syncfusion" in sample.pdf highlights its matches.

### FR-COMPARE — Compare two PDFs (Done)

- API: `PdfComparerComponent` with `originalDocumentPath`, `modifiedDocumentPath`, `resourceUrl`, `comparisonOptions` (`TextComparisonOptions`, red/green, opacity 0.35, highlights on), `enableDifferencePanel`, `enableSyncScrolling`.
- AC1: The setup step has two slots, "Original" and "Modified". Each slot supports drop, "Choose PDF" and Remove; both slots also offer "Use the open document" when a document is open (the edited file is usually the newer version, so it fits Modified). It takes the document as it is now (annotations, form values, redactions, page changes), named "<name> (edited).pdf" when there are unexported edits.
- AC2: "Compare" stays disabled until both slots are filled. There is a swap button and a "Use the sample pair" link.
- AC3: The result step shows the file chips, "Change documents", the "Sync scrolling" toggle and the difference panel.
- Edge: the same file in both slots → the comparer shows no differences (allowed).
- Edge: large files on mobile → TODO-05 (size limit).

### FR-EXPORT — Export edited PDF (Done; iOS untested)

- AC1 (web): "Export" downloads `<doc.name>` with all edits.
- AC2 (Tauri): a native Save As opens (the "Save to Files" sheet on iOS); after saving, the toast "Saved <name>" shows and the status is "Copy saved · original unchanged".
- AC3: The original file is never overwritten unless the user picks it in Save As.
- Edge: cancel → no toast and no state change.
- Edge: a write error → toast "Could not save the PDF".

### FR-PRINT — Print (Done; macOS/iOS/Android untested)

- AC1: Web, Windows and Linux use the viewer's print (`window.print()`).
- AC2: macOS, iOS and Android (`features.print = true`) cancel `printStart`, then send the edited PDF to `print_pdf`. Toasts: "Opening the print screen…", then "Sent <name> to print" or "Printing cancelled".
- AC3: iPad shows the print sheet as a popover in the middle of the screen.
- Edge: no printer → the OS screen handles it (Android always offers "Save as PDF").
- Edge: a plugin error → toast "Could not print: <reason>".

### FR-ANNOT-IO — Export / import annotations (Done; iOS untested)

- API: comment panel ⋮ menu ("Export Annotations", "Export XFDF", "Import Annotations", "Import XFDF"), `exportStart`, `exportSuccess`, `exportFailed`, `exportAnnotationsAsBase64String`.
- AC1 (web): the file downloads as `<base>.json` / `<base>.xfdf`, then the toast "Annotations exported (<file>)" shows.
- AC2 (Tauri): toasts follow the steps "Preparing annotations…" → "Choose where to save the annotations" → "Annotations exported to <file>" or "Export cancelled".
- AC3: Console logs `[export] 1/3`, `2/3`, `3/3`, or `[export] failed: <reason>`.
- AC4: Import uses the viewer's built-in file picker (no app code).
- Edge: no annotations → the viewer disables the menu item. If the data never arrives, a 20 s guard shows "Could not export annotations: the viewer returned no annotation data".

### FR-OPEN-OS — Open from the OS (Done desktop; mobile Open)

- AC1: Windows/Linux: launching with a `.pdf` path opens it.
- AC2: macOS: double-click or "Open with" opens it, both at start-up and while running.
- AC3: Android/iOS "Open with" → **Open**: needs Android intent filters and iOS document types in the generated projects (TODO-10).

### FR-THEME — Dark mode (Done)

- AC1: The OS dark setting switches the viewer (`e-dark-mode`) and app tokens without a reload.

### FR-LICENSE — License (Done)

- AC1: With `VITE_SYNCFUSION_LICENSE_KEY` set, no trial banner shows. Without it, the banner shows and the app still works.
- Release builds: TODO-07 (key source in CI).

### FR-SANITIZE — Share-Safe PDF: Review, Redact, Verify, Export (Built for web, v1.1)

Purpose: guide one person through making a copy that is safer to share. The flow only opens existing features (FR-ANNOT, FR-COMMENTS, FR-SEARCH, FR-REDACT, FR-COMPARE, FR-EXPORT); it does not add new editing tools.

- API: viewer annotation, redaction and text search APIs already wired in `viewer-modes.ts`; `saveAsBlob()`; Compare (FR-COMPARE); FR-METADATA for the clean export.
- AC1: Entry points: the start-screen tile "Sanitize" (with no document open it shows the chooser "Open PDF", "Use the sample", "Cancel"; the sample is sample-pii.pdf), and the rail item "Sanitize" (desktop; on phone it is the seventh item of the bottom bar). It starts at step "Review". Choosing it again closes the flow.
- AC2: When the flow starts, the app takes a snapshot of the document as it is (DF17). The snapshot stays in memory only and is dropped per N5.
- AC3: The flow bar shows the steps "1 Review", "2 Redact", "3 Verify", "4 Export", with "Back" and "Next". A step can be chosen directly. The bar shows the line "Processed on your device. Nothing is uploaded."
- AC4 (Review): opens the viewer's annotation toolbar and the comments panel (not on phone, per `viewer-modes.ts`). Adding or changing annotations sets the status to "Edited · not saved" as before.
- AC5 (Redact): opens the viewer's redaction toolbar and the viewer's search, and shows the panel "Find sensitive text": a list of search terms the user can edit; choosing a term runs the viewer's text search for it. Redaction is applied only through the viewer's own Apply action (FR-REDACT AC2). The default terms and whether the search accepts patterns: TODO-22 (until decided, the list starts empty and the user types terms).
- AC6 (Export): shows the "Remove document properties and attachments" option (on by default), the link "Document properties" (FR-METADATA), and the button "Export clean copy". If the viewer lists redactions that are marked but not applied (`annotationCollection` entries of type Redaction; applying turns them into removed content and they leave the list), the confirm dialog titled "Redactions not applied" with the text "Some redactions are marked but not applied. Export anyway?" appears with "Go back" and "Export anyway". Plain "Export" has no such warning (TODO-13).
- AC7 (Verify): shows "Compare with the original", which opens Compare with Original = the snapshot and Modified = the current document (DF14, DF17); and "Check for remaining terms", which reads the text of every page of the current document (viewer `extractText`) and counts each term in the "Find sensitive text" list, ignoring case and extra spaces. It shows, per term, in the "Find sensitive text" list and "No matches found" or "N matches on pages <list>". It is the check that a redaction was really applied (an applied redaction removes the text; a marked one does not). If a term is still found after "Apply", the redaction did not cover it (marked elsewhere, or not marked); the check shows the pages so the user can mark it again. With an empty list it says "Add terms in step 2 to check them here."
- AC8: "Export clean copy" produces `<base> (share-safe).pdf` through DF19 (web) or DF20 (Tauri), after FR-METADATA clears the properties when the option is on. The original file is never overwritten unless the user picks it in Save As (FR-EXPORT AC3).
- AC9: Copy never says "compliant", "certified", "secure", "guaranteed" or "fully sanitized". The Export step lists the known limits: "Visible content you redacted, the document properties and attachments are removed. Comments and markup stay in the file. Hidden layers and embedded scripts are not checked."
- Edge: no redactions were applied and the option is off → "Export clean copy" still works and produces an unchanged copy; no warning (the user chose that).
- Edge: Compare fails or the snapshot is missing (flow started before this feature loaded a new document) → Verify shows only "Check for remaining terms", and the Compare button is disabled with the text "No original to compare".
- Edge: the user opens another document during the flow → confirm dialog as P3; on confirm the flow ends and the snapshot is dropped.

#### The sample for this flow: public/sample-pii.pdf

Written by `scripts/make-samples.py`. Every value is invented: `example.test` addresses, 555-01xx phone numbers, and a tax ID that starts with 000, which is never issued. Two pages: an account summary (page 1) and transactions with an internal note (page 2).

| Term | Where it appears as page text | Matches found by the viewer's search (checked) |
|---|---|---|
| Jane Sample | customer row, summary, refund line, internal note | 4 |
| jane.sample@example.test | customer row, summary | 2 |
| +1 (555) 010-0142 | customer row | 1 |
| John Placeholder | summary | 1 |
| john.placeholder@example.test | summary | 1 |
| ACCT-0042-7781-3306 | customer row, summary, first transaction | 3 |
| 000-12-3456 | customer row, internal note | 2 |
| Priya Example | summary, internal note | 2 |

File-level properties it carries on purpose (all fake): Title "Account Review Summary (sample, fake data)", Author "Priya Example (fake)", a Subject that names Jane Sample, Keywords, Creator, Producer, language en-US, Created and Modified dates, three custom properties (Department, CaseId, ReviewedBy), an XMP packet repeating the title, author and description, and one attached file "internal-notes.txt". After "Export clean copy", none of these is in the file (FR-METADATA). The names also appear in page text, so the redaction step, not the properties step, is what removes them from the pages.

### FR-METADATA — Document properties removal (Built for web, v1.1)

Purpose: a PDF carries more than its pages: title, author and similar fields, dates, custom properties, an XMP metadata packet, and files attached inside it. The clean export removes them.

Why a new document (checked on `@syncfusion/ej2-pdf` 35.2.15): `PdfDocument.save()` appends changes to the original file. Setting Title or Author to empty on the opened file reads back as empty, but the old values stay in the saved bytes; the same happens with removed attachments. So the clean copy is built by importing the pages into a **new** `PdfDocument`, which carries none of the old file-level data.

- API: `PdfDocument` from `@syncfusion/ej2-pdf` (§3.1): `getDocumentInformation(false)`, `importPageRange`, `save`, `destroy`, `attachments.count`, `form.count`, `getPage`. Bytes come from the viewer's `saveAsBlob()`. No other library; no network.
- AC1: The "Document properties" dialog lists Title, Author, Subject, Keywords, Creator, Producer, Language, Created, Modified, "Custom properties: N", "XMP metadata: present / none", and "Attachments: N", read from the current document (DF18, `readProperties`). Empty fields show "—". The dialog changes nothing in the document.
- AC2: With "Remove document properties and attachments" on, "Export clean copy" builds the copy with `clearProperties`: the pages and form fields are imported into a new document and saved. Title, Author, Subject, Keywords, Creator, Producer, Language, Created, Modified, custom properties, XMP metadata and attachments are not in the copy.
- AC3: The copy is checked before it is offered. (a) It is re-read: its page sizes, page count and form field count must equal the original's, or the export stops with the "Could not clear" edge. (b) The properties are re-read and compared with the original's. (c) The saved bytes are searched for each old text value of at least 5 characters (plain and UTF-16BE); one that is still there counts as not cleared. (c) can also flag a value that appears again in the page text, which is the safe direction to be wrong in. The dialog (shown before the save is written) lists "Cleared: <names>" and "Not cleared: <names>", only for properties that had a value. It shows property names, never their values. With anything under "Not cleared", the buttons are "Export anyway" and "Cancel"; otherwise "Save" and "Cancel".
- AC4: The `info` and `result` views always show the line "Comments and markup stay in the file. Their authors and text are page content."
- Views of the dialog (`ui/PropertiesDialog.tsx`): `info` (title "Document properties", button "Close"); `busy` (title "Cleaning…", text "Making the clean copy on your device. Large files can take a few seconds.", no buttons, Escape and a click outside do nothing); `result` (title "Properties removed", "Some properties were not removed" when anything is under "Not cleared", or "Nothing to remove" when the file had none; buttons as in AC3); `error` (title "Could not clear document properties", buttons "Cancel" and "Export without clearing"). The safe button, or the dialog itself in the busy view, takes the focus on open without scrolling; Escape or a click outside closes any view except `busy`.
- AC5: Created and Modified are removed (the new document has none), so they are listed under "Cleared" when the original had them.
- AC6: The cleaning and the re-read happen in memory. Property values and document bytes are never logged, stored or sent anywhere (§11).
- Edge: the library cannot open the bytes, or the copy fails the check in AC3(a) → toast "Could not clear document properties: <reason>", nothing is saved, and the dialog offers "Export without clearing" and "Cancel".
- Edge: the library may add a link annotation over web addresses found in page text while importing (seen on sample.pdf pages 1 and 3: one small `PdfTextWebLinkAnnotation` each). It is not a form field and not a comment; the Verify step's Compare must not report it. Confirm visually at Phase 7.6.
- Edge: bookmarks, document-level scripts and layers are not imported with the pages. This is expected and not verified (§1.4).
- Edge: a digitally signed document → the copy is a new file and any signature on it is invalid. `clearProperties` reports `signed` when a signature field holds a signature (`PdfSignatureField.isSigned`), and the result view then warns about it. Untested with a really signed file (○).
- Edge: a password-protected document → whether the viewer's `saveAsBlob()` output opens in `PdfDocument` without the password is confirmed at the prototype step; if not, the "Could not clear" edge above applies.
- Edge: very large files → the library works synchronously and blocks the page while it runs (TODO-05 limits apply). The caller shows the `busy` view first and lets the browser draw it before the work starts (for example, one animation frame).

Checked at Phase 7.2 (headless Edge, same code as `src/sanitize.ts`): a synthetic PDF with fake Title, Author, Subject, Keywords, Creator, Producer, language, dates, one custom key, XMP title, author and description, and one attachment → all twelve reported cleared, none of the fake text left in the bytes, a re-read shows all empty; a clean copy cleaned again → nothing to clear; a document with a form field and a comment → the form field and its typed value kept; `sample.pdf` → 3 pages and 8 form fields kept; invalid bytes → error "Invalid PDF structure." Also checked in the running app (Phase 7.3): the output of the viewer's `saveAsBlob()` for an unedited `sample-pii.pdf` is the original file with its properties intact, and `clearProperties` cleans it (12 cleared, none left). Not yet tested: the viewer's output after an edit such as an applied redaction (Phase 7.6), encrypted files, signed files, files with bookmarks.

### FR-ONBOARD — Onboarding list and detail (Built for web, v1.2)

Purpose: give the app a home that is about work to be done, not about files. One **onboarding** is one person (a new hire, or a client) with a packet of documents to prepare, send for signature and collect. Everything is kept on the device (§11, P4).

- API: no viewer API. React screens `ui/Dashboard.tsx`, `ui/NewOnboardingDialog.tsx`, `ui/OnboardingDetail.tsx`; records in `onboarding.ts` (§9.1).
- AC1: The app opens on the **dashboard**: the title "Onboarding", four counts ("Onboardings", "Out for signature", "Completed", "Signatures collected" as "N of M"), the filter "All / Draft / Out for signature / Completed", a search box "Search by name or role", and one row per onboarding: initials, name, "<job title or engagement> · Employee or Client · starts <date>", "N documents", a progress bar with "N of M signed" (or "Not sent yet"), and the status. The newest activity is first. "New onboarding" and "Quick PDF tools" are always on screen; "Continue editing <file>" is shown when a document is open in the quick tools.
- AC2: The status of an onboarding is "Out for signature" when any of its documents is out, otherwise "Completed" when it has documents and every one is complete, otherwise "Draft". "Signatures collected" counts the signatures asked for in documents that were sent.
- AC3: "New onboarding" opens a dialog with a type (Employee or Client), a name ("New hire name" or "Client name"), "Job title" or "Engagement", "Start date" (today by default) and the name of the person using the app ("Hiring manager (you)" or "Account manager (you)"). All text fields are required, at most 80 characters; with one empty, "Fill in the name, the job title and your name." is shown and nothing is created. Enter creates, Escape closes. The name typed as "you" is remembered in `localStorage` (key `onboarding-desk.sender`) as the default for next time; it is the only value kept outside IndexedDB.
- AC4: Creating makes two people: `r1` (the person using the app, role "Hiring manager" or "Account manager") and `r2` (the new hire or client). More people can be added in the detail view ("People who sign", name and role), up to five (`MAX_RECIPIENTS`), and removed again while no document has them as a signer. Colours come from a fixed list of five (`RECIPIENT_COLORS`).
- AC5: With no onboardings, the dashboard shows "No onboardings yet" with "New onboarding" and "Add sample onboardings". The samples are five invented onboardings: Maya Patel (three draft documents), Daniel Okafor (two documents prepared and out for signature), Liam Chen (three documents out for signature), Amara Okoye (three client documents out for signature) and Priya Raman (two documents already signed, with the signed copies). "Add sample onboardings" adds them again each time it is used. Every name, role and company in them is made up.
- AC6: The detail view shows the person, status and signature progress, and three panels: "Documents" (FR-DOCS), "People who sign", and "Activity" (newest first, each line "<who> <action> <document>" with the time, and the note "This list is kept on this device. It records what was done here; it is not a tamper-proof log."). "Delete onboarding" asks in place ("Delete this onboarding and its documents from this device?" with "Keep it" and "Delete"). The dashboard footer has "Delete everything on this device", which asks first (title "Delete everything on this device?", buttons "Keep it" and "Delete everything").
- AC7: "Quick PDF tools" opens the start screen of v1.1 (tiles Sanitize, Annotate, Fill & Sign, Organize, Redact, Compare) with the brand text "Quick PDF tools" and "Back to onboardings". Home in the editor returns to the dashboard; the document stays open and "Continue editing <file>" brings it back (N4). All of FR-START to FR-METADATA behave as before.
- Edge: IndexedDB is not available (for example some private windows) → the same calls keep records and bytes in memory for the session; nothing persists.
- Edge: phone width (≤ 640 px) → the dashboard and detail view reflow to one column with no horizontal scroll (checked at 390 px). Preparing a document needs the form designer, which phones do not have, so "Prepare and send" is disabled with the text "Preparing a document needs a larger screen." Signing works on a phone.
- Edge: two documents with the same name in one onboarding → the second becomes "<name> (2).pdf".

### FR-DOCS — Documents of an onboarding (Built for web, v1.2)

- API: `@syncfusion/ej2-pdf` (`PdfDocument`, `PdfStandardFont`, `PdfBrush`, `PdfPen`, `PdfPageSettings`, `PdfMargins`, form field classes) in `pdfbuild.ts`, loaded on demand; layout data in `templates.ts`.
- AC1: "Add a document" offers the templates for the type of onboarding and "Upload a PDF". Employee: "Offer letter", "Confidentiality agreement", "Pay and emergency contact form". Client: "Service agreement", "Data consent form", "Client intake form". A template is drawn when it is added (one A4 page, no page margin) with the person's name, job title or engagement, start date and the name of the person preparing. The wording is invented and ends every page with "Sample document for demonstration only. It is not legal advice." (TODO-30).
- AC2: An uploaded file must start with `%PDF-`; otherwise the toast "That file is not a PDF" is shown and nothing is added.
- AC3: Three copies are kept per document: `orig` (as it was added, used by "Compare with original"), `work` (as prepared and signed so far) and `final` (the signed copy, only once complete).
- AC4: A document is "Draft" (can be prepared and removed), "Out for signature" (one "Sign as <name>" button per person who has not signed) or "Completed". Each card shows the people who sign, with "waiting" or "signed <time>".
- Edge: the viewer cannot open a file that passes the `%PDF-` check → the editor's own load error applies (FR-START).

### FR-PREPARE — Prepare a document and send it for signature (Built for web, v1.2)

- API: viewer form designer (`formDesignerModule.addFormField`, `updateFormField`, `deleteFormField`), `designerMode`, events `formFieldAdd`, `formFieldRemove`, `formFieldMove`, `formFieldResize`, `formFieldPropertiesChange`, `formFieldSelect`, `formFieldUnselect`, `saveAsBlob()`, the page organizer. Wrappers in `viewer-fields.ts`.
- AC1: "Prepare and send" opens the document in the editor with the Prepare bar (`ui/WorkflowBar.tsx`). While a document of an onboarding is open (`Workflow`, §9.1) the rail offers View, Annotate, Redact, Organize and Pages (N6) and the viewer's toolbar leaves out Open and the form designer; the way out is the bar's "Back to <name>". The top bar's Export is left out. Fields can be moved and resized in View; in Annotate and Redact the page itself is worked on. Annotations, applied redactions and organized pages are saved with the rest (AC6), so a document can be redacted before it is sent.
- AC2: Field types: Signature, Initials, Date, Text, Checkbox (`FIELD_KINDS`). The person a field belongs to is part of the field's name, `r<n>_<kind>_<m>` with kind `sig`, `ini`, `dat`, `txt` or `chk`, so it travels with the PDF, and the field has a pale tint of that person's colour (mixed with white: a PDF field background has no transparency). "Assign new fields to" chooses the person (one chip per person, with the number of fields); a field button waits for a click on the page ("Click on the page where the Signature field for <name> should go. Press Esc to cancel.") and puts the field, centred on the click, on that page at any zoom; choosing the same button again, Esc or another tool cancels. Fields are filled in later, when each person takes their turn (FR-SIGNING); clicking a field in Prepare selects it, it does not open the signature dialog. Signature, Initials and Text fields are required, Date and Checkbox are not (TODO-27).
- AC3: A template document that was never prepared gets its suggested fields when it is first opened for Prepare ("<N> suggested fields placed. Move, resize or delete them as needed."). "Place suggested fields" stays on the bar while the document has no fields. It places the fields the template plans for the first two people (the same plan `pdfbuild.ts` uses when a sample is already prepared) and says "<N> suggested fields placed".
- AC4: Selecting a field on the page shows "Selected field" with a list of the people (reassign: the field is renamed and recoloured, its kind and position stay) and "Delete field". Moving and resizing use the viewer's own handles. Fields that came with an uploaded PDF belong to nobody until assigned; the bar says how many.
- AC5: "Organize pages" opens the viewer's page organizer (FR-ORG).
- AC6: Changes are saved to the device about 0.9 s after the last one ("Saving…", then "Saved"; "Could not save" on failure) and when going Back; the top bar shows the same text. Reopening the document brings the fields back.
- AC7: "Send for signature" does nothing but show a toast while: there are no fields ("Add at least one field before sending"); a field has no person ("Some fields have no person yet. Select each one and choose who fills it in."); or a person who has fields has no signature or initials field ("<name> has no signature or initials field yet"). Otherwise it asks "Send for signature?" ("<names> will each get their own turn to sign. Fields cannot be changed after sending." with "Keep editing" and "Send"). On Send the document is saved, becomes "Out for signature" with the people who have fields as its signers, the activity list records it, and the app returns to the onboarding with the toast "Sent for signature".
- AC8: "Send" does not deliver anything: there is no mail or link, because there is no server (§1.4). Each person takes their turn on this device (FR-SIGNING). TODO-31.
- AC9: **Send for signature from the editor.** Any PDF open in the editor can be sent for signature: the rail item "Send to sign" (desktop only) and the start-screen tile "Send for signature" (Open PDF or Use the sample first) open the dialog "Send for signature" ("Add <file> to an onboarding, then place the fields each person fills in."). It lists the onboardings (name, "<role> · Employee or Client · N documents"; newest first, the first preselected) with "New onboarding", "Cancel" and "Continue". "Continue" saves the document as it is now, edits included, as a draft of that onboarding (an activity entry "Added"; a name already used there gets " (2)"), and opens it with the Prepare bar. "New onboarding" opens the dialog of FR-ONBOARD AC3 and, once it is created, adds the document to it. With no onboardings the list is replaced by "There are no onboardings yet. Create one for the person who will sign." and Continue is disabled. Fields the PDF already has belong to nobody until assigned (AC4). On a phone the toast "Preparing a document needs a larger screen." is shown instead.
- Edge: leaving with "Back" always saves first; there is no unsaved Prepare state, so the browser leave prompt is not shown for it.
- Edge: a document that is not a draft cannot be prepared again (no "Prepare and send" button). Changing a sent document is not supported (TODO-26).

### FR-SIGNING — Sign as one person (Built for web, v1.2)

- API: viewer form fields and the viewer's own signature dialog (Draw, Type, Upload), `retrieveFormFields`, `updateFormField`, `focusFormField`, `saveAsBlob()`; wrappers in `viewer-fields.ts`.
- AC1: "Sign as <name>" opens the document with the Signing bar: "Signing as <name> · <file>", "N of M required fields done" (Date and optional fields do not count; "Nothing to fill in" when there are none, "All required fields done" at the end), "Next required field" and "Finish signing", and the hint "Only your own fields are shown. Click a signature or initials field to sign it. Click a date field to pick the date; an empty one gets the date of the day you finish."
- AC2: The person's fields are fillable. Other people's fields are locked: an empty one is hidden, a filled one (a signature already given) is shown read-only. Fields that belong to nobody are left as they are.
- AC3: A signature or initials field opens the viewer's signature dialog when clicked; the result is placed in the field. Typing in a text field and ticking a checkbox work as in Fill & Sign.
- AC4: The count updates after a signature, a typed value is left, or a checkbox changes. "Finish signing" with required fields empty shows "<N> required field is still empty. Fill it in to finish." (plural: "fields are still empty. Fill them in to finish.") in the bar and moves the focus to the first one; nothing is saved.
- AC5: "Finish signing" writes the date into the person's Date fields (the device's date as e.g. "Dec 17, 2026"; TODO-33), locks the person's fields, makes every field visible again, saves the document as `work`, stores the time the person finished, adds "<name> Signed <file>" to the activity, and returns to the onboarding with "Thank you, <name>. Your part is done." The editor and the viewer are released.
- AC6: "Back" after anything was filled in asks "Leave without finishing?" ("What you filled in is not saved. You can sign again from the onboarding." with "Keep signing" and "Leave"). Nothing is stored until Finish.
- AC7: While a person signs the rail offers View, Annotate and Pages (N6); the viewer's toolbar leaves out Open, Download and the form designer, and Redact and Organize are not offered. Annotations made while signing are saved when the person finishes.
- Edge: the signing order is free: any person with a pending turn can go first (TODO-26).
- Edge: a person who has signed has no button for that document any more; their fields stay locked for the rest.

### FR-COMPLETE — The signed copy (Built for web, v1.2)

- API: `PdfDocument.flatten` from `@syncfusion/ej2-pdf` (`flattenPdf` in `pdfbuild.ts`), Compare (FR-COMPARE), the Sanitize flow (FR-SANITIZE), `saveFile` (FR-EXPORT).
- AC1: When the last person finishes, the document is flattened (the form fields and what is in them are drawn into the page content) and kept as `final`. The document becomes "Completed", the activity records "Onboarding Desk Completed the signed copy of <file>", and the toast says "Signed by everyone. The signed copy is ready."
- AC2: A completed document offers: "View signed copy" (opens it in the editor with the Signed copy bar: "Signed copy · <file>", "Signed by <names>"), "Download" (`<base> (signed).pdf`: browser download, or the save dialog in Tauri through `saveFile`; the download is added to the activity), "Compare with original" (Compare with Original = the copy as first added, Modified = the signed copy; Close returns to the onboarding) and "Share-safe copy" (the Sanitize flow of FR-SANITIZE on the signed copy, with its own bar and rail; closing the flow returns to the Signed copy bar).
- AC3: The flattened copy has no form fields (the viewer reports none), and the typed values, the date and the drawn signatures are part of the page.
- AC4: The copy is flattened, not digitally signed: no certificate is used and the app does not say that a signature is legally binding, verified or certified (TODO-29).
- Edge: without a license key the PDF library draws a "trial version" notice onto every PDF it generates or flattens (the templates and the signed copy). It is not a defect of the app; with `VITE_SYNCFUSION_LICENSE_KEY` set (DF16 and TODO-07) it does not appear. The key is never part of the source.
- Edge: Share-safe copy on a signed copy → the properties it clears are those of the flattened file; a digital signature does not exist to invalidate.

Checked at Phase 8 (headless Edge against the dev server; scripted clicks, mouse movement and typing; the Tauri and Android builds were not run):

- Dashboard: empty state; three samples (Draft, Out for signature, Completed); the four filters; search by name and "nothing matches"; New onboarding dialog (empty-field error, type switch changes the labels, Enter creates); "Add person"; template and upload (a PDF and a non-PDF); Delete onboarding (Keep it, Delete); Delete everything; Quick PDF tools and back; "Continue editing".
- Prepare: suggested fields; assign a field to another person (the name changes and the counts update); delete; Send blocked for a person without a signature field and for unassigned fields; autosave and reopen keep the fields; Send with the confirm dialog.
- Sign: only the person's fields visible; the early-Finish message; real drawn signatures in the viewer's dialog; typed text values (the signed copy's page text contains them); the progress count; the leave confirmation; finishing as each person; completion and the signed copy (0 form fields).
- Compare with original and Share-safe copy from a completed document; Download toast.
- Regression of the v1.1 flows from Quick PDF tools: Sanitize tile, sample, Export step, clean copy dialog; Fill & Sign: focusing a field and leaving it does not mark the document edited, typing does.
- Layout at 1440 px (light and dark) and 390 px: no horizontal overflow on the dashboard and detail view; the signing view at 390 px fits the viewer below the bar.
- Not checked: Tauri (`saveFile` for Download, `cargo check`), Android, iOS; Safari and Firefox; a real signature drawn with a touch screen; the checkbox tick (an optional field) was not exercised by a click; very large PDFs; more than one browser tab open on the same data.

---

## 11. Persistence

| Data | Where | Lifetime |
|---|---|---|
| Open document + edits | Memory (viewer + `doc` state) | Until app closes or another doc opens |
| Saved PDF / annotation files | User-chosen location via OS Save As / "Save to Files" | Permanent (user owns) |
| Print/export temp files | App cache dir `print/`, `export/` | Cleared on next use; OS may purge |
| Sanitize snapshot, document property values (v1.1) | Memory only | Until the flow ends or another document opens. Never written to disk, browser storage or logs |
| App settings | None | — |
| Onboardings, people, documents' status, activity (v1.2) | IndexedDB database `onboarding-desk`, store `onboardings` | Until deleted in the app ("Delete onboarding", "Delete everything on this device") or the browser clears site data. Not encrypted (TODO-32) |
| PDF bytes of onboarding documents (v1.2) | IndexedDB, store `files`, key `<onboardingId>/<docId>/<work\|orig\|final>` | Same |
| Name typed as "you" (v1.2) | `localStorage` key `onboarding-desk.sender` | Until the site data is cleared |
| Browser storage (viewer) | Not used (viewer default `enableLocalStorage` unchanged) | — |

Rules:

- P1: Never write to a path the user did not choose. The only exception is the temp files in the app cache dir.
- P2: No recent-files list (§1.4). The onboarding list (v1.2) is the user's own work queue, not a history of files opened.
- P4 (v1.2): Nothing is uploaded. Field values, signatures and PDF bytes are never logged and never put in the activity list; the activity list holds who, what and when only. If IndexedDB is unavailable the same data is kept in memory for the session.
- P3: Unexported edits are never dropped silently: opening another document asks first, and leaving or reloading the page shows the browser's leave prompt. The status never claims the edits are stored. Home keeps the document open ("Continue editing").

---

## 12. Implementation phases

Each step: **Files** · **Do** · **Check**. Steps marked Done only need their check re-run.

### Phase 1 — Setup

| Step | Files | Do | Check |
|---|---|---|---|
| 1.1 | — | Install Node.js 22 LTS (minimum 20.19) and Rust (rustup, stable ≥ 1.85). Windows also needs the C++ Build Tools ("Desktop development with C++"). | `node -v`, `cargo -V` |
| 1.2 | package.json | `npm install` (runs postinstall) | `public/ej2-pdfviewer-lib/pdfium.wasm` exists |
| 1.3 | .env | Copy .env.example → .env and set `VITE_SYNCFUSION_LICENSE_KEY` | No trial banner in `npm run dev` |
| 1.4 | — | `npm run build` | Exit 0 |
| 1.5 | src-tauri | `cargo check` | Exit 0 |

### Phase 2 — UI

| Step | Files | Do | Check |
|---|---|---|---|
| 2.1 | src/ui/TopBar.tsx | Keep: home, name, save status, Export only (Done) | No Share, search or zoom in TopBar |
| 2.2 | src/ui/Rail.tsx | Keep the DESKTOP/PHONE lists from §6 (Done) | Labels always visible |
| 2.3 | src/ui/StartScreen.tsx | Keep per FR-START (Done) | AC1–AC3 |
| 2.4 | src/ui/CompareView.tsx | Keep per FR-COMPARE (Done) | AC1–AC3 |
| 2.5 | src/styles.css | Overlay z-index: start/compare 1000, toast 1100 | Toast visible above panels |
| 2.6 | — | TODO-01 branding (name, icons, colours) | Owner sign-off |

### Phase 3 — Business logic (viewer wiring)

| Step | Files | Do | Check |
|---|---|---|---|
| 3.1 | src/App.tsx | Viewer config exactly per §9.4 | Visual check |
| 3.2 | src/viewer-modes.ts | applyMode, currentMode, closeOverlays, openOrganizer per N1–N3 and FR-ORG | FR-ANNOT/SIGN/REDACT/ORG ACs |
| 3.3 | src/App.tsx | onExportStart / onExportSuccess / onExportFailed per FR-ANNOT-IO | AC1–AC3 |
| 3.4 | src/App.tsx | onPrintStart per FR-PRINT | AC1–AC2 |
| 3.5 | src/App.tsx | onDownloadStart per FR-EXPORT | AC1–AC3 |
| 3.6 | — | Business rules marked TODO (§17): do not implement until decided | — |

### Phase 4 — Persistence

| Step | Files | Do | Check |
|---|---|---|---|
| 4.1 | src/native.ts | `saveFile` routing: iOS → plugin `save_file`; others → dialog + fs | FR-EXPORT AC2 on each OS |
| 4.2 | src-tauri/capabilities/default.json | Exactly: core:default, dialog:allow-save, fs:allow-write-file, native-print:default | `cargo check` |
| 4.3 | — | TODO-14 unsaved-changes warning | Owner decision |

### Phase 5 — Platform integration

| Step | Files | Do | Check |
|---|---|---|---|
| 5.1 | src-tauri/src/lib.rs | Startup file + `RunEvent::Opened` (Done) | FR-OPEN-OS AC1–AC2 |
| 5.2 | src-tauri/plugins/native-print/* | Commands per §9.3 (Done) | `cargo test -p tauri-plugin-native-print` |
| 5.3 | src-tauri/tauri.conf.json | Identifier, version, CSP, fileAssociations (§13) | Bundle builds |
| 5.4 | gen/android AndroidManifest.xml | TODO-10: `ACTION_VIEW` intent filter for `application/pdf` | Android "Open with" lists app |
| 5.5 | gen/apple Info.plist | TODO-10: `CFBundleDocumentTypes` for `com.adobe.pdf` | iOS Files "Share → app" opens it |
| 5.6 | §13 per OS | Run each OS setup | App launches on each |

### Phase 7 — Share-Safe PDF (v1.1)

Run before Phase 6's final test pass. Each step ends with `npm run build` (R8).

| Step | Files | Do | Check |
|---|---|---|---|
| 7.1 | docs/SPEC.md, package.json | This spec revision; declare `@syncfusion/ej2-pdf` (§3.1) | `npm install` changes only `package-lock.json`; `npm run build` exit 0 |
| 7.2 | src/sanitize.ts | **Done (Web, headless Edge).** `readProperties` and `clearProperties` per FR-METADATA; the open points were answered and written into the FR (dates and XMP can be cleared; save is incremental, so the clean copy is a new document) | Checked on a synthetic PDF, a form-and-comment PDF and sample.pdf (see FR-METADATA). Also checked on sample-pii.pdf at 7.3 and on the viewer's own `saveAsBlob()` output of it |
| 7.3 | scripts/make-samples.py, public/sample-pii.pdf | **Done (Web).** The synthetic sample (fake data and fake properties only) | Checked: the app's viewer opens it (2 pages) and its search finds all 8 terms with the counts in FR-SANITIZE; properties read back and clean to nothing (see FR-SANITIZE, sample) |
| 7.4 | src/ui/PropertiesDialog.tsx, src/styles.css | **Done (Web, headless Edge; not yet wired into the app).** FR-METADATA AC1, AC3, AC4, the busy and error views | Checked: all views, light and dark, 1440 and 390 px; labels, focus, Escape, no overflow. Wired to Export at 7.5 and 7.6 |
| 7.5 | src/ui/SanitizeFlow.tsx, src/App.tsx, src/viewer-modes.ts, src/ui/Rail.tsx, src/ui/CompareView.tsx, src/styles.css | **Done (Web, headless Edge).** Flow state, snapshot, steps per FR-SANITIZE AC2–AC7; rail item "Sanitize" added here (not at 7.7); Compare opens on its result step when seeded with the snapshot; the viewer re-measures when the bar changes height | Checked: 34 of 35 scripted steps (the 35th was a test-script error; Escape closes the dialog); with a real applied redaction (made through the viewer's own API) the text is gone, Verify lists the terms that remain with their pages, and the clean copy keeps the redaction and loses the properties. "Export clean copy" stays disabled until 7.6 |
| 7.6 | src/App.tsx, src/doc.ts, src/viewer-modes.ts, src/sanitize.ts, src/ui/ConfirmDialog.tsx | **Done (Web, headless Edge).** "Export clean copy" per AC8 (DF19; DF20 reuses `saveFile`, **not run**); unapplied redactions are detectable (AC6); busy, result, Save, Cancel, "Export anyway" and the option-off path | Checked live: warning with "Go back" / "Export anyway"; copy `sample-pii (share-safe).pdf` has no properties or attachment; with page-1 redactions applied the redacted names and emails are not found in the copy and the account numbers still are; the open document keeps its properties; status "Copy downloaded · original unchanged"; option off downloads the document as it is |
| 7.7 | src/ui/StartScreen.tsx, src/platform.ts, src/App.tsx, index.html, src/styles.css | **Done (Web).** Tile "Sanitize" (first of six, accent border; chooser "Use the sample" opens sample-pii.pdf), brand "Share-Safe PDF", headline "Redact, check and export a clean copy. Free, and on your device.", page title and description; tiles in two rows of three. The Tauri product name, identifier and icons are unchanged (TODO-01) | Checked live: tile → chooser → sample opens in the flow at Review |
| 7.8 | README.md | **Done.** Documents the flow, the known limits (§1.4) and the sample | Matches the spec |

### Phase 8 — Onboarding Desk (v1.2)

Run before Phase 6's final test pass. Each step ends with `npm run build` (R8).

| Step | Files | Do | Check |
|---|---|---|---|
| 8.1 | docs/SPEC.md | This revision (FR-ONBOARD to FR-COMPLETE, §9, §11, TODO-26 to TODO-33) | Matches the app |
| 8.2 | src/signing.ts, src/templates.ts, src/pdfbuild.ts | **Done (Web).** Field kinds, six templates, PDF drawing and flatten | Generated PDFs open in the viewer; fields are in the right places; flatten leaves 0 fields, with the signatures and typed text still visible |
| 8.3 | src/onboarding.ts | **Done (Web).** Records, IndexedDB store with in-memory fallback, three samples | Samples load; delete works |
| 8.4 | src/ui/Dashboard.tsx, NewOnboardingDialog.tsx, OnboardingDetail.tsx, src/App.tsx, src/styles.css | **Done (Web).** FR-ONBOARD, FR-DOCS | Dashboard, filters, search, dialog, detail view at 1440 and 390 px, light and dark |
| 8.5 | src/viewer-fields.ts, src/ui/WorkflowBar.tsx, src/App.tsx | **Done (Web).** FR-PREPARE, FR-SIGNING, FR-COMPLETE | Full run: prepare, send, sign as two people with real signatures, completion, signed copy, download, compare, share-safe copy |
| 8.6 | src/ui/TopBar.tsx, StartScreen.tsx, ConfirmDialog.tsx, index.html, README.md | **Done.** "Back to <name>", "Quick PDF tools", confirm button style, page title, README | v1.1 flows still work from "Quick PDF tools" |
| 8.7 | src/ui/RequestDialog.tsx, Rail.tsx, StartScreen.tsx, src/App.tsx, src/onboarding.ts, src/styles.css | **Done (Web).** FR-PREPARE AC9 (rail item and start tile "Send for signature"); two more sample onboardings with documents out for signature | Checked: tile and rail paths with and without onboardings, "New onboarding" from the dialog, the document appears as a draft with its 9 existing fields unassigned; five samples, three listed under "Out for signature" |
| 8.8 | src/viewer-fields.ts, src/ui/WorkflowBar.tsx, src/ui/Rail.tsx, src/App.tsx, src/styles.css | **Done (Web).** Click-to-place fields, suggested fields on first Prepare, editor tools on the rail in each step (N6), annotation edits autosaved while preparing | Checked: placement by click and Esc, Annotate and Redact toolbars open in Prepare and the field designer pauses, rails of Prepare, Signing and Signed copy, signing still works with a drawn signature |
| 8.9 | src/styles.css | **Done (Web).** The viewer's own "Signature Properties" and "Add Signature" dialogs are laid over the whole window and kept within its height (a short window clipped them), the Signature Properties dialog is 480 px wide, and its title and tab use the app font (the viewer asked for Roboto, which is not loaded) | Checked at 1168 x 560 and 1440 x 900: both dialogs fully visible, icons intact, a signature can still be drawn and created |

### Phase 6 — Testing

| Step | Do | Check |
|---|---|---|
| 6.1 | Web: Chrome, Edge, Firefox, Safari | §15 rows pass |
| 6.2 | Windows 11 (WebView2) | §15 rows pass |
| 6.3 | macOS (Apple silicon + Intel) | §15 rows pass |
| 6.4 | Linux (Ubuntu 22.04+) | §15 rows pass |
| 6.5 | Android phone + tablet (real device) | §15 rows pass |
| 6.6 | iPhone + iPad (real device; Simulator for Printer Simulator) | §15 rows pass |
| 6.7 | Large-file test (TODO-05 limits) | No crash; memory acceptable |
| 6.8 | Diagnostics on failure: Safari Web Inspector (iOS/macOS), `chrome://inspect` (Android), DevTools (Windows `tauri dev`) | Logs captured in the issue |

---

## 13. Tauri setup per OS

Common: `npm install` → `.env` → `npm run desktop:dev` (desktop) or the mobile init/dev commands. Edit only `src-tauri/tauri.conf.json` for shared settings. Generated mobile projects (`gen/`) are created once, then committed (TODO-15: commit policy).

### 13.1 Windows

- Tools: Node 20+, Rust stable (MSVC), Visual Studio C++ Build Tools ("Desktop development with C++"), WebView2 Runtime (preinstalled on Windows 11).
- Run: `npm run desktop:dev`.
- Build: `npm run desktop:build` → MSI (WiX) + NSIS `.exe` in `src-tauri/target/release/bundle/`.
- File association: from `bundle.fileAssociations` (.pdf, role Editor).
- Signing: Authenticode certificate (TODO-03). Configure `bundle.windows.certificateThumbprint`, `digestAlgorithm` "sha256" and `timestampUrl` in tauri.conf.json, or a `signCommand`. Unsigned builds trigger SmartScreen.

### 13.2 macOS

- Tools: Xcode Command Line Tools, Rust targets `aarch64-apple-darwin` and `x86_64-apple-darwin`.
- Run: `npm run desktop:dev`.
- Build: `npm run desktop:build` → `.app` and `.dmg`. Universal build: `npm run tauri build -- --target universal-apple-darwin`.
- Print: PDFKit panel through the native print plugin.
- Signing: "Developer ID Application" certificate. Environment: `APPLE_SIGNING_IDENTITY`. Notarization: `APPLE_ID` + `APPLE_PASSWORD` (app-specific) + `APPLE_TEAM_ID`, or `APPLE_API_KEY`/`APPLE_API_ISSUER`/`APPLE_API_KEY_PATH` (TODO-04).
- Mac App Store distribution: TODO-09.

### 13.3 Linux

- Tools: `libwebkit2gtk-4.1-dev`, `build-essential`, `curl`, `wget`, `file`, `libxdo-dev`, `libssl-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev` (Debian/Ubuntu names).
- Build: `npm run desktop:build` → `.deb`, `.rpm`, `.AppImage`.
- Print: GTK print dialog (`window.print()`).
- Signing: optional AppImage GPG signature (`SIGN=1`, `SIGN_KEY`, `APPIMAGETOOL_SIGN_PASSPHRASE`). TODO-03.

### 13.4 Android

- Tools: Android Studio (SDK Platform 34+, Build-Tools, NDK, Command-line Tools), JDK 17 (Android Studio's bundled JBR). Set `JAVA_HOME`, `ANDROID_HOME` and `NDK_HOME`.
- Rust targets: `aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android`.
- Init once: `npm run android:init` → `src-tauri/gen/android`. Re-run after adding a native plugin.
- Run: `npm run android:dev` (emulator or USB device).
- Build: `npm run android:build` (APK). Play Store: `npm run tauri android build -- --aab`.
- Print: PrintManager through the native print plugin. Save: dialog + fs (content URIs).
- Signing: upload keystore (TODO-06). Add `keystore.properties` (storeFile, storePassword, keyAlias, keyPassword) and a `signingConfigs.release` block in `gen/android/app/build.gradle.kts`. Never commit the keystore or its passwords.
- Open with: TODO-10.

### 13.5 iOS / iPadOS (Mac only)

- Tools: Xcode 15+, CocoaPods not required, Rust targets `aarch64-apple-ios x86_64-apple-ios aarch64-apple-ios-sim`.
- Init once: `npm run ios:init` → `src-tauri/gen/apple`. Re-run after adding a native plugin.
- Run: `npm run ios:dev` (Simulator or device).
- Build: `npm run ios:build`. App Store: `npm run tauri ios build -- --export-method app-store-connect`.
- Print: AirPrint sheet. Save and annotation export: "Save to Files" sheet (plugin `save_file`).
- Signing: Apple Developer Team (TODO-04). Set `bundle.iOS.developmentTeam` in tauri.conf.json, or pick the Team in Xcode under Signing & Capabilities.
- Open with: TODO-10.

---

## 14. Build, packaging, signing and release

### 14.1 Versioning

- One version number, kept the same in `package.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`.
- Format: SemVer `MAJOR.MINOR.PATCH`. Android `versionCode` and iOS build number come from it. TODO-16: build number scheme.

### 14.2 Artifacts

| OS | Artifact | Store / channel |
|---|---|---|
| Windows | MSI, NSIS exe | TODO-09 (website / Microsoft Store) |
| macOS | dmg (notarized) | TODO-09 (website / Mac App Store) |
| Linux | deb, rpm, AppImage | TODO-09 |
| Android | AAB (Play), APK (direct) | Google Play (TODO-09) |
| iOS | IPA | App Store (TODO-09) |
| Web | `dist/` static files | TODO-09 (hosting) |

### 14.3 Release checklist (each release)

1. Bump the version in all three files (§14.1).
2. `npm run build` and `cargo test -p tauri-plugin-native-print` pass.
3. §15 test matrix: every row passes on every target being released.
4. Release builds use the license key from TODO-07. No trial banner.
5. Set `VITE_DISABLE_TELEMETRY` per TODO-02.
6. Sign (and notarize on macOS) per §13.
7. Install the signed artifacts on clean machines/devices and smoke-test them.
8. Store metadata ready: name, description, screenshots, privacy policy URL, support URL (TODO-01, TODO-17).
9. Tag the release in source control.

---

## 15. Test matrix

✔ = tested and passing · ○ = not tested yet · — = not applicable.

| Feature | Web | Win | macOS | Linux | Android | iOS/iPadOS |
|---|---|---|---|---|---|---|
| Open / sample / OS open | ✔ | ○ | ○ | ✔ | ○ | ○ |
| View, search, thumbnails, comments | ✔ | ○ | ○ | ✔ | ○ | ○ |
| Annotate | ✔ | ○ | ○ | ✔ | ○ | ○ |
| Fill & Sign | ✔ | ○ | ○ | ✔ | ○ | ○ |
| Redact | ✔ | ○ | ○ | ✔ | ○ | ○ |
| Organize (desktop layout) | ✔ | ○ | ○ | ✔ | — | ○ (iPad) |
| Organize (mobile layout) | ✔ (emulated) | — | — | — | ○ | ○ |
| Compare | ✔ | ○ | ○ | ✔ | ○ | ○ |
| Export PDF | ✔ | ○ | ○ | ✔ | ○ | ○ |
| Print | ✔ | ✔ (seen by team) | ○ | ✔ | ○ | ○ |
| Export annotations + message | ✔ | ○ | ○ | ○ | ○ | ○ (reported failing; fix pending device test) |
| Import annotations | ○ | ○ | ○ | ○ | ○ | ○ |
| Dark mode | ✔ | ○ | ○ | ✔ | ○ | ○ |
| Sanitize flow (v1.1) | ○ | ○ | ○ | ○ | ○ | ○ |
| Document properties removal (v1.1) | ○ | ○ | ○ | ○ | ○ | ○ |
| Onboarding list and detail (v1.2) | ✔ (desktop and 390 px) | ○ | ○ | ○ | ○ | ○ |
| Templates and upload (v1.2) | ✔ | ○ | ○ | ○ | ○ | ○ |
| Send for signature from the editor (v1.2) | ✔ | ○ | ○ | ○ | — | — |
| Prepare and send (v1.2) | ✔ | ○ | ○ | ○ | — (disabled on phones) | — (disabled on phones) |
| Sign as one person (v1.2) | ✔ (desktop and 390 px) | ○ | ○ | ○ | ○ | ○ |
| Signed copy: view, compare, share-safe (v1.2) | ✔ | ○ | ○ | ○ | ○ | ○ |
| Signed copy: download (v1.2) | ✔ (browser) | ○ | ○ | ○ | ○ | ○ |

---

## 16. Files

### 16.1 Files the spec itself adds

| File | Change |
|---|---|
| docs/SPEC.md | New (this file); revised in v1.1 |
| src/sanitize.ts | New (v1.1, Phase 7.2) |
| src/ui/SanitizeFlow.tsx | New (v1.1, Phase 7.5) |
| src/ui/PropertiesDialog.tsx | New (v1.1, Phase 7.4) |
| public/sample-pii.pdf | New (v1.1, Phase 7.3). Written by `scripts/make-samples.py` |
| src/signing.ts | New (v1.2, Phase 8.2) |
| src/templates.ts | New (v1.2, Phase 8.2) |
| src/pdfbuild.ts | New (v1.2, Phase 8.2) |
| src/onboarding.ts | New (v1.2, Phase 8.3) |
| src/viewer-fields.ts | New (v1.2, Phase 8.5) |
| src/ui/Dashboard.tsx | New (v1.2, Phase 8.4) |
| src/ui/NewOnboardingDialog.tsx | New (v1.2, Phase 8.4) |
| src/ui/OnboardingDetail.tsx | New (v1.2, Phase 8.4) |
| src/ui/WorkflowBar.tsx | New (v1.2, Phase 8.5) |
| src/ui/RequestDialog.tsx | New (v1.2, Phase 8.7) |

### 16.2 Files that remaining work will modify

| File | Phase | Reason |
|---|---|---|
| package.json, package-lock.json | 7.1 | Declare `@syncfusion/ej2-pdf` (§3.1) |
| scripts/make-samples.py | 7.3 | Adds sample-pii.pdf. sample.pdf and sample-v2.pdf come out byte for byte the same |
| src/platform.ts | 7.5 | `sampleDocumentUrlPii` for the Sanitize chooser's "Use the sample" |
| src/App.tsx, src/viewer-modes.ts, src/native.ts | 7.5, 7.6 | Sanitize flow state, snapshot, clean export |
| src/ui/CompareView.tsx | 7.5 | Verify step opens Compare with the snapshot as Original (no change to FR-COMPARE behaviour) |
| src/ui/Rail.tsx, StartScreen.tsx, TopBar.tsx, src/styles.css | 7.7 | Sanitize entries and branding |
| src/App.tsx | 3, 4 | Unsaved-changes rule (TODO-14), non-PDF guard (TODO-11) |
| src/viewer-modes.ts | 3 | Only if mobile UI mode is resumed (TODO-12) |
| src/native.ts | 4 | Only if save routing changes |
| src/ui/StartScreen.tsx | 2 | Branding text (TODO-01) |
| src/ui/TopBar.tsx | 2 | Branding (TODO-01) |
| src/styles.css | 2 | Branding colours (TODO-01) |
| src/license.ts | 1 | Release key source (TODO-07) |
| .env.example | 1 | Document release variables |
| src/App.tsx, src/ui/TopBar.tsx, StartScreen.tsx, ConfirmDialog.tsx, src/styles.css, index.html | 8.4 to 8.6 | Screens, workflow state, "Back to <name>", "Quick PDF tools", confirm button style, page title |
| README.md | All | Keep in sync with this spec |
| src-tauri/tauri.conf.json | 5 | Final identifier, product name, signing fields, iOS team |
| src-tauri/Cargo.toml, package.json | Release | Version bumps |
| src-tauri/icons/* | 2 | Final icons (TODO-01) |
| src-tauri/gen/android/app/src/main/AndroidManifest.xml | 5 | Open-with intent filter (TODO-10) |
| src-tauri/gen/android/app/build.gradle.kts | 5 | Release signing (TODO-06) |
| src-tauri/gen/apple/*/Info.plist | 5 | Document types (TODO-10) |

Besides the new files in §16.1, no new source files are planned. No npm package was added for v1.2 (R2).

---

## 17. TODO register (owner decisions)

| ID | Decision needed | Blocks | Owner |
|---|---|---|---|
| TODO-01 | Final app name, bundle identifier (now `com.syncfusion.pdfeditor.sample`), icons, colours, store text | Release | TODO |
| TODO-02 | Syncfusion telemetry on/off in release builds | Release | TODO |
| TODO-03 | Windows code-signing certificate; Linux signing yes/no | Windows/Linux release | TODO |
| TODO-04 | Apple Developer account, Team ID, notarization credentials | macOS/iOS release | TODO |
| TODO-05 | Max PDF size and page count (esp. mobile, Compare) and the message shown when over the limit | FR-COMPARE, 6.7 | TODO |
| TODO-06 | Android keystore owner and storage | Android release | TODO |
| TODO-07 | How release builds get the Syncfusion license key (CI secret?) | Release | TODO |
| TODO-08 | Update strategy without new plugins (store updates only?) | Release | TODO |
| TODO-09 | Distribution channels per OS (website, Microsoft Store, Mac App Store, Play, App Store, web hosting URL) | Release | TODO |
| TODO-10 | Support "Open with" on Android/iOS | FR-OPEN-OS AC3 | TODO |
| TODO-11 | Block non-PDF files before loading, and the message to show | FR-START | TODO |
| TODO-12 | Phone UI: keep desktop mode or adopt the viewer's mobile mode (parked) | FR-ANNOT | TODO |
| TODO-13 | Warning for redactions marked but not applied before export. v1.1 specifies it for "Export clean copy" only (FR-SANITIZE AC6); decide whether plain "Export" gets it too | FR-REDACT | TODO |
| TODO-14 | Warn about unsaved edits on Home / close / opening another file | P3 | TODO |
| TODO-15 | Commit `src-tauri/gen/` to source control or regenerate in CI | §13 | TODO |
| TODO-16 | Build number scheme for Android versionCode / iOS build | §14.1 | TODO |
| TODO-17 | Privacy policy and support URLs; promotion links to Syncfusion inside the app | Release | TODO |
| TODO-18 | Localization (languages) | UI | TODO |
| TODO-19 | Accessibility target (e.g. WCAG 2.1 AA) and screen-reader testing | Testing | TODO |
| TODO-20 | Analytics of app usage (no package may be added; only if Syncfusion telemetry suffices) | Release | TODO |
| TODO-21 | ~~XMP metadata~~ Resolved in v1.1: the clean copy has no XMP packet (checked at Phase 7.2) | FR-METADATA | Resolved |
| TODO-22 | Default "Find sensitive text" terms (the sample's eight terms are the candidates for the demo), and whether the viewer's search accepts patterns (emails, phone and account numbers) | FR-SANITIZE AC5 | TODO |
| TODO-23 | Final privacy wording for the Export step and the README (legal review) | FR-SANITIZE AC9 | TODO |
| TODO-24 | ~~Dates (Created, Modified)~~ Resolved in v1.1: removed with the rest (FR-METADATA AC5) | FR-METADATA | Resolved |
| TODO-25 | Comments and markup stay in the clean copy, with their authors and text. Add an option "Remove comments and markup" (form fields kept), and decide its default | FR-SANITIZE AC6, FR-METADATA AC4 | TODO |
| TODO-26 | Signing order (v1.2 allows any order), and whether a sent document can be changed, recalled or reissued | FR-PREPARE AC7, FR-SIGNING | TODO |
| TODO-27 | Which field types are required (v1.2: Signature, Initials and Text are; Date and Checkbox are not) | FR-PREPARE AC2, FR-SIGNING AC4 | TODO |
| TODO-28 | The activity list is local and not tamper-proof. Decide whether a real audit trail is needed (needs a server) | FR-ONBOARD AC6 | TODO |
| TODO-29 | Digital (certificate) signatures and the wording about legal effect. v1.2 uses images and makes no claim | FR-COMPLETE AC4 | TODO |
| TODO-30 | Real document wording for the templates (v1.2 has invented sample text) and legal review | FR-DOCS AC1 | TODO |
| TODO-31 | How a request to sign reaches a person (mail, link, notification). v1.2 has none: each person signs on this device | FR-PREPARE AC8 | TODO |
| TODO-32 | Personal data in browser storage: encryption, retention period, and a sign-in. v1.2 stores it unencrypted until deleted | §11 | TODO |
| TODO-33 | Format and time zone of the date written into Date fields (v1.2: the device's date in the device's locale) | FR-SIGNING AC5 | TODO |
