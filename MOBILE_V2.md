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
