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
  if (range === 0) return [0, 0, max]

  let sector: number
  if (max === red) {
    sector = float(float(green - blue) / range)
  } else if (max === green) {
    sector = float(float(float(blue - red) / range) + 2)
  } else {
    sector = float(float(float(red - green) / range) + 4)
  }
  const hue = float(wrapDegrees(float(sector * 60)))
  return [hue === 360 ? 0 : hue, range / max, max]
}

export function fromHsb(hue: number, saturation: number, brightness: number): RGB {
  const [red, green, blue] = fromHsbIntermediate(hue, saturation, brightness)
  return [float(red), float(green), float(blue)]
}

export function fromHsbIntermediate(hue: number, saturation: number, brightness: number): RGB {
  const sector = wrapDegrees(hue) / 60
  const value = float(clampUnit(brightness))
  const sat = float(clampUnit(saturation))
  // Keep the normalized float32 channels intact between palette edits.
  const base = float(value * float(1 - sat)) * 255
  const high = value * 255
  const middleWeight = float(sat * Math.abs(sector % 2 - 1))
  const middle = float(value * float(1 - middleWeight)) * 255

  switch (Math.floor(sector)) {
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
  if (value <= 0.04045) return float(float(value / 12.92) * 100)
  const base = float(float(value + float(0.055)) / float(1.055))
  return float(float(base ** float(2.4)) * 100)
}

function rgbFromLinear(value: number): number {
  const encoded = value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055
  return clampUnit(encoded) * 255
}

function labCurve(value: number): number {
  // The host C++ cube root can differ from Math.cbrt by a float32 ULP.
  // This affects the hue most when the Lab a and b components are near zero.
  if (value > LAB_THRESHOLD) return float(Math.cbrt(value))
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

function toLch(color: RGB): Triple {
  const red = linearPercent(color[0])
  const green = linearPercent(color[1])
  const blue = linearPercent(color[2])
  const x = labCurve(float(xyzChannel(red, green, blue, [0.4124, 0.3576, 0.1805]) / float(WHITE_X)))
  const y = labCurve(float(xyzChannel(red, green, blue, [0.2126, 0.7152, 0.0722]) / WHITE_Y))
  const z = labCurve(float(xyzChannel(red, green, blue, [0.0193, 0.1192, 0.9505]) / float(WHITE_Z)))
  const a = 500 * (x - y)
  const b = 200 * (y - z)
  return [float(float(116 * y) - 16), Math.hypot(a, b), wrapDegrees(Math.atan2(b, a) / RADIANS_PER_DEGREE)]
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

function lerpHue(from: number, to: number, amount: number): number {
  const distance = wrapDegrees(to - from + 180) - 180
  return from + distance * amount
}

function lerpHsbHue(from: number, to: number, amount: number): number {
  // The HSB channel stores one turn on the same float32 scale as RGB.
  const start = float(float(from / 360) * 255)
  const end = float(float(to / 360) * 255)
  const increasing = start <= end ? float(end - start) : float(float(255 - start) + end)
  const decreasing = start <= end ? float(float(255 - end) + start) : float(start - end)
  const distance = increasing < decreasing ? increasing : -decreasing
  return (start + distance * amount) * (360 / 255)
}

export function blend(a: RGB, b: RGB, amount: number, space: ColorSpace): RGB {
  switch (space) {
    case 'rgb':
      return [lerp(a[0], b[0], amount), lerp(a[1], b[1], amount), lerp(a[2], b[2], amount)]
    case 'hsb': {
      const [hueA, satA, brightnessA] = toHsb(a)
      const [hueB, satB, brightnessB] = toHsb(b)
      return fromHsb(
        lerpHsbHue(hueA, hueB, amount),
        lerp(satA, satB, amount),
        lerp(brightnessA, brightnessB, amount),
      )
    }
    case 'lch': {
      const [lightnessA, chromaA, hueA] = toLch(a)
      const [lightnessB, chromaB, hueB] = toLch(b)
      return fromLch(
        lerp(lightnessA, lightnessB, amount),
        lerp(chromaA, chromaB, amount),
        lerpHue(hueA, hueB, amount),
      )
    }
  }
}
