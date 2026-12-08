"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { ArMarkerPose } from "@/lib/ar-pose";
import type { StoryArcId, StoryRewardItem } from "@/types/game";

export interface ManualTableAnchor {
  ndcX: number;
  ndcY: number;
}

interface ArTablePropCanvasProps {
  storyId: StoryArcId;
  accentHex: string;
  secondaryHex: string;
  reward: StoryRewardItem;
  allCollectedRewards?: StoryRewardItem[];
  showAllCluster?: boolean;
  markerPose: ArMarkerPose | null;
  manualAnchor: ManualTableAnchor | null;
  gyroTilt: { beta: number; gamma: number } | null;
  synthesizePulse: number;
}

/**
 * Draws the exact wrap-around printed label seen on "Cryo-Vial Alpha" at 0:15–0:19
 * in zombie_escape.mp4: pale mint-white band, bold dark-slate "Cryo-Vial Alpha",
 * hazard lightning-bolt square emblem, and lab serial text.
 */
function createCryoVialLabelTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 512, 256);

    // Front clinical label sticker (occupies center ~62% of cylinder circumference)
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

    // Inner thin border
    ctx.strokeStyle = "rgba(24, 38, 30, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x + 10, y + 10, w - 20, h - 20, 12);
    ctx.stroke();

    // Bold Cel-Shaded Title: "Cryo-Vial" / "Alpha"
    ctx.fillStyle = "#132219";
    ctx.font = "900 40px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Cryo-Vial", 256, 74);
    ctx.font = "900 38px system-ui, -apple-system, sans-serif";
    ctx.fillText("Alpha", 256, 116);

    // Divider line
    ctx.strokeStyle = "#1D3326";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 28, 134);
    ctx.lineTo(x + w - 28, 134);
    ctx.stroke();

    // Dark hazard lightning badge on bottom-left (exact match to 0:16 in video)
    const bx = x + 36;
    const by = 148;
    ctx.fillStyle = "#17281E";
    ctx.beginPath();
    ctx.roundRect(bx, by, 64, 68, 10);
    ctx.fill();

    // Neon green lightning bolt inside badge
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

    // Technical lines on bottom-right of label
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

/**
 * Draws the glowing green circuit-chip face & analog dial textures for Act 3 & Act 4
 * brass-and-copper steampunk bio-projector box (0:30–0:36 in zombie_escape.mp4).
 */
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
      // Needle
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

function createHologramBadgeSprite(
  topTag: string,
  title: string,
  accentHex: string,
): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 152;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Riveted brass/slate frame matching Dr. Vance's HUD monitors
    ctx.fillStyle = "rgba(15, 20, 26, 0.88)";
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(14, 14, 484, 124, 20);
    ctx.fill();
    ctx.stroke();

    // Corner brackets
    ctx.fillStyle = accentHex;
    ctx.font = "900 25px monospace";
    ctx.textAlign = "center";
    ctx.fillText(topTag, 256, 56);

    ctx.fillStyle = "#F8FAFC";
    ctx.font = "900 34px system-ui, -apple-system, sans-serif";
    ctx.fillText(title.slice(0, 25), 256, 106);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.82, 0.54, 1);
  return sprite;
}

