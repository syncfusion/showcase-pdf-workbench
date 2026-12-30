import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { registerSyncfusionLicense } from './license';
import { initTheme } from './platform';

registerSyncfusionLicense();

// Applies the saved light or dark theme.
initTheme();

const container = document.getElementById('root');

// The theme styles load first, while #app-boot in index.html is on screen; React then replaces it.
if (container) {
  import('./theme-styles').then(() => {
    createRoot(container).render(
      <StrictMode>
        <App />
      </StrictMode>
    );
  });
}
