let araclar = [];
let duzenlenenArac = null; // null ise yeni araç ekleniyor demektir
let fotografSilindi = false;

const aracFormu = document.getElementById("arac-formu");

// ---------------- PANELİ AÇMA VE ÇIKIŞ

// Giriş yapan kişi yönetici ise panel gösterilir
apiIstek("/api/auth/me").then(function (sonuc) {
  if (sonuc.veri.user && sonuc.veri.user.role === "admin") {
    document.getElementById("admin-giris").classList.add("d-none");
    document.getElementById("admin-panel").classList.remove("d-none");
    araclariGetir();
  }
});

document.getElementById("admin-cikis").addEventListener("click", cikisYap); // cikisYap ortak.js içinde

// ---------------- SEKMELER

document.getElementById("menu-araclar").addEventListener("click", function () {
  document.getElementById("admin-araclar").classList.remove("d-none");
  document.getElementById("admin-rezervasyonlar").classList.add("d-none");
  document.getElementById("menu-araclar").classList.add("active");
  document.getElementById("menu-rezervasyonlar").classList.remove("active");
});

document.getElementById("menu-rezervasyonlar").addEventListener("click", function () {
  document.getElementById("admin-araclar").classList.add("d-none");
  document.getElementById("admin-rezervasyonlar").classList.remove("d-none");
  document.getElementById("menu-araclar").classList.remove("active");
  document.getElementById("menu-rezervasyonlar").classList.add("active");
  rezervasyonlariGetir();
});

// ---------------- ARAÇLARI LİSTELEME

function araclariGetir() {
  apiIstek("/api/admin/cars").then(function (sonuc) {
    if (!sonuc.tamam) {
      mesajYaz("admin-mesaj", sonuc.veri.error, true);
      return;
    }

    araclar = Arac.listeOlustur(sonuc.veri);
    let html = "";

    for (let i = 0; i < araclar.length; i++) {
      const arac = araclar[i];

      let fotograf = "Yok";
      if (arac.resim) {
        fotograf = `<img class="admin-image" src="${htmlTemizle(arac.resim)}" alt="Araç">`;
      }

      html += `
        <tr>
          <td>${fotograf}</td>
          <td>${arac.tamAd()}</td>
          <td>${arac.fiyatYaz()}</td>
          <td>
            <div class="d-flex flex-wrap gap-1">
              <button class="btn btn-sm btn-outline-dark" type="button" onclick="aracDuzenle(${arac.id})">Düzenle</button>
              <button class="btn btn-sm btn-outline-danger" type="button" onclick="aracSil(${arac.id})">Sil</button>
            </div>
          </td>
        </tr>`;
    }

    if (html === "") {
      html = `<tr><td colspan="4">Araç bulunamadı.</td></tr>`;
    }
    document.getElementById("admin-arac-listesi").innerHTML = html;
  });
}

// ---------------- ARAÇ FORMU

// Boş form açar
function yeniArac() {
  duzenlenenArac = null;
  fotografSilindi = false;
  aracFormu.reset();
  aracFormu.classList.remove("d-none");
}

// Formu seçilen aracın bilgileriyle açar
function aracDuzenle(id) {
  yeniArac();

  for (let i = 0; i < araclar.length; i++) {
    if (araclar[i].id === id) duzenlenenArac = araclar[i];
  }

  document.getElementById("admin-marka").value = duzenlenenArac.marka;
  document.getElementById("admin-model").value = duzenlenenArac.model;
  document.getElementById("admin-fiyat").value = duzenlenenArac.fiyat;
}

function formuKapat() {
  aracFormu.classList.add("d-none");
}

document.getElementById("yeni-arac").addEventListener("click", yeniArac);
document.getElementById("form-kapat").addEventListener("click", formuKapat);
document.getElementById("fotograf-sil").addEventListener("click", function () {
  fotografSilindi = true;
  document.getElementById("admin-gorsel").value = "";
});

// ---------------- ARAÇ EKLEME, GÜNCELLEME VE SİLME

