# Bom Akvaryum · Mobil

İncelenen [main sürümü](https://github.com/furkanfiliz1/bomakvaryumMobile/tree/d3a107f732d830eaf4593c8119fddbecd177080c) · `d3a107f`. Bu harita kaynak koduna dayanır. Yayındaki sürüm ve canlı veriler incelenmedi.

React Native 0.84.1 ve React 19 kullanan istemci. Metro için `npm start`, platform için `npm run android` veya `npm run ios`. Yerel kurulum için [README](README.md).

- [AppStack](src/navigation/AppStack.tsx) ana sayfa, satış, gider, tank stokları ve diğer işlemlere sekme açar.
- [MoreStack](src/navigation/MoreStack.tsx) alış, tedarikçi, kasa, tank, kategori, tür, müşteri ve kullanıcı ekranlarını bağlar. Raporlar halen PlaceholderScreen kullanır.
- [Ekran standartları](SCREEN_STANDARDS.md) yeni form ve ekran tasarımının başlangıç noktasıdır.

## Satış ve stok akışı

[Satış ekranı](src/screens/Sales/SalesScreen.tsx) → [satış servisi](src/services/salesService.ts) → Firestore. [Tank stok ekranı](src/screens/TankStocks/TankStocksScreen.tsx) ayrı bir [tank servisi](src/services/tankService.ts) kullanır. İki akışın kesişimi [iş kurallarında](BUSINESS_RULES.md) açıklanıyor.

İncelenen sürümde ayrı bir melek çifti veya yavru parti ekranı tespit edilmedi. Yeni kaynaklar geldiğinde [yol haritasını](ROADMAP.md) güncelle.

## Ekran kapsamı

| Alan | Mevcut akış | Kontrol edilecek konu |
| --- | --- | --- |
| Ana sayfa | Satış, alış, gider ve kasa özeti | Dönem maliyeti |
| Satış ve alış | Kalem ekleme, düzenleme, silme | Stok farkları ve iptal |
| Müşteri ve tedarikçi | Kayıt ve düzenleme | Cari geçmiş |
| Tahsilat | Satış ekranından giriş | Kalan borç |
| Kasa ve gider | Hareket ve kullanıcı bazlı bakiye | Tekrarlayan giderler |
| Tank ve stok | Boy, miktar, maliyet, kayıp | Transfer geçmişi |
| Kategori ve tür | Tanım ekleme ve düzenleme | Parti bağlantısı |
| Raporlar | Menüde yer tutucu | İstemciler arası tutarlılık |
