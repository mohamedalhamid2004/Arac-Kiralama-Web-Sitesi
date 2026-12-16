const express = require('express');
const { runQuery } = require('../db/database');
const { temizle, hata, epostaGecerliMi } = require('../helpers/validation');

const router = express.Router();

router.post('/', function (req, res) {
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

module.exports = router;
