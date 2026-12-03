import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { DEMO_USER_ID, useAuthStore } from '../auth/authStore'
import garageSeed from '../data/garage-seed.json'
import { assetUrl } from '../lib/assetUrl'
import {
  CAR_PRESETS,
  defaultPhotos,
  presetPhotos,
  presetToCar,
  type CarPreset,
} from '../lib/carPresets'
import { createId } from '../lib/id'
import type { Car, CarPhotos, Garage, PhotoSlot, Reminder, WorkEntry } from '../types'

type CarInput = Omit<
  Car,
  'id' | 'createdAt' | 'garageId' | 'presetId' | 'sharedGarageIds'
>
type CarPatch = Partial<Omit<Car, 'id' | 'garageId'>>
type EntryInput = Omit<WorkEntry, 'id' | 'createdAt'>
type EntryPatch = Partial<Omit<WorkEntry, 'id'>>
type ReminderInput = Omit<Reminder, 'id' | 'createdAt' | 'done'>
type ReminderPatch = Partial<Omit<Reminder, 'id'>>

export interface FamilyGarageInput {
  ownerId: string
  name: string
  /** Email пользователей, которым будет доступен семейный гараж. */
  memberEmails: string[]
}

interface SeededGarage {
  cars: Car[]
  entries: WorkEntry[]
  reminders: Reminder[]
  activeCarId: string | null
}

/** Старое (общее) хранилище до появления отдельного гаража у пользователя. */
type PersistedCar = Omit<Car, 'garageId'> & { garageId?: string }

interface PersistedGarageState {
  garages?: Garage[]
  cars?: PersistedCar[]
  entries?: WorkEntry[]
  reminders?: Reminder[]
  activeCarId?: string | null
  presetsSeeded?: boolean
}

interface NormalizedGarageState {
  garages: Garage[]
  cars: Car[]
  entries: WorkEntry[]
  reminders: Reminder[]
  activeCarId: string | null
}

const STORE_VERSION = 11

const DEMO_GARAGE_ID = 'garage-demo-user'

function normalizedName(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]/g, '')
}

/** Пресет, соответствующий авто. Нужен, чтобы подтянуть фото и характеристики. */
function presetFor(car: {
  id?: string
  presetId?: string
  make: string
  model: string
}): CarPreset | undefined {
  const makeModel = normalizedName(`${car.make}${car.model}`)

  return CAR_PRESETS.find(
    (preset) =>
      preset.id === car.presetId ||
      preset.id === car.id ||
      normalizedName(`${preset.make}${preset.model}`) === makeModel,
  )
}

/** Пользовательские авто, которые больше не должны появляться в гараже. */
function isRemovedCar(car: Pick<Car, 'make' | 'model'>): boolean {
  const make = car.make.trim().toLowerCase()
  const model = car.model.trim().toLowerCase()
  return make === 'ford' && model === 'fusion'
}

/** Старые пути ассетов из localStorage, которые после рефакторинга переехали. */
function isLegacyAsset(path: string): boolean {
  return path.includes('assets/banner-views/') || path.includes('assets/car-brands/')
}

function withPresetPhotos(car: Car): Car {
  const preset = presetFor(car)
  const userPhotos = Object.fromEntries(
    Object.entries(car.photos ?? {}).filter(([, path]) => !isLegacyAsset(path)),
  ) as CarPhotos

  if (!preset) {
    return { ...car, photos: { ...defaultPhotos(), ...userPhotos } }
  }

  // Виды берём из car-banners, пользовательские слоты сохраняем поверх.
  return { ...car, photos: { ...presetPhotos(preset), ...userPhotos } }
}

function normalizeCarForGarage(car: PersistedCar, garageId: string): Car {
  const preset = presetFor(car)

  return withPresetPhotos({
    ...car,
    garageId,
    presetId:
      car.presetId ??
      (car.id.startsWith('preset-') ? car.id : undefined) ??
      preset?.id,
    photos: car.photos ?? {},
  })
}

function uniqueById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>()
  return items.filter((item) => {
    if (seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })
}

/** Стартовые данные демо-аккаунта (в том числе GitHub Pages). */
function seededDemoGarage(garageId: string): SeededGarage {
  return {
    cars: garageSeed.cars.map((car) => {
      const preset = presetFor(car)

      return {
        ...car,
        garageId,
        presetId: preset?.id,
        photos: Object.fromEntries(
          Object.entries(car.photos ?? {}).map(([slot, path]) => [slot, assetUrl(path)]),
        ) as CarPhotos,
      }
    }) as Car[],
    entries: garageSeed.entries as WorkEntry[],
    reminders: garageSeed.reminders as Reminder[],
    activeCarId: garageSeed.activeCarId,
  }
}

