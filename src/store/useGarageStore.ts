import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import garageSeed from '../data/garage-seed.json'
import { assetUrl } from '../lib/assetUrl'
import { CAR_PRESETS, presetPhotos, presetToCar } from '../lib/carPresets'
import { createId } from '../lib/id'
import type { Car, CarPhotos, PhotoSlot, Reminder, WorkEntry } from '../types'

type CarInput = Omit<Car, 'id' | 'createdAt'>
type CarPatch = Partial<Omit<Car, 'id'>>
type EntryInput = Omit<WorkEntry, 'id' | 'createdAt'>
type EntryPatch = Partial<Omit<WorkEntry, 'id'>>
type ReminderInput = Omit<Reminder, 'id' | 'createdAt' | 'done'>
type ReminderPatch = Partial<Omit<Reminder, 'id'>>

interface SeededGarage {
  cars: Car[]
  entries: WorkEntry[]
  reminders: Reminder[]
  activeCarId: string | null
}

/** Стартовые данные для свежего localStorage (в том числе GitHub Pages). */
function seededGarage(): SeededGarage {
  return {
    cars: garageSeed.cars.map((car) => ({
      ...car,
      photos: Object.fromEntries(
        Object.entries(car.photos ?? {}).map(([slot, path]) => [slot, assetUrl(path)]),
      ) as CarPhotos,
    })) as Car[],
    entries: garageSeed.entries as WorkEntry[],
    reminders: garageSeed.reminders as Reminder[],
    activeCarId: garageSeed.activeCarId,
  }
}

const STORE_VERSION = 9

export interface GarageState {
  cars: Car[]
  entries: WorkEntry[]
  reminders: Reminder[]
  activeCarId: string | null
  presetsSeeded: boolean
  hasHydrated: boolean

