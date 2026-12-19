export type WeatherMode = 'auto' | 'clear' | 'rain' | 'storm';
export type ActiveWeatherKind = 'clear' | 'light_rain' | 'thunderstorm';
export type TimeCycleMode = 'auto' | 'night' | 'dusk' | 'dawn' | 'day';

export interface AtmosphereSnapshot {
  timeOfDay: number; // 0..1 (0 = midnight, 0.25 = dawn, 0.5 = noon, 0.75 = dusk)
  clockLabel: string; // e.g. "21:45"
  daylightFactor: number; // 0 (deep night) .. 1 (bright day)
  twilightFactor: number; // 0..1 peak at dawn & dusk
  starVisibility: number; // 0..1
  sunElevation: number; // -1..1
  lightDir: [number, number, number]; // unit vector pointing FROM scene TOWARD primary sky body (sun or moon)
  skyTopRgb: [number, number, number];
  skyHorizonRgb: [number, number, number];
  fogRgb: [number, number, number];
  keyLightRgb: [number, number, number];
  keyLightIntensity: number;
  hemiSkyRgb: [number, number, number];
  hemiGroundRgb: [number, number, number];
  hemiIntensity: number;
  lanternFactor: number; // 0.25 in day .. 1.15 at night
  weather: ActiveWeatherKind;
  rainIntensity: number; // 0..1
  windStrength: number; // 0.55..2.4
  fogDensityMultiplier: number; // 0.85..1.65
  lightningFlash: number; // 0..1
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
): [number, number, number] {
  const k = clamp01(t);
  return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
}

