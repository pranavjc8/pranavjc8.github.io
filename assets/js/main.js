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
      { t: 3.8,  code: '03 / PROPULSION', label: 'Pã1 Ducted Coanda Nacelle Intake' },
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

// 4. Engineering Inquiry Form (Google Sheets CRM Apps Script -> mailto fallback)
const JC_SHEETS_CRM_URL =
  'https://script.google.com/macros/s/AKfycbxWpR-aT7UHlR2rstXgT2gcnyKB-LHblS1teJT6K8svfTvbjdLKYGtRYxHzxIkCu6Qh/exec';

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
      : JC_SHEETS_CRM_URL;

    const isAppsScript = endpoint.includes('script.google.com');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        mode: isAppsScript ? 'no-cors' : 'cors',
        redirect: 'follow',
        signal: controller.signal,
        headers: isAppsScript
          ? { 'Content-Type': 'text/plain;charset=utf-8' }
          : { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ name, email, topic, message }),
      });
      clearTimeout(timer);
      if (res.ok || res.type === 'opaque') {
        statusEl.textContent = 'Inquiry logged. Our engineering team will respond shortly.';
        form.reset();
        return;
      }
      throw new Error('Relay unavailable');
    } catch {
      clearTimeout(timer);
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
  initMissionEstimator();
});

// 5. Interactive Mission Envelope Estimator (150 kg Hybrid-eVTOL First-Principles Energy Balance)
// Anchored to Pã1 V5.11 Coanda-ON CFD (3.644 g/W hover @ 1.090 kg/m³, 32 m/s cruise) scaled to 450 kg MTOW hybrid class.
function initMissionEstimator() {
  const sPay = document.getElementById('est-payload');
  const sAlt = document.getElementById('est-alt');
  const sTmp = document.getElementById('est-temp');
  if (!sPay || !sAlt || !sTmp) return;

  const setTxt = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.textContent = v;
  };

  const recalc = () => {
    const payloadKg = Number(sPay.value);
    const altFt = Number(sAlt.value);
    const tempC = Number(sTmp.value);

    // ISA standard temperature at pressure altitude: T_isa = 15 - 1.98 * (altFt / 1000)
    const isaTempC = 15.0 - 1.98 * (altFt / 1000);
    const isaDev = tempC - isaTempC;
    const densityAltFt = Math.max(0, Math.round(altFt + 120 * isaDev));

    // Relative air density sigma at density altitude
    const hM = densityAltFt * 0.3048;
    const sigma = Math.pow(Math.max(0.18, 1 - 2.25577e-5 * hM), 4.25588);

    // First-principles hybrid energy balance (300 kg OEW+fuel+pack + 0..150 kg payload = 300..450 kg MTOW)
    // Total usable hybrid electrical energy: 72 kWh (~20 kg fuel @ 26% APU eta = 62 kWh + 10 kWh 16S buffer pack)
    const mtowKg = 300 + payloadKg;
    const totalEnergyKwh = 72.0;
    const reserveFraction = 0.20; // 20% statutory + thermal safety reserve (14.4 kWh)
    const reserveKwh = totalEnergyKwh * reserveFraction;

    // VTOL takeoff + landing (6 min = 0.10 hr total hover/transition) using scaled V5.11 Coanda-ON efficiency
    // V5.11 35 kg datum = 3.64 g/W @ 1.09 kg/m³ -> scaled disk loading = 3.45..3.25 g/W at SL
    const hoverEffGPerW = (3.45 - (payloadKg / 150) * 0.20) * Math.sqrt(sigma);
    const hoverPowerKw = (mtowKg * 1000) / Math.max(1.6, hoverEffGPerW) / 1000;
    const vtolEnergyKwh = hoverPowerKw * 0.10; // 6 min VTOL + transition

    // Fixed-wing cruise (L/D = 10.5, total propulsive efficiency η = 0.72, V_eas = 130 km/h = 36.11 m/s)
    const lOverD = 10.5;
    const etaPropTotal = 0.72;
    const vEasMs = 36.11;
    const vTasMs = vEasMs / Math.sqrt(sigma);
    const dragN = (mtowKg * 9.81) / lOverD;
    const cruisePowerKw = (dragN * vTasMs) / etaPropTotal / 1000;

    const cruiseEnergyKwh = Math.max(8.0, totalEnergyKwh - reserveKwh - vtolEnergyKwh);
    const cruiseHrs = cruiseEnergyKwh / cruisePowerKw;
    const enduranceMin = Math.round(cruiseHrs * 60 + 6);
    // Block speed ~90% of TAS accounting for climb/descent & transition segments
    const blockKmh = vTasMs * 3.6 * 0.90;
    const estRangeKm = Math.round(cruiseHrs * blockKmh);

    const vtolPlusResPct = Math.min(58, Math.max(24, Math.round(((vtolEnergyKwh + reserveKwh) / totalEnergyKwh) * 100)));
    const cruisePct = 100 - vtolPlusResPct;
    const apuPackReservePct = Math.max(15, Math.min(28, Math.round((reserveKwh / totalEnergyKwh) * 100 + (1 - payloadKg / 150) * 4)));

    setTxt('est-payload-val', `${payloadKg} kg`);
    setTxt('est-alt-val', `${altFt.toLocaleString()} ft`);
    setTxt('est-temp-val', `${tempC >= 0 ? '+' : ''}${tempC} °C`);
    setTxt('est-out-range', `${estRangeKm} km`);
    setTxt('est-out-endurance', `${enduranceMin} min`);
    setTxt('est-out-da', `${densityAltFt.toLocaleString()} ft`);
    setTxt('est-out-reserve', `${apuPackReservePct}%`);
    setTxt('est-bar-cruise-lbl', `Cruise Energy: ${cruisePct}%`);
    setTxt('est-bar-res-lbl', `VTOL + Reserve: ${vtolPlusResPct}%`);

    const bCruise = document.getElementById('est-bar-cruise');
    const bRes = document.getElementById('est-bar-res');
    if (bCruise) bCruise.style.width = `${cruisePct}%`;
    if (bRes) bRes.style.width = `${vtolPlusResPct}%`;
  };

  sPay.addEventListener('input', recalc);
  sAlt.addEventListener('input', recalc);
  sTmp.addEventListener('input', recalc);
  recalc();
}

