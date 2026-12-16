document.addEventListener('DOMContentLoaded', function () {
  const alan = el('one-cikan-araclar');

  apiIstek('/api/cars').then(function (sonuc) {
    if (!sonuc.tamam) {
      alan.innerHTML = '<p class="text-danger">Araçlar yüklenemedi.</p>';
      return;
    }

    let html = '';
    const araclar = sonuc.veri;
    const limit = araclar.length < 3 ? araclar.length : 3;

    for (let i = 0; i < limit; i++) {
      html += aracKartiOlustur(araclar[i], 'h3', araclar[i].category, 'Detay');
    }

    alan.innerHTML = html;
  });
});
