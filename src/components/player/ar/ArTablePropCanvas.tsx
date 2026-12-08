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

function createHologramLabelSprite(
  code: string,
  name: string,
  accentHex: string,
): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Dark glass pill background
    ctx.fillStyle = "rgba(12, 14, 19, 0.82)";
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(12, 16, 488, 128, 28);
    ctx.fill();
    ctx.stroke();

    // Code tag
    ctx.fillStyle = accentHex;
    ctx.font = "bold 28px monospace";
    ctx.textAlign = "center";
    ctx.fillText(`ARTIFACT // ${code}`, 256, 62);

    // Artifact title
    ctx.fillStyle = "#F5F7FA";
    ctx.font = "bold 34px system-ui, -apple-system, sans-serif";
    ctx.fillText(name.slice(0, 24), 256, 112);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.75, 0.55, 1);
  return sprite;
}

/**
 * Builds a procedural zero-download 3D artifact mesh tailored to the Story Arc:
 * - zombie-outbreak: Bubbling glass Cryo-Vial with glowing serum, metallic end-caps, DNA helix & rising bubbles
 * - spy-cipher: Holographic encrypted Cipher Shard prism + rotating tactical reticle rings
 * - time-rift: Floating faceted Chrono-Shard crystal inside dual counter-rotating brass gyro rings
 * - grand-heist: Brilliant-cut rotating Midnight Diamond hovering over a laser containment pedestal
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

  // Glowing holographic containment coaster base ring on the table plane (Y = 0)
  const baseRingGeo = new THREE.RingGeometry(0.56, 0.68, 48);
  baseRingGeo.rotateX(-Math.PI / 2);
  const baseRingMat = new THREE.MeshBasicMaterial({
    color: accentColor,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.75,
  });
  const baseRing = new THREE.Mesh(baseRingGeo, baseRingMat);
  baseRing.position.y = 0.02;
  root.add(baseRing);

  const innerDiscGeo = new THREE.CircleGeometry(0.54, 40);
  innerDiscGeo.rotateX(-Math.PI / 2);
  const innerDiscMat = new THREE.MeshBasicMaterial({
    color: accentColor,
    transparent: true,
    opacity: 0.16,
  });
  const innerDisc = new THREE.Mesh(innerDiscGeo, innerDiscMat);
  innerDisc.position.y = 0.015;
  root.add(innerDisc);

  // Soft shadow disc beneath base so markerless placement grounds onto real tables
  const shadowGeo = new THREE.CircleGeometry(0.78, 32);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.38,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.005;
  root.add(shadowMesh);

  const floater = new THREE.Group();
  floater.position.y = 0.88;
  root.add(floater);

  const bubbles: THREE.Mesh[] = [];
  let ringA: THREE.Mesh | null = null;
  let ringB: THREE.Mesh | null = null;
  let coreMesh: THREE.Object3D | null = null;

  if (storyId === "zombie-outbreak") {
    // Outer borosilicate glass cylinder
    const glassGeo = new THREE.CylinderGeometry(0.32, 0.32, 1.25, 32, 1, false);
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdffef2,
      transparent: true,
      opacity: 0.34,
      roughness: 0.08,
      metalness: 0.1,
      transmission: 0.65,
      ior: 1.48,
    });
    const glass = new THREE.Mesh(glassGeo, glassMat);
    floater.add(glass);

    // Glowing liquid serum core inside vial
    const isCure = reward.actNumber === 4;
    const serumColor = isCure ? secondaryColor : accentColor;
    const serumGeo = new THREE.CylinderGeometry(0.265, 0.265, 0.94, 28);
    const serumMat = new THREE.MeshStandardMaterial({
      color: serumColor,
      emissive: serumColor,
      emissiveIntensity: 0.85,
      roughness: 0.2,
      transparent: true,
      opacity: 0.88,
    });
    const serum = new THREE.Mesh(serumGeo, serumMat);
    serum.position.y = -0.08;
    floater.add(serum);
    coreMesh = serum;

    // Brushed titanium top & bottom cryo-caps
    const capMat = new THREE.MeshStandardMaterial({
      color: 0x1e2533,
      metalness: 0.82,
      roughness: 0.25,
    });
    const topCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.35, 0.16, 32),
      capMat,
    );
    topCap.position.y = 0.66;
    floater.add(topCap);

    const nozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.2, 0.14, 24),
      capMat,
    );
    nozzle.position.y = 0.79;
    floater.add(nozzle);

    const botCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.35, 0.16, 32),
      capMat,
    );
    botCap.position.y = -0.66;
    floater.add(botCap);

    // Rising bio-bubbles inside the serum
    const bubbleGeo = new THREE.SphereGeometry(0.038, 12, 12);
    const bubbleMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.8,
    });
    for (let i = 0; i < 10; i++) {
      const b = new THREE.Mesh(bubbleGeo, bubbleMat);
      const angle = (i / 10) * Math.PI * 2;
      const r = 0.06 + (i % 3) * 0.055;
      b.position.set(
        Math.cos(angle) * r,
        -0.45 + (i / 10) * 0.85,
        Math.sin(angle) * r,
      );
      b.userData = { speed: 0.35 + (i % 4) * 0.12, phase: i * 0.7 };
      floater.add(b);
      bubbles.push(b);
    }

    // Orbiting containment scanner ring
    ringA = new THREE.Mesh(
      new THREE.TorusGeometry(0.48, 0.015, 12, 48),
      new THREE.MeshBasicMaterial({ color: accentColor }),
    );
    ringA.rotation.x = Math.PI / 2.4;
    floater.add(ringA);
  } else if (storyId === "spy-cipher") {
    // Encrypted gold/cyan hexagonal cipher monolith shard
    const shardGeo = new THREE.OctahedronGeometry(0.52, 0);
    shardGeo.scale(0.75, 1.35, 0.75);
    const shardMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: 0.45,
      metalness: 0.75,
      roughness: 0.18,
    });
    const shard = new THREE.Mesh(shardGeo, shardMat);
    floater.add(shard);
    coreMesh = shard;

    // Wireframe signal cage
    const wire = new THREE.Mesh(
      shardGeo.clone().scale(1.16, 1.16, 1.16),
      new THREE.MeshBasicMaterial({
        color: secondaryColor,
        wireframe: true,
        transparent: true,
        opacity: 0.65,
      }),
    );
    floater.add(wire);

    ringA = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.014, 12, 48),
      new THREE.MeshBasicMaterial({ color: accentColor }),
    );
    ringB = new THREE.Mesh(
      new THREE.TorusGeometry(0.72, 0.012, 12, 48),
      new THREE.MeshBasicMaterial({ color: secondaryColor }),
    );
    floater.add(ringA, ringB);
  } else if (storyId === "time-rift") {
    // Faceted glowing violet/cyan Chrono-Crystal + brass gyroscope rings
    const crystalGeo = new THREE.IcosahedronGeometry(0.44, 0);
    crystalGeo.scale(0.85, 1.4, 0.85);
    const crystalMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: secondaryColor,
      emissiveIntensity: 0.6,
      metalness: 0.35,
      roughness: 0.12,
    });
    const crystal = new THREE.Mesh(crystalGeo, crystalMat);
    floater.add(crystal);
    coreMesh = crystal;

    ringA = new THREE.Mesh(
      new THREE.TorusGeometry(0.64, 0.022, 14, 52),
      new THREE.MeshStandardMaterial({
        color: 0xe5b85b,
        metalness: 0.85,
        roughness: 0.22,
      }),
    );
    ringB = new THREE.Mesh(
      new THREE.TorusGeometry(0.78, 0.016, 14, 52),
      new THREE.MeshBasicMaterial({ color: secondaryColor }),
    );
    floater.add(ringA, ringB);
  } else {
    // Grand Heist: Brilliant-cut Midnight Diamond / Vault Jewel
    const diamondGeo = new THREE.ConeGeometry(0.54, 0.78, 8);
    diamondGeo.rotateX(Math.PI);
    const crownGeo = new THREE.CylinderGeometry(0.32, 0.54, 0.26, 8);
    crownGeo.translate(0, 0.52, 0);

    const gemMat = new THREE.MeshPhysicalMaterial({
      color: 0xffe4ec,
      emissive: accentColor,
      emissiveIntensity: 0.38,
      metalness: 0.15,
      roughness: 0.05,
      transmission: 0.72,
      ior: 2.4,
    });

    const gemGroup = new THREE.Group();
    const pavilion = new THREE.Mesh(diamondGeo, gemMat);
    pavilion.position.y = 0;
    const crown = new THREE.Mesh(crownGeo, gemMat);
    gemGroup.add(pavilion, crown);
    gemGroup.position.y = -0.15;
    floater.add(gemGroup);
    coreMesh = gemGroup;

    ringA = new THREE.Mesh(
      new THREE.TorusGeometry(0.65, 0.014, 12, 48),
      new THREE.MeshBasicMaterial({ color: secondaryColor }),
    );
    ringA.rotation.x = Math.PI / 2;
    floater.add(ringA);
  }

  if (withLabel) {
    const label = createHologramLabelSprite(
      reward.code,
      reward.name,
      `#${accentColor.getHexString()}`,
    );
    label.position.set(0, 1.92, 0);
    root.add(label);
  }

  const animate = (t: number, pulseBoost: number) => {
    const hover = Math.sin(t * 2.1) * 0.06;
    floater.position.y = 0.88 + hover + pulseBoost * 0.18;
    floater.rotation.y = t * 0.85 + pulseBoost * 3.5;

    const s = 1 + pulseBoost * 0.22;
    floater.scale.set(s, s, s);

    baseRing.rotation.z = t * 0.5;
    innerDiscMat.opacity = 0.14 + Math.sin(t * 3.2) * 0.06 + pulseBoost * 0.25;

    if (ringA) {
      ringA.rotation.x = t * 1.3;
      ringA.rotation.y = t * 0.9;
    }
    if (ringB) {
      ringB.rotation.y = -t * 1.1;
      ringB.rotation.z = t * 0.8;
    }
    if (coreMesh && storyId !== "zombie-outbreak") {
      coreMesh.rotation.y = t * 0.6;
    }

    for (const b of bubbles) {
      const { speed, phase } = b.userData as { speed: number; phase: number };
      const yNorm = ((t * speed + phase) % 1) * 0.84 - 0.42;
      b.position.y = yNorm;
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
    camera.position.set(0, 1.35, 3.8);
    camera.lookAt(0, 0.6, 0);

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
    // Cap pixel ratio at 2 to keep iOS Retina GPUs cool on NYE
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // Lighting tailored for glowing glass & metals
    const ambient = new THREE.AmbientLight(0xffffff, 1.15);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.9);
    keyLight.position.set(2.5, 4.5, 3.5);
    const accentLight = new THREE.PointLight(new THREE.Color(accentHex), 2.4, 8);
    accentLight.position.set(0, 1.2, 1.2);
    scene.add(ambient, keyLight, accentLight);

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
      const radius = 0.85;
      allCollectedRewards.forEach((item, idx) => {
        const angle = (idx / count) * Math.PI * 2 - Math.PI / 4;
        const built = buildStoryArtifactGroup(
          storyId,
          item,
          accentColor,
          secondaryColor,
          true,
        );
        built.root.scale.setScalar(0.68);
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

      // Decay tap-synthesize pulse smoothly
      pulseRef.current = Math.max(0, pulseRef.current * 0.92 - 0.004);
      const boost = pulseRef.current;

      const pose = latestPoseRef.current;
      const manual = latestManualRef.current;
      const gyro = latestGyroRef.current;

      if (pose) {
        // Locked onto a printed AR Table Coaster (or doorway QR poster!)
        const worldX = pose.ndcX * 1.45;
        const worldY = pose.ndcY * 1.1 - 0.35;
        const targetScale = Math.min(1.45, Math.max(0.52, pose.scale * 2.85));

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
        // Markerless tap-to-place table mode with subtle gyroscope parallax
        const gyroOffsetX = gyro ? THREE.MathUtils.clamp(gyro.gamma / 90, -0.45, 0.45) : 0;
        const gyroOffsetY = gyro
          ? THREE.MathUtils.clamp((gyro.beta - 55) / 90, -0.35, 0.35)
          : 0;

        const targetX = manual.ndcX * 1.25 - gyroOffsetX * 0.55;
        const targetY = manual.ndcY * 1.0 - 0.3 - gyroOffsetY * 0.45;

        anchorGroup.position.lerp(new THREE.Vector3(targetX, targetY, 0), 0.22);
        anchorGroup.scale.lerp(new THREE.Vector3(0.95, 0.95, 0.95), 0.22);
        anchorGroup.rotation.x = THREE.MathUtils.lerp(anchorGroup.rotation.x, 0.12, 0.2);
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
