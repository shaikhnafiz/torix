import React, { useEffect } from 'react';
import { ArrowUpCircle, X, Download, ArrowRight } from 'lucide-react';

export interface WhatsNewModalProps {
  isOpen: boolean;
  version?: string;
  releaseNotes?: string | Array<{ note?: string }>;
  onClose: () => void;
  onUpdateNow: () => void;
  isDownloading?: boolean;
}

const FALLBACK_BULLETS = [
  'Performance improvements, stability fixes, and refined media download engine.',
  'Enhanced format extraction and high-speed resolution fallback handling.',
  'Butter-smooth Material You interface transitions and tactile tactile feedback.',
];

/**
 * Parses release notes from electron-updater (GitHub Releases markdown or raw HTML)
 * into a clean list of string bullet items.
 */
function parseReleaseNotes(notes?: string | Array<{ note?: string }>): string[] {
  if (!notes) return FALLBACK_BULLETS;

  let raw = '';
  if (Array.isArray(notes)) {
    raw = notes.map((n) => n.note || '').join('\n');
  } else if (typeof notes === 'string') {
    raw = notes;
  }

  if (!raw.trim()) return FALLBACK_BULLETS;

  // Safely convert common HTML list elements into newlines with bullet points
  const formatted = raw
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<\/li>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<p[^>]*>/gi, '\n')
    .replace(/<\/p>/gi, '')
    // Strip any other residual HTML tags
    .replace(/<\/?[^>]+(>|$)/g, ' ');

  // Split lines and sanitize
  const lines = formatted
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const cleanItems: string[] = [];
  for (const line of lines) {
    // Strip markdown list characters (- , * , + , • , #)
    const cleaned = line
      .replace(/^#{1,6}\s*/, '')
      .replace(/^[-*+•]\s*/, '')
      .trim();
    if (cleaned && !cleaned.toLowerCase().startsWith('what\'s changed') && !cleaned.toLowerCase().startsWith('full changelog')) {
      cleanItems.push(cleaned);
    }
  }

  return cleanItems.length > 0 ? cleanItems : FALLBACK_BULLETS;
}

export const WhatsNewModal: React.FC<WhatsNewModalProps> = ({
  isOpen,
  version = '1.1.0',
  releaseNotes,
  onClose,
  onUpdateNow,
  isDownloading = false,
}) => {
  // Close on Escape key press
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const displayVersion = version.startsWith('v') ? version : `v${version}`;
  const bullets = parseReleaseNotes(releaseNotes);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-xs p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      {/* Modal Surface */}
      <div
        className="bg-[#FAF7F2] rounded-3xl border border-[#E6DFD3] shadow-2xl w-full max-w-md p-6 relative animate-in zoom-in-95 duration-200 select-none"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="whats-new-title"
      >
        {/* Header Row */}
        <div className="flex items-center justify-between gap-3">
          {/* Left: Release Badge + Title + Version Pill */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-[#FBEBE7] text-[#D96B43] flex items-center justify-center shrink-0 shadow-xs border border-[#F2ECE1]">
              <ArrowUpCircle className="w-5 h-5" strokeWidth={2.3} />
            </div>
            <div className="flex items-center gap-2 min-w-0 flex-wrap">
              <h2
                id="whats-new-title"
                className="text-lg font-extrabold text-[#1E1B18] tracking-tight whitespace-nowrap"
              >
                What's New in ToriX
              </h2>
              <span className="bg-[#F2ECE1] text-[#D96B43] font-bold text-xs rounded-full px-3 py-0.5 border border-[#E6DFD3]/80 shrink-0">
                {displayVersion}
              </span>
            </div>
          </div>

          {/* Right: Clean Circular Close Button */}
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-[#F2ECE1] active:scale-95 flex items-center justify-center text-taupe hover:text-[#1E1B18] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer shrink-0"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" strokeWidth={2.3} />
          </button>
        </div>

        {/* Changelog / Release Notes Body */}
        <div className="max-h-[260px] overflow-y-auto my-5 p-4 rounded-2xl bg-[#F2ECE1]/70 border border-[#E7DEC9]/70 scrollbar-none">
          <ul className="space-y-3">
            {bullets.map((item, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 text-xs md:text-sm font-medium text-[#1E1B18] leading-relaxed"
              >
                <span className="w-2 h-2 rounded-full bg-[#D96B43] shrink-0 mt-1.5 shadow-xs" />
                <span className="flex-1">{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Action Footer */}
        <div className="flex items-center gap-3 pt-1">
          {/* Secondary "Later" Button */}
          <button
            type="button"
            onClick={onClose}
            className="bg-[#F2ECE1] hover:bg-[#EAE2D5] active:scale-[0.98] text-[#1E1B18] font-bold text-sm rounded-xl px-5 h-[46px] border border-[#E6DFD3] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer"
          >
            Later
          </button>

          {/* Primary "Update Now" CTA Button */}
          <button
            type="button"
            onClick={onUpdateNow}
            disabled={isDownloading}
            className="flex-1 bg-[#D96B43] hover:bg-[#C85D36] active:scale-[0.98] text-white font-extrabold text-sm rounded-xl h-[46px] shadow-sm flex items-center justify-center gap-2 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed"
          >
            {isDownloading ? (
              <>
                <Download className="w-4 h-4 animate-bounce" strokeWidth={2.3} />
                <span>Downloading Update...</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" strokeWidth={2.3} />
                <span>Update Now</span>
                <ArrowRight className="w-4 h-4" strokeWidth={2.3} />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
