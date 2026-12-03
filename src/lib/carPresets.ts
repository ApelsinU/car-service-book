import type { Car, CarPhotos } from '../types'
import { assetUrl } from './assetUrl'
import { createId } from './id'

export interface Dimension {
  label: string
  value: string
}

export type DimensionRef = 'width' | 'rearTrack' | 'length' | 'wheelbase'

export interface CarPreset {
  id: string
  make: string
  model: string
  code: string
  years: string
  body: string
  year: number
  engine: string
  power: string
  torque: string
  drive: string
  gearbox: string
  weight: string
  dimensions: Dimension[]
  /** Подмена подписей размерных линий (например, у мотоцикла нет колеи). */
  dimensionRefs?: Partial<Record<DimensionRef, string>>
  notes: string[]
  accent: string
}

/**
 * Справочник предустановленных моделей: из него создаются стартовые авто и
 * подтягиваются технические характеристики для совпавших марок/моделей.
 */
export const CAR_PRESETS: CarPreset[] = [
  {
    id: 'preset-bmw-e36',
    make: 'BMW',
    model: 'E36',
    code: 'E36',
    years: '1990 – 2000',
    body: 'КУПЕ / СЕДАН / УНИВЕРСАЛ',
    year: 1995,
    engine: '1.6 – 3.0 L I4 / I6',
    power: '102 – 321 HP',
    torque: '150 – 350 Nm',
    drive: 'ЗАДНИЙ ПРИВОД',
    gearbox: '5/6 МКПП · 4/5 АКПП',
    weight: '1,180 – 1,520 KG',
    dimensions: [
      { label: 'ДЛИНА', value: '4433 mm' },
      { label: 'ШИРИНА', value: '1717 mm' },
      { label: 'ВЫСОТА', value: '1434 mm' },
      { label: 'КОЛЁСНАЯ БАЗА', value: '2700 mm' },
      { label: 'ПЕРЕДНЯЯ КОЛЕЯ', value: '1416 mm' },
      { label: 'ЗАДНЯЯ КОЛЕЯ', value: '1418 mm' },
      { label: 'КЛИРЕНС', value: '120 mm' },
    ],
    notes: [
      'ВСЕ РАЗМЕРЫ УКАЗАНЫ В МИЛЛИМЕТРАХ',
      'КЛАССИЧЕСКОЕ ШАССИ 3-Й СЕРИИ, КОД E36',
      'РАЗМЕР ШИН ЗАВИСИТ ОТ КУЗОВА И ДВИГАТЕЛЯ',
      'СПРАВОЧНЫЕ ДАННЫЕ — ПРОВЕРЯЙТЕ ПО ВИН',
    ],
    accent: '#2f6da8',
  },
  {
    id: 'preset-mercedes-c207',
    make: 'Mercedes',
    model: 'C207',
    code: 'C207',
    years: '2009 – 2016',
    body: 'КУПЕ / КАБРИОЛЕТ E-КЛАССА',
    year: 2014,
    engine: '1.8 – 4.7 L I4 / V6 / V8',
    power: '184 – 408 HP',
    torque: '270 – 760 Nm',
    drive: 'ЗАДНИЙ / ПОЛНЫЙ ПРИВОД',
    gearbox: '6/7-СКОРОСТНАЯ АКПП',
    weight: '1,635 – 1,785 KG (ОЦЕНКА)',
    dimensions: [
      { label: 'ДЛИНА', value: '4826 mm' },
      { label: 'ШИРИНА', value: '1860 mm' },
      { label: 'ВЫСОТА', value: '1412 mm' },
      { label: 'КОЛЁСНАЯ БАЗА', value: '2760 mm' },
      { label: 'ПЕРЕДНЯЯ КОЛЕЯ', value: '1586 mm' },
      { label: 'ЗАДНЯЯ КОЛЕЯ', value: '1585 mm' },
      { label: 'КЛИРЕНС', value: '115 mm (ОЦЕНКА)' },
    ],
    notes: [
      'ВСЕ РАЗМЕРЫ УКАЗАНЫ В МИЛЛИМЕТРАХ',
      'ЦВЕТ: БРИЛЛИАНТОВЫЙ БЕЛЫЙ',
      'РЕКОМЕНДУЕМЫЙ РАЗМЕР ШИН: 245/40 R19',
      'СПРАВОЧНЫЕ ДАННЫЕ — ПРОВЕРЯЙТЕ ПО ВИН',
    ],
    accent: '#1f5f8b',
  },
  {
    id: 'preset-geely-atlas',
    make: 'Geely',
    model: 'Atlas',
    code: 'NL3',
    years: '2016 – 2022',
    body: 'КРОССОВЕР / ВНЕДОРОЖНИК',
    year: 2019,
    engine: '1.8 – 2.4 L I4',
    power: '133 – 238 HP',
    torque: '210 – 350 Nm',
    drive: 'ПЕРЕДНИЙ / ПОЛНЫЙ ПРИВОД',
    gearbox: '5/6 МКПП · 6/7 DCT',
    weight: '1,560 – 1,780 KG',
    dimensions: [
      { label: 'ДЛИНА', value: '4514 mm' },
      { label: 'ШИРИНА', value: '1831 mm' },
      { label: 'ВЫСОТА', value: '1694 mm' },
      { label: 'КОЛЁСНАЯ БАЗА', value: '2670 mm' },
      { label: 'ПЕРЕДНЯЯ КОЛЕЯ', value: '1590 mm' },
      { label: 'ЗАДНЯЯ КОЛЕЯ', value: '1590 mm' },
      { label: 'КЛИРЕНС', value: '185 mm' },
    ],
    notes: [
      'ВСЕ РАЗМЕРЫ УКАЗАНЫ В МИЛЛИМЕТРАХ',
      'КОД КУЗОВА NL3 / ПЛАТФОРМА BOYUE',
      'КЛИРЕНС ЗАВИСИТ ОТ КОМПЛЕКТАЦИИ',
      'СПРАВОЧНЫЕ ДАННЫЕ — ПРОВЕРЯЙТЕ ПО ВИН',
    ],
    accent: '#3b7a7f',
  },
  {
    id: 'preset-peugeot-301',
    make: 'Peugeot',
    model: '301',
    code: 'T9',
    years: '2012 – 2020',
    body: 'СЕДАН',
    year: 2016,
    engine: '1.2 – 1.6 L I4',
    power: '82 – 122 HP',
    torque: '118 – 200 Nm',
    drive: 'ПЕРЕДНИЙ ПРИВОД',
    gearbox: '5/6 МКПП · 6 АКПП',
    weight: '1,120 – 1,300 KG',
    dimensions: [
      { label: 'ДЛИНА', value: '4652 mm' },
      { label: 'ШИРИНА', value: '1815 mm' },
      { label: 'ВЫСОТА', value: '1480 mm' },
      { label: 'КОЛЁСНАЯ БАЗА', value: '2652 mm' },
      { label: 'ПЕРЕДНЯЯ КОЛЕЯ', value: '1505 mm' },
      { label: 'ЗАДНЯЯ КОЛЕЯ', value: '1495 mm' },
      { label: 'КЛИРЕНС', value: '140 mm' },
    ],
    notes: [
      'ВСЕ РАЗМЕРЫ УКАЗАНЫ В МИЛЛИМЕТРАХ',
      'БЮДЖЕТНЫЙ СЕДАН / ПЛАТФОРМА T9',
      'РАЗМЕР ШИН ЗАВИСИТ ОТ ДВИГАТЕЛЯ',
      'СПРАВОЧНЫЕ ДАННЫЕ — ПРОВЕРЯЙТЕ ПО ВИН',
    ],
    accent: '#4a6f9c',
  },
  {
    id: 'preset-kia-sorento',
    make: 'Kia',
    model: 'Sorento',
    code: 'UM',
    years: '2015 – 2020',
    body: 'КРОССОВЕР СРЕДНЕГО КЛАССА / ВНЕДОРОЖНИК',
    year: 2018,
    engine: '2.2 L CRDi I4',
    power: '197 HP',
    torque: '436 Nm',
    drive: 'ПОЛНЫЙ ПРИВОД',
    gearbox: '6-СКОРОСТНАЯ АКПП',
    weight: '1,820 – 1,985 KG',
    dimensions: [
      { label: 'ДЛИНА', value: '4780 mm' },
      { label: 'ШИРИНА', value: '1890 mm' },
      { label: 'ВЫСОТА', value: '1685 mm' },
      { label: 'КОЛЁСНАЯ БАЗА', value: '2780 mm' },
      { label: 'ПЕРЕДНЯЯ КОЛЕЯ', value: '1625 mm' },
      { label: 'ЗАДНЯЯ КОЛЕЯ', value: '1630 mm' },
      { label: 'КЛИРЕНС', value: '185 mm' },
    ],
    notes: [
      'ВСЕ РАЗМЕРЫ УКАЗАНЫ В МИЛЛИМЕТРАХ',
      'ТРЕТЬЕ ПОКОЛЕНИЕ / ПЛАТФОРМА UM',
      'РАЗМЕР ШИН ЗАВИСИТ ОТ КОМПЛЕКТАЦИИ',
      'СПРАВОЧНЫЕ ДАННЫЕ — ПРОВЕРЯЙТЕ ПО ВИН',
    ],
    accent: '#3f6f8f',
  },
  {
    id: 'preset-yamaha-mt07',
    make: 'Yamaha',
    model: 'MT-07',
    code: 'MT07',
    years: '2014 – 2020',
    body: 'НЕЙКЕД / УЛИЧНЫЙ МОТОЦИКЛ',
    year: 2018,
    engine: '689 CC PARALLEL-TWIN',
    power: '73 HP',
    torque: '68 Nm',
    drive: 'ЦЕПЬ',
    gearbox: '6-СКОРОСТНАЯ МКПП',
    weight: '182 KG (С ЖИДКОСТЯМИ)',
    dimensions: [
      { label: 'ДЛИНА', value: '2085 mm' },
      { label: 'ШИРИНА', value: '800 mm' },
      { label: 'ВЫСОТА', value: '1115 mm' },
      { label: 'КОЛЁСНАЯ БАЗА', value: '1400 mm' },
      { label: 'ПЕРЕДНЯЯ ШИНА', value: '120/70 ZR17' },
      { label: 'ЗАДНЯЯ ШИНА', value: '180/55 ZR17' },
      { label: 'КЛИРЕНС', value: '140 mm' },
    ],
    dimensionRefs: { rearTrack: 'ЗАДНЯЯ ШИНА' },
    notes: [
      'ВСЕ РАЗМЕРЫ УКАЗАНЫ В МИЛЛИМЕТРАХ',
      'РАЗМЕРЫ ШИН ЗАВОДСКИЕ',
      'ВЕС С ЖИДКОСТЯМИ ЗАВИСИТ ОТ КОМПЛЕКТАЦИИ',
      'СПРАВОЧНЫЕ ДАННЫЕ — ПРОВЕРЯЙТЕ ПО ВИН',
    ],
    accent: '#2b6cb0',
  },
]

