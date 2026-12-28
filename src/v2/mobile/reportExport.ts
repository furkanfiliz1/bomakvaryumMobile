export function reportText(
  rows: { label: string; value: string; detail: string }[],
) {
  const cell = (value: string) => {
    const s = value.replace(/[\r\n\t]+/g, ' ');
    return (
      '"' + (/^[\s]*[=+@-]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"'
    );
  };
  return [
    ['Başlık', 'Değer', 'Detay'],
    ...rows.map((r) => [r.label, r.value, r.detail]),
  ]
    .map((row) => row.map(cell).join(';'))
    .join('\r\n');
}
