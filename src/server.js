const path = require('path');
const express = require('express');
const { PORT, PUBLIC_DIR } = require('./config/config');
const { initDatabase } = require('./db/database');
const { hata } = require('./helpers/validation');

const authRoutes = require('./routes/authRoutes');
const carRoutes = require('./routes/carRoutes');
const reservationRoutes = require('./routes/reservationRoutes');
const messageRoutes = require('./routes/messageRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();

app.use(express.json({ limit: '2mb' }));
app.use(express.static(PUBLIC_DIR));

app.get('/', function (req, res) {
  res.sendFile(path.join(PUBLIC_DIR, 'anasayfa.html'));
});

app.use('/api/auth', authRoutes);
app.use('/api/cars', carRoutes);
app.use('/api/reservations', reservationRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/admin', adminRoutes);

app.use(function (error, req, res, next) {
  console.error(error);
  hata(res, 500, 'Sunucuda bir hata oluştu.');
});

initDatabase()
  .then(function () {
    app.listen(PORT, function () {
      console.log('CarRentGo http://localhost:' + PORT);
    });
  })
  .catch(function (error) {
    console.error('Veritabanı başlatılamadı:', error);
    process.exit(1);
  });
