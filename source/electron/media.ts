import { spawn } from 'child_process';
import { getBinaryPaths } from './binaries';

export interface MediaResolution {
  label: string;
  sublabel: string;
  height: number;
  available?: boolean;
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

export const ISO_LANGUAGE_MAP: Record<string, string> = {
  en: 'English',
  bn: 'Bengali',
  hi: 'Hindi',
  es: 'Spanish',
  ar: 'Arabic',
  ur: 'Urdu',
  fr: 'French',
  de: 'German',
  ja: 'Japanese',
  ko: 'Korean',
  zh: 'Chinese',
  ru: 'Russian',
  pt: 'Portuguese',
  it: 'Italian',
  tr: 'Turkish',
  vi: 'Vietnamese',
  id: 'Indonesian',
  ta: 'Tamil',
  te: 'Telugu',
  mr: 'Marathi',
  gu: 'Gujarati',
  pa: 'Punjabi',
  ml: 'Malayalam',
  kn: 'Kannada',
  th: 'Thai',
  fa: 'Persian',
  pl: 'Polish',
  uk: 'Ukrainian',
  nl: 'Dutch',
  ro: 'Romanian',
  el: 'Greek',
  cs: 'Czech',
  sv: 'Swedish',
  hu: 'Hungarian',
  he: 'Hebrew',
  da: 'Danish',
  fi: 'Finnish',
  no: 'Norwegian',
  sk: 'Slovak',
  ms: 'Malay',
  fil: 'Filipino',
  tl: 'Tagalog',
};

export function resolveLanguageDisplayName(code: string, trackList?: any[]): string {
  if (!code) return 'Unknown';
  if (Array.isArray(trackList) && trackList.length > 0) {
    for (const t of trackList) {
      if (t && typeof t.name === 'string' && t.name.trim()) {
        return t.name.trim();
      }
    }
  }
  const lower = code.toLowerCase();
  if (ISO_LANGUAGE_MAP[lower]) return ISO_LANGUAGE_MAP[lower];
  const base = lower.split(/[-_]/)[0];
  if (ISO_LANGUAGE_MAP[base]) return ISO_LANGUAGE_MAP[base];
  return code.toUpperCase();
}

export interface FetchMediaResult {
  success: boolean;
  data?: MediaInfo;
  error?: string;
}

export const DEFAULT_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

export function isLikelyPlaylistUrl(url: string): boolean {
  if (!url) return false;
  const lower = url.toLowerCase();
  if (
    (lower.includes('youtube.com') || lower.includes('youtu.be')) &&
    (lower.includes('list=') || lower.includes('/playlist'))
  ) {
    return true;
  }
  if (lower.includes('soundcloud.com') && lower.includes('/sets/')) {
    return true;
  }
  if (lower.includes('bandcamp.com') && lower.includes('/album/')) {
    return true;
  }
  if (lower.includes('vimeo.com') && (lower.includes('/showcase/') || lower.includes('/album/'))) {
    return true;
  }
  if (lower.includes('dailymotion.com') && lower.includes('/playlist/')) {
    return true;
  }
  return false;
}

export function formatDiagnosticError(rawError: string): string {
  if (!rawError) return 'Media download failed. Please verify the URL.';

  const clean = rawError.replace(/\r/g, '').trim();

  // Extract the specific ERROR line from yt-dlp stderr if present
  const errorMatch = clean.match(/ERROR:\s*(?:\[[^\]]+\]\s*)?([^\n\r]+)/i);
  let errorMsg = errorMatch ? errorMatch[1].trim() : clean;

  // Clean common prefix artifacts
  errorMsg = errorMsg.replace(/^ERROR:\s*/i, '').trim();

  const lower = errorMsg.toLowerCase();

