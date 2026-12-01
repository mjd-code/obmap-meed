/**
 * ColorPicker - High-fidelity color selection with HEX/RGBA/HSL support
 */

import { useState, useEffect, useRef } from 'react';
import { Label } from "@/global/ui/label";
import { Input } from "@/global/ui/input";
import { Button } from "@/global/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/global/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/global/ui/tabs";
import { Slider } from "@/global/ui/slider";
import { cn } from "@/global/utils";

interface ColorPickerProps {
  label: string;
  value: string;
  onChange: (color: string) => void;
  className?: string;
}

// Preset colors using design system
const PRESET_COLORS = [
  { value: 'hsl(var(--primary))', label: 'Primary', bgClass: 'bg-primary' },
  { value: 'hsl(var(--accent))', label: 'Accent', bgClass: 'bg-accent' },
  { value: 'hsl(var(--secondary))', label: 'Secondary', bgClass: 'bg-secondary' },
  { value: 'hsl(var(--muted-foreground))', label: 'Muted', bgClass: 'bg-muted-foreground' },
  { value: 'hsl(var(--destructive))', label: 'Red', bgClass: 'bg-destructive' },
  { value: 'hsl(142, 76%, 36%)', label: 'Green', bgClass: 'bg-green-600' },
  { value: 'hsl(200, 98%, 39%)', label: 'Blue', bgClass: 'bg-blue-600' },
  { value: 'hsl(38, 92%, 50%)', label: 'Orange', bgClass: 'bg-orange-500' },
  { value: 'hsl(48, 100%, 60%)', label: 'Yellow', bgClass: 'bg-yellow-400' },
  { value: 'hsl(280, 75%, 55%)', label: 'Purple', bgClass: 'bg-purple-500' },
  { value: 'hsl(340, 82%, 52%)', label: 'Pink', bgClass: 'bg-pink-500' },
  { value: 'hsl(180, 70%, 45%)', label: 'Cyan', bgClass: 'bg-cyan-500' },
];

