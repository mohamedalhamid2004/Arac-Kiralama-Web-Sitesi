// Adresteki araç numarasını alır (örnek: arac-detay.html?id=3)
const aracId = Number(new URLSearchParams(window.location.search).get("id"));

apiIstek("/api/cars/" + aracId).then(function (sonuc) {
  const alan = document.getElementById("arac-detay");

  if (!sonuc.tamam) {
    alan.innerHTML = `<p class="text-danger">Araç bulunamadı.</p>`;
    return;
  }

  const arac = new Arac(sonuc.veri);

  alan.innerHTML = `
    <div class="row align-items-center g-4">
      <div class="col-md-6">
        <img class="detail-image" src="${htmlTemizle(arac.resim)}" alt="${arac.tamAd()}">
      </div>
      <div class="col-md-6">
        <h2>${arac.tamAd()}</h2>
        <p>${htmlTemizle(arac.aciklama)}</p>
        <p><strong>Kategori:</strong> ${htmlTemizle(arac.kategori)}</p>
        <p><strong>Yakıt:</strong> ${htmlTemizle(arac.yakit)}</p>
        <p><strong>Vites:</strong> ${htmlTemizle(arac.vites)}</p>
        <p><strong>Koltuk:</strong> ${htmlTemizle(arac.koltuk)}</p>
        <p class="price">${arac.fiyatYaz()}</p>
        <a class="btn btn-accent" href="/rezervasyon.html?car=${arac.id}">Bu aracı kirala</a>
      </div>
    </div>`;
});
