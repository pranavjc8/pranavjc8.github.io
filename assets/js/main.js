/**
 * JC AEROSPACE — Site Interactions, Dual Cinema Sync, Telemetry Lightbox & Azure-Ready Inquiry
 */

// 1. Mobile Navigation Drawer
function toggleDrawer(forceState) {
  const drawer = document.getElementById('mobile-drawer');
  const overlay = document.getElementById('drawer-overlay');
  if (!drawer || !overlay) return;
  const open = typeof forceState === 'boolean' ? forceState : !drawer.classList.contains('open');
  drawer.classList.toggle('open', open);
  overlay.classList.toggle('open', open);
  drawer.setAttribute('aria-hidden', String(!open));
}

window.toggleDrawer = toggleDrawer;

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    toggleDrawer(false);
    closeLightbox();
  }
});

// 2. Reusable Cinema Player Controller (supports Azure MEDIA_BASE_URL + live telemetry sync)
const HERO_CHAPTERS = [
  { t: 0.0,  code: '01 / AIRFRAME',   label: '2×2 Twill Carbon Nose Spear & Stealth Fairing' },
  { t: 1.7,  code: '02 / INTAKE',     label: '5-Bay Ventral Chin Intake Airflow Ingestion' },
  { t: 3.8,  code: '03 / PROPULSION', label: 'Pã1 Ø651 mm Ducted Coanda Nacelle Intake' },
  { t: 5.7,  code: '04 / CVPM ROTOR', label: 'Solid 5-Blade Collective Pitch Actuation (15° ↔ 30°)' },
  { t: 8.2,  code: '05 / STRUCTURE',  label: 'Carbon Spine, Crescent Winglets & Aviation Strobes' },
  { t: 11.4, code: '06 / AFT CORE',   label: '34° Cant V-Tail & Dark Titanium Thermal Louvers' },
  { t: 13.2, code: '07 / VECTORING',  label: 'Rotary Wing-Arms Tilting Pã1 Pods (0° → -90° VTOL)' },
  { t: 18.8, code: '08 / LIFTOFF',    label: 'Counter-Rotating Vertical Takeoff & Hover Stabilization' },
];

const GOLDENHOUR_CHAPTERS = [
  { t: 0.0,  code: '01 / SKYPORT ARMING',    label: 'Coastal Rooftop Helipad Spool-Up & Pod Initialization' },
  { t: 3.5,  code: '02 / VTOL ASCENT',       label: 'Vertical -90° Liftoff Against Golden-Hour Horizon' },
  { t: 7.8,  code: '03 / VECTOR TRANSITION', label: 'Mid-Air Pod Pitchover (-90° → 0°) & Wing Lift Handover' },
  { t: 12.2, code: '04 / SUNRISE CRUISE',    label: 'Clean Fixed-Wing Cruise Acceleration Over Coastal Sea' },
];

