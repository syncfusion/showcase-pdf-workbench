import type { ComponentProps, Ref } from 'react';
import {
  Annotation,
  BookmarkView,
  FormDesigner,
  FormFields,
  Inject,
  LinkAnnotation,
  Magnification,
  Navigation,
  PageOrganizer,
  PdfViewerComponent,
  Print,
  TextSearch,
  TextSelection,
  ThumbnailView,
  Toolbar
} from '@syncfusion/ej2-react-pdfviewer';

/*
 * The PDF Viewer is the largest part of the app. It lives in its own module
 * so the start screen loads without it; App loads this module lazily the
 * first time a document is opened (and prefetches it while the start screen
 * is idle).
 */

const SERVICES = [
  Toolbar,
  Magnification,
  Navigation,
  LinkAnnotation,
  BookmarkView,
  ThumbnailView,
  Print,
  TextSelection,
  TextSearch,
  Annotation,
  FormFields,
  FormDesigner,
  PageOrganizer
];

export type PdfEditorProps = Omit<ComponentProps<typeof PdfViewerComponent>, 'ref'> & {
  viewerRef: Ref<PdfViewerComponent>;
};

export default function PdfEditor({ viewerRef, ...props }: PdfEditorProps) {
  return (
    <PdfViewerComponent ref={viewerRef} {...props}>
      <Inject services={SERVICES} />
    </PdfViewerComponent>
  );
}
