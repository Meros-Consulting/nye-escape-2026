"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { playSound } from "@/lib/audio";
import type { StoryArcId } from "@/types/game";

interface ArWindowSpectacleCanvasProps {
  storyId: StoryArcId;
  accentHex: string;
  secondaryHex: string;
  /** Compass yaw offset in radians from initial heading (panning left/right across the window) */
  yawRad: number;
  /** Pitch offset in radians from level (tilting phone up/down) */
  pitchRad: number;
  /** Trigger pulse counter (e.g. player taps "Trigger Breach / Spotlight!") */
  actionPulse: number;
  /** Whether Act IV cure/victory state is active */
  isVictoryState?: boolean;
}

/**
 * Cartoon green handprint pressing against the glass (matching the zombies' splayed
 * 5-finger hands pressed on the bolted porthole window at 0:11–0:19 of zombie_escape.mp4).
 */
function buildCartoonZombieHandTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);

    // Outer neon green smudge glow
    ctx.shadowColor = "#4ADE80";
    ctx.shadowBlur = 24;
    ctx.fillStyle = "rgba(116, 178, 124, 0.88)";
    ctx.strokeStyle = "#142419";
    ctx.lineWidth = 4;

    // Palm
    ctx.beginPath();
    ctx.ellipse(128, 158, 44, 48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Splayed cartoon fingers with rounded tips
    const fingers = [
      { x: 65, y: 128, rx: 11, ry: 29, rot: -0.58 },
      { x: 90, y: 82, rx: 11, ry: 40, rot: -0.24 },
      { x: 124, y: 69, rx: 12, ry: 45, rot: 0 },
      { x: 158, y: 81, rx: 11, ry: 40, rot: 0.22 },
      { x: 185, y: 108, rx: 10, ry: 33, rot: 0.48 },
    ];
    for (const f of fingers) {
      ctx.beginPath();
      ctx.ellipse(f.x, f.y, f.rx, f.ry, f.rot, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Stylized cartoon green vapour swirl texture matching 0:02–0:04 of zombie_escape.mp4.
 */
function buildCartoonGasSwirlTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 120);
    grad.addColorStop(0, "rgba(110, 242, 138, 0.82)");
    grad.addColorStop(0.55, "rgba(52, 211, 153, 0.45)");
    grad.addColorStop(1, "rgba(16, 185, 129, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(128, 128, 120, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds the exact stylized cel-shaded / Pixar-horror NYE Party Zombie seen outside
 * the windows in `zombie_escape.mp4` (0:11–0:19 & 0:37–0:39):
 * - Pale sage-green sculpted cartoon head with cheekbones, prominent brow ridge & square jaw
 * - Dark swept-back wavy party hair (or tousled strands)
 * - Huge expressive glowing chartreuse-yellow eyes (`#D9F99D` / `#BEF264`) with dark eye-sockets
 * - Black New Year's Eve tuxedo jacket, crisp white pleated dress shirt V-front, black bow-tie & white pocket square!
 * - In Act IV (`isVictoryState`), holds a golden champagne flute and waves happily under colourful fireworks!
 */
function buildStylizedTuxedoZombie(params: {
  hairStyle: "pompadour" | "tousled";
  isVictoryState: boolean;
  scale: number;
}): {
  group: THREE.Group;
  animate: (t: number, phase: number, baseX: number, baseZ: number, speed: number) => void;
} {
  const group = new THREE.Group();

  // Cel-style materials matching the warm cinematic lighting of zombie_escape.mp4
  const zombieSkinMat = new THREE.MeshToonMaterial({
    color: params.isVictoryState ? 0x8cc788 : 0x73a975,
  });
  const darkEyeSocketMat = new THREE.MeshBasicMaterial({ color: 0x1e2e22 });
  const glowingEyeMat = new THREE.MeshBasicMaterial({
    color: params.isVictoryState ? 0xfef08a : 0xc9f756,
  });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x162417 });
  const hairMat = new THREE.MeshToonMaterial({ color: 0x251f1c });
  const tuxMat = new THREE.MeshToonMaterial({ color: 0x171a21 });
  const lapelMat = new THREE.MeshStandardMaterial({
    color: 0x0f1217,
    roughness: 0.3,
    metalness: 0.25,
  });
  const whiteShirtMat = new THREE.MeshToonMaterial({ color: 0xf1f5f9 });
  const teethMat = new THREE.MeshBasicMaterial({ color: 0xe2e8d5 });

  // --- TORSO: Tailored Black NYE Tuxedo + White Shirt V + Bow-Tie + Pocket Square (0:37) ---
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 1.06;
  group.add(torsoGroup);

  const jacket = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.245, 0.52, 8, 14),
    tuxMat,
  );
  jacket.scale.set(1.08, 1, 0.78);
  torsoGroup.add(jacket);

  // Crisp white tuxedo shirt bib
  const shirtBib = new THREE.Mesh(
    new THREE.ConeGeometry(0.145, 0.38, 4),
    whiteShirtMat,
  );
  shirtBib.rotation.x = Math.PI;
  shirtBib.scale.set(1, 1, 0.35);
  shirtBib.position.set(0, 0.13, 0.175);
  torsoGroup.add(shirtBib);

  // Satin lapels flanking shirt bib
  for (const side of [-1, 1]) {
    const lapel = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.36, 0.03),
      lapelMat,
    );
    lapel.position.set(side * 0.095, 0.12, 0.185);
    lapel.rotation.z = side * -0.24;
    torsoGroup.add(lapel);
  }

  // Classic Black Bow-Tie! (exact match to 0:37–0:38)
  const bowTie = new THREE.Group();
  bowTie.position.set(0, 0.28, 0.2);
  const bowLeft = new THREE.Mesh(
    new THREE.ConeGeometry(0.048, 0.085, 4).rotateZ(-Math.PI / 2),
    lapelMat,
  );
  bowLeft.position.x = -0.038;
  const bowRight = new THREE.Mesh(
    new THREE.ConeGeometry(0.048, 0.085, 4).rotateZ(Math.PI / 2),
    lapelMat,
  );
  bowRight.position.x = 0.038;
  const bowKnot = new THREE.Mesh(
    new THREE.SphereGeometry(0.022, 8, 8),
    lapelMat,
  );
  bowTie.add(bowLeft, bowRight, bowKnot);
  torsoGroup.add(bowTie);

  // White pocket square on left chest! (0:37–0:38)
  const pocketSquare = new THREE.Mesh(
    new THREE.ConeGeometry(0.035, 0.055, 3),
    whiteShirtMat,
  );
  pocketSquare.position.set(-0.13, 0.14, 0.185);
  torsoGroup.add(pocketSquare);

  // --- HEAD: Stylized Sculpted Cartoon Zombie Head + Oversized Glowing Eyes + Swept Hair ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.66, 0.03);
  group.add(headGroup);

  // Upper cranium (wider cheekbones, expressive cartoon proportions)
  const cranium = new THREE.Mesh(
    new THREE.SphereGeometry(0.195, 18, 16),
    zombieSkinMat,
  );
  cranium.scale.set(0.96, 1.08, 0.94);
  cranium.position.y = 0.05;
  headGroup.add(cranium);

  // Prominent angular cartoon jaw / chin (0:37)
  const jaw = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.16, 0.2),
    zombieSkinMat,
  );
  jaw.position.set(0, -0.1, 0.02);
  headGroup.add(jaw);

  // Expressive furrowed brow ridge
  const brow = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.045, 0.09),
    zombieSkinMat,
  );
  brow.position.set(0, 0.115, 0.155);
  headGroup.add(brow);

  // Oversized dark eye sockets + HUGE glowing yellow-green cartoon eyeballs! (0:14 & 0:37)
  for (const side of [-1, 1]) {
    const socket = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 12, 12),
      darkEyeSocketMat,
    );
    socket.scale.set(1, 1.05, 0.55);
    socket.position.set(side * 0.078, 0.045, 0.155);
    headGroup.add(socket);

    const eyeball = new THREE.Mesh(
      new THREE.SphereGeometry(0.054, 14, 14),
      glowingEyeMat,
    );
    eyeball.position.set(side * 0.078, 0.045, 0.172);
    headGroup.add(eyeball);

    if (params.isVictoryState) {
      // Friendly cured pupils when toasting Happy New Year!
      const pupil = new THREE.Mesh(
        new THREE.SphereGeometry(0.018, 8, 8),
        pupilMat,
      );
      pupil.position.set(side * 0.076, 0.045, 0.22);
      headGroup.add(pupil);
    }
  }

  // Cartoon mouth + toothy grin/groan
  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.13, 0.055, 0.05),
    darkEyeSocketMat,
  );
  mouth.position.set(0, -0.095, 0.11);
  headGroup.add(mouth);

  for (let i = -1; i <= 1; i++) {
    const tooth = new THREE.Mesh(
      new THREE.BoxGeometry(0.026, 0.024, 0.02),
      teethMat,
    );
    tooth.position.set(i * 0.034, -0.08, 0.132);
    headGroup.add(tooth);
  }

  // Stylized Swept-Back Wavy Hair (0:37 pompadour) OR Tousled Strands (0:14 porthole zombies)
  if (params.hairStyle === "pompadour") {
    const hairMain = new THREE.Mesh(
      new THREE.SphereGeometry(0.205, 16, 14),
      hairMat,
    );
    hairMain.scale.set(1.02, 0.88, 1.05);
    hairMain.position.set(0, 0.16, -0.03);
    const hairWave = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.075, 0.24, 6, 10).rotateZ(Math.PI / 2.3),
      hairMat,
    );
    hairWave.position.set(0.02, 0.25, 0.08);
    headGroup.add(hairMain, hairWave);
  } else {
    for (let i = 0; i < 5; i++) {
      const tuft = new THREE.Mesh(
        new THREE.ConeGeometry(0.055, 0.18, 6),
        hairMat,
      );
      const a = (i - 2) * 0.42;
      tuft.position.set(Math.sin(a) * 0.14, 0.24, -0.02);
      tuft.rotation.z = -a * 0.85;
      headGroup.add(tuft);
    }
  }

  // --- ARMS & GREEN HANDS (Pressing on window glass, OR holding Champagne Flute in Act IV!) ---
  const leftArmGroup = new THREE.Group();
  leftArmGroup.position.set(-0.31, 1.28, 0.04);
  const leftSleeve = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.068, 0.48, 6, 10),
    tuxMat,
  );
  leftSleeve.position.set(0, 0, 0.22);
  leftSleeve.rotation.x = Math.PI / 2.2;
  const leftHand = new THREE.Mesh(
    new THREE.SphereGeometry(0.072, 10, 10),
    zombieSkinMat,
  );
  leftHand.scale.set(1.1, 1.2, 0.55);
  leftHand.position.set(0, 0.04, 0.5);
  leftArmGroup.add(leftSleeve, leftHand);
  group.add(leftArmGroup);

  const rightArmGroup = new THREE.Group();
  rightArmGroup.position.set(0.31, 1.28, 0.04);
  const rightSleeve = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.068, 0.48, 6, 10),
    tuxMat,
  );
  rightSleeve.position.set(0, 0, 0.22);
  rightSleeve.rotation.x = Math.PI / 2.2;
  const rightHand = new THREE.Mesh(
    new THREE.SphereGeometry(0.072, 10, 10),
    zombieSkinMat,
  );
  rightHand.scale.set(1.1, 1.2, 0.55);
  rightHand.position.set(0, 0.04, 0.5);
  rightArmGroup.add(rightSleeve, rightHand);

  // Act IV Victory Prop: Sparkling Champagne Flute raised in toast! (0:38 of zombie_escape.mp4)
  if (params.isVictoryState) {
    const fluteGroup = new THREE.Group();
    fluteGroup.position.set(0.02, 0.18, 0.52);
    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.032, 0.22, 14),
      new THREE.MeshStandardMaterial({
        color: 0xfde68a,
        emissive: new THREE.Color(0xf59e0b),
        emissiveIntensity: 0.75,
        transparent: true,
        opacity: 0.88,
      }),
    );
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01, 0.01, 0.14, 8),
      whiteShirtMat,
    );
    stem.position.y = -0.17;
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.015, 12),
      whiteShirtMat,
    );
    base.position.y = -0.24;
    fluteGroup.add(bowl, stem, base);
    rightArmGroup.add(fluteGroup);
  }
  group.add(rightArmGroup);

  // Tuxedo trousers legs
  for (const side of [-0.13, 0.13]) {
    const leg = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.085, 0.62, 6, 10),
      tuxMat,
    );
    leg.position.set(side, 0.42, 0);
    group.add(leg);
  }

  group.scale.setScalar(params.scale);

  const animate = (
    t: number,
    phase: number,
    baseX: number,
    baseZ: number,
    speed: number,
  ) => {
    if (params.isVictoryState) {
      // Friendly NYE celebration sway & champagne toast raise (0:37–0:38)
      const sway = Math.sin(t * 2.0 + phase) * 0.08;
      group.position.set(baseX + sway * 0.5, -0.12, baseZ + 0.8);
      headGroup.rotation.z = Math.sin(t * 2.4 + phase) * 0.1;
      rightArmGroup.rotation.x = -0.38 + Math.sin(t * 3.0 + phase) * 0.16; // Raising toast!
      leftArmGroup.rotation.x = -0.15 + Math.cos(t * 2.5 + phase) * 0.12;
    } else {
      // Porthole window stalking & pawing against the glass (0:11–0:19)
      const cycle = (t * speed * 0.34 + phase * 0.2) % 1;
      const zPos = baseZ + cycle * 1.65;
      const sway = Math.sin(t * 2.3 + phase) * 0.12;
      const limp = Math.abs(Math.sin(t * 2.3 + phase)) * 0.06;

      group.position.set(baseX + sway * 0.7, -0.15 + limp, zPos);
      group.rotation.z = sway * 0.75;
      // Quirky head-tilt just like the pair of zombies peering through the porthole at 0:14!
      headGroup.rotation.z =
        (phase % 2 > 1 ? 0.24 : -0.24) + Math.sin(t * 1.9 + phase) * 0.14;
      leftArmGroup.rotation.x = -0.25 + Math.sin(t * 3.2 + phase) * 0.22;
      rightArmGroup.rotation.x = -0.28 + Math.cos(t * 3.0 + phase) * 0.22;
    }
  };

  return { group, animate };
}

