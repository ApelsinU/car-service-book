import { useMemo } from 'react'
import { useAuthStore } from '../auth/authStore'
import {
  accessibleGarages,
  carsInGarage,
  isGarageMember,
  useGarageStore,
} from './useGarageStore'
import type { Car, Garage, Reminder, WorkEntry } from '../types'

export interface MyGarage {
  /** Гараж, который сейчас открыт на главной и в журнале. */
  garage: Garage | null
  /** Все гаражи, доступные текущему пользователю. */
  garages: Garage[]
  personalGarage: Garage | null
  familyGarages: Garage[]
  cars: Car[]
  entries: WorkEntry[]
  reminders: Reminder[]
  canEdit: boolean
}

/** Гаражи текущего пользователя: личный и семейные, куда он приглашён. */
export function useMyGarage(): MyGarage {
  const user = useAuthStore((state) =>
    state.users.find((item) => item.id === state.currentUserId),
  )
  const activeGarageId = useGarageStore((state) => state.activeGarageId)
  const allGarages = useGarageStore((state) => state.garages)
  const allCars = useGarageStore((state) => state.cars)
  const allEntries = useGarageStore((state) => state.entries)
  const allReminders = useGarageStore((state) => state.reminders)

  return useMemo(() => {
    const garages = accessibleGarages(allGarages, user?.id, user?.email)
    const personalGarage =
      garages.find((item) => item.kind === 'personal' && item.ownerId === user?.id) ??
      null
    const familyGarages = garages.filter((item) => item.kind === 'family')
    const garage =
      garages.find((item) => item.id === activeGarageId) ??
      personalGarage ??
      garages[0] ??
      null
    const cars = carsInGarage(allCars, garage?.id)
    const carIds = new Set(cars.map((car) => car.id))

    return {
      garage,
      garages,
      personalGarage,
      familyGarages,
      cars,
      entries: allEntries.filter((entry) => carIds.has(entry.carId)),
      reminders: allReminders.filter((reminder) => carIds.has(reminder.carId)),
      canEdit: garage ? isGarageMember(garage, user?.id, user?.email) : false,
    }
  }, [
    activeGarageId,
    allCars,
    allEntries,
    allGarages,
    allReminders,
    user?.email,
    user?.id,
  ])
}