/** Папки вырезанных видов в public/assets/car-banners (исходники не меняются). */
const BANNER_DIRS: Record<string, string> = {
  'preset-bmw-e36': 'bmw-e36',
  'preset-mercedes-c207': 'mercedes-w212',
  'preset-geely-atlas': 'geely-atlas',
  'preset-peugeot-301': 'peugeout-301',
  'preset-kia-sorento': 'kia-sorento',
  'preset-yamaha-mt07': 'yamaha-xj900s',
}

/** Резервные виды авто для моделей без собственных изображений. */
export const DEFAULT_PHOTOS_DIR = 'default'

/** Стандартные виды-заглушки: используются для новых авто и неизвестных моделей. */
export function defaultPhotos(): CarPhotos {
  const view = (name: string) =>
    assetUrl(`/assets/car-banners/${DEFAULT_PHOTOS_DIR}/${name}.webp`)

  return {
    main: view('main'),
    front: view('front'),
    rear: view('rear'),
    profile: view('profile'),
    top: view('top'),
  }
}

/** Стандартные виды автомобиля для шаблона фотографий. */
export function presetPhotos(preset: CarPreset): CarPhotos {
  const dir = BANNER_DIRS[preset.id]
  if (!dir) return {}

  const view = (name: string) => assetUrl(`/assets/car-banners/${dir}/${name}.webp`)

  return {
    main: view('main'),
    front: view('front'),
    rear: view('rear'),
    profile: view('profile'),
    top: view('top'),
  }
}

