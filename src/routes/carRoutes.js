const express = require('express');
const { getAll, getOne } = require('../db/database');
const { hata } = require('../helpers/validation');

const router = express.Router();

router.get('/', function (req, res) {
  res.json(getAll('SELECT * FROM cars ORDER BY id'));
});

router.get('/:id', function (req, res) {
  const arac = getOne('SELECT * FROM cars WHERE id = ?', [Number(req.params.id)]);
  if (!arac) return hata(res, 404, 'Araç bulunamadı.');
  res.json(arac);
});

module.exports = router;
