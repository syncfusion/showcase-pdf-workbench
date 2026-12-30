# Syncfusion Cross-Platform PDF Editor

Cross-Platform PDF Editor is a modern PDF application built with **Syncfusion React PDF Viewer**, **Tauri**, and **BoldCreate**. The application supports deployment as a browser-based web application and as native applications for **Windows**, **macOS**, and **Android** from a shared codebase.

> For the detailed product specification, see `docs/SPEC.md`.

---

# Quick Start

If you are new to the technologies used in this project, review the following guides before setup:

- Syncfusion React PDF Viewer Getting Started: https://help.syncfusion.com/document-processing/pdf/pdf-viewer/react/getting-started
- BoldCreate Quick Start: https://docs.boldcreate.ai/getting-started/quick-start
- What is Tauri?: https://v2.tauri.app/start/

Clone the repository and start the application locally:

```bash
git clone <repository-url>
cd cross-platform-pdf-editor
npm install
cp .env.example .env
npm run dev
```

Open the application at:

```text
http://localhost:1420
```

---

# Features

- **Onboarding Desk:** prepare a packet of PDFs for a new hire or a client, send it for signature, collect each person's signature, and share a clean copy, entirely on the device (see below)
- **Share-Safe PDF (Sanitize):** a guided flow that reviews, redacts, verifies and exports a clean copy of a PDF, entirely on the device (see below)
- PDF viewing and navigation
- Annotation support
- Form designing and filling
- Redaction support
- Organize PDF pages support
- Compare PDF documents support
- Export and import PDF data
- Cross-platform deployment
- Native desktop integration through Tauri
- Android application support
- Shared React codebase across all platforms

---

# Onboarding Desk

The app opens on a list of onboardings: one per new hire or client, each with a packet of documents.

1. **Create** an onboarding (Employee or Client) with **New onboarding**, or use **Add sample onboardings** to look around. Add documents from the templates for that type, or upload a PDF. Add more people who sign if needed (up to five).
2. **Prepare** a document: choose a field type and click on the page to place it (signature, initials, date, text, checkbox), each assigned to one person and colour-coded; a template starts with its suggested fields; the rail also gives **Annotate**, **Redact** and **Organize** so a document can be marked up or redacted before it is sent; fields can be moved, resized, reassigned or deleted; **Organize pages** reorders pages. Changes are saved as you go.
3. **Send for signature** locks the layout. There is no mail server: each person takes their turn on this device with **Sign as <name>**.
4. **Sign** shows a person only their own fields, checks that their required fields are done, writes the date when they finish, and locks their fields.
5. **Complete**: when everyone has signed, the signed copy is flattened (fields and signatures baked into the page). **View signed copy**, **Download**, **Compare with original**, or make a **Share-safe copy** (the Sanitize flow below).

The **Activity** list on each onboarding records what was done on this device. It is not a tamper-proof log.

What it is not: the signatures are drawn, typed or uploaded images placed on the page, not digital certificate signatures, and the app makes no claim that they are legally binding. Documents and records are kept unencrypted in this browser's IndexedDB until deleted (**Delete onboarding** or **Delete everything on this device**); nothing is uploaded. The name "Onboarding Desk" is a placeholder (SPEC TODO-01). Checked in a desktop browser (and the dashboard, detail and signing screens at phone width); the Tauri and Android builds were not run. Without a Syncfusion license key, PDFs the app generates or flattens carry the library's trial watermark.

**Send for signature from any PDF.** With a PDF open in the editor, choose **Send to sign** in the rail (or the **Send for signature** tile under Quick PDF tools, then open a file or the sample). Pick the onboarding it belongs to, or create one, and the document is added to it as a draft and opened for preparing. Not available on phones.

The other PDF tools are still there under **Quick PDF tools** on the home screen. **Add sample onboardings** adds five made-up onboardings, including three with documents out for signature.

---

# Share-Safe PDF (Sanitize)

Start from the **Sanitize** tile on the start screen or the **Sanitize** item in the rail. The flow has four steps:

1. **Review** – the annotation toolbar and comments panel.
2. **Redact** – type the text to look for ("Find sensitive text"), highlight it, mark it with the viewer's redaction tools and apply the redactions with the viewer's own Apply action.
3. **Verify** – "Check for remaining terms" reads the text of every page and lists what is still there; "Compare with the original" shows the changes against a copy kept when the flow started.
4. **Export** – "Export clean copy" saves `<name> (share-safe).pdf`. With "Remove document properties and attachments" on, the copy is built in a new document, so Title, Author, Subject, Keywords, Creator, Producer, Language, dates, custom properties, XMP metadata and attached files are not in it. "Document properties" shows what the open file carries.

`public/sample-pii.pdf` is a two-page sample with invented names, emails, phone and account numbers, fake file properties and an attached file. Use "Use the sample" on the Sanitize tile to try the flow. Rebuild it with `python scripts/make-samples.py`.

What it does not do: it does not claim compliance with any law or policy. Comments and markup stay in the file (their authors and text are page content). Hidden layers, bookmarks and embedded scripts are not checked, and a digital signature is invalidated by the new copy. The name "Share-Safe PDF" is a placeholder (SPEC TODO-01).

