const { hata } = require('./validation');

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

module.exports = {
  oturumAc,
  oturumKapat,
  mevcutKullanici,
  kullaniciBilgisi,
  adminGerekli
};
