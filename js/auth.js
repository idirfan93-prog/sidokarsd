// js/auth.js

const AuthManager = {
  getSessionUser() {
    try {
      const raw = localStorage.getItem(APP_CONFIG.STORAGE_KEYS.SESSION_USER);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  },

    saveSession(user, schoolConfig, masterList) {
    localStorage.setItem(APP_CONFIG.STORAGE_KEYS.SESSION_USER, JSON.stringify(user));
    if (schoolConfig) {
      localStorage.setItem(APP_CONFIG.STORAGE_KEYS.SCHOOL_CONFIG, JSON.stringify(schoolConfig));
    }
    if (Array.isArray(masterList)) {
      localStorage.setItem(APP_CONFIG.STORAGE_KEYS.MASTER_CACHE, JSON.stringify(masterList));
      sessionStorage.setItem(APP_CONFIG.STORAGE_KEYS.MASTER_SYNC_AT, String(Date.now()));
    }
  },

  isMasterCacheFresh() {
    const lastSync = Number(sessionStorage.getItem(APP_CONFIG.STORAGE_KEYS.MASTER_SYNC_AT)) || 0;
    return Date.now() - lastSync < APP_CONFIG.CACHE_TTL_MS;
  },


  getCachedSchoolConfig() {
    try {
      const raw = localStorage.getItem(APP_CONFIG.STORAGE_KEYS.SCHOOL_CONFIG);
      return raw ? JSON.parse(raw) : { namaSekolah: '', tahunAnggaran: String(new Date().getFullYear()) };
    } catch (e) {
      return { namaSekolah: '', tahunAnggaran: String(new Date().getFullYear()) };
    }
  },

  getCachedMasterList() {
    try {
      const raw = localStorage.getItem(APP_CONFIG.STORAGE_KEYS.MASTER_CACHE);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  },

  clearSession() {
    localStorage.removeItem(APP_CONFIG.STORAGE_KEYS.SESSION_USER);
  },

  async verifyPinWithServer(pin) {
    if (!APP_CONFIG.GAS_WEB_APP_URL || APP_CONFIG.GAS_WEB_APP_URL.includes('PASTE_DEPLOYMENT_ID')) {
      throw new Error('URL Google Apps Script belum diatur pada file js/config.js');
    }

    const url = `${APP_CONFIG.GAS_WEB_APP_URL}?action=verifyPin&pin=${encodeURIComponent(pin)}`;
    const response = await fetch(url);
    const result = await response.json();

    if (result.status !== 'success') {
      throw new Error(result.message || 'PIN tidak valid.');
    }

    this.saveSession(result.user, result.config, result.masterKegiatan);
    return result;
  }
};