const crypto = require('crypto');
const express = require('express');
const { ADMIN_EMAIL, ADMIN_PASSWORD } = require('../config/config');
const { getOne, runQuery } = require('../db/database');
const { temizle, hata, epostaGecerliMi } = require('../helpers/validation');
const { oturumAc, oturumKapat, mevcutKullanici, kullaniciBilgisi } = require('../helpers/session');

const router = express.Router();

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

router.post('/register', function (req, res) {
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

router.post('/login', function (req, res) {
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

router.post('/logout', function (req, res) {
  oturumKapat(res, req);
  res.json({ message: 'Çıkış yapıldı.' });
});

router.get('/me', function (req, res) {
  res.json({ user: kullaniciBilgisi(mevcutKullanici(req)) });
});

module.exports = router;
