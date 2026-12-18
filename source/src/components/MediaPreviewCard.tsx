import React, { useState, useEffect, useMemo } from 'react';
import {
  Download,
  Music,
  ImageIcon,
  FileText,
  Check,
  X,
  FileEdit,
  RotateCcw,
  Folder,
  Scissors,
  Film,
  Clock,
  Globe,
  Copy,
  ArrowUpRight,
} from 'lucide-react';
import {
  MediaInfo,
  MediaResolution,
  SubtitleTrack,
  SubtitleFormat,
  ThumbnailFormat,
  AppConfig,
  STANDARD_RESOLUTIONS,
  AUDIO_QUALITY_OPTIONS,
  AudioQualityOption,
} from '../types';

export interface ActionTrigger {
  type: 'video' | 'audio' | 'thumbnail' | 'subtitles';
  resolution?: MediaResolution;
  audioQuality?: AudioQualityOption;
  subtitleFormat?: SubtitleFormat;
  subtitleLang?: string;
  thumbnailFormat?: ThumbnailFormat;
  customFileName?: string;
  startTime?: string;
  endTime?: string;
  isSegment?: boolean;
  subfolder?: string;
}

interface MediaPreviewCardProps {
  media: MediaInfo;
  config?: AppConfig;
  onSelectFolder?: () => void;
  onAction: (actions: ActionTrigger[] | ActionTrigger) => void;
  onClear: () => void;
  onToast?: (message: string, type?: 'info' | 'error' | 'success') => void;
}

function sanitizeForInput(title: string): string {
  return title
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatTime(seconds: number): string {
  if (!seconds || isNaN(seconds) || seconds <= 0) return '00:00';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const pad = (n: number) => n.toString().padStart(2, '0');
  if (h > 0) {
    return `${pad(h)}:${pad(m)}:${pad(s)}`;
  }
  return `${pad(m)}:${pad(s)}`;
}

function parseTimeToSeconds(timeStr: string): number {
  if (!timeStr) return 0;
  const parts = timeStr.trim().split(':').map((p) => parseInt(p, 10));
  if (parts.some((p) => isNaN(p) || p < 0)) return -1;
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  if (parts.length === 1) {
    return parts[0];
  }
  return -1;
}

function formatHumanDuration(seconds: number): string {
  if (!seconds || isNaN(seconds) || seconds <= 0) return '0 sec';
  const totalSec = Math.round(seconds);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;

  const parts: string[] = [];
  if (h > 0) {
    parts.push(`${h} hr`);
  }
  if (m > 0) {
    parts.push(`${m} min`);
  }
  if (s > 0 || parts.length === 0) {
    parts.push(`${s} sec`);
  }
  return parts.join(' ');
}

export type PlatformType =
  | 'youtube'
  | 'facebook'
  | 'instagram'
  | 'twitter'
  | 'tiktok'
  | 'vimeo'
  | 'twitch'
  | 'reddit'
  | 'generic';

export function detectPlatform(url: string): { platform: PlatformType; name: string } {
  if (!url) return { platform: 'generic', name: 'Web' };
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.includes('youtube.com') || host.includes('youtu.be')) {
      return { platform: 'youtube', name: 'YouTube' };
    }
    if (host.includes('facebook.com') || host.includes('fb.watch')) {
      return { platform: 'facebook', name: 'Facebook' };
    }
    if (host.includes('instagram.com')) {
      return { platform: 'instagram', name: 'Instagram' };
    }
    if (host.includes('twitter.com') || host.includes('x.com')) {
      return { platform: 'twitter', name: 'X' };
    }
    if (host.includes('tiktok.com')) {
      return { platform: 'tiktok', name: 'TikTok' };
    }
    if (host.includes('vimeo.com')) {
      return { platform: 'vimeo', name: 'Vimeo' };
    }
    if (host.includes('twitch.tv')) {
      return { platform: 'twitch', name: 'Twitch' };
    }
    if (host.includes('reddit.com') || host.includes('redd.it')) {
      return { platform: 'reddit', name: 'Reddit' };
    }
    return { platform: 'generic', name: host.replace(/^www\./, '') };
  } catch {
    return { platform: 'generic', name: 'Web' };
  }
}

