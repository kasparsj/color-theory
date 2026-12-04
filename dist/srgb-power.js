// Approximation data from Arm Optimized Routines (MIT). See LICENSE.
const logTable = [
    [1.398907162146528, -0.48430022186289673],
    [1.3403141896637998, -0.42257122959194704],
    [1.286432210124115, -0.3633754347673556],
    [1.2367150214269895, -0.30651309567405577],
    [1.1906977166711752, -0.25180720160537634],
    [1.1479821020556429, -0.19910014943794563],
    [1.1082251448272158, -0.14825100623281615],
    [1.0711297413057381, -0.09913323807318392],
    [1.036437278977283, -0.051632812977629436],
    [1.0, 0.0],
    [0.9492859795739057, 0.07508531937943004],
    [0.8951049428609004, 0.15987125980713107],
    [0.8476821620351103, 0.2384046664317681],
    [0.8050314851692001, 0.31288288605863257],
    [0.7664671008843108, 0.38370422656453185],
    [0.731428603316328, 0.451211048935815],
];
const logCoefficients = [0.288457581109214, -0.36092606229713164, 0.480898481472577, -0.7213474675006291, 1.4426950408774342];
const expCoefficients = [0.05550361559341535, 0.2402284522445722, 0.6931471806916203];
const mantissaOffset = 0x3f330000; // Float32 encoding of 0.69921875.
const floatValue = new Float32Array(1);
const floatBits = new Int32Array(floatValue.buffer);
export function srgbPower(value) {
    // Reduce the positive float32 input to a table interval near 1.
    floatValue[0] = value;
    const difference = floatBits[0] - mantissaOffset;
    const exponent = difference >> 23;
    const [reciprocal, centerLog] = logTable[(difference >> 19) & 15];
    floatBits[0] -= exponent << 23;
    const offset = floatValue[0] * reciprocal - 1;
    const squared = offset * offset;
    const [a, b, c, d, e] = logCoefficients;
    const log = (a * offset + b) * (squared * squared)
        + ((c * offset + d) * squared + (e * offset + (centerLog + exponent)));
    // Approximate exp2 within a small interval around an exact grid point.
    const power = log * Math.fround(2.4);
    const grid = Math.round(power * 32) / 32;
    const residual = power - grid;
    const [p, q, r] = expCoefficients;
    const correction = (p * residual + q) * (residual * residual) + (r * residual + 1);
    return Math.fround(2 ** grid * correction);
}
