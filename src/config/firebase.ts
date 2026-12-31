import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getDatabase } from 'firebase/database';

/**
 * Konfigurasi Firebase untuk proyek "antarkeun".
 * Catatan: Jika Realtime Database Anda berada di region Asia Tenggara (Singapura),
 * ganti databaseURL menjadi:
 *   "https://antarkeun-default-rtdb.asia-southeast1.firebasedatabase.app"
 */
export const FIREBASE_DATABASE_URL =
  import.meta.env.VITE_FIREBASE_DATABASE_URL ||
  'https://antarkeun-default-rtdb.firebaseio.com';

export const firebaseConfig = {
  apiKey: 'AIzaSyAD4nGKQQZsTYb6z7yzfzrObAbVMIc5fEc',
  authDomain: 'antarkeun.firebaseapp.com',
  databaseURL: FIREBASE_DATABASE_URL,
  projectId: 'antarkeun',
  storageBucket: 'antarkeun.firebasestorage.app',
  messagingSenderId: '1046110621160',
  appId: '1:1046110621160:web:4c1b0d9fa2c2469f3ce85d',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const rtdb = getDatabase(app);

/** Node utama tempat daftar tautan, pengaturan tampilan, & versi perubahan disimpan */
export const LINKS_DB_PATH = 'satupintu/links';
export const SETTINGS_DB_PATH = 'satupintu/settings';
export const META_DB_PATH = 'satupintu/meta';

/**
 * Rekomendasi Rules Firebase Realtime Database:
 * - Pengunjung umum hanya dapat membaca daftar tautan & pengaturan tampilan.
 * - Hanya admin yang sudah login via Firebase Auth yang dapat mengubah data.
 */
export const RECOMMENDED_RTDB_RULES = `{
  "rules": {
    "satupintu": {
      ".read": true,
      ".write": "auth != null"
    }
  }
}`;
