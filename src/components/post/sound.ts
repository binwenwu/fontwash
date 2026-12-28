export function effects() {
  let ctx: AudioContext | undefined;
  let silent = false;
  function ping(frequency: number, duration: number, gain: number, delay = 0, end = 80) {
    if (silent || !window.AudioContext) return;
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const t = ctx.currentTime + delay;
    const amp = ctx.createGain(),
      osc = ctx.createOscillator();
    osc.type = duration > 0.15 ? "sine" : "triangle";
    osc.frequency.setValueAtTime(frequency, t);
    osc.frequency.exponentialRampToValueAtTime(end, t + duration);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration);
  }
  return {
    toggle() {
      silent = !silent;
      return silent;
    },
    close() {
      void ctx?.close();
    },
    play(id: string) {
      if (id === "duck") {
        ping(840, 0.18, 0.17, 0, 285);
        ping(677, 0.187, 0.18, 0.133, 274);
      } else if (id === "print") {
        ping(115, 0.112, 0.151, 0.445, 51);
        ping(286, 0.09, 0.109, 0.467, 61);
        ping(1243, 0.299, 0.055, 0.651, 1214);
      } else if (id === "ticket") {
        for (let i = 0; i < 10; i++) ping(1210 - i * 60, 0.05, 0.096, i * 0.012);
      } else {
        ping(1272, 0.041, 0.12);
        ping(236, 0.091, 0.114, 0.018);
      }
    },
  };
}
