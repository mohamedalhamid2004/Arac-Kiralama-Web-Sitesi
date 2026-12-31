// Gerekli paketleri projeye dahil ediyoruz
const crypto = require("crypto");
const express = require("express");
// .verbose() ile hata mesajlarını daha açıklayıcı hale getiriyoruz
const sqlite3 = require("sqlite3").verbose();

// ---------------- AYARLAR

const PORT = process.env.PORT || 3000;
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@carrentgo.com";
const ADMIN_SIFRE = process.env.ADMIN_PASSWORD || "Admin1234!";

const app = express();
app.use(express.json({ limit: "2mb" })); // araç fotoğrafı JSON içinde geldiği için 2mb
app.use(express.static("public", { index: "anasayfa.html" }));

// ---------------- VERİTABANI BAĞLANTISI

// 1. parametre: veritabanı dosyasının yolu
// 2. parametre: açma modu (OKUMA + YAZMA)
// 3. parametre: bağlantı sırasında çalışacak fonksiyon
const db = new sqlite3.Database(
  "./veritabani.sqlite",
  sqlite3.OPEN_READWRITE,
  (err) => {
    // Eğer bir hata oluşursa
    if (err) {
      return console.error("Bağlantı hatası:", err.message);
    }

    // Hata yoksa bağlantı başarılıdır
    console.log("Bağlantı başarılı");
  }
);

// Rezervasyonu olan aracın silinmesini engeller
db.run("PRAGMA foreign_keys = ON");

// ---------------- CREATE TABLE
// IF NOT EXISTS: tablo zaten varsa tekrar oluşturulmaz

