import React from 'react';
import { X, Loader2, Zap, ListMusic } from 'lucide-react';
import { ActiveDownloadState } from '../types';

interface ProgressPillProps {
  download: ActiveDownloadState;
  onCancel: (downloadId: string) => void;
}

export const ProgressPill: React.FC<ProgressPillProps> = ({ download, onCancel }) => {
  const percent = Math.min(100, Math.max(0, download.percent));

  const formatLabel = download.isQueue
    ? `Playlist (${download.currentItemIndex || 1} of ${download.totalItems || 1})`
    : download.isSegment
    ? `Clip (${download.format === 'audio' ? 'Audio' : download.resolutionLabel || 'MP4'})`
    : download.format === 'video'
    ? `MP4 Video (${download.resolutionLabel || 'Best'})`
    : download.format === 'audio'
    ? 'MP3 Audio (High Quality)'
    : download.format === 'thumbnail'
    ? 'Thumbnail (JPG)'
    : 'Subtitles / Script';

  return (
    <div className="w-full max-w-4xl mx-auto bg-card rounded-3xl p-5 border border-[#EDE5D8] shadow-ambient-lg animate-in fade-in slide-in-from-bottom-2 duration-200 space-y-3.5">
      {/* Top Header: Title, Format Tag, Cancel Button */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`px-3 py-1 rounded-xl text-xs font-extrabold uppercase tracking-wider shrink-0 flex items-center gap-1 border border-[#E7DEC9] ${
              download.isQueue
                ? 'bg-[#FBEBE7] text-terracotta'
                : 'bg-oatmeal text-espresso'
            }`}
          >
            {download.isQueue && <ListMusic className="w-3.5 h-3.5" strokeWidth={2.3} />}
            <span>{formatLabel}</span>
          </span>
          <h3 className="text-sm md:text-base font-extrabold text-espresso truncate">
            {download.title}
          </h3>
        </div>

        {/* Cancel Button */}
        <button
          onClick={() => onCancel(download.downloadId)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-oatmeal hover:bg-[#FBEBE7] hover:text-terracotta text-taupe font-bold text-xs rounded-xl border border-[#E7DEC9] shadow-ambient-sm active:scale-[0.95] transition-colors cursor-pointer shrink-0"
          title="Cancel download"
        >
          <X className="w-3.5 h-3.5" strokeWidth={2.3} />
          <span>Cancel</span>
        </button>
      </div>

      {/* Middle: Thick Creamy Progress Bar Track */}
      <div className="w-full h-3.5 bg-oatmeal rounded-full p-0.5 border border-[#E7DEC9] overflow-hidden">
        <div
          className="h-full bg-terracotta rounded-full transition-all duration-200 ease-out shadow-sm"
          style={{ width: `${Math.max(3, percent)}%` }}
        />
      </div>

      {/* Bottom Info: Percentage, Status, Speed, ETA */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs md:text-sm font-semibold">
        {/* Left: Bold Percentage & Status message */}
        <div className="flex items-center gap-3">
          <span className="text-xl font-extrabold text-terracotta leading-none">
            {percent.toFixed(1)}%
          </span>
          <span className="flex items-center gap-1.5 text-taupe truncate max-w-xs sm:max-w-md">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-terracotta shrink-0" strokeWidth={2.3} />
            <span className="truncate">{download.status}</span>
          </span>
        </div>

        {/* Right: Real-time Speed & ETA */}
        <div className="flex items-center gap-2 shrink-0">
          {!download.isSegment && download.speed && (
            <span className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E5ECE7] text-forest font-bold">
              <Zap className="w-3 h-3 text-forest fill-forest" />
              <span>{download.speed.replace(/^[\u26A1]\s*/, '')}</span>
            </span>
          )}

          {download.eta && (
            <span className="px-2.5 py-1 rounded-lg bg-oatmeal text-taupe font-bold border border-[#E7DEC9]">
              {download.eta}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
