let araclar = [];

// Seçilen kategoriye göre araç kartlarını gösterir
function listeyiGoster() {
  const kategori = document.getElementById("kategori").value;
  let html = "";

  for (let i = 0; i < araclar.length; i++) {
    // Kategori seçilmediyse bütün araçlar gösterilir
    if (kategori === "" || araclar[i].kategori === kategori) {
      html += araclar[i].kartOlustur("h2", araclar[i].kategori + " / " + araclar[i].yakit, "Detayları gör");
    }
  }

  if (html === "") {
    html = `<p>Bu kategoride araç bulunamadı.</p>`;
  }
  document.getElementById("arac-listesi").innerHTML = html;
}

document.getElementById("kategori").addEventListener("change", listeyiGoster);

// Araçları sunucudan getirir
apiIstek("/api/cars").then(function (sonuc) {
  if (!sonuc.tamam) {
    document.getElementById("arac-listesi").innerHTML = `<p class="text-danger">Araçlar yüklenemedi.</p>`;
    return;
  }

  araclar = Arac.listeOlustur(sonuc.veri);
  listeyiGoster();
});
