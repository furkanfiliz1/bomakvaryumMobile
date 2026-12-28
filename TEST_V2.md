# Mobil V2 cihaz kabul testleri

Yalnız `bomakvaryum-test` ve sentetik veri kullan. Web test ekranını yan tarafa aç; her kayıttan sonra aynı tank/parti/satış kimliği iki tarafta görünmeli. Beklenmeyen fark varsa işlemi durdur, gerçek işletme verisinde deneme yapma.

| Issue | Cihaz senaryosu | Beklenen |
|---|---|---|
| #14 | Debug açılış, giriş, çıkış, yeniden başlatma | Test bandı; Firebase test hesabı; eski oturum geri gelmez |
| #15 | Web ve mobil eş zamanlı aynı stok, aynı belge | Tek hareket; güncel bölüm kimliği; çakışma uyarısı |
| #16 | Android geri, iPhone seçim alanları, ekran döndürme | Ekran boş kalmaz, form değerleri korunur |
| #17 | Özet ve ay geçişi | Net/tahmini ayrı, 0 uyarı gizli, yumurta toplamı bölünen partilerle şişmez |
| #18 | D3/D34, YT, aynı kodlu eski E; oda filtresi | Yalnız plan bölümü; fiziksel/bölüm sayılarını ayır |
| #19 | Kat, oda, set, bölünmüş tank | Seçilen gerçek bölüm açılır; yoksa işlem yapılmaz |
| #20 | 50 adet tahmini ekle, net 48 say, 3 ölüm | 45 net; ölüm 3; webde aynı |
| #21 | 10 adet başka bölüme taşı, boy değiştir, yavru böl | 10 düş/10 ekle; kaynak ve yaş geçmişi korunur |
| #22 | 10 ücretli + 2 hediye, iki tank, indirim, ikinci cihazdan çakışma | 12 stok düşer; fiyat 10; atomik işlem; aynı işlem tekrarında çift satış yok |
| #23 | Kısmi/tam tahsilat, alış, tedarikçi ödemesi, nakit gider | Bakiye ve bağlı kasa hareketi tek kez güncellenir |
| #24 | Release bağlantısı | Bu aşamada kapalı; ayrı proje ve imza sonrası açılacak |
| #25 | Genel bakış, gezinme, joystick, kat geçişi, tam ekran, yatay ekran | Seçim ve kamera çalışır; FPS, dokunma ve çarpışma henüz cihazda doğrulanmadı |

Native derleme testinin dışında `npm run test:v2` çevrimdışı iş kurallarını doğrular; canlı Firebase, emulator ve donanım performansı testi yerine geçmez.
