export type CategoryOption = { id: string; name: string };
export const categoryKey = (value: string = '') =>
  value
    .trim()
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/[^a-z0-9]/g, '');
const legacy: Record<string, string> = {
  kira: 'Kira',
  elektrik: 'Elektrik',
  dogalgaz: 'Doğalgaz',
  akvaryummalzeme: 'Akvaryum Malzeme',
  artemia: 'Artemia',
  su: 'Su',
  yem: 'Yem',
  poset: 'Poşet',
  malzeme: 'Malzeme',
  kargo: 'Kargo',
  diger: 'Diğer',
  kreditaksit: 'Kredi Taksit',
};
export function categoryLabel(name: string) {
  return legacy[categoryKey(name)] || name || 'Diğer';
}
export function categoryFilters(active: CategoryOption[], old: string[]) {
  const map = new Map<string, CategoryOption>();
  for (const x of [...active, ...old.filter(Boolean).map((name) => ({ id: name, name: categoryLabel(name) }))]) {
    const key = categoryKey(x.id);
    if (!map.has(key)) map.set(key, { id: key, name: x.name });
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'tr'));
}
