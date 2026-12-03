import { useMemo } from 'react'
import { useAuthStore } from '../auth/authStore'
import { useGarageStore } from './useGarageStore'
import type { Car, Garage, Reminder, WorkEntry } from '../types'

export interface MyGarage {
  garage: Garage | null
  cars: Car[]
  entries: WorkEntry[]
  reminders: Reminder[]
}

/** Личный гараж текущего пользователя. У каждого аккаунта он свой. */
export function useMyGarage(): MyGarage {
  const userId = useAuthStore((state) => state.currentUserId)
  const garages = useGarageStore((state) => state.garages)
  const cars = useGarageStore((state) => state.cars)
  const entries = useGarageStore((state) => state.entries)
  const reminders = useGarageStore((state) => state.reminders)

  return useMemo(() => {
    const garage =
      garages.find((item) => item.kind === 'personal' && item.ownerId === userId) ?? null
    const myCars = garage ? cars.filter((car) => car.garageId === garage.id) : []
    const carIds = new Set(myCars.map((car) => car.id))

    return {
      garage,
      cars: myCars,
      entries: entries.filter((entry) => carIds.has(entry.carId)),
      reminders: reminders.filter((reminder) => carIds.has(reminder.carId)),
    }
  }, [garages, cars, entries, reminders, userId])
}
