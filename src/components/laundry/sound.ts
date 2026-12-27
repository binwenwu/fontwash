export function createSounds() {
  let muted = false,
    audio: AudioContext | undefined,
    master: GainNode | undefined;
  // 声音仅在手势回调中初始化。禁用 Web Audio 的容器仍能看到所有反馈。
  function arm() {
    if (muted) return false;
    try {
      if (!audio) {
        audio = new AudioContext();
        master = audio.createGain();
        master.gain.value = 0.38;
        master.connect(audio.destination);
      }
      if (audio.state === "suspended") audio.resume().catch(() => {});
      return true;
    } catch {
      return false;
    }
  }
  function note(
    f: number,
    end: number,
    length: number,
    vol = 0.2,
    type: OscillatorType = "sine",
    delay = 0,
    voice = false,
  ) {
    if (muted || !audio || !master) return;
    try {
      let gain = audio.createGain(),
        o = audio.createOscillator(),
        t = audio.currentTime + delay;
      o.type = type;
      o.frequency.setValueAtTime(f, t);
      if (voice) {
        o.frequency.exponentialRampToValueAtTime(f * 1.32, t + 0.039);
        let filter = audio.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.setValueAtTime(1530, t);
        filter.frequency.exponentialRampToValueAtTime(790, t + length);
        filter.Q.value = 3.4;
        o.connect(filter);
        filter.connect(gain);
      } else o.connect(gain);
      o.frequency.exponentialRampToValueAtTime(end, t + length);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(vol, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(vol * 0.7, t + length * 0.51);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
      gain.connect(master);
      o.start(t);
      o.stop(t + length + 0.02);
    } catch {}
  }
  function tick() {
    if (arm()) note(530, 122, 0.075, 0.2, "triangle");
  }

  return {
    mute(v: boolean) {
      muted = v;
      if (master) master.gain.value = v ? 0 : 0.38;
      if (!v && arm()) note(640, 895, 0.15);
    },
    tick,
    clunk() {
      if (arm()) {
        note(192, 58, 0.12, 0.38, "triangle");
        note(320, 130, 0.075, 0.15, "sine", 0.1);
      }
    },
    quack() {
      if (arm()) {
        note(324, 172, 0.235, 0.76, "sawtooth", 0, true);
        note(353, 210, 0.16, 0.54, "sawtooth", 0.19, true);
      }
    },
    pair() {
      if (arm()) [600, 800, 1200].forEach((f, i) => note(f, f, 0.28, 0.18, "sine", i * 0.09));
    },
    rip() {
      if (arm()) for (let i = 0; i < 9; i++) note(900 - i * 47, 80, 0.045, 0.095, "triangle", i * 0.014);
    },
    chime() {
      [660, 880, 1320].forEach((n, i) => note(n, n, 0.33, 0.21, "sine", i * 0.105));
    },
    dispose() {
      audio?.close().catch(() => {});
      audio = undefined;
    },
  };
}
