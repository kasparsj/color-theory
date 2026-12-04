# Color Theory

`color-theory` is a TypeScript port of the C++ palette library
[ofxColorTheory](https://github.com/kasparsj/ofxColorTheory). It ships ESM
JavaScript and TypeScript declarations and has zero runtime dependencies.

[Try the live color generator](https://kasparsj.github.io/color-theory/).

## What it does

- Generate a palette from a base color using a harmony rule such as `Triad` or `Complementary`.
- Sample a color ramp from a generated palette or from your own swatches.
- Interpolate in RGB, HSB (hue, saturation, brightness), or CIELCh (lightness, chroma, hue).

## Use

```sh
npm install color-theory
```

```js
import { generatePalette, samplePalette, sampleRamp } from 'color-theory'

const swatches = generatePalette([240, 120, 30], 'Triad')
const ramp = samplePalette([240, 120, 30], 'Triad', 24, { space: 'hsb' })
const custom = sampleRamp(swatches, 24, { space: 'rgb', positions: [0.1, 0.6, 0.9] })
```

RGB colors are three-element tuples of finite numbers in the range 0–255.
Channels can be fractional. Round them when you need 8-bit integers. TypeScript
exports `RGB`, `Rule`, `RuleConfig`, `ColorSpace`, and `RampOptions`.

| Rule | Swatches | Base appears first |
| --- | ---: | --- |
| `Analogous` | 4 | No |
| `Complementary` | 6 | Yes |
| `SplitComplementary` | 3 | Yes |
| `Compound` | 6 | Yes |
| `FlippedCompound` | 6 | Yes |
| `Monochrome` | 5 | Yes |
| `Tetrad` | 4 | Yes |
| `Triad` | 3 | Yes |

- `generatePalette(base, rule)` returns the rule's swatches. Passing a rule name
  uses its defaults. Triad defaults to ±90° on the RYB wheel and adds 10
  percentage points of brightness to both generated swatches, capped at full
  brightness.
- `samplePalette(base, rule, steps, options?)` samples the generated swatches
  with the rule's reference interpolation.
- `sampleRamp(colors, steps, options?)` samples your own swatches.

Both palette functions accept a `RuleConfig` object in place of a rule name.
Omitted settings use the C++ defaults. Angles are in RYB degrees.
Invalid options throw `RangeError`. Numeric settings and the resulting hue
rotations must fit in float32.

| Rule | Options and defaults |
| --- | --- |
| `Analogous` | `angle: 10` sets the spread. `contrast: 25` sets the brightness contrast in percentage points. |
| `Triad` | `angle: 90` sets the rotation on either side of the base hue. |
| `Tetrad` | `angle: 90` sets the rotation step. `alt: false` uses the default brightness adjustments. Set `alt: true` to scale the adjustments with the base brightness. |

```ts
import { generatePalette, samplePalette, type RGB, type RuleConfig } from 'color-theory'

const base: RGB = [240, 120, 30]
const rule: RuleConfig = { rule: 'Analogous', angle: 18, contrast: 35 }
const swatches = generatePalette(base, rule)
const ramp = samplePalette(base, rule, 24, { space: 'hsb' })
```

Both sampling functions default to `space: 'lch'`. HSB and CIELCh interpolate
hue along the shortest arc. CIELCh uses the C++ reference's D65 white point and
clamps its output to sRGB channel limits.

The ramp uses evenly spaced stops by default. A `positions` array with one
value per swatch sets the stop locations. Each value must stay finite after
float32 rounding. Entries are paired with the colors before sorting. The TypeScript port keeps equal positions in input order.
Samples span 0 to 1 and extend the first and last colors when the stops lie
inside that interval.
A different number of positions falls back to even spacing.

An empty swatch list or a nonpositive integral step count gives an empty ramp.
For one step, a ramp returns the first color in stop order. A singleton swatch
fills the ramp. Unsupported rule or color-space names, invalid RGB channels,
nonfinite positions, and invalid step counts throw `RangeError`.

Without a `positions` array, Complementary in CIELCh uses its reference sample
allocation. It samples within the primary and opposite groups, with an abrupt
transition between them. Short ramps take the first swatches in order and some
longer ramps can end before the final swatch. Passing a valid `positions`
array switches to ordinary stop sampling, including an array that falls back to
even spacing.

## Source

The port uses the plain C++ implementation at
[`87ae0e5`](https://github.com/kasparsj/ofxColorTheory/tree/87ae0e59f98b340be96f923facfa72d10cb53396)
as its reference. The original library is by Kaspars Jaudzems and is
[MIT-licensed](https://github.com/kasparsj/ofxColorTheory/blob/87ae0e59f98b340be96f923facfa72d10cb53396/LICENSE).
The TypeScript API exposes the eight named rules at their reference defaults.
See [source and provenance](PROVENANCE.md) for how the fixtures were produced
and the numerical tolerance.

## Browser example

```sh
npm ci
npm run build
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the local color generator](http://127.0.0.1:8000/examples/browser/) to
change the base color, rule, and interpolation space. The **Gradient colors**
slider selects 2 to 1,024 solid color bands and starts at 96. The interpolation
space determines the sampled colors. Each band displays one sample.
Analogous, Triad, and Tetrad show controls for their rule settings.

Below the preview, the demo shows the CSS `background-image` declaration,
the swatch hex codes, and npm code that generates the swatches and samples
the ramp with the current settings. Use the copy icon at the top right of each
code block to copy its text.

## Test

```sh
npm ci
npm test
```

The tests use Node's test runner and checked-in C++ reference outputs. See
[reference generation](PROVENANCE.md#reproduce-the-reference) to regenerate them.
