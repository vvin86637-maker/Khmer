export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface AndroidViewportConfig {
  preferredOrientation: 'landscape';
  touchDeviceDetected: boolean;
  recommendedQuality: GraphicsQuality;
  maxPixelRatio: number;
  enableShadows: boolean;
  shadowMapSize: number;
  shadowDistance: number;
  drawDistanceMultiplier: number;
}

export function normalizeGraphicsQuality(raw: unknown, fallback: GraphicsQuality): GraphicsQuality {
  if (raw === 'low' || raw === 'mobile') return 'low';
  if (raw === 'medium' || raw === 'balanced') return 'medium';
  if (raw === 'high') return 'high';
  return fallback;
}

export function detectTouchEnvironment(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia?.('(pointer: coarse)').matches === true
  );
}

export function getAndroidViewportConfig(quality: GraphicsQuality): AndroidViewportConfig {
  const touchDeviceDetected = detectTouchEnvironment();

  if (quality === 'low') {
    return {
      preferredOrientation: 'landscape',
      touchDeviceDetected,
      recommendedQuality: 'low',
      maxPixelRatio: 1.0,
      enableShadows: false,
      shadowMapSize: 512,
      shadowDistance: 28,
      drawDistanceMultiplier: 0.72,
    };
  }

  if (quality === 'medium') {
    return {
      preferredOrientation: 'landscape',
      touchDeviceDetected,
      recommendedQuality: touchDeviceDetected ? 'low' : 'medium',
      maxPixelRatio: 1.4,
      enableShadows: true,
      shadowMapSize: 1024,
      shadowDistance: 46,
      drawDistanceMultiplier: 1.0,
    };
  }

  return {
    preferredOrientation: 'landscape',
    touchDeviceDetected,
    recommendedQuality: touchDeviceDetected ? 'low' : 'medium',
    maxPixelRatio: 2.0,
    enableShadows: true,
    shadowMapSize: 2048,
    shadowDistance: 68,
    drawDistanceMultiplier: 1.35,
  };
}

export async function requestMobileFullscreenAndLandscape(): Promise<void> {
  if (typeof document === 'undefined') return;
  try {
    const docEl = document.documentElement;
    if (!document.fullscreenElement && docEl.requestFullscreen) {
      await docEl.requestFullscreen();
    }
  } catch {
    // Fullscreen can only be entered inside direct user gestures; ignore silently if blocked.
  }

  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (orientation: 'landscape') => Promise<void>;
    };
    if (orientation?.lock) {
      await orientation.lock('landscape');
    }
  } catch {
    // Desktop browsers and non-installed mobile tabs reject orientation.lock(); safe fallback.
  }
}

export async function exitFullscreenSafe(): Promise<void> {
  if (typeof document === 'undefined') return;
  try {
    if (document.fullscreenElement && document.exitFullscreen) {
      await document.exitFullscreen();
    }
  } catch {
    // Ignore errors when exiting fullscreen.
  }
}
