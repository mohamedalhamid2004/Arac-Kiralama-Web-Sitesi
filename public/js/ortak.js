document.addEventListener('DOMContentLoaded', function () {
  menuOlustur();
  altBilgiOlustur();
  kullaniciBilgisiGoster();
});

function el(id) {
  return document.getElementById(id);
}

function degerAl(id) {
  return el(id).value;
}

function menuOlustur() {
  const alan = el('navbar');
  if (!alan) return;

  alan.innerHTML =
    '<nav class="navbar navbar-expand-lg navbar-dark site-navbar">' +
      '<div class="container">' +
        '<a class="navbar-brand fw-bold m-0" href="/anasayfa.html">Car<span class="brand-accent">RentGo</span></a>' +
        '<button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#ana-menu" ' +
          'aria-controls="ana-menu" aria-expanded="false" aria-label="Menüyü aç veya kapat">' +
          '<span class="navbar-toggler-icon"></span>' +
        '</button>' +
        '<div class="collapse navbar-collapse" id="ana-menu">' +
          '<div class="navbar-nav nav-center mx-auto">' +
            '<a class="nav-link" href="/anasayfa.html">Ana Sayfa</a>' +
            '<a class="nav-link" href="/filo.html">Araç Filosu</a>' +
            '<a class="nav-link" href="/rezervasyon.html">Rezervasyon</a>' +
            '<a class="nav-link" href="/hakkimizda.html">Hakkımızda</a>' +
            '<a class="nav-link" href="/iletisim.html">İletişim</a>' +
          '</div>' +
          '<div class="navbar-nav">' +
            '<a class="nav-link" href="/giris.html" id="giris-linki">Giriş / Kayıt</a>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</nav>';

  const aktifYol = window.location.pathname === '/' ? '/anasayfa.html' : window.location.pathname;
  const linkler = alan.querySelectorAll('.nav-link');
  for (let i = 0; i < linkler.length; i++) {
    if (linkler[i].pathname === aktifYol) {
      linkler[i].classList.add('active');
    }
  }
}

function altBilgiOlustur() {
  const alan = el('footer');
  if (!alan) return;

  alan.className = 'site-footer mt-5';
  alan.innerHTML =
    '<div class="container text-center">' +
      '<p class="mb-1">CarRentGo araç kiralama projesi</p>' +
      '<small>HTML, CSS, JavaScript, Node.js ve SQLite ile hazırlanmıştır.</small>' +
    '</div>';
}

function kullaniciBilgisiGoster() {
  const link = el('giris-linki');
  if (!link) return;

  apiIstek('/api/auth/me').then(function (sonuc) {
    if (!sonuc.veri.user) return;
    if (sonuc.veri.user.role === 'admin' && !el('yonetim-linki')) {
      const panelLink = document.createElement('a');
      panelLink.id = 'yonetim-linki';
      panelLink.className = 'nav-link';
      panelLink.href = '/yonetim.html';
      panelLink.textContent = 'Yönetim Paneli';
      link.parentNode.insertBefore(panelLink, link);
    }
    link.textContent = sonuc.veri.user.fullName + ' / Çıkış';
    link.href = '#';
    link.addEventListener('click', cikisYap);
  });
}

function cikisYap(event) {
  event.preventDefault();
  apiIstek('/api/auth/logout', { method: 'POST' }).then(function () {
    window.location.href = '/anasayfa.html';
  });
}

// XSS önlemi için HTML özel karakterlerini dönüştürür
function htmlTemizle(metin) {
  return String(metin || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function fiyatYaz(fiyat) {
  return Number(fiyat).toLocaleString('tr-TR') + ' TL / gün';
}

function aracKartiOlustur(arac, baslikEtiketi, altMetin, butonMetni) {
  const aracAdi = htmlTemizle(arac.brand + ' ' + arac.model);
  const etiket = baslikEtiketi || 'h2';
  const bilgi = altMetin || arac.category;
  const buton = butonMetni || 'Detay';

  return '<div class="col-md-6 col-lg-4">' +
    '<article class="card car-card shadow-sm">' +
      '<img src="' + htmlTemizle(arac.image_url) + '" alt="' + aracAdi + '">' +
      '<div class="card-body">' +
        '<' + etiket + ' class="h5">' + aracAdi + '</' + etiket + '>' +
        '<p class="text-muted">' + htmlTemizle(bilgi) + '</p>' +
        '<p class="price">' + fiyatYaz(arac.daily_price) + '</p>' +
        '<a class="btn btn-outline-dark" href="/arac-detay.html?id=' + arac.id + '">' + htmlTemizle(buton) + '</a>' +
      '</div>' +
    '</article>' +
  '</div>';
}

function mesajYaz(id, mesaj, hata) {
  const alan = el(id);
  if (!alan) return;
  alan.className = 'notice ' + (hata ? 'error' : 'success');
  alan.textContent = mesaj;
}

function apiGonder(url, method, veri) {
  return apiIstek(url, {
    method: method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(veri)
  });
}

function apiIstek(url, ayarlar) {
  return fetch(url, ayarlar)
    .then(function (cevap) {
      return cevap.json().then(function (veri) {
        return { tamam: cevap.ok, veri: veri };
      });
    })
    .catch(function () {
      return { tamam: false, veri: { error: 'Sunucuya bağlanılamadı.' } };
    });
}