  if (lower.includes('private') || lower.includes('restricted') || lower.includes('permission')) {
    return 'This content is private or restricted. Access is denied without credentials.';
  }
  if (
    lower.includes('sign in') ||
    lower.includes('login') ||
    lower.includes('log in') ||
    lower.includes('age verification')
  ) {
    return 'This content requires login or age verification and cannot be accessed publicly.';
  }
  if (lower.includes('members-only') || lower.includes('join this channel')) {
    return 'This content is reserved for paid members or subscribers only.';
  }
  if (
    lower.includes('not available in your country') ||
    lower.includes('geo-restricted') ||
    lower.includes('blocked in your country')
  ) {
    return 'This content is geo-blocked and not available in your region.';
  }
  if (
    lower.includes('video unavailable') ||
    lower.includes('deleted') ||
    lower.includes('not found') ||
    lower.includes('404')
  ) {
    return 'This media was deleted or is no longer available at this link.';
  }
  if (
    lower.includes('unsupported url') ||
    lower.includes('not a valid url') ||
    lower.includes('no suitable extractor')
  ) {
    return 'This URL is not supported or does not contain downloadable media.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests') || lower.includes('429')) {
    return 'Download rate limit reached on this platform. Please wait a moment and try again.';
  }

  // If a clean single error line was extracted, return it if reasonably concise (< 180 chars)
  if (errorMsg.length > 0 && errorMsg.length < 180) {
    return errorMsg;
  }

  return 'Unable to process media from this link. Please check the URL and try again.';
}

export function formatDuration(seconds: number): string {
  if (!seconds || isNaN(seconds) || seconds <= 0) return '00:00';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const pad = (n: number) => n.toString().padStart(2, '0');
  if (h > 0) {
    return `${h}:${pad(m)}:${pad(s)}`;
  }
  return `${pad(m)}:${pad(s)}`;
}

export function classifyResolution(rawW: number, rawH: number): { label: string; sublabel: string; height: number; width?: number } {
  // Check standard 16:9 landscape or portrait aspect ratios
  // 8K: 7680x4320
  if ((rawW === 7680 && rawH === 4320) || (rawW === 4320 && rawH === 7680) || rawH === 4320) {
    return { label: '8K', sublabel: '4320p', height: 4320, width: rawW || 7680 };
  }
  // 4K: 3840x2160
  if ((rawW === 3840 && rawH === 2160) || (rawW === 2160 && rawH === 3840) || rawH === 2160) {
    return { label: '4K', sublabel: '2160p', height: 2160, width: rawW || 3840 };
  }
  // 2K / 1440p: 2560x1440
  if ((rawW === 2560 && rawH === 1440) || (rawW === 1440 && rawH === 2560) || rawH === 1440) {
    return { label: '2K', sublabel: '1440p', height: 1440, width: rawW || 2560 };
  }
  // 1080p: 1920x1080
  if ((rawW === 1920 && rawH === 1080) || (rawW === 1080 && rawH === 1920) || rawH === 1080) {
    return { label: '1080p', sublabel: 'Full HD', height: 1080, width: rawW || 1920 };
  }
  // 720p: 1280x720
  if ((rawW === 1280 && rawH === 720) || (rawW === 720 && rawH === 1280) || rawH === 720) {
    return { label: '720p', sublabel: 'HD', height: 720, width: rawW || 1280 };
  }
  // 480p: 854x480, 640x480
  if (
    (rawW === 854 && rawH === 480) ||
    (rawW === 480 && rawH === 854) ||
    (rawW === 640 && rawH === 480) ||
    rawH === 480
  ) {
    return { label: '480p', sublabel: 'SD', height: 480, width: rawW || 854 };
  }
  // 360p: 640x360
  if ((rawW === 640 && rawH === 360) || (rawW === 360 && rawH === 640) || rawH === 360) {
    return { label: '360p', sublabel: 'Data Saver', height: 360, width: rawW || 640 };
  }

  // Non-standard / Custom dimensions (e.g., 1920x800, 1920x816, 1440x900, 2560x1080):
  // Display authentic resolution directly without force-bucketing
  const effectiveHeight = rawH > 0 ? rawH : rawW;
  const sublabel = rawW > 0 && rawH > 0 ? `${rawW}x${rawH}` : `${effectiveHeight}p`;
  return {
    label: `${effectiveHeight}p`,
    sublabel,
    height: effectiveHeight,
    width: rawW > 0 ? rawW : undefined,
  };
}

