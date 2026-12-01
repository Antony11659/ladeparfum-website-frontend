import { bottleImages } from '../config/bottleImages.js'
import { fragranceDirections, getFragranceDirections } from '../config/fragranceFamilies.js'
import { normalizePerfumeId } from './favoritesStorage.js'
import { selectPerfumeImage } from './perfumeApi.js'

const genders = new Set(['W', 'M', 'U'])
const websiteVolumes = Object.keys(bottleImages).map(Number)
const collator = new Intl.Collator('ru', { sensitivity: 'base' })

function hasWebsiteVariant(variants) {
  return Array.isArray(variants) && variants.every((variant) => variant != null) &&
    websiteVolumes.some((volume) => {
      const variant = variants.find((item) => item.volume_ml === volume)
      return Number.isSafeInteger(variant?.id) && variant.id > 0
    })
}

function hasText(value) {
  return typeof value === 'string' && value.trim().length > 0
}

// Pass records from fetchPerfumes and preferences { gender: 'W'|'M'|'U'|'any', direction }.
// Use a fragranceDirections key for direction. An empty array means no eligible matches.
export function recommendPerfumes(records, preferences) {
  const { gender, direction } = preferences ?? {}
  if (!Array.isArray(records) || (!genders.has(gender) && gender !== 'any') ||
    typeof direction !== 'string' || !Object.hasOwn(fragranceDirections, direction)) return []

  const candidates = []
  for (const record of records) {
    if (!record || record.is_archived === true || !genders.has(record.gender)) continue
    if (gender !== 'any' && record.gender !== gender && record.gender !== 'U') continue

    const id = normalizePerfumeId(record.id)
    if (id === null || !/^\d+$/.test(String(record.id)) || !hasText(record.name) ||
      !hasText(record.brand?.name) || !Array.isArray(record.images) ||
      !hasWebsiteVariant(record.variants)) continue

    const discovery = direction === 'discovery'
    if (!discovery && !getFragranceDirections(record.fragrance_family).includes(direction)) continue

    candidates.push({
      id,
      brand: record.brand.name,
      name: record.name,
      gender: record.gender,
      fragranceFamily: hasText(record.fragrance_family) ? record.fragrance_family : null,
      matchedDirection: discovery ? null : fragranceDirections[direction],
      images: record.images,
      imageUrl: selectPerfumeImage(record.images) ?? null,
      productPath: `/product/${record.id}`,
    })
  }

  candidates.sort((a, b) =>
    Number(b.gender === gender) - Number(a.gender === gender) ||
    Number(Boolean(b.imageUrl)) - Number(Boolean(a.imageUrl)) ||
    collator.compare(a.brand, b.brand) ||
    collator.compare(a.name, b.name) ||
    a.id - b.id,
  )

  const results = []
  const seen = new Set()
  for (const candidate of candidates) {
    if (seen.has(candidate.id)) continue
    seen.add(candidate.id)
    results.push(candidate)
    if (results.length === 5) break
  }
  return results
}
