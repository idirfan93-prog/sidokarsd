// js/app.js

const App = {
  state: {
    activeTab: 'capture',
    category: 'Kegiatan',
    sumberDana: 'Reguler',
    tahap: 'Tahap 1',
    tagBarang: 'Barang-Datang',
    isCustomKegiatan: false,
    coords: null,
    appendTarget: null
  },

  init() {
    this.registerServiceWorker();
    this.bindEvents();
    this.setDefaultDate();
    this.detectAutoTahap();

        const savedUser = AuthManager.getSessionUser();
    if (savedUser) {
      this.enterMainApp(savedUser, AuthManager.getCachedSchoolConfig(), AuthManager.getCachedMasterList());
      if (!AuthManager.isMasterCacheFresh()) {
        this.refreshMasterFromServer(false);
      }
    }


    if (window.lucide) lucide.createIcons();
  },

  registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  },

  setDefaultDate() {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    document.getElementById('input-tanggal').value = `${yyyy}-${mm}-${dd}`;
  },

  detectAutoTahap() {
    const month = new Date().getMonth() + 1;
    const autoTahap = month <= 6 ? 'Tahap 1' : 'Tahap 2';
    this.setTahap(autoTahap);
  },

  initGeolocation() {
    const gpsPill = document.getElementById('gps-pill');
    const gpsDot = document.getElementById('gps-dot');
    const gpsText = document.getElementById('gps-text');
    const coordPreview = document.getElementById('gps-coord-preview');

    if (!('geolocation' in navigator)) {
      gpsText.textContent = 'No GPS';
      coordPreview.textContent = 'Perangkat tidak mendukung GPS';
      return;
    }

    navigator.geolocation.getCurrentPosition(
      pos => {
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);
        this.state.coords = { lat, lng };

        gpsPill.className = 'inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200';
        gpsDot.className = 'w-1.5 h-1.5 rounded-full bg-emerald-500';
        gpsText.textContent = 'GPS Aktif';
        coordPreview.textContent = `Koordinat: ${lat}, ${lng}`;
      },
      () => {
        gpsText.textContent = 'GPS Off';
        coordPreview.textContent = 'Izin lokasi belum aktif (watermark tetap berjalan)';
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  },

  enterMainApp(user, schoolConfig, masterList) {
    document.getElementById('auth-gate').classList.add('hidden');
    document.getElementById('main-app').classList.remove('hidden');

    document.getElementById('active-user-name').textContent = user.nama;
    document.getElementById('active-user-role').textContent = user.jabatan || 'Tim BOSP Sekolah';
    document.getElementById('header-school-name').textContent = schoolConfig.namaSekolah || 'Satuan Pendidikan';
    document.getElementById('badge-tahun').textContent = schoolConfig.tahunAnggaran || new Date().getFullYear();

    FolderGalleryManager.setMasterList(masterList);
    this.populateKegiatanDropdown();
    this.updateFolderPreview();
    this.initGeolocation();
    if (window.lucide) lucide.createIcons();
  },

    showToast(message, isError = false) {
    const toast = document.getElementById('toast-banner');
    if (!toast) return;

    toast.textContent = message;
    toast.className = `fixed top-16 left-1/2 -translate-x-1/2 z-50 max-w-xs w-[90%] px-3.5 py-2.5 rounded-xl text-white text-xs font-medium shadow-lg text-center transition-all ${
      isError ? 'bg-red-700' : 'bg-slate-900'
    }`;

    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      toast.classList.add('hidden');
    }, 2600);
  },

  async refreshMasterFromServer(showSpin = true) {
    const user = AuthManager.getSessionUser();
    if (!user) return;

    const syncBtn = document.getElementById('btn-sync-master');
    const syncIcon = document.querySelector('#btn-sync-master svg, #btn-sync-master i');
    if (showSpin) {
      if (syncBtn) syncBtn.disabled = true;
      if (syncIcon) syncIcon.classList.add('is-spinning');
      FolderGalleryManager.clearAllFolderCache();
    }

    try {
      const url = `${APP_CONFIG.GAS_WEB_APP_URL}?action=getInitData&pin=${encodeURIComponent(user.pin)}&_t=${Date.now()}`;
      const res = await fetch(url);
      const data = await res.json();

      if (data.status === 'success') {
        AuthManager.saveSession(user, data.config, data.masterKegiatan);
        document.getElementById('header-school-name').textContent = data.config.namaSekolah || 'Satuan Pendidikan';
        document.getElementById('badge-tahun').textContent = data.config.tahunAnggaran;
        FolderGalleryManager.setMasterList(data.masterKegiatan);
        this.populateKegiatanDropdown();
        if (showSpin) {
          this.showToast(`Data RKAS & folder disegarkan (${data.masterKegiatan.length} item)`);
        }
      } else if (showSpin) {
        this.showToast(data.message || 'Gagal menyegarkan data', true);
      }
    } catch (e) {
      if (showSpin) {
        this.showToast('Tidak dapat terhubung ke server (mode offline)', true);
      }
    } finally {
      if (syncBtn) syncBtn.disabled = false;
      if (syncIcon) syncIcon.classList.remove('is-spinning');
    }
  },


  populateKegiatanDropdown() {
    const select = document.getElementById('select-kegiatan');
    const allMaster = AuthManager.getCachedMasterList();

    const filtered = allMaster.filter(
      item =>
        item.tahap === this.state.tahap &&
        item.kategori.toLowerCase().includes(this.state.category.toLowerCase())
    );

    if (filtered.length === 0) {
      select.innerHTML = `<option value="">-- Belum ada daftar ${this.state.category} di ${this.state.tahap} --</option>`;
    } else {
      select.innerHTML = filtered
        .map(
          item =>
            `<option value="${item.namaKegiatan}" data-kode="${item.kodeRkas}" data-target="${item.targetFoto}">
              ${item.kodeRkas ? `[${item.kodeRkas}] ` : ''}${item.namaKegiatan} (${item.fotoTerkumpul}/${item.targetFoto})
            </option>`
        )
        .join('');
    }

    this.updateFolderPreview();
  },

  getSelectedKegiatanInfo() {
    if (this.state.appendTarget) {
      return {
        namaKegiatan: this.state.appendTarget.namaKegiatan,
        kodeRkas: this.state.appendTarget.kodeRkas,
        targetFoto: this.state.appendTarget.targetFoto
      };
    }

    if (this.state.isCustomKegiatan) {
      const customVal = document.getElementById('input-custom-kegiatan').value.trim();
      return {
        namaKegiatan: customVal,
        kodeRkas: 'INSIDENTAL',
        targetFoto: 4
      };
    }

    const select = document.getElementById('select-kegiatan');
    const selectedOpt = select.options[select.selectedIndex];
    return {
      namaKegiatan: select.value || '',
      kodeRkas: selectedOpt ? selectedOpt.dataset.kode || 'RKAS' : 'RKAS',
      targetFoto: selectedOpt ? Number(selectedOpt.dataset.target) || 4 : 4
    };
  },

  updateFolderPreview() {
    const schoolCfg = AuthManager.getCachedSchoolConfig();
    const tahun = schoolCfg.tahunAnggaran || new Date().getFullYear();
    const tahapFolder = 'Tahap_' + this.state.tahap.replace(/[^0-9]/g, '');
    const catFolder = this.state.category === 'Barang' ? 'Barang_Sarpras' : 'Kegiatan';
    const tanggal = document.getElementById('input-tanggal').value || 'YYYY-MM-DD';
    const info = this.getSelectedKegiatanInfo();
    const cleanName = (info.namaKegiatan || 'Nama-Kegiatan')
      .replace(/[\/\\:*?"<>|]/g, '')
      .replace(/\s+/g, '-')
      .substring(0, 40);

    document.getElementById('folder-path-preview').textContent =
      `Arsip_BOSP/${tahun}/${tahapFolder}/${catFolder}/${tanggal}_${cleanName}`;
  },

  setCategory(cat) {
    this.state.category = cat;
    document.querySelectorAll('.cat-btn').forEach(btn => {
      if (btn.dataset.category === cat) {
        btn.classList.add('active-cat');
        btn.classList.remove('border-slate-200', 'bg-slate-50', 'text-slate-600');
      } else {
        btn.classList.remove('active-cat');
        btn.classList.add('border-slate-200', 'bg-slate-50', 'text-slate-600');
      }
    });

    const barangWrapper = document.getElementById('barang-tags-wrapper');
    if (cat === 'Barang') {
      barangWrapper.classList.remove('hidden');
    } else {
      barangWrapper.classList.add('hidden');
    }

    this.populateKegiatanDropdown();
  },

  setTahap(tahap) {
    this.state.tahap = tahap;
    document.querySelectorAll('.tahap-btn').forEach(btn => {
      if (btn.dataset.tahap === tahap) {
        btn.classList.add('active-pill');
        btn.classList.remove('text-slate-600');
      } else {
        btn.classList.remove('active-pill');
        btn.classList.add('text-slate-600');
      }
    });
    this.populateKegiatanDropdown();
  },

  setSumberDana(sumber) {
    this.state.sumberDana = sumber;
    document.querySelectorAll('.sumber-btn').forEach(btn => {
      if (btn.dataset.sumber === sumber) {
        btn.classList.add('active-pill');
        btn.classList.remove('text-slate-600');
      } else {
        btn.classList.remove('active-pill');
        btn.classList.add('text-slate-600');
      }
    });
  },

  switchTab(tabName) {
    this.state.activeTab = tabName;
    document.querySelectorAll('.tab-btn').forEach(btn => {
      if (btn.dataset.tab === tabName) {
        btn.classList.add('active-tab');
        btn.classList.remove('text-slate-600');
      } else {
        btn.classList.remove('active-tab');
        btn.classList.add('text-slate-600');
      }
    });

    if (tabName === 'capture') {
      document.getElementById('view-capture').classList.remove('hidden');
      document.getElementById('view-folders').classList.add('hidden');
      document.getElementById('bottom-upload-bar').classList.remove('hidden');
    } else {
      document.getElementById('view-capture').classList.add('hidden');
      document.getElementById('view-folders').classList.remove('hidden');
      document.getElementById('bottom-upload-bar').classList.add('hidden');
      FolderGalleryManager.renderList();
    }
  },

  async handleFilesSelected(fileList) {
    if (!fileList || fileList.length === 0) return;

    const user = AuthManager.getSessionUser();
    const schoolCfg = AuthManager.getCachedSchoolConfig();
    const info = this.getSelectedKegiatanInfo();
    const rawTanggal = document.getElementById('input-tanggal').value;
    const tanggalDisplay = rawTanggal ? rawTanggal.split('-').reverse().join('/') : '';

    const watermarkOptions = {
      showText: document.getElementById('chk-watermark-text').checked,
      showGps: document.getElementById('chk-watermark-gps').checked,
      coords: this.state.coords,
      uploaderName: user ? user.nama : '',
      schoolName: schoolCfg.namaSekolah || 'Sekolah',
      sumberDana: this.state.sumberDana,
      tahap: this.state.tahap,
      tanggalDisplay,
      kegiatanTitle: info.namaKegiatan || 'Dokumentasi BOSP'
    };

    for (let i = 0; i < fileList.length; i++) {
      try {
        const processed = await ImageCompressor.processFile(fileList[i], watermarkOptions);
        CameraQueueManager.addItem(processed);
      } catch (err) {
        alert('Gagal memproses foto: ' + err.message);
      }
    }
  },

  openPhotoPreview(photoId) {
    const photo = CameraQueueManager.getItems().find(p => p.id === photoId);
    if (!photo) return;

    document.getElementById('preview-photo-img').src = photo.dataUrl;
    document.getElementById('preview-photo-info').textContent =
      `Ukuran Akhir: ${photo.compressedSizeKb} KB (Asli: ${photo.originalSizeKb} KB)`;
    document.getElementById('modal-photo-preview').classList.remove('hidden');
  },

  async uploadAllPhotos() {
    const photos = CameraQueueManager.getItems();
    if (photos.length === 0) return;

    const info = this.getSelectedKegiatanInfo();
    if (!info.namaKegiatan) {
      alert('Silakan pilih atau isi Nama Kegiatan / Belanja terlebih dahulu.');
      return;
    }

    const user = AuthManager.getSessionUser();
    const schoolCfg = AuthManager.getCachedSchoolConfig();
    const tanggalKegiatan = document.getElementById('input-tanggal').value;
    const detailKeterangan = document.getElementById('input-keterangan').value.trim();
    const koordinatGps = this.state.coords ? `${this.state.coords.lat}, ${this.state.coords.lng}` : '-';
    const tagFoto = this.state.category === 'Barang' ? this.state.tagBarang : '';

    const uploadBtn = document.getElementById('btn-submit-upload');
    const uploadLabel = document.getElementById('btn-upload-label');
    uploadBtn.disabled = true;

    let successCount = 0;

    for (let i = 0; i < photos.length; i++) {
      uploadLabel.textContent = `Mengunggah foto ${i + 1} dari ${photos.length}...`;

      try {
        const payload = {
          action: 'uploadPhoto',
          pin: user.pin,
          tahun: schoolCfg.tahunAnggaran,
          sumberDana: this.state.sumberDana,
          tahap: this.state.tahap,
          kategori: this.state.category,
          kodeRkas: info.kodeRkas,
          namaKegiatan: info.namaKegiatan,
          targetFoto: info.targetFoto,
          tanggalKegiatan,
          tagFoto,
          detailKeterangan,
          koordinatGps,
          imageBase64: photos[i].dataUrl
        };

        const response = await fetch(APP_CONFIG.GAS_WEB_APP_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(payload)
        });

        const result = await response.json();
        if (result.status !== 'success') {
          throw new Error(result.message || 'Gagal menyimpan ke Google Drive');
        }
        successCount++;
      } catch (err) {
        alert(`Unggahan terhenti pada foto ke-${i + 1}: ${err.message}`);
        break;
      }
    }

        if (successCount === photos.length) {
      CameraQueueManager.clear();
      this.clearAppendMode();
      FolderGalleryManager.clearAllFolderCache();
      await this.refreshMasterFromServer(true);
      alert(`Berhasil mengunggah ${successCount} foto dokumentasi ke Google Drive.`);
    }
 else {
      uploadBtn.disabled = false;
      uploadLabel.textContent = `Coba Unggah Ulang (${photos.length - successCount} tersisa)`;
    }
  },

  activateAppendMode(folderItem) {
    this.state.appendTarget = folderItem;
    this.setTahap(folderItem.tahap);
    this.setCategory(folderItem.kategori.toLowerCase().includes('barang') ? 'Barang' : 'Kegiatan');

    document.getElementById('append-mode-title').textContent = folderItem.namaKegiatan;
    document.getElementById('append-mode-banner').classList.remove('hidden');
    document.getElementById('modal-folder-detail').classList.add('hidden');

    this.updateFolderPreview();
    this.switchTab('capture');
  },

  clearAppendMode() {
    this.state.appendTarget = null;
    document.getElementById('append-mode-banner').classList.add('hidden');
    this.updateFolderPreview();
  },

  bindEvents() {
    // Submit Form PIN
    document.getElementById('pin-form').addEventListener('submit', async e => {
      e.preventDefault();
      const pinVal = document.getElementById('pin-input').value.trim();
      const errEl = document.getElementById('auth-error');
      const btn = document.getElementById('btn-verify-pin');

      errEl.classList.add('hidden');
      btn.disabled = true;
      btn.querySelector('span').textContent = 'Memverifikasi PIN...';

      try {
        const res = await AuthManager.verifyPinWithServer(pinVal);
        document.getElementById('pin-input').value = '';
        this.enterMainApp(res.user, res.config, res.masterKegiatan);
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('hidden');
      } finally {
        btn.disabled = false;
        btn.querySelector('span').textContent = 'Masuk ke Aplikasi';
      }
    });

    // Logout / Ganti PIN
    document.getElementById('btn-logout-pin').addEventListener('click', () => {
      AuthManager.clearSession();
      document.getElementById('main-app').classList.add('hidden');
      document.getElementById('auth-gate').classList.remove('hidden');
    });

    // Tombol Sync Master RKAS
    document.getElementById('btn-sync-master').addEventListener('click', () => {
      this.refreshMasterFromServer(true);
    });

    // Navigasi Tab
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
    });

    // Tombol Kamera & Galeri
    document.getElementById('btn-open-camera').addEventListener('click', () => {
      document.getElementById('input-camera').click();
    });
    document.getElementById('btn-open-gallery').addEventListener('click', () => {
      document.getElementById('input-gallery').click();
    });

    document.getElementById('input-camera').addEventListener('change', e => {
      this.handleFilesSelected(e.target.files);
      e.target.value = '';
    });
    document.getElementById('input-gallery').addEventListener('change', e => {
      this.handleFilesSelected(e.target.files);
      e.target.value = '';
    });

        document.getElementById('btn-download-queue').addEventListener('click', () => {
      CameraQueueManager.downloadAllToGallery();
    });

    document.getElementById('btn-clear-queue').addEventListener('click', () => {
      CameraQueueManager.clear();
    });


    // Pilihan Kategori Kegiatan vs Barang
    document.querySelectorAll('.cat-btn').forEach(btn => {
      btn.addEventListener('click', () => this.setCategory(btn.dataset.category));
    });

    // Tag Jenis Bukti Barang (Otomatis lepas centang watermark teks jika Foto Nota)
    document.querySelectorAll('.tag-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.state.tagBarang = btn.dataset.tag;
        document.querySelectorAll('.tag-btn').forEach(b => {
          b.classList.remove('active-tag');
          b.classList.add('border-slate-200', 'bg-slate-50', 'text-slate-600');
        });
        btn.classList.add('active-tag');
        btn.classList.remove('border-slate-200', 'bg-slate-50', 'text-slate-600');
      });
    });

    // Toggle Kegiatan Baru (Insidental) vs Dropdown Master RKAS
    document.getElementById('btn-toggle-custom-kegiatan').addEventListener('click', e => {
      this.state.isCustomKegiatan = !this.state.isCustomKegiatan;
      const selectEl = document.getElementById('select-kegiatan');
      const customEl = document.getElementById('input-custom-kegiatan');

      if (this.state.isCustomKegiatan) {
        selectEl.classList.add('hidden');
        customEl.classList.remove('hidden');
        customEl.focus();
        e.target.textContent = 'Pilih dari RKAS';
      } else {
        customEl.classList.add('hidden');
        selectEl.classList.remove('hidden');
        e.target.textContent = '+ Kegiatan Baru';
      }
      this.updateFolderPreview();
    });

    // Perubahan Dropdown, Input Kustom, & Tanggal
    document.getElementById('select-kegiatan').addEventListener('change', () => this.updateFolderPreview());
    document.getElementById('input-custom-kegiatan').addEventListener('input', () => this.updateFolderPreview());
    document.getElementById('input-tanggal').addEventListener('change', () => this.updateFolderPreview());

    // Sumber Dana & Tahap
    document.querySelectorAll('.sumber-btn').forEach(btn => {
      btn.addEventListener('click', () => this.setSumberDana(btn.dataset.sumber));
    });
    document.querySelectorAll('.tahap-btn').forEach(btn => {
      btn.addEventListener('click', () => this.setTahap(btn.dataset.tahap));
    });

    // Tombol Unggah ke Google Drive
    document.getElementById('btn-submit-upload').addEventListener('click', () => this.uploadAllPhotos());

    // Filter & Pencarian Tab Cek Folder
    document.getElementById('search-folder-input').addEventListener('input', e => {
      FolderGalleryManager.setSearch(e.target.value);
    });
    document.querySelectorAll('.folder-filter-btn').forEach(btn => {
      btn.addEventListener('click', () => FolderGalleryManager.setFilter(btn.dataset.filter));
    });

        // Modal Folder & Tambah Foto Susulan
    document.getElementById('btn-close-folder-modal').addEventListener('click', () => {
      document.getElementById('modal-folder-detail').classList.add('hidden');
    });
    document.getElementById('btn-download-all-folder').addEventListener('click', () => {
      FolderGalleryManager.downloadAllFolderPhotos();
    });
    document.getElementById('btn-append-to-folder').addEventListener('click', () => {
      if (FolderGalleryManager.selectedFolderItem) {
        this.activateAppendMode(FolderGalleryManager.selectedFolderItem);
      }
    });
    document.getElementById('btn-cancel-append').addEventListener('click', () => this.clearAppendMode());

    // Modal Pratinjau Foto
    document.getElementById('btn-close-photo-preview').addEventListener('click', () => {
      document.getElementById('modal-photo-preview').classList.add('hidden');
    });

    // Modal Lightbox Galeri Folder
    document.getElementById('btn-close-lightbox').addEventListener('click', () => {
      document.getElementById('modal-gallery-lightbox').classList.add('hidden');
    });
    document.getElementById('btn-lightbox-download').addEventListener('click', () => {
      FolderGalleryManager.downloadCurrentLightboxPhoto();
    });
    document.getElementById('btn-lightbox-delete').addEventListener('click', () => {
      FolderGalleryManager.deleteCurrentLightboxPhoto();
    });

    document.getElementById('btn-lightbox-prev').addEventListener('click', () => {
      FolderGalleryManager.stepLightbox(-1);
    });
    document.getElementById('btn-lightbox-next').addEventListener('click', () => {
      FolderGalleryManager.stepLightbox(1);
    });
  }
};



document.addEventListener('DOMContentLoaded', () => App.init());