export function extractResolutions(formats?: any[]): MediaResolution[] {
  const bestOption: MediaResolution = {
    label: 'Best',
    sublabel: 'Highest',
    height: 0,
    available: true,
  };

  if (!formats || !Array.isArray(formats) || formats.length === 0) {
    return [bestOption];
  }

  const discoveredMap = new Map<number, MediaResolution>();

  for (const f of formats) {
    if (!f) continue;

    // 1. Filter out audio-only streams
    if (f.vcodec === 'none' && f.acodec && f.acodec !== 'none') continue;
    if (
      typeof f.format_note === 'string' &&
      f.format_note.toLowerCase().includes('audio only')
    ) {
      continue;
    }

    // 2. Filter out storyboard formats (mhtml, storyboard format_id/format_note)
    if (
      f.ext === 'mhtml' ||
      (typeof f.format_id === 'string' && f.format_id.includes('sb')) ||
      (typeof f.format_note === 'string' && f.format_note.toLowerCase().includes('storyboard'))
    ) {
      continue;
    }

    // 3. Filter out YouTube Premium-only streams (e.g. 1080p Premium requiring login)
    if (
      (typeof f.format_note === 'string' && f.format_note.toLowerCase().includes('premium')) ||
      f.format_id === '616'
    ) {
      continue;
    }

    // Determine actual video dimensions across landscape, portrait (Reels/Shorts), and widescreen cinema crops
    let rawH = typeof f.height === 'number' ? f.height : 0;
    let rawW = typeof f.width === 'number' ? f.width : 0;

    if ((rawH <= 0 || rawW <= 0) && typeof f.resolution === 'string') {
      const match = f.resolution.match(/(\d+)\s*x\s*(\d+)/i);
      if (match) {
        const d1 = parseInt(match[1], 10);
        const d2 = parseInt(match[2], 10);
        if (d1 > 0 && d2 > 0) {
          rawW = rawW || d1;
          rawH = rawH || d2;
        }
      }
    }

    // Fallback: Parse hd/sd tags or format_note/format_id if dimensions are missing
    if (rawH <= 0 && rawW <= 0) {
      const note = `${f.format_note || ''} ${f.format_id || ''}`.toLowerCase();
      if (note.includes('4320') || note.includes('8k')) rawH = 4320;
      else if (note.includes('2160') || note.includes('4k')) rawH = 2160;
      else if (note.includes('1440') || note.includes('2k')) rawH = 1440;
      else if (note.includes('1080')) rawH = 1080;
      else if (note.includes('720') || note.includes('hd')) rawH = 720;
      else if (note.includes('480')) rawH = 480;
      else if (note.includes('360') || note.includes('sd')) rawH = 360;
    }

    if (rawH <= 0 && rawW <= 0) continue;

    // Filter tiny preview / placeholder formats (< 240p)
    const minDim = Math.min(rawH > 0 ? rawH : rawW, rawW > 0 ? rawW : rawH);
    if (minDim < 240) continue;

    const classified = classifyResolution(rawW, rawH);
    if (!discoveredMap.has(classified.height)) {
      discoveredMap.set(classified.height, { ...classified, available: true });
    }
  }

  // Deduplicate identical resolution tiers and sort from highest resolution to lowest right after Best
  const sorted = Array.from(discoveredMap.values()).sort((a, b) => b.height - a.height);

  return [bestOption, ...sorted];
}

