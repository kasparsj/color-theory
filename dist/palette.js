import { fromHsb, toHsb, wrapDegrees } from './color.js';
import { wheelSamples } from './wheel-samples.js';
const wheelStep = 15;
const float = Math.fround;
function scaleChannel(unit) {
    return float(float(unit) * 255);
}
function rotate(color, degrees) {
    const [storedHue, saturation, brightness] = toHsb(color);
    const hue = float(float(storedHue / 255) * 360);
    let segment = 0;
    while (segment < wheelSamples.length - 2 && hue >= wheelSamples[segment + 1])
        segment++;
    const start = wheelSamples[segment];
    const end = wheelSamples[segment + 1];
    const distance = float(float(wheelStep * float(hue - start)) / (end - start));
    const position = float(segment * wheelStep + distance);
    // Rotate in RYB coordinates, then map back through the same measured wheel.
    const rotated = float(wrapDegrees(float(position + degrees % 360)));
    const target = Math.min(Math.floor(rotated / wheelStep), wheelSamples.length - 2);
    const targetStart = wheelSamples[target];
    const targetSpan = wheelSamples[target + 1] - targetStart;
    const offset = float(rotated - target * wheelStep);
    const targetHue = float(targetStart + float(float(targetSpan * offset) / wheelStep));
    return fromHsb(scaleChannel(float(targetHue / 360)), saturation, brightness);
}
function withBrightness(color, brightness) {
    const [hue, saturation] = toHsb(color);
    return fromHsb(hue, saturation, brightness);
}
function withSaturation(color, saturation) {
    const [hue, , brightness] = toHsb(color);
    return fromHsb(hue, saturation, brightness);
}
function analogous(base, angle = 10, contrast = 25) {
    const brightness = float(toHsb(base)[2] / 255);
    const contrastFraction = float(contrast / 100);
    const tones = [[1, 2.2], [2, 1], [-1, -0.5], [-2, 1]];
    return tones.map(([turns, tone]) => {
        const floor = float(float(0.44) - float(float(tone) * float(0.1)));
        const adjusted = float(brightness - float(float(tone) * contrastFraction));
        const color = withBrightness(rotate(base, float(angle * turns)), scaleChannel(Math.max(adjusted, floor)));
        return withSaturation(color, float(toHsb(color)[1] - scaleChannel(0.05)));
    });
}
function contrast(color, threshold) {
    const brightness = toHsb(color)[2];
    const quarter = float(brightness * 0.25);
    const adjusted = brightness > scaleChannel(threshold)
        ? float(scaleChannel(0.1) + quarter)
        : float(255 - quarter);
    return withBrightness(color, adjusted);
}
function support(color, factor) {
    const [, saturation, brightness] = toHsb(color);
    const brighter = withBrightness(color, float(brightness + scaleChannel(0.3)));
    return withSaturation(brighter, float(scaleChannel(0.1) + float(saturation * float(factor))));
}
function complementary(base) {
    const opposite = rotate(base, 180);
    return [base, contrast(base, 0.4), support(base, 0.3), contrast(opposite, 0.3), opposite, support(opposite, 0.25)];
}
function brighterRotations(base, angles) {
    const brightness = float(toHsb(base)[2] / 255);
    const brighter = scaleChannel(float(brightness + float(0.1)));
    return [base, ...angles.map(angle => withBrightness(rotate(base, angle), brighter))];
}
function triad(base, angle = 90) {
    return brighterRotations(base, [angle, -angle]);
}
function tetrad(base, angle = 90, alt = false) {
    const brightness = float(toHsb(base)[2] / 255);
    const towardMidpoint = float((0.5 - brightness) * 2);
    const adjustments = alt
        ? [float(0.2) * towardMidpoint, float(0.1) * towardMidpoint, 0.1]
        : [brightness < 0.5 ? 0.2 : -0.2, brightness > 0.5 ? 0.1 : -0.1, 0.1];
    return [base, ...adjustments.map((adjustment, index) => {
            const color = rotate(base, float(angle * (index + 1)));
            return withBrightness(color, scaleChannel(float(brightness + float(adjustment))));
        })];
}
function transferTone(value, subtract, boundary, add) {
    const reduced = float(value - float(subtract));
    return scaleChannel(reduced < float(boundary) ? float(value + float(add)) : reduced);
}
function compound(base, direction) {
    const [, storedSaturation, storedBrightness] = toHsb(base);
    const saturation = float(storedSaturation / 255);
    const brightness = float(storedBrightness / 255);
    const near = rotate(base, 30 * direction);
    const far = rotate(base, 160 * direction);
    const adjacent = rotate(base, 150 * direction);
    // Select the tone branches from the base color before rotation rounds its channels.
    const finalSaturation = transferTone(saturation, 0.1, 0.8, 0.1);
    return [
        base,
        withBrightness(near, transferTone(brightness, 0.25, 0.6, 0.25)),
        withSaturation(withBrightness(near, transferTone(brightness, 0.4, 0.1, 0.4)), transferTone(saturation, 0.4, 0.2, 0.4)),
        withSaturation(withBrightness(far, scaleChannel(Math.max(float(0.2), brightness))), transferTone(saturation, 0.25, 0.1, 0.25)),
        withSaturation(withBrightness(adjacent, transferTone(brightness, 0.3, 0.6, 0.3)), finalSaturation),
        withSaturation(withBrightness(adjacent, transferTone(brightness, 0.4, 0.2, 0.4)), finalSaturation),
    ];
}
function monochrome(base) {
    const [, storedSaturation, storedBrightness] = toHsb(base);
    const saturation = float(storedSaturation / 255);
    const brightness = float(storedBrightness / 255);
    const shade = withBrightness(base, transferTone(brightness, 0.5, 0.2, 0.3));
    const tint = Math.max(scaleChannel(0.2), float(storedBrightness + float(float(0.2) * float(255 - storedBrightness))));
    return [
        base,
        withSaturation(shade, transferTone(saturation, 0.3, 0.1, 0.2)),
        withBrightness(base, transferTone(brightness, 0.2, 0.2, 0.6)),
        withSaturation(withBrightness(base, tint), transferTone(saturation, 0.3, 0.1, 0.3)),
        shade,
    ];
}
const ruleOptionKeys = ['angle', 'contrast', 'alt'];
function checkConfigKeys(config, ...allowed) {
    const unknownKey = Reflect.ownKeys(config).find(key => key !== 'rule' && !ruleOptionKeys.some(option => option === key));
    const invalidKey = unknownKey ?? ruleOptionKeys.find(key => !allowed.includes(key) && config[key] !== undefined);
    if (invalidKey !== undefined) {
        throw new RangeError(`Unsupported option for the ${config.rule} palette rule: ${String(invalidKey)}`);
    }
}
function readFloat(value, name, multiplier = 1) {
    if (value === undefined)
        return undefined;
    if (!Number.isFinite(value))
        throw new RangeError(`${name} must be a finite number`);
    const rounded = float(value);
    if (!Number.isFinite(float(rounded * multiplier))) {
        throw new RangeError(`${name} must fit in float32 for this palette rule`);
    }
    return rounded;
}
function configuredPalette(base, config) {
    if (typeof config !== 'object' || config === null || Array.isArray(config) || !('rule' in config)) {
        throw new RangeError('Palette configuration must be an object with a rule');
    }
    switch (config.rule) {
        case 'Analogous':
            checkConfigKeys(config, 'angle', 'contrast');
            return analogous(base, readFloat(config.angle, 'angle', 2), readFloat(config.contrast, 'contrast'));
        case 'Triad':
            checkConfigKeys(config, 'angle');
            return triad(base, readFloat(config.angle, 'angle'));
        case 'Tetrad': {
            checkConfigKeys(config, 'angle', 'alt');
            const { alt } = config;
            if (alt !== undefined && typeof alt !== 'boolean')
                throw new RangeError('alt must be a boolean');
            return tetrad(base, readFloat(config.angle, 'angle', 3), alt);
        }
        default: throw new RangeError('Unknown configurable palette rule');
    }
}
export function palette(base, rule) {
    if (typeof rule !== 'string')
        return configuredPalette(base, rule);
    switch (rule) {
        case 'Analogous': return analogous(base);
        case 'Complementary': return complementary(base);
        case 'SplitComplementary': return brighterRotations(base, [150, 210]);
        case 'Triad': return triad(base);
        case 'Tetrad': return tetrad(base);
        case 'Compound': return compound(base, 1);
        case 'FlippedCompound': return compound(base, -1);
        case 'Monochrome': return monochrome(base);
        default: throw new RangeError(`Unknown palette rule: ${rule}`);
    }
}
