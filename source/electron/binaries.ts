import { app } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import { spawn, execFileSync, ChildProcess } from 'child_process';
import { pipeline } from 'stream/promises';
import { Readable } from 'stream';

export interface BinaryPaths {
  ytDlp: string;
  ffmpeg: string;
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

interface EngineState {
  lastChecked?: number;
}

const YT_DLP_URL = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe';
const FFMPEG_ZIP_URL = 'https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip';
const MIN_VALID_BINARY_SIZE = 1_000_000;
const ENGINE_STATE_FILENAME = 'engine-state.json';
const YT_DLP_STARTUP_DELAY_MS = 10_000;
const YT_DLP_UPDATE_INTERVAL_MS = 24 * 60 * 60 * 1000;
const YT_DLP_UPDATE_TIMEOUT_MS = 120_000;

let initPromise: Promise<void> | null = null;
let ytDlpUpdateTimer: NodeJS.Timeout | null = null;
let ytDlpUpdateRunTimeout: NodeJS.Timeout | null = null;
let ytDlpUpdateProc: ChildProcess | null = null;
let isQuitting = false;

export function getBinariesDir(): string {
  const userBin = path.join(app.getPath('userData'), 'bin');
  if (!fs.existsSync(userBin)) {
    fs.mkdirSync(userBin, { recursive: true });
  }
  return userBin;
}

function getBundledBinarySource(fileName: string): string | null {
  const candidates = [
    app.isPackaged ? path.join(process.resourcesPath, 'bin', fileName) : null,
    path.join(app.getAppPath(), 'bin', fileName),
    path.join(__dirname, '../bin', fileName),
  ].filter(Boolean) as string[];

  for (const candidate of candidates) {
    if (isBinaryValid(candidate)) {
      return candidate;
    }
  }
  return null;
}

function isBinaryValid(filePath: string): boolean {
  try {
    return fs.existsSync(filePath) && fs.statSync(filePath).size > MIN_VALID_BINARY_SIZE;
  } catch {
    return false;
  }
}

async function copyBundledBinaryIfMissing(fileName: string, destDir: string): Promise<void> {
  const destPath = path.join(destDir, fileName);
  if (isBinaryValid(destPath)) {
    return;
  }

  const srcPath = getBundledBinarySource(fileName);
  if (!srcPath) {
    return;
  }

  const tempPath = `${destPath}.tmp`;
  try {
    await fs.promises.copyFile(srcPath, tempPath);
    await fs.promises.rename(tempPath, destPath);
    console.log(`[Binaries] Copied bundled ${fileName} to ${destPath}`);
  } catch (err) {
    console.error(`[Binaries] Failed to copy bundled ${fileName}:`, err);
    try {
      if (fs.existsSync(tempPath)) {
        fs.unlinkSync(tempPath);
      }
    } catch {}
  }
}

export function initUserBinaries(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      const userBinDir = getBinariesDir();
      await Promise.all([
        copyBundledBinaryIfMissing('yt-dlp.exe', userBinDir),
        copyBundledBinaryIfMissing('ffmpeg.exe', userBinDir),
      ]);
    })().catch((err) => {
      console.error('[Binaries] initUserBinaries error:', err);
      initPromise = null;
    });
  }
  return initPromise;
}

export function getBinaryPaths(): BinaryPaths {
  const userBinDir = getBinariesDir();
  return {
    ytDlp: path.join(userBinDir, 'yt-dlp.exe'),
    ffmpeg: path.join(userBinDir, 'ffmpeg.exe'),
  };
}

export function checkBinaries(): BinaryStatus {
  const { ytDlp, ffmpeg } = getBinaryPaths();

  const ytExists = isBinaryValid(ytDlp);
  const ffmpegExists = isBinaryValid(ffmpeg);

  if (ytExists && ffmpegExists) {
    return {
      ready: true,
      ytDlpPath: ytDlp,
      ffmpegPath: ffmpeg,
    };
  }

  return {
    ready: false,
    ytDlpPath: ytExists ? ytDlp : undefined,
    ffmpegPath: ffmpegExists ? ffmpeg : undefined,
  };
}

