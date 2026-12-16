# CarRentGo

CarRentGo, basit bir araç kiralama web projesidir. Araç filosu görüntülenir, araç detayı incelenir, rezervasyon oluşturulur ve rezervasyon iptal edilebilir. Kullanıcı kaydı/girişi ve basit bir yönetici paneli vardır.

## Kullanılan teknolojiler

- HTML5
- CSS3 ve Bootstrap
- Tarayıcı JavaScript'i
- Node.js ve Express
- SQLite (sql.js)

İleri kimlik doğrulama paketleri, dosya yükleme paketi ve rate limit kullanılmaz. Proje, bir öğrencinin kolayca takip edebileceği sade yapıda tutulmuştur.

## Klasör yapısı

~~~text
arac-kiralama/
├── data/
│   └── carrentgo.sqlite
├── public/
│   ├── css/
│   │   └── style.css
│   ├── images/
│   ├── js/
│   │   ├── ortak.js
│   │   ├── anasayfa.js
│   │   ├── filo.js
│   │   ├── arac-detay.js
│   │   ├── rezervasyon.js
│   │   ├── iletisim.js
│   │   ├── giris.js
│   │   └── yonetim.js
│   ├── anasayfa.html
│   ├── filo.html
│   ├── arac-detay.html
│   ├── rezervasyon.html
│   ├── hakkimizda.html
│   ├── iletisim.html
│   ├── giris.html
│   └── yonetim.html
├── src/
│   ├── config/
│   │   └── config.js
│   ├── db/
│   │   └── database.js
│   ├── helpers/
│   │   ├── session.js
│   │   └── validation.js
│   ├── routes/
│   │   ├── adminRoutes.js
│   │   ├── authRoutes.js
│   │   ├── carRoutes.js
│   │   ├── messageRoutes.js
│   │   └── reservationRoutes.js
│   └── server.js
├── tests/
│   └── smoke.js
├── package.json
└── README.md
~~~

## Çalıştırma

Node.js 18 veya daha yeni bir sürüm gerekir.

~~~bash
npm install
npm start
~~~

Tarayıcıdan http://localhost:3000 adresini aç.

Yönetici paneli için:

- Adres: http://localhost:3000/yonetim.html
- E-posta: admin@carrentgo.com
- Şifre: Admin1234!

Bu bilgiler src/config/config.js içinden değiştirilebilir.

## Kontrol komutları

~~~bash
npm run check
npm test
npm run verify
~~~

Smoke testi; araç listesini, kullanıcı kaydını, rezervasyon oluşturma/çakışma/iptal işlemlerini ve yönetici araç CRUD işlemlerini kontrol eder.

## API özeti

- GET /api/cars: Araçları listeler.
- GET /api/cars/:id: Bir aracın detayını getirir.
- POST /api/auth/register: Kullanıcı kaydı yapar.
- POST /api/auth/login: Kullanıcı girişi yapar.
- POST /api/reservations: Rezervasyon oluşturur.
- GET /api/reservations?email=...: Rezervasyonları getirir.
- POST /api/messages: İletişim mesajı kaydeder.
- POST /api/admin/login: Yönetici girişi yapar.
- GET/POST/PUT/DELETE /api/admin/cars: Araç CRUD işlemleri.
- GET/PATCH/DELETE /api/admin/reservations: Yönetici rezervasyon işlemleri.
