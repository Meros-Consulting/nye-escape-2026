"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { ArMarkerPose } from "@/lib/ar-pose";
import type { StoryArcId, StoryRewardItem } from "@/types/game";

interface ArTablePropCanvasProps {
  storyId: StoryArcId;
  accentHex: string;
  secondaryHex: string;
  reward: StoryRewardItem;
  allCollectedRewards?: StoryRewardItem[];
  showAllCluster?: boolean;
  /** Strict QR 6DOF pose — 3D props ONLY appear when locked onto a room QR code / AR Coaster */
  markerPose: ArMarkerPose | null;
  synthesizePulse: number;
}

function createCryoVialLabelTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 512, 256);
    const x = 86;
    const y = 16;
    const w = 340;
    const h = 224;

    ctx.fillStyle = "rgba(218, 250, 228, 0.94)";
    ctx.strokeStyle = "#18261E";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#132219";
    ctx.font = "900 40px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Cryo-Vial", 256, 76);
    ctx.font = "900 38px system-ui, -apple-system, sans-serif";
    ctx.fillText("Alpha", 256, 118);

    ctx.strokeStyle = "#1D3326";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 28, 134);
    ctx.lineTo(x + w - 28, 134);
    ctx.stroke();

    const bx = x + 36;
    const by = 148;
    ctx.fillStyle = "#17281E";
    ctx.beginPath();
    ctx.roundRect(bx, by, 64, 68, 10);
    ctx.fill();

    ctx.fillStyle = "#4ADE80";
    ctx.beginPath();
    ctx.moveTo(bx + 38, by + 10);
    ctx.lineTo(bx + 18, by + 38);
    ctx.lineTo(bx + 33, by + 38);
    ctx.lineTo(bx + 25, by + 58);
    ctx.lineTo(bx + 47, by + 30);
    ctx.lineTo(bx + 32, by + 30);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#1D3326";
    ctx.textAlign = "left";
    ctx.font = "bold 20px monospace";
    ctx.fillText("BIO-01 // CDC", bx + 80, by + 26);
    ctx.font = "bold 17px monospace";
    ctx.fillText("SUB-ZERO BASE", bx + 80, by + 48);
    ctx.fillText("STRAIN: NYE-26", bx + 80, by + 66);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createSteampunkDialTexture(kind: "radar" | "gauge"): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    if (kind === "radar") {
      ctx.fillStyle = "#081C12";
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = "#34D399";
      ctx.lineWidth = 3;
      ctx.strokeRect(6, 6, 116, 116);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(64, 64, 42, 0, Math.PI * 2);
      ctx.moveTo(12, 64);
      ctx.lineTo(116, 64);
      ctx.moveTo(64, 12);
      ctx.lineTo(64, 116);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#F5E6C4";
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = "#5C3D1E";
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, 120, 120);
      ctx.strokeStyle = "#1F2937";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(64, 88, 44, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.strokeStyle = "#DC2626";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(64, 88);
      ctx.lineTo(88, 46);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createRomanClockTexture(accentHex: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(256, 256, 232, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(256, 256, 178, 0, Math.PI * 2);
    ctx.stroke();

    const numerals = [
      "XII",
      "I",
      "II",
      "III",
      "IV",
      "V",
      "VI",
      "VII",
      "VIII",
      "IX",
      "X",
      "XI",
    ];
    ctx.fillStyle = accentHex;
    ctx.font = "bold 30px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    numerals.forEach((num, idx) => {
      const ang = (idx / 12) * Math.PI * 2 - Math.PI / 2;
      const rx = 256 + Math.cos(ang) * 205;
      const ry = 256 + Math.sin(ang) * 205;
      ctx.fillText(num, rx, ry);
    });
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createHologramBadgeSprite(
  topTag: string,
  title: string,
  accentHex: string,
  bgHex = "rgba(15, 20, 26, 0.90)",
): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 152;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = bgHex;
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(14, 14, 484, 124, 20);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accentHex;
    ctx.font = "900 24px monospace";
    ctx.textAlign = "center";
    ctx.fillText(topTag, 256, 56);

    ctx.fillStyle = "#F8FAFC";
    ctx.font = "900 33px system-ui, -apple-system, sans-serif";
    ctx.fillText(title.slice(0, 26), 256, 106);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.85, 0.55, 1);
  return sprite;
}

/**
 * Helper to build a powder-coated blue steel stillage unit (four corner posts,
 * flared pyramid stacking feet, solid steel base deck, and optional mesh/solid sides).
 */
function createBlueStillageBox(params: {
  width: number;
  height: number;
  depth: number;
  steelMat: THREE.Material;
  meshMat?: THREE.Material;
  solidWalls?: boolean;
}): THREE.Group {
  const g = new THREE.Group();
  const { width, height, depth, steelMat, meshMat, solidWalls } = params;

  // Solid base deck
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.06, depth),
    steelMat,
  );
  deck.position.y = 0.08;
  g.add(deck);

  // 4 square corner posts + flared pyramid stacking feet!
  const hw = width / 2 - 0.04;
  const hd = depth / 2 - 0.04;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.065, height, 0.065),
        steelMat,
      );
      post.position.set(sx * hw, height / 2 + 0.08, sz * hd);
      g.add(post);

      // Flared pyramid stacking footcup
      const foot = new THREE.Mesh(
        new THREE.ConeGeometry(0.085, 0.09, 4).rotateY(Math.PI / 4),
        steelMat,
      );
      foot.position.set(sx * hw, 0.045, sz * hd);
      g.add(foot);
    }
  }

  if (solidWalls) {
    const wallH = height * 0.72;
    const frontBackGeo = new THREE.BoxGeometry(width - 0.06, wallH, 0.035);
    const sideGeo = new THREE.BoxGeometry(0.035, wallH, depth - 0.06);
    for (const sz of [-1, 1]) {
      const w = new THREE.Mesh(frontBackGeo, steelMat);
      w.position.set(0, wallH / 2 + 0.1, sz * hd);
      g.add(w);
    }
    for (const sx of [-1, 1]) {
      const w = new THREE.Mesh(sideGeo, steelMat);
      w.position.set(sx * hw, wallH / 2 + 0.1, 0);
      g.add(w);
    }
  } else if (meshMat) {
    const cage = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.05, height * 0.82, depth - 0.05),
      meshMat,
    );
    cage.position.y = (height * 0.82) / 2 + 0.1;
    g.add(cage);
  }

  return g;
}

