const MAX_SIDE = 1200
const MAX_DATA_LENGTH = 280_000

/**
 * Фото пользователя сохраняются в localStorage через zustand, поэтому перед
 * сохранением уменьшаем изображение и перекодируем в JPEG.
 */
export async function imageToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Нужен файл изображения')
  }

  const url = URL.createObjectURL(file)

  try {
    const image = new Image()
    image.src = url
    await image.decode()

    const encode = (side: number, quality: number): string => {
      const scale = Math.min(1, side / Math.max(image.naturalWidth, image.naturalHeight))
      const width = Math.max(1, Math.round(image.naturalWidth * scale))
      const height = Math.max(1, Math.round(image.naturalHeight * scale))

      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height

      const context = canvas.getContext('2d')
      if (!context) throw new Error('Не удалось обработать изображение')

      context.fillStyle = '#f8fbfc'
      context.fillRect(0, 0, width, height)
      context.drawImage(image, 0, 0, width, height)

      return canvas.toDataURL('image/jpeg', quality)
    }

    let side = MAX_SIDE
    let quality = 0.68
    let dataUrl = encode(side, quality)

    for (let attempt = 0; attempt < 6 && dataUrl.length > MAX_DATA_LENGTH; attempt += 1) {
      side = Math.round(side * 0.8)
      quality = Math.max(0.42, quality - 0.07)
      dataUrl = encode(side, quality)
    }

    return dataUrl
  } finally {
    URL.revokeObjectURL(url)
  }
}
