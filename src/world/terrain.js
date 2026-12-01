/**
 * terrain.js — alas diorama Saranjana: pulau, panggung kayu, jalan, sungai,
 * sawah bertingkat, taman, dan latar gunung + awan.
 */
import * as THREE from '../../vendor/three.module.js';
import { MAP } from './mapData.js';
import { M } from './materials.js';
import { roundedBox, roundedBoxUV, mergeGeometries, blobGeometry, tubePath } from './geometry.js';
import { uvScale, roundedRectShape, flatShapeMesh, rampStrip } from './context.js';
import { cloudTex } from './textures.js';

const Y = {
  ground: 0,
  patch: 0.012,
  dirt: 0.02,
  road: 0.028,
  marking: 0.036,
  sidewalk: 0.075,
  plaza: 0.05,
  water: -0.34,
};

function plane(w, d, mat, { x = 0, y = 0, z = 0, uvPerMeter = 0.45, receive = true } = {}) {
  const geo = new THREE.PlaneGeometry(w, d, 1, 1);
  geo.rotateX(-Math.PI / 2);
  uvScale(geo, w * uvPerMeter, d * uvPerMeter);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.receiveShadow = receive;
  return mesh;
}

/* ============================================================================
 * 1. Pulau + panggung kayu
 * ========================================================================== */
function buildIsland(w) {
  const g = new THREE.Group();
  g.name = 'island';
  const W = MAP.island.w;
  const D = MAP.island.d;

  // panggung kayu (diorama plinth)
  const plinth = roundedBox(W + 3.2, 3.4, D + 3.2, 1.1, 4);
  w.add(plinth, M.woodDark(), { y: -7.6, cast: true, receive: true, parent: g });
  const plinthTrim = roundedBox(W + 3.9, 0.5, D + 3.9, 0.22, 3);
  w.add(plinthTrim, M.accentDark(), { y: -5.95, cast: true, parent: g });
  const plinthTrim2 = roundedBox(W + 3.4, 0.34, D + 3.4, 0.16, 3);
  w.add(plinthTrim2, M.woodLight(), { y: -6.2, parent: g });

  // badan tanah: 3 lapis strata
  w.add(roundedBox(W, 4.6, D, 2.6, 4), M.soil(), { y: -2.42, parent: g });
  w.add(roundedBox(W + 0.5, 0.7, D + 0.5, 0.3, 3), M.soilDark(), { y: -1.05, parent: g });
  w.add(roundedBox(W + 1.4, 0.55, D + 1.4, 0.28, 3), M.soilLight(), { y: -4.35, parent: g });

  // permukaan rumput: dua petak, dipisah sungai
  const northD = MAP.river.z0 - (-38);
  const northZ = (-38 + MAP.river.z0) / 2;
  const southD = 38 - MAP.river.z1;
  const southZ = (MAP.river.z1 + 38) / 2;
  const grassN = plane(W, northD, M.grass(), { z: northZ, y: Y.ground, uvPerMeter: 0.5 });
  const grassS = plane(W, southD, M.grass(), { z: southZ, y: Y.ground, uvPerMeter: 0.5 });
  g.add(grassN, grassS);

  // variasi rumput & tanah (patch lembut)
  const rng = w.rng;
  const patchMat = [M.grassDark(), M.grassLight(), M.grass()];
  for (let i = 0; i < 26; i++) {
    const px = rng.range(-36, 36);
    const pz = rng.range(-32, 23);
    const rad = rng.range(2.2, 6.5);
    const mat = patchMat[i % patchMat.length];
    const geo = flatShapeMesh(roundedRectShape(rad * 2, rad * 1.5, rad * 0.55), 8);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(px, Y.patch, pz);
    mesh.rotation.y = rng.range(0, Math.PI);
    mesh.receiveShadow = true;
    g.add(mesh);
  }

  // tepi pulau: batu & akar
  for (let i = 0; i < 22; i++) {
    const side = i % 4;
    let px, pz;
    if (side === 0) { px = rng.range(-W / 2, W / 2); pz = -D / 2 + 0.2; }
    else if (side === 1) { px = W / 2 - 0.2; pz = rng.range(-D / 2, D / 2); }
    else if (side === 2) { px = rng.range(-W / 2, W / 2); pz = D / 2 - 0.2; }
    else { px = -W / 2 + 0.2; pz = rng.range(-D / 2, D / 2); }
    const geo = blobGeometry(rng.range(0.7, 1.5), 1, 0.28, i + 3, 0.7);
    w.add(geo, M.rock(), { x: px, y: rng.range(-0.1, 0.15), z: pz, parent: g });
  }

  w.group.add(g);
  return g;
}

