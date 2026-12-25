/**
 * 冰晶八音盒音频引擎 (零外部音频依赖，基于 Web Audio API)
 * 演奏轻柔空灵版《Silent Night 平安夜》及星光交互音效
 */
(function (global) {
  'use strict';

  // 音符频率表 (Hz)
  var NOTE_FREQ = {
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, B4: 493.88,
    C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00, B5: 987.77,
    C6: 1046.50, D6: 1174.66, E6: 1318.51, G6: 1567.98
  };

  // 《Silent Night 平安夜》温柔八音盒编曲: [主旋律音符, 和声低音(可选), 拍数]
  var MELODY = [
    // Silent night, holy night
    ['G5', 'C4', 1.5], ['A5', null, 0.5], ['G5', 'E4', 1.0],
    ['E5', 'G4', 3.0],
    ['G5', 'C4', 1.5], ['A5', null, 0.5], ['G5', 'E4', 1.0],
    ['E5', 'G4', 3.0],
    // All is calm, all is bright
    ['D6', 'G4', 2.0], ['D6', null, 1.0],
    ['B5', 'D4', 3.0],
    ['C6', 'C4', 2.0], ['C6', null, 1.0],
    ['G5', 'E4', 3.0],
    // Round yon virgin, mother and child
    ['A5', 'F4', 2.0], ['A5', null, 1.0],
    ['C6', 'A4', 1.5], ['B5', null, 0.5], ['A5', 'F4', 1.0],
    ['G5', 'C4', 1.5], ['A5', null, 0.5], ['G5', 'E4', 1.0],
    ['E5', 'G4', 3.0],
    // Holy infant so tender and mild
    ['A5', 'F4', 2.0], ['A5', null, 1.0],
    ['C6', 'A4', 1.5], ['B5', null, 0.5], ['A5', 'F4', 1.0],
    ['G5', 'C4', 1.5], ['A5', null, 0.5], ['G5', 'E4', 1.0],
    ['E5', 'G4', 3.0],
    // Sleep in heavenly peace
    ['D6', 'G4', 2.0], ['D6', null, 1.0],
    ['F6', 'B4', 1.5], ['D6', null, 0.5], ['B5', 'G4', 1.0],
    ['C6', 'C4', 3.0],
    ['E6', 'G4', 3.0],
    // Sleep in heavenly peace
    ['C6', 'C4', 1.5], ['G5', null, 0.5], ['E5', 'G4', 1.0],
    ['G5', 'G4', 1.5], ['F5', null, 0.5], ['D5', 'B4', 1.0],
    ['C5', 'C4', 4.5],
    [null, null, 2.5] // 结尾留白呼吸
  ];

  // 补充 F6
  NOTE_FREQ.F6 = 1396.91;

  function CrystalMusicBox() {
    this.ctx = null;
    this.masterGain = null;
    this.delayNode = null;
    this.isPlaying = false;
    this.isMuted = false;
    this.stepIndex = 0;
    this.timerId = null;
    this.beatSeconds = 0.62; // 舒缓优雅的节奏
  }

  CrystalMusicBox.prototype._ensureContext = function () {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(function () {});
      }
      return true;
    }

    var AudioCtx = global.AudioContext || global.webkitAudioContext;
    if (!AudioCtx) return false;

    try {
      var ctx = new AudioCtx();
      this.ctx = ctx;

      // 主音量总线
      var master = ctx.createGain();
      master.gain.value = this.isMuted ? 0 : 0.42;

      // 柔和空气感回声网络（模拟冰晶音乐盒共鸣）
      var delay = ctx.createDelay(1.0);
      delay.delayTime.value = 0.28;

      var feedback = ctx.createGain();
      feedback.gain.value = 0.34;

      var filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 2600;

      var wetGain = ctx.createGain();
      wetGain.gain.value = 0.36;

      master.connect(ctx.destination);
      master.connect(delay);
      delay.connect(filter);
      filter.connect(feedback);
      feedback.connect(delay);
      filter.connect(wetGain);
      wetGain.connect(ctx.destination);

      this.masterGain = master;
      this.delayNode = delay;
      return true;
    } catch (e) {
      return false;
    }
  };

  /**
   * 合成单个冰晶八音盒音符
   */
  CrystalMusicBox.prototype._playNote = function (freq, startTime, duration, volume) {
    if (!this.ctx || !this.masterGain || !freq) return;
    var ctx = this.ctx;
    var t0 = startTime;
    var release = Math.max(1.1, duration * 1.45);

    // 基音：清澈正弦波
    var osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, t0);

    // 泛音：轻柔八度三角波，营造玻璃/水晶光泽
    var osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, t0);

    // 极轻的高频金属拨片泛音
    var osc3 = ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 4.02, t0);

    var gain1 = ctx.createGain();
    var gain2 = ctx.createGain();
    var gain3 = ctx.createGain();

    // 八音盒拨片包络：极速起音 + 自然指数衰减
    gain1.gain.setValueAtTime(0.0001, t0);
    gain1.gain.linearRampToValueAtTime(volume, t0 + 0.012);
    gain1.gain.exponentialRampToValueAtTime(0.0001, t0 + release);

    gain2.gain.setValueAtTime(0.0001, t0);
    gain2.gain.linearRampToValueAtTime(volume * 0.22, t0 + 0.008);
    gain2.gain.exponentialRampToValueAtTime(0.0001, t0 + release * 0.6);

    gain3.gain.setValueAtTime(0.0001, t0);
    gain3.gain.linearRampToValueAtTime(volume * 0.07, t0 + 0.005);
    gain3.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);

    osc1.connect(gain1);
    osc2.connect(gain2);
    osc3.connect(gain3);

    gain1.connect(this.masterGain);
    gain2.connect(this.masterGain);
    gain3.connect(this.masterGain);

    osc1.start(t0);
    osc2.start(t0);
    osc3.start(t0);

    osc1.stop(t0 + release + 0.08);
    osc2.stop(t0 + release * 0.65 + 0.08);
    osc3.stop(t0 + 0.35);
  };

  CrystalMusicBox.prototype._scheduleNext = function () {
    if (!this.isPlaying || !this.ctx) return;

    var item = MELODY[this.stepIndex];
    var mainNote = item[0];
    var bassNote = item[1];
    var beats = item[2];
    var dur = beats * this.beatSeconds;

    if (!this.isMuted && this.ctx.state === 'running') {
      var now = this.ctx.currentTime + 0.04;
      if (mainNote && NOTE_FREQ[mainNote]) {
        this._playNote(NOTE_FREQ[mainNote], now, dur, 0.28);
      }
      if (bassNote && NOTE_FREQ[bassNote]) {
        this._playNote(NOTE_FREQ[bassNote], now + 0.02, dur * 1.3, 0.14);
      }
    }

    this.stepIndex = (this.stepIndex + 1) % MELODY.length;

    var self = this;
    this.timerId = global.setTimeout(function () {
      self._scheduleNext();
    }, dur * 1000);
  };

  CrystalMusicBox.prototype.start = function () {
    if (!this._ensureContext()) return;
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.stepIndex = 0;
    this._scheduleNext();
  };

  CrystalMusicBox.prototype.stop = function () {
    this.isPlaying = false;
    if (this.timerId) {
      global.clearTimeout(this.timerId);
      this.timerId = null;
    }
  };

  CrystalMusicBox.prototype.toggleMute = function () {
    this._ensureContext();
    this.isMuted = !this.isMuted;
    if (this.masterGain && this.ctx) {
      var now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.isMuted ? 0 : 0.42, now, 0.06);
    }
    if (!this.isMuted && !this.isPlaying) {
      this.start();
    }
    return this.isMuted;
  };

  /**
   * 拆封贺卡 / 汇聚星尘时的晶莹上行琶音
   */
  CrystalMusicBox.prototype.playOpenChime = function () {
    if (!this._ensureContext() || this.isMuted) return;
    var notes = ['C5', 'E5', 'G5', 'B5', 'C6', 'E6'];
    var now = this.ctx.currentTime + 0.03;
    for (var i = 0; i < notes.length; i++) {
      this._playNote(NOTE_FREQ[notes[i]], now + i * 0.09, 1.4, 0.22);
    }
  };

  /**
   * 切换“星河散开 / 汇聚成树”时的风铃音效
   */
  CrystalMusicBox.prototype.playMorphChime = function (toTree) {
    if (!this._ensureContext() || this.isMuted) return;
    var notes = toTree
      ? ['G5', 'B5', 'D6', 'G6']
      : ['E6', 'C6', 'A5', 'G5', 'E5'];
    var now = this.ctx.currentTime + 0.02;
    for (var i = 0; i < notes.length; i++) {
      this._playNote(NOTE_FREQ[notes[i]], now + i * 0.075, 1.1, 0.18);
    }
  };

  global.CrystalMusicBox = CrystalMusicBox;
})(window);
