import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import AdminApp from './AdminApp.tsx';
import './index.css';

const isAdminRoute =
  typeof window !== 'undefined' &&
  window.location.pathname.replace(/\/+$/, '') === '/admin';

if (!isAdminRoute && typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      window.setInterval(() => {
        if (navigator.onLine) {
          void registration.update();
        }
      }, 60 * 60 * 1000);
    },
    onRegisterError(error) {
      if (import.meta.env.DEV) {
        console.warn('[CORIS PWA] Enregistrement Service Worker indisponible:', error);
      }
    },
  });
}

document.title = isAdminRoute
  ? 'CORIS REACTOR — Administration'
  : 'CORIS REACTOR — Connecter. Échanger. Développer.';

createRoot(document.getElementById('root')!).render(
  isAdminRoute ? <AdminApp /> : <App />
);
