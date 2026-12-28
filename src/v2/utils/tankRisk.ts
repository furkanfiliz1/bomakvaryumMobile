import type { FryBatch } from '../types/breeding';
import type { TankStock } from '../types/tank';
export type TankGeometry = {
  provisionalDimensions?: ('w' | 'd' | 'h')[];
  w: number;
  d: number;
  h: number;
  waterDepthCm?: number;
  fishWarningLimit?: number;
};
export type TankRiskNotice = { severity: 'info' | 'warning' | 'error'; code: string; text: string };
export function tankRisk(geometry: TankGeometry | undefined, stocks: TankStock[], share = 1) {
  const notices: TankRiskNotice[] = [];
  const valid =
    geometry &&
    !geometry.provisionalDimensions?.length &&
    [geometry.w, geometry.d, geometry.h, share].every((n) => Number.isFinite(n) && n > 0) &&
    share <= 1;
  const grossLitres = valid ? (geometry.w * geometry.d * geometry.h * share) / 1000 : null;
  const water = geometry?.waterDepthCm;
  const waterValid = valid && water != null && Number.isFinite(water) && water > 0 && water <= geometry.h;
  const waterLitres = waterValid ? (geometry.w * geometry.d * water * share) / 1000 : null;
  const exact = stocks.filter((s) => !s.estimated && !s.unknown).reduce((n, s) => n + s.quantity, 0);
  const estimated = stocks.filter((s) => s.estimated && !s.unknown).reduce((n, s) => n + s.quantity, 0);
  const unknown = stocks.filter((s) => s.unknown).length;
  if (geometry?.provisionalDimensions?.length)
    notices.push({
      severity: 'warning',
      code: 'provisional',
      text: 'Ölçü bekleniyor: bu tank temsili boyutla çiziliyor. Gerçek litre/kapasite hesabı ölçüler teyit edilene kadar kapalı.',
    });
  if (!valid && !geometry?.provisionalDimensions?.length)
    notices.push({
      severity: 'warning',
      code: 'dimensions',
      text: 'Ölçüler eksik veya geçersiz; litre ve yerleşim değerlendirmesi yapılamadı.',
    });
  if (water != null && (!Number.isFinite(water) || water <= 0 || !geometry || water > geometry.h))
    notices.push({
      severity: 'error',
      code: 'water-depth',
      text: 'Su seviyesi sıfırdan büyük ve tank yüksekliğinden küçük veya eşit olmalı.',
    });
  if (valid && water == null)
    notices.push({
      severity: 'info',
      code: 'gross-only',
      text: 'Yalnız brüt hacim biliniyor. Su seviyesini gir; cam, ekipman ve sump hacmi bu hesaba dahil değil.',
    });
  if (estimated || unknown)
    notices.push({
      severity: 'warning',
      code: 'count',
      text: 'Tahmini veya sayılmamış stok var; toplam yük kesin değil. Sayılmamış grup sıfır balık değildir.',
    });
  const occupied = stocks.filter((s) => s.unknown || s.quantity > 0);
  if (new Set(occupied.map((s) => s.fishTypeId)).size > 1)
    notices.push({
      severity: 'warning',
      code: 'species',
      text: 'Birden fazla tür var. Boy, davranış ve su gereksinimi uyumunu ayrıca kontrol et.',
    });
  if (new Set(occupied.map((s) => s.grade || s.size || '')).size > 1)
    notices.push({
      severity: 'warning',
      code: 'grades',
      text: 'Farklı boy grupları birlikte. Yem rekabeti ve küçük balıkların durumu ayrıca gözlenmeli.',
    });
  if (occupied.some((s) => !s.grade && !s.size))
    notices.push({
      severity: 'info',
      code: 'missing-grade',
      text: 'Bazı grupların boy bilgisi yok; adet karşılaştırması biyolojik yükü açıklamaz.',
    });
  if (occupied.some((s) => s.purpose === 'breeding'))
    notices.push({
      severity: 'info',
      code: 'breeders',
      text: 'Üretim damızlığı var. Eş/koloni davranışı ve erişkin balığın hareket alanını ayrıca değerlendir.',
    });
  const limit = geometry?.fishWarningLimit;
  if (share < 1 && limit != null)
    notices.push({
      severity: 'warning',
      code: 'partition-limit',
      text: 'Bu tank bölünmüş. Tam tankın adet eşiği bölmeye otomatik güvenli kapasite olarak uygulanmaz.',
    });
  else if (limit != null && (exact + estimated > limit || unknown))
    notices.push({
      severity: 'warning',
      code: 'custom-limit',
      text:
        exact > limit
          ? `Belirlediğin ${limit} adet uyarı eşiği net stokla aşılıyor.`
          : exact + estimated > limit
            ? `Tahmini toplam, belirlediğin ${limit} adet uyarı eşiğini aşıyor.`
            : `Sayılmamış gruplar nedeniyle ${limit} adet uyarı eşiği karşılaştırılamıyor.`,
    });
  if (valid && limit == null)
    notices.push({
      severity: 'info',
      code: 'no-limit',
      text: 'Bu tank için kullanıcı adet eşiği tanımlanmamış. Özelliklerden isteğe bağlı bir hatırlatma sınırı girebilirsin.',
    });
  notices.push({
    severity: 'info',
    code: 'water-quality',
    text: 'Litre/adet hesabı güvenli kapasite onayı değildir. Tür, boy, yemleme, su değişimi, havalandırma ve filtre kapasitesi birlikte değerlendirilir; oksijen/amonyak/nitrit ölçümü bu ekranda yok.',
  });
  return { grossLitres, waterLitres, exact, estimated, unknown, notices };
}

// Fry stays outside sale stock until release, but still occupies the tank.
export function fryOccupancy(batches: FryBatch[]): TankStock[] {
  return batches
    .filter((b) => b.stage !== 'closed' && b.freeSwimmingOn && b.tankId)
    .map((b) => ({
      id: 'fry:' + b.id,
      tankId: b.tankId!,
      sectionId: b.sectionId || 'main',
      fishTypeId: b.fishTypeId,
      fishTypeName: b.fishTypeName,
      grade: 'Yavru',
      quantity: b.quantity ?? 0,
      estimated: b.countKind === 'estimated',
      unknown: b.countKind === 'unknown' || b.quantity == null,
      unitCost: 0,
    }));
}
