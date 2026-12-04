// js/compressor.js

const ImageCompressor = {
  /**
   * Menghasilkan elemen Canvas QR Code mini untuk tautan koordinat Google Maps
   */
  generateQrCanvas(mapsUrl, sizePx) {
    return new Promise(resolve => {
      const container = document.getElementById('hidden-qrcode-box');
      container.innerHTML = '';

      try {
        new QRCode(container, {
          text: mapsUrl,
          width: sizePx,
          height: sizePx,
          colorDark: '#0F172A',
          colorLight: '#FFFFFF',
          correctLevel: QRCode.CorrectLevel.M
        });

        setTimeout(() => {
          const qrCanvas = container.querySelector('canvas');
          resolve(qrCanvas || null);
        }, 40);
      } catch (e) {
        resolve(null);
      }
    });
  },

  /**
   * Memproses satu file gambar mentah menjadi objek terkompresi siap unggah
   */
  async processFile(file, watermarkOptions) {
    const originalSizeKb = Math.round(file.size / 1024);

    const img = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = e => {
        const imageObj = new Image();
        imageObj.onload = () => resolve(imageObj);
        imageObj.onerror = () => reject(new Error('Gagal membaca file gambar.'));
        imageObj.src = e.target.result;
      };
      reader.onerror = () => reject(new Error('Gagal memuat file dari perangkat.'));
      reader.readAsDataURL(file);
    });

    // Hitung skala proporsional maksimal 1600px
    let targetW = img.width;
    let targetH = img.height;
    if (targetW > APP_CONFIG.MAX_IMAGE_WIDTH) {
      const ratio = APP_CONFIG.MAX_IMAGE_WIDTH / targetW;
      targetW = APP_CONFIG.MAX_IMAGE_WIDTH;
      targetH = Math.round(img.height * ratio);
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');

    // Gambar foto utama
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Gambar watermark jika salah satu atau kedua opsi dicentang
    if (watermarkOptions.showText || watermarkOptions.showGps) {
      await this.drawWatermarkOverlay(ctx, targetW, targetH, watermarkOptions);
    }

    const compressedDataUrl = canvas.toDataURL('image/jpeg', APP_CONFIG.JPEG_QUALITY);
    const compressedSizeKb = Math.round((compressedDataUrl.length * 3) / 4 / 1024);

    return {
      id: 'photo_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
      originalName: file.name,
      originalSizeKb,
      compressedSizeKb,
      dataUrl: compressedDataUrl
    };
  },

  async drawWatermarkOverlay(ctx, width, height, opts) {
    const scale = Math.max(width / 1200, 0.75);
    const padding = Math.round(20 * scale);
    const barHeight = Math.round(115 * scale);
    const barY = height - barHeight;

    // Latar pita gelap semi-transparan di bagian bawah foto
    const grad = ctx.createLinearGradient(0, barY - 25, 0, height);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0)');
    grad.addColorStop(0.25, 'rgba(15, 23, 42, 0.78)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0.92)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, barY - 25, width, barHeight + 25);

    let textMaxWidth = width - padding * 2;

    // Render QR Code di pojok kanan bawah jika GPS aktif & dicentang
    if (opts.showGps && opts.coords) {
      const qrSize = Math.round(78 * scale);
      const mapsUrl = `https://maps.google.com/?q=${opts.coords.lat},${opts.coords.lng}`;
      const qrCanvas = await this.generateQrCanvas(mapsUrl, qrSize);

      if (qrCanvas) {
        const qrX = width - padding - qrSize;
        const qrY = height - padding - qrSize;

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(qrX - 4, qrY - 4, qrSize + 8, qrSize + 8);
        ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);

        textMaxWidth -= qrSize + Math.round(18 * scale);
      }
    }

    ctx.textBaseline = 'bottom';
    let currentY = height - padding;

    // Baris paling bawah: Koordinat GPS & Pengunggah
    if (opts.showGps) {
      ctx.font = `500 ${Math.round(15 * scale)}px "JetBrains Mono", monospace`;
      ctx.fillStyle = '#93C5FD';
      const gpsLabel = opts.coords
        ? `GPS: ${opts.coords.lat}, ${opts.coords.lng} • Oleh: ${opts.uploaderName}`
        : `GPS: Lokasi Perangkat • Oleh: ${opts.uploaderName}`;
      ctx.fillText(gpsLabel.substring(0, 75), padding, currentY, textMaxWidth);
      currentY -= Math.round(22 * scale);
    }

    // Baris tengah & atas: Nama Kegiatan, Sekolah, Tanggal & Tahap BOSP
    if (opts.showText) {
      ctx.font = `400 ${Math.round(15 * scale)}px "Inter", sans-serif`;
      ctx.fillStyle = '#E2E8F0';
      const metaLine = `${opts.schoolName} • BOSP ${opts.sumberDana} (${opts.tahap}) • ${opts.tanggalDisplay}`;
      ctx.fillText(metaLine.substring(0, 85), padding, currentY, textMaxWidth);
      currentY -= Math.round(24 * scale);

      ctx.font = `700 ${Math.round(19 * scale)}px "Inter", sans-serif`;
      ctx.fillStyle = '#FFFFFF';
      const titleLine = opts.kegiatanTitle || 'Dokumentasi BOSP';
      ctx.fillText(titleLine.substring(0, 68), padding, currentY, textMaxWidth);
    }
  }
};