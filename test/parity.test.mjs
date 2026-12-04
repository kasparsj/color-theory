import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { generatePalette, samplePalette, sampleRamp } from '../dist/index.js'

const oracle = JSON.parse(readFileSync(new URL('./fixtures/oracle.json', import.meta.url), 'utf8'))
const tolerance = 0.003

function compare(actual, expected, description) {
  assert.equal(actual.length, expected.length, description)
  for (const [index, color] of actual.entries()) {
    assert.equal(color.length, 3, description)
    for (const [channel, value] of color.entries()) {
      const reference = expected[index][channel]
      assert.ok(value >= 0 && value <= 255, `${description}, sample ${index}, channel ${channel} outside RGB range`)
      assert.ok(Math.abs(value - reference) <= tolerance,
        `${description}, sample ${index}, channel ${channel}: ${value} vs ${reference}`)
    }
  }
}

test('default swatches agree with the C++ reference', () => {
  for (const { rule, base, swatches } of oracle.palettes) {
    compare(generatePalette(base, rule), swatches, `${rule} ${base}`)
  }
})

test('scheme ramps agree in RGB, HSB, and CIELCh', () => {
  for (const { rule, base, ramps } of oracle.palettes) {
    for (const [space, expected] of Object.entries(ramps)) {
      compare(samplePalette(base, rule, expected.length, { space }), expected, `${rule} ${base} ${space}`)
    }
  }
})

test('default Complementary CIELCh sampling keeps upstream step allocation', () => {
  for (const { base, steps, result } of oracle.complementarySteps) {
    compare(samplePalette(base, 'Complementary', steps), result, `Complementary ${steps}`)
  }
})

test('a positions array opts Complementary out of its special sampling', () => {
  for (const { base, positions, result } of oracle.complementaryPositions) {
    compare(samplePalette(base, 'Complementary', result.length, { positions }), result,
      `Complementary positions ${positions}`)
  }
})

test('explicit swatch ramps match stop sorting and interpolation edge cases', () => {
  for (const [index, { colors, space, steps, positions, result }] of oracle.gradients.entries()) {
    compare(sampleRamp(colors, steps, { space, positions: positions ?? undefined }), result,
      `Gradient fixture ${index} ${space} ${steps}`)
  }
})

test('public input validation rejects unsupported values', () => {
  assert.throws(() => generatePalette([0, Number.NaN, 255], 'Triad'), RangeError)
  assert.throws(() => generatePalette([32, 255, 256], 'Triad'), RangeError)
  assert.throws(() => generatePalette([32, 255, 20], 'Unknown'), RangeError)
  assert.throws(() => sampleRamp([[0, 0, 0]], 1.5), RangeError)
  assert.throws(() => sampleRamp([[0, 0, 0]], Infinity), RangeError)
  assert.throws(() => sampleRamp([[0, 0, 0]], 3, { space: 'lab' }), RangeError)
  assert.throws(() => sampleRamp([[0, 0, 0]], 3, { positions: [Infinity] }), RangeError)
})

test('hue wrap remains in range for inputs immediately below red', () => {
  compare(generatePalette([255, 0, 1e-30], 'Triad'), generatePalette([255, 0, 0], 'Triad'),
    'Triad just below red')
})

test('a finite stop span beyond the float32 range still interpolates', () => {
  const ramp = sampleRamp([[0, 0, 0], [255, 255, 255]], 3, { space: 'rgb', positions: [-3e38, 3e38] })
  compare(ramp, [[127.5, 127.5, 127.5], [127.5, 127.5, 127.5], [127.5, 127.5, 127.5]],
    'wide finite stop span')
})