/**
 * Builds stylized cel-shaded / toon-outlined 3D table artifacts matching zombie_escape.mp4:
 *
 * For `zombie-outbreak`:
 * - Act 1 (`Cryo-Vial Alpha` @ 0:14–0:19): Heavy ribbed slate cryo-canister with 4 vertical metal guard struts,
 *   frosted icicle crystals under the top rim, neon-green glowing serum, printed "Cryo-Vial Alpha" lightning-bolt label,
 *   and heavy round lab pedestal socket with glowing green ring + cartoon frost puffs.
 * - Act 2 (`Bio-Filter Override Key` @ 0:20–0:21): Ornate vintage brass skeleton key turning inside the riveted slate
 *   circuit lockbox with neon-green electric circuit traces & lightning sparks!
 * - Act 3 (`Mutagen Sequence Chip` @ 0:30–0:36): Dr. Vance's copper-piped steampunk bio-analyzer box with glowing square
 *   circuit chip, analog cream gauges, and a towering 99% POWER glowing GOLDEN DNA DOUBLE-HELIX hologram!
 * - Act 4 (`Containment Zero Clearance` @ 0:37–0:40 / act-4.mp4): Copper-piped brass aerosol dispersal turret firing
 *   swirling golden cure sparkles & celebratory emerald/gold mist!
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

  // Ground shadow disc
  const shadowGeo = new THREE.CircleGeometry(0.88, 32);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMesh = new THREE.Mesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.42,
    }),
  );
  shadowMesh.position.y = 0.005;
  root.add(shadowMesh);

  // Stylized dark slate + glowing neon ring pedestal base (matching 0:15 pedestal in zombie_escape.mp4)
  const slateMetalMat = new THREE.MeshStandardMaterial({
    color: 0x2b3640,
    metalness: 0.62,
    roughness: 0.38,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x171e24,
    metalness: 0.7,
    roughness: 0.35,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc8963e,
    metalness: 0.78,
    roughness: 0.26,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xb86b35,
    metalness: 0.76,
    roughness: 0.28,
  });

  const baseRingMat = new THREE.MeshBasicMaterial({
    color: accentColor,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
  });
  const baseRing = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.73, 48).rotateX(-Math.PI / 2),
    baseRingMat,
  );
  baseRing.position.y = 0.02;
  root.add(baseRing);

  const animCallbacks: Array<(t: number, boost: number) => void> = [];

  if (storyId === "zombie-outbreak") {
    if (reward.actNumber === 1) {
      // === ACT 1: EXACT "CRYO-VIAL ALPHA" FROM 0:13–0:19 OF ZOMBIE_ESCAPE.MP4 ===
      // Heavy industrial cryo-pedestal cradle
      const pedestalBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.54, 0.64, 0.22, 24),
        slateMetalMat,
      );
      pedestalBase.position.y = 0.11;
      root.add(pedestalBase);

      // Glowing circular green gauge on front of pedestal (0:16 bottom of vial stand)
      const frontDialRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.14, 0.026, 12, 28),
        new THREE.MeshBasicMaterial({ color: 0x4ade80 }),
      );
      frontDialRing.position.set(0, 0.12, 0.57);
      root.add(frontDialRing);

      const vialAssembly = new THREE.Group();
      vialAssembly.position.y = 0.98;
      root.add(vialAssembly);

      // Thick luminous neon-green liquid cylinder
      const neonSerumMat = new THREE.MeshStandardMaterial({
        color: 0x39ff7a,
        emissive: new THREE.Color(0x22e55e),
        emissiveIntensity: 1.05,
        roughness: 0.18,
      });
      const serumCore = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.35, 1.12, 32),
        neonSerumMat,
      );
      vialAssembly.add(serumCore);

      // Outer thick glass shell + cartoon dark rim outline silhouette
      const glassShell = new THREE.Mesh(
        new THREE.CylinderGeometry(0.39, 0.39, 1.18, 32),
        new THREE.MeshPhysicalMaterial({
          color: 0xd9ffe8,
          transparent: true,
          opacity: 0.3,
          roughness: 0.08,
          transmission: 0.6,
        }),
      );
      vialAssembly.add(glassShell);

      // Exact printed wrap-around "Cryo-Vial Alpha" sticker band with lightning-bolt icon!
      const labelTex = createCryoVialLabelTexture();
      const labelCyl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.396, 0.396, 0.66, 36, 1, true),
        new THREE.MeshBasicMaterial({
          map: labelTex,
          transparent: true,
          side: THREE.DoubleSide,
        }),
      );
      labelCyl.rotation.y = -Math.PI / 2; // center front label toward camera
      labelCyl.position.y = 0.02;
      vialAssembly.add(labelCyl);

      // 4 vertical slate-metal guard struts clamping the glass cylinder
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

      // Heavy tiered slate cryo-cap on top + ribbed valve knob (exact match to 0:15)
      const topFlange = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.43, 0.15, 24),
        slateMetalMat,
      );
      topFlange.position.y = 0.64;
      vialAssembly.add(topFlange);

      const topCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.36, 0.14, 20),
        darkIronMat,
      );
      topCollar.position.y = 0.77;
      vialAssembly.add(topCollar);

      const topValve = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.2, 0.11, 12),
        slateMetalMat,
      );
      topValve.position.y = 0.88;
      vialAssembly.add(topValve);

      // Frosted cyan-white icicles hanging off the upper flange! (seen at 0:15–0:18)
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
        icicle.rotation.x = Math.PI; // point downward
        icicle.position.set(
          Math.cos(ang) * 0.43,
          0.56 - len / 2,
          Math.sin(ang) * 0.43,
        );
        vialAssembly.add(icicle);
      }

      // Bottom heavy locking collar
      const botFlange = new THREE.Mesh(
        new THREE.CylinderGeometry(0.43, 0.46, 0.18, 24),
        darkIronMat,
      );
      botFlange.position.y = -0.64;
      vialAssembly.add(botFlange);

      // Cartoon puff clouds of cryo-vapor drifting around the base (0:13–0:15)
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
        // Gentle oscillation so the "Cryo-Vial Alpha" front label stays readable while showing 3D depth!
        vialAssembly.rotation.y = Math.sin(t * 0.95) * 0.42 + boost * Math.PI * 2;
        neonSerumMat.emissiveIntensity = 1.0 + Math.sin(t * 4) * 0.18 + boost * 0.6;

        vaporPuffs.forEach((puff, idx) => {
          const ang = t * 0.7 + (idx / 8) * Math.PI * 2;
          const r = 0.48 + Math.sin(t * 1.5 + idx) * 0.08;
          puff.position.set(
            Math.cos(ang) * r,
            -0.58 + Math.sin(t * 2 + idx) * 0.08,
            Math.sin(ang) * r,
          );
          const s = 0.85 + Math.sin(t * 2.4 + idx) * 0.25;
          puff.scale.setScalar(s);
        });
      });
    } else if (reward.actNumber === 2) {
      // === ACT 2: ORNATE VINTAGE BRASS SKELETON KEY & GREEN CIRCUIT LOCKBOX (0:20–0:22) ===
      const panelGroup = new THREE.Group();
      panelGroup.position.y = 0.95;
      root.add(panelGroup);

      // Riveted dark-slate circuit box
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(1.18, 0.86, 0.34),
        slateMetalMat,
      );
      panelGroup.add(box);

      // Brass keyhole escutcheon plate in center
      const keyholePlate = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.24, 0.06, 24).rotateX(Math.PI / 2),
        brassMat,
      );
      keyholePlate.position.z = 0.18;
      panelGroup.add(keyholePlate);

      // Glowing neon-green circuit traces radiating from keyhole (0:21)
      const traceMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const trace = new THREE.Mesh(
          new THREE.BoxGeometry(0.36, 0.028, 0.02),
          traceMat,
        );
        trace.position.set(
          Math.cos(ang) * 0.36,
          Math.sin(ang) * 0.26,
          0.185,
        );
        trace.rotation.z = ang;
        panelGroup.add(trace);
      }

      // Red double-warning triangle badge in top-right corner of box (0:21)
      const alertScreen = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.18, 0.03),
        new THREE.MeshBasicMaterial({ color: 0xef4444 }),
      );
      alertScreen.position.set(0.34, 0.25, 0.18);
      panelGroup.add(alertScreen);

      // Ornate Vintage Brass Skeleton Key hovering & turning in the lock! (0:20)
      const keyGroup = new THREE.Group();
      keyGroup.position.set(0, 0, 0.42);
      panelGroup.add(keyGroup);

      const keyShaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.038, 0.038, 0.58, 16).rotateX(Math.PI / 2),
        brassMat,
      );
      keyGroup.add(keyShaft);

      const keyBow = new THREE.Mesh(
        new THREE.TorusGeometry(0.16, 0.042, 14, 28),
        brassMat,
      );
      keyBow.position.z = 0.34;
      keyGroup.add(keyBow);

      const keyTeeth = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.15, 0.14),
        brassMat,
      );
      keyTeeth.position.set(0, -0.09, -0.16);
      keyGroup.add(keyTeeth);

      animCallbacks.push((t, boost) => {
        panelGroup.position.y = 0.95 + Math.sin(t * 1.9) * 0.05;
        panelGroup.rotation.y = Math.sin(t * 0.8) * 0.35;
        keyGroup.rotation.z = Math.sin(t * 1.8) * 0.65 + boost * Math.PI;
      });
    } else {
      // === ACT 3 & ACT 4: DR. VANCE'S COPPER-PIPED STEAMPUNK CONSOLE + GLOWING GOLDEN DNA HELIX (0:31–0:39) ===
      const consoleGroup = new THREE.Group();
      consoleGroup.position.y = 0.36;
      root.add(consoleGroup);

      // Riveted slate analyzer chassis
      const chassis = new THREE.Mesh(
        new THREE.BoxGeometry(1.16, 0.54, 0.78),
        slateMetalMat,
      );
      consoleGroup.add(chassis);

      // Copper manifold pipes wrapping front & sides (exact match to 0:31–0:35)
      const frontPipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.042, 1.24, 14).rotateZ(Math.PI / 2),
        copperMat,
      );
      frontPipe.position.set(0, -0.14, 0.43);
      consoleGroup.add(frontPipe);

      const topDome = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.38, 0.12, 24),
        brassMat,
      );
      topDome.position.y = 0.31;
      consoleGroup.add(topDome);

      // Glowing projector lens on top
      const isGoldenStage = reward.actNumber === 4;
      const holoColor = new THREE.Color(isGoldenStage ? 0xfbbf24 : 0xf5c451);
      const lens = new THREE.Mesh(
        new THREE.CircleGeometry(0.27, 28).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: holoColor }),
      );
      lens.position.y = 0.375;
      consoleGroup.add(lens);

      // Front screens: Left green radar scope, Center glowing Mutagen Chip, Right cream analog needle gauge!
      const radarTex = createSteampunkDialTexture("radar");
      const gaugeTex = createSteampunkDialTexture("gauge");

      const leftScope = new THREE.Mesh(
        new THREE.PlaneGeometry(0.28, 0.24),
        new THREE.MeshBasicMaterial({ map: radarTex }),
      );
      leftScope.position.set(-0.36, 0.06, 0.396);
      consoleGroup.add(leftScope);

      const centerChip = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.22, 0.04),
        new THREE.MeshStandardMaterial({
          color: 0x34d399,
          emissive: new THREE.Color(0x34d399),
          emissiveIntensity: 0.9,
        }),
      );
      centerChip.position.set(0, 0.04, 0.395);
      consoleGroup.add(centerChip);

      const rightGauge = new THREE.Mesh(
        new THREE.PlaneGeometry(0.28, 0.24),
        new THREE.MeshBasicMaterial({ map: gaugeTex }),
      );
      rightGauge.position.set(0.36, 0.06, 0.396);
      consoleGroup.add(rightGauge);

      // Round brass pressure gauge sticking out top-right (0:31–0:35)
      const pressureStem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 0.16, 10),
        copperMat,
      );
      pressureStem.position.set(0.42, 0.34, 0.12);
      const pressureDial = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.05, 20).rotateX(Math.PI / 2),
        brassMat,
      );
      pressureDial.position.set(0.42, 0.46, 0.12);
      consoleGroup.add(pressureStem, pressureDial);

      // Towering Glowing Golden 3D Double-Helix DNA Hologram rising out of the projector! (0:34–0:37)
      const dnaGroup = new THREE.Group();
      dnaGroup.position.y = 1.38;
      root.add(dnaGroup);

      const rungCount = 14;
      const strandSphereGeo = new THREE.SphereGeometry(0.052, 12, 12);
      const dnaGoldMat = new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: new THREE.Color(0xf59e0b),
        emissiveIntensity: 1.1,
        roughness: 0.15,
      });
      const dnaEmeraldMat = new THREE.MeshStandardMaterial({
        color: 0x4ade80,
        emissive: new THREE.Color(0x10b981),
        emissiveIntensity: 0.95,
      });

      for (let i = 0; i < rungCount; i++) {
        const frac = i / (rungCount - 1) - 0.5;
        const y = frac * 1.22;
        const theta = frac * Math.PI * 2.6;
        const r = 0.28;

        const mat =
          reward.actNumber === 3 && i % 4 === 0 ? dnaEmeraldMat : dnaGoldMat;

        const nodeA = new THREE.Mesh(strandSphereGeo, mat);
        nodeA.position.set(Math.cos(theta) * r, y, Math.sin(theta) * r);

        const nodeB = new THREE.Mesh(strandSphereGeo, mat);
        nodeB.position.set(
          Math.cos(theta + Math.PI) * r,
          y,
          Math.sin(theta + Math.PI) * r,
        );

        const rung = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.018, r * 2, 8).rotateZ(
            Math.PI / 2,
          ),
          mat,
        );
        rung.position.y = y;
        rung.rotation.y = -theta;

        dnaGroup.add(nodeA, nodeB, rung);
      }

      // Swirling golden cure sparkles orbiting the DNA helix (0:35 & Act 4 golden mist!)
      const sparkCount = 26;
      const sparks: THREE.Mesh[] = [];
      const sparkGeo = new THREE.SphereGeometry(0.028, 8, 8);
      const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      for (let i = 0; i < sparkCount; i++) {
        const sp = new THREE.Mesh(sparkGeo, sparkMat);
        dnaGroup.add(sp);
        sparks.push(sp);
      }

      animCallbacks.push((t, boost) => {
        consoleGroup.rotation.y = Math.sin(t * 0.65) * 0.28;
        dnaGroup.rotation.y = t * 1.65 + boost * 4;
        dnaGroup.position.y = 1.38 + Math.sin(t * 2.2) * 0.05 + boost * 0.15;

        sparks.forEach((sp, idx) => {
          const a = t * 2.1 + idx * 0.55;
          const rad = 0.42 + (idx % 3) * 0.1 + boost * 0.22;
          const y = (((t * 0.45 + idx / sparkCount) % 1) - 0.5) * 1.35;
          sp.position.set(Math.cos(a) * rad, y, Math.sin(a) * rad);
        });
      });
    }
  } else if (storyId === "spy-cipher") {
    const floater = new THREE.Group();
    floater.position.y = 0.95;
    root.add(floater);

    const shardGeo = new THREE.OctahedronGeometry(0.52, 0);
    shardGeo.scale(0.75, 1.35, 0.75);
    const shard = new THREE.Mesh(
      shardGeo,
      new THREE.MeshStandardMaterial({
        color: accentColor,
        emissive: accentColor,
        emissiveIntensity: 0.45,
        metalness: 0.75,
        roughness: 0.18,
      }),
    );
    const wire = new THREE.Mesh(
      shardGeo.clone().scale(1.16, 1.16, 1.16),
      new THREE.MeshBasicMaterial({
        color: secondaryColor,
        wireframe: true,
        transparent: true,
        opacity: 0.65,
      }),
    );
    const ringA = new THREE.Mesh(
      new THREE.TorusGeometry(0.64, 0.016, 12, 48),
      brassMat,
    );
    floater.add(shard, wire, ringA);
    animCallbacks.push((t, boost) => {
      floater.position.y = 0.95 + Math.sin(t * 2.1) * 0.06 + boost * 0.15;
      floater.rotation.y = t * 0.9 + boost * 3;
      ringA.rotation.x = t * 1.2;
    });
  } else if (storyId === "time-rift") {
    const floater = new THREE.Group();
    floater.position.y = 0.95;
    root.add(floater);

    const crystalGeo = new THREE.IcosahedronGeometry(0.46, 0);
    crystalGeo.scale(0.85, 1.4, 0.85);
    const crystal = new THREE.Mesh(
      crystalGeo,
      new THREE.MeshStandardMaterial({
        color: accentColor,
        emissive: secondaryColor,
        emissiveIntensity: 0.6,
        metalness: 0.35,
        roughness: 0.12,
      }),
    );
    const ringA = new THREE.Mesh(
      new THREE.TorusGeometry(0.66, 0.025, 14, 52),
      brassMat,
    );
    const ringB = new THREE.Mesh(
      new THREE.TorusGeometry(0.78, 0.018, 14, 52),
      copperMat,
    );
    floater.add(crystal, ringA, ringB);
    animCallbacks.push((t, boost) => {
      floater.position.y = 0.95 + Math.sin(t * 2.1) * 0.06 + boost * 0.15;
      crystal.rotation.y = t * 0.8 + boost * 3;
      ringA.rotation.x = t * 1.2;
      ringB.rotation.y = -t * 1.1;
    });
  } else {
    // Grand Heist: Midnight Diamond on velvet/brass pedestal
    const floater = new THREE.Group();
    floater.position.y = 0.95;
    root.add(floater);

    const diamondGeo = new THREE.ConeGeometry(0.54, 0.78, 8);
    diamondGeo.rotateX(Math.PI);
    const crownGeo = new THREE.CylinderGeometry(0.32, 0.54, 0.26, 8);
    crownGeo.translate(0, 0.52, 0);
    const gemMat = new THREE.MeshPhysicalMaterial({
      color: 0xffe4ec,
      emissive: accentColor,
      emissiveIntensity: 0.4,
      metalness: 0.15,
      roughness: 0.05,
      transmission: 0.72,
      ior: 2.4,
    });
    const gemGroup = new THREE.Group();
    gemGroup.add(
      new THREE.Mesh(diamondGeo, gemMat),
      new THREE.Mesh(crownGeo, gemMat),
    );
    gemGroup.position.y = -0.15;
    floater.add(gemGroup);
    animCallbacks.push((t, boost) => {
      floater.position.y = 0.95 + Math.sin(t * 2.1) * 0.06 + boost * 0.15;
      floater.rotation.y = t * 0.95 + boost * 3;
    });
  }

  if (withLabel) {
    const tag =
      storyId === "zombie-outbreak" && reward.actNumber === 3
        ? "99% POWER // BIO-03"
        : `DR. VANCE LAB // ${reward.code}`;
    const label = createHologramBadgeSprite(
      storyId === "zombie-outbreak" ? tag : `ARTIFACT // ${reward.code}`,
      reward.name,
      `#${accentColor.getHexString()}`,
    );
    label.position.set(0, 2.16, 0);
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
  manualAnchor,
  gyroTilt,
  synthesizePulse,
}: ArTablePropCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const latestPoseRef = useRef<ArMarkerPose | null>(markerPose);
  const latestManualRef = useRef<ManualTableAnchor | null>(manualAnchor);
  const latestGyroRef = useRef<{ beta: number; gamma: number } | null>(gyroTilt);
  const pulseRef = useRef(0);

  useEffect(() => {
    latestPoseRef.current = markerPose;
  }, [markerPose]);

  useEffect(() => {
    latestManualRef.current = manualAnchor;
  }, [manualAnchor]);

  useEffect(() => {
    latestGyroRef.current = gyroTilt;
  }, [gyroTilt]);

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

    // Warm fairy-light rim + vibrant emerald/gold bounce matching zombie_escape.mp4 lighting!
    const ambient = new THREE.AmbientLight(0xfff4dc, 1.2);
    const warmFairyKey = new THREE.DirectionalLight(0xffdfa0, 2.1);
    warmFairyKey.position.set(2.8, 4.8, 3.6);
    const labGlow = new THREE.PointLight(new THREE.Color(accentHex), 2.8, 9);
    labGlow.position.set(-1.2, 1.1, 1.6);
    scene.add(ambient, warmFairyKey, labGlow);

    const anchorGroup = new THREE.Group();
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
      const manual = latestManualRef.current;
      const gyro = latestGyroRef.current;

      if (pose) {
        const worldX = pose.ndcX * 1.45;
        const worldY = pose.ndcY * 1.1 - 0.38;
        const targetScale = Math.min(1.42, Math.max(0.52, pose.scale * 2.85));

        anchorGroup.position.lerp(new THREE.Vector3(worldX, worldY, 0), 0.35);
        anchorGroup.scale.lerp(
          new THREE.Vector3(targetScale, targetScale, targetScale),
          0.35,
        );
        anchorGroup.rotation.x = THREE.MathUtils.lerp(
          anchorGroup.rotation.x,
          pose.tiltX * 0.45,
          0.3,
        );
        anchorGroup.rotation.z = THREE.MathUtils.lerp(
          anchorGroup.rotation.z,
          pose.rotationZ * 0.35,
          0.3,
        );
        anchorGroup.visible = true;
      } else if (manual) {
        const gyroOffsetX = gyro
          ? THREE.MathUtils.clamp(gyro.gamma / 90, -0.45, 0.45)
          : 0;
        const gyroOffsetY = gyro
          ? THREE.MathUtils.clamp((gyro.beta - 55) / 90, -0.35, 0.35)
          : 0;

        const targetX = manual.ndcX * 1.25 - gyroOffsetX * 0.55;
        const targetY = manual.ndcY * 1.0 - 0.34 - gyroOffsetY * 0.45;

        anchorGroup.position.lerp(new THREE.Vector3(targetX, targetY, 0), 0.22);
        anchorGroup.scale.lerp(new THREE.Vector3(0.94, 0.94, 0.94), 0.22);
        anchorGroup.rotation.x = THREE.MathUtils.lerp(
          anchorGroup.rotation.x,
          0.1,
          0.2,
        );
        anchorGroup.rotation.z = THREE.MathUtils.lerp(
          anchorGroup.rotation.z,
          -gyroOffsetX * 0.2,
          0.2,
        );
        anchorGroup.visible = true;
      } else {
        anchorGroup.visible = false;
      }

      for (const fn of animators) {
        fn(t, boost);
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