/** Пресеты, у которых есть цветная версия главного фото (main-colored.webp). */
const COLORED_MAIN_IDS = new Set([
  'preset-bmw-e36',
  'preset-mercedes-c207',
  'preset-geely-atlas',
  'preset-peugeot-301',
  'preset-kia-sorento',
  'preset-yamaha-mt07',
])

/** Главное фото пресета: схематическое или цветное (если оно есть). */
export function presetHeroPhoto(preset: CarPreset, colored = false): string | undefined {
  const dir = BANNER_DIRS[preset.id]
  if (!dir || (colored && !COLORED_MAIN_IDS.has(preset.id))) return undefined

  return assetUrl(`/assets/car-banners/${dir}/${colored ? 'main-colored' : 'main'}.webp`)
}

/** Значение размерной линии с учётом подмены подписи (например, колея → шина). */
export function presetDimension(preset: CarPreset, ref: DimensionRef): string {
  const defaultLabels: Record<DimensionRef, string> = {
    width: 'ШИРИНА',
    rearTrack: 'ЗАДНЯЯ КОЛЕЯ',
    length: 'ДЛИНА',
    wheelbase: 'КОЛЁСНАЯ БАЗА',
  }
  const label = preset.dimensionRefs?.[ref] ?? defaultLabels[ref]
  return preset.dimensions.find((item) => item.label === label)?.value ?? '—'
}

