const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const root = path.resolve(__dirname, '..');
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'carrentgo-simple-'));
const port = 33000 + Math.floor(Math.random() * 500);
const baseUrl = 'http://127.0.0.1:' + port;
const adminEmail = 'test-admin@carrentgo.com';
const adminPassword = 'TestAdmin123!';

const server = spawn(process.execPath, [path.join(root, 'src', 'server.js')], {
  cwd: root,
  env: {
    ...process.env,
    PORT: String(port),
    DB_PATH: path.join(tempDir, 'test.sqlite'),
    ADMIN_EMAIL: adminEmail,
    ADMIN_PASSWORD: adminPassword
  },
  stdio: ['ignore', 'pipe', 'pipe']
});

let serverError = '';
server.stderr.on('data', function (parca) {
  serverError += parca.toString();
});

// Sunucunun açılmasını bekler.
async function sunucuyuBekle() {
  for (let i = 0; i < 30; i++) {
    try {
      const cevap = await fetch(baseUrl + '/api/cars');
      if (cevap.ok) return;
    } catch (error) {
      // Sunucu açılırken kısa süreli bağlantı hatası olabilir.
    }

    await new Promise(function (resolve) {
      setTimeout(resolve, 100);
    });
  }

  throw new Error('Sunucu açılamadı. ' + serverError);
}

// İstek gönderir ve JSON/metin cevabı döndürür.
async function istek(url, ayarlar) {
  const cevap = await fetch(baseUrl + url, ayarlar);
  const tur = cevap.headers.get('content-type') || '';
  let veri = '';

  if (tur.includes('application/json')) {
    veri = await cevap.json();
  } else {
    veri = await cevap.text();
  }

  return { cevap: cevap, veri: veri };
}

// JSON gövdeli istek gönderir.
function jsonIstek(url, method, veri, cookie) {
  const headers = { 'Content-Type': 'application/json' };
  if (cookie) {
    headers.Cookie = cookie;
  }

  return istek(url, {
    method: method,
    headers: headers,
    body: JSON.stringify(veri)
  });
}

// Cevaptaki oturum cookie'sini alır.
function cookieAl(cevap) {
  const cookie = cevap.headers.get('set-cookie') || '';
  return cookie.split(';')[0];
}

// Tarihi birkaç gün ileri alır.
function tarihOlustur(gun) {
  const tarih = new Date();
  tarih.setDate(tarih.getDate() + gun);
  return tarih.toISOString().split('T')[0];
}

