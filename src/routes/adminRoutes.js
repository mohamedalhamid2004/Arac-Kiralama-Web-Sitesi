const express = require('express');
const { ADMIN_EMAIL, ADMIN_PASSWORD } = require('../config/config');
const { getAll, getOne, runQuery } = require('../db/database');
const { temizle, hata } = require('../helpers/validation');
const { oturumAc, kullaniciBilgisi, adminGerekli } = require('../helpers/session');

const router = express.Router();
const GECERLI_DURUMLAR = ['beklemede', 'onaylandi', 'iptal'];
const REZERVASYON_SORGUSU =
  'SELECT reservations.*, cars.brand, cars.model, cars.image_url ' +
  'FROM reservations LEFT JOIN cars ON cars.id = reservations.car_id';

router.post('/login', function (req, res) {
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

router.get('/cars', adminGerekli, function (req, res) {
  res.json(getAll('SELECT * FROM cars ORDER BY id'));
});

router.post('/cars', adminGerekli, function (req, res) {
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

router.put('/cars/:id', adminGerekli, function (req, res) {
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

router.delete('/cars/:id', adminGerekli, function (req, res) {
  try {
    const sonuc = runQuery('DELETE FROM cars WHERE id = ?', [Number(req.params.id)]);
    if (!sonuc.changes) return hata(res, 404, 'Araç bulunamadı.');
    res.json({ message: 'Araç silindi.' });
  } catch (error) {
    hata(res, 400, 'Bu araca bağlı rezervasyon bulunduğu için silinemedi.');
  }
});

router.get('/reservations', adminGerekli, function (req, res) {
  res.json(getAll(REZERVASYON_SORGUSU + ' ORDER BY reservations.id DESC'));
});

router.patch('/reservations/:id/status', adminGerekli, function (req, res) {
  const durum = temizle(req.body && req.body.status);
  if (!GECERLI_DURUMLAR.includes(durum)) {
    return hata(res, 400, 'Geçersiz rezervasyon durumu.');
  }

  const sonuc = runQuery('UPDATE reservations SET status = ? WHERE id = ?', [durum, Number(req.params.id)]);
  if (!sonuc.changes) return hata(res, 404, 'Rezervasyon bulunamadı.');
  res.json({ status: durum, message: 'Rezervasyon güncellendi.' });
});

router.delete('/reservations/:id', adminGerekli, function (req, res) {
  const sonuc = runQuery('DELETE FROM reservations WHERE id = ?', [Number(req.params.id)]);
  if (!sonuc.changes) return hata(res, 404, 'Rezervasyon bulunamadı.');
  res.json({ message: 'Rezervasyon silindi.' });
});

module.exports = router;
