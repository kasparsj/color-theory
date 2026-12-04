import { generatePalette, samplePalette } from './dist/index.js'

const baseInput = document.querySelector('#base')
const ruleInput = document.querySelector('#rule')
const spaceInput = document.querySelector('#space')
const countInput = document.querySelector('#gradient-count')
const countValue = document.querySelector('#gradient-count-value')
const ruleControls = document.querySelectorAll('[data-rule-controls]')
const swatches = document.querySelector('#swatches')
const gradient = document.querySelector('#gradient')
const gradientCode = document.querySelector('#gradient-css')
const swatchCode = document.querySelector('#swatch-hex')
const npmCode = document.querySelector('#npm-code')
const copyStatuses = document.querySelectorAll('.copy-status')

function hexColor(rgb) {
  return '#' + rgb.map(channel => Math.round(channel).toString(16).padStart(2, '0')).join('')
}

function readRule(name) {
  let activeGroup
  for (const group of ruleControls) {
    group.hidden = group.dataset.ruleControls !== name
    if (!group.hidden) activeGroup = group
  }
  if (!activeGroup) return name

  const config = { rule: name }
  for (const input of activeGroup.querySelectorAll('input')) {
    if (input.type === 'checkbox') {
      config[input.name] = input.checked
    } else {
      const value = input.valueAsNumber
      const caption = `${value}${input.dataset.unit}`
      config[input.name] = value
      activeGroup.querySelector(`output[for="${input.id}"]`).value = caption
      input.setAttribute('aria-valuetext', caption)
    }
  }
  return config
}

function render() {
  const base = baseInput.value.slice(1).match(/../g).map(channel => Number.parseInt(channel, 16))
  const ruleName = ruleInput.value
  const rule = readRule(ruleName)
  const space = spaceInput.value
  const swatchColors = generatePalette(base, rule).map(hexColor)
  const items = swatchColors.map(hex => {
    const item = document.createElement('li')
    const fill = document.createElement('div')
    const label = document.createElement('code')
    fill.className = 'swatch'
    fill.style.backgroundColor = hex
    label.textContent = hex
    item.append(fill, label)
    return item
  })

  swatches.replaceChildren(...items)
  const gradientCount = countInput.valueAsNumber
  countValue.value = String(gradientCount)
  const ramp = samplePalette(base, rule, gradientCount, { space })
  const bands = ramp.map((color, index) => {
    const start = 100 * index / ramp.length
    const end = 100 * (index + 1) / ramp.length
    return `${hexColor(color)} ${start}% ${end}%`
  })
  const gradientImage = `linear-gradient(\n  90deg,\n  ${bands.join(',\n  ')}\n)`
  gradient.style.backgroundImage = gradientImage
  gradient.setAttribute('aria-label', `${ruleName} gradient in ${spaceInput.selectedOptions[0].textContent}`)

  gradientCode.textContent = `background-image: ${gradientImage};`
  swatchCode.textContent = swatchColors.join('\n')
  npmCode.textContent = [
    ...(typeof rule === 'string' ? [] : [
      '// Install the build used by this demo before running this code:',
      '// npm install https://kasparsj.github.io/color-theory/color-theory-preview-012c1c8.tgz',
      '',
    ]),
    "import { generatePalette, samplePalette } from 'color-theory'",
    '',
    `const base = [${base.join(', ')}]`,
    `const rule = ${JSON.stringify(rule, null, 2)}`,
    'const swatches = generatePalette(base, rule)',
    `const ramp = samplePalette(base, rule, ${gradientCount}, { space: ${JSON.stringify(space)} })`,
  ].join('\n')
  for (const status of copyStatuses) {
    status.textContent = ''
  }
}

for (const button of document.querySelectorAll('.copy-button')) {
  const code = document.getElementById(button.getAttribute('aria-controls'))
  const status = button.parentElement.querySelector('.copy-status')

  button.addEventListener('click', async () => {
    status.textContent = ''

    try {
      await navigator.clipboard.writeText(code.textContent)
      status.textContent = 'Copied'
    } catch {
      code.parentElement.focus({ preventScroll: true })
      const range = document.createRange()
      range.selectNodeContents(code)
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      status.textContent = 'Copy the selected text.'
    }
  })
}

baseInput.addEventListener('input', render)
ruleInput.addEventListener('change', render)
spaceInput.addEventListener('change', render)
countInput.addEventListener('input', render)
for (const group of ruleControls) {
  group.addEventListener('input', render)
}
render()
