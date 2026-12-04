import { fromHsb, toHsb, wrapDegrees, type RGB } from './color.js'
import { wheelSamples } from './wheel-samples.js'

export type Rule = 'Analogous' | 'Complementary' | 'SplitComplementary' | 'Triad'
  | 'Tetrad' | 'Compound' | 'FlippedCompound' | 'Monochrome'

const wheelStep = 15
const float = Math.fround

function scaleChannel(unit: number): number {
  return float(float(unit) * 255)
}

function rotate(color: RGB, degrees: number): RGB {
  const [storedHue, saturation, brightness] = toHsb(color)
  const hue = float(float(storedHue / 255) * 360)
  let segment = 0
  while (segment < wheelSamples.length - 2 && hue >= wheelSamples[segment + 1]) segment++

  const start = wheelSamples[segment]
  const end = wheelSamples[segment + 1]
  const distance = float(float(wheelStep * float(hue - start)) / (end - start))
  const position = float(segment * wheelStep + distance)
  // Rotate in RYB coordinates, then map back through the same measured wheel.
  const rotated = float(wrapDegrees(float(position + degrees)))
  const target = Math.min(Math.floor(rotated / wheelStep), wheelSamples.length - 2)
  const targetStart = wheelSamples[target]
  const targetSpan = wheelSamples[target + 1] - targetStart
  const offset = float(rotated - target * wheelStep)
  const targetHue = float(targetStart + float(float(targetSpan * offset) / wheelStep))
  return fromHsb(scaleChannel(float(targetHue / 360)), saturation, brightness)
}

function withBrightness(color: RGB, brightness: number): RGB {
  const [hue, saturation] = toHsb(color)
  return fromHsb(hue, saturation, brightness)
}

function withSaturation(color: RGB, saturation: number): RGB {
  const [hue, , brightness] = toHsb(color)
  return fromHsb(hue, saturation, brightness)
}

function analogous(base: RGB): RGB[] {
  const brightness = float(toHsb(base)[2] / 255)
  const tones = [[10, 2.2], [20, 1], [-10, -0.5], [-20, 1]] as const
  return tones.map(([degrees, tone]) => {
    const floor = float(float(0.44) - float(float(tone) * float(0.1)))
    const adjusted = float(brightness - float(float(tone) * 0.25))
    const color = withBrightness(rotate(base, degrees), scaleChannel(Math.max(adjusted, floor)))
    return withSaturation(color, float(toHsb(color)[1] - scaleChannel(0.05)))
  })
}

function contrast(color: RGB, threshold: number): RGB {
  const brightness = toHsb(color)[2]
  const quarter = float(brightness * 0.25)
  const adjusted = brightness > scaleChannel(threshold)
    ? float(scaleChannel(0.1) + quarter)
    : float(255 - quarter)
  return withBrightness(color, adjusted)
}

function support(color: RGB, factor: number): RGB {
  const [, saturation, brightness] = toHsb(color)
  const brighter = withBrightness(color, float(brightness + scaleChannel(0.3)))
  return withSaturation(brighter, float(scaleChannel(0.1) + float(saturation * float(factor))))
}

function complementary(base: RGB): RGB[] {
  const opposite = rotate(base, 180)
  return [base, contrast(base, 0.4), support(base, 0.3), contrast(opposite, 0.3), opposite, support(opposite, 0.25)]
}

function brighterRotations(base: RGB, angles: readonly number[]): RGB[] {
  const brightness = float(toHsb(base)[2] / 255)
  const brighter = scaleChannel(float(brightness + float(0.1)))
  return [base, ...angles.map(angle => withBrightness(rotate(base, angle), brighter))]
}

function tetrad(base: RGB): RGB[] {
  const brightness = float(toHsb(base)[2] / 255)
  return [
    base,
    withBrightness(rotate(base, 90), scaleChannel(float(brightness + float(brightness < 0.5 ? 0.2 : -0.2)))),
    withBrightness(rotate(base, 180), scaleChannel(float(brightness + float(brightness > 0.5 ? 0.1 : -0.1)))),
    withBrightness(rotate(base, 270), scaleChannel(float(brightness + float(0.1)))),
  ]
}

function transferTone(value: number, subtract: number, boundary: number, add: number): number {
  const reduced = float(value - float(subtract))
  return scaleChannel(reduced < float(boundary) ? float(value + float(add)) : reduced)
}

function compound(base: RGB, direction: 1 | -1): RGB[] {
  const [, storedSaturation, storedBrightness] = toHsb(base)
  const saturation = float(storedSaturation / 255)
  const brightness = float(storedBrightness / 255)
  const near = rotate(base, 30 * direction)
  const far = rotate(base, 160 * direction)
  const adjacent = rotate(base, 150 * direction)
  // Select the tone branches from the base color before rotation rounds its channels.
  const finalSaturation = transferTone(saturation, 0.1, 0.8, 0.1)
  return [
    base,
    withBrightness(near, transferTone(brightness, 0.25, 0.6, 0.25)),
    withSaturation(withBrightness(near, transferTone(brightness, 0.4, 0.1, 0.4)),
      transferTone(saturation, 0.4, 0.2, 0.4)),
    withSaturation(withBrightness(far, scaleChannel(Math.max(float(0.2), brightness))),
      transferTone(saturation, 0.25, 0.1, 0.25)),
    withSaturation(withBrightness(adjacent, transferTone(brightness, 0.3, 0.6, 0.3)), finalSaturation),
    withSaturation(withBrightness(adjacent, transferTone(brightness, 0.4, 0.2, 0.4)), finalSaturation),
  ]
}

function monochrome(base: RGB): RGB[] {
  const [, storedSaturation, storedBrightness] = toHsb(base)
  const saturation = float(storedSaturation / 255)
  const brightness = float(storedBrightness / 255)
  const shade = withBrightness(base, transferTone(brightness, 0.5, 0.2, 0.3))
  const tint = Math.max(scaleChannel(0.2),
    float(storedBrightness + float(float(0.2) * float(255 - storedBrightness))))
  return [
    base,
    withSaturation(shade, transferTone(saturation, 0.3, 0.1, 0.2)),
    withBrightness(base, transferTone(brightness, 0.2, 0.2, 0.6)),
    withSaturation(withBrightness(base, tint), transferTone(saturation, 0.3, 0.1, 0.3)),
    shade,
  ]
}

export function palette(base: RGB, rule: Rule): RGB[] {
  switch (rule) {
    case 'Analogous': return analogous(base)
    case 'Complementary': return complementary(base)
    case 'SplitComplementary': return brighterRotations(base, [150, 210])
    case 'Triad': return brighterRotations(base, [90, -90])
    case 'Tetrad': return tetrad(base)
    case 'Compound': return compound(base, 1)
    case 'FlippedCompound': return compound(base, -1)
    case 'Monochrome': return monochrome(base)
    default: throw new RangeError(`Unknown palette rule: ${rule}`)
  }
}
