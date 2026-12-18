import React, { useState, useEffect, useRef } from 'react';
import { TopBar, UpdateState } from './components/TopBar';
import { WhatsNewModal } from './components/WhatsNewModal';
import { HeroInput } from './components/HeroInput';
import { BinaryInitCard } from './components/BinaryInitCard';
import { MediaSkeleton } from './components/MediaSkeleton';
import { MediaPreviewCard, ActionTrigger } from './components/MediaPreviewCard';
import { PlaylistView } from './components/PlaylistView';
import { ProgressPill } from './components/ProgressPill';
import { Toast } from './components/Toast';
import { TorixLogo, TorixWordmark } from './components/BrandIcons';
import {
  AppConfig,
  ToastMessage,
  ToastType,
  ToastAction,
  BinaryProgress,
  MediaInfo,
  PlaylistItem,
  ActiveDownloadState,
  PlaylistNamingConfig,
  PlaylistFolderConfig,
  AudioQualityId,
  SubtitleFormat,
  ThumbnailFormat,
} from './types';
import {
  ArrowRight,
  Zap,
  Video,
  ListMusic,
  Music,
  FileText,
  Image,
  Tag,
  Info,
  Rocket,
} from 'lucide-react';

const ONBOARDING_FEATURES = [
  {
    title: 'Best Quality Video',
    description: 'Automatically grabs each video in its highest available quality up to 4K, 2K, or 1080p.',
    icon: Video,
    iconBg: 'bg-[#E5ECE7]',
    iconColor: 'text-forest',
  },
  {
    title: 'High-Speed Engine',
    description: 'Multi-threaded downloads powered by built-in yt-dlp and ffmpeg at maximum speed.',
    icon: Zap,
    iconBg: 'bg-[#FBEBE7]',
    iconColor: 'text-terracotta',
  },
  {
    title: 'Smart Playlist Queue',
    description: 'Downloads entire playlists sequentially into auto-named or custom subfolders.',
    icon: ListMusic,
    iconBg: 'bg-[#EDE5D8]',
    iconColor: 'text-espresso',
  },
  {
    title: 'High-Quality MP3',
    description: 'Extracts crisp 320kbps MP3 songs with embedded album cover artwork.',
    icon: Music,
    iconBg: 'bg-[#FDF0E2]',
    iconColor: 'text-[#D96B27]',
  },
  {
    title: 'Subtitles & Script',
    description: 'Saves video subtitles (.srt) or clean, timestamp-free text scripts (.txt) in one click.',
    icon: FileText,
    iconBg: 'bg-[#E3EFF7]',
    iconColor: 'text-[#2D6A8E]',
  },
  {
    title: 'HD Thumbnail Saver',
    description: 'Instantly downloads original high-resolution video cover thumbnails as JPG.',
    icon: Image,
    iconBg: 'bg-[#F3EBF7]',
    iconColor: 'text-[#7A3E9D]',
  },
  {
    title: 'Custom File Naming',
    description: 'Rename single files inline or customize playlist prefix, numbering, and suffix rules.',
    icon: Tag,
    iconBg: 'bg-[#FEF6E4]',
    iconColor: 'text-[#B8741A]',
  },
  {
    title: 'More Coming Soon',
    description: 'Actively crafting new tools, batch utilities, and smart media features for upcoming updates.',
    icon: Rocket,
    iconBg: 'bg-[#FBEBE7]',
    iconColor: 'text-[#D96B43]',
    isUpcoming: true,
  },
];

const ONBOARDING_STORAGE_KEY = 'torix_v1_onboarding_completed';