Processing uses `@syncfusion/ej2-pdf` for the document properties; nothing is uploaded. Checked in a desktop browser only; the Tauri and Android builds were not run for this feature.

---

# Project Structure

```text
cross-platform-pdf-editor/
├── docs/
│   └── SPEC.md
├── public/
│   ├── ej2-pdfviewer-lib/
│   ├── sample.pdf
│   ├── sample-v2.pdf
│   └── sample-pii.pdf
├── scripts/
│   ├── copy-viewer-assets.mjs
│   └── make-samples.py
├── src/
└── src-tauri/
```

---

# Sample Screenshots

> Replace the placeholders below with actual screenshots.

## Browser Application
![Browser Screenshot](docs/images/browser-home.png)

## Windows Application
![Windows Screenshot](docs/images/windows-home.png)

## macOS Application
![macOS Screenshot](docs/images/macos-home.png)

## iOS Application
![iOS Screenshot](docs/images/ios-home.png)

---

# Prerequisites

## Common Requirements

| Component | Version |
|-----------|---------|
| Node.js | 22 LTS (Minimum 20.19) |
| Rust | 1.85 or later |
| NPM | Latest |

## Technology References

- BoldCreate Quick Start: https://docs.boldcreate.ai/getting-started/quick-start
- Syncfusion React PDF Viewer Getting Started: https://help.syncfusion.com/document-processing/pdf/pdf-viewer/react/getting-started
- Tauri Documentation: https://v2.tauri.app/start/
- Tauri Prerequisites: https://v2.tauri.app/start/prerequisites/

## Platform Requirements

### Windows
- Visual Studio 2022 Build Tools
- Desktop Development with C++ workload
- Microsoft Edge WebView2 Runtime

### macOS
- Xcode
- Xcode Command Line Tools

### Android
- Android Studio
- Android SDK
- Android SDK Command Line Tools
- Android NDK
- Java 17

---

# Initial Setup

```bash
npm install
cp .env.example .env
npm run build
```

Configure if needed:

```env
VITE_SYNCFUSION_LICENSE_KEY=YOUR_LICENSE_KEY
```

---

# Syncfusion PDFium Assets

`npm install` automatically runs:

```bash
scripts/copy-viewer-assets.mjs
```

and copies:

```text
pdfium.js
pdfium.wasm
```

into:

```text
public/ej2-pdfviewer-lib/
```

If required, manually download the assets from:

https://cdn.syncfusion.com/ej2/35.1.40/dist/ej2-pdfviewer-lib/

---

# Running in Browser (Web)

```bash
npm run dev
```

Build:

```bash
npm run build
```

Preview:

```bash
npm run preview
```

---

# Running on Windows

```bash
npm run desktop:dev
```

Build desktop package:

```bash
npm run desktop:build
```

Output:

```text
src-tauri/target/release/bundle/
```

---

# Running on macOS

Install Xcode tools:

```bash
xcode-select --install
```

Run:

```bash
npm run desktop:dev
```

Build:

```bash
npm run desktop:build
```

---

# Running on Android

Configure environment variables:

```bash
export ANDROID_HOME=$HOME/Android/Sdk
export ANDROID_SDK_ROOT=$ANDROID_HOME
export NDK_HOME=$ANDROID_HOME/ndk/29.0.13846066
```

Initialize Android:

```bash
npm run android:init
```

Run:

```bash
npm run android:dev
```

Build APK:

```bash
npm run android:build
```

Output:

```text
src-tauri/gen/android/app/build/outputs/apk/
```

---

# Available Scripts

| Command | Description |
|----------|-------------|
| npm run dev | Start Vite development server |
| npm run build | Build web application |
| npm run preview | Preview production build |
| npm run desktop:dev | Run Tauri desktop application |
| npm run desktop:build | Build native desktop application |
| npm run android:init | Initialize Android project |
| npm run android:dev | Run Android application |
| npm run android:build | Build Android APK |
| npm run ios:init | Initialize iOS project |
| npm run ios:dev | Run iOS application |
| npm run ios:build | Build iOS application |

---

# Configuration

All Tauri-specific settings are maintained in:

```text
src-tauri/tauri.conf.json
```

---

# Open With Support

Windows, Linux, and macOS use:

```json
bundle.fileAssociations
```

macOS uses:

```rust
RunEvent::Opened
```

to forward PDF open requests through the `open-file` event.

Android and iOS document association support is planned for a future release.

---

# Licensing

```env
VITE_SYNCFUSION_LICENSE_KEY
```

Registered through:

```text
src/license.ts
```

Disable telemetry:

```env
VITE_DISABLE_TELEMETRY=true
```

---

# References

- BoldCreate Quick Start: https://docs.boldcreate.ai/getting-started/quick-start
- Syncfusion React PDF Viewer Getting Started: https://help.syncfusion.com/document-processing/pdf/pdf-viewer/react/getting-started
- Tauri Documentation: https://v2.tauri.app/start/
- Tauri Prerequisites: https://v2.tauri.app/start/prerequisites/