import { useGarageStore } from './useGarageStore'
import type { Car, Reminder, WorkEntry } from '../types'

export interface MyGarage {
  cars: Car[]
  entries: WorkEntry[]
  reminders: Reminder[]
}

/** Все данные гаража — общие для всех аккаунтов. */
export function useMyGarage(): MyGarage {
  const cars = useGarageStore((state) => state.cars)
  const entries = useGarageStore((state) => state.entries)
  const reminders = useGarageStore((state) => state.reminders)

  return { cars, entries, reminders }
}
