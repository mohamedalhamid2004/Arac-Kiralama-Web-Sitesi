// Ana sayfada ilk 3 aracı gösterir
apiIstek("/api/cars").then(function (sonuc) {
  const alan = document.getElementById("one-cikan-araclar");

  if (!sonuc.tamam) {
    alan.innerHTML = `<p class="text-danger">Araçlar yüklenemedi.</p>`;
    return;
  }

  const araclar = Arac.listeOlustur(sonuc.veri);
  let html = "";

  for (let i = 0; i < araclar.length && i < 3; i++) {
    html += araclar[i].kartOlustur("h3", araclar[i].kategori, "Detay");
  }

  alan.innerHTML = html;
});