function getEngineStatePath(): string {
  return path.join(getBinariesDir(), ENGINE_STATE_FILENAME);
}

function readEngineState(): EngineState {
  try {
    const statePath = getEngineStatePath();
    if (fs.existsSync(statePath)) {
      const raw = fs.readFileSync(statePath, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed as EngineState;
      }
    }
  } catch (err) {
    console.warn('[EngineUpdater] Failed to read engine-state.json:', err);
  }
  return {};
}

function writeEngineState(state: EngineState): void {
  try {
    const statePath = getEngineStatePath();
    const tmpPath = `${statePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf-8');
    fs.renameSync(tmpPath, statePath);
  } catch (err) {
    console.warn('[EngineUpdater] Failed to write engine-state.json:', err);
  }
}

function terminateUpdateProcess(proc: ChildProcess, synchronous: boolean): void {
  try {
    if (process.platform === 'win32' && proc.pid) {
      if (synchronous) {
        execFileSync('taskkill', ['/pid', proc.pid.toString(), '/T', '/F'], {
          windowsHide: true,
          stdio: 'ignore',
          timeout: 2000,
        });
      } else {
        spawn('taskkill', ['/pid', proc.pid.toString(), '/T', '/F'], {
          windowsHide: true,
          stdio: 'ignore',
        });
      }
    } else {
      proc.kill('SIGTERM');
    }
  } catch {
    try {
      proc.kill();
    } catch {}
  }
}

function runBackgroundYtDlpUpdate(isDownloadActive: () => boolean): void {
  if (isQuitting || ytDlpUpdateProc) {
    return;
  }

  if (isDownloadActive()) {
    console.log('[EngineUpdater] Skipping yt-dlp auto-update because downloads are active.');
    return;
  }

  const state = readEngineState();
  if (
    typeof state.lastChecked === 'number' &&
    Date.now() - state.lastChecked < YT_DLP_UPDATE_INTERVAL_MS
  ) {
    return;
  }

  const { ytDlp } = getBinaryPaths();
  if (!isBinaryValid(ytDlp)) {
    return;
  }

  try {
    console.log('[EngineUpdater] Running silent background yt-dlp update check...');
    const proc = spawn(ytDlp, ['-U'], {
      cwd: path.dirname(ytDlp),
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    ytDlpUpdateProc = proc;

    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    proc.stdout?.on('data', (chunk: Buffer) => stdoutChunks.push(chunk));
    proc.stderr?.on('data', (chunk: Buffer) => stderrChunks.push(chunk));

    ytDlpUpdateRunTimeout = setTimeout(() => {
      ytDlpUpdateRunTimeout = null;
      if (ytDlpUpdateProc === proc) {
        console.warn('[EngineUpdater] yt-dlp update timed out; terminating.');
        terminateUpdateProcess(proc, false);
      }
    }, YT_DLP_UPDATE_TIMEOUT_MS);

    proc.on('close', (code) => {
      if (ytDlpUpdateRunTimeout) {
        clearTimeout(ytDlpUpdateRunTimeout);
        ytDlpUpdateRunTimeout = null;
      }
      if (ytDlpUpdateProc === proc) {
        ytDlpUpdateProc = null;
      }

      if (isQuitting) {
        return;
      }

      writeEngineState({ ...readEngineState(), lastChecked: Date.now() });
      const stdout = Buffer.concat(stdoutChunks).toString('utf-8').trim();
      if (code === 0) {
        console.log('[EngineUpdater] yt-dlp update check complete:', stdout || 'OK');
      } else {
        const stderr = Buffer.concat(stderrChunks).toString('utf-8').trim();
        console.warn(
          `[EngineUpdater] yt-dlp update exited with code ${code}:`,
          stderr || stdout || 'Unknown error'
        );
      }
    });

    proc.on('error', (err) => {
      if (ytDlpUpdateRunTimeout) {
        clearTimeout(ytDlpUpdateRunTimeout);
        ytDlpUpdateRunTimeout = null;
      }
      if (ytDlpUpdateProc === proc) {
        ytDlpUpdateProc = null;
      }
      console.warn('[EngineUpdater] Failed to run yt-dlp -U:', err?.message || err);
    });
  } catch (err) {
    console.warn('[EngineUpdater] Error starting yt-dlp -U:', err);
  }
}

export function scheduleBackgroundYtDlpUpdate(isDownloadActive: () => boolean): void {
  isQuitting = false;
  if (ytDlpUpdateTimer) {
    clearTimeout(ytDlpUpdateTimer);
    ytDlpUpdateTimer = null;
  }

  ytDlpUpdateTimer = setTimeout(() => {
    ytDlpUpdateTimer = null;
    initUserBinaries().then(() => {
      runBackgroundYtDlpUpdate(isDownloadActive);
    });
  }, YT_DLP_STARTUP_DELAY_MS);
}

export function stopBackgroundYtDlpUpdate(): void {
  isQuitting = true;
  if (ytDlpUpdateTimer) {
    clearTimeout(ytDlpUpdateTimer);
    ytDlpUpdateTimer = null;
  }
  if (ytDlpUpdateRunTimeout) {
    clearTimeout(ytDlpUpdateRunTimeout);
    ytDlpUpdateRunTimeout = null;
  }
  if (ytDlpUpdateProc) {
    const proc = ytDlpUpdateProc;
    ytDlpUpdateProc = null;
    terminateUpdateProcess(proc, true);
  }
}

function findFileRecursive(dir: string, fileName: string): string | null {
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        const found = findFileRecursive(fullPath, fileName);
        if (found) return found;
      } else if (entry.name.toLowerCase() === fileName.toLowerCase()) {
        return fullPath;
      }
    }
  } catch (err) {
    console.error('Error in findFileRecursive:', err);
  }
  return null;
}

function cleanExtraSubdirs(destDir: string) {
  try {
    const entries = fs.readdirSync(destDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        fs.rmSync(path.join(destDir, entry.name), { recursive: true, force: true });
      }
    }
  } catch (err) {
    console.error('Error cleaning extra subdirs:', err);
  }
}

async function downloadFileWithProgress(
  url: string,
  destPath: string,
  onProgress: (percent: number, loaded: number, total: number) => void
): Promise<void> {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok || !res.body) {
    throw new Error(`Failed to download ${url}: HTTP ${res.status}`);
  }

  const contentLength = res.headers.get('content-length');
  const total = contentLength ? parseInt(contentLength, 10) : 0;
  let loaded = 0;

  const fileStream = fs.createWriteStream(destPath);

  // Read response stream with progress tracking
  const nodeReadable = Readable.fromWeb(res.body as any);

  nodeReadable.on('data', (chunk: Buffer) => {
    loaded += chunk.length;
    if (total > 0) {
      const percent = Math.min(100, Math.round((loaded / total) * 100));
      onProgress(percent, loaded, total);
    } else {
      onProgress(0, loaded, 0);
    }
  });

  await pipeline(nodeReadable, fileStream);
}

async function extractFfmpegArchive(zipPath: string, destDir: string): Promise<string> {
  return new Promise((resolve, reject) => {
    // Try native Windows tar.exe first
    const tar = spawn('tar.exe', ['-xf', zipPath, '-C', destDir]);

    tar.on('close', (code) => {
      if (code === 0) {
        const found = findFileRecursive(destDir, 'ffmpeg.exe');
        if (found) {
          const finalPath = path.join(destDir, 'ffmpeg.exe');
          if (found !== finalPath) {
            fs.copyFileSync(found, finalPath);
          }
          cleanExtraSubdirs(destDir);
          return resolve(finalPath);
        }
      }

      // Fallback to PowerShell Expand-Archive
      const ps = spawn('powershell.exe', [
        '-NoProfile',
        '-Command',
        `Expand-Archive -Path "${zipPath}" -DestinationPath "${destDir}" -Force`,
      ]);

      ps.on('close', (psCode) => {
        if (psCode === 0) {
          const found = findFileRecursive(destDir, 'ffmpeg.exe');
          if (found) {
            const finalPath = path.join(destDir, 'ffmpeg.exe');
            if (found !== finalPath) {
              fs.copyFileSync(found, finalPath);
            }
            cleanExtraSubdirs(destDir);
            return resolve(finalPath);
          }
        }
        reject(new Error(`Failed to extract ffmpeg.exe from archive (tar code ${code}, ps code ${psCode})`));
      });
    });

    tar.on('error', () => {
      // If tar command fails directly to spawn, run PowerShell
      const ps = spawn('powershell.exe', [
        '-NoProfile',
        '-Command',
        `Expand-Archive -Path "${zipPath}" -DestinationPath "${destDir}" -Force`,
      ]);
      ps.on('close', (psCode) => {
        if (psCode === 0) {
          const found = findFileRecursive(destDir, 'ffmpeg.exe');
          if (found) {
            const finalPath = path.join(destDir, 'ffmpeg.exe');
            if (found !== finalPath) {
              fs.copyFileSync(found, finalPath);
            }
            cleanExtraSubdirs(destDir);
            return resolve(finalPath);
          }
        }
        reject(new Error('Failed to extract ffmpeg.exe via PowerShell fallback'));
      });
    });
  });
}

export async function ensureBinaries(
  onProgress?: (progress: BinaryProgress) => void
): Promise<BinaryStatus> {
  await initUserBinaries();
  const current = checkBinaries();
  if (current.ready) {
    return current;
  }

  const targetDir = getBinariesDir();
  const ytDlpDest = path.join(targetDir, 'yt-dlp.exe');
  const ffmpegDest = path.join(targetDir, 'ffmpeg.exe');
  const ffmpegZip = path.join(targetDir, 'ffmpeg-temp.zip');

  try {
    // 1. Download yt-dlp if missing
    if (!fs.existsSync(ytDlpDest) || fs.statSync(ytDlpDest).size < 1000000) {
      onProgress?.({
        item: 'yt-dlp',
        percent: 0,
        message: 'Downloading yt-dlp engine...',
      });

      await downloadFileWithProgress(YT_DLP_URL, ytDlpDest, (percent) => {
        onProgress?.({
          item: 'yt-dlp',
          percent,
          message: `Downloading yt-dlp engine... (${percent}%)`,
        });
      });
    }

    // 2. Download and extract ffmpeg if missing
    if (!fs.existsSync(ffmpegDest) || fs.statSync(ffmpegDest).size < 1000000) {
      onProgress?.({
        item: 'ffmpeg',
        percent: 0,
        message: 'Downloading ffmpeg media processor...',
      });

      await downloadFileWithProgress(FFMPEG_ZIP_URL, ffmpegZip, (percent) => {
        onProgress?.({
          item: 'ffmpeg',
          percent,
          message: `Downloading ffmpeg media processor... (${percent}%)`,
        });
      });

      onProgress?.({
        item: 'ffmpeg',
        percent: 100,
        message: 'Extracting ffmpeg binary...',
      });

      await extractFfmpegArchive(ffmpegZip, targetDir);

      // Clean up temporary zip
      if (fs.existsSync(ffmpegZip)) {
        fs.unlinkSync(ffmpegZip);
      }
    }

    const verified = checkBinaries();
    return verified;
  } catch (err: any) {
    console.error('Binary engine initialization error:', err);
    return {
      ready: false,
      error: err?.message || 'Failed to initialize binary engines',
    };
  }
}