export function ArWindowSpectacleCanvas({
  storyId,
  accentHex,
  secondaryHex,
  yawRad,
  pitchRad,
  actionPulse,
  isVictoryState = false,
}: ArWindowSpectacleCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const yawRef = useRef(yawRad);
  const pitchRef = useRef(pitchRad);
  const pulseTriggerRef = useRef(0);

  useEffect(() => {
    yawRef.current = yawRad;
  }, [yawRad]);

  useEffect(() => {
    pitchRef.current = pitchRad;
  }, [pitchRad]);

  useEffect(() => {
    if (actionPulse > 0) {
      pulseTriggerRef.current = 1;
      if (storyId === "zombie-outbreak" || storyId === "dino-escape") {
        playSound(isVictoryState ? "roomEscaped" : "arZombieThud");
      } else if (storyId === "spy-cipher" || storyId === "grand-heist") {
        playSound("arChopper");
      } else {
        playSound("arMaterialize");
      }
    }
  }, [actionPulse, storyId, isVictoryState]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 560;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(
      (storyId === "zombie-outbreak" || storyId === "dino-escape") && !isVictoryState
        ? 0x07150e
        : 0x05080d,
      0.055,
    );

    const camera = new THREE.PerspectiveCamera(56, width / height, 0.1, 80);
    camera.position.set(0, 1.5, 0);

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

    const accentColor = new THREE.Color(accentHex);
    const secondaryColor = new THREE.Color(secondaryHex);

    // Warm golden indoor fairy-light rim + cool teal moonlight outside (exact palette of zombie_escape.mp4!)
    const ambient = new THREE.AmbientLight(0x9ec5b8, 1.05);
    const moonLight = new THREE.DirectionalLight(0xcfe8ff, 1.5);
    moonLight.position.set(-3, 8, -5);
    const warmFairyRim = new THREE.PointLight(0xffcf70, 1.8, 10);
    warmFairyRim.position.set(0, 2.4, -1.2);
    scene.add(ambient, moonLight, warmFairyRim);

    // Floating glowing green pathogen spores OR golden cure sparkles / fireworks!
    const particleCount = 150;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 16;
      positions[i * 3 + 1] = Math.random() * 6 - 0.8;
      positions[i * 3 + 2] = -2.0 - Math.random() * 11;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: isVictoryState ? 0xfde047 : accentColor,
      size: 0.11,
      transparent: true,
      opacity: 0.82,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    const updateCallbacks: Array<(t: number, burst: number) => void> = [];

    if (storyId === "zombie-outbreak") {
      // 1. Bolted Industrial Quarantine Window Frame + Yellow/Black Hazard Stripes + Fairy-Light String! (0:11–0:19)
      const windowFrameGroup = new THREE.Group();
      windowFrameGroup.position.set(0, 1.52, -2.05);
      scene.add(windowFrameGroup);

      const frameMat = new THREE.MeshStandardMaterial({
        color: 0x2b363e,
        metalness: 0.65,
        roughness: 0.4,
      });
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 0.14), frameMat);
      topBar.position.y = 1.15;
      const botBar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 0.16), frameMat);
      botBar.position.y = -1.15;
      const leftBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.45, 0.14), frameMat);
      leftBar.position.x = -1.55;
      const rightBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.45, 0.14), frameMat);
      rightBar.position.x = 1.55;
      windowFrameGroup.add(topBar, botBar, leftBar, rightBar);

      // Steel rivets along the window frame + warm glowing fairy lights strung across the top!
      const boltGeo = new THREE.SphereGeometry(0.032, 8, 8);
      const fairyBulbGeo = new THREE.SphereGeometry(0.042, 10, 10);
      const fairyMat = new THREE.MeshBasicMaterial({ color: 0xffe08a });
      for (let i = -5; i <= 5; i++) {
        const boltTop = new THREE.Mesh(boltGeo, frameMat);
        boltTop.position.set(i * 0.27, 1.15, 0.08);
        const boltBot = new THREE.Mesh(boltGeo, frameMat);
        boltBot.position.set(i * 0.27, -1.15, 0.08);
        windowFrameGroup.add(boltTop, boltBot);

        // Warm NYE fairy light bulb drooping in a gentle catenary curve!
        const x = i * 0.28;
        const sag = Math.cos((i / 5) * (Math.PI / 2)) * 0.16;
        const bulb = new THREE.Mesh(fairyBulbGeo, fairyMat);
        bulb.position.set(x, 1.32 - sag, 0.14);
        windowFrameGroup.add(bulb);
      }

      // Yellow/black hazard stripe sill decal along bottom bar (0:11–0:19)
      for (let i = -6; i <= 6; i++) {
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 0.09, 0.02),
          new THREE.MeshBasicMaterial({
            color: i % 2 === 0 ? 0xeab308 : 0x111827,
          }),
        );
        stripe.position.set(i * 0.22, -1.15, 0.09);
        windowFrameGroup.add(stripe);
      }

      // 2. Stylized Cartoon Green Pathogen Gas Swirls drifting low along the glass (0:02–0:04)
      if (!isVictoryState) {
        const gasTex = buildCartoonGasSwirlTexture();
        const gasClouds: THREE.Mesh[] = [];
        for (let i = 0; i < 6; i++) {
          const cloud = new THREE.Mesh(
            new THREE.PlaneGeometry(1.45, 1.15),
            new THREE.MeshBasicMaterial({
              map: gasTex,
              transparent: true,
              opacity: 0.46,
              depthWrite: false,
            }),
          );
          cloud.position.set((i - 2.5) * 1.1, 0.45 + (i % 2) * 0.25, -2.5 - (i % 3) * 0.4);
          scene.add(cloud);
          gasClouds.push(cloud);
        }
        updateCallbacks.push((t) => {
          gasClouds.forEach((c, idx) => {
            c.position.x =
              (idx - 2.5) * 1.05 + Math.sin(t * 0.7 + idx * 1.1) * 0.45;
            c.rotation.z = Math.sin(t * 0.5 + idx) * 0.35;
          });
        });
      } else {
        // Act IV Victory Fireworks bursting in the night sky behind the cured Tuxedo Zombies! (0:36–0:39)
        const fireworkColors = [0xfde047, 0x4ade80, 0xfb7185];
        const bursts: THREE.Points[] = [];
        fireworkColors.forEach((hex, bIdx) => {
          const fwCount = 36;
          const fwPos = new Float32Array(fwCount * 3);
          for (let k = 0; k < fwCount; k++) {
            const phi = Math.acos(2 * Math.random() - 1);
            const theta = Math.random() * Math.PI * 2;
            const rad = 0.85 + Math.random() * 0.45;
            fwPos[k * 3] = Math.sin(phi) * Math.cos(theta) * rad;
            fwPos[k * 3 + 1] = Math.cos(phi) * rad;
            fwPos[k * 3 + 2] = Math.sin(phi) * Math.sin(theta) * rad;
          }
          const fwGeo = new THREE.BufferGeometry();
          fwGeo.setAttribute("position", new THREE.BufferAttribute(fwPos, 3));
          const pts = new THREE.Points(
            fwGeo,
            new THREE.PointsMaterial({
              color: hex,
              size: 0.12,
              transparent: true,
              opacity: 0.9,
            }),
          );
          pts.position.set((bIdx - 1) * 2.1, 2.5 + (bIdx % 2) * 0.5, -5.8);
          scene.add(pts);
          bursts.push(pts);
        });

        updateCallbacks.push((t) => {
          bursts.forEach((pts, idx) => {
            const cycle = (t * 0.75 + idx * 0.33) % 1;
            const s = 0.35 + cycle * 1.45;
            pts.scale.setScalar(s);
            (pts.material as THREE.PointsMaterial).opacity = Math.max(
              0,
              1 - cycle * 0.95,
            );
          });
        });
      }

      // 3. The Cast of Cartoon NYE Tuxedo Zombies outside the window!
      const zombieConfigs: Array<{
        x: number;
        z: number;
        speed: number;
        phase: number;
        scale: number;
        hair: "pompadour" | "tousled";
      }> = [
        { x: -0.45, z: -3.55, speed: 0.42, phase: 0.2, scale: 1.06, hair: "pompadour" },
        { x: 0.52, z: -3.7, speed: 0.38, phase: 1.5, scale: 0.98, hair: "tousled" },
        { x: -1.95, z: -4.25, speed: 0.34, phase: 2.7, scale: 1.02, hair: "tousled" },
        { x: 1.98, z: -4.1, speed: 0.36, phase: 0.9, scale: 1.04, hair: "pompadour" },
        { x: -3.2, z: -5.1, speed: 0.3, phase: 3.6, scale: 0.96, hair: "pompadour" },
        { x: 3.15, z: -5.0, speed: 0.32, phase: 4.1, scale: 1.0, hair: "tousled" },
      ];

      zombieConfigs.forEach((cfg) => {
        const built = buildStylizedTuxedoZombie({
          hairStyle: cfg.hair,
          isVictoryState,
          scale: cfg.scale,
        });
        scene.add(built.group);
        updateCallbacks.push((t) => {
          built.animate(t, cfg.phase, cfg.x, cfg.z, cfg.speed);
        });
      });

      // Cartoon green handprints pressing right onto the porthole glass (-1.85m)
      if (!isVictoryState) {
        const handTex = buildCartoonZombieHandTexture();
        const handMatLeft = new THREE.MeshBasicMaterial({
          map: handTex,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        });
        const handMatRight = handMatLeft.clone();

        const leftPrint = new THREE.Mesh(
          new THREE.PlaneGeometry(0.54, 0.54),
          handMatLeft,
        );
        leftPrint.position.set(-0.55, 1.58, -1.85);
        leftPrint.rotation.z = 0.14;

        const rightPrint = new THREE.Mesh(
          new THREE.PlaneGeometry(0.54, 0.54),
          handMatRight,
        );
        rightPrint.position.set(0.58, 1.48, -1.85);
        rightPrint.rotation.z = -0.18;

        scene.add(leftPrint, rightPrint);

        updateCallbacks.push((t, burst) => {
          const autoWave = Math.max(0, Math.sin(t * 0.9 - 0.8) - 0.45) * 1.5;
          const op = Math.min(0.94, Math.max(autoWave, burst * 0.96));
          handMatLeft.opacity = op;
          handMatRight.opacity = Math.min(
            0.94,
            Math.max(Math.max(0, Math.sin(t * 0.9 - 1.35) - 0.45) * 1.5, burst * 0.96),
          );
        });
      }
    } else if (storyId === "spy-cipher" || storyId === "grand-heist") {
      // 3D Tactical Extraction / Getaway Helicopter descending outside the window + sweeping volumetric searchlight
      const chopper = new THREE.Group();
      scene.add(chopper);

      const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x161c28,
        metalness: 0.72,
        roughness: 0.28,
      });
      const glassCockpitMat = new THREE.MeshStandardMaterial({
        color: accentColor,
        emissive: accentColor,
        emissiveIntensity: 0.45,
        metalness: 0.4,
        roughness: 0.15,
      });

      const fuselage = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.52, 1.15, 10, 18),
        bodyMat,
      );
      fuselage.rotation.z = Math.PI / 2;
      chopper.add(fuselage);

      const canopy = new THREE.Mesh(
        new THREE.SphereGeometry(0.46, 16, 16),
        glassCockpitMat,
      );
      canopy.position.set(0.55, 0.04, 0.15);
      canopy.scale.set(1.1, 0.85, 0.95);
      chopper.add(canopy);

      const tailBoom = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.22, 2.05, 12),
        bodyMat,
      );
      tailBoom.rotation.z = Math.PI / 2;
      tailBoom.position.set(-1.5, 0.14, 0);
      chopper.add(tailBoom);

      const tailFin = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.62, 0.08),
        bodyMat,
      );
      tailFin.position.set(-2.42, 0.34, 0);
      chopper.add(tailFin);

      const skidMat = new THREE.MeshStandardMaterial({
        color: 0x2c3547,
        metalness: 0.8,
        roughness: 0.3,
      });
      for (const side of [-0.42, 0.42]) {
        const skid = new THREE.Mesh(
          new THREE.CylinderGeometry(0.035, 0.035, 1.75, 10),
          skidMat,
        );
        skid.rotation.z = Math.PI / 2;
        skid.position.set(0.05, -0.64, side);
        chopper.add(skid);
      }

      const mainRotor = new THREE.Group();
      mainRotor.position.set(0, 0.64, 0);
      const bladeMat = new THREE.MeshBasicMaterial({
        color: 0xdbe4f0,
        transparent: true,
        opacity: 0.65,
      });
      const bladeA = new THREE.Mesh(
        new THREE.BoxGeometry(3.9, 0.025, 0.16),
        bladeMat,
      );
      const bladeB = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.025, 3.9),
        bladeMat,
      );
      const rotorBlurDisc = new THREE.Mesh(
        new THREE.CircleGeometry(1.95, 36),
        new THREE.MeshBasicMaterial({
          color: accentColor,
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
        }),
      );
      rotorBlurDisc.rotation.x = -Math.PI / 2;
      mainRotor.add(bladeA, bladeB, rotorBlurDisc);
      chopper.add(mainRotor);

      const tailRotor = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.08, 0.03),
        bladeMat,
      );
      tailRotor.position.set(-2.45, 0.38, 0.08);
      chopper.add(tailRotor);

      const redStrobe = new THREE.Mesh(
        new THREE.SphereGeometry(0.065, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xf87171 }),
      );
      redStrobe.position.set(0.1, -0.1, 0.54);
      const greenStrobe = new THREE.Mesh(
        new THREE.SphereGeometry(0.065, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x34d399 }),
      );
      greenStrobe.position.set(-2.42, 0.65, 0);
      chopper.add(redStrobe, greenStrobe);

      const coneGeo = new THREE.ConeGeometry(1.65, 5.6, 28, 1, true);
      coneGeo.translate(0, -2.8, 0);
      coneGeo.rotateX(-Math.PI / 2);
      const coneMat = new THREE.MeshBasicMaterial({
        color: storyId === "grand-heist" ? secondaryColor : 0xfff3c4,
        transparent: true,
        opacity: 0.2,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const searchlight = new THREE.Mesh(coneGeo, coneMat);
      searchlight.position.set(0.55, -0.35, 0.25);
      chopper.add(searchlight);

      const laserLines: THREE.Mesh[] = [];
      if (storyId === "grand-heist") {
        const laserMat = new THREE.MeshBasicMaterial({
          color: accentColor,
          transparent: true,
          opacity: 0.72,
        });
        for (let i = 0; i < 4; i++) {
          const beam = new THREE.Mesh(
            new THREE.CylinderGeometry(0.012, 0.012, 9, 8),
            laserMat,
          );
          beam.rotation.z = Math.PI / 2 + (i - 1.5) * 0.22;
          beam.position.set(0, 0.7 + i * 0.55, -2.2);
          scene.add(beam);
          laserLines.push(beam);
        }
      }

      updateCallbacks.push((t, burst) => {
        const approach = Math.min(1, t / 3.2);
        const hoverX = Math.sin(t * 0.65) * 0.75 + (1 - approach) * 2.4;
        const hoverY = 2.05 + Math.sin(t * 1.45) * 0.16 + (1 - approach) * 2.6;
        const hoverZ = -5.4 + approach * 0.85 - burst * 0.55;

        chopper.position.set(hoverX, hoverY, hoverZ);
        chopper.rotation.y = -0.95 + Math.sin(t * 0.5) * 0.28;
        chopper.rotation.z = Math.sin(t * 1.4) * 0.07;
        chopper.rotation.x = 0.08 + Math.cos(t * 1.1) * 0.05;

        mainRotor.rotation.y = t * 26;
        tailRotor.rotation.z = t * 32;

        searchlight.rotation.y = Math.sin(t * 1.15) * 0.45;
        searchlight.rotation.x = -0.22 + Math.cos(t * 0.9) * 0.18;
        coneMat.opacity = 0.18 + burst * 0.26 + Math.sin(t * 5) * 0.03;

        const blink = Math.sin(t * 9) > 0.35;
        redStrobe.visible = blink;
        greenStrobe.visible = !blink;

        laserLines.forEach((beam, idx) => {
          beam.position.y = 0.8 + idx * 0.48 + Math.sin(t * 1.6 + idx) * 0.32;
        });
      });
    } else if (storyId === "dino-escape") {
      // Escaped Dinosaur: Electrified perimeter fence, storm lightning & stalking T-Rex + raptors outside!
      const fenceGroup = new THREE.Group();
      fenceGroup.position.set(0, 1.3, -2.5);
      scene.add(fenceGroup);

      const postMat = new THREE.MeshStandardMaterial({
        color: 0x2a3138,
        metalness: 0.72,
        roughness: 0.35,
      });
      const wireColor = isVictoryState ? 0x22c55e : 0xf59e0b;
      const wireMat = new THREE.MeshBasicMaterial({
        color: wireColor,
        transparent: true,
        opacity: 0.65,
      });

      for (const px of [-2.4, 0, 2.4]) {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.075, 3.2, 8),
          postMat,
        );
        post.position.set(px, 0.2, 0);
        fenceGroup.add(post);

        const beacon = new THREE.Mesh(
          new THREE.SphereGeometry(0.1, 10, 10),
          new THREE.MeshBasicMaterial({
            color: isVictoryState ? 0x22c55e : 0xf59e0b,
          }),
        );
        beacon.position.set(px, 1.82, 0);
        fenceGroup.add(beacon);
      }

      const fenceWires: THREE.Mesh[] = [];
      for (let w = 0; w < 5; w++) {
        const wire = new THREE.Mesh(
          new THREE.BoxGeometry(5.4, 0.025, 0.025),
          wireMat,
        );
        wire.position.set(0, -0.7 + w * 0.52, 0);
        fenceGroup.add(wire);
        fenceWires.push(wire);
      }

      // Stalking T-Rex silhouette in the stormy distance
      const trex = new THREE.Group();
      trex.position.set(0, 1.45, -5.8);
      scene.add(trex);

      const dinoMat = new THREE.MeshStandardMaterial({
        color: 0x162119,
        roughness: 0.75,
        metalness: 0.1,
      });
      const eyeMat = new THREE.MeshBasicMaterial({
        color: isVictoryState ? 0x22c55e : 0xf59e0b,
      });

      const torso = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.25, 1.8), dinoMat);
      torso.position.set(0, 0.3, -0.5);
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.95, 0.65), dinoMat);
      neck.position.set(0, 1.05, 0.35);
      neck.rotation.x = 0.25;

      const headGroup = new THREE.Group();
      headGroup.position.set(0, 1.45, 0.72);
      const upperJaw = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 1.25), dinoMat);
      upperJaw.position.set(0, 0.14, 0.38);
      const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.24, 1.12), dinoMat);
      lowerJaw.position.set(0, -0.18, 0.32);

      const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), eyeMat);
      leftEye.position.set(-0.34, 0.22, 0.32);
      const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), eyeMat);
      rightEye.position.set(0.34, 0.22, 0.32);

      headGroup.add(upperJaw, lowerJaw, leftEye, rightEye);
      trex.add(torso, neck, headGroup);

      // Flanking raptor glowing eye pairs darting left and right
      const raptors: THREE.Group[] = [];
      for (const rx of [-2.1, 2.1]) {
        const raptor = new THREE.Group();
        raptor.position.set(rx, 0.85, -4.1);
        const rHead = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.58), dinoMat);
        const rEyeL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
        rEyeL.position.set(-0.15, 0.05, 0.18);
        const rEyeR = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
        rEyeR.position.set(0.15, 0.05, 0.18);
        raptor.add(rHead, rEyeL, rEyeR);
        scene.add(raptor);
        raptors.push(raptor);
      }

      const lightning = new THREE.PointLight(0xdbeafe, 0, 24);
      lightning.position.set(1.5, 5.5, -5.5);
      scene.add(lightning);

      updateCallbacks.push((t, burst) => {
        const retreat = isVictoryState ? Math.min(1, t * 0.25) : 0;
        const stomp = Math.abs(Math.sin(t * 2.2));
        trex.position.x = Math.sin(t * 0.55) * 0.95;
        trex.position.y = 1.42 + stomp * 0.18 + burst * 0.12;
        trex.position.z = -5.6 + Math.sin(t * 0.4) * 0.55 - retreat * 3.8 + burst * 0.65;
        trex.rotation.y = Math.sin(t * 0.45) * 0.28;

        headGroup.rotation.y = Math.sin(t * 1.1) * 0.3;
        lowerJaw.rotation.x = 0.08 + Math.max(0, Math.sin(t * 1.8)) * 0.28 + burst * 0.35;

        raptors.forEach((r, idx) => {
          const dir = idx === 0 ? -1 : 1;
          r.position.x = dir * (1.85 + Math.sin(t * 1.3 + idx * 2) * 0.65);
          r.position.y = 0.8 + Math.abs(Math.sin(t * 3.4 + idx)) * 0.22;
          r.position.z = -3.9 - retreat * 2.5 + Math.cos(t * 0.9 + idx) * 0.5;
          r.rotation.y = -dir * 0.35 + Math.sin(t * 1.7 + idx) * 0.2;
        });

        // Electric fence flicker + periodic storm lightning
        wireMat.opacity = isVictoryState
          ? 0.72 + Math.sin(t * 4) * 0.1
          : 0.35 + (Math.sin(t * 19) > 0.2 ? 0.45 : 0) + burst * 0.2;
        const flash = Math.sin(t * 0.9) > 0.96 || burst > 0.4 ? 4.2 : 0;
        lightning.intensity = flash;
      });
    } else if (storyId === "stillageddon") {
      // Stillageddon: Blue steel stillage hopper silhouette + pulsing amber/red bay strobes
      const bayGroup = new THREE.Group();
      bayGroup.position.set(0, 1.2, -3.6);
      scene.add(bayGroup);

      const steelMat = new THREE.MeshStandardMaterial({
        color: 0x2563eb,
        metalness: 0.72,
        roughness: 0.32,
      });

      for (const [lx, lz] of [
        [-0.75, -0.75],
        [0.75, -0.75],
        [-0.75, 0.75],
        [0.75, 0.75],
      ]) {
        const leg = new THREE.Mesh(
          new THREE.BoxGeometry(0.1, 2.2, 0.1),
          steelMat,
        );
        leg.position.set(lx, 0.1, lz);
        bayGroup.add(leg);
      }

      const funnel = new THREE.Mesh(
        new THREE.ConeGeometry(1.15, 1.1, 4),
        steelMat,
      );
      funnel.rotation.x = Math.PI;
      funnel.rotation.y = Math.PI / 4;
      funnel.position.set(0, 1.65, 0);
      bayGroup.add(funnel);

      const strobeLight = new THREE.PointLight(
        isVictoryState ? 0x22c55e : 0xf59e0b,
        2.5,
        14,
      );
      strobeLight.position.set(0, 3.2, 1.2);
      scene.add(strobeLight);

      updateCallbacks.push((t, burst) => {
        bayGroup.rotation.y = Math.sin(t * 0.45) * 0.35;
        strobeLight.intensity = isVictoryState
          ? 2.4 + Math.sin(t * 3) * 0.4
          : (Math.sin(t * 10) > 0 ? 3.5 : 0.4) + burst * 2.5;
      });
    } else {
      // Time Rift: Giant Brass Grandfather-Clock & Temporal Portal tearing open the night outside
      const portal = new THREE.Group();
      portal.position.set(0, 1.75, -4.6);
      scene.add(portal);

      const ringOuter = new THREE.Mesh(
        new THREE.TorusGeometry(1.75, 0.065, 16, 72),
        new THREE.MeshStandardMaterial({
          color: 0xc8963e,
          emissive: accentColor,
          emissiveIntensity: 0.4,
          metalness: 0.85,
          roughness: 0.22,
        }),
      );
      const ringMid = new THREE.Mesh(
        new THREE.TorusGeometry(1.28, 0.04, 14, 64),
        new THREE.MeshBasicMaterial({ color: secondaryColor }),
      );
      const ringInner = new THREE.Mesh(
        new THREE.TorusGeometry(0.82, 0.035, 14, 56),
        new THREE.MeshBasicMaterial({ color: accentColor }),
      );
      portal.add(ringOuter, ringMid, ringInner);

      const handHour = new THREE.Mesh(
        new THREE.BoxGeometry(0.07, 0.72, 0.04),
        new THREE.MeshBasicMaterial({ color: 0xf5f7fa }),
      );
      handHour.geometry.translate(0, 0.3, 0);
      const handMin = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 1.12, 0.04),
        new THREE.MeshBasicMaterial({ color: secondaryColor }),
      );
      handMin.geometry.translate(0, 0.48, 0);
      portal.add(handHour, handMin);

      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2;
        const tick = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.09, 0),
          new THREE.MeshBasicMaterial({
            color: i % 3 === 0 ? 0xe5b85b : secondaryColor,
          }),
        );
        tick.position.set(Math.cos(angle) * 1.52, Math.sin(angle) * 1.52, 0);
        portal.add(tick);
      }

      updateCallbacks.push((t, burst) => {
        const s = 1 + burst * 0.18 + Math.sin(t * 2) * 0.04;
        portal.scale.set(s, s, s);
        ringOuter.rotation.z = t * 0.35;
        ringMid.rotation.x = Math.sin(t * 0.9) * 0.55;
        ringMid.rotation.y = t * 0.75;
        ringInner.rotation.z = -t * 1.2;
        const dir = isVictoryState ? -1 : 1;
        handMin.rotation.z = dir * t * 2.4;
        handHour.rotation.z = dir * t * 0.45;
      });
    }

    let rafId = 0;
    const startTime = performance.now();

    const renderLoop = (now: number) => {
      rafId = requestAnimationFrame(renderLoop);
      const t = (now - startTime) / 1000;

      pulseTriggerRef.current = Math.max(0, pulseTriggerRef.current * 0.93 - 0.004);
      const burst = pulseTriggerRef.current;

      camera.rotation.order = "YXZ";
      camera.rotation.y = THREE.MathUtils.lerp(
        camera.rotation.y,
        yawRef.current,
        0.22,
      );
      camera.rotation.x = THREE.MathUtils.lerp(
        camera.rotation.x,
        pitchRef.current,
        0.22,
      );

      particles.rotation.y = Math.sin(t * 0.18) * 0.12;

      for (const cb of updateCallbacks) {
        cb(t, burst);
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(renderLoop);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 360;
      const h = container.clientHeight || 560;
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
  }, [storyId, accentHex, secondaryHex, isVictoryState]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