aracFormu.addEventListener("submit", function (event) {
  event.preventDefault();

  const bilgiler = {
    brand: document.getElementById("admin-marka").value,
    model: document.getElementById("admin-model").value,
    daily_price: Number(document.getElementById("admin-fiyat").value)
  };
  if (fotografSilindi) bilgiler.remove_image = true;

  const dosya = document.getElementById("admin-gorsel").files[0];
  if (!dosya) {
    aracKaydet(bilgiler);
    return;
  }

  // Fotoğraf seçildiyse önce metne çevrilir, sonra kaydedilir
  const okuyucu = new FileReader();
  okuyucu.onload = function () {
    bilgiler.image_url = okuyucu.result;
    aracKaydet(bilgiler);
  };
  okuyucu.readAsDataURL(dosya);
});

function aracKaydet(bilgiler) {
  let url = "/api/admin/cars";
  let method = "POST"; // yeni araç ekleme

  if (duzenlenenArac) {
    url = "/api/admin/cars/" + duzenlenenArac.id;
    method = "PUT"; // var olan aracı güncelleme
  }

  apiGonder(url, method, bilgiler).then(function (sonuc) {
    if (!sonuc.tamam) {
      mesajYaz("admin-mesaj", sonuc.veri.error, true);
      return;
    }

    mesajYaz("admin-mesaj", "Araç kaydedildi.", false);
    formuKapat();
    araclariGetir();
  });
}

function aracSil(id) {
  if (!confirm("Bu aracı silmek istiyor musunuz?")) return;

  apiIstek("/api/admin/cars/" + id, { method: "DELETE" }).then(function (sonuc) {
    if (!sonuc.tamam) {
      mesajYaz("admin-mesaj", sonuc.veri.error, true);
      return;
    }

    mesajYaz("admin-mesaj", sonuc.veri.message, false);
    araclariGetir();
  });
}

// ---------------- REZERVASYONLAR

function rezervasyonlariGetir() {
  apiIstek("/api/admin/reservations").then(function (sonuc) {
    const alan = document.getElementById("admin-rezervasyon-listesi");
    if (!sonuc.tamam) {
      alan.innerHTML = `<tr><td colspan="6">Rezervasyonlar alınamadı.</td></tr>`;
      return;
    }

    let html = "";
    for (let i = 0; i < sonuc.veri.length; i++) {
      const r = sonuc.veri[i];

      let odemeMetni = "Ofiste - Teslimatta";
      if (r.payment_method === "kart" || r.payment_status === "odendi") {
        odemeMetni = "Kart - Ödendi";
      }

      html += `
        <tr>
          <td>${htmlTemizle(r.full_name)}<br><small>${htmlTemizle(r.email)}</small></td>
          <td>${htmlTemizle((r.brand || "") + " " + (r.model || ""))}</td>
          <td>${htmlTemizle(r.pickup_date + " - " + r.return_date)}</td>
          <td>${Number(r.total_price).toLocaleString("tr-TR")} TL<br><small>${odemeMetni}</small></td>
          <td>${htmlTemizle(r.status)}</td>
          <td>
            <div class="d-flex flex-wrap gap-1">
              <button class="btn btn-sm btn-outline-success" type="button" onclick="durumDegistir(${r.id}, 'onaylandi')">Onayla</button>
              <button class="btn btn-sm btn-outline-danger" type="button" onclick="durumDegistir(${r.id}, 'iptal')">İptal</button>
              <button class="btn btn-sm btn-outline-dark" type="button" onclick="rezervasyonSil(${r.id})">Sil</button>
            </div>
          </td>
        </tr>`;
    }

    if (html === "") {
      html = `<tr><td colspan="6">Rezervasyon bulunamadı.</td></tr>`;
    }
    alan.innerHTML = html;
  });
}

function durumDegistir(id, durum) {
  apiGonder("/api/admin/reservations/" + id + "/status", "PATCH", { status: durum }).then(function (sonuc) {
    if (sonuc.tamam) {
      mesajYaz("rezervasyon-mesaj", sonuc.veri.message, false);
    } else {
      mesajYaz("rezervasyon-mesaj", sonuc.veri.error, true);
    }
    rezervasyonlariGetir();
  });
}

function rezervasyonSil(id) {
  if (!confirm("Bu rezervasyonu silmek istiyor musunuz?")) return;
  apiIstek("/api/admin/reservations/" + id, { method: "DELETE" }).then(rezervasyonlariGetir);
}
