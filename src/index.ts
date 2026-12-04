import type { RGB } from './color.js'
import { palette, type Rule, type RuleConfig } from './palette.js'
import { checkSteps, interpolate, interpolateComplementary, readOptions, type RampOptions } from './ramp.js'

export type { ColorSpace, RGB } from './color.js'
export type { Rule, RuleConfig } from './palette.js'
export type { RampOptions } from './ramp.js'

function readColor(color: RGB): RGB {
  if (color.length !== 3 || ![color[0], color[1], color[2]].every(
    channel => Number.isFinite(channel) && channel >= 0 && channel <= 255,
  )) {
    throw new RangeError('RGB colors must have three finite channels from 0 to 255')
  }
  return [Math.fround(color[0]), Math.fround(color[1]), Math.fround(color[2])]
}

/** Generate swatches for a color harmony. */
export function generatePalette(base: RGB, rule: Rule | RuleConfig): RGB[] {
  return palette(readColor(base), rule)
}

/** Sample a color harmony using its reference interpolation behavior. */
export function samplePalette(base: RGB, rule: Rule | RuleConfig, steps: number, options: RampOptions = {}): RGB[] {
  checkSteps(steps)
  const space = readOptions(options)
  const colors = generatePalette(base, rule)
  if (rule === 'Complementary' && space === 'lch' && options.positions === undefined) {
    return interpolateComplementary(colors, steps)
  }
  return interpolate(colors, steps, space, options.positions)
}

/** Sample a ramp through explicit RGB swatches. */
export function sampleRamp(colors: readonly RGB[], steps: number, options: RampOptions = {}): RGB[] {
  checkSteps(steps)
  const space = readOptions(options)
  return interpolate(colors.map(readColor), steps, space, options.positions)
}
