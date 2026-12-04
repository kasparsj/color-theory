import { generatePalette, samplePalette } from '../../dist/index.js'

const baseInput = document.querySelector('#base')
const ruleInput = document.querySelector('#rule')
const spaceInput = document.querySelector('#space')
const countInput = document.querySelector('#gradient-count')
const countValue = document.querySelector('#gradient-count-value')
const swatches = document.querySelector('#swatches')
const gradient = document.querySelector('#gradient')
const copyStatus = document.querySelector('#copy-status')
const copyFallback = document.querySelector('#copy-fallback')
const copyValues = {}

function hexColor(rgb) {
  return '#' + rgb.map(channel => Math.round(channel).toString(16).padStart(2, '0')).join('')
}

function render() {
  const base = baseInput.value.slice(1).match(/../g).map(channel => Number.parseInt(channel, 16))
  const rule = ruleInput.value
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
  const gradientImage = `linear-gradient(90deg, ${bands.join(', ')})`
  gradient.style.backgroundImage = gradientImage
  gradient.setAttribute('aria-label', `${rule} gradient in ${spaceInput.selectedOptions[0].textContent}`)

  copyValues.css = `background-image: ${gradientImage};`
  copyValues.hex = swatchColors.join('\n')
  copyValues.javascript = [
    "import { generatePalette, samplePalette } from 'color-theory'",
    '',
    `const base = [${base.join(', ')}]`,
    `const rule = ${JSON.stringify(rule)}`,
    'const swatches = generatePalette(base, rule)',
    `const ramp = samplePalette(base, rule, ${gradientCount}, { space: ${JSON.stringify(space)} })`,
  ].join('\n')
  copyStatus.textContent = ''
  copyFallback.hidden = true
}

for (const button of document.querySelectorAll('[data-copy]')) {
  button.addEventListener('click', async () => {
    const value = copyValues[button.dataset.copy]
    copyStatus.textContent = ''
    copyFallback.hidden = true

    try {
      await navigator.clipboard.writeText(value)
      copyStatus.textContent = 'Copied to clipboard.'
    } catch {
      copyStatus.textContent = 'Clipboard unavailable. Copy the selected text.'
      copyFallback.value = value
      copyFallback.hidden = false
      copyFallback.focus()
      copyFallback.select()
    }
  })
}

baseInput.addEventListener('input', render)
ruleInput.addEventListener('change', render)
spaceInput.addEventListener('change', render)
countInput.addEventListener('input', render)
render()
