import { useRef, useState } from 'react';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Music,
  Film,
  BookmarkPlus,
} from 'lucide-react';
import { Button } from '@/global/ui/button';
import { Input } from '@/global/ui/input';
import { useTranslation } from '@/global/i18n';
import {
  formatSecondsClock,
  type DeepAnchorSpec,
} from '@/domains/vault/shared/utils/mediaDeepAnchors';

export interface LazyAudioVideoViewerProps {
  kind: 'audio' | 'video';
  nodeName: string;
  dataUrl: string;
  mimeType?: string;
  onCaptureAnchor?: (spec: DeepAnchorSpec, excerpt?: string) => void;
}

export default function LazyAudioVideoViewer({
  kind,
  nodeName,
  dataUrl,
  mimeType,
  onCaptureAnchor,
}: LazyAudioVideoViewerProps) {
  const { t } = useTranslation();
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [noteExcerpt, setNoteExcerpt] = useState('');
  const mediaRef = useRef<HTMLMediaElement | null>(null);

  const togglePlay = () => {
    const el = mediaRef.current;
    if (!el) return;
    if (isPlaying) el.pause();
    else void el.play();
    setIsPlaying(!isPlaying);
  };

  const toggleMute = () => {
    const el = mediaRef.current;
    if (!el) return;
    el.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  const handleSeek = (nextSec: number) => {
    const el = mediaRef.current;
    if (el) el.currentTime = nextSec;
    setCurrentTime(nextSec);
  };

  const handleCapture = () => {
    onCaptureAnchor?.({ kind, startSec: currentTime }, noteExcerpt);
    setNoteExcerpt('');
  };

  const HeaderIcon = kind === 'audio' ? Music : Film;

  return (
    <div
      className="bg-muted/30 rounded-lg p-4 border border-border space-y-3"
      data-testid={`lazy-${kind}-viewer`}
    >
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
          <HeaderIcon className="w-5 h-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-medium text-sm truncate">{nodeName}</h3>
          <p className="text-xs text-muted-foreground">
            {t('media.av.currentTimeLabel')}: {formatSecondsClock(currentTime)}
            {duration > 0 ? ` / ${formatSecondsClock(duration)}` : ''}
          </p>
        </div>
        <Button size="icon" variant="outline" onClick={togglePlay} aria-label="Play or pause">
          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
        </Button>
        <Button size="icon" variant="ghost" onClick={toggleMute} aria-label="Toggle mute">
          {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </Button>
      </div>

      {kind === 'audio' ? (
        <audio
          ref={(el) => {
            mediaRef.current = el;
          }}
          src={dataUrl}
          onTimeUpdate={() => {
            if (mediaRef.current) setCurrentTime(mediaRef.current.currentTime);
          }}
          onLoadedMetadata={() => {
            if (mediaRef.current) setDuration(mediaRef.current.duration);
          }}
          onEnded={() => setIsPlaying(false)}
          className="hidden"
        />
      ) : (
        <div className="rounded-lg overflow-hidden bg-black">
          <video
            ref={(el) => {
              mediaRef.current = el;
            }}
            src={dataUrl}
            controls
            onTimeUpdate={() => {
              if (mediaRef.current) setCurrentTime(mediaRef.current.currentTime);
            }}
            onLoadedMetadata={() => {
              if (mediaRef.current) setDuration(mediaRef.current.duration);
            }}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => setIsPlaying(false)}
            className="w-full max-h-[420px]"
          >
            {mimeType && <source src={dataUrl} type={mimeType} />}
          </video>
        </div>
      )}

      <div className="space-y-1">
        <input
          type="range"
          min={0}
          max={duration || 100}
          step={0.5}
          value={currentTime}
          aria-label={t('media.av.currentTimeLabel')}
          onChange={(e) => handleSeek(Number.parseFloat(e.target.value) || 0)}
          className="w-full accent-primary cursor-pointer"
        />
      </div>

      {onCaptureAnchor && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Input
            type="text"
            value={noteExcerpt}
            onChange={(e) => setNoteExcerpt(e.target.value)}
            placeholder={t('media.anchorNotePlaceholder')}
            className="flex-1 min-w-[180px] h-8 text-xs"
          />
          <Button
            type="button"
            size="sm"
            data-testid={`capture-${kind}-anchor-btn`}
            onClick={handleCapture}
          >
            <BookmarkPlus className="w-3.5 h-3.5 mr-1.5" />
            {t('media.av.captureTimestamp')} (#t={Math.round(currentTime * 10) / 10})
          </Button>
        </div>
      )}
    </div>
  );
}
