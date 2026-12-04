// js/camera.js

const CameraQueueManager = {
  queue: [],

  addItem(processedPhoto) {
    this.queue.push(processedPhoto);
    this.render();
  },

  removeItem(photoId) {
    this.queue = this.queue.filter(item => item.id !== photoId);
    this.render();
  },

  clear() {
    this.queue = [];
    this.render();
  },

    getItems() {
    return this.queue;
  },

  async downloadAllToGallery() {
    if (this.queue.length === 0) return;

    const tanggal = document.getElementById('input-tanggal')?.value || '2026-01-01';
    const selectEl = document.getElementById('select-kegiatan');
    const customEl = document.getElementById('input-custom-kegiatan');
    const rawKegiatan =
      customEl && !customEl.classList.contains('hidden') && customEl.value.trim()
        ? customEl.value.trim()
        : selectEl?.value || 'Dokumentasi-BOSP';

    const cleanKegiatan = rawKegiatan
      .replace(/[\/\\:*?"<>|]/g, '')
      .replace(/\s+/g, '-')
      .substring(0, 40);

    if (typeof App !== 'undefined' && App.showToast) {
      App.showToast(`Mengunduh ${this.queue.length} foto ke galeri HP...`);
    }

    for (let i = 0; i < this.queue.length; i++) {
      const seq = String(i + 1).padStart(2, '0');
      const filename = `${tanggal}_SiDokar_${cleanKegiatan}_${seq}.jpg`;

      const link = document.createElement('a');
      link.href = this.queue[i].dataUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      if (i < this.queue.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 400));
      }
    }
  },

  render() {

    const emptyBox = document.getElementById('photo-queue-empty');
    const wrapper = document.getElementById('photo-queue-wrapper');
    const grid = document.getElementById('photo-queue-grid');
    const countLabel = document.getElementById('queue-count-label');
    const compBadge = document.getElementById('compression-badge');
    const uploadBtn = document.getElementById('btn-submit-upload');
    const uploadLabel = document.getElementById('btn-upload-label');

    if (this.queue.length === 0) {
      emptyBox.classList.remove('hidden');
      wrapper.classList.add('hidden');
      compBadge.classList.add('hidden');
      uploadBtn.disabled = true;
      uploadLabel.textContent = 'Pilih Foto Terlebih Dahulu';
      return;
    }

    emptyBox.classList.add('hidden');
    wrapper.classList.remove('hidden');

    // Hitung total penghematan ukuran file
    const totalOrig = this.queue.reduce((sum, p) => sum + p.originalSizeKb, 0);
    const totalComp = this.queue.reduce((sum, p) => sum + p.compressedSizeKb, 0);
    const savedPercent = totalOrig > 0 ? Math.max(0, Math.round(((totalOrig - totalComp) / totalOrig) * 100)) : 0;

    compBadge.textContent = `Hemat ${savedPercent}% (${totalComp} KB)`;
    compBadge.classList.remove('hidden');
    countLabel.textContent = `${this.queue.length} foto siap unggah`;

    uploadBtn.disabled = false;
    uploadLabel.textContent = `Unggah ${this.queue.length} Foto ke Google Drive`;

    grid.innerHTML = this.queue
      .map(
        (photo, idx) => `
        <div class="relative group rounded-xl overflow-hidden border border-slate-200 bg-slate-900 aspect-square">
          <img
            src="${photo.dataUrl}"
            alt="Foto ${idx + 1}"
            onclick="App.openPhotoPreview('${photo.id}')"
            class="w-full h-full object-cover cursor-pointer"
          />
          <span class="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-slate-950/75 text-[10px] font-mono text-white">
            ${photo.compressedSizeKb} KB
          </span>
          <button
            type="button"
            onclick="CameraQueueManager.removeItem('${photo.id}')"
            title="Hapus foto"
            class="absolute top-1 right-1 w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center shadow"
          >
            <i data-lucide="x" class="w-3.5 h-3.5"></i>
          </button>
        </div>
      `
      )
      .join('');

    if (window.lucide) lucide.createIcons();
  }
};