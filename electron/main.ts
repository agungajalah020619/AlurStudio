import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { app, BrowserWindow, dialog, ipcMain, protocol, shell } from 'electron';
import {
  cancelFfmpegExport,
  isAllowedMediaFile,
  probeAndImportMedia,
  registerAllowedMediaFile,
  resolveBinaries,
  startFfmpegExport,
} from './ffmpegService';
import type { ExportSettings, ProjectFilePayload, ProjectState } from '../src/shared/types';

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'capcut-media',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      bypassCSP: true,
    },
  },
]);

let mainWindow: BrowserWindow | null = null;

function mimeTypeForPath(filePath: string): string {
  switch (path.extname(filePath).toLowerCase()) {
    case '.mp4':
    case '.m4v':
      return 'video/mp4';
    case '.webm':
      return 'video/webm';
    case '.mov':
      return 'video/quicktime';
    case '.mkv':
      return 'video/x-matroska';
    case '.mp3':
      return 'audio/mpeg';
    case '.wav':
      return 'audio/wav';
    case '.m4a':
    case '.aac':
      return 'audio/mp4';
    case '.ogg':
      return 'audio/ogg';
    case '.png':
      return 'image/png';
    case '.webp':
      return 'image/webp';
    case '.jpg':
    case '.jpeg':
    default:
      return 'image/jpeg';
  }
}

function registerMediaProtocol(): void {
  protocol.handle('capcut-media', async (request) => {
    try {
      const url = new URL(request.url);
      const rawPath = url.searchParams.get('path');
      if (!rawPath) {
        return new Response('Missing file path', { status: 400 });
      }
      const targetPath = path.resolve(rawPath);
      if (!isAllowedMediaFile(targetPath) || !fs.existsSync(targetPath)) {
        return new Response('Forbidden or not found', { status: 404 });
      }

      const stat = fs.statSync(targetPath);
      const totalSize = stat.size;
      const mimeType = mimeTypeForPath(targetPath);
      const rangeHeader = request.headers.get('range');

      if (rangeHeader) {
        const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
        if (match) {
          const start = Number(match[1]);
          const end = match[2] ? Math.min(totalSize - 1, Number(match[2])) : totalSize - 1;
          if (start >= totalSize || end < start) {
            return new Response(null, {
              status: 416,
              headers: { 'Content-Range': `bytes */${totalSize}` },
            });
          }
          const chunkSize = end - start + 1;
          const nodeStream = fs.createReadStream(targetPath, { start, end });
          const webStream = Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>;
          return new Response(webStream, {
            status: 206,
            headers: {
              'Content-Type': mimeType,
              'Content-Length': String(chunkSize),
              'Content-Range': `bytes ${start}-${end}/${totalSize}`,
              'Accept-Ranges': 'bytes',
            },
          });
        }
      }

      const nodeStream = fs.createReadStream(targetPath);
      const webStream = Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>;
      return new Response(webStream, {
        status: 200,
        headers: {
          'Content-Type': mimeType,
          'Content-Length': String(totalSize),
          'Accept-Ranges': 'bytes',
        },
      });
    } catch (error) {
      return new Response((error as Error).message, { status: 500 });
    }
  });
}

