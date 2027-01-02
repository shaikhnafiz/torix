/**
 * ToriX - Universal Media Downloader | Landing Page Scripts
 * Includes live GitHub star counter, dynamic latest release detection,
 * SHA-256 checksum copy-to-clipboard, fair use download confirmation modal,
 * legal freeware modal, and navigation.
 */

document.addEventListener('DOMContentLoaded', () => {
  // -------------------------------------------------------------------------
  // Global Repository & Download Configuration
  // -------------------------------------------------------------------------
  const REPO_PATH = 'shaikhnafiz/torix';
  const FALLBACK_DOWNLOAD_URL = 'https://github.com/shaikhnafiz/torix/releases/download/v1.0.2/ToriX-Setup-1.0.2.exe';
  const FALLBACK_VERSION = 'v1.0.2';
  const FALLBACK_FILE_SIZE = '139.39 MB';
  const FALLBACK_FILE_NAME = 'ToriX-Setup-1.0.2.exe';
  const FALLBACK_SHA256 = '45a730a46fbde9fc48a4d9b1d3c1fd4be16900f4446aec84dee6beb0558451a9';

  // Active download target (dynamically updated to newest .exe on release detection)
  let activeDownloadUrl = FALLBACK_DOWNLOAD_URL;

  // -------------------------------------------------------------------------
  // 1. Live GitHub Star Counter with 30-Min LocalStorage Cache & Instant Display
  // -------------------------------------------------------------------------
  const formatStarCount = (count) => {
    if (typeof count !== 'number' || !Number.isFinite(count) || count < 0) {
      return '★';
    }
    if (count >= 1000) {
      return (count / 1000).toFixed(1) + 'k';
    }
    return count.toString();
  };

  const initGitHubStars = () => {
    const starCountEl = document.getElementById('github-star-count');
    if (!starCountEl) return;

    const CACHE_KEY = 'torix_github_stars';
    const CACHE_TIME_KEY = 'torix_github_stars_time';
    const CACHE_DURATION_MS = 30 * 60 * 1000; // 30 minutes
    const FALLBACK_STAR_TEXT = '★';

    let cachedCount = null;
    let isCacheFresh = false;
    const now = Date.now();

    try {
      const rawStars = localStorage.getItem(CACHE_KEY);
      const rawTime = localStorage.getItem(CACHE_TIME_KEY);
      if (rawStars !== null) {
        const parsedStars = parseInt(rawStars, 10);
        if (Number.isFinite(parsedStars) && parsedStars >= 0) {
          cachedCount = parsedStars;
        }
      }
      if (cachedCount !== null && rawTime !== null) {
        const parsedTime = parseInt(rawTime, 10);
        if (Number.isFinite(parsedTime) && (now - parsedTime) < CACHE_DURATION_MS) {
          isCacheFresh = true;
        }
      }
    } catch (e) {
      // Ignore storage access errors in restricted contexts
    }

    // Immediately display cached count (or clean fallback) so badge never flickers/hides
    starCountEl.textContent = cachedCount !== null
      ? formatStarCount(cachedCount)
      : FALLBACK_STAR_TEXT;

    // Only fetch from GitHub API when cache is missing or expired
    if (isCacheFresh) {
      return;
    }

    fetch(`https://api.github.com/repos/${REPO_PATH}`, {
      headers: { Accept: 'application/vnd.github+json' }
    })
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(data => {
        if (data && typeof data.stargazers_count === 'number' && Number.isFinite(data.stargazers_count)) {
          const stars = data.stargazers_count;
          starCountEl.textContent = formatStarCount(stars);
          try {
            localStorage.setItem(CACHE_KEY, stars.toString());
            localStorage.setItem(CACHE_TIME_KEY, Date.now().toString());
          } catch (e) {
            // Ignore storage write errors
          }
        }
      })
      .catch(err => {
        // Keep displaying the cached or fallback value on 403/network failure
        console.info('ToriX: GitHub Star fetch note (keeping cached/fallback value):', err.message);
      });
  };

  // -------------------------------------------------------------------------
  // 2. Dynamic Latest GitHub Release & SHA-256 Detection with v1.0.2 Fallback
  // -------------------------------------------------------------------------
  const extractSha256 = (text) => {
    if (!text || typeof text !== 'string') return null;
    const match = text.match(/(?:sha256:)?\b([a-fA-F0-9]{64})\b/);
    return match ? match[1].toLowerCase() : null;
  };

  const extractSha256FromReadme = (readmeText, assetName) => {
    if (!readmeText || typeof readmeText !== 'string') return null;
    if (assetName) {
      const lines = readmeText.split(/\r?\n/);
      for (const line of lines) {
        if (line.includes(assetName)) {
          const lineHash = extractSha256(line);
          if (lineHash) return lineHash;
        }
      }
    }
    const checksumSectionIdx = readmeText.indexOf('Official Cryptographic Checksum');
    if (checksumSectionIdx !== -1) {
      const sectionHash = extractSha256(readmeText.slice(checksumSectionIdx));
      if (sectionHash) return sectionHash;
    }
    return extractSha256(readmeText);
  };

  const initLatestRelease = () => {
    const CACHE_KEY = 'torix_latest_release_v2';
    const CACHE_TIME_KEY = 'torix_latest_release_time_v2';
    const ONE_HOUR = 60 * 60 * 1000;

    const heroVersionPill = document.getElementById('hero-version-pill');
    const bottomSizePill = document.getElementById('bottom-size-pill');
    const bottomDownloadLabel = document.getElementById('bottom-download-label');
    const downloadTriggers = document.querySelectorAll('[data-download-trigger="windows"]');
    const checksumReleaseLabel = document.getElementById('checksum-release-label');
    const checksumFileLabel = document.getElementById('checksum-file-label');
    const sha256HashVal = document.getElementById('sha256-hash-val');
    const copyHashBtn = document.getElementById('copy-hash-btn');
    const powershellVerifyCmd = document.getElementById('powershell-verify-cmd');
    const vtLiveLink = document.getElementById('vt-live-link');

    const updateDOMWithRelease = (info) => {
      if (!info) return;

      if (info.downloadUrl) {
        activeDownloadUrl = info.downloadUrl;
        downloadTriggers.forEach(el => {
          el.setAttribute('href', info.downloadUrl);
        });
      }

      if (info.tagName && heroVersionPill) {
        heroVersionPill.textContent = info.tagName;
      }

      if (info.sizeMB && bottomSizePill) {
        bottomSizePill.textContent = info.sizeMB;
      }

      if (info.assetName && bottomDownloadLabel) {
        bottomDownloadLabel.textContent = `Download ${info.assetName}`;
      }

      if (info.tagName && checksumReleaseLabel) {
        checksumReleaseLabel.textContent = `Bit-perfect verification for release ${info.tagName}`;
      }

      if (info.assetName && info.sizeMB && checksumFileLabel) {
        checksumFileLabel.textContent = `${info.assetName} (${info.sizeMB})`;
      }

      if (info.sha256) {
        if (sha256HashVal) {
          sha256HashVal.textContent = info.sha256;
        }
        if (copyHashBtn) {
          copyHashBtn.dataset.hash = info.sha256;
        }
        if (vtLiveLink) {
          vtLiveLink.setAttribute('href', `https://www.virustotal.com/gui/file/${info.sha256}/detection`);
        }
      }

      if (info.assetName && powershellVerifyCmd) {
        powershellVerifyCmd.textContent = `Get-FileHash ${info.assetName} -Algorithm SHA256`;
      }
    };

    // 1. Apply cached release metadata if available and fresh (< 1 hour)
    const cachedDataStr = localStorage.getItem(CACHE_KEY);
    const cachedTime = localStorage.getItem(CACHE_TIME_KEY);
    const now = Date.now();

    if (cachedDataStr && cachedTime && (now - parseInt(cachedTime, 10)) < ONE_HOUR) {
      try {
        const cachedInfo = JSON.parse(cachedDataStr);
        updateDOMWithRelease(cachedInfo);
      } catch (e) {
        // Ignore JSON parse error
      }
    }

    // 2. Fetch fresh release metadata from GitHub Releases API
    fetch(`https://api.github.com/repos/${REPO_PATH}/releases/latest`)
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(async (data) => {
        if (!data || !Array.isArray(data.assets)) return;

        // Find .exe installer asset (case-insensitive)
        const exeAsset = data.assets.find(asset =>
          typeof asset.name === 'string' && asset.name.toLowerCase().endsWith('.exe')
        );

        if (exeAsset && exeAsset.browser_download_url) {
          const rawTag = data.tag_name || FALLBACK_VERSION;
          const normalizedTag = rawTag.startsWith('v') ? rawTag : `v${rawTag}`;
          const assetName = exeAsset.name || FALLBACK_FILE_NAME;
          const sizeMB = typeof exeAsset.size === 'number'
            ? (exeAsset.size / (1024 * 1024)).toFixed(2) + ' MB'
            : FALLBACK_FILE_SIZE;

          // Resolve SHA-256: asset.digest -> release body -> raw README.md -> fallback
          let sha256 = extractSha256(exeAsset.digest) || extractSha256(data.body);

          if (!sha256) {
            try {
              const readmeRes = await fetch(`https://raw.githubusercontent.com/${REPO_PATH}/main/README.md`);
              if (readmeRes.ok) {
                const readmeText = await readmeRes.text();
                sha256 = extractSha256FromReadme(readmeText, assetName);
              }
            } catch (readmeErr) {
              console.info('ToriX: README SHA-256 fetch note:', readmeErr.message);
            }
          }

          const releaseInfo = {
            tagName: normalizedTag,
            assetName,
            downloadUrl: exeAsset.browser_download_url,
            sizeMB,
            sha256: sha256 || FALLBACK_SHA256
          };

          updateDOMWithRelease(releaseInfo);
          localStorage.setItem(CACHE_KEY, JSON.stringify(releaseInfo));
          localStorage.setItem(CACHE_TIME_KEY, now.toString());
        }
      })
      .catch(err => {
        console.info('ToriX: GitHub Release fetch note (using fallback v1.0.2):', err.message);
      });
  };

  // -------------------------------------------------------------------------
  // 3. SHA-256 Checksum 1-Click Copy with Feedback
  // -------------------------------------------------------------------------
  const initChecksumCopy = () => {
    const copyBtn = document.getElementById('copy-hash-btn');
    const hashEl = document.getElementById('sha256-hash-val');

    if (!copyBtn || !hashEl) return;

    copyBtn.addEventListener('click', () => {
      const hashText = (copyBtn.dataset.hash || hashEl.textContent).trim();
      navigator.clipboard.writeText(hashText).then(() => {
        const originalText = copyBtn.innerHTML;
        copyBtn.innerHTML = '✓ Copied!';
        copyBtn.classList.add('copied');

        setTimeout(() => {
          copyBtn.innerHTML = originalText;
          copyBtn.classList.remove('copied');
        }, 2200);
      }).catch(err => {
        console.error('Failed to copy hash:', err);
      });
    });
  };

  // -------------------------------------------------------------------------
  // 3b. WinGet CLI Command 1-Click Copy (Hero & Download Section)
  // -------------------------------------------------------------------------
  const copyTextToClipboard = async (text) => {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const tempTextarea = document.createElement('textarea');
    tempTextarea.value = text;
    tempTextarea.setAttribute('readonly', '');
    tempTextarea.style.position = 'fixed';
    tempTextarea.style.left = '-9999px';
    document.body.appendChild(tempTextarea);
    tempTextarea.select();
    document.execCommand('copy');
    document.body.removeChild(tempTextarea);
  };

  const initWinGetCopy = () => {
    const WINGET_CMD = 'winget install ShaikhMohammadNafiz.ToriX';
    const WINGET_CUSTOM_CMD = 'winget install ShaikhMohammadNafiz.ToriX --location "D:\\Apps\\ToriX"';
    const buttons = [
      {
        btn: document.getElementById('hero-winget-copy-btn'),
        labelSelector: '.hero-winget-copy-label',
        command: WINGET_CMD
      },
      {
        btn: document.getElementById('download-winget-copy-btn'),
        labelSelector: '.download-winget-copy-label',
        command: WINGET_CMD
      },
      {
        btn: document.getElementById('download-winget-custom-copy-btn'),
        labelSelector: '.download-winget-custom-copy-label',
        command: WINGET_CUSTOM_CMD
      }
    ];

    buttons.forEach(({ btn, labelSelector, command }) => {
      if (!btn) return;
      const labelEl = btn.querySelector(labelSelector);
      const originalLabel = labelEl ? labelEl.textContent : 'Copy';
      let resetTimer = null;

      btn.addEventListener('click', async () => {
        try {
          await copyTextToClipboard(command);
          btn.classList.add('copied');
          if (labelEl) labelEl.textContent = 'Copied!';

          if (resetTimer) clearTimeout(resetTimer);
          resetTimer = setTimeout(() => {
            btn.classList.remove('copied');
            if (labelEl) labelEl.textContent = originalLabel;
          }, 2200);
        } catch (err) {
          console.error('Failed to copy WinGet command:', err);
        }
      });
    });
  };

  // -------------------------------------------------------------------------
  // 4. Pre-Download Fair Use Confirmation Modal
  // -------------------------------------------------------------------------
  const initDownloadModal = () => {
    const modal = document.getElementById('download-modal-backdrop');
    const triggers = document.querySelectorAll('[data-download-trigger="windows"]');
    const checkbox = document.getElementById('fair-use-checkbox');
    const confirmBtn = document.getElementById('confirm-download-btn');
    const closeBtn = document.getElementById('close-download-modal-btn');
    const cancelBtn = document.getElementById('cancel-download-modal-btn');

    if (!modal || !confirmBtn || !checkbox) return;

    const openModal = (e) => {
      if (e) e.preventDefault();
      checkbox.checked = false;
      confirmBtn.disabled = true;
      confirmBtn.classList.remove('enabled');
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
    };

    const closeModal = () => {
      modal.classList.remove('active');
      document.body.style.overflow = '';
      setTimeout(() => {
        checkbox.checked = false;
        confirmBtn.disabled = true;
        confirmBtn.classList.remove('enabled');
      }, 200);
    };

    // Intercept clicks on all Windows download buttons
    triggers.forEach(btn => {
      btn.addEventListener('click', openModal);
    });

    // Checkbox toggle: enable/disable download button
    checkbox.addEventListener('change', () => {
      if (checkbox.checked) {
        confirmBtn.disabled = false;
        confirmBtn.classList.add('enabled');
      } else {
        confirmBtn.disabled = true;
        confirmBtn.classList.remove('enabled');
      }
    });

    // Clicking confirm initiates the download using the active latest (or fallback) URL
    confirmBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (confirmBtn.disabled || !checkbox.checked) return;

      // Trigger download
      window.location.href = activeDownloadUrl;
      closeModal();
    });

    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (cancelBtn) cancelBtn.addEventListener('click', closeModal);

    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        closeModal();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal.classList.contains('active')) {
        closeModal();
      }
    });
  };

  // -------------------------------------------------------------------------
  // 5. Legal & License Modal Dialog
  // -------------------------------------------------------------------------
  const initLegalModal = () => {
    const modal = document.getElementById('legal-modal-backdrop');
    const openBtns = document.querySelectorAll('.open-license-modal');
    const closeBtns = document.querySelectorAll('.close-legal-modal');

    if (!modal) return;

    const openModal = () => {
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
    };

    const closeModal = () => {
      modal.classList.remove('active');
      document.body.style.overflow = '';
    };

    openBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        openModal();
      });
    });

    closeBtns.forEach(btn => {
      btn.addEventListener('click', closeModal);
    });

    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        closeModal();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal.classList.contains('active')) {
        closeModal();
      }
    });
  };

  // -------------------------------------------------------------------------
  // 6. Header Scroll Behavior & Mobile Nav Menu
  // -------------------------------------------------------------------------
  const initNavigation = () => {
    const header = document.getElementById('site-header');
    const mobileToggle = document.getElementById('mobile-nav-toggle');

    // Sticky header shadow on scroll
    window.addEventListener('scroll', () => {
      if (window.scrollY > 20) {
        header?.classList.add('scrolled');
      } else {
        header?.classList.remove('scrolled');
      }
    }, { passive: true });

    // Mobile nav drawer toggle
    if (mobileToggle && header) {
      mobileToggle.addEventListener('click', () => {
        const isOpen = header.classList.toggle('mobile-open');
        mobileToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      });

      // Close mobile drawer when clicking any link inside
      document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', () => {
          header.classList.remove('mobile-open');
          mobileToggle.setAttribute('aria-expanded', 'false');
        });
      });

      // Close mobile drawer when clicking outside
      document.addEventListener('click', (e) => {
        if (header.classList.contains('mobile-open') && !header.contains(e.target)) {
          header.classList.remove('mobile-open');
          mobileToggle.setAttribute('aria-expanded', 'false');
        }
      });

      // Close mobile drawer on Escape key
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && header.classList.contains('mobile-open')) {
          header.classList.remove('mobile-open');
          mobileToggle.setAttribute('aria-expanded', 'false');
        }
      });
    }
  };

  // Initialize interactive components
  initGitHubStars();
  initLatestRelease();
  initChecksumCopy();
  initWinGetCopy();
  initDownloadModal();
  initLegalModal();
  initNavigation();
});
