import { useEffect, useRef } from 'react';
import { DatePickerComponent, type ChangedEventArgs } from '@syncfusion/ej2-react-calendars';
import type { FieldBox } from '../viewer-fields';

/*
 * A date picker laid over a date field of the PDF while the recipient picks
 * the date. The viewer has no date field of its own, so the field stays a
 * text field in the PDF and this picker writes the chosen date into it.
 * It lives in its own module so the calendar code loads with the editor.
 */

interface DateFieldPickerProps {
  box: FieldBox;
  /** The date the field already holds. Empty when it has none, so picking today still counts as a change. */
  value: Date | null;
  onPick: (date: Date) => void;
  onClose: () => void;
}

export default function DateFieldPicker({ box, value, onPick, onClose }: DateFieldPickerProps) {
  const picker = useRef<DatePickerComponent | null>(null);

  useEffect(() => {
    // Opened once the input is in the page, so the popup is placed under it.
    const timer = window.setTimeout(() => picker.current?.show(), 0);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div
      className="date-field-picker"
      style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          onClose();
        }
      }}
    >
      <DatePickerComponent
        ref={picker}
        value={value ?? undefined}
        format="MMM d, yyyy"
        placeholder="Pick a date"
        showClearButton={false}
        change={(args: ChangedEventArgs) => {
          if (args.value && args.isInteracted) {
            onPick(args.value);
          }
        }}
        close={onClose}
        aria-label="Date"
      />
    </div>
  );
}
