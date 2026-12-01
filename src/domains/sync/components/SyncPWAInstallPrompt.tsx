import { usePWA } from "@/domains/sync/shared/hooks/usePWA";
import { useSyncPWAInstallPromptController } from "@/domains/sync/shared/hooks/useSyncPWAInstallPromptController";
import { Button } from "@/global/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/global/ui/card";
import { Badge } from "@/global/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/global/ui/dialog";
import {
  Download,
  X,
  Smartphone,
  Monitor,
  Wifi,
  WifiOff,
  RefreshCw,
  CheckCircle2,
  Share,
} from "lucide-react";
import { useBrandConfig } from "@/global/config/brand.config";

export interface PWAInstallPromptProps {
  variant?: "banner" | "card" | "minimal";
  showOfflineStatus?: boolean;
  onDismiss?: () => void;
}

/**
 * Pure declarative PWA install, update, offline banner, and iOS manual setup prompt.
 */
export function PWAInstallPrompt({
  variant = "banner",
  showOfflineStatus = true,
  onDismiss,
}: PWAInstallPromptProps) {
  const brand = useBrandConfig();
  const {
    canInstall,
    isInstalled,
    isOnline,
    isUpdateAvailable,
    platform,
    updateApp,
    dismissed,
    showInstructions,
    setShowInstructions,
    instructions,
    handleDismiss,
    handleInstall,
  } = useSyncPWAInstallPromptController({ onDismiss });

  if (isUpdateAvailable) {
    return (
      <div className="fixed bottom-4 right-4 left-4 sm:left-auto z-50 animate-in slide-in-from-bottom-4">
        <Card className="bg-primary/10 border-primary/20 backdrop-blur-sm">
          <CardContent className="p-4 flex items-center gap-3 sm:gap-4">
            <RefreshCw className="w-5 h-5 text-primary shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground">Pembaruan tersedia</p>
              <p className="text-xs text-muted-foreground">
                Klik Muat Ulang untuk menggunakan versi terbaru
              </p>
            </div>
            <Button size="sm" onClick={updateApp} className="shrink-0">
              Muat Ulang
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (showOfflineStatus && !isOnline) {
    return (
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-max max-w-[calc(100vw-2rem)] animate-in fade-in slide-in-from-top-2">
        <Badge
          variant="outline"
          className="bg-destructive/10 border-destructive/20 text-destructive gap-2 px-3 sm:px-4 py-1.5 sm:py-2 whitespace-normal text-center"
        >
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>Anda sedang luring — perubahan akan disinkronkan saat terhubung kembali</span>
        </Badge>
      </div>
    );
  }

  if (isInstalled || dismissed || (!canInstall && platform !== "ios")) {
    return null;
  }

  if (showInstructions) {
    return (
      <Dialog open={showInstructions} onOpenChange={setShowInstructions}>
        <DialogContent className="max-w-md border-border bg-card">
          <DialogHeader className="pr-6">
            <div className="flex items-center gap-3">
              {platform === "ios" ? (
                <Share className="w-7 h-7 text-primary shrink-0" />
              ) : (
                <Download className="w-7 h-7 text-primary shrink-0" />
              )}
              <div>
                <DialogTitle className="text-base">{instructions.title}</DialogTitle>
                <DialogDescription className="text-xs">
                  Ikuti langkah berikut untuk memasang aplikasi
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <ol className="space-y-3 py-1">
            {instructions.steps.map((step, index) => (
              <li key={index} className="flex items-start gap-3">
                <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/20 text-primary text-xs flex items-center justify-center font-medium">
                  {index + 1}
                </span>
                <span className="text-sm text-foreground pt-0.5">{step}</span>
              </li>
            ))}
          </ol>
          <Button
            variant="outline"
            className="w-full"
            onClick={() => setShowInstructions(false)}
          >
            Mengerti
          </Button>
        </DialogContent>
      </Dialog>
    );
  }

  if (variant === "banner") {
    return (
      <div className="fixed bottom-0 left-0 right-0 z-50 p-3 sm:p-4 bg-gradient-to-t from-background via-background to-transparent">
        <div className="max-w-2xl mx-auto">
          <Card className="bg-card/95 backdrop-blur-sm border-border shadow-lg">
            <CardContent className="p-3.5 sm:p-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="flex-shrink-0 w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-primary/20 flex items-center justify-center">
                    {platform === "ios" || platform === "android" ? (
                      <Smartphone className="w-5 h-5 sm:w-6 sm:h-6 text-primary" />
                    ) : (
                      <Monitor className="w-5 h-5 sm:w-6 sm:h-6 text-primary" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-foreground text-sm">Pasang {brand.name}</h3>
                    <p className="text-xs sm:text-sm text-muted-foreground">
                      Akses cepat dari layar utama dan tetap dapat digunakan tanpa internet.
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 shrink-0">
                  <Button variant="ghost" size="sm" onClick={handleDismiss}>
                    Nanti saja
                  </Button>
                  <Button size="sm" onClick={handleInstall} className="gap-2">
                    <Download className="w-4 h-4" />
                    Pasang
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (variant === "card") {
    return (
      <Card className="bg-card border-border">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
                <Download className="w-5 h-5 text-primary" />
              </div>
              <div>
                <CardTitle className="text-base">Pasang Aplikasi</CardTitle>
                <CardDescription>Tambahkan ke perangkat Anda</CardDescription>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleDismiss}
              aria-label="Tutup banner pemasangan"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <CheckCircle2 className="w-4 h-4 text-primary" />
              <span>Bekerja saat luring (offline)</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <CheckCircle2 className="w-4 h-4 text-primary" />
              <span>Akses cepat dari layar utama</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <CheckCircle2 className="w-4 h-4 text-primary" />
              <span>Pengalaman aplikasi desktop &amp; seluler</span>
            </div>
            <Button className="w-full mt-4" onClick={handleInstall}>
              <Download className="w-4 h-4 mr-2" />
              Pasang {brand.name}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Button variant="outline" size="sm" onClick={handleInstall} className="gap-2">
      <Download className="w-4 h-4" />
      Pasang
    </Button>
  );
}

/**
 * Pure declarative connectivity and installation badge.
 */
export function PWAStatusBadge() {
  const { isOnline, isInstalled } = usePWA();

  if (!isOnline) {
    return (
      <Badge
        variant="outline"
        className="gap-1.5 bg-destructive/10 border-destructive/20 text-destructive"
      >
        <WifiOff className="w-3 h-3" />
        Luring
      </Badge>
    );
  }

  if (isInstalled) {
    return (
      <Badge
        variant="outline"
        className="gap-1.5 bg-primary/10 border-primary/20 text-primary"
      >
        <Wifi className="w-3 h-3" />
        Terpasang
      </Badge>
    );
  }

  return null;
}
