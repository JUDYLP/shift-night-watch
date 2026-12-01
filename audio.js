"use strict";

const shiftAudio = (() => {
  const Audio = window.AudioContext || window.webkitAudioContext;
  let enabled = Boolean(Audio);
  let context, master, compressor, noise, suspendTimer;
  const voices = new Set();
  try {
    enabled = enabled && localStorage.getItem("shift-audio") !== "off";
  } catch { /* Storage can be unavailable on file URLs. */ }

  // Pink noise supplies both the long roof wash and short, band-limited impacts.
  function makeNoise(seconds) {
    const buffer = context.createBuffer(1, Math.round(context.sampleRate * seconds), context.sampleRate);
    const data = buffer.getChannelData(0);
    let a = 0, b = 0, c = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      a = 0.99765 * a + white * 0.099046;
      b = 0.963 * b + white * 0.2965164;
      c = 0.57 * c + white * 1.0526913;
      data[i] = (a + b + c + white * 0.1848) * 0.19;
    }
    return buffer;
  }

  function startAtmosphere() {
    const rain = context.createBufferSource();
    rain.buffer = noise;
    rain.loop = true;
    const roof = context.createBiquadFilter();
    roof.type = "highpass";
    roof.frequency.value = 580;
    const rainLevel = context.createGain();
    rainLevel.gain.value = 0.15;
    rain.connect(roof).connect(rainLevel).connect(master);
    rain.start();

    // Tiny damped resonances make individual drops ring against the sheet metal.
    const roofBuffer = context.createBuffer(1, noise.length, context.sampleRate);
    const samples = roofBuffer.getChannelData(0);
    for (let onset = 0; onset < samples.length; ) {
      const pitch = 470 + Math.random() * 1350;
      const strength = 0.008 + Math.random() * 0.031;
      const length = Math.min(samples.length - onset, Math.ceil(context.sampleRate * 0.09));
      for (let n = 0; n < length; n++) {
        const t = n / context.sampleRate;
        samples[onset + n] += Math.sin(2 * Math.PI * pitch * t) * Math.exp(-t * 82) * strength;
      }
      onset += Math.max(1, Math.floor(context.sampleRate * (0.015 + Math.random() * 0.15)));
    }
    const roofHits = context.createBufferSource();
    roofHits.buffer = roofBuffer;
    roofHits.loop = true;
    roofHits.connect(master);
    roofHits.start();

    const motor = context.createOscillator();
    const motorLevel = context.createGain();
    motor.type = "triangle";
    motor.frequency.value = 53;
    motorLevel.gain.value = 0.045;
    motor.connect(motorLevel).connect(master);
    const tremolo = context.createOscillator();
    const depth = context.createGain();
    tremolo.frequency.value = 2.8;
    depth.gain.value = 0.009;
    tremolo.connect(depth).connect(motorLevel.gain);
    motor.start();
    tremolo.start();
  }

  function wake() {
    if (!enabled || document.hidden) return;
    clearTimeout(suspendTimer);
    try {
      if (!context) {
        context = new Audio();
        master = context.createGain();
        master.gain.value = 0;
        compressor = context.createDynamicsCompressor();
        compressor.threshold.value = -16;
        compressor.ratio.value = 4;
        master.connect(compressor).connect(context.destination);
        noise = makeNoise(4.7);
        startAtmosphere();
      }
      if (context.state !== "running") context.resume().catch(() => {});
      master.gain.cancelScheduledValues(context.currentTime);
      master.gain.setTargetAtTime(0.48, context.currentTime, 0.025);
    } catch { /* Visual feedback remains available on audio-restricted devices. */ }
  }

  function quiet() {
    if (!context || !master) return;
    const now = context.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(0, now, 0.012);
    for (const source of voices) source.stop(now + 0.05);
    clearTimeout(suspendTimer);
    suspendTimer = setTimeout(() => {
      if ((!enabled || document.hidden) && context.state === "running") context.suspend().catch(() => {});
    }, 90);
  }

  function toggle() {
    if (!Audio) return;
    enabled = !enabled;
    if (enabled) wake(); else quiet();
    try {
      localStorage.setItem("shift-audio", enabled ? "on" : "off");
    } catch { /* Keep the session preference. */ }
  }

  function envelope(source, output, onset, duration, level, attack) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, onset);
    gain.gain.exponentialRampToValueAtTime(level, onset + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, onset + duration);
    output.connect(gain).connect(master);
    voices.add(source);
    source.onended = () => {
      voices.delete(source);
      source.disconnect();
      if (output !== source) output.disconnect();
      gain.disconnect();
    };
    source.start(onset);
    source.stop(onset + duration + 0.01);
  }

  function tone(time, hz, endHz, duration, level, type = "sine", attack = 0.006) {
    const osc = context.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, time);
    osc.frequency.exponentialRampToValueAtTime(endHz, time + duration);
    envelope(osc, osc, time, duration, level, attack);
  }

  function impact(time, hz, duration, level, attack = 0.002) {
    const src = context.createBufferSource();
    src.buffer = noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = hz;
    filter.Q.value = 0.85;
    src.connect(filter);
    envelope(src, filter, time, duration, level, attack);
  }

  function play(cue, route) {
    // Autonomous weather cannot create or resume an AudioContext before a gesture.
    if (!enabled || document.hidden || !master || !noise) return;
    const t = context.currentTime + 0.008;
    switch (cue) {
      case "select":
        impact(t, 1950, 0.045, 0.67);
        tone(t + 0.024, 192, 100, 0.075, 0.23, "triangle");
        break;
      case "cancel":
        impact(t, 440, 0.045, 0.26);
        tone(t, 103, 55, 0.085, 0.16, "triangle");
        break;
      case "confirm": {
        const pitch = { oxygen: 0.88, beacon: 1.16, cargo: 0.77 }[route] ?? 1;
        tone(t, 88 * pitch, 430 * pitch, 0.14, 0.27, "triangle", 0.095);
        impact(t + 0.108, 1050, 0.16, 0.85);
        tone(t + 0.116, 130 * pitch, 40 * pitch, 0.23, 0.58);
        break;
      }
      case "low":
        for (const offset of [0, 0.35]) {
          tone(t + offset, 124, 107, 0.245, 0.29, "triangle", 0.027);
          tone(t + offset, 183, 165, 0.22, 0.095, "sine", 0.03);
        }
        break;
      case "won":
        [196, 246.94, 293.66, 392].forEach((hz, i) =>
          tone(t + i * 0.095, hz, hz, 0.66, 0.19, "sine", 0.025));
        break;
      case "lost":
        tone(t, 202, 26, 0.92, 0.37, "triangle", 0.03);
        impact(t + 0.20, 390, 0.63, 0.45, 0.07);
        break;
      case "thunder":
        impact(t + 0.23, 87, 1.9, 0.85, 0.23);
        tone(t + 0.26, 47, 31, 1.55, 0.18, "sine", 0.27);
        break;
    }
  }

  function gesture(event) {
    if (!event.isTrusted || event.target.closest?.("#sound")) return;
    if (!context || context.state !== "running") wake();
  }
  document.addEventListener("click", gesture, true);
  document.addEventListener("keydown", gesture, true);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) quiet(); else if (context) wake();
  });
  function clearCues() {
    if (context) for (const voice of voices) voice.stop(context.currentTime);
  }
  return { clearCues, get enabled() { return enabled; }, supported: Boolean(Audio), toggle, play };
})();
