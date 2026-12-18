import { app, BrowserWindow, ipcMain, dialog, clipboard, shell } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import {
  checkBinaries,
  ensureBinaries,
  initUserBinaries,
  scheduleBackgroundYtDlpUpdate,
  stopBackgroundYtDlpUpdate,
  BinaryProgress,
} from './binaries';
import { fetchMediaInfo } from './media';
import { setupUpdater } from './updater';
import {
  startDownload,
  cancelDownload,
  hasActiveDownloads,
  StartDownloadOptions,
  startPlaylistDownload,
  cancelPlaylistQueue,
  StartPlaylistDownloadOptions,
} from './downloader';

let mainWindow: BrowserWindow | null = null;

const isDev = process.env.NODE_ENV === 'development';

export interface AppConfig {
  downloadPath: string;
  hasCompletedOnboarding?: boolean;
  torix_v1_onboarding_completed?: boolean;
}

function getConfigFilePath(): string {
  const userDataDir = app.getPath('userData');
  return path.join(userDataDir, 'torix-config.json');
}

export function loadConfig(): AppConfig {
  const configPath = getConfigFilePath();
  const defaultConfig: AppConfig = {
    downloadPath: app.getPath('downloads'),
    hasCompletedOnboarding: false,
    torix_v1_onboarding_completed: false,
  };

  try {
    if (fs.existsSync(configPath)) {
      const data = fs.readFileSync(configPath, 'utf-8');
      const parsed = JSON.parse(data);
      const isCompleted = parsed.torix_v1_onboarding_completed === true;
      return {
        downloadPath: parsed.downloadPath || defaultConfig.downloadPath,
        hasCompletedOnboarding: isCompleted,
        torix_v1_onboarding_completed: isCompleted,
      };
    }
  } catch (err) {
    console.error('Failed to load config, using default:', err);
  }
  return defaultConfig;
}

