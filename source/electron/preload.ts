import { contextBridge, ipcRenderer } from 'electron';

export interface AppConfig {
  downloadPath: string;
  hasCompletedOnboarding?: boolean;
  torix_v1_onboarding_completed?: boolean;
}

export interface BinaryStatus {
  ready: boolean;
  ytDlpPath?: string;
  ffmpegPath?: string;
  error?: string;
}

export interface BinaryProgress {
  item: 'yt-dlp' | 'ffmpeg';
  percent: number;
  message: string;
}

export interface MediaResolution {
  label: string;
  sublabel: string;
  height: number;
  available?: boolean;
}

export type AudioQualityId =
  | 'best_320'
  | 'original'
  | 'mp3_256'
  | 'mp3_192'
  | 'mp3_128';

export interface QualityFallbackPayload {
  requestedResolution: number;
  requestedLabel: string;
  actualHeight: number;
  title: string;
  message: string;
}

export interface PlaylistItem {
  id: string;
  url: string;
  title: string;
  channel: string;
  duration: number;
  durationString: string;
  thumbnail: string;
  selected?: boolean;
}

export interface SubtitleTrack {
  code: string;
  name: string;
  isAuto: boolean;
}

export interface MediaInfo {
  id: string;
  url: string;
  title: string;
  channel: string;
  duration: number;
  durationString: string;
  thumbnail: string;
  resolutions: MediaResolution[];
  hasSubtitles: boolean;
  subtitles: string[];
  subtitleTracks?: SubtitleTrack[];
  isPlaylist: boolean;
  playlistCount?: number;
  playlistItems?: PlaylistItem[];
  bestAudioExt?: string;
  rawThumbnailExt?: string;
}

export interface FetchMediaResult {
  success: boolean;
  data?: MediaInfo;
  error?: string;
}

export type DownloadFormat = 'video' | 'audio' | 'thumbnail' | 'subtitles';
export type SubtitleFormat = 'srt' | 'txt';
export type ThumbnailFormat = 'raw' | 'jpg' | 'png';

export interface StartDownloadOptions {
  url: string;
  format: DownloadFormat;
  resolution?: number;
  audioQuality?: AudioQualityId;
  subtitleFormat?: SubtitleFormat;
  subtitleLang?: string;
  thumbnailFormat?: ThumbnailFormat;
  subfolder?: string;
  title?: string;
  customFileName?: string;
  startTime?: string;
  endTime?: string;
  isSegment?: boolean;
}

export interface DownloadProgressPayload {
  downloadId: string;
  percent: number;
  speed: string;
  eta: string;
  status: string;
  downloadedSize?: string;
}

export interface DownloadCompletePayload {
  downloadId: string;
  filePath: string;
  folderPath: string;
  title: string;
  format: DownloadFormat;
}

export interface DownloadErrorPayload {
  downloadId: string;
  error: string;
}

// Playlist Queue & Bulk Naming types
export interface PlaylistDownloadItem {
  id: string;
  url: string;
  title: string;
  index: number;
}

export interface PlaylistNamingConfig {
  prefix?: string;
  autoNumber?: boolean;
  baseNameMode: 'original' | 'custom';
  customBaseName?: string;
  suffix?: string;
}

export interface PlaylistFolderConfig {
  mode: 'auto' | 'custom';
  customFolderName?: string;
}

export interface StartPlaylistDownloadOptions {
  playlistTitle: string;
  items: PlaylistDownloadItem[];
  format: 'video' | 'audio' | 'subtitles' | 'thumbnail';
  resolution?: number;
  audioQuality?: AudioQualityId;
  subtitleFormat?: SubtitleFormat;
  subtitleLang?: string;
  thumbnailFormat?: ThumbnailFormat;
  namingConfig?: PlaylistNamingConfig;
  folderConfig?: PlaylistFolderConfig;
  subfolderName?: string;
  includeExtraFiles?: {
    video?: boolean;
    audio?: boolean;
    subtitles?: boolean;
    thumbnail?: boolean;
  };
}

export interface PlaylistQueueProgressPayload {
  queueId: string;
  playlistTitle: string;
  totalItems: number;
  completedItems: number;
  currentItemIndex: number;
  currentTitle: string;
  itemPercent: number;
  overallPercent: number;
  speed: string;
  eta: string;
  status: string;
}

export interface PlaylistQueueCompletePayload {
  queueId: string;
  playlistTitle: string;
  folderPath: string;
  totalItems: number;
  completedItems: number;
  failedItems: number;
  hasFallback?: boolean;
}

