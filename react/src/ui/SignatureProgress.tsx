import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Inject, ProgressAnimation, ProgressBarComponent } from '@syncfusion/ej2-react-progressbar';
import { getTheme, onThemeChange } from '../platform';

interface SignatureProgressProps {
  signed: number;
  total: number;
  /** Accessible name; says what is counted, since the bar itself shows no text. */
  label: string;
  className?: string;
}

/** The ProgressBar draws SVG, so it cannot read a CSS variable: the app's tokens are resolved here. */
function readColors() {
  const style = getComputedStyle(document.body);
  return {
    track: style.getPropertyValue('--border').trim() || '#d6dde3',
    fill: style.getPropertyValue('--accent').trim() || '#0c7f74'
  };
}

/**
 * The ProgressBar names its SVG parts after its element id and looks them up by that id in the
 * whole document, so two bars without an id remove each other's drawing: every bar needs its own.
 */
let barCount = 0;

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

/**
 * Signatures collected out of signatures needed, drawn by the Syncfusion
 * ProgressBar. The colours follow the light or dark theme.
 *
 * Memoized so that a ListView drawing its templates again does not redraw every bar.
 */
export const SignatureProgress = memo(function SignatureProgress({
  signed,
  total,
  label,
  className = ''
}: SignatureProgressProps) {
  const [theme, setThemeState] = useState(getTheme);
  const [id] = useState(() => `sig-progress-${++barCount}`);

  useEffect(() => onThemeChange(setThemeState), []);

  // `theme` is a dependency on purpose: the tokens resolve to other values once it changes.
  const colors = useMemo(readColors, [theme]);
  const bar = useRef<ProgressBarComponent>(null);

  // The component renders its own role="progressbar" element but has no property for a name.
  const name = useCallback(() => bar.current?.element?.setAttribute('aria-label', label), [label]);
  useEffect(name, [name, theme]);

  // A bar inside a ListView template is created before its column has a width, and the
  // ProgressBar sizes itself once, from its container: mount it when the box has a width.
  const box = useRef<HTMLDivElement>(null);
  const [sized, setSized] = useState(false);
  useEffect(() => {
    const element = box.current;
    if (!element) {
      return undefined;
    }
    if (element.clientWidth > 0 || typeof ResizeObserver === 'undefined') {
      setSized(true);
      return undefined;
    }

    const observer = new ResizeObserver(() => {
      if (element.clientWidth > 0) {
        setSized(true);
        observer.disconnect();
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // One object per mount: the ProgressBar treats a new `animation` object as a change and redraws.
  const animation = useMemo(
    () => ({
      enable: typeof window === 'undefined' || !window.matchMedia(REDUCED_MOTION).matches,
      duration: 400,
      delay: 0
    }),
    []
  );

  return (
    <div ref={box} className={`sig-progress ${className}`.trim()} data-signed={signed} data-total={total}>
      {sized ? (
        <ProgressBarComponent
          // Remounts on a theme change so the new track and fill colours are drawn.
          key={theme}
          id={id}
          ref={bar}
          loaded={name}
          type="Linear"
          width="100%"
          height="10px"
          minimum={0}
          maximum={Math.max(total, 1)}
          value={Math.min(signed, Math.max(total, 1))}
          trackThickness={6}
          progressThickness={6}
          cornerRadius="Round"
          trackColor={colors.track}
          progressColor={colors.fill}
          animation={animation}
        >
          <Inject services={[ProgressAnimation]} />
        </ProgressBarComponent>
      ) : null}
    </div>
  );
});