/* ============================================================================
 * 2. Jalan, trotoar, plaza
 * ========================================================================== */
function buildRoads(w) {
  const g = new THREE.Group();
  g.name = 'roads';
  const { roadMain, sidewalkN, sidewalkS, roadNS, plaza } = MAP;

  // --- jalan utama (timur-barat)
  g.add(plane(roadMain.x1 - roadMain.x0, roadMain.half * 2, M.asphalt(), {
    x: (roadMain.x0 + roadMain.x1) / 2, z: roadMain.z, y: Y.road, uvPerMeter: 0.22,
  }));

  // marka tengah putus-putus
  const dashGeo = roundedBox(2.2, 0.02, 0.2, 0.03, 1);
  const dashes = [];
  for (let x = roadMain.x0 + 2; x < roadMain.x1 - 2; x += 4.4) {
    const d = dashGeo.clone();
    d.translate(x, Y.marking, roadMain.z);
    dashes.push(d);
  }
  // garis tepi
  for (const zs of [-1, 1]) {
    const edge = roundedBox(roadMain.x1 - roadMain.x0 - 1, 0.02, 0.14, 0.02, 1);
    edge.translate((roadMain.x0 + roadMain.x1) / 2, Y.marking, roadMain.z + zs * (roadMain.half - 0.35));
    dashes.push(edge);
  }
  w.add(mergeGeometries(dashes), M.asphaltLine(), { cast: false, parent: g });

  // --- jalan utara-selatan
  g.add(plane(roadNS.half * 2, roadNS.z1 - roadNS.z0, M.asphalt(), {
    x: roadNS.x, z: (roadNS.z0 + roadNS.z1) / 2, y: Y.road, uvPerMeter: 0.22,
  }));

  // --- trotoar utara & selatan
  for (const sw of [sidewalkN, sidewalkS]) {
    const len = roadMain.x1 - roadMain.x0;
    const geo = roundedBoxUV(len, 0.16, sw.half * 2, 0.05, 2, 0.42);
    w.add(geo, M.sidewalk(), { x: (roadMain.x0 + roadMain.x1) / 2, y: Y.sidewalk - 0.08, z: sw.z, parent: g });
    // kanstin (curb) sedikit menonjol
    const curb = roundedBoxUV(len, 0.1, 0.16, 0.03, 2, 0.6);
    const cz = sw === sidewalkN ? sw.z - sw.half + 0.03 : sw.z + sw.half - 0.03;
    w.add(curb, M.concrete(), { x: 0, y: Y.sidewalk - 0.02, z: cz, parent: g });
  }

  // --- plaza / alun-alun (paving)
  const plazaMesh = new THREE.Mesh(
    flatShapeMesh(roundedRectShape(plaza.w, plaza.d, 1.4), 10),
    M.plaza()
  );
  plazaMesh.position.set(plaza.x, Y.plaza, plaza.z);
  plazaMesh.receiveShadow = true;
  g.add(plazaMesh);

  // pola paving: cincin aksen di tengah
  const ringGeo = new THREE.RingGeometry(3.4, 4.1, 40);
  ringGeo.rotateX(-Math.PI / 2);
  uvScale(ringGeo, 4, 4);
  const ring = new THREE.Mesh(ringGeo, M.plazaAccent());
  ring.position.set(plaza.x, Y.plaza + 0.004, plaza.z + 0.4);
  ring.receiveShadow = true;
  g.add(ring);

  // jalur paving dari trotoar ke kantor & pasar
  const pathGeo = (x1, z1, x2, z2, width) => {
    const dx = x2 - x1, dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const geo = new THREE.PlaneGeometry(width, len, 1, 1);
    geo.rotateX(-Math.PI / 2);
    uvScale(geo, width * 0.4, len * 0.4);
    const mesh = new THREE.Mesh(geo, M.plaza());
    mesh.position.set((x1 + x2) / 2, Y.plaza, (z1 + z2) / 2);
    mesh.rotation.y = Math.atan2(dx, dz);
    mesh.receiveShadow = true;
    return mesh;
  };
  g.add(pathGeo(20.5, 0.9, 20.5, -1.4, 2.6));
  g.add(pathGeo(-29, 0.9, -29, -1.6, 2.2));
  g.add(pathGeo(11, 0.9, 11, -13.4, 2.0));
  g.add(pathGeo(3, -1.4, 3, -11.8, 2.4));
  g.add(pathGeo(-16.5, -9.6, -16.5, -13.6, 2.2));

  // zebra cross dekat alun-alun & kantor
  const zebra = [];
  for (const cx of [-6, 12.5]) {
    for (let i = 0; i < 7; i++) {
      const z = roadMain.z - roadMain.half + 0.65 + i * 1.05;
      const stripe = roundedBox(2.6, 0.02, 0.5, 0.02, 1);
      stripe.translate(cx, Y.marking + 0.002, z);
      zebra.push(stripe);
    }
  }
  w.add(mergeGeometries(zebra), M.asphaltLine(), { cast: false, parent: g });

  // jalur tanah menuju sawah & area belakang
  const dirt = (x, z, ww, dd, rot = 0) => {
    const geo = new THREE.PlaneGeometry(ww, dd, 1, 1);
    geo.rotateX(-Math.PI / 2);
    uvScale(geo, ww * 0.5, dd * 0.5);
    const mesh = new THREE.Mesh(geo, M.dirt());
    mesh.position.set(x, Y.dirt, z);
    mesh.rotation.y = rot;
    mesh.receiveShadow = true;
    g.add(mesh);
  };
  dirt(-13, -19, 5.6, 7);
  dirt(2, -19.4, 44, 2.6);
  dirt(-30, -10.4, 3, 4);
  dirt(22, 12.6, 20, 1.6);

  w.group.add(g);
  return g;
}