function createWindow(): void {
  const preloadPath = path.join(__dirname, 'preload.js');
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1120,
    minHeight: 700,
    frame: false,
    backgroundColor: '#111215',
    show: false,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('window:maximized-changed', true);
  });
  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('window:maximized-changed', false);
  });

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    void mainWindow.loadURL(devServerUrl);
  } else {
    const distHtml = path.resolve(__dirname, '../../dist/index.html');
    void mainWindow.loadFile(distHtml);
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle('window:minimize', () => mainWindow?.minimize());
  ipcMain.handle('window:maximize', () => {
    if (!mainWindow) return false;
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
    return mainWindow.isMaximized();
  });
  ipcMain.handle('window:close', () => mainWindow?.close());
  ipcMain.handle('window:isMaximized', () => Boolean(mainWindow?.isMaximized()));

  ipcMain.handle('system:checkFfmpeg', () => resolveBinaries());

  ipcMain.handle('media:openDialog', async () => {
    if (!mainWindow) return [];
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Pilih Video, Audio, atau Gambar',
      properties: ['openFile', 'multiSelections'],
      filters: [
        {
          name: 'Media Files',
          extensions: ['mp4', 'mov', 'mkv', 'webm', 'mp3', 'wav', 'm4a', 'aac', 'png', 'jpg', 'jpeg', 'webp'],
        },
      ],
    });
    if (res.canceled || res.filePaths.length === 0) return [];
    const results = [];
    for (const filePath of res.filePaths) {
      try {
        results.push(await probeAndImportMedia(filePath));
      } catch (err) {
        console.error('Failed to import', filePath, err);
      }
    }
    return results;
  });

  ipcMain.handle('media:importPaths', async (_event, filePaths: string[]) => {
    const results = [];
    for (const filePath of filePaths) {
      try {
        results.push(await probeAndImportMedia(filePath));
      } catch (err) {
        console.error('Failed to import', filePath, err);
      }
    }
    return results;
  });

  ipcMain.handle('export:choosePath', async (_event, defaultName: string) => {
    if (!mainWindow) return null;
    const safeName = (defaultName || 'capcut-export').replace(/[<>:"/\\|?*]/g, '_');
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Simpan Video Hasil Ekspor',
      defaultPath: path.join(app.getPath('videos'), `${safeName}.mp4`),
      filters: [{ name: 'MP4 Video', extensions: ['mp4'] }],
    });
    return res.canceled ? null : res.filePath || null;
  });

  ipcMain.handle('export:start', (_event, project: ProjectState, settings: ExportSettings) => {
    const jobId = startFfmpegExport(project, settings, (progressEvent) => {
      mainWindow?.webContents.send('export:progress', progressEvent);
    });
    return { jobId };
  });

  ipcMain.handle('export:cancel', (_event, jobId: string) => cancelFfmpegExport(jobId));

  ipcMain.handle('shell:revealFile', (_event, filePath: string) => {
    if (filePath && fs.existsSync(filePath)) {
      shell.showItemInFolder(filePath);
    }
  });

  ipcMain.handle('project:saveDialog', async (_event, project: ProjectState) => {
    if (!mainWindow) return { saved: false };
    const safeName = (project.name || 'proyek-capcut').replace(/[<>:"/\\|?*]/g, '_');
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Simpan Proyek CapCut Clone',
      defaultPath: path.join(app.getPath('documents'), `${safeName}.ccproj`),
      filters: [{ name: 'CapCut Clone Project', extensions: ['ccproj', 'json'] }],
    });
    if (res.canceled || !res.filePath) return { saved: false };
    const payload: ProjectFilePayload = {
      version: 1,
      savedAt: new Date().toISOString(),
      project,
    };
    fs.writeFileSync(res.filePath, JSON.stringify(payload, null, 2), 'utf8');
    return { saved: true, filePath: res.filePath };
  });

  ipcMain.handle('project:openDialog', async () => {
    if (!mainWindow) return { canceled: true };
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Buka Proyek CapCut Clone',
      properties: ['openFile'],
      filters: [{ name: 'CapCut Clone Project', extensions: ['ccproj', 'json'] }],
    });
    if (res.canceled || res.filePaths.length === 0) return { canceled: true };
    const filePath = res.filePaths[0];
    const raw = fs.readFileSync(filePath, 'utf8');
    const payload = JSON.parse(raw) as ProjectFilePayload;
    for (const asset of payload.project.mediaPool || []) {
      registerAllowedMediaFile(asset.path);
    }
    return { canceled: false, project: payload.project, filePath };
  });

  ipcMain.handle('subtitle:openDialog', async () => {
    if (!mainWindow) return { canceled: true };
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Impor File Subtitle (.srt)',
      properties: ['openFile'],
      filters: [{ name: 'Subtitle SRT', extensions: ['srt'] }],
    });
    if (res.canceled || res.filePaths.length === 0) return { canceled: true };
    const filePath = res.filePaths[0];
    const content = fs.readFileSync(filePath, 'utf8');
    return { canceled: false, fileName: path.basename(filePath), content };
  });
}

app.whenReady().then(() => {
  registerMediaProtocol();
  registerIpcHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
