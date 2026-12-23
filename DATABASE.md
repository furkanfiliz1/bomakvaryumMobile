# Firestore veri haritası

Kaynaklar [tank servisi](src/services/tankService.ts), [satış servisi](src/services/salesService.ts) ve [tahsilat servisi](src/services/collectionService.ts). Bu liste istemci kodunun okuduğu alanların bir bölümünü kapsar.

| Koleksiyon | Kullanım |
| --- | --- |
| tanks | Tank kimliği ve tanımı |
| tankStocks | Tank, balık türü ve boy bazında adet, maliyet ve kayıp |
| sales | Müşteri, kalemler, tarih ve tutarlar |
| collections | Tahsilat kayıtları |

## tankStocks

Sorgu üç alanı eşler. `tankId`, `fishTypeId` ve `size`. Boy seçenekleri small, medium ve large. Varsayılan medium. Kod ilk eşleşmeyi kullanır. Bu davranış veritabanında benzersizliği garanti etmez.

- `totalCost = quantity × unitCost`
- `totalDeathLoss = deathCount × unitCost`
- `estimatedPrice` tahmini fiyatı, `lastUpdated` güncelleme zamanını tutar.
- Artışta eski toplam maliyet ve yeni alım maliyeti yeni adede bölünür. Çıkışta birim maliyet korunur.

Örnek kontrol için 10 adet × 20 TL üzerine 10 adet × 30 TL ekle. Beklenen 20 adet, 500 TL toplam ve 25 TL birim maliyettir. İki istemcinin aynı Firebase ortamına bağlandığını ayrıca doğrula.
