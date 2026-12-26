const girisForm = document.getElementById("giris-form");
const kayitForm = document.getElementById("kayit-form");
const girisSekmesi = document.getElementById("giris-sekmesi");
const kayitSekmesi = document.getElementById("kayit-sekmesi");

// ---------------- SEKMELER

function girisFormunuAc() {
  girisForm.classList.remove("d-none");
  kayitForm.classList.add("d-none");
  girisSekmesi.className = "btn btn-dark flex-grow-1";
  kayitSekmesi.className = "btn btn-outline-dark flex-grow-1";
}

function kayitFormunuAc() {
  girisForm.classList.add("d-none");
  kayitForm.classList.remove("d-none");
  girisSekmesi.className = "btn btn-outline-dark flex-grow-1";
  kayitSekmesi.className = "btn btn-dark flex-grow-1";
}

girisSekmesi.addEventListener("click", girisFormunuAc);
kayitSekmesi.addEventListener("click", kayitFormunuAc);

// Adres giris.html?tab=register ise kayıt formu açılır
if (new URLSearchParams(window.location.search).get("tab") === "register") {
  kayitFormunuAc();
}

// ---------------- GİRİŞ YAP

girisForm.addEventListener("submit", function (event) {
  event.preventDefault();

  const bilgiler = {
    email: document.getElementById("giris-email").value,
    password: document.getElementById("giris-sifre").value
  };

  apiGonder("/api/auth/login", "POST", bilgiler).then(function (sonuc) {
    if (!sonuc.tamam) {
      mesajYaz("auth-mesaj", sonuc.veri.error, true);
      return;
    }

    mesajYaz("auth-mesaj", "Giriş başarılı.", false);
    if (sonuc.veri.user.role === "admin") {
      window.location.href = "/yonetim.html";
    } else {
      window.location.href = "/anasayfa.html";
    }
  });
});

// ---------------- KAYIT OL

kayitForm.addEventListener("submit", function (event) {
  event.preventDefault();

  const bilgiler = {
    full_name: document.getElementById("kayit-ad").value,
    email: document.getElementById("kayit-email").value,
    phone: document.getElementById("kayit-telefon").value,
    password: document.getElementById("kayit-sifre").value,
    password_confirm: document.getElementById("kayit-sifre-tekrar").value
  };

  apiGonder("/api/auth/register", "POST", bilgiler).then(function (sonuc) {
    if (!sonuc.tamam) {
      mesajYaz("auth-mesaj", sonuc.veri.error, true);
      return;
    }

    mesajYaz("auth-mesaj", "Kayıt başarılı.", false);
    window.location.href = "/anasayfa.html";
  });
});
