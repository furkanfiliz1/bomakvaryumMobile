# Mobil V2 — geliştirme ve Android testi

## Task #14: başlangıç

- Dal: `develop-v2`. Canlı web projesi ve mobil main dalı değiştirilmez.
- Debug uygulaması yalnız ayrı `bomakvaryum-test` Firebase projesini kabul eder.
- Test girişinde Firebase Authentication e-posta/parola kullanılır. Eski uygulama oturumu veya Firestore kullanıcı parolası kullanılmaz.
- Eski kullanıcı yönetimi gizlenmiştir; yönetim ve işletme operatörü ayrımı #15 kapsamında ele alınır.
- Release uygulaması bu aşamada kilitlidir; kuzen için bağımsız proje ve APK #24 kapsamında.
- Yalnız sentetik test verileri kullan. Eski mobil stok ve satış kuralları henüz web V2 ile eşitlenmedi (#15); bu aşamada açılış, giriş, çıkış ve menü dolaşımı test edilir.

## Windows Android

1. Node >=22.11, JDK 17, Android Studio, Android SDK Platform 36, Build Tools 36.0.0 ve NDK 27.1.12297006 kur.
2. Android Studio Device Manager ile bir sanal cihaz oluştur ve başlat. ANDROID_HOME ve PATH ortam değişkenlerini kontrol et.
3. Proje kökünde:

```powershell
git fetch origin
git switch develop-v2
npm ci
npm start
```

İkinci terminalde:

```powershell
adb devices
npm run android
```

4. Ekranda TEST ORTAMI bandı olmalı. Web test Firebase Authentication hesabı ile giriş yap; gerçek işletme hesabı kullanma.
5. Menüleri aç, çıkış yap; uygulamayı yeniden başlattığında eski oturum geri gelmemeli.
6. Test Firebase Firestore erişim kuralları yetkili test UID'leriyle sınırlı olmalı. Kuralları canlı projede değiştirme. Açık test kuralları güvenlik sınırı değildir.
7. `npm run lint`, `npm test -- --runInBand` ve gerçek Android debug build sonucunu ayrı kaydet. 

iOS gerçek cihaz ve selectbox regresyonu ayrı test edilecek. Android debug dışında dağıtım yapılmaz.


## İkinci paket — web V2 uyumluluğu

- Web V2 kaynakları ayrı `src/v2` katmanında; önceki mobil ekranlar navigasyondan çıkarılmıştır. Eski kod silinmemiştir.
- Fiziksel tank, bölüm, net/tahmini, ölüm ve stok işlemlerinde web kuralları kullanılır. Mobilde planda olmayan tanklar işlem dışıdır.
- Özet, tanklar, üretim, satış ve diğer beş alt sekme. Aranabilir seçimler iç panel olarak açılır, iç içe seçim modalları kullanılmaz.
- Sayım ve boylama uyarıları yalnız kayıt varsa gösterilir. Yumurta toplamı, satış, gider ve gelecek ay tahmini ayrıdır.
- Sepet satışında hediye stoktan düşer; bekleyen işlem kimliği cihazda hesap bazlı saklanır.
- Tahsilat kısmi/tam olarak aynı ödeme transaction'ı ile kaydedilir. Gider ve alış servisleri taşınmış olmakla birlikte tüm yönetim ekranları henüz yeni akışta yoktur.
- Yerleşimde kat/oda/set seçimi ve fiziksel bölüme geçiş, SVG tabanlı üç boyutlu geometrik önizleme, joystick/kamera açısı/zoom/tam ekran prototipi vardır. Native/WebGL motoru, gerçek birinci şahıs çarpışma, gerçekçi su/balık, otomatik yön kilidi ve cihaz performansı henüz tamamlanmamıştır.
- `npm run test:v2`: webden aktarılan iş kuralı testleri ile mobil plandaki kimlik, sayı ve işlem güvenliği testleri. Bu testler Firebase'e bağlanmaz.
- Native tam tip kontrolü, Jest, ESLint, Android/iOS build ve gerçek cihaz testi gereklidir. Alış/gider girişleri, gelişmiş yavru/çift yönetimi, düzenleme/iptal, yönetim ekranları, APK release ayrı görevler olarak açık kalır.

## Üçüncü paket — üretim, alış, finans ve kamera

- Çift ekleme, yavru sayım/ölüm/taşıma/bölme, büyütmeye çıkış ve stoka aktarım için web transaction servisleri bağlandı.
- Çok kalemli alış, tedarikçi ödemesi, gider girişi ve kasa görünümü eklendi. Gider için Firebase Auth hesabı yerine işletme operatörü açıkça seçilir. Şifre alanı UI durumuna veya loglara alınmaz.
- 3D önizlemede genel bakış ve perspektif gezinme, yakın düzlem kırpma, joystick, mini harita ve seçilebilir tanklar var. Donanım hızlandırmalı gerçek zamanlı 3D motoru, çarpışma, balık animasyonu, yön kilidi, performans ve fiziksel cihaz doğrulaması bekliyor.
- Mobil test modu yalnız doğrulanmış test Firebase projesiyle çalışır. Ayrı işletme APK'sı için yeni Firebase projesi, Firebase Auth hesabı, Firestore kuralları ve bağımsız işletme/kasa operatörü kurulmalı; o proje için istemci konfigürasyonu ayrı, yerel build girdisi olacak. Canlı config veya imza anahtarları Git'e konmamalı. Bu aşamada release kilidi kaldırılmadı.
- Windows'ta test: `npm run test:v2`, `npm run lint`, `npm test -- --runInBand`, `npm run android`. İşlem testlerini yalnız sentetik test kayıtları ile yap.

## Bağımsız işletme profili hazırlığı

`.mobile-release.example.json` şablonunu `.mobile-release.local.json` olarak yerelde kopyala. Yeni işletmenin Firebase console'daki public istemci konfigürasyonunu ve o işletmenin kasa operatörü belge kimliğini gir. `node scripts/validate-firebase-profile.cjs` yalnız biçim ve proje ayrımını doğrular; hiçbir Firebase verisi okumaz/yazmaz ve APK üretmez. Mevcut canlı ve ortak test projeleri reddedilir; özel servis hesabı anahtarları kabul edilmez. Release kilidi native test, bağımsız kurallar ve imza doğrulanana kadar devam eder.

## Dashboard V2.1 — cihaz geri bildirimi

- Eski mobil HomeScreen silinmedi; ikonlu hızlı giriş düzeni yeni ve test ortamına bağlı ekrana taşındı.
- Özet / Finans / Stok / Üretim sekmeleri, ay/yıl/tüm dönemler seçimi; stok sekmesi ve kasa bakiyesi güncel/dönemden bağımsız. Kasa kartı tüm kasa kullanıcılarının toplamıdır; canlı işletmeye ait sabit kullanıcı kimliği kullanılmaz.
- Satış için satılabilir stok bulunan bölüm, stok eklemek için aktif bölüm seçilir. Gider/alış mevcut V2 formlarını doğrudan açar. Tahsilat, yumurta, yavru ve yerleşim doğru ekranlarına yönlenir.
- Net/tahmini/belirsiz stok ayrı; yumurta kayıtları tekilleştirilir. Dönem farkı satış eksi alış/giderdir, muhasebesel net kâr değildir. Tahsilat satış kimliğine göre hesaplanır, bakiye tüm dönemlere aittir. Tür bazında ciroda satış indirimi dağıtılır.
- iOS ve Android'de görünüm, küçük ekran, dönem seçimi, hızlı geçişler ve modal form testi beklenir.

## Mobil klasik arayüz / web iş akışları — 2026-12-28

- Ana sayfada özgün mobil kart, ikonlu hızlı işlem ve beş sekmeli alt menü düzeni geri getirildi; web mavi paleti ve dönem seçimi korundu.
- Diğer menüsü tekrar iki sütunlu; müşteriler, tedarikçiler, balık kategorileri/türleri, boy fiyatları, gider kategorileri, tahsilat, alış, kasa, raporlar, tank/yerleşim, üretim ve iş takibi erişilebilir.
- Eski seçici bileşenindeki ikinci modal kaldırıldı; aramalı, sayfa içi seçenekler kullanılıyor. iPhone 12'de doğrulama gerekli.
- Güncel stok listesi kategori yerine oda/tür/boy/sayım/satış filtreleri ve stok işlem kısayolları ile ayrı sekmede. Tank seçimi fiziksel planla aynı kaynak; stok taşıma birden çok hedefe dağıtılabilir.
- Finans ekranlarına satış, alış ve gider düzenleme/iptal, tahsilat detayı ve geçmişi, manuel kasa hareketleri eklendi. Çift düzenleme, deneme, eş değişimi ve kapatma servisleri bağlandı. Alış maliyeti üretim maliyeti olarak sunulmaz.
- Kullanıcı ekranı şifre göstermeyen salt okunur liste; hesap yönetimi Firebase Auth üzerinden yapılır. Eski yönetim servisleri korumalı silme kullanır.
- Web ile tam eşitlik henüz sağlanmadı: gerçek 3D motoru, yerleşim editörü, çok kaynaklı stok birleştirme, gelişmiş yavru işlemlerinin tümü, satış düzenlemede yeni satır ekleme, rapor dışa aktarımı ve native cihaz doğrulaması açık.

## Yerleşim ve üretim hızlı işlemleri

- Çiftler listesinden tank, tür veya çift koduyla ara. Tek satırdaki tank etiketi düzenleme ve geçmişi, Yavru al ise yumurta formunu açar.
- Yerleşimden bölümü açıp Yavru al veya Yavru taşı seç. İlk dört yavru hedefi ve doluluk gösterilir. Tam listeden başka bir tank veya aynı tankta başka bir bölme de seçilebilir.
- İş takibinde doğrudan parti kontrolü açılır. Çıktı mevcut serbest yüzüş ilk kontrolünü ifade eder. Adet isteğe bağlıdır. Bekle sonucu partiyi açık tutar. Çıkmadı onayla partiyi kapatır. Pozitif sayımın üzerine başarısız sonuç yazılmaz.
- Yerleşimde set odağı, sayım turu, yürüyüş sınırları ve bölüm bazlı yumurta fayansı bulunur. Taslakta kat, alan, kapı, set, raf ve tank eklenir. Set konumu ve açısı düzenlenebilir. Set gruplama ve bölme işlemleri yayındaki plana uygulanır. Mobil taslak kimliği Firebase Auth UID olduğu için web taslağı ayrı kalır.
- Çiftsiz yavru girişi, birleştirme, geçmiş ve ölçüm düzeltmesi, çoklu stok dağıtımı ve satışa yeni kalem ekleme desteklenir. Rapor paylaşımı filtrelenmiş satırları CSV metni olarak paylaşım paneline verir.
- Fiziksel cihaz, tam native derleme, gerçek zamanlı 3D motoru, webdeki tüm kroki araçları, dosya olarak dışa aktarım ve hesap yönetimi eşitliği açık.

## 29 Aralık · Web ile ortak stok işlemleri
- Yerleşimde tank/bölüm seçimi doğrudan balık girişine değil bağlama uygun işlem menüsüne açılır. Stok ve yavru taşıma formlarında kat/oda/set/önden tank ve bölüm seçimi, liste alternatifiyle birlikte çalışır.
- Stok girişinde giriş şekli, kategori/tür, boy, sayım şekli ve adet/fiyat sıralanır; sayılmamış stoka adet zorunluluğu yoktur. Birden çok grup ve sonraki tanka geçme desteklenir.
- Koloniden bilinen adetli iki balığı ayırıp deneme/üretim çifti oluşturma ve kaynak koloniye uygun çift iadesi işlem geçmişiyle birlikte atomik servisler üzerinden uygulanır. Eski çiftler ve tek eş gibi senaryolar ayrıca ele alınmalıdır.
- Yerel regresyon: 97/97, Expo TypeScript ve web export başarılı. Fiziksel iOS/Android cihaz ve Firebase entegrasyon kabul testi henüz yapılmadı.

## Faz 1 kabul turu · 29 Aralık
- Expo Yerleşim ekranından taslak düzenleme ve set grupları açılır. Kat/alan/set/tank kaldırma işlemleri yalnız çizimde ve onaylı taslak üzerinden çalışır, kayıtları silmez. Web üzerinde onay işlemleri de desteklenir.
- Mobil finans uçtan uca sözleşme testi: 100 alış, 10 satış + 2 hediye, 800 ödeme, 200 kalan tahsilat, 13.000 nakit ve 510 kart gideri, tekrar kayıt ve fazla ödeme engeli. Sonuç web ile aynı. Yerel seri işlem modeli kullanıldı; gerçek Firebase eşzamanlılık testi değildir.
- Web tarayıcı regresyonu 26 rota × 2 genişlik (1440/390), ağ erişimi olmadan geçti. Mobil yerel regresyon 98/98 ve Expo web derlemesi başarılı. İleri kroki düzenleme araçları (köşe düzenleme, tüm hassas ölçü araçları), fiziksel cihaz ve gerçek Firebase kabulü ayrı kalır.
