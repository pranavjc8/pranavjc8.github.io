import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

/**
 * JC AEROSPACE — Interactive 3D Jetayu MK5 Flight Profile Lab & 3D Flight Simulator
 * Features:
 *   - Photoreal PBR (RTX Cycles OptiX HDRI + AgX Tone Mapping + 2x2 Clearcoat Carbon)
 *   - One-click Hangar <-> 3D Flight Simulator toggle with live aerodynamic airflow streamlines,
 *     dynamic 4x Pã1 thrust vector cones, scrolling flight reference grid, and active airframe attitude
 *   - Coupled ISA atmospheric density (0 ft -> 18,000 ft) & momentum-theory power/lift-drag telemetry
 */

const FLIGHT_MODES = [
  { id: 'cruise',     label: 'Wing-Borne Cruise',   short: 'CRUISE',      podTiltDeg: 0,  bladePitchDeg: 26, rpmTarget: 2.75 },
  { id: 'transition', label: 'Vector Transition',   short: 'TRANSITION',  podTiltDeg: 45, bladePitchDeg: 12, rpmTarget: 4.10 },
  { id: 'hover',      label: 'VTOL Hover',          short: 'VTOL HOVER',  podTiltDeg: 90, bladePitchDeg: 0,  rpmTarget: 4.73 },
  { id: 'regen',      label: 'APU / Kinetic Regen', short: 'REGEN GLIDE', podTiltDeg: 0,  bladePitchDeg: -5, rpmTarget: 1.35 },
];

const PITCH_STEPS = [
  { deg: -5, name: 'Regen -5°' },
  { deg: 0,  name: 'Hover 0°' },
  { deg: 12, name: 'Trans +12°' },
  { deg: 26, name: 'Cruise +26°' },
];

const CAMERA_PRESETS = {
  hero: { pos: new THREE.Vector3(-5.4, 2.55, 5.65), target: new THREE.Vector3(0.0, 0.58, 0.02) },
  pod:  { pos: new THREE.Vector3(-1.85, 0.84, 2.45), target: new THREE.Vector3(-1.02, 0.56, 1.02) },
  top:  { pos: new THREE.Vector3(0.0, 7.9, 0.01), target: new THREE.Vector3(0.0, 0.55, 0.0) },
  side: { pos: new THREE.Vector3(-6.8, 0.92, 0.0), target: new THREE.Vector3(0.0, 0.62, 0.0) },
  sim:  { pos: new THREE.Vector3(-5.8, 2.85, 6.2), target: new THREE.Vector3(0.0, 1.15, 0.0) },
};

const POD_CAMERA_VIEWS = {
  FL: { pos: new THREE.Vector3(-1.85, 0.84, 2.45), target: new THREE.Vector3(-1.02, 0.56, 1.02) },
  FR: { pos: new THREE.Vector3(1.85, 0.84, 2.45),  target: new THREE.Vector3(1.02, 0.56, 1.02) },
  RL: { pos: new THREE.Vector3(-2.35, 1.02, 0.72), target: new THREE.Vector3(-1.38, 0.68, -0.92) },
  RR: { pos: new THREE.Vector3(2.35, 1.02, 0.72),  target: new THREE.Vector3(1.38, 0.68, -0.92) },
};

