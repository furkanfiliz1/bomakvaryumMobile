# Satış ve stok kuralları

## İncelenen davranış

[Satış ekranı](src/screens/Sales/SalesScreen.tsx) yeni kayıt için salesService.add, düzeltme için update, silme için delete çağırır. Tank bilgisi detayda gösterilebilir. Bu ekran ve satış servisinde stok düşümü çağrısı bulunamadı. Harici bir tetikleyici olup olmadığı bilinmiyor.

[Stok düzenleme](src/screens/TankStocks/TankStocksScreen.tsx) yeni ölümleri önceki toplamla birleştirir. setTankStock mutlak miktar alır. updateTankStock fark uygular. Mevcut kayıt sıfıra gelince ilk yöntem kaydı korur, ikinci yöntem siler. Bu ayrım geçmiş kayıpların raporlanmasını etkileyebilir.

## Karşılaştırma örneği

Aynı tank, tür ve boyda 100 balık varken 10 satış ve 2 hediye için webdeki yeni satış kuralı 88 bırakır. Mobilde aynı sonucu ve varsa sunucu etkisini doğrula. Aynı satış yeniden gönderildiğinde iki kez düşüm olmaması önerilen kabul ölçütüdür.

Çift, yumurta ve yavru parti ilişkileri henüz doğrulanmadı. Stok ölüm sayısını doğrudan bir çiftin yavru kaybına bağlama.

## Raporlarda dönem maliyeti

Webde src/pages/Reports/utils/reportCalculations.ts satılan kalemlerin maliyetiyle dönem alışlarını birlikte topluyor. Mobilde HomeScreen satışlardan dönem alışlarını ve giderleri çıkarıyor. Aynı dönem için farklı sonuçlar oluşabilir. [Web hesaplama testi](https://github.com/furkanfiliz1/bomakvaryumotomasyon/issues/4) ve [mobil karşılaştırması](https://github.com/furkanfiliz1/bomakvaryumMobile/issues/1) tamamlanana kadar bu iki sonucu eşdeğer kabul etme.
