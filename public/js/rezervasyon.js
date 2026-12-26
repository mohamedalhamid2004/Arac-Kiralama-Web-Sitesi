let aracListesi = [];
let arananEmail = ""; // rezervasyonları gösterilen e-posta

// ---------------- SAYFA AÇILINCA

// Geçmiş tarihlerin seçilmesini engeller
const bugun = new Date().toISOString().split("T")[0];
document.getElementById("alis-tarihi").min = bugun;
document.getElementById("teslim-tarihi").min = bugun;

// Araçları seçim kutusuna ekler
apiIstek("/api/cars").then(function (sonuc) {
  const secim = document.getElementById("arac");

  if (!sonuc.tamam) {
    secim.innerHTML = `<option>Araçlar yüklenemedi</option>`;
    return;
  }

  aracListesi = Arac.listeOlustur(sonuc.veri);
  let html = "";

  for (let i = 0; i < aracListesi.length; i++) {
    const arac = aracListesi[i];
    html += `<option value="${arac.id}">${arac.tamAd()} - ${arac.fiyatYaz()}</option>`;
  }
  secim.innerHTML = html;

  // Detay sayfasından gelindiyse o araç seçili olur (örnek: rezervasyon.html?car=3)
  const carId = Number(new URLSearchParams(window.location.search).get("car"));
  if (carId) secim.value = carId;

  tutarHesapla();
});

// Giriş yapan kullanıcının bilgilerini forma yazar
apiIstek("/api/auth/me").then(function (sonuc) {
  const kullanici = sonuc.veri.user;
  if (!kullanici) return;

  document.getElementById("ad-soyad").value = kullanici.fullName;
  document.getElementById("email").value = kullanici.email;
  document.getElementById("telefon").value = kullanici.phone;
  document.getElementById("rezervasyon-email").value = kullanici.email;
});

// ---------------- TUTAR HESAPLAMA

function tutarHesapla() {
  const ozet = document.getElementById("tutar-ozeti");
  const aracId = Number(document.getElementById("arac").value);
  const alis = document.getElementById("alis-tarihi").value;
  const teslim = document.getElementById("teslim-tarihi").value;

  let seciliArac = null;
  for (let i = 0; i < aracListesi.length; i++) {
    if (aracListesi[i].id === aracId) seciliArac = aracListesi[i];
  }

  if (!seciliArac || !alis || !teslim) {
    ozet.innerHTML = "Araç ve tarih seçtiğinizde toplam tutar burada görünür.";
    return;
  }

  // İki tarih arasındaki fark milisaniye gelir, güne çevrilir
  const gun = (new Date(teslim) - new Date(alis)) / (1000 * 60 * 60 * 24);
  if (gun <= 0) {
    ozet.innerHTML = "Teslim tarihi, alış tarihinden sonra olmalıdır.";
    return;
  }

  const toplam = gun * seciliArac.fiyat;
  ozet.innerHTML = `<strong>Toplam Tutar:</strong> ${toplam.toLocaleString("tr-TR")} TL (${gun} gün × ${seciliArac.fiyatYaz()})`;
}

document.getElementById("arac").addEventListener("change", tutarHesapla);
document.getElementById("alis-tarihi").addEventListener("change", tutarHesapla);
document.getElementById("teslim-tarihi").addEventListener("change", tutarHesapla);

// ---------------- KART ALANLARI

function sadeceRakamAl(metin) {
  let rakamlar = "";
  for (let i = 0; i < metin.length; i++) {
    if (metin[i] >= "0" && metin[i] <= "9") rakamlar += metin[i];
  }
  return rakamlar;
}

// Kart numarasını 4'lü gruplar halinde yazar
document.getElementById("kart-numarasi").addEventListener("input", function () {
  const kutu = document.getElementById("kart-numarasi");
  const rakamlar = sadeceRakamAl(kutu.value).slice(0, 16);
  let yazi = "";

  for (let i = 0; i < rakamlar.length; i++) {
    if (i > 0 && i % 4 === 0) yazi += " ";
    yazi += rakamlar[i];
  }
  kutu.value = yazi;
});

// Son kullanma tarihine / işareti ekler (1228 -> 12/28)
document.getElementById("kart-son-kullanma").addEventListener("input", function () {
  const kutu = document.getElementById("kart-son-kullanma");
  const rakamlar = sadeceRakamAl(kutu.value).slice(0, 4);

  if (rakamlar.length > 2) {
    kutu.value = rakamlar.slice(0, 2) + "/" + rakamlar.slice(2);
  } else {
    kutu.value = rakamlar;
  }
});

