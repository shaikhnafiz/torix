import React, { useState, useEffect, useMemo } from 'react';
import {
  ListMusic,
  CheckSquare,
  Square,
  Download,
  Music,
  Film,
  X,
  Check,
  CheckCircle2,
  Hash,
  Folder,
  FolderEdit,
  FileText,
  ImageIcon,
  ArrowUpRight,
  Copy,
} from 'lucide-react';
import {
  MediaInfo,
  PlaylistItem,
  MediaResolution,
  PlaylistNamingConfig,
  PlaylistFolderConfig,
  AppConfig,
  STANDARD_RESOLUTIONS,
  AUDIO_QUALITY_OPTIONS,
  AudioQualityOption,
  AudioQualityId,
  SubtitleFormat,
  ThumbnailFormat,
} from '../types';
import { detectPlatform, PlatformIcon } from './MediaPreviewCard';

interface PlaylistViewProps {
  media: MediaInfo;
  config: AppConfig;
  onSelectFolder: () => void;
  onDownloadSelected: (
    format: 'video' | 'audio' | 'subtitles' | 'thumbnail',
    resolution: number | undefined,
    audioQuality: AudioQualityId,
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
  ) => void;
  onClear: () => void;
  onToast?: (message: string, type?: 'info' | 'error' | 'success') => void;
}

function sanitizeForFolder(name: string): string {
  if (!name || typeof name !== 'string') return '';
  const sanitized = name
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[. ]+|[. ]+$/g, '');
  return sanitized.length > 80 ? sanitized.slice(0, 80).replace(/[. ]+$/g, '') : sanitized;
}

function formatFolderPath(p: string): string {
  if (!p) return 'Choose Folder';
  const parts = p.replace(/\\/g, '/').split('/');
  const last = parts[parts.length - 1] || parts[parts.length - 2];
  return last ? `.../${last}` : p;
}

function computeLiveFilename(
  sampleTitle: string,
  prefix: string,
  autoNumber: boolean,
  baseNameMode: 'original' | 'custom',
  customBaseName: string,
  suffix: string,
  ext: string
): string {
  const pad = '01';
  let result = '';

  const cleanPrefix = prefix.trim();
  const cleanSuffix = suffix.trim();
  const isCustom = baseNameMode === 'custom';
  const cleanCustomBase = customBaseName.trim();

  if (cleanPrefix) {
    result += cleanPrefix;
    if (!/[_\-\s]$/.test(cleanPrefix)) {
      result += '_';
    }
  }

  if (autoNumber) {
    result += pad;
    result += isCustom ? '_' : ' - ';
  } else if (isCustom && !cleanPrefix) {
    result += `${pad}_`;
  }

  const base = isCustom ? (cleanCustomBase || 'Episode') : sampleTitle;
  result += base;

  if (cleanSuffix) {
    if (!/^[_\-\s]/.test(cleanSuffix)) {
      result += '_';
    }
    result += cleanSuffix;
  }

  return `${result}.${ext}`;
}

