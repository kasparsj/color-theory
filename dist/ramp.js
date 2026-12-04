import { blend } from './color.js';
const float = Math.fround;
const floatEpsilon = 2 ** -23;
export function readOptions(options) {
    const space = options.space ?? 'lch';
    if (space !== 'rgb' && space !== 'hsb' && space !== 'lch') {
        throw new RangeError('Color space must be rgb, hsb, or lch');
    }
    if (options.positions !== undefined) {
        for (const position of options.positions) {
            if (!Number.isFinite(position) || !Number.isFinite(float(position))) {
                throw new RangeError('Stop positions must be finite float32 values');
            }
        }
    }
    return space;
}
export function checkSteps(steps) {
    if (!Number.isSafeInteger(steps) || steps > 0xffffffff) {
        throw new RangeError('Step count must be an integer within the supported array length');
    }
}
export function interpolate(colors, steps, space, positions) {
    if (steps <= 0 || colors.length === 0)
        return [];
    if (colors.length === 1)
        return Array.from({ length: steps }, () => colors[0]);
    const stops = colors.map((color, index) => ({
        color,
        position: float(positions?.length === colors.length ? positions[index] : index / (colors.length - 1)),
    })).sort((a, b) => a.position - b.position);
    if (steps === 1)
        return [stops[0].color];
    const first = stops[0];
    const last = stops[stops.length - 1];
    let right = 1;
    return Array.from({ length: steps }, (_, index) => {
        const position = float(index / (steps - 1));
        if (position <= first.position)
            return first.color;
        if (position >= last.position)
            return last.color;
        while (stops[right].position < position)
            right++;
        const from = stops[right - 1];
        const to = stops[right];
        const span = to.position - from.position;
        const distance = float(span);
        if (distance < floatEpsilon)
            return to.color;
        const offset = position - from.position;
        // Two finite float32 stops can span more than float32 can represent.
        const amount = Number.isFinite(distance) ? float(float(offset) / distance) : float(offset / span);
        return blend(from.color, to.color, amount, space);
    });
}
export function interpolateComplementary(colors, steps) {
    if (steps <= colors.length)
        return colors.slice(0, Math.max(steps, 0));
    const result = [];
    const between = Math.ceil((steps - colors.length) / (colors.length - 2));
    for (const [index, color] of colors.entries()) {
        result.push(color);
        const room = steps - result.length;
        const remaining = colors.length - index - 1;
        // Keep the break between the primary and opposite groups.
        if (index === 2 || remaining === 0 || room <= remaining)
            continue;
        for (let sample = 1; sample <= Math.min(between, room); sample++) {
            result.push(blend(color, colors[index + 1], float(sample / (between + 1)), 'lch'));
        }
    }
    while (result.length < steps)
        result.push(colors[colors.length - 1]);
    return result.slice(0, steps);
}
