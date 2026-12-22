const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const initSqlJs = require('sql.js');

// ==================== AYARLAR ====================

const PORT = Number(process.env.PORT) > 0 ? Number(process.env.PORT) : 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DB_PATH = process.env.DB_PATH
  ? path.resolve(__dirname, process.env.DB_PATH)
  : path.join(__dirname, 'data', 'carrentgo.sqlite');

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@carrentgo.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Admin1234!';

// ==================== VERİTABANI ====================

let database = null;

function saveDatabase() {
  if (!database) return;
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  fs.writeFileSync(DB_PATH, Buffer.from(database.export()));
}

async function initDatabase() {
  const sqlJs = await initSqlJs();

  if (fs.existsSync(DB_PATH)) {
    database = new sqlJs.Database(fs.readFileSync(DB_PATH));
  } else {
    database = new sqlJs.Database();
  }

  database.run(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS cars (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      brand TEXT NOT NULL,
      model TEXT NOT NULL,
      year INTEGER NOT NULL,
      category TEXT NOT NULL,
      transmission TEXT NOT NULL,
      fuel TEXT NOT NULL,
      seats INTEGER NOT NULL,
      luggage TEXT NOT NULL,
      daily_price INTEGER NOT NULL,
      description TEXT NOT NULL,
      features TEXT NOT NULL,
      image_url TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reservations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reservation_code TEXT NOT NULL UNIQUE,
      car_id INTEGER NOT NULL,
      user_id INTEGER,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      pickup_location TEXT NOT NULL,
      return_location TEXT NOT NULL,
      pickup_date TEXT NOT NULL,
      return_date TEXT NOT NULL,
      days INTEGER NOT NULL,
      total_price INTEGER NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'ofiste',
      payment_status TEXT NOT NULL DEFAULT 'teslimatta',
      status TEXT NOT NULL DEFAULT 'beklemede',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (car_id) REFERENCES cars(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Eski veritabanında ödeme sütunları yoksa ekle
  const sutunlar = getAll('PRAGMA table_info(reservations)');
  let odemeYontemiVar = false;
  let odemeDurumuVar = false;

  for (let i = 0; i < sutunlar.length; i++) {
    if (sutunlar[i].name === 'payment_method') odemeYontemiVar = true;
    if (sutunlar[i].name === 'payment_status') odemeDurumuVar = true;
  }

  if (!odemeYontemiVar) {
    database.run("ALTER TABLE reservations ADD COLUMN payment_method TEXT NOT NULL DEFAULT 'ofiste';");
  }
  if (!odemeDurumuVar) {
    database.run("ALTER TABLE reservations ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'teslimatta';");
  }

  // İlk açılışta örnek araçları ekle
  const countRow = getOne('SELECT COUNT(*) AS count FROM cars');
  if (countRow && countRow.count === 0) {
    const sampleCars = [
      ['Renault', 'Clio', 2023, 'Ekonomik', 'Otomatik', 'Benzin', 5, '391 L (2 Bavul)', 1350,
        'Şehir içi kullanım için düşük yakıt tüketimli, park etmesi kolay ve pratik hatchback.',
        'Klima,Bluetooth,Apple CarPlay,Arka Park Sensörü,Hız Sabitleyici', '/images/renault-clio.jpg'],
      ['Hyundai', 'i20', 2024, 'Ekonomik', 'Otomatik', 'Benzin', 5, '352 L (2 Bavul)', 1400,
        'Genç tasarımı, sessiz kabini ve ekonomik sürüşüyle günlük şehir içi kiralama için ideal.',
        'Klima,Geri Görüş Kamerası,Şerit Takip Asistanı,Android Auto,USB-C', '/images/hyundai-i20.jpg'],
      ['Fiat', 'Egea', 2024, 'Sedan', 'Manuel', 'Dizel', 5, '520 L (3 Bavul)', 1450,
        'Geniş bagaj hacmi ve düşük dizel tüketimi ile uzun yolculuklara uygun aile sedanı.',
        'Dijital Klima,Hız Sabitleyici,Park Sensörü,Yokuş Kalkış Desteği,Bluetooth', '/images/fiat-egea.jpg'],
      ['Renault', 'Megane', 2024, 'Sedan', 'Otomatik', 'Dizel', 5, '503 L (3 Bavul)', 1950,
        'Konforlu süspansiyon, geniş diz mesafesi ve ekonomik dizel motoruyla keyifli yolculuklar sunar.',
        'Çift Bölgeli Klima,Anahtarsız Giriş,Geri Görüş Kamerası,Apple CarPlay,LED Farlar', '/images/renault-megane.jpg'],
      ['Toyota', 'Corolla', 2024, 'Sedan', 'Otomatik', 'Hibrit', 5, '471 L (3 Bavul)', 2100,
        'Kendi kendini şarj eden hibrit teknolojisi ile şehir içinde çok düşük yakıt tüketimi sağlar.',
        'Adaptif Hız Sabitleyici,Geri Görüş Kamerası,Çift Bölgeli Klima,Şerit Takip,Bluetooth', '/images/toyota-corolla.jpg'],
      ['Volkswagen', 'Passat', 2023, 'Sedan', 'Otomatik', 'Dizel', 5, '586 L (4 Bavul)', 2550,
        'İş seyahatleri ve uzun yollar için yüksek yalıtımlı, geniş ve prestijli D segmenti sedan.',
        '3 Bölgeli Klima,Isıtmalı Koltuklar,Ön/Arka Park Sensörü,Hız Sabitleyici,Navigasyon', '/images/vw-passat.jpg'],
      ['Chery', 'Omoda 5', 2024, 'SUV', 'Otomatik', 'Benzin', 5, '378 L (3 Bavul)', 2400,
        'Modern dış tasarımı, yüksek sürüş pozisyonu ve zengin teknolojik donanımıyla dikkat çeken SUV.',
        '360 Derece Kamera,Sunroof,Kablosuz Şarj,Apple CarPlay,Kör Nokta Uyarı', '/images/chery-omoda5.jpg'],
      ['Hyundai', 'Tucson', 2024, 'SUV', 'Otomatik', 'Dizel', 5, '598 L (4 Bavul)', 2850,
        'Kalabalık aileler ve tatil yolculukları için çok geniş bagaj ve üst düzey yol tutuşu sunan SUV.',
        'Panoramik Cam Tavan,Isıtmalı Koltuklar,Geri Görüş Kamerası,Şerit Takip,Çift Bölgeli Klima', '/images/hyundai-tucson.jpg'],
      ['Togg', 'T10X', 2024, 'Elektrikli', 'Otomatik', 'Elektrik', 5, '441 L (3 Bavul)', 2700,
        'Sıfır emisyonlu, sessiz ve hızlı şarj destekli yerli elektrikli SUV ile modern sürüş deneyimi.',
        'Hızlı Şarj (DC),Uçtan Uca Dijital Ekran,360 Derece Kamera,Adaptif Hız Sabitleyici,Isıtmalı Koltuklar', '/images/togg-t10x.jpg'],
      ['Volkswagen', 'Caravelle', 2024, 'Minivan', 'Otomatik', 'Dizel', 8, '1200 L (6 Bavul)', 3400,
        '8 kişilik ferah kabini ve dev bagaj alanıyla grup gezileri ve havalimanı transferleri için ideal.',
        '8 Kişilik Geniş Kabin,Arka Bağımsız Klima,Elektrikli Sürgülü Kapı,Geri Görüş Kamerası,Hız Sabitleyici', '/images/vw-caravelle.jpg'],
      ['BMW', '320i', 2023, 'Lüks', 'Otomatik', 'Benzin', 5, '480 L (3 Bavul)', 3600,
        'Sportif sürüş dinamikleri ve zarif iç mekanıyla özel günler ve iş toplantıları için premium sedan.',
        'Deri Döşeme,Sunroof,Geri Görüş Kamerası,Apple CarPlay,3 Bölgeli Dijital Klima', '/images/bmw-320i.jpg'],
      ['Mercedes-Benz', 'C200', 2024, 'Lüks', 'Otomatik', 'Benzin', 5, '455 L (3 Bavul)', 4100,
        'Üst düzey konfor, sessiz sürüş ve seçkin tasarım arayanlar için lüks segment sedan.',
        'Ambiyans Aydınlatma,Deri Koltuklar,360 Derece Kamera,Kablosuz Şarj,Adaptif LED Farlar', '/images/mercedes-c200.jpg']
    ];

    for (let i = 0; i < sampleCars.length; i++) {
      database.run(
        'INSERT INTO cars (brand, model, year, category, transmission, fuel, seats, luggage, daily_price, description, features, image_url) ' +
        'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        sampleCars[i]
      );
    }
  }

  saveDatabase();
}

function getAll(sql, params) {
  const statement = database.prepare(sql);
  const rows = [];

  try {
    if (params) statement.bind(params);
    while (statement.step()) {
      rows.push(statement.getAsObject());
    }
  } finally {
    statement.free();
  }

  return rows;
}

function getOne(sql, params) {
  const rows = getAll(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

function runQuery(sql, params) {
  database.run(sql, params);
  const changes = database.getRowsModified();
  const idRow = getOne('SELECT last_insert_rowid() AS id');
  saveDatabase();
  return {
    lastInsertRowid: idRow ? idRow.id : null,
    changes
  };
}

// ==================== HATA KONTROLLERİ ====================

const GUN_MS = 1000 * 60 * 60 * 24;

function temizle(deger) {
  return typeof deger === 'string' ? deger.trim() : '';
}

function hata(res, kod, mesaj) {
  return res.status(kod).json({ error: mesaj });
}

function sadeceRakamMi(metin) {
  if (!metin) return false;
  for (let i = 0; i < metin.length; i++) {
    if (metin[i] < '0' || metin[i] > '9') return false;
  }
  return true;
}

function epostaGecerliMi(eposta) {
  if (!eposta || eposta.includes(' ')) return false;
  const parcalar = eposta.split('@');
  if (parcalar.length !== 2) return false;

  const alanAdi = parcalar[1];
  const nokta = alanAdi.indexOf('.');
  return Boolean(parcalar[0]) && nokta > 0 && !alanAdi.endsWith('.');
}

function tarihUtc(tarih) {
  const p = tarih.split('-');
  return Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
}

function tarihGecerliMi(tarih) {
  if (typeof tarih !== 'string') return false;
  const p = tarih.split('-');
  if (p.length !== 3) return false;
  if (p[0].length !== 4 || p[1].length !== 2 || p[2].length !== 2) return false;
  if (!sadeceRakamMi(p[0]) || !sadeceRakamMi(p[1]) || !sadeceRakamMi(p[2])) return false;

  const yil = Number(p[0]);
  const ay = Number(p[1]);
  const gun = Number(p[2]);
  const d = new Date(Date.UTC(yil, ay - 1, gun));
  return d.getUTCFullYear() === yil && d.getUTCMonth() === ay - 1 && d.getUTCDate() === gun;
}

function gunSayisiHesapla(baslangic, bitis) {
  return Math.round((tarihUtc(bitis) - tarihUtc(baslangic)) / GUN_MS);
}

function bugun() {
  const d = new Date();
  const ay = String(d.getMonth() + 1).padStart(2, '0');
  const gun = String(d.getDate()).padStart(2, '0');
  return d.getFullYear() + '-' + ay + '-' + gun;
}

function rezervasyonVerisi(body, kullanici) {
  let ad = temizle(body.full_name);
  let email = temizle(body.email);
  let telefon = temizle(body.phone);

  if (kullanici) {
    if (!ad) ad = kullanici.full_name;
    if (!email) email = kullanici.email;
    if (!telefon) telefon = kullanici.phone;
  }

  email = email.toLowerCase();
  const alis = temizle(body.pickup_date);
  const teslim = temizle(body.return_date);

  if (!ad || !epostaGecerliMi(email) || !telefon) {
    return { hata: 'Ad, e-posta ve telefon bilgileri zorunludur.' };
  }
  if (!tarihGecerliMi(alis) || !tarihGecerliMi(teslim)) {
    return { hata: 'Geçerli bir tarih aralığı seçiniz.' };
  }
  if (alis < bugun() || teslim <= alis) {
    return { hata: 'Teslim tarihi, alış tarihinden sonra olmalıdır.' };
  }

  return { ad, email, telefon, alis, teslim };
}

// Demo kart bilgilerini kontrol eder
function kartBilgisiGecerliMi(body) {
  const kartSahibi = temizle(body.card_holder);
  const kartNo = temizle(body.card_number).split(' ').join('');
  const skt = temizle(body.card_expiry).split('/');
  const cvv = temizle(body.card_cvv);

  if (!kartSahibi || kartNo.length !== 16 || !sadeceRakamMi(kartNo)) return false;
  if (skt.length !== 2 || skt[0].length !== 2 || skt[1].length !== 2) return false;
  if (!sadeceRakamMi(skt[0]) || !sadeceRakamMi(skt[1])) return false;

  const ay = Number(skt[0]);
  if (ay < 1 || ay > 12) return false;
  if ((cvv.length !== 3 && cvv.length !== 4) || !sadeceRakamMi(cvv)) return false;

  return true;
}

// ==================== OTURUM ====================

const oturumlar = {};

function oturumIdAl(req) {
  const parcalar = (req.headers.cookie || '').split(';');

  for (let i = 0; i < parcalar.length; i++) {
    const esitlik = parcalar[i].indexOf('=');
    if (esitlik === -1) continue;

    const ad = parcalar[i].slice(0, esitlik).trim();
    const deger = parcalar[i].slice(esitlik + 1).trim();
    if (ad === 'carrentgoSession') {
      return decodeURIComponent(deger);
    }
  }

  return '';
}

function oturumAc(res, kullanici) {
  const id = 'oturum-' + Date.now() + '-' + Math.floor(Math.random() * 100000);
  oturumlar[id] = kullanici;
  res.setHeader('Set-Cookie', 'carrentgoSession=' + encodeURIComponent(id) + '; Path=/; SameSite=Lax');
}

function oturumKapat(res, req) {
  delete oturumlar[oturumIdAl(req)];
  res.setHeader('Set-Cookie', 'carrentgoSession=; Path=/; Max-Age=0; SameSite=Lax');
}

function mevcutKullanici(req) {
  return oturumlar[oturumIdAl(req)] || null;
}

function kullaniciBilgisi(kullanici) {
  if (!kullanici) return null;
  return {
    id: kullanici.id,
    fullName: kullanici.full_name,
    email: kullanici.email,
    phone: kullanici.phone,
    role: kullanici.role
  };
}

function adminGerekli(req, res, next) {
  const kullanici = mevcutKullanici(req);
  if (!kullanici || kullanici.role !== 'admin') {
    return hata(res, 403, 'Bu alan sadece yöneticilere açıktır.');
  }
  next();
}

// ==================== SUNUCU ====================

const app = express();

app.use(express.json({ limit: '2mb' }));
app.use(express.static(PUBLIC_DIR));

app.get('/', function (req, res) {
  res.sendFile(path.join(PUBLIC_DIR, 'anasayfa.html'));
});

// ==================== KAYIT VE GİRİŞ ====================

// Şifreyi rastgele tuz (salt) ile scrypt kullanarak güvenli şekilde özetler
function sifreHashle(sifre) {
  const tuz = crypto.randomBytes(16).toString('hex');
  const ozet = crypto.scryptSync(sifre, tuz, 64).toString('hex');
  return 'scrypt:' + tuz + ':' + ozet;
}

// Girilen şifreyi veritabanındaki hash ile doğrular
function sifreDogrula(sifre, kayitliHash) {
  if (!kayitliHash) return false;
  if (!kayitliHash.startsWith('scrypt:')) {
    return kayitliHash === sifre;
  }

  const parcalar = kayitliHash.split(':');
  if (parcalar.length !== 3) return false;

  const gercekOzet = Buffer.from(parcalar[2], 'hex');
  const girilenOzet = crypto.scryptSync(sifre, parcalar[1], 64);
  if (gercekOzet.length !== girilenOzet.length) return false;

  return crypto.timingSafeEqual(gercekOzet, girilenOzet);
}

app.post('/api/auth/register', function (req, res) {
  const body = req.body || {};
  const ad = temizle(body.full_name);
  const email = temizle(body.email).toLowerCase();
  const telefon = temizle(body.phone);
  const sifre = temizle(body.password);

  if (!ad || !epostaGecerliMi(email) || !telefon || sifre.length < 4) {
    return hata(res, 400, 'Lütfen tüm alanları doğru doldurunuz.');
  }
  if (body.password_confirm && body.password_confirm !== sifre) {
    return hata(res, 400, 'Şifreler aynı olmalıdır.');
  }
  if (email === ADMIN_EMAIL.toLowerCase() || getOne('SELECT id FROM users WHERE email = ?', [email])) {
    return hata(res, 409, 'Bu e-posta zaten kayıtlı.');
  }

  const sonuc = runQuery(
    'INSERT INTO users (full_name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)',
    [ad, email, telefon, sifreHashle(sifre), 'user']
  );

  const kullanici = { id: sonuc.lastInsertRowid, full_name: ad, email, phone: telefon, role: 'user' };
  oturumAc(res, kullanici);
  res.status(201).json({ user: kullaniciBilgisi(kullanici) });
});

app.post('/api/auth/login', function (req, res) {
  const body = req.body || {};
  const email = temizle(body.email).toLowerCase();
  const sifre = temizle(body.password);

  if (email === ADMIN_EMAIL.toLowerCase() && sifre === ADMIN_PASSWORD) {
    const admin = { id: 0, full_name: 'Site Yöneticisi', email: ADMIN_EMAIL, phone: '', role: 'admin' };
    oturumAc(res, admin);
    return res.json({ user: kullaniciBilgisi(admin) });
  }

  const kullanici = getOne('SELECT * FROM users WHERE email = ?', [email]);

  if (!kullanici || !sifreDogrula(sifre, kullanici.password_hash)) {
    return hata(res, 401, 'E-posta veya şifre hatalı.');
  }

  oturumAc(res, kullanici);
  res.json({ user: kullaniciBilgisi(kullanici) });
});

app.post('/api/auth/logout', function (req, res) {
  oturumKapat(res, req);
  res.json({ message: 'Çıkış yapıldı.' });
});

app.get('/api/auth/me', function (req, res) {
  res.json({ user: kullaniciBilgisi(mevcutKullanici(req)) });
});

// ==================== ARAÇLAR ====================

app.get('/api/cars', function (req, res) {
  res.json(getAll('SELECT * FROM cars ORDER BY id'));
});

app.get('/api/cars/:id', function (req, res) {
  const arac = getOne('SELECT * FROM cars WHERE id = ?', [Number(req.params.id)]);
  if (!arac) return hata(res, 404, 'Araç bulunamadı.');
  res.json(arac);
});

// ==================== REZERVASYONLAR ====================

const REZERVASYON_SORGUSU =
  'SELECT reservations.*, cars.brand, cars.model, cars.image_url ' +
  'FROM reservations LEFT JOIN cars ON cars.id = reservations.car_id';

app.get('/api/reservations', function (req, res) {
  const kullanici = mevcutKullanici(req);
  const email = temizle(req.query.email) || (kullanici ? kullanici.email : '');
  if (!email) return hata(res, 400, 'Rezervasyonları görmek için e-posta giriniz.');

  const liste = getAll(
    REZERVASYON_SORGUSU + ' WHERE reservations.email = ? ORDER BY reservations.id DESC',
    [email]
  );
  res.json(liste);
});

app.post('/api/reservations', function (req, res) {
  const body = req.body || {};
  const kullanici = mevcutKullanici(req);
  const veri = rezervasyonVerisi(body, kullanici);
  if (veri.hata) return hata(res, 400, veri.hata);

  const odemeYontemi = temizle(body.payment_method) || 'ofiste';
  if (odemeYontemi !== 'ofiste' && odemeYontemi !== 'kart') {
    return hata(res, 400, 'Geçersiz ödeme yöntemi seçildi.');
  }

  let odemeDurumu = 'teslimatta';
  if (odemeYontemi === 'kart') {
    if (!kartBilgisiGecerliMi(body)) {
      return hata(res, 400, 'Lütfen geçerli demo kart bilgilerini doldurunuz.');
    }
    odemeDurumu = 'odendi';
  }

  const arac = getOne('SELECT * FROM cars WHERE id = ?', [Number(body.car_id)]);
  if (!arac) return hata(res, 404, 'Araç bulunamadı.');

  // Aynı tarihlerde aktif rezervasyon var mı kontrol et
  const cakisma = getOne(
    "SELECT id FROM reservations WHERE car_id = ? AND status != 'iptal' AND pickup_date < ? AND return_date > ?",
    [arac.id, veri.teslim, veri.alis]
  );
  if (cakisma) return hata(res, 409, 'Bu araç seçtiğiniz tarihlerde dolu.');

  const gun = gunSayisiHesapla(veri.alis, veri.teslim);
  const kod = 'CRG-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
  const sonuc = runQuery(
    'INSERT INTO reservations ' +
    '(reservation_code, car_id, user_id, full_name, email, phone, pickup_location, ' +
    'return_location, pickup_date, return_date, days, total_price, payment_method, payment_status, status) ' +
    'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [
      kod,
      arac.id,
      kullanici ? kullanici.id : null,
      veri.ad,
      veri.email,
      veri.telefon,
      temizle(body.pickup_location) || 'Merkez Ofis',
      temizle(body.return_location) || 'Merkez Ofis',
      veri.alis,
      veri.teslim,
      gun,
      gun * Number(arac.daily_price),
      odemeYontemi,
      odemeDurumu,
      'beklemede'
    ]
  );

  const rezervasyon = getOne(REZERVASYON_SORGUSU + ' WHERE reservations.id = ?', [sonuc.lastInsertRowid]);
  res.status(201).json({ reservation: rezervasyon });
});

app.post('/api/reservations/:id/cancel', function (req, res) {
  const body = req.body || {};
  const kullanici = mevcutKullanici(req);
  const rezervasyon = getOne('SELECT * FROM reservations WHERE id = ?', [Number(req.params.id)]);
  const email = temizle(body.email) || (kullanici ? kullanici.email : '');

  if (!rezervasyon) return hata(res, 404, 'Rezervasyon bulunamadı.');
  if (!email || email.toLowerCase() !== rezervasyon.email.toLowerCase()) {
    return hata(res, 403, 'Bu rezervasyonu iptal etme yetkiniz yok.');
  }

  runQuery('UPDATE reservations SET status = ? WHERE id = ?', ['iptal', rezervasyon.id]);
  res.json({ status: 'iptal', message: 'Rezervasyon iptal edildi.' });
});

// ==================== İLETİŞİM MESAJLARI ====================

app.post('/api/messages', function (req, res) {
  const body = req.body || {};
  const ad = temizle(body.full_name);
  const email = temizle(body.email);
  const konu = temizle(body.subject) || 'Genel iletişim';
  const mesaj = temizle(body.message);

  if (!ad || !epostaGecerliMi(email) || !mesaj) {
    return hata(res, 400, 'Lütfen ad, e-posta ve mesaj alanlarını doldurunuz.');
  }

  runQuery(
    'INSERT INTO messages (full_name, email, subject, message) VALUES (?, ?, ?, ?)',
    [ad, email, konu, mesaj]
  );
  res.status(201).json({ message: 'Mesajınız gönderildi.' });
});

// ==================== YÖNETİM PANELİ ====================

const GECERLI_DURUMLAR = ['beklemede', 'onaylandi', 'iptal'];

app.post('/api/admin/login', function (req, res) {
  const body = req.body || {};
  const email = temizle(body.email);
  const sifre = temizle(body.password);

  if (email !== ADMIN_EMAIL || sifre !== ADMIN_PASSWORD) {
    return hata(res, 401, 'Yönetici bilgileri hatalı.');
  }

  const admin = { id: 0, full_name: 'Site Yöneticisi', email: ADMIN_EMAIL, phone: '', role: 'admin' };
  oturumAc(res, admin);
  res.json({ user: kullaniciBilgisi(admin) });
});

app.get('/api/admin/cars', adminGerekli, function (req, res) {
  res.json(getAll('SELECT * FROM cars ORDER BY id'));
});

app.post('/api/admin/cars', adminGerekli, function (req, res) {
  const body = req.body || {};
  const marka = temizle(body.brand);
  const model = temizle(body.model);
  const fiyat = Number(body.daily_price);

  if (!marka || !model || !Number.isInteger(fiyat) || fiyat <= 0) {
    return hata(res, 400, 'Marka, model ve geçerli fiyat zorunludur.');
  }

  const sonuc = runQuery(
    'INSERT INTO cars ' +
    '(brand, model, year, category, transmission, fuel, seats, luggage, daily_price, description, features, image_url) ' +
    'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [
      marka,
      model,
      Number(body.year) || 2025,
      temizle(body.category) || 'Ekonomik',
      temizle(body.transmission) || 'Otomatik',
      temizle(body.fuel) || 'Benzin',
      Number(body.seats) || 5,
      temizle(body.luggage) || 'Standart',
      fiyat,
      temizle(body.description) || 'CarRentGo araç filosu.',
      temizle(body.features) || 'Klima',
      temizle(body.image_url)
    ]
  );

  res.status(201).json({ car: getOne('SELECT * FROM cars WHERE id = ?', [sonuc.lastInsertRowid]) });
});

app.put('/api/admin/cars/:id', adminGerekli, function (req, res) {
  const eski = getOne('SELECT * FROM cars WHERE id = ?', [Number(req.params.id)]);
  if (!eski) return hata(res, 404, 'Araç bulunamadı.');

  const body = req.body || {};
  const marka = temizle(body.brand) || eski.brand;
  const model = temizle(body.model) || eski.model;
  const fiyat = Number(body.daily_price) || eski.daily_price;

  let imageUrl = eski.image_url;
  if (body.image_url !== undefined) imageUrl = body.image_url;
  if (body.remove_image === true) imageUrl = '';

  runQuery(
    'UPDATE cars SET brand = ?, model = ?, daily_price = ?, image_url = ? WHERE id = ?',
    [marka, model, fiyat, temizle(imageUrl), eski.id]
  );
  res.json({ car: getOne('SELECT * FROM cars WHERE id = ?', [eski.id]) });
});

app.delete('/api/admin/cars/:id', adminGerekli, function (req, res) {
  try {
    const sonuc = runQuery('DELETE FROM cars WHERE id = ?', [Number(req.params.id)]);
    if (!sonuc.changes) return hata(res, 404, 'Araç bulunamadı.');
    res.json({ message: 'Araç silindi.' });
  } catch (error) {
    hata(res, 400, 'Bu araca bağlı rezervasyon bulunduğu için silinemedi.');
  }
});

app.get('/api/admin/reservations', adminGerekli, function (req, res) {
  res.json(getAll(REZERVASYON_SORGUSU + ' ORDER BY reservations.id DESC'));
});

app.patch('/api/admin/reservations/:id/status', adminGerekli, function (req, res) {
  const durum = temizle(req.body && req.body.status);
  if (!GECERLI_DURUMLAR.includes(durum)) {
    return hata(res, 400, 'Geçersiz rezervasyon durumu.');
  }

  const sonuc = runQuery('UPDATE reservations SET status = ? WHERE id = ?', [durum, Number(req.params.id)]);
  if (!sonuc.changes) return hata(res, 404, 'Rezervasyon bulunamadı.');
  res.json({ status: durum, message: 'Rezervasyon güncellendi.' });
});

app.delete('/api/admin/reservations/:id', adminGerekli, function (req, res) {
  const sonuc = runQuery('DELETE FROM reservations WHERE id = ?', [Number(req.params.id)]);
  if (!sonuc.changes) return hata(res, 404, 'Rezervasyon bulunamadı.');
  res.json({ message: 'Rezervasyon silindi.' });
});

// ==================== SUNUCUYU BAŞLAT ====================

app.use(function (error, req, res, next) {
  console.error(error);
  hata(res, 500, 'Sunucuda bir hata oluştu.');
});

initDatabase()
  .then(function () {
    app.listen(PORT, function () {
      console.log('CarRentGo http://localhost:' + PORT);
    });
  })
  .catch(function (error) {
    console.error('Veritabanı başlatılamadı:', error);
    process.exit(1);
  });
