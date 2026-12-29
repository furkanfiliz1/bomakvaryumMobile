# Bom Akvaryum Expo pilotu

İlk inceleme giriş, genel bakış, yerleşim, güncel stok özeti ve kutulu Diğer menüsünü kapsar. Kod `expo-pilot` dalındaki bu klasörde çalışır. Finans, stok ve üretim özetleri mevcut mobil iş kurallarını kullanır.

```bash
npm ci
npm run web
```

Giriş ekranında **Örnek verilerle aç** seçeneği bağlantı ve hesap gerektirmez. Yerleşimde alt kattaki **D59–D60** setini açıp tanklar arasında geçiş yap. Üst kata geçince yavru odası görünür. 2D planda yakınlaştır, sürükle ve ortala. 3D önizleme aynı tank geometrisini döndürülebilir SVG projeksiyonunda gösterir.

Test hesabıyla okumak için `.env.example` dosyasını `.env.local` olarak kopyalayıp mevcut `bomakvaryum-test` Firebase web istemcisinin API anahtarı ve uygulama kimliğini gir. Proje sabit olarak `bomakvaryum-test` seçilir. Firebase test oturumu salt okunur. Örnek oturumda D57 gibi boş bir tanka damızlık çift kaydedilebilir. Kayıt yalnızca açık örnek oturumda tutulur. Tank işlemleri, tam 3D gezinti ve yerleşim düzenleme sonraki geliştirme adımlarındadır.

```bash
npm run typecheck
npm run export:web
```

Fiziksel cihaz denemesi için `npx expo start` ile uyumlu Expo Go sürümünü kullan. App Store ve Play Store yayınları bu pilotun dışındadır.
