export interface AppConfig {
  downloadPath: string;
  hasCompletedOnboarding?: boolean;
  torix_v1_onboarding_completed?: boolean;
}

export type ToastType = 'success' | 'error' | 'info';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastMessage {
  id: string;
  type: ToastType;
  message: string;
  duration?: number;
  action?: ToastAction;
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

export const STANDARD_RESOLUTIONS: MediaResolution[] = [
  { label: 'Best', sublabel: 'Highest', height: 0, available: true },
  { label: '8K', sublabel: '4320p', height: 4320 },
  { label: '4K', sublabel: '2160p', height: 2160 },
  { label: '2K', sublabel: '1440p', height: 1440 },
  { label: '1080p', sublabel: 'Full HD', height: 1080 },
  { label: '720p', sublabel: 'HD', height: 720 },
  { label: '480p', sublabel: 'SD', height: 480 },
  { label: '360p', sublabel: 'Data Saver', height: 360 },
];

export type AudioQualityId =
  | 'best_320'
  | 'original'
  | 'mp3_256'
  | 'mp3_192'
  | 'mp3_128';

export interface AudioQualityOption {
  id: AudioQualityId;
  label: string;
  sublabel: string;
  format: 'mp3' | 'original';
  quality?: string;
}

export const AUDIO_QUALITY_OPTIONS: AudioQualityOption[] = [
  { id: 'best_320', label: '320kbps MP3', sublabel: 'Studio Audio', format: 'mp3', quality: '0' },
  { id: 'mp3_192', label: '192kbps MP3', sublabel: 'Balanced', format: 'mp3', quality: '192K' },
  { id: 'mp3_128', label: '128kbps MP3', sublabel: 'Compact', format: 'mp3', quality: '128K' },
  { id: 'original', label: 'Original Source', sublabel: 'Raw Audio', format: 'original' },
  { id: 'mp3_256', label: '256kbps MP3', sublabel: 'High Quality', format: 'mp3', quality: '256K' },
];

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
  isSegment?: boolean;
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
  releaseNotes?: string | Array<{ note?: string }>;
  releaseDate?: string;
}

export interface UpdateProgressPayload {
  percent: number;
  bytesPerSecond?: number;
  transferred?: number;
  total?: number;
}

export interface ActiveDownloadState {
  downloadId: string;
  title: string;
  format: DownloadFormat;
  resolutionLabel?: string;
  percent: number;
  speed: string;
  eta: string;
  status: string;
  downloadedSize?: string;
  isQueue?: boolean;
  totalItems?: number;
  currentItemIndex?: number;
  playlistTitle?: string;
  isSegment?: boolean;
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
  // Auto-Updater & External Shell Utilities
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

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
