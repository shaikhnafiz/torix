import React from 'react';
import { Minus, Square, X, ArrowUpCircle, Download } from 'lucide-react';
import { TorixLogo } from './BrandIcons';

export interface UpdateState {
  status: 'idle' | 'checking' | 'available' | 'downloading' | 'downloaded';
  version?: string;
  releaseNotes?: string | Array<{ note?: string }>;
  progress?: number;
}

interface TopBarProps {
  updateState?: UpdateState;
  onOpenWhatsNew?: () => void;
  onStartUpdate?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  updateState,
  onOpenWhatsNew,
  onStartUpdate,
}) => {
  const handleMinimize = () => {
    window.electronAPI?.minimizeWindow();
  };

  const handleMaximize = () => {
    window.electronAPI?.maximizeWindow();
  };

  const handleClose = () => {
    window.electronAPI?.closeWindow();
  };

  const displayVersion = updateState?.version
    ? updateState.version.startsWith('v')
      ? updateState.version
      : `v${updateState.version}`
    : 'v1.1.0';

  return (
    <header className="drag-region flex items-center justify-between px-6 py-3 bg-canvas border-b border-[#EDE5D8]">
      {/* Left: Render ONLY Torix_logo.svg on the top-left header */}
      <div className="flex items-center no-drag select-none">
        <TorixLogo className="h-9 md:h-10 w-auto shrink-0" />
      </div>

      {/* Right Controls: Update Pill (when available) + Native-style Pill Window Controls */}
      <div className="flex items-center gap-2.5 no-drag select-none">
        {/* Available Update Pill with "What's New" Trigger */}
        {updateState && updateState.status === 'available' && (
          <div className="flex items-center bg-[#F2ECE1] border border-[#E6DFD3] rounded-2xl p-1 shadow-ambient-sm gap-1 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]">
            {/* Clickable Version & What's New Trigger */}
            <button
              type="button"
              onClick={onOpenWhatsNew}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl hover:bg-card/90 active:scale-[0.98] text-xs font-bold text-espresso transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer"
              title="Inspect What's New release notes"
            >
              <ArrowUpCircle className="w-3.5 h-3.5 text-[#D96B43] shrink-0" strokeWidth={2.3} />
              <span className="text-[#D96B43] font-extrabold">{displayVersion}</span>
              <span className="text-taupe/40">•</span>
              <span className="hover:underline underline-offset-2">What's New</span>
            </button>

            {/* Quick Action Primary Update Button */}
            <button
              type="button"
              onClick={onStartUpdate}
              className="px-3.5 py-1 bg-[#D96B43] hover:bg-[#C85D36] active:scale-[0.96] text-white text-xs font-extrabold rounded-xl shadow-sm transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer whitespace-nowrap"
              title="Download and install update"
            >
              Update
            </button>
          </div>
        )}

        {/* Downloading State Pill */}
        {updateState && updateState.status === 'downloading' && (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-[#F2ECE1] border border-[#E6DFD3] rounded-2xl text-xs font-bold text-espresso shadow-ambient-sm transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]">
            <span className="w-2 h-2 rounded-full bg-[#D96B43] animate-ping" />
            <span>Downloading {updateState.progress ?? 0}%</span>
          </div>
        )}

        {/* Downloaded State Pill */}
        {updateState && updateState.status === 'downloaded' && (
          <button
            type="button"
            onClick={() => window.electronAPI?.quitAndInstallUpdate()}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-forest hover:bg-forest-hover active:scale-[0.96] text-white text-xs font-extrabold rounded-2xl shadow-sm transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer"
            title="Restart ToriX to apply update"
          >
            <Download className="w-3.5 h-3.5" strokeWidth={2.3} />
            <span>Restart to Update</span>
          </button>
        )}

        {/* Native-style Window Controls */}
        <div className="flex items-center gap-1">
          <button
            onClick={handleMinimize}
            className="w-8 h-8 rounded-xl bg-oatmeal hover:bg-[#EAE2D5] active:scale-[0.95] flex items-center justify-center text-taupe hover:text-espresso transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer"
            aria-label="Minimize"
          >
            <Minus className="w-4 h-4" strokeWidth={2.3} />
          </button>
          <button
            onClick={handleMaximize}
            className="w-8 h-8 rounded-xl bg-oatmeal hover:bg-[#EAE2D5] active:scale-[0.95] flex items-center justify-center text-taupe hover:text-espresso transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer"
            aria-label="Maximize"
          >
            <Square className="w-3.5 h-3.5" strokeWidth={2.3} />
          </button>
          <button
            onClick={handleClose}
            className="w-8 h-8 rounded-xl bg-oatmeal hover:bg-[#FBEBE7] hover:text-terracotta active:scale-[0.95] flex items-center justify-center text-taupe transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" strokeWidth={2.3} />
          </button>
        </div>
      </div>
    </header>
  );
};
