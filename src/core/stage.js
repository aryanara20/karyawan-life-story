/**
 * stage.js — panggung render: renderer, kamera diorama, langit, cuaca, post-process.
 *
 * Kamera: perspektif FOV 29° supaya vertikal tetap tegak dan kota terlihat
 * seperti miniatur. Sudut pitch 33°, yaw 26°, terkunci mengikuti pemain.
 *
 * Siklus siang–malam memakai palet MOODS (per jam) yang sudah ada di
 * palette.js, dikalikan dengan keadaan cuaca (cerah/berawan/mendung/hujan).
 * Semua nilai dihaluskan tiap frame, jadi langit benar-benar berganti —
 * bukan hanya angka yang dihitung sekali.
 *
 * Post-process manual: scene → render target HDR → quad shader
 * (ACES + saturasi + kontras + tilt-shift + vignette) → canvas.
 * Kalau post dimatikan (kualitas rendah/mobile), renderer langsung memakai
 * ACES + sRGB supaya gambar tidak jadi gelap.
 */
import * as THREE from '../../vendor/three.module.js';
import { moodAt, isNight, MOODS } from '../world/palette.js';

const POST_VERT = /* glsl */`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const POST_FRAG = /* glsl */`
precision highp float;
uniform sampler2D tDiffuse;
uniform vec2 resolution;
uniform float exposure;
uniform float saturation;
uniform float contrast;
uniform float vignette;
uniform float tilt;
uniform vec3 lift;
varying vec2 vUv;

vec3 aces(vec3 x) {
  const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}
vec3 toSRGB(vec3 c) {
  vec3 lo = c * 12.92;
  vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
  return mix(lo, hi, step(vec3(0.0031308), c));
}

void main() {
  vec2 uv = vUv;
  vec3 col;
  float band = smoothstep(0.14, 0.5, abs(uv.y - 0.5)) * tilt;
  if (band > 0.002) {
    vec2 px = (1.0 / resolution) * (1.0 + 2.6 * band);
    col  = texture2D(tDiffuse, uv).rgb * 4.0;
    col += texture2D(tDiffuse, uv + vec2(px.x, 0.0)).rgb;
    col += texture2D(tDiffuse, uv - vec2(px.x, 0.0)).rgb;
    col += texture2D(tDiffuse, uv + vec2(0.0, px.y)).rgb;
    col += texture2D(tDiffuse, uv - vec2(0.0, px.y)).rgb;
    col += texture2D(tDiffuse, uv + px).rgb;
    col += texture2D(tDiffuse, uv - px).rgb;
    col += texture2D(tDiffuse, uv + vec2(px.x, -px.y)).rgb;
    col += texture2D(tDiffuse, uv + vec2(-px.x, px.y)).rgb;
    col /= 12.0;
  } else {
    col = texture2D(tDiffuse, uv).rgb;
  }
  col += lift;
  col *= exposure;
  col = aces(col);
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(l), col, saturation);
  col = (col - 0.5) * contrast + 0.5;
  vec2 q = uv - 0.5;
  col *= 1.0 - vignette * dot(q, q) * 1.35;
  col = clamp(col, 0.0, 1.0);
  gl_FragColor = vec4(toSRGB(col), 1.0);
}
`;

const SKY_VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SKY_FRAG = /* glsl */`
precision highp float;
uniform vec3 topColor;
uniform vec3 horizonColor;
uniform vec3 sunColor;
uniform vec3 sunDir;
uniform float sunGlow;
uniform float cloud;
varying vec3 vDir;