db.run(
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,      -- Kullanıcı ID (otomatik artan)
    full_name TEXT NOT NULL,                   -- Ad soyad
    email TEXT NOT NULL UNIQUE,                -- E-posta (aynısı ikinci kez eklenemez)
    phone TEXT NOT NULL,                       -- Telefon
    password_hash TEXT NOT NULL,               -- Şifrenin karıştırılmış hali
    role TEXT NOT NULL DEFAULT 'user',         -- Yetki
    created_at TEXT DEFAULT CURRENT_TIMESTAMP  -- Kayıt tarihi
  )`,
  (err) => {
    // Eğer tablo oluşturulurken hata oluşursa buraya düşer
    if (err) {
      return console.error("users tablosu oluşturulamadı:", err.message);
    }
    console.log("users tablosu hazır");
  }
);

db.run(
  `CREATE TABLE IF NOT EXISTS cars (
    id INTEGER PRIMARY KEY AUTOINCREMENT,  -- Araç ID (otomatik artan)
    brand TEXT NOT NULL,                   -- Marka
    model TEXT NOT NULL,                   -- Model
    year INTEGER NOT NULL,                 -- Yıl
    category TEXT NOT NULL,                -- Kategori
    transmission TEXT NOT NULL,            -- Vites
    fuel TEXT NOT NULL,                    -- Yakıt
    seats INTEGER NOT NULL,                -- Koltuk sayısı
    luggage TEXT NOT NULL,                 -- Bagaj
    daily_price INTEGER NOT NULL,          -- Günlük fiyat
    description TEXT NOT NULL,             -- Açıklama
    features TEXT NOT NULL,                -- Özellikler
    image_url TEXT NOT NULL                -- Fotoğraf
  )`,
  (err) => {
    if (err) {
      return console.error("cars tablosu oluşturulamadı:", err.message);
    }
    console.log("cars tablosu hazır");
  }
);

db.run(
  `CREATE TABLE IF NOT EXISTS reservations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,                -- Rezervasyon ID (otomatik artan)
    reservation_code TEXT NOT NULL UNIQUE,               -- Rezervasyon kodu
    car_id INTEGER NOT NULL,                             -- Kiralanan araç
    user_id INTEGER,                                     -- Üye (üye değilse boş)
    full_name TEXT NOT NULL,                             -- Ad soyad
    email TEXT NOT NULL,                                 -- E-posta
    phone TEXT NOT NULL,                                 -- Telefon
    pickup_location TEXT NOT NULL,                       -- Alış yeri
    return_location TEXT NOT NULL,                       -- Teslim yeri
    pickup_date TEXT NOT NULL,                           -- Alış tarihi
    return_date TEXT NOT NULL,                           -- Teslim tarihi
    days INTEGER NOT NULL,                               -- Gün sayısı
    total_price INTEGER NOT NULL,                        -- Toplam tutar
    payment_method TEXT NOT NULL DEFAULT 'ofiste',       -- Ödeme yöntemi
    payment_status TEXT NOT NULL DEFAULT 'teslimatta',   -- Ödeme durumu
    status TEXT NOT NULL DEFAULT 'beklemede',            -- Rezervasyon durumu
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,           -- Kayıt tarihi
    FOREIGN KEY (car_id) REFERENCES cars(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`,
  (err) => {
    if (err) {
      return console.error("reservations tablosu oluşturulamadı:", err.message);
    }
    console.log("reservations tablosu hazır");
  }
);

db.run(
  `CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,      -- Mesaj ID (otomatik artan)
    full_name TEXT NOT NULL,                   -- Ad soyad
    email TEXT NOT NULL,                       -- E-posta
    subject TEXT NOT NULL,                     -- Konu
    message TEXT NOT NULL,                     -- Mesaj
    created_at TEXT DEFAULT CURRENT_TIMESTAMP  -- Kayıt tarihi
  )`,
  (err) => {
    if (err) {
      return console.error("messages tablosu oluşturulamadı:", err.message);
    }
    console.log("messages tablosu hazır");
  }
);

// ---------------- HATA KONTROLLERİ

function hata(res, kod, mesaj) {
  res.status(kod).json({ error: mesaj });
}

// SQL hatasını terminale yazar, kullanıcıya Türkçe mesaj gönderir
function sqlHatasi(res, err, mesaj) {
  console.error(mesaj, err.message);
  hata(res, 500, mesaj);
}

function temizle(deger) {
  return typeof deger === "string" ? deger.trim() : "";
}

function epostaGecerliMi(eposta) {
  const parcalar = eposta.split("@");
  if (parcalar.length !== 2 || !parcalar[0] || eposta.includes(" ")) return false;
  return parcalar[1].indexOf(".") > 0 && !parcalar[1].endsWith(".");
}

function sadeceRakamMi(metin) {
  for (let i = 0; i < metin.length; i++) {
    if (metin[i] < "0" || metin[i] > "9") return false;
  }
  return metin.length > 0;
}

// 2026-02-31 gibi olmayan tarihleri de yakalar
function tarihGecerliMi(tarih) {
  const d = new Date(tarih + "T00:00:00Z");
  return !isNaN(d) && d.toISOString().split("T")[0] === tarih;
}

function bugun() {
  const d = new Date();
  const ay = String(d.getMonth() + 1).padStart(2, "0");
  const gun = String(d.getDate()).padStart(2, "0");
  return d.getFullYear() + "-" + ay + "-" + gun;
}

// Demo kart bilgilerini kontrol eder, kart bilgisi kaydedilmez
function kartGecerliMi(body) {
  const kartNo = temizle(body.card_number).split(" ").join("");
  const tarih = temizle(body.card_expiry).split("/");
  const cvv = temizle(body.card_cvv);

  if (!temizle(body.card_holder)) return false;
  if (kartNo.length !== 16 || !sadeceRakamMi(kartNo)) return false;
  if (tarih.length !== 2 || tarih[0].length !== 2 || tarih[1].length !== 2) return false;
  if (!sadeceRakamMi(tarih[0] + tarih[1])) return false;
  if (Number(tarih[0]) < 1 || Number(tarih[0]) > 12) return false;
  return (cvv.length === 3 || cvv.length === 4) && sadeceRakamMi(cvv);
}

// ---------------- OTURUM VE ŞİFRE

const oturumlar = {}; // giriş yapanlar: { oturumNo: kullanici }

function oturumNoAl(req) {
  const cerezler = (req.headers.cookie || "").split(";");
  for (let i = 0; i < cerezler.length; i++) {
    const parca = cerezler[i].trim().split("=");
    if (parca[0] === "carrentgoSession") return parca[1];
  }
  return "";
}

function mevcutKullanici(req) {
  return oturumlar[oturumNoAl(req)] || null;
}

function kullaniciBilgisi(k) {
  return { id: k.id, fullName: k.full_name, email: k.email, phone: k.phone, role: k.role };
}

function oturumAc(res, kullanici) {
  const no = crypto.randomBytes(16).toString("hex");
  oturumlar[no] = kullanici;
  res.setHeader("Set-Cookie", "carrentgoSession=" + no + "; Path=/; HttpOnly; SameSite=Lax");
  res.json({ user: kullaniciBilgisi(kullanici) });
}

function adminGerekli(req, res, next) {
  const kullanici = mevcutKullanici(req);
  if (!kullanici || kullanici.role !== "admin") {
    return hata(res, 403, "Bu alan sadece yöneticilere açıktır.");
  }
  next();
}

// Şifre açık yazılmaz, rastgele tuz ile karıştırılıp (hash) saklanır
function sifreHashle(sifre, tuz) {
  return "scrypt:" + tuz + ":" + crypto.scryptSync(sifre, tuz, 64).toString("hex");
}

function sifreDogruMu(sifre, kayitliHash) {
  if (!kayitliHash.startsWith("scrypt:")) return false;
  return sifreHashle(sifre, kayitliHash.split(":")[1]) === kayitliHash;
}

// ---------------- KAYIT VE GİRİŞ

// INSERT: yeni kullanıcı ekler
app.post("/api/auth/register", (req, res) => {
  const ad = temizle(req.body.full_name);
  const email = temizle(req.body.email).toLowerCase();
  const telefon = temizle(req.body.phone);
  const sifre = temizle(req.body.password);

  if (!ad || !epostaGecerliMi(email) || !telefon || sifre.length < 4) {
    return hata(res, 400, "Lütfen tüm alanları doğru doldurunuz. Şifre en az 4 karakter olmalıdır.");
  }
  if (temizle(req.body.password_confirm) !== sifre) return hata(res, 400, "Şifreler aynı olmalıdır.");
  if (email === ADMIN_EMAIL.toLowerCase()) return hata(res, 409, "Bu e-posta zaten kayıtlı.");
  if (!telefonGecerliMi(telefon)) return hata(res, 400, "Geçerli bir telefon numarası giriniz.");
  const sqlInsert = `INSERT INTO users (full_name, email, phone, password_hash) VALUES (?, ?, ?, ?)`;
  const hash = sifreHashle(sifre, crypto.randomBytes(16).toString("hex"));

  // this.lastID kullanabilmek için (err) => yerine function (err) yazıldı
  db.run(sqlInsert, [ad, email, telefon, hash], function (err) {
    // email sütunu UNIQUE olduğu için aynı e-posta ikinci kez eklenemez
    if (err && err.code === "SQLITE_CONSTRAINT") return hata(res, 409, "Bu e-posta zaten kayıtlı.");
    if (err) return sqlHatasi(res, err, "Kayıt eklenemedi.");
    console.log("Kullanıcı eklendi");
    oturumAc(res, { id: this.lastID, full_name: ad, email: email, phone: telefon, role: "user" });
  });
});

// SELECT: e-postaya göre kullanıcıyı bulur
app.post("/api/auth/login", (req, res) => {
  const email = temizle(req.body.email).toLowerCase();
  const sifre = temizle(req.body.password);

  if (email === ADMIN_EMAIL.toLowerCase() && sifre === ADMIN_SIFRE) {
    return oturumAc(res, { id: null, full_name: "Site Yöneticisi", email: ADMIN_EMAIL, phone: "", role: "admin" });
  }

  const sqlSelect = `SELECT * FROM users WHERE email = ?`;
  db.all(sqlSelect, [email], (err, rows) => {
    if (err) return sqlHatasi(res, err, "Giriş yapılamadı.");
    if (rows.length === 0 || !sifreDogruMu(sifre, rows[0].password_hash)) {
      return hata(res, 401, "E-posta veya şifre hatalı.");
    }
    oturumAc(res, rows[0]);
  });
});

// Oturumu kapatır
app.post("/api/auth/logout", (req, res) => {
  delete oturumlar[oturumNoAl(req)];
  res.json({ message: "Çıkış yapıldı." });
});

// Giriş yapan kullanıcıyı gönderir
app.get("/api/auth/me", (req, res) => {
  const kullanici = mevcutKullanici(req);
  res.json({ user: kullanici ? kullaniciBilgisi(kullanici) : null });
});

// ---------------- ARAÇLAR

// SELECT: tüm araçları listeler
function araclariListele(req, res) {
  const sqlSelect = `SELECT * FROM cars ORDER BY id`;
  db.all(sqlSelect, (err, rows) => {
    if (err) return sqlHatasi(res, err, "Araçlar listelenemedi.");
    res.json(rows);
  });
}

app.get("/api/cars", araclariListele);
app.get("/api/admin/cars", adminGerekli, araclariListele);

// SELECT: tek bir aracı getirir
app.get("/api/cars/:id", (req, res) => {
  const sqlSelect = `SELECT * FROM cars WHERE id = ?`;
  db.all(sqlSelect, [req.params.id], (err, rows) => {
    if (err) return sqlHatasi(res, err, "Araç getirilemedi.");
    if (rows.length === 0) return hata(res, 404, "Araç bulunamadı.");
    res.json(rows[0]);
  });
});

// INSERT: yeni araç ekler
app.post("/api/admin/cars", adminGerekli, (req, res) => {
  const marka = temizle(req.body.brand);
  const model = temizle(req.body.model);
  const fiyat = Number(req.body.daily_price);

  if (!marka || !model || !Number.isInteger(fiyat) || fiyat <= 0) {
    return hata(res, 400, "Marka, model ve geçerli fiyat zorunludur.");
  }

  // Formda sorulmayan bilgilere varsayılan değer yazılır
  const sqlInsert = `INSERT INTO cars
    (brand, model, daily_price, image_url, year, category, transmission, fuel, seats, luggage, description, features)
    VALUES (?, ?, ?, ?, 2025, 'Ekonomik', 'Otomatik', 'Benzin', 5, 'Standart', 'CarRentGo araç filosu.', 'Klima')`;

  db.run(sqlInsert, [marka, model, fiyat, temizle(req.body.image_url)], (err) => {
    if (err) return sqlHatasi(res, err, "Araç eklenemedi.");
    console.log("Araç eklendi");
    res.status(201).json({ message: "Araç eklendi." });
  });
});

// UPDATE: aracı günceller
app.put("/api/admin/cars/:id", adminGerekli, (req, res) => {
  const marka = temizle(req.body.brand);
  const model = temizle(req.body.model);
  const fiyat = Number(req.body.daily_price);

  if (!marka || !model || !Number.isInteger(fiyat) || fiyat <= 0) {
    return hata(res, 400, "Marka, model ve geçerli fiyat zorunludur.");
  }

  // Yeni fotoğraf seçilmediyse null gider ve COALESCE eski fotoğrafı korur
  let fotograf = temizle(req.body.image_url) || null;
  if (req.body.remove_image) fotograf = "";

  const sqlUpdate = `UPDATE cars SET brand = ?, model = ?, daily_price = ?,
    image_url = COALESCE(?, image_url) WHERE id = ?`;

  db.run(sqlUpdate, [marka, model, fiyat, fotograf, req.params.id], function (err) {
    if (err) return sqlHatasi(res, err, "Araç güncellenemedi.");
    if (this.changes === 0) return hata(res, 404, "Araç bulunamadı.");
    console.log("Araç güncellendi");
    res.json({ message: "Araç güncellendi." });
  });
});

// DELETE: aracı siler
app.delete("/api/admin/cars/:id", adminGerekli, (req, res) => {
  const sqlDelete = `DELETE FROM cars WHERE id = ?`;
  db.run(sqlDelete, [req.params.id], function (err) {
    if (err && err.code === "SQLITE_CONSTRAINT") {
      return hata(res, 400, "Bu araca bağlı rezervasyon bulunduğu için silinemedi.");
    }
    if (err) return sqlHatasi(res, err, "Araç silinemedi.");
    if (this.changes === 0) return hata(res, 404, "Araç bulunamadı.");
    console.log("Araç silindi");
    res.json({ message: "Araç silindi." });
  });
});

// ---------------- REZERVASYONLAR

// SELECT: e-postaya ait rezervasyonları listeler
app.get("/api/reservations", (req, res) => {
  const kullanici = mevcutKullanici(req);
  const email = temizle(req.query.email) || (kullanici ? kullanici.email : "");
  if (!email) return hata(res, 400, "Rezervasyonları görmek için e-posta giriniz.");

  const sqlSelect = `SELECT reservations.*, cars.brand, cars.model FROM reservations
    LEFT JOIN cars ON cars.id = reservations.car_id
    WHERE reservations.email = ? ORDER BY reservations.id DESC`;

  db.all(sqlSelect, [email.toLowerCase()], (err, rows) => {
    if (err) return sqlHatasi(res, err, "Rezervasyonlar listelenemedi.");
    res.json(rows);
  });
});

// INSERT: yeni rezervasyon ekler
app.post("/api/reservations", (req, res) => {
  const kullanici = mevcutKullanici(req);
  const ad = temizle(req.body.full_name);
  const email = temizle(req.body.email).toLowerCase();
  const telefon = temizle(req.body.phone);
  const alis = temizle(req.body.pickup_date);
  const teslim = temizle(req.body.return_date);
  const odeme = temizle(req.body.payment_method) || "ofiste";

  if (!ad || !epostaGecerliMi(email) || !telefon) {
    return hata(res, 400, "Ad, e-posta ve telefon bilgileri zorunludur.");
  }
  if (!tarihGecerliMi(alis) || !tarihGecerliMi(teslim)) return hata(res, 400, "Geçerli bir tarih aralığı seçiniz.");
  if (alis < bugun()) return hata(res, 400, "Alış tarihi geçmiş bir gün olamaz.");
  if (teslim <= alis) return hata(res, 400, "Teslim tarihi, alış tarihinden sonra olmalıdır.");
  if (odeme !== "ofiste" && odeme !== "kart") return hata(res, 400, "Geçersiz ödeme yöntemi seçildi.");
  if (odeme === "kart" && !kartGecerliMi(req.body)) {
    return hata(res, 400, "Lütfen geçerli demo kart bilgilerini doldurunuz.");
  }
  if (!telefonGecerliMi(telefon)) return hata(res, 400, "Geçerli bir telefon numarası giriniz.");
  const sqlSelect = `SELECT daily_price FROM cars WHERE id = ?`;
  db.all(sqlSelect, [req.body.car_id], (err, rows) => {
    if (err) return sqlHatasi(res, err, "Araç getirilemedi.");
    if (rows.length === 0) return hata(res, 404, "Araç bulunamadı.");

    // Toplam tutar tarayıcıdan alınmaz, burada hesaplanır
    const gun = (new Date(teslim) - new Date(alis)) / (1000 * 60 * 60 * 24);
    const toplam = gun * rows[0].daily_price;
    const kod = "CRG-" + Date.now() + "-" + Math.floor(Math.random() * 1000);

    // NOT EXISTS: araç bu tarihlerde doluysa kayıt eklenmez
    const sqlInsert = `INSERT INTO reservations
      (reservation_code, car_id, user_id, full_name, email, phone, pickup_location, return_location,
       pickup_date, return_date, days, total_price, payment_method, payment_status, status)
      SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'beklemede'
      WHERE NOT EXISTS (SELECT id FROM reservations
        WHERE car_id = ? AND status != 'iptal' AND pickup_date < ? AND return_date > ?)`;

    const degerler = [
      kod, req.body.car_id, kullanici ? kullanici.id : null, ad, email, telefon,
      temizle(req.body.pickup_location) || "Merkez Ofis",
      temizle(req.body.return_location) || "Merkez Ofis",
      alis, teslim, gun, toplam, odeme, odeme === "kart" ? "odendi" : "teslimatta",
      req.body.car_id, teslim, alis
    ];

    db.run(sqlInsert, degerler, function (err) {
      if (err) return sqlHatasi(res, err, "Rezervasyon eklenemedi.");
      if (this.changes === 0) return hata(res, 409, "Bu araç seçtiğiniz tarihlerde dolu.");
      console.log("Rezervasyon eklendi");
      res.status(201).json({ id: this.lastID, message: "Rezervasyon oluşturuldu." });
    });
  });
});

// UPDATE: müşteri kendi rezervasyonunu iptal eder
app.post("/api/reservations/:id/cancel", (req, res) => {
  const email = temizle(req.body.email).toLowerCase();
  const sqlUpdate = `UPDATE reservations SET status = 'iptal' WHERE id = ? AND email = ?`;
  db.run(sqlUpdate, [req.params.id, email], function (err) {
    if (err) return sqlHatasi(res, err, "Rezervasyon iptal edilemedi.");
    if (this.changes === 0) return hata(res, 404, "Bu e-postaya ait rezervasyon bulunamadı.");
    console.log("Rezervasyon iptal edildi");
    res.json({ message: "Rezervasyon iptal edildi." });
  });
});

// SELECT: yönetici için tüm rezervasyonları listeler
app.get("/api/admin/reservations", adminGerekli, (req, res) => {
  const sqlSelect = `SELECT reservations.*, cars.brand, cars.model FROM reservations
    LEFT JOIN cars ON cars.id = reservations.car_id ORDER BY reservations.id DESC`;
  db.all(sqlSelect, (err, rows) => {
    if (err) return sqlHatasi(res, err, "Rezervasyonlar listelenemedi.");
    res.json(rows);
  });
});

// UPDATE: rezervasyonun durumunu değiştirir (iptal dışında, araç o tarihlerde başkasındaysa değiştirmez)
app.patch("/api/admin/reservations/:id/status", adminGerekli, (req, res) => {
  const durum = temizle(req.body.status);
  if (!["beklemede", "onaylandi", "iptal"].includes(durum)) return hata(res, 400, "Geçersiz rezervasyon durumu.");
  const sqlUpdate = `UPDATE reservations SET status = ? WHERE id = ? AND (? = 'iptal' OR NOT EXISTS (
    SELECT id FROM reservations AS diger WHERE diger.id != reservations.id AND diger.car_id = reservations.car_id
      AND diger.status != 'iptal' AND diger.pickup_date < reservations.return_date AND diger.return_date > reservations.pickup_date))`;
  db.run(sqlUpdate, [durum, req.params.id, durum], function (err) {
    if (err) return sqlHatasi(res, err, "Rezervasyon güncellenemedi.");
    if (this.changes === 0 && durum === "iptal") return hata(res, 404, "Rezervasyon bulunamadı.");
    if (this.changes === 0) return hata(res, 409, "Onaylanamadı: araç bu tarihlerde dolu veya kayıt silinmiş.");
    console.log("Rezervasyon güncellendi");
    res.json({ message: "Rezervasyon güncellendi." });
  });
});

// DELETE: rezervasyonu siler
app.delete("/api/admin/reservations/:id", adminGerekli, (req, res) => {
  const sqlDelete = `DELETE FROM reservations WHERE id = ?`;
  db.run(sqlDelete, [req.params.id], function (err) {
    if (err) return sqlHatasi(res, err, "Rezervasyon silinemedi.");
    if (this.changes === 0) return hata(res, 404, "Rezervasyon bulunamadı.");
    console.log("Rezervasyon silindi");
    res.json({ message: "Rezervasyon silindi." });
  });
});

// ---------------- İLETİŞİM MESAJLARI

// INSERT: iletişim mesajını kaydeder
app.post("/api/messages", (req, res) => {
  const ad = temizle(req.body.full_name);
  const email = temizle(req.body.email);
  const konu = temizle(req.body.subject) || "Genel iletişim";
  const mesaj = temizle(req.body.message);

  if (!ad || !epostaGecerliMi(email) || !mesaj) {
    return hata(res, 400, "Lütfen ad, e-posta ve mesaj alanlarını doldurunuz.");
  }

  const sqlInsert = `INSERT INTO messages (full_name, email, subject, message) VALUES (?, ?, ?, ?)`;
  db.run(sqlInsert, [ad, email, konu, mesaj], (err) => {
    if (err) return sqlHatasi(res, err, "Mesaj kaydedilemedi.");
    console.log("Mesaj eklendi");
    res.status(201).json({ message: "Mesajınız gönderildi." });
  });
});

// ---------------- TELEFON KONTROLÜ

// Kayıt ve rezervasyonda kullanılır: harf kabul etmez, 10-15 rakam ister
// Boşluk, parantez, tire ve + işareti yazılabilir: +90 (555) 123 45 67
function telefonGecerliMi(telefon) {
  const izinliler = " ()-+";
  let rakamlar = "";

  for (let i = 0; i < telefon.length; i++) {
    if (!izinliler.includes(telefon[i])) rakamlar += telefon[i];
  }
  return sadeceRakamMi(rakamlar) && rakamlar.length >= 10 && rakamlar.length <= 15;
}

// ---------------- SUNUCUYU BAŞLAT

// Yukarıda yakalanmayan hatalar buraya düşer
app.use((err, req, res, next) => {
  console.error(err.message);
  hata(res, err.status || 500, "İstek işlenemedi. Fotoğraf çok büyük veya veri hatalı olabilir.");
});

app.listen(PORT, () => {
  console.log("CarRentGo http://localhost:" + PORT);
});