/* ============================================================================
 * 3. Sungai, jembatan, dermaga
 * ========================================================================== */
function buildRiver(w) {
  const g = new THREE.Group();
  g.name = 'river';
  const { river, bridge, roadNS } = MAP;
  const W = MAP.island.w;
  const midZ = (river.z0 + river.z1) / 2;

  // dasar sungai
  g.add(plane(W, river.z1 - river.z0, M.rock(), { z: midZ, y: river.y - 0.42, uvPerMeter: 0.4 }));
  // tebing (slope) utara & selatan
  const northBank = rampStrip(-W / 2, W / 2, river.z0, river.z0 + 1.1, 0, river.y - 0.3);
  const southBank = rampStrip(-W / 2, W / 2, river.z1, river.z1 - 1.1, 0, river.y - 0.3);
  uvScale(northBank, 24, 2);
  uvScale(southBank, 24, 2);
  w.add(northBank, M.soil(), { receive: true, cast: false, parent: g });
  w.add(southBank, M.soil(), { receive: true, cast: false, parent: g });
  // batu tepi
  const stoneRng = w.rng;
  for (let i = 0; i < 40; i++) {
    const x = stoneRng.range(-W / 2 + 2, W / 2 - 2);
    const z = stoneRng() < 0.5 ? river.z0 - 0.25 + stoneRng.range(-0.3, 0.3) : river.z1 + 0.25 + stoneRng.range(-0.3, 0.3);
    const geo = blobGeometry(stoneRng.range(0.28, 0.55), 1, 0.3, i + 11, 0.75);
    w.add(geo, M.rock(), { x, y: 0.02, z, cast: true, parent: g });
  }

  // air
  const water = plane(W - 1, river.z1 - river.z0 - 1.2, M.water(), { z: midZ, y: river.y, uvPerMeter: 0.16 });
  water.receiveShadow = true;
  g.add(water);
  w.waterMaterials.push(M.water());

  // jembatan kayu pada jalan utara-selatan
  const bw = bridge.w;
  const deck = roundedBoxUV(bw, 0.34, 5.4, 0.08, 2, 0.9);
  w.add(deck, M.wood(), { x: bridge.x, y: 0.05, z: midZ, parent: g });
  // pijakan batu
  for (const zs of [-1, 1]) {
    w.add(roundedBox(bw + 0.4, 1.6, 0.9, 0.12, 2), M.concrete(), {
      x: bridge.x, y: -0.4, z: midZ + zs * 2.4, parent: g,
    });
  }
  // pagar
  const railGeos = [];
  for (const side of [-1, 1]) {
    const rx = bridge.x + side * (bw / 2 - 0.12);
    for (let i = 0; i <= 4; i++) {
      const z = midZ - 2.5 + i * 1.25;
      const post = roundedBox(0.14, 1.0, 0.14, 0.04, 2);
      post.translate(rx, 0.5, z);
      railGeos.push(post);
    }
    const rail = roundedBox(0.12, 0.12, 5.2, 0.05, 2);
    rail.translate(rx, 0.95, midZ);
    railGeos.push(rail);
    const rail2 = roundedBox(0.09, 0.09, 5.2, 0.04, 2);
    rail2.translate(rx, 0.55, midZ);
    railGeos.push(rail2);
    w.block(rx, midZ, 0.4, 5.4);
  }
  w.add(mergeGeometries(railGeos), M.woodDark(), { parent: g });

  // dermaga kecil untuk memancing (x = 3)
  const dockGeos = [];
  for (let i = 0; i < 6; i++) {
    const plank = roundedBox(3.4, 0.1, 0.42, 0.03, 1);
    plank.translate(3, 0.12, river.z0 - 1.4 + i * 0.5);
    dockGeos.push(plank);
  }
  for (const dx of [-1.4, 1.4]) {
    const post = roundedBox(0.16, 1.2, 0.16, 0.04, 2);
    post.translate(3 + dx, -0.25, river.z0 + 0.9);
    dockGeos.push(post);
  }
  const railing = roundedBox(0.1, 0.1, 2.9, 0.04, 2);
  railing.translate(3 + 1.6, 0.72, river.z0 - 0.2);
  dockGeos.push(railing);
  w.add(mergeGeometries(dockGeos), M.woodLight(), { parent: g, y: 0.0 });

  // perahu kecil
  const boat = new THREE.Group();
  const hull = new THREE.CapsuleGeometry(0.42, 2.2, 4, 10, Math.PI);
  hull.rotateZ(Math.PI / 2);
  hull.rotateY(Math.PI / 2);
  hull.scale(1, 0.55, 1);
  const hullMesh = new THREE.Mesh(hull, M.wood());
  hullMesh.castShadow = true;
  boat.add(hullMesh);
  const inner = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.7, 4, 8, Math.PI), M.woodDark());
  inner.rotateZ(Math.PI / 2); inner.rotateY(Math.PI / 2); inner.scale.set(1, 0.5, 1);
  inner.position.y = 0.06;
  boat.add(inner);
  boat.position.set(8.2, river.y + 0.2, 26.6);
  boat.rotation.y = 0.3;
  g.add(boat);
  w.blockCircle(8.2, 26.6, 1.6);

  // rumput liar di tepi air
  const reedMat = M.leafDark();
  const reedGeos = [];
  for (let i = 0; i < 60; i++) {
    const x = w.rng.range(-38, 38);
    if (Math.abs(x - bridge.x) < 5) continue;
    const z = w.rng() < 0.5 ? river.z0 + w.rng.range(-0.1, 0.7) : river.z1 - w.rng.range(-0.7, 0.1);
    const h = w.rng.range(0.5, 1.15);
    const blade = new THREE.ConeGeometry(0.055, h, 3);
    blade.translate(x, h / 2 + 0.02, z);
    blade.rotateZ(w.rng.range(-0.2, 0.2));
    reedGeos.push(blade);
  }
  w.add(mergeGeometries(reedGeos), reedMat, { parent: g, cast: false });

  // batu besar di air
  for (const [rx, rz, s] of [[-6, 27.8, 0.9], [15, 25.8, 1.1], [-24, 26.4, 0.8], [24, 28.2, 1.0]]) {
    w.add(blobGeometry(s, 1, 0.35, rx + rz, 0.8), M.rock(), { x: rx, y: river.y + 0.1, z: rz, parent: g });
  }

  w.group.add(g);
  return g;
}

