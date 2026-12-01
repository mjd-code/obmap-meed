import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { AnimationItem } from "lottie-web";
import { SidraLoader } from "@/global/components/SidraLoader";
import { loadSidraLoaderData, loadSidraLottieRuntime } from "@/global/utils/sidraLottieRuntime";

const TOTAL_FRAMES = 144;
const SPEEDS = [0.5, 1, 1.5, 2] as const;
const QUICK_FRAMES = [
  { label: "Seed (f0)", frame: 0 },
  { label: "Stems (f30)", frame: 30 },
  { label: "Sprout (f65)", frame: 65 },
  { label: "Bloom (f108)", frame: 108 },
  { label: "Retract (f126)", frame: 126 },
] as const;

type SurfaceId = "light" | "dark" | "alpha";
interface SurfaceSpec { id: SurfaceId; label: string; sublabel: string; style: CSSProperties; textClass: string; chipClass: string; }

const CHECKER_STYLE: CSSProperties = {
  backgroundImage: "linear-gradient(45deg,#d7d2c7 25%,transparent 25%),linear-gradient(-45deg,#d7d2c7 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#d7d2c7 75%),linear-gradient(-45deg,transparent 75%,#d7d2c7 75%)",
  backgroundSize: "16px 16px",
  backgroundPosition: "0 0,0 8px,8px -8px,-8px 0",
  backgroundColor: "#f0ece2",
};

const SURFACES: SurfaceSpec[] = [
  { id: "light", label: "Light Cream", sublabel: "#F4EFE6", style: { backgroundColor: "#F4EFE6" }, textClass: "text-[#1B3B2B]", chipClass: "border-[#1B3B2B]/15 bg-[#1B3B2B]/5 text-[#1B3B2B]" },
  { id: "dark", label: "Dark Night", sublabel: "#121A16", style: { backgroundColor: "#121A16" }, textClass: "text-[#E6EFEA]", chipClass: "border-white/15 bg-white/5 text-[#E6EFEA]" },
  { id: "alpha", label: "Alpha Channel", sublabel: "100% Transparent", style: CHECKER_STYLE, textClass: "text-[#1B3B2B]", chipClass: "border-[#1B3B2B]/20 bg-white/75 text-[#1B3B2B]" },
];

interface SeekSignal { frame: number; seq: number; }
interface LottieSpecimenProps {
  size: number;
  isPlaying: boolean;
  speed: number;
  seekSignal: SeekSignal | null;
  onFrame?: (frame: number) => void;
  onLoaded?: (status: "loaded" | "error") => void;
  testId?: string;
}

