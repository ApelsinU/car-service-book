export type PhotoSlot = 'main' | 'front' | 'rear' | 'profile' | 'top'

export type CarPhotos = Partial<Record<PhotoSlot, string>>

export type GarageKind = 'personal' | 'family'

/**
 * Гараж. У пользователя ровно один личный гараж; семейные гаражи создаются
 * отдельно и дают доступ перечисленным email.
 */
export interface Garage {
  id: string
  kind: GarageKind
  /** Пользователь, создавший гараж. */
  ownerId: string
  name: string
  /** Email участников семейного гаража (в личном всегда пусто). */
  memberEmails: string[]
  /** Предустановленные авто уже создавались в этом гараже. */
  presetsSeeded: boolean
  createdAt: string
}

export interface Car {
  id: string
  /** Гараж, в котором авто было создано (домашний гараж). */
  garageId: string
  /** id пресета из CAR_PRESETS, если модель совпала с каталогом. */
  presetId?: string
  make: string
  model: string
  year: number
  plate: string
  vin: string
  mileage: number
  createdAt: string
  photos?: CarPhotos
  /**
   * Семейные гаражи, где показывается это же авто. Копий нет: любые правки
   * карточки сразу видны и владельцу, и участникам семейного гаража.
   */
  sharedGarageIds?: string[]
}

export interface WorkPart {
  id: string
  name: string
  article: string
  analog: string
  quantity: number
  unitPrice: number
}

export interface WorkEntry {
  id: string
  carId: string
  date: string
  mileage: number
  title: string
  stationName: string
  stationAddress: string
  note: string
  parts: WorkPart[]
  workPrice: number
  createdAt: string
}

export interface Reminder {
  id: string
  carId: string
  title: string
  dueDate: string
  dueMileage: number | null
  done: boolean
  createdAt: string
}

export interface MoneySplit {
  parts: number
  work: number
  total: number
}

export interface YearTotal extends MoneySplit {
  year: number
}

export interface CarTotal extends MoneySplit {
  carId: string
  label: string
  entries: number
}

export interface StationTotal extends MoneySplit {
  stationName: string
  entries: number
}