function bindCinemaPlayer({
  videoId,
  playBtnId,
  muteBtnId,
  fsBtnId,
  progressId,
  phaseCodeId,
  phaseLabelId,
  chapters,
  lazyAutoplay = false,
}) {
  const video = document.getElementById(videoId);
  if (!video) return;

  // Apply Azure CDN base URL if configured in media-config.js
  if (window.JC_CONFIG && window.JC_CONFIG.MEDIA_BASE_URL) {
    const srcEl = video.querySelector('source');
    if (srcEl && srcEl.dataset.src) {
      srcEl.src = window.JC_CONFIG.media(srcEl.dataset.src);
      video.load();
    }
    if (video.dataset.poster) {
      video.poster = window.JC_CONFIG.media(video.dataset.poster);
    }
  }

  const playBtn = document.getElementById(playBtnId);
  const muteBtn = document.getElementById(muteBtnId);
  const fsBtn = document.getElementById(fsBtnId);
  const progressFill = document.getElementById(progressId);
  const phaseCode = document.getElementById(phaseCodeId);
  const phaseLabel = document.getElementById(phaseLabelId);

  const syncPlay = () => {
    if (playBtn) playBtn.textContent = video.paused ? 'Play' : 'Pause';
  };
  const syncMute = () => {
    if (muteBtn) muteBtn.textContent = video.muted ? 'Unmute' : 'Mute';
  };

  const tryPlay = () => {
    const p = video.play();
    if (p && typeof p.catch === 'function') p.catch(syncPlay);
  };

  if (lazyAutoplay === 'manual') {
    // Vault-gated video: stays paused until user unlocks Vault and selects its tab
    syncPlay();
  } else if (lazyAutoplay && 'IntersectionObserver' in window) {
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            if (video.preload === 'none') video.preload = 'metadata';
            tryPlay();
          } else if (!video.paused) {
            video.pause();
          }
        }
      },
      { threshold: 0.25 }
    );
    obs.observe(video);
  } else {
    tryPlay();
  }

  video.addEventListener('play', syncPlay);
  video.addEventListener('pause', syncPlay);

  video.addEventListener('timeupdate', () => {
    if (video.duration && progressFill) {
      progressFill.style.width = `${(video.currentTime / video.duration) * 100}%`;
    }
    let active = chapters[0];
    for (const ch of chapters) {
      if (video.currentTime >= ch.t) active = ch;
    }
    if (phaseCode) phaseCode.textContent = active.code;
    if (phaseLabel) phaseLabel.textContent = active.label;
  });

  if (playBtn) {
    playBtn.addEventListener('click', () => {
      if (video.paused) tryPlay();
      else video.pause();
    });
  }
  if (muteBtn) {
    muteBtn.addEventListener('click', () => {
      video.muted = !video.muted;
      syncMute();
    });
  }
  if (fsBtn) {
    fsBtn.addEventListener('click', () => {
      if (video.requestFullscreen) video.requestFullscreen();
      else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
    });
  }

  syncPlay();
  syncMute();
}

// 3. Subsystem Telemetry Clearance, Fit-to-Frame Toggle & Fullscreen Lightbox
function openLightbox(src, caption) {
  const lb = document.getElementById('blueprint-lightbox');
  const lbImg = document.getElementById('lightbox-img');
  const lbCap = document.getElementById('lightbox-caption');
  if (!lb || !lbImg) return;
  lbImg.src = src;
  lbImg.alt = caption || 'Subsystem Engineering Schematic';
  if (lbCap) lbCap.textContent = caption || '';
  lb.classList.add('open');
  lb.setAttribute('aria-hidden', 'false');
}

function closeLightbox() {
  const lb = document.getElementById('blueprint-lightbox');
  if (!lb) return;
  lb.classList.remove('open');
  lb.setAttribute('aria-hidden', 'true');
}

window.closeLightbox = closeLightbox;

