/**
 * JC AEROSPACE — Site Interactions, Seamless 2-Part Hero Cinema, Telemetry Lightbox & Inquiry
 */

// 1. 3-Bar Navigation Drawer & Exclusive Restricted Engineering Vault Modal
function toggleDrawer(forceState) {
  const drawer = document.getElementById('mobile-drawer');
  const overlay = document.getElementById('drawer-overlay');
  if (!drawer || !overlay) return;
  const open = typeof forceState === 'boolean' ? forceState : !drawer.classList.contains('open');
  drawer.classList.toggle('open', open);
  overlay.classList.toggle('open', open);
  drawer.setAttribute('aria-hidden', String(!open));
}

function openVaultModal(unlock = false) {
  const modal = document.getElementById('subsystems');
  const shell = document.getElementById('secure-container');
  const errEl = document.getElementById('lock-error');
  toggleDrawer(false);
  if (!modal) return;
  if (unlock && shell) {
    shell.classList.add('unlocked');
    if (errEl) errEl.style.opacity = '0';
  }
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}

function closeVaultModal() {
  const modal = document.getElementById('subsystems');
  if (!modal) return;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

function requestVaultAccess() {
  closeVaultModal();
  toggleDrawer(false);
  const topicSel = document.getElementById('inq-topic');
  if (topicSel) topicSel.value = 'Technical Vault Clearance';
}

window.toggleDrawer = toggleDrawer;
window.openVaultModal = openVaultModal;
window.closeVaultModal = closeVaultModal;
window.requestVaultAccess = requestVaultAccess;

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const lb = document.getElementById('blueprint-lightbox');
    const vm = document.getElementById('subsystems');
    if (lb && lb.classList.contains('open')) {
      closeLightbox();
    } else if (vm && vm.classList.contains('open')) {
      closeVaultModal();
    } else {
      toggleDrawer(false);
    }
  }
});

// 2. Seamless 2-Part Hero Cinema Sequence:
//    Part 1: Jetayu VTOL Liftoff  --->  Part 2: Golden-Hour Coastal Sunrise Flight (auto-chains & loops)
const HERO_PLAYLIST = [
  {
    videoId: 'hero-video-1',
    hudTitle: 'JETAYU // VTOL LIFTOFF',
    hudSub: 'PART 01 / 02 · 2×2 CARBON AIRFRAME',
    isGolden: false,
    chapters: [
      { t: 0.0,  code: '01 / AIRFRAME',   label: '2×2 Twill Carbon Nose Spear & Stealth Fairing' },
      { t: 1.7,  code: '02 / INTAKE',     label: '5-Bay Ventral Chin Intake Airflow Ingestion' },
      { t: 3.8,  code: '03 / PROPULSION', label: 'Pã1 Ø651 mm Ducted Coanda Nacelle Intake' },
      { t: 5.7,  code: '04 / CVPM ROTOR', label: 'Solid 5-Blade Collective Pitch Actuation (15° ↔ 30°)' },
      { t: 8.2,  code: '05 / STRUCTURE',  label: 'Carbon Spine, Crescent Winglets & Aviation Strobes' },
      { t: 11.4, code: '06 / AFT CORE',   label: '34° Cant V-Tail & Dark Titanium Thermal Louvers' },
      { t: 13.2, code: '07 / VECTORING',  label: 'Rotary Wing-Arms Tilting Pã1 Pods (0° → -90° VTOL)' },
      { t: 18.8, code: '08 / LIFTOFF',    label: 'Counter-Rotating Vertical Takeoff & Hover Stabilization' },
    ],
  },
  {
    videoId: 'hero-video-2',
    hudTitle: 'JETAYU // GOLDEN-HOUR FLIGHT',
    hudSub: 'PART 02 / 02 · VTOL-TO-CRUISE TRANSITION',
    isGolden: true,
    chapters: [
      { t: 0.0,  code: '01 / SKYPORT ARMING',    label: 'Coastal Rooftop Helipad Spool-Up & Pod Initialization' },
      { t: 3.5,  code: '02 / VTOL ASCENT',       label: 'Vertical -90° Liftoff & Positive-Rate Gear Retraction' },
      { t: 8.0,  code: '03 / VECTOR TRANSITION', label: 'Flush Belly Gear Stow & Mid-Air Pod Pitchover (-90° → 0°)' },
      { t: 12.2, code: '04 / SUNRISE CRUISE',    label: 'Clean Zero-Drag Fixed-Wing Cruise Over Golden Sea' },
    ],
  },
];