// Coupled ISA Atmosphere + Pã1 V5.11 OpenFOAM CFD Physics (35 kg MK5, 4× Pã1 Coanda-ON Pods)
// Reference CFD datum (Bengaluru, ρ_ref = 1.090 kg/m³):
//   - Hover H1 (86 N/pod × 4 = 344 N): 2,406.5 W/pod (3.644 g/W incl. 512.6 W blower) -> 9.63 kW quad @ 4,728 rpm, 0° pitch
//   - Cruise CR (32 m/s = 115 km/h, +26° pitch, 2,750 rpm): ~2.2 kW quad wing-borne cruise (L/D ≈ 10.5, η ≈ 0.72)
function computeAeroPhysics(tiltDeg, pitchDeg, altFt, modeIdx) {
  const hMeters = altFt * 0.3048;
  const rho0 = 1.225;
  const rhoRefCfd = 1.090;
  const rho = rho0 * Math.pow(Math.max(0.1, 1 - 2.25577e-5 * hMeters), 4.25588);
  const sigma = rho / rho0;

  const t = tiltDeg / 90; // 0 = cruise, 1 = vertical hover
  const isRegen = modeIdx === 3 && tiltDeg === 0 && pitchDeg <= -3;

  // Equivalent airspeed (EAS) drops smoothly as pods vector to hover; TAS increases with 1/sqrt(sigma)
  const easKmh = isRegen ? 82 : 115 * Math.pow(1 - t, 0.85);
  const tasKmh = easKmh / Math.sqrt(sigma);

  // Wing lift fraction scales with dynamic pressure q = 0.5 * rho * V^2 (vanishes at hover)
  const qNorm = Math.min(1, Math.pow(easKmh / 115, 2));
  const wingLiftPct = isRegen ? 100 : Math.round(92 * qNorm * (1 - 0.88 * t));
  const rotorLiftPct = Math.max(0, 100 - wingLiftPct);

  // V5.11 Coanda-ON 4-pod hover power (9.63 kW @ ρ=1.090 kg/m³) scales with sqrt(ρ_ref / ρ)
  const hoverPowerKw = 9.63 * Math.sqrt(rhoRefCfd / rho);
  const cruisePowerKw = 2.20 / Math.pow(sigma, 0.25);
  let estPowerKw = cruisePowerKw * (1 - t) + hoverPowerKw * Math.pow(t, 1.15);
  if (isRegen) estPowerKw = -0.4; // windmilling kinetic regen recovery in -5° glide

  // Visual rotor speed factor proportional to V5.11 RPM (2,750 cruise -> 4,728 hover), scaled by 1/sqrt(sigma)
  const baseRpm = isRegen ? 1.35 : 2.75 + t * 2.0;
  const rpmFactor = baseRpm * (0.85 + 0.15 / Math.sqrt(sigma));

  const regime = isRegen ? 'REGEN' : t > 0.72 ? 'VTOL HOVER' : t > 0.2 ? 'TRANSITION' : 'CRUISE';

  return {
    rho,
    sigma,
    tasKmh: Math.round(tasKmh),
    wingLiftPct,
    rotorLiftPct,
    estPowerKw,
    rpmFactor,
    regime,
    isRegen,
  };
}

class JetayuFlightLab {
  constructor(container) {
    this.container = container;
    this.initialized = false;
    this.inView = true;

    // Rig & simulator references
    this.aircraftGroup = new THREE.Group();
    this.podPivots = {};
    this.rotors = {};
    this.blades = [];
    this.emissiveRedMats = [];
    this.pickables = [];

    // 3D Flight Simulator visuals
    this.simMode = false;
    this.simBlend = 0;
    this.thrustVectors = {};
    this.airflowGroup = null;
    this.airflowPts = null;
    this.airflowData = [];
    this.simGrid = null;

    // Physics state
    this.modeIdx = 0;
    this.targetPodTilt = 0;
    this.currentPodTilt = 0;
    this.targetBladePitch = 26;
    this.currentBladePitch = 26;
    this.altitudeFt = 0;
    this.targetRpm = 2.75;
    this.currentRpm = 2.75;
    this.spinPaused = false;
    this.inspectSlowTimer = 0;
    this.lastPhysics = computeAeroPhysics(0, 26, 0, 0);

    this.camLerp = null;
    this.toastTimer = null;

    this.bindUI();
    this.setupInit();
  }

