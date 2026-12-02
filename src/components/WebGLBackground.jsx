"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import gsap from "gsap";
import {
  orbVertexShader,
  orbFragmentShader,
  haloVertexShader,
  haloFragmentShader,
} from "@/shaders/acousticField";
import { audioTelemetry, sampleAudioTelemetry } from "@/lib/audioBus";

export default function WebGLBackground() {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    const isMobile = window.innerWidth < 768;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);

    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      42,
      window.innerWidth / window.innerHeight,
      0.1,
      100
    );
    camera.position.set(0, 0, isMobile ? 6.6 : 5.4);

    const acousticGroup = new THREE.Group();
    scene.add(acousticGroup);

    const initialLight =
      document.documentElement.dataset.theme === "light" ? 1 : 0;

    const orbGeometry = new THREE.IcosahedronGeometry(
      1.48,
      isMobile ? 36 : 64
    );
    const orbUniforms = {
      uTime: { value: 0 },
      uBass: { value: 0 },
      uMid: { value: 0 },
      uTreble: { value: 0 },
      uSpeaking: { value: 0 },
      uScroll: { value: 0 },
      uVelocity: { value: 0 },
      uLightMode: { value: initialLight },
    };

    const orbMaterial = new THREE.ShaderMaterial({
      vertexShader: orbVertexShader,
      fragmentShader: orbFragmentShader,
      uniforms: orbUniforms,
      transparent: true,
    });

    const orbMesh = new THREE.Mesh(orbGeometry, orbMaterial);
    acousticGroup.add(orbMesh);

    const particleCount = isMobile ? 750 : 1500;
    const positions = new Float32Array(particleCount * 3);
    const scales = new Float32Array(particleCount);
    const phases = new Float32Array(particleCount);

    for (let i = 0; i < particleCount; i++) {
      const angle = (i / particleCount) * Math.PI * 2 + Math.random() * 0.25;
      const radius = 2.15 + Math.random() * 1.45;
      const spreadY = (Math.random() - 0.5) * 0.65;

      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = spreadY;
      positions[i * 3 + 2] = Math.sin(angle) * radius;

      scales[i] = 0.6 + Math.random() * 1.6;
      phases[i] = Math.random();
    }

    const haloGeometry = new THREE.BufferGeometry();
    haloGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    haloGeometry.setAttribute("aScale", new THREE.BufferAttribute(scales, 1));
    haloGeometry.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));

    const haloUniforms = {
      uTime: { value: 0 },
      uMid: { value: 0 },
      uTreble: { value: 0 },
      uScroll: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uLightMode: { value: initialLight },
    };

    const haloMaterial = new THREE.ShaderMaterial({
      vertexShader: haloVertexShader,
      fragmentShader: haloFragmentShader,
      uniforms: haloUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });

    const haloPoints = new THREE.Points(haloGeometry, haloMaterial);
    haloPoints.rotation.x = 0.34;
    haloPoints.rotation.z = -0.18;
    acousticGroup.add(haloPoints);

    const pointer = { targetX: 0, targetY: 0, x: 0, y: 0 };

    const handlePointerMove = (e) => {
      pointer.targetX = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.targetY = -(e.clientY / window.innerHeight - 0.5) * 2;
    };

    const handleResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const mobileNow = w < 768;
      const pr = Math.min(window.devicePixelRatio || 1, mobileNow ? 1.5 : 2);

      camera.aspect = w / h;
      camera.position.z = mobileNow ? 6.6 : 5.4;
      camera.updateProjectionMatrix();

      renderer.setPixelRatio(pr);
      renderer.setSize(w, h);
      haloUniforms.uPixelRatio.value = pr;
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("resize", handleResize);

    let elapsed = 0;
    let lightBlend = initialLight;

    const renderFrame = (_time, deltaMs) => {
      const dt = Math.min((deltaMs || 16.67) / 1000, 0.05);
      elapsed += reducedMotion ? dt * 0.2 : dt;

      const targetLight =
        document.documentElement.dataset.theme === "light" ? 1 : 0;
      lightBlend += (targetLight - lightBlend) * (1 - Math.exp(-dt * 8));

      const telemetry = sampleAudioTelemetry(dt);

      orbUniforms.uTime.value = elapsed;
      orbUniforms.uBass.value = telemetry.bass;
      orbUniforms.uMid.value = telemetry.mid;
      orbUniforms.uTreble.value = telemetry.treble;
      orbUniforms.uSpeaking.value = telemetry.speaking;
      orbUniforms.uScroll.value = telemetry.scrollProgress;
      orbUniforms.uVelocity.value = telemetry.scrollVelocity;
      orbUniforms.uLightMode.value = lightBlend;

      haloUniforms.uTime.value = elapsed;
      haloUniforms.uMid.value = telemetry.mid;
      haloUniforms.uTreble.value = telemetry.treble;
      haloUniforms.uScroll.value = telemetry.scrollProgress;
      haloUniforms.uLightMode.value = lightBlend;

      pointer.x += (pointer.targetX - pointer.x) * 0.04;
      pointer.y += (pointer.targetY - pointer.y) * 0.04;

      const scrollShiftX = Math.sin(telemetry.scrollProgress * Math.PI) * 0.85;
      const scrollShiftY = (telemetry.scrollProgress - 0.35) * -0.4;

      acousticGroup.position.x = pointer.x * 0.28 + scrollShiftX;
      acousticGroup.position.y = pointer.y * 0.22 + scrollShiftY;

      orbMesh.rotation.y = elapsed * 0.14 + pointer.x * 0.25;
      orbMesh.rotation.x = elapsed * 0.08 + pointer.y * 0.18;
      haloPoints.rotation.y = -elapsed * 0.09 - telemetry.scrollProgress * 0.9;

      const scale = 1 + telemetry.bass * 0.075;
      orbMesh.scale.setScalar(scale);

      renderer.render(scene, camera);
    };

    gsap.ticker.add(renderFrame);

    return () => {
      gsap.ticker.remove(renderFrame);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("resize", handleResize);

      orbGeometry.dispose();
      orbMaterial.dispose();
      haloGeometry.dispose();
      haloMaterial.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: "var(--vignette)" }}
      />
    </div>
  );
}