let araclar = [];

document.addEventListener('DOMContentLoaded', function () {
  el('kategori').addEventListener('change', listeyiGoster);

  apiIstek('/api/cars').then(function (sonuc) {
    if (!sonuc.tamam) {
      el('arac-listesi').innerHTML = '<p class="text-danger">Araçlar yüklenemedi.</p>';
      return;
    }
    araclar = sonuc.veri;
    listeyiGoster();
  });
});

function listeyiGoster() {
  const kategori = degerAl('kategori');
  const alan = el('arac-listesi');
  let html = '';

  for (let i = 0; i < araclar.length; i++) {
    if (kategori && araclar[i].category !== kategori) continue;
    html += aracKartiOlustur(araclar[i], 'h2', araclar[i].category + ' / ' + araclar[i].fuel, 'Detayları gör');
  }

  alan.innerHTML = html || '<p>Bu kategoride araç bulunamadı.</p>';
}
