export const fragranceDirections = Object.freeze({
  fresh: 'Свежие и цитрусовые',
  floral: 'Цветочные',
  woody: 'Древесные',
  fruity: 'Фруктовые',
  oriental: 'Восточные и пряные',
  gourmand: 'Сладкие и гурманские',
  discovery: 'Хочу попробовать новое',
})

// Each row explicitly assigns observed catalog labels to its reviewed directions.
// Aquatic, marine and aromatic/fougère labels belong to the broad fresh direction.
// Oud counts as woody, and vanilla and honey count as sweet.
const familyGroups = [
  [[], ['Aphrodisiac', 'Chypre', 'Leather', 'Test Family']],
  [['fresh'], ['Aromatic', 'Aromatic Aquatic', 'Aromatic Fougere', 'Aromatic Fougère',
    'Chypre Citrus', 'Citrus', 'Citrus Aromatic', 'Citruses', 'Fougere', 'Fresh Aquatic']],
  [['floral'], ['Floral', 'Floral Aldehyde', 'Floral Almond', 'Floral Musk', 'Floral Powdery',
    'Flower', 'Green Floral', 'Leather Floral', 'Powdery Floral', 'Rose Floral', 'White Floral']],
  [['woody'], ['Woody', 'Woody Musk', 'Woody Oud', 'Woody Tobacco']],
  [['fruity'], ['Chypre Fruity', 'Fruity', 'Fruity Boozy', 'Fruity Green']],
  [['oriental'], ['Amber Spicy', 'Oriental', 'Spicy']],
  [['gourmand'], ['Gourmand', 'Honey Tobacco', 'Vanilla']],
  [['fresh', 'woody'], ['Aromatic Woody', 'Citrus Woody', 'Marine Woody', 'Woody Aromatic']],
  [['fresh', 'oriental'], ['Amber Fougere', 'Aromatic Spicy']],
  [['fresh', 'fruity'], ['Fruity Aromatic']],
  [['floral', 'fruity'], ['Floral Fruity', 'Fruity Floral']],
  [['floral', 'woody'], ['Floral Woody Musk', 'Rose Oud', 'Woody Floral', 'Woody Floral Musk']],
  [['floral', 'oriental'], ['Amber Floral', 'Oriental Floral']],
  [['floral', 'gourmand'], ['Floral Gourmand', 'Floral Vanilla', 'Honey Floral']],
  [['fruity', 'oriental'], ['Amber Fruity']],
  [['fruity', 'gourmand'], ['Fruity Gourmand']],
  [['fruity', 'woody'], ['Fruity Woody', 'Woody Fruity']],
  [['oriental', 'gourmand'], ['Amber Gourmand', 'Amber Vanilla', 'Oriental Vanilla']],
  [['oriental', 'woody'], ['Amber Oud', 'Amber Woody', 'Oriental Woody', 'Woody Amber', 'Woody Spicy']],
  [['woody', 'gourmand'], ['Woody Gourmand']],
]

function normalizeFamily(value) {
  return value.normalize('NFC').trim().toLowerCase()
}

const reviewedFamilies = new Map(familyGroups.flatMap(([directions, names]) =>
  names.map((name) => [normalizeFamily(name), Object.freeze(directions)]),
))

const aliases = new Map([
  ['fougère', 'fougere'],
  ['amber fougère', 'amber fougere'],
])
const unmapped = Object.freeze([])

export function getFragranceDirections(family) {
  if (typeof family !== 'string') return unmapped
  const key = normalizeFamily(family)
  return reviewedFamilies.get(aliases.get(key) ?? key) ?? unmapped
}
