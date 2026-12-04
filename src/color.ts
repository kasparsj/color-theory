import { srgbPower } from './srgb-power.js'

export type Triple = readonly [number, number, number]
export type RGB = Triple
export type ColorSpace = 'rgb' | 'hsb' | 'lch'

const WHITE_X = 95.047
const WHITE_Y = 100
const WHITE_Z = 108.883
const LAB_THRESHOLD = 0.008856
const LAB_SLOPE = 7.787
const LAB_OFFSET = 16 / 116
const RADIANS_PER_DEGREE = Math.PI / 180
const float = Math.fround

export function clampUnit(value: number): number {
  return Math.max(0, Math.min(1, value))
}

export function wrapDegrees(value: number): number {
  const wrapped = value % 360
  const positive = wrapped < 0 ? wrapped + 360 : wrapped
  return positive === 360 || positive === 0 ? 0 : positive
}

export function toHsb(color: RGB): Triple {
  const red = float(color[0] / 255)
  const green = float(color[1] / 255)
  const blue = float(color[2] / 255)
  const max = Math.max(red, green, blue)
  const range = float(max - Math.min(red, green, blue))
  const brightness = float(max * 255)
  if (range === 0) return [0, 0, brightness]

  let sector: number
  if (max === red) {
    sector = float(float(green - blue) / range)
  } else if (max === green) {
    sector = float(float(float(blue - red) / range) + 2)
  } else {
    sector = float(float(float(red - green) / range) + 4)
  }
  const hue = float(wrapDegrees(float(sector * 60)))
  return [float(float(hue / 360) * 255), float(float(range / max) * 255), brightness]
}

export function fromHsb(hue: number, saturation: number, brightness: number): RGB {
  const hueChannel = float(hue % 255)
  const wrappedHue = hueChannel < 0 ? float(hueChannel + 255) : hueChannel
  const degrees = float(float(wrappedHue / 255) * 360)
  const sector = float(degrees / 60)
  const index = Math.floor(sector)
  const value = float(Math.max(0, Math.min(brightness, 255)) / 255)
  const sat = float(Math.max(0, Math.min(saturation, 255)) / 255)
  const base = float(float(value * float(1 - sat)) * 255)
  const high = float(value * 255)
  const fraction = float(sector - index)
  const middleWeight = float(sat * (index % 2 === 0 ? float(1 - fraction) : fraction))
  const middle = float(float(value * float(1 - middleWeight)) * 255)

  switch (index % 6) {
    case 0: return [high, middle, base]
    case 1: return [middle, high, base]
    case 2: return [base, high, middle]
    case 3: return [base, middle, high]
    case 4: return [middle, base, high]
    default: return [high, base, middle]
  }
}

function linearPercent(channel: number): number {
  const value = float(float(channel) / 255)
  if (value <= float(0.04045)) return float(float(value / float(12.92)) * 100)
  const base = float(float(value + float(0.055)) / float(1.055))
  return float(srgbPower(base) * 100)
}

function rgbFromLinear(value: number): number {
  const encoded = value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055
  return clampUnit(encoded) * 255
}

function cubeRoot32(value: number): number {
  const exponent = Math.floor(Math.log2(value)) + 1
  const fraction = value / 2 ** exponent
  // Quadratic seed coefficients from Newlib. See LICENSE for the BSD notice.
  const estimate = float(0.492659620528969547 + fraction * (0.697570460207922770 - 0.191502161678719066 * fraction))
  const cube = float(float(estimate * estimate) * estimate)
  // One Halley update with a float32 cube reproduces the reference rounding.
  const root = estimate * (cube + 2 * fraction) / (2 * cube + fraction)
  return float(root * 2 ** (exponent / 3))
}

function labCurve(value: number): number {
  if (value > float(LAB_THRESHOLD)) return cubeRoot32(value)
  return float(float(float(LAB_SLOPE) * value) + float(LAB_OFFSET))
}

function inverseLabCurve(value: number): number {
  const cubed = value ** 3
  return cubed > LAB_THRESHOLD ? cubed : (value - LAB_OFFSET) / LAB_SLOPE
}

function xyzChannel(red: number, green: number, blue: number, weights: Triple): number {
  const r = float(red * float(weights[0]))
  const g = float(green * float(weights[1]))
  const b = float(blue * float(weights[2]))
  return float(float(r + g) + b)
}

// SunPro's float arctangent coefficients and reduction ranges. See LICENSE.
const atanEven = [0.33333334327, 0.14285714924, 0.090908870101, 0.066610731184, 0.049768779427, 0.016285819933].map(float)
const atanOdd = [-0.20000000298, -0.11111110449, -0.076918758452, -0.058335702866, -0.036531571299].map(float)
const atanHigh = [0, 0.46364760399, 0.78539812565, 0.98279368877, 1.5707962513].map(float)
const atanLow = [0, 5.0121582440e-9, 3.7748947079e-8, 3.4473217170e-8, 7.5497894159e-8].map(float)
const atanCenters = [0, 0.5, 1, 1.5]
const atanBounds = [0.4375, 0.6875, 1.1875, 2.4375, Infinity]
const piHigh = float(Math.PI)
const piLow = float(Math.PI - piHigh)

