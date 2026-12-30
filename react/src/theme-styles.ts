// The dark theme carries the dark colour values and the light theme the light
// ones. The light theme is imported last so that its `:root` values win,
// while its `.e-dark-mode` block supplies the dark values for the body when
// the operating system asks for a dark colour scheme.
// Loaded from main.tsx before React renders, not statically: a stylesheet
// imported by the entry blocks first paint, so the #app-boot frame in
// index.html could not show while the ~3 MB theme downloads.
import '@syncfusion/ej2-tailwind3-dark-theme/styles/pdfviewer/index.css';
import '@syncfusion/ej2-tailwind3-theme/styles/pdfviewer/index.css';
// Syncfusion Switch renders as a bare checkbox without its own CSS, so the
// SwitchComponent used by the Compare view needs the Switch theme too.
import '@syncfusion/ej2-tailwind3-dark-theme/styles/switch/switch.css';
import '@syncfusion/ej2-tailwind3-theme/styles/switch/switch.css';
// Card is CSS only (`e-card`); ListView needs its own theme. ProgressBar has no
// stylesheet: it draws SVG and takes its colours from properties.
import '@syncfusion/ej2-tailwind3-dark-theme/styles/card/card.css';
import '@syncfusion/ej2-tailwind3-theme/styles/card/card.css';
import '@syncfusion/ej2-tailwind3-dark-theme/styles/list-view/list-view.css';
import '@syncfusion/ej2-tailwind3-theme/styles/list-view/list-view.css';
// The date picker that opens over a date field while a recipient signs.
import '@syncfusion/ej2-tailwind3-dark-theme/styles/datepicker/datepicker.css';
import '@syncfusion/ej2-tailwind3-theme/styles/datepicker/datepicker.css';
import './styles.css';
