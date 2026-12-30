import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { ThemeToggle } from './ThemeToggle';

interface TopBarProps {
  fileName: string;
  saveState: string;
  /** True while the document has edits that were not exported. */
  edited: boolean;
  onHome: () => void;
  onExport: () => void;
  /** Name of the Home button. It leads back to the onboarding while a packet document is open. */
  homeLabel?: string;
  /** A packet document is exported from its own bar, so the app bar leaves its Export out. */
  hideExport?: boolean;
}

export function TopBar({ fileName, saveState, edited, onHome, onExport, homeLabel = 'Home', hideExport = false }: TopBarProps) {
  return (
    <header className="topbar">
      <ButtonComponent
        cssClass="topbar-home"
        iconCss="e-icons e-home"
        title={homeLabel}
        aria-label={homeLabel}
        onClick={onHome}
      />

      <div className="topbar-file">
        <span className="topbar-name" title={fileName}>
          {fileName}
        </span>
        <span className={`topbar-state${edited ? ' is-edited' : ''}`} role="status">
          <span className="topbar-dot" aria-hidden="true" />
          {saveState}
        </span>
      </div>

      {hideExport ? (
        <span className="topbar-spacer" />
      ) : (
        <ButtonComponent
          cssClass="topbar-export e-primary"
          iconCss="e-icons e-download"
          content="Export"
          onClick={onExport}
        />
      )}

      <ThemeToggle />
    </header>
  );
}
