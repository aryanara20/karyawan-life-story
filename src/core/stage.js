/**
 * stage.js — panggung render: renderer, kamera diorama, cahaya, dan post-process.
 *
 * Kamera: perspektif FOV sempit (28°) supaya vertikal tetap tegak dan kota
 * terlihat seperti miniatur — bukan fisheye. Sudut: pitch ±34°, yaw ±26°,
 * terkunci mengikuti pemain (tidak bisa diputar bebas).
 *
 * Post-process dikerjakan manual (tanpa EffectComposer):
 *   scene → render target (HDR) → quad shader (ACES + saturasi + kontras +
 *   tilt-shift miniatur + vignette) → canvas.
 */
import * as THREE from '../../vendor/three.module.js';
import { MOODS, moodAt, isNight } from '../world/palette.js';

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
    col  = texture2D(tDiffuse, uv).rgb * 2.0;
    col += texture2D(tDiffuse, uv + vec2(px.x, 0.0)).rgb;
    col += texture2D(tDiffuse, uv - vec2(px.x, 0.0)).rgb;
    col += texture2D(tDiffuse, uv + vec2(0.0, px.y)).rgb;
    col += texture2D(tDiffuse, uv - vec2(0.0, px.y)).rgb;
    col += texture2D(tDiffuse, uv + px).rgb;
    col += texture2D(tDiffuse, uv - px).rgb;
    col /= 8.0;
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
  renderer.toneMapping = THREE.NoToneMapping; // dinilai di shader post
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0x9ec6e0, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xbcd6e2, 0.0032);

  const camera = new THREE.PerspectiveCamera(29, 1.6, 1.2, 520);
  const camRig = {
    yaw: (26 * Math.PI) / 180,
    pitch: (33 * Math.PI) / 180,
    dist: 36,
    target: new THREE.Vector3(0, 1.2, 0),
    smooth: new THREE.Vector3(0, 1.2, 0),
    shake: 0,
  };

  /* ------------------------------- cahaya ------------------------------- */
  const hemi = new THREE.HemisphereLight(0xcfe6ff, 0x9a7b52, 0.62);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffd7a6, 2.55);
  sun.position.set(-34, 46, 26);
  sun.castShadow = true;
  sun.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 190;
  const shadowSpan = 52;
  sun.shadow.camera.left = -shadowSpan;
  sun.shadow.camera.right = shadowSpan;
  sun.shadow.camera.top = shadowSpan;
  sun.shadow.camera.bottom = -shadowSpan;
  sun.shadow.bias = -0.0009;
  sun.shadow.normalBias = 0.035;
  sun.target.position.set(0, 0, 0);
  scene.add(sun);
  scene.add(sun.target);

  const fill = new THREE.DirectionalLight(0xffc39a, 0.45);
  fill.position.set(28, 18, -26);
  scene.add(fill);

  const ambient = new THREE.AmbientLight(0xfff0dd, 0.16);
  scene.add(ambient);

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
      vignette: { value: low ? 0.18 : 0.3 },
      tilt: { value: low ? 0 : 0.85 },
      lift: { value: new THREE.Color(0.004, 0.002, 0.01) },
    },
  });
  const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat);
  postQuad.frustumCulled = false;
  postScene.add(postQuad);

  let postOk = !low;
  let postFailed = false;
  let framesDrawn = 0;
  let checkedOutput = false;

  const stage = {
    renderer,
    scene,
    camera,
    camRig,
    sun,
    hemi,
    fill,
    ambient,
    time: 0,
    hour: 16.5,
    postOk,

    setQuality(q) {
      const l = q === 'low';
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, l ? 1 : 1.5));
      postMat.uniforms.tilt.value = l ? 0 : 0.85;
      sun.shadow.mapSize.set(l ? 1024 : 2048, l ? 1024 : 2048);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      stage.postOk = !l && !postFailed;
      stage.resize();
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

    /** Cahaya & kabut mengikuti jam dalam game (0..24). */
    setHour(hour) {
      stage.hour = hour;
      const mood = typeof moodAt === 'function' ? moodAt(hour) : null;
      const t = (hour - 5.5) / 13; // 0 saat subuh, 1 saat senja
      const night = isNight ? isNight(hour) : false;
      const dayWarm = Math.max(0, Math.min(1, t));
      // matahari
      const sunCol = new THREE.Color(0xffd7a6).lerp(new THREE.Color(0xff9f62), Math.max(0, 1 - Math.abs(t - 0.15) * 3));
      if (night) sunCol.lerp(new THREE.Color(0x7f9ad0), 0.75);
      sun.color.copy(sunCol);
      sun.intensity = night ? 0.55 : 2.1 + 0.6 * Math.sin(Math.PI * Math.max(0, Math.min(1, t)));
      // posisi matahari: busur dari timur ke barat (offset terhadap target kamera)
      const ang = Math.PI * (0.12 + 0.76 * Math.max(0, Math.min(1, t)));
      const R = 62;
      stage.sunOffset.set(
        -Math.cos(ang) * R * 0.85,
        Math.max(10, Math.sin(ang) * 56),
        -18 + Math.sin(ang) * 22,
      );
      hemi.intensity = night ? 0.34 : 0.62;
      hemi.color.copy(night ? new THREE.Color(0x4a5f86) : new THREE.Color(0xcfe6ff));
      fill.intensity = night ? 0.18 : 0.42;
      ambient.intensity = night ? 0.1 : 0.16;
      scene.fog.color.copy(night
        ? new THREE.Color(0x2a3550)
        : new THREE.Color(0xbcd6e2).lerp(new THREE.Color(0xf3cf9c), Math.max(0, 0.55 - Math.abs(t - 0.1)) * 2));
      renderer.setClearColor(scene.fog.color, 1);
      postMat.uniforms.exposure.value = night ? 0.92 : 0.95 + 0.12 * Math.min(1, Math.abs(t - 0.5) * 2);
      postMat.uniforms.saturation.value = night ? 0.88 : 1.12;
      stage.night = night;
      if (window.__klsNightlights) window.__klsNightlights(night, hour);
      return mood;
    },

    /** Posisikan kamera di sekitar target (pemain). */
    follow(dt, pos) {
      camRig.target.set(pos.x, pos.y + 1.1, pos.z);
      const k = 1 - Math.pow(0.0016, dt);
      camRig.smooth.lerp(camRig.target, k);
      const d = camRig.dist;
      const cx = camRig.smooth.x + Math.sin(camRig.yaw) * Math.cos(camRig.pitch) * d;
      const cz = camRig.smooth.z + Math.cos(camRig.yaw) * Math.cos(camRig.pitch) * d;
      const cy = camRig.smooth.y + Math.sin(camRig.pitch) * d;
      camera.position.set(cx, cy, cz);
      camera.lookAt(camRig.smooth.x, camRig.smooth.y + 0.6, camRig.smooth.z);
      // matahari & kotak bayangannya mengikuti pemain
      sun.target.position.copy(camRig.smooth);
      sun.position.copy(camRig.smooth).add(stage.sunOffset);
    },

    render(dt) {
      framesDrawn += 1;
      if (stage.postOk && !postFailed) {
        renderer.setRenderTarget(rt);
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        renderer.render(postScene, postCam);
      } else {
        renderer.render(scene, camera);
      }
      if (!checkedOutput && framesDrawn === 5) {
        checkedOutput = true;
        // Jaring pengaman: kalau hasil post-process hitam total (shader gagal
        // dikompilasi di GPU tertentu), kembali ke render langsung.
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
            stage.postOk = false;
            renderer.toneMapping = THREE.ACESFilmicToneMapping;
            renderer.outputColorSpace = THREE.SRGBColorSpace;
            console.warn('[stage] post-process menghasilkan layar hitam — dialihkan ke render langsung');
          }
        } catch (e) {
          postFailed = true;
          stage.postOk = false;
          renderer.toneMapping = THREE.ACESFilmicToneMapping;
          renderer.outputColorSpace = THREE.SRGBColorSpace;
        }
      }
    },
  };

  // offset matahari relatif terhadap target
  stage.sunOffset = new THREE.Vector3(-34, 46, 26);
  stage.resize();
  stage.setHour(16.5);
  return stage;
}