/* ============================================================================
 * 4. Sawah bertingkat
 * ========================================================================== */
function buildRiceFields(w) {
  const g = new THREE.Group();
  g.name = 'sawah';
  const { sawah } = MAP;
  const width = sawah.x1 - sawah.x0;
  const cx = (sawah.x0 + sawah.x1) / 2;
  const levels = [
    { z0: -21, z1: -24.8, y: 0.24 },
    { z0: -24.8, z1: -28.6, y: 0.52 },
    { z0: -28.6, z1: -33, y: 0.8 },
  ];
  const tuftGeoBase = (() => {
    const blades = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const h = 0.36 + (i % 3) * 0.08;
      const blade = new THREE.ConeGeometry(0.045, h, 3);
      blade.translate(Math.cos(a) * 0.07, h / 2, Math.sin(a) * 0.07);
      blade.rotateZ(Math.cos(a) * 0.28);
      blade.rotateX(Math.sin(a) * 0.28);
      blades.push(blade);
    }
    return mergeGeometries(blades);
  })();

  for (let li = 0; li < levels.length; li++) {
    const lv = levels[li];
    const depth = Math.abs(lv.z1 - lv.z0);
    const cz = (lv.z0 + lv.z1) / 2;

    // dinding tanah (tanggul)
    w.add(roundedBoxUV(width, lv.y + 0.5, depth, 0.12, 2, 0.35), M.soil(), {
      x: cx, y: lv.y - (lv.y + 0.5) / 2 + 0.02, z: cz, parent: g,
    });
    // muka tanggul depan
    w.add(roundedBoxUV(width, 0.4, 0.34, 0.09, 2, 0.6), M.soilDark(), {
      x: cx, y: lv.y - 0.12, z: lv.z0 + 0.1, parent: g,
    });
    // air sawah
    const water = plane(width - 0.7, depth - 0.7, M.waterDeep(), { x: cx, y: lv.y + 0.012, z: cz, uvPerMeter: 0.2 });
    water.receiveShadow = true;
    g.add(water);

    // rumpun padi
    const tufts = [];
    const rows = Math.floor((depth - 0.8) / 0.62);
    const cols = Math.floor((width - 1.0) / 0.62);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (w.rng() < 0.12) continue;
        const tx = sawah.x0 + 0.7 + c * 0.62 + (r % 2 ? 0.2 : 0);
        const tz = lv.z0 + 0.6 + r * 0.62;
        const tuft = tuftGeoBase.clone();
        const s = 1.15 + w.rng() * 0.4;
        tuft.scale(s, s, s);
        tuft.rotateY(w.rng() * Math.PI);
        tuft.translate(tx, lv.y + 0.04, tz);
        tufts.push(tuft);
      }
    }
    if (tufts.length) w.add(mergeGeometries(tufts), M.rice(), { parent: g, cast: false, receive: false });

    // pematang (jalan setapak) di sisi barat
    if (li === 0) {
      const bund = roundedBox(0.7, lv.y + 0.12, depth + 0.4, 0.06, 2);
      w.add(bund, M.dirt(), { x: sawah.x0 - 0.1, y: (lv.y + 0.12) / 2, z: cz, parent: g });
    }
  }

  // saung (gubuk petani) di pematang atas
  const saung = new THREE.Group();
  const saungPosts = [];
  for (const [px, pz] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) {
    const post = roundedBox(0.12, 1.9, 0.12, 0.03, 2);
    post.translate(px, 0.95, pz);
    saungPosts.push(post);
  }
  const floorSlab = roundedBox(2.3, 0.14, 2.3, 0.05, 2);
  floorSlab.translate(0, 0.16, 0);
  saungPosts.push(floorSlab);
  const saungBody = new THREE.Mesh(mergeGeometries(saungPosts), M.woodDark());
  saungBody.castShadow = true; saungBody.receiveShadow = true;
  saung.add(saungBody);
  const roofGeo = new THREE.ConeGeometry(2.3, 1.1, 4, 1);
  roofGeo.rotateY(Math.PI / 4);
  const saungRoof = new THREE.Mesh(roofGeo, M.thatch());
  saungRoof.position.y = 2.15;
  saungRoof.castShadow = true;
  saung.add(saungRoof);
  saung.position.set(32, 0.8, -30.2);
  g.add(saung);
  w.block(32, -30.2, 2.6, 2.6);

  w.group.add(g);
  return g;
}