  setActiveCar: (id: string | null) => void
  setHasHydrated: (value: boolean) => void
  ensurePresets: () => void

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

/** Пользовательские авто, которые больше не должны появляться в гараже. */
function isRemovedCar(car: Car): boolean {
  const make = car.make.trim().toLowerCase()
  const model = car.model.trim().toLowerCase()
  return make === 'ford' && model === 'fusion'
}

function samePreset(car: Car, id: string): boolean {
  const preset = CAR_PRESETS.find((item) => item.id === id)
  if (!preset) return false
  return (
    car.make.trim().toLowerCase() === preset.make.toLowerCase() &&
    car.model.trim().toLowerCase() === preset.model.toLowerCase()
  )
}

function withPresetPhotos(car: Car): Car {
  const preset = CAR_PRESETS.find((item) => samePreset(car, item.id))
  if (!preset) return car

  const views = presetPhotos(preset)
  const userPhotos = car.photos ?? {}
  // Главное фото обновляем из banner-views, остальные слоты остаются пользовательскими.
  return { ...car, photos: { ...views, ...userPhotos, main: views.main ?? userPhotos.main } }
}

/** Авто из старого хранилища могли иметь владельца — при нормализации он отбрасывается. */
type PersistedCar = Car & { userId?: string }

function carKey(car: Pick<Car, 'make' | 'model'>): string {
  return `${car.make.trim().toLowerCase()}|${car.model.trim().toLowerCase()}`
}

function filledFields(car: Car): number {
  return (car.plate.trim() ? 1 : 0) + (car.vin.trim() ? 1 : 0) + (car.mileage > 0 ? 1 : 0)
}

/**
 * Сводит копии предустановленных авто (по одной на аккаунт) к одному общему авто.
 * Пользовательские авто (не пресетные) не объединяются — их id остаются уникальными.
 */
function normalizeCars(rawCars: PersistedCar[]): { cars: Car[]; idMap: Map<string, string> } {
  const cars: Car[] = []
  const byKey = new Map<string, number>()
  const idMap = new Map<string, string>()

  for (const raw of rawCars) {
    if (isRemovedCar(raw)) continue

    const { userId: _userId, ...rest } = raw
    const isPreset = raw.id.startsWith('preset-')
    const preset = isPreset ? CAR_PRESETS.find((item) => samePreset(rest, item.id)) : undefined
    const car: Car = withPresetPhotos({
      ...rest,
      id: preset?.id ?? rest.id,
      photos: rest.photos ?? {},
    })

    // Пресеты с одинаковой моделью — дубликаты, пользовательские авто — нет.
    const key = isPreset ? `preset:${carKey(car)}` : `car:${car.id}`
    const index = byKey.get(key)

    if (index === undefined) {
      byKey.set(key, cars.length)
      cars.push(car)
      idMap.set(raw.id, car.id)
      continue
    }

    idMap.set(raw.id, cars[index].id)
    // Оставляем экземпляр с заполненными пользователем данными.
    if (filledFields(car) > filledFields(cars[index])) {
      cars[index] = { ...car, id: cars[index].id }
    }
  }

  return { cars, idMap }
}

/**
 * Если одинаковые авто продублированы, оставляем тот, у которого есть записи в журнале.
 * Пустую копию удаляем; одинокие авто (даже без записей) не трогаем.
 */
function dropEmptyDuplicates(
  cars: Car[],
  entries: WorkEntry[],
  idMap: Map<string, string>,
): Car[] {
  const carsWithEntries = new Set(
    entries.map((entry) => idMap.get(entry.carId) ?? entry.carId),
  )
  const groups = new Map<string, Car[]>()

  for (const car of cars) {
    const key = carKey(car)
    groups.set(key, [...(groups.get(key) ?? []), car])
  }

  const kept: Car[] = []
  for (const group of groups.values()) {
    if (group.length < 2) {
      kept.push(...group)
      continue
    }

    const withEntries = group.filter((car) => carsWithEntries.has(car.id))
    const survivors = withEntries.length > 0 ? withEntries : [group[0]]
    const keeperId = survivors[0].id

    for (const car of group) {
      if (survivors.includes(car)) kept.push(car)
      else idMap.set(car.id, keeperId)
    }
  }

  return kept
}

interface GarageSnapshot {
  cars: Car[]
  entries: WorkEntry[]
  reminders: Reminder[]
  activeCarId: string | null
  changed: boolean
}

/** Нормализует гараж и перевязывает записи/напоминания с дублирующихся авто. */
function normalizeGarage(source: {
  cars?: PersistedCar[]
  entries?: WorkEntry[]
  reminders?: Reminder[]
  activeCarId?: string | null
}): GarageSnapshot {
  const rawCars = source.cars ?? []
  const rawEntries = source.entries ?? []
  const rawReminders = source.reminders ?? []
  const normalized = normalizeCars(rawCars)
  const cars = dropEmptyDuplicates(normalized.cars, rawEntries, normalized.idMap)
  const idMap = normalized.idMap
  const carIds = new Set(cars.map((car) => car.id))
  const remap = <T extends { id: string; carId: string }>(items: T[]): T[] =>
    items
      .map((item) => ({ ...item, carId: idMap.get(item.carId) ?? item.carId }))
      .filter((item, index, all) => all.findIndex((other) => other.id === item.id) === index)
      .filter((item) => carIds.has(item.carId))

  const entries = remap(rawEntries)
  const reminders = remap(rawReminders)
  const mappedActive = source.activeCarId ? (idMap.get(source.activeCarId) ?? null) : null
  const activeCarId =
    mappedActive && carIds.has(mappedActive) ? mappedActive : (cars[0]?.id ?? null)
  const changed =
    cars.length !== rawCars.length ||
    cars.some((car, index) => car.id !== rawCars[index]?.id) ||
    entries.length !== rawEntries.length ||
    entries.some((entry, index) => entry.carId !== rawEntries[index]?.carId) ||
    reminders.length !== rawReminders.length ||
    reminders.some((reminder, index) => reminder.carId !== rawReminders[index]?.carId) ||
    activeCarId !== (source.activeCarId ?? null)

  return { cars, entries, reminders, activeCarId, changed }
}

function garageFrom(snapshot: GarageSnapshot) {
  return {
    cars: snapshot.cars,
    entries: snapshot.entries,
    reminders: snapshot.reminders,
    activeCarId: snapshot.activeCarId,
  }
}

const initialGarage = seededGarage()

export const useGarageStore = create<GarageState>()(
  persist(
    (set) => ({
      cars: initialGarage.cars,
      entries: initialGarage.entries,
      reminders: initialGarage.reminders,
      activeCarId: initialGarage.activeCarId,
      presetsSeeded: true,
      hasHydrated: false,

      setActiveCar: (activeCarId) => set({ activeCarId }),

      setHasHydrated: (hasHydrated) => set({ hasHydrated }),

      ensurePresets: () =>
        set((state) => {
          // Чистим возможные дубликаты даже если данные уже сохранены с новой версией.
          const normalized = normalizeGarage(state)
          const added = state.presetsSeeded
            ? []
            : CAR_PRESETS.filter(
                (preset) => !normalized.cars.some((car) => samePreset(car, preset.id)),
              ).map((preset) => presetToCar(preset))

          if (!normalized.changed && added.length === 0 && state.presetsSeeded) return state

          return {
            ...garageFrom(normalized),
            cars: [...normalized.cars, ...added],
            presetsSeeded: true,
          }
        }),

      addCar: (car) => {
        const id = createId()
        const createdAt = new Date().toISOString()

        set((state) => ({
          cars: [...state.cars, { ...car, photos: car.photos ?? {}, id, createdAt }],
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
        cars: state.cars,
        entries: state.entries,
        reminders: state.reminders,
        activeCarId: state.activeCarId,
        presetsSeeded: state.presetsSeeded,
      }),
      migrate: (persisted) => {
        const previous = (persisted ?? {}) as Partial<GarageState> & { cars?: PersistedCar[] }
        const normalized = normalizeGarage(previous)
        // На GitHub Pages мог сохраниться пустой гараж старой версии — заменяем его демо-данными.
        if (normalized.cars.length === 0) {
          return { ...seededGarage(), presetsSeeded: true }
        }
        return {
          ...garageFrom(normalized),
          presetsSeeded: true,
        }
      },
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true)
      },
    },
  ),
)