export interface UpdateInfoPayload {
  version: string;
  releaseNotes?: string | Array<{ note: string }>;
  releaseDate?: string;
}

export interface UpdateProgressPayload {
  percent: number;
  bytesPerSecond?: number;
  transferred?: number;
  total?: number;
}

export interface ElectronAPI {
  selectFolder: () => Promise<string | null>;
  getConfig: () => Promise<AppConfig>;
  saveConfig: (config: Partial<AppConfig>) => Promise<AppConfig>;
  readClipboard: () => Promise<string>;
  minimizeWindow: () => void;
  maximizeWindow: () => void;
  closeWindow: () => void;
  openFolder: (path: string) => Promise<void>;
  checkBinaries: () => Promise<BinaryStatus>;
  ensureBinaries: () => Promise<BinaryStatus>;
  onBinaryProgress: (callback: (progress: BinaryProgress) => void) => () => void;
  fetchMediaInfo: (url: string) => Promise<FetchMediaResult>;
  startDownload: (options: StartDownloadOptions) => Promise<{ downloadId: string }>;
  cancelDownload: (downloadId: string) => Promise<{ success: boolean }>;
  onDownloadProgress: (callback: (payload: DownloadProgressPayload) => void) => () => void;
  onDownloadComplete: (callback: (payload: DownloadCompletePayload) => void) => () => void;
  onDownloadError: (callback: (payload: DownloadErrorPayload) => void) => () => void;
  onDownloadCancelled: (callback: (downloadId: string) => void) => () => void;
  onQualityFallback: (callback: (payload: QualityFallbackPayload) => void) => () => void;
  startPlaylistDownload: (options: StartPlaylistDownloadOptions) => Promise<{ queueId: string }>;
  cancelPlaylistDownload: (queueId: string) => Promise<{ success: boolean }>;
  onPlaylistProgress: (callback: (payload: PlaylistQueueProgressPayload) => void) => () => void;
  onPlaylistComplete: (callback: (payload: PlaylistQueueCompletePayload) => void) => () => void;
  onPlaylistError: (callback: (payload: { queueId: string; error: string }) => void) => () => void;
  onPlaylistCancelled: (callback: (queueId: string) => void) => () => void;
  checkForUpdates: () => Promise<{ success: boolean; version?: string; error?: string }>;
  downloadUpdate: () => Promise<{ success: boolean; error?: string }>;
  startUpdateDownload: () => Promise<{ success: boolean; error?: string }>;
  quitAndInstall: () => void;
  quitAndInstallUpdate: () => void;
  getAppVersion: () => Promise<string>;
  openExternal: (url: string) => Promise<void>;
  onUpdateAvailable: (callback: (info: UpdateInfoPayload) => void) => () => void;
  onUpdateProgress: (callback: (progress: UpdateProgressPayload) => void) => () => void;
  onUpdateDownloaded: (callback: (info: UpdateInfoPayload) => void) => () => void;
  onUpdateError: (callback: (error: string) => void) => () => void;
  isElectron: boolean;
}

