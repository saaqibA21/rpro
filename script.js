/* ==========================================================================
   Rishi Promoters — Hero Autoplay, Scroll Choreography & Site Interactions
   ========================================================================== */

(() => {
  'use strict';

  const header = document.getElementById('site-header');
  const heroTrack = document.getElementById('hero-track');
  const heroFrame = document.getElementById('hero-frame');
  const frameBorder = document.getElementById('frame-border');
  const heroVideo = document.getElementById('hero-video');
  const heroScrim = document.getElementById('hero-scrim');
  const heroAct0 = document.getElementById('hero-act-0');
  const heroAct1 = document.getElementById('hero-act-1');
  const heroAct2 = document.getElementById('hero-act-2');
  const scrollCue = document.getElementById('scroll-cue');
  const progressFill = document.getElementById('hero-progress-fill');
  const modeLabel = document.getElementById('hero-mode-label');
  const timecodeEl = document.getElementById('hero-timecode');
  const playToggleBtn = document.getElementById('hero-play-toggle');

  const menuToggle = document.getElementById('menu-toggle');
  const mobileDrawer = document.getElementById('mobile-drawer');

  // Helper utilities
  const clamp = (val, min, max) => Math.min(Math.max(val, min), max);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (edge0, edge1, x) => {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  const formatTime = (seconds) => {
    if (!Number.isFinite(seconds)) return '00:00';
    const whole = Math.floor(seconds);
    const mins = String(Math.floor(whole / 60)).padStart(2, '0');
    const secs = String(whole % 60).padStart(2, '0');
    return `${mins}:${secs}`;
  };

  // Playback state
  let userPaused = false;
  let videoDuration = 10.0;
  let scrubTargetTime = 0;
  let scrubCurrentTime = 0;
  let lastMode = 'AUTOPLAY';

  function attemptAutoplay() {
    if (!heroVideo || userPaused) return;
    heroVideo.muted = true;
    const playPromise = heroVideo.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Fallback if browser blocks unmuted/autoplay: keep muted & retry on first interaction
        heroVideo.muted = true;
      });
    }
  }

  if (heroVideo) {
    heroVideo.addEventListener('loadedmetadata', () => {
      if (heroVideo.duration && Number.isFinite(heroVideo.duration)) {
        videoDuration = heroVideo.duration;
      }
      attemptAutoplay();
    });

    heroVideo.addEventListener('timeupdate', () => {
      if (timecodeEl) {
        timecodeEl.textContent = formatTime(heroVideo.currentTime);
      }
    });

    // Ensure playback triggers on initial load as well
    if (document.readyState === 'complete' || document.readyState === 'interactive') {
      attemptAutoplay();
    } else {
      window.addEventListener('DOMContentLoaded', attemptAutoplay);
    }
  }

  if (playToggleBtn && heroVideo) {
    playToggleBtn.addEventListener('click', () => {
      if (heroVideo.paused) {
        userPaused = false;
        attemptAutoplay();
        playToggleBtn.textContent = 'PAUSE';
      } else {
        userPaused = true;
        heroVideo.pause();
        playToggleBtn.textContent = 'PLAY';
      }
    });
  }

  // Hero Scroll Choreography Loop
  function getHeroProgress() {
    if (!heroTrack) return 0;
    const rect = heroTrack.getBoundingClientRect();
    const scrollable = Math.max(heroTrack.offsetHeight - window.innerHeight, 1);
    return clamp(-rect.top / scrollable, 0, 1);
  }

  let currentInset = 0;
  let currentScale = 1;

  function renderScrollFrame() {
    const scrollY = window.scrollY || window.pageYOffset;
    const p = getHeroProgress();

    // Header contrast switch
    if (header) {
      header.classList.toggle('is-scrolled', scrollY > 110);
    }

    if (heroFrame && heroVideo) {
      // 1. Architectural frame inset (0 -> maxInset over first 38% of scroll)
      const frameT = smoothstep(0.02, 0.38, p);
      const maxInsetX = Math.min(Math.max(window.innerWidth * 0.042, 18), 64);
      const maxInsetY = Math.min(Math.max(window.innerHeight * 0.065, 22), 68);
      const targetInsetX = frameT * maxInsetX;
      const targetInsetY = frameT * maxInsetY;

      currentInset = lerp(currentInset, frameT, 0.16);
      heroFrame.style.top = `${(currentInset * maxInsetY).toFixed(2)}px`;
      heroFrame.style.bottom = `${(currentInset * maxInsetY).toFixed(2)}px`;
      heroFrame.style.left = `${(currentInset * maxInsetX).toFixed(2)}px`;
      heroFrame.style.right = `${(currentInset * maxInsetX).toFixed(2)}px`;

      if (frameBorder) {
        frameBorder.style.borderColor = `rgba(193, 157, 107, ${(currentInset * 0.55).toFixed(3)})`;
      }

      // 2. Video scale & vertical parallax depth inside the frame
      const targetScale = 1 + p * 0.12;
      currentScale = lerp(currentScale, targetScale, 0.16);
      const parallaxY = -p * 22;
      heroVideo.style.transform = `scale(${currentScale.toFixed(4)}) translate3d(0, ${parallaxY.toFixed(2)}px, 0)`;

      if (heroScrim) {
        heroScrim.style.opacity = (0.88 + p * 0.12).toFixed(3);
      }

      // 3. Autoplay at top vs Scroll-Sync scrubbing while scrolling hero track
      const inScrollSyncZone = scrollY >= 18 && p < 0.995 && !userPaused;

      if (inScrollSyncZone) {
        if (lastMode !== 'SCROLL SYNC') {
          lastMode = 'SCROLL SYNC';
          if (!heroVideo.paused) heroVideo.pause();
          scrubCurrentTime = heroVideo.currentTime || 0;
          if (modeLabel) modeLabel.textContent = 'SCROLL SYNC';
        }

        scrubTargetTime = clamp(p * videoDuration, 0, Math.max(videoDuration - 0.05, 0));
        scrubCurrentTime = lerp(scrubCurrentTime, scrubTargetTime, 0.18);

        if (
          heroVideo.readyState >= 2 &&
          !heroVideo.seeking &&
          Math.abs(heroVideo.currentTime - scrubCurrentTime) > 0.035
        ) {
          heroVideo.currentTime = scrubCurrentTime;
          if (timecodeEl) timecodeEl.textContent = formatTime(scrubCurrentTime);
        }
      } else if (scrollY < 18 && !userPaused) {
        if (lastMode !== 'AUTOPLAY') {
          lastMode = 'AUTOPLAY';
          attemptAutoplay();
          if (modeLabel) modeLabel.textContent = 'AUTOPLAY';
        }
      }

      // 4. Three-Act Editorial Overlay Choreography
      if (heroAct0) {
        const act0Fade = 1 - smoothstep(0.06, 0.24, p);
        heroAct0.style.opacity = act0Fade.toFixed(3);
        heroAct0.style.transform = `translate3d(0, ${(-p * 60).toFixed(1)}px, 0)`;
        heroAct0.style.pointerEvents = act0Fade > 0.25 ? 'auto' : 'none';
      }

      if (heroAct1) {
        const in1 = smoothstep(0.24, 0.36, p);
        const out1 = 1 - smoothstep(0.54, 0.64, p);
        const op1 = clamp(in1 * out1, 0, 1);
        heroAct1.style.opacity = op1.toFixed(3);
        heroAct1.style.transform = `translate3d(0, ${((1 - in1) * 24).toFixed(1)}px, 0)`;
      }

      if (heroAct2) {
        const in2 = smoothstep(0.62, 0.74, p);
        const out2 = 1 - smoothstep(0.95, 1.0, p);
        const op2 = clamp(in2 * out2, 0, 1);
        heroAct2.style.opacity = op2.toFixed(3);
        heroAct2.style.transform = `translate3d(0, ${((1 - in2) * 24).toFixed(1)}px, 0)`;
      }

      if (scrollCue) {
        scrollCue.style.opacity = (1 - smoothstep(0.03, 0.16, p)).toFixed(3);
      }

      if (progressFill) {
        progressFill.style.width = `${(p * 100).toFixed(2)}%`;
      }
    }

    requestAnimationFrame(renderScrollFrame);
  }

  requestAnimationFrame(renderScrollFrame);

  // Mobile Menu Drawer
  if (menuToggle && mobileDrawer) {
    menuToggle.addEventListener('click', () => {
      const isOpen = mobileDrawer.classList.toggle('is-open');
      menuToggle.setAttribute('aria-expanded', String(isOpen));
      mobileDrawer.setAttribute('aria-hidden', String(!isOpen));
    });

    mobileDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        mobileDrawer.classList.remove('is-open');
        menuToggle.setAttribute('aria-expanded', 'false');
        mobileDrawer.setAttribute('aria-hidden', 'true');
      });
    });
  }

  // Portfolio Category Filtering
  const filterTabs = document.querySelectorAll('.filter-tab');
  const propertyCards = document.querySelectorAll('.property-card');

  filterTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const selected = tab.getAttribute('data-filter');

      filterTabs.forEach((t) => {
        t.classList.remove('is-active');
        t.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('is-active');
      tab.setAttribute('aria-selected', 'true');

      propertyCards.forEach((card) => {
        const categories = (card.getAttribute('data-category') || '').split(' ');
        const shouldShow = selected === 'all' || categories.includes(selected);
        card.classList.toggle('is-hidden', !shouldShow);
      });
    });
  });

  // Request Floor Plan Pre-fill -> Smooth Scroll to Inquiry Form
  const interestSelect = document.getElementById('interest');
  const notesField = document.getElementById('notes');
  const inquireSection = document.getElementById('inquire');

  document.querySelectorAll('.inquire-trigger').forEach((btn) => {
    btn.addEventListener('click', () => {
      const propertyName = btn.getAttribute('data-property');
      if (interestSelect && propertyName) {
        for (const opt of interestSelect.options) {
          if (opt.value === propertyName) {
            interestSelect.value = propertyName;
            break;
          }
        }
      }
      if (notesField && propertyName) {
        notesField.value = `Please share the floor plan and site visit availability for ${propertyName}.`;
      }
      if (inquireSection) {
        inquireSection.scrollIntoView({ behavior: 'smooth' });
      }
    });
  });

  // Homeowner Quote Switcher
  const testimonials = [
    {
      quote:
        '"Walking into our Rishi Promoters bungalow feels calm at every hour of the day. The natural light in the courtyard and the solidity of the stonework are unmatched."',
      author: 'Dr. Arvind & Meera Kulkarni — Palm Grove Enclave, Sector 14',
    },
    {
      quote:
        '"Every milestone from soil testing to timber joinery was shared transparently. We moved into a clear-title independent house without a single delayed promise."',
      author: 'Vikramaditya & Neha Deshmukh — Heritage Avenue, Greenridge',
    },
    {
      quote:
        '"Our Veranda Estate bungalow stays naturally cool even in peak May afternoons. Rishi Promoters understands real residential proportion."',
      author: 'Rohan & Ananya Patwardhan — Banyan Meadow, West Hills',
    },
  ];

  let quoteIndex = 0;
  const quoteEl = document.getElementById('testimonial-quote');
  const authorEl = document.getElementById('testimonial-author');
  const prevQuoteBtn = document.getElementById('quote-prev');
  const nextQuoteBtn = document.getElementById('quote-next');

  function updateQuote(delta) {
    quoteIndex = (quoteIndex + delta + testimonials.length) % testimonials.length;
    if (quoteEl) quoteEl.textContent = testimonials[quoteIndex].quote;
    if (authorEl) authorEl.textContent = testimonials[quoteIndex].author;
  }

  if (prevQuoteBtn) prevQuoteBtn.addEventListener('click', () => updateQuote(-1));
  if (nextQuoteBtn) nextQuoteBtn.addEventListener('click', () => updateQuote(1));

  // Private Viewing Request Form Handler
  const inquireForm = document.getElementById('inquire-form');
  const formFeedback = document.getElementById('form-feedback');

  if (inquireForm && formFeedback) {
    inquireForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const nameVal = document.getElementById('full-name').value.trim();
      const phoneVal = document.getElementById('phone').value.trim();
      const emailVal = document.getElementById('email').value.trim();
      const interestVal = interestSelect ? interestSelect.value : 'Residence';

      if (!nameVal || !phoneVal || !emailVal) {
        formFeedback.textContent = 'Please complete your full name, phone number, and email address so our advisory desk can reach you.';
        formFeedback.classList.add('is-visible');
        return;
      }

      formFeedback.textContent = `Thank you, ${nameVal}. Your private viewing request for ${interestVal} has been logged. Our senior property advisor will contact you at ${phoneVal} within one business day.`;
      formFeedback.classList.add('is-visible');
      inquireForm.reset();
    });
  }

  // IntersectionObserver for Subtle Section Reveals
  const revealTargets = document.querySelectorAll(
    '.ethos-grid, .metrics-strip, .property-card, .craft-item, .process-step, .testimonial-band, .inquire-grid'
  );

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );

    revealTargets.forEach((el) => {
      el.classList.add('reveal-ready');
      observer.observe(el);
    });
  }
})();
