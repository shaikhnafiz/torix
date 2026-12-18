import React, { useState, useRef, useEffect } from 'react';
import { Link2, X, Clipboard, Loader2 } from 'lucide-react';

interface HeroInputProps {
  onFetch: (url: string) => void;
  isLoading?: boolean;
  onClear?: () => void;
  showPlatforms?: boolean;
}

export const HeroInput: React.FC<HeroInputProps> = ({
  onFetch,
  isLoading = false,
  onClear,
  showPlatforms = false,
}) => {
  const [url, setUrl] = useState('');
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastAutoFetchedUrlRef = useRef<string>('');

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const isValidMediaUrl = (candidate: string) => {
    const trimmed = candidate.trim();
    return /^https?:\/\//i.test(trimmed) && trimmed.length > 8;
  };

  const triggerDebouncedFetch = (targetUrl: string) => {
    const clean = targetUrl.trim();
    if (!clean || !isValidMediaUrl(clean)) return;

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      if (clean !== lastAutoFetchedUrlRef.current && !isLoading) {
        lastAutoFetchedUrlRef.current = clean;
        onFetch(clean);
      }
    }, 150);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pastedText = e.clipboardData.getData('text').trim();
    if (isValidMediaUrl(pastedText)) {
      setUrl(pastedText);
      triggerDebouncedFetch(pastedText);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setUrl(val);
    if (isValidMediaUrl(val)) {
      triggerDebouncedFetch(val);
    }
  };

  const handlePasteClick = async () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    let targetUrl = '';
    try {
      if (window.electronAPI?.readClipboard) {
        targetUrl = (await window.electronAPI.readClipboard()).trim();
      } else if (navigator.clipboard) {
        targetUrl = (await navigator.clipboard.readText()).trim();
      }
    } catch (err) {
      console.warn('Clipboard read error:', err);
    }

    if (targetUrl) {
      setUrl(targetUrl);
      lastAutoFetchedUrlRef.current = targetUrl;
      onFetch(targetUrl);
    }
  };

  const handleClear = () => {
    setUrl('');
    lastAutoFetchedUrlRef.current = '';
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    if (onClear) {
      onClear();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !isLoading) {
      const targetUrl = url.trim();
      if (targetUrl) {
        if (debounceTimerRef.current) {
          clearTimeout(debounceTimerRef.current);
        }
        lastAutoFetchedUrlRef.current = targetUrl;
        onFetch(targetUrl);
      }
    }
  };

  return (
    <div className="w-full max-w-3xl mx-auto flex flex-col items-center">
      {/* Creamy Tactile Input Container */}
      <div className="w-full h-[68px] bg-oatmeal px-3 rounded-full border border-[#E7DEC9] shadow-ambient transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-within:border-terracotta/40 focus-within:shadow-ambient-lg flex items-center gap-3">
        {/* Link Icon */}
        <Link2 className="w-5 h-5 text-taupe shrink-0 ml-3" strokeWidth={2.3} />

        {/* Input field with onPaste & onChange instant parse */}
        <input
          type="text"
          value={url}
          onChange={handleChange}
          onPaste={handlePaste}
          onKeyDown={handleKeyDown}
          placeholder="Paste media URL (YouTube, Instagram, X, TikTok, Facebook...)"
          className="w-full bg-transparent text-espresso placeholder-[#A1978C] font-semibold text-base focus:outline-none selection:bg-terracotta/20 py-2.5"
        />

        {/* Single Smart Action Button */}
        {url ? (
          <button
            type="button"
            onClick={handleClear}
            className="h-12 px-6 bg-[#EAE2D0] hover:bg-[#DFD5BF] active:scale-[0.98] text-[#3F352A] font-semibold text-[15px] rounded-full transition-all duration-200 cursor-pointer shrink-0 flex items-center gap-2"
            title="Clear input"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#E0643A]" strokeWidth={2.3} />
            ) : (
              <X className="w-4 h-4" strokeWidth={2.3} />
            )}
            <span>Clear</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handlePasteClick}
            disabled={isLoading}
            className="h-12 px-7 bg-[#E0643A] hover:bg-[#D1562D] active:scale-[0.98] text-white font-semibold text-[15px] rounded-full shadow-ambient-sm transition-all duration-200 cursor-pointer shrink-0 disabled:opacity-70 disabled:cursor-not-allowed flex items-center gap-2"
            title="Paste from clipboard and fetch"
          >
            <Clipboard className="w-4 h-4" strokeWidth={2.3} />
            <span>Paste</span>
          </button>
        )}
      </div>

      {/* Sub-Caption: Clean & Ad-Free • Premium Quality • High Speed Engine */}
      <div className="mt-3.5 flex items-center justify-center gap-2.5 text-sm font-medium text-taupe text-center">
        <span>Clean & Ad-Free</span>
        <span>•</span>
        <span>Premium Quality</span>
        <span>•</span>
        <span>High Speed Engine</span>
      </div>

      {/* Large Official Social Media Brand Icons & Supported Sites Badge (Idle State Only) */}
      {showPlatforms && (
        <div className="mt-6 flex items-center justify-center gap-4">
          {/* Overlapping Circular Platform Icons */}
          <div className="flex items-center -space-x-3">
            {/* 1. YouTube */}
            <div
              className="w-12 h-12 rounded-full bg-[#FF0000] ring-[3px] ring-[#FAF7F2] shadow-sm flex items-center justify-center hover:-translate-y-1 hover:z-20 transition-all duration-200 cursor-pointer shrink-0"
              title="YouTube"
            >
              <svg className="w-6 h-6 fill-white" viewBox="0 0 24 24">
                <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
              </svg>
            </div>

            {/* 2. Instagram */}
            <div
              className="w-12 h-12 rounded-full bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] ring-[3px] ring-[#FAF7F2] shadow-sm flex items-center justify-center hover:-translate-y-1 hover:z-20 transition-all duration-200 cursor-pointer shrink-0"
              title="Instagram"
            >
              <svg
                className="w-6 h-6 text-white"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="2" y="2" width="20" height="20" rx="5.5" ry="5.5" />
                <circle cx="12" cy="12" r="4.2" />
                <circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" />
              </svg>
            </div>

            {/* 3. Facebook */}
            <div
              className="w-12 h-12 rounded-full bg-[#1877F2] ring-[3px] ring-[#FAF7F2] shadow-sm flex items-center justify-center hover:-translate-y-1 hover:z-20 transition-all duration-200 cursor-pointer shrink-0 overflow-hidden"
              title="Facebook"
            >
              <svg className="w-6 h-6 fill-white" viewBox="0 0 24 24">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
            </div>

            {/* 4. X (Twitter) */}
            <div
              className="w-12 h-12 rounded-full bg-[#0F0F0F] ring-[3px] ring-[#FAF7F2] shadow-sm flex items-center justify-center hover:-translate-y-1 hover:z-20 transition-all duration-200 cursor-pointer shrink-0"
              title="X"
            >
              <svg className="w-5 h-5 fill-white" viewBox="0 0 24 24">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
            </div>

            {/* 5. TikTok */}
            <div
              className="w-12 h-12 rounded-full bg-[#111111] ring-[3px] ring-[#FAF7F2] shadow-sm flex items-center justify-center hover:-translate-y-1 hover:z-20 transition-all duration-200 cursor-pointer shrink-0"
              title="TikTok"
            >
              <svg className="w-5 h-5 fill-white" viewBox="0 0 24 24">
                <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1.04-.1z" />
              </svg>
            </div>
          </div>

          {/* Proportional Supported Sites Pill Badge */}
          <div className="h-12 px-5 inline-flex items-center rounded-full bg-[#EFE8D8] border border-[#DFD4BE] text-sm font-semibold text-[#3F352A] shadow-xs shrink-0">
            +1,800 Sites Supported
          </div>
        </div>
      )}
    </div>
  );
};
