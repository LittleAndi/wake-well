import { createRoot } from 'react-dom/client';
import '@fontsource-variable/schibsted-grotesk';
import './index.css';
import App from './App';

createRoot(document.getElementById('root')!).render(<App />);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  // Keeps a copy of the app, so it opens when the home lab can't be reached
  navigator.serviceWorker.register('/sw.js').catch((e) => console.error('The app can’t be kept for offline use.', e));
}

// Asks the browser not to clear the log when it needs space. It may say no, which Days then shows.
navigator.storage?.persist?.().catch(() => {});