// 6. 35 kg MK4/MK5 Transition Telemetry Replay Graph (HiDPI HTML5 Canvas)
function initTelemetryReplayChart() {
  const canvas = document.getElementById('transition-telemetry-canvas');
  const slider = document.getElementById('chart-time-slider');
  const playBtn = document.getElementById('btn-chart-play');
  if (!canvas || !slider) return;

  const ctx = canvas.getContext('2d');
  const smooth = (t) => {
    const c = Math.max(0, Math.min(1, t));
    return c * c * (3 - 2 * c);
  };

  // Sample realistic 16.0 s VTOL Hover (-90°) -> Transition (-45°) -> Fixed-Wing Cruise (0°) telemetry
  const sampleAt = (sec) => {
    const uTrans = smooth((sec - 4.5) / 6.5); // transition window 4.5s -> 11.0s
    const tiltDeg = -90 * (1 - uTrans);
    const powerKw = 5.15 * (1 - uTrans) + 1.85 * uTrans + 0.14 * Math.sin(sec * 1.9) * (1 - 0.6 * uTrans);
    const busVolt = 59.4 + 3.4 * uTrans - 0.18 * Math.sin(sec * 1.4);
    const rpm = Math.round(6200 * (1 - 0.42 * uTrans) + 85 * Math.sin(sec * 3.1));
    return { tiltDeg, powerKw, busVolt, rpm };
  };

  let curT = 8.0;
  let playing = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (playBtn) playBtn.textContent = playing ? 'Pause' : 'Play';

  const setTxt = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.textContent = v;
  };

  const draw = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = canvas.clientWidth || 560;
    const cssH = 220;
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const padL = 12, padR = 12, padT = 16, padB = 22;
    const w = cssW - padL - padR;
    const h = cssH - padT - padB;

    ctx.clearRect(0, 0, cssW, cssH);
    ctx.fillStyle = '#04060a';
    ctx.fillRect(0, 0, cssW, cssH);

    // Subtle aerospace horizontal gridlines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1;
    for (let g = 0; g <= 4; g++) {
      const y = padT + (h * g) / 4;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + w, y);
      ctx.stroke();
    }

    // Phase markers (VTOL | TRANSITION | CRUISE)
    ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.font = '600 9px "JetBrains Mono", monospace';
    ctx.fillText('VTOL HOVER', padL + 6, cssH - 7);
    ctx.fillText('VECTOR TRANSITION', padL + w * 0.34, cssH - 7);
    ctx.fillText('FIXED-WING CRUISE', padL + w * 0.72, cssH - 7);

    const plotSeries = (color, fn) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 160; i++) {
        const s = i / 10;
        const x = padL + (s / 16) * w;
        const norm = Math.max(0, Math.min(1, fn(sampleAt(s))));
        const y = padT + h * (1 - norm);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };

    plotSeries('#38bdf8', (d) => (d.tiltDeg + 90) / 90);
    plotSeries('#f59e0b', (d) => (d.powerKw - 1.0) / 5.0);
    plotSeries('#34d399', (d) => (d.busVolt - 58.0) / 6.0);
    plotSeries('#a78bfa', (d) => (d.rpm - 3000) / 3800);

    // Active playhead vertical crosshair
    const px = padL + (curT / 16) * w;
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.75)';
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(px, padT);
    ctx.lineTo(px, padT + h);
    ctx.stroke();
    ctx.setLineDash([]);

    const cur = sampleAt(curT);
    setTxt('chart-time-val', `${curT.toFixed(1)}s`);
    setTxt('ch-tilt', `${Math.round(cur.tiltDeg)}°`);
    setTxt('ch-pwr', `${cur.powerKw.toFixed(1)} kW`);
    setTxt('ch-volt', `${cur.busVolt.toFixed(1)} V`);
    setTxt('ch-rpm', cur.rpm.toLocaleString());
  };

  slider.addEventListener('input', () => {
    curT = Number(slider.value) / 10;
    playing = false;
    if (playBtn) playBtn.textContent = 'Play';
    draw();
  });

  if (playBtn) {
    playBtn.addEventListener('click', () => {
      playing = !playing;
      playBtn.textContent = playing ? 'Pause' : 'Play';
    });
  }

  let lastTs = performance.now();
  const tick = (now) => {
    const dt = Math.min(0.08, (now - lastTs) / 1000);
    lastTs = now;
    if (playing) {
      curT = (curT + dt * 1.25) % 16.0;
      slider.value = String(Math.round(curT * 10));
      draw();
    }
    requestAnimationFrame(tick);
  };

  window.addEventListener('resize', draw);
  draw();
  requestAnimationFrame(tick);
}
