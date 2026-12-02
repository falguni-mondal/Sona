"use client";

const connectedElements = new WeakMap();

let audioCtx = null;
let analyser = null;
let freqData = null;
let demoPulseEnergy = 0;

export const audioTelemetry = {
  bass: 0,
  mid: 0,
  treble: 0,
  energy: 0,
  speaking: 0,
  scrollProgress: 0,
  scrollVelocity: 0,
  isPlaying: false,
};

export function getFrequencyData() {
  if (!analyser || !freqData) return null;
  analyser.getByteFrequencyData(freqData);
  return freqData;
}

export function connectAudioElement(audioEl) {
  if (typeof window === "undefined" || !audioEl) return null;

  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.82;
    freqData = new Uint8Array(analyser.frequencyBinCount);
    analyser.connect(audioCtx.destination);
  }

  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }

  if (!connectedElements.has(audioEl)) {
    const source = audioCtx.createMediaElementSource(audioEl);
    source.connect(analyser);
    connectedElements.set(audioEl, source);
  }

  return analyser;
}

export function setAudioPlaying(playing) {
  audioTelemetry.isPlaying = playing;
  if (playing && audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
}

/**
 * Triggers a short synthetic acoustic burst so you can test the GLSL shader
 * before wiring up TTS audio.
 */
export function triggerDemoPulse(strength = 1.0) {
  demoPulseEnergy = Math.min(1.25, Math.max(demoPulseEnergy, strength));
}

export function sampleAudioTelemetry(deltaSec = 0.016) {
  let targetBass = 0;
  let targetMid = 0;
  let targetTreble = 0;
  let targetSpeaking = 0;

  if (analyser && freqData && audioTelemetry.isPlaying) {
    analyser.getByteFrequencyData(freqData);
    const len = freqData.length; // 128 bins

    let bassSum = 0;
    let midSum = 0;
    let trebleSum = 0;

    for (let i = 0; i < 12; i++) bassSum += freqData[i];
    for (let i = 12; i < 48; i++) midSum += freqData[i];
    for (let i = 48; i < Math.min(104, len); i++) trebleSum += freqData[i];

    targetBass = Math.min(1, bassSum / (12 * 210));
    targetMid = Math.min(1, midSum / (36 * 185));
    targetTreble = Math.min(1, trebleSum / (56 * 150));
    targetSpeaking = 1;
  } else if (demoPulseEnergy > 0.005) {
    const t = performance.now() * 0.008;
    targetBass = demoPulseEnergy * (0.6 + 0.4 * Math.sin(t * 1.4));
    targetMid = demoPulseEnergy * (0.55 + 0.45 * Math.cos(t * 2.1));
    targetTreble = demoPulseEnergy * (0.5 + 0.5 * Math.sin(t * 3.3));
    targetSpeaking = Math.min(1, demoPulseEnergy * 1.3);
    demoPulseEnergy = Math.max(0, demoPulseEnergy - deltaSec * 0.65);
  }

  const smooth = 1 - Math.exp(-deltaSec * 9.5);
  audioTelemetry.bass += (targetBass - audioTelemetry.bass) * smooth;
  audioTelemetry.mid += (targetMid - audioTelemetry.mid) * smooth;
  audioTelemetry.treble += (targetTreble - audioTelemetry.treble) * smooth;
  audioTelemetry.energy =
    audioTelemetry.bass * 0.45 +
    audioTelemetry.mid * 0.35 +
    audioTelemetry.treble * 0.2;
  audioTelemetry.speaking +=
    (targetSpeaking - audioTelemetry.speaking) * (1 - Math.exp(-deltaSec * 5.0));

  return audioTelemetry;
}