function polynomial32(coefficients: readonly number[], term: number): number {
  let sum = coefficients[coefficients.length - 1]
  for (let i = coefficients.length - 2; i >= 0; i--) {
    sum = float(coefficients[i] + float(term * sum))
  }
  return sum
}

function positiveAtan32(ratio: number): number {
  if (ratio >= 2 ** 25) return float(Math.PI / 2)

  const range = atanBounds.findIndex(bound => ratio < bound)
  const center = atanCenters[range]
  const reduced = range === atanCenters.length ? float(-1 / ratio)
    : float(float(ratio - center) / float(1 + float(center * ratio)))
  const square = float(reduced * reduced)
  const fourth = float(square * square)
  const even = float(square * polynomial32(atanEven, fourth))
  const odd = float(fourth * polynomial32(atanOdd, fourth))
  const correction = float(reduced * float(even + odd))
  return float(atanHigh[range] - float(float(correction - atanLow[range]) - reduced))
}

function atan2Float(y: number, x: number): number {
  if (x === 0 || y === 0) return float(Math.atan2(y, x))
  const angle = positiveAtan32(Math.abs(float(y / x)))
  const unsigned = x > 0 ? angle : float(piHigh - float(angle - piLow))
  return y < 0 ? -unsigned : unsigned
}

function toLch(color: RGB): Triple {
  const red = linearPercent(color[0])
  const green = linearPercent(color[1])
  const blue = linearPercent(color[2])
  const x = labCurve(float(xyzChannel(red, green, blue, [0.4124, 0.3576, 0.1805]) / float(WHITE_X)))
  const y = labCurve(float(xyzChannel(red, green, blue, [0.2126, 0.7152, 0.0722]) / WHITE_Y))
  const z = labCurve(float(xyzChannel(red, green, blue, [0.0193, 0.1192, 0.9505]) / float(WHITE_Z)))
  const a = float(500 * float(x - y))
  const b = float(200 * float(y - z))
  const angle = float(atan2Float(b, a) * (180 / Math.PI))
  const hue = angle < 0 ? float(angle + 360) : angle
  const lightness = float(float(116 * y) - 16)
  const chroma = float(Math.sqrt(float(float(a * a) + float(b * b))))
  return [lightness, chroma, hue]
}

function fromLch(lightness: number, chroma: number, hue: number): RGB {
  const angle = hue * RADIANS_PER_DEGREE
  const a = chroma * Math.cos(angle)
  const b = chroma * Math.sin(angle)
  const labY = (lightness + 16) / 116
  const x = (WHITE_X / WHITE_Y) * clampUnit(inverseLabCurve(labY + a / 500))
  const y = inverseLabCurve(labY)
  const z = (WHITE_Z / WHITE_Y) * inverseLabCurve(labY - b / 200)
  return [
    rgbFromLinear(3.2406 * x - 1.5372 * y - 0.4986 * z),
    rgbFromLinear(-0.9689 * x + 1.8758 * y + 0.0415 * z),
    rgbFromLinear(0.0557 * x - 0.2040 * y + 1.0570 * z),
  ]
}

function lerp(from: number, to: number, amount: number): number {
  return from + (to - from) * amount
}

function lerpHue(from: number, to: number, amount: number, turn: number): number {
  // Compare both distances at the reference precision, including a half-turn tie.
  const increasing = from <= to ? float(to - from) : float(float(turn - from) + to)
  const decreasing = from <= to ? float(float(turn - to) + from) : float(from - to)
  const distance = increasing < decreasing ? increasing : -decreasing
  return float(from + float(distance * amount))
}

function lerpChannel(from: number, to: number, amount: number): number {
  return float(float(float(1 - amount) * from) + float(amount * to))
}

export function blend(a: RGB, b: RGB, amount: number, space: ColorSpace): RGB {
  switch (space) {
    case 'rgb':
      return [lerp(a[0], b[0], amount), lerp(a[1], b[1], amount), lerp(a[2], b[2], amount)]
    case 'hsb': {
      const [hueA, satA, brightnessA] = toHsb(a)
      const [hueB, satB, brightnessB] = toHsb(b)
      return fromHsb(
        lerpHue(hueA, hueB, amount, 255),
        lerpChannel(satA, satB, amount),
        lerpChannel(brightnessA, brightnessB, amount),
      )
    }
    case 'lch': {
      const [lightnessA, chromaA, hueA] = toLch(a)
      const [lightnessB, chromaB, hueB] = toLch(b)
      return fromLch(
        lerp(lightnessA, lightnessB, amount),
        lerp(chromaA, chromaB, amount),
        wrapDegrees(lerpHue(hueA, hueB, amount, 360)),
      )
    }
  }
}
