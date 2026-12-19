import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAtmosphereSnapshot,
  computeLightningPulse,
  formatClockFromTimeOfDay,
  resolveWeatherState,
} from './atmosphereMath';

test('day and night cycle transitions smoothly across midnight, dawn, noon, and dusk', () => {
  const midnight = computeAtmosphereSnapshot(0, 'night', 'clear');
  const dawn = computeAtmosphereSnapshot(0, 'dawn', 'clear');
  const day = computeAtmosphereSnapshot(0, 'day', 'clear');
  const dusk = computeAtmosphereSnapshot(0, 'dusk', 'clear');

  assert.ok(midnight.daylightFactor < 0.05, 'Midnight should have near-zero daylight');
  assert.ok(midnight.starVisibility > 0.8, 'Stars should be visible at midnight');
  assert.ok(day.daylightFactor > 0.9, 'Day mode should have strong daylight');
  assert.equal(day.starVisibility, 0, 'Stars should fade out in daylight');
  assert.ok(dawn.twilightFactor > 0.5, 'Dawn should boost twilight warmth');
  assert.ok(dusk.twilightFactor > 0.5, 'Dusk should boost twilight warmth');
  assert.ok(midnight.lanternFactor > day.lanternFactor, 'Lanterns burn brighter at night than midday');
  assert.equal(formatClockFromTimeOfDay(0.5), '12:00');
  assert.equal(formatClockFromTimeOfDay(0.25), '06:00');
});

test('weather modes control rain intensity, wind gusts, fog thickening, and thunderstorm lightning', () => {
  const clear = computeAtmosphereSnapshot(10, 'night', 'clear');
  const rain = computeAtmosphereSnapshot(10, 'night', 'rain');
  const stormPeak = computeAtmosphereSnapshot(13.78, 'night', 'storm'); // near 0.08s into lightning period

  assert.equal(clear.rainIntensity, 0);
  assert.equal(clear.weather, 'clear');
  assert.ok(rain.rainIntensity > 0.5);
  assert.equal(rain.weather, 'light_rain');
  assert.equal(stormPeak.weather, 'thunderstorm');
  assert.equal(stormPeak.rainIntensity, 1);
  assert.ok(stormPeak.fogDensityMultiplier > clear.fogDensityMultiplier);
  assert.ok(stormPeak.windStrength > clear.windStrength);
  assert.ok(computeLightningPulse(13.78) > 0.7, 'Lightning pulse should spike right after period boundary');

  // Auto monsoon weather cycle visits clear, rain, and thunderstorm
  assert.equal(resolveWeatherState('auto', 10).weather, 'clear');
  assert.equal(resolveWeatherState('auto', 55).weather, 'light_rain');
  assert.equal(resolveWeatherState('auto', 95).weather, 'thunderstorm');
});