/* ============================================================================
 * 5. Taman kota: kolam + jalur
 * ========================================================================== */
function buildParkBase(w) {
  const g = new THREE.Group();
  g.name = 'park-base';
  const { park, pond } = MAP;

  // hamparan rumput lebih rapi + jalur setapak melingkar
  const lawn = new THREE.Mesh(flatShapeMesh(roundedRectShape(park.w, park.d, 3), 12), M.grassLight());
  lawn.position.set(park.x, Y.patch + 0.002, park.z);
  lawn.receiveShadow = true;
  g.add(lawn);

  const pathGeo = new THREE.RingGeometry(6.2, 7.4, 44, 1);
  pathGeo.rotateX(-Math.PI / 2);
  uvScale(pathGeo, 6, 6);
  const path = new THREE.Mesh(pathGeo, M.dirt());
  path.position.set(park.x, Y.dirt + 0.004, park.z);
  path.receiveShadow = true;
  g.add(path);

  // kolam
  const water = new THREE.Mesh(new THREE.CircleGeometry(pond.r, 36), M.water());
  water.rotation.x = -Math.PI / 2;
  water.position.set(pond.x, 0.06, pond.z);
  water.receiveShadow = true;
  g.add(water);
  const rim = new THREE.Mesh(new THREE.RingGeometry(pond.r - 0.05, pond.r + 0.5, 36), M.rock());
  rim.rotation.x = -Math.PI / 2;
  rim.position.set(pond.x, 0.08, pond.z);
  rim.receiveShadow = true;
  g.add(rim);
  // batu hias di tepi kolam
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.2;
    const r = pond.r + 0.55;
    w.add(blobGeometry(w.rng.range(0.22, 0.4), 1, 0.3, i + 5, 0.7), M.rock(), {
      x: pond.x + Math.cos(a) * r, y: 0.1, z: pond.z + Math.sin(a) * r, parent: g,
    });
  }
  // dermaga pancing kecil
  const pier = [];
  for (let i = 0; i < 4; i++) {
    const plank = roundedBox(0.5, 0.08, 1.5, 0.03, 1);
    plank.translate(-1.1 + i * 0.62, 0.16, -pond.r + 0.1);
    pier.push(plank);
  }
  const brace = roundedBox(2.4, 0.1, 0.14, 0.04, 2);
  brace.translate(0, 0.42, -pond.r - 0.4);
  pier.push(brace);
  w.add(mergeGeometries(pier), M.woodLight(), { x: pond.x, z: pond.z, parent: g });

  w.group.add(g);
  return g;
}