// Ofiste ödeme seçilirse kart alanlarını gizler
function odemeYontemiDegisti() {
  const kartSecili = document.getElementById("odeme-yontemi").value === "kart";
  const kartAlanlari = document.getElementById("kart-alanlari");
  const buton = document.getElementById("rezervasyon-gonder");

  // Gizli alanlar zorunlu kalırsa form gönderilemez
  document.getElementById("kart-sahibi").required = kartSecili;
  document.getElementById("kart-numarasi").required = kartSecili;
  document.getElementById("kart-son-kullanma").required = kartSecili;
  document.getElementById("kart-cvv").required = kartSecili;

  if (kartSecili) {
    kartAlanlari.classList.remove("d-none");
    buton.innerHTML = "Ödemeyi Tamamla ve Rezervasyon Oluştur";
  } else {
    kartAlanlari.classList.add("d-none");
    buton.innerHTML = "Rezervasyon Oluştur";
  }
}

document.getElementById("odeme-yontemi").addEventListener("change", odemeYontemiDegisti);
odemeYontemiDegisti();

// ---------------- REZERVASYON OLUŞTURMA

document.getElementById("rezervasyon-form").addEventListener("submit", function (event) {
  event.preventDefault();

  const bilgiler = {
    car_id: Number(document.getElementById("arac").value),
    full_name: document.getElementById("ad-soyad").value,
    email: document.getElementById("email").value,
    phone: document.getElementById("telefon").value,
    pickup_location: document.getElementById("alis-yeri").value,
    return_location: document.getElementById("teslim-yeri").value,
    pickup_date: document.getElementById("alis-tarihi").value,
    return_date: document.getElementById("teslim-tarihi").value,
    payment_method: document.getElementById("odeme-yontemi").value
  };

  if (bilgiler.payment_method === "kart") {
    bilgiler.card_holder = document.getElementById("kart-sahibi").value;
    bilgiler.card_number = document.getElementById("kart-numarasi").value;
    bilgiler.card_expiry = document.getElementById("kart-son-kullanma").value;
    bilgiler.card_cvv = document.getElementById("kart-cvv").value;
  }

  apiGonder("/api/reservations", "POST", bilgiler).then(function (sonuc) {
    if (!sonuc.tamam) {
      mesajYaz("rezervasyon-mesaj", sonuc.veri.error, true);
      return;
    }

    if (bilgiler.payment_method === "kart") {
      mesajYaz("rezervasyon-mesaj", "Ödeme alındı ve rezervasyon oluşturuldu.", false);
    } else {
      mesajYaz("rezervasyon-mesaj", "Rezervasyon oluşturuldu. Ödeme teslimatta alınacaktır.", false);
    }

    // Sorgulama kutusu boşsa formdaki e-posta yazılır
    const emailKutusu = document.getElementById("rezervasyon-email");
    if (emailKutusu.value.trim() === "") emailKutusu.value = bilgiler.email;

    document.getElementById("rezervasyon-form").reset();
    odemeYontemiDegisti();
    tutarHesapla();
    rezervasyonlariGetir();
  });
});

// ---------------- REZERVASYONLARI LİSTELEME VE İPTAL

function rezervasyonlariGetir() {
  const email = document.getElementById("rezervasyon-email").value.trim();
  if (email === "") {
    mesajYaz("rezervasyon-mesaj", "Rezervasyonları görmek için e-posta giriniz.", true);
    return;
  }

  apiIstek("/api/reservations?email=" + encodeURIComponent(email)).then(function (sonuc) {
    const alan = document.getElementById("rezervasyon-listesi");
    if (!sonuc.tamam || sonuc.veri.length === 0) {
      alan.innerHTML = `<p class="text-muted">Rezervasyon bulunamadı.</p>`;
      return;
    }

    arananEmail = email;
    let html = "";

    for (let i = 0; i < sonuc.veri.length; i++) {
      const r = sonuc.veri[i];

      let odemeBilgisi = "Teslimatta ödenecek";
      if (r.payment_status === "odendi") odemeBilgisi = "Kart ile ödendi";

      html += `
        <div class="border rounded p-3 mb-2">
          <strong>${htmlTemizle(r.brand + " " + r.model)}</strong><br>
          ${htmlTemizle(r.pickup_date + " - " + r.return_date)}<br>
          Toplam: ${Number(r.total_price).toLocaleString("tr-TR")} TL (${odemeBilgisi})<br>
          Durum: ${htmlTemizle(r.status)}<button class="btn btn-sm btn-outline-danger float-end" type="button" onclick="rezervasyonIptalEt(${r.id})">İptal</button>
        </div>`;
    }

    alan.innerHTML = html;
  });
}

function rezervasyonIptalEt(id) {
  apiGonder("/api/reservations/" + id + "/cancel", "POST", { email: arananEmail }).then(function (sonuc) {
    if (!sonuc.tamam) {
      mesajYaz("rezervasyon-mesaj", sonuc.veri.error, true);
      return;
    }

    mesajYaz("rezervasyon-mesaj", sonuc.veri.message, false);
    rezervasyonlariGetir();
  });
}

document.getElementById("rezervasyon-getir").addEventListener("click", rezervasyonlariGetir);