/** Баннер с реальным видом авто для бейджа, либо null. */
export function getPresetBanner(make: string, model: string): string | null {
  const preset = CAR_PRESETS.find(
    (item) => normalized(`${item.make}${item.model}`) === normalized(`${make}${model}`),
  )
  return preset ? (presetPhotos(preset).main ?? null) : null
}

const FALLBACK: CarPreset = {
  id: '',
  make: '',
  model: '',
  code: '—',
  years: '—',
  body: 'СЕРВИСНОЕ ДОСЬЕ',
  year: new Date().getFullYear(),
  engine: '—',
  power: '—',
  torque: '—',
  drive: '—',
  gearbox: '—',
  weight: '—',
  dimensions: [],
  notes: ['СПРАВОЧНЫЕ ДАННЫЕ — ПРОВЕРЯЙТЕ ПО ВИН'],
  accent: '#1f5f8b',
}

function normalized(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]/g, '')
}

/** Возвращает хардкод-спецификацию для авто из гаража. */
export function getPreset(
  car: Pick<Car, 'id' | 'make' | 'model' | 'year' | 'presetId'>,
): CarPreset {
  return (
    CAR_PRESETS.find(
      (preset) =>
        preset.id === car.presetId ||
        preset.id === car.id ||
        normalized(`${preset.make}${preset.model}`) === normalized(`${car.make}${car.model}`),
    ) ?? { ...FALLBACK, make: car.make, model: car.model, year: car.year }
  )
}

/** Шаблонная запись гаража для предустановленной модели. */
export function presetToCar(preset: CarPreset, garageId: string): Car {
  return {
    id: createId(),
    garageId,
    presetId: preset.id,
    make: preset.make,
    model: preset.model,
    year: preset.year,
    plate: '',
    vin: '',
    mileage: 0,
    createdAt: new Date().toISOString(),
    photos: presetPhotos(preset),
  }
}
