/* AudioManager - <audio> element based music + sfx (ES5, KaiOS-safe) */
window.AudioManager = (function () {
  var musicEl = null;
  var sfxEls = [];
  var sfxIdx = 0;
  var currentTrack = 'menu';
  var isPausedExplicitly = false;
  var musicOn = true;
  var sfxOn = true;
  var musicVol = 1.0;
  var sfxVol = 1.0;

  var TRACKS = {
    menu: 'assets/music/menuLoop.ogg',
    practice: 'assets/music/StayInsideMe.ogg',
    shop: 'assets/music/shop.ogg',
    stereo: 'assets/music/StereoMadness.ogg',
    backtrack: 'assets/music/BackOnTrack.ogg'
  };
  var SFX = {
    play: 'assets/sfx/playSound_01.ogg',
    quit: 'assets/sfx/quitSound_01.ogg',
    jump: 'assets/sfx/playSound_01.ogg',
    die: 'assets/sfx/explode_11.ogg',
    death: 'assets/sfx/explode_11.ogg',
    win: 'assets/sfx/endStart_02.ogg',
    coin: 'assets/sfx/gold01.ogg',
    click: 'assets/sfx/quitSound_01.ogg',
    achievement: 'assets/sfx/achievement_01.ogg',
    grunt1: 'assets/sfx/grunt01.ogg',
    grunt2: 'assets/sfx/grunt02.ogg',
    grunt3: 'assets/sfx/grunt03.ogg'
  };

  function _tryUnlockMusic() {
    if (!musicOn || musicVol <= 0 || isPausedExplicitly || !currentTrack || !musicEl) return;
    try {
      if (musicEl.paused) {
        var src = _resolveTrackUrl(currentTrack);
        if (!musicEl.getAttribute('src')) {
          musicEl.src = src;
        }
        musicEl.volume = musicVol;
        var p = musicEl.play();
        if (p && p.catch) p.catch(function () {});
      }
    } catch (e) {}
  }

  function _loadAudioSettings() {
    if (window.Storage && Storage.getSettings) {
      try {
        var s = Storage.getSettings();
        if (s) {
          if (typeof s.musicVolume === 'number') musicVol = Math.max(0, Math.min(1, s.musicVolume));
          if (typeof s.sfxVolume === 'number') sfxVol = Math.max(0, Math.min(1, s.sfxVolume));
          if (typeof s.musicOn === 'boolean') musicOn = s.musicOn;
          else musicOn = musicVol > 0.01;
          if (typeof s.sfxOn === 'boolean') sfxOn = s.sfxOn;
          else sfxOn = sfxVol > 0.01;
          if (s.menuMusic === false) isPausedExplicitly = true;
        }
      } catch (e) {}
    }
  }

  function _saveAudioSettings() {
    if (window.Storage && Storage.getSettings && Storage.saveSettings) {
      try {
        var s = Storage.getSettings() || {};
        s.musicVolume = musicVol;
        s.sfxVolume = sfxVol;
        s.musicOn = musicOn;
        s.sfxOn = sfxOn;
        Storage.saveSettings(s);
      } catch (e) {}
    }
  }

  function init() {
    _loadAudioSettings();
    try {
      musicEl = document.getElementById('musicAudio');
      if (!musicEl && typeof Audio !== 'undefined') {
        musicEl = new Audio();
        musicEl.loop = true;
      }
      var ids = ['sfx1', 'sfx2', 'sfx3'];
      for (var i = 0; i < ids.length; i++) {
        var el = document.getElementById(ids[i]);
        if (el) sfxEls.push(el);
      }
      if (typeof window !== 'undefined' && window.addEventListener) {
        var evs = ['keydown', 'mousedown', 'pointerdown', 'touchstart', 'click'];
        for (var j = 0; j < evs.length; j++) {
          window.addEventListener(evs[j], _tryUnlockMusic, true);
        }
      }
      /* Khong bat nhac nen o man hinh Loading; chi bat khi GameManager chuyen sang SCENE_MENU */
      currentTrack = null;
    } catch (e) {
      musicEl = null;
      sfxEls = [];
    }
  }

  function _resolveTrackUrl(name) {
    if (!name) return TRACKS.menu;
    if (TRACKS[name]) return TRACKS[name];
    if (name.indexOf('http://') === 0 || name.indexOf('https://') === 0 || name.indexOf('/') === 0 || name.indexOf('blob:') === 0) {
      return name;
    }
    if (name.indexOf('.mp3') !== -1) {
      return 'assets/music/' + name.replace(/\.mp3$/i, '.ogg');
    }
    if (name.indexOf('.ogg') !== -1) {
      return 'assets/music/' + name;
    }
    return TRACKS.menu;
  }

  function playMusic(name, forceRestart, offsetSec) {
    if (name === 'menu' && window.Storage && Storage.getSettings && Storage.getSettings().menuMusic === false) {
      currentTrack = 'menu';
      isPausedExplicitly = true;
      return;
    }
    isPausedExplicitly = false;
    if (!musicOn) { currentTrack = name; return; }
    var src = _resolveTrackUrl(name);
    if (!musicEl) { currentTrack = name; return; }
    var startAt = (typeof offsetSec === 'number' && offsetSec > 0) ? offsetSec : 0;
    try {
      if (!forceRestart && currentTrack === name && !musicEl.paused) return;
      currentTrack = name;
      musicEl.loop = (name === 'menu' || name === 'practice');
      musicEl.volume = musicVol;
      musicEl.onerror = function () {
        musicEl.onerror = null;
        if (src !== TRACKS.stereo) {
          try {
            musicEl.src = TRACKS.stereo;
            var p2 = musicEl.play();
            if (p2 && p2.catch) p2.catch(function () {});
          } catch (e2) {}
        }
      };
      if (musicEl.getAttribute('src') !== src) {
        musicEl.src = src;
        try { musicEl.load(); } catch (eL0) {}
      } else if (forceRestart) {
        try { musicEl.pause(); } catch (eP) {}
        try { musicEl.currentTime = startAt; } catch (e0) {}
        try { musicEl.load(); } catch (eLoad) {}
      }
      var p = musicEl.play();
      if (p && p.then && (forceRestart || startAt > 0)) {
        p.then(function () {
          try {
            if (startAt > 0) musicEl.currentTime = startAt;
            else if (musicEl.currentTime > 0.15) musicEl.currentTime = 0;
          } catch (e3) {}
        });
      }
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }

  function stopMusic() {
    currentTrack = null;
    isPausedExplicitly = true;
    _pulseVal = 0;
    if (!musicEl) return;
    try { musicEl.pause(); } catch (e) {}
    try { musicEl.currentTime = 0; } catch (e2) {}
  }

  function letMusicFinish() {
    if (!musicEl) return;
    try { musicEl.loop = false; } catch (e) {}
  }

  function pauseMusic() {
    isPausedExplicitly = true;
    if (!musicEl) return;
    try { musicEl.pause(); } catch (e) {}
  }

  function resumeMusic() {
    isPausedExplicitly = false;
    if (!musicOn || !musicEl || musicVol <= 0) return;
    try {
      var p = musicEl.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }

  function setMusicVolume(v) {
    musicVol = Math.max(0, Math.min(1, v));
    musicOn = musicVol > 0.01;
    if (musicEl) {
      try { musicEl.volume = musicVol; } catch (e) {}
      if (!musicOn) {
        try { musicEl.pause(); } catch (e2) {}
      }
    }
    _saveAudioSettings();
  }

  function setSfxVolume(v) {
    sfxVol = Math.max(0, Math.min(1, v));
    sfxOn = sfxVol > 0.01;
    for (var i = 0; i < sfxEls.length; i++) {
      try { sfxEls[i].volume = sfxVol; } catch (e) {}
    }
    _saveAudioSettings();
  }

  function playSFX(name) {
    if (!sfxOn || sfxVol <= 0 || !sfxEls.length) return;
    var src = SFX[name];
    if (!src) return;
    try {
      var el = sfxEls[sfxIdx % sfxEls.length];
      sfxIdx++;
      el.volume = sfxVol;
      el.src = src;
      var p = el.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }

  function setMusicOn(v) {
    musicOn = !!v;
    if (!musicOn) stopMusic();
    else if (currentTrack) { var t = currentTrack; currentTrack = null; playMusic(t); }
    _saveAudioSettings();
  }

  function setSfxOn(v) {
    sfxOn = !!v;
    _saveAudioSettings();
  }

  function getTime() {
    if (!musicEl) return 0;
    try { return musicEl.currentTime || 0; } catch (e) { return 0; }
  }

  function isPlaying() {
    if (!musicEl) return false;
    try { return !musicEl.paused; } catch (e) { return false; }
  }

  /* Audio pulse metering (0..1) cho ring/deco nhip theo nhac (hoc theo VisualizerMicro tren KaiOS + MUSIC_PULSE_ENV) */
  var _actx = null;
  var _analyser = null;
  var _mediaSrcNode = null;
  var _fftBins = null;
  var _analyserTried = false;
  var _analyserActive = false;
  var _pulseVal = 0;
  var _pulseLastMs = 0;
  var _lastResumeMs = 0;

  function _onCanPlayAnalyser() {
    if (_analyserActive || !_actx || !_analyser || !musicEl) return;
    try {
      if (!_mediaSrcNode) {
        _mediaSrcNode = _actx.createMediaElementSource(musicEl);
        _mediaSrcNode.connect(_actx.destination);
      }
      _mediaSrcNode.connect(_analyser);
      _fftBins = new Uint8Array(_analyser.frequencyBinCount);
      _analyserActive = true;
    } catch (e) {
      _analyserActive = false;
    }
  }

  function _initAnalyser() {
    if (_analyserTried) return;
    _analyserTried = true;
    try {
      if (typeof location !== 'undefined' && location.protocol === 'file:') return;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC || !musicEl) return;
      _actx = new AC();
      _analyser = _actx.createAnalyser();
      _analyser.fftSize = 256;
      _analyser.smoothingTimeConstant = 0.72;
      if (musicEl.readyState === 3 || musicEl.readyState === 4) {
        _onCanPlayAnalyser();
      } else if (musicEl.addEventListener) {
        musicEl.addEventListener('canplay', _onCanPlayAnalyser, false);
      }
      if (typeof window !== 'undefined' && window.addEventListener) {
        window.addEventListener('focus', function () {
          if (_actx && _actx.state === 'suspended' && _actx.resume) {
            try { _actx.resume(); } catch (eF) {}
          }
        }, false);
      }
    } catch (e) {
      _analyser = null;
      _fftBins = null;
      _analyserActive = false;
    }
  }

  function getPulse() {
    if (isPausedExplicitly) return _pulseVal;
    var now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    if (now - _pulseLastMs < 14) return _pulseVal;
    _pulseLastMs = now;

    if (!musicEl || musicEl.paused || !musicOn || musicVol <= 0.01) {
      _pulseVal *= 0.85;
      if (_pulseVal < 0.005) _pulseVal = 0;
      return _pulseVal;
    }

    /* Uu tien envelope dung san (MUSIC_PULSE_ENV, 0 chi phi CPU). Chi bat AnalyserNode khi bai khong co envelope:
       tren KaiOS, dua <audio> qua Web Audio rat ton CPU & goi resume() lien tuc tao Promise gay do app */
    var hasEnv = false;
    if (window.MUSIC_PULSE_ENV && currentTrack) {
      var u0 = _resolveTrackUrl(currentTrack);
      var sl0 = u0 ? u0.lastIndexOf('/') : -1;
      hasEnv = !!window.MUSIC_PULSE_ENV[(sl0 >= 0) ? u0.slice(sl0 + 1) : u0];
    }
    var liveTarget = 0;
    if (!hasEnv) {
      if (!_analyserTried) _initAnalyser();
      if (_actx && _actx.state === 'suspended' && _actx.resume && (now - _lastResumeMs) > 2000) {
        _lastResumeMs = now;
        try { _actx.resume(); } catch (eR) {}
      }
      if (!_analyserActive && _actx && _analyser && musicEl && (musicEl.readyState === 3 || musicEl.readyState === 4)) {
        _onCanPlayAnalyser();
      }
    }
    if (!hasEnv && _analyserActive && _analyser && _fftBins) {
      try {
        _analyser.getByteFrequencyData(_fftBins);
        /* Tinh trung binh pho tan so (bo high-freq cuoi va tru nguong minVol kieu VisualizerMicro) */
        var sum = 0;
        var bStart = 1;
        var bEnd = Math.min(28, _fftBins.length);
        var bCount = Math.max(1, bEnd - bStart);
        for (var bi = bStart; bi < bEnd; bi++) {
          var v = _fftBins[bi] / 255;
          v = (v - 0.18) / 0.82;
          if (v > 0) sum += v;
        }
        liveTarget = Math.max(0, Math.min(1, (sum / bCount) * 1.85));
      } catch (eF) { liveTarget = 0; }
    }

    var envTarget = 0;
    var envMap = window.MUSIC_PULSE_ENV;
    var envStr = null;
    if (envMap && currentTrack) {
      var u = _resolveTrackUrl(currentTrack);
      var slash = u ? u.lastIndexOf('/') : -1;
      var fname = (slash >= 0) ? u.slice(slash + 1) : u;
      envStr = envMap[fname] || null;
    }
    if (envStr && envStr.length > 0) {
      var t = 0;
      try { t = musicEl.currentTime || 0; } catch (eT) {}
      var fIdx = t * 20;
      var i0 = Math.floor(fIdx) % envStr.length;
      if (i0 < 0) i0 = 0;
      var i1 = (i0 + 1) % envStr.length;
      var frac = fIdx - Math.floor(fIdx);
      var v0 = parseInt(envStr.charAt(i0), 16) / 15;
      var v1 = parseInt(envStr.charAt(i1), 16) / 15;
      envTarget = v0 + (v1 - v0) * frac;
    }

    var target = Math.max(liveTarget, envTarget);

    /* Fast attack, smooth decay theo nhac that (bat manh hon theo nhip) */
    target = Math.min(1, Math.pow(target, 0.85) * 1.15);
    if (target > _pulseVal) {
      _pulseVal += (target - _pulseVal) * 0.55;
    } else {
      _pulseVal *= 0.85;
      if (_pulseVal < target) _pulseVal = target;
    }
    if (_pulseVal < 0.005) _pulseVal = 0;
    return _pulseVal;
  }

  return {
    init: init,
    play: playMusic,
    playMusic: playMusic,
    stop: stopMusic,
    stopMusic: stopMusic,
    pauseMusic: pauseMusic,
    letMusicFinish: letMusicFinish,
    resumeMusic: resumeMusic,
    setMusicVolume: setMusicVolume,
    getMusicVolume: function () { return musicVol; },
    setSfxVolume: setSfxVolume,
    getSfxVolume: function () { return sfxVol; },
    playSFX: playSFX,
    setMusicOn: setMusicOn,
    setSfxOn: setSfxOn,
    getTime: getTime,
    isPlaying: isPlaying,
    getPulse: getPulse
  };
})();