export const PlatformIcon: React.FC<{ platform: PlatformType; className?: string }> = ({
  platform,
  className = 'w-5 h-5',
}) => {
  switch (platform) {
    case 'youtube':
      return (
        <svg viewBox="0 0 24 24" className={`fill-current text-[#FF0000] shrink-0 ${className}`} aria-label="YouTube">
          <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
        </svg>
      );
    case 'facebook':
      return (
        <svg viewBox="0 0 24 24" className={`fill-current text-[#1877F2] shrink-0 ${className}`} aria-label="Facebook">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
        </svg>
      );
    case 'instagram':
      return (
        <svg viewBox="0 0 24 24" className={`fill-current text-[#E4405F] shrink-0 ${className}`} aria-label="Instagram">
          <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
        </svg>
      );
    case 'twitter':
      return (
        <svg viewBox="0 0 24 24" className={`fill-current text-espresso shrink-0 ${className}`} aria-label="X">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      );
    case 'tiktok':
      return (
        <svg viewBox="0 0 24 24" className={`fill-current text-espresso shrink-0 ${className}`} aria-label="TikTok">
          <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.24 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
        </svg>
      );
    case 'vimeo':
      return (
        <svg viewBox="0 0 24 24" className={`fill-current text-[#1AB7EA] shrink-0 ${className}`} aria-label="Vimeo">
          <path d="M23.977 6.416c-.105 2.338-1.739 5.543-4.894 9.609-3.268 4.247-6.026 6.37-8.29 6.37-1.409 0-2.578-1.294-3.553-3.881L5.322 11.4C4.603 8.816 3.834 7.522 3.01 7.522c-.179 0-.806.378-1.881 1.132L0 7.197c1.185-1.044 2.351-2.083 3.501-3.118 1.572-1.355 2.753-2.075 3.542-2.159 1.875-.181 3.031.966 3.469 3.441.469 2.65.797 4.3 1.012 4.954.629 2.977 1.341 4.467 2.136 4.467.614 0 1.536-.975 2.766-2.924 1.23-1.95 1.879-3.435 1.948-4.457.119-1.576-.445-2.364-1.693-2.364-.614 0-1.267.142-1.957.426 1.264-4.14 3.684-6.146 7.256-6.017 2.656.096 3.916 1.621 3.774 4.568z" />
        </svg>
      );
    case 'twitch':
      return (
        <svg viewBox="0 0 24 24" className={`fill-current text-[#9146FF] shrink-0 ${className}`} aria-label="Twitch">
          <path d="M2.149 0l-1.612 4.119v16.8h5.9v3.081h3.226l3.044-3.081h4.654L23.463 14.8V0H2.149zm19.164 13.72l-3.225 3.225h-5.011l-3.044 3.081v-3.081H5.726V2.059h15.587V13.72zM17.55 6.002h-2.149v6.002h2.149V6.002zm-5.726 0H9.675v6.002h2.149V6.002z" />
        </svg>
      );
    case 'reddit':
      return (
        <svg viewBox="0 0 24 24" className={`fill-current text-[#FF4500] shrink-0 ${className}`} aria-label="Reddit">
          <path d="M12 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm5.01 4.744c.688 0 1.25.561 1.25 1.249a1.25 1.25 0 0 1-2.498.056l-2.597-.547-.8 3.747c1.824.07 3.48.632 4.674 1.488.308-.309.73-.491 1.207-.491.968 0 1.754.786 1.754 1.754 0 .716-.435 1.333-1.01 1.614a3.111 3.111 0 0 1 .042.52c0 2.694-3.13 4.87-7.004 4.87-3.874 0-7.004-2.176-7.004-4.87 0-.183.015-.366.043-.534A1.748 1.748 0 0 1 4.028 12c0-.968.786-1.754 1.754-1.754.463 0 .898.196 1.207.49 1.207-.883 2.878-1.43 4.744-1.487l.885-4.182a.342.342 0 0 1 .14-.197.35.35 0 0 1 .238-.042l2.906.617a1.214 1.214 0 0 1 1.108-.703zM9.25 12C8.561 12 8 12.562 8 13.25c0 .687.561 1.248 1.25 1.248.687 0 1.248-.561 1.248-1.249 0-.688-.561-1.249-1.249-1.249zm5.5 0c-.687 0-1.248.561-1.248 1.25 0 .687.561 1.248 1.249 1.248.688 0 1.249-.561 1.249-1.249 0-.687-.562-1.249-1.25-1.249zm-5.466 3.99a.327.327 0 0 0-.231.094.33.33 0 0 0 0 .463c.842.842 2.484.913 2.961.913.477 0 2.105-.056 2.961-.913a.361.361 0 0 0 .029-.463.33.33 0 0 0-.464 0c-.547.533-1.684.73-2.512.73-.828 0-1.979-.197-2.512-.73a.326.326 0 0 0-.232-.095z" />
        </svg>
      );
    default:
      return <Globe className={`text-taupe shrink-0 ${className}`} />;
  }
};


