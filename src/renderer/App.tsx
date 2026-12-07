import { useEffect, useState } from 'react';

export default function App() {
  const [ffmpegStatus, setFfmpegStatus] = useState<string>('Memeriksa FFmpeg...');

  useEffect(() => {
    if (!window.capcutApi) {
      setFfmpegStatus('Mode Preview Web');
      return;
    }
    window.capcutApi
      .checkFfmpegAvailable()
      .then((res) => {
        setFfmpegStatus(res.available ? `FFmpeg siap: ${res.ffmpegPath}` : 'FFmpeg tidak ditemukan');
      })
      .catch(() => setFfmpegStatus('Gagal memeriksa FFmpeg'));
  }, []);

  return (
    <div style={{ display: 'grid', placeItems: 'center', height: '100%', padding: 24 }}>
      <div
        style={{
          background: '#18191e',
          border: '1px solid #2c2f38',
          borderRadius: 12,
          padding: 24,
          maxWidth: 520,
          width: '100%',
        }}
      >
        <h1 style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>CapCut Desktop Clone</h1>
        <p style={{ fontSize: 13, color: '#9ca3af', marginBottom: 12 }}>
          Bridge Electron, protokol media lokal, dan layanan FFmpeg aktif.
        </p>
        <div style={{ fontSize: 12, color: '#00cae0' }}>{ffmpegStatus}</div>
      </div>
    </div>
  );
}