/* ============================================================================
 * 6. Latar: bukit, gunung, awan, burung
 * ========================================================================== */
function buildBackdrop(w) {
  const g = new THREE.Group();
  g.name = 'backdrop';

  // bukit dekat (di luar pulau, utara & timur)
  const hillGeo = (radius, height, squash = 1) => {
    const geo = blobGeometry(radius, 2, 0.22, radius * 7, 1);
    geo.scale(1, height / radius, squash);
    return geo;
  };
  const hills = [
    { x: -46, z: -46, r: 15, h: 9 }, { x: -20, z: -52, r: 18, h: 12 }, { x: 12, z: -50, r: 16, h: 10 },
    { x: 44, z: -44, r: 14, h: 8 }, { x: 56, z: -18, r: 13, h: 7 }, { x: -56, z: -22, r: 12, h: 6 },
  ];
  for (const h of hills) {
    w.add(hillGeo(h.r, h.h, 0.9), M.grassDark(), { x: h.x, y: -3, z: h.z, cast: false, receive: false, parent: g });
  }

  // gunung jauh (silhouette kebiruan)
  const mountain = (x, z, r, h, mat) => {
    const geo = new THREE.ConeGeometry(r, h, 7, 3);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
      const k = 0.85 + ((Math.sin(px * 0.7) + Math.cos(pz * 0.9)) * 0.5) * 0.22;
      pos.setXYZ(i, px * k, py, pz * k);
    }
    geo.computeVertexNormals();
    geo.translate(x, h / 2 - 4, z);
    w.add(geo, mat, { cast: false, receive: false, parent: g });
  };
  mountain(-70, -80, 26, 30, M.farMountain());
  mountain(-30, -92, 32, 38, M.farMountain());
  mountain(16, -88, 28, 32, M.farMountain());
  mountain(62, -76, 24, 26, M.mountain());
  mountain(86, -30, 20, 20, M.mountain());

  w.group.add(g);
  return g;
}

