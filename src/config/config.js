const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const PORT = Number(process.env.PORT) > 0 ? Number(process.env.PORT) : 3000;
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DB_PATH = process.env.DB_PATH
  ? path.resolve(ROOT_DIR, process.env.DB_PATH)
  : path.join(ROOT_DIR, 'data', 'carrentgo.sqlite');

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@carrentgo.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Admin1234!';

module.exports = {
  ROOT_DIR,
  PORT,
  PUBLIC_DIR,
  DB_PATH,
  ADMIN_EMAIL,
  ADMIN_PASSWORD
};