// Temel kullanıcı, rezervasyon ve admin akışlarını test eder.
async function testEt() {
  await sunucuyuBekle();

  const araclar = await istek('/api/cars');
  assert.strictEqual(araclar.cevap.status, 200);
  assert.strictEqual(araclar.veri.length, 12);

  const kayit = await jsonIstek('/api/auth/register', 'POST', {
    full_name: 'Test Kullanıcı',
    email: 'test@example.com',
    phone: '05551234567',
    password: '123456',
    password_confirm: '123456'
  });
  assert.strictEqual(kayit.cevap.status, 201);
  const kullaniciCookie = cookieAl(kayit.cevap);
  assert.ok(kullaniciCookie.includes('carrentgoSession='));

  const yanlisGiris = await jsonIstek('/api/auth/login', 'POST', {
    email: 'test@example.com',
    password: 'yanlis-sifre'
  });
  assert.strictEqual(yanlisGiris.cevap.status, 401);

  const dogruGiris = await jsonIstek('/api/auth/login', 'POST', {
    email: 'test@example.com',
    password: '123456'
  });
  assert.strictEqual(dogruGiris.cevap.status, 200);

  const rezervasyon = {
    car_id: 1,
    full_name: 'Test Kullanıcı',
    email: 'test@example.com',
    phone: '05551234567',
    pickup_date: tarihOlustur(30),
    return_date: tarihOlustur(33),
    pickup_location: 'Merkez Ofis',
    return_location: 'Merkez Ofis'
  };

  const yeniRez = await jsonIstek('/api/reservations', 'POST', rezervasyon, kullaniciCookie);
  assert.strictEqual(yeniRez.cevap.status, 201);
  assert.strictEqual(yeniRez.veri.reservation.status, 'beklemede');
  assert.strictEqual(yeniRez.veri.reservation.payment_method, 'ofiste');
  assert.strictEqual(yeniRez.veri.reservation.payment_status, 'teslimatta');

  const hataliKartRez = await jsonIstek('/api/reservations', 'POST', {
    car_id: 2,
    full_name: 'Test Kullanıcı',
    email: 'test@example.com',
    phone: '05551234567',
    pickup_date: tarihOlustur(30),
    return_date: tarihOlustur(33),
    pickup_location: 'Merkez Ofis',
    return_location: 'Merkez Ofis',
    payment_method: 'kart',
    card_holder: 'Test Kullanıcı',
    card_number: '1234',
    card_expiry: '12/28',
    card_cvv: '123'
  }, kullaniciCookie);
  assert.strictEqual(hataliKartRez.cevap.status, 400);

  const kartliRez = await jsonIstek('/api/reservations', 'POST', {
    car_id: 2,
    full_name: 'Test Kullanıcı',
    email: 'test@example.com',
    phone: '05551234567',
    pickup_date: tarihOlustur(30),
    return_date: tarihOlustur(33),
    pickup_location: 'Merkez Ofis',
    return_location: 'Merkez Ofis',
    payment_method: 'kart',
    card_holder: 'Test Kullanıcı',
    card_number: '4543 1234 5678 9012',
    card_expiry: '12/28',
    card_cvv: '123'
  }, kullaniciCookie);
  assert.strictEqual(kartliRez.cevap.status, 201);
  assert.strictEqual(kartliRez.veri.reservation.payment_method, 'kart');
  assert.strictEqual(kartliRez.veri.reservation.payment_status, 'odendi');
  assert.strictEqual(kartliRez.veri.reservation.card_number, undefined);

  const cakisma = await jsonIstek('/api/reservations', 'POST', rezervasyon, kullaniciCookie);
  assert.strictEqual(cakisma.cevap.status, 409);

  const liste = await istek('/api/reservations?email=test@example.com');
  assert.strictEqual(liste.cevap.status, 200);
  assert.strictEqual(liste.veri.length, 2);

  const iptal = await jsonIstek(
    '/api/reservations/' + yeniRez.veri.reservation.id + '/cancel',
    'POST',
    { email: 'test@example.com' },
    kullaniciCookie
  );
  assert.strictEqual(iptal.cevap.status, 200);
  assert.strictEqual(iptal.veri.status, 'iptal');

  const yetkisiz = await istek('/api/admin/cars');
  assert.strictEqual(yetkisiz.cevap.status, 403);

  const adminGiris = await jsonIstek('/api/auth/login', 'POST', {
    email: adminEmail,
    password: adminPassword
  });
  assert.strictEqual(adminGiris.cevap.status, 200);
  assert.strictEqual(adminGiris.veri.user.role, 'admin');
  const adminCookie = cookieAl(adminGiris.cevap);

  const adminAraclar = await istek('/api/admin/cars', {
    headers: { Cookie: adminCookie }
  });
  assert.strictEqual(adminAraclar.cevap.status, 200);

  const yeniArac = await jsonIstek('/api/admin/cars', 'POST', {
    brand: 'Skoda',
    model: 'Octavia',
    daily_price: 2200,
    image_url: 'data:image/png;base64,AAAA'
  }, adminCookie);
  assert.strictEqual(yeniArac.cevap.status, 201);
  assert.ok(yeniArac.veri.car.image_url.startsWith('data:image/'));

  const guncelArac = await jsonIstek('/api/admin/cars/' + yeniArac.veri.car.id, 'PUT', {
    brand: 'Skoda',
    model: 'Octavia',
    daily_price: 2300,
    remove_image: true
  }, adminCookie);
  assert.strictEqual(guncelArac.cevap.status, 200);
  assert.strictEqual(guncelArac.veri.car.daily_price, 2300);
  assert.strictEqual(guncelArac.veri.car.image_url, '');

  const silinen = await istek('/api/admin/cars/' + yeniArac.veri.car.id, {
    method: 'DELETE',
    headers: { Cookie: adminCookie }
  });
  assert.strictEqual(silinen.cevap.status, 200);

  console.log('Smoke test başarılı: kullanıcı, rezervasyon ve basit admin CRUD akışları çalışıyor.');
}

testEt()
  .catch(function (error) {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(function () {
    server.kill();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });
