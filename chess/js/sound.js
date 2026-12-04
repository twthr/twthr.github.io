/* WebAudio ile sentezlenen sesler — dosya gerekmez. */
export function createSound() {
  let AC = null, master = null, enabled = true;

  function ctx() {
    if (AC) return AC;
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain(); master.gain.value = enabled ? 0.9 : 0;
      master.connect(AC.destination);
    } catch (e) {}
    return AC;
  }
  function tone(f, dur, type, g, at, slide) {
    if (!enabled || !ctx()) return;
    if (AC.state === 'suspended') AC.resume();
    const t = AC.currentTime + (at || 0), o = AC.createOscillator(), gn = AC.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(g || .2, t + .008);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(gn); gn.connect(master); o.start(t); o.stop(t + dur + .02);
  }
  function noise(dur, fc, g, at) {
    if (!enabled || !ctx()) return;
    if (AC.state === 'suspended') AC.resume();
    const t = AC.currentTime + (at || 0), len = Math.max(1, Math.floor(AC.sampleRate * dur));
    const buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = AC.createBufferSource(); src.buffer = buf;
    const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = fc;
    const gn = AC.createGain();
    gn.gain.setValueAtTime(g, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(gn); gn.connect(master); src.start(t);
  }

  const sfx = {
    move()    { noise(.06, 1300, .5); tone(165, .07, 'sine', .24); },
    capture() { noise(.09, 750, .7); tone(110, .12, 'sine', .34); tone(88, .1, 'triangle', .2, .025); },
    castle()  { sfx.move(); noise(.06, 1300, .45, .1); tone(165, .07, 'sine', .22, .1); },
    check()   { tone(740, .09, 'square', .1); tone(988, .15, 'square', .09, .08); },
    promote() { tone(523, .1, 'triangle', .2); tone(659, .1, 'triangle', .2, .08); tone(784, .16, 'triangle', .22, .16); },
    start()   { tone(392, .12, 'sine', .2); tone(587, .2, 'sine', .18, .09); },
    win()     { [523, 659, 784, 1046].forEach((f, i) => tone(f, .14, 'triangle', .22, i * .1)); },
    lose()    { [392, 330, 262].forEach((f, i) => tone(f, .18, 'sine', .2, i * .13)); },
    drawEnd() { tone(440, .12, 'sine', .18); tone(440, .16, 'sine', .16, .16); },
    illegal() { tone(140, .09, 'sawtooth', .07); },
    tick()    { tone(1050, .03, 'square', .045); },
    hint()    { tone(880, .08, 'sine', .12); tone(1174, .12, 'sine', .1, .07); }
  };

  return {
    sfx,
    setEnabled(v) { enabled = v; if (master) master.gain.value = v ? 0.9 : 0; },
    get enabled() { return enabled; }
  };
}