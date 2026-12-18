import { spawn, ChildProcess } from 'child_process';
import * as path from 'path';
import * as fs from 'fs';
import { getBinaryPaths } from './binaries';
import { AppConfig } from './main';
import { DEFAULT_USER_AGENT, formatDiagnosticError } from './media';

export type DownloadFormat = 'video' | 'audio' | 'thumbnail' | 'subtitles';
export type SubtitleFormat = 'srt' | 'txt';
export type ThumbnailFormat = 'raw' | 'jpg' | 'png';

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

export function getResolutionLabel(height: number): string {
  switch (height) {
    case 4320:
      return '8K';
    case 2160:
      return '4K';
    case 1440:
      return '2K';
    case 1080:
      return '1080p';
    case 720:
      return '720p';
    case 480:
      return '480p';
    case 360:
      return '360p';
    default:
      return `${height}p`;
  }
}

export function getTargetWidthForHeight(height: number): number {
  if (height >= 4320) return 7680;
  if (height >= 2160) return 3840;
  if (height >= 1440) return 2560;
  if (height >= 1080) return 1920;
  if (height >= 720) return 1280;
  if (height >= 480) return 854;
  if (height >= 360) return 640;
  return Math.round((height * 16) / 9);
}

export interface StartDownloadOptions {
  url: string;
  format: DownloadFormat;
  resolution?: number; // e.g. 4320, 2160, 1080, 720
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

function convertImageWithFfmpeg(
  ffmpegPath: string,
  inputPath: string,
  outputPath: string,
  targetFormat: 'jpg' | 'png'
): Promise<boolean> {
  return new Promise((resolve) => {
    const args =
      targetFormat === 'jpg'
        ? ['-y', '-i', inputPath, '-frames:v', '1', '-update', '1', '-q:v', '2', outputPath]
        : ['-y', '-i', inputPath, '-frames:v', '1', '-update', '1', outputPath];
    const p = spawn(ffmpegPath, args, { windowsHide: true });
    const timer = setTimeout(() => {
      try {
        p.kill();
      } catch {}
      resolve(false);
    }, 15000);

    p.on('close', (c) => {
      clearTimeout(timer);
      if (c === 0 && fs.existsSync(outputPath)) {
        try {
          const stats = fs.statSync(outputPath);
          if (stats.size > 0) {
            if (inputPath !== outputPath) {
              try {
                fs.unlinkSync(inputPath);
              } catch {}
            }
            resolve(true);
            return;
          }
        } catch {}
      }
      resolve(false);
    });
    p.on('error', () => {
      clearTimeout(timer);
      resolve(false);
    });
  });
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

// Playlist Queue & Bulk Naming Interfaces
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

interface QueueState {
  isCancelled: boolean;
  currentProc?: ChildProcess;
}

const activeProcesses = new Map<string, ChildProcess>();
const activeQueues = new Map<string, QueueState>();
const progressTimers = new Map<string, NodeJS.Timeout>();

export function hasActiveDownloads(): boolean {
  return activeProcesses.size > 0 || activeQueues.size > 0;
}

export function sanitizeWindowsPathSegment(name: string, maxLen: number = 80): string {
  if (!name || typeof name !== 'string') return '';
  const sanitized = name
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[. ]+|[. ]+$/g, '');
  return sanitized.length > maxLen ? sanitized.slice(0, maxLen).replace(/[. ]+$/g, '') : sanitized;
}

export function sanitizeFilename(input: string, maxLen: number = 120): string {
  return sanitizeWindowsPathSegment(input, maxLen);
}

export function parseTimestampMs(timeStr: string): number {
  const parts = timeStr.trim().split(':');
  if (parts.length === 3) {
    const hours = parseInt(parts[0], 10) || 0;
    const minutes = parseInt(parts[1], 10) || 0;
    const [seconds, millis] = parts[2].split(/[\.,]/);
    return (
      hours * 3600000 +
      minutes * 60000 +
      (parseInt(seconds, 10) || 0) * 1000 +
      (parseInt((millis || '0').padEnd(3, '0').slice(0, 3), 10) || 0)
    );
  } else if (parts.length === 2) {
    const minutes = parseInt(parts[0], 10) || 0;
    const [seconds, millis] = parts[1].split(/[\.,]/);
    return (
      minutes * 60000 +
      (parseInt(seconds, 10) || 0) * 1000 +
      (parseInt((millis || '0').padEnd(3, '0').slice(0, 3), 10) || 0)
    );
  }
  return 0;
}

export function parseTimeStringToSeconds(timeStr?: string): number {
  if (!timeStr) return 0;
  const parts = timeStr.trim().split(':').map((p) => parseInt(p, 10));
  if (parts.some((p) => isNaN(p) || p < 0)) return 0;
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  if (parts.length === 1) {
    return parts[0];
  }
  return 0;
}

export function formatSecondsToEta(sec: number): string {
  if (sec <= 0) return '';
  if (sec < 60) return `ETA: ${sec}s`;
  const mins = Math.floor(sec / 60);
  const remainingSecs = sec % 60;
  return `ETA: ${mins}m ${remainingSecs < 10 ? '0' : ''}${remainingSecs}s`;
}

export function formatSrtTimestamp(ms: number): string {
  if (ms < 0) ms = 0;
  const hours = Math.floor(ms / 3600000);
  ms %= 3600000;
  const minutes = Math.floor(ms / 60000);
  ms %= 60000;
  const seconds = Math.floor(ms / 1000);
  const millis = ms % 1000;
  return (
    String(hours).padStart(2, '0') +
    ':' +
    String(minutes).padStart(2, '0') +
    ':' +
    String(seconds).padStart(2, '0') +
    ',' +
    String(millis).padStart(3, '0')
  );
}

export function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

// Preserve all Unicode letters (\p{L}), marks (\p{M} e.g. Bangla vowel signs & virama), and numbers (\p{N})
export function normalizeToken(token: string): string {
  return token.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
}

// Word-level suffix-prefix overlap detector to eliminate rolling line duplicates
export function findOverlapCount(existing: string[], incoming: string[]): number {
  const maxK = Math.min(existing.length, incoming.length, 30);
  for (let k = maxK; k >= 1; k--) {
    let match = true;
    for (let j = 0; j < k; j++) {
      const w1 = normalizeToken(existing[existing.length - k + j]);
      const w2 = normalizeToken(incoming[j]);
      if (!w1 || !w2) {
        if (existing[existing.length - k + j] !== incoming[j]) {
          match = false;
          break;
        }
      } else if (w1 !== w2) {
        match = false;
        break;
      }
    }
    if (match) return k;
  }
  return 0;
}

export function extractCueWords(lines: string[]): string[] {
  const cueWords: string[] = [];
  for (const rawLine of lines) {
    let line = rawLine.trim();
    if (!line) continue;
    // Strip inline word-level timestamps e.g. <00:00:19.039>
    line = line.replace(/<\d{1,2}:\d{2}(?::\d{2})?[\.,]\d{3}>/g, '');
    // Strip HTML/VTT tags e.g. <c>, </c>, <v Speaker>, <b>, <i>
    line = line.replace(/<\/?[^>]+(>|$)/g, '');
    line = decodeHtmlEntities(line);
    // Strip music symbols & empty brackets
    line = line.replace(/[\u266A\u266B]/g, '');
    line = line.replace(/\[\s*\]/g, '').replace(/\(\s*\)/g, '').trim();
    if (!line) continue;

    const words = line.split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;

    const overlap = findOverlapCount(cueWords, words);
    const newWords = words.slice(overlap);
    for (const w of newWords) {
      cueWords.push(w);
    }
  }
  return cueWords;
}

export function formatCleanParagraphs(words: string[]): string {
  if (words.length === 0) return '';
  let text = '';
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (/^[.,!?;:।॥%]+$/.test(w)) {
      text += w;
    } else {
      text += (i === 0 || text.endsWith('\n') ? '' : ' ') + w;
    }
  }
  // Remove space before punctuation / Bangla danda
  text = text.replace(/\s+([.,!?;:।॥])/g, '$1');
  // Ensure space after punctuation / danda if followed by letter or number
  text = text.replace(/([.,!?;:।॥])(?=[^\s\d.,!?;:।॥])/gu, '$1 ');
  // Collapse whitespace
  text = text.replace(/[ \t]+/g, ' ');

  const sentences = text.split(/(?<=[.!?।॥])\s+/);
  const paragraphs: string[] = [];
  let currentPara: string[] = [];
  let wordCount = 0;

  for (const s of sentences) {
    const trimmed = s.trim();
    if (!trimmed) continue;
    currentPara.push(trimmed);
    const count = trimmed.split(/\s+/).length;
    wordCount += count;
    if (wordCount >= 35) {
      paragraphs.push(currentPara.join(' '));
      currentPara = [];
      wordCount = 0;
    }
  }
  if (currentPara.length > 0) paragraphs.push(currentPara.join(' '));
  return paragraphs.join('\n\n').trim();
}

