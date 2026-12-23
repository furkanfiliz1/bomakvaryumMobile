# bomakvaryumMobile için çalışma rehberi

Önce [proje haritasını](PROJECT.md) ve değiştirilecek akışın [iş kurallarını](BUSINESS_RULES.md) oku. Çalışma ağacındaki mevcut değişiklikleri koru. Bu belgeler belirli bir commit üzerine yazıldı. Yeni branch'teki kodu incelemeden özellikleri yeniden oluşturma.

- Yeni CRUD ekranı için [ekran standartlarını](SCREEN_STANDARDS.md) izle. Ekranı src/screens altında tut ve ilgili navigator kaydını kontrol et.
- Firestore alanlarını değiştirmeden önce bomakvaryumotomasyon istemcisinin aynı alanları nasıl okuduğunu kontrol et. Eski kaydı yeni istemcide, yeni kaydı eski istemcide dene.
- Gerçek müşteri verisi kullanma. Test veritabanı doğrulanmadan yazma işlemi yapma. Günlüklere anahtar veya kişisel veri ekleme.
- Statik kontrol için `npm run lint`, Jest için `npm test -- --runInBand` kullan. Ekran değiştiğinde Android ve iOS sonuçlarını ayrı bildir.
- Teslimde değişen dosyaları, çalıştırılan kontrolleri ve doğrulanamayan davranışları belirt. İş kuralı değiştiyse ilgili belgeyi güncelle.

## İş seçimi

[Görev dizini](BACKLOG.md) ve [yol haritası](ROADMAP.md) üzerinden ilgili issue’nun kabul ölçütlerini kontrol et. [Veri haritasını](DATABASE.md) ve [teknik kararları](DECISIONS.md) dikkate al. Mevcut davranış ile öneriyi ayrı belirt.
