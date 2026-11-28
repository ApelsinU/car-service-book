import { createId } from './id'
import type { WorkEntry, WorkPart } from '../types'

export type JournalCell = string | number | boolean | Date | null | undefined
export type JournalRow = readonly JournalCell[]

export interface ImportedCar {
  make: string
  model: string
  year: number
  vin: string
  mileage: number
}

export interface ParsedJournal {
  car: ImportedCar | null
  entries: Array<Omit<WorkEntry, 'id' | 'carId' | 'createdAt'>>
}

const normalize = (value: JournalCell): string =>
  String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')

const asText = (value: JournalCell): string =>
  value instanceof Date ? '' : String(value ?? '').trim()

const asNumber = (value: JournalCell): number => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0
  if (typeof value === 'string') {
    const match = value.replace(',', '.').match(/-?\d+(?:\.\d+)?/)
    return match ? Number(match[0]) : 0
  }
  return 0
}

const asIsoDate = (value: JournalCell): string => {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10)
  }
  // Числа в ячейке даты — серийные номера Excel (эпоха 1899-12-30).
  if (typeof value === 'number' && value > 20000 && value < 100000) {
    return new Date(Date.UTC(1899, 11, 30) + value * 86_400_000).toISOString().slice(0, 10)
  }
  return ''
}

function unique(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))]
}

/** Данные об автомобиле из верхнего блока таблицы. */
function parseCar(rows: readonly JournalRow[]): ImportedCar | null {
  const header = rows.slice(0, 12).flatMap((row) => row.map(asText)).join(' ')
  if (!header) return null

  const makeModel = header.match(/\b([A-Za-zА-Яа-яЁё][\w-]*)\s+([^\s,(]+)/)
  const year = header.match(/(\d{4})\s*г\.?в\.?/i)
  const vin = header.match(/VIN:\s*([A-Z0-9]+)/i)
  const mileage = header.match(/пробег:\s*(\d+)/i)

  if (!makeModel) return null

  return {
    make: makeModel[1],
    model: makeModel[2].replace(/[),].*$/, ''),
    year: year ? Number(year[1]) : 0,
    vin: vin ? vin[1].toUpperCase() : '',
    mileage: mileage ? Number(mileage[1]) : 0,
  }
}

function hasCyrillic(value: string): boolean {
  return /[а-яё]/i.test(value)
}

/**
 * Разбор журнала формата «Дата / Пробег / Что делал / …».
 * Группа строк между строками с датой/пробегом считается одной записью.
 */
