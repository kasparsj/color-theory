import { fromHsb, toHsb, wrapDegrees } from './color.js';
import type { RGB } from './color.js';
import { wheelSamples } from './wheel-samples.js';

export type Rule = 'Analogous' | 'Complementary' | 'Triad';

const wheelStep = 15;

function rotateHue(hue: number, degrees: number): number {
  const wrappedHue = wrapDegrees(hue);
  let segment = 0;
  while (wrappedHue >= wheelSamples[segment + 1]!) {
    segment++;
  }

  const start = wheelSamples[segment]!;
  const end = wheelSamples[segment + 1]!;
  const position = wheelStep * (segment + (wrappedHue - start) / (end - start));
  const rotated = wrapDegrees(position + degrees) / wheelStep;
  const rotatedSegment = Math.floor(rotated);
  const rotatedStart = wheelSamples[rotatedSegment]!;
  const rotatedEnd = wheelSamples[rotatedSegment + 1]!;
  return rotatedStart + (rotated - rotatedSegment) * (rotatedEnd - rotatedStart);
}

function analogous(base: RGB): RGB[] {
  const [hue, saturation, brightness] = toHsb(base);
  const tones = [[10, 2.2], [20, 1], [-10, -0.5], [-20, 1]] as const;
  return tones.map(([degrees, tone]) => fromHsb(
    rotateHue(hue, degrees),
    saturation - 0.05,
    Math.max(brightness - 0.25 * tone, 0.44 - 0.10 * tone),
  ));
}

function contrastingBrightness(brightness: number, threshold: number): number {
  return Math.fround(brightness) > Math.fround(threshold)
    ? 0.1 + 0.25 * brightness
    : 1 - 0.25 * brightness;
}

function supportingColor(color: RGB, saturationScale: number): RGB {
  const [hue, saturation, brightness] = toHsb(color);
  const brighter = fromHsb(hue, saturation, brightness + 0.3);
  const [supportHue, , supportBrightness] = toHsb(brighter);
  return fromHsb(supportHue, 0.1 + saturationScale * saturation, supportBrightness);
}

function complementary(base: RGB): RGB[] {
  const [hue, saturation, brightness] = toHsb(base);
  const oppositeHue = rotateHue(hue, 180);
  const opposite = fromHsb(oppositeHue, saturation, brightness);
  return [
    [...base],
    fromHsb(hue, saturation, contrastingBrightness(brightness, 0.4)),
    supportingColor(base, 0.3),
    fromHsb(oppositeHue, saturation, contrastingBrightness(brightness, 0.3)),
    opposite,
    supportingColor(opposite, 0.25),
  ];
}

function triad(base: RGB): RGB[] {
  const [hue, saturation, brightness] = toHsb(base);
  return [
    [...base],
    fromHsb(rotateHue(hue, 90), saturation, brightness + 0.1),
    fromHsb(rotateHue(hue, -90), saturation, brightness + 0.1),
  ];
}

export function palette(base: RGB, rule: Rule): RGB[] {
  switch (rule) {
    case 'Analogous': return analogous(base);
    case 'Complementary': return complementary(base);
    case 'Triad': return triad(base);
    default: throw new RangeError(`Unknown palette rule: ${rule}`);
  }
}
