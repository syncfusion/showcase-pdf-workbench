import { useRef, useState } from 'react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { AppMarkIcon } from './icons';
import { ThemeToggle } from './ThemeToggle';

export type StartTask = 'view' | 'annotate' | 'sign' | 'organize' | 'redact' | 'compare' | 'sanitize' | 'request';

interface StartScreenProps {
  /** Name of the document currently open, when the screen is shown as an overlay. */
  continueWith?: string;
  onOpenFile: (file: File, task?: StartTask) => void;
  onOpenSample: (task?: StartTask) => void;
  onContinue?: () => void;
  /** Back to the onboarding dashboard. */
  onBack?: () => void;
  /** Runs a tile's task on the open document, or opens Compare. */
  onTask: (task: StartTask) => void;
}

const TILES: { id: StartTask; title: string; description: string; iconCss: string }[] = [
  {
    id: 'sanitize',
    title: 'Sanitize',
    description: 'Redact, check, export a clean copy',
    iconCss: 'e-icons e-eye-slash'
  },
  {
    id: 'request',
    title: 'Send for signature',
    description: 'Add fields for each person, collect signatures',
    iconCss: 'e-icons e-send'
  },
  {
    id: 'annotate',
    title: 'Annotate',
    description: 'Highlight, comment, draw, measure',
    iconCss: 'e-icons e-edit'
  },
  {
    id: 'sign',
    title: 'Fill & Sign',
    description: 'Fill forms, add a signature',
    iconCss: 'e-icons e-signature'
  },
  {
    id: 'organize',
    title: 'Organize',
    description: 'Reorder, rotate, insert, delete',
    iconCss: 'e-icons e-organize-pdf'
  },
  {
    id: 'redact',
    title: 'Redact',
    description: 'Permanently hide text',
    iconCss: 'e-icons e-text-redact'
  },
  {
    id: 'compare',
    title: 'Compare',
    description: 'See what changed between versions',
    iconCss: 'e-icons e-building-block'
  }
];

export function StartScreen({
  continueWith,
  onOpenFile,
  onOpenSample,
  onContinue,
  onBack,
  onTask
}: StartScreenProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pendingTask, setPendingTask] = useState<StartTask | undefined>(undefined);
  const [dragging, setDragging] = useState(false);

  const pickFile = () => inputRef.current?.click();

  const handleFiles = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) {
      return;
    }
    if (pendingTask) {
      onOpenFile(file, pendingTask);
      setPendingTask(undefined);
    } else {
      onOpenFile(file);
    }
  };

  /*
   * Compare has its own document picker. With a document open, a tile runs
   * its task on that document. Without one, the tile asks which document to
   * use: a file from the device or the bundled sample.
   */
  const handleTile = (task: StartTask) => {
    if (task === 'compare' || continueWith) {
      setPendingTask(undefined);
      onTask(task);
      return;
    }
    setPendingTask((current) => (current === task ? undefined : task));
  };

  const pendingTile = TILES.find((tile) => tile.id === pendingTask);

  return (
    <div className="start">
      <div className="start-inner">
        <div className="start-brand">
          {onBack ? (
            <ButtonComponent
              cssClass="e-flat start-back"
              iconCss="e-icons e-chevron-left"
              content="Back to onboardings"
              onClick={onBack}
            />
          ) : null}
          <div className="start-brand-right">
            <AppMarkIcon size={30} />
            <span className="start-brand-name">Quick PDF tools</span>
            <ThemeToggle className="start-theme" />
          </div>
        </div>

        <h1 className="start-title">Open any PDF to annotate, sign, redact, organize or compare it. Free, and on your device.</h1>
        <p className="start-sub">Nothing is uploaded. Your original file always stays unchanged.</p>

        <div
          className={`dropzone${dragging ? ' is-dragging' : ''}`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            handleFiles(event.dataTransfer.files);
          }}
        >
          <span className="dropzone-upload">
            <i className="e-icons e-upload-1" aria-hidden="true" />
          </span>
          <p className="dropzone-title">Drop a PDF here</p>
          <p className="dropzone-or">or</p>
          <div className="dropzone-actions">
            <ButtonComponent
              cssClass="e-primary"
              iconCss="e-icons e-folder-open"
              content="Open PDF"
              onClick={pickFile}
            />
            <ButtonComponent
              cssClass="e-outline"
              iconCss="e-icons e-file-document"
              content="Try the sample"
              onClick={() => onOpenSample()}
            />
          </div>
        </div>

        <div className="tiles">
          {TILES.map((tile) => (
            <ButtonComponent
              key={tile.id}
              cssClass={`tile${tile.id === 'sanitize' || tile.id === 'request' ? ' tile-feature' : ''}${pendingTask === tile.id ? ' is-active' : ''}`}
              aria-expanded={tile.id === 'compare' || continueWith ? undefined : pendingTask === tile.id}
              onClick={() => handleTile(tile.id)}
            >
              <span className="tile-icon">
                <i className={tile.iconCss} aria-hidden="true" />
              </span>
              <span className="tile-title">{tile.title}</span>
              <span className="tile-desc">{tile.description}</span>
            </ButtonComponent>
          ))}
        </div>

        {pendingTile ? (
          <div className="tile-chooser" role="group" aria-label={`${pendingTile.title}: choose a document`}>
            <span className="tile-chooser-text">
              {pendingTile.title}: choose a document to start with
            </span>
            <div className="tile-chooser-actions">
              <ButtonComponent
                cssClass="e-primary"
                iconCss="e-icons e-folder-open"
                content="Open PDF"
                onClick={pickFile}
              />
              <ButtonComponent
                cssClass="e-outline"
                iconCss="e-icons e-file-document"
                content="Use the sample"
                onClick={() => {
                  setPendingTask(undefined);
                  onOpenSample(pendingTile.id);
                }}
              />
              <ButtonComponent
                cssClass="e-flat"
                content="Cancel"
                onClick={() => setPendingTask(undefined)}
              />
            </div>
          </div>
        ) : null}

        {continueWith ? (
          <ButtonComponent
            cssClass="continue e-primary"
            iconCss="e-icons e-arrow-left"
            content={`Continue editing ${continueWith}`}
            onClick={onContinue}
          />
        ) : null}

        <footer className="start-footer">
          <span className="start-trust">
            <i className="e-icons e-lock" aria-hidden="true" />
            Files stay on this device
          </span>
          <span className="start-credit">Powered by Syncfusion PDF Viewer · Built with BoldCreate</span>
        </footer>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="visually-hidden"
        onChange={(event) => {
          handleFiles(event.target.files);
          event.target.value = '';
        }}
      />
    </div>
  );
}