export function parseJournal(rows: readonly JournalRow[]): ParsedJournal {
  const headerIndex = rows.findIndex((row) => row.some((cell) => normalize(cell) === 'что делал'))
  if (headerIndex < 0) {
    throw new Error('В файле не найден столбец «Что делал»')
  }

  const header = rows[headerIndex].map(normalize)
  const column = (name: string) => header.findIndex((cell) => cell === name)
  const startsWith = (prefix: string) => header.findIndex((cell) => cell.startsWith(prefix))

  const dateCol = column('дата')
  const mileageCol = column('пробег')
  const titleCol = column('что делал')
  const oeCol = column('ое')
  const articleCol = column('артикул')
  const brandCol = column('бренд')
  const bynCol = startsWith('цена, byn')
  const usdCol = startsWith('цена, $')
  const qtyCol = column('кол-во')
  const sumCol = column('сумма')
  const workCol = column('работа')
  const stationCol = column('сто')
  const totalCol = startsWith('итого, $')
  const noteCol = column('примечание')
  const categoryCol = dateCol > 0 ? dateCol - 1 : 0

  const cell = (row: JournalRow, index: number): JournalCell => (index >= 0 ? row[index] : undefined)
  const valueAt = (row: JournalRow, index: number) => asText(cell(row, index))

  const isEntryStart = (row: JournalRow): boolean => {
    if (asIsoDate(cell(row, dateCol))) return true
    if (typeof cell(row, mileageCol) === 'number' && asNumber(cell(row, mileageCol)) > 0) return true

    const category = valueAt(row, categoryCol)
    // Категория — короткая русскоязычная метка (ТО, Ремонт, Шины…), не артикул и не примечание.
    const isCategory = hasCyrillic(category) && category.length <= 40 && !category.includes(';')
    return isCategory && Boolean(valueAt(row, titleCol) || valueAt(row, articleCol))
  }

  // Строка-продолжение должна содержать данные по запчасти/работе, а не только текст заметки.
  const hasRowData = (row: JournalRow): boolean =>
    [oeCol, articleCol, brandCol, bynCol, usdCol, qtyCol, sumCol, workCol, stationCol, totalCol, noteCol].some(
      (index) => index >= 0 && Boolean(valueAt(row, index)),
    )

  const groups: JournalRow[][] = []
  let current: JournalRow[] | null = null
  let blankRun = 0

  for (const row of rows.slice(headerIndex + 1)) {
    const isBlank = row.every(
      (cell) => cell === null || cell === undefined || String(cell).trim() === '',
    )
    if (isBlank) {
      blankRun += 1
      // Длинный пропуск отделяет журнал от заметок и ссылок внизу таблицы.
      if (blankRun >= 3) current = null
      continue
    }
    blankRun = 0

    if (isEntryStart(row)) {
      current = [row]
      groups.push(current)
      continue
    }
    if (current && hasRowData(row)) current.push(row)
  }

  const entries = groups
    .map((group): Omit<WorkEntry, 'id' | 'carId' | 'createdAt'> | null => {
      const first = group[0]
      const category = valueAt(first, categoryCol)
      const rawTitle = valueAt(first, titleCol)
      const title = [category, rawTitle].filter(Boolean).join(': ') || 'Обслуживание'

      const parts: WorkPart[] = []
      let workPrice = 0
      const stations: string[] = []
      const notes: string[] = []

      for (const row of group) {
        const rawPart = valueAt(row, titleCol)
        const oe = valueAt(row, oeCol)
        const article = valueAt(row, articleCol)
        const price = asNumber(cell(row, usdCol)) || asNumber(cell(row, bynCol))
        const quantity = asNumber(cell(row, qtyCol))

        if (typeof cell(row, workCol) === 'number') workPrice += Number(cell(row, workCol))

        const station = valueAt(row, stationCol)
        if (station) stations.push(station)

        const note = valueAt(row, noteCol)
        if (note) notes.push(note)

        if (rawPart.toLowerCase() === 'работа') continue
        if (!rawPart && !article && !oe && !price) continue

        parts.push({
          id: createId(),
          name: rawPart || article || oe,
          article: rawPart ? article || oe : '',
          analog: rawPart && article ? oe : '',
          quantity: quantity || (price ? 1 : 0),
          unitPrice: price,
        })
      }

      const mileage = group.reduce((max, row) => {
        const raw = cell(row, mileageCol)
        return typeof raw === 'number' ? Math.max(max, raw) : max
      }, 0)

      return {
        date: asIsoDate(cell(first, dateCol)),
        mileage,
        title,
        stationName: unique(stations).join(', '),
        stationAddress: '',
        note: unique(notes).join('; '),
        parts,
        workPrice,
      }
    })
    .filter((entry): entry is Omit<WorkEntry, 'id' | 'carId' | 'createdAt'> => entry !== null)

  return { car: parseCar(rows), entries }
}

/** Ключ для защиты от повторного импорта одного и того же файла. */
export function entryKey(entry: Pick<WorkEntry, 'date' | 'mileage' | 'title' | 'parts'>): string {
  return [
    entry.date,
    entry.mileage,
    entry.title,
    ...entry.parts.map((part) => `${part.article || part.name}@${part.unitPrice}`),
  ].join('|')
}
