import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

/**
 * JC AEROSPACE — Interactive 3D Jetayu MK5 Flight Profile Lab
 * Photoreal PBR (RTX Cycles OptiX HDRI + AgX Tone Mapping + 2x2 Clearcoat Carbon)
 * Interactive raycast click on PA1 Pods (mode tilt) & 5-Blade Rotors (solid CVPM pitch)
 */

const FLIGHT_MODES = [
  {
    id: 'cruise',
    label: 'Wing-Borne Cruise',
    short: 'CRUISE',
    podTiltDeg: 0,
    bladePitchDeg: 30,
    rpmTarget: 3.4,
    airspeedKmh: 95,
    rotorLiftPct: 8,
    wingLiftPct: 92,
  },
  {
    id: 'transition',
    label: 'Vector Transition',
    short: 'TRANSITION',
    podTiltDeg: 45,
    bladePitchDeg: 22,
    rpmTarget: 5.6,
    airspeedKmh: 52,
    rotorLiftPct: 54,
    wingLiftPct: 46,
  },
  {
    id: 'hover',
    label: 'VTOL Hover',
    short: 'VTOL HOVER',
    podTiltDeg: 90,
    bladePitchDeg: 15,
    rpmTarget: 7.4,
    airspeedKmh: 0,
    rotorLiftPct: 100,
    wingLiftPct: 0,
  },
  {
    id: 'regen',
    label: 'APU / Kinetic Regen',
    short: 'REGEN GLIDE',
    podTiltDeg: 0,
    bladePitchDeg: 38,
    rpmTarget: 1.4,
    airspeedKmh: 78,
    rotorLiftPct: 0,
    wingLiftPct: 100,
  },
];

const PITCH_STEPS = [
  { deg: 15, name: 'Hover 15°' },
  { deg: 22, name: 'Trans 22°' },
  { deg: 30, name: 'Cruise 30°' },
  { deg: 38, name: 'Regen 38°' },
];

const CAMERA_PRESETS = {
  hero: { pos: new THREE.Vector3(-5.4, 2.55, 5.65), target: new THREE.Vector3(0.0, 0.58, 0.02) },
  pod: { pos: new THREE.Vector3(-1.85, 0.84, 2.45), target: new THREE.Vector3(-1.02, 0.56, 1.02) },
  top: { pos: new THREE.Vector3(0.0, 7.9, 0.01), target: new THREE.Vector3(0.0, 0.55, 0.0) },
  side: { pos: new THREE.Vector3(-6.8, 0.92, 0.0), target: new THREE.Vector3(0.0, 0.62, 0.0) },
};

const POD_CAMERA_VIEWS = {
  FL: { pos: new THREE.Vector3(-1.85, 0.84, 2.45), target: new THREE.Vector3(-1.02, 0.56, 1.02) },
  FR: { pos: new THREE.Vector3(1.85, 0.84, 2.45), target: new THREE.Vector3(1.02, 0.56, 1.02) },
  RL: { pos: new THREE.Vector3(-2.35, 1.02, 0.72), target: new THREE.Vector3(-1.38, 0.68, -0.92) },
  RR: { pos: new THREE.Vector3(2.35, 1.02, 0.72), target: new THREE.Vector3(1.38, 0.68, -0.92) },
};

class JetayuFlightLab {
  constructor(container) {
    this.container = container;
    this.initialized = false;
    this.inView = true;

    // Rig node references
    this.podPivots = {};
    this.rotors = {};
    this.blades = [];
    this.emissiveRedMats = [];
    this.pickables = [];

    // Simulation state
    this.modeIdx = 0; // starts in Cruise 0°
    this.targetPodTilt = 0;
    this.currentPodTilt = 0;
    this.targetBladePitch = 30;
    this.currentBladePitch = 30;
    this.targetRpm = 3.4;
    this.currentRpm = 3.4;
    this.spinPaused = false;
    this.inspectSlowTimer = 0;

    // Camera transition state
    this.camLerp = null;
    this.toastTimer = null;

    this.bindUI();
    this.setupLazyInit();
  }

