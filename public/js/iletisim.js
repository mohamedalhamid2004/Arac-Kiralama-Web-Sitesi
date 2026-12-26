// Form gönderildiğinde mesajı sunucuya yollar
document.getElementById("iletisim-form").addEventListener("submit", function (event) {
  event.preventDefault(); // sayfanın yenilenmesini engeller

  const bilgiler = {
    full_name: document.getElementById("iletisim-ad").value,
    email: document.getElementById("iletisim-email").value,
    subject: document.getElementById("iletisim-konu").value,
    message: document.getElementById("iletisim-mesaj-alani").value
  };

  apiGonder("/api/messages", "POST", bilgiler).then(function (sonuc) {
    if (!sonuc.tamam) {
      mesajYaz("iletisim-mesaj", sonuc.veri.error, true);
      return;
    }

    mesajYaz("iletisim-mesaj", sonuc.veri.message, false);
    document.getElementById("iletisim-form").reset();
  });
});
