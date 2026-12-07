<p align="center">
  <img src="docs/logo.png" alt="CapCut Desktop Clone Logo" width="104" />
</p>

<h1 align="center">CapCut Desktop Clone</h1>

<p align="center">
  Aplikasi editor video desktop bergaya CapCut Desktop yang dibangun bertahap mulai dari fungsi inti yang paling sederhana hingga lengkap menggunakan <strong>Electron, React, TypeScript, dan FFmpeg</strong>.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Electron-45-47848F?style=flat-square&logo=electron&logoColor=white" alt="Electron" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=111215" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/FFmpeg-MP4%20Export-007808?style=flat-square&logo=ffmpeg&logoColor=white" alt="FFmpeg" />
</p>

---

## Ringkasan Proyek

**CapCut Desktop Clone** dirancang agar nyaman dipakai untuk pengeditan video lokal di komputer Windows maupun lintas platform. Proyek ini dikembangkan secara bertahap lewat fitur-fitur terstruktur (branch dan Pull Request) sehingga setiap kemampuan baru dapat langsung diuji dan diekspor ke video MP4 nyata.

## Tampilan Aplikasi (Fase 1)

| Ruang Kerja Editor Multi-Track | Pengaturan Ekspor Video MP4 | Hasil Render FFmpeg |
| :---: | :---: | :---: |
| ![Workspace Editor](docs/screenshots/01-editor-workspace.webp) | ![Dialog Ekspor](docs/screenshots/02-export-settings.webp) | ![Ekspor Selesai](docs/screenshots/03-export-complete.webp) |

## Fitur yang Sudah Aktif (Fase 1 - Fondasi Editor)

- **Ruang Kerja Gelap Bergaya CapCut Desktop:** Bar atas dengan manajemen proyek (`Menu`, `Undo/Redo`, nama proyek, tombol `Ekspor`, kontrol jendela Windows), panel `Media Lokal`, `Pemutar Pratinjau`, `Detail & Inspector` di kanan, serta `Timeline Multi-Track` di bagian bawah.
- **Impor Media & Ekstraksi Otomatis FFmpeg:** Mendukung video (`.mp4`, `.mov`, `.mkv`, `.webm`), gambar (`.png`, `.jpg`, `.webp`), dan audio (`.mp3`, `.wav`, `.m4a`, `.aac`) melalui dialog file atau drag-and-drop dari Windows Explorer. Setiap file otomatis dipindai durasi, resolusi, filmstrip thumbnail, dan puncak gelombang audio (`waveform`).
- **Pemutar Pratinjau Tersinkronisasi:** Putar/jeda (`Space`), maju-mundur per frame (`Panah Kiri/Kanan`), ubah rasio kanvas (`16:9`, `9:16`, `1:1`, `4:3`), mode bisu pratinjau, layar penuh, serta geser posisi klip langsung di atas layar pratinjau.
- **Timeline Multi-Track Interaktif:** Mendukung track `Overlay`, `Video Utama`, dan `Audio` lengkap dengan fitur:
  - Potong klip tepat di posisi playhead (`Ctrl+B` atau ikon gunting).
  - Potong ujung awal atau ujung akhir ke playhead, serta seret pinggiran klip untuk trim manual.
  - Geser klip horizontal maupun pindah antar-track dengan bantuan penempelan magnetik (`Snap`).
  - Zoom timeline, sesuaikan panjang otomatis (`Fit`), serta kunci, sembunyikan, dan bisukan masing-masing track.
  - Riwayat `Undo` (`Ctrl+Z`) dan `Redo` (`Ctrl+Y`).
- **Inspector Properti Klip:** Pengaturan `Skala`, `Posisi X/Y`, `Putar`, dan `Opasitas`; kontrol `Volume`, `Bisukan`, `Fade In`, dan `Fade Out` audio; serta pengatur kecepatan putar klip (`0.25x` hingga `4.0x`).
- **Teks & Stiker di Timeline (Awal Fase 2):** Prasetel teks (`Judul`, `Subjudul`, `Teks`, `Sorotan`) dan stiker emoji yang ditambahkan sekali klik di posisi playhead ke track `Overlay`. Isi, ukuran, warna, gaya, perataan, dan warna latar teks diedit di inspector; stiker dan teks bisa digeser langsung di pratinjau dengan chip berwarna khusus di timeline.
- **Ekspor MP4 Nyata & Simpan Proyek:** Render timeline multi-track menjadi video **MP4 (H.264 + AAC)** lewat FFmpeg pada pilihan `480p`, `720p`, `1080p`, hingga `4K` lengkap dengan progress bar real-time, pembatalan, serta simpan/buka proyek `.ccproj` (`Ctrl+S` / `Ctrl+O`).

## Peta Pengembangan Lanjutan

1. **Fase 2 (Teks, Subtitle & Stiker) — sedang berjalan:** Melanjutkan panel Teks & Stiker yang sudah aktif: pilihan font, bayangan/garis tepi teks, animasi masuk/keluar, impor subtitle `.srt`, serta render overlay teks/stiker ke video ekspor MP4 lewat FFmpeg (`drawtext`/`overlay`).
2. **Fase 3 (Efek, Filter Warna & Transisi):** Preset filter sinematik, panel penyesuaian warna (`Brightness`, `Contrast`, `Saturation`, `Temperature`), serta transisi antar klip pada track utama (`Cross Dissolve`, `Slide`, `Zoom`).
3. **Fase 4 (Fitur Lanjutan Desktop):** Keyframe animasi untuk skala/posisi/opasitas di sepanjang durasi klip, `Chroma Key` (hapus latar hijau), kurva kecepatan (`Speed Curve`), dan mode proxy agar pratinjau video 4K tetap ringan.

## Prasyarat & Cara Menjalankan

Pastikan komputer sudah memiliki:
- **Node.js** versi 20 atau lebih baru
- **FFmpeg** dan **FFprobe** tersedia di `PATH` sistem

Jalankan perintah berikut di folder proyek:

```bash
npm install
npm run build
npm start
```

Untuk menjalankan mode pengembangan (Vite + Electron live reload) atau mengecek unit test:

```bash
npm run dev
npm test
npm run typecheck
```
