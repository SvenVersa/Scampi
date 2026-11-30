'use strict';
/* =========================================================
   music.js: background music
   1. "Midnight Lounge" (default): an original slow jazz ballad generated live
      with the Web Audio API (electric piano, walking bass, brushes, vibraphone,
      vinyl crackle, room reverb). No audio files, no internet, never fails in a
      live demo. Commercial recordings can't be bundled, so this is the house band.
   2. "YouTube": plays a YouTube video on loop through YouTube's own embedded
      player (IFrame Player API). Needs internet, and needs the page to be served
      by server.py (YouTube refuses to play inside file:// pages). If it can't
      play, StudyFlow falls back to Midnight Lounge.
   3. "Your own music": plays an audio file you choose from your computer.
   ========================================================= */
const Music = {
  playing: false, track: 'lounge', fileName: '', nodes: null, timer: 0, yt: null, ytId: '', ytLoading: false, ytTimer: 0,
  nextTime: 0, beat: 0, bpm: 62,

  // I – vi – ii – V – iii – VI – ii – V in D♭ (rootless voicings, MIDI note numbers)
  prog: [
    { root: 37, tones: [53, 56, 60, 63], scale: [61, 63, 65, 68, 70, 72, 73, 75] },  // D♭maj9
    { root: 34, tones: [53, 56, 60, 61], scale: [61, 63, 65, 66, 68, 70, 72, 73] },  // B♭m9
    { root: 39, tones: [54, 58, 61, 65], scale: [63, 65, 66, 68, 70, 72, 73, 75] },  // E♭m9
    { root: 44, tones: [54, 58, 60, 65], scale: [60, 63, 65, 66, 68, 70, 72, 75] },  // A♭13
    { root: 41, tones: [56, 60, 63, 67], scale: [60, 63, 65, 67, 68, 70, 72, 75] },  // Fm9
    { root: 34, tones: [56, 60, 62, 67], scale: [62, 65, 67, 68, 70, 72, 74, 77] },  // B♭13
    { root: 39, tones: [54, 58, 61, 65], scale: [63, 65, 66, 68, 70, 72, 73, 75] },  // E♭m9
    { root: 44, tones: [54, 58, 60, 65], scale: [60, 63, 65, 66, 68, 70, 72, 75] }   // A♭13
  ],
  freq: m => 440 * Math.pow(2, (m - 69) / 12),

  setup() {
    const ac = getAC(); if (!ac) return false;
    if (this.nodes) return true;
    const master = ac.createGain(); master.gain.value = 0;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
    master.connect(comp); comp.connect(ac.destination);
    // Room reverb from a generated impulse response
    const len = ac.sampleRate * 2.6, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8); }
    const verb = ac.createConvolver(); verb.buffer = ir;
    const verbGain = ac.createGain(); verbGain.gain.value = 0.32; verb.connect(verbGain); verbGain.connect(master);
    // Shared noise buffer for brushes, plus a looping vinyl-crackle layer
    const nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const cb = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), cd = cb.getChannelData(0);
    for (let i = 0; i < cd.length; i++) cd[i] = (Math.random() * 2 - 1) * 0.02 + (Math.random() < 0.0006 ? (Math.random() * 2 - 1) * 0.9 : 0);
    const crackle = ac.createBufferSource(); crackle.buffer = cb; crackle.loop = true;
    const cf = ac.createBiquadFilter(); cf.type = 'highpass'; cf.frequency.value = 900;
    const cg = ac.createGain(); cg.gain.value = 0.22;
    crackle.connect(cf); cf.connect(cg); cg.connect(master); crackle.start();
    this.nodes = { master, verb, noise: nb };
    return true;
  },
  out(node, wet = 0.5, pan = 0) {
    const ac = AC, p = ac.createStereoPanner ? ac.createStereoPanner() : null;
    if (p) { p.pan.value = pan; node.connect(p); node = p; }
    node.connect(this.nodes.master);
    const s = ac.createGain(); s.gain.value = wet; node.connect(s); s.connect(this.nodes.verb);
  },
  epiano(midi, t, dur, vel = 0.07) {
    const ac = AC, f = this.freq(midi), g = ac.createGain(), lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 2000;
    [[1, 1], [2, 0.18], [3.01, 0.05]].forEach(([mult, amp]) => { const o = ac.createOscillator(), og = ac.createGain(); o.type = 'sine'; o.frequency.value = f * mult; o.detune.value = (Math.random() - 0.5) * 6; og.gain.value = amp; o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + 0.1); });
    lp.connect(g);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel, t + 0.012); g.gain.exponentialRampToValueAtTime(vel * 0.35, t + 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    this.out(g, 0.45, (midi - 60) / 30);
  },
  bass(midi, t, vel = 0.32) {
    const ac = AC, f = this.freq(midi), g = ac.createGain(), lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 520;
    ['triangle', 'sine'].forEach(type => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.connect(lp); o.start(t); o.stop(t + 1.2); });
    lp.connect(g);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel, t + 0.01); g.gain.exponentialRampToValueAtTime(vel * 0.3, t + 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    this.out(g, 0.15, -0.1);
  },
  brush(t, vel = 0.05) {
    const ac = AC, src = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = this.nodes.noise; bp.type = 'bandpass'; bp.frequency.value = 5500; bp.Q.value = 0.6;
    src.connect(bp); bp.connect(g);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    src.start(t, Math.random() * 0.5); src.stop(t + 0.3);
    this.out(g, 0.3, 0.35);
  },
  vibes(midi, t, vel = 0.05) {
    const ac = AC, o = ac.createOscillator(), g = ac.createGain(), trem = ac.createOscillator(), tg = ac.createGain();
    o.type = 'sine'; o.frequency.value = this.freq(midi);
    trem.frequency.value = 5.5; tg.gain.value = 0.35; trem.connect(tg);
    const amp = ac.createGain(); amp.gain.value = 1; tg.connect(amp.gain);
    o.connect(amp); amp.connect(g);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
    o.start(t); o.stop(t + 2.3); trem.start(t); trem.stop(t + 2.3);
    this.out(g, 0.6, 0.25);
  },
  scheduleBeat(t) {
    const spb = 60 / this.bpm, bar = Math.floor(this.beat / 4) % this.prog.length, b = this.beat % 4;
    const ch = this.prog[bar], next = this.prog[(bar + 1) % this.prog.length];
    // Piano: chord on beat 1, sometimes a soft re-voicing on the swung "and" of 2
    if (b === 0) ch.tones.forEach((m, i) => this.epiano(m, t + i * 0.012, spb * 3.6));
    if (b === 1 && Math.random() < 0.45) ch.tones.slice(1).forEach(m => this.epiano(m + 12 * (Math.random() < 0.3), t + spb * 0.66, spb * 1.8, 0.04));
    // Walking bass: root, chord tone, chord tone, chromatic approach to the next root
    const walk = [ch.root, ch.root + pick([3, 4, 7]), ch.root + pick([7, 9, 10]), next.root + pick([-1, 1])];
    this.bass(walk[b], t, b === 0 ? 0.34 : 0.26);
    // Brushes: every beat, plus the swung upbeat on 2 and 4
    this.brush(t, b % 2 ? 0.045 : 0.03);
    if (b % 2) this.brush(t + spb * 0.66, 0.025);
    // Vibraphone: a sparse melody from the chord's scale
    if (Math.random() < 0.38) this.vibes(pick(ch.scale) + 12 * (Math.random() < 0.25), t + (Math.random() < 0.5 ? 0 : spb * 0.66));
  },
  loop() {
    const ac = AC; if (!ac || !this.playing || this.track !== 'lounge') return;
    while (this.nextTime < ac.currentTime + 0.3) { this.scheduleBeat(this.nextTime); this.nextTime += 60 / this.bpm; this.beat++; }
  },
  async play() {
    if (this.track === 'youtube') return this.ytPlay();
    if (this.track === 'own') {
      const a = $('#ownAudio');
      if (!a.src) { $('#musicFile').click(); return; }
      a.volume = S.settings.music.volume;
      try { await a.play(); this.playing = true; } catch (e) { toast('Could not play that file.', { important: true }); }
    } else {
      if (!this.setup()) { toast('Audio is not supported in this browser.', { important: true }); return; }
      this.playing = true; this.nextTime = AC.currentTime + 0.1; this.beat = 0;
      const g = this.nodes.master.gain; g.cancelScheduledValues(AC.currentTime); g.setValueAtTime(g.value, AC.currentTime); g.linearRampToValueAtTime(S.settings.music.volume * 0.9, AC.currentTime + 2.5);
      clearInterval(this.timer); this.timer = setInterval(() => this.loop(), 60);
    }
    renderTopbar();
  },
  stop() {
    this.playing = false; this.ytLoading = false;
    if (this.yt && this.yt.pauseVideo) try { this.yt.pauseVideo(); } catch (e) {}
    clearInterval(this.timer);
    $('#ownAudio').pause();
    if (this.nodes && AC) { const g = this.nodes.master.gain; g.cancelScheduledValues(AC.currentTime); g.setValueAtTime(g.value, AC.currentTime); g.linearRampToValueAtTime(0, AC.currentTime + 0.8); }
    renderTopbar();
  },
  toggle() { (this.playing || this.ytLoading) ? this.stop() : this.play(); },
  setVolume(v) {
    S.settings.music.volume = v; save();
    $('#ownAudio').volume = v;
    if (this.yt && this.yt.setVolume) try { this.yt.setVolume(Math.round(v * 100)); } catch (e) {}
    if (this.playing && this.nodes && AC && this.track === 'lounge') this.nodes.master.gain.setTargetAtTime(v * 0.9, AC.currentTime, 0.1);
  },
  setTrack(tr) { const was = this.playing || this.ytLoading; if (was) this.stop(); if (tr !== 'youtube') this.ytClose(); this.track = tr; S.settings.music.track = tr; save(); if (was || tr !== 'lounge') this.play(); renderTopbar(); },
  loadFile(file) {
    const a = $('#ownAudio');
    if (a.src) URL.revokeObjectURL(a.src);
    a.src = URL.createObjectURL(file); this.fileName = file.name.replace(/\.[^.]+$/, '');
    if (this.playing) this.stop();
    this.ytClose(); this.track = 'own'; S.settings.music.track = 'own'; save(); this.play();
  },

  /* ---------- YouTube ---------- */
  ytFallback(msg) {
    this.ytClose(); this.track = 'lounge';          // this session only: the saved choice stays YouTube
    toast(msg, { important: true }); this.play();
  },
  ytPlay() {
    if (location.protocol === 'file:') return this.ytFallback('YouTube only plays when StudyFlow runs through server.py. Playing Midnight Lounge instead.');
    if (!navigator.onLine) return this.ytFallback('You’re offline, so YouTube can’t play. Playing Midnight Lounge instead.');
    const id = ytId(S.settings.music.yt);
    if (!id) return this.ytFallback('That YouTube link isn’t valid. Playing Midnight Lounge instead.');
    const dock = $('#ytDock'); dock.hidden = false;
    if (this.yt && this.ytId === id && this.yt.playVideo) { this.yt.playVideo(); return; }
    if (this.yt && this.yt.loadVideoById) { this.ytId = id; this.yt.loadVideoById(id); return; }
    this.ytLoading = true; this.ytId = id; renderTopbar();
    const create = () => {
      if (!$('#ytHost')) dock.insertAdjacentHTML('beforeend', '<div id="ytHost"></div>');
      this.yt = new YT.Player('ytHost', {
        width: 356, height: 200, videoId: id,
        playerVars: { autoplay: 1, loop: 1, playlist: id, rel: 0, playsinline: 1, origin: location.origin },
        events: {
          onReady: e => { clearTimeout(this.ytTimer); e.target.setVolume(Math.round(S.settings.music.volume * 100)); e.target.playVideo(); },
          onStateChange: e => {
            const st = YT.PlayerState;
            if (e.data === st.PLAYING) { this.ytLoading = false; this.playing = true; renderTopbar(); }
            else if (e.data === st.PAUSED) { this.playing = false; renderTopbar(); }
            else if (e.data === st.ENDED) { e.target.seekTo(0); e.target.playVideo(); }   // loop forever
          },
          onError: e => this.ytFallback(`This video can’t be played here (YouTube error ${e.data}). It may be private or block embedding. Playing Midnight Lounge instead.`)
        }
      });
    };
    clearTimeout(this.ytTimer);
    this.ytTimer = setTimeout(() => { if (this.ytLoading) this.ytFallback('YouTube didn’t load. Check the internet connection. Playing Midnight Lounge instead.'); }, 10000);
    if (window.YT && YT.Player) return create();
    window.onYouTubeIframeAPIReady = create;
    if (!document.getElementById('ytApi')) {
      const sc = document.createElement('script'); sc.id = 'ytApi'; sc.src = 'https://www.youtube.com/iframe_api';
      sc.onerror = () => { sc.remove(); this.ytFallback('YouTube didn’t load. Check the internet connection. Playing Midnight Lounge instead.'); };
      document.head.appendChild(sc);
    }
  },
  ytClose() {
    clearTimeout(this.ytTimer); this.ytLoading = false;
    if (this.yt) { try { this.yt.destroy(); } catch (e) {} this.yt = null; }
    if (this.track === 'youtube') this.playing = false;
    const dock = $('#ytDock'); if (dock) { dock.hidden = true; dock.querySelectorAll('iframe,#ytHost').forEach(n => n.remove()); dock.insertAdjacentHTML('beforeend', '<div id="ytHost"></div>'); }
  }
};
/* Pull the 11-character video ID out of any common YouTube link format. */
function ytId(url) {
  const s = String(url || '').trim(), m = s.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/);
  return m ? m[1] : /^[\w-]{11}$/.test(s) ? s : '';
}