export const MediaPreviewCard: React.FC<MediaPreviewCardProps> = ({
  media,
  config,
  onSelectFolder,
  onAction,
  onClear,
  onToast,
}) => {
  // 4-Tab Switcher State: 'video' | 'audio' | 'subtitles' | 'thumbnail'
  const [activeTab, setActiveTab] = useState<'video' | 'audio' | 'subtitles' | 'thumbnail'>('video');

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

  // Multi-File Bundle Selection State
  const [bundleSelections, setBundleSelections] = useState<{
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

  // Video Options
  const [selectedResolution, setSelectedResolution] = useState<MediaResolution>(
    STANDARD_RESOLUTIONS[0] // Best
  );

  // Audio Options
  const [selectedAudioQuality, setSelectedAudioQuality] = useState<AudioQualityOption>(
    AUDIO_QUALITY_OPTIONS[0] // Best (320kbps)
  );

  // Subtitle Options
  const [subFormat, setSubFormat] = useState<SubtitleFormat>('srt');
  const [selectedSubTrack, setSelectedSubTrack] = useState<SubtitleTrack | null>(null);

  // Thumbnail Options
  const [selectedThumbFormat, setSelectedThumbFormat] = useState<ThumbnailFormat>('raw');

  // Time Range / Custom Segment Trimmer State
  const [segmentMode, setSegmentMode] = useState<'full' | 'clip'>('full');
  const [startTime, setStartTime] = useState('00:00');
  const initialDurationStr =
    media.durationString || (media.duration ? formatTime(media.duration) : '00:00');
  const [endTime, setEndTime] = useState(initialDurationStr);

  // Inline Editable "Save File As" state pre-filled with sanitized title
  const originalSanitized = sanitizeForInput(media.title);
  const [customFileName, setCustomFileName] = useState(originalSanitized);

  const resolutions =
    media.resolutions && media.resolutions.length > 0
      ? media.resolutions
      : STANDARD_RESOLUTIONS;

  const subtitleTracks = media.subtitleTracks || [];
  const hasSubtitles = subtitleTracks.length > 0 || media.hasSubtitles;

  // Auto pre-select highest available resolution on media load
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

  // Pre-select first authentic subtitle track (prefer original uploader over auto)
  useEffect(() => {
    if (media.subtitleTracks && media.subtitleTracks.length > 0) {
      const originalTrack = media.subtitleTracks.find((t) => !t.isAuto);
      setSelectedSubTrack(originalTrack || media.subtitleTracks[0]);
    } else if (media.subtitles && media.subtitles.length > 0) {
      const firstCode = media.subtitles[0];
      setSelectedSubTrack({
        code: firstCode,
        name: firstCode.toUpperCase(),
        isAuto: false,
      });
    } else {
      setSelectedSubTrack(null);
    }
  }, [media.id, media.subtitleTracks, media.subtitles]);

  // Sync state if media changes
  useEffect(() => {
    setCustomFileName(sanitizeForInput(media.title));
    setSegmentMode('full');
    setStartTime('00:00');
    setEndTime(media.durationString || (media.duration ? formatTime(media.duration) : '00:00'));
    setBundleSelections({
      video: true,
      audio: false,
      subtitles: false,
      thumbnail: false,
    });
  }, [media.id, media.title, media.duration, media.durationString]);

  const handleResetName = () => {
    setCustomFileName(originalSanitized);
  };

  const getEffectiveFileName = () => {
    return customFileName.trim() || originalSanitized;
  };

  // Live dynamic duration readout badge computation
  const calculateLiveDuration = (): string => {
    if (segmentMode === 'full') {
      return `Duration: ${media.durationString || formatTime(media.duration || 0)}`;
    }
    const sSec = parseTimeToSeconds(startTime);
    const eSec = parseTimeToSeconds(endTime);
    if (sSec >= 0 && eSec > sSec) {
      return `Clip: ${formatTime(eSec - sSec)}`;
    }
    return 'Clip: --:--';
  };


  // Count active bundle items
  const activeCount =
    Number(bundleSelections.video) +
    Number(bundleSelections.audio) +
    Number(hasSubtitles && bundleSelections.subtitles) +
    Number(bundleSelections.thumbnail);

  // Tab Download Inclusion Toggle
  const handleToggleTabInclusion = (
    key: 'video' | 'audio' | 'subtitles' | 'thumbnail',
    e?: React.MouseEvent
  ) => {
    if (e) e.stopPropagation();
    if (key === 'subtitles' && !hasSubtitles) {
      onToast?.('No subtitles available for this media', 'error');
      return;
    }
    const isCurrentlyChecked = bundleSelections[key];
    if (isCurrentlyChecked && activeCount <= 1) {
      onToast?.('At least one file type must remain selected', 'info');
      return;
    }
    const nextChecked = !isCurrentlyChecked;
    setBundleSelections((prev) => ({
      ...prev,
      [key]: nextChecked,
    }));
    if (nextChecked) {
      setActiveTab(key);
    }
  };

  // Helper states and calculations for Proposal 1 Left Column
  const [copied, setCopied] = useState(false);
  const handleCopyUrl = () => {
    if (!media.url) return;
    navigator.clipboard.writeText(media.url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    onToast?.('Source link copied to clipboard', 'info');
  };

  const platformInfo = useMemo(() => {
    return detectPlatform(media.url || '');
  }, [media.url]);

  const effectiveDurationSec = useMemo(() => {
    if (typeof media.duration === 'number' && media.duration > 0) {
      return media.duration;
    }
    if (media.durationString) {
      const parsed = parseTimeToSeconds(media.durationString);
      if (parsed > 0) return parsed;
    }
    return 0;
  }, [media.duration, media.durationString]);

  const humanDuration = useMemo(() => {
    return formatHumanDuration(effectiveDurationSec);
  }, [effectiveDurationSec]);

  const captionsStatus = useMemo(() => {
    if (hasSubtitles) {
      if (subtitleTracks.length > 0) {
        return `${subtitleTracks.length} Available`;
      }
      return 'Available';
    }
    return 'Not Available';
  }, [hasSubtitles, subtitleTracks.length]);

  const highestResLabel = useMemo(() => {
    const available = (media.resolutions || []).filter((r) => r.height > 0);
    if (available.length === 0) return 'Best Quality';
    const max = Math.max(...available.map((r) => r.height));
    if (max >= 4320) return '8K Ultra HD';
    if (max >= 2160) return '4K Ultra HD';
    if (max >= 1440) return '2K QHD';
    if (max >= 1080) return '1080p FHD';
    if (max >= 720) return '720p HD';
    return `${max}p`;
  }, [media.resolutions]);

  // Smart Auto-Check Handlers for Right Column interactions
  const handleSelectResolution = (res: MediaResolution) => {
    setSelectedResolution(res);
    setBundleSelections((prev) => ({ ...prev, video: true }));
  };

  const handleSelectAudioQuality = (opt: AudioQualityOption) => {
    setSelectedAudioQuality(opt);
    setBundleSelections((prev) => ({ ...prev, audio: true }));
  };

  const handleSelectSubtitleTrack = (track: SubtitleTrack) => {
    setSelectedSubTrack(track);
    setBundleSelections((prev) => ({ ...prev, subtitles: true }));
  };

  const handleSelectSubtitleFormat = (fmt: SubtitleFormat) => {
    setSubFormat(fmt);
    if (hasSubtitles) {
      setBundleSelections((prev) => ({ ...prev, subtitles: true }));
    }
  };

  const handleSelectThumbnailFormat = (fmt: ThumbnailFormat) => {
    setSelectedThumbFormat(fmt);
    setBundleSelections((prev) => ({ ...prev, thumbnail: true }));
  };


  // Primary Download CTA handler with validation
  const handleExecuteDownload = () => {
    if (activeCount === 0) {
      onToast?.('Please select at least one file type to download.', 'info');
      return;
    }

    let effectiveStart: string | undefined = undefined;
    let effectiveEnd: string | undefined = undefined;

    if (segmentMode === 'clip' && (bundleSelections.video || bundleSelections.audio)) {
      const sSec = parseTimeToSeconds(startTime);
      const eSec = parseTimeToSeconds(endTime);

      if (sSec < 0 || eSec < 0) {
        onToast?.('Invalid time format. Please use MM:SS or HH:MM:SS (e.g. 00:30, 02:45)', 'error');
        return;
      }
      if (sSec >= eSec) {
        onToast?.('Start Time must be earlier than End Time.', 'error');
        return;
      }
      if (media.duration > 0 && eSec > media.duration + 5) {
        onToast?.(
          `End Time exceeds media duration (${media.durationString || formatTime(media.duration)}).`,
          'error'
        );
        return;
      }

      effectiveStart = startTime.trim();
      effectiveEnd = endTime.trim();
    }

    const subfolder = activeCount >= 2 ? getEffectiveFileName() : undefined;
    const actions: ActionTrigger[] = [];

    if (bundleSelections.video) {
      actions.push({
        type: 'video',
        resolution: selectedResolution,
        customFileName: getEffectiveFileName(),
        startTime: effectiveStart,
        endTime: effectiveEnd,
        isSegment: segmentMode === 'clip',
        subfolder,
      });
    }

    if (bundleSelections.audio) {
      actions.push({
        type: 'audio',
        audioQuality: selectedAudioQuality,
        customFileName: getEffectiveFileName(),
        startTime: effectiveStart,
        endTime: effectiveEnd,
        isSegment: segmentMode === 'clip',
        subfolder,
      });
    }

    if (hasSubtitles && bundleSelections.subtitles) {
      actions.push({
        type: 'subtitles',
        subtitleFormat: subFormat,
        subtitleLang: selectedSubTrack?.code || '',
        customFileName: getEffectiveFileName(),
        subfolder,
      });
    }

    if (bundleSelections.thumbnail) {
      actions.push({
        type: 'thumbnail',
        thumbnailFormat: selectedThumbFormat,
        customFileName: getEffectiveFileName(),
        subfolder,
      });
    }

    onAction(actions);
  };

  return (
    <div className="w-full max-w-[1140px] mx-auto bg-card rounded-3xl p-5 md:p-6 border border-[#EDE5D8] shadow-ambient-lg animate-in fade-in zoom-in-95 duration-200 overflow-hidden">
      {/* Header Bar with Channel & Dismiss */}
      <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-[#F2ECE1]">
        <div className="flex items-center gap-2.5">
          <span className="px-3.5 py-1 rounded-full bg-oatmeal text-espresso text-xs font-bold tracking-wide border border-[#E7DEC9]">
            {media.channel}
          </span>
          <span className="text-xs font-medium text-taupe">• Verified Media</span>
        </div>

        <button
          onClick={onClear}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-taupe hover:text-espresso rounded-xl hover:bg-oatmeal active:scale-[0.95] transition-colors cursor-pointer"
          aria-label="Close Preview"
        >
          <X className="w-4 h-4" strokeWidth={2.3} />
          <span>Clear</span>
        </button>
      </div>

      {/* Main 2-Column Balanced Body */}
      <div className="flex flex-col lg:flex-row gap-5 lg:gap-7 items-stretch w-full">
        {/* Left Column: Media Preview + Video Info Block + Primary Action */}
        <div className="w-full lg:w-[380px] shrink-0 flex flex-col justify-between">
          {/* Top Block: Thumbnail & Title Info */}
          <div className="flex flex-col gap-3">
            {/* Thumbnail image with duration badge */}
            <div className="w-full aspect-video relative rounded-2xl overflow-hidden shadow-ambient-sm bg-oatmeal border border-[#E7DEC9] group">
              {media.thumbnail ? (
                <img
                  src={media.thumbnail}
                  alt={media.title}
                  className="w-full h-full object-cover select-none transition-transform duration-300 group-hover:scale-105"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-taupe font-bold text-sm">
                  No Preview
                </div>
              )}

              {media.durationString && (
                <div className="absolute bottom-2.5 right-2.5 bg-espresso/90 backdrop-blur-xs text-white text-[11px] font-bold px-2 py-0.5 rounded-lg shadow-md select-none font-sans">
                  {media.durationString}
                </div>
              )}
            </div>

            {/* Metadata Block: Refined Title & Channel Tag */}
            <div className="flex flex-col gap-1.5 justify-start pt-0.5">
              <h2
                className="text-base md:text-lg font-extrabold text-[#1E1B18] leading-snug line-clamp-2 select-text tracking-tight"
                title={media.title}
              >
                {media.title}
              </h2>
              <div className="flex items-center gap-2 text-sm font-medium text-taupe flex-wrap">
                <span className="truncate max-w-[220px] text-espresso font-bold">{media.channel}</span>
                <span className="text-taupe/60">•</span>
                <span className="text-taupe font-medium">Single Media</span>
              </div>
            </div>
          </div>

          {/* Middle Block: VIDEO INFO Studio Section */}
          <div className="flex flex-col gap-3.5 my-auto pt-4 pb-2">
            {/* Studio Section Header: VIDEO INFO */}
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-bold tracking-wider uppercase text-taupe flex items-center gap-1.5 shrink-0">
                <Film className="w-4 h-4 text-espresso" strokeWidth={2.3} />
                <span>Video Info</span>
              </span>
              <div className="flex-1 h-px bg-[#EDE5D8]" />
            </div>

            {/* Editorial Metadata Row (Marker 6) */}
            <div className="flex items-center justify-between py-3 border-y border-[#EDE5D8] px-0.5">
              <div className="flex flex-col min-w-0 pr-2 text-left">
                <span className="text-[11px] font-bold uppercase tracking-wider text-taupe leading-none">
                  Max Quality
                </span>
                <span className="text-[15px] font-bold text-espresso truncate mt-1">
                  {highestResLabel}
                </span>
              </div>
              <div className="h-7 w-px bg-[#E7DEC9] shrink-0" />
              <div className="flex flex-col min-w-0 px-2 text-center">
                <span className="text-[11px] font-bold uppercase tracking-wider text-taupe leading-none">
                  Duration
                </span>
                <span
                  className="text-[15px] font-bold text-espresso truncate mt-1 font-sans"
                  title={humanDuration}
                >
                  {humanDuration}
                </span>
              </div>
              <div className="h-7 w-px bg-[#E7DEC9] shrink-0" />
              <div className="flex flex-col min-w-0 pl-2 text-right">
                <span className="text-[11px] font-bold uppercase tracking-wider text-taupe leading-none">
                  Captions
                </span>
                <span className="text-[15px] font-bold text-espresso truncate mt-1">
                  {captionsStatus}
                </span>
              </div>
            </div>

            {/* Clean Card-Less Source Row (Marker 7) */}
            <div className="flex items-center justify-between py-1 px-0.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <PlatformIcon platform={platformInfo.platform} className="w-5 h-5" />
                <span className="text-sm font-semibold text-espresso truncate" title={platformInfo.name}>
                  {platformInfo.name}
                </span>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <a
                  href={media.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 text-sm font-semibold text-terracotta hover:text-terracotta-hover transition-colors"
                  title="Open original link in browser"
                >
                  <span>Original Link</span>
                  <ArrowUpRight className="w-4 h-4" strokeWidth={2.3} />
                </a>

                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="w-9 h-9 flex items-center justify-center rounded-xl bg-card hover:bg-oatmeal text-taupe hover:text-espresso border border-[#E7DEC9] shadow-xs active:scale-95 transition-all cursor-pointer"
                  title={copied ? 'Copied to clipboard' : 'Copy original link'}
                >
                  {copied ? (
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
            {/* Primary Action Button */}
            <button
              type="button"
              disabled={activeCount === 0}
              onClick={handleExecuteDownload}
              className={`w-full h-[52px] flex items-center justify-center gap-2.5 px-4 font-extrabold text-sm md:text-base rounded-2xl shadow-ambient-sm transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                activeCount === 0
                  ? 'bg-oatmeal text-taupe cursor-not-allowed border border-[#E7DEC9]'
                  : 'bg-terracotta hover:bg-terracotta-hover active:scale-[0.98] text-white cursor-pointer'
              }`}
            >
              {segmentMode === 'clip' && (bundleSelections.video || bundleSelections.audio) ? (
                <Scissors className="w-5 h-5 shrink-0" strokeWidth={2.3} />
              ) : (
                <Download className="w-5 h-5 shrink-0" strokeWidth={2.3} />
              )}
              <span className="truncate">Download</span>
            </button>
          </div>
        </div>

        {/* Right Column: 5 Stacked Sections with Exact 12px (gap-3) Studio Rhythm */}
        <div className="flex-1 min-w-0 w-full flex flex-col gap-3">
          {/* 1. Save File As (Marker 1) */}
          <div className="bg-oatmeal/60 rounded-2xl p-4 border border-[#E7DEC9] space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="save-file-as"
                className="text-xs font-bold tracking-wide text-taupe flex items-center gap-2"
              >
                <FileEdit className="w-[18px] h-[18px] text-espresso" strokeWidth={2.3} />
                <span>Save File As</span>
              </label>

              {customFileName !== originalSanitized && (
                <button
                  type="button"
                  onClick={handleResetName}
                  className="text-xs font-bold text-terracotta hover:underline flex items-center gap-1 cursor-pointer transition-all duration-200"
                  title="Reset to original video title"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Name</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 bg-card rounded-xl px-4 h-11 border border-[#E7DEC9] focus-within:border-terracotta/60 shadow-sm transition-all duration-200">
              <input
                id="save-file-as"
                type="text"
                value={customFileName}
                onChange={(e) => setCustomFileName(e.target.value)}
                placeholder="Enter custom file name..."
                className="w-full bg-transparent text-sm font-medium text-espresso placeholder:text-taupe/50 focus:outline-none selection:bg-terracotta/20 min-w-0 font-sans"
              />
              <span className="text-xs font-bold text-taupe shrink-0 select-none">
                .{activeTab === 'video'
                  ? 'mp4'
                  : activeTab === 'audio'
                  ? selectedAudioQuality.format === 'original'
                    ? (media.bestAudioExt || 'm4a')
                    : selectedAudioQuality.format
                  : activeTab === 'subtitles'
                  ? subFormat
                  : selectedThumbFormat === 'raw'
                  ? (media.rawThumbnailExt || 'webp')
                  : selectedThumbFormat}
              </span>
            </div>
          </div>

          {/* 2. Destination Folder Control (Marker 2) */}
          {config && onSelectFolder && (
            <div className="min-h-[64px] p-4 bg-oatmeal/60 rounded-2xl border border-[#E7DEC9] flex items-center justify-between shadow-ambient-sm gap-3">
              <div className="flex items-center gap-3 truncate text-xs font-extrabold text-espresso min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#E5ECE7] text-forest flex items-center justify-center shrink-0">
                  <Folder className="w-[18px] h-[18px]" strokeWidth={2.3} />
                </div>
                <div className="text-left truncate min-w-0">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-taupe leading-none block">
                    Save Destination {activeCount >= 2 && <span className="text-terracotta font-extrabold">• Subfolder</span>}
                  </span>
                  <span
                    className="text-xs md:text-sm font-bold text-espresso truncate block mt-1"
                    title={activeCount >= 2 ? `${config.downloadPath}\\${getEffectiveFileName()}` : config.downloadPath}
                  >
                    {config.downloadPath}
                    {activeCount >= 2 ? ` \\ ${getEffectiveFileName()}` : ''}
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

          {/* 3. 4-Segment Switcher with Integrated Bundle Checkboxes (Marker 3) */}
          <div className="grid grid-cols-4 bg-oatmeal rounded-2xl p-1.5 border border-[#E7DEC9] shadow-ambient-sm min-h-[54px] w-full gap-1.5">
            {/* Tab 1: Video */}
            <div
              onClick={() => setActiveTab('video')}
              className={`h-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer select-none ${
                activeTab === 'video'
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
                aria-checked={bundleSelections.video}
                onClick={(e) => handleToggleTabInclusion('video', e)}
                title={
                  bundleSelections.video
                    ? 'Include Video in download queue (Click to exclude)'
                    : 'Include Video in download queue (Click to include)'
                }
                className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition-all cursor-pointer ${
                  bundleSelections.video
                    ? 'bg-terracotta border-terracotta text-white shadow-xs'
                    : activeTab === 'video'
                    ? 'border-white/40 bg-white/10 hover:border-white/70'
                    : 'border-[#D5C7AA] bg-card hover:border-terracotta/50'
                }`}
              >
                {bundleSelections.video && <Check className="w-3 h-3 stroke-[3]" />}
              </button>
            </div>

            {/* Tab 2: Audio */}
            <div
              onClick={() => setActiveTab('audio')}
              className={`h-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer select-none ${
                activeTab === 'audio'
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
                aria-checked={bundleSelections.audio}
                onClick={(e) => handleToggleTabInclusion('audio', e)}
                title={
                  bundleSelections.audio
                    ? 'Include Audio in download queue (Click to exclude)'
                    : 'Include Audio in download queue (Click to include)'
                }
                className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition-all cursor-pointer ${
                  bundleSelections.audio
                    ? 'bg-terracotta border-terracotta text-white shadow-xs'
                    : activeTab === 'audio'
                    ? 'border-white/40 bg-white/10 hover:border-white/70'
                    : 'border-[#D5C7AA] bg-card hover:border-terracotta/50'
                }`}
              >
                {bundleSelections.audio && <Check className="w-3 h-3 stroke-[3]" />}
              </button>
            </div>

            {/* Tab 3: Subtitles */}
            <div
              onClick={() => setActiveTab('subtitles')}
              className={`h-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer select-none ${
                activeTab === 'subtitles'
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
                aria-checked={bundleSelections.subtitles && hasSubtitles}
                onClick={(e) => handleToggleTabInclusion('subtitles', e)}
                title={
                  !hasSubtitles
                    ? 'No subtitles available for this media'
                    : bundleSelections.subtitles
                    ? 'Include Subtitles in download queue (Click to exclude)'
                    : 'Include Subtitles in download queue (Click to include)'
                }
                className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition-all ${
                  !hasSubtitles
                    ? 'opacity-40 cursor-not-allowed border-[#D5C7AA] bg-card/40'
                    : bundleSelections.subtitles
                    ? 'bg-terracotta border-terracotta text-white shadow-xs cursor-pointer'
                    : activeTab === 'subtitles'
                    ? 'border-white/40 bg-white/10 hover:border-white/70 cursor-pointer'
                    : 'border-[#D5C7AA] bg-card hover:border-terracotta/50 cursor-pointer'
                }`}
              >
                {bundleSelections.subtitles && hasSubtitles && (
                  <Check className="w-3 h-3 stroke-[3]" />
                )}
              </button>
            </div>

            {/* Tab 4: Thumbnail */}
            <div
              onClick={() => setActiveTab('thumbnail')}
              className={`h-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer select-none ${
                activeTab === 'thumbnail'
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
                aria-checked={bundleSelections.thumbnail}
                onClick={(e) => handleToggleTabInclusion('thumbnail', e)}
                title={
                  bundleSelections.thumbnail
                    ? 'Include Thumbnail in download queue (Click to exclude)'
                    : 'Include Thumbnail in download queue (Click to include)'
                }
                className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition-all cursor-pointer ${
                  bundleSelections.thumbnail
                    ? 'bg-terracotta border-terracotta text-white shadow-xs'
                    : activeTab === 'thumbnail'
                    ? 'border-white/40 bg-white/10 hover:border-white/70'
                    : 'border-[#D5C7AA] bg-card hover:border-terracotta/50'
                }`}
              >
                {bundleSelections.thumbnail && <Check className="w-3 h-3 stroke-[3]" />}
              </button>
            </div>
          </div>

          {/* 4. Quality/Option Panel (Marker 4 - Fixed-Envelope Zero-Jump) */}
          <div className="min-h-[212px]">
            {/* Tab 1: Video Tab */}
            {activeTab === 'video' && (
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
                        onClick={() => handleSelectResolution(res)}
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
            {activeTab === 'audio' && (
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
                        onClick={() => handleSelectAudioQuality(opt)}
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
            {activeTab === 'subtitles' && (
              <div className="bg-oatmeal/60 rounded-2xl p-4 border border-[#E7DEC9] min-h-[212px] flex flex-col justify-start space-y-2.5 animate-in fade-in duration-150">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-forest" strokeWidth={2.3} />
                    <span className="text-xs font-bold tracking-wide uppercase text-taupe block">
                      Available Subtitle Tracks
                    </span>
                  </div>

                  {/* Format Toggle: SRT vs TXT */}
                  <div className="flex items-center bg-card rounded-xl p-0.5 border border-[#E7DEC9] h-[32px]">
                    <button
                      type="button"
                      onClick={() => handleSelectSubtitleFormat('srt')}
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
                      onClick={() => handleSelectSubtitleFormat('txt')}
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
                {subtitleTracks.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[148px] overflow-y-auto scrollbar-none pr-0.5 content-start items-start">
                    {subtitleTracks.map((track) => {
                      const isSelected = selectedSubTrack?.code === track.code;
                      return (
                        <button
                          key={track.code}
                          type="button"
                          onClick={() => handleSelectSubtitleTrack(track)}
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

                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold tracking-wide uppercase ${
                                isSelected
                                  ? 'bg-white/20 text-white border border-white/30'
                                  : track.isAuto
                                  ? 'bg-oatmeal text-taupe border border-[#E7DEC9]'
                                  : 'bg-[#EAF3EC] text-forest border border-[#CDE1D2]'
                              }`}
                            >
                              {track.isAuto ? 'Auto' : 'Original'}
                            </span>
                            <div
                              className={`w-5 h-5 rounded-full flex items-center justify-center ${
                                isSelected
                                  ? 'bg-white text-terracotta shadow-xs'
                                  : 'border border-[#D5C7AA] opacity-0'
                              }`}
                            >
                              {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-2xl bg-card border border-[#E7DEC9] p-4 flex items-center gap-3.5 shadow-xs">
                    <div className="w-9 h-9 rounded-xl bg-oatmeal border border-[#E7DEC9] text-taupe flex items-center justify-center shrink-0">
                      <FileText className="w-[18px] h-[18px] text-taupe" strokeWidth={2.3} />
                    </div>
                    <div className="flex flex-col min-w-0 text-left">
                      <span className="text-xs font-extrabold text-espresso">
                        No Subtitles or Captions Available
                      </span>
                      <span className="text-[11px] font-medium text-taupe mt-0.5 leading-tight">
                        This media does not provide closed captions or uploader subtitle tracks.
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Tab 4: Thumbnail Tab */}
            {activeTab === 'thumbnail' && (
              <div className="bg-oatmeal/60 rounded-2xl p-4 border border-[#E7DEC9] min-h-[212px] flex flex-col justify-start space-y-2.5 animate-in fade-in duration-150">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-terracotta" strokeWidth={2.3} />
                    <span className="text-xs font-bold tracking-wide uppercase text-taupe block">
                      Thumbnail Image Format
                    </span>
                  </div>
                  <span className="text-xs font-bold text-terracotta">
                    {selectedThumbFormat === 'raw'
                      ? `ORIGINAL (${rawThumbExt})`
                      : selectedThumbFormat.toUpperCase()}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 content-start items-start">
                  {thumbnailOptions.map((opt) => {
                    const isSelected = selectedThumbFormat === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectThumbnailFormat(opt.id)}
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
                            isSelected ? 'bg-white text-terracotta shadow-xs' : 'border border-[#D5C7AA] opacity-0'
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

          {/* 5. Permanently Mounted TIME RANGE / CLIP Trimmer Container (Marker 5) */}
          <div
            className={`bg-oatmeal/60 rounded-2xl p-4 border transition-all duration-200 space-y-3 ${
              activeTab === 'video' || bundleSelections.video
                ? 'border-[#E7DEC9]'
                : 'border-dashed border-[#D6CBB8] opacity-45 pointer-events-none'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Scissors className="w-[18px] h-[18px] text-espresso" strokeWidth={2.3} />
                <span className="text-xs font-bold tracking-wide uppercase text-taupe block">
                  Time Range / Clip
                </span>
                {activeTab !== 'video' && !bundleSelections.video && (
                  <span className="px-2 py-0.5 rounded bg-[#FAF4EB] border border-[#EADBCE] text-[10px] font-extrabold text-taupe uppercase tracking-wider">
                    Applies to Video only
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-card border border-[#E7DEC9] text-xs font-bold text-espresso shadow-ambient-sm font-sans">
                <Clock className="w-3.5 h-3.5 text-terracotta" strokeWidth={2.3} />
                <span>{calculateLiveDuration()}</span>
              </div>
            </div>

            <div className="flex items-center bg-card rounded-xl p-1 border border-[#E7DEC9] h-11">
              <button
                type="button"
                disabled={activeTab !== 'video' && !bundleSelections.video}
                onClick={() => setSegmentMode('full')}
                className={`flex-1 h-full flex items-center justify-center gap-2 px-3 rounded-lg text-sm font-semibold transition-all duration-200 cursor-pointer font-sans ${
                  segmentMode === 'full'
                    ? 'bg-espresso text-white shadow-sm'
                    : 'text-taupe hover:text-espresso'
                }`}
              >
                <Film className="w-4 h-4 shrink-0" strokeWidth={2.3} />
                <span>Full Video</span>
              </button>
              <button
                type="button"
                disabled={activeTab !== 'video' && !bundleSelections.video}
                onClick={() => setSegmentMode('clip')}
                className={`flex-1 h-full flex items-center justify-center gap-2 px-3 rounded-lg text-sm font-semibold transition-all duration-200 cursor-pointer font-sans ${
                  segmentMode === 'clip'
                    ? 'bg-espresso text-white shadow-sm'
                    : 'text-taupe hover:text-espresso'
                }`}
              >
                <Scissors className="w-4 h-4 shrink-0" strokeWidth={2.3} />
                <span>Custom Segment</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-0.5">
              <div className="space-y-1">
                <label className="text-xs font-bold text-taupe block font-sans">Start Time</label>
                <div
                  className={`flex items-center gap-2 bg-card rounded-xl px-3.5 h-11 border border-[#E7DEC9] shadow-sm transition-all ${
                    segmentMode === 'full' || (activeTab !== 'video' && !bundleSelections.video)
                      ? 'opacity-50 cursor-not-allowed pointer-events-none bg-oatmeal/40'
                      : 'focus-within:border-terracotta/60'
                  }`}
                >
                  <Clock className="w-4 h-4 text-taupe shrink-0" strokeWidth={2.3} />
                  <input
                    type="text"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    readOnly={segmentMode === 'full' || (activeTab !== 'video' && !bundleSelections.video)}
                    disabled={segmentMode === 'full' || (activeTab !== 'video' && !bundleSelections.video)}
                    placeholder="00:00"
                    className="w-full bg-transparent text-sm font-semibold text-espresso placeholder:text-taupe/50 focus:outline-none min-w-0 font-sans disabled:cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-taupe block font-sans">End Time</label>
                <div
                  className={`flex items-center gap-2 bg-card rounded-xl px-3.5 h-11 border border-[#E7DEC9] shadow-sm transition-all ${
                    segmentMode === 'full' || (activeTab !== 'video' && !bundleSelections.video)
                      ? 'opacity-50 cursor-not-allowed pointer-events-none bg-oatmeal/40'
                      : 'focus-within:border-terracotta/60'
                  }`}
                >
                  <Clock className="w-4 h-4 text-taupe shrink-0" strokeWidth={2.3} />
                  <input
                    type="text"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    readOnly={segmentMode === 'full' || (activeTab !== 'video' && !bundleSelections.video)}
                    disabled={segmentMode === 'full' || (activeTab !== 'video' && !bundleSelections.video)}
                    placeholder={media.durationString || '00:00'}
                    className="w-full bg-transparent text-sm font-semibold text-espresso placeholder:text-taupe/50 focus:outline-none min-w-0 font-sans disabled:cursor-not-allowed"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
