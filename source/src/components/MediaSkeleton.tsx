import React from 'react';

export const MediaSkeleton: React.FC = () => {
  return (
    <div className="w-full max-w-[1140px] mx-auto bg-card rounded-3xl p-6 md:p-7 border border-[#EDE5D8] shadow-ambient-lg animate-in fade-in duration-200 overflow-hidden">
      <div className="flex flex-col lg:flex-row gap-6 items-stretch w-full">
        {/* Left Column Skeleton (Media Thumbnail & Info — 390px) */}
        <div className="w-full lg:w-[390px] shrink-0 flex flex-col gap-4">
          {/* Thumbnail Skeleton (16:9) */}
          <div className="w-full aspect-video bg-oatmeal rounded-2xl animate-pulse shrink-0 border border-[#E7DEC9]" />

          {/* Title & Channel Skeleton */}
          <div className="space-y-2">
            <div className="h-6 bg-oatmeal rounded-xl w-11/12 animate-pulse" />
            <div className="h-6 bg-oatmeal rounded-xl w-3/4 animate-pulse" />
            <div className="h-4 bg-oatmeal rounded-lg w-1/2 animate-pulse mt-2" />
          </div>
        </div>

        {/* Right Column Skeleton (5 Direct Control Rows) */}
        <div className="flex-1 min-w-0 w-full flex flex-col justify-between gap-3.5">
          {/* 1. File Name Row Skeleton */}
          <div className="h-[76px] bg-oatmeal/60 rounded-2xl animate-pulse border border-[#E7DEC9]" />

          {/* 2. Destination Folder Skeleton */}
          <div className="h-[48px] bg-oatmeal/60 rounded-2xl animate-pulse border border-[#E7DEC9]" />

          {/* 3. Format Toggle Skeleton */}
          <div className="h-[48px] bg-oatmeal rounded-2xl animate-pulse border border-[#E7DEC9]" />

          {/* 4. Quality Grid Skeleton */}
          <div className="h-[96px] bg-oatmeal/60 rounded-2xl animate-pulse border border-[#E7DEC9]" />

          {/* 5. Action Buttons Skeleton */}
          <div className="space-y-2.5">
            <div className="h-[52px] bg-oatmeal rounded-2xl animate-pulse border border-[#E7DEC9]" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="h-[46px] bg-oatmeal rounded-2xl animate-pulse border border-[#E7DEC9]" />
              <div className="h-[46px] bg-oatmeal rounded-2xl animate-pulse border border-[#E7DEC9]" />
            </div>
          </div>
        </div>
      </div>

      {/* Warm Shimmer Footer Message */}
      <div className="mt-5 pt-3.5 border-t border-[#F2ECE1] flex items-center justify-center gap-2 text-xs font-semibold text-taupe">
        <span className="w-2 h-2 rounded-full bg-terracotta animate-ping" />
        <span>Fetching video metadata, thumbnails & available resolutions...</span>
      </div>
    </div>
  );
};
