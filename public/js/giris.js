document.addEventListener('DOMContentLoaded', function () {
  el('giris-sekmesi').addEventListener('click', function () { formDegistir(false); });
  el('kayit-sekmesi').addEventListener('click', function () { formDegistir(true); });
  el('giris-form').addEventListener('submit', girisYap);
  el('kayit-form').addEventListener('submit', kayitOl);

  if (new URLSearchParams(window.location.search).get('tab') === 'register') {
    formDegistir(true);
  }
});

function formDegistir(kayitAcik) {
  if (kayitAcik) {
    el('giris-form').classList.add('d-none');
    el('kayit-form').classList.remove('d-none');
    el('giris-sekmesi').className = 'btn btn-outline-dark flex-grow-1';
    el('kayit-sekmesi').className = 'btn btn-dark flex-grow-1';
  } else {
    el('giris-form').classList.remove('d-none');
    el('kayit-form').classList.add('d-none');
    el('giris-sekmesi').className = 'btn btn-dark flex-grow-1';
    el('kayit-sekmesi').className = 'btn btn-outline-dark flex-grow-1';
  }
}

function authSonucuIsle(sonuc, basariMesaji) {
  mesajYaz('auth-mesaj', sonuc.veri.error || basariMesaji, !sonuc.tamam);
  if (!sonuc.tamam) return;
  const hedef = sonuc.veri.user && sonuc.veri.user.role === 'admin' ? '/yonetim.html' : '/anasayfa.html';
  window.location.href = hedef;
}

function girisYap(event) {
  event.preventDefault();
  apiGonder('/api/auth/login', 'POST', {
    email: degerAl('giris-email'),
    password: degerAl('giris-sifre')
  }).then(function (sonuc) {
    authSonucuIsle(sonuc, 'Giriş başarılı.');
  });
}

function kayitOl(event) {
  event.preventDefault();
  apiGonder('/api/auth/register', 'POST', {
    full_name: degerAl('kayit-ad'),
    email: degerAl('kayit-email'),
    phone: degerAl('kayit-telefon'),
    password: degerAl('kayit-sifre'),
    password_confirm: degerAl('kayit-sifre-tekrar')
  }).then(function (sonuc) {
    authSonucuIsle(sonuc, 'Kayıt başarılı.');
  });
}
