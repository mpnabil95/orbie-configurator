import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { CAMERA_LIMITS, DEFAULT_CAMERA, STAGE_PARTS } from '../../config/stageParts';

export interface StageCamera {
  yaw: number;
  pitch: number;
}

export type StageCameraRef = { current: StageCamera };

/** Deteksi preferensi pengguna: kurangi gerakan (auto-rotate nonaktif, transisi instan). */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

/**
 * State panggung 3D yang dipakai bersama oleh renderer GLB & SVG.
 * Kamera disimpan di ref (mutable) agar drag/auto-rotate tidak memicu re-render tiap frame.
 */
export function useStageController() {
  const cameraRef = useRef<StageCamera>({ ...DEFAULT_CAMERA });
  const [exploded, setExploded] = useState(false);
  const [autoRotateRequested, setAutoRotate] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  // Preferensi reduced-motion selalu menang: rotasi otomatis efektif nonaktif.
  const autoRotate = autoRotateRequested && !reducedMotion;

  const nudgeCamera = useCallback((deltaYaw: number, deltaPitch: number) => {
    const camera = cameraRef.current;
    camera.yaw += deltaYaw;
    camera.pitch = Math.min(
      CAMERA_LIMITS.pitchMax,
      Math.max(CAMERA_LIMITS.pitchMin, camera.pitch + deltaPitch),
    );
  }, []);

  const spinCamera = useCallback((deltaYaw: number) => {
    cameraRef.current.yaw += deltaYaw;
  }, []);

  const rotateBy = useCallback((radians: number) => {
    cameraRef.current.yaw += radians;
  }, []);

  const resetCamera = useCallback(() => {
    cameraRef.current.yaw = DEFAULT_CAMERA.yaw;
    cameraRef.current.pitch = DEFAULT_CAMERA.pitch;
  }, []);

  return useMemo(
    () => ({
      parts: STAGE_PARTS,
      cameraRef,
      exploded,
      setExploded,
      autoRotate,
      setAutoRotate,
      reducedMotion,
      nudgeCamera,
      spinCamera,
      rotateBy,
      resetCamera,
    }),
    [
      cameraRef,
      exploded,
      autoRotate,
      reducedMotion,
      nudgeCamera,
      spinCamera,
      rotateBy,
      resetCamera,
    ],
  );
}

export type StageKeyDownHandler = (event: KeyboardEvent<HTMLDivElement>) => void;