function buildSky(w) {
  const g = new THREE.Group();
  g.name = 'sky-props';
  const cloudMat = new THREE.MeshBasicMaterial({
    map: cloudTex().map, transparent: true, depthWrite: false, opacity: 0.9,
    color: 0xffffff, fog: false,
  });
  w.clouds = [];
  for (let i = 0; i < 9; i++) {
    const s = w.rng.range(14, 30);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(s, s * 0.6), cloudMat);
    mesh.position.set(w.rng.range(-70, 70), w.rng.range(14, 30), w.rng.range(-70, 40));
    mesh.rotation.y = w.rng.range(-0.4, 0.4);
    mesh.renderOrder = -1;
    mesh.userData.noPreview = true;
    g.add(mesh);
    w.clouds.push({ mesh, speed: w.rng.range(0.12, 0.42), baseX: mesh.position.x });
  }

  // burung: V kecil yang berputar
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x3b3a3a, fog: false });
  w.birds = [];
  const birdGeo = new THREE.BufferGeometry();
  birdGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    -0.5, 0.1, 0, 0, 0, 0.16, 0, -0.02, -0.1,
  ], 3));
  birdGeo.computeVertexNormals();
  for (let i = 0; i < 7; i++) {
    const bird = new THREE.Mesh(birdGeo, birdMat);
    bird.scale.setScalar(w.rng.range(0.7, 1.3));
    g.add(bird);
    w.birds.push({
      mesh: bird,
      radius: w.rng.range(14, 30),
      height: w.rng.range(10, 18),
      speed: w.rng.range(0.08, 0.18) * (w.rng() < 0.5 ? 1 : -1),
      phase: w.rng() * Math.PI * 2,
      cx: w.rng.range(-20, 20),
      cz: w.rng.range(-24, 8),
    });
  }

  w.group.add(g);
  return g;
}

/* ============================================================================
 * Entri utama
 * ========================================================================== */
export function buildTerrain(w) {
  buildIsland(w);
  buildRoads(w);
  buildRiver(w);
  buildRiceFields(w);
  buildParkBase(w);
  buildBackdrop(w);
  buildSky(w);
  return w.group;
}

export { Y as TERRAIN_Y };