// Convert hex to HSL string
function hexToHsl(hex: string): string {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return hex;

  const r = parseInt(result[1], 16) / 255;
  const g = parseInt(result[2], 16) / 255;
  const b = parseInt(result[3], 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }

  return `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
}

// Parse HSL string (comma or space separated) to components
function parseHsl(hsl: string): { h: number; s: number; l: number } | null {
  const match = hsl.match(/hsl\(\s*(\d+(?:\.\d+)?)\s*[,\s]\s*(\d+(?:\.\d+)?)%?\s*[,\s]\s*(\d+(?:\.\d+)?)%?\s*\)/i);
  if (!match) return null;
  return {
    h: Math.round(parseFloat(match[1])),
    s: Math.round(parseFloat(match[2])),
    l: Math.round(parseFloat(match[3])),
  };
}

// Convert HSL string to #RRGGBB hex string
function hslToHex(color: string): string | null {
  if (/^#[0-9A-Fa-f]{6}$/.test(color.trim())) return color.trim().toUpperCase();
  const parsed = parseHsl(color);
  if (!parsed) return null;
  const h = parsed.h / 360;
  const s = parsed.s / 100;
  const l = parsed.l / 100;
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  let r: number, g: number, b: number;
  if (s === 0) {
    r = g = b = l;
  } else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }
  const toHex = (x: number) => Math.round(x * 255).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function ColorPicker({ label, value, onChange, className }: ColorPickerProps) {
  const [inputValue, setInputValue] = useState(value);
  const [hexInput, setHexInput] = useState(() => hslToHex(value) ?? '');
  const [hslValues, setHslValues] = useState({ h: 270, s: 70, l: 65 });
  const skipHexSyncRef = useRef(false);

  // Sync input with value prop
  useEffect(() => {
    setInputValue(value);
    const parsed = parseHsl(value);
    if (parsed) {
      setHslValues(parsed);
    }
    if (skipHexSyncRef.current) {
      skipHexSyncRef.current = false;
    } else {
      const convertedHex = hslToHex(value);
      if (convertedHex !== null) setHexInput(convertedHex);
    }
  }, [value]);

  const handleHexInput = (raw: string) => {
    setHexInput(raw);
    const trimmed = raw.trim();
    const withHash = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
    if (/^#[0-9A-Fa-f]{6}$/.test(withHash)) {
      const hsl = hexToHsl(withHash);
      skipHexSyncRef.current = true;
      setInputValue(hsl);
      onChange(hsl);
    }
  };

  const handleHslChange = (key: 'h' | 's' | 'l', val: number) => {
    const newHsl = { ...hslValues, [key]: val };
    setHslValues(newHsl);
    const hslString = `hsl(${newHsl.h}, ${newHsl.s}%, ${newHsl.l}%)`;
    setInputValue(hslString);
    onChange(hslString);
  };

  const handleRawInput = (val: string) => {
    setInputValue(val);
    onChange(val);
  };

  return (
    <div className={cn('space-y-2', className)}>
      <Label className="text-sm">{label}</Label>
      <div className="flex gap-2 items-center">
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className="w-10 h-9 p-0 border-2"
              style={{ backgroundColor: value }}
            >
              <span className="sr-only">Pick color</span>
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-72 p-3" align="start">
            <Tabs defaultValue="presets" className="w-full">
              <TabsList className="w-full grid grid-cols-3 h-8">
                <TabsTrigger value="presets" className="text-xs">Presets</TabsTrigger>
                <TabsTrigger value="hsl" className="text-xs">HSL</TabsTrigger>
                <TabsTrigger value="hex" className="text-xs">HEX</TabsTrigger>
              </TabsList>

              {/* Presets Tab */}
              <TabsContent value="presets" className="mt-3">
                <div className="grid grid-cols-6 gap-2">
                  {PRESET_COLORS.map((preset) => (
                    <button
                      key={preset.value}
                      onClick={() => {
                        setInputValue(preset.value);
                        onChange(preset.value);
                      }}
                      className={cn(
                        'w-8 h-8 rounded-md border-2 transition-all hover:scale-110',
                        preset.bgClass,
                        value === preset.value ? 'border-foreground ring-2 ring-ring' : 'border-transparent'
                      )}
                      title={preset.label}
                    />
                  ))}
                </div>
              </TabsContent>

              {/* HSL Tab */}
              <TabsContent value="hsl" className="mt-3 space-y-4">
                {/* Preview */}
                <div
                  className="w-full h-12 rounded-md border border-border"
                  style={{ backgroundColor: `hsl(${hslValues.h}, ${hslValues.s}%, ${hslValues.l}%)` }}
                />

                {/* Hue */}
                <div className="space-y-2">
                  <div className="flex justify-between text-xs">
                    <span>Hue</span>
                    <span className="font-mono">{hslValues.h}°</span>
                  </div>
                  <div
                    className="h-3 rounded-md"
                    style={{
                      background: 'linear-gradient(to right, hsl(0, 100%, 50%), hsl(60, 100%, 50%), hsl(120, 100%, 50%), hsl(180, 100%, 50%), hsl(240, 100%, 50%), hsl(300, 100%, 50%), hsl(360, 100%, 50%))',
                    }}
                  />
                  <Slider
                    value={[hslValues.h]}
                    onValueChange={([v]) => handleHslChange('h', v)}
                    min={0}
                    max={360}
                    step={1}
                    className="mt-1"
                  />
                </div>

                {/* Saturation */}
                <div className="space-y-2">
                  <div className="flex justify-between text-xs">
                    <span>Saturation</span>
                    <span className="font-mono">{hslValues.s}%</span>
                  </div>
                  <Slider
                    value={[hslValues.s]}
                    onValueChange={([v]) => handleHslChange('s', v)}
                    min={0}
                    max={100}
                    step={1}
                  />
                </div>

                {/* Lightness */}
                <div className="space-y-2">
                  <div className="flex justify-between text-xs">
                    <span>Lightness</span>
                    <span className="font-mono">{hslValues.l}%</span>
                  </div>
                  <Slider
                    value={[hslValues.l]}
                    onValueChange={([v]) => handleHslChange('l', v)}
                    min={0}
                    max={100}
                    step={1}
                  />
                </div>
              </TabsContent>

              {/* HEX Tab */}
              <TabsContent value="hex" className="mt-3 space-y-3">
                <div
                  className="w-full h-12 rounded-md border border-border"
                  style={{ backgroundColor: /^#?[0-9A-Fa-f]{6}$/.test(hexInput.trim()) ? (hexInput.trim().startsWith('#') ? hexInput.trim() : `#${hexInput.trim()}`) : inputValue }}
                />
                <Input
                  type="text"
                  value={hexInput}
                  onChange={(e) => handleHexInput(e.target.value)}
                  placeholder="#FF00FF"
                  className="font-mono text-sm"
                />
                <p className="text-xs text-muted-foreground">
                  Enter 6-digit hex code (e.g., #A855F7)
                </p>
              </TabsContent>
            </Tabs>
          </PopoverContent>
        </Popover>

        <Input
          value={inputValue}
          onChange={(e) => handleRawInput(e.target.value)}
          className="flex-1 h-9 font-mono text-xs"
          placeholder="hsl(270, 70%, 65%)"
        />
      </div>
    </div>
  );
}