function initHeroSequence() {
  const frame = document.getElementById('hero-cinema');
  const playBtn = document.getElementById('hero-play-btn');
  const muteBtn = document.getElementById('hero-mute-btn');
  const fsBtn = document.getElementById('hero-fs-btn');
  const progressFill = document.getElementById('cinema-progress-fill');
  const phaseCode = document.getElementById('video-phase-code');
  const phaseLabel = document.getElementById('video-phase-label');
  const hudTitle = document.getElementById('hero-hud-title');
  const hudSub = document.getElementById('hero-hud-sub');
  const reelBtns = document.querySelectorAll('[data-hero-reel]');

  const videos = HERO_PLAYLIST.map((item) => document.getElementById(item.videoId));
  if (!frame || videos.some((v) => !v)) return;

  // Apply Azure CDN URLs if configured
  if (window.JC_CONFIG && window.JC_CONFIG.MEDIA_BASE_URL) {
    videos.forEach((v) => {
      const srcEl = v.querySelector('source');
      if (srcEl && srcEl.dataset.src) {
        srcEl.src = window.JC_CONFIG.media(srcEl.dataset.src);
        v.load();
      }
      if (v.dataset.poster) {
        v.poster = window.JC_CONFIG.media(v.dataset.poster);
      }
    });
  }

  let activeIdx = 0;
  let isMuted = true;

  const getActiveVideo = () => videos[activeIdx];

  const syncButtons = () => {
    const v = getActiveVideo();
    if (playBtn) playBtn.textContent = v.paused ? 'Play' : 'Pause';
    if (muteBtn) muteBtn.textContent = isMuted ? 'Unmute' : 'Mute';
    reelBtns.forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.heroReel) === activeIdx);
    });
  };

  const updatePhaseHUD = (idx, currentTime) => {
    const item = HERO_PLAYLIST[idx];
    let active = item.chapters[0];
    for (const ch of item.chapters) {
      if (currentTime >= ch.t) active = ch;
    }
    if (phaseCode) phaseCode.textContent = active.code;
    if (phaseLabel) phaseLabel.textContent = active.label;
  };

  const switchReel = (nextIdx, autoplay = true) => {
    const prevVideo = videos[activeIdx];
    const nextVideo = videos[nextIdx];
    const item = HERO_PLAYLIST[nextIdx];

    if (prevVideo && prevVideo !== nextVideo) {
      prevVideo.pause();
      prevVideo.classList.remove('active');
    }

    activeIdx = nextIdx;
    nextVideo.muted = isMuted;
    nextVideo.currentTime = 0;
    nextVideo.classList.add('active');

    frame.classList.toggle('reel-golden', item.isGolden);
    if (hudTitle) hudTitle.textContent = item.hudTitle;
    if (hudSub) hudSub.textContent = item.hudSub;
    if (progressFill) progressFill.style.width = '0%';
    updatePhaseHUD(nextIdx, 0);

    if (autoplay) {
      const p = nextVideo.play();
      if (p && typeof p.catch === 'function') p.catch(syncButtons);
    }
    syncButtons();
  };

  // Bind events for both videos in the chain
  videos.forEach((v, idx) => {
    v.addEventListener('play', () => {
      if (idx === activeIdx) syncButtons();
    });
    v.addEventListener('pause', () => {
      if (idx === activeIdx) syncButtons();
    });
    v.addEventListener('timeupdate', () => {
      if (idx !== activeIdx) return;
      if (v.duration && progressFill) {
        progressFill.style.width = `${(v.currentTime / v.duration) * 100}%`;
      }
      updatePhaseHUD(idx, v.currentTime);
    });
    // Seamlessly chain Part 1 -> Part 2 -> Part 1!
    v.addEventListener('ended', () => {
      if (idx !== activeIdx) return;
      const next = (idx + 1) % videos.length;
      switchReel(next, true);
    });
  });

  // Manual clip switch buttons (01 VTOL / 02 Golden Hour)
  reelBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetIdx = Number(btn.dataset.heroReel);
      if (targetIdx >= 0 && targetIdx < videos.length) {
        switchReel(targetIdx, true);
      }
    });
  });

  if (playBtn) {
    playBtn.addEventListener('click', () => {
      const v = getActiveVideo();
      if (v.paused) {
        const p = v.play();
        if (p && typeof p.catch === 'function') p.catch(syncButtons);
      } else {
        v.pause();
      }
    });
  }

  if (muteBtn) {
    muteBtn.addEventListener('click', () => {
      isMuted = !isMuted;
      videos.forEach((v) => {
        v.muted = isMuted;
      });
      syncButtons();
    });
  }

  if (fsBtn) {
    fsBtn.addEventListener('click', () => {
      const v = getActiveVideo();
      if (frame.requestFullscreen) frame.requestFullscreen();
      else if (v.requestFullscreen) v.requestFullscreen();
      else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen();
    });
  }

  // Start sequence on Part 1 (VTOL Liftoff)
  switchReel(0, true);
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

  const drawerForm = document.getElementById('drawer-clearance-form');
  const drawerInput = document.getElementById('drawer-clearance-code');
  const drawerErr = document.getElementById('drawer-lock-error');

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

  if (drawerForm && drawerInput) {
    drawerForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = drawerInput.value.trim().toUpperCase();
      if (val === 'JC2026') {
        if (drawerErr) drawerErr.style.opacity = '0';
        drawerInput.value = '';
        openVaultModal(true);
      } else {
        if (drawerErr) drawerErr.style.opacity = '1';
        drawerInput.value = '';
        drawerInput.focus();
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
    });
  });

  // Fit-mode toggle (Fill Frame vs Fit Full) + Click-to-Zoom Lightbox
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

  // Enable click-to-zoom lightbox on the encrypted 3-View orthographic images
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

