let aracListesi = [];

document.addEventListener('DOMContentLoaded', function () {
  const bugun = new Date().toISOString().split('T')[0];
  el('alis-tarihi').min = bugun;
  el('teslim-tarihi').min = bugun;

  el('rezervasyon-form').addEventListener('submit', rezervasyonOlustur);
  el('rezervasyon-getir').addEventListener('click', rezervasyonlariGetir);
  el('arac').addEventListener('change', tutarHesapla);
  el('alis-tarihi').addEventListener('change', tutarHesapla);
  el('teslim-tarihi').addEventListener('change', tutarHesapla);
  el('odeme-yontemi').addEventListener('change', odemeYontemiDegisti);

  // Kart numarasını 4'lü gruplar halinde biçimlendir
  el('kart-numarasi').addEventListener('input', function () {
    const rakamlar = sadeceRakamAl(degerAl('kart-numarasi')).slice(0, 16);
    let parcalar = '';
    for (let i = 0; i < rakamlar.length; i++) {
      if (i > 0 && i % 4 === 0) parcalar += ' ';
      parcalar += rakamlar[i];
    }
    el('kart-numarasi').value = parcalar;
  });

  el('kart-son-kullanma').addEventListener('input', function () {
    const rakamlar = sadeceRakamAl(degerAl('kart-son-kullanma')).slice(0, 4);
    el('kart-son-kullanma').value = rakamlar.length > 2
      ? rakamlar.slice(0, 2) + '/' + rakamlar.slice(2)
      : rakamlar;
  });

  el('rezervasyon-listesi').addEventListener('click', function (event) {
    if (event.target.classList.contains('iptal-btn')) {
      rezervasyonIptalEt(Number(event.target.dataset.id), event.target.dataset.email);
    }
  });

  odemeYontemiDegisti();

  apiIstek('/api/cars').then(aracSecenekleriniDoldur);
  apiIstek('/api/auth/me').then(function (sonuc) {
    kullaniciFormunuDoldur(sonuc.veri.user);
  });
});

function aracSecenekleriniDoldur(sonuc) {
  const secim = el('arac');
  if (!sonuc.tamam) {
    secim.innerHTML = '<option>Araçlar yüklenemedi</option>';
    return;
  }

  aracListesi = sonuc.veri;
  let html = '';
  for (let i = 0; i < aracListesi.length; i++) {
    const arac = aracListesi[i];
    html +=
      '<option value="' + arac.id + '">' +
        htmlTemizle(arac.brand + ' ' + arac.model) + ' - ' + fiyatYaz(arac.daily_price) +
      '</option>';
  }

  secim.innerHTML = html;

  const carId = Number(new URLSearchParams(window.location.search).get('car'));
  if (carId) secim.value = String(carId);
  tutarHesapla();
}

function kullaniciFormunuDoldur(kullanici) {
  if (!kullanici) return;
  el('ad-soyad').value = kullanici.fullName;
  el('email').value = kullanici.email;
  el('telefon').value = kullanici.phone;
  el('rezervasyon-email').value = kullanici.email;
}

function tutarHesapla() {
  const ozet = el('tutar-ozeti');
  const aracId = Number(degerAl('arac'));
  const alis = degerAl('alis-tarihi');
  const teslim = degerAl('teslim-tarihi');

  let seciliArac = null;
  for (let i = 0; i < aracListesi.length; i++) {
    if (aracListesi[i].id === aracId) seciliArac = aracListesi[i];
  }

  if (!seciliArac || !alis || !teslim) {
    ozet.textContent = 'Araç ve tarih seçtiğinizde toplam tutar burada görünür.';
    return;
  }

  const gun = Math.round((new Date(teslim) - new Date(alis)) / (1000 * 60 * 60 * 24));
  if (gun <= 0) {
    ozet.textContent = 'Teslim tarihi, alış tarihinden sonra olmalıdır.';
    return;
  }

  const toplam = gun * Number(seciliArac.daily_price);
  ozet.innerHTML =
    '<strong>Toplam Tutar:</strong> ' + toplam.toLocaleString('tr-TR') + ' TL ' +
    '(' + gun + ' gün × ' + fiyatYaz(seciliArac.daily_price) + ')';
}

function sadeceRakamAl(metin) {
  let sonuc = '';
  for (let i = 0; i < metin.length; i++) {
    if (metin[i] >= '0' && metin[i] <= '9') sonuc += metin[i];
  }
  return sonuc;
}

