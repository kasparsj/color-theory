# Color Theory

`color-theory` is a TypeScript port of the C++ palette library [ofxColorTheory](https://github.com/kasparsj/ofxColorTheory).

## What it does

- Generate a palette from a base color using a harmony rule such as `Triad` or `Complementary`.
- Sample a color ramp from a generated palette or from your own swatches.
- Interpolate in RGB, HSB (hue, saturation, brightness), or CIELCh (lightness, chroma, hue).

## Usage preview

The TypeScript port is in development. The example uses the API planned for the npm release.

```ts
import { generatePalette, samplePalette } from 'color-theory'

const swatches = generatePalette([255, 128, 0], 'Triad')
const ramp = samplePalette([255, 128, 0], 'Triad', 64, { space: 'lch' })
```

Colors are RGB tuples with channels from 0 to 255. `samplePalette` takes the number of samples to generate.

## Source

The port uses the plain C++ implementation at [`87ae0e5`](https://github.com/kasparsj/ofxColorTheory/tree/87ae0e59f98b340be96f923facfa72d10cb53396) as its reference. The original library is by Kaspars Jaudzems and is [MIT-licensed](https://github.com/kasparsj/ofxColorTheory/blob/87ae0e59f98b340be96f923facfa72d10cb53396/LICENSE).
