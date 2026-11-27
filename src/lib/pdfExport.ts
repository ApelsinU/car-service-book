import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces'
import { entrySplit, sumEntries } from '../store/selectors'
import type { Car, WorkEntry } from '../types'
import { assetUrl } from './assetUrl'
import { formatDate, formatMoney, formatNumber } from './format'

const INK = '#0c1b24'
const TEXT = '#4c6470'
const ACCENT = '#1f5f8b'
const PAPER = '#f8fbfc'
const GRID = '#b9c8d0'

interface JournalPdfInput {
  cars: Car[]
  entries: WorkEntry[]
  /** Выбранный автомобиль; пусто — экспортировать всю выборку. */
  carId?: string
}

interface LoadedFonts {
  [file: string]: string
  'DejaVuSans.ttf': string
  'DejaVuSans-Bold.ttf': string
}

let fontsPromise: Promise<LoadedFonts> | null = null

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk))
  }
  return btoa(binary)
}

async function loadFont(file: string): Promise<string> {
  const response = await fetch(assetUrl(`/fonts/${file}`))
  if (!response.ok) {
    throw new Error(`Не удалось загрузить шрифт ${file} для PDF`)
  }
  return bytesToBase64(new Uint8Array(await response.arrayBuffer()))
}

function loadFonts(): Promise<LoadedFonts> {
  if (!fontsPromise) {
    fontsPromise = Promise.all([
      loadFont('DejaVuSans.ttf'),
      loadFont('DejaVuSans-Bold.ttf'),
    ])
      .then(([regular, bold]) => ({
        'DejaVuSans.ttf': regular,
        'DejaVuSans-Bold.ttf': bold,
      }))
      .catch((error: unknown) => {
        fontsPromise = null
        throw error
      })
  }
  return fontsPromise
}

function carLabel(car: Car): string {
  return `${car.make} ${car.model}`.trim() || 'Авто'
}

function valueRow(label: string, value: string, strong = false): Content {
  return {
    columns: [
      { text: label, style: 'headerLabel', width: 78 },
      { text: value, style: strong ? 'headerValueStrong' : 'headerValue' },
    ],
    margin: [0, 1, 0, 1],
  }
}

function makeHeader(input: JournalPdfInput, totals: ReturnType<typeof sumEntries>): Content {
  const { cars, entries, carId } = input
  const selected = cars.find((car) => car.id === carId)
  const dates = entries.map((entry) => entry.date).filter(Boolean).sort()
  const period = dates.length ? `${formatDate(dates[0])} — ${formatDate(dates[dates.length - 1])}` : '—'

  const carBlock: Content[] = selected
    ? [
        { text: 'АВТОМОБИЛЬ', style: 'sectionLabel' },
        { text: carLabel(selected), style: 'headerTitle' },
        valueRow('Год выпуска', String(selected.year)),
        valueRow('Гос. номер', selected.plate || '—'),
        valueRow('VIN', selected.vin || '—'),
        valueRow('Пробег', `${formatNumber(selected.mileage)} км`),
      ]
    : [
        { text: 'АВТОМОБИЛИ', style: 'sectionLabel' },
        { text: `Все автомобили · ${formatNumber(cars.length)}`, style: 'headerTitle' },
        ...cars.map((car) => ({
          text: `${carLabel(car)} · ${car.year} · ${car.plate || 'б/н'} · ${formatNumber(car.mileage)} км`,
          style: 'headerValue',
          margin: [0, 1, 0, 0] as [number, number, number, number],
        })),
      ]

  const summaryBlock: Content[] = [
    { text: 'КРАТКАЯ ИНФОРМАЦИЯ', style: 'sectionLabel' },
    valueRow('Записей', formatNumber(entries.length)),
    valueRow('Период', period),
    valueRow('Запчасти', formatMoney(totals.parts)),
    valueRow('Работы', formatMoney(totals.work)),
    valueRow('Итого', formatMoney(totals.total), true),
  ]

  return {
    table: {
      widths: ['55%', '45%'],
      body: [[{ stack: carBlock }, { stack: summaryBlock }]],
    },
    layout: {
      hLineWidth: (index: number) => (index === 1 ? 1 : 0),
      vLineWidth: () => 0,
      hLineColor: () => ACCENT,
      paddingTop: () => 0,
      paddingBottom: () => 10,
      paddingLeft: () => 0,
      paddingRight: () => 8,
    },
    margin: [0, 4, 0, 14],
  }
}

