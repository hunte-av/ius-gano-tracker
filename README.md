# IUS GANO Tracker

> **Canlı Web Sitesi:** https://hunte-av.github.io/ius-gano-tracker/

International University of Sarajevo (**IUS**) ve Bosna-Hersek (**B&H**) not skalalarına göre ders, alt değerlendirme kalemi, ağırlık, hedef not ve GANO takip uygulaması.

Sıfır bağımlılıkla çalışır; doğrudan GitHub Pages üzerinde yayınlanabilir.

## Özellikler

- **Çift Skala GANO:** Hem **IUS (4.00)** hem **B&H (5–10)** not ortalamasını canlı hesaplar.
- **İki Hesaplama Modu:**
  - **Anlık Başarı:** Sadece girilen kalemlerin ağırlığına göre normalize edilmiş mevcut ortalamayı gösterir.
  - **Garanti Puan:** Henüz girilmemiş tüm kalemleri `0` kabul ederek kesinleşen puanı hesaplar.
- **Hedef Not Simülatörü:** Her ders için kalan yüzdelik dilimde `A`, `A-`, `B+`, `B`, `B-`, `C+` ve `C` almak için gereken minimum ortalamayı otomatik hesaplar.
- **Alt Bileşen Takibi:** Quiz, tutorial, lab, ödev, proje, sunum, midterm ve final kalemlerinin her birinin ağırlığını ve katkısını ayrı ayrı yönetir.
- **Kalıcılık ve Yedekleme:** Notlar tarayıcıda (`localStorage`) otomatik kaydedilir; tek tıkla `courses.json` olarak dışa aktarılıp repoya commit edilebilir veya geri yüklenebilir.

## Kayıtlı Dersler (33 ECTS)

| Ders | ECTS | Değerlendirme Dağılımı |
|---|---:|---|
| Atatürk ve İnkılapları | 3 | Midterm `%40`, Final `%60` |
| Türk Dili | 3 | Midterm `%40`, Final `%60` |
| Fizik | 6 | Midterm `%35`, Lab `%20`, Ödev `%10`, Final `%35` |
| Matematik | 6 | Quiz 1 `%10`, Quiz 2 `%10`, Midterm `%40`, Final `%40` |
| ELIT | 6 | Sunum `%20`, Quiz 1 `%10`, Quiz 2 `%10`, Midterm `%30`, Final `%30` |
| Programcılığa Giriş | 6 | Final Exam `%35`, Midterm Exam `%25`, Quizzes (x2) `%20`, Tutorial Assignment (x8) `%15`, C++ Essentials 1 – NetAcad `%5` |
| Mühendisliğe Giriş | 3 | Final Exam `%40`, Mid-Term Exam `%30`, Project `%30` |

## IUS & B&H Not Skalası

| Puan | IUS Harf | IUS Katsayı | B&H Harf | B&H Sayısal |
|---:|:---:|---:|:---:|:---:|
| 95 – 100 | A | 4.0 | A | 10 |
| 85 – 94 | A- | 3.7 | B | 9 |
| 80 – 84 | B+ | 3.3 | C | 8 |
| 75 – 79 | B | 3.0 | C | 8 |
| 70 – 74 | B- | 2.7 | D | 7 |
| 65 – 69 | C+ | 2.3 | D | 7 |
| 55 – 64 | C | 2.0 | E | 6 |
| 45 – 54 | E | 1.0 | F | 5 |
| 0 – 44 | F | 0.0 | F | 5 |

## Yerel Çalıştırma

`fetch('data/courses.json')` kullandığı için basit bir yerel sunucu ile açın:

```bash
python3 -m http.server 8000
```

Ardından tarayıcıda `http://localhost:8000` adresini açın.
