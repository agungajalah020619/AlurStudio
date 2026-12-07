import { CheckCircle2, FolderOpen, Loader2, X, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatDurationShort, resolveCanvasDimensions } from '../../core/exportPlan';
import type { ExportProgressEvent, ExportSettings, ProjectState } from '../../shared/types';

interface ExportModalProps {
  project: ProjectState;
  totalDuration: number;
  onClose: () => void;
}

const RESOLUTIONS: Array<{ shortSide: 480 | 720 | 1080 | 2160; label: string }> = [
  { shortSide: 480, label: '480p' },
  { shortSide: 720, label: '720p HD' },
  { shortSide: 1080, label: '1080p FHD' },
  { shortSide: 2160, label: '4K UHD' },
];

export function ExportModal({ project, totalDuration, onClose }: ExportModalProps) {
  const [title, setTitle] = useState(project.name || 'Video Ekspor');
  const [shortSide, setShortSide] = useState<480 | 720 | 1080 | 2160>(1080);
  const [fps, setFps] = useState<24 | 30 | 60>(30);
  const [preset, setPreset] = useState<ExportSettings['preset']>('veryfast');
  const [crf, setCrf] = useState(20);
  const [outputPath, setOutputPath] = useState<string>('');
  const [jobId, setJobId] = useState<string | null>(null);
  const [progressEvent, setProgressEvent] = useState<ExportProgressEvent | null>(null);

  const dims = resolveCanvasDimensions(project.aspectRatio, shortSide);

  useEffect(() => {
    const api = window.capcutApi;
    if (!api) return;
    return api.onExportProgress((ev) => {
      setProgressEvent(ev);
      if (ev.status !== 'running') {
        setJobId(null);
      }
    });
  }, []);

  const handleChoosePath = async () => {
    const api = window.capcutApi;
    if (!api) return null;
    const picked = await api.chooseExportPath(title || project.name);
    if (picked) setOutputPath(picked);
    return picked;
  };

  const handleStartExport = async () => {
    const api = window.capcutApi;
    if (!api) return;

    const targetPath = outputPath || (await handleChoosePath());
    if (!targetPath) return;

    setProgressEvent({
      jobId: 'pending',
      status: 'running',
      progress: 1,
      outTimeSec: 0,
    });

    const settings: ExportSettings = {
      title,
      outputPath: targetPath,
      width: dims.width,
      height: dims.height,
      fps,
      crf,
      preset,
    };

    const res = await api.startExport(project, settings);
    setJobId(res.jobId);
  };

  const isRunning = progressEvent?.status === 'running';
  const isDone = progressEvent?.status === 'done';
  const isError = progressEvent?.status === 'error';

  return (
    <div className="cc-modal-backdrop">
      <div className="cc-modal">
        <div className="cc-modal-header">
          <span style={{ fontWeight: 700, fontSize: 14 }}>Ekspor Video</span>
          <button
            type="button"
            className="cc-win-btn"
            onClick={onClose}
            disabled={isRunning}
            title="Tutup"
          >
            <X size={15} />
          </button>
        </div>

        <div className="cc-modal-body">
          <div className="cc-export-summary">
            <div>
              <div style={{ fontWeight: 600, fontSize: 13 }}>{title || project.name}</div>
              <div style={{ color: '#9ca3af', fontSize: 11, marginTop: 2 }}>
                {dims.width} x {dims.height} · {fps} FPS · Durasi {formatDurationShort(totalDuration)}
              </div>
            </div>
            <span className="cc-clip-badge" style={{ padding: '3px 8px', fontSize: 11 }}>
              MP4 (H.264)
            </span>
          </div>

          <label className="cc-form-field">
            <span>Judul File</span>
            <input
              type="text"
              className="cc-text-input"
              value={title}
              disabled={isRunning}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>

          <div className="cc-form-field">
            <span>Ekspor ke</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                type="text"
                className="cc-text-input"
                readOnly
                value={outputPath || 'Pilih lokasi saat menekan tombol Ekspor'}
              />
              <button
                type="button"
                className="cc-btn-secondary"
                disabled={isRunning || !window.capcutApi?.isElectron}
                onClick={() => void handleChoosePath()}
              >
                <FolderOpen size={13} /> Ubah
              </button>
            </div>
          </div>

          <div className="cc-form-grid">
            <label className="cc-form-field">
              <span>Resolusi</span>
              <select
                className="cc-select-input"
                value={shortSide}
                disabled={isRunning}
                onChange={(e) => setShortSide(Number(e.target.value) as 480 | 720 | 1080 | 2160)}
              >
                {RESOLUTIONS.map((r) => (
                  <option key={r.shortSide} value={r.shortSide}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="cc-form-field">
              <span>Frame Rate</span>
              <select
                className="cc-select-input"
                value={fps}
                disabled={isRunning}
                onChange={(e) => setFps(Number(e.target.value) as 24 | 30 | 60)}
              >
                <option value={24}>24 fps</option>
                <option value={30}>30 fps</option>
                <option value={60}>60 fps</option>
              </select>
            </label>

            <label className="cc-form-field">
              <span>Kecepatan Encode</span>
              <select
                className="cc-select-input"
                value={preset}
                disabled={isRunning}
                onChange={(e) => setPreset(e.target.value as ExportSettings['preset'])}
              >
                <option value="ultrafast">Cepat</option>
                <option value="veryfast">Direkomendasikan</option>
                <option value="medium">Kualitas Tinggi</option>
              </select>
            </label>

            <label className="cc-form-field">
              <span>Bitrate / CRF ({crf})</span>
              <select
                className="cc-select-input"
                value={crf}
                disabled={isRunning}
                onChange={(e) => setCrf(Number(e.target.value))}
              >
                <option value={18}>Tinggi (CRF 18)</option>
                <option value={20}>Seimbang (CRF 20)</option>
                <option value={24}>Hemat Ukuran (CRF 24)</option>
              </select>
            </label>
          </div>

          {progressEvent && (
            <div className="cc-export-progress-box">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                  {isRunning && <Loader2 size={14} className="cc-spin" color="#00cae0" />}
                  {isDone && <CheckCircle2 size={15} color="#22c55e" />}
                  {isError && <XCircle size={15} color="#ef4444" />}
                  <span>
                    {isRunning && `Merender video... ${progressEvent.progress}%`}
                    {isDone && 'Ekspor selesai!'}
                    {isError && 'Ekspor gagal'}
                    {progressEvent.status === 'cancelled' && 'Ekspor dibatalkan'}
                  </span>
                </div>
                {progressEvent.fileSizeBytes && (
                  <span style={{ fontSize: 11, color: '#9ca3af' }}>
                    {(progressEvent.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB
                  </span>
                )}
              </div>

              <div className="cc-progress-track">
                <div
                  className="cc-progress-fill"
                  style={{
                    width: `${progressEvent.progress}%`,
                    background: isDone ? '#22c55e' : isError ? '#ef4444' : '#00cae0',
                  }}
                />
              </div>

              {isError && progressEvent.message && (
                <p style={{ fontSize: 11, color: '#fca5a5', marginTop: 6 }}>{progressEvent.message}</p>
              )}
            </div>
          )}

          {!window.capcutApi?.isElectron && (
            <p style={{ fontSize: 11, color: '#fbbf24' }}>
              Ekspor MP4 lokal menggunakan FFmpeg berjalan pada mode aplikasi desktop Electron.
            </p>
          )}
        </div>

        <div className="cc-modal-footer">
          {isRunning && jobId ? (
            <button
              type="button"
              className="cc-btn-secondary"
              style={{ color: '#f87171', borderColor: '#7f1d1d' }}
              onClick={() => void window.capcutApi?.cancelExport(jobId)}
            >
              Batalkan Ekspor
            </button>
          ) : isDone && progressEvent?.outputPath ? (
            <>
              <button
                type="button"
                className="cc-btn-secondary"
                onClick={() => void window.capcutApi?.revealFileInFolder(progressEvent.outputPath!)}
              >
                <FolderOpen size={13} /> Buka Folder Hasil
              </button>
              <button type="button" className="cc-btn-export" onClick={onClose}>
                Selesai
              </button>
            </>
          ) : (
            <>
              <button type="button" className="cc-btn-secondary" onClick={onClose}>
                Batal
              </button>
              <button
                type="button"
                className="cc-btn-export"
                disabled={!window.capcutApi?.isElectron || totalDuration <= 0}
                onClick={() => void handleStartExport()}
              >
                Mulai Ekspor MP4
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
