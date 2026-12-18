import { BrowserWindow, ipcMain, app } from 'electron';
import { autoUpdater, UpdateInfo } from 'electron-updater';

let cachedUpdateInfo: UpdateInfo | null = null;

export function setupUpdater(getMainWindow: () => BrowserWindow | null): void {
  // Pre-update UX requirement: disable automatic downloads so users inspect release notes first
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  // Disable signature verification check for unsigned freeware GitHub releases
  (autoUpdater as any).verifyUpdateCodeSignature = false;

  autoUpdater.on('checking-for-update', () => {
    console.log('[Updater] Checking for updates...');
  });

  autoUpdater.on('update-available', (info: UpdateInfo) => {
    console.log(`[Updater] Update available: ${info.version}`);
    cachedUpdateInfo = info;
    const win = getMainWindow();
    win?.webContents.send('updater:available', {
      version: info.version,
      releaseNotes: info.releaseNotes,
      releaseDate: info.releaseDate,
    });
  });

  autoUpdater.on('update-not-available', () => {
    console.log('[Updater] App is up to date.');
  });

  autoUpdater.on('download-progress', (progressObj) => {
    const win = getMainWindow();
    win?.webContents.send('updater:progress', {
      percent: Math.round(progressObj.percent),
      bytesPerSecond: progressObj.bytesPerSecond,
      transferred: progressObj.transferred,
      total: progressObj.total,
    });
  });

  autoUpdater.on('update-downloaded', (info: UpdateInfo) => {
    console.log(`[Updater] Update downloaded: ${info.version}`);
    const win = getMainWindow();
    win?.webContents.send('updater:downloaded', {
      version: info.version,
      releaseNotes: info.releaseNotes,
      releaseDate: info.releaseDate,
    });
  });

  autoUpdater.on('error', (err) => {
    console.warn('[Updater] autoUpdater notice:', err?.message || err);
    const win = getMainWindow();
    win?.webContents.send('updater:error', err?.message || 'Update check failed');
  });

  // IPC Handlers
  ipcMain.handle('updater:check', async () => {
    if (!app.isPackaged) {
      console.log('[Updater] Skipping live update check in development mode');
      return { success: false, error: 'Development mode' };
    }
    try {
      const result = await autoUpdater.checkForUpdates();
      return { success: true, version: result?.updateInfo?.version };
    } catch (err: any) {
      console.warn('[Updater] Check error:', err?.message || err);
      return { success: false, error: err?.message || 'Check failed' };
    }
  });

  ipcMain.handle('updater:start-download', async () => {
    try {
      if (!app.isPackaged) {
        // In development, simulate download progress for UI verification
        const win = getMainWindow();
        let currentPercent = 0;
        const interval = setInterval(() => {
          currentPercent += 20;
          win?.webContents.send('updater:progress', {
            percent: currentPercent,
          });
          if (currentPercent >= 100) {
            clearInterval(interval);
            win?.webContents.send('updater:downloaded', {
              version: cachedUpdateInfo?.version || '1.1.0',
            });
          }
        }, 400);
        return { success: true };
      }

      await autoUpdater.downloadUpdate();
      return { success: true };
    } catch (err: any) {
      console.error('[Updater] Download error:', err);
      return { success: false, error: err?.message || 'Download failed' };
    }
  });

  ipcMain.on('updater:quit-and-install', () => {
    if (app.isPackaged) {
      autoUpdater.quitAndInstall();
    } else {
      console.log('[Updater] quitAndInstall called in dev mode');
      app.quit();
    }
  });
}
