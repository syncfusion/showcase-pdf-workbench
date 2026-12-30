import { useEffect, useState } from 'react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { getTheme, onThemeChange, setTheme, type Theme } from '../platform';
import { svg } from './icons';

const SUN = svg(
  <>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
  </>
);

const MOON = svg(<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z" />);

/**
 * Switches between the light and the dark theme. The icon shows the theme
 * the button switches to, and its accessible name says the same.
 */
export function ThemeToggle({ className = '' }: { className?: string }) {
  const [theme, setThemeState] = useState<Theme>(getTheme);

  useEffect(() => onThemeChange(setThemeState), []);

  const next: Theme = theme === 'dark' ? 'light' : 'dark';
  const label = `Switch to ${next} theme`;

  return (
    <ButtonComponent
      cssClass={`e-flat theme-toggle ${className}`.trim()}
      title={label}
      aria-label={label}
      onClick={() => setTheme(next)}
    >
      <span className="theme-toggle-icon">{next === 'dark' ? MOON : SUN}</span>
    </ButtonComponent>
  );
}