/** Шесть предустановленных авто для нового личного гаража. */
function presetGarage(garageId: string): SeededGarage {
  const cars = CAR_PRESETS.map((preset) => presetToCar(preset, garageId))

  return {
    cars,
    entries: [],
    reminders: [],
    activeCarId: cars[0]?.id ?? null,
  }
}

function seedForUser(userId: string, garageId: string): SeededGarage {
  return userId === DEMO_USER_ID ? seededDemoGarage(garageId) : presetGarage(garageId)
}

function createPersonalGarage(userId: string): Garage {
  return {
    id: createId(),
    kind: 'personal',
    ownerId: userId,
    name: 'Личный гараж',
    memberEmails: [],
    presetsSeeded: false,
    createdAt: new Date().toISOString(),
  }
}

function normalizedGarages(rawGarages: Garage[]): Garage[] {
  const seen = new Set<string>()
  const garages: Garage[] = []

  for (const garage of rawGarages) {
    if (!garage || typeof garage.id !== 'string' || seen.has(garage.id)) continue

    seen.add(garage.id)
    garages.push({
      ...garage,
      kind: garage.kind === 'family' ? 'family' : 'personal',
      name: garage.name?.trim() || 'Личный гараж',
      memberEmails: [...new Set((garage.memberEmails ?? []).map((email) => email.trim().toLowerCase()))].filter(
        Boolean,
      ),
      presetsSeeded: garage.presetsSeeded ?? true,
    })
  }

  return garages
}

/**
 * Приводит сохранённое состояние к актуальной модели: у каждого авто есть
 * домашний гараж, записи ссылаются только на существующие авто.
 */
function normalizeGarageState(
  source: PersistedGarageState,
  userId: string,
): NormalizedGarageState {
  const garages = normalizedGarages(source.garages ?? [])
  const fallbackGarage =
    garages.find((garage) => garage.kind === 'personal' && garage.ownerId === userId) ??
    garages.find((garage) => garage.kind === 'personal')

  const cars: Car[] = []
  for (const raw of source.cars ?? []) {
    if (isRemovedCar(raw)) continue

    const garageId =
      raw.garageId && garages.some((garage) => garage.id === raw.garageId)
        ? raw.garageId
        : fallbackGarage?.id
    if (!garageId) continue

    cars.push(normalizeCarForGarage(raw, garageId))
  }

  const carIds = new Set(cars.map((car) => car.id))
  const entries = uniqueById(source.entries ?? []).filter((entry) => carIds.has(entry.carId))
  const reminders = uniqueById(source.reminders ?? []).filter((reminder) =>
    carIds.has(reminder.carId),
  )
  const activeCarId =
    source.activeCarId && carIds.has(source.activeCarId)
      ? source.activeCarId
      : (cars[0]?.id ?? null)

  return { garages, cars, entries, reminders, activeCarId }
}

/**
 * Миграция старого общего гаража. Все авто из localStorage привязываем к
 * личному гаражу текущего пользователя — восстановить их владельцев невозможно.
 */
function migrateLegacyGarage(previous: PersistedGarageState): NormalizedGarageState {
  const userId = useAuthStore.getState().currentUserId ?? DEMO_USER_ID
  const legacyCars = (previous.cars ?? []).filter((car) => !isRemovedCar(car))
  const garage: Garage = {
    id: createId(),
    kind: 'personal',
    ownerId: userId,
    name: 'Личный гараж',
    memberEmails: [],
    presetsSeeded: legacyCars.length > 0,
    createdAt: new Date().toISOString(),
  }

  return normalizeGarageState(
    {
      garages: [garage],
      cars: legacyCars,
      entries: previous.entries ?? [],
      reminders: previous.reminders ?? [],
      activeCarId: previous.activeCarId ?? null,
    },
    userId,
  )
}

export interface GarageState {
  garages: Garage[]
  cars: Car[]
  entries: WorkEntry[]
  reminders: Reminder[]
  activeCarId: string | null
  hasHydrated: boolean

  setActiveCar: (id: string | null) => void
  setHasHydrated: (value: boolean) => void

  /** Создаёт личный гараж пользователя при первом входе и возвращает его id. */
  ensureUserGarage: (userId: string) => string
  createFamilyGarage: (input: FamilyGarageInput) => string
  /** Добавляет существующее авто в семейный гараж (без копирования). */
  addCarToFamilyGarage: (familyGarageId: string, carId: string) => void
  removeCarFromFamilyGarage: (familyGarageId: string, carId: string) => void
  removeGarage: (garageId: string) => void

  addCar: (car: CarInput) => string
  updateCar: (id: string, patch: CarPatch) => void
  removeCar: (id: string) => void
  setCarPhoto: (carId: string, slot: PhotoSlot, dataUrl: string) => void