export function extractSubtitleTracks(mediaData: any): SubtitleTrack[] {
  const subtitleTracks: SubtitleTrack[] = [];
  const seenCodes = new Set<string>();
  const detectedLanguage = (mediaData?.language || '').toLowerCase().trim();

  // 1. Manual / Uploader subtitles (isAuto: false)
  if (mediaData?.subtitles && typeof mediaData.subtitles === 'object') {
    for (const [code, formats] of Object.entries(mediaData.subtitles)) {
      const cleanCode = code.trim();
      if (!cleanCode) continue;
      const lower = cleanCode.toLowerCase();
      if (seenCodes.has(lower)) continue;
      seenCodes.add(lower);
      subtitleTracks.push({
        code: cleanCode,
        name: resolveLanguageDisplayName(cleanCode, formats as any[]),
        isAuto: false,
      });
    }
  }

  // 2. Authentic Automatic captions (isAuto: true)
  // Only include tracks whose key ends with -orig (e.g., hi-orig, bn-orig, en-orig)
  // OR matches the video's detected language base code, stripping -orig for clean display.
  // Discard all other auto-translated keys.
  if (mediaData?.automatic_captions && typeof mediaData.automatic_captions === 'object') {
    for (const [code, formats] of Object.entries(mediaData.automatic_captions)) {
      const rawCode = code.trim();
      if (!rawCode) continue;
      const lower = rawCode.toLowerCase();

      const isOrig = lower.endsWith('-orig');
      const baseCode = isOrig ? lower.slice(0, -5) : lower;
      const matchesDetectedLang = Boolean(
        detectedLanguage && (baseCode === detectedLanguage || lower === detectedLanguage)
      );

      if (!isOrig && !matchesDetectedLang) {
        continue;
      }

      if (seenCodes.has(baseCode)) continue;
      seenCodes.add(baseCode);

      subtitleTracks.push({
        code: baseCode,
        name: resolveLanguageDisplayName(baseCode, formats as any[]),
        isAuto: true,
      });
    }
  }

  return subtitleTracks;
}

export function extractBestAudioExt(formats?: any[]): string {
  if (!Array.isArray(formats) || formats.length === 0) return 'm4a';

  const audioFormats = formats.filter(
    (f) => f && (f.vcodec === 'none' || !f.vcodec) && f.acodec && f.acodec !== 'none'
  );
  if (audioFormats.length === 0) return 'm4a';

  audioFormats.sort((a, b) => (b.abr || b.tbr || 0) - (a.abr || a.tbr || 0));
  const ext = (audioFormats[0].ext || '').toLowerCase();
  if (ext === 'm4a' || ext === 'aac') return 'm4a';
  if (ext === 'opus' || ext === 'webm') return 'opus';
  return ext || 'm4a';
}

export function extractRawThumbnailExt(thumbnailUrl?: string, thumbnails?: any[]): string {
  if (thumbnailUrl) {
    const clean = thumbnailUrl.split('?')[0].toLowerCase();
    if (clean.endsWith('.webp')) return 'webp';
    if (clean.endsWith('.png')) return 'png';
    if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'jpg';
  }
  if (Array.isArray(thumbnails) && thumbnails.length > 0) {
    for (let i = thumbnails.length - 1; i >= 0; i--) {
      const t = thumbnails[i];
      if (typeof t?.url === 'string') {
        const clean = t.url.split('?')[0].toLowerCase();
        if (clean.endsWith('.webp')) return 'webp';
        if (clean.endsWith('.png')) return 'png';
        if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'jpg';
      }
    }
  }
  return 'webp';
}

interface PlaylistProbedMetadata {
  resolutions: MediaResolution[];
  subtitleTracks: SubtitleTrack[];
  bestAudioExt?: string;
  rawThumbnailExt?: string;
}

