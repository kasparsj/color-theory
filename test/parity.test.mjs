import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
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

test('configured swatches and ramps agree with the C++ reference', () => {
  for (const { config, base, swatches, positions, ramps } of oracle.configuredPalettes) {
    const description = JSON.stringify(config)
    compare(generatePalette(base, config), swatches, `${description} ${base}`)
    for (const [space, expected] of Object.entries(ramps)) {
      compare(samplePalette(base, config, expected.length, { space, positions: positions ?? undefined }),
        expected, `${description} ${base} ${space}`)
    }
  }
})

test('omitted and explicit rule defaults match the string API exactly', () => {
  const defaults = {
    Analogous: { angle: 10, contrast: 25 },
    Triad: { angle: 90 },
    Tetrad: { angle: 90, alt: false },
  }
  for (const { rule, base } of oracle.palettes) {
    if (!Object.hasOwn(defaults, rule)) continue
    for (const config of [{ rule }, { rule, ...defaults[rule] }]) {
      assert.deepEqual(generatePalette(base, config), generatePalette(base, rule))
      assert.deepEqual(samplePalette(base, config, 17), samplePalette(base, rule, 17))
    }
  }
})

test('the public TypeScript declarations enforce rule-specific options', () => {
  // Keep the type fixture out of Node's default test discovery.
  const result = spawnSync(process.execPath, [
    fileURLToPath(new URL('../node_modules/typescript/bin/tsc', import.meta.url)),
    '--strict', '--module', 'NodeNext', '--target', 'ES2022', '--noEmit',
    fileURLToPath(new URL('./fixtures/.rule-config.types.ts', import.meta.url)),
  ], { encoding: 'utf8' })
  assert.ifError(result.error)
  assert.equal(result.status, 0, result.stdout + result.stderr)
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

test('malformed rule configurations fail in both palette APIs', () => {
  const base = [140, 80, 200]
  const invalid = [
    null,
    [],
    {},
    { angle: 10 },
    { rule: 4 },
    { rule: 'Complementary' },
    { rule: 'Triad', contrast: 20 },
    Object.assign(Object.create({ contrast: 20 }), { rule: 'Triad' }),
    { rule: 'Analogous', alt: false },
    { rule: 'Tetrad', angles: 10 },
    { rule: 'Tetrad', angles: undefined },
    { rule: 'Tetrad', [Symbol('angle')]: undefined },
    { rule: 'Tetrad', alt: 1 },
    { rule: 'Tetrad', alt: null },
    { rule: 'Analogous', contrast: '25' },
    { rule: 'Analogous', contrast: Infinity },
    { rule: 'Analogous', contrast: 1e39 },
    { rule: 'Triad', angle: NaN },
    { rule: 'Triad', angle: null },
    { rule: 'Triad', angle: 1e39 },
    { rule: 'Analogous', angle: 2e38 },
    { rule: 'Tetrad', angle: -2e38 },
  ]
  for (const config of invalid) {
    assert.throws(() => generatePalette(base, config), RangeError)
    assert.throws(() => samplePalette(base, config, 5), RangeError)
  }
})

test('undefined settings act as omitted options in both palette APIs', () => {
  const base = [140, 80, 200]
  for (const rule of ['Analogous', 'Triad', 'Tetrad']) {
    const config = { rule, angle: undefined, contrast: undefined, alt: undefined }
    assert.deepEqual(generatePalette(base, config), generatePalette(base, rule))
    assert.deepEqual(samplePalette(base, config, 17), samplePalette(base, rule, 17))
  }
})

test('both palette APIs accept a rule and settings exposed by prototype getters', () => {
  class TriadConfig {
    get rule() { return 'Triad' }
    get angle() { return -45 }
  }

  const base = [140, 80, 200]
  const config = new TriadConfig()
  const literal = { rule: 'Triad', angle: -45 }
  assert.deepEqual(generatePalette(base, config), generatePalette(base, literal))
  assert.deepEqual(samplePalette(base, config, 17), samplePalette(base, literal, 17))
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
