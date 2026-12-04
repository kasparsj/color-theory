import { generatePalette, samplePalette } from '../../dist/index.js'

const baseInput = document.querySelector('#base')
const ruleInput = document.querySelector('#rule')
const spaceInput = document.querySelector('#space')
const countInput = document.querySelector('#gradient-count')
const countValue = document.querySelector('#gradient-count-value')
const swatches = document.querySelector('#swatches')
const gradient = document.querySelector('#gradient')

function hexColor(rgb) {
  return '#' + rgb.map(channel => Math.round(channel).toString(16).padStart(2, '0')).join('')
}

function render() {
  const base = baseInput.value.slice(1).match(/../g).map(channel => Number.parseInt(channel, 16))
  const rule = ruleInput.value
  const space = spaceInput.value
  const items = generatePalette(base, rule).map(rgb => {
    const hex = hexColor(rgb)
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
  gradient.style.backgroundImage = `linear-gradient(90deg, ${bands.join(', ')})`
  gradient.setAttribute('aria-label', `${rule} gradient in ${spaceInput.selectedOptions[0].textContent}`)
}

baseInput.addEventListener('input', render)
ruleInput.addEventListener('change', render)
spaceInput.addEventListener('change', render)
countInput.addEventListener('input', render)
render()
