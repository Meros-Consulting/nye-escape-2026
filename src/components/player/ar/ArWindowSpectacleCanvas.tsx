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
  /** WhetherAct IV cure/victory state is active */
  isVictoryState?: boolean;
}

function buildHandprintTexture(colorHex: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = colorHex;
    ctx.shadowColor = colorHex;
    ctx.shadowBlur = 22;

    // Palm
    ctx.beginPath();
    ctx.ellipse(128, 155, 42, 48, 0, 0, Math.PI * 2);
    ctx.fill();

    // 5 fingers splayed against glass
    const fingers = [
      { x: 68, y: 128, rx: 10, ry: 28, rot: -0.55 },
      { x: 92, y: 84, rx: 10, ry: 38, rot: -0.22 },
      { x: 124, y: 72, rx: 11, ry: 44, rot: 0 },
      { x: 156, y: 82, rx: 10, ry: 39, rot: 0.2 },
      { x: 182, y: 106, rx: 9, ry: 32, rot: 0.44 },
    ];
    for (const f of fingers) {
      ctx.beginPath();
      ctx.ellipse(f.x, f.y, f.rx, f.ry, f.rot, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Renders the 3DOF Gyroscope-Anchored Window/Perimeter AR Spectacle over the live camera feed:
 * - zombie-outbreak: Shambling 3D zombie horde in rolling fog across a 110° window arc + glowing biohazard handprints slamming against the glass
 * - spy-cipher: Descending 3D tactical extraction helicopter outside the window with spinning main/tail rotors, navigation strobes, and a volumetric spotlight sweeping across the room
 * - time-rift: Giant counter-rotating golden/violet clockwork portal & floating chrono-debris tearing open the night sky
 * - grand-heist: Sweeping vault security laser grid + hovering getaway chopper searchlights outside
 */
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
      if (storyId === "zombie-outbreak") {
        playSound("arZombieThud");
      } else if (storyId === "spy-cipher" || storyId === "grand-heist") {
        playSound("arChopper");
      } else {
        playSound("arMaterialize");
      }
    }
  }, [actionPulse, storyId]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 560;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x05080d, 0.065);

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

    const ambient = new THREE.AmbientLight(0x8fa8c8, 0.85);
    const moonLight = new THREE.DirectionalLight(0xcfe4ff, 1.35);
    moonLight.position.set(-4, 9, -6);
    scene.add(ambient, moonLight);

    // Ambient floating night particles (fog spores / rain / golden cure mist / temporal sparks)
    const particleCount = 140;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 16;
      positions[i * 3 + 1] = Math.random() * 6 - 1;
      positions[i * 3 + 2] = -2.2 - Math.random() * 12;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: isVictoryState ? secondaryColor : accentColor,
      size: 0.09,
      transparent: true,
      opacity: 0.72,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    const updateCallbacks: Array<(t: number, burst: number) => void> = [];

    if (storyId === "zombie-outbreak") {
      // Build a 7-zombie shambling horde spread across the exterior window panorama (-55° to +55°)
      const silhouetteMat = new THREE.MeshStandardMaterial({
        color: 0x0d1512,
        roughness: 0.9,
        emissive: isVictoryState ? secondaryColor : new THREE.Color(0x092419),
        emissiveIntensity: 0.35,
      });
      const eyeMat = new THREE.MeshBasicMaterial({
        color: isVictoryState ? secondaryColor : accentColor,
      });

      const zombieConfigs = [
        { x: 0, z: -3.4, speed: 0.42, phase: 0.0, scale: 1.04 },
        { x: -1.65, z: -4.2, speed: 0.35, phase: 1.4, scale: 0.96 },
        { x: 1.75, z: -3.9, speed: 0.38, phase: 2.7, scale: 1.0 },
        { x: -3.1, z: -5.3, speed: 0.3, phase: 0.8, scale: 0.92 },
        { x: 3.0, z: -5.1, speed: 0.33, phase: 3.9, scale: 1.06 },
        { x: -0.85, z: -6.2, speed: 0.28, phase: 4.5, scale: 0.98 },
        { x: 1.05, z: -6.5, speed: 0.31, phase: 2.1, scale: 0.94 },
      ];

      zombieConfigs.forEach((cfg) => {
        const zGroup = new THREE.Group();

        // Torso
        const torso = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.24, 0.56, 8, 12),
          silhouetteMat,
        );
        torso.position.y = 1.08;
        torso.rotation.z = 0.08;
        zGroup.add(torso);

        // Head + glowing biohazard eyes
        const headGroup = new THREE.Group();
        headGroup.position.set(0.03, 1.62, 0.05);
        const head = new THREE.Mesh(
          new THREE.SphereGeometry(0.165, 14, 14),
          silhouetteMat,
        );
        const leftEye = new THREE.Mesh(
          new THREE.SphereGeometry(0.026, 8, 8),
          eyeMat,
        );
        leftEye.position.set(-0.055, 0.02, 0.145);
        const rightEye = new THREE.Mesh(
          new THREE.SphereGeometry(0.026, 8, 8),
          eyeMat,
        );
        rightEye.position.set(0.055, 0.015, 0.145);
        headGroup.add(head, leftEye, rightEye);
        zGroup.add(headGroup);

        // Reaching arms toward the window
        const leftArm = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.068, 0.52, 6, 10),
          silhouetteMat,
        );
        leftArm.position.set(-0.31, 1.24, 0.24);
        leftArm.rotation.x = Math.PI / 2.3;

        const rightArm = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.068, 0.52, 6, 10),
          silhouetteMat,
        );
        rightArm.position.set(0.31, 1.2, 0.26);
        rightArm.rotation.x = Math.PI / 2.2;
        zGroup.add(leftArm, rightArm);

        // Legs
        const leftLeg = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.085, 0.62, 6, 10),
          silhouetteMat,
        );
        leftLeg.position.set(-0.13, 0.42, 0);
        const rightLeg = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.085, 0.62, 6, 10),
          silhouetteMat,
        );
        rightLeg.position.set(0.13, 0.42, 0);
        zGroup.add(leftLeg, rightLeg);

        zGroup.scale.setScalar(cfg.scale);
        scene.add(zGroup);

        updateCallbacks.push((t) => {
          // Loop depth approach from far fog (-7.5m) up to the window glass (-2.35m)
          const cycle = ((t * cfg.speed * 0.35 + cfg.phase * 0.2) % 1);
          const zPos = cfg.z + cycle * 1.65;
          const sway = Math.sin(t * 2.2 + cfg.phase) * 0.11;
          const limp = Math.abs(Math.sin(t * 2.2 + cfg.phase)) * 0.06;

          zGroup.position.set(cfg.x + sway * 0.7, -0.15 + limp, zPos);
          zGroup.rotation.z = sway * 0.85;
          headGroup.rotation.z = -0.18 + Math.sin(t * 1.7 + cfg.phase) * 0.15;
          leftArm.rotation.x = Math.PI / 2.3 + Math.sin(t * 3.1 + cfg.phase) * 0.18;
          rightArm.rotation.x =
            Math.PI / 2.2 + Math.cos(t * 2.9 + cfg.phase) * 0.18;
        });
      });

      // Glowing biohazard handprint slamming onto the "window glass" plane (-1.75m)
      const handTex = buildHandprintTexture(accentHex);
      const handMat = new THREE.MeshBasicMaterial({
        map: handTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const handPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), handMat);
      handPlane.position.set(0.28, 1.52, -1.75);
      scene.add(handPlane);

      updateCallbacks.push((t, burst) => {
        // Periodic eerie handprint or instant slam on player tap
        const autoWave = Math.max(0, Math.sin(t * 0.85 - 1.2) - 0.55) * 1.4;
        handMat.opacity = Math.min(0.92, Math.max(autoWave, burst * 0.95));
      });
    } else if (storyId === "spy-cipher" || storyId === "grand-heist") {
      // 3D Tactical Extraction / Getaway Helicopter descending outside the window + sweeping volumetric searchlight!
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

      // Fuselage cabin
      const fuselage = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.52, 1.15, 10, 18),
        bodyMat,
      );
      fuselage.rotation.z = Math.PI / 2;
      chopper.add(fuselage);

      // Glowing cockpit canopy facing the window
      const canopy = new THREE.Mesh(
        new THREE.SphereGeometry(0.46, 16, 16),
        glassCockpitMat,
      );
      canopy.position.set(0.55, 0.04, 0.15);
      canopy.scale.set(1.1, 0.85, 0.95);
      chopper.add(canopy);

      // Tail boom + vertical stabilizer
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

      // Landing skids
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

      // Main 4-blade rotor assembly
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

      // Tail rotor
      const tailRotor = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.08, 0.03),
        bladeMat,
      );
      tailRotor.position.set(-2.45, 0.38, 0.08);
      chopper.add(tailRotor);

      // Navigation strobes (red port / emerald starboard)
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

      // Volumetric searchlight cone sweeping from chopper belly toward the player's window!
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

      // For Grand Heist: also add sweeping crimson vault security lasers across the frame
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
        // Chopper descends from upper right sky into a menacing hover right outside the window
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

        // Sweep searchlight cone toward the window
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
    } else {
      // Time Rift: Giant luminous Temporal Clockwork Portal tearing open the night outside the window
      const portal = new THREE.Group();
      portal.position.set(0, 1.75, -4.6);
      scene.add(portal);

      const ringOuter = new THREE.Mesh(
        new THREE.TorusGeometry(1.75, 0.055, 16, 72),
        new THREE.MeshStandardMaterial({
          color: 0xe5b85b,
          emissive: accentColor,
          emissiveIntensity: 0.45,
          metalness: 0.85,
          roughness: 0.2,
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

      // Clock hands spinning backwards inside the rift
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

      // 12 floating Roman/tick shards around rim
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
        // Hands spin backwards until timeline restored!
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

      // Smoothly pan camera with phone gyroscope / touch drag across the window!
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
