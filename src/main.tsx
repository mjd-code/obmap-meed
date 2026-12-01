import { createRoot } from "react-dom/client";
import App from "@/App.tsx";
import "@/index.css";
import { bootstrapApp } from "@/app/bootstrap";
import { installChunkLoadRecovery } from "@/global/utils/lazyWithRetry";
import { logCacheStatus } from "@/domains/vault/shared/api/offline-storage";

installChunkLoadRecovery();

if (import.meta.env.DEV) {
  // Remove any dev service worker or stale Workbox caches left over from an earlier
  // preview/build before initial chunk fetches run.
  if ("serviceWorker" in navigator) {
    void navigator.serviceWorker.getRegistrations().then((registrations) => {
      registrations.forEach((registration) => {
        void registration.unregister();
      });
    });
  }
  if ("caches" in window) {
    void caches.keys().then((keys) => {
      keys
        .filter((key) =>
          key.startsWith("workbox-") ||
          key === "static-assets" ||
          key === "app-shell" ||
          key === "pages-cache",
        )
        .forEach((key) => {
          void caches.delete(key);
        });
    });
  }
}

bootstrapApp();

console.log("main.tsx: Starting application render...");

try {
  const rootElement = document.getElementById("root");
  console.log("main.tsx: Root element found:", !!rootElement);

  if (rootElement) {
    createRoot(rootElement).render(<App />);
    console.log("main.tsx: App rendered successfully");
  } else {
    console.error("main.tsx: Root element not found!");
  }
} catch (error) {
  console.error("main.tsx: Error during render:", error);
}

// Log cache status for debugging in development
if (import.meta.env.DEV) {
  setTimeout(() => {
    logCacheStatus();
  }, 2000);
}