/**
 * Builds scenario-authentic 3D QR Props across all 6 Story Arcs AND all 4 Acts (24 unique 3D props!).
 */
function buildStoryArtifactGroup(
  storyId: StoryArcId,
  reward: StoryRewardItem,
  accentColor: THREE.Color,
  secondaryColor: THREE.Color,
  withLabel = true,
): {
  root: THREE.Group;
  animate: (t: number, pulseBoost: number) => void;
} {
  const root = new THREE.Group();

  const slateMetalMat = new THREE.MeshStandardMaterial({
    color: 0x2b3640,
    metalness: 0.62,
    roughness: 0.38,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x151b22,
    metalness: 0.72,
    roughness: 0.34,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a146,
    metalness: 0.82,
    roughness: 0.22,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xb86b35,
    metalness: 0.76,
    roughness: 0.28,
  });
  const velvetCrimsonMat = new THREE.MeshStandardMaterial({
    color: 0x5c1124,
    roughness: 0.88,
    metalness: 0.05,
  });
  const darkVelvetMat = new THREE.MeshStandardMaterial({
    color: 0x161821,
    roughness: 0.9,
  });

  const shadowMesh = new THREE.Mesh(
    new THREE.CircleGeometry(0.9, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.44,
    }),
  );
  shadowMesh.position.y = 0.005;
  root.add(shadowMesh);

  const baseRing = new THREE.Mesh(
    new THREE.RingGeometry(
      0.66,
      0.76,
      storyId === "spy-cipher" ? 6 : storyId === "stillageddon" ? 4 : 48,
    ).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: accentColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.86,
    }),
  );
  baseRing.position.y = 0.02;
  root.add(baseRing);

  const animCallbacks: Array<(t: number, boost: number) => void> = [];

  // ============================================================================
  // 1. ZOMBIE OUTBREAK ("Containment Zero")
  // ============================================================================
  if (storyId === "zombie-outbreak") {
    if (reward.actNumber === 1) {
      const pedestalBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.54, 0.64, 0.22, 24),
        slateMetalMat,
      );
      pedestalBase.position.y = 0.11;
      root.add(pedestalBase);

      const frontDialRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.13, 0.024, 12, 28),
        new THREE.MeshBasicMaterial({ color: 0x4ade80 }),
      );
      frontDialRing.position.set(0, 0.12, 0.57);
      root.add(frontDialRing);

      const vialAssembly = new THREE.Group();
      vialAssembly.position.y = 0.98;
      root.add(vialAssembly);

      const neonSerumMat = new THREE.MeshStandardMaterial({
        color: 0x39ff7a,
        emissive: new THREE.Color(0x22e55e),
        emissiveIntensity: 1.05,
        roughness: 0.18,
      });
      vialAssembly.add(
        new THREE.Mesh(
          new THREE.CylinderGeometry(0.35, 0.35, 1.12, 32),
          neonSerumMat,
        ),
        new THREE.Mesh(
          new THREE.CylinderGeometry(0.39, 0.39, 1.18, 32),
          new THREE.MeshPhysicalMaterial({
            color: 0xd9ffe8,
            transparent: true,
            opacity: 0.3,
            roughness: 0.08,
            transmission: 0.6,
          }),
        ),
      );

      const labelCyl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.396, 0.396, 0.66, 36, 1, true),
        new THREE.MeshBasicMaterial({
          map: createCryoVialLabelTexture(),
          transparent: true,
          side: THREE.DoubleSide,
        }),
      );
      labelCyl.rotation.y = -Math.PI / 2;
      labelCyl.position.y = 0.02;
      vialAssembly.add(labelCyl);

      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const strut = new THREE.Mesh(
          new THREE.BoxGeometry(0.055, 1.22, 0.065),
          darkIronMat,
        );
        strut.position.set(Math.cos(ang) * 0.405, 0, Math.sin(ang) * 0.405);
        strut.rotation.y = -ang;
        vialAssembly.add(strut);
      }

      const topFlange = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.43, 0.15, 24),
        slateMetalMat,
      );
      topFlange.position.y = 0.64;
      const topCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.36, 0.14, 20),
        darkIronMat,
      );
      topCollar.position.y = 0.77;
      const topValve = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.2, 0.11, 12),
        slateMetalMat,
      );
      topValve.position.y = 0.88;
      const botFlange = new THREE.Mesh(
        new THREE.CylinderGeometry(0.43, 0.46, 0.18, 24),
        darkIronMat,
      );
      botFlange.position.y = -0.64;
      vialAssembly.add(topFlange, topCollar, topValve, botFlange);

      const iceMat = new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        emissive: new THREE.Color(0x93c5fd),
        emissiveIntensity: 0.3,
        roughness: 0.15,
      });
      for (let i = 0; i < 7; i++) {
        const ang = (i / 7) * Math.PI * 2 + 0.2;
        const len = 0.14 + (i % 3) * 0.07;
        const icicle = new THREE.Mesh(
          new THREE.ConeGeometry(0.036, len, 6),
          iceMat,
        );
        icicle.rotation.x = Math.PI;
        icicle.position.set(
          Math.cos(ang) * 0.43,
          0.56 - len / 2,
          Math.sin(ang) * 0.43,
        );
        vialAssembly.add(icicle);
      }

      const vaporPuffs: THREE.Mesh[] = [];
      const puffMat = new THREE.MeshStandardMaterial({
        color: 0xd1fae5,
        transparent: true,
        opacity: 0.48,
        roughness: 0.9,
      });
      for (let i = 0; i < 8; i++) {
        const puff = new THREE.Mesh(
          new THREE.SphereGeometry(0.11 + (i % 3) * 0.04, 12, 12),
          puffMat,
        );
        vialAssembly.add(puff);
        vaporPuffs.push(puff);
      }

      animCallbacks.push((t, boost) => {
        vialAssembly.position.y = 0.98 + Math.sin(t * 2.0) * 0.045 + boost * 0.16;
        vialAssembly.rotation.y = Math.sin(t * 0.95) * 0.42 + boost * Math.PI * 2;
        vaporPuffs.forEach((puff, idx) => {
          const ang = t * 0.7 + (idx / 8) * Math.PI * 2;
          const r = 0.48 + Math.sin(t * 1.5 + idx) * 0.08;
          puff.position.set(
            Math.cos(ang) * r,
            -0.58 + Math.sin(t * 2 + idx) * 0.08,
            Math.sin(ang) * r,
          );
        });
      });
    } else if (reward.actNumber === 2) {
      const panelGroup = new THREE.Group();
      panelGroup.position.y = 0.95;
      root.add(panelGroup);
      panelGroup.add(
        new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.86, 0.34), slateMetalMat),
      );
      const keyholePlate = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.24, 0.06, 24).rotateX(Math.PI / 2),
        brassMat,
      );
      keyholePlate.position.z = 0.18;
      panelGroup.add(keyholePlate);

      const traceMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const trace = new THREE.Mesh(
          new THREE.BoxGeometry(0.36, 0.028, 0.02),
          traceMat,
        );
        trace.position.set(Math.cos(ang) * 0.36, Math.sin(ang) * 0.26, 0.185);
        trace.rotation.z = ang;
        panelGroup.add(trace);
      }

      const keyGroup = new THREE.Group();
      keyGroup.position.set(0, 0, 0.42);
      panelGroup.add(keyGroup);
      keyGroup.add(
        new THREE.Mesh(
          new THREE.CylinderGeometry(0.038, 0.038, 0.58, 16).rotateX(Math.PI / 2),
          brassMat,
        ),
      );
      const keyBow = new THREE.Mesh(
        new THREE.TorusGeometry(0.16, 0.042, 14, 28),
        brassMat,
      );
      keyBow.position.z = 0.34;
      const keyTeeth = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.15, 0.14),
        brassMat,
      );
      keyTeeth.position.set(0, -0.09, -0.16);
      keyGroup.add(keyBow, keyTeeth);

      animCallbacks.push((t, boost) => {
        panelGroup.position.y = 0.95 + Math.sin(t * 1.9) * 0.05;
        panelGroup.rotation.y = Math.sin(t * 0.8) * 0.35;
        keyGroup.rotation.z = Math.sin(t * 1.8) * 0.65 + boost * Math.PI;
      });
    } else if (reward.actNumber === 3) {
      const consoleGroup = new THREE.Group();
      consoleGroup.position.y = 0.34;
      root.add(consoleGroup);
      consoleGroup.add(
        new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.52, 0.78), slateMetalMat),
      );
      const frontPipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.042, 1.24, 14).rotateZ(Math.PI / 2),
        copperMat,
      );
      frontPipe.position.set(0, -0.14, 0.43);
      const topDome = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.38, 0.12, 24),
        brassMat,
      );
      topDome.position.y = 0.31;
      const lens = new THREE.Mesh(
        new THREE.CircleGeometry(0.27, 28).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xf5c451 }),
      );
      lens.position.y = 0.375;
      consoleGroup.add(frontPipe, topDome, lens);

      const leftScope = new THREE.Mesh(
        new THREE.PlaneGeometry(0.28, 0.24),
        new THREE.MeshBasicMaterial({ map: createSteampunkDialTexture("radar") }),
      );
      leftScope.position.set(-0.36, 0.06, 0.396);
      const centerChip = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.22, 0.04),
        new THREE.MeshStandardMaterial({
          color: 0x34d399,
          emissive: new THREE.Color(0x34d399),
          emissiveIntensity: 0.9,
        }),
      );
      centerChip.position.set(0, 0.04, 0.395);
      const rightGauge = new THREE.Mesh(
        new THREE.PlaneGeometry(0.28, 0.24),
        new THREE.MeshBasicMaterial({ map: createSteampunkDialTexture("gauge") }),
      );
      rightGauge.position.set(0.36, 0.06, 0.396);
      consoleGroup.add(leftScope, centerChip, rightGauge);

      const dnaGroup = new THREE.Group();
      dnaGroup.position.y = 1.38;
      root.add(dnaGroup);
      const strandSphereGeo = new THREE.SphereGeometry(0.052, 12, 12);
      const dnaGoldMat = new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: new THREE.Color(0xf59e0b),
        emissiveIntensity: 1.1,
      });
      for (let i = 0; i < 14; i++) {
        const frac = i / 13 - 0.5;
        const y = frac * 1.2;
        const theta = frac * Math.PI * 2.6;
        const r = 0.28;
        const nodeA = new THREE.Mesh(strandSphereGeo, dnaGoldMat);
        nodeA.position.set(Math.cos(theta) * r, y, Math.sin(theta) * r);
        const nodeB = new THREE.Mesh(strandSphereGeo, dnaGoldMat);
        nodeB.position.set(
          Math.cos(theta + Math.PI) * r,
          y,
          Math.sin(theta + Math.PI) * r,
        );
        const rung = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.018, r * 2, 8).rotateZ(Math.PI / 2),
          dnaGoldMat,
        );
        rung.position.y = y;
        rung.rotation.y = -theta;
        dnaGroup.add(nodeA, nodeB, rung);
      }

      animCallbacks.push((t, boost) => {
        consoleGroup.rotation.y = Math.sin(t * 0.65) * 0.25;
        dnaGroup.rotation.y = t * 1.65 + boost * 4;
      });
    } else {
      const turret = new THREE.Group();
      turret.position.y = 0.15;
      root.add(turret);

      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.56, 0.72, 20),
        brassMat,
      );
      body.position.y = 0.36;
      const glassCore = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.32, 0.55, 24),
        new THREE.MeshStandardMaterial({
          color: 0xfde047,
          emissive: new THREE.Color(0xf59e0b),
          emissiveIntensity: 1.2,
        }),
      );
      glassCore.position.y = 0.92;
      const crown = new THREE.Mesh(
        new THREE.ConeGeometry(0.4, 0.26, 16),
        copperMat,
      );
      crown.position.y = 1.32;
      turret.add(body, glassCore, crown);

      const sparks: THREE.Mesh[] = [];
      const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2;
        const pipe = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.055, 0.55, 10),
          copperMat,
        );
        pipe.position.set(Math.cos(ang) * 0.44, 0.85, Math.sin(ang) * 0.44);
        pipe.rotation.z = Math.cos(ang) * -0.35;
        pipe.rotation.x = Math.sin(ang) * 0.35;
        turret.add(pipe);
      }
      for (let i = 0; i < 32; i++) {
        const sp = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), sparkMat);
        turret.add(sp);
        sparks.push(sp);
      }

      animCallbacks.push((t, boost) => {
        turret.rotation.y = t * 0.65 + boost * 3;
        sparks.forEach((sp, idx) => {
          const cycle = (t * 0.7 + idx / 32) % 1;
          const ang = idx * 1.1 + t * 2.2;
          const r = 0.18 + cycle * 0.75;
          sp.position.set(Math.cos(ang) * r, 1.2 + cycle * 0.85, Math.sin(ang) * r);
          sp.scale.setScalar(1.2 - cycle * 0.7);
        });
      });
    }
  }

  // ============================================================================
  // 2. SPY ESPIONAGE ("Operation: Midnight Cipher")
  // ============================================================================
  else if (storyId === "spy-cipher") {
    const cyanGlowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 1.0,
      transparent: true,
      opacity: 0.9,
    });

    if (reward.actNumber === 1) {
      const cushion = new THREE.Mesh(
        new THREE.BoxGeometry(1.12, 0.18, 0.96),
        darkVelvetMat,
      );
      cushion.position.y = 0.09;
      root.add(cushion);

      const medallion = new THREE.Group();
      medallion.position.y = 1.02;
      root.add(medallion);
      medallion.add(
        new THREE.Mesh(
          new THREE.CylinderGeometry(0.58, 0.58, 0.14, 6).rotateX(Math.PI / 2),
          brassMat,
        ),
        new THREE.Mesh(
          new THREE.CylinderGeometry(0.47, 0.47, 0.155, 6).rotateX(Math.PI / 2),
          darkIronMat,
        ),
        new THREE.Mesh(
          new THREE.CylinderGeometry(0.21, 0.21, 0.18, 6).rotateX(Math.PI / 2),
          cyanGlowMat,
        ),
      );
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const spoke = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.032, 0.17),
          cyanGlowMat,
        );
        spoke.position.set(Math.cos(ang) * 0.32, Math.sin(ang) * 0.32, 0);
        spoke.rotation.z = ang;
        medallion.add(spoke);
      }

      animCallbacks.push((t, boost) => {
        medallion.position.y = 1.02 + Math.sin(t * 2.1) * 0.07 + boost * 0.18;
        medallion.rotation.y = t * 0.95 + boost * 3.5;
      });
    } else if (reward.actNumber === 2) {
      const deck = new THREE.Group();
      deck.position.y = 0.14;
      root.add(deck);
      deck.add(
        new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.22, 0.68), darkIronMat),
      );
      const lens = new THREE.Mesh(
        new THREE.CircleGeometry(0.2, 24).rotateX(-Math.PI / 2),
        cyanGlowMat,
      );
      lens.position.y = 0.115;
      deck.add(lens);

      const holoGroup = new THREE.Group();
      holoGroup.position.y = 0.92;
      root.add(holoGroup);
      const wireMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        wireframe: true,
        transparent: true,
        opacity: 0.78,
      });
      const mainHall = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.42, 0.52),
        wireMat,
      );
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(0.55, 0.28, 4).rotateY(Math.PI / 4),
        wireMat,
      );
      roof.position.y = 0.35;
      holoGroup.add(mainHall, roof);

      const orbitRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.68, 0.012, 8, 48).rotateX(Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xe5b85b }),
      );
      orbitRing.position.y = 0.44;
      holoGroup.add(orbitRing);

      animCallbacks.push((t, boost) => {
        holoGroup.rotation.y = t * 0.6 + boost * 2;
      });
    } else if (reward.actNumber === 3) {
      const cell = new THREE.Group();
      cell.position.y = 1.02;
      root.add(cell);
      const coreCyl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 0.96, 24),
        cyanGlowMat,
      );
      const topCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.35, 0.18, 24),
        brassMat,
      );
      topCap.position.y = 0.52;
      const botCap = topCap.clone();
      botCap.position.y = -0.52;
      cell.add(coreCyl, topCap, botCap);

      const empRings: THREE.Mesh[] = [];
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.45, 0.016, 10, 44).rotateX(Math.PI / 2),
          new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.75,
          }),
        );
        cell.add(ring);
        empRings.push(ring);
      }

      animCallbacks.push((t, boost) => {
        cell.position.y = 1.02 + Math.sin(t * 2.2) * 0.06;
        cell.rotation.y = t * 1.1 + boost * 4;
        empRings.forEach((ring, idx) => {
          const cycle = (t * 0.8 + idx / 3) % 1;
          ring.scale.setScalar(0.8 + cycle * 1.35);
          (ring.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - cycle);
        });
      });
    } else {
      const briefcase = new THREE.Group();
      briefcase.position.y = 0.14;
      root.add(briefcase);
      const baseCase = new THREE.Mesh(
        new THREE.BoxGeometry(1.22, 0.18, 0.82),
        darkIronMat,
      );
      const lidCase = new THREE.Mesh(
        new THREE.BoxGeometry(1.22, 0.78, 0.08),
        darkIronMat,
      );
      lidCase.position.set(0, 0.44, -0.38);
      lidCase.rotation.x = -0.18;
      briefcase.add(baseCase, lidCase);

      const masterCrest = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.38, 0),
        brassMat,
      );
      masterCrest.position.set(0, 0.92, 0.05);
      root.add(masterCrest);

      animCallbacks.push((t, boost) => {
        briefcase.rotation.y = Math.sin(t * 0.55) * 0.28;
        masterCrest.rotation.y = t * 1.5 + boost * 4;
      });
    }
  }

  // ============================================================================
  // 3. TIME RIFT ("The Midnight Anomaly")
  // ============================================================================
  else if (storyId === "time-rift") {
    const cyanCrystalMat = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: new THREE.Color(0x8b5cf6),
      emissiveIntensity: 0.85,
      metalness: 0.25,
      roughness: 0.1,
    });

    if (reward.actNumber === 1) {
      const riftGroup = new THREE.Group();
      riftGroup.position.y = 1.05;
      root.add(riftGroup);
      const riftMat = new THREE.MeshBasicMaterial({ color: 0x2e1065 });
      for (let i = 0; i < 9; i++) {
        const ang = (i / 9) * Math.PI * 2;
        const spike = new THREE.Mesh(
          new THREE.ConeGeometry(0.14, 0.72 + (i % 2) * 0.22, 4),
          riftMat,
        );
        spike.position.set(Math.cos(ang) * 0.35, Math.sin(ang) * 0.35, -0.14);
        spike.rotation.z = ang - Math.PI / 2;
        riftGroup.add(spike);
      }
      const shardGeo = new THREE.OctahedronGeometry(0.46, 0);
      shardGeo.scale(0.75, 1.38, 0.75);
      const shard = new THREE.Mesh(shardGeo, cyanCrystalMat);
      riftGroup.add(shard);
      animCallbacks.push((t, boost) => {
        riftGroup.position.y = 1.05 + Math.sin(t * 2.2) * 0.06 + boost * 0.16;
        shard.rotation.y = t * 1.3 + boost * 4;
      });
    } else if (reward.actNumber === 2) {
      const pillow = new THREE.Mesh(
        new THREE.BoxGeometry(1.08, 0.2, 0.94),
        velvetCrimsonMat,
      );
      pillow.position.y = 0.1;
      root.add(pillow);

      const clockHolo = new THREE.Mesh(
        new THREE.PlaneGeometry(1.52, 1.52),
        new THREE.MeshBasicMaterial({
          map: createRomanClockTexture("#22D3EE"),
          transparent: true,
          side: THREE.DoubleSide,
        }),
      );
      clockHolo.position.y = 1.08;
      root.add(clockHolo);

      const brassGear = new THREE.Group();
      brassGear.position.set(0, 1.08, 0.08);
      root.add(brassGear);
      brassGear.add(
        new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.055, 12, 36), brassMat),
      );
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        const tooth = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.11, 0.06),
          brassMat,
        );
        tooth.position.set(Math.cos(ang) * 0.42, Math.sin(ang) * 0.42, 0);
        tooth.rotation.z = ang;
        brassGear.add(tooth);
      }

      animCallbacks.push((t, boost) => {
        brassGear.rotation.z = t * 0.95 + boost * 3;
        clockHolo.rotation.z = -t * 0.25;
      });
    } else if (reward.actNumber === 3) {
      const caseBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.56, 0.56, 0.2, 32),
        brassMat,
      );
      caseBase.position.y = 0.1;
      root.add(caseBase);

      const armillary = new THREE.Group();
      armillary.position.y = 0.96;
      root.add(armillary);
      const ring1 = new THREE.Mesh(
        new THREE.TorusGeometry(0.54, 0.028, 12, 48),
        brassMat,
      );
      const ring2 = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.024, 12, 44),
        brassMat,
      );
      const ring3 = new THREE.Mesh(
        new THREE.TorusGeometry(0.3, 0.02, 12, 40),
        new THREE.MeshBasicMaterial({ color: 0x22d3ee }),
      );
      const coreOrb = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 16, 16),
        new THREE.MeshBasicMaterial({ color: 0x67e8f9 }),
      );
      armillary.add(ring1, ring2, ring3, coreOrb);

      animCallbacks.push((t, boost) => {
        ring1.rotation.y = t * 1.1 + boost * 3;
        ring2.rotation.x = t * 1.45;
        ring3.rotation.z = -t * 1.8;
      });
    } else {
      const watch = new THREE.Group();
      watch.position.y = 1.04;
      root.add(watch);
      watch.add(
        new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.07, 16, 48), brassMat),
      );
      const dialFace = new THREE.Mesh(
        new THREE.CircleGeometry(0.48, 36),
        new THREE.MeshBasicMaterial({
          map: createRomanClockTexture("#FDE047"),
          transparent: true,
          side: THREE.DoubleSide,
        }),
      );
      const minHand = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, 0.4, 0.03),
        new THREE.MeshBasicMaterial({ color: 0x67e8f9 }),
      );
      minHand.geometry.translate(0, 0.16, 0);
      minHand.position.z = 0.04;
      watch.add(dialFace, minHand);

      animCallbacks.push((t, boost) => {
        watch.rotation.y = Math.sin(t * 0.85) * 0.45 + boost * Math.PI * 2;
        minHand.rotation.z = -t * 1.8;
      });
    }
  }

  // ============================================================================
  // 4. GRAND HEIST ("The Velvet Vault")
  // ============================================================================
  else if (storyId === "grand-heist") {
    const goldGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 0.9,
      metalness: 0.65,
      roughness: 0.2,
    });

    if (reward.actNumber === 1) {
      const spoofer = new THREE.Group();
      spoofer.position.y = 1.02;
      root.add(spoofer);
      spoofer.add(
        new THREE.Mesh(
          new THREE.CylinderGeometry(0.56, 0.56, 0.16, 36).rotateX(Math.PI / 2),
          velvetCrimsonMat,
        ),
        new THREE.Mesh(
          new THREE.TorusGeometry(0.56, 0.055, 14, 48),
          brassMat,
        ),
      );
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const vein = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.035, 0.18),
          goldGlowMat,
        );
        vein.position.set(Math.cos(ang) * 0.34, Math.sin(ang) * 0.34, 0);
        vein.rotation.z = ang;
        spoofer.add(vein);
      }
      animCallbacks.push((t, boost) => {
        spoofer.rotation.y = Math.sin(t * 0.9) * 0.45;
        spoofer.rotation.z = t * 0.6 + boost * 3;
      });
    } else if (reward.actNumber === 2) {
      const cryptex = new THREE.Group();
      cryptex.position.y = 1.02;
      root.add(cryptex);
      const drums: THREE.Mesh[] = [];
      for (let i = 0; i < 5; i++) {
        const drum = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.28, 0.15, 12).rotateZ(Math.PI / 2),
          brassMat,
        );
        drum.position.x = (i - 2) * 0.18;
        cryptex.add(drum);
        drums.push(drum);
      }
      animCallbacks.push((t, boost) => {
        cryptex.rotation.y = Math.sin(t * 0.7) * 0.4;
        drums.forEach((d, idx) => {
          d.rotation.x = t * (idx % 2 === 0 ? 1.4 : -1.2) + boost * 4;
        });
      });
    } else if (reward.actNumber === 3) {
      const dialGroup = new THREE.Group();
      dialGroup.position.y = 1.05;
      root.add(dialGroup);
      const bezel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.48, 0.54, 0.18, 36).rotateX(Math.PI / 2),
        brassMat,
      );
      const knob = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.22, 0.28, 20).rotateX(Math.PI / 2),
        goldGlowMat,
      );
      dialGroup.add(bezel, knob);
      animCallbacks.push((t, boost) => {
        dialGroup.rotation.y = Math.sin(t * 0.8) * 0.35;
        knob.rotation.z = Math.sin(t * 2.2) * 1.4 + boost * 4;
      });
    } else {
      const pedestal = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 0.36, 0.92),
        velvetCrimsonMat,
      );
      pedestal.position.y = 0.18;
      root.add(pedestal);

      const diamondGroup = new THREE.Group();
      diamondGroup.position.y = 0.96;
      const gemMat = new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        emissive: new THREE.Color(0xfb7185),
        emissiveIntensity: 0.45,
        metalness: 0.1,
        roughness: 0.04,
        transmission: 0.78,
        ior: 2.42,
      });
      const pavilion = new THREE.Mesh(
        new THREE.ConeGeometry(0.44, 0.58, 8).rotateX(Math.PI),
        gemMat,
      );
      const crown = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.44, 0.2, 8),
        gemMat,
      );
      crown.position.y = 0.39;
      diamondGroup.add(pavilion, crown);
      root.add(diamondGroup);

      animCallbacks.push((t, boost) => {
        diamondGroup.rotation.y = t * 1.15 + boost * 4;
        diamondGroup.position.y = 0.96 + Math.sin(t * 2.2) * 0.06;
      });
    }
  }

  // ============================================================================
  // 5. DINO ESCAPE ("Apex Breach")
  // ============================================================================
  else if (storyId === "dino-escape") {
    const amberGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xf59e0b,
      emissive: new THREE.Color(0xd97706),
      emissiveIntensity: 0.65,
      roughness: 0.12,
      transmission: 0.55,
      transparent: true,
      opacity: 0.88,
    });
    const radarGreenMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });

    if (reward.actNumber === 1) {
      // Act 1: High-Voltage Amber Grid Isolation Key & 10,000V Sparking Insulators
      const breaker = new THREE.Group();
      breaker.position.y = 0.92;
      root.add(breaker);

      breaker.add(
        new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.48, 0.62), darkIronMat),
      );
      for (const side of [-0.28, 0.28]) {
        const coil = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.14, 0.52, 16),
          amberGlassMat,
        );
        coil.position.set(side, 0.48, 0);
        breaker.add(coil);
      }
      const arcBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 0.58, 8).rotateZ(Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xfef08a }),
      );
      arcBar.position.y = 0.72;
      breaker.add(arcBar);

      animCallbacks.push((t, boost) => {
        breaker.rotation.y = Math.sin(t * 0.75) * 0.45 + boost * 3;
        arcBar.visible = Math.sin(t * 18) > -0.3;
      });
    } else if (reward.actNumber === 2) {
      // Act 2: Seismic Motion Tracker Dish with Sweeping Green Raptor Radar
      const radar = new THREE.Group();
      radar.position.y = 0.85;
      root.add(radar);

      const screen = new THREE.Mesh(
        new THREE.CylinderGeometry(0.56, 0.58, 0.14, 32),
        darkIronMat,
      );
      screen.rotation.x = 0.55;
      const sweep = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.02, 0.04),
        radarGreenMat,
      );
      sweep.geometry.translate(0.22, 0, 0);
      sweep.position.set(0, 0.08, 0.04);
      sweep.rotation.x = 0.55;
      radar.add(screen, sweep);

      // 3 pulsing raptor heat blips
      for (let i = 0; i < 3; i++) {
        const blip = new THREE.Mesh(
          new THREE.SphereGeometry(0.045, 10, 10),
          new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
        );
        blip.position.set((i - 1) * 0.22, 0.14 + (i % 2) * 0.08, 0.12);
        radar.add(blip);
      }

      animCallbacks.push((t, boost) => {
        sweep.rotation.y = t * 2.8 + boost * 4;
        radar.position.y = 0.85 + Math.sin(t * 2) * 0.05;
      });
    } else if (reward.actNumber === 3) {
      // Act 3: Glowing Prehistoric Amber Sphere Encasing Golden Fossil DNA
      const amberOrb = new THREE.Group();
      amberOrb.position.y = 1.05;
      root.add(amberOrb);

      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.52, 28, 28),
        amberGlassMat,
      );
      const innerHelix = new THREE.Mesh(
        new THREE.TorusKnotGeometry(0.2, 0.045, 48, 10),
        new THREE.MeshBasicMaterial({ color: 0xfef08a }),
      );
      amberOrb.add(sphere, innerHelix);

      animCallbacks.push((t, boost) => {
        amberOrb.position.y = 1.05 + Math.sin(t * 2.1) * 0.06;
        amberOrb.rotation.y = t * 0.95 + boost * 4;
      });
    } else {
      // Act 4: Sector 9 Master Sonic Recall Beacon Tower
      const tower = new THREE.Group();
      tower.position.y = 0.15;
      root.add(tower);

      const mast = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 1.28, 4),
        slateMetalMat,
      );
      mast.position.y = 0.64;
      const emitter = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 18, 18),
        amberGlassMat,
      );
      emitter.position.y = 1.32;
      tower.add(mast, emitter);

      const sonicRings: THREE.Mesh[] = [];
      for (let i = 0; i < 3; i++) {
        const sr = new THREE.Mesh(
          new THREE.TorusGeometry(0.32, 0.016, 10, 40).rotateX(Math.PI / 2),
          radarGreenMat,
        );
        sr.position.y = 1.32;
        tower.add(sr);
        sonicRings.push(sr);
      }

      animCallbacks.push((t, boost) => {
        tower.rotation.y = t * 0.7 + boost * 3;
        sonicRings.forEach((sr, idx) => {
          const cycle = (t * 0.85 + idx / 3) % 1;
          sr.scale.setScalar(0.7 + cycle * 2.2);
        });
      });
    }
  }

  // ============================================================================
  // 6. STILLAGEDDON ("Powder-Coated Cobalt Blue Steel Stillages & Legendary Hopper")
  // ============================================================================
  else {
    const powderBlueSteelMat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      emissive: new THREE.Color(0x1d4ed8),
      emissiveIntensity: 0.28,
      metalness: 0.62,
      roughness: 0.28,
    });
    const wireMeshCageMat = new THREE.MeshBasicMaterial({
      color: 0x60a5fa,
      wireframe: true,
      transparent: true,
      opacity: 0.75,
    });
    const weldSparkMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });

    if (reward.actNumber === 1) {
      // Act 1: Blue Wire-Mesh Stillage Cage (solid steel floor, 4 square posts, flared pyramid feet!)
      const cage = createBlueStillageBox({
        width: 1.08,
        height: 0.82,
        depth: 0.86,
        steelMat: powderBlueSteelMat,
        meshMat: wireMeshCageMat,
      });
      cage.position.y = 0.42;
      root.add(cage);

      animCallbacks.push((t, boost) => {
        cage.position.y = 0.42 + Math.sin(t * 2.0) * 0.05 + boost * 0.16;
        cage.rotation.y = t * 0.75 + boost * 3.5;
      });
    } else if (reward.actNumber === 2) {
      // Act 2: Long-Goods Open-Post Blue Steel Bar Rack Stillage
      const barRack = createBlueStillageBox({
        width: 1.46,
        height: 0.68,
        depth: 0.56,
        steelMat: powderBlueSteelMat,
      });
      // Steel stock bars resting across the cradle
      for (let i = -1; i <= 1; i++) {
        const bar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.04, 0.04, 1.56, 12).rotateZ(Math.PI / 2),
          slateMetalMat,
        );
        bar.position.set(0, 0.24, i * 0.13);
        barRack.add(bar);
      }
      barRack.position.y = 0.52;
      root.add(barRack);

      animCallbacks.push((t, boost) => {
        barRack.position.y = 0.52 + Math.sin(t * 2.0) * 0.05;
        barRack.rotation.y = t * 0.7 + boost * 3;
      });
    } else if (reward.actNumber === 3) {
      // Act 3: Four-Tier Stacked Blue Steel Monolith Seated into Flared Pyramid Cups!
      const monolith = new THREE.Group();
      monolith.position.y = 0.12;
      root.add(monolith);

      for (let tier = 0; tier < 4; tier++) {
        const unit = createBlueStillageBox({
          width: 0.86,
          height: 0.36,
          depth: 0.72,
          steelMat: powderBlueSteelMat,
          meshMat: tier === 3 ? wireMeshCageMat : undefined,
          solidWalls: tier < 3,
        });
        unit.position.y = tier * 0.42;
        monolith.add(unit);
      }

      animCallbacks.push((t, boost) => {
        monolith.rotation.y = t * 0.65 + boost * 3;
      });
    } else {
      // Act 4: The Legendary Blue Steel Self-Dumping Hopper (Inverted-Pyramid Funnel + Shower of Golden Sparks!)
      const hopper = new THREE.Group();
      hopper.position.y = 0.28;
      root.add(hopper);

      // Base forklift stillage skid frame
      const baseFrame = createBlueStillageBox({
        width: 1.08,
        height: 0.92,
        depth: 0.92,
        steelMat: powderBlueSteelMat,
      });
      hopper.add(baseFrame);

      // Inverted-pyramid powder-coated blue steel hopper funnel!
      const funnel = new THREE.Mesh(
        new THREE.ConeGeometry(0.72, 0.78, 4).rotateY(Math.PI / 4).rotateX(Math.PI),
        powderBlueSteelMat,
      );
      funnel.position.y = 0.82;
      const topRim = new THREE.Mesh(
        new THREE.BoxGeometry(1.06, 0.08, 1.06),
        powderBlueSteelMat,
      );
      topRim.position.y = 1.22;
      hopper.add(funnel, topRim);

      // Golden welding & celebration sparks showering around the hopper!
      const sparks: THREE.Mesh[] = [];
      for (let i = 0; i < 24; i++) {
        const sp = new THREE.Mesh(
          new THREE.SphereGeometry(0.036, 8, 8),
          weldSparkMat,
        );
        hopper.add(sp);
        sparks.push(sp);
      }

      animCallbacks.push((t, boost) => {
        hopper.rotation.y = t * 0.78 + boost * 3.5;
        sparks.forEach((sp, idx) => {
          const cycle = (t * 0.85 + idx / 24) % 1;
          const ang = idx * 1.3 + t * 2.4;
          const r = 0.45 + cycle * 0.55;
          sp.position.set(
            Math.cos(ang) * r,
            1.25 - cycle * 0.95,
            Math.sin(ang) * r,
          );
        });
      });
    }
  }

  if (withLabel) {
    const scenarioHeader: Record<StoryArcId, string> = {
      "zombie-outbreak":
        reward.actNumber === 3
          ? "99% POWER // BIO-03"
          : `CDC LAB // ${reward.code}`,
      "spy-cipher": `MI6 DEAD-DROP // ${reward.code}`,
      "time-rift": `CHRONO-ANCHOR // ${reward.code}`,
      "grand-heist": `VELVET VAULT // ${reward.code}`,
      "dino-escape": `SECTOR 9 // ${reward.code}`,
      stillageddon: `FORGE-1 STEEL // ${reward.code}`,
    };
    const label = createHologramBadgeSprite(
      scenarioHeader[storyId],
      reward.name,
      `#${accentColor.getHexString()}`,
    );
    label.position.set(0, 2.18, 0);
    root.add(label);
  }

  const animate = (t: number, pulseBoost: number) => {
    baseRing.rotation.z = t * 0.5;
    for (const fn of animCallbacks) {
      fn(t, pulseBoost);
    }
  };

  return { root, animate };
}