  addEntry: (entry: EntryInput) => string
  addEntries: (entries: EntryInput[]) => WorkEntry[]
  updateEntry: (id: string, patch: EntryPatch) => void
  removeEntry: (id: string) => void

  addReminder: (reminder: ReminderInput) => string
  updateReminder: (id: string, patch: ReminderPatch) => void
  toggleReminder: (id: string) => void
  removeReminder: (id: string) => void
}

const initialGarage = seededDemoGarage(DEMO_GARAGE_ID)
const initialGarages: Garage[] = [
  {
    id: DEMO_GARAGE_ID,
    kind: 'personal',
    ownerId: DEMO_USER_ID,
    name: 'Личный гараж',
    memberEmails: [],
    presetsSeeded: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
]

export const useGarageStore = create<GarageState>()(
  persist(
    (set, get) => ({
      garages: initialGarages,
      cars: initialGarage.cars,
      entries: initialGarage.entries,
      reminders: initialGarage.reminders,
      activeCarId: initialGarage.activeCarId,
      hasHydrated: false,

      setActiveCar: (activeCarId) => set({ activeCarId }),

      setHasHydrated: (hasHydrated) => set({ hasHydrated }),

      ensureUserGarage: (userId) => {
        const existing = get().garages.find(
          (garage) => garage.kind === 'personal' && garage.ownerId === userId,
        )

        if (existing) {
          const garageCars = get().cars.filter((car) => car.garageId === existing.id)
          const activeCarId =
            get().activeCarId && garageCars.some((car) => car.id === get().activeCarId)
              ? get().activeCarId
              : (garageCars[0]?.id ?? null)

          if (!existing.presetsSeeded) {
            const seed = seedForUser(userId, existing.id)
            set((state) => ({
              garages: state.garages.map((garage) =>
                garage.id === existing.id ? { ...garage, presetsSeeded: true } : garage,
              ),
              cars: [...state.cars, ...seed.cars],
              entries: [...state.entries, ...seed.entries],
              reminders: [...state.reminders, ...seed.reminders],
              activeCarId: activeCarId ?? seed.activeCarId,
            }))
            return existing.id
          }

          if (activeCarId !== get().activeCarId) set({ activeCarId })
          return existing.id
        }

        const garage = createPersonalGarage(userId)
        const seed = seedForUser(userId, garage.id)

        set((state) => ({
          garages: [...state.garages, { ...garage, presetsSeeded: true }],
          cars: [...state.cars, ...seed.cars],
          entries: [...state.entries, ...seed.entries],
          reminders: [...state.reminders, ...seed.reminders],
          // Не оставляем активным авто предыдущего пользователя.
          activeCarId: seed.activeCarId ?? seed.cars[0]?.id ?? null,
        }))

        return garage.id
      },

      createFamilyGarage: ({ ownerId, name, memberEmails }) => {
        const id = createId()
        const garage: Garage = {
          id,
          kind: 'family',
          ownerId,
          name: name.trim() || 'Семейный гараж',
          memberEmails: [
            ...new Set(memberEmails.map((email) => email.trim().toLowerCase()).filter(Boolean)),
          ],
          presetsSeeded: true,
          createdAt: new Date().toISOString(),
        }

        set((state) => ({ garages: [...state.garages, garage] }))

        return id
      },

      addCarToFamilyGarage: (familyGarageId, carId) =>
        set((state) => {
          const familyGarage = state.garages.find(
            (garage) => garage.id === familyGarageId && garage.kind === 'family',
          )
          if (!familyGarage || !state.cars.some((car) => car.id === carId)) return state

          return {
            cars: state.cars.map((car) =>
              car.id === carId
                ? {
                    ...car,
                    sharedGarageIds: [
                      ...new Set([...(car.sharedGarageIds ?? []), familyGarageId]),
                    ],
                  }
                : car,
            ),
          }
        }),

      removeCarFromFamilyGarage: (familyGarageId, carId) =>
        set((state) => ({
          cars: state.cars.map((car) => {
            if (car.id !== carId || !car.sharedGarageIds?.includes(familyGarageId)) return car

            const sharedGarageIds = car.sharedGarageIds.filter(
              (garageId) => garageId !== familyGarageId,
            )
            return sharedGarageIds.length > 0
              ? { ...car, sharedGarageIds }
              : { ...car, sharedGarageIds: undefined }
          }),
        })),

      removeGarage: (garageId) =>
        set((state) => {
          const garageCarIds = new Set(
            state.cars.filter((car) => car.garageId === garageId).map((car) => car.id),
          )

          return {
            garages: state.garages.filter((garage) => garage.id !== garageId),
            cars: state.cars
              .filter((car) => car.garageId !== garageId)
              .map((car) => {
                if (!car.sharedGarageIds?.includes(garageId)) return car

                const sharedGarageIds = car.sharedGarageIds.filter((id) => id !== garageId)
                return sharedGarageIds.length > 0
                  ? { ...car, sharedGarageIds }
                  : { ...car, sharedGarageIds: undefined }
              }),
            entries: state.entries.filter((entry) => !garageCarIds.has(entry.carId)),
            reminders: state.reminders.filter((reminder) => !garageCarIds.has(reminder.carId)),
            activeCarId:
              state.activeCarId && garageCarIds.has(state.activeCarId)
                ? null
                : state.activeCarId,
          }
        }),

      addCar: (car) => {
        const userId = useAuthStore.getState().currentUserId
        if (!userId) throw new Error('Нет активного пользователя')

        const garageId = get().ensureUserGarage(userId)
        const id = createId()
        const createdAt = new Date().toISOString()
        const preset = presetFor(car)
        const photos = preset ? presetPhotos(preset) : defaultPhotos()

        set((state) => ({
          cars: [
            ...state.cars,
            {
              ...car,
              id,
              createdAt,
              garageId,
              presetId: preset?.id,
              photos: { ...photos, ...car.photos },
            },
          ],
          activeCarId: state.activeCarId ?? id,
        }))

        return id
      },

      updateCar: (id, patch) =>
        set((state) => ({
          cars: state.cars.map((car) => (car.id === id ? { ...car, ...patch } : car)),
        })),

      removeCar: (id) =>
        set((state) => ({
          cars: state.cars.filter((car) => car.id !== id),
          entries: state.entries.filter((entry) => entry.carId !== id),
          reminders: state.reminders.filter((reminder) => reminder.carId !== id),
          activeCarId: state.activeCarId === id ? null : state.activeCarId,
        })),

      setCarPhoto: (carId, slot, dataUrl) =>
        set((state) => ({
          cars: state.cars.map((car) =>
            car.id === carId ? { ...car, photos: { ...car.photos, [slot]: dataUrl } } : car,
          ),
        })),

      addEntry: (entry) => {
        const id = createId()
        const createdAt = new Date().toISOString()

        set((state) => ({
          entries: [...state.entries, { ...entry, id, createdAt }],
          cars: state.cars.map((car) =>
            car.id === entry.carId && entry.mileage > car.mileage
              ? { ...car, mileage: entry.mileage }
              : car,
          ),
        }))

        return id
      },

      addEntries: (entries) => {
        if (entries.length === 0) return []

        const createdAt = new Date().toISOString()
        const created = entries.map((entry) => ({ ...entry, id: createId(), createdAt }))
        const maxMileage = new Map<string, number>()
        for (const entry of created) {
          maxMileage.set(entry.carId, Math.max(maxMileage.get(entry.carId) ?? 0, entry.mileage))
        }

        set((state) => ({
          entries: [...state.entries, ...created],
          cars: state.cars.map((car) => {
            const mileage = maxMileage.get(car.id)
            return mileage && mileage > car.mileage ? { ...car, mileage } : car
          }),
        }))

        return created
      },

      updateEntry: (id, patch) =>
        set((state) => ({
          entries: state.entries.map((entry) =>
            entry.id === id ? { ...entry, ...patch } : entry,
          ),
        })),

      removeEntry: (id) =>
        set((state) => ({
          entries: state.entries.filter((entry) => entry.id !== id),
        })),

      addReminder: (reminder) => {
        const id = createId()
        const createdAt = new Date().toISOString()

        set((state) => ({
          reminders: [...state.reminders, { ...reminder, id, createdAt, done: false }],
        }))

        return id
      },

      updateReminder: (id, patch) =>
        set((state) => ({
          reminders: state.reminders.map((reminder) =>
            reminder.id === id ? { ...reminder, ...patch } : reminder,
          ),
        })),

      toggleReminder: (id) =>
        set((state) => ({
          reminders: state.reminders.map((reminder) =>
            reminder.id === id ? { ...reminder, done: !reminder.done } : reminder,
          ),
        })),

      removeReminder: (id) =>
        set((state) => ({
          reminders: state.reminders.filter((reminder) => reminder.id !== id),
        })),
    }),
    {
      name: 'car-service-book',
      version: STORE_VERSION,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        garages: state.garages,
        cars: state.cars,
        entries: state.entries,
        reminders: state.reminders,
        activeCarId: state.activeCarId,
      }),
      migrate: (persisted, version) => {
        const previous = (persisted ?? {}) as PersistedGarageState
        const userId = useAuthStore.getState().currentUserId ?? DEMO_USER_ID

        if (version >= STORE_VERSION && Array.isArray(previous.garages)) {
          return normalizeGarageState(previous, userId)
        }

        return migrateLegacyGarage(previous)
      },
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true)
      },
    },
  ),
)
