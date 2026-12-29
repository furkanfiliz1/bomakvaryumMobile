# Bom Akvaryum Expo pilotu

İlk inceleme giriş, genel bakış, yerleşim, güncel stok özeti ve kutulu Diğer menüsünü kapsar. Kod `expo-pilot` dalındaki bu klasörde çalışır. Finans, stok ve üretim özetleri mevcut mobil iş kurallarını kullanır.

```bash
npm ci
npm run web
```

Pilot yalnızca `bomakvaryum-test` projesine bağlanır. Pages yayını mevcut test Firebase istemci yapılandırmasını alır. Yerelde çalıştırmak için `.env.example` dosyasını `.env.local` olarak kopyalayıp test Firebase web istemcisinin API anahtarı ve uygulama kimliğini gir. Web test hesabıyla giriş yap.

- **Tanklar** sekmesinde tank veya bölüm ara, oda ve doluluk filtresini kullan. Sağ üstteki grafik simgesi fiziksel tank ve bölüm doluluğunu oda bazında açar.
- **Hızlı işlem → Çiftten yavru al** ile test envanterine yumurta kaydı gir. Kendi akvaryumu seçildiğinde kaydı damızlık çiftin mevcut bölümüne yazar. Fayans seçildiğinde hedef bölüm seçilir.
- Yerleşim 2D planı, Önden ve 3D gezinmeyi gösterir. Akvaryuma dokununca işlem paneli açılır.

```bash
npm run typecheck
npm run export:web
```

Fiziksel cihaz denemesi için `npx expo start` ile uyumlu Expo Go sürümünü kullan.

## iOS TestFlight

`testflight` profili mağaza dağıtımı için iOS paketi üretir. İlk kurulumda Expo projesini kurum hesabına bağla ve `preview` ortamına `.env.example` dosyasındaki iki test Firebase istemci değişkenini ekle. Profil mevcut Bom Akvaryum kaydını kullanır. App Store Connect Apple ID `6760677387`, iOS Bundle ID `org.reactjs.native.example.bomakvaryumMobile`. EAS projesini ilk defa bağlarken uzaktaki iOS build numarasını mevcut TestFlight paketleriyle eşitle.

```bash
npx eas-cli build --platform ios --profile testflight
npx eas-cli submit --platform ios --profile testflight
```

Bu adımlar için Expo hesabı ve App Store Connect erişimi gerekir. Paketi TestFlight'ta iç test grubuna App Store Connect üzerinden ekle.