  setupInit() {
    // Immediate initialization so the viewer loads fast without stalling on a placeholder
    this.initialized = true;
    this.initThree();

    if ('IntersectionObserver' in window) {
      const loadObs = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            this.inView = e.isIntersecting;
          }
        },
        { rootMargin: '350px 0px' }
      );
      loadObs.observe(this.container);
    }
  }

  initThree() {
    const wrap = this.container;
    const width = wrap.clientWidth || 800;
    const height = wrap.clientHeight || 580;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x05070b);
    this.scene.fog = new THREE.FogExp2(0x05070b, 0.036);
    this.scene.add(this.aircraftGroup);

    this.camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 80);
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
    this.controls.maxDistance = 12.5;
    this.controls.maxPolarAngle = Math.PI * 0.51;
    this.controls.addEventListener('start', () => {
      this.camLerp = null;
    });

    // Mobile/touch scroll-safe guard: allow 1-finger page scrolling until user enables 3D Orbit
    const isTouchUI = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
    if (isTouchUI) {
      this.setMobileOrbitEnabled(false);
    }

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

    const addRing = (radius, opacity) => {
      const pts = [];
      const segs = 128;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * radius, 0.004, Math.sin(a) * radius));
      }
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity });
      this.scene.add(new THREE.Line(geo, mat));
    };
    addRing(2.85, 0.18);
    addRing(3.45, 0.08);

    const axisPts = [
      new THREE.Vector3(-3.7, 0.004, 0), new THREE.Vector3(-2.6, 0.004, 0),
      new THREE.Vector3(2.6, 0.004, 0),  new THREE.Vector3(3.7, 0.004, 0),
      new THREE.Vector3(0, 0.004, -3.7), new THREE.Vector3(0, 0.004, -2.6),
      new THREE.Vector3(0, 0.004, 2.6),  new THREE.Vector3(0, 0.004, 3.7),
    ];
    const axisGeo = new THREE.BufferGeometry().setFromPoints(axisPts);
    const axisMat = new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.22 });
    this.scene.add(new THREE.LineSegments(axisGeo, axisMat));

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

  buildSimulatorVisuals() {
    // 1. Scrolling flight-simulator horizon ground grid (visible in 3D Simulator Mode)
    this.simGrid = new THREE.GridHelper(40, 40, 0x38bdf8, 0x1e293b);
    this.simGrid.position.y = 0.01;
    this.simGrid.material.transparent = true;
    this.simGrid.material.opacity = 0.0;
    this.simGrid.visible = false;
    this.scene.add(this.simGrid);

    // 2. Real-Time 3D Aerodynamic Airflow Streamline Particles (280 GPU Points)
    this.airflowGroup = new THREE.Group();
    this.airflowGroup.visible = false;
    this.aircraftGroup.add(this.airflowGroup);

    const count = 280;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const cCyan = new THREE.Color(0x38bdf8);
    const cIce = new THREE.Color(0xe0f2fe);

    // 4 pod centers in Three.js space (Y-up, nose toward +Z or -Z depending on GLB export)
    const podOffsets = [
      [-1.02, 0.56,  0.96],
      [ 1.02, 0.56,  0.96],
      [-1.36, 0.66, -0.92],
      [ 1.36, 0.66, -0.92],
    ];

    for (let i = 0; i < count; i++) {
      const isPodStream = i < 160;
      const podIdx = i % 4;
      const pOff = podOffsets[podIdx];
      const angle = Math.random() * Math.PI * 2;
      const rad = Math.random() * 0.24;

      const meta = {
        isPodStream,
        podIdx,
        baseX: isPodStream ? pOff[0] + Math.cos(angle) * rad : (Math.random() - 0.5) * 4.6,
        baseY: isPodStream ? pOff[1] + 0.18 : 0.42 + Math.random() * 0.65,
        baseZ: isPodStream ? pOff[2] + Math.sin(angle) * rad : 2.4 + Math.random() * 1.4,
        phase: Math.random(),
        speed: 0.75 + Math.random() * 0.55,
      };
      this.airflowData.push(meta);

      positions[i * 3]     = meta.baseX;
      positions[i * 3 + 1] = meta.baseY;
      positions[i * 3 + 2] = meta.baseZ;

      const col = isPodStream ? cCyan : cIce;
      colors[i * 3]     = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    const ptGeo = new THREE.BufferGeometry();
    ptGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    ptGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const ptMat = new THREE.PointsMaterial({
      size: 0.055,
      vertexColors: true,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.airflowPts = new THREE.Points(ptGeo, ptMat);
    this.airflowGroup.add(this.airflowPts);
  }

  attachThrustVectors() {
    // Attach glowing 3D thrust-vector arrows directly to each PA1_Pod_*_Pivot so they rotate seamlessly!
    const shaftGeo = new THREE.CylinderGeometry(0.022, 0.052, 0.85, 16, 1, true);
    shaftGeo.translate(0, -0.45, 0);
    const tipGeo = new THREE.ConeGeometry(0.085, 0.22, 16);
    tipGeo.rotateX(Math.PI);
    tipGeo.translate(0, -0.96, 0);

    for (const pod of ['FL', 'FR', 'RL', 'RR']) {
      const piv = this.podPivots[pod];
      if (!piv) continue;
      const vecGroup = new THREE.Group();
      vecGroup.name = `Sim_ThrustVec_${pod}`;
      // Align local -Y arrow along the pod exhaust axis (local +Z in Cruise, -Y when tilted -90°!)
      vecGroup.rotation.x = Math.PI / 2;
      vecGroup.visible = false;

      const mat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const shaft = new THREE.Mesh(shaftGeo, mat);
      const tip = new THREE.Mesh(tipGeo, mat);
      vecGroup.add(shaft, tip);
      piv.add(vecGroup);
      this.thrustVectors[pod] = { group: vecGroup, mat };
    }
  }

  toggleSimulatorMode(forceState) {
    this.simMode = typeof forceState === 'boolean' ? forceState : !this.simMode;
    const btn = document.getElementById('btn-sim-mode');
    if (btn) {
      btn.classList.toggle('active', this.simMode);
      btn.setAttribute('aria-pressed', String(this.simMode));
      btn.innerHTML = this.simMode
        ? '<span class="sim-dot live" aria-hidden="true"></span>Exit Simulator'
        : '<span class="sim-dot" aria-hidden="true"></span>3D Flight Simulator';
    }
    if (this.airflowGroup) this.airflowGroup.visible = this.simMode;
    if (this.simGrid) this.simGrid.visible = this.simMode;
    for (const pod of ['FL', 'FR', 'RL', 'RR']) {
      if (this.thrustVectors[pod]) this.thrustVectors[pod].group.visible = this.simMode;
    }

    this.focusCamera(this.simMode ? CAMERA_PRESETS.sim : CAMERA_PRESETS.hero);
    this.showToast(
      this.simMode
        ? '3D FLIGHT SIMULATOR ACTIVE — LIVE AIRFLOW & ISA PHYSICS'
        : 'HANGAR STUDIO MODE'
    );
  }

  loadHDRIAndModel() {
    const loaderEl = document.getElementById('viewer-loader');
    const barFill = document.getElementById('loader-bar-fill');
    const loaderTxt = document.getElementById('loader-text');

    const setProgress = (pct, msg) => {
      if (barFill) barFill.style.width = `${Math.min(100, Math.round(pct))}%`;
      if (loaderTxt && msg) loaderTxt.textContent = msg;
    };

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
      (err) => console.warn('[Jetayu3D] HDRI fallback:', err)
    );

    const draco = new DRACOLoader();
    draco.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/');
    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(draco);

    setProgress(15, 'Loading Draco 3D Model...');

    gltfLoader.load(
      mediaUrl('assets/models/jetayu-mk5.glb?v=7'),
      (gltf) => {
        const model = gltf.scene;
        const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

        model.traverse((obj) => {
          for (const pod of ['FL', 'FR', 'RL', 'RR']) {
            if (obj.name === `PA1_Pod_${pod}_Pivot`) this.podPivots[pod] = obj;
            if (obj.name === `PA1_Pod_${pod}_PA1_5Blade_Rotor`) this.rotors[pod] = obj;
          }
          if (/^PA1_(FL|FR|RL|RR)_Blade_\d$/.test(obj.name)) {
            this.blades.push(obj);
          }

          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const m of mats) {
              if (!m) continue;
              for (const key of ['map', 'roughnessMap', 'metalnessMap', 'normalMap']) {
                if (m[key]) {
                  m[key].anisotropy = maxAniso;
                  m[key].needsUpdate = true;
                }
              }
              if (m.name === 'Mat_Emissive_Red') this.emissiveRedMats.push(m);
              if (m.name && m.name.includes('CF_2x2Twill')) m.envMapIntensity = 1.35;
            }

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

        this.aircraftGroup.add(model);
        this.applyMode(0, false);
        setProgress(100, 'Hangar Ready');

        setTimeout(() => {
          if (loaderEl) loaderEl.classList.add('hidden');
        }, 160);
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

    dom.addEventListener('pointerdown', (e) => { downX = e.clientX; downY = e.clientY; });
    dom.addEventListener('pointermove', (e) => {
      if (this.pickables.length === 0) return;
      this.container.classList.toggle('pointer-hover', Boolean(getHit(e)));
    });
    dom.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const hit = getHit(e);
      if (!hit) return;
      const { interactType, podId } = hit.userData;
      if (interactType === 'propeller') this.cycleBladePitch(podId);
      else if (interactType === 'pod') this.cycleFlightMode(podId);
    });
  }

  cycleFlightMode(clickedPod) {
    this.applyMode((this.modeIdx + 1) % FLIGHT_MODES.length, true, clickedPod);
  }

  cycleBladePitch(clickedPod) {
    let nextStep = PITCH_STEPS[0];
    for (let i = 0; i < PITCH_STEPS.length; i++) {
      if (this.targetBladePitch < PITCH_STEPS[i].deg - 1) {
        nextStep = PITCH_STEPS[i];
        break;
      }
    }
    this.setBladePitch(nextStep.deg);
    this.inspectSlowTimer = 2.6;
    if (clickedPod && POD_CAMERA_VIEWS[clickedPod] && !this.simMode) {
      const dist = this.camera.position.distanceTo(POD_CAMERA_VIEWS[clickedPod].target);
      if (dist > 3.2) this.focusCamera(POD_CAMERA_VIEWS[clickedPod]);
    }
    this.showToast(`PÃ1 ROTOR [${clickedPod || 'ALL'}] → SOLID CVPM PITCH ${nextStep.deg}°`);
  }

  applyMode(idx, announce = true, clickedPod = null) {
    this.modeIdx = idx;
    const mode = FLIGHT_MODES[idx];
    this.targetPodTilt = mode.podTiltDeg;
    this.targetBladePitch = mode.bladePitchDeg;

    document.querySelectorAll('[data-flight-mode]').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.flightMode) === idx);
    });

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
    const t = deg / 90;
    const autoPitch = Math.round(26 * (1 - t));
    this.targetBladePitch = autoPitch;

    const pitchSlider = document.getElementById('blade-pitch-slider');
    if (pitchSlider) pitchSlider.value = String(autoPitch);

    let nearest = 0;
    if (deg >= 68) nearest = 2;
    else if (deg >= 22) nearest = 1;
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

  setAltitudeFt(altFt) {
    this.altitudeFt = altFt;
    this.updateTelemetryUI(this.targetPodTilt, this.targetBladePitch);
  }

  updatePitchChips(deg) {
    document.querySelectorAll('[data-pitch-deg]').forEach((chip) => {
      const d = Number(chip.dataset.pitchDeg);
      chip.classList.toggle('active', Math.abs(d - deg) <= 2);
    });
  }

  updateTelemetryUI(tiltDeg, pitchDeg) {
    const phys = computeAeroPhysics(tiltDeg, pitchDeg, this.altitudeFt, this.modeIdx);
    this.lastPhysics = phys;
    this.targetRpm = phys.rpmFactor;

    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    const pitchSign = (n) => (n > 0 ? `+${n}` : `${n}`);
    setTxt('val-pod-tilt', `${tiltDeg === 0 ? '0.0' : '-' + Number(tiltDeg).toFixed(1)}°`);
    setTxt('val-blade-pitch', `${pitchSign(Number(pitchDeg).toFixed(1))}°`);
    setTxt('val-altitude', `${this.altitudeFt.toLocaleString()} ft · ${phys.rho.toFixed(3)} kg/m³`);
    setTxt('telem-tilt', `${tiltDeg === 0 ? '0' : '-' + Math.round(tiltDeg)}°`);
    setTxt('telem-pitch', `${pitchSign(Math.round(pitchDeg))}°`);
    setTxt('telem-airspeed', `${phys.tasKmh} km/h`);
    setTxt('telem-power', phys.estPowerKw < 0 ? `${phys.estPowerKw.toFixed(1)} kW` : `${phys.estPowerKw.toFixed(1)} kW`);
    setTxt('telem-rho', `${phys.rho.toFixed(3)} kg/m³`);
    setTxt('telem-regime', phys.regime);

    const rBar = document.getElementById('lift-rotor-bar');
    const wBar = document.getElementById('lift-wing-bar');
    if (rBar) rBar.style.width = `${phys.rotorLiftPct}%`;
    if (wBar) wBar.style.width = `${phys.wingLiftPct}%`;
    setTxt('lift-rotor-pct', `Pã1 Duct Lift: ${phys.rotorLiftPct}%`);
    setTxt('lift-wing-pct', `Main Wing Lift: ${phys.wingLiftPct}%`);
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

  setMobileOrbitEnabled(enabled) {
    this.mobileOrbitEnabled = Boolean(enabled);
    if (this.controls) {
      this.controls.enabled = this.mobileOrbitEnabled;
    }
    this.container.classList.toggle('touch-scroll-safe', !this.mobileOrbitEnabled);
    this.container.classList.toggle('touch-orbit-active', this.mobileOrbitEnabled);
    if (this.renderer && this.renderer.domElement) {
      this.renderer.domElement.style.touchAction = this.mobileOrbitEnabled ? 'none' : 'pan-y';
    }
    const btn = document.getElementById('btn-mobile-orbit');
    if (btn) {
      btn.classList.toggle('active', this.mobileOrbitEnabled);
      btn.setAttribute('aria-pressed', String(this.mobileOrbitEnabled));
      btn.textContent = this.mobileOrbitEnabled ? 'Done · Scroll Page' : 'Enable 3D Orbit';
    }
  }

  bindUI() {
    const mobOrbitBtn = document.getElementById('btn-mobile-orbit');
    if (mobOrbitBtn) {
      mobOrbitBtn.addEventListener('click', () => {
        this.setMobileOrbitEnabled(!this.mobileOrbitEnabled);
      });
    }

    const simBtn = document.getElementById('btn-sim-mode');
    if (simBtn) {
      simBtn.addEventListener('click', () => this.toggleSimulatorMode());
    }

    document.querySelectorAll('[data-flight-mode]').forEach((btn) => {
      btn.addEventListener('click', () => this.applyMode(Number(btn.dataset.flightMode), true));
    });

    const tiltSlider = document.getElementById('pod-tilt-slider');
    if (tiltSlider) {
      tiltSlider.addEventListener('input', (e) => this.setPodTiltManual(Number(e.target.value)));
    }

    const pitchSlider = document.getElementById('blade-pitch-slider');
    if (pitchSlider) {
      pitchSlider.addEventListener('input', (e) => {
        this.setBladePitch(Number(e.target.value));
        this.inspectSlowTimer = 1.8;
      });
    }

    const altSlider = document.getElementById('altitude-slider');
    if (altSlider) {
      altSlider.addEventListener('input', (e) => this.setAltitudeFt(Number(e.target.value)));
    }

    document.querySelectorAll('[data-pitch-deg]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const deg = Number(chip.dataset.pitchDeg);
        this.setBladePitch(deg);
        this.inspectSlowTimer = 2.4;
        this.showToast(`CVPM COLLECTIVE PITCH → ${deg}°`);
      });
    });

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
    const damp = 1 - Math.exp(-5.5 * dt);

    // 1. Smoothly actuate all 4 PA1 Pod Pivots
    this.currentPodTilt += (this.targetPodTilt - this.currentPodTilt) * damp;
    const podRad = -THREE.MathUtils.degToRad(this.currentPodTilt);
    for (const pod of ['FL', 'FR', 'RL', 'RR']) {
      if (this.podPivots[pod]) this.podPivots[pod].rotation.x = podRad;
    }

    // 2. Smoothly twist all 20 solid CVPM blades (V5.11 collective pitch delta: -5° regen -> 0° hover -> +26° cruise)
    this.currentBladePitch += (this.targetBladePitch - this.currentBladePitch) * damp;
    const bladeLocalX = THREE.MathUtils.degToRad(-(this.currentBladePitch + 3.0));
    for (let i = 0; i < this.blades.length; i++) {
      this.blades[i].rotation.x = bladeLocalX;
    }

    // 3. Spin counter-rotating 5-blade rotors
    if (this.inspectSlowTimer > 0) this.inspectSlowTimer = Math.max(0, this.inspectSlowTimer - dt);
    const desiredSpeed = this.spinPaused ? 0 : this.inspectSlowTimer > 0 ? 0.55 : this.targetRpm;
    this.currentRpm += (desiredSpeed - this.currentRpm) * (1 - Math.exp(-4.0 * dt));

    const spinDelta = this.currentRpm * dt * 2.2;
    if (this.rotors.FL) this.rotors.FL.rotation.y += spinDelta;
    if (this.rotors.RR) this.rotors.RR.rotation.y += spinDelta;
    if (this.rotors.FR) this.rotors.FR.rotation.y -= spinDelta;
    if (this.rotors.RL) this.rotors.RL.rotation.y -= spinDelta;

    // 4. 3D Flight Simulator Mode: active flight elevation, attitude, thrust vectors & airflow streamlines!
    this.simBlend += ((this.simMode ? 1 : 0) - this.simBlend) * damp;
    const tTilt = this.currentPodTilt / 90;
    const targetY = this.simBlend * (0.62 + 0.05 * Math.sin(elapsed * 2.2));
    const targetPitch = this.simBlend * THREE.MathUtils.degToRad(-2.8 * (1 - tTilt) + 0.7 * Math.sin(elapsed * 1.4));
    const targetRoll = this.simBlend * THREE.MathUtils.degToRad(1.8 * Math.sin(elapsed * 0.95));

    this.aircraftGroup.position.y += (targetY - this.aircraftGroup.position.y) * damp;
    this.aircraftGroup.rotation.x += (targetPitch - this.aircraftGroup.rotation.x) * damp;
    this.aircraftGroup.rotation.z += (targetRoll - this.aircraftGroup.rotation.z) * damp;

    if (this.simMode) {
      // Scrolling ground reference grid proportional to computed TAS airspeed
      if (this.simGrid) {
        this.simGrid.material.opacity = 0.28 * this.simBlend;
        const speedZ = (this.lastPhysics.tasKmh / 35) * dt * 2.4;
        this.simGrid.position.z = (this.simGrid.position.z - speedZ) % 1.0;
      }

      // Dynamic thrust vector scale & color (cyan -> warm amber at high altitude/hover power!)
      const loadRatio = Math.min(1.4, Math.max(0.25, Math.abs(this.lastPhysics.estPowerKw) / 5.5));
      const vecColor = new THREE.Color().setHSL(0.54 - Math.min(0.42, (loadRatio - 0.35) * 0.36), 0.92, 0.58);
      for (const pod of ['FL', 'FR', 'RL', 'RR']) {
        const tv = this.thrustVectors[pod];
        if (tv) {
          tv.group.scale.set(1, 0.45 + loadRatio * 0.85, 1);
          tv.mat.color.copy(vecColor);
          tv.mat.opacity = 0.25 + 0.42 * this.simBlend;
        }
      }

      // Real-time aerodynamic airflow streamline advection (hover downwash <-> cruise slipstream!)
      if (this.airflowPts) {
        const posAttr = this.airflowPts.geometry.attributes.position;
        const arr = posAttr.array;
        const vFlow = 1.6 + (this.lastPhysics.tasKmh / 95) * 3.8;
        const downDirY = -Math.sin(THREE.MathUtils.degToRad(this.currentPodTilt));
        const aftDirZ = -Math.cos(THREE.MathUtils.degToRad(this.currentPodTilt));

        for (let i = 0; i < this.airflowData.length; i++) {
          const m = this.airflowData[i];
          m.phase = (m.phase + dt * m.speed * (m.isPodStream ? 1.55 : 0.65 * vFlow / 2.2)) % 1.0;
          const p = m.phase;

          if (m.isPodStream) {
            const dist = p * 2.2;
            const spread = p * 0.28;
            arr[i * 3]     = m.baseX + Math.sin(i + elapsed * 4.0) * spread * tTilt;
            arr[i * 3 + 1] = m.baseY + downDirY * dist;
            arr[i * 3 + 2] = m.baseZ + aftDirZ * dist;
          } else {
            // Freestream wing airflow (strong in cruise, gentle ambient breeze in hover)
            arr[i * 3]     = m.baseX;
            arr[i * 3 + 1] = m.baseY + Math.sin(p * Math.PI) * 0.14 * (1 - tTilt) - tTilt * p * 0.45;
            arr[i * 3 + 2] = 2.6 - p * 5.6;
          }
        }
        posAttr.needsUpdate = true;
      }
    }

    // 5. Aviation ruby strobe pulse
    const pulse = 1.6 + Math.pow(Math.max(0, Math.sin(elapsed * 2.8)), 8) * 3.8;
    for (let i = 0; i < this.emissiveRedMats.length; i++) {
      this.emissiveRedMats[i].emissiveIntensity = pulse;
    }

    // 6. Smooth camera preset glide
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
