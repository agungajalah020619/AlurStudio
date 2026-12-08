<p align="center">
  <img src="docs/logo.png" alt="CapCut Desktop Logo" width="96" />
</p>

<h1 align="center">CapCut Desktop Clone (Rust + egui)</h1>

<p align="center">
  Aplikasi editor video desktop bergaya CapCut Desktop yang dibangun penuh menggunakan <strong>Rust</strong> dan <strong>egui / eframe</strong> secara bertahap dan modular lewat alur Pull Request terstruktur.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Rust-Edition%202024-000000?style=flat-square&logo=rust&logoColor=white" alt="Rust" />
  <img src="https://img.shields.io/badge/UI-egui%20%2F%20eframe%200.38-2B7DE9?style=flat-square" alt="egui" />
  <img src="https://img.shields.io/badge/Renderer-wgpu-4B32C3?style=flat-square" alt="wgpu" />
</p>

---

## Arsitektur Workspace

Proyek dipecah menjadi crate modular agar logika inti mudah diuji terpisah dari lapisan UI native:

- `crates/capcut-core`: Palet warna gelap CapCut, metrik tata letak, dan model state interaksi header (zero external dependencies).
- `crates/capcut-app`: Aplikasi desktop native (`eframe` + `egui`) dengan jendela frameless kustom, ikon vektor header, drag/resize window, serta kanvas awal yang bersih.

## Tahap Saat Ini (Fondasi Jendela Desktop)

- Jendela desktop native frameless (`with_decorations(false)`) dengan sudut membulat, drag titlebar, double-click maximize/restore, dan edge/corner resize.
- Header kiri dengan logo vektor **CapCut** dan label judul.
- Header kanan dengan 4 tombol utilitas (`Bagikan`, `Bantuan & Pembaruan`, `Masukan & Notifikasi`, `Pengaturan`), pembatas vertikal, serta kontrol jendela (`Perkecil`, `Perbesar/Pulihkan`, `Tutup`).
- Area ruang kerja tengah masih sengaja dikosongkan dan akan ditambahkan komponen demi komponen pada PR berikutnya.

## Prasyarat & Cara Menjalankan

Pastikan sudah terpasang:
- **Rust** toolchain (`1.95+`, Edition 2024)
- **MinGW `dlltool.exe`** (untuk target `x86_64-pc-windows-gnu` di Windows, jika tidak memakai MSVC)
- **FFmpeg** di `PATH` sistem (untuk tahap pemrosesan media berikutnya)

Jalankan perintah berikut di folder proyek:

```powershell
# Jika memakai toolchain x86_64-pc-windows-gnu dan mingw64 belum ada di PATH:
$env:PATH = "C:\Users\agung\.zr-tools\mingw64\bin;$env:PATH"

# Jalankan unit test
cargo test --workspace

# Jalankan aplikasi desktop
cargo run

# Build binary release
cargo build --release -p capcut-desktop-app
```

*(Implementasi Electron/TypeScript tahap awal tetap tersimpan di riwayat Git pada branch `archive/electron` / `feat/ffmpeg-overlay-export`.)*
