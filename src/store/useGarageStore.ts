import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { DEMO_USER_ID, normalizeEmail, useAuthStore, type AuthUser } from '../auth/authStore'
import garageSeed from '../data/garage-seed.json'
import { assetUrl } from '../lib/assetUrl'
import {
  CAR_PRESETS,
  defaultPhotos,
  presetPhotos,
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

export interface FamilyGaragePatch {
  name?: string
  memberEmails?: string[]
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
  activeGarageId?: string | null
  activeCarId?: string | null
  presetsSeeded?: boolean
}

interface NormalizedGarageState {
  garages: Garage[]
  cars: Car[]
  entries: WorkEntry[]
  reminders: Reminder[]
  activeGarageId: string | null
  activeCarId: string | null
}

const STORE_VERSION = 12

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

/** Новый аккаунт начинает с пустого гаража: авто добавляет сам пользователь. */
function emptyGarage(): SeededGarage {
  return {
    cars: [],
    entries: [],
    reminders: [],
    activeCarId: null,
  }
}

function seedForUser(userId: string, garageId: string): SeededGarage {
  return userId === DEMO_USER_ID ? seededDemoGarage(garageId) : emptyGarage()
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

function normalizedEmails(emails: string[]): string[] {
  return [...new Set(emails.map((email) => normalizeEmail(email)).filter(Boolean))]
}

/** Пользователь является владельцем или участником гаража. */
export function isGarageMember(
  garage: Garage,
  userId: string | null | undefined,
  email?: string,
): boolean {
  if (!userId) return false
  if (garage.ownerId === userId) return true
  if (garage.kind !== 'family') return false

  const normalized = normalizeEmail(email)
  return Boolean(normalized) && garage.memberEmails.includes(normalized)
}

/** Личный гараж пользователя и все семейные гаражи, куда он приглашён. */
export function accessibleGarages(
  garages: Garage[],
  userId: string | null | undefined,
  email?: string,
): Garage[] {
  return garages
    .filter((garage) => isGarageMember(garage, userId, email))
    .sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === 'personal' ? -1 : 1
      return a.createdAt.localeCompare(b.createdAt)
    })
}

/** Авто гаража: созданные в нём и добавленные по семейной ссылке. */
export function carsInGarage(cars: Car[], garageId: string | null | undefined): Car[] {
  if (!garageId) return []

  return cars.filter(
    (car) => car.garageId === garageId || car.sharedGarageIds?.includes(garageId),
  )
}

function authUserById(userId: string): AuthUser | undefined {
  return useAuthStore.getState().users.find((user) => user.id === userId)
}

function currentAuthUser(): AuthUser | undefined {
  const { users, currentUserId } = useAuthStore.getState()
  return users.find((user) => user.id === currentUserId)
}

