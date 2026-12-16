document.addEventListener('DOMContentLoaded', function () {
  const alan = el('arac-detay');
  const id = Number(new URLSearchParams(window.location.search).get('id'));

  if (!id) {
    alan.innerHTML = '<p class="text-danger">Araç bulunamadı.</p>';
    return;
  }

  apiIstek('/api/cars/' + id).then(function (sonuc) {
    if (!sonuc.tamam) {
      alan.innerHTML = '<p class="text-danger">Araç bulunamadı.</p>';
      return;
    }

    const arac = sonuc.veri;
    const aracAdi = htmlTemizle(arac.brand + ' ' + arac.model);

    alan.innerHTML =
      '<div class="row align-items-center g-4">' +
        '<div class="col-md-6">' +
          '<img class="detail-image" src="' + htmlTemizle(arac.image_url) + '" alt="' + aracAdi + '">' +
        '</div>' +
        '<div class="col-md-6">' +
          '<h2>' + aracAdi + '</h2>' +
          '<p>' + htmlTemizle(arac.description) + '</p>' +
          '<p><strong>Kategori:</strong> ' + htmlTemizle(arac.category) + '</p>' +
          '<p><strong>Yakıt:</strong> ' + htmlTemizle(arac.fuel) + '</p>' +
          '<p><strong>Vites:</strong> ' + htmlTemizle(arac.transmission) + '</p>' +
          '<p><strong>Koltuk:</strong> ' + htmlTemizle(arac.seats) + '</p>' +
          '<p class="price">' + fiyatYaz(arac.daily_price) + '</p>' +
          '<a class="btn btn-accent" href="/rezervasyon.html?car=' + arac.id + '">Bu aracı kirala</a>' +
        '</div>' +
      '</div>';
  });
});
