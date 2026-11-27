const ELCATS = 'https://www.elcats.ru/'

/** Пути каталогов марок на elcats.ru (для остальных марок — главная). */
const BRAND_PATHS: Record<string, string> = {
  bmw: 'bmw',
  mercedes: 'mercedes',
  mercedesbenz: 'mercedes',
  geely: 'geely',
  peugeot: 'peugeot',
  kia: 'kia',
}

/** Ссылка на электронный каталог запчастей для марки автомобиля. */
export function elcatsUrl(make: string): string {
  const key = make.trim().toLowerCase().replace(/[^a-z0-9]/g, '')
  const path = BRAND_PATHS[key]
  return path ? `${ELCATS}${path}/` : ELCATS
}