void main() {
  vec3 dir = normalize(vDir);
  float h = clamp(dir.y, -1.0, 1.0);
  float k = pow(clamp(h, 0.0, 1.0), 0.55);
  vec3 col = mix(horizonColor, topColor, k);
  if (h < 0.0) {
    col = mix(horizonColor, horizonColor * 0.78, clamp(-h * 3.0, 0.0, 1.0));
  }
  // piringan matahari + pendar
  float d = max(dot(dir, normalize(sunDir)), 0.0);
  col += sunColor * pow(d, 10.0) * sunGlow * 0.55;
  col += sunColor * pow(d, 220.0) * sunGlow * 1.6;
  // awan mendung: ratakan langit ke abu-abu hangat
  float gray = dot(col, vec3(0.299, 0.587, 0.114));
  vec3 overcast = mix(col, vec3(gray) * 1.05 + vec3(0.02, 0.02, 0.03), cloud * 0.75);
  col = mix(col, overcast, cloud);
  gl_FragColor = vec4(col, 1.0);
}
`;

export function createStage({ canvas, quality = 'high', mobile = false }) {
  const low = quality === 'low' || mobile;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !low,
    powerPreference: 'high-performance',
    alpha: false,
    stencil: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1 : 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xbcd6e2, 0.0032);

  const camera = new THREE.PerspectiveCamera(29, 1.6, 1.2, 900);
  const camRig = {
    yaw: (26 * Math.PI) / 180,
    pitch: (33 * Math.PI) / 180,
    dist: 36,
    target: new THREE.Vector3(0, 1.2, 0),
    smooth: new THREE.Vector3(0, 1.2, 0),
  };

  /* ------------------------------- cahaya ------------------------------- */
  const hemi = new THREE.HemisphereLight(0xcfe6ff, 0x9a7b52, 0.62);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffd7a6, 2.55);
  sun.castShadow = true;
  sun.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 220;
  const shadowSpan = 54;
  sun.shadow.camera.left = -shadowSpan;
  sun.shadow.camera.right = shadowSpan;
  sun.shadow.camera.top = shadowSpan;
  sun.shadow.camera.bottom = -shadowSpan;
  sun.shadow.bias = -0.0009;
  sun.shadow.normalBias = 0.035;
  scene.add(sun);
  scene.add(sun.target);

  const fill = new THREE.DirectionalLight(0xffc39a, 0.4);
  scene.add(fill);
  const ambient = new THREE.AmbientLight(0xfff0dd, 0.16);
  scene.add(ambient);

  /* -------------------------------- langit -------------------------------- */
  const skyUniforms = {
    topColor: { value: new THREE.Color(0x8fc3e8) },
    horizonColor: { value: new THREE.Color(0xf3dcc0) },
    sunColor: { value: new THREE.Color(0xffe6c0) },
    sunDir: { value: new THREE.Vector3(-0.5, 0.6, 0.3) },
    sunGlow: { value: 1 },
    cloud: { value: 0.2 },
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(420, 24, 16),
    new THREE.ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    })
  );
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);

  /* --------------------------------- hujan --------------------------------- */
  const RAIN_COUNT = low ? 500 : 1100;
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(RAIN_COUNT * 2 * 3);
  const rainSeed = new Float32Array(RAIN_COUNT * 3);
  const RAIN_BOX = 46, RAIN_H = 24;
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainSeed[i * 3] = (Math.random() - 0.5) * RAIN_BOX;
    rainSeed[i * 3 + 1] = Math.random() * RAIN_H;
    rainSeed[i * 3 + 2] = (Math.random() - 0.5) * RAIN_BOX;
    const o = i * 6;
    rainPos[o] = rainSeed[i * 3];
    rainPos[o + 1] = rainSeed[i * 3 + 1];
    rainPos[o + 2] = rainSeed[i * 3 + 2];
    rainPos[o + 3] = rainSeed[i * 3] + 0.06;
    rainPos[o + 4] = rainSeed[i * 3 + 1] - 0.75;
    rainPos[o + 5] = rainSeed[i * 3 + 2] + 0.08;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xcfe6f2, transparent: true, opacity: 0, depthWrite: false, fog: false,
  });
  const rain = new THREE.LineSegments(rainGeo, rainMat);
  rain.frustumCulled = false;
  rain.visible = false;
  scene.add(rain);

  /* ----------------------------- post-process ----------------------------- */
  const rt = new THREE.WebGLRenderTarget(2, 2, {
    type: renderer.capabilities.isWebGL2 ? THREE.HalfFloatType : THREE.UnsignedByteType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: true,
  });
  rt.texture.colorSpace = THREE.LinearSRGBColorSpace;

  const postScene = new THREE.Scene();
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const postMat = new THREE.ShaderMaterial({
    vertexShader: POST_VERT,
    fragmentShader: POST_FRAG,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tDiffuse: { value: rt.texture },
      resolution: { value: new THREE.Vector2(1, 1) },
      exposure: { value: 1.0 },
      saturation: { value: 1.12 },
      contrast: { value: 1.06 },
      vignette: { value: low ? 0.10 : 0.22 },
      tilt: { value: low ? 0 : 0.8 },
      lift: { value: new THREE.Color(0.008, 0.006, 0.016) },
    },
  });
  const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat);
  postQuad.frustumCulled = false;
  postScene.add(postQuad);

  let postOk = !low;
  let postFailed = false;
  let framesDrawn = 0;
  let checkedOutput = false;

  /** Atur jalur render supaya warna tidak dobel/gelap. */
  function applyRenderMode() {
    if (postOk && !postFailed) {
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    } else {
      // jalur langsung: biarkan renderer melakukan ACES + konversi sRGB
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
    }
  }

  /* ------------------------- keadaan lingkungan ------------------------- */
  // nilai saat ini (dihaluskan) dan target
  const env = {
    sunColor: new THREE.Color(0xffd7a6),
    sunI: 2.4,
    hemiColor: new THREE.Color(0xcfe6ff),
    hemiGround: new THREE.Color(0x9a7b52),
    hemiI: 0.62,
    ambI: 0.16,
    fogColor: new THREE.Color(0xbcd6e2),
    fogD: 0.0032,
    skyTop: new THREE.Color(0x8fc3e8),
    skyHorizon: new THREE.Color(0xf3dcc0),
    sunGlow: 1,
    cloud: 0.2,
    exposure: 1.0,
    saturation: 1.12,
    rain: 0,
  };
  const target = {
    sunColor: new THREE.Color(), sunI: 1, hemiColor: new THREE.Color(), hemiGround: new THREE.Color(),
    hemiI: 1, ambI: 0.16, fogColor: new THREE.Color(), fogD: 0.003, skyTop: new THREE.Color(),
    skyHorizon: new THREE.Color(), sunGlow: 1, cloud: 0.2, exposure: 1, saturation: 1.1, rain: 0,
  };
  const sunOffset = new THREE.Vector3(-34, 46, 26);
  let envReady = false;
  const tmpColor = new THREE.Color();

  const stage = {
    renderer, scene, camera, camRig, sun, hemi, fill, ambient, sky, rain, rainMat, rainGeo, rainSeed,
    RAIN_COUNT, RAIN_BOX, RAIN_H,
    time: 0, hour: 16.5, night: false, postOk, low, env, target,
    sunOffset,

    /**
     * Tetapkan target lingkungan untuk jam & cuaca tertentu.
     * @param {number} hour jam game 0–24
     * @param {object} weather hasil weather.sample()
     */
    setEnvironment(hour, weather = null) {
      stage.hour = hour;
      const m = moodAt(hour);
      const w = weather || { sunMul: 1, ambMul: 1, fogMul: 1, rain: 0, cloud: 0.2 };
      const night = isNight(hour);

      // matahari: posisi di busur langit
      const dayT = Math.max(0, Math.min(1, (hour - 5.5) / 13));
      const ang = Math.PI * (0.08 + 0.84 * dayT);
      const R = 78;
      sunOffset.set(-Math.cos(ang) * R, Math.max(6, Math.sin(ang) * 64), 22 - Math.sin(ang) * 26);
      skyUniforms.sunDir.value.copy(sunOffset).normalize();

      target.sunColor.setHex(m.sun);
      target.sunI = m.sunI * w.sunMul * (night ? 1 : 1.05);
      target.hemiColor.setHex(m.amb);
      target.hemiGround.copy(night ? tmpColor.setHex(0x4a5170) : tmpColor.setHex(0x8a6f4a));
      target.hemiI = Math.max(night ? 0.62 : 0.35, m.ambI * w.ambMul * 0.95);
      target.ambI = (night ? 0.26 : 0.12) * w.ambMul;
      // cuaca juga mengubah warna kabut & eksposur, bukan hanya kerapatannya,
      // supaya hujan terlihat kelabu (bukan susu putih) dan tetap terbaca.
      // besar "kelabu" sebanding dengan redupnya matahari: cerah → 0, hujan → ±0,4
      const tintAmt = w.tint != null ? 0.6 * Math.max(0, 1 - (w.sunMul ?? 1)) : 0;
      target.fogColor.setHex(m.fog);
      if (tintAmt > 0) target.fogColor.lerp(tmpColor.setHex(w.tint), tintAmt);
      target.fogD = m.fogD * w.fogMul;
      // langit: bagian atas lebih pekat dari horizon
      target.skyTop.setHex(m.sky).multiplyScalar(night ? 0.95 : 0.88);
      target.skyHorizon.setHex(m.fog);
      if (tintAmt > 0) {
        target.skyHorizon.lerp(tmpColor.setHex(w.tint), tintAmt);
        target.skyTop.lerp(tmpColor.setHex(w.tint), tintAmt * 0.5);
      }
      target.sunGlow = night ? 0.15 : 1.1;
      target.cloud = Math.min(1, (w.cloud || 0) + (night ? 0.1 : 0));
      target.exposure = m.exposure * (postOk && !postFailed ? 1.22 : 1.12) * (w.expoMul ?? 1);
      target.saturation = (night ? 0.92 : 1.12) * (1 - 0.18 * (1 - (w.sunMul ?? 1)));
      target.rain = w.rain || 0;
      stage.night = night;
      if (!envReady) { stage.snapEnvironment(); }
      return m;
    },

    /** Langsung lompat ke target (dipakai saat mulai / muat simpanan). */
    snapEnvironment() {
      for (const k of Object.keys(target)) {
        if (env[k] && env[k].isColor) env[k].copy(target[k]);
        else env[k] = target[k];
      }
      envReady = true;
      stage.applyEnvironment();
    },

    applyEnvironment() {
      sun.color.copy(env.sunColor);
      sun.intensity = env.sunI;
      hemi.color.copy(env.hemiColor);
      hemi.groundColor.copy(env.hemiGround);
      hemi.intensity = env.hemiI;
      ambient.intensity = env.ambI;
      fill.intensity = Math.min(0.5, env.sunI * 0.18);
      scene.fog.color.copy(env.fogColor);
      scene.fog.density = env.fogD;
      renderer.setClearColor(env.fogColor, 1);
      skyUniforms.topColor.value.copy(env.skyTop);
      skyUniforms.horizonColor.value.copy(env.skyHorizon);
      skyUniforms.sunColor.value.copy(env.sunColor);
      skyUniforms.sunGlow.value = env.sunGlow;
      skyUniforms.cloud.value = env.cloud;
      // jalur langsung memakai toneMappingExposure milik renderer — samakan nilainya
      if (!(postOk && !postFailed)) renderer.toneMappingExposure = env.exposure;
      postMat.uniforms.exposure.value = env.exposure;
      postMat.uniforms.saturation.value = env.saturation;
      rainMat.opacity = env.rain * 0.6;
      rain.visible = env.rain > 0.02;
    },

    /** Haluskan menuju target; dipanggil tiap frame. */
    updateEnvironment(dt) {
      if (!envReady) return;
      const k = 1 - Math.pow(0.06, dt); // ±0,7 detik untuk mendekati target
      for (const key of Object.keys(target)) {
        if (env[key] && env[key].isColor) env[key].lerp(target[key], k);
        else env[key] += (target[key] - env[key]) * k;
      }
      stage.applyEnvironment();
    },

    /** Hujan turun mengikuti kamera. */
    updateRain(dt) {
      if (!rain.visible) return;
      const speed = 26 * dt;
      const pos = rainGeo.attributes.position.array;
      const cx = camRig.smooth.x, cz = camRig.smooth.z;
      for (let i = 0; i < RAIN_COUNT; i++) {
        const o = i * 6;
        let y = pos[o + 1] - speed;
        if (y < 0) y += RAIN_H;
        pos[o + 1] = y;
        pos[o + 4] = y - 0.7;
        pos[o] = cx + rainSeed[i * 3];
        pos[o + 3] = cx + rainSeed[i * 3] + 0.06;
        pos[o + 2] = cz + rainSeed[i * 3 + 2];
        pos[o + 5] = cz + rainSeed[i * 3 + 2] + 0.08;
      }
      rainGeo.attributes.position.needsUpdate = true;
    },

    setQuality(q) {
      const l = q === 'low';
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, l ? 1 : 1.5));
      postMat.uniforms.tilt.value = l ? 0 : 0.8;
      sun.shadow.mapSize.set(l ? 1024 : 2048, l ? 1024 : 2048);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      if (!l) postFailed = false;
      postOk = !l && !postFailed;
      stage.postOk = postOk;
      applyRenderMode();
      stage.resize();
      stage.applyEnvironment();
    },

    resize() {
      const w = Math.max(1, canvas.clientWidth | 0 || window.innerWidth);
      const h = Math.max(1, canvas.clientHeight | 0 || window.innerHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const pr = renderer.getPixelRatio();
      rt.setSize(Math.floor(w * pr), Math.floor(h * pr));
      postMat.uniforms.resolution.value.set(w * pr, h * pr);
    },

    /** Posisikan kamera di sekitar target (pemain). */
    follow(dt, pos) {
      camRig.target.set(pos.x, pos.y + 1.1, pos.z);
      const k = 1 - Math.pow(0.0016, dt);
      camRig.smooth.lerp(camRig.target, k);
      const d = camRig.dist;
      camera.position.set(
        camRig.smooth.x + Math.sin(camRig.yaw) * Math.cos(camRig.pitch) * d,
        camRig.smooth.y + Math.sin(camRig.pitch) * d,
        camRig.smooth.z + Math.cos(camRig.yaw) * Math.cos(camRig.pitch) * d
      );
      camera.lookAt(camRig.smooth.x, camRig.smooth.y + 0.6, camRig.smooth.z);
      // langit & hujan mengikuti kamera
      sky.position.copy(camera.position);
      sun.target.position.copy(camRig.smooth);
      sun.position.copy(camRig.smooth).add(sunOffset);
    },

    render(dt) {
      framesDrawn += 1;
      if (postOk && !postFailed) {
        renderer.setRenderTarget(rt);
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        renderer.render(postScene, postCam);
      } else {
        renderer.render(scene, camera);
      }
      if (!checkedOutput && framesDrawn === 6) {
        checkedOutput = true;
        try {
          const gl = renderer.getContext();
          const px = new Uint8Array(4 * 16);
          const cw = renderer.domElement.width;
          const ch = renderer.domElement.height;
          gl.readPixels(Math.max(0, (cw >> 1) - 2), Math.max(0, (ch >> 1) - 2), 4, 4, gl.RGBA, gl.UNSIGNED_BYTE, px);
          let sum = 0;
          for (let i = 0; i < px.length; i++) sum += px[i];
          if (sum === 0) {
            postFailed = true;
            postOk = false;
            stage.postOk = false;
            applyRenderMode();
            console.warn('[stage] post-process menghasilkan layar hitam — dialihkan ke render langsung');
          }
        } catch (e) {
          postFailed = true;
          postOk = false;
          stage.postOk = false;
          applyRenderMode();
        }
      }
    },
  };

  applyRenderMode();
  stage.resize();
  stage.setEnvironment(16.5, null);
  return stage;
}
