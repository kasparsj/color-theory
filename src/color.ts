export type Triple = readonly [number, number, number]
export type RGB = Triple
export type ColorSpace = 'rgb' | 'hsb' | 'lch'

const WHITE_X = 0.95047
const WHITE_Z = 1.08883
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
  return wrapped < 0 ? wrapped + 360 : wrapped + 0
}

export function toHsb(color: RGB): Triple {
  const red = float(color[0] / 255)
  const green = float(color[1] / 255)
  const blue = float(color[2] / 255)
  const max = Math.max(red, green, blue)
  const range = max - Math.min(red, green, blue)
  if (range === 0) return [0, 0, max]

  let sector: number
  if (max === red) {
    sector = (green - blue) / range
  } else if (max === green) {
    sector = (blue - red) / range + 2
  } else {
    sector = (red - green) / range + 4
  }
  return [wrapDegrees(sector * 60), range / max, max]
}

export function fromHsb(hue: number, saturation: number, brightness: number): RGB {
  const sector = wrapDegrees(hue) / 60
  const value = float(clampUnit(brightness))
  const chroma = value * clampUnit(saturation)
  const low = value - chroma
  const base = float(float(low) * 255)
  const high = float(value * 255)
  const middle = float(float(low + chroma * (1 - Math.abs(sector % 2 - 1))) * 255)

  switch (Math.floor(sector)) {
    case 0: return [high, middle, base]
    case 1: return [middle, high, base]
    case 2: return [base, high, middle]
    case 3: return [base, middle, high]
    case 4: return [middle, base, high]
    default: return [high, base, middle]
  }
}

function linearFromRgb(channel: number): number {
  const value = channel / 255
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

function rgbFromLinear(value: number): number {
  const encoded = value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055
  return clampUnit(encoded) * 255
}

function labCurve(value: number): number {
  // Keep the XYZ-to-Lab curve in float32 because the subtraction for a and b
  // magnifies small rounding differences in the hue of nearly neutral colors.
  const normalized = float(value)
  return float(normalized > LAB_THRESHOLD ? Math.cbrt(normalized) : LAB_SLOPE * normalized + LAB_OFFSET)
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
  const red = linearFromRgb(color[0])
  const green = linearFromRgb(color[1])
  const blue = linearFromRgb(color[2])
  const x = labCurve(xyzChannel(red, green, blue, [0.4124, 0.3576, 0.1805]) / WHITE_X)
  const y = labCurve(xyzChannel(red, green, blue, [0.2126, 0.7152, 0.0722]))
  const z = labCurve(xyzChannel(red, green, blue, [0.0193, 0.1192, 0.9505]) / WHITE_Z)
  const a = 500 * (x - y)
  const b = 200 * (y - z)
  return [116 * y - 16, Math.hypot(a, b), wrapDegrees(Math.atan2(b, a) / RADIANS_PER_DEGREE)]
}

function fromLch(lightness: number, chroma: number, hue: number): RGB {
  const angle = hue * RADIANS_PER_DEGREE
  const a = chroma * Math.cos(angle)
  const b = chroma * Math.sin(angle)
  const labY = (lightness + 16) / 116
  const x = WHITE_X * clampUnit(inverseLabCurve(labY + a / 500))
  const y = inverseLabCurve(labY)
  const z = WHITE_Z * inverseLabCurve(labY - b / 200)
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

export function blend(a: RGB, b: RGB, amount: number, space: ColorSpace): RGB {
  switch (space) {
    case 'rgb':
      return [lerp(a[0], b[0], amount), lerp(a[1], b[1], amount), lerp(a[2], b[2], amount)]
    case 'hsb': {
      const [hueA, satA, brightnessA] = toHsb(a)
      const [hueB, satB, brightnessB] = toHsb(b)
      return fromHsb(
        lerpHue(hueA, hueB, amount),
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
