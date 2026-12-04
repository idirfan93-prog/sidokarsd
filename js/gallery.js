// js/gallery.js

const FolderGalleryManager = {
  masterList: [],
  activeFilter: 'ALL',
  searchQuery: '',
  selectedFolderItem: null,
  currentFolderPhotos: [],
  lightboxIndex: 0,

  getCachedFolderPhotos(folderId) {
    if (!folderId) return null;
    try {
      const raw = sessionStorage.getItem(APP_CONFIG.STORAGE_KEYS.FOLDER_SESSION_CACHE);
      const cacheMap = raw ? JSON.parse(raw) : {};
      const entry = cacheMap[folderId];
      if (!entry) return null;

      if (Date.now() - entry.fetchedAt > APP_CONFIG.CACHE_TTL_MS) {
        delete cacheMap[folderId];
        sessionStorage.setItem(APP_CONFIG.STORAGE_KEYS.FOLDER_SESSION_CACHE, JSON.stringify(cacheMap));
        return null;
      }
      return entry.photos;
    } catch (e) {
      return null;
    }
  },

  setCachedFolderPhotos(folderId, photos) {
    if (!folderId) return;
    try {
      const raw = sessionStorage.getItem(APP_CONFIG.STORAGE_KEYS.FOLDER_SESSION_CACHE);
      const cacheMap = raw ? JSON.parse(raw) : {};
      cacheMap[folderId] = {
        photos: photos,
        fetchedAt: Date.now()
      };
      sessionStorage.setItem(APP_CONFIG.STORAGE_KEYS.FOLDER_SESSION_CACHE, JSON.stringify(cacheMap));
    } catch (e) {}
  },

  clearAllFolderCache() {
    sessionStorage.removeItem(APP_CONFIG.STORAGE_KEYS.FOLDER_SESSION_CACHE);
  },



  setMasterList(list) {
    this.masterList = Array.isArray(list) ? list : [];
    this.renderList();
  },

  setFilter(filterValue) {
    this.activeFilter = filterValue;
    document.querySelectorAll('.folder-filter-btn').forEach(btn => {
      if (btn.dataset.filter === filterValue) {
        btn.classList.add('active-filter');
        btn.classList.remove('bg-slate-100', 'text-slate-600');
      } else {
        btn.classList.remove('active-filter');
        btn.classList.add('bg-slate-100', 'text-slate-600');
      }
    });
    this.renderList();
  },

  setSearch(query) {
    this.searchQuery = String(query || '').toLowerCase().trim();
    this.renderList();
  },

  renderList() {
    const container = document.getElementById('folder-list-container');
    if (!container) return;

    const filtered = this.masterList.filter(item => {
      const matchSearch =
        !this.searchQuery ||
        item.namaKegiatan.toLowerCase().includes(this.searchQuery) ||
        item.kodeRkas.toLowerCase().includes(this.searchQuery);

      if (!matchSearch) return false;

      if (this.activeFilter === 'ALL') return true;
      if (this.activeFilter === 'Tahap 1' || this.activeFilter === 'Tahap 2') {
        return item.tahap === this.activeFilter;
      }
      return item.statusSpj === this.activeFilter;
    });

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="bg-white border border-slate-200 rounded-2xl p-8 text-center">
          <i data-lucide="folder-open" class="w-8 h-8 text-slate-300 mx-auto mb-2"></i>
          <p class="text-xs font-semibold text-slate-700">Tidak ada kegiatan ditemukan</p>
          <p class="text-[11px] text-slate-400 mt-1">Pastikan daftar kegiatan sudah diisi di sheet Master_Kegiatan</p>
        </div>
      `;
      if (window.lucide) lucide.createIcons();
      return;
    }

    container.innerHTML = filtered
      .map(item => {
        const isComplete = item.statusSpj === 'Lengkap';
        const badgeClass = isComplete
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
          : item.fotoTerkumpul > 0
          ? 'bg-amber-50 text-amber-700 border-amber-200'
          : 'bg-slate-100 text-slate-500 border-slate-200';

        return `
          <div
            onclick="FolderGalleryManager.openFolderModal(${item.rowIndex})"
            class="bg-white border border-slate-200 hover:border-blue-300 rounded-2xl p-3.5 cursor-pointer transition-all space-y-2"
          >
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5 text-[10px] font-mono text-slate-500">
                  <span>${item.kodeRkas || 'RKAS'}</span>
                  <span>•</span>
                  <span>${item.tahap}</span>
                  <span>•</span>
                  <span>${item.kategori}</span>
                </div>
                <h3 class="text-xs font-semibold text-slate-900 mt-0.5 line-clamp-2">${item.namaKegiatan}</h3>
              </div>
              <span class="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${badgeClass}">
                ${item.fotoTerkumpul}/${item.targetFoto} Foto
              </span>
            </div>

            <div class="flex items-center justify-between pt-1.5 border-t border-slate-100 text-[11px] text-slate-500">
              <span>${item.folderId ? 'Folder Drive tersedia' : 'Belum ada folder di Drive'}</span>
              <span class="text-blue-800 font-semibold flex items-center gap-0.5">
                <span>Buka</span>
                <i data-lucide="chevron-right" class="w-3.5 h-3.5"></i>
              </span>
            </div>
          </div>
        `;
      })
      .join('');

    if (window.lucide) lucide.createIcons();
  },

  async openFolderModal(rowIndex) {
    const item = this.masterList.find(m => m.rowIndex === rowIndex);
    if (!item) return;

    this.selectedFolderItem = item;
    const modal = document.getElementById('modal-folder-detail');
    const metaEl = document.getElementById('modal-folder-meta');
    const titleEl = document.getElementById('modal-folder-title');
    const bodyEl = document.getElementById('modal-folder-body');
    const driveBtn = document.getElementById('btn-open-drive-external');

    metaEl.textContent = `${item.kodeRkas} • ${item.tahap} • ${item.kategori}`;
    titleEl.textContent = item.namaKegiatan;

    if (item.linkFolder) {
      driveBtn.href = item.linkFolder;
      driveBtn.classList.remove('pointer-events-none', 'opacity-40');
    } else {
      driveBtn.href = '#';
      driveBtn.classList.add('pointer-events-none', 'opacity-40');
    }

    modal.classList.remove('hidden');

    if (!item.folderId) {
      bodyEl.innerHTML = `
        <div class="py-10 text-center">
          <i data-lucide="folder-plus" class="w-8 h-8 text-slate-300 mx-auto mb-2"></i>
          <p class="text-xs font-semibold text-slate-700">Belum ada foto yang diunggah</p>
          <p class="text-[11px] text-slate-400 mt-1">Klik tombol di bawah untuk langsung memotret dokumentasi kegiatan ini.</p>
        </div>
      `;
      if (window.lucide) lucide.createIcons();
      return;
    }

        const cachedPhotos = this.getCachedFolderPhotos(item.folderId);
    if (cachedPhotos) {
      this.currentFolderPhotos = cachedPhotos;
      this.renderFolderGrid();
      return;
    }

    // Skeleton loading hanya tampil jika cache belum ada atau sudah lewat 5 menit
    bodyEl.innerHTML = `
      <div class="grid grid-cols-2 gap-2.5">
        <div class="aspect-video rounded-xl bg-slate-200 animate-pulse"></div>
        <div class="aspect-video rounded-xl bg-slate-200 animate-pulse"></div>
      </div>
    `;

    try {
      const user = AuthManager.getSessionUser();
      const url = `${APP_CONFIG.GAS_WEB_APP_URL}?action=getFolderPhotos&pin=${encodeURIComponent(user.pin)}&folderId=${encodeURIComponent(item.folderId)}`;
      const res = await fetch(url);
      const data = await res.json();

      if (data.status !== 'success' || !data.photos || data.photos.length === 0) {
        this.setCachedFolderPhotos(item.folderId, []);
        this.currentFolderPhotos = [];
        this.renderFolderGrid();
        return;
      }

      this.setCachedFolderPhotos(item.folderId, data.photos);
      this.currentFolderPhotos = data.photos;
      item.fotoTerkumpul = data.photos.length;
      item.statusSpj = item.fotoTerkumpul >= item.targetFoto && item.targetFoto > 0 ? 'Lengkap' : 'Belum Lengkap';
      this.renderList();
      this.renderFolderGrid();
    } catch (err) {
      bodyEl.innerHTML = `<p class="text-xs text-center text-red-600 py-6">Gagal memuat isi folder: ${err.message}</p>`;
    }
  },


  renderFolderGrid() {
    const bodyEl = document.getElementById('modal-folder-body');
    if (!bodyEl) return;

    if (!this.currentFolderPhotos || this.currentFolderPhotos.length === 0) {
      bodyEl.innerHTML = `
        <div class="py-10 text-center">
          <i data-lucide="folder-open" class="w-8 h-8 text-slate-300 mx-auto mb-2"></i>
          <p class="text-xs font-semibold text-slate-700">Semua foto di folder ini telah dihapus</p>
          <p class="text-[11px] text-slate-400 mt-1">Klik tombol di bawah untuk mengambil foto baru.</p>
        </div>
      `;
      if (window.lucide) lucide.createIcons();
      return;
    }

    bodyEl.innerHTML = `
      <div class="grid grid-cols-2 gap-2.5">
        ${this.currentFolderPhotos
          .map(
            (p, idx) => `
            <div class="relative group border border-slate-200 hover:border-blue-400 rounded-xl overflow-hidden bg-slate-50 transition-all">
              <button
                type="button"
                onclick="FolderGalleryManager.openLightbox(${idx})"
                class="w-full text-left block"
              >
                <div class="aspect-video bg-slate-200 overflow-hidden">
                  <img src="${p.thumbnailUrl}" alt="${p.name}" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                </div>
                <div class="p-2">
                  <p class="text-[10px] font-mono text-slate-700 truncate">${p.name}</p>
                  <p class="text-[10px] text-slate-400 mt-0.5">${p.sizeKb} KB • ${p.createdAt}</p>
                </div>
              </button>
              <button
                type="button"
                onclick="FolderGalleryManager.deletePhoto('${p.id}')"
                title="Hapus foto"
                class="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-red-600/90 hover:bg-red-600 active:scale-95 text-white flex items-center justify-center shadow"
              >
                <i data-lucide="x" class="w-3.5 h-3.5"></i>
              </button>
            </div>
          `
          )
          .join('')}
      </div>
    `;

    if (window.lucide) lucide.createIcons();
  },

  openLightbox(index) {
    if (!this.currentFolderPhotos || this.currentFolderPhotos.length === 0) return;
    this.lightboxIndex = index;
    this.updateLightboxView();
    document.getElementById('modal-gallery-lightbox').classList.remove('hidden');
    if (window.lucide) lucide.createIcons();
  },

  stepLightbox(delta) {
    const total = this.currentFolderPhotos.length;
    if (total === 0) return;
    this.lightboxIndex = (this.lightboxIndex + delta + total) % total;
    this.updateLightboxView();
  },

  updateLightboxView() {
    const total = this.currentFolderPhotos.length;
    const photo = this.currentFolderPhotos[this.lightboxIndex];
    if (!photo) return;

    const highResUrl = `https://drive.google.com/thumbnail?id=${photo.id}&sz=w1600`;
    document.getElementById('lightbox-img').src = highResUrl;
    document.getElementById('lightbox-counter').textContent = `Foto ${this.lightboxIndex + 1} dari ${total}`;
    document.getElementById('lightbox-filename').textContent = photo.name;
    document.getElementById('lightbox-meta').textContent = `${photo.sizeKb} KB • Diunggah ${photo.createdAt}`;

    const prevBtn = document.getElementById('btn-lightbox-prev');
    const nextBtn = document.getElementById('btn-lightbox-next');
    if (total <= 1) {
      prevBtn.classList.add('hidden');
      nextBtn.classList.add('hidden');
    } else {
      prevBtn.classList.remove('hidden');
      nextBtn.classList.remove('hidden');
    }
  },

    deleteCurrentLightboxPhoto() {
    const photo = this.currentFolderPhotos[this.lightboxIndex];
    if (photo) {
      this.deletePhoto(photo.id);
    }
  },

  async downloadSinglePhoto(photo) {
    if (!photo) return;
    const directImageUrl = `https://lh3.googleusercontent.com/d/${photo.id}=w1600`;

    try {
      const response = await fetch(directImageUrl);
      if (!response.ok) throw new Error('Gagal mengambil file gambar');
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = photo.name || `SiDokar_${photo.id}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);
    } catch (e) {
      window.open(`https://drive.google.com/uc?export=download&id=${photo.id}`, '_blank');
    }
  },

  downloadCurrentLightboxPhoto() {
    const photo = this.currentFolderPhotos[this.lightboxIndex];
    if (photo) {
      if (typeof App !== 'undefined' && App.showToast) {
        App.showToast('Mengunduh foto ke galeri HP...');
      }
      this.downloadSinglePhoto(photo);
    }
  },

  async downloadAllFolderPhotos() {
    if (!this.currentFolderPhotos || this.currentFolderPhotos.length === 0) {
      if (typeof App !== 'undefined' && App.showToast) {
        App.showToast('Tidak ada foto di dalam folder ini untuk diunduh', true);
      }
      return;
    }

    const btn = document.getElementById('btn-download-all-folder');
    const origHtml = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<span>Mengunduh...</span>`;
    }

    if (typeof App !== 'undefined' && App.showToast) {
      App.showToast(`Mengunduh ${this.currentFolderPhotos.length} foto ke galeri HP...`);
    }

    try {
      for (let i = 0; i < this.currentFolderPhotos.length; i++) {
        await this.downloadSinglePhoto(this.currentFolderPhotos[i]);
        if (i < this.currentFolderPhotos.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 450));
        }
      }
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = origHtml;
        if (window.lucide) lucide.createIcons();
      }
    }
  },


  async deletePhoto(fileId) {
    const photo = this.currentFolderPhotos.find(p => p.id === fileId);
    if (!photo) return;

    if (!confirm(`Hapus foto "${photo.name}" dari Google Drive dan log SPJ?`)) {
      return;
    }

    const delBtn = document.getElementById('btn-lightbox-delete');
    const originalBtnHtml = delBtn ? delBtn.innerHTML : '';
    if (delBtn) {
      delBtn.disabled = true;
      delBtn.innerHTML = `<span>Menghapus...</span>`;
    }

    try {
      const user = AuthManager.getSessionUser();
      const item = this.selectedFolderItem;

      const response = await fetch(APP_CONFIG.GAS_WEB_APP_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'deletePhoto',
          pin: user.pin,
          fileId: fileId,
          folderId: item ? item.folderId : '',
          rowIndex: item ? item.rowIndex : 0,
          targetFoto: item ? item.targetFoto : 0
        })
      });

      const result = await response.json();
      if (result.status !== 'success') {
        throw new Error(result.message || 'Gagal menghapus foto.');
      }

            this.currentFolderPhotos = this.currentFolderPhotos.filter(p => p.id !== fileId);

      if (item) {
        this.setCachedFolderPhotos(item.folderId, this.currentFolderPhotos);
        item.fotoTerkumpul = this.currentFolderPhotos.length;
        item.statusSpj = item.fotoTerkumpul >= item.targetFoto && item.targetFoto > 0 ? 'Lengkap' : 'Belum Lengkap';
        AuthManager.saveSession(user, null, this.masterList);
      }


      this.renderList();
      this.renderFolderGrid();

      const lightboxModal = document.getElementById('modal-gallery-lightbox');
      if (!lightboxModal.classList.contains('hidden')) {
        if (this.currentFolderPhotos.length === 0) {
          lightboxModal.classList.add('hidden');
        } else {
          if (this.lightboxIndex >= this.currentFolderPhotos.length) {
            this.lightboxIndex = this.currentFolderPhotos.length - 1;
          }
          this.updateLightboxView();
        }
      }
    } catch (err) {
      alert('Gagal menghapus foto: ' + err.message);
    } finally {
      if (delBtn) {
        delBtn.disabled = false;
        delBtn.innerHTML = originalBtnHtml;
        if (window.lucide) lucide.createIcons();
      }
    }
  }
};