export const PlaylistView: React.FC<PlaylistViewProps> = ({
  media,
  config,
  onSelectFolder,
  onDownloadSelected,
  onClear,
  onToast,
}) => {
  const [items, setItems] = useState<PlaylistItem[]>(media.playlistItems || []);
  const [format, setFormat] = useState<'video' | 'audio' | 'subtitles' | 'thumbnail'>('video');

  const rawThumbExt = (media.rawThumbnailExt || 'webp').toUpperCase();
  const thumbnailOptions: { id: ThumbnailFormat; label: string; sublabel: string }[] = [
    {
      id: 'raw',
      label: `Original (${rawThumbExt})`,
      sublabel: `Original server format (.${media.rawThumbnailExt || 'webp'})`,
    },
    { id: 'jpg', label: 'JPG Image', sublabel: 'Standard compressed format (.jpg)' },
    { id: 'png', label: 'PNG Image', sublabel: 'High quality graphics format (.png)' },
  ];
  const [selectedResolution, setSelectedResolution] = useState<MediaResolution>(
    STANDARD_RESOLUTIONS[0] // Best
  );
  const [selectedAudioQuality, setSelectedAudioQuality] = useState<AudioQualityOption>(
    AUDIO_QUALITY_OPTIONS[0] // Best (320kbps)
  );

  // Subtitle & Thumbnail state for playlist
  const [subLang, setSubLang] = useState<string>('');
  const [subFormat, setSubFormat] = useState<SubtitleFormat>('srt');
  const [thumbFormat, setThumbFormat] = useState<ThumbnailFormat>('raw');

  // Multi-File Bundle Checkbox Row State
  const [bundleCheckboxes, setBundleCheckboxes] = useState<{
    video: boolean;
    audio: boolean;
    subtitles: boolean;
    thumbnail: boolean;
  }>({
    video: true,
    audio: false,
    subtitles: false,
    thumbnail: false,
  });

  const [copiedUrl, setCopiedUrl] = useState(false);

  const resolutions =
    media.resolutions && media.resolutions.length > 0
      ? media.resolutions
      : STANDARD_RESOLUTIONS;

  // Auto pre-select highest available resolution
  useEffect(() => {
    if (!media.resolutions || media.resolutions.length === 0) return;

    const pref1080 = media.resolutions.find((r) => r.height === 1080);
    if (pref1080) {
      setSelectedResolution(pref1080);
    } else {
      const best = media.resolutions.find((r) => r.height === 0) || media.resolutions[0];
      setSelectedResolution(best);
    }
  }, [media.id, media.resolutions]);

  // Sync format with bundleCheckboxes
  const handleFormatChange = (newFormat: 'video' | 'audio' | 'subtitles' | 'thumbnail') => {
    setFormat(newFormat);
    setBundleCheckboxes((prev) => ({
      ...prev,
      [newFormat]: true,
    }));
  };

  const handleToggleBundleCheckbox = (key: 'video' | 'audio' | 'subtitles' | 'thumbnail') => {
    setBundleCheckboxes((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      // If none selected, keep at least the current format
      if (!next.video && !next.audio && !next.subtitles && !next.thumbnail) {
        next[format] = true;
      }
      return next;
    });
  };

  const handleToggleTabInclusion = (
    key: 'video' | 'audio' | 'subtitles' | 'thumbnail',
    e: React.MouseEvent
  ) => {
    e.stopPropagation();
    handleToggleBundleCheckbox(key);
  };

  const isBundle =
    Object.values(bundleCheckboxes).filter(Boolean).length >= 2;

  // Smart Destination Folder State: Auto (Default) vs Custom
  const [folderMode, setFolderMode] = useState<'auto' | 'custom'>('auto');
  const [customFolderName, setCustomFolderName] = useState('');

  // Top Card Tab Switcher State: 'settings' (Default) vs 'naming'
  const [activeTab, setActiveTab] = useState<'settings' | 'naming'>('settings');

  // Bulk File Naming State
  const [prefix, setPrefix] = useState('');
  const [autoNumber, setAutoNumber] = useState(true);
  const [baseNameMode, setBaseNameMode] = useState<'original' | 'custom'>('original');
  const [customBaseName, setCustomBaseName] = useState('');
  const [suffix, setSuffix] = useState('');

  const hasCustomNaming = Boolean(
    prefix.trim() ||
      suffix.trim() ||
      (baseNameMode === 'custom' && customBaseName.trim()) ||
      !autoNumber
  );

  const handleResetNaming = () => {
    setPrefix('');
    setSuffix('');
    setBaseNameMode('original');
    setCustomBaseName('');
    setAutoNumber(true);
  };

  const selectedCount = items.filter((i) => i.selected).length;
  const allSelected = items.length > 0 && selectedCount === items.length;

  const toggleAll = () => {
    const nextState = !allSelected;
    setItems((prev) => prev.map((item) => ({ ...item, selected: nextState })));
  };

  const toggleItem = (id: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, selected: !item.selected } : item
      )
    );
  };

  // Resolved Subfolder name
  const autoFolderName = sanitizeForFolder(media.title) || 'Playlist Videos';
  const effectiveSubfolder =
    folderMode === 'custom' && customFolderName.trim()
      ? sanitizeForFolder(customFolderName.trim()) || autoFolderName
      : autoFolderName;

  const handleStartDownload = () => {
    const picked = items.filter((i) => i.selected);
    if (picked.length === 0) return;

    onDownloadSelected(
      format,
      selectedResolution.height,
      selectedAudioQuality.id,
      picked,
      {
        prefix: prefix.trim(),
        autoNumber,
        baseNameMode,
        customBaseName: customBaseName.trim(),
        suffix: suffix.trim(),
      },
      {
        mode: folderMode,
        customFolderName: customFolderName.trim() || undefined,
      },
      {
        subtitleFormat: subFormat,
        subtitleLang: subLang,
        thumbnailFormat: thumbFormat,
        includeExtraFiles: isBundle ? bundleCheckboxes : undefined,
      }
    );
  };

  // Multi-Tier Playlist Cover Thumbnail Fallback Chain
  const firstItemThumb = useMemo(() => {
    return (
      (media.playlistItems || items).find(
        (it) => it && typeof it.thumbnail === 'string' && it.thumbnail.trim().length > 0
      )?.thumbnail?.trim() || ''
    );
  }, [media.playlistItems, items]);

  const [useItemFallback, setUseItemFallback] = useState(false);
  const [hasThumbError, setHasThumbError] = useState(false);

  useEffect(() => {
    setUseItemFallback(false);
    setHasThumbError(false);
  }, [media.id]);

  const currentCoverUrl = useMemo(() => {
    if (hasThumbError) return '';
    if (!useItemFallback && media.thumbnail && media.thumbnail.trim()) {
      return media.thumbnail.trim();
    }
    return firstItemThumb;
  }, [hasThumbError, useItemFallback, media.thumbnail, firstItemThumb]);

  const handleThumbError = () => {
    if (!useItemFallback && firstItemThumb && firstItemThumb !== media.thumbnail) {
      setUseItemFallback(true);
    } else {
      setHasThumbError(true);
    }
  };

  // Sample title for live preview
  const sampleTitle = items[0]?.title || 'Video Title';
  const previewExt =
    format === 'video'
      ? 'mp4'
      : format === 'audio'
      ? selectedAudioQuality.format === 'original'
        ? (media.bestAudioExt || 'm4a')
        : selectedAudioQuality.format
      : format === 'subtitles'
      ? subFormat
      : thumbFormat === 'raw'
      ? (media.rawThumbnailExt || 'webp')
      : thumbFormat;

  const liveFilename = computeLiveFilename(
    sampleTitle,
    prefix,
    autoNumber,
    baseNameMode,
    customBaseName,
    suffix,
    previewExt
  );

  const activeBundleCount = Object.values(bundleCheckboxes).filter(Boolean).length;

  const platformInfo = useMemo(() => detectPlatform(media.url), [media.url]);

  const highestResLabel = useMemo(() => {
    if (media.resolutions && media.resolutions.length > 0) {
      const nonZero = media.resolutions.find((r) => r.height > 0);
      return nonZero?.label || media.resolutions[0]?.label || 'Best Available';
    }
    return 'Best Available';
  }, [media.resolutions]);

  const hasSubtitles = Boolean(media.subtitleTracks && media.subtitleTracks.length > 0);

  const handleCopyUrl = async () => {
    if (!media.url) return;
    try {
      await navigator.clipboard.writeText(media.url);
      setCopiedUrl(true);
      if (onToast) {
        onToast('Playlist URL copied to clipboard', 'info');
      }
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Fallback
    }
  };

  return (
    <div className="w-full max-w-[1140px] mx-auto space-y-4 animate-in fade-in zoom-in-95 duration-200">
      {/* 1. Main Studio Card */}
      <div className="bg-card rounded-3xl p-5 md:p-6 border border-[#EDE5D8] shadow-ambient-lg space-y-4">
        {/* Top bar with Playlist Badge, Segmented Tab Switcher & Clear button */}
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#F2ECE1] flex-wrap sm:flex-nowrap">
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FBEBE7] text-terracotta text-xs font-extrabold tracking-wide">
              <ListMusic className="w-4 h-4" strokeWidth={2.3} />
              <span>Playlist Detected</span>
            </span>
            <span className="text-xs font-bold text-taupe hidden sm:inline">
              • {items.length} Videos Total
            </span>
          </div>

          {/* Segmented Pill Tab Switcher */}
          <div className="flex items-center bg-[#F2ECE1] p-1 rounded-2xl border border-[#E7DEC9] shadow-ambient-sm">
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all duration-200 cursor-pointer whitespace-nowrap ${
                activeTab === 'settings'
                  ? 'bg-espresso text-white shadow-sm'
                  : 'text-taupe hover:text-espresso'
              }`}
            >
              Download Settings
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('naming')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all duration-200 cursor-pointer whitespace-nowrap ${
                activeTab === 'naming'
                  ? 'bg-espresso text-white shadow-sm'
                  : 'text-taupe hover:text-espresso'
              }`}
            >
              <span>Custom File Naming</span>
              {hasCustomNaming && (
                <span
                  className="w-2 h-2 rounded-full bg-terracotta inline-block shrink-0 animate-pulse"
                  title="Custom naming active"
                />
              )}
            </button>
          </div>

          <button
            onClick={onClear}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-taupe hover:text-espresso rounded-xl hover:bg-oatmeal active:scale-[0.95] transition-all duration-200 cursor-pointer shrink-0"
            aria-label="Close Playlist"
          >
            <X className="w-4 h-4" strokeWidth={2.3} />
            <span>Clear</span>
          </button>
        </div>

        {/* Main 2-Column Balanced Body */}
        <div className="flex flex-col lg:flex-row gap-5 lg:gap-7 items-stretch w-full">
          {/* Left Column: Playlist Cover + Playlist Info Block + Primary Action */}
          <div className="w-full lg:w-[380px] shrink-0 flex flex-col justify-between">
            {/* Top Block: 16:9 Cover & Title Info */}
            <div className="flex flex-col gap-3">
              {/* 16:9 Playlist Cover Thumbnail with 3-tier Fallback & Track Count Pill */}
              <div className="w-full aspect-video relative rounded-2xl overflow-hidden shadow-ambient-sm bg-oatmeal border border-[#E7DEC9] group">
                {currentCoverUrl ? (
                  <img
                    src={currentCoverUrl}
                    alt={media.title}
                    className="w-full h-full object-cover select-none transition-transform duration-300 group-hover:scale-105"
                    onError={handleThumbError}
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center select-none bg-oatmeal">
                    <div className="w-12 h-12 rounded-2xl bg-card border border-[#E7DEC9] flex items-center justify-center shadow-xs text-terracotta">
                      <ListMusic className="w-6 h-6" strokeWidth={2.3} />
                    </div>
                    <span className="text-xs font-extrabold uppercase tracking-wider text-taupe mt-2.5">
                      Playlist Cover
                    </span>
                    <span className="text-[11px] font-semibold text-taupe/80 mt-0.5">
                      {items.length} Videos Available
                    </span>
                  </div>
                )}

                {/* Subtle track-count pill overlay */}
                <div className="absolute bottom-2.5 right-2.5 bg-espresso/90 backdrop-blur-xs text-white text-[11px] font-bold px-2 py-0.5 rounded-lg shadow-md select-none font-sans flex items-center gap-1.5">
                  <ListMusic className="w-3.5 h-3.5" />
                  <span>{items.length} Videos</span>
                </div>
              </div>

              {/* Title & Creator/Channel Tag */}
              <div className="flex flex-col gap-1.5 justify-start pt-0.5">
                <h2
                  className="text-base md:text-lg font-extrabold text-[#1E1B18] leading-snug line-clamp-2 select-text tracking-tight"
                  title={media.title}
                >
                  {media.title}
                </h2>
                <div className="flex items-center gap-2 text-sm font-medium text-taupe flex-wrap">
                  <span className="truncate max-w-[220px] text-espresso font-bold">
                    {media.channel}
                  </span>
                  <span className="text-taupe/60">•</span>
                  <span className="text-taupe font-medium">Playlist Collection</span>
                </div>
              </div>
            </div>

            {/* Middle Block: PLAYLIST INFO Studio Section */}
            <div className="flex flex-col gap-3.5 my-auto pt-4 pb-2">
              {/* Studio Section Header: PLAYLIST INFO */}
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-bold tracking-wider uppercase text-taupe flex items-center gap-1.5 shrink-0">
                  <ListMusic className="w-4 h-4 text-espresso" strokeWidth={2.3} />
                  <span>Playlist Info</span>
                </span>
                <div className="flex-1 h-px bg-[#EDE5D8]" />
              </div>

              {/* Editorial Metadata Row */}
              <div className="flex items-center justify-between py-3 border-y border-[#EDE5D8] px-0.5">
                <div className="flex flex-col min-w-0 pr-2 text-left">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-taupe leading-none">
                    Total Videos
                  </span>
                  <span className="text-[15px] font-bold text-espresso truncate mt-1">
                    {items.length} Videos
                  </span>
                </div>
                <div className="h-7 w-px bg-[#E7DEC9] shrink-0" />
                <div className="flex flex-col min-w-0 pl-2 text-right">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-taupe leading-none">
                    Max Quality
                  </span>
                  <span className="text-[15px] font-bold text-terracotta truncate mt-1">
                    {highestResLabel}
                  </span>
                </div>
              </div>

              {/* Clean Card-Less Source Row */}
              <div className="flex items-center justify-between py-1 px-0.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <PlatformIcon platform={platformInfo.platform} className="w-5 h-5" />
                  <span className="text-sm font-semibold text-espresso truncate" title={platformInfo.name}>
                    {platformInfo.name}
                  </span>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {media.url && (
                    <a
                      href={media.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1.5 text-sm font-semibold text-terracotta hover:text-terracotta-hover transition-colors"
                      title="Open original playlist in browser"
                    >
                      <span>Original Link</span>
                      <ArrowUpRight className="w-4 h-4" strokeWidth={2.3} />
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="w-9 h-9 flex items-center justify-center rounded-xl bg-card hover:bg-oatmeal text-taupe hover:text-espresso border border-[#E7DEC9] shadow-xs active:scale-95 transition-all cursor-pointer"
                    title={copiedUrl ? 'Copied to clipboard' : 'Copy original playlist link'}
                  >
                    {copiedUrl ? (
                      <Check className="w-4 h-4 text-forest" strokeWidth={2.6} />
                    ) : (
                      <Copy className="w-4 h-4" strokeWidth={2.3} />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Action CTA Block */}
            <div className="pt-2">
              <button
                type="button"
                disabled={selectedCount === 0}
                onClick={handleStartDownload}
                className={`w-full h-[52px] flex items-center justify-center gap-2.5 px-4 font-extrabold text-sm md:text-base rounded-2xl shadow-ambient-sm transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  selectedCount > 0
                    ? 'bg-terracotta hover:bg-terracotta-hover text-white active:scale-[0.98] cursor-pointer'
                    : 'bg-oatmeal text-taupe/60 cursor-not-allowed border border-[#E7DEC9]'
                }`}
              >
                <Download className="w-5 h-5 shrink-0" strokeWidth={2.5} />
                <span className="truncate">Download</span>
              </button>
            </div>
          </div>

          {/* Right Column: Settings or Bulk Naming View */}
          <div className="flex-1 min-w-0 flex flex-col justify-between space-y-3 min-h-[480px]">
            {activeTab === 'settings' ? (
              <div className="flex flex-col justify-between space-y-3 h-full min-h-[480px] animate-in fade-in duration-150">
                {/* 1. Base Download Folder Control */}
                {config && onSelectFolder && (
                  <div className="min-h-[64px] p-4 bg-oatmeal/60 rounded-2xl border border-[#E7DEC9] flex items-center justify-between shadow-ambient-sm gap-3">
                    <div className="flex items-center gap-3 truncate text-xs font-extrabold text-espresso min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[#E5ECE7] text-forest flex items-center justify-center shrink-0">
                        <Folder className="w-[18px] h-[18px]" strokeWidth={2.3} />
                      </div>
                      <div className="text-left truncate min-w-0">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-taupe leading-none block">
                          Base Download Folder
                        </span>
                        <span
                          className="text-xs md:text-sm font-bold text-espresso truncate block mt-1"
                          title={config.downloadPath}
                        >
                          {formatFolderPath(config.downloadPath)}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onSelectFolder}
                      className="px-3.5 py-2 bg-card hover:bg-[#EAE2D5] active:scale-[0.98] text-espresso font-bold text-xs rounded-xl border border-[#E7DEC9] shadow-sm transition-all duration-200 cursor-pointer shrink-0"
                    >
                      Change Folder
                    </button>
                  </div>
                )}

                {/* 2. Playlist Subfolder Mode Control */}
                <div className="min-h-[58px] p-3 bg-oatmeal/60 rounded-2xl border border-[#E7DEC9] flex items-center justify-between gap-3 shadow-ambient-sm">
                  <div className="flex items-center gap-2 shrink-0">
                    <FolderEdit className="w-4 h-4 text-terracotta shrink-0" strokeWidth={2.3} />
                    <span className="text-xs font-bold text-espresso whitespace-nowrap">
                      Subfolder Mode:
                    </span>
                  </div>

                  <div className="flex items-center bg-card rounded-xl p-1 border border-[#E7DEC9] gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setFolderMode('auto')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all duration-200 cursor-pointer whitespace-nowrap ${
                        folderMode === 'auto'
                          ? 'bg-espresso text-white shadow-xs'
                          : 'text-taupe hover:text-espresso'
                      }`}
                    >
                      Auto Subfolder
                    </button>
                    <button
                      type="button"
                      onClick={() => setFolderMode('custom')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all duration-200 cursor-pointer whitespace-nowrap ${
                        folderMode === 'custom'
                          ? 'bg-espresso text-white shadow-xs'
                          : 'text-taupe hover:text-espresso'
                      }`}
                    >
                      Custom Name
                    </button>
                  </div>

                  <div className="flex-1 min-w-0">
                    {folderMode === 'auto' ? (
                      <div className="h-9 bg-card px-3 rounded-xl border border-[#E7DEC9] flex items-center justify-between shadow-xs">
                        <span className="truncate text-xs font-bold text-espresso" title={autoFolderName}>
                          {autoFolderName}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#E5ECE7] text-forest text-[10px] font-extrabold shrink-0 uppercase tracking-wider ml-1">
                          Auto
                        </span>
                      </div>
                    ) : (
                      <div className="h-9 bg-card px-3 rounded-xl border border-terracotta/50 focus-within:border-terracotta focus-within:ring-1 focus-within:ring-terracotta/20 flex items-center gap-2 shadow-xs">
                        <input
                          type="text"
                          value={customFolderName}
                          onChange={(e) => setCustomFolderName(e.target.value)}
                          placeholder="Enter custom folder name..."
                          className="w-full bg-transparent text-xs font-bold text-espresso placeholder:text-taupe/50 focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* 3. 4-Segment Switcher with Integrated Bundle Checkboxes */}
                <div className="grid grid-cols-4 bg-oatmeal rounded-2xl p-1.5 border border-[#E7DEC9] shadow-ambient-sm min-h-[54px] w-full gap-1.5">
                  {/* Tab 1: Video */}
                  <div
                    onClick={() => handleFormatChange('video')}
                    className={`h-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer select-none ${
                      format === 'video'
                        ? 'bg-espresso text-white shadow-sm'
                        : 'text-taupe hover:text-espresso hover:bg-card/40'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Film className="w-[18px] h-[18px] shrink-0" strokeWidth={2.3} />
                      <span className="truncate">Video</span>
                    </div>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={bundleCheckboxes.video}
                      onClick={(e) => handleToggleTabInclusion('video', e)}
                      title={
                        bundleCheckboxes.video
                          ? 'Include Video in download bundle (Click to exclude)'
                          : 'Include Video in download bundle (Click to include)'
                      }
                      className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition-all cursor-pointer ${
                        bundleCheckboxes.video
                          ? 'bg-terracotta border-terracotta text-white shadow-xs'
                          : format === 'video'
                          ? 'border-white/40 bg-white/10 hover:border-white/70'
                          : 'border-[#D5C7AA] bg-card hover:border-terracotta/50'
                      }`}
                    >
                      {bundleCheckboxes.video && <Check className="w-3 h-3 stroke-[3]" />}
                    </button>
                  </div>

                  {/* Tab 2: Audio */}
                  <div
                    onClick={() => handleFormatChange('audio')}
                    className={`h-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer select-none ${
                      format === 'audio'
                        ? 'bg-espresso text-white shadow-sm'
                        : 'text-taupe hover:text-espresso hover:bg-card/40'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Music className="w-[18px] h-[18px] shrink-0" strokeWidth={2.3} />
                      <span className="truncate">Audio</span>
                    </div>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={bundleCheckboxes.audio}
                      onClick={(e) => handleToggleTabInclusion('audio', e)}
                      title={
                        bundleCheckboxes.audio
                          ? 'Include Audio in download bundle (Click to exclude)'
                          : 'Include Audio in download bundle (Click to include)'
                      }
                      className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition-all cursor-pointer ${
                        bundleCheckboxes.audio
                          ? 'bg-terracotta border-terracotta text-white shadow-xs'
                          : format === 'audio'
                          ? 'border-white/40 bg-white/10 hover:border-white/70'
                          : 'border-[#D5C7AA] bg-card hover:border-terracotta/50'
                      }`}
                    >
                      {bundleCheckboxes.audio && <Check className="w-3 h-3 stroke-[3]" />}
                    </button>
                  </div>

                  {/* Tab 3: Subtitles */}
                  <div
                    onClick={() => handleFormatChange('subtitles')}
                    className={`h-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer select-none ${
                      format === 'subtitles'
                        ? 'bg-espresso text-white shadow-sm'
                        : 'text-taupe hover:text-espresso hover:bg-card/40'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-[18px] h-[18px] shrink-0" strokeWidth={2.3} />
                      <span className="truncate">Subtitles</span>
                    </div>
                    <button
                      type="button"
                      disabled={!hasSubtitles}
                      role="checkbox"
                      aria-checked={bundleCheckboxes.subtitles && hasSubtitles}
                      onClick={(e) => handleToggleTabInclusion('subtitles', e)}
                      title={
                        !hasSubtitles
                          ? 'No subtitles available for this playlist'
                          : bundleCheckboxes.subtitles
                          ? 'Include Subtitles in download bundle (Click to exclude)'
                          : 'Include Subtitles in download bundle (Click to include)'
                      }
                      className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition-all ${
                        !hasSubtitles
                          ? 'opacity-40 cursor-not-allowed border-[#D5C7AA] bg-card/40'
                          : bundleCheckboxes.subtitles
                          ? 'bg-terracotta border-terracotta text-white shadow-xs cursor-pointer'
                          : format === 'subtitles'
                          ? 'border-white/40 bg-white/10 hover:border-white/70 cursor-pointer'
                          : 'border-[#D5C7AA] bg-card hover:border-terracotta/50 cursor-pointer'
                      }`}
                    >
                      {bundleCheckboxes.subtitles && hasSubtitles && (
                        <Check className="w-3 h-3 stroke-[3]" />
                      )}
                    </button>
                  </div>

                  {/* Tab 4: Thumbnail */}
                  <div
                    onClick={() => handleFormatChange('thumbnail')}
                    className={`h-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer select-none ${
                      format === 'thumbnail'
                        ? 'bg-espresso text-white shadow-sm'
                        : 'text-taupe hover:text-espresso hover:bg-card/40'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <ImageIcon className="w-[18px] h-[18px] shrink-0" strokeWidth={2.3} />
                      <span className="truncate">Thumbnail</span>
                    </div>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={bundleCheckboxes.thumbnail}
                      onClick={(e) => handleToggleTabInclusion('thumbnail', e)}
                      title={
                        bundleCheckboxes.thumbnail
                          ? 'Include Thumbnail in download bundle (Click to exclude)'
                          : 'Include Thumbnail in download bundle (Click to include)'
                      }
                      className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition-all cursor-pointer ${
                        bundleCheckboxes.thumbnail
                          ? 'bg-terracotta border-terracotta text-white shadow-xs'
                          : format === 'thumbnail'
                          ? 'border-white/40 bg-white/10 hover:border-white/70'
                          : 'border-[#D5C7AA] bg-card hover:border-terracotta/50'
                      }`}
                    >
                      {bundleCheckboxes.thumbnail && <Check className="w-3 h-3 stroke-[3]" />}
                    </button>
                  </div>
                </div>

                {/* 4. Quality / Option Panel (Fixed-Envelope Zero-Jump) */}
                <div className="min-h-[212px]">
                  {/* Tab 1: Video Tab */}
                  {format === 'video' && (
                    <div className="bg-oatmeal/60 rounded-2xl p-4 border border-[#E7DEC9] min-h-[212px] flex flex-col justify-start space-y-2.5 animate-in fade-in duration-150">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold tracking-wide uppercase text-taupe block">
                          Video Resolution
                        </span>
                        <span className="text-xs font-bold text-terracotta">
                          {selectedResolution.label}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 content-start items-start">
                        {resolutions.map((res) => {
                          const isSelected = selectedResolution.height === res.height;
                          return (
                            <button
                              key={`${res.height}-${res.label}`}
                              type="button"
                              title={`${res.label} (${res.sublabel})`}
                              onClick={() => setSelectedResolution(res)}
                              className={`min-h-[72px] py-3.5 px-3.5 rounded-xl flex items-center justify-between gap-2 border transition-all duration-200 text-left cursor-pointer ${
                                isSelected
                                  ? 'bg-terracotta border-terracotta text-white shadow-ambient-sm ring-1 ring-terracotta'
                                  : 'bg-card hover:bg-[#FDFBF7] border-[#E7DEC9] text-espresso hover:border-[#D5C7AA] shadow-xs'
                              }`}
                            >
                              <div className="flex flex-col min-w-0">
                                <span
                                  className={`text-sm font-extrabold leading-tight whitespace-nowrap ${
                                    isSelected ? 'text-white' : 'text-espresso'
                                  }`}
                                >
                                  {res.label}
                                </span>
                                <span
                                  className={`text-[11px] font-semibold leading-tight whitespace-nowrap mt-1 ${
                                    isSelected ? 'text-white/80' : 'text-taupe'
                                  }`}
                                >
                                  {res.sublabel}
                                </span>
                              </div>
                              <div
                                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all ${
                                  isSelected
                                    ? 'bg-white text-terracotta shadow-xs'
                                    : 'border border-[#D5C7AA] opacity-0'
                                }`}
                              >
                                {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Tab 2: Audio Tab */}
                  {format === 'audio' && (
                    <div className="bg-oatmeal/60 rounded-2xl p-4 border border-[#E7DEC9] min-h-[212px] flex flex-col justify-start space-y-2.5 animate-in fade-in duration-150">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold tracking-wide uppercase text-taupe block">
                          Audio Quality & Format
                        </span>
                        <span className="text-xs font-bold text-terracotta">
                          {selectedAudioQuality.label}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 content-start items-start">
                        {AUDIO_QUALITY_OPTIONS.slice(0, 4).map((opt) => {
                          const isSelected = selectedAudioQuality.id === opt.id;
                          const displaySublabel = opt.id === 'original' ? 'Source Audio' : opt.sublabel;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setSelectedAudioQuality(opt)}
                              className={`min-h-[84px] py-4 px-3 rounded-xl flex items-center justify-between gap-1.5 border transition-all duration-200 cursor-pointer text-left ${
                                isSelected
                                  ? 'bg-terracotta border-terracotta text-white shadow-ambient-sm ring-1 ring-terracotta'
                                  : 'bg-card hover:bg-[#FDFBF7] border-[#E7DEC9] text-espresso hover:border-[#D5C7AA] shadow-xs'
                              }`}
                            >
                              <div className="flex flex-col min-w-0 pr-0.5">
                                <span
                                  className={`text-xs sm:text-[13px] font-extrabold leading-tight whitespace-normal break-words ${
                                    isSelected ? 'text-white' : 'text-espresso'
                                  }`}
                                >
                                  {opt.label}
                                </span>
                                <span
                                  className={`text-[11px] font-semibold leading-tight whitespace-normal break-words mt-1 ${
                                    isSelected ? 'text-white/80' : 'text-taupe'
                                  }`}
                                >
                                  {displaySublabel}
                                </span>
                              </div>
                              <div
                                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all ${
                                  isSelected
                                    ? 'bg-white text-terracotta shadow-xs'
                                    : 'border border-[#D5C7AA] opacity-0'
                                }`}
                              >
                                {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Tab 3: Subtitles Tab */}
                  {format === 'subtitles' && (
                    <div className="bg-oatmeal/60 rounded-2xl p-4 border border-[#E7DEC9] min-h-[212px] flex flex-col justify-start space-y-2.5 animate-in fade-in duration-150">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <FileText className="w-4 h-4 text-forest" strokeWidth={2.3} />
                          <span className="text-xs font-bold tracking-wide uppercase text-taupe block">
                            Available Subtitle Tracks
                          </span>
                        </div>

                        {/* Format Toggle Pill: SRT vs TXT */}
                        <div className="flex items-center bg-card rounded-xl p-0.5 border border-[#E7DEC9] h-[32px]">
                          <button
                            type="button"
                            onClick={() => setSubFormat('srt')}
                            className={`h-full px-2.5 text-[11px] font-bold rounded-lg transition-all duration-200 cursor-pointer ${
                              subFormat === 'srt'
                                ? 'bg-espresso text-white shadow-sm'
                                : 'text-taupe hover:text-espresso'
                            }`}
                          >
                            SRT (Timed)
                          </button>
                          <button
                            type="button"
                            onClick={() => setSubFormat('txt')}
                            className={`h-full px-2.5 text-[11px] font-bold rounded-lg transition-all duration-200 cursor-pointer ${
                              subFormat === 'txt'
                                ? 'bg-espresso text-white shadow-sm'
                                : 'text-taupe hover:text-espresso'
                            }`}
                          >
                            TXT (Clean Script)
                          </button>
                        </div>
                      </div>

                      {/* Subtitle Track Cards or Centered Notification */}
                      {hasSubtitles ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-[148px] overflow-y-auto scrollbar-none pr-0.5 content-start items-start">
                          {/* Default Original / Native option */}
                          <button
                            type="button"
                            onClick={() => setSubLang('')}
                            className={`min-h-[72px] py-3.5 px-3.5 rounded-xl flex items-center justify-between gap-2 border transition-all duration-200 cursor-pointer text-left ${
                              subLang === ''
                                ? 'bg-terracotta border-terracotta text-white shadow-ambient-sm ring-1 ring-terracotta'
                                : 'bg-card hover:bg-[#FDFBF7] border-[#E7DEC9] text-espresso hover:border-[#D5C7AA] shadow-xs'
                            }`}
                          >
                            <div className="flex flex-col min-w-0">
                              <span
                                className={`text-sm font-extrabold leading-tight ${
                                  subLang === '' ? 'text-white' : 'text-espresso'
                                }`}
                              >
                                Original / Native
                              </span>
                              <span
                                className={`text-[11px] font-semibold leading-tight mt-1 ${
                                  subLang === '' ? 'text-white/80' : 'text-taupe'
                                }`}
                              >
                                Auto-detect track
                              </span>
                            </div>
                            <div
                              className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all ${
                                subLang === ''
                                  ? 'bg-white text-terracotta shadow-xs'
                                  : 'border border-[#D5C7AA] opacity-0'
                              }`}
                            >
                              {subLang === '' && <Check className="w-3 h-3 stroke-[3]" />}
                            </div>
                          </button>

                          {media.subtitleTracks?.map((track) => {
                            const isSelected = subLang === track.code;
                            return (
                              <button
                                key={track.code}
                                type="button"
                                onClick={() => setSubLang(track.code)}
                                className={`min-h-[72px] py-3.5 px-3.5 rounded-xl flex items-center justify-between gap-2 border transition-all duration-200 cursor-pointer text-left ${
                                  isSelected
                                    ? 'bg-terracotta border-terracotta text-white shadow-ambient-sm ring-1 ring-terracotta'
                                    : 'bg-card hover:bg-[#FDFBF7] border-[#E7DEC9] text-espresso hover:border-[#D5C7AA] shadow-xs'
                                }`}
                              >
                                <div className="flex flex-col min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className={`text-sm font-extrabold truncate ${
                                        isSelected ? 'text-white' : 'text-espresso'
                                      }`}
                                    >
                                      {track.name}
                                    </span>
                                    <span
                                      className={`text-[10px] font-bold uppercase ${
                                        isSelected ? 'text-white/80' : 'text-taupe'
                                      }`}
                                    >
                                      ({track.code})
                                    </span>
                                  </div>
                                  <span
                                    className={`text-[11px] font-semibold mt-1 truncate ${
                                      isSelected ? 'text-white/80' : 'text-taupe'
                                    }`}
                                  >
                                    {track.isAuto ? 'Auto-generated caption' : 'Original video subtitle'}
                                  </span>
                                </div>
                                <div
                                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all ${
                                    isSelected
                                      ? 'bg-white text-terracotta shadow-xs'
                                      : 'border border-[#D5C7AA] opacity-0'
                                  }`}
                                >
                                  {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="rounded-2xl bg-card border border-[#E7DEC9] p-4 flex items-center gap-3.5 shadow-xs my-auto">
                          <div className="w-9 h-9 rounded-xl bg-oatmeal border border-[#E7DEC9] flex items-center justify-center shrink-0">
                            <FileText className="w-5 h-5 text-taupe/70" />
                          </div>
                          <div>
                            <h4 className="text-sm font-bold text-espresso">
                              No Subtitles or Captions Available
                            </h4>
                            <p className="text-xs text-taupe mt-0.5">
                              This playlist does not provide any embedded or automatic closed captions.
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Tab 4: Thumbnail Tab */}
                  {format === 'thumbnail' && (
                    <div className="bg-oatmeal/60 rounded-2xl p-4 border border-[#E7DEC9] min-h-[212px] flex flex-col justify-start space-y-2.5 animate-in fade-in duration-150">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <ImageIcon className="w-4 h-4 text-terracotta" strokeWidth={2.3} />
                          <span className="text-xs font-bold tracking-wide uppercase text-taupe block">
                            Thumbnail Image Format
                          </span>
                        </div>
                        <span className="text-xs font-bold text-terracotta">
                          {thumbFormat === 'raw'
                            ? `ORIGINAL (${rawThumbExt})`
                            : thumbFormat.toUpperCase()}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 content-start items-start">
                        {thumbnailOptions.map((opt) => {
                          const isSelected = thumbFormat === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setThumbFormat(opt.id)}
                              className={`min-h-[84px] py-4 px-4 rounded-xl flex items-center justify-between gap-2 border transition-all duration-200 cursor-pointer text-left ${
                                isSelected
                                  ? 'bg-terracotta border-terracotta text-white shadow-ambient-sm ring-1 ring-terracotta'
                                  : 'bg-card hover:bg-[#FDFBF7] border-[#E7DEC9] text-espresso hover:border-[#D5C7AA] shadow-xs'
                              }`}
                            >
                              <div className="flex flex-col min-w-0">
                                <span
                                  className={`text-sm font-extrabold leading-tight ${
                                    isSelected ? 'text-white' : 'text-espresso'
                                  }`}
                                >
                                  {opt.label}
                                </span>
                                <span
                                  className={`text-[11px] font-semibold leading-tight mt-1 ${
                                    isSelected ? 'text-white/80' : 'text-taupe'
                                  }`}
                                >
                                  {opt.sublabel}
                                </span>
                              </div>
                              <div
                                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all ${
                                  isSelected
                                    ? 'bg-white text-terracotta shadow-xs'
                                    : 'border border-[#D5C7AA] opacity-0'
                                }`}
                              >
                                {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* 5. Destination & Bundle Summary Bar */}
                <div className="bg-oatmeal/60 rounded-2xl px-4 py-2.5 border border-[#E7DEC9] flex items-center justify-between gap-3 text-xs shadow-ambient-sm">
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-forest shrink-0" strokeWidth={2.3} />
                    <div className="flex items-center gap-1.5 truncate text-espresso font-semibold">
                      <span className="font-bold text-taupe">Folder:</span>
                      <span className="font-bold text-espresso font-mono truncate" title={effectiveSubfolder}>
                        .../{effectiveSubfolder}/
                      </span>
                      <span className="text-taupe">•</span>
                      <span className="font-bold text-taupe">Preview:</span>
                      <span className="font-bold text-espresso truncate" title={liveFilename}>
                        {liveFilename}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {isBundle ? (
                      <span className="px-2.5 py-0.5 rounded-lg bg-[#FAF4EB] border border-[#EADBCE] text-terracotta text-[11px] font-extrabold whitespace-nowrap">
                        Bundle ({activeBundleCount} files/video)
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-lg bg-card text-taupe text-[10px] font-bold border border-[#E7DEC9] uppercase">
                        Single File / Video
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              /* Custom File Naming Tab Panel (Fixed 480px Envelope to match Settings) */
              <div
                key="tab-naming"
                className="bg-oatmeal/60 rounded-2xl p-4 md:p-5 border border-[#E7DEC9] flex flex-col justify-between min-h-[480px] h-full transition-all duration-200 animate-in fade-in"
              >
                <div className="flex items-center justify-between gap-3 flex-wrap pb-2.5 border-b border-[#E7DEC9]/80 shrink-0">
                  <div>
                    <h3 className="text-sm md:text-base font-extrabold text-espresso">
                      Bulk File Naming Rules
                    </h3>
                    <p className="text-xs font-medium text-taupe mt-0.5">
                      Configure how each downloaded file in this playlist will be named.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="flex items-center bg-card rounded-2xl p-0.5 border border-[#E7DEC9] shadow-ambient-sm h-[40px]">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-taupe px-2">
                        Base:
                      </span>
                      <button
                        type="button"
                        onClick={() => setBaseNameMode('original')}
                        className={`h-full px-3 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer whitespace-nowrap ${
                          baseNameMode === 'original'
                            ? 'bg-espresso text-white shadow-sm'
                            : 'text-taupe hover:text-espresso'
                        }`}
                      >
                        Original Title
                      </button>
                      <button
                        type="button"
                        onClick={() => setBaseNameMode('custom')}
                        className={`h-full px-3 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer whitespace-nowrap ${
                          baseNameMode === 'custom'
                            ? 'bg-espresso text-white shadow-sm'
                            : 'text-taupe hover:text-espresso'
                        }`}
                      >
                        Custom Name
                      </button>
                    </div>

                    {hasCustomNaming && (
                      <button
                        type="button"
                        onClick={handleResetNaming}
                        className="text-xs font-bold text-terracotta hover:underline cursor-pointer px-1 py-1"
                      >
                        Reset Naming
                      </button>
                    )}
                  </div>
                </div>

                {/* Middle Block: Input Form + Naming Pattern Structure Card */}
                <div className="my-auto space-y-4 py-2">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                    <div className="col-span-12 md:col-span-4 space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-bold uppercase text-taupe">Prefix</label>
                        <span className="text-[10px] font-bold text-taupe">Auto-Number</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={prefix}
                          onChange={(e) => setPrefix(e.target.value)}
                          placeholder="e.g. Part_ or Track_"
                          className="w-full h-[44px] bg-white px-3 rounded-xl border border-[#E7DEC9] text-xs font-semibold text-espresso placeholder:text-taupe/50 focus:outline-none focus:border-terracotta/60 shadow-ambient-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setAutoNumber((v) => !v)}
                          title="Toggle 01, 02 auto-numbering"
                          className={`h-[44px] px-3.5 rounded-xl text-xs font-extrabold border transition-all duration-200 cursor-pointer flex items-center gap-1 shrink-0 whitespace-nowrap ${
                            autoNumber
                              ? 'bg-espresso text-white border-espresso shadow-ambient-sm'
                              : 'bg-white text-taupe border-[#E7DEC9] hover:text-espresso'
                          }`}
                        >
                          <Hash className="w-3.5 h-3.5" strokeWidth={2.3} />
                          <span>01</span>
                        </button>
                      </div>
                    </div>

                    <div className="col-span-12 md:col-span-5 space-y-1">
                      <label className="text-[11px] font-bold uppercase text-taupe block">Base Name</label>
                      {baseNameMode === 'custom' ? (
                        <input
                          type="text"
                          value={customBaseName}
                          onChange={(e) => setCustomBaseName(e.target.value)}
                          placeholder="e.g. My Video or Episode"
                          className="w-full h-[44px] bg-white px-3 rounded-xl border border-terracotta/50 focus:border-terracotta focus:ring-2 focus:ring-terracotta/20 text-xs font-semibold text-espresso placeholder:text-taupe/50 focus:outline-none shadow-ambient-sm"
                        />
                      ) : (
                        <div className="w-full h-[44px] bg-card px-3 rounded-xl border border-[#E7DEC9] text-xs font-semibold text-taupe truncate select-none shadow-ambient-sm flex items-center">
                          Each Video's Original Title
                        </div>
                      )}
                    </div>

                    <div className="col-span-12 md:col-span-3 space-y-1">
                      <label className="text-[11px] font-bold uppercase text-taupe block">Suffix</label>
                      <input
                        type="text"
                        value={suffix}
                        onChange={(e) => setSuffix(e.target.value)}
                        placeholder="e.g. _HD or _320k"
                        className="w-full h-[44px] bg-white px-3 rounded-xl border border-[#E7DEC9] text-xs font-semibold text-espresso placeholder:text-taupe/50 focus:outline-none focus:border-terracotta/60 shadow-ambient-sm"
                      />
                    </div>
                  </div>

                  {/* Clean Studio Batch Naming Structure Card */}
                  <div className="bg-card rounded-xl p-3.5 border border-[#E7DEC9] shadow-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-taupe">
                        Batch Pattern Structure
                      </span>
                      <span className="font-sans font-semibold text-sm text-terracotta">
                        {autoNumber ? '[Prefix][01]_[BaseName][Suffix].[ext]' : '[Prefix][BaseName][Suffix].[ext]'}
                      </span>
                    </div>
                    <p className="text-sm text-taupe leading-relaxed">
                      Each selected item in this playlist will be formatted automatically with sequential index numbers and your custom naming tokens.
                    </p>
                  </div>
                </div>

                {/* Bottom Block: Live Output Preview Bar */}
                <div className="bg-white rounded-2xl px-4 h-[44px] border border-[#EDE5D8] flex items-center gap-2.5 shadow-ambient-sm min-w-0 shrink-0">
                  <CheckCircle2 className="w-4 h-4 text-forest shrink-0" strokeWidth={2.3} />
                  <div className="flex items-center gap-2 text-xs md:text-sm font-semibold text-espresso min-w-0 truncate">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#E5ECE7] text-forest text-[11px] font-extrabold shrink-0">
                      <Folder className="w-3 h-3" strokeWidth={2.3} />
                      <span className="truncate max-w-[220px]">Folder: {effectiveSubfolder}</span>
                    </span>
                    <span className="text-taupe font-bold shrink-0">•</span>
                    <span className="text-taupe font-bold shrink-0">File:</span>
                    <span className="font-extrabold text-espresso truncate">
                      {liveFilename}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. Selection Controls & Playlist Items List */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-2 mb-1">
          <button
            type="button"
            onClick={toggleAll}
            className="flex items-center gap-2 px-3 py-1.5 bg-oatmeal hover:bg-[#EAE2D5] active:scale-[0.98] text-espresso font-bold text-xs rounded-xl border border-[#E7DEC9] shadow-ambient-sm transition-all duration-200 cursor-pointer whitespace-nowrap"
          >
            {allSelected ? (
              <CheckSquare className="w-4 h-4 text-forest shrink-0" strokeWidth={2.3} />
            ) : (
              <Square className="w-4 h-4 text-taupe shrink-0" strokeWidth={2.3} />
            )}
            <span className="whitespace-nowrap">{allSelected ? 'Deselect All' : 'Select All'}</span>
          </button>

          <span className="text-xs font-bold text-taupe whitespace-nowrap">
            <strong className="text-espresso font-extrabold">{selectedCount}</strong> of {items.length} selected
          </span>
        </div>

        <div className="space-y-2 max-h-[380px] overflow-y-auto scrollbar-none pr-1">
          {items.map((item, index) => {
            const isChecked = Boolean(item.selected);
            const padIdx = String(index + 1).padStart(2, '0');

            return (
              <div
                key={item.id}
                onClick={() => toggleItem(item.id)}
                className={`bg-card rounded-2xl p-3 border transition-all duration-200 flex items-center gap-3 cursor-pointer shadow-ambient-sm ${
                  isChecked
                    ? 'border-terracotta/40 bg-card'
                    : 'border-[#EDE5D8] opacity-80 hover:opacity-100 hover:border-[#E0D5C3]'
                }`}
              >
                <div
                  className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-all duration-200 ${
                    isChecked
                      ? 'bg-terracotta text-white shadow-sm'
                      : 'bg-oatmeal border border-[#D5C7AA]'
                  }`}
                >
                  {isChecked && <Check className="w-3.5 h-3.5" strokeWidth={2.5} />}
                </div>

                <span className="text-xs font-extrabold text-taupe shrink-0 w-6 text-center">
                  #{padIdx}
                </span>

                <div className="w-20 aspect-video bg-oatmeal rounded-xl overflow-hidden shrink-0 relative border border-[#E7DEC9]">
                  {item.thumbnail ? (
                    <img
                      src={item.thumbnail}
                      alt={item.title}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[10px] font-bold text-taupe">
                      Video
                    </div>
                  )}
                  {item.durationString && (
                    <div className="absolute bottom-1 right-1 bg-espresso text-white text-[9px] font-extrabold px-1 rounded shadow-sm">
                      {item.durationString}
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <h4 className="text-xs md:text-sm font-extrabold text-espresso truncate">
                    {item.title}
                  </h4>
                  <p className="text-[11px] font-medium text-taupe truncate mt-0.5">
                    {item.channel}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