export function processVttContent(content: string): { srt: string; txt: string } {
  const normalized = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const blocks = normalized.split(/\n\s*\n/);

  const cleanCues: { startMs: number; endMs: number; text: string }[] = [];
  const allCollectedWords: string[] = [];

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) continue;

    let timeLineIdx = -1;
    for (let i = 0; i < lines.length; i++) {
      if (/-->/.test(lines[i])) {
        timeLineIdx = i;
        break;
      }
    }
    if (timeLineIdx === -1) continue;

    const timeLine = lines[timeLineIdx];
    const match = timeLine.match(
      /(\d{1,2}:\d{2}(?::\d{2})?[\.,]\d{3})\s*-->\s*(\d{1,2}:\d{2}(?::\d{2})?[\.,]\d{3})/
    );
    if (!match) continue;

    const startMs = parseTimestampMs(match[1]);
    const endMs = parseTimestampMs(match[2]);
    const duration = endMs - startMs;

    // Filter transition / micro-duration cues (< 150ms)
    if (duration < 150) continue;

    const payloadLines = lines.slice(timeLineIdx + 1);
    const cueWords = extractCueWords(payloadLines);
    if (cueWords.length === 0) continue;

    // Deduplicate against already collected words
    const overlap = findOverlapCount(allCollectedWords, cueWords);
    const newWords = cueWords.slice(overlap);

    if (newWords.length === 0) {
      if (cleanCues.length > 0) {
        cleanCues[cleanCues.length - 1].endMs = Math.max(
          cleanCues[cleanCues.length - 1].endMs,
          endMs
        );
      }
      continue;
    }

    for (const w of newWords) {
      allCollectedWords.push(w);
    }

    let cueStart = startMs;
    if (cleanCues.length > 0) {
      const prev = cleanCues[cleanCues.length - 1];
      if (prev.endMs > cueStart) {
        prev.endMs = cueStart;
      }
    }

    cleanCues.push({
      startMs: cueStart,
      endMs: Math.max(cueStart + 500, endMs),
      text: newWords.join(' '),
    });
  }

  let srtOutput = '';
  for (let i = 0; i < cleanCues.length; i++) {
    const c = cleanCues[i];
    srtOutput += `${i + 1}\n${formatSrtTimestamp(c.startMs)} --> ${formatSrtTimestamp(
      c.endMs
    )}\n${c.text}\n\n`;
  }

  return { srt: srtOutput.trim(), txt: formatCleanParagraphs(allCollectedWords) };
}

export function srtToCleanText(srtContent: string): string {
  return processVttContent(srtContent).txt;
}

export function vttToCleanSrt(vttContent: string): string {
  return processVttContent(vttContent).srt;
}

export function pickBestSubtitleFile(
  files: string[],
  titlePrefix?: string,
  preferredLang?: string
): string | null {
  if (files.length === 0) return null;

  const candidates = titlePrefix
    ? files.filter((f) => f.startsWith(titlePrefix) || f.includes(titlePrefix))
    : files;

  const pool = candidates.length > 0 ? candidates : files;
  const pref = (preferredLang || '').toLowerCase().trim();

  const getScore = (filename: string): number => {
    const lower = filename.toLowerCase();

    // If preferred language specified (e.g. 'bn' or 'en' or 'es')
    if (pref) {
      if (
        lower.includes(`.${pref}.`) ||
        lower.endsWith(`.${pref}.vtt`) ||
        lower.endsWith(`.${pref}.srt`)
      )
        return 200;
      if (lower.includes(`.${pref}-`)) return 190;
      if (lower.includes(`${pref}-orig`)) return 185;
    }

    // Original caption tag (highest natural accuracy)
    if (lower.includes('-orig.vtt') || lower.includes('-orig.srt')) return 120;
    if (lower.includes('orig.')) return 110;

    // English manual / primary
    if (lower.endsWith('.en.vtt') || lower.endsWith('.en.srt')) return 100;
    if (
      lower.endsWith('.en-us.vtt') ||
      lower.endsWith('.en-us.srt') ||
      lower.endsWith('.en-gb.vtt') ||
      lower.endsWith('.en-gb.srt')
    )
      return 95;

    // Bangla primary
    if (
      lower.endsWith('.bn.vtt') ||
      lower.endsWith('.bn.srt') ||
      lower.endsWith('.bn-bd.vtt') ||
      lower.endsWith('.bn-bd.srt')
    )
      return 90;

    // Any 2-3 letter primary language tag without auto-translated hyphen (e.g. .es.vtt, .ja.vtt, .hi.vtt)
    if (/\.[a-z]{2,3}\.(vtt|srt)$/i.test(lower)) return 80;

    // Any VTT or SRT
    if (lower.endsWith('.vtt')) return 60;
    if (lower.endsWith('.srt')) return 50;
    return 10;
  };

  return [...pool].sort((a, b) => getScore(b) - getScore(a))[0] || null;
}

export function buildPlaylistItemFilename(
  title: string,
  index: number,
  config?: PlaylistNamingConfig,
  ext: string = '%(ext)s'
): string {
  const pad = String(index).padStart(2, '0');
  const isCustom = config?.baseNameMode === 'custom';
  const customBase = (config?.customBaseName || '').trim();
  const rawBase = isCustom ? (customBase || 'Video') : title;
  const base = sanitizeWindowsPathSegment(rawBase, 80) || `Track-${pad}`;

  const prefix = config?.prefix ? sanitizeWindowsPathSegment(config.prefix.trim(), 40) : '';
  const suffix = config?.suffix ? sanitizeWindowsPathSegment(config.suffix.trim(), 40) : '';
  const autoNumber = config?.autoNumber !== false;

  let result = '';

  if (prefix) {
    result += prefix;
    if (!/[_\-\s]$/.test(prefix)) {
      result += '_';
    }
  }

  if (autoNumber) {
    result += pad;
    result += isCustom ? '_' : ' - ';
  } else if (isCustom && !prefix) {
    result += `${pad}_`;
  }

  result += base;

  if (suffix) {
    if (!/^[_\-\s]/.test(suffix)) {
      result += '_';
    }
    result += suffix;
  }

  const cleanBase = result.replace(/[. ]+$/g, '');
  if (!ext) {
    return cleanBase;
  }

  const cleanExt = ext.replace(/^\.+/, '');
  return `${cleanBase}.${cleanExt}`;
}

