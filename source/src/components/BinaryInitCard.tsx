import React from 'react';
import { Cpu, RotateCcw, AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { BinaryProgress } from '../types';

interface BinaryInitCardProps {
  progress: BinaryProgress | null;
  error: string | null;
  onRetry: () => void;
}

export const BinaryInitCard: React.FC<BinaryInitCardProps> = ({
  progress,
  error,
  onRetry,
}) => {
  const percent = progress?.percent ?? 0;
  const message = progress?.message ?? 'Preparing media download engine...';
  const isDone = percent === 100 && !error;

  return (
    <div className="w-full max-w-lg mx-auto bg-card rounded-3xl p-8 border border-[#EDE5D8] shadow-ambient-lg text-center animate-in fade-in zoom-in-95 duration-200">
      {/* Icon Badge */}
      <div className="w-18 h-18 rounded-3xl bg-[#FBEBE7] text-terracotta flex items-center justify-center mx-auto mb-6 shadow-ambient-sm">
        {error ? (
          <AlertTriangle className="w-9 h-9 text-terracotta" strokeWidth={2.3} />
        ) : isDone ? (
          <CheckCircle2 className="w-9 h-9 text-forest" strokeWidth={2.3} />
        ) : (
          <Cpu className="w-9 h-9 text-terracotta animate-pulse" strokeWidth={2.3} />
        )}
      </div>

      {/* Heading */}
      <h2 className="text-2xl font-extrabold text-espresso tracking-tight">
        {error
          ? 'Engine Setup Incomplete'
          : isDone
          ? 'Engines Ready!'
          : 'Setting Up ToriX Engine'}
      </h2>

      {/* Description */}
      <p className="mt-2.5 text-base text-taupe font-medium leading-relaxed max-w-sm mx-auto">
        {error
          ? error
          : 'Downloading official standalone yt-dlp & ffmpeg binaries for zero-setup, offline media processing. This only happens once.'}
      </p>

      {/* Error State with Retry Button */}
      {error ? (
        <div className="mt-6">
          <button
            onClick={onRetry}
            className="inline-flex items-center gap-2.5 px-6 py-3 bg-terracotta hover:bg-terracotta-hover active:scale-[0.98] text-white text-sm font-extrabold rounded-2xl shadow-ambient-sm transition-all cursor-pointer"
          >
            <RotateCcw className="w-4.5 h-4.5" strokeWidth={2.3} />
            <span>Retry Download</span>
          </button>
        </div>
      ) : (
        /* Progress Bar & Details */
        <div className="mt-6 space-y-3.5">
          {/* Progress Bar Container */}
          <div className="w-full h-4 bg-oatmeal rounded-full p-0.5 border border-[#E7DEC9] overflow-hidden">
            <div
              className="h-full bg-terracotta rounded-full transition-all duration-300 ease-out"
              style={{ width: `${Math.max(4, percent)}%` }}
            />
          </div>

          {/* Status Label & Percent */}
          <div className="flex items-center justify-between text-sm font-bold text-espresso px-1">
            <span className="flex items-center gap-2 text-taupe font-medium truncate max-w-[300px]">
              <Loader2 className="w-4 h-4 animate-spin text-terracotta shrink-0" strokeWidth={2.3} />
              <span className="truncate">{message}</span>
            </span>
            <span className="text-terracotta font-extrabold shrink-0">{percent}%</span>
          </div>
        </div>
      )}

      {/* Footer Pill Note */}
      <div className="mt-8 pt-5 border-t border-[#F2ECE1] flex items-center justify-center gap-2 text-xs font-semibold text-taupe">
        <span className="w-2 h-2 rounded-full bg-forest" />
        <span>Official standalone yt-dlp & ffmpeg (Zero Python/Node setup)</span>
      </div>
    </div>
  );
};
