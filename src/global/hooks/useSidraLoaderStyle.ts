import { useEffect, useState } from "react";
import {
  getStoredLoaderStyle,
  subscribeLoaderStyle,
  type SidraLoaderStyle,
} from "@/global/utils/sidraLottieRuntime";

/** Subscribes reactively to persisted Scope A loader style (`lottie` vs `progression`). */
export function useSidraLoaderStyle(overrideMode?: SidraLoaderStyle): SidraLoaderStyle {
  const [storedMode, setStoredMode] = useState<SidraLoaderStyle>(() => getStoredLoaderStyle());

  useEffect(() => subscribeLoaderStyle(setStoredMode), []);

  return overrideMode ?? storedMode;
}
