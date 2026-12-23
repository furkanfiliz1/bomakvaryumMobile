# P0 doğrulama durumu

Bu branch eski main sürümüne dayanır. Güncel yerel üretim kodları henüz karşılaştırılmadı.

## Test ortamı

Gerçek müşteri kayıtları yerine ayrı test Firebase projesi kullan. Web ve mobil aynı test projesine bağlanmalı. Bu değişiklik Firestore kurallarını dağıtmaz.

## Akşam kontrol listesi

- [ ] Tankta 100 balık oluştur. 10 satış ve 2 hediye sonrası iki istemcide 88 kontrol et.
- [ ] Satışı 6 adede ve sıfır hediyeye düzenle. 94 bekle. Silince 100 bekle.
- [ ] 100 stoktan 101 satış dene. Satış ve stok kaydı birlikte değişmeden kalmalı.
- [ ] Aynı stoktan iki cihazda aynı anda 3 ve 4 sat. 93 bekle. Bu senaryo emülatörde henüz çalıştırılmadı.
- [ ] 10 adet × 20 TL stok üzerine 10 adet × 30 TL al. 20 adet ve 25 TL ortalama maliyet bekle.
- [ ] Eski tank bağlı satış veya alış kaydında mutabakat uyarısı bekle. Bu kayıtları yeni modelle otomatik tersine çevirmiyoruz.
- [ ] 100 adet × 100 TL alış, 100 adet × 150 TL satış, 2.000 TL gider için 3.000 TL net kâr bekle.

## Açık kalan P0 kapsamı

- Yeni mobil kalemde tank seçimi mevcut formda yok. Var olan tankId’li kalemler serviste işlenir. Yeni seçim arayüzü ayrıca gerekir.
- Ödeme ve tahsilata bağlı kayıtların iptal/düzeltme mutabakatı tamamlanmadı.
- Transaction aynı belge kimliğiyle yeniden denenince tekrar stok düşmez. Ekran seviyesinde yeni gönderime aynı işlem kimliğini taşıyan kalıcı tekrar koruması henüz yok.
- Tank servisiyle doğrudan yapılan stok yazımları bu transaction’a dahil değil. Eşzamanlı manuel düzeltme ve yeni stok oluşturma ayrıca test edilmeli.
- Mevcut eski kayıtların stok etkisi iki platformda farklı olabilir. inventoryVersion bulunmayan tank bağlı kayıtların düzenleme/silme işlemi bilinçli olarak engellenir. Mutabakat/migrasyon gerekli.
- Kullanıcı doğrulama ve rol kuralları için Firebase Auth geçişi ile dağıtılmış Firestore kurallarının kontrolü gerekli. Bu branch giriş sistemini değiştirmez.
- Yerel çift/yavru kodu gönderildiğinde web #2 karşılaştırması yapılmalı.
- Eksik birim maliyet geçmişte sıfır kabul ediliyordu. Geçmiş veri kalitesi ve nakliye dağıtımı ayrıca doğrulanmalı.

## Otomatik kontroller

`node --test tests/inventory.cjs` transaction davranışını izole bir Firestore taklidiyle sınar. Gerçek emülatör ve ağ yarışı testi yerine geçmez.

Webde `node --test tests/profit.cjs` tam satış, kısmi satış, hediye ve devreden stok örneklerini sınar. Mobil dashboard aynı satılan mal maliyeti tanımına taşındı.