// 2B. Mission Application Short Videos (Lazy Viewport Autoplay + Play/Pause/Fullscreen + Azure CDN ready)
function initMissionVideos() {
  const cards = document.querySelectorAll('.mission-media');
  if (!cards.length) return;

  const videos = [];

  cards.forEach((box) => {
    const v = box.querySelector('video');
    const playBtn = box.querySelector('[data-mission-play]');
    const fsBtn = box.querySelector('[data-mission-fs]');
    if (!v) return;

    if (window.JC_CONFIG && window.JC_CONFIG.MEDIA_BASE_URL) {
      const srcEl = v.querySelector('source');
      if (srcEl && srcEl.dataset.src) {
        srcEl.src = window.JC_CONFIG.media(srcEl.dataset.src);
        v.load();
      }
      if (v.dataset.poster) {
        v.poster = window.JC_CONFIG.media(v.dataset.poster);
      }
    }

    const syncLbl = () => {
      if (playBtn) playBtn.textContent = v.paused ? 'Play' : 'Pause';
    };

    v.addEventListener('play', syncLbl);
    v.addEventListener('pause', syncLbl);

    if (playBtn) {
      playBtn.addEventListener('click', () => {
        if (v.paused) {
          v.dataset.userPaused = 'false';
          const p = v.play();
          if (p && typeof p.catch === 'function') p.catch(syncLbl);
        } else {
          v.dataset.userPaused = 'true';
          v.pause();
        }
      });
    }

    if (fsBtn) {
      fsBtn.addEventListener('click', () => {
        if (v.requestFullscreen) v.requestFullscreen();
        else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen();
      });
    }

    syncLbl();
    videos.push(v);
  });

  if ('IntersectionObserver' in window) {
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const v = e.target;
          if (e.isIntersecting) {
            if (v.dataset.userPaused !== 'true') {
              if (v.preload === 'none') v.preload = 'metadata';
              const p = v.play();
              if (p && typeof p.catch === 'function') p.catch(() => {});
            }
          } else if (!v.paused) {
            v.pause();
          }
        }
      },
      { threshold: 0.3 }
    );
    videos.forEach((v) => obs.observe(v));
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initHeroSequence();
  initMissionVideos();
  initSubsystems();
  initInquiryForm();
});
