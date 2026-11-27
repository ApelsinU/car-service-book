import catalog from '../data/car-catalog.json'
import { assetUrl } from './assetUrl'
import { getPresetBanner } from './carPresets'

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

/** Цветной логотип марки из cardog-ai/icons, либо null. */
export function getBrandLogo(makeName: string): string | null {
  const make = findMake(makeName)
  return make ? assetUrl(`/assets/car-brands/${make.slug}.svg`) : null
}

/**
 * Баннер автомобиля.
 *
 * Точное совпадение марка + модель -> баннер модели;
 * известная марка, но модель не из каталога -> баннер марки;
 * всё остальное -> null.
 */
export function getCarBanner(makeName: string, modelName: string): string | null {
  const presetBanner = getPresetBanner(makeName, modelName)
  if (presetBanner) return presetBanner

  const make = findMake(makeName)
  if (!make) return null

  const model = modelName.trim()
  if (model && hasModel(make.name, model)) {
    return assetUrl(`/assets/car-banners/${make.slug}--${slugify(model)}.svg`)
  }

  return assetUrl(`/assets/car-banners/${make.slug}.svg`)
}
