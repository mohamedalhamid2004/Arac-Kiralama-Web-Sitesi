// Bütün sayfalarda kullanılan ortak kodlar

// ---------------- ARAÇ SINIFI (CLASS)

class Arac {
  // new Arac(...) yazıldığında ilk olarak constructor çalışır
  constructor(bilgi) {
    this.id = bilgi.id;
    this.marka = bilgi.brand;
    this.model = bilgi.model;
    this.kategori = bilgi.category;
    this.yakit = bilgi.fuel;
    this.vites = bilgi.transmission;
    this.koltuk = bilgi.seats;
    this.aciklama = bilgi.description;
    this.fiyat = bilgi.daily_price;
    this.resim = bilgi.image_url;
  }

  tamAd() {
    return htmlTemizle(this.marka + " " + this.model);
  }

  fiyatYaz() {
    return Number(this.fiyat).toLocaleString("tr-TR") + " TL / gün";
  }

  // Ana sayfadaki ve filo sayfasındaki araç kartı
  kartOlustur(baslikEtiketi, bilgi, butonMetni) {
    return `
      <div class="col-md-6 col-lg-4">
        <article class="card car-card shadow-sm">
          <img src="${htmlTemizle(this.resim)}" alt="${this.tamAd()}">
          <div class="card-body">
            <${baslikEtiketi} class="h5">${this.tamAd()}</${baslikEtiketi}>
            <p class="text-muted">${htmlTemizle(bilgi)}</p>
            <p class="price">${this.fiyatYaz()}</p>
            <a class="btn btn-outline-dark" href="/arac-detay.html?id=${this.id}">${butonMetni}</a>
          </div>
        </article>
      </div>`;
  }

  // Static metot: sunucudan gelen listeyi Arac nesnelerine çevirir
  static listeOlustur(veriler) {
    const liste = [];
    for (let i = 0; i < veriler.length; i++) {
      liste.push(new Arac(veriler[i]));
    }
    return liste;
  }
}

// ---------------- SUNUCUYLA İLETİŞİM

// Sunucuya istek gönderir, gelen cevabı { tamam, veri } olarak döndürür
function apiIstek(url, ayarlar) {
  return fetch(url, ayarlar)
    .then(function (cevap) {
      return cevap.json().then(function (veri) {
        return { tamam: cevap.ok, veri: veri };
      });
    })
    .catch(function () {
      return { tamam: false, veri: { error: "Sunucuya bağlanılamadı." } };
    });
}

// Formdaki bilgileri JSON olarak gönderir
function apiGonder(url, method, veri) {
  return apiIstek(url, {
    method: method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(veri)
  });
}

// ---------------- YARDIMCI FONKSİYONLAR

// Kullanıcının yazdığı metin HTML kodu gibi çalışmasın diye özel karakterleri dönüştürür
function htmlTemizle(metin) {
  return String(metin || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

// Yeşil (başarılı) veya kırmızı (hata) mesaj kutusu gösterir
function mesajYaz(id, mesaj, hata) {
  const alan = document.getElementById(id);
  if (hata) {
    alan.className = "notice error";
  } else {
    alan.className = "notice success";
  }
  alan.textContent = mesaj;
}

// ---------------- MENÜDEKİ KULLANICI BİLGİSİ

function cikisYap(event) {
  event.preventDefault();
  apiIstek("/api/auth/logout", { method: "POST" }).then(function () {
    window.location.href = "/anasayfa.html";
  });
}

function kullaniciBilgisiGoster() {
  const link = document.getElementById("giris-linki");
  if (!link) return; // yönetim sayfasında üst menü yok

  apiIstek("/api/auth/me").then(function (sonuc) {
    const kullanici = sonuc.veri.user;
    if (!kullanici) return;

    if (kullanici.role === "admin") {
      document.getElementById("yonetim-linki").classList.remove("d-none");
    }
    link.textContent = kullanici.fullName + " / Çıkış";
    link.href = "#";
    link.addEventListener("click", cikisYap);
  });
}

kullaniciBilgisiGoster();
