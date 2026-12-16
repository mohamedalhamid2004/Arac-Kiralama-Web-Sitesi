const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');
const { DB_PATH } = require('../config/config');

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

module.exports = {
  initDatabase,
  getAll,
  getOne,
  runQuery
};
