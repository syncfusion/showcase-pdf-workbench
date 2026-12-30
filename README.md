# Syncfusion PDF Workbench

PDF Workbench is a client-side PDF application built with **Syncfusion React PDF Viewer**, **Syncfusion PDF Library (`@syncfusion/ej2-pdf`)**, **Tauri**, and **BoldCreate**. It runs in the browser and supports desktop and mobile packaging from a shared React codebase, keeping all documents and processing on the device.

> For the detailed product specification, see `docs/SPEC.md`.

---

## Quick Start

If you are new to the technologies used in this project, review these guides before setup:

- Syncfusion React PDF Viewer Getting Started: https://help.syncfusion.com/document-processing/pdf/pdf-viewer/react/getting-started
- BoldCreate Quick Start: https://docs.boldcreate.ai/getting-started/quick-start
- What is Tauri?: https://v2.tauri.app/start/

Clone the repository and start the application locally:

```bash
git clone <repository-url>
cd pdf-workbench
npm install
cp .env.example .env
npm run dev
```

Open the application at:

```text
http://localhost:1420
```

---

## Features

- **Onboarding Desk**: Prepare a packet of PDFs for a new hire or client, assign colour-coded fields to up to five signers, collect each person's signature on the device, and flatten the completed copy.
- **Share-Safe PDF (Sanitize)**: A four-step guided flow that reviews annotations, redacts sensitive text, verifies no target terms remain, and exports a clean copy without document properties or attachments.
- **PDF viewing and navigation**: Open local PDFs or bundled samples with thumbnail navigation and search.
- **Annotation support**: Highlight, comment, draw, and measure on PDF pages.
- **Form designing and filling**: Place signature, initials, date, text, and checkbox fields, or fill existing PDF forms.
- **Redaction support**: Mark and permanently apply text redactions.
- **Organize PDF pages**: Reorder, rotate, insert, and delete pages.
- **Compare PDF documents**: Compare two PDF versions side by side.
- **Export and import PDF data**: Save, print, and export flattened or sanitized PDFs locally.
- **Tauri desktop and mobile support**: Shared React codebase with optional native packaging for Windows, macOS, Android, and iOS.

---

## Onboarding Desk

The app opens on a list of onboardings—one per new hire or client, each with a packet of documents.

1. **Create**: Start an Employee or Client onboarding with **New onboarding**, or click **Add sample onboardings** to explore five pre-built packets. Add documents from templates or upload a PDF, and add up to five signers.
2. **Prepare**: Choose a field type (signature, initials, date, text, checkbox) and click on the page to place it, colour-coded per signer. The rail also provides **Annotate**, **Redact**, and **Organize** before sending. Changes save automatically to IndexedDB.
3. **Send for signature**: Locks the field layout. Each signer takes their turn on the device using **Sign as &lt;name&gt;**.
4. **Sign**: Shows each signer only their assigned fields, validates required fields, records the signing date, and locks their fields on completion.
5. **Complete**: Once all signers finish, the signed copy is flattened with `@syncfusion/ej2-pdf`. You can **View signed copy**, **Download**, **Compare with original**, or create a **Share-safe copy**.

The **Activity** list on each onboarding records actions taken on the device. Signatures are drawn, typed, or uploaded images baked into the page rather than digital certificate signatures. Documents and records are stored unencrypted in IndexedDB until deleted.

---

## Share-Safe PDF (Sanitize)

Start from the **Sanitize** tile on the Quick PDF tools screen or the **Sanitize** item in the rail:

1. **Review**: Inspect annotations and comments.
2. **Redact**: Search for sensitive terms, mark them with the redaction tools, and apply redactions.
3. **Verify**: Run **Check for remaining terms** across all pages and **Compare with the original** against the initial snapshot.
4. **Export**: Save `<name> (share-safe).pdf`. With **Remove document properties and attachments** enabled, `@syncfusion/ej2-pdf` builds a new document without Title, Author, Subject, Keywords, Creator, Producer, Language, dates, custom properties, XMP metadata, or attached files.

`public/sample-pii.pdf` is a two-page sample with invented PII, fake file properties, and an attached file for testing the flow.

---

## Project Structure