function workCell(entry: WorkEntry): Content {
  const stack: Content[] = [{ text: entry.title || '—', style: 'cellStrong' }]
  if (entry.note) {
    stack.push({ text: entry.note, style: 'cellMuted', margin: [0, 2, 0, 0] })
  }
  if (entry.parts.length) {
    stack.push({
      text: `з/ч: ${entry.parts.map((part) => part.name || part.article || '—').join(', ')}`,
      style: 'cellMuted',
      margin: [0, 2, 0, 0],
    })
  }
  return { stack }
}

function stationCell(entry: WorkEntry): Content {
  const stack: Content[] = [{ text: entry.stationName || '—', style: 'cell' }]
  if (entry.stationAddress) {
    stack.push({ text: entry.stationAddress, style: 'cellMuted', margin: [0, 2, 0, 0] })
  }
  return { stack }
}

function makeTable(input: JournalPdfInput, entries: WorkEntry[], totals: ReturnType<typeof sumEntries>): Content {
  const { cars, carId } = input
  const showCar = !cars.find((car) => car.id === carId)
  const labels = new Map(cars.map((car) => [car.id, carLabel(car)]))

  const header: TableCell[] = [
    { text: 'Дата', style: 'th' },
    ...(showCar ? [{ text: 'Авто', style: 'th' }] : []),
    { text: 'Работа', style: 'th' },
    { text: 'СТО и адрес', style: 'th' },
    { text: 'Пробег', style: 'thRight' },
    { text: 'Запчасти', style: 'thRight' },
    { text: 'Работы', style: 'thRight' },
    { text: 'Итого', style: 'thRight' },
  ]

  const rows: TableCell[][] = entries.map((entry) => {
    const split = entrySplit(entry)
    return [
      { text: formatDate(entry.date), style: 'cell' },
      ...(showCar ? [{ text: labels.get(entry.carId) ?? '—', style: 'cell' }] : []),
      workCell(entry),
      stationCell(entry),
      { text: formatNumber(entry.mileage), style: 'cellRight' },
      { text: formatMoney(split.parts), style: 'cellRight' },
      { text: formatMoney(split.work), style: 'cellRight' },
      { text: formatMoney(split.total), style: 'cellRightStrong' },
    ]
  })

  const summaryColumns = 4 // пробег, запчасти, работы, итого
  const footerLabelColumns = header.length - summaryColumns
  rows.push([
    { text: 'Итого по выборке', colSpan: footerLabelColumns, style: 'th' },
    ...Array.from({ length: footerLabelColumns - 1 }, () => ({ text: '', style: 'th' })),
    { text: '', style: 'thRight' },
    { text: formatMoney(totals.parts), style: 'thRight' },
    { text: formatMoney(totals.work), style: 'thRight' },
    { text: formatMoney(totals.total), style: 'thRightStrong' },
  ])

  return {
    table: {
      headerRows: 1,
      dontBreakRows: true,
      widths: showCar
        ? [52, 74, '*', 96, 60, 66, 62, 66]
        : [52, '*', 96, 60, 66, 62, 66],
      body: [header, ...rows],
    },
    layout: {
      hLineWidth: () => 0.5,
      vLineWidth: () => 0.5,
      hLineColor: () => GRID,
      vLineColor: () => GRID,
      fillColor: (rowIndex: number) => {
        if (rowIndex === 0) return INK
        if (rowIndex === rows.length) return PAPER
        return rowIndex % 2 === 0 ? '#f2f6f8' : null
      },
      paddingTop: () => 6,
      paddingBottom: () => 6,
      paddingLeft: () => 5,
      paddingRight: () => 5,
    },
  }
}