export function saveConfig(updated: Partial<AppConfig>): AppConfig {
  const configPath = getConfigFilePath();
  const current = loadConfig();
  const isCompleted =
    typeof updated.torix_v1_onboarding_completed === 'boolean'
      ? updated.torix_v1_onboarding_completed
      : typeof updated.hasCompletedOnboarding === 'boolean'
      ? updated.hasCompletedOnboarding
      : current.torix_v1_onboarding_completed ?? false;

  const merged: AppConfig = {
    downloadPath: updated.downloadPath || current.downloadPath,
    hasCompletedOnboarding: isCompleted,
    torix_v1_onboarding_completed: isCompleted,
  };
  try {
    fs.writeFileSync(configPath, JSON.stringify(merged, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to save config:', err);
  }
  return merged;
}

function createWindow(): void {
  const candidateIcons = [
    path.join(__dirname, '../build/icon.ico'),
    path.join(process.resourcesPath, 'icon.ico'),
    path.join(__dirname, '../public/icon.svg'),
  ];
  const iconPath = candidateIcons.find((p) => fs.existsSync(p));

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 900,
    minWidth: 1120,
    minHeight: 800,
    center: true,
    backgroundColor: '#FAF7F2',
    frame: false,
    titleBarStyle: 'hidden',
    title: 'ToriX',
    icon: iconPath,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.js'),
      devTools: isDev,
    },
  });

  // Security: Prevent DevTools from opening in production builds
  if (!isDev) {
    mainWindow.webContents.on('devtools-opened', () => {
      mainWindow?.webContents.closeDevTools();
    });
  }

  const distHtml = path.join(__dirname, '../dist/index.html');

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173').catch(() => {
      if (fs.existsSync(distHtml)) {
        mainWindow?.loadFile(distHtml);
      }
    });
  } else {
    mainWindow.loadFile(distHtml);
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function setupIpcHandlers(): void {
  if (typeof ipcMain === 'undefined' || !ipcMain) {
    console.warn('ipcMain is undefined, skipping handler registration');
    return;
  }

  // Window Controls
  ipcMain.on('window:minimize', () => {
    mainWindow?.minimize();
  });

  ipcMain.on('window:maximize', () => {
    if (mainWindow?.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow?.maximize();
    }
  });

  ipcMain.on('window:close', () => {
    mainWindow?.close();
  });

  // Config IPC (Persistent Destination Folder)
  ipcMain.handle('config:get', async () => {
    return loadConfig();
  });

  ipcMain.handle('config:save', async (_event, partialConfig: Partial<AppConfig>) => {
    return saveConfig(partialConfig);
  });

  // Folder Dialog IPC
  ipcMain.handle('dialog:select-folder', async () => {
    if (!mainWindow) return null;
    const currentConfig = loadConfig();
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory', 'createDirectory'],
      title: 'Select ToriX Download Folder',
      defaultPath: currentConfig.downloadPath,
    });

    if (!result.canceled && result.filePaths.length > 0) {
      const selected = result.filePaths[0];
      saveConfig({ downloadPath: selected });
      return selected;
    }
    return null;
  });

  // Clipboard IPC
  ipcMain.handle('clipboard:read', async () => {
    return clipboard.readText();
  });

  // Shell Folder Opener & External Link Opener
  ipcMain.handle('shell:open-folder', async (_event, folderPath: string) => {
    if (folderPath && fs.existsSync(folderPath)) {
      await shell.openPath(folderPath);
    }
  });

  ipcMain.handle('shell:open-external', async (_event, url: string) => {
    if (url) {
      await shell.openExternal(url);
    }
  });

  // App Version IPC
  ipcMain.handle('app:get-version', () => {
    return app.getVersion();
  });

  // Binaries Management IPC
  ipcMain.handle('binaries:check', async () => {
    await initUserBinaries();
    return checkBinaries();
  });

  ipcMain.handle('binaries:ensure', async () => {
    const result = await ensureBinaries((progress: BinaryProgress) => {
      mainWindow?.webContents.send('binaries:progress', progress);
    });
    return result;
  });

  // Media Info IPC
  ipcMain.handle('media:fetch-info', async (_event, url: string) => {
    return fetchMediaInfo(url);
  });

  // Single Download IPC (With custom file name support)
  ipcMain.handle('download:start', async (_event, options: StartDownloadOptions) => {
    const currentConfig = loadConfig();
    const downloadId = startDownload(options, currentConfig, {
      onProgress: (payload) => {
        mainWindow?.webContents.send('download:progress', payload);
      },
      onComplete: (payload) => {
        mainWindow?.webContents.send('download:complete', payload);
      },
      onError: (payload) => {
        mainWindow?.webContents.send('download:error', payload);
      },
      onCancelled: (id) => {
        mainWindow?.webContents.send('download:cancelled', id);
      },
      onQualityFallback: (payload) => {
        mainWindow?.webContents.send('download:quality-fallback', payload);
      },
    });
    return { downloadId };
  });

  ipcMain.handle('download:cancel', async (_event, downloadId: string) => {
    const cancelled = cancelDownload(downloadId);
    if (cancelled) {
      mainWindow?.webContents.send('download:cancelled', downloadId);
    }
    return { success: cancelled };
  });

  // Playlist Queue Download IPC (Direct to destination folder)
  ipcMain.handle('playlist:start', async (_event, options: StartPlaylistDownloadOptions) => {
    const currentConfig = loadConfig();
    const queueId = startPlaylistDownload(options, currentConfig, {
      onProgress: (payload) => {
        mainWindow?.webContents.send('playlist:progress', payload);
      },
      onComplete: (payload) => {
        mainWindow?.webContents.send('playlist:complete', payload);
      },
      onError: (payload) => {
        mainWindow?.webContents.send('playlist:error', payload);
      },
      onCancelled: (id) => {
        mainWindow?.webContents.send('playlist:cancelled', id);
      },
      onQualityFallback: (payload) => {
        mainWindow?.webContents.send('download:quality-fallback', payload);
      },
    });
    return { queueId };
  });

  ipcMain.handle('playlist:cancel', async (_event, queueId: string) => {
    const cancelled = cancelPlaylistQueue(queueId);
    if (cancelled) {
      mainWindow?.webContents.send('playlist:cancelled', queueId);
    }
    return { success: cancelled };
  });
}

if (typeof app !== 'undefined' && app) {
  app.whenReady().then(async () => {
    await initUserBinaries();
    setupIpcHandlers();
    setupUpdater(() => mainWindow);
    createWindow();
    scheduleBackgroundYtDlpUpdate(hasActiveDownloads);

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });

  app.on('before-quit', () => {
    stopBackgroundYtDlpUpdate();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
