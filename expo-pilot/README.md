# Bom Akvaryum Expo pilotu

İlk inceleme giriş, genel bakış, yerleşim, güncel stok özeti ve kutulu Diğer menüsünü kapsar. Kod `expo-pilot` dalındaki bu klasörde çalışır. Finans, stok ve üretim özetleri mevcut mobil iş kurallarını kullanır.

```bash
npm ci
npm run web
```

Pilot yalnızca `bomakvaryum-test` projesine bağlanır. Pages yayını mevcut test Firebase istemci yapılandırmasını alır. Yerelde çalıştırmak için `.env.example` dosyasını `.env.local` olarak kopyalayıp test Firebase web istemcisinin API anahtarı ve uygulama kimliğini gir. Web test hesabıyla giriş yap.

- **Tanklar** sekmesinde tank veya bölüm ara, oda ve doluluk filtresini kullan. Sağ üstteki grafik simgesi fiziksel tank ve bölüm doluluğunu oda bazında açar.
- **Hızlı işlem → Çiftten yavru al** ile test envanterine yumurta kaydı gir. Kendi akvaryumu seçildiğinde kaydı damızlık çiftin mevcut bölümüne yazar. Fayans seçildiğinde hedef bölüm seçilir.
- Yerleşim 2D planı ve döndürülebilir 3D önizlemeyi gösterir. Tam 3D gezinti ve yerleşim düzenleme sonraki adımlardır.

```bash
npm run typecheck
npm run export:web
```

Fiziksel cihaz denemesi için `npx expo start` ile uyumlu Expo Go sürümünü kullan. App Store ve Play Store yayınları bu pilotun dışındadır.