export function startDownload(
  options: StartDownloadOptions,
  config: AppConfig,
  callbacks: {
    onProgress: (p: DownloadProgressPayload) => void;
    onComplete: (c: DownloadCompletePayload) => void;
    onError: (e: DownloadErrorPayload) => void;
    onCancelled: (id: string) => void;
    onQualityFallback?: (payload: QualityFallbackPayload) => void;
  }
): string {
  const downloadId = Math.random().toString(36).substring(2, 9);
  const { ytDlp, ffmpeg } = getBinaryPaths();

  const baseDownloadFolder = config.downloadPath || process.env.USERPROFILE + '\\Downloads';
  const downloadFolder = options.subfolder && options.subfolder.trim()
    ? path.join(baseDownloadFolder, sanitizeFilename(options.subfolder.trim()))
    : baseDownloadFolder;
  if (!fs.existsSync(downloadFolder)) {
    fs.mkdirSync(downloadFolder, { recursive: true });
  }

  const isSegment = Boolean(
    options.startTime &&
    options.endTime &&
    options.startTime.trim() !== options.endTime.trim()
  );

  // Dynamic Duration-Aware Speed Optimization:
  // Short clips (<= 60s) start instantaneously with lightweight chunking (2 threads, 2M chunks),
  // medium clips (1-5m) use balanced parameters (4 threads, 5M chunks),
  // long clips / full downloads use maximum parallel bandwidth (8 threads, 10M chunks).
  let concurrentFragments = '8';
  let httpChunkSize = '10M';

  if (isSegment && options.startTime && options.endTime) {
    const startSec = parseTimeStringToSeconds(options.startTime);
    const endSec = parseTimeStringToSeconds(options.endTime);
    const clipDuration = endSec > startSec ? endSec - startSec : 0;

    if (clipDuration > 0 && clipDuration <= 60) {
      concurrentFragments = '2';
      httpChunkSize = '2M';
    } else if (clipDuration > 0 && clipDuration <= 300) {
      concurrentFragments = '4';
      httpChunkSize = '5M';
    } else {
      concurrentFragments = '8';
      httpChunkSize = '10M';
    }
  }

  // Use custom filename if provided, otherwise default to %(title)s.%(ext)s (with _clip suffix for segments)
  let namingTemplate = isSegment ? '%(title)s_clip.%(ext)s' : '%(title)s.%(ext)s';
  if (options.customFileName && options.customFileName.trim()) {
    const rawCustom = options.customFileName.trim().replace(/\.[a-zA-Z0-9]+$/, '');
    const sanitized = sanitizeFilename(rawCustom);
    if (sanitized) {
      namingTemplate = `${sanitized}.%(ext)s`;
    }
  }

  // Intermediate non-colliding template for non-video subtasks:
  // yt-dlp -x first downloads an intermediate file (often .mp4 or .webm) before converting to .mp3 and deleting the original.
  // Using an isolated temporary template (__audio_tmp, __thumb_tmp, __sub_tmp) prevents yt-dlp from ever touching or deleting the .mp4 video file in the same folder!
  if (options.format === 'audio') {
    namingTemplate = namingTemplate.replace('.%(ext)s', '.__audio_tmp.%(ext)s');
  } else if (options.format === 'thumbnail') {
    namingTemplate = namingTemplate.replace('.%(ext)s', '.__thumb_tmp.%(ext)s');
  } else if (options.format === 'subtitles') {
    namingTemplate = namingTemplate.replace('.%(ext)s', '.__sub_tmp.%(ext)s');
  }

  const outputPath = path.join(downloadFolder, namingTemplate);

  const args: string[] = [
    '--newline',
    '--no-warnings',
    '--no-mtime',
    '--no-playlist',
    '--force-overwrites',
    '--socket-timeout',
    '15',
    '--file-access-retries',
    '3',
    '--user-agent',
    DEFAULT_USER_AGENT,
    '--ffmpeg-location',
    ffmpeg,
    '-o',
    outputPath,
    '--progress-template',
    'download:[download] %(progress._percent_str)s of %(progress._total_bytes_str,progress._total_bytes_estimate_str)s at %(progress._speed_str)s ETA %(progress._eta_str)s',
  ];

  // If a custom segment (time range) is specified, pass download-sections.
  // We strictly avoid passing --force-keyframes-at-cuts to guarantee 0% CPU re-encoding and bit-for-bit lossless cuts.
  if (isSegment && options.startTime && options.endTime) {
    args.push(
      '--download-sections',
      `*${options.startTime.trim()}-${options.endTime.trim()}`
    );
  }

  if (options.format === 'video') {
    args.push(
      '--concurrent-fragments',
      concurrentFragments,
      '--http-chunk-size',
      httpChunkSize
    );
    args.push('-f', 'bestvideo+bestaudio/best');
    if (options.resolution && options.resolution > 0) {
      args.push('-S', `res:${options.resolution}`);
    }
    args.push(
      '--merge-output-format',
      'mp4',
      '--postprocessor-args',
      'Merger:-c copy'
    );
  } else if (options.format === 'audio') {
    args.push(
      '--concurrent-fragments',
      concurrentFragments,
      '--http-chunk-size',
      httpChunkSize,
      '-f',
      'bestaudio/best'
    );
    const audioQ = options.audioQuality || 'best_320';
    if (audioQ === 'original') {
      args.push('-x');
    } else if (audioQ === 'mp3_256') {
      args.push('-x', '--audio-format', 'mp3', '--audio-quality', '256K', '--embed-thumbnail');
    } else if (audioQ === 'mp3_192') {
      args.push('-x', '--audio-format', 'mp3', '--audio-quality', '192K', '--embed-thumbnail');
    } else if (audioQ === 'mp3_128') {
      args.push('-x', '--audio-format', 'mp3', '--audio-quality', '128K', '--embed-thumbnail');
    } else {
      // default best_320
      args.push('-x', '--audio-format', 'mp3', '--audio-quality', '0', '--embed-thumbnail');
    }
  } else if (options.format === 'thumbnail') {
    args.push('--write-thumbnail', '--skip-download');
  } else if (options.format === 'subtitles') {
    const cleanLang = (options.subtitleLang || '').trim().toLowerCase().replace(/[^a-z0-9_-]/gi, '');
    const subLangs = cleanLang ? `${cleanLang},${cleanLang}-orig,${cleanLang}-*` : 'all';

    args.push(
      '--skip-download',
      '--ignore-config',
      '--write-subs',
      '--write-auto-subs',
      '--sub-format',
      'vtt',
      '--sub-langs',
      subLangs,
      '--ignore-errors'
    );
  }

  args.push(options.url);

  const filesBefore = new Set(fs.existsSync(downloadFolder) ? fs.readdirSync(downloadFolder) : []);
  let writtenThumbnailPath = '';
  let writtenSubtitlePath = '';

  const proc = spawn(ytDlp, args, { windowsHide: true });
  activeProcesses.set(downloadId, proc);

  let finalDestination = '';
  let detectedTitle = options.title || '';
  let fallbackEmitted = false;
  const stderrChunks: Buffer[] = [];

  // Segment duration & live progress tracking state
  let totalClipSeconds = 0;
  if (isSegment && options.startTime && options.endTime) {
    const sSec = parseTimeStringToSeconds(options.startTime);
    const eSec = parseTimeStringToSeconds(options.endTime);
    if (eSec > sSec) {
      totalClipSeconds = eSec - sSec;
    }
  }

  let segmentPass: 1 | 2 = 1;
  let lastSegmentTimeSec = 0;
  let lastEmittedPercent = 0;

  // Throttled progress emitter: max once per 150ms to eliminate IPC / main process overhead
  let lastProgressTime = 0;
  let pendingProgressPayload: DownloadProgressPayload | null = null;

  const emitProgress = (payload: DownloadProgressPayload, force: boolean = false) => {
    const now = Date.now();
    const isImmediate = force || payload.percent >= 100 || payload.percent <= 1;

    if (isImmediate || now - lastProgressTime >= 150) {
      const activeTimer = progressTimers.get(downloadId);
      if (activeTimer) {
        clearTimeout(activeTimer);
        progressTimers.delete(downloadId);
      }
      lastProgressTime = now;
      pendingProgressPayload = null;
      callbacks.onProgress(payload);
    } else {
      pendingProgressPayload = payload;
      if (!progressTimers.has(downloadId)) {
        const delay = Math.max(0, 150 - (now - lastProgressTime));
        const timer = setTimeout(() => {
          progressTimers.delete(downloadId);
          if (pendingProgressPayload) {
            lastProgressTime = Date.now();
            callbacks.onProgress(pendingProgressPayload);
            pendingProgressPayload = null;
          }
        }, delay);
        progressTimers.set(downloadId, timer);
      }
    }
  };

  // Immediately notify UI that clip cutting has initiated (speed pill hidden for clips)
  if (isSegment) {
    emitProgress(
      {
        downloadId,
        percent: 1,
        speed: '',
        eta: '',
        status: 'Downloading clip...',
        isSegment: true,
      },
      true
    );
  }

  const handleLine = (trimmed: string, isFromStderr: boolean) => {
    if (!trimmed) return;

    if (!isFromStderr) {
      const thumbLineMatch = trimmed.match(/\[info\]\s+Writing video thumbnail(?:\s+\d+)?\s+to:\s*(.+)$/i);
      if (thumbLineMatch && thumbLineMatch[1]) {
        writtenThumbnailPath = thumbLineMatch[1].trim();
      }

      const subLineMatch = trimmed.match(/\[info\]\s+Writing video subtitles\s+to:\s*(.+)$/i);
      if (subLineMatch && subLineMatch[1]) {
        writtenSubtitlePath = subLineMatch[1].trim();
      }

      const mergerMatch = trimmed.match(/\[Merger\]\s+Merging formats into\s+["']?([^"'\r\n]+)["']?/i);
      if (mergerMatch && mergerMatch[1]) {
        finalDestination = mergerMatch[1].trim();
      }

      const extractAudioMatch = trimmed.match(/\[ExtractAudio\]\s+Destination:\s+["']?([^"'\r\n]+)["']?/i);
      if (extractAudioMatch && extractAudioMatch[1]) {
        finalDestination = extractAudioMatch[1].trim();
      }

      const alreadyDownloadedMatch = trimmed.match(/\[download\]\s+(.+?)\s+has already been downloaded/i);
      if (alreadyDownloadedMatch && alreadyDownloadedMatch[1]) {
        const candidate = alreadyDownloadedMatch[1].trim().replace(/^["']|["']$/g, '');
        if (!/\.f\d+\.[a-z0-9]+$/i.test(candidate)) {
          finalDestination = candidate;
        }
      }

      const destMatch =
        trimmed.match(/Destination:\s*(.+)$/i) ||
        trimmed.match(/\[download\] Destination:\s*(.+)$/i);
      if (destMatch && destMatch[1]) {
        const candidate = destMatch[1].trim().replace(/^["']|["']$/g, '');
        // Exclude temporary fragment streams like Title.f137.mp4 or Title.f251.webm
        if (!/\.f\d+\.[a-z0-9]+$/i.test(candidate) && !candidate.endsWith('.part') && !candidate.endsWith('.ytdl')) {
          finalDestination = candidate;
        }
      }
    }

    // Standard full-video yt-dlp progress (strictly disabled for segment downloads to prevent false 100% jumps)
    const progMatch =
      trimmed.match(
        /\[download\]\s+([\d\.]+)%\s+of\s+([^\s]+)\s+at\s+([^\s]+(?:\s+[^\s]+)?)\s+ETA\s+([^\s]+)/i
      ) ||
      trimmed.match(
        /\[download\]\s+([\d\.]+)%\s+of\s+(?:~\s*)?([\d\.]+\w+)(?:\s+at\s+([\d\.]+\w+\/s))?(?:\s+ETA\s+([\d:]+))?/i
      );

    if (progMatch && !isSegment) {
      const percent = parseFloat(progMatch[1]);
      const rawSize = progMatch[2] || '';
      const size = rawSize.includes('N/A') || rawSize.includes('Unknown') ? '' : rawSize.replace(/^~/, '');
      const rawSpeed = progMatch[3] || '';
      const speed = rawSpeed.includes('Unknown') ? '' : rawSpeed;
      const rawEta = progMatch[4] || '';
      const eta = rawEta.includes('Unknown') ? '' : rawEta;

      emitProgress({
        downloadId,
        percent,
        speed: speed || 'Downloading...',
        eta: eta ? `ETA: ${eta}` : '',
        status: percent >= 100 ? 'Finishing up...' : 'Downloading media fragments...',
        downloadedSize: size,
        isSegment: false,
      });
      return;
    }

    // Real-time progress tracking for Custom Segment cuts via FFmpeg time=HH:MM:SS.ms (stdout and stderr)
    if (isSegment && totalClipSeconds > 0) {
      const timeMatch = trimmed.match(/time=(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)/);
      if (timeMatch) {
        const hours = parseInt(timeMatch[1], 10);
        const minutes = parseInt(timeMatch[2], 10);
        const seconds = parseFloat(timeMatch[3]);
        const curSec = hours * 3600 + minutes * 60 + seconds;

        // When downloading combined video+audio, yt-dlp runs Pass 1 for video, then Pass 2 for audio.
        // Detect pass transition when timestamp resets back towards 0.
        if (options.format === 'video') {
          if (segmentPass === 1 && lastSegmentTimeSec > 2 && curSec < lastSegmentTimeSec - 2) {
            segmentPass = 2;
          }
        }

        const fraction = Math.min(1, Math.max(0, curSec / totalClipSeconds));
        let calculatedPercent = 0;

        if (options.format === 'video') {
          if (segmentPass === 1) {
            // Video stream pass: 0% -> 80%
            calculatedPercent = Math.min(80, Math.round(fraction * 80));
          } else {
            // Audio stream pass: 80% -> 98%
            calculatedPercent = Math.min(98, 80 + Math.round(fraction * 18));
          }
        } else {
          // Audio-only or single stream: 0% -> 98%
          calculatedPercent = Math.min(98, Math.round(fraction * 98));
        }

        // Monotonically increase percentage (never jump backwards)
        const percent = Math.max(lastEmittedPercent, Math.max(1, calculatedPercent));
        lastEmittedPercent = percent;
        lastSegmentTimeSec = curSec;

        let etaStr = '';
        const speedMatch = trimmed.match(/speed=\s*([\d\.]+(?:x|X)?)/i);
        if (speedMatch) {
          const rawSpeed = speedMatch[1].replace(/[xX]$/, '');
          const speedVal = parseFloat(rawSpeed);
          if (speedVal > 0) {
            let remainingStreamSec = Math.max(0, totalClipSeconds - curSec);
            if (options.format === 'video' && segmentPass === 1) {
              remainingStreamSec += totalClipSeconds;
            }
            const remainingWallClockSec = Math.round(remainingStreamSec / speedVal);
            if (remainingWallClockSec > 0 && remainingWallClockSec < 3600) {
              etaStr = formatSecondsToEta(remainingWallClockSec);
            }
          }
        }

        // During custom segment / clip downloads, speed pill is completely hidden.
        emitProgress({
          downloadId,
          percent,
          speed: '',
          eta: etaStr,
          status: 'Downloading clip...',
          isSegment: true,
        });
        return;
      }
    }

    if (trimmed.includes('[Merger]')) {
      lastEmittedPercent = Math.max(lastEmittedPercent, 98);
      emitProgress(
        {
          downloadId,
          percent: 98,
          speed: isSegment ? '' : 'Processing',
          eta: 'A few seconds',
          status: isSegment ? 'Finalizing clip...' : 'Merging video & audio with ffmpeg...',
          isSegment,
        },
        true
      );
    } else if (trimmed.includes('[ExtractAudio]')) {
      lastEmittedPercent = Math.max(lastEmittedPercent, 96);
      emitProgress(
        {
          downloadId,
          percent: 96,
          speed: isSegment ? '' : 'Processing',
          eta: 'A few seconds',
          status: isSegment ? 'Extracting audio clip...' : 'Extracting MP3 audio & embedding artwork...',
          isSegment,
        },
        true
      );
    } else if (trimmed.includes('[ThumbnailsConvertor]')) {
      emitProgress({
        downloadId,
        percent: 95,
        speed: 'Processing',
        eta: '',
        status: 'Converting thumbnail image to JPG...',
        isSegment: false,
      });
    } else if (trimmed.includes('[info] Writing video subtitles')) {
      emitProgress({
        downloadId,
        percent: 90,
        speed: 'Processing',
        eta: '',
        status: 'Writing subtitles & transcripts...',
        isSegment: false,
      });
    }
  };

  proc.stdout.on('data', (chunk: Buffer) => {
    const text = chunk.toString('utf-8');
    const lines = text.split(/[\r\n]+/);
    for (const line of lines) {
      handleLine(line.trim(), false);
    }
  });

  proc.stderr.on('data', (chunk: Buffer) => {
    stderrChunks.push(chunk);
    const text = chunk.toString('utf-8');
    const lines = text.split(/[\r\n]+/);
    for (const line of lines) {
      handleLine(line.trim(), true);
    }
  });

  proc.on('close', async (code) => {
    activeProcesses.delete(downloadId);
    const activeTimer = progressTimers.get(downloadId);
    if (activeTimer) {
      clearTimeout(activeTimer);
      progressTimers.delete(downloadId);
    }

    const isSubtitles = options.format === 'subtitles';
    const isThumbnail = options.format === 'thumbnail';
    const files = fs.existsSync(downloadFolder) ? fs.readdirSync(downloadFolder) : [];
    const rawCustom = options.customFileName ? options.customFileName.trim().replace(/\.[a-zA-Z0-9]+$/, '') : '';
    const baseName =
      rawCustom
        ? sanitizeFilename(rawCustom)
        : sanitizeFilename(detectedTitle || options.title || 'Media');

    if (isSubtitles) {
      // Find all subtitle files matching this video in downloadFolder
      const subCandidates = new Set<string>();
      if (writtenSubtitlePath && fs.existsSync(writtenSubtitlePath)) {
        subCandidates.add(path.basename(writtenSubtitlePath));
      }
      for (const f of files) {
        if (!filesBefore.has(f) && (f.endsWith('.srt') || f.endsWith('.vtt'))) {
          subCandidates.add(f);
        }
        if (
          (f.endsWith('.srt') || f.endsWith('.vtt')) &&
          (f.includes('__sub_tmp') || f.startsWith(baseName) || f.includes(baseName))
        ) {
          subCandidates.add(f);
        }
      }

      const matchingSubs = Array.from(subCandidates);
      if (matchingSubs.length > 0) {
        const bestFile = pickBestSubtitleFile(matchingSubs, baseName, options.subtitleLang);
        if (bestFile) {
          const bestFilePath = path.join(downloadFolder, bestFile);

          try {
            const rawContent = fs.readFileSync(bestFilePath, 'utf-8');
            const { srt, txt } = processVttContent(rawContent);

            if (options.subtitleFormat === 'txt') {
              const txtFileName = `${baseName}.txt`;
              const txtFilePath = path.join(downloadFolder, txtFileName);
              fs.writeFileSync(txtFilePath, txt, 'utf-8');
              finalDestination = txtFilePath;
            } else {
              // Clean SRT format
              const targetSrtName = `${baseName}.srt`;
              const targetSrtPath = path.join(downloadFolder, targetSrtName);
              fs.writeFileSync(targetSrtPath, srt, 'utf-8');
              finalDestination = targetSrtPath;
            }

            // Clean up temporary .vtt and intermediate subtitle files
            for (const f of matchingSubs) {
              const p = path.join(downloadFolder, f);
              if (p !== finalDestination) {
                try {
                  fs.unlinkSync(p);
                } catch {}
              }
            }
            for (const f of files) {
              if (f.includes('__sub_tmp')) {
                const p = path.join(downloadFolder, f);
                if (p !== finalDestination) {
                  try {
                    fs.unlinkSync(p);
                  } catch {}
                }
              }
            }
          } catch (procErr) {
            console.error('Error processing subtitle file:', procErr);
            finalDestination = bestFilePath;
          }

          if (finalDestination && fs.existsSync(finalDestination)) {
            try {
              if (fs.statSync(finalDestination).size > 0) {
                callbacks.onComplete({
                  downloadId,
                  filePath: finalDestination,
                  folderPath: downloadFolder,
                  title: options.customFileName || detectedTitle || options.title || 'Subtitles',
                  format: options.format,
                });
                return;
              }
            } catch {}
          }
        }
      }

      callbacks.onError({
        downloadId,
        error:
          'No subtitles or captions are available for this media.',
      });
      return;
    }

    if (isThumbnail) {
      const thumbExts = ['.webp', '.jpg', '.jpeg', '.png'];
      let candidateThumbPath = '';

      if (writtenThumbnailPath && fs.existsSync(writtenThumbnailPath)) {
        candidateThumbPath = writtenThumbnailPath;
      } else {
        const newFiles = files.filter(
          (f) => !filesBefore.has(f) && thumbExts.some((ext) => f.toLowerCase().endsWith(ext))
        );
        if (newFiles.length > 0) {
          candidateThumbPath = path.join(downloadFolder, newFiles[0]);
        } else {
          const matchingThumb = files.find(
            (f) =>
              (f.startsWith(baseName) || f.includes(baseName) || f.includes('__thumb_tmp')) &&
              thumbExts.some((ext) => f.toLowerCase().endsWith(ext))
          );
          if (matchingThumb) {
            candidateThumbPath = path.join(downloadFolder, matchingThumb);
          } else {
            const anyThumb = files.find((f) => thumbExts.some((ext) => f.toLowerCase().endsWith(ext)));
            if (anyThumb) {
              candidateThumbPath = path.join(downloadFolder, anyThumb);
            }
          }
        }
      }

      if (candidateThumbPath && fs.existsSync(candidateThumbPath)) {
        const requestedFormat = options.thumbnailFormat || 'raw';

        if (requestedFormat === 'jpg') {
          const targetJpg = path.join(downloadFolder, `${baseName}.jpg`);
          if (
            candidateThumbPath.toLowerCase().endsWith('.jpg') ||
            candidateThumbPath.toLowerCase().endsWith('.jpeg')
          ) {
            if (candidateThumbPath !== targetJpg) {
              try {
                fs.renameSync(candidateThumbPath, targetJpg);
              } catch {}
            }
            finalDestination = fs.existsSync(targetJpg) ? targetJpg : candidateThumbPath;
          } else {
            const ok = await convertImageWithFfmpeg(ffmpeg, candidateThumbPath, targetJpg, 'jpg');
            if (ok && fs.existsSync(targetJpg)) {
              if (candidateThumbPath !== targetJpg) {
                try {
                  fs.unlinkSync(candidateThumbPath);
                } catch {}
              }
              finalDestination = targetJpg;
            } else {
              finalDestination = candidateThumbPath;
            }
          }
        } else if (requestedFormat === 'png') {
          const targetPng = path.join(downloadFolder, `${baseName}.png`);
          if (candidateThumbPath.toLowerCase().endsWith('.png')) {
            if (candidateThumbPath !== targetPng) {
              try {
                fs.renameSync(candidateThumbPath, targetPng);
              } catch {}
            }
            finalDestination = fs.existsSync(targetPng) ? targetPng : candidateThumbPath;
          } else {
            const ok = await convertImageWithFfmpeg(ffmpeg, candidateThumbPath, targetPng, 'png');
            if (ok && fs.existsSync(targetPng)) {
              if (candidateThumbPath !== targetPng) {
                try {
                  fs.unlinkSync(candidateThumbPath);
                } catch {}
              }
              finalDestination = targetPng;
            } else {
              finalDestination = candidateThumbPath;
            }
          }
        } else {
          // raw: preserve original server format but standardize filename to baseName
          const rawExt = path.extname(candidateThumbPath) || '.webp';
          const targetRaw = path.join(downloadFolder, `${baseName}${rawExt}`);
          if (candidateThumbPath !== targetRaw) {
            try {
              fs.renameSync(candidateThumbPath, targetRaw);
              finalDestination = fs.existsSync(targetRaw) ? targetRaw : candidateThumbPath;
            } catch {
              finalDestination = candidateThumbPath;
            }
          } else {
            finalDestination = candidateThumbPath;
          }
        }
      }

      // Clean up any remaining intermediate __thumb_tmp files
      const refreshedThumbFiles = fs.existsSync(downloadFolder) ? fs.readdirSync(downloadFolder) : [];
      for (const f of refreshedThumbFiles) {
        if (f.includes('__thumb_tmp')) {
          const p = path.join(downloadFolder, f);
          if (p !== finalDestination) {
            try {
              fs.unlinkSync(p);
            } catch {}
          }
        }
      }

      if (finalDestination && fs.existsSync(finalDestination)) {
        try {
          if (fs.statSync(finalDestination).size > 0) {
            callbacks.onComplete({
              downloadId,
              filePath: finalDestination,
              folderPath: downloadFolder,
              title: options.customFileName || detectedTitle || options.title || 'Thumbnail',
              format: options.format,
            });
            return;
          }
        } catch {}
      }

      callbacks.onError({
        downloadId,
        error: 'Failed to download or locate video thumbnail.',
      });
      return;
    }

    if (code === 0) {
      if (isSegment) {
        emitProgress(
          {
            downloadId,
            percent: 100,
            speed: '',
            eta: '',
            status: 'Complete!',
            isSegment: true,
          },
          true
        );
      }

      // Audio temporary file promotion:
      // yt-dlp extracted audio to [baseName].__audio_tmp.[ext]. Promote it to [baseName].[ext]
      if (options.format === 'audio') {
        const audioExts = ['.mp3', '.m4a', '.opus', '.webm', '.ogg', '.aac', '.flac', '.wav'];
        const currentFiles = fs.existsSync(downloadFolder) ? fs.readdirSync(downloadFolder) : [];
        const audioTmpFile = currentFiles.find(
          (f) => f.includes('__audio_tmp') && audioExts.some((ext) => f.toLowerCase().endsWith(ext))
        );
        if (audioTmpFile) {
          const ext = path.extname(audioTmpFile) || '.mp3';
          const targetAudioPath = path.join(downloadFolder, `${baseName}${ext}`);
          const tmpAudioPath = path.join(downloadFolder, audioTmpFile);
          try {
            if (tmpAudioPath !== targetAudioPath) {
              if (fs.existsSync(targetAudioPath)) {
                try {
                  fs.unlinkSync(targetAudioPath);
                } catch {}
              }
              fs.renameSync(tmpAudioPath, targetAudioPath);
            }
            finalDestination = targetAudioPath;
          } catch (renameErr) {
            console.error('Error renaming audio file in startDownload:', renameErr);
            finalDestination = tmpAudioPath;
          }
        }
        // Clean up any remaining intermediate __audio_tmp files
        const refreshedAudioFiles = fs.existsSync(downloadFolder) ? fs.readdirSync(downloadFolder) : [];
        for (const f of refreshedAudioFiles) {
          if (f.includes('__audio_tmp')) {
            const p = path.join(downloadFolder, f);
            if (p !== finalDestination) {
              try {
                fs.unlinkSync(p);
              } catch {}
            }
          }
        }
      }

      // Strict disk verification: confirm file exists at finalDestination or in downloadFolder
      if (!finalDestination || !fs.existsSync(finalDestination) || fs.statSync(finalDestination).size === 0) {
        const filesAfter = fs.existsSync(downloadFolder) ? fs.readdirSync(downloadFolder) : [];
        const matchingMedia = filesAfter.filter((f) => {
          // Strictly exclude temporary fragments and incomplete parts
          if (/\.f\d+\./i.test(f) || f.endsWith('.part') || f.endsWith('.ytdl')) return false;
          if (options.format === 'video') {
            return f.endsWith('.mp4') || f.endsWith('.mkv') || f.endsWith('.webm');
          }
          if (options.format === 'audio') {
            return (
              f.endsWith('.mp3') ||
              f.endsWith('.m4a') ||
              f.endsWith('.opus') ||
              f.endsWith('.webm') ||
              f.endsWith('.ogg')
            );
          }
          return false;
        });

        // Filter files matching the target base name or detected title
        const baseLower = baseName.toLowerCase();
        const candidateFiles = matchingMedia.filter((f) => {
          const fLower = f.toLowerCase();
          return fLower.startsWith(baseLower) || fLower.includes(baseLower);
        });

        const pool = (candidateFiles.length > 0 ? candidateFiles : matchingMedia).filter((f) => {
          try {
            return fs.statSync(path.join(downloadFolder, f)).size > 0;
          } catch {
            return false;
          }
        });
        if (pool.length > 0) {
          pool.sort((a, b) => {
            const statA = fs.statSync(path.join(downloadFolder, a));
            const statB = fs.statSync(path.join(downloadFolder, b));
            return statB.mtimeMs - statA.mtimeMs;
          });
          finalDestination = path.join(downloadFolder, pool[0]);
        }
      }

      if (!finalDestination || !fs.existsSync(finalDestination) || fs.statSync(finalDestination).size === 0) {
        callbacks.onError({
          downloadId,
          error: 'Downloaded file not found on disk. Please verify the destination folder.',
        });
        return;
      }

      const defaultTitle = isSegment && options.title ? `${options.title} (Clip)` : (options.title || 'Media Download');
      callbacks.onComplete({
        downloadId,
        filePath: finalDestination,
        folderPath: downloadFolder,
        title: options.customFileName || (isSegment && detectedTitle ? `${detectedTitle} (Clip)` : (detectedTitle || defaultTitle)),
        format: options.format,
      });
    } else {
      const errStr = Buffer.concat(stderrChunks).toString('utf-8').trim();
      callbacks.onError({
        downloadId,
        error: formatDiagnosticError(errStr) || `Process exited with code ${code}`,
      });
    }
  });

  proc.on('error', (err) => {
    activeProcesses.delete(downloadId);
    const activeTimer = progressTimers.get(downloadId);
    if (activeTimer) {
      clearTimeout(activeTimer);
      progressTimers.delete(downloadId);
    }
    callbacks.onError({
      downloadId,
      error: err.message,
    });
  });

  return downloadId;
}

export function cancelDownload(downloadId: string): boolean {
  const activeTimer = progressTimers.get(downloadId);
  if (activeTimer) {
    clearTimeout(activeTimer);
    progressTimers.delete(downloadId);
  }

  // Also check active queues in case ID was cross-passed
  if (activeQueues.has(downloadId)) {
    return cancelPlaylistQueue(downloadId);
  }

  const proc = activeProcesses.get(downloadId);
  if (!proc) return false;

  try {
    if (process.platform === 'win32' && proc.pid) {
      spawn('taskkill', ['/pid', proc.pid.toString(), '/T', '/F']);
    } else {
      proc.kill('SIGTERM');
    }
  } catch (err) {
    console.error('Error cancelling download:', err);
  }
  activeProcesses.delete(downloadId);
  return true;
}

async function downloadSinglePlaylistItemStream(
  item: PlaylistDownloadItem,
  itemFormat: 'video' | 'audio' | 'subtitles' | 'thumbnail',
  destinationFolder: string,
  options: StartPlaylistDownloadOptions,
  binaries: { ytDlp: string; ffmpeg: string },
  queueState: QueueState,
  onProgressSnippet: (percent: number, speed: string, eta: string, status: string) => void,
  onQualityFallback?: (payload: QualityFallbackPayload) => void
): Promise<boolean> {
  // Step 4: Sanitize item URL to pure canonical single-video URL without playlist params
  let targetUrl = item.url.trim();
  const ytMatch = targetUrl.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  if (ytMatch && ytMatch[1]) {
    targetUrl = `https://www.youtube.com/watch?v=${ytMatch[1]}`;
  } else {
    try {
      const parsedUrl = new URL(targetUrl);
      if (parsedUrl.searchParams.has('list')) {
        parsedUrl.searchParams.delete('list');
        parsedUrl.searchParams.delete('index');
        targetUrl = parsedUrl.toString();
      }
    } catch {}
  }

  // Ensure destinationFolder exists on disk immediately before preparing stream
  if (!fs.existsSync(destinationFolder)) {
    fs.mkdirSync(destinationFolder, { recursive: true });
  }

  let extPattern = '%(ext)s';
  if (itemFormat === 'audio') {
    extPattern = '__audio_tmp.%(ext)s';
  } else if (itemFormat === 'thumbnail') {
    extPattern = '__thumb_tmp.%(ext)s';
  } else if (itemFormat === 'subtitles') {
    extPattern = '__sub_tmp.%(ext)s';
  }

  const filenamePattern = buildPlaylistItemFilename(
    '%(title)s',
    item.index,
    options.namingConfig,
    extPattern
  );
  const outputPath = path.join(destinationFolder, filenamePattern);

  const args: string[] = [
    '--newline',
    '--no-warnings',
    '--no-mtime',
    '--no-playlist',
    '--force-overwrites',
    '--socket-timeout',
    '15',
    '--file-access-retries',
    '3',
    '--user-agent',
    DEFAULT_USER_AGENT,
    '--ffmpeg-location',
    binaries.ffmpeg,
    '-o',
    outputPath,
    '--progress-template',
    'download:[download] %(progress._percent_str)s of %(progress._total_bytes_str,progress._total_bytes_estimate_str)s at %(progress._speed_str)s ETA %(progress._eta_str)s',
  ];

  if (itemFormat === 'video') {
    args.push(
      '--concurrent-fragments',
      '8',
      '--http-chunk-size',
      '10M'
    );
    args.push('-f', 'bestvideo+bestaudio/best');
    if (options.resolution && options.resolution > 0) {
      args.push('-S', `res:${options.resolution}`);
    }
    args.push(
      '--merge-output-format',
      'mp4',
      '--postprocessor-args',
      'Merger:-c copy'
    );
  } else if (itemFormat === 'subtitles') {
    const cleanTag = (options.subtitleLang || '').trim().toLowerCase().replace(/[^a-z0-9_-]/gi, '');
    const subLangs = cleanTag ? `${cleanTag},${cleanTag}-orig,${cleanTag}-*` : 'all';
    args.push(
      '--skip-download',
      '--ignore-config',
      '--write-subs',
      '--write-auto-subs',
      '--sub-format',
      'vtt',
      '--sub-langs',
      subLangs,
      '--ignore-errors'
    );
  } else if (itemFormat === 'thumbnail') {
    args.push('--write-thumbnail', '--skip-download');
  } else {
    // Audio Quality options
    args.push(
      '--concurrent-fragments',
      '8',
      '--http-chunk-size',
      '10M',
      '-f',
      'bestaudio/best'
    );
    const audioQ = options.audioQuality || 'best_320';
    if (audioQ === 'original') {
      args.push('-x');
    } else if (audioQ === 'mp3_256') {
      args.push('-x', '--audio-format', 'mp3', '--audio-quality', '256K', '--embed-thumbnail');
    } else if (audioQ === 'mp3_192') {
      args.push('-x', '--audio-format', 'mp3', '--audio-quality', '192K', '--embed-thumbnail');
    } else if (audioQ === 'mp3_128') {
      args.push('-x', '--audio-format', 'mp3', '--audio-quality', '128K', '--embed-thumbnail');
    } else {
      args.push('-x', '--audio-format', 'mp3', '--audio-quality', '0', '--embed-thumbnail');
    }
  }

  args.push(targetUrl);

  let itemTitle = item.title;
  let itemFallbackEmitted = false;
  let finalItemPath = '';
  let writtenThumbnailPath = '';
  let writtenSubtitlePath = '';
  const existingBeforeFiles = new Set(
    fs.existsSync(destinationFolder) ? fs.readdirSync(destinationFolder) : []
  );

  return new Promise<boolean>((resolveStream) => {
    const proc = spawn(binaries.ytDlp, args, { windowsHide: true });
    queueState.currentProc = proc;

    // Safety timeout guard (10 minutes max per sub-task)
    const safetyTimer = setTimeout(() => {
      try {
        if (queueState.currentProc === proc) {
          if (process.platform === 'win32' && proc.pid) {
            spawn('taskkill', ['/pid', proc.pid.toString(), '/T', '/F']);
          } else {
            proc.kill('SIGKILL');
          }
        }
      } catch {}
    }, 600000);

    // Step 2: Drain stderr to prevent Windows OS pipe buffer deadlocks
    proc.stderr.on('data', () => {
      // Drained to prevent OS buffer deadlocks
    });

    proc.stdout.on('data', (chunk: Buffer) => {
      const text = chunk.toString('utf-8');
      const lines = text.split(/\r?\n/);

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;

        const mergerMatch = trimmed.match(/\[Merger\]\s+Merging formats into\s+["']?([^"'\r\n]+)["']?/i);
        if (mergerMatch && mergerMatch[1]) {
          finalItemPath = mergerMatch[1].trim();
        }

        const extractAudioMatch = trimmed.match(/\[ExtractAudio\]\s+Destination:\s+["']?([^"'\r\n]+)["']?/i);
        if (extractAudioMatch && extractAudioMatch[1]) {
          finalItemPath = extractAudioMatch[1].trim();
        }

        const destMatch =
          trimmed.match(/Destination:\s*(.+)$/i) ||
          trimmed.match(/\[download\] Destination:\s*(.+)$/i);
        if (destMatch && destMatch[1]) {
          const candidate = destMatch[1].trim().replace(/^["']|["']$/g, '');
          if (!/\.f\d+\.[a-z0-9]+$/i.test(candidate) && !candidate.endsWith('.part') && !candidate.endsWith('.ytdl')) {
            finalItemPath = candidate;
          }
        }

        const thumbLineMatch = trimmed.match(/\[info\]\s+Writing video thumbnail(?:\s+\d+)?\s+to:\s*(.+)$/i);
        if (thumbLineMatch && thumbLineMatch[1]) {
          writtenThumbnailPath = thumbLineMatch[1].trim();
        }

        const subLineMatch = trimmed.match(/\[info\]\s+Writing video subtitles\s+to:\s*(.+)$/i);
        if (subLineMatch && subLineMatch[1]) {
          writtenSubtitlePath = subLineMatch[1].trim();
        }

        const progMatch =
          trimmed.match(
            /\[download\]\s+([\d\.]+)%\s+of\s+([^\s]+)\s+at\s+([^\s]+(?:\s+[^\s]+)?)\s+ETA\s+([^\s]+)/i
          ) ||
          trimmed.match(
            /\[download\]\s+([\d\.]+)%\s+of\s+(?:~\s*)?([\d\.]+\w+)(?:\s+at\s+([\d\.]+\w+\/s))?(?:\s+ETA\s+([\d:]+))?/i
          );

        // Step 3: Match progress for video/audio, subtitles, thumbnails, audio extraction and merging
        if (progMatch) {
          const itemPercent = parseFloat(progMatch[1]);
          const rawSpeed = progMatch[3] || '';
          const speed = rawSpeed.includes('Unknown') ? '' : rawSpeed;
          const rawEta = progMatch[4] || '';
          const eta = rawEta.includes('Unknown') ? '' : rawEta;
          onProgressSnippet(
            itemPercent,
            speed || 'Downloading...',
            eta ? `ETA: ${eta}` : '',
            `Downloading ${itemFormat}...`
          );
        } else if (trimmed.includes('[info] Writing video subtitles') || trimmed.includes('[info] There are no subtitles')) {
          onProgressSnippet(50, 'Extracting', '', `Writing ${itemFormat}...`);
        } else if (trimmed.includes('[info] Writing video thumbnail')) {
          onProgressSnippet(50, 'Extracting', '', `Writing ${itemFormat}...`);
        } else if (trimmed.includes('[ExtractAudio]')) {
          onProgressSnippet(90, 'Processing', 'A few seconds', `Converting ${itemFormat}...`);
        } else if (trimmed.includes('[Merger]')) {
          onProgressSnippet(98, 'Processing', 'A few seconds', `Merging ${itemFormat}...`);
        }
      }
    });

    proc.on('close', async (code) => {
      clearTimeout(safetyTimer);
      queueState.currentProc = undefined;

      if (queueState.isCancelled) {
        resolveStream(false);
        return;
      }

      const basePrefix = sanitizeWindowsPathSegment(itemTitle || item.title || `Track-${item.index}`, 80);
      const finalItemBaseName = buildPlaylistItemFilename(
        basePrefix,
        item.index,
        options.namingConfig,
        ''
      );

      if (itemFormat === 'subtitles') {
        const currentFiles = fs.existsSync(destinationFolder) ? fs.readdirSync(destinationFolder) : [];
        const subCandidates = new Set<string>();

        if (writtenSubtitlePath && fs.existsSync(writtenSubtitlePath)) {
          subCandidates.add(path.basename(writtenSubtitlePath));
        }
        for (const f of currentFiles) {
          if (!existingBeforeFiles.has(f) && (f.endsWith('.srt') || f.endsWith('.vtt'))) {
            subCandidates.add(f);
          }
          if (
            (f.endsWith('.srt') || f.endsWith('.vtt')) &&
            (f.startsWith(finalItemBaseName) ||
              f.includes(finalItemBaseName) ||
              f.includes('__sub_tmp') ||
              f.includes(basePrefix) ||
              f.includes(sanitizeFilename(item.title)))
          ) {
            subCandidates.add(f);
          }
        }

        const matchingSubs = Array.from(subCandidates);
        if (matchingSubs.length > 0) {
          const bestFile = pickBestSubtitleFile(
            matchingSubs,
            basePrefix,
            options.subtitleLang
          );
          if (bestFile) {
            const bestFilePath = path.join(destinationFolder, bestFile);

            try {
              const rawContent = fs.readFileSync(bestFilePath, 'utf-8');
              const { srt, txt } = processVttContent(rawContent);

              let targetFilePath = '';
              if (options.subtitleFormat === 'txt') {
                const txtFileName = `${finalItemBaseName}.txt`;
                targetFilePath = path.join(destinationFolder, txtFileName);
                fs.writeFileSync(targetFilePath, txt, 'utf-8');
              } else {
                const srtFileName = `${finalItemBaseName}.srt`;
                targetFilePath = path.join(destinationFolder, srtFileName);
                fs.writeFileSync(targetFilePath, srt, 'utf-8');
              }

              for (const f of matchingSubs) {
                const p = path.join(destinationFolder, f);
                if (p !== targetFilePath) {
                  try {
                    fs.unlinkSync(p);
                  } catch {}
                }
              }

              // Clean up any remaining intermediate __sub_tmp files
              const refreshedSubFiles = fs.existsSync(destinationFolder) ? fs.readdirSync(destinationFolder) : [];
              for (const f of refreshedSubFiles) {
                if (f.includes('__sub_tmp')) {
                  const p = path.join(destinationFolder, f);
                  if (p !== targetFilePath) {
                    try {
                      fs.unlinkSync(p);
                    } catch {}
                  }
                }
              }

              if (targetFilePath && fs.existsSync(targetFilePath)) {
                try {
                  if (fs.statSync(targetFilePath).size > 0) {
                    resolveStream(true);
                    return;
                  }
                } catch {}
              }
            } catch (err) {
              console.error('Error generating clean subtitle for playlist item:', err);
            }
          }
        }
        resolveStream(false);
        return;
      }

      if (itemFormat === 'thumbnail') {
        const currentFiles = fs.existsSync(destinationFolder) ? fs.readdirSync(destinationFolder) : [];
        const thumbExts = ['.webp', '.jpg', '.jpeg', '.png'];
        let candidateThumbPath = '';

        if (writtenThumbnailPath && fs.existsSync(writtenThumbnailPath)) {
          candidateThumbPath = writtenThumbnailPath;
        } else {
          const newFiles = currentFiles.filter(
            (f) => !existingBeforeFiles.has(f) && thumbExts.some((ext) => f.toLowerCase().endsWith(ext))
          );
          if (newFiles.length > 0) {
            candidateThumbPath = path.join(destinationFolder, newFiles[0]);
          } else {
            const matchingThumb = currentFiles.find(
              (f) =>
                (f.startsWith(finalItemBaseName) ||
                  f.includes(finalItemBaseName) ||
                  f.includes('__thumb_tmp') ||
                  f.startsWith(basePrefix) ||
                  f.includes(basePrefix)) &&
                thumbExts.some((ext) => f.toLowerCase().endsWith(ext))
            );
            if (matchingThumb) {
              candidateThumbPath = path.join(destinationFolder, matchingThumb);
            } else {
              const anyThumb = currentFiles.find((f) => thumbExts.some((ext) => f.toLowerCase().endsWith(ext)));
              if (anyThumb) {
                candidateThumbPath = path.join(destinationFolder, anyThumb);
              }
            }
          }
        }

        if (candidateThumbPath && fs.existsSync(candidateThumbPath)) {
          const reqFormat = options.thumbnailFormat || 'raw';
          let finalThumbPath = candidateThumbPath;

          if (reqFormat === 'jpg') {
            const targetJpg = path.join(destinationFolder, `${finalItemBaseName}.jpg`);
            if (
              candidateThumbPath.toLowerCase().endsWith('.jpg') ||
              candidateThumbPath.toLowerCase().endsWith('.jpeg')
            ) {
              if (candidateThumbPath !== targetJpg) {
                try {
                  fs.renameSync(candidateThumbPath, targetJpg);
                } catch {}
              }
              finalThumbPath = fs.existsSync(targetJpg) ? targetJpg : candidateThumbPath;
            } else {
              const ok = await convertImageWithFfmpeg(binaries.ffmpeg, candidateThumbPath, targetJpg, 'jpg');
              if (ok && fs.existsSync(targetJpg)) {
                if (candidateThumbPath !== targetJpg) {
                  try {
                    fs.unlinkSync(candidateThumbPath);
                  } catch {}
                }
                finalThumbPath = targetJpg;
              }
            }
          } else if (reqFormat === 'png') {
            const targetPng = path.join(destinationFolder, `${finalItemBaseName}.png`);
            if (candidateThumbPath.toLowerCase().endsWith('.png')) {
              if (candidateThumbPath !== targetPng) {
                try {
                  fs.renameSync(candidateThumbPath, targetPng);
                } catch {}
              }
              finalThumbPath = fs.existsSync(targetPng) ? targetPng : candidateThumbPath;
            } else {
              const ok = await convertImageWithFfmpeg(binaries.ffmpeg, candidateThumbPath, targetPng, 'png');
              if (ok && fs.existsSync(targetPng)) {
                if (candidateThumbPath !== targetPng) {
                  try {
                    fs.unlinkSync(candidateThumbPath);
                  } catch {}
                }
                finalThumbPath = targetPng;
              }
            }
          } else {
            // raw: rename to standardized finalItemBaseName
            const rawExt = path.extname(candidateThumbPath) || '.webp';
            const targetRaw = path.join(destinationFolder, `${finalItemBaseName}${rawExt}`);
            if (candidateThumbPath !== targetRaw) {
              try {
                fs.renameSync(candidateThumbPath, targetRaw);
                finalThumbPath = fs.existsSync(targetRaw) ? targetRaw : candidateThumbPath;
              } catch {
                finalThumbPath = candidateThumbPath;
              }
            } else {
              finalThumbPath = candidateThumbPath;
            }
          }

          // Clean up any remaining intermediate __thumb_tmp files
          const refreshedThumbFiles = fs.existsSync(destinationFolder) ? fs.readdirSync(destinationFolder) : [];
          for (const f of refreshedThumbFiles) {
            if (f.includes('__thumb_tmp')) {
              const p = path.join(destinationFolder, f);
              if (p !== finalThumbPath) {
                try {
                  fs.unlinkSync(p);
                } catch {}
              }
            }
          }

          if (fs.existsSync(finalThumbPath)) {
            try {
              if (fs.statSync(finalThumbPath).size > 0) {
                resolveStream(true);
                return;
              }
            } catch {}
          }
        }
        resolveStream(false);
        return;
      }

      if (code === 0) {
        // Audio temporary file promotion:
        // yt-dlp extracted audio to [finalItemBaseName].__audio_tmp.[ext]. Promote it to [finalItemBaseName].[ext]
        if (itemFormat === 'audio') {
          const audioExts = ['.mp3', '.m4a', '.opus', '.webm', '.ogg', '.aac', '.flac', '.wav'];
          const currentFiles = fs.existsSync(destinationFolder) ? fs.readdirSync(destinationFolder) : [];
          const audioTmpFile = currentFiles.find(
            (f) => f.includes('__audio_tmp') && audioExts.some((ext) => f.toLowerCase().endsWith(ext))
          );
          if (audioTmpFile) {
            const ext = path.extname(audioTmpFile) || '.mp3';
            const targetAudioPath = path.join(destinationFolder, `${finalItemBaseName}${ext}`);
            const tmpAudioPath = path.join(destinationFolder, audioTmpFile);
            try {
              if (tmpAudioPath !== targetAudioPath) {
                if (fs.existsSync(targetAudioPath)) {
                  try {
                    fs.unlinkSync(targetAudioPath);
                  } catch {}
                }
                fs.renameSync(tmpAudioPath, targetAudioPath);
              }
              finalItemPath = targetAudioPath;
            } catch (renameErr) {
              console.error('Error renaming audio in playlist item:', renameErr);
              finalItemPath = tmpAudioPath;
            }
          }
          // Clean up any remaining intermediate __audio_tmp files
          const refreshedAudioFiles = fs.existsSync(destinationFolder) ? fs.readdirSync(destinationFolder) : [];
          for (const f of refreshedAudioFiles) {
            if (f.includes('__audio_tmp')) {
              const p = path.join(destinationFolder, f);
              if (p !== finalItemPath) {
                try {
                  fs.unlinkSync(p);
                } catch {}
              }
            }
          }
        }

        if (finalItemPath && fs.existsSync(finalItemPath)) {
          try {
            if (fs.statSync(finalItemPath).size > 0) {
              resolveStream(true);
              return;
            }
          } catch {}
        }

        // Confirm media file exists on disk, ignoring temporary fragments
        const currentFiles = fs.existsSync(destinationFolder) ? fs.readdirSync(destinationFolder) : [];
        const matchingFile = currentFiles.find((f) => {
          if (/\.f\d+\./i.test(f) || f.endsWith('.part') || f.endsWith('.ytdl')) return false;
          if (!f.startsWith(basePrefix) && !f.includes(basePrefix) && !f.includes(finalItemBaseName)) return false;
          if (itemFormat === 'video' && !(f.endsWith('.mp4') || f.endsWith('.mkv') || f.endsWith('.webm'))) return false;
          if (itemFormat === 'audio' && !(f.endsWith('.mp3') || f.endsWith('.m4a') || f.endsWith('.opus') || f.endsWith('.webm') || f.endsWith('.ogg'))) return false;
          try {
            return fs.statSync(path.join(destinationFolder, f)).size > 0;
          } catch {
            return false;
          }
        });
        resolveStream(Boolean(matchingFile));
      } else {
        console.warn(`Playlist item ${item.title} (${itemFormat}) exited with code ${code}, skipping...`);
        resolveStream(false);
      }
    });

    proc.on('error', (err) => {
      clearTimeout(safetyTimer);
      queueState.currentProc = undefined;
      console.warn(`Error on playlist item ${item.title} (${itemFormat}):`, err);
      resolveStream(false);
    });
  });
}

// Sequential Playlist Queue Downloader directly into downloadPath (No subfolder)
export function startPlaylistDownload(
  options: StartPlaylistDownloadOptions,
  config: AppConfig,
  callbacks: {
    onProgress: (p: PlaylistQueueProgressPayload) => void;
    onComplete: (c: PlaylistQueueCompletePayload) => void;
    onError: (e: { queueId: string; error: string }) => void;
    onCancelled: (queueId: string) => void;
    onQualityFallback?: (payload: QualityFallbackPayload) => void;
  }
): string {
  const queueId = Math.random().toString(36).substring(2, 9);
  const queueState: QueueState = { isCancelled: false };
  activeQueues.set(queueId, queueState);

  const { ytDlp, ffmpeg } = getBinaryPaths();
  // Base download folder from user configuration
  let baseDownloadFolder = (config.downloadPath || (process.env.USERPROFILE ? path.join(process.env.USERPROFILE, 'Downloads') : '')).trim();
  if (!baseDownloadFolder) {
    baseDownloadFolder = path.join(process.cwd(), 'downloads');
  }
  baseDownloadFolder = baseDownloadFolder.replace(/[\\/]+$/, '');

  // Dedicated subfolder for playlist inside base download directory
  let rawSubfolder = '';
  if (options.folderConfig?.mode === 'custom' && options.folderConfig.customFolderName?.trim()) {
    rawSubfolder = options.folderConfig.customFolderName.trim();
  } else if (options.subfolderName && options.subfolderName.trim()) {
    rawSubfolder = options.subfolderName.trim();
  } else {
    rawSubfolder = (options.playlistTitle || '').trim() || 'Playlist Videos';
  }

  const subfolder = sanitizeWindowsPathSegment(rawSubfolder, 80) || 'Playlist Videos';

  // Prevent duplicate subfolder concatenation if base folder already ends with subfolder
  const baseFolderName = path.basename(path.resolve(baseDownloadFolder));
  const isDuplicate = baseFolderName.toLowerCase() === subfolder.toLowerCase();

  const targetFolder = isDuplicate ? path.resolve(baseDownloadFolder) : path.join(baseDownloadFolder, subfolder);

  if (!fs.existsSync(targetFolder)) {
    fs.mkdirSync(targetFolder, { recursive: true });
  }

  // Step 1: Defer queue execution loop via setImmediate so startPlaylistDownload
  // synchronously returns queueId to IPC and App.tsx initializes activeDownload state first
  setImmediate(() => {
    (async () => {
      const totalItems = options.items.length;
      let completedItems = 0;
      let failedItems = 0;
      let hasAnyItemFallenBack = false;

      let lastQueueProgressTime = 0;
      let pendingQueuePayload: PlaylistQueueProgressPayload | null = null;
      let queueProgressTimer: NodeJS.Timeout | null = null;

      const emitQueueProgress = (payload: PlaylistQueueProgressPayload, force: boolean = false) => {
        const now = Date.now();
        const isImmediate = force || payload.overallPercent >= 100 || payload.overallPercent <= 1;

        if (isImmediate || now - lastQueueProgressTime >= 150) {
          if (queueProgressTimer) {
            clearTimeout(queueProgressTimer);
            queueProgressTimer = null;
          }
          lastQueueProgressTime = now;
          pendingQueuePayload = null;
          callbacks.onProgress(payload);
        } else {
          pendingQueuePayload = payload;
          if (!queueProgressTimer) {
            const delay = Math.max(0, 150 - (now - lastQueueProgressTime));
            queueProgressTimer = setTimeout(() => {
              queueProgressTimer = null;
              if (pendingQueuePayload) {
                lastQueueProgressTime = Date.now();
                callbacks.onProgress(pendingQueuePayload);
                pendingQueuePayload = null;
              }
            }, delay);
          }
        }
      };

    const isBundle = Boolean(
      options.includeExtraFiles &&
      Object.values(options.includeExtraFiles).filter(Boolean).length >= 2
    );

    const formatsToRun: ('video' | 'audio' | 'subtitles' | 'thumbnail')[] = isBundle
      ? (['video', 'audio', 'subtitles', 'thumbnail'] as const).filter(
          (f) => options.includeExtraFiles?.[f]
        )
      : [options.format];
    const formatsPerItem = formatsToRun.length > 0 ? formatsToRun.length : 1;
    const totalTasks = totalItems * formatsPerItem;

    // Emit initial responsive 1% progress so UI never hangs at 0.0%
    emitQueueProgress({
      queueId,
      playlistTitle: options.playlistTitle,
      totalItems,
      completedItems: 0,
      currentItemIndex: 1,
      currentTitle: options.items[0]?.title || 'Starting...',
      itemPercent: 1,
      overallPercent: 1,
      speed: 'Starting...',
      eta: 'Calculating...',
      status: `[1/${totalItems}] Starting downloads...`,
    }, true);

    for (let i = 0; i < totalItems; i++) {
      if (queueState.isCancelled) {
        callbacks.onCancelled(queueId);
        return;
      }

      const item = options.items[i];

      const itemSubfolderName = buildPlaylistItemFilename(
        item.title,
        item.index,
        options.namingConfig,
        ''
      );

      const destinationFolder = isBundle
        ? path.join(targetFolder, itemSubfolderName)
        : targetFolder;

      // Always guarantee destinationFolder exists before downloading
      if (!fs.existsSync(destinationFolder)) {
        fs.mkdirSync(destinationFolder, { recursive: true });
      }

      let allStreamsOk = true;

      for (let s = 0; s < formatsToRun.length; s++) {
        if (queueState.isCancelled) {
          callbacks.onCancelled(queueId);
          return;
        }

        const currentStreamFormat = formatsToRun[s];
        const taskIndex = i * formatsToRun.length + s;
        const initialTaskPercent = Math.max(1, Math.min(100, Math.round((taskIndex / totalTasks) * 100)));

        emitQueueProgress({
          queueId,
          playlistTitle: options.playlistTitle,
          totalItems,
          completedItems,
          currentItemIndex: i + 1,
          currentTitle: item.title,
          itemPercent: 0,
          overallPercent: initialTaskPercent,
          speed: 'Starting...',
          eta: 'Calculating...',
          status: `[${i + 1}/${totalItems}] Downloading ${currentStreamFormat}...`,
        }, true);

        const streamOk = await downloadSinglePlaylistItemStream(
          item,
          currentStreamFormat,
          destinationFolder,
          options,
          { ytDlp, ffmpeg },
          queueState,
          (itemPercent, speed, eta, status) => {
            const completedFraction = (taskIndex + itemPercent / 100) / totalTasks;
            const overallPercent = Math.min(
              100,
              Math.max(1, Math.round(completedFraction * 100))
            );
            emitQueueProgress({
              queueId,
              playlistTitle: options.playlistTitle,
              totalItems,
              completedItems,
              currentItemIndex: i + 1,
              currentTitle: item.title,
              itemPercent: Math.round(itemPercent),
              overallPercent,
              speed: speed || 'Downloading...',
              eta: eta || 'Calculating...',
              status: `[${i + 1}/${totalItems}] ${status}`,
            });
          },
          (fb) => {
            hasAnyItemFallenBack = true;
            callbacks.onQualityFallback?.(fb);
          }
        );

        if (!streamOk) {
          allStreamsOk = false;
        }
      }

      if (queueState.isCancelled) {
        callbacks.onCancelled(queueId);
        return;
      }

      if (allStreamsOk) {
        if (isBundle) {
          const destFiles = fs.existsSync(destinationFolder) ? fs.readdirSync(destinationFolder) : [];
          const hasVideo =
            !options.includeExtraFiles?.video ||
            destFiles.some((f) => {
              try {
                return (
                  (f.endsWith('.mp4') || f.endsWith('.mkv') || f.endsWith('.webm')) &&
                  !f.includes('__') &&
                  fs.statSync(path.join(destinationFolder, f)).size > 0
                );
              } catch {
                return false;
              }
            });
          if (!hasVideo && options.includeExtraFiles?.video) {
            allStreamsOk = false;
          }
        }
      }

      if (allStreamsOk) {
        completedItems++;
      } else {
        failedItems++;
      }
    }

    activeQueues.delete(queueId);
    callbacks.onComplete({
      queueId,
      playlistTitle: options.playlistTitle,
      folderPath: targetFolder,
      totalItems,
      completedItems,
      failedItems,
      hasFallback: hasAnyItemFallenBack,
    });
  })().catch((err) => {
    activeQueues.delete(queueId);
    callbacks.onError({ queueId, error: err?.message || 'Playlist queue error' });
  });
  });

  return queueId;
}

export function cancelPlaylistQueue(queueId: string): boolean {
  if (activeProcesses.has(queueId)) {
    return cancelDownload(queueId);
  }

  const queue = activeQueues.get(queueId);
  if (!queue) return false;

  queue.isCancelled = true;
  if (queue.currentProc) {
    try {
      if (process.platform === 'win32' && queue.currentProc.pid) {
        spawn('taskkill', ['/pid', queue.currentProc.pid.toString(), '/T', '/F']);
      } else {
        queue.currentProc.kill('SIGTERM');
      }
    } catch (err) {
      console.error('Error killing queue process:', err);
    }
  }
  activeQueues.delete(queueId);
  return true;
}