const api: ElectronAPI = {
  selectFolder: () => ipcRenderer.invoke('dialog:select-folder'),
  getConfig: () => ipcRenderer.invoke('config:get'),
  saveConfig: (config: Partial<AppConfig>) => ipcRenderer.invoke('config:save', config),
  readClipboard: () => ipcRenderer.invoke('clipboard:read'),
  minimizeWindow: () => ipcRenderer.send('window:minimize'),
  maximizeWindow: () => ipcRenderer.send('window:maximize'),
  closeWindow: () => ipcRenderer.send('window:close'),
  openFolder: (path: string) => ipcRenderer.invoke('shell:open-folder', path),
  checkBinaries: () => ipcRenderer.invoke('binaries:check'),
  ensureBinaries: () => ipcRenderer.invoke('binaries:ensure'),
  onBinaryProgress: (callback) => {
    const handler = (_event: any, progress: BinaryProgress) => callback(progress);
    ipcRenderer.on('binaries:progress', handler);
    return () => {
      ipcRenderer.removeListener('binaries:progress', handler);
    };
  },
  fetchMediaInfo: (url: string) => ipcRenderer.invoke('media:fetch-info', url),
  startDownload: (options: StartDownloadOptions) =>
    ipcRenderer.invoke('download:start', options),
  cancelDownload: (downloadId: string) =>
    ipcRenderer.invoke('download:cancel', downloadId),
  onDownloadProgress: (callback) => {
    const handler = (_event: any, payload: DownloadProgressPayload) => callback(payload);
    ipcRenderer.on('download:progress', handler);
    return () => {
      ipcRenderer.removeListener('download:progress', handler);
    };
  },
  onDownloadComplete: (callback) => {
    const handler = (_event: any, payload: DownloadCompletePayload) => callback(payload);
    ipcRenderer.on('download:complete', handler);
    return () => {
      ipcRenderer.removeListener('download:complete', handler);
    };
  },
  onDownloadError: (callback) => {
    const handler = (_event: any, payload: DownloadErrorPayload) => callback(payload);
    ipcRenderer.on('download:error', handler);
    return () => {
      ipcRenderer.removeListener('download:error', handler);
    };
  },
  onDownloadCancelled: (callback) => {
    const handler = (_event: any, id: string) => callback(id);
    ipcRenderer.on('download:cancelled', handler);
    return () => {
      ipcRenderer.removeListener('download:cancelled', handler);
    };
  },
  onQualityFallback: (callback) => {
    const handler = (_event: any, payload: QualityFallbackPayload) => callback(payload);
    ipcRenderer.on('download:quality-fallback', handler);
    return () => {
      ipcRenderer.removeListener('download:quality-fallback', handler);
    };
  },
  startPlaylistDownload: (options: StartPlaylistDownloadOptions) =>
    ipcRenderer.invoke('playlist:start', options),
  cancelPlaylistDownload: (queueId: string) =>
    ipcRenderer.invoke('playlist:cancel', queueId),
  onPlaylistProgress: (callback) => {
    const handler = (_event: any, payload: PlaylistQueueProgressPayload) => callback(payload);
    ipcRenderer.on('playlist:progress', handler);
    return () => {
      ipcRenderer.removeListener('playlist:progress', handler);
    };
  },
  onPlaylistComplete: (callback) => {
    const handler = (_event: any, payload: PlaylistQueueCompletePayload) => callback(payload);
    ipcRenderer.on('playlist:complete', handler);
    return () => {
      ipcRenderer.removeListener('playlist:complete', handler);
    };
  },
  onPlaylistError: (callback: (payload: { queueId: string; error: string }) => void) => {
    const handler = (_event: any, payload: { queueId: string; error: string }) => callback(payload);
    ipcRenderer.on('playlist:error', handler);
    return () => {
      ipcRenderer.removeListener('playlist:error', handler);
    };
  },
  onPlaylistCancelled: (callback) => {
    const handler = (_event: any, id: string) => callback(id);
    ipcRenderer.on('playlist:cancelled', handler);
    return () => {
      ipcRenderer.removeListener('playlist:cancelled', handler);
    };
  },
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  downloadUpdate: () => ipcRenderer.invoke('updater:start-download'),
  startUpdateDownload: () => ipcRenderer.invoke('updater:start-download'),
  quitAndInstall: () => ipcRenderer.send('updater:quit-and-install'),
  quitAndInstallUpdate: () => ipcRenderer.send('updater:quit-and-install'),
  getAppVersion: () => ipcRenderer.invoke('app:get-version'),
  openExternal: (url: string) => ipcRenderer.invoke('shell:open-external', url),
  onUpdateAvailable: (callback) => {
    const handler = (_event: any, info: UpdateInfoPayload) => callback(info);
    ipcRenderer.on('updater:available', handler);
    return () => {
      ipcRenderer.removeListener('updater:available', handler);
    };
  },
  onUpdateProgress: (callback) => {
    const handler = (_event: any, progress: UpdateProgressPayload) => callback(progress);
    ipcRenderer.on('updater:progress', handler);
    return () => {
      ipcRenderer.removeListener('updater:progress', handler);
    };
  },
  onUpdateDownloaded: (callback) => {
    const handler = (_event: any, info: UpdateInfoPayload) => callback(info);
    ipcRenderer.on('updater:downloaded', handler);
    return () => {
      ipcRenderer.removeListener('updater:downloaded', handler);
    };
  },
  onUpdateError: (callback) => {
    const handler = (_event: any, error: string) => callback(error);
    ipcRenderer.on('updater:error', handler);
    return () => {
      ipcRenderer.removeListener('updater:error', handler);
    };
  },
  isElectron: true,
};

if (typeof contextBridge !== 'undefined' && contextBridge?.exposeInMainWorld) {
  contextBridge.exposeInMainWorld('electronAPI', api);
} else if (typeof window !== 'undefined') {
  (window as unknown as { electronAPI: ElectronAPI }).electronAPI = api;
}
