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

module.exports = {
  temizle,
  hata,
  epostaGecerliMi,
  gunSayisiHesapla,
  rezervasyonVerisi,
  kartBilgisiGecerliMi
};
