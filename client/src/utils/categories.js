// Icon name per gig category (see components/Icon.jsx).
// Unknown categories fall back to "other", so data can never inject a CSS class.
const ICONS = {
  design: 'palette',
  writing: 'pen',
  development: 'code',
  marketing: 'megaphone',
  video: 'video',
  music: 'music',
  tutoring: 'book',
  other: 'grid',
}

export function categoryKey(category) {
  const key = String(category ?? '').toLowerCase()
  return key in ICONS ? key : 'other'
}

export function categoryIconName(category) {
  return ICONS[categoryKey(category)]
}