```text
pdf-workbench/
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

## Prerequisites

| Component | Version |
|-----------|---------|
| Node.js | 22 LTS (Minimum 20.19) |
| Rust | 1.85 or later (for Tauri builds) |
| NPM | Latest |

Configure your Syncfusion license key in `.env` if needed:

```env
VITE_SYNCFUSION_LICENSE_KEY=YOUR_LICENSE_KEY
```

---

## Initial Setup

Install dependencies, create the local environment file, and build the application:

```bash
npm install
cp .env.example .env
npm run build
```

For local development, use `npm run dev`. Configure `VITE_SYNCFUSION_LICENSE_KEY` when a licensed Syncfusion build is required.

---

## Syncfusion PDFium Assets

`npm install` runs the asset-copy script configured for the project:

```text
scripts/copy-viewer-assets.mjs
```

The script copies `pdfium.js` and `pdfium.wasm` into:

```text
public/ej2-pdfviewer-lib/
```

If the assets need to be downloaded manually, use the Syncfusion PDFium asset distribution:

https://cdn.syncfusion.com/ej2/35.1.40/dist/ej2-pdfviewer-lib/

---

## Running in the Browser

Start the development server:

```bash
npm run dev
```

Build and preview the production web application:

```bash
npm run build
npm run preview
```

---

## Running on Windows

Run the Tauri desktop application in development:

```bash
npm run desktop:dev
```

Build the native desktop package:

```bash
npm run desktop:build
```

Desktop build output is written to:

```text
src-tauri/target/release/bundle/
```

Windows prerequisites include Visual Studio 2022 Build Tools with the Desktop Development with C++ workload and Microsoft Edge WebView2 Runtime.

---

## Running on macOS

Install the Xcode command-line tools if needed:

```bash
xcode-select --install
```

Run and build the Tauri application with:

```bash
npm run desktop:dev
npm run desktop:build
```

Xcode and the Xcode Command Line Tools are required for native macOS builds.

---

## Running on Android

Configure the Android environment:

```bash
export ANDROID_HOME=$HOME/Android/Sdk
export ANDROID_SDK_ROOT=$ANDROID_HOME
export NDK_HOME=$ANDROID_HOME/ndk/29.0.13846066
```

Initialize the Android project, run it, or build an APK:

```bash
npm run android:init
npm run android:dev
npm run android:build
```

Android builds require Android Studio, the Android SDK and command-line tools, the Android NDK, and Java 17. APK output is written to:

```text
src-tauri/gen/android/app/build/outputs/apk/
```

---

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start the Vite development server |
| `npm run build` | Build the web application |
| `npm run preview` | Preview the production build |
| `npm run desktop:dev` | Run the Tauri desktop application |
| `npm run desktop:build` | Build the native desktop application |
| `npm run android:init` | Initialize the Android project |
| `npm run android:dev` | Run the Android application |
| `npm run android:build` | Build an Android APK |
| `npm run ios:init` | Initialize the iOS project |
| `npm run ios:dev` | Run the iOS application |
| `npm run ios:build` | Build the iOS application |

---

## Configuration

Tauri-specific settings are maintained in:

```text
src-tauri/tauri.conf.json
```

The browser license key is configured through `VITE_SYNCFUSION_LICENSE_KEY` in `.env`.

---

## Open With Support

Windows, Linux, and macOS use `bundle.fileAssociations`. macOS also uses `RunEvent::Opened` to forward PDF open requests through the `open-file` event.

Android and iOS document-association support is planned for a future release.

---

## Licensing

Set `VITE_SYNCFUSION_LICENSE_KEY` in `.env` or in the build environment to register the Syncfusion license. License registration is implemented in `src/license.ts`.

To disable telemetry, set:

```env
VITE_DISABLE_TELEMETRY=true
```

---

## References

- [Syncfusion React PDF Viewer Getting Started](https://help.syncfusion.com/document-processing/pdf/pdf-viewer/react/getting-started)
- [BoldCreate Quick Start](https://docs.boldcreate.ai/getting-started/quick-start)
- [Tauri Documentation](https://v2.tauri.app/start/)
- [Tauri Prerequisites](https://v2.tauri.app/start/prerequisites/)
