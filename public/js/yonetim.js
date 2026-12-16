let adminAraclar = [];
let duzenlenenArac = null;
let fotografSilindi = false;

document.addEventListener('DOMContentLoaded', function () {
  el('admin-cikis').addEventListener('click', adminCikis);
  el('yeni-arac').addEventListener('click', function () { aracFormuAc(null); });
  el('form-kapat').addEventListener('click', aracFormuKapat);
  el('fotograf-sil').addEventListener('click', function () {
    fotografSilindi = true;
    el('admin-gorsel').value = '';
  });
  el('arac-formu').addEventListener('submit', aracKaydet);

  const menuButonlari = document.querySelectorAll('.admin-menu button');
  for (let i = 0; i < menuButonlari.length; i++) {
    menuButonlari[i].addEventListener('click', function () {
      bolumGoster(menuButonlari[i].dataset.bolum);
    });
  }

  el('admin-arac-listesi').addEventListener('click', function (event) {
    const tiklanan = event.target;
    if (!tiklanan.dataset.id) return;

    const id = Number(tiklanan.dataset.id);
    if (tiklanan.classList.contains('duzenle-btn')) aracFormuAc(id);
    if (tiklanan.classList.contains('sil-btn')) aracSil(id);
  });

  el('admin-rezervasyon-listesi').addEventListener('click', function (event) {
    const tiklanan = event.target;
    if (!tiklanan.dataset.id) return;

    const id = tiklanan.dataset.id;
    if (tiklanan.classList.contains('onay-btn')) durumDegistir(id, 'onaylandi');
    if (tiklanan.classList.contains('admin-iptal-btn')) durumDegistir(id, 'iptal');
    if (tiklanan.classList.contains('admin-sil-btn')) rezervasyonSil(id);
  });

  apiIstek('/api/auth/me').then(function (sonuc) {
    if (sonuc.veri.user && sonuc.veri.user.role === 'admin') paneliAc();
  });
});

function paneliAc() {
  el('admin-giris').classList.add('d-none');
  el('admin-panel').classList.remove('d-none');
  araclariGetir();
}

function adminCikis() {
  apiIstek('/api/auth/logout', { method: 'POST' }).then(function () {
    window.location.href = '/anasayfa.html';
  });
}

function bolumGoster(bolum) {
  const sekmeler = document.querySelectorAll('#admin-panel section');
  for (let i = 0; i < sekmeler.length; i++) {
    sekmeler[i].classList.toggle('d-none', sekmeler[i].id !== bolum);
  }

  const butonlar = document.querySelectorAll('.admin-menu button');
  for (let i = 0; i < butonlar.length; i++) {
    butonlar[i].classList.toggle('active', butonlar[i].dataset.bolum === bolum);
  }

  if (bolum === 'admin-rezervasyonlar') rezervasyonlariGetir();
}

function araclariGetir() {
  apiIstek('/api/admin/cars').then(function (sonuc) {
    if (!sonuc.tamam) {
      mesajYaz('admin-mesaj', sonuc.veri.error || 'Araçlar alınamadı.', true);
      return;
    }
    adminAraclar = sonuc.veri;
    aracTablosuGoster();
  });
}

function aracTablosuGoster() {
  const alan = el('admin-arac-listesi');
  let html = '';

  for (let i = 0; i < adminAraclar.length; i++) {
    const arac = adminAraclar[i];
    const fotograf = arac.image_url
      ? '<img class="admin-image" src="' + htmlTemizle(arac.image_url) + '" alt="Araç">'
      : 'Yok';

    html +=
      '<tr>' +
        '<td>' + fotograf + '</td>' +
        '<td>' + htmlTemizle(arac.brand + ' ' + arac.model) + '</td>' +
        '<td>' + fiyatYaz(arac.daily_price) + '</td>' +
        '<td><div class="d-flex flex-wrap gap-1">' +
          '<button class="btn btn-sm btn-outline-dark duzenle-btn" data-id="' + arac.id + '" type="button">Düzenle</button>' +
          '<button class="btn btn-sm btn-outline-danger sil-btn" data-id="' + arac.id + '" type="button">Sil</button>' +
        '</div></td>' +
      '</tr>';
  }

  alan.innerHTML = html || '<tr><td colspan="4">Araç bulunamadı.</td></tr>';
}

