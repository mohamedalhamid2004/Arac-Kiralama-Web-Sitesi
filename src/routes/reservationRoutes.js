const express = require('express');
const { getAll, getOne, runQuery } = require('../db/database');
const {
  temizle,
  hata,
  gunSayisiHesapla,
  rezervasyonVerisi,
  kartBilgisiGecerliMi
} = require('../helpers/validation');
const { mevcutKullanici } = require('../helpers/session');

const router = express.Router();
const REZERVASYON_SORGUSU =
  'SELECT reservations.*, cars.brand, cars.model, cars.image_url ' +
  'FROM reservations LEFT JOIN cars ON cars.id = reservations.car_id';

router.get('/', function (req, res) {
  const kullanici = mevcutKullanici(req);
  const email = temizle(req.query.email) || (kullanici ? kullanici.email : '');
  if (!email) return hata(res, 400, 'Rezervasyonları görmek için e-posta giriniz.');

  const liste = getAll(
    REZERVASYON_SORGUSU + ' WHERE reservations.email = ? ORDER BY reservations.id DESC',
    [email]
  );
  res.json(liste);
});

router.post('/', function (req, res) {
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

router.post('/:id/cancel', function (req, res) {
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

module.exports = router;
