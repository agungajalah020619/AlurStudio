import { contextBridge, ipcRenderer, webUtils } from 'electron';
import type { DesktopApi, ExportProgressEvent, ExportSettings, ProjectState } from '../src/shared/types';

const api: DesktopApi = {
  platform: process.platform,
  isElectron: true,
  minimizeWindow: () => ipcRenderer.invoke('window:minimize'),
  maximizeWindow: () => ipcRenderer.invoke('window:maximize'),
  closeWindow: () => ipcRenderer.invoke('window:close'),
  isWindowMaximized: () => ipcRenderer.invoke('window:isMaximized'),
  onMaximizeChange: (cb) => {
    const listener = (_event: Electron.IpcRendererEvent, maximized: boolean) => cb(maximized);
    ipcRenderer.on('window:maximized-changed', listener);
    return () => ipcRenderer.removeListener('window:maximized-changed', listener);
  },
  openMediaDialog: () => ipcRenderer.invoke('media:openDialog'),
  importMediaPaths: (filePaths: string[]) => ipcRenderer.invoke('media:importPaths', filePaths),
  getDroppedFilePath: (file: File) => {
    try {
      return webUtils.getPathForFile(file);
    } catch {
      return '';
    }
  },
  chooseExportPath: (defaultName: string) => ipcRenderer.invoke('export:choosePath', defaultName),
  startExport: (project: ProjectState, settings: ExportSettings) =>
    ipcRenderer.invoke('export:start', project, settings),
  cancelExport: (jobId: string) => ipcRenderer.invoke('export:cancel', jobId),
  onExportProgress: (cb: (event: ExportProgressEvent) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: ExportProgressEvent) => cb(payload);
    ipcRenderer.on('export:progress', listener);
    return () => ipcRenderer.removeListener('export:progress', listener);
  },
  revealFileInFolder: (filePath: string) => ipcRenderer.invoke('shell:revealFile', filePath),
  saveProjectDialog: (project: ProjectState) => ipcRenderer.invoke('project:saveDialog', project),
  openProjectDialog: () => ipcRenderer.invoke('project:openDialog'),
  openSrtDialog: () => ipcRenderer.invoke('subtitle:openDialog'),
  checkFfmpegAvailable: () => ipcRenderer.invoke('system:checkFfmpeg'),
};

contextBridge.exposeInMainWorld('capcutApi', api);