function resolveActiveGarage(
  garages: Garage[],
  activeGarageId: string | null,
  user: AuthUser | undefined,
): Garage | null {
  const available = accessibleGarages(garages, user?.id, user?.email)
  return available.find((garage) => garage.id === activeGarageId) ?? available[0] ?? null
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
      memberEmails: normalizedEmails(garage.memberEmails ?? []),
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
  const activeGarageId =
    source.activeGarageId && garages.some((garage) => garage.id === source.activeGarageId)
      ? source.activeGarageId
      : (fallbackGarage?.id ?? garages[0]?.id ?? null)
  const activeCars = carsInGarage(cars, activeGarageId)
  const activeCarId =
    source.activeCarId && activeCars.some((car) => car.id === source.activeCarId)
      ? source.activeCarId
      : (activeCars[0]?.id ?? null)

  return { garages, cars, entries, reminders, activeGarageId, activeCarId }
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
  activeGarageId: string | null
  activeCarId: string | null
  hasHydrated: boolean

  setActiveGarage: (id: string) => void
  setActiveCar: (id: string | null) => void
  setHasHydrated: (value: boolean) => void

  /**
   * Создаёт личный гараж пользователя при первом входе и возвращает его id.
   * `preferFamily` используется при входе: пустой личный гараж уступает
   * семейному, в котором уже есть автомобили.
   */
  ensureUserGarage: (userId: string, preferFamily?: boolean) => string
  createFamilyGarage: (input: FamilyGarageInput) => string
  updateFamilyGarage: (garageId: string, patch: FamilyGaragePatch) => void
  leaveFamilyGarage: (garageId: string, email: string) => void
  /** Добавляет существующее авто в семейный гараж (без копирования). */
  addCarToFamilyGarage: (familyGarageId: string, carId: string) => void
  removeCarFromFamilyGarage: (familyGarageId: string, carId: string) => void
  removeGarage: (garageId: string) => void
  /** Полностью удаляет данные аккаунта: гаражи, авто, записи и напоминания. */
  deleteUserData: (userId: string) => void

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
      activeGarageId: DEMO_GARAGE_ID,
      activeCarId: initialGarage.activeCarId,
      hasHydrated: false,

      setActiveGarage: (garageId) => {
        const user = currentAuthUser()
        if (!user) return

        const state = get()
        const garage = accessibleGarages(state.garages, user.id, user.email).find(
          (item) => item.id === garageId,
        )
        if (!garage) return

        const garageCars = carsInGarage(state.cars, garage.id)
        const activeCarId =
          state.activeCarId && garageCars.some((car) => car.id === state.activeCarId)
            ? state.activeCarId
            : (garageCars[0]?.id ?? null)

        set({ activeGarageId: garage.id, activeCarId })
      },

      setActiveCar: (activeCarId) => set({ activeCarId }),

      setHasHydrated: (hasHydrated) => set({ hasHydrated }),

      ensureUserGarage: (userId, preferFamily = false) => {
        const user = authUserById(userId)
        const existing = get().garages.find(
          (garage) => garage.kind === 'personal' && garage.ownerId === userId,
        )

        if (existing) {
          if (!existing.presetsSeeded) {
            const seed = seedForUser(userId, existing.id)
            set((state) => ({
              garages: state.garages.map((garage) =>
                garage.id === existing.id ? { ...garage, presetsSeeded: true } : garage,
              ),
              cars: [...state.cars, ...seed.cars],
              entries: [...state.entries, ...seed.entries],
              reminders: [...state.reminders, ...seed.reminders],
            }))
          }

          const state = get()
          const resolved =
            resolveActiveGarage(state.garages, state.activeGarageId, user) ?? existing
          const resolvedCars = carsInGarage(state.cars, resolved.id)
          // При входе в аккаунт, если личный гараж пуст, а семейный уже содержит
          // авто, открываем семейный.
          const familyWithCars =
            preferFamily && resolved.kind === 'personal' && resolvedCars.length === 0
              ? accessibleGarages(state.garages, userId, user?.email).find(
                  (garage) =>
                    garage.kind === 'family' &&
                    carsInGarage(state.cars, garage.id).length > 0,
                )
              : undefined
          const selected = familyWithCars ?? resolved
          const garageCars = familyWithCars
            ? carsInGarage(state.cars, familyWithCars.id)
            : resolvedCars
          const activeCarId =
            state.activeCarId && garageCars.some((car) => car.id === state.activeCarId)
              ? state.activeCarId
              : (garageCars[0]?.id ?? null)

          if (
            state.activeGarageId !== selected.id ||
            state.activeCarId !== activeCarId
          ) {
            set({ activeGarageId: selected.id, activeCarId })
          }

          return existing.id
        }

        const garage = createPersonalGarage(userId)
        const seed = seedForUser(userId, garage.id)

        set((state) => {
          const garages = [...state.garages, { ...garage, presetsSeeded: true }]
          const cars = [...state.cars, ...seed.cars]
          const entries = [...state.entries, ...seed.entries]
          const reminders = [...state.reminders, ...seed.reminders]
          const accessible = accessibleGarages(garages, userId, user?.email)
          // Личный гараж нового аккаунта пуст. Если пользователя уже добавили
          // в семейный гараж с автомобилями, при входе открываем его на главной.
          const familyWithCars = preferFamily
            ? accessible.find(
                (item) =>
                  item.kind === 'family' && carsInGarage(cars, item.id).length > 0,
              )
            : undefined
          const selected = seed.cars.length > 0 ? garage : (familyWithCars ?? garage)
          const selectedCars = carsInGarage(cars, selected.id)

          return {
            garages,
            cars,
            entries,
            reminders,
            activeGarageId: selected.id,
            activeCarId: selectedCars[0]?.id ?? seed.activeCarId ?? null,
          }
        })

        return garage.id
      },

      createFamilyGarage: ({ ownerId, name, memberEmails }) => {
        const id = createId()
        const garage: Garage = {
          id,
          kind: 'family',
          ownerId,
          name: name.trim() || 'Семейный гараж',
          memberEmails: normalizedEmails(memberEmails),
          presetsSeeded: true,
          createdAt: new Date().toISOString(),
        }

        set((state) => ({ garages: [...state.garages, garage] }))

        return id
      },

      updateFamilyGarage: (garageId, patch) =>
        set((state) => {
          const user = currentAuthUser()
          const garage = state.garages.find(
            (item) => item.id === garageId && item.kind === 'family',
          )
          if (!garage || !isGarageMember(garage, user?.id, user?.email)) return state

          const isOwner = garage.ownerId === user?.id

          return {
            garages: state.garages.map((item) =>
              item.id === garageId
                ? {
                    ...item,
                    name:
                      patch.name !== undefined ? patch.name.trim() || item.name : item.name,
                    memberEmails:
                      patch.memberEmails !== undefined && isOwner
                        ? normalizedEmails(patch.memberEmails)
                        : item.memberEmails,
                  }
                : item,
            ),
          }
        }),

      leaveFamilyGarage: (garageId, email) => {
        const normalized = normalizeEmail(email)
        const user = currentAuthUser()
        if (!normalized || !user || normalizeEmail(user.email) !== normalized) return

        const garage = get().garages.find(
          (item) => item.id === garageId && item.kind === 'family',
        )
        if (!garage || garage.ownerId === user.id) return

        set((state) => ({
          garages: state.garages.map((item) =>
            item.id === garageId && item.kind === 'family'
              ? {
                  ...item,
                  memberEmails: item.memberEmails.filter((member) => member !== normalized),
                }
              : item,
          ),
        }))

        const state = get()
        const selected = resolveActiveGarage(state.garages, state.activeGarageId, user)
        if (state.activeGarageId !== selected?.id) {
          const garageCars = carsInGarage(state.cars, selected?.id)
          set({ activeGarageId: selected?.id ?? null, activeCarId: garageCars[0]?.id ?? null })
        }
      },

      addCarToFamilyGarage: (familyGarageId, carId) =>
        set((state) => {
          const user = currentAuthUser()
          const familyGarage = state.garages.find(
            (garage) =>
              garage.id === familyGarageId &&
              garage.kind === 'family' &&
              isGarageMember(garage, user?.id, user?.email),
          )
          const car = state.cars.find((item) => item.id === carId)
          const homeGarage = state.garages.find((garage) => garage.id === car?.garageId)
          if (!familyGarage || !car || homeGarage?.ownerId !== user?.id) return state

          return {
            cars: state.cars.map((item) =>
              item.id === carId
                ? {
                    ...item,
                    sharedGarageIds: [
                      ...new Set([...(item.sharedGarageIds ?? []), familyGarageId]),
                    ],
                  }
                : item,
            ),
          }
        }),

      removeCarFromFamilyGarage: (familyGarageId, carId) =>
        set((state) => {
          const user = currentAuthUser()
          const familyGarage = state.garages.find(
            (garage) =>
              garage.id === familyGarageId &&
              garage.kind === 'family' &&
              isGarageMember(garage, user?.id, user?.email),
          )
          const car = state.cars.find((item) => item.id === carId)
          if (!familyGarage || !car || !car.sharedGarageIds?.includes(familyGarageId)) {
            return state
          }

          const homeGarage = state.garages.find((garage) => garage.id === car.garageId)
          const canRemove =
            familyGarage.ownerId === user?.id || homeGarage?.ownerId === user?.id
          if (!canRemove) return state

          const cars = state.cars.map((item) => {
            if (item.id !== carId) return item

            const sharedGarageIds = item.sharedGarageIds?.filter(
              (garageId) => garageId !== familyGarageId,
            ) ?? []
            return sharedGarageIds.length > 0
              ? { ...item, sharedGarageIds }
              : { ...item, sharedGarageIds: undefined }
          })
          const activeCarId =
            state.activeGarageId === familyGarageId && state.activeCarId === carId
              ? (carsInGarage(cars, familyGarageId)[0]?.id ?? null)
              : state.activeCarId

          return { cars, activeCarId }
        }),

      removeGarage: (garageId) =>
        set((state) => {
          const user = currentAuthUser()
          const garage = state.garages.find((item) => item.id === garageId)
          // Удалять можно только созданный пользователем семейный гараж.
          if (!garage || garage.kind !== 'family' || garage.ownerId !== user?.id) {
            return state
          }

          const garageCarIds = new Set(
            state.cars.filter((car) => car.garageId === garageId).map((car) => car.id),
          )
          const remainingGarages = state.garages.filter((item) => item.id !== garageId)
          const cars = state.cars
            .filter((car) => car.garageId !== garageId)
            .map((car) => {
              if (!car.sharedGarageIds?.includes(garageId)) return car

              const sharedGarageIds = car.sharedGarageIds.filter((id) => id !== garageId)
              return sharedGarageIds.length > 0
                ? { ...car, sharedGarageIds }
                : { ...car, sharedGarageIds: undefined }
            })
          const selected = resolveActiveGarage(
            remainingGarages,
            state.activeGarageId === garageId ? null : state.activeGarageId,
            user,
          )
          const garageCars = carsInGarage(cars, selected?.id)
          const activeCarId =
            state.activeCarId &&
            !garageCarIds.has(state.activeCarId) &&
            garageCars.some((car) => car.id === state.activeCarId)
              ? state.activeCarId
              : (garageCars[0]?.id ?? null)

          return {
            garages: remainingGarages,
            cars,
            entries: state.entries.filter((entry) => !garageCarIds.has(entry.carId)),
            reminders: state.reminders.filter((reminder) => !garageCarIds.has(reminder.carId)),
            activeGarageId: selected?.id ?? null,
            activeCarId,
          }
        }),

      deleteUserData: (userId) => {
        // Демо-аккаунт и его предзаполненный гараж должны переживать перезагрузку.
        if (userId === DEMO_USER_ID) return

        const user = authUserById(userId)
        if (!user) return

        const userEmail = normalizeEmail(user.email)

        set((state) => {
          const ownedGarageIds = new Set(
            state.garages
              .filter((garage) => garage.ownerId === userId)
              .map((garage) => garage.id),
          )
          const removedCarIds = new Set(
            state.cars
              .filter((car) => ownedGarageIds.has(car.garageId))
              .map((car) => car.id),
          )

          const garages = state.garages
            .filter((garage) => !ownedGarageIds.has(garage.id))
            .map((garage) => {
              if (garage.kind !== 'family' || !userEmail) return garage

              const memberEmails = garage.memberEmails.filter(
                (email) => normalizeEmail(email) !== userEmail,
              )
              return memberEmails.length === garage.memberEmails.length
                ? garage
                : { ...garage, memberEmails }
            })

          const cars = state.cars
            .filter((car) => !removedCarIds.has(car.id))
            .map((car) => {
              if (!car.sharedGarageIds?.length) return car

              const sharedGarageIds = car.sharedGarageIds.filter(
                (garageId) => !ownedGarageIds.has(garageId),
              )
              if (sharedGarageIds.length === car.sharedGarageIds.length) return car

              return sharedGarageIds.length > 0
                ? { ...car, sharedGarageIds }
                : { ...car, sharedGarageIds: undefined }
            })

          return {
            garages,
            cars,
            entries: state.entries.filter((entry) => !removedCarIds.has(entry.carId)),
            reminders: state.reminders.filter(
              (reminder) => !removedCarIds.has(reminder.carId),
            ),
            activeGarageId: null,
            activeCarId: null,
          }
        })
      },

      addCar: (car) => {
        const user = currentAuthUser()
        if (!user) throw new Error('Нет активного пользователя')

        const personalGarageId = get().ensureUserGarage(user.id)
        const state = get()
        const targetGarage = resolveActiveGarage(
          state.garages,
          state.activeGarageId,
          user,
        )
        const garageId = targetGarage?.id ?? personalGarageId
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
        set((state) => {
          const cars = state.cars.filter((car) => car.id !== id)
          const activeCarId =
            state.activeCarId === id
              ? (carsInGarage(cars, state.activeGarageId)[0]?.id ?? null)
              : state.activeCarId

          return {
            cars,
            entries: state.entries.filter((entry) => entry.carId !== id),
            reminders: state.reminders.filter((reminder) => reminder.carId !== id),
            activeCarId,
          }
        }),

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
        activeGarageId: state.activeGarageId,
        activeCarId: state.activeCarId,
      }),
      migrate: (persisted) => {
        const previous = (persisted ?? {}) as PersistedGarageState
        const userId = useAuthStore.getState().currentUserId ?? DEMO_USER_ID

        // Версии 11+ уже хранят гаражи; старые данные мигрируют как общий гараж.
        if (Array.isArray(previous.garages)) {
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
