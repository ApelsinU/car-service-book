import { useEffect, useState } from 'react'

/** Кэш фоновых цветов, чтобы переключение режимов было мгновенным. */
const colorCache = new Map<string, string>()

/**
 * Берёт цвет левого верхнего угла изображения — у баннеров это фон снимка.
 * Возвращает undefined, пока цвет не определён.
 */
export function useImageBackgroundColor(src?: string): string | undefined {
  const [sampled, setSampled] = useState<{ src?: string; color?: string }>({})
  const color = sampled.src === src ? sampled.color : (src ? colorCache.get(src) : undefined)

  useEffect(() => {
    if (!src || colorCache.has(src)) return

    let cancelled = false
    const image = new Image()

    const sample = () => {
      if (cancelled) return

      try {
        const canvas = document.createElement('canvas')
        canvas.width = 1
        canvas.height = 1
        const context = canvas.getContext('2d', { willReadFrequently: true })
        if (!context) return

        const size = Math.max(1, Math.min(4, image.naturalWidth || 4, image.naturalHeight || 4))
        context.drawImage(image, 0, 0, size, size, 0, 0, 1, 1)
        const [red, green, blue] = context.getImageData(0, 0, 1, 1).data
        const next = `rgb(${red} ${green} ${blue})`

        colorCache.set(src, next)
        setSampled({ src, color: next })
      } catch {
        setSampled({ src, color: undefined })
      }
    }

    image.onload = sample
    image.onerror = () => {
      if (!cancelled) setSampled({ src, color: undefined })
    }
    image.src = src

    return () => {
      cancelled = true
      image.onload = null
      image.onerror = null
    }
  }, [src])

  return color
}