function LottieSpecimen({ size, isPlaying, speed, seekSignal, onFrame, onLoaded, testId }: LottieSpecimenProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const animRef = useRef<AnimationItem | null>(null);
  const onFrameRef = useRef(onFrame);
  const onLoadedRef = useRef(onLoaded);
  const isPlayingRef = useRef(isPlaying);
  onFrameRef.current = onFrame;
  onLoadedRef.current = onLoaded;
  isPlayingRef.current = isPlaying;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;
    let enterHandler: ((evt: { currentTime?: number }) => void) | null = null;
    let domHandler: (() => void) | null = null;
    let failHandler: (() => void) | null = null;

    Promise.all([loadSidraLottieRuntime(), loadSidraLoaderData()])
      .then(([lottie, animationData]) => {
        if (cancelled || !containerRef.current) return;
        const anim = lottie.loadAnimation({
          container: containerRef.current,
          renderer: "svg",
          loop: true,
          autoplay: true,
          animationData,
        });
        animRef.current = anim;

        domHandler = () => { anim.setSpeed(speed); onLoadedRef.current?.("loaded"); };
        failHandler = () => onLoadedRef.current?.("error");
        enterHandler = (evt: { currentTime?: number }) => {
          if (typeof evt?.currentTime === "number") onFrameRef.current?.(Math.round(evt.currentTime));
        };

        anim.addEventListener("DOMLoaded", domHandler);
        anim.addEventListener("data_failed", failHandler);
        if (onFrameRef.current) anim.addEventListener("enterFrame", enterHandler);
      })
      .catch(() => {
        if (!cancelled) onLoadedRef.current?.("error");
      });

    return () => {
      cancelled = true;
      const anim = animRef.current;
      if (anim) {
        if (domHandler) anim.removeEventListener("DOMLoaded", domHandler);
        if (failHandler) anim.removeEventListener("data_failed", failHandler);
        if (enterHandler) anim.removeEventListener("enterFrame", enterHandler);
        anim.destroy();
        animRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { animRef.current?.setSpeed(speed); }, [speed]);
  useEffect(() => {
    const anim = animRef.current;
    if (!anim) return;
    if (isPlaying) anim.play();
    else anim.pause();
  }, [isPlaying]);
  useEffect(() => {
    const anim = animRef.current;
    if (!anim || !seekSignal) return;
    const clamped = Math.max(0, Math.min(TOTAL_FRAMES - 0.01, seekSignal.frame));
    if (isPlayingRef.current) anim.goToAndPlay(clamped, true);
    else anim.goToAndStop(clamped, true);
  }, [seekSignal]);

  return (
    <div ref={containerRef} data-testid={testId} style={{ width: size, height: size }} className="shrink-0" aria-label={`Sidra growth loader (${size}px)`} />
  );
}

function getPhaseLabel(frame: number): string {
  if (frame < 36) return "Stems Growth 0–45%";
  if (frame < 108) return "Leaves Sprouting 25–75%";
  return "Bloom Hold & Retract 75–100%";
}

export default function SidraLoaderPreview() {
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<number>(1);
  const [displayFrame, setDisplayFrame] = useState(0);
  const [detProgress, setDetProgress] = useState(65);
  const [seekSignal, setSeekSignal] = useState<SeekSignal | null>(null);
  const [inspectorSurface, setInspectorSurface] = useState<SurfaceId>("light");
  const [loadState, setLoadState] = useState<"loading" | "loaded" | "error">("loading");

  const activeSurface = useMemo(
    () => SURFACES.find((s) => s.id === inspectorSurface) ?? SURFACES[0],
    [inspectorSurface],
  );
  const phaseLabel = useMemo(() => getPhaseLabel(displayFrame), [displayFrame]);
  const progressPct = Math.round((displayFrame / TOTAL_FRAMES) * 100);

  const jumpToFrame = (frame: number) => {
    setIsPlaying(false);
    setDisplayFrame(frame);
    setSeekSignal((prev) => ({ frame, seq: (prev?.seq ?? 0) + 1 }));
  };

  return (
    <div className="min-h-screen bg-[#0D1411] text-[#EDF3EF] px-6 py-10">
      <div className="max-w-5xl mx-auto space-y-8">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#76C893]">Sidra Brand Motion · Lottie v5.9.0</p>
            <h1 className="text-2xl font-semibold tracking-tight mt-1">Sidra Organic Growth Loader Preview</h1>
            <p className="text-sm text-[#9FB3A7] mt-1">
              <code>/animations/sidra-loader.json</code> · 512×512 · 60fps · 2.4s seamless loop · Transparent alpha
            </p>
          </div>
          <span data-testid="loader-status" className="text-xs px-3 py-1 rounded-full border border-white/15 bg-white/5 text-[#76C893]">
            {loadState === "loaded" ? "Lottie Ready" : loadState === "error" ? "Load Error" : "Loading…"}
          </span>
        </header>

        <section className="rounded-2xl border border-white/10 bg-[#141E19] p-6 grid grid-cols-1 md:grid-cols-[260px_1fr] gap-8 items-center">
          <div className="flex flex-col items-center gap-3">
            <div data-testid="loader-inspector" style={activeSurface.style} className="w-[244px] h-[244px] rounded-2xl border border-white/15 flex items-center justify-center shadow-inner">
              <LottieSpecimen
                size={220}
                isPlaying={isPlaying}
                speed={speed}
                seekSignal={seekSignal}
                onFrame={(frame) => { if (isPlaying) setDisplayFrame(frame); }}
                onLoaded={setLoadState}
                testId="loader-specimen-inspector"
              />
            </div>
            <div className="flex gap-1.5">
              {SURFACES.map((surface) => (
                <button
                  key={surface.id}
                  type="button"
                  onClick={() => setInspectorSurface(surface.id)}
                  className={`px-2.5 py-1 rounded-md text-xs border transition ${
                    inspectorSurface === surface.id ? "border-[#76C893] bg-[#76C893]/15 text-[#76C893]" : "border-white/10 text-[#9FB3A7] hover:border-white/25"
                  }`}
                >
                  {surface.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-wider text-[#9FB3A7]">Active Phase</p>
                <p data-testid="loader-phase" className="text-lg font-medium text-[#76C893]">{phaseLabel}</p>
              </div>
              <div className="text-right font-mono text-sm text-[#CDE0D5]">Frame {displayFrame} / {TOTAL_FRAMES} ({progressPct}%)</div>
            </div>

            <div className="space-y-2">
              <input data-testid="loader-scrubber" type="range" min={0} max={TOTAL_FRAMES} value={displayFrame} onChange={(e) => jumpToFrame(Number(e.target.value))} aria-label="Scrub animation frame" className="w-full accent-[#76C893] cursor-pointer" />
              <div className="flex flex-wrap gap-2">
                {QUICK_FRAMES.map((preset) => (
                  <button key={preset.frame} type="button" data-testid={`jump-f${preset.frame}`} onClick={() => jumpToFrame(preset.frame)} className="px-2.5 py-1 rounded-md text-xs border border-white/10 bg-white/5 hover:border-[#76C893]/60 text-[#CDE0D5]">
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button type="button" data-testid="loader-play-toggle" onClick={() => setIsPlaying((prev) => !prev)} className="px-4 py-2 rounded-lg bg-[#438D68] hover:bg-[#377757] text-white text-sm font-medium transition">
                {isPlaying ? "Pause" : "Play"}
              </button>
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-[#9FB3A7] mr-1">Speed:</span>
                {SPEEDS.map((s) => (
                  <button key={s} type="button" onClick={() => setSpeed(s)} className={`px-2.5 py-1 rounded-md text-xs font-mono border transition ${speed === s ? "border-[#76C893] bg-[#76C893]/15 text-[#76C893]" : "border-white/10 text-[#9FB3A7] hover:border-white/25"}`}>
                    {s}x
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {SURFACES.map((surface) => (
            <div key={surface.id} data-testid={`surface-${surface.id}`} style={surface.style} className={`rounded-2xl border border-white/15 p-5 flex flex-col justify-between gap-5 ${surface.textClass}`}>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">{surface.label}</h2>
                <span className={`text-[11px] font-mono px-2 py-0.5 rounded border ${surface.chipClass}`}>{surface.sublabel}</span>
              </div>
              <div className="flex flex-col items-center gap-4 py-2">
                <div className="flex flex-col items-center gap-1.5">
                  <LottieSpecimen size={128} isPlaying={isPlaying} speed={speed} seekSignal={seekSignal} testId={`specimen-${surface.id}-128`} />
                  <span className="text-[11px] font-mono opacity-75">128px</span>
                </div>
                <div className="flex items-end justify-center gap-8">
                  {[32, 64].map((sz) => (
                    <div key={sz} className="flex flex-col items-center gap-1.5">
                      <LottieSpecimen size={sz} isPlaying={isPlaying} speed={speed} seekSignal={seekSignal} testId={`specimen-${surface.id}-${sz}`} />
                      <span className="text-[11px] font-mono opacity-75">{sz}px</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#141E19] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#EDF3EF]">Unified &lt;SidraLoader /&gt; Progress &amp; Progression Mode</h2>
              <p className="text-xs text-[#9FB3A7]">Drag progress (0–100%) to verify center-out fade-to-clarity vs classic progression mode.</p>
            </div>
            <div className="flex items-center gap-3">
              <input data-testid="determinate-progress-slider" type="range" min={0} max={100} value={detProgress} onChange={(e) => setDetProgress(Number(e.target.value))} className="w-40 accent-[#76C893] cursor-pointer" aria-label="Determinate loader progress" />
              <span className="font-mono text-xs text-[#76C893] w-10 text-right">{detProgress}%</span>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-white/10 bg-[#0D1411] p-5 flex items-center justify-center min-h-[168px]">
              <SidraLoader mode="lottie" progress={detProgress} size={108} showPercent label="Organic Growth (Default)" />
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0D1411] p-5 flex items-center justify-center min-h-[168px]">
              <SidraLoader mode="progression" progress={detProgress} size={108} showPercent label="Classic Progression" />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