export function ArTablePropCanvas({
  storyId,
  accentHex,
  secondaryHex,
  reward,
  allCollectedRewards,
  showAllCluster = false,
  markerPose,
  synthesizePulse,
}: ArTablePropCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const latestPoseRef = useRef<ArMarkerPose | null>(markerPose);
  const pulseRef = useRef(0);

  useEffect(() => {
    latestPoseRef.current = markerPose;
  }, [markerPose]);

  useEffect(() => {
    if (synthesizePulse > 0) {
      pulseRef.current = 1;
    }
  }, [synthesizePulse]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 480;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 50);
    camera.position.set(0, 1.45, 4.05);
    camera.lookAt(0, 0.72, 0);

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0xfff4dc, 1.25);
    const warmFairyKey = new THREE.DirectionalLight(0xffdfa0, 2.15);
    warmFairyKey.position.set(2.8, 4.8, 3.6);
    const scenarioGlow = new THREE.PointLight(
      new THREE.Color(accentHex),
      2.8,
      9,
    );
    scenarioGlow.position.set(-1.2, 1.1, 1.6);
    scene.add(ambient, warmFairyKey, scenarioGlow);

    const anchorGroup = new THREE.Group();
    anchorGroup.visible = false;
    scene.add(anchorGroup);

    const accentColor = new THREE.Color(accentHex);
    const secondaryColor = new THREE.Color(secondaryHex);

    const animators: Array<(t: number, boost: number) => void> = [];

    if (
      showAllCluster &&
      allCollectedRewards &&
      allCollectedRewards.length > 1
    ) {
      const count = allCollectedRewards.length;
      const radius = 0.96;
      allCollectedRewards.forEach((item, idx) => {
        const angle = (idx / count) * Math.PI * 2 - Math.PI / 4;
        const built = buildStoryArtifactGroup(
          storyId,
          item,
          accentColor,
          secondaryColor,
          true,
        );
        built.root.scale.setScalar(0.62);
        built.root.position.set(
          Math.cos(angle) * radius,
          0,
          Math.sin(angle) * radius * 0.65,
        );
        anchorGroup.add(built.root);
        animators.push((t, boost) => built.animate(t + idx * 0.6, boost));
      });
    } else {
      const built = buildStoryArtifactGroup(
        storyId,
        reward,
        accentColor,
        secondaryColor,
        true,
      );
      anchorGroup.add(built.root);
      animators.push(built.animate);
    }

    let rafId = 0;
    const startTime = performance.now();

    const renderLoop = (now: number) => {
      rafId = requestAnimationFrame(renderLoop);
      const t = (now - startTime) / 1000;

      pulseRef.current = Math.max(0, pulseRef.current * 0.92 - 0.004);
      const boost = pulseRef.current;

      const pose = latestPoseRef.current;

      // STRICT QR-ONLY TRACKING: 3D hologram materializes ONLY when locked onto a room QR code / AR Coaster!
      if (pose) {
        const worldX = pose.ndcX * 1.45;
        const worldY = pose.ndcY * 1.1 - 0.38;
        const targetScale = Math.min(1.42, Math.max(0.52, pose.scale * 2.85));

        if (!anchorGroup.visible) {
          anchorGroup.position.set(worldX, worldY, 0);
          anchorGroup.scale.setScalar(targetScale);
          anchorGroup.visible = true;
        } else {
          anchorGroup.position.lerp(new THREE.Vector3(worldX, worldY, 0), 0.38);
          anchorGroup.scale.lerp(
            new THREE.Vector3(targetScale, targetScale, targetScale),
            0.38,
          );
        }

        anchorGroup.rotation.x = THREE.MathUtils.lerp(
          anchorGroup.rotation.x,
          pose.tiltX * 0.45,
          0.32,
        );
        anchorGroup.rotation.z = THREE.MathUtils.lerp(
          anchorGroup.rotation.z,
          pose.rotationZ * 0.35,
          0.32,
        );
      } else {
        anchorGroup.visible = false;
      }

      if (anchorGroup.visible) {
        for (const fn of animators) {
          fn(t, boost);
        }
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(renderLoop);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 360;
      const h = container.clientHeight || 480;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      renderer.dispose();
    };
  }, [
    storyId,
    accentHex,
    secondaryHex,
    reward,
    allCollectedRewards,
    showAllCluster,
  ]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
