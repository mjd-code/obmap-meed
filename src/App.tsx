import { Toaster as Sonner } from "@/global/ui/sonner";
import { TooltipProvider } from "@/global/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ErrorBoundary } from "@/global/components/ErrorBoundary";
import { RouteChunkErrorBoundary } from "@/global/components/RouteChunkErrorBoundary";
import { lazyWithRetry } from "@/global/utils/lazyWithRetry";
import { SidraLoader } from "@/global/components/SidraLoader";
import { AuthProvider } from "@/domains/auth/components/AuthProvider";
import { ProtectedRoute } from "@/domains/auth/components/AuthProtectedRoute";
import { CommandPalette } from "@/domains/settings/components/SettingsCommandPalette";
import { Suspense, useEffect } from "react";
import { syncBrandToDocumentMeta, useBrandConfig } from "@/global/config/brand.config";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
      staleTime: 60_000,
    },
  },
});

const Landing = lazyWithRetry(() => import("@/pages/Landing"), { name: "Landing" });
const Index = lazyWithRetry(() => import("@/pages/Index"), { name: "Index" });
const Install = lazyWithRetry(() => import("@/pages/Install"), { name: "Install" });
const Auth = lazyWithRetry(() => import("@/domains/auth/components/AuthView"), { name: "Auth" });
const NotFound = lazyWithRetry(() => import("@/pages/NotFound"), { name: "NotFound" });
const PublicReader = lazyWithRetry(() => import("@/pages/PublicReader"), { name: "PublicReader" });
const Admin = lazyWithRetry(() => import("@/pages/Admin"), { name: "Admin" });
const DashboardOrchestrator = lazyWithRetry(
  () => import("@/domains/dashboard/DashboardOrchestrator"),
  { name: "ProfileHub" },
);
const SettingsPage = lazyWithRetry(() => import("@/pages/SettingsPage"), { name: "SettingsPage" });
const SidraLoaderPreview = lazyWithRetry(
  () => import("@/components/SidraLoaderPreview"),
  { name: "SidraLoaderPreview" },
);

const LoadingFallback = () => (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <SidraLoader size={96} label="Loading..." />
  </div>
);

const BrandMetaSync = () => {
  const brand = useBrandConfig();
  useEffect(() => {
    syncBrandToDocumentMeta(brand);
  }, [brand]);
  return null;
};

const App = () => (
  <ErrorBoundary>
    <BrandMetaSync />
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Sonner />
        <CommandPalette />
        <BrowserRouter>
          <AuthProvider>
            <RouteChunkErrorBoundary>
              <Suspense fallback={<LoadingFallback />}>
                <Routes>
                  {/* Public & Community routes */}
                  <Route path="/" element={<Landing />} />
                  <Route path="/auth" element={<Auth />} />
                  <Route path="/install" element={<Install />} />
                  <Route path="/explore" element={<PublicReader mode="explore" />} />
                  <Route path="/explore/topic/:topicSlug" element={<PublicReader mode="explore" />} />
                  <Route path="/admin" element={<Admin />} />
                  <Route
                    path="/settings"
                    element={
                      <ProtectedRoute allowLocalGuest>
                        <SettingsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/settings/:category"
                    element={
                      <ProtectedRoute allowLocalGuest>
                        <SettingsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/settings/:category/:section"
                    element={
                      <ProtectedRoute allowLocalGuest>
                        <SettingsPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Protected routes */}
                  <Route
                    path="/editor"
                    element={
                      <ProtectedRoute allowLocalGuest>
                        <Index />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/profile"
                    element={
                      <ProtectedRoute>
                        <DashboardOrchestrator />
                      </ProtectedRoute>
                    }
                  />

                  <Route path="/preview/loader" element={<SidraLoaderPreview />} />

                  {/* Canonical Scholar Handle & Community Reader routes (matches both /username and /@username) */}
                  <Route path="/:username/:vaultSlug/:noteSlug" element={<PublicReader />} />
                  <Route path="/:username/:vaultSlug" element={<PublicReader />} />
                  <Route path="/:username" element={<PublicReader />} />

                  {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
            </RouteChunkErrorBoundary>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
