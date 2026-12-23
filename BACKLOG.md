# İki repo için iş listesi

Güncel durum için ilgili GitHub issue’sunu aç. Bu tablo ilk planın dizinidir. Ortak işler web reposunda izlenir. Bir işi almadan önce bağlı görevleri ve yeni branch’leri kontrol et.

## P0 · Veri doğruluğu ve sürüm kontrolü

| Repo | Issue | İş |
| --- | --- | --- |
| Web | [#2](https://github.com/furkanfiliz1/bomakvaryumotomasyon/issues/2) | Güncel branch’lerde çift ve yavru takibinin kapsamını çıkar |
| Web | [#4](https://github.com/furkanfiliz1/bomakvaryumotomasyon/issues/4) | Kâr-zarar raporunda alış ve satılan mal maliyetini ayrıştır |
| Web | [#5](https://github.com/furkanfiliz1/bomakvaryumotomasyon/issues/5) | Satış ve stok yazımlarını tutarlı ve tekrar güvenli hale getir |
| Web | [#6](https://github.com/furkanfiliz1/bomakvaryumotomasyon/issues/6) | Satış ve alış düzeltmelerinde stok farkını ve iptali doğrula |
| Mobil | [#2](https://github.com/furkanfiliz1/bomakvaryumMobile/issues/2) | Mobil satış ve alış işlemlerini tank stoklarıyla eşleştir |
| Mobil | [#1](https://github.com/furkanfiliz1/bomakvaryumMobile/issues/1) | Mobil net kâr hesabını web raporuyla uyumlu hale getir |
| Web | [#3](https://github.com/furkanfiliz1/bomakvaryumotomasyon/issues/3) | Kullanıcı rolleri ve veri erişim kurallarını doğrula |

## P1 · Temel operasyonlar ve kod bakımı

| Repo | Issue | İş |
| --- | --- | --- |
| Web | [#8](https://github.com/furkanfiliz1/bomakvaryumotomasyon/issues/8) | Stok hareket geçmişini ve ölüm kayıtlarını koru |
| Web | [#7](https://github.com/furkanfiliz1/bomakvaryumotomasyon/issues/7) | Tank transferi ve boylamada parti bağını koru |
| Web | [#9](https://github.com/furkanfiliz1/bomakvaryumotomasyon/issues/9) | Damızlık çift performansı ve batın takibini tamamla |
| Mobil | [#4](https://github.com/furkanfiliz1/bomakvaryumMobile/issues/4) | Mobil üretim ekranlarında hızlı kayıt akışlarını doğrula |
| Mobil | [#3](https://github.com/furkanfiliz1/bomakvaryumMobile/issues/3) | Raporlar ekranını stok ve satış özetiyle aç |
| Web | [#10](https://github.com/furkanfiliz1/bomakvaryumotomasyon/issues/10) | Cari hesap ve vadeli tahsilat ekranını oluştur |
| Web | [#11](https://github.com/furkanfiliz1/bomakvaryumotomasyon/issues/11) | İşletme nakit akışını ve tekrarlayan giderleri planla |
| Web | [#12](https://github.com/furkanfiliz1/bomakvaryumotomasyon/issues/12) | Web ve mobil için ortak hesaplama testleri oluştur |
| Mobil | [#5](https://github.com/furkanfiliz1/bomakvaryumMobile/issues/5) | Satış ve alış ekranlarını küçük bileşenlere ayır |
| Web | [#14](https://github.com/furkanfiliz1/bomakvaryumotomasyon/issues/14) | Web satış ve alış sayfalarındaki iş kurallarını ayır |
| Mobil | [#6](https://github.com/furkanfiliz1/bomakvaryumMobile/issues/6) | Günlük bakım görevleri ve personel takibi ekle |
| Web | [#13](https://github.com/furkanfiliz1/bomakvaryumotomasyon/issues/13) | Yem stoklarını ve tüketim maliyetini takip et |

## P2 · Raporlama ve yeni iş akışları

| Repo | Issue | İş |
| --- | --- | --- |
| Web | [#15](https://github.com/furkanfiliz1/bomakvaryumotomasyon/issues/15) | Üretim ve kapasite tahminlerini dashboard’a ekle |
| Web | [#17](https://github.com/furkanfiliz1/bomakvaryumotomasyon/issues/17) | Tür ve tank bazında kârlılık raporu oluştur |
| Web | [#16](https://github.com/furkanfiliz1/bomakvaryumotomasyon/issues/16) | Müşteri ve tedarikçi detaylarına işlem geçmişi ekle |
| Web | [#18](https://github.com/furkanfiliz1/bomakvaryumotomasyon/issues/18) | Sipariş rezervasyonu ve teslimat akışı tasarla |
| Mobil | [#7](https://github.com/furkanfiliz1/bomakvaryumMobile/issues/7) | QR kodla tankı aç ve hızlı stok işlemi sun |
| Web | [#19](https://github.com/furkanfiliz1/bomakvaryumotomasyon/issues/19) | Enerji ve su tüketimi için dönemsel maliyet takibi ekle |
| Web | [#20](https://github.com/furkanfiliz1/bomakvaryumotomasyon/issues/20) | Tank bazında sağlık ve gözlem geçmişi ekle |

## P3 · Pilot uygulamalar

| Repo | Issue | İş |
| --- | --- | --- |
| Mobil | [#8](https://github.com/furkanfiliz1/bomakvaryumMobile/issues/8) | Sıcaklık sensörü entegrasyonu için pilot hazırla |

## Doğrulama listesi · Mobil

Senaryolar henüz çalıştırılmadı. Her biri için bağımsız test verisi kullan.

| Öncelik | Senaryo | Kontrol |
| --- | --- | --- |
| P0 | Mobilden yeni satış | 100 başlangıç, 10 satış, 2 hediye. Diğer istemcide de 88 göründüğünü denetle. |
| P0 | 5 stoktan 6 satış | Satış kaydı ile stok arasındaki tutarsızlığı ve kullanıcıya gösterilen uyarıyı kaydet. |
| P0 | Satış düzeltme ve iptal | 10 adedi 6 yapınca 4 geri gelmeli. İptalde ilk adede dönülmesini sınamak için hediyesiz kayıt kullan. |
| P1 | Son balığın çıkışı | Ölüm ve satışla sıfırlamayı ayrı dene. Kayıp geçmişinin raporda kalıp kalmadığına bak. |
| P1 | İki eşzamanlı satış | 20 stoktan iki cihaz 3 ve 4 satsın. Beklenen son adet 13. |
| P1 | Aynı tür, iki boy | Küçük boydaki hareket orta boy kaydını değiştirmemeli. |
| P2 | Parti bölme | Yeni kod geldikten sonra 80 yavruyu 50 ve 30 olarak ayır. 5 kayıp sonrası iki tank toplamı 75 olmalı. |

Bulgulara sürümü, test ortamını ve gözlenen sonucu ekle. Önerilen davranışları ürün kararı alınmadan mevcut kural olarak işaretleme.