export const App: React.FC = () => {
  const [config, setConfig] = useState<AppConfig>(() => {
    let initialOnboarding = false;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        initialOnboarding = localStorage.getItem(ONBOARDING_STORAGE_KEY) === 'true';
      }
    } catch {}
    return {
      downloadPath: 'Downloads',
      hasCompletedOnboarding: initialOnboarding,
      torix_v1_onboarding_completed: initialOnboarding,
    };
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Binary management state
  const [isCheckingBinaries, setIsCheckingBinaries] = useState(true);
  const [binariesReady, setBinariesReady] = useState(false);
  const [binaryProgress, setBinaryProgress] = useState<BinaryProgress | null>(null);
  const [binaryError, setBinaryError] = useState<string | null>(null);

  // Active media preview state (null = idle workspace)
  const [mediaInfo, setMediaInfo] = useState<MediaInfo | null>(null);

  // Active single download or playlist queue state
  const [activeDownload, setActiveDownload] = useState<ActiveDownloadState | null>(null);

  // Auto-updater state & "What's New" release notes modal
  const [updateState, setUpdateState] = useState<UpdateState>({ status: 'idle' });
  const [isWhatsNewOpen, setIsWhatsNewOpen] = useState(false);
  const [appVersion, setAppVersion] = useState('1.0.2');

  // Fallback toast deduplication/throttle tracker
  const lastFallbackToastTime = useRef<number>(0);

  // Active fetching URL tracker to prevent duplicate concurrent requests
  const activeFetchingUrlRef = useRef<string>('');

  // Toast System Helper (Auto-dismisses all toasts after 5000ms / 5s)
  const addToast = (
    message: string,
    type: ToastType = 'info',
    duration = 5000,
    action?: ToastAction
  ) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, type, message, duration, action }]);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Load configuration on mount - strictly manual dismissal, never auto-complete
  useEffect(() => {
    if (window.electronAPI?.getConfig) {
      window.electronAPI.getConfig().then((loaded) => {
        if (loaded) {
          const completed =
            loaded.torix_v1_onboarding_completed === true ||
            (typeof window !== 'undefined' &&
              window.localStorage &&
              localStorage.getItem(ONBOARDING_STORAGE_KEY) === 'true');
          setConfig((prev) => ({
            ...prev,
            ...loaded,
            hasCompletedOnboarding: completed,
            torix_v1_onboarding_completed: completed,
          }));
        }
      });
    }
    if (window.electronAPI?.getAppVersion) {
      window.electronAPI.getAppVersion().then((ver) => {
        if (ver) setAppVersion(ver);
      });
    }
  }, []);

  // Initialize and check binary engine
  const startBinarySetup = async () => {
    if (!window.electronAPI) {
      setBinariesReady(true);
      setIsCheckingBinaries(false);
      return;
    }

    try {
      setBinaryError(null);
      setIsCheckingBinaries(true);

      const status = await window.electronAPI.checkBinaries();
      if (status.ready) {
        setBinariesReady(true);
        setIsCheckingBinaries(false);
        return;
      }

      setBinariesReady(false);
      setIsCheckingBinaries(false);

      const cleanupListener = window.electronAPI.onBinaryProgress((prog) => {
        setBinaryProgress(prog);
      });

      const ensured = await window.electronAPI.ensureBinaries();
      cleanupListener();

      if (ensured.ready) {
        setBinariesReady(true);
        addToast('ToriX media engines ready!', 'success');
      } else {
        setBinaryError(ensured.error || 'Failed to download binary media engines.');
      }
    } catch (err: any) {
      setBinaryError(err?.message || 'Network error while initializing binaries');
      setIsCheckingBinaries(false);
    }
  };

  useEffect(() => {
    startBinarySetup();
  }, []);

  // Multi-File Bundle queue tracker for sequential execution
  const bundleQueueRef = useRef<{
    actions: ActionTrigger[];
    currentIndex: number;
    subfolder?: string;
    completedCount: number;
    mediaUrl: string;
    mediaTitle: string;
  } | null>(null);

  const runBundleItem = async (index: number) => {
    if (!bundleQueueRef.current) return;
    const currentAction = bundleQueueRef.current.actions[index];
    if (!currentAction) return;

    const resolution = currentAction.resolution?.height;
    const resolutionLabel =
      currentAction.type === 'video'
        ? currentAction.resolution?.label
        : currentAction.type === 'audio'
        ? currentAction.audioQuality?.label
        : undefined;
    const fileNameToSave = currentAction.customFileName || bundleQueueRef.current.mediaTitle;

    try {
      const { downloadId } = await window.electronAPI!.startDownload({
        url: bundleQueueRef.current.mediaUrl,
        format: currentAction.type,
        resolution,
        audioQuality: currentAction.audioQuality?.id,
        subtitleFormat: currentAction.subtitleFormat,
        subtitleLang: currentAction.subtitleLang,
        thumbnailFormat: currentAction.thumbnailFormat,
        subfolder: currentAction.subfolder,
        title: bundleQueueRef.current.mediaTitle,
        customFileName: currentAction.customFileName,
        startTime: currentAction.startTime,
        endTime: currentAction.endTime,
        isSegment: currentAction.isSegment,
      });

      const totalInBundle = bundleQueueRef.current.actions.length;
      setActiveDownload({
        downloadId,
        title: `${fileNameToSave} (Bundle • ${totalInBundle} Files)`,
        format: currentAction.type,
        resolutionLabel,
        percent: Math.round((index / totalInBundle) * 100),
        speed: 'Starting...',
        eta: 'Calculating...',
        status: `[${index + 1}/${totalInBundle}] Downloading ${currentAction.type}...`,
        isSegment: currentAction.isSegment,
      });
    } catch (err: any) {
      addToast(`Failed to start ${currentAction.type}: ${err?.message}`, 'error', 5000);
      if (bundleQueueRef.current && index + 1 < bundleQueueRef.current.actions.length) {
        bundleQueueRef.current.currentIndex = index + 1;
        runBundleItem(index + 1);
      } else {
        bundleQueueRef.current = null;
        setActiveDownload(null);
      }
    }
  };

  // Listen to active single download & playlist queue events from Electron
  useEffect(() => {
    if (!window.electronAPI) return;

    // Single download listeners
    const unregProgress = window.electronAPI.onDownloadProgress((payload) => {
      setActiveDownload((prev) => {
        if (!prev || prev.downloadId !== payload.downloadId) return prev;
        const isSegment = payload.isSegment !== undefined ? payload.isSegment : prev.isSegment;

        if (bundleQueueRef.current) {
          const bundle = bundleQueueRef.current;
          const totalInBundle = bundle.actions.length;
          const currentIdx = bundle.currentIndex;
          const overallPercent = Math.min(
            100,
            Math.round(((currentIdx + payload.percent / 100) / totalInBundle) * 100)
          );
          return {
            ...prev,
            percent: overallPercent,
            speed: isSegment ? '' : payload.speed,
            eta: payload.eta,
            status: `[${currentIdx + 1}/${totalInBundle}] ${payload.status || 'Downloading...'}`,
            downloadedSize: payload.downloadedSize,
            isSegment,
          };
        }

        return {
          ...prev,
          percent: payload.percent,
          speed: isSegment ? '' : payload.speed,
          eta: payload.eta,
          status: payload.status,
          downloadedSize: payload.downloadedSize,
          isSegment,
        };
      });
    });

    const unregComplete = window.electronAPI.onDownloadComplete((payload) => {
      if (bundleQueueRef.current) {
        const bundle = bundleQueueRef.current;
        bundle.completedCount++;
        const nextIndex = bundle.currentIndex + 1;

        if (nextIndex < bundle.actions.length) {
          bundle.currentIndex = nextIndex;
          runBundleItem(nextIndex);
          return;
        } else {
          const finishedFolder = payload.folderPath;
          const totalSaved = bundle.completedCount;
          bundleQueueRef.current = null;
          setActiveDownload(null);

          addToast(
            `Bundle downloaded successfully! (${totalSaved} files saved)`,
            'success',
            6000,
            {
              label: 'Open Folder',
              onClick: () => {
                if (window.electronAPI?.openFolder) {
                  window.electronAPI.openFolder(finishedFolder);
                }
              },
            }
          );
          return;
        }
      }

      setActiveDownload((prev) => (prev?.downloadId === payload.downloadId ? null : prev));
      addToast(`${payload.title} downloaded successfully!`, 'success', 5000, {
        label: 'Open Folder',
        onClick: () => {
          if (window.electronAPI?.openFolder) {
            window.electronAPI.openFolder(payload.folderPath);
          }
        },
      });
    });

    const unregError = window.electronAPI.onDownloadError((payload) => {
      if (bundleQueueRef.current) {
        const bundle = bundleQueueRef.current;
        addToast(`Bundle item failed: ${payload.error}`, 'error', 5000);
        const nextIndex = bundle.currentIndex + 1;
        if (nextIndex < bundle.actions.length) {
          bundle.currentIndex = nextIndex;
          runBundleItem(nextIndex);
          return;
        } else {
          bundleQueueRef.current = null;
          setActiveDownload(null);
          return;
        }
      }

      setActiveDownload((prev) => (prev?.downloadId === payload.downloadId ? null : prev));
      addToast(`Download failed: ${payload.error}`, 'error', 5000);
    });

    // Playlist Queue Listeners
    const unregQueueProgress = window.electronAPI.onPlaylistProgress((payload) => {
      setActiveDownload((prev) => {
        if (!prev || prev.downloadId !== payload.queueId) return prev;
        return {
          ...prev,
          percent: payload.overallPercent,
          speed: payload.speed,
          eta: payload.eta,
          status: payload.status || `(${payload.currentItemIndex}/${payload.totalItems}) ${payload.currentTitle}`,
          currentItemIndex: payload.currentItemIndex,
          isQueue: true,
        };
      });
    });

    const unregQueueComplete = window.electronAPI.onPlaylistComplete((payload) => {
      setActiveDownload((prev) => (prev?.downloadId === payload.queueId ? null : prev));
      const msg = payload.failedItems > 0
        ? `Playlist complete: ${payload.completedItems} succeeded, ${payload.failedItems} failed.`
        : `All ${payload.completedItems} playlist items downloaded successfully!`;

      addToast(msg, 'success', 5000, {
        label: 'Open Folder',
        onClick: () => {
          if (window.electronAPI?.openFolder) {
            window.electronAPI.openFolder(payload.folderPath);
          }
        },
      });

      if (payload.hasFallback) {
        addToast(
          'Playlist complete. Some videos downloaded at highest available quality.',
          'info',
          5000
        );
      }
    });

    const unregQueueError = window.electronAPI.onPlaylistError((payload) => {
      setActiveDownload((prev) => (prev?.downloadId === payload.queueId ? null : prev));
      addToast(`Playlist queue error: ${payload.error}`, 'error', 5000);
    });

    const unregQualityFallback = window.electronAPI.onQualityFallback((payload) => {
      const now = Date.now();
      if (now - lastFallbackToastTime.current > 6000) {
        lastFallbackToastTime.current = now;
        addToast(
          payload.message || 'This resolution is not available. Downloading the best available resolution.',
          'info',
          5000
        );
      }
    });

    const unregCancelled = window.electronAPI.onDownloadCancelled(() => {
      bundleQueueRef.current = null;
      setActiveDownload(null);
    });

    const unregPlaylistCancelled = window.electronAPI.onPlaylistCancelled?.(() => {
      bundleQueueRef.current = null;
      setActiveDownload(null);
    });

    // Auto-Updater Event Listeners
    const unregUpdateAvailable = window.electronAPI?.onUpdateAvailable?.((info) => {
      setUpdateState({
        status: 'available',
        version: info.version,
        releaseNotes: info.releaseNotes,
      });
    });

    const unregUpdateProgress = window.electronAPI?.onUpdateProgress?.((prog) => {
      setUpdateState((prev) => ({
        ...prev,
        status: 'downloading',
        progress: prog.percent,
      }));
    });

    const unregUpdateDownloaded = window.electronAPI?.onUpdateDownloaded?.((info) => {
      setUpdateState((prev) => ({
        ...prev,
        status: 'downloaded',
        version: info.version,
      }));
      addToast(`ToriX v${info.version} downloaded! Restart to apply.`, 'success', 8000);
    });

    const unregUpdateError = window.electronAPI?.onUpdateError?.((err) => {
      console.warn('[Updater] Error noticed:', err);
    });

    // Check for updates on startup
    window.electronAPI?.checkForUpdates?.();

    return () => {
      unregProgress();
      unregComplete();
      unregError();
      unregCancelled();
      unregPlaylistCancelled?.();
      unregQueueProgress();
      unregQueueComplete();
      unregQueueError();
      unregQualityFallback();
      unregUpdateAvailable?.();
      unregUpdateProgress?.();
      unregUpdateDownloaded?.();
      unregUpdateError?.();
    };
  }, []);

  // Handle Save Folder Picker Dialog
  const handleSelectFolder = async () => {
    if (!window.electronAPI?.selectFolder) return;
    try {
      const selected = await window.electronAPI.selectFolder();
      if (selected) {
        setConfig((prev) => ({ ...prev, downloadPath: selected }));
        addToast(`Download destination updated: ${selected}`, 'success');
      }
    } catch (err: any) {
      addToast(`Failed to select folder: ${err?.message}`, 'error');
    }
  };

  // What's New Modal & Updater Handlers
  const handleOpenWhatsNew = () => {
    setIsWhatsNewOpen(true);
  };

  const handleOpenDeveloperInfo = () => {
    const url = 'https://github.com/shaikhnafiz';
    if (window.electronAPI?.openExternal) {
      window.electronAPI.openExternal(url);
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const handleStartUpdate = async () => {
    setIsWhatsNewOpen(false);
    setUpdateState((prev) => ({ ...prev, status: 'downloading', progress: 0 }));
    addToast('Starting ToriX update download in background...', 'info', 4000);
    try {
      await window.electronAPI?.startUpdateDownload();
    } catch (err: any) {
      addToast(`Update download failed: ${err?.message || err}`, 'error', 5000);
      setUpdateState((prev) => ({ ...prev, status: 'available' }));
    }
  };

  // Complete Onboarding Flow - strictly manual via "Get Started ->" click only
  const handleCompleteOnboarding = async () => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.setItem(ONBOARDING_STORAGE_KEY, 'true');
      }
    } catch {}
    setConfig((prev) => ({
      ...prev,
      hasCompletedOnboarding: true,
      torix_v1_onboarding_completed: true,
    }));
    if (window.electronAPI?.saveConfig) {
      await window.electronAPI.saveConfig({
        hasCompletedOnboarding: true,
        torix_v1_onboarding_completed: true,
      });
    }
    addToast('Welcome to ToriX! Ready to download.', 'success');
  };

  // Handle URL fetch via Electron yt-dlp metadata engine
  const handleFetch = async (url: string) => {
    const cleanUrl = url.trim();
    if (!cleanUrl) return;

    // Prevent duplicate concurrent requests for the exact same URL while already loading
    if (isLoading && activeFetchingUrlRef.current === cleanUrl) {
      return;
    }

    if (!binariesReady) {
      addToast('Please wait for ToriX binary engines to finish setting up...', 'info');
      return;
    }

    activeFetchingUrlRef.current = cleanUrl;
    setIsLoading(true);
    setMediaInfo(null);

    try {
      if (window.electronAPI?.fetchMediaInfo) {
        const result = await window.electronAPI.fetchMediaInfo(cleanUrl);
        setIsLoading(false);
        activeFetchingUrlRef.current = '';

        if (result.success && result.data) {
          setMediaInfo(result.data);
          if (result.data.isPlaylist) {
            addToast(
              `Loaded playlist: ${result.data.title} (${result.data.playlistCount || 0} items)`,
              'success'
            );
          } else {
            addToast(`Loaded: ${result.data.title}`, 'success');
          }
        } else {
          addToast(result.error || 'Failed to fetch media details', 'error', 5000);
        }
      } else {
        setTimeout(() => {
          setIsLoading(false);
          activeFetchingUrlRef.current = '';
          addToast('Ready for desktop Electron yt-dlp execution!', 'info', 5000);
        }, 1000);
      }
    } catch (err: any) {
      setIsLoading(false);
      activeFetchingUrlRef.current = '';
      addToast(`Error fetching media: ${err?.message || 'Unknown error'}`, 'error', 5000);
    }
  };

  // Single Media Download Action with Custom File Name, Clip Segments & Multi-File Bundles
  const handleSingleAction = async (action: ActionTrigger | ActionTrigger[]) => {
    if (!mediaInfo) return;

    if (!window.electronAPI?.startDownload) {
      addToast('Download engine is available in the desktop app', 'info', 5000);
      return;
    }

    const actions = Array.isArray(action) ? action : [action];
    if (actions.length === 0) return;

    if (actions.length > 1) {
      const subfolder = actions[0].subfolder;
      bundleQueueRef.current = {
        actions,
        currentIndex: 0,
        subfolder,
        completedCount: 0,
        mediaUrl: mediaInfo.url,
        mediaTitle: mediaInfo.title,
      };
      runBundleItem(0);
      return;
    }

    bundleQueueRef.current = null;
    const single = actions[0];
    const resolution = single.resolution?.height;
    const resolutionLabel =
      single.type === 'video'
        ? single.resolution?.label
        : single.type === 'audio'
        ? single.audioQuality?.label
        : undefined;
    const fileNameToSave = single.customFileName || mediaInfo.title;
    const displayTitle =
      single.isSegment && !single.customFileName
        ? `${fileNameToSave} (Clip)`
        : fileNameToSave;

    try {
      const { downloadId } = await window.electronAPI.startDownload({
        url: mediaInfo.url,
        format: single.type,
        resolution,
        audioQuality: single.audioQuality?.id,
        subtitleFormat: single.subtitleFormat,
        subtitleLang: single.subtitleLang,
        thumbnailFormat: single.thumbnailFormat,
        subfolder: single.subfolder,
        title: mediaInfo.title,
        customFileName: single.customFileName,
        startTime: single.startTime,
        endTime: single.endTime,
        isSegment: single.isSegment,
      });

      setActiveDownload({
        downloadId,
        title: displayTitle,
        format: single.type,
        resolutionLabel,
        percent: 0,
        speed: single.isSegment ? '' : 'Starting...',
        eta: 'Calculating...',
        status: single.isSegment
          ? `Cutting clip [${single.startTime} - ${single.endTime}]...`
          : 'Starting high-speed engine...',
        isSegment: single.isSegment,
      });

      addToast(
        single.isSegment
          ? `Starting ${single.type.toUpperCase()} clip [${single.startTime} - ${single.endTime}]: "${displayTitle}"`
          : `Starting ${single.type.toUpperCase()} download: "${displayTitle}"`,
        'info',
        5000
      );
    } catch (err: any) {
      addToast(`Failed to start download: ${err?.message}`, 'error', 5000);
    }
  };

  // Playlist Queue Download Action with Bulk Naming, Folder Config & Multi-File Bundles
  const handlePlaylistDownload = async (
    format: 'video' | 'audio' | 'subtitles' | 'thumbnail',
    resolution: number | undefined,
    audioQuality: AudioQualityId | undefined,
    selectedItems: PlaylistItem[],
    namingConfig: PlaylistNamingConfig,
    folderConfig: PlaylistFolderConfig,
    extraOptions?: {
      subtitleFormat?: SubtitleFormat;
      subtitleLang?: string;
      thumbnailFormat?: ThumbnailFormat;
      includeExtraFiles?: {
        video?: boolean;
        audio?: boolean;
        subtitles?: boolean;
        thumbnail?: boolean;
      };
    }
  ) => {
    if (!mediaInfo || selectedItems.length === 0) return;

    if (!window.electronAPI?.startPlaylistDownload) {
      addToast('Playlist queue download is enabled in the desktop app', 'info', 5000);
      return;
    }

    const items = selectedItems.map((item, idx) => ({
      id: item.id,
      url: item.url,
      title: item.title,
      index: idx + 1,
    }));

    try {
      const { queueId } = await window.electronAPI.startPlaylistDownload({
        playlistTitle: mediaInfo.title,
        items,
        format,
        resolution,
        audioQuality,
        namingConfig,
        folderConfig,
        subtitleFormat: extraOptions?.subtitleFormat,
        subtitleLang: extraOptions?.subtitleLang,
        thumbnailFormat: extraOptions?.thumbnailFormat,
        includeExtraFiles: extraOptions?.includeExtraFiles,
      });

      const isBundle = Boolean(
        extraOptions?.includeExtraFiles &&
        Object.values(extraOptions.includeExtraFiles).filter(Boolean).length >= 2
      );

      const displayFormat = isBundle ? 'BUNDLE' : format.toUpperCase();

      setActiveDownload({
        downloadId: queueId,
        title: `${mediaInfo.title} (Queue: 1 of ${items.length})`,
        format: format === 'subtitles' || format === 'thumbnail' ? format : format === 'video' ? 'video' : 'audio',
        percent: 1,
        speed: 'Starting queue...',
        eta: 'Calculating...',
        status: `[1/${items.length}] Starting queue for ${items.length} items (${displayFormat})...`,
        isQueue: true,
        totalItems: items.length,
        currentItemIndex: 1,
        playlistTitle: mediaInfo.title,
      });

      addToast(`Started queue: ${items.length} items into folder`, 'info', 5000);
    } catch (err: any) {
      addToast(`Failed to start playlist queue: ${err?.message}`, 'error', 5000);
    }
  };

  // Cancel active single download or playlist queue
  const handleCancelDownload = async (downloadId: string) => {
    bundleQueueRef.current = null;
    setActiveDownload(null);

    try {
      if (window.electronAPI?.cancelPlaylistDownload) {
        await window.electronAPI.cancelPlaylistDownload(downloadId);
      }
    } catch (err) {
      console.warn('cancelPlaylistDownload error:', err);
    }

    try {
      if (window.electronAPI?.cancelDownload) {
        await window.electronAPI.cancelDownload(downloadId);
      }
    } catch (err) {
      console.warn('cancelDownload error:', err);
    }
  };

  // Determine if active content is being displayed (search results or active download)
  const hasActiveContent = Boolean(mediaInfo || isLoading || activeDownload);

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-canvas text-espresso select-none relative">
      {/* Organically Scattered Studio Line-Art Doodles (8 Asymmetric Elements - Idle State Only) */}
      <div
        className={`absolute inset-0 pointer-events-none select-none transition-opacity duration-300 overflow-hidden ${
          hasActiveContent || !config.hasCompletedOnboarding ? 'opacity-0' : 'opacity-100'
        }`}
        aria-hidden="true"
      >
        {/* 1. Top-Left Outer: Double-ring cinema play medallion */}
        <div className="absolute top-[9%] left-[7%] opacity-50 -rotate-6 animate-float-1">
          <svg
            className="w-28 h-28"
            viewBox="0 0 112 112"
            fill="none"
            stroke="#CBBBA0"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="56" cy="56" r="48" />
            <circle cx="56" cy="56" r="38" strokeDasharray="5 5" />
            <polygon points="48,40 72,56 48,72" />
          </svg>
        </div>

        {/* 2. Upper-Center-Left Inner: Minimalist music eighth-note & sparkle accent */}
        <div className="absolute top-[17%] left-[29%] opacity-40 rotate-12 animate-float-2">
          <svg
            className="w-20 h-20"
            viewBox="0 0 80 80"
            fill="none"
            stroke="#CBBBA0"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M26 48V26a4 4 0 0 1 4-4h20v22" />
            <circle cx="20" cy="52" r="7" />
            <circle cx="44" cy="48" r="7" />
            <line x1="26" y1="28" x2="50" y2="28" strokeWidth="2.5" />
            <path d="M60 18v6m-3-3h6" strokeWidth="1.5" />
            <circle cx="14" cy="20" r="1.5" fill="#CBBBA0" />
          </svg>
        </div>

        {/* 3. Upper-Right Inner: Vinyl record disc icon shifted inward toward upper sky */}
        <div className="absolute top-[13%] right-[24%] opacity-45 -rotate-12 animate-float-3">
          <svg
            className="w-24 h-24"
            viewBox="0 0 96 96"
            fill="none"
            stroke="#CBBBA0"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="48" cy="48" r="42" />
            <circle cx="48" cy="48" r="30" />
            <circle cx="48" cy="48" r="18" />
            <circle cx="48" cy="48" r="5" />
            <path d="M68 24v16a5 5 0 1 1-4-2V28l12-3.5v13.5" />
          </svg>
        </div>

        {/* 4. Far-Right Upper-Mid: Tilted cinema film-strip reel frame */}
        <div className="absolute top-[32%] right-[6%] opacity-50 rotate-[14deg] animate-float-4">
          <svg
            className="w-32 h-24"
            viewBox="0 0 128 96"
            fill="none"
            stroke="#CBBBA0"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="8" y="10" width="112" height="76" rx="8" />
            <line x1="32" y1="10" x2="32" y2="86" />
            <line x1="96" y1="10" x2="96" y2="86" />
            <rect x="14" y="18" width="10" height="12" rx="2" />
            <rect x="14" y="42" width="10" height="12" rx="2" />
            <rect x="14" y="66" width="10" height="12" rx="2" />
            <rect x="104" y="18" width="10" height="12" rx="2" />
            <rect x="104" y="42" width="10" height="12" rx="2" />
            <rect x="104" y="66" width="10" height="12" rx="2" />
            <polygon points="56,36 78,48 56,60" />
          </svg>
        </div>

        {/* 5. Mid-Left Inward: Wide 9-bar audio equalizer waveform */}
        <div className="absolute top-[48%] left-[9%] opacity-50 -rotate-3 animate-float-5">
          <svg
            className="w-36 h-24"
            viewBox="0 0 144 96"
            fill="none"
            stroke="#CBBBA0"
            strokeWidth="1.75"
            strokeLinecap="round"
          >
            <line x1="16" y1="36" x2="16" y2="60" />
            <line x1="30" y1="24" x2="30" y2="72" />
            <line x1="44" y1="14" x2="44" y2="82" />
            <line x1="58" y1="28" x2="58" y2="68" />
            <line x1="72" y1="8" x2="72" y2="88" />
            <line x1="86" y1="20" x2="86" y2="76" />
            <line x1="100" y1="32" x2="100" y2="64" />
            <line x1="114" y1="16" x2="114" y2="80" />
            <line x1="128" y1="38" x2="128" y2="58" />
          </svg>
        </div>

        {/* 6. Lower-Left Outer: Minimalist studio headphones line-art icon */}
        <div className="absolute bottom-[13%] left-[6%] opacity-50 rotate-[10deg] animate-float-6">
          <svg
            className="w-28 h-28"
            viewBox="0 0 112 112"
            fill="none"
            stroke="#CBBBA0"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M24 64V54a32 32 0 0 1 64 0v10" />
            <rect x="16" y="60" width="16" height="26" rx="8" />
            <rect x="80" y="60" width="16" height="26" rx="8" />
            <path d="M34 46a24 24 0 0 1 44 0" strokeDasharray="3 3" />
          </svg>
        </div>

        {/* 7. Bottom-Center-Left Inner: Compact clip-trim timeline accent */}
        <div className="absolute bottom-[18%] left-[31%] opacity-40 -rotate-12 animate-float-7">
          <svg
            className="w-20 h-20"
            viewBox="0 0 80 80"
            fill="none"
            stroke="#CBBBA0"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="12" y="24" width="56" height="32" rx="5" />
            <line x1="28" y1="24" x2="28" y2="56" strokeDasharray="3 3" />
            <line x1="52" y1="24" x2="52" y2="56" strokeDasharray="3 3" />
            <path d="M22 34l8 6-8 6" />
            <path d="M58 34l-8 6 8 6" />
            <circle cx="24" cy="18" r="3.5" />
            <circle cx="34" cy="18" r="3.5" />
            <line x1="26" y1="20" x2="38" y2="12" />
            <line x1="32" y1="20" x2="20" y2="12" />
          </svg>
        </div>

        {/* 8. Bottom-Right Inward: Rounded-tray media download arrow icon */}
        <div className="absolute bottom-[15%] right-[14%] opacity-50 rotate-6 animate-float-8">
          <svg
            className="w-28 h-28"
            viewBox="0 0 112 112"
            fill="none"
            stroke="#CBBBA0"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M56 22v48m0 0l-16-16m16 16l16-16" />
            <path d="M24 76v8a6 6 0 0 0 6 6h52a6 6 0 0 0 6-6v-8" />
          </svg>
        </div>
      </div>

      {/* Minimal Top Bar with Torix Logo on Left, Update Pill, and Native Window Controls on Right */}
      <TopBar
        updateState={updateState}
        onOpenWhatsNew={handleOpenWhatsNew}
        onStartUpdate={handleStartUpdate}
      />

      {/* Main Visual Workspace */}
      <main
        className={`relative z-10 flex-1 overflow-y-auto scrollbar-none px-6 py-4 flex flex-col justify-between mx-auto w-full ${
          !config.hasCompletedOnboarding
            ? 'max-w-[1180px]'
            : hasActiveContent
            ? 'max-w-[1140px]'
            : 'max-w-4xl'
        }`}
      >
        {/* If onboarding has not been completed, lock the Welcome Screen in place until "Get Started ->" is clicked */}
        {!config.hasCompletedOnboarding ? (
          /* One-Time First-Install Welcome Panel */
          <div className="my-auto py-2">
            <div className="bg-card rounded-3xl px-8 py-6 border border-[#EDE5D8] shadow-ambient text-center animate-in fade-in zoom-in-95 duration-200">
              {/* Top Branding Hierarchy: Horizontal Lockup (Save Vertical Height) */}
              <div className="flex flex-col items-center justify-center text-center select-none">
                {/* 1. Horizontal Logo + Wordmark Lockup */}
                <div className="flex flex-row items-center justify-center gap-3.5">
                  <TorixLogo className="w-12 h-12 shrink-0" />
                  <TorixWordmark className="h-9 w-auto" color="#1E1B18" />
                </div>

                {/* 2. Direct Heading (No Pill Badge) */}
                <h2 className="text-xl font-bold text-[#1E1B18] mt-3 tracking-tight">
                  Universal Media Downloader
                </h2>

                {/* 3. Concise Subtitle */}
                <p className="text-sm text-[#6E655D] mt-1.5 max-w-2xl mx-auto leading-relaxed font-medium">
                  Download videos, music, playlists, thumbnails, and clean scripts from 1,800+ sites with zero setup.
                </p>
              </div>

              {/* Rich 8-Card Feature Grid (4 Columns x 2 Rows on Desktop) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6 text-left w-full">
                {ONBOARDING_FEATURES.map((feat) => {
                  const IconComponent = feat.icon;
                  return (
                    <div
                      key={feat.title}
                      className={`rounded-2xl p-4 flex flex-col justify-start h-auto shadow-ambient-sm transition-all ${
                        feat.isUpcoming
                          ? 'bg-oatmeal/40 border border-dashed border-[#D5C7AA] hover:bg-oatmeal/70'
                          : 'bg-oatmeal/60 border border-[#EDE5D8] hover:bg-oatmeal/80'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-xl ${feat.iconBg} ${feat.iconColor} flex items-center justify-center mb-2.5 shrink-0 shadow-sm`}
                      >
                        <IconComponent className="w-5 h-5" strokeWidth={2.3} />
                      </div>
                      <h3 className="font-bold text-base text-[#1E1B18] leading-snug">
                        {feat.title}
                      </h3>
                      <p className="mt-1 text-sm text-[#6E655D] leading-relaxed font-medium">
                        {feat.description}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Action Buttons */}
              <div className="mt-6 flex items-center justify-center">
                <button
                  onClick={handleCompleteOnboarding}
                  className="inline-flex items-center gap-2 px-8 py-3 bg-terracotta hover:bg-terracotta-hover active:scale-[0.98] text-white font-extrabold text-base rounded-2xl shadow-ambient-sm transition-all cursor-pointer"
                >
                  <span>Get Started</span>
                  <ArrowRight className="w-5 h-5" strokeWidth={2.3} />
                </button>
              </div>
            </div>
          </div>
        ) : !binariesReady && !isCheckingBinaries ? (
          /* If binaries are still downloading on first run, show the initialization card */
          <div className="my-auto">
            <BinaryInitCard
              progress={binaryProgress}
              error={binaryError}
              onRetry={startBinarySetup}
            />
          </div>
        ) : (
          /* Regular Home Workspace */
          <div className="flex-1 flex flex-col justify-start">
            {/* If content is active, place Hero Input at top; otherwise center it on regular home */}
            {hasActiveContent ? (
              <>
                {/* Hero Input Area at Top */}
                <div className="pt-1 pb-4">
                  <HeroInput
                    onFetch={handleFetch}
                    isLoading={isLoading}
                    onClear={() => setMediaInfo(null)}
                    showPlatforms={false}
                  />
                </div>

                {/* Active Real-Time Progress Pill Bar */}
                {activeDownload && (
                  <div className="mb-4">
                    <ProgressPill
                      download={activeDownload}
                      onCancel={handleCancelDownload}
                    />
                  </div>
                )}

                {/* Dynamic Content Area (Preview or Skeleton) */}
                <div className="py-1">
                  {isLoading ? (
                    <MediaSkeleton />
                  ) : mediaInfo ? (
                    mediaInfo.isPlaylist && mediaInfo.playlistItems ? (
                      /* Playlist View with Single-Card Controls & Collapsible Bulk Naming */
                      <PlaylistView
                        media={mediaInfo}
                        config={config}
                        onSelectFolder={handleSelectFolder}
                        onDownloadSelected={handlePlaylistDownload}
                        onClear={() => setMediaInfo(null)}
                        onToast={addToast}
                      />
                    ) : (
                      /* Single Video Preview Card with Integrated Destination & Inline Editable File Name */
                      <MediaPreviewCard
                        media={mediaInfo}
                        config={config}
                        onSelectFolder={handleSelectFolder}
                        onAction={handleSingleAction}
                        onClear={() => setMediaInfo(null)}
                        onToast={addToast}
                      />
                    )
                  ) : null}
                </div>
              </>
            ) : (
              /* Ultra-Clean Centered Regular Home Workspace */
              <div className="my-auto py-6 flex flex-col items-center justify-center text-center animate-in fade-in zoom-in-95 duration-200">
                {/* Centered ToriX Branding - ONLY wordmark_torix.svg */}
                <div className="flex flex-col items-center justify-center mb-8 select-none">
                  <TorixWordmark className="h-14 md:h-16 w-auto max-w-[360px]" color="#1E1B18" />
                </div>

                {/* URL Paste Input Bar + Fetch Button + Clean sub-caption */}
                <div className="w-full">
                  <HeroInput
                    onFetch={handleFetch}
                    isLoading={isLoading}
                    onClear={() => setMediaInfo(null)}
                    showPlatforms={true}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Footer Info */}
        <div className="text-center py-3 flex items-center justify-center gap-2 text-xs font-semibold text-taupe flex-wrap">
          <span>Torix Universal Media Downloader</span>
          <span className="px-1.5 py-0.5 rounded-md bg-oatmeal text-[10px] font-bold text-taupe border border-[#E7DEC9]">
            v{appVersion}
          </span>
          <span className="text-taupe/40">•</span>
          <button
            type="button"
            onClick={handleOpenDeveloperInfo}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C5346] hover:text-[#D96B43] transition-colors duration-200 cursor-pointer"
            title="Open developer GitHub profile"
          >
            <Info className="w-3.5 h-3.5 text-[#D96B43] shrink-0" strokeWidth={2.3} />
            <span>Developer Info</span>
          </button>
        </div>
      </main>

      {/* Pre-Update "What's New" Release Notes Modal */}
      <WhatsNewModal
        isOpen={isWhatsNewOpen}
        version={updateState.version}
        releaseNotes={updateState.releaseNotes}
        onClose={() => setIsWhatsNewOpen(false)}
        onUpdateNow={handleStartUpdate}
        isDownloading={updateState.status === 'downloading'}
      />

      {/* Custom Spring Pill Toast System with interactive Open Folder */}
      <Toast toasts={toasts} onDismiss={removeToast} />
    </div>
  );
};

export default App;
