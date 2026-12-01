/**
 * AutoSaveIndicator - Shows when data is being saved to the vault
 */

import { useState, useEffect } from 'react';
import { CloudOff, Check, Loader2 } from 'lucide-react';
import { cn } from "@/global/utils";

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

interface AutoSaveIndicatorProps {
  status: SaveStatus;
  lastSaved?: Date | null;
  className?: string;
}

export function AutoSaveIndicator({ 
  status, 
  lastSaved,
  className 
}: AutoSaveIndicatorProps) {
  const [showSaved, setShowSaved] = useState(false);

  // Tampilkan "Tersimpan" sebentar lalu bersihkan saat beralih ke saving/error
  useEffect(() => {
    if (status === 'saved') {
      setShowSaved(true);
      const timer = setTimeout(() => {
        setShowSaved(false);
      }, 2000);
      return () => clearTimeout(timer);
    }
    if (status === 'saving' || status === 'error') {
      setShowSaved(false);
    }
  }, [status]);

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  };

  const isSavedVisible = (status === 'saved' || showSaved) && status !== 'saving' && status !== 'error';

  if (status === 'idle' && !isSavedVisible) {
    return null;
  }

  return (
    <div 
      className={cn(
        "flex items-center gap-1.5 px-2 py-1 rounded-full text-xs transition-all duration-300",
        status === 'saving' && "bg-primary/10 text-primary",
        isSavedVisible && "bg-success/10 text-success",
        status === 'error' && "bg-destructive/10 text-destructive",
        className
      )}
    >
      {status === 'saving' && (
        <>
          <Loader2 className="w-3 h-3 animate-spin" />
          <span>Menyimpan...</span>
        </>
      )}
      
      {isSavedVisible && (
        <>
          <Check className="w-3 h-3" />
          <span>Tersimpan</span>
          {lastSaved && (
            <span className="text-muted-foreground ml-1">
              {formatTime(lastSaved)}
            </span>
          )}
        </>
      )}
      
      {status === 'error' && (
        <>
          <CloudOff className="w-3 h-3" />
          <span>Gagal menyimpan</span>
        </>
      )}
    </div>
  );
}