function odemeYontemiDegisti() {
  const kartSecili = degerAl('odeme-yontemi') === 'kart';
  const kartAlanlari = el('kart-alanlari');
  const buton = el('rezervasyon-gonder');
  const kartInputlari = ['kart-sahibi', 'kart-numarasi', 'kart-son-kullanma', 'kart-cvv'];

  for (let i = 0; i < kartInputlari.length; i++) {
    el(kartInputlari[i]).required = kartSecili;
  }

  if (kartSecili) {
    kartAlanlari.classList.remove('d-none');
    buton.textContent = 'Ödemeyi Tamamla ve Rezervasyon Oluştur';
  } else {
    kartAlanlari.classList.add('d-none');
    buton.textContent = 'Rezervasyon Oluştur';
  }
}

function rezervasyonOlustur(event) {
  event.preventDefault();

  const odemeYontemi = degerAl('odeme-yontemi');
  const kullaniciEmail = degerAl('email');
  const bilgiler = {
    car_id: Number(degerAl('arac')),
    full_name: degerAl('ad-soyad'),
    email: kullaniciEmail,
    phone: degerAl('telefon'),
    pickup_location: degerAl('alis-yeri'),
    return_location: degerAl('teslim-yeri'),
    pickup_date: degerAl('alis-tarihi'),
    return_date: degerAl('teslim-tarihi'),
    payment_method: odemeYontemi
  };

  if (odemeYontemi === 'kart') {
    bilgiler.card_holder = degerAl('kart-sahibi');
    bilgiler.card_number = degerAl('kart-numarasi');
    bilgiler.card_expiry = degerAl('kart-son-kullanma');
    bilgiler.card_cvv = degerAl('kart-cvv');
  }

  apiGonder('/api/reservations', 'POST', bilgiler).then(function (sonuc) {
    let mesaj = sonuc.veri.error;
    if (sonuc.tamam) {
      mesaj = odemeYontemi === 'kart'
        ? 'Ödeme alındı ve rezervasyon oluşturuldu.'
        : 'Rezervasyon oluşturuldu. Ödeme teslimatta alınacaktır.';
    }

    mesajYaz('rezervasyon-mesaj', mesaj, !sonuc.tamam);

    if (sonuc.tamam) {
      if (!degerAl('rezervasyon-email').trim()) {
        el('rezervasyon-email').value = kullaniciEmail;
      }
      el('rezervasyon-form').reset();
      odemeYontemiDegisti();
      tutarHesapla();
      rezervasyonlariGetir();
    }
  });
}

function rezervasyonlariGetir() {
  const email = degerAl('rezervasyon-email').trim();
  if (!email) {
    mesajYaz('rezervasyon-mesaj', 'Rezervasyonları görmek için e-posta giriniz.', true);
    return;
  }

  apiIstek('/api/reservations?email=' + encodeURIComponent(email)).then(function (sonuc) {
    const alan = el('rezervasyon-listesi');
    if (!sonuc.tamam || !sonuc.veri.length) {
      alan.innerHTML = '<p class="text-muted">Rezervasyon bulunamadı.</p>';
      return;
    }

    let html = '';
    for (let i = 0; i < sonuc.veri.length; i++) {
      const r = sonuc.veri[i];
      const odemeBilgisi = r.payment_status === 'odendi' ? 'Kart ile ödendi' : 'Teslimatta ödenecek';

      html +=
        '<div class="border rounded p-3 mb-2">' +
          '<strong>' + htmlTemizle(r.brand + ' ' + r.model) + '</strong>' +
          '<br>' + htmlTemizle(r.pickup_date + ' - ' + r.return_date) +
          '<br>Toplam: ' + Number(r.total_price).toLocaleString('tr-TR') + ' TL (' + odemeBilgisi + ')' +
          '<br>Durum: ' + htmlTemizle(r.status) +
          '<button class="btn btn-sm btn-outline-danger float-end iptal-btn" data-id="' + r.id + '" data-email="' + htmlTemizle(email) + '" type="button">İptal</button>' +
        '</div>';
    }

    alan.innerHTML = html;
  });
}

function rezervasyonIptalEt(id, email) {
  apiGonder('/api/reservations/' + id + '/cancel', 'POST', { email: email }).then(function (sonuc) {
    mesajYaz('rezervasyon-mesaj', sonuc.veri.error || sonuc.veri.message, !sonuc.tamam);
    if (sonuc.tamam) rezervasyonlariGetir();
  });
}