export function formatClockFromTimeOfDay(timeOfDay: number): string {
  const norm = ((timeOfDay % 1) + 1) % 1;
  const totalMinutes = Math.floor(norm * 24 * 60);
  const hours = Math.floor(totalMinutes / 60) % 24;
  const mins = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function resolveWeatherState(
  weatherMode: WeatherMode,
  elapsedSec: number,
): { weather: ActiveWeatherKind; rainIntensity: number; windStrength: number; lightningFlash: number } {
  if (weatherMode === 'clear') {
    const gust = 0.68 + Math.sin(elapsedSec * 0.45) * 0.14;
    return { weather: 'clear', rainIntensity: 0, windStrength: gust, lightningFlash: 0 };
  }

  if (weatherMode === 'rain') {
    const gust = 1.25 + Math.sin(elapsedSec * 0.8) * 0.25;
    return { weather: 'light_rain', rainIntensity: 0.62, windStrength: gust, lightningFlash: 0 };
  }

  if (weatherMode === 'storm') {
    const lightningFlash = computeLightningPulse(elapsedSec);
    const gust = 1.85 + Math.sin(elapsedSec * 1.35) * 0.4 + lightningFlash * 0.35;
    return {
      weather: 'thunderstorm',
      rainIntensity: 1.0,
      windStrength: gust,
      lightningFlash,
    };
  }

  // Auto tropical monsoon weather cycle (approx 160s loop: calm -> drizzle -> thunderstorm -> clearing)
  const phase = ((elapsedSec % 160) + 160) % 160;
  let weather: ActiveWeatherKind = 'clear';
  let rainIntensity = 0;

  if (phase >= 42 && phase < 76) {
    weather = 'light_rain';
    const rampIn = clamp01((phase - 42) / 8);
    rainIntensity = rampIn * 0.58;
  } else if (phase >= 76 && phase < 126) {
    weather = 'thunderstorm';
    const rampUp = clamp01((phase - 76) / 6);
    const rampDown = phase > 116 ? clamp01((126 - phase) / 10) : 1;
    rainIntensity = (0.58 + 0.42 * rampUp) * rampDown;
  } else if (phase >= 126 && phase < 142) {
    weather = 'light_rain';
    rainIntensity = (1 - clamp01((phase - 126) / 16)) * 0.45;
  }

  const lightningFlash = weather === 'thunderstorm' ? computeLightningPulse(elapsedSec) : 0;
  const baseWind = 0.7 + rainIntensity * 1.25;
  const windStrength = baseWind + Math.sin(elapsedSec * (0.55 + rainIntensity * 0.9)) * (0.18 + rainIntensity * 0.28);

  return { weather, rainIntensity, windStrength, lightningFlash };
}

/**
 * Deterministic double-pulse lightning burst every ~11-17 seconds during thunderstorms.
 */
export function computeLightningPulse(elapsedSec: number): number {
  const period = 13.7;
  const local = ((elapsedSec % period) + period) % period;
  if (local > 0.72) return 0;
  // Sharp main flash followed by secondary flicker
  const p1 = Math.exp(-Math.pow((local - 0.08) / 0.055, 2));
  const p2 = 0.72 * Math.exp(-Math.pow((local - 0.31) / 0.07, 2));
  return clamp01(Math.max(p1, p2));
}

// Start around haunting late evening (21:15) so first impressions preserve horror mood while cycling naturally
const DEFAULT_START_TOD = 21.25 / 24;
const FULL_CYCLE_SECONDS = 240; // 4 minutes per full 24-hour cycle

export function computeAtmosphereSnapshot(
  elapsedSec: number,
  timeMode: TimeCycleMode,
  weatherMode: WeatherMode,
): AtmosphereSnapshot {
  let timeOfDay: number;
  if (timeMode === 'night') timeOfDay = 23.0 / 24;
  else if (timeMode === 'dawn') timeOfDay = 6.1 / 24;
  else if (timeMode === 'day') timeOfDay = 13.5 / 24;
  else if (timeMode === 'dusk') timeOfDay = 18.15 / 24;
  else timeOfDay = (DEFAULT_START_TOD + elapsedSec / FULL_CYCLE_SECONDS) % 1;

  // Solar angle: 0 at midnight, +PI/2 at 06:00, +PI at 12:00... shift so 0.5 = noon (+1), 0.0 = midnight (-1)
  const sunAngle = (timeOfDay - 0.25) * Math.PI * 2;
  const sunElevation = Math.sin(sunAngle); // -1 at midnight, +1 at noon
  const daylightFactor = clamp01((sunElevation + 0.14) / 0.52);
  const twilightFactor = Math.exp(-Math.pow((sunElevation - 0.04) / 0.19, 2));
  const starVisibility = clamp01(1 - daylightFactor * 1.45) * (1 - twilightFactor * 0.45);

  // Orbit vector for sun (day) or moon (night)
  const isDayBody = sunElevation >= -0.05;
  const activeAngle = isDayBody ? sunAngle : sunAngle + Math.PI;
  const rawY = Math.max(0.24, Math.sin(activeAngle));
  const rawX = Math.cos(activeAngle) * 0.85;
  const rawZ = -0.52;
  const len = Math.hypot(rawX, rawY, rawZ) || 1;
  const lightDir: [number, number, number] = [rawX / len, rawY / len, rawZ / len];

  // Palette anchors (normalized sRGB-friendly linear-approx 0..1 RGB)
  const nightSkyTop: [number, number, number] = [0.016, 0.027, 0.055];
  const nightSkyHorizon: [number, number, number] = [0.051, 0.082, 0.133];
  const twilightSkyTop: [number, number, number] = [0.11, 0.10, 0.22];
  const twilightSkyHorizon: [number, number, number] = [0.46, 0.25, 0.19];
  const daySkyTop: [number, number, number] = [0.18, 0.34, 0.56];
  const daySkyHorizon: [number, number, number] = [0.54, 0.66, 0.74];

  let skyTopRgb = lerpRgb(nightSkyTop, daySkyTop, daylightFactor);
  let skyHorizonRgb = lerpRgb(nightSkyHorizon, daySkyHorizon, daylightFactor);
  skyTopRgb = lerpRgb(skyTopRgb, twilightSkyTop, twilightFactor * 0.72);
  skyHorizonRgb = lerpRgb(skyHorizonRgb, twilightSkyHorizon, twilightFactor * 0.82);

  const weatherState = resolveWeatherState(weatherMode, elapsedSec);

  // Storm/rain clouds overcast sky & tint fog slate-charcoal
  const overcast = weatherState.rainIntensity * 0.68;
  const stormSky: [number, number, number] = [0.06 + daylightFactor * 0.14, 0.08 + daylightFactor * 0.16, 0.11 + daylightFactor * 0.18];
  skyTopRgb = lerpRgb(skyTopRgb, stormSky, overcast);
  skyHorizonRgb = lerpRgb(skyHorizonRgb, stormSky, overcast * 0.85);

  if (weatherState.lightningFlash > 0.01) {
    const flashColor: [number, number, number] = [0.76, 0.84, 1.0];
    skyTopRgb = lerpRgb(skyTopRgb, flashColor, weatherState.lightningFlash * 0.55);
    skyHorizonRgb = lerpRgb(skyHorizonRgb, flashColor, weatherState.lightningFlash * 0.42);
  }

  const fogRgb: [number, number, number] = [
    skyHorizonRgb[0] * 0.92,
    skyHorizonRgb[1] * 0.94,
    skyHorizonRgb[2] * 0.96,
  ];

  // Key directional light (cool moonlight -> warm dawn/dusk -> pale tropical sun)
  const moonRgb: [number, number, number] = [0.61, 0.73, 0.91];
  const twilightRgb: [number, number, number] = [0.96, 0.62, 0.36];
  const sunRgb: [number, number, number] = [1.0, 0.95, 0.85];
  let keyLightRgb = lerpRgb(moonRgb, sunRgb, daylightFactor);
  keyLightRgb = lerpRgb(keyLightRgb, twilightRgb, twilightFactor * 0.85);

  const stormDim = 1 - weatherState.rainIntensity * 0.42;
  const baseKeyIntensity = lerp(1.92, 2.75, daylightFactor) * stormDim;
  const keyLightIntensity = baseKeyIntensity + weatherState.lightningFlash * 3.8;

  const hemiNightSky: [number, number, number] = [0.30, 0.40, 0.58];
  const hemiDaySky: [number, number, number] = [0.58, 0.72, 0.88];
  let hemiSkyRgb = lerpRgb(hemiNightSky, hemiDaySky, daylightFactor);
  hemiSkyRgb = lerpRgb(hemiSkyRgb, [0.42, 0.46, 0.54], overcast * 0.6);

  const hemiGroundRgb = lerpRgb([0.12, 0.09, 0.07], [0.24, 0.22, 0.16], daylightFactor);
  const hemiIntensity = lerp(1.15, 1.55, daylightFactor) * (1 - weatherState.rainIntensity * 0.22) + weatherState.lightningFlash * 0.9;

  // Lanterns burn brightest at night/dusk and during heavy overcast storms
  const lanternFactor = clamp01(1.1 - daylightFactor * 0.75 + weatherState.rainIntensity * 0.28);

  // Fog thickens during dusk mist, dawn valley haze, and rain/thunderstorms
  const fogDensityMultiplier =
    0.88 +
    (1 - daylightFactor) * 0.14 +
    twilightFactor * 0.15 +
    weatherState.rainIntensity * 0.48;

  return {
    timeOfDay,
    clockLabel: formatClockFromTimeOfDay(timeOfDay),
    daylightFactor,
    twilightFactor,
    starVisibility,
    sunElevation,
    lightDir,
    skyTopRgb,
    skyHorizonRgb,
    fogRgb,
    keyLightRgb,
    keyLightIntensity,
    hemiSkyRgb,
    hemiGroundRgb,
    hemiIntensity,
    lanternFactor,
    weather: weatherState.weather,
    rainIntensity: weatherState.rainIntensity,
    windStrength: weatherState.windStrength,
    fogDensityMultiplier,
    lightningFlash: weatherState.lightningFlash,
  };
}