function fileSlug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'all'
}

export function buildJournalDocument(
  input: JournalPdfInput,
  totals = sumEntries(input.entries),
): TDocumentDefinitions {
  return {
    pageSize: 'A4',
    pageOrientation: 'landscape',
    pageMargins: [36, 34, 36, 40],
    defaultStyle: { font: 'DejaVu', fontSize: 9, color: INK },
    info: {
      title: 'Журнал работ — Car Service Book',
      author: 'Car Service Book',
    },
    content: [
      { text: 'ЖУРНАЛ РАБОТ', style: 'docTitle' },
      {
        text: 'CAR SERVICE BOOK · ТЕХНИЧЕСКОЕ ДОСЬЕ',
        style: 'docSubtitle',
        margin: [0, 2, 0, 14],
      },
      makeHeader(input, totals),
      { text: 'ВЫПОЛНЕННЫЕ РАБОТЫ', style: 'sectionLabel', margin: [0, 0, 0, 6] },
      makeTable(input, input.entries, totals),
    ],
    styles: {
      docTitle: { fontSize: 20, bold: true, color: INK },
      docSubtitle: { fontSize: 8, color: ACCENT, characterSpacing: 1.2 },
      sectionLabel: { fontSize: 8, bold: true, color: ACCENT, characterSpacing: 0.8 },
      headerTitle: { fontSize: 14, bold: true, color: INK, margin: [0, 3, 0, 5] },
      headerLabel: { fontSize: 8, color: TEXT },
      headerValue: { fontSize: 8.5, color: INK },
      headerValueStrong: { fontSize: 9, bold: true, color: ACCENT },
      th: { fontSize: 8, bold: true, color: PAPER },
      thRight: { fontSize: 8, bold: true, color: PAPER, alignment: 'right' },
      thRightStrong: { fontSize: 8, bold: true, color: PAPER, alignment: 'right' },
      cell: { fontSize: 8, color: INK },
      cellStrong: { fontSize: 8.5, bold: true, color: INK },
      cellMuted: { fontSize: 7, color: TEXT },
      cellRight: { fontSize: 8, color: INK, alignment: 'right' },
      cellRightStrong: { fontSize: 8.5, bold: true, color: INK, alignment: 'right' },
    },
    footer: (currentPage: number, pageCount: number) => ({
      columns: [
        { text: 'Car Service Book · выгрузка журнала работ', style: 'cellMuted' },
        { text: `${currentPage} / ${pageCount}`, style: 'cellMuted', alignment: 'right' },
      ],
      margin: [36, 8, 36, 0],
    }),
  }
}

export function journalFileName(car: Car | undefined, date = new Date()): string {
  const stamp = date.toISOString().slice(0, 10)
  return `journal-${fileSlug(car ? carLabel(car) : 'all')}-${stamp}.pdf`
}

export async function exportJournalPdf(input: JournalPdfInput): Promise<void> {
  if (input.entries.length === 0) {
    throw new Error('В выборке нет записей для экспорта')
  }

  const fonts = await loadFonts()
  const pdfMakeModule = await import('pdfmake/build/pdfmake')
  type PdfMakeApi = typeof pdfMakeModule
  const pdfMake = ((pdfMakeModule as unknown as { default?: PdfMakeApi }).default ??
    pdfMakeModule) as PdfMakeApi

  pdfMake.addVirtualFileSystem(fonts)
  pdfMake.addFonts({
    DejaVu: {
      normal: 'DejaVuSans.ttf',
      bold: 'DejaVuSans-Bold.ttf',
      italics: 'DejaVuSans.ttf',
      bolditalics: 'DejaVuSans-Bold.ttf',
    },
  })

  const selected = input.cars.find((car) => car.id === input.carId)
  await pdfMake.createPdf(buildJournalDocument(input)).download(journalFileName(selected))
}
