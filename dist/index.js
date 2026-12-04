import { palette } from './palette.js';
import { checkSteps, interpolate, interpolateComplementary, readOptions } from './ramp.js';
function readColor(color) {
    if (color.length !== 3 || ![color[0], color[1], color[2]].every(channel => Number.isFinite(channel) && channel >= 0 && channel <= 255)) {
        throw new RangeError('RGB colors must have three finite channels from 0 to 255');
    }
    return [Math.fround(color[0]), Math.fround(color[1]), Math.fround(color[2])];
}
/** Generate the default swatches for a color harmony. */
export function generatePalette(base, rule) {
    return palette(readColor(base), rule);
}
/** Sample a color harmony using its reference interpolation behavior. */
export function samplePalette(base, rule, steps, options = {}) {
    checkSteps(steps);
    const space = readOptions(options);
    const colors = generatePalette(base, rule);
    if (rule === 'Complementary' && space === 'lch' && options.positions === undefined) {
        return interpolateComplementary(colors, steps);
    }
    return interpolate(colors, steps, space, options.positions);
}
/** Sample a ramp through explicit RGB swatches. */
export function sampleRamp(colors, steps, options = {}) {
    checkSteps(steps);
    const space = readOptions(options);
    return interpolate(colors.map(readColor), steps, space, options.positions);
}
