import { generatePalette, samplePalette, type RGB, type Rule, type RuleConfig } from '../../dist/index.js'

class TriadConfig {
  get rule(): 'Triad' { return 'Triad' }
  get angle() { return -45 }
}

export function checkRuleTypes(base: RGB, rule: Rule, config: RuleConfig): void {
  generatePalette(base, rule)
  generatePalette(base, config)
  generatePalette(base, { rule: 'Analogous', angle: -25.5, contrast: 40 })
  generatePalette(base, { rule: 'Triad' })
  generatePalette(base, { rule: 'Triad', contrast: undefined })
  generatePalette(base, new TriadConfig())
  samplePalette(base, { rule: 'Triad', contrast: undefined }, 7)
  samplePalette(base, new TriadConfig(), 7)
  samplePalette(base, { rule: 'Tetrad', angle: 42, alt: true }, 7, { space: 'rgb', positions: [0, 0.3, 0.7, 1] })
  samplePalette(base, 'Complementary', 7)

  // @ts-expect-error Complementary takes a string rule only.
  generatePalette(base, { rule: 'Complementary' })
  // @ts-expect-error A configuration requires a rule discriminator.
  generatePalette(base, { angle: 42 })
  // @ts-expect-error Only Analogous accepts contrast.
  generatePalette(base, { rule: 'Tetrad', contrast: 30 })
  // @ts-expect-error Only Tetrad accepts alt.
  generatePalette(base, { rule: 'Analogous', alt: true })
  // @ts-expect-error Tetrad alt must be boolean.
  samplePalette(base, { rule: 'Tetrad', alt: 'true' }, 7)
  // @ts-expect-error The angle must be numeric.
  samplePalette(base, { rule: 'Triad', angle: '90' }, 7)

  const wrongOptions = { rule: 'Triad', angle: 42, contrast: 25 } as const
  // @ts-expect-error Rule-specific options also apply to variables.
  generatePalette(base, wrongOptions)
}