function aracFormuAc(id) {
  duzenlenenArac = null;
  fotografSilindi = false;

  for (let i = 0; i < adminAraclar.length; i++) {
    if (adminAraclar[i].id === id) duzenlenenArac = adminAraclar[i];
  }

  const form = el('arac-formu');
  form.classList.remove('d-none');
  form.reset();

  if (!duzenlenenArac) return;
  el('admin-marka').value = duzenlenenArac.brand;
  el('admin-model').value = duzenlenenArac.model;
  el('admin-fiyat').value = duzenlenenArac.daily_price;
}

function aracFormuKapat() {
  duzenlenenArac = null;
  fotografSilindi = false;
  el('arac-formu').classList.add('d-none');
}

function fotografOku(callback) {
  const dosya = el('admin-gorsel').files[0];
  if (!dosya) {
    callback('');
    return;
  }

  const okuyucu = new FileReader();
  okuyucu.onload = function () { callback(okuyucu.result); };
  okuyucu.readAsDataURL(dosya);
}

function aracKaydet(event) {
  event.preventDefault();

  fotografOku(function (gorsel) {
    const bilgiler = {
      brand: degerAl('admin-marka'),
      model: degerAl('admin-model'),
      daily_price: Number(degerAl('admin-fiyat'))
    };

    if (gorsel) bilgiler.image_url = gorsel;
    if (fotografSilindi) bilgiler.remove_image = true;

    const url = duzenlenenArac ? '/api/admin/cars/' + duzenlenenArac.id : '/api/admin/cars';
    const method = duzenlenenArac ? 'PUT' : 'POST';

    apiGonder(url, method, bilgiler).then(function (sonuc) {
      mesajYaz('admin-mesaj', sonuc.veri.error || 'Araç kaydedildi.', !sonuc.tamam);
      if (sonuc.tamam) {
        aracFormuKapat();
        araclariGetir();
      }
    });
  });
}

function aracSil(id) {
  if (!window.confirm('Bu aracı silmek istiyor musunuz?')) return;

  apiIstek('/api/admin/cars/' + id, { method: 'DELETE' }).then(function (sonuc) {
    mesajYaz('admin-mesaj', sonuc.veri.error || sonuc.veri.message, !sonuc.tamam);
    if (sonuc.tamam) araclariGetir();
  });
}

function rezervasyonlariGetir() {
  const alan = el('admin-rezervasyon-listesi');

  apiIstek('/api/admin/reservations').then(function (sonuc) {
    if (!sonuc.tamam) {
      alan.innerHTML = '<tr><td colspan="6">Rezervasyonlar alınamadı.</td></tr>';
      return;
    }

    let html = '';
    for (let i = 0; i < sonuc.veri.length; i++) {
      const r = sonuc.veri[i];
      const odemeMetni = (r.payment_method === 'kart' || r.payment_status === 'odendi')
        ? 'Kart - Ödendi'
        : 'Ofiste - Teslimatta';

      html +=
        '<tr>' +
          '<td>' + htmlTemizle(r.full_name) + '<br><small>' + htmlTemizle(r.email) + '</small></td>' +
          '<td>' + htmlTemizle((r.brand || '') + ' ' + (r.model || '')) + '</td>' +
          '<td>' + htmlTemizle(r.pickup_date + ' - ' + r.return_date) + '</td>' +
          '<td>' + Number(r.total_price).toLocaleString('tr-TR') + ' TL<br><small>' + odemeMetni + '</small></td>' +
          '<td>' + htmlTemizle(r.status) + '</td>' +
          '<td><div class="d-flex flex-wrap gap-1">' +
            '<button class="btn btn-sm btn-outline-success onay-btn" data-id="' + r.id + '" type="button">Onayla</button>' +
            '<button class="btn btn-sm btn-outline-danger admin-iptal-btn" data-id="' + r.id + '" type="button">İptal</button>' +
            '<button class="btn btn-sm btn-outline-dark admin-sil-btn" data-id="' + r.id + '" type="button">Sil</button>' +
          '</div></td>' +
        '</tr>';
    }

    alan.innerHTML = html || '<tr><td colspan="6">Rezervasyon bulunamadı.</td></tr>';
  });
}

function durumDegistir(id, durum) {
  apiGonder('/api/admin/reservations/' + id + '/status', 'PATCH', { status: durum }).then(rezervasyonlariGetir);
}

function rezervasyonSil(id) {
  if (!window.confirm('Bu rezervasyonu silmek istiyor musunuz?')) return;
  apiIstek('/api/admin/reservations/' + id, { method: 'DELETE' }).then(rezervasyonlariGetir);
}
