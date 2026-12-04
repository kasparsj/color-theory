import { clampUnit, fromHsb, fromHsbIntermediate, toHsb, wrapDegrees, type RGB } from './color.js'
import { wheelSamples } from './wheel-samples.js'

export type Rule = 'Analogous' | 'Complementary' | 'SplitComplementary' | 'Triad'
  | 'Tetrad' | 'Compound' | 'FlippedCompound' | 'Monochrome'

const wheelStep = 15

function rotateHue(hue: number, degrees: number): number {
  const wrappedHue = wrapDegrees(hue)
  let segment = 0
  while (wrappedHue >= wheelSamples[segment + 1]) {
    segment++
  }

  const start = wheelSamples[segment]
  const end = wheelSamples[segment + 1]
  const position = wheelStep * (segment + (wrappedHue - start) / (end - start))
  const rotated = wrapDegrees(position + degrees) / wheelStep
  const rotatedSegment = Math.floor(rotated)
  const rotatedStart = wheelSamples[rotatedSegment]
  const rotatedEnd = wheelSamples[rotatedSegment + 1]
  return rotatedStart + (rotated - rotatedSegment) * (rotatedEnd - rotatedStart)
}

function analogous(base: RGB): RGB[] {
  const [hue, saturation, brightness] = toHsb(base)
  const tones = [[10, 2.2], [20, 1], [-10, -0.5], [-20, 1]] as const
  return tones.map(([degrees, tone]) => fromHsb(
    rotateHue(hue, degrees),
    saturation - 0.05,
    Math.max(brightness - 0.25 * tone, 0.44 - 0.10 * tone),
  ))
}

function contrastingBrightness(brightness: number, threshold: number): number {
  return Math.fround(brightness) > Math.fround(threshold)
    ? 0.1 + 0.25 * brightness
    : 1 - 0.25 * brightness
}

function tone(hue: number, saturation: number, brightness: number, newSaturation: number): RGB {
  const adjusted = fromHsbIntermediate(hue, saturation, brightness)
  // The brightness change can make a nearly neutral color lose its hue.
  const [adjustedHue, , adjustedBrightness] = toHsb(adjusted)
  return fromHsb(adjustedHue, newSaturation, adjustedBrightness)
}

function supportingColor(color: RGB, saturationScale: number): RGB {
  const [hue, saturation, brightness] = toHsb(color)
  return tone(hue, saturation, brightness + 0.3, 0.1 + saturationScale * saturation)
}

function complementary(base: RGB): RGB[] {
  const [hue, saturation, brightness] = toHsb(base)
  const oppositeHue = rotateHue(hue, 180)
  return [
    [...base],
    fromHsb(hue, saturation, contrastingBrightness(brightness, 0.4)),
    supportingColor(base, 0.3),
    fromHsb(oppositeHue, saturation, contrastingBrightness(brightness, 0.3)),
    fromHsb(oppositeHue, saturation, brightness),
    supportingColor(fromHsbIntermediate(oppositeHue, saturation, brightness), 0.25),
  ]
}

function triad(base: RGB): RGB[] {
  const [hue, saturation, brightness] = toHsb(base)
  return [
    [...base],
    fromHsb(rotateHue(hue, 90), saturation, brightness + 0.1),
    fromHsb(rotateHue(hue, -90), saturation, brightness + 0.1),
  ]
}

function splitComplementary(base: RGB): RGB[] {
  const [hue, saturation, brightness] = toHsb(base)
  return [
    [...base],
    fromHsb(rotateHue(hue, 150), saturation, brightness + 0.1),
    fromHsb(rotateHue(hue, 210), saturation, brightness + 0.1),
  ]
}

function tetrad(base: RGB): RGB[] {
  const [hue, saturation, brightness] = toHsb(base)
  return [
    [...base],
    fromHsb(rotateHue(hue, 90), saturation, brightness + (brightness < 0.5 ? 0.2 : -0.2)),
    fromHsb(rotateHue(hue, 180), saturation, brightness + (brightness > 0.5 ? 0.1 : -0.1)),
    fromHsb(rotateHue(hue, 270), saturation, brightness + 0.1),
  ]
}

function transferTone(value: number, subtract: number, boundary: number, add: number): number {
  const channel = Math.fround(value)
  const reduced = Math.fround(channel - Math.fround(subtract))
  return reduced < Math.fround(boundary) ? Math.fround(channel + Math.fround(add)) : reduced
}

function compound(base: RGB, direction: 1 | -1): RGB[] {
  const [hue, saturation, brightness] = toHsb(base)
  const rotated = (angle: number) => {
    const rotatedHue = rotateHue(hue, direction * angle)
    return toHsb(fromHsbIntermediate(rotatedHue, saturation, brightness))
  }
  const [firstHue, firstSaturation, firstBrightness] = rotated(30)
  const [secondHue, secondSaturation, secondBrightness] = rotated(160)
  const [thirdHue, thirdSaturation, thirdBrightness] = rotated(150)
  const finalSaturation = transferTone(thirdSaturation, 0.1, 0.8, 0.1)
  return [
    [...base],
    fromHsb(firstHue, firstSaturation, transferTone(firstBrightness, 0.25, 0.6, 0.25)),
    tone(
      firstHue, firstSaturation, transferTone(firstBrightness, 0.4, 0.1, 0.4),
      transferTone(firstSaturation, 0.4, 0.2, 0.4),
    ),
    tone(
      secondHue, secondSaturation, Math.max(0.2, secondBrightness),
      transferTone(secondSaturation, 0.25, 0.1, 0.25),
    ),
    tone(thirdHue, thirdSaturation, transferTone(thirdBrightness, 0.3, 0.6, 0.3), finalSaturation),
    tone(thirdHue, thirdSaturation, transferTone(thirdBrightness, 0.4, 0.2, 0.4), finalSaturation),
  ]
}

function monochrome(base: RGB): RGB[] {
  const [hue, saturation, brightness] = toHsb(base)
  const shade = transferTone(brightness, 0.5, 0.2, 0.3)
  const maximum = Math.max(...base)
  const peak = clampUnit(shade) * 255
  // Scale the original channels so a nearly neutral endpoint retains its hue.
  const last: RGB = maximum === 0 ? fromHsb(0, 0, shade) : [
    Math.fround(base[0] / maximum * peak),
    Math.fround(base[1] / maximum * peak),
    Math.fround(base[2] / maximum * peak),
  ]
  return [
    [...base],
    tone(hue, saturation, shade, transferTone(saturation, 0.3, 0.1, 0.2)),
    fromHsb(hue, saturation, transferTone(brightness, 0.2, 0.2, 0.6)),
    tone(hue, saturation, Math.max(0.2, brightness + 0.2 * (1 - brightness)), transferTone(saturation, 0.3, 0.1, 0.3)),
    last,
  ]
}

export function palette(base: RGB, rule: Rule): RGB[] {
  switch (rule) {
    case 'Analogous': return analogous(base)
    case 'Complementary': return complementary(base)
    case 'SplitComplementary': return splitComplementary(base)
    case 'Triad': return triad(base)
    case 'Tetrad': return tetrad(base)
    case 'Compound': return compound(base, 1)
    case 'FlippedCompound': return compound(base, -1)
    case 'Monochrome': return monochrome(base)
    default: throw new RangeError(`Unknown palette rule: ${rule}`)
  }
}
