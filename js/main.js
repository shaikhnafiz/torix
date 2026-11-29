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
  const FALLBACK_DOWNLOAD_URL = 'https://github.com/shaikhnafiz/torix/releases/download/v1.0.1/ToriX-Setup-1.0.1.exe';
  const FALLBACK_VERSION = 'v1.0.1';
  const FALLBACK_FILE_SIZE = '139.39 MB';
  const FALLBACK_FILE_NAME = 'ToriX-Setup-1.0.1.exe';

  // Active download target (dynamically updated to newest .exe on release detection)
  let activeDownloadUrl = FALLBACK_DOWNLOAD_URL;

  // -------------------------------------------------------------------------
  // 1. Live GitHub Star Counter with LocalStorage Caching & Graceful Fallback
  // -------------------------------------------------------------------------
  const initGitHubStars = () => {
    const starCountEl = document.getElementById('github-star-count');
    if (!starCountEl) return;

    const CACHE_KEY = 'torix_github_stars';
    const CACHE_TIME_KEY = 'torix_github_stars_time';
    const ONE_HOUR = 60 * 60 * 1000;

    // Check cached value first
    const cachedStars = localStorage.getItem(CACHE_KEY);
    const cachedTime = localStorage.getItem(CACHE_TIME_KEY);
    const now = Date.now();

    if (cachedStars && cachedTime && (now - parseInt(cachedTime, 10)) < ONE_HOUR) {
      starCountEl.textContent = formatStarCount(parseInt(cachedStars, 10));
    }

    // Fetch fresh count from GitHub REST API
    fetch(`https://api.github.com/repos/${REPO_PATH}`)
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(data => {
        if (typeof data.stargazers_count === 'number') {
          const stars = data.stargazers_count;
          starCountEl.textContent = formatStarCount(stars);
          localStorage.setItem(CACHE_KEY, stars.toString());
          localStorage.setItem(CACHE_TIME_KEY, now.toString());
        }
      })
      .catch(err => {
        // In case of rate limit or offline, fallback to cache or clean default
        if (!cachedStars) {
          starCountEl.textContent = '★';
        }
        console.info('ToriX: GitHub Star fetch note (using fallback):', err.message);
      });
  };

  const formatStarCount = (count) => {
    if (count >= 1000) {
      return (count / 1000).toFixed(1) + 'k';
    }
    return count.toString();
  };

  // -------------------------------------------------------------------------
  // 2. Dynamic Latest GitHub Release Detection with v1.0.1 Fallback
  // -------------------------------------------------------------------------
  const initLatestRelease = () => {
    const CACHE_KEY = 'torix_latest_release';
    const CACHE_TIME_KEY = 'torix_latest_release_time';
    const ONE_HOUR = 60 * 60 * 1000;

    const heroVersionPill = document.getElementById('hero-version-pill');
    const bottomSizePill = document.getElementById('bottom-size-pill');
    const bottomDownloadLabel = document.getElementById('bottom-download-label');
    const downloadTriggers = document.querySelectorAll('[data-download-trigger="windows"]');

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
      .then(data => {
        if (!data || !Array.isArray(data.assets)) return;

        // Find .exe installer asset (case-insensitive)
        const exeAsset = data.assets.find(asset => 
          typeof asset.name === 'string' && asset.name.toLowerCase().endsWith('.exe')
        );

        if (exeAsset && exeAsset.browser_download_url) {
          const sizeMB = typeof exeAsset.size === 'number'
            ? (exeAsset.size / (1024 * 1024)).toFixed(2) + ' MB'
            : FALLBACK_FILE_SIZE;

          const releaseInfo = {
            tagName: data.tag_name || FALLBACK_VERSION,
            assetName: exeAsset.name || FALLBACK_FILE_NAME,
            downloadUrl: exeAsset.browser_download_url,
            sizeMB: sizeMB
          };

          updateDOMWithRelease(releaseInfo);
          localStorage.setItem(CACHE_KEY, JSON.stringify(releaseInfo));
          localStorage.setItem(CACHE_TIME_KEY, now.toString());
        }
      })
      .catch(err => {
        console.info('ToriX: GitHub Release fetch note (using fallback v1.0.1):', err.message);
        // The hardcoded v1.0.1 direct download URL and 139.39 MB remain active seamlessly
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
      const hashText = hashEl.textContent.trim();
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

  // -------------------------------------------------------------------------
  // 7. Site-Wide GSAP Smooth Scrolling (ScrollSmoother) & Anchor Links
  // -------------------------------------------------------------------------
  const initScrollSmoother = () => {
    let smoother = null;

    if ('scrollRestoration' in history) {
      history.scrollRestoration = 'manual';
    }

    const getNavHeight = () => {
      const header = document.getElementById('site-header');
      return header ? header.offsetHeight : 76;
    };

    const scrollToTarget = (target, smooth = true) => {
      if (!target || target === '#' || target === '#top') {
        if (target === '#top') {
          if (smoother) {
            smoother.scrollTo(0, smooth);
          } else {
            window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
          }
        }
        return;
      }

      const selector = typeof target === 'string' ? target : null;
      let targetEl = selector ? document.querySelector(selector) : target;

      // Gracefully resolve #specs alias to #specifications if needed
      if (!targetEl && selector === '#specs') {
        targetEl = document.querySelector('#specifications');
      }

      if (targetEl) {
        const navHeight = getNavHeight();
        if (smoother) {
          smoother.scrollTo(targetEl, smooth, `top ${navHeight}px`);
        } else {
          const elTop = targetEl.getBoundingClientRect().top + (window.pageYOffset || window.scrollY || 0) - navHeight;
          window.scrollTo({ top: elTop, behavior: smooth ? 'smooth' : 'auto' });
        }
      }
    };

    if (typeof gsap !== 'undefined' && typeof ScrollSmoother !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
      gsap.registerPlugin(ScrollTrigger, ScrollSmoother);

      const wrapper = document.getElementById('smooth-wrapper');
      const content = document.getElementById('smooth-content');

      if (wrapper && content) {
        smoother = ScrollSmoother.create({
          wrapper: '#smooth-wrapper',
          content: '#smooth-content',
          smooth: 2,
          effects: true
        });

        // Sticky header shadow sync with ScrollTrigger
        ScrollTrigger.create({
          start: 'top -20',
          onToggle: (self) => {
            const header = document.getElementById('site-header');
            if (header) {
              header.classList.toggle('scrolled', self.isActive);
            }
          }
        });

        // Recalculate ScrollSmoother geometry when images & fonts finish loading
        window.addEventListener('load', () => {
          ScrollTrigger.refresh();
        });

        if (document.fonts && document.fonts.ready) {
          document.fonts.ready.then(() => {
            ScrollTrigger.refresh();
          });
        }
      }
    }

    // Smooth scroll for in-page anchor links (e.g., #features, #showcase, #security, #specifications, #license, #download)
    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
      anchor.addEventListener('click', (e) => {
        const targetId = anchor.getAttribute('href');
        if (targetId && targetId.length > 1 && targetId !== '#') {
          if (targetId === '#top') {
            e.preventDefault();
            scrollToTarget('#top', true);
            return;
          }
          const resolvedSelector = targetId === '#specs' ? '#specifications' : targetId;
          const targetEl = document.querySelector(resolvedSelector);
          if (targetEl) {
            e.preventDefault();
            scrollToTarget(targetEl, true);
            if (history.pushState) {
              history.pushState(null, '', targetId);
            }
          }
        }
      });
    });

    // Handle initial smooth scroll on page load when a URL hash is present
    const handleInitialHash = () => {
      const hash = window.location.hash;
      if (hash && hash.length > 1 && hash !== '#') {
        const resolvedSelector = hash === '#specs' ? '#specifications' : hash;
        const targetEl = document.querySelector(resolvedSelector);
        if (targetEl) {
          window.scrollTo(0, 0);
          setTimeout(() => {
            if (typeof ScrollTrigger !== 'undefined') {
              ScrollTrigger.refresh();
            }
            scrollToTarget(targetEl, true);
          }, 100);
        }
      }
    };

    if (window.location.hash) {
      handleInitialHash();
    }

    window.addEventListener('hashchange', () => {
      if (window.location.hash) {
        scrollToTarget(window.location.hash, true);
      }
    });
  };

  // Initialize interactive components
  initGitHubStars();
  initLatestRelease();
  initChecksumCopy();
  initDownloadModal();
  initLegalModal();
  initNavigation();
  initScrollSmoother();
});