async function probePlaylistMetadata(
  ytDlp: string,
  sampleUrls: string[]
): Promise<PlaylistProbedMetadata> {
  const aggregatedResMap = new Map<number, MediaResolution>();
  const aggregatedSubTracks: SubtitleTrack[] = [];
  const seenSubCodes = new Set<string>();
  let detectedAudioExt: string | undefined = undefined;
  let detectedThumbExt: string | undefined = undefined;

  const probes = sampleUrls.map((itemUrl) => {
    return new Promise<void>((resolveItem) => {
      const isYt = itemUrl.includes('youtube.com') || itemUrl.includes('youtu.be');
      const args = [
        '-J',
        '--skip-download',
        '--no-warnings',
        '--no-playlist',
        '--user-agent',
        DEFAULT_USER_AGENT,
        itemUrl,
      ];

      const proc = spawn(ytDlp, args, { windowsHide: true });
      const chunks: Buffer[] = [];
      const timer = setTimeout(() => {
        try {
          proc.kill();
        } catch {}
        resolveItem();
      }, 10000);

      proc.stdout.on('data', (d) => chunks.push(d));
      proc.on('close', (code) => {
        clearTimeout(timer);
        if (code === 0 && chunks.length > 0) {
          try {
            const raw = Buffer.concat(chunks).toString('utf-8').trim();
            const json = JSON.parse(raw);
            if (Array.isArray(json.formats)) {
              const res = extractResolutions(json.formats);
              for (const r of res) {
                if (r.height > 0 && !aggregatedResMap.has(r.height)) {
                  aggregatedResMap.set(r.height, r);
                }
              }
              if (!detectedAudioExt) {
                detectedAudioExt = extractBestAudioExt(json.formats);
              }
            }
            if (!detectedThumbExt) {
              detectedThumbExt = extractRawThumbnailExt(json.thumbnail, json.thumbnails);
            }
            const tracks = extractSubtitleTracks(json);
            for (const t of tracks) {
              const lower = t.code.toLowerCase();
              if (!seenSubCodes.has(lower)) {
                seenSubCodes.add(lower);
                aggregatedSubTracks.push(t);
              }
            }
          } catch {}
        }
        resolveItem();
      });
      proc.on('error', () => {
        clearTimeout(timer);
        resolveItem();
      });
    });
  });

  await Promise.allSettled(probes);

  const sortedPlaylistRes = Array.from(aggregatedResMap.values()).sort((a, b) => b.height - a.height);
  const resolutions: MediaResolution[] = sortedPlaylistRes.length > 0
    ? [
        { label: 'Best', sublabel: 'Highest', height: 0, available: true },
        ...sortedPlaylistRes.map((r) => ({ ...r, available: true })),
      ]
    : [
        { label: 'Best', sublabel: 'Highest', height: 0, available: true },
        { label: '1080p', sublabel: 'Full HD', height: 1080, available: true },
        { label: '720p', sublabel: 'HD', height: 720, available: true },
        { label: '480p', sublabel: 'SD', height: 480, available: true },
        { label: '360p', sublabel: 'Data Saver', height: 360, available: true },
      ];

  return {
    resolutions,
    subtitleTracks: aggregatedSubTracks,
    bestAudioExt: detectedAudioExt || 'm4a',
    rawThumbnailExt: detectedThumbExt || 'webp',
  };
}

