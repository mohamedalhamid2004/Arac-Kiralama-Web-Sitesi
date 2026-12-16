document.addEventListener('DOMContentLoaded', function () {
  el('iletisim-form').addEventListener('submit', function (event) {
    event.preventDefault();

    const bilgiler = {
      full_name: degerAl('iletisim-ad'),
      email: degerAl('iletisim-email'),
      subject: degerAl('iletisim-konu'),
      message: degerAl('iletisim-mesaj-alani')
    };

    apiGonder('/api/messages', 'POST', bilgiler).then(function (sonuc) {
      mesajYaz('iletisim-mesaj', sonuc.veri.error || sonuc.veri.message, !sonuc.tamam);
      if (sonuc.tamam) el('iletisim-form').reset();
    });
  });
});
