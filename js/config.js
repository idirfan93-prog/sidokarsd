// js/config.js

const APP_CONFIG = {
  // GANTI URL DI BAWAH INI DENGAN URL DEPLOYMENT WEB APP GOOGLE APPS SCRIPT ANDA
  GAS_WEB_APP_URL: 'https://script.google.com/macros/s/AKfycbwSrV1nEuv4luUuLowThYmOWHpDQF4IJK3wmNXn1Ned4aU9STHm-G8bLt3-sr8ztWpUNQ/exec',

  // Pengaturan Kompresi Gambar Client-Side
  MAX_IMAGE_WIDTH: 1600,
  JPEG_QUALITY: 0.78,

    // Masa berlaku cache sementara (5 menit) sebelum otomatis segar kembali
  CACHE_TTL_MS: 5 * 60 * 1000,

  // Kunci Penyimpanan Lokal Browser
  STORAGE_KEYS: {
    SESSION_USER: 'sidokar_session_user_v2',
    SCHOOL_CONFIG: 'sidokar_school_config_v2',
    MASTER_CACHE: 'sidokar_master_cache_v2',
    MASTER_SYNC_AT: 'sidokar_master_sync_at_v2',
    FOLDER_SESSION_CACHE: 'sidokar_folder_photos_session_v1'
  }
};
