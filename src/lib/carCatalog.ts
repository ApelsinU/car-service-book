import catalog from '../data/car-catalog.json'
import { assetUrl } from './assetUrl'
import { defaultPhotos, getPresetBanner } from './carPresets'

/** Значение в <select>, означающее «ввести вручную». */
export const CUSTOM_OPTION = '__custom__'

export interface CarMake {
  name: string
  slug: string
  models: string[]
}

export const MAKES: CarMake[] = catalog.makes.map((make) => ({
  name: make.name,
  slug: make.slug,
  models: make.models,
}))

export const MAKE_NAMES: string[] = MAKES.map((make) => make.name)

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/&/g, 'and')
    .replace(/[\s/\\]+/g, '-')
    .replace(/[^a-z0-9-]+/g, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** Псевдонимы для имён марок, которые в каталоге называются иначе. */
const MAKE_ALIASES: Record<string, string> = {
  mercedes: 'mercedes-benz',
  merc: 'mercedes-benz',
}

/** Марка из каталога или null, если её там нет. Сравнение без учёта регистра. */
export function findMake(name: string): CarMake | null {
  const query = name.trim().toLowerCase()
  if (!query) return null
  const canonical = MAKE_ALIASES[query] ?? query
  return MAKES.find((make) => make.name.toLowerCase() === canonical) ?? null
}

/** Модели выбранной марки. Пустой массив, если марка не из каталога. */
export function modelsOf(makeName: string): string[] {
  return findMake(makeName)?.models ?? []
}

/** Есть ли модель в каталоге у этой марки. */
export function hasModel(makeName: string, modelName: string): boolean {
  const query = modelName.trim().toLowerCase()
  if (!query) return false
  return modelsOf(makeName).some((model) => model.toLowerCase() === query)
}

/** Марки, для которых в public/assets/car-models есть логотип. */
const BRAND_LOGO_SLUGS = new Set(['bmw', 'kia', 'mercedes-benz'])

/** Цветной логотип марки из cardog-ai/icons, либо null (тогда рисуем букву). */
export function getBrandLogo(makeName: string): string | null {
  const make = findMake(makeName)
  return make && BRAND_LOGO_SLUGS.has(make.slug)
    ? assetUrl(`/assets/car-models/${make.slug}.svg`)
    : null
}

/**
 * Баннер автомобиля.
 *
 * Точное совпадение марка + модель -> баннер модели;
 * любое другое авто -> резервный баннер из папки default.
 */
export function getCarBanner(makeName: string, modelName: string): string | null {
  const presetBanner = getPresetBanner(makeName, modelName)
  if (presetBanner) return presetBanner

  return defaultPhotos().main ?? null
}