  setupLazyInit() {
    const startNow = () => {
      if (!this.initialized) {
        this.initialized = true;
        this.initThree();
      }
    };

    if ('IntersectionObserver' in window) {
      const loadObs = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            this.inView = e.isIntersecting;
            if (e.isIntersecting && !this.initialized) {
              startNow();
            }
          }
        },
        { rootMargin: '400px 0px' }
      );
      loadObs.observe(this.container);
    } else {
      startNow();
    }

    // Also allow immediate start if user clicks Launch 3D Lab CTA
    document.querySelectorAll('[data-launch-3d]').forEach((el) => {
      el.addEventListener('click', startNow);
    });
  }

  initThree() {
    const wrap = this.container;
    const width = wrap.clientWidth || 800;
    const height = wrap.clientHeight || 580;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x05070b);
    this.scene.fog = new THREE.FogExp2(0x05070b, 0.036);

    this.camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);
    this.camera.position.copy(CAMERA_PRESETS.hero.pos);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.AgXToneMapping ?? THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    wrap.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.target.copy(CAMERA_PRESETS.hero.target);
    this.controls.minDistance = 1.35;
    this.controls.maxDistance = 11.5;
    this.controls.maxPolarAngle = Math.PI * 0.51; // stay above hangar floor
    this.controls.addEventListener('start', () => {
      // User grabbed controls — immediately cancel automated camera glide
      this.camLerp = null;
    });

    this.buildHangarStage();
    this.loadHDRIAndModel();
    this.bindRaycasting();

    window.addEventListener('resize', () => this.onResize());
    if ('ResizeObserver' in window) {
      new ResizeObserver(() => this.onResize()).observe(wrap);
    }

    this.clock = new THREE.Clock();
    this.animate();
  }

  buildHangarStage() {
    // 1. Seamless radial-faded dark epoxy hangar floor (Three.js alphaMap reads RGB luminance!)
    const alphaCanvas = document.createElement('canvas');
    alphaCanvas.width = 512;
    alphaCanvas.height = 512;
    const actx = alphaCanvas.getContext('2d');
    actx.fillStyle = '#000000';
    actx.fillRect(0, 0, 512, 512);
    const grad = actx.createRadialGradient(256, 256, 16, 256, 256, 245);
    grad.addColorStop(0.0, '#ffffff');
    grad.addColorStop(0.35, '#a0a0a0');
    grad.addColorStop(0.62, '#2a2a2a');
    grad.addColorStop(0.88, '#050505');
    grad.addColorStop(1.0, '#000000');
    actx.fillStyle = grad;
    actx.fillRect(0, 0, 512, 512);
    const floorAlphaTex = new THREE.CanvasTexture(alphaCanvas);

    const floorGeo = new THREE.CircleGeometry(14, 72);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0b1019,
      roughness: 0.45,
      metalness: 0.14,
      alphaMap: floorAlphaTex,
      transparent: true,
      depthWrite: false,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.0;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // 2. Precision CAD turntable calibration rings on hangar deck (restrained engineering look)
    const addRing = (radius, opacity) => {
      const pts = [];
      const segs = 128;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * radius, 0.004, Math.sin(a) * radius));
      }
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity,
      });
      this.scene.add(new THREE.Line(geo, mat));
    };
    addRing(2.85, 0.18);
    addRing(3.45, 0.08);

    // Crosshair datum ticks along X and Z
    const axisPts = [
      new THREE.Vector3(-3.7, 0.004, 0), new THREE.Vector3(-2.6, 0.004, 0),
      new THREE.Vector3(2.6, 0.004, 0), new THREE.Vector3(3.7, 0.004, 0),
      new THREE.Vector3(0, 0.004, -3.7), new THREE.Vector3(0, 0.004, -2.6),
      new THREE.Vector3(0, 0.004, 2.6), new THREE.Vector3(0, 0.004, 3.7),
    ];
    const axisGeo = new THREE.BufferGeometry().setFromPoints(axisPts);
    const axisMat = new THREE.LineBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.22,
    });
    this.scene.add(new THREE.LineSegments(axisGeo, axisMat));

    // 3. Studio Hangar Lights complementing the RTX 4060 HDRI
    const keyLight = new THREE.DirectionalLight(0xf6f9ff, 2.4);
    keyLight.position.set(-4.8, 6.2, 4.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 18;
    const d = 4.2;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.radius = 4;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xaad6ff, 1.5);
    rimLight.position.set(5.2, 3.6, -5.0);
    this.scene.add(rimLight);

    const fillLow = new THREE.DirectionalLight(0xdbeafe, 0.65);
    fillLow.position.set(2.8, 0.9, 4.2);
    this.scene.add(fillLow);

    const hemi = new THREE.HemisphereLight(0xcbd5e1, 0x0f172a, 0.45);
    this.scene.add(hemi);
  }

  loadHDRIAndModel() {
    const loaderEl = document.getElementById('viewer-loader');
    const barFill = document.getElementById('loader-bar-fill');
    const loaderTxt = document.getElementById('loader-text');

    const setProgress = (pct, msg) => {
      if (barFill) barFill.style.width = `${Math.min(100, Math.round(pct))}%`;
      if (loaderTxt && msg) loaderTxt.textContent = msg;
    };

    // Load custom RTX 4060 Cycles OptiX Hangar HDRI
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();

    const mediaUrl = (p) => (window.JC_CONFIG ? window.JC_CONFIG.media(p) : p);

    const rgbeLoader = new RGBELoader();
    rgbeLoader.load(
      mediaUrl('assets/env/hangar-studio.hdr'),
      (hdrTex) => {
        const envRT = pmrem.fromEquirectangular(hdrTex);
        this.scene.environment = envRT.texture;
        this.scene.environmentIntensity = 1.25;
        hdrTex.dispose();
        pmrem.dispose();
      },
      undefined,
      (err) => {
        console.warn('[Jetayu3D] HDRI fallback:', err);
      }
    );

    // Load Draco-compressed Jetayu MK5 rigged GLB
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/');

    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(draco);

    setProgress(15, 'Loading RTX Carbon-Fiber Model...');

    gltfLoader.load(
      mediaUrl('assets/models/jetayu-mk5.glb?v=7'),
      (gltf) => {
        const model = gltf.scene;
        const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

        model.traverse((obj) => {
          // Capture key animation rigs by exact Blender node name
          for (const pod of ['FL', 'FR', 'RL', 'RR']) {
            if (obj.name === `PA1_Pod_${pod}_Pivot`) {
              this.podPivots[pod] = obj;
            }
            if (obj.name === `PA1_Pod_${pod}_PA1_5Blade_Rotor`) {
              this.rotors[pod] = obj;
            }
          }
          if (/^PA1_(FL|FR|RL|RR)_Blade_\d$/.test(obj.name)) {
            this.blades.push(obj);
          }

          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;

            // Enhance anisotropic filtering on 2x2 twill carbon fiber maps
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const m of mats) {
              if (!m) continue;
              for (const key of ['map', 'roughnessMap', 'metalnessMap', 'normalMap']) {
                if (m[key]) {
                  m[key].anisotropy = maxAniso;
                  m[key].needsUpdate = true;
                }
              }
              if (m.name === 'Mat_Emissive_Red') {
                this.emissiveRedMats.push(m);
              }
              if (m.name && m.name.includes('CF_2x2Twill')) {
                m.envMapIntensity = 1.35;
              }
            }

            // Classify clickable parts (Propellers vs PA1 Pods)
            const bladeMatch = obj.name.match(/^PA1_(FL|FR|RL|RR)_Blade_/);
            const spinnerMatch = obj.name.match(/^PA1_Pod_(FL|FR|RL|RR)_PA1_(Spinner|Hub_7075)/);
            const podMatch = obj.name.match(/^PA1_Pod_(FL|FR|RL|RR)_/);

            if (bladeMatch || spinnerMatch) {
              const podId = (bladeMatch || spinnerMatch)[1];
              obj.userData.interactType = 'propeller';
              obj.userData.podId = podId;
              this.pickables.push(obj);
            } else if (podMatch) {
              obj.userData.interactType = 'pod';
              obj.userData.podId = podMatch[1];
              this.pickables.push(obj);
            }
          }
        });

        this.scene.add(model);
        this.applyMode(0, false); // Start in crisp Cruise 0° pose
        setProgress(100, 'Hangar Ready');

        setTimeout(() => {
          if (loaderEl) loaderEl.classList.add('hidden');
        }, 220);
      },
      (xhr) => {
        if (xhr.total > 0) {
          const pct = 15 + (xhr.loaded / xhr.total) * 80;
          setProgress(pct, `Streaming 3D Rig (${Math.round(pct)}%)`);
        }
      },
      (err) => {
        console.error('[Jetayu3D] Model load error:', err);
        if (loaderTxt) loaderTxt.textContent = 'WebGL model failed to load. Check console.';
      }
    );
  }

  bindRaycasting() {
    const dom = this.renderer.domElement;
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const getHit = (evt) => {
      const rect = dom.getBoundingClientRect();
      pointer.x = ((evt.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((evt.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, this.camera);
      const hits = raycaster.intersectObjects(this.pickables, false);
      return hits.length > 0 ? hits[0].object : null;
    };

    dom.addEventListener('pointerdown', (e) => {
      downX = e.clientX;
      downY = e.clientY;
    });

    dom.addEventListener('pointermove', (e) => {
      if (this.pickables.length === 0) return;
      const hit = getHit(e);
      this.container.classList.toggle('pointer-hover', Boolean(hit));
    });

    dom.addEventListener('pointerup', (e) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 6) return; // Was an orbit drag, not a click

      const hit = getHit(e);
      if (!hit) return;

      const { interactType, podId } = hit.userData;
      if (interactType === 'propeller') {
        this.cycleBladePitch(podId);
      } else if (interactType === 'pod') {
        this.cycleFlightMode(podId);
      }
    });
  }

  cycleFlightMode(clickedPod) {
    const nextIdx = (this.modeIdx + 1) % FLIGHT_MODES.length;
    this.applyMode(nextIdx, true, clickedPod);
  }

  cycleBladePitch(clickedPod) {
    // Find next blade pitch step
    let nextStep = PITCH_STEPS[0];
    for (let i = 0; i < PITCH_STEPS.length; i++) {
      if (this.targetBladePitch < PITCH_STEPS[i].deg - 1) {
        nextStep = PITCH_STEPS[i];
        break;
      }
    }
    this.setBladePitch(nextStep.deg);
    // Temporarily slow rotor spin so user can clearly watch the 5 solid carbon blades twist!
    this.inspectSlowTimer = 2.6;

    // Smoothly frame the clicked pod if we're zoomed far away
    if (clickedPod && POD_CAMERA_VIEWS[clickedPod]) {
      const dist = this.camera.position.distanceTo(POD_CAMERA_VIEWS[clickedPod].target);
      if (dist > 3.2) {
        this.focusCamera(POD_CAMERA_VIEWS[clickedPod]);
      }
    }
    this.showToast(`PÃ1 ROTOR [${clickedPod || 'ALL'}] → SOLID CVPM PITCH ${nextStep.deg}°`);
  }

  applyMode(idx, announce = true, clickedPod = null) {
    this.modeIdx = idx;
    const mode = FLIGHT_MODES[idx];
    this.targetPodTilt = mode.podTiltDeg;
    this.targetBladePitch = mode.bladePitchDeg;
    this.targetRpm = mode.rpmTarget;

    // Sync mode buttons
    document.querySelectorAll('[data-flight-mode]').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.flightMode) === idx);
    });

    // Sync sliders & telemetry readouts
    const tiltSlider = document.getElementById('pod-tilt-slider');
    if (tiltSlider) tiltSlider.value = String(mode.podTiltDeg);

    const pitchSlider = document.getElementById('blade-pitch-slider');
    if (pitchSlider) pitchSlider.value = String(mode.bladePitchDeg);

    this.updatePitchChips(mode.bladePitchDeg);
    this.updateTelemetryUI(mode.podTiltDeg, mode.bladePitchDeg);

    if (announce) {
      const src = clickedPod ? `PÃ1 POD [${clickedPod}]` : 'FLIGHT MODE';
      this.showToast(`${src} → ${mode.short} (${mode.podTiltDeg === 0 ? '0°' : '-' + mode.podTiltDeg + '°'} TILT)`);
    }
  }

  setPodTiltManual(deg) {
    this.targetPodTilt = deg;
    // Continuous interpolation of aerodynamic blade pitch & rotor speed along 0°..90°
    const t = deg / 90; // 0 = cruise, 1 = hover
    const autoPitch = Math.round(30 - t * 15);
    this.targetBladePitch = autoPitch;
    this.targetRpm = 3.4 + t * 4.0;

    const pitchSlider = document.getElementById('blade-pitch-slider');
    if (pitchSlider) pitchSlider.value = String(autoPitch);

    // Highlight nearest preset button
    let nearest = 0;
    if (deg >= 68) nearest = 2;
    else if (deg >= 22) nearest = 1;
    else nearest = 0;
    this.modeIdx = nearest;
    document.querySelectorAll('[data-flight-mode]').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.flightMode) === nearest);
    });

    this.updatePitchChips(autoPitch);
    this.updateTelemetryUI(deg, autoPitch);
  }

  setBladePitch(deg) {
    this.targetBladePitch = deg;
    const pitchSlider = document.getElementById('blade-pitch-slider');
    if (pitchSlider) pitchSlider.value = String(deg);
    this.updatePitchChips(deg);
    this.updateTelemetryUI(this.targetPodTilt, deg);
  }

  updatePitchChips(deg) {
    document.querySelectorAll('[data-pitch-deg]').forEach((chip) => {
      const d = Number(chip.dataset.pitchDeg);
      chip.classList.toggle('active', Math.abs(d - deg) <= 2);
    });
  }

  updateTelemetryUI(tiltDeg, pitchDeg) {
    const t = tiltDeg / 90; // 0 cruise -> 1 hover
    const isRegen = this.modeIdx === 3 && tiltDeg === 0 && pitchDeg >= 36;
    const airspeed = isRegen ? 78 : Math.round(95 * (1 - t));
    const rotorPct = isRegen ? 0 : Math.round(8 + t * 92);
    const wingPct = 100 - rotorPct;

    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setTxt('val-pod-tilt', `${tiltDeg === 0 ? '0.0' : '-' + Number(tiltDeg).toFixed(1)}°`);
    setTxt('val-blade-pitch', `${Number(pitchDeg).toFixed(1)}°`);
    setTxt('telem-tilt', `${tiltDeg === 0 ? '0' : '-' + Math.round(tiltDeg)}°`);
    setTxt('telem-pitch', `${Math.round(pitchDeg)}°`);
    setTxt('telem-airspeed', `${airspeed} km/h`);
    setTxt('telem-regime', isRegen ? 'REGEN' : t > 0.72 ? 'VTOL HOVER' : t > 0.2 ? 'TRANSITION' : 'CRUISE');

    const rBar = document.getElementById('lift-rotor-bar');
    const wBar = document.getElementById('lift-wing-bar');
    if (rBar) rBar.style.width = `${rotorPct}%`;
    if (wBar) wBar.style.width = `${wingPct}%`;
    setTxt('lift-rotor-pct', `Pã1 Duct Lift: ${rotorPct}%`);
    setTxt('lift-wing-pct', `Main Wing Lift: ${wingPct}%`);
  }

  focusCamera(preset) {
    if (!this.camera || !this.controls) return;
    this.camLerp = {
      startPos: this.camera.position.clone(),
      endPos: preset.pos.clone(),
      startTarget: this.controls.target.clone(),
      endTarget: preset.target.clone(),
      t: 0,
    };
  }

  showToast(message) {
    const el = document.getElementById('part-toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('visible');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.remove('visible'), 2600);
  }

  bindUI() {
    // Flight mode buttons
    document.querySelectorAll('[data-flight-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.applyMode(Number(btn.dataset.flightMode), true);
      });
    });

    // Continuous pod tilt scrub slider (0°..90°)
    const tiltSlider = document.getElementById('pod-tilt-slider');
    if (tiltSlider) {
      tiltSlider.addEventListener('input', (e) => {
        this.setPodTiltManual(Number(e.target.value));
      });
    }

    // Blade collective pitch slider (15°..38°)
    const pitchSlider = document.getElementById('blade-pitch-slider');
    if (pitchSlider) {
      pitchSlider.addEventListener('input', (e) => {
        this.setBladePitch(Number(e.target.value));
        this.inspectSlowTimer = 1.8;
      });
    }

    // Blade pitch quick chips
    document.querySelectorAll('[data-pitch-deg]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const deg = Number(chip.dataset.pitchDeg);
        this.setBladePitch(deg);
        this.inspectSlowTimer = 2.4;
        this.showToast(`CVPM COLLECTIVE PITCH → ${deg}°`);
      });
    });

    // Camera preset buttons
    document.querySelectorAll('[data-cam-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.camPreset;
        if (CAMERA_PRESETS[key]) {
          this.focusCamera(CAMERA_PRESETS[key]);
          document.querySelectorAll('[data-cam-preset]').forEach((b) =>
            b.classList.toggle('active', b === btn)
          );
        }
      });
    });

    // Rotor Spin / Freeze Inspection toggle
    const spinBtn = document.getElementById('btn-toggle-spin');
    if (spinBtn) {
      spinBtn.addEventListener('click', () => {
        this.spinPaused = !this.spinPaused;
        spinBtn.textContent = this.spinPaused ? 'Resume Rotors' : 'Freeze Rotors';
        spinBtn.classList.toggle('active', this.spinPaused);
        this.showToast(this.spinPaused ? 'ROTORS FROZEN FOR BLADE INSPECTION' : 'ROTORS ACTIVE');
      });
    }
  }

  onResize() {
    if (!this.renderer || !this.camera) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w === 0 || h === 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    if (!this.inView) return;

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    // 1. Smoothly actuate all 4 PA1 Pod Pivots (-0° to -90° around X)
    const damp = 1 - Math.exp(-5.5 * dt);
    this.currentPodTilt += (this.targetPodTilt - this.currentPodTilt) * damp;
    const podRad = -THREE.MathUtils.degToRad(this.currentPodTilt);
    for (const pod of ['FL', 'FR', 'RL', 'RR']) {
      if (this.podPivots[pod]) {
        this.podPivots[pod].rotation.x = podRad;
      }
    }

    // 2. Smoothly twist all 20 solid CVPM blades around local X
    //    Verified Blender mapping: 15° effective -> -3.2° local X, 30° effective -> -18.2° local X
    this.currentBladePitch += (this.targetBladePitch - this.currentBladePitch) * damp;
    const bladeLocalX = THREE.MathUtils.degToRad(-(this.currentBladePitch - 11.8));
    for (let i = 0; i < this.blades.length; i++) {
      this.blades[i].rotation.x = bladeLocalX;
    }

    // 3. Spin counter-rotating 5-blade rotors around local Y (slow-mo briefly during pitch inspect)
    if (this.inspectSlowTimer > 0) {
      this.inspectSlowTimer = Math.max(0, this.inspectSlowTimer - dt);
    }
    const desiredSpeed = this.spinPaused
      ? 0
      : this.inspectSlowTimer > 0
      ? 0.55
      : this.targetRpm;
    this.currentRpm += (desiredSpeed - this.currentRpm) * (1 - Math.exp(-4.0 * dt));

    const spinDelta = this.currentRpm * dt * 2.2;
    if (this.rotors.FL) this.rotors.FL.rotation.y += spinDelta;
    if (this.rotors.RR) this.rotors.RR.rotation.y += spinDelta;
    if (this.rotors.FR) this.rotors.FR.rotation.y -= spinDelta;
    if (this.rotors.RL) this.rotors.RL.rotation.y -= spinDelta;

    // 4. Subtle realistic aviation ruby strobe beacon on wingtips & V-tail
    const pulse = 1.6 + Math.pow(Math.max(0, Math.sin(elapsed * 2.8)), 8) * 3.8;
    for (let i = 0; i < this.emissiveRedMats.length; i++) {
      this.emissiveRedMats[i].emissiveIntensity = pulse;
    }

    // 5. Smooth camera preset glide
    if (this.camLerp) {
      this.camLerp.t = Math.min(1, this.camLerp.t + dt * 1.9);
      const ease = 1 - Math.pow(1 - this.camLerp.t, 3);
      this.camera.position.lerpVectors(this.camLerp.startPos, this.camLerp.endPos, ease);
      this.controls.target.lerpVectors(this.camLerp.startTarget, this.camLerp.endTarget, ease);
      if (this.camLerp.t >= 1) this.camLerp = null;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const wrap = document.getElementById('jetayu-canvas-wrap');
  if (wrap) {
    window.jetayuLab = new JetayuFlightLab(wrap);
  }
});