export async function fetchMediaInfo(url: string): Promise<FetchMediaResult> {
  const { ytDlp } = getBinaryPaths();

  return new Promise((resolve) => {
    const isPlaylistUrl = isLikelyPlaylistUrl(url);
    const args = [
      '--dump-single-json',
      '--no-warnings',
      '--user-agent',
      DEFAULT_USER_AGENT,
    ];
    if (isPlaylistUrl) {
      args.push('--flat-playlist');
    } else {
      args.push('--no-playlist');
    }
    args.push(url);

    const proc = spawn(ytDlp, args, { windowsHide: true });

    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];

    proc.stdout.on('data', (chunk) => stdoutChunks.push(chunk));
    proc.stderr.on('data', (chunk) => stderrChunks.push(chunk));

    proc.on('close', async (code) => {
      if (code !== 0) {
        const stderrStr = Buffer.concat(stderrChunks).toString('utf-8').trim();
        return resolve({ success: false, error: formatDiagnosticError(stderrStr) });
      }

      try {
        const rawOutput = Buffer.concat(stdoutChunks)
          .toString('utf-8')
          .replace(/^\uFEFF/, '')
          .trim();
        const rawJson = JSON.parse(rawOutput);

        const rawEntries = Array.isArray(rawJson.entries)
          ? rawJson.entries.filter((e: any) => e && (e.id || e.url || e.title))
          : [];

        // Only genuine multi-item playlists trigger PlaylistView
        const isPlaylist =
          (rawJson._type === 'playlist' || Array.isArray(rawJson.entries)) &&
          rawEntries.length > 1;

        // For single-video feeds or posts with 1 entry (Facebook Reels, TikTok, Instagram, Vimeo),
        // unwrap the inner entry so all formats, duration, and thumbnail are properly populated.
        let mediaData = rawJson;
        if (!isPlaylist && rawEntries.length === 1) {
          mediaData = {
            ...rawEntries[0],
            ...rawJson,
            formats: rawEntries[0].formats || rawJson.formats,
            thumbnails: rawEntries[0].thumbnails || rawJson.thumbnails,
          };
        }

        // Parse Playlist Entries if multi-item playlist detected
        let playlistItems: PlaylistItem[] | undefined = undefined;
        if (isPlaylist && rawEntries.length > 1) {
          playlistItems = rawEntries.map((e: any, index: number) => {
            const dur = typeof e.duration === 'number' ? e.duration : 0;
            let thumb = e.thumbnail || '';
            if (!thumb && Array.isArray(e.thumbnails) && e.thumbnails.length > 0) {
              thumb = e.thumbnails[e.thumbnails.length - 1]?.url || '';
            }
            if (
              !thumb &&
              e.id &&
              (rawJson.extractor?.toLowerCase().includes('youtube') || url.includes('youtu'))
            ) {
              thumb = `https://i.ytimg.com/vi/${e.id}/mqdefault.jpg`;
            }

            const isYt =
              rawJson.extractor?.toLowerCase().includes('youtube') || url.includes('youtu');
            const itemUrl =
              e.url && e.url.startsWith('http')
                ? e.url
                : e.webpage_url && e.webpage_url.startsWith('http')
                ? e.webpage_url
                : isYt && e.id
                ? `https://www.youtube.com/watch?v=${e.id}`
                : url;

            return {
              id: e.id || `item_${index + 1}`,
              url: itemUrl,
              title: e.title || `Video #${index + 1}`,
              channel:
                e.uploader ||
                e.channel ||
                e.creator ||
                e.extractor_key ||
                e.extractor ||
                rawJson.uploader ||
                rawJson.channel ||
                rawJson.title ||
                'Media',
              duration: dur,
              durationString: e.duration_string || formatDuration(dur),
              thumbnail: thumb,
              selected: true,
            };
          });
        }

        const duration = typeof mediaData.duration === 'number' ? mediaData.duration : 0;
        const durationString = mediaData.duration_string || formatDuration(duration);

        // Best thumbnail selection: check mediaData.thumbnails, mediaData.thumbnail, rawJson, and playlist items
        let thumbnail = '';
        if (Array.isArray(mediaData.thumbnails) && mediaData.thumbnails.length > 0) {
          const validThumbs = mediaData.thumbnails.filter(
            (t: any) => t && typeof t.url === 'string' && t.url.trim().length > 0
          );
          if (validThumbs.length > 0) {
            const sortedThumbs = [...validThumbs].sort(
              (a, b) => (b.width || 0) - (a.width || 0)
            );
            thumbnail = sortedThumbs[0]?.url || '';
          }
        }
        if (!thumbnail && typeof mediaData.thumbnail === 'string' && mediaData.thumbnail.trim()) {
          thumbnail = mediaData.thumbnail.trim();
        }
        if (!thumbnail && Array.isArray(rawJson.thumbnails) && rawJson.thumbnails.length > 0) {
          const validThumbs = rawJson.thumbnails.filter(
            (t: any) => t && typeof t.url === 'string' && t.url.trim().length > 0
          );
          if (validThumbs.length > 0) {
            const sortedThumbs = [...validThumbs].sort(
              (a, b) => (b.width || 0) - (a.width || 0)
            );
            thumbnail = sortedThumbs[0]?.url || '';
          }
        }
        if (!thumbnail && typeof rawJson.thumbnail === 'string' && rawJson.thumbnail.trim()) {
          thumbnail = rawJson.thumbnail.trim();
        }
        if (!thumbnail && Array.isArray(playlistItems) && playlistItems.length > 0) {
          const firstWithThumb = playlistItems.find((it) => it && it.thumbnail && it.thumbnail.trim());
          if (firstWithThumb) {
            thumbnail = firstWithThumb.thumbnail.trim();
          }
        }

        let resolutions: MediaResolution[] = [];
        let subtitleTracks: SubtitleTrack[] = [];
        let bestAudioExt = 'm4a';
        let rawThumbnailExt = 'webp';

        if (isPlaylist) {
          if (playlistItems && playlistItems.length > 0) {
            const sampleUrls = playlistItems.slice(0, 2).map((it) => it.url);
            const probed = await probePlaylistMetadata(ytDlp, sampleUrls);
            resolutions = probed.resolutions;
            subtitleTracks = probed.subtitleTracks;
            bestAudioExt = probed.bestAudioExt || 'm4a';
            rawThumbnailExt = probed.rawThumbnailExt || extractRawThumbnailExt(thumbnail, mediaData.thumbnails);
          } else {
            resolutions = [
              { label: 'Best', sublabel: 'Highest', height: 0, available: true },
              { label: '1080p', sublabel: 'Full HD', height: 1080, available: true },
              { label: '720p', sublabel: 'HD', height: 720, available: true },
              { label: '480p', sublabel: 'SD', height: 480, available: true },
              { label: '360p', sublabel: 'Data Saver', height: 360, available: true },
            ];
            subtitleTracks = extractSubtitleTracks(mediaData);
            bestAudioExt = extractBestAudioExt(mediaData.formats);
            rawThumbnailExt = extractRawThumbnailExt(thumbnail, mediaData.thumbnails);
          }
        } else {
          resolutions = extractResolutions(mediaData.formats);
          subtitleTracks = extractSubtitleTracks(mediaData);
          bestAudioExt = extractBestAudioExt(mediaData.formats);
          rawThumbnailExt = extractRawThumbnailExt(thumbnail, mediaData.thumbnails);
        }

        const subtitlesList: string[] = subtitleTracks.map((t) => t.code);

        const info: MediaInfo = {
          id: mediaData.id || '',
          url,
          title: mediaData.title || mediaData.description?.slice(0, 60) || 'Untitled Media',
          channel:
            mediaData.uploader ||
            mediaData.channel ||
            mediaData.creator ||
            mediaData.uploader_id ||
            mediaData.extractor_key ||
            mediaData.extractor ||
            'Media',
          duration,
          durationString,
          thumbnail,
          resolutions,
          hasSubtitles: subtitlesList.length > 0,
          subtitles: subtitlesList,
          subtitleTracks,
          isPlaylist,
          playlistCount: playlistItems ? playlistItems.length : undefined,
          playlistItems,
          bestAudioExt,
          rawThumbnailExt,
        };

        resolve({ success: true, data: info });
      } catch (err: any) {
        resolve({
          success: false,
          error: `Failed to parse media metadata: ${err?.message}`,
        });
      }
    });

    proc.on('error', (err) => {
      resolve({ success: false, error: `Failed to run yt-dlp: ${err.message}` });
    });
  });
}