function initSubsystems() {
  const form = document.getElementById('clearance-form');
  const input = document.getElementById('clearance-code');
  const errEl = document.getElementById('lock-error');
  const shell = document.getElementById('secure-container');

  if (form && input && shell) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = input.value.trim().toUpperCase();
      if (val === 'JC2026') {
        shell.classList.add('unlocked');
        if (errEl) errEl.style.opacity = '0';
      } else {
        if (errEl) errEl.style.opacity = '1';
        input.value = '';
        input.focus();
      }
    });
  }

  // Route high-res telemetry images through Azure CDN if configured
  if (window.JC_CONFIG && window.JC_CONFIG.MEDIA_BASE_URL) {
    document.querySelectorAll('#subsystems img[data-src]').forEach((img) => {
      img.src = window.JC_CONFIG.media(img.dataset.src);
    });
  }

  const tabBtns = document.querySelectorAll('[data-sub-tab]');
  const tabPanes = document.querySelectorAll('.sub-pane');
  const ghVideo = document.getElementById('goldenhour-video');

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.subTab;
      tabBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      tabPanes.forEach((pane) => {
        pane.classList.toggle('active', pane.id === targetId);
      });

      // Play Golden-Hour video only when unlocked and active; pause when switching tabs
      if (ghVideo) {
        if (targetId === 'tab-goldenhour' && shell && shell.classList.contains('unlocked')) {
          if (ghVideo.preload === 'none') ghVideo.preload = 'metadata';
          const p = ghVideo.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } else if (!ghVideo.paused) {
          ghVideo.pause();
        }
      }
    });
  });

  // Fit-mode toggle (Fill Frame vs Show Full Schematic) + Click-to-Zoom Lightbox
  document.querySelectorAll('.sub-visual').forEach((wrap) => {
    const img = wrap.querySelector('img');
    const fitBtn = wrap.querySelector('[data-fit-toggle]');
    const zoomBtn = wrap.querySelector('[data-zoom-btn]');

    if (fitBtn) {
      fitBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isCover = wrap.classList.toggle('mode-cover');
        fitBtn.textContent = isCover ? 'Fit Full' : 'Fill Frame';
      });
    }

    const triggerZoom = (e) => {
      if (e) e.stopPropagation();
      if (img && img.src) {
        openLightbox(img.src, img.alt);
      }
    };

    if (zoomBtn) zoomBtn.addEventListener('click', triggerZoom);
    if (img) img.addEventListener('click', triggerZoom);
  });

  // Also enable click-to-zoom lightbox on the encrypted 3-View orthographic images
  document.querySelectorAll('#tab-3view .ortho-img-wrap img').forEach((img) => {
    img.style.cursor = 'zoom-in';
    img.addEventListener('click', () => openLightbox(img.src, img.alt));
  });
}

// 4. Engineering Inquiry Form (Azure Functions API -> FormSubmit -> mailto fallback)
function initInquiryForm() {
  const form = document.getElementById('inquiry-form');
  const statusEl = document.getElementById('form-status');
  if (!form || !statusEl) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const name = String(data.get('name') || '').trim();
    const email = String(data.get('email') || '').trim();
    const topic = String(data.get('topic') || 'Technical Briefing').trim();
    const message = String(data.get('message') || '').trim();

    if (!name || !email || !message) {
      statusEl.textContent = 'Please complete all required fields.';
      return;
    }

    statusEl.textContent = 'Transmitting inquiry...';

    const apiBase = window.JC_CONFIG && window.JC_CONFIG.API_BASE_URL;
    const endpoint = apiBase
      ? `${apiBase.replace(/\/+$/, '')}/api/inquiry`
      : 'https://formsubmit.co/ajax/pranav@jcaerospace.in';

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          name,
          email,
          _subject: `[JC Aerospace Website] ${topic} — ${name}`,
          topic,
          message,
        }),
      });
      if (res.ok) {
        statusEl.textContent = 'Inquiry received. Our engineering team will respond shortly.';
        form.reset();
        return;
      }
      throw new Error('Relay unavailable');
    } catch {
      const subject = encodeURIComponent(`[JC Aerospace] ${topic} — ${name}`);
      const body = encodeURIComponent(`From: ${name} (${email})\nTopic: ${topic}\n\n${message}`);
      window.location.href = `mailto:pranav@jcaerospace.in?subject=${subject}&body=${body}`;
      statusEl.textContent = 'Opening your email client to send directly to pranav@jcaerospace.in.';
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  bindCinemaPlayer({
    videoId: 'hero-video',
    playBtnId: 'hero-play-btn',
    muteBtnId: 'hero-mute-btn',
    fsBtnId: 'hero-fs-btn',
    progressId: 'cinema-progress-fill',
    phaseCodeId: 'video-phase-code',
    phaseLabelId: 'video-phase-label',
    chapters: HERO_CHAPTERS,
    lazyAutoplay: false,
  });

  bindCinemaPlayer({
    videoId: 'goldenhour-video',
    playBtnId: 'gh-play-btn',
    muteBtnId: 'gh-mute-btn',
    fsBtnId: 'gh-fs-btn',
    progressId: 'gh-progress-fill',
    phaseCodeId: 'gh-phase-code',
    phaseLabelId: 'gh-phase-label',
    chapters: GOLDENHOUR_CHAPTERS,
    lazyAutoplay: 'manual',
  });

  initSubsystems();
  initInquiryForm();
});
