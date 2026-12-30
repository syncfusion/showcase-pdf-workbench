import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Web builds are served under /pdf-workbench/react/ on the showcase
// host. Tauri (desktop and mobile) serves dist/ from the root, and its CLI sets
// TAURI_ENV_PLATFORM while it runs the front-end build or dev server.
export default defineConfig(({ mode }) => {
  const { TAURI_ENV_PLATFORM } = loadEnv(mode, '.', 'TAURI_');

  return {
    base: TAURI_ENV_PLATFORM ? '/' : '/pdf-workbench/react/',
    plugins: [react()],
    clearScreen: false,
    server: {
      port: 1420,
      strictPort: true,
      watch: {
        ignored: ['**/src-tauri/**']
      }
    },
    build: {
      target: 'esnext',
      sourcemap: false,
      rolldownOptions: {
        output: {
          /*
           * The PDF Viewer and the Comparer share several large Syncfusion
           * packages. Each package gets its own chunk, so no chunk passes the
           * showcase limit of 5 MB and the browser can cache them separately.
           * The start screen loads none of them (see the lazy imports in App).
           */
          codeSplitting: {
            // Each package stays in its own group instead of pulling in its dependencies.
            includeDependenciesRecursively: false,
            groups: [
              { name: 'ej2-pdfviewer', test: /[\/]@syncfusion[\/]ej2-(react-)?pdfviewer[\/]/, priority: 30 },
              { name: 'ej2-pdf', test: /[\/]@syncfusion[\/]ej2-pdf[\/]/, priority: 30 },
              { name: 'ej2-pdf-data', test: /[\/]@syncfusion[\/]ej2-pdf-(data-extract|export)[\/]/, priority: 30 },
              // What the start screen needs: the base library, the buttons and the themes.
              { name: 'ej2-core', test: /[\/]@syncfusion[\/]ej2-((react-)?(base|buttons)|tailwind3(-dark)?-theme)[\/]/, priority: 20 },
              { name: 'ej2-ui', test: /[\/]@syncfusion[\/]/, priority: 10 }
            ]
          }
        }
      }
    },
    envPrefix: ['VITE_', 'TAURI_']
  };
});
