/* LevelManager -- official 22 GD levels + active obstacle list (ES5) */
window.LevelManager = (function () {
  var _obstacles = [];   /* active, sorted by x */
  var _curIdx = 0;
  var _practiceMode = false;
  var _checkpoints = [];
  var _normalProgress = {};
  var _practiceProgress = {};
  var _levelAttempts = {};
  var _levelJumps = {};
  var _totalOrbs = 0;
  var _bestBeforeRun = 0;
  var _newBestState = null;
  var _onlineMeta = null;
  var _loaded = false;
  var _saveTimer = null;
  var _dirtyProgress = false;
  var _movingObstacles = [];
  var _levelCoins = {};

  function _countTotalSecretCoins() {
    var tot = 0;
    for (var k in _levelCoins) {
      if (_levelCoins.hasOwnProperty(k) && _levelCoins[k]) {
        var arr = _levelCoins[k];
        for (var i = 0; i < arr.length; i++) if (arr[i]) tot++;
      }
    }
    return tot;
  }

  function _ensureLoaded() {
    if (_loaded) return;
    _loaded = true;
    if (!window.Storage || !Storage.loadData) return;
    try {
      var data = Storage.loadData();
      var p = (data && data.progress) ? data.progress : {};
      _normalProgress   = p.bestPercent || {};
      _practiceProgress = p.practicePercent || {};
      _levelAttempts    = p.attempts || {};
      _levelJumps       = p.jumps || {};
      _totalOrbs        = p.orbs || 0;
      _levelCoins       = p.levelCoins || {};
    } catch (e) {}
  }

  function _flushProgress() {
    if (!_dirtyProgress && !_saveTimer) return;
    _dirtyProgress = false;
    if (_saveTimer) { clearTimeout(_saveTimer); _saveTimer = null; }
    if (!window.Storage || !Storage.loadData || !Storage.save) return;
    try {
      var data = Storage.loadData();
      if (!data.progress) data.progress = {};
      data.progress.bestPercent     = _normalProgress;
      data.progress.practicePercent = _practiceProgress;
      data.progress.attempts        = _levelAttempts;
      data.progress.jumps           = _levelJumps;
      data.progress.orbs            = _totalOrbs;
      data.progress.levelCoins      = _levelCoins;
      data.progress.totalCoins      = _countTotalSecretCoins();
      Storage.save(data);
    } catch (e) {}
  }

  function _persistProgress(immediate) {
    _dirtyProgress = true;
    /* Tuyet doi KHONG ghi localStorage / SD card giua luc player dang song & nhay trong man choi (tranh giat frame) */
    var isPlayingAlive = (window.GameManager && GameManager.getCurrentScene && GameManager.getCurrentScene() === GC.SCENE_LEVEL
      && window.Player && Player.isAlive && Player.isAlive());
    if (isPlayingAlive && !immediate) {
      return;
    }
    if (immediate) {
      _flushProgress();
      return;
    }
    if (_saveTimer) return;
    _saveTimer = setTimeout(function () {
      _saveTimer = null;
      _flushProgress();
    }, 800);
  }

  function getLevelCount() {
    if (window.OFFICIAL_LEVELS && OFFICIAL_LEVELS.length) {
      return OFFICIAL_LEVELS.length;
    }
    return 22;
  }

  function getLevelMeta(idx) {
    if (idx === -1 && _onlineMeta) {
      return _onlineMeta;
    }
    if (window.OFFICIAL_LEVELS && OFFICIAL_LEVELS[idx]) {
      return OFFICIAL_LEVELS[idx];
    }
    return {
      id: idx + 1,
      name: 'Stereo Madness',
      diff: 1,
      stars: 1,
      orbs: 50,
      music: 'StereoMadness.mp3',
      bgColor: '#0032ff',
      gndColor: '#001996',
      length: 21336,
      objects: []
    };
  }

  function getCurrentLevel() {
    return getLevelMeta(_curIdx);
  }

  function getCurrentIndex() {
    return _curIdx;
  }

  function _progKey(idx) {
    var i = (idx !== undefined && idx !== null) ? idx : _curIdx;
    if (i === -1 && _onlineMeta && _onlineMeta.id) {
      return 'online_' + _onlineMeta.id;
    }
    return i;
  }

  function getNormalPercent(idx) {
    _ensureLoaded();
    return _normalProgress[_progKey(idx)] || 0;
  }

  function getPracticePercent(idx) {
    _ensureLoaded();
    return _practiceProgress[_progKey(idx)] || 0;
  }

  function recordAttempt(idx) {
    _ensureLoaded();
    var k = _progKey(idx);
    _levelAttempts[k] = (_levelAttempts[k] || 0) + 1;
    _dirtyProgress = true;
    if (window.AchievementNotifier && AchievementNotifier.checkStats) {
      AchievementNotifier.checkStats();
    }
  }

  function recordJump(idx) {
    _ensureLoaded();
    var k = _progKey(idx);
    _levelJumps[k] = (_levelJumps[k] || 0) + 1;
    _persistProgress(false);
    if (window.AchievementNotifier && AchievementNotifier.checkStats) {
      AchievementNotifier.checkStats();
    }
  }

  function getLevelAttempts(idx) {
    _ensureLoaded();
    return _levelAttempts[_progKey(idx)] || 0;
  }

  function getLevelJumps(idx) {
    _ensureLoaded();
    return _levelJumps[_progKey(idx)] || 0;
  }

  function getTotalOrbs() {
    _ensureLoaded();
    return _totalOrbs;
  }

  function spendOrbs(amount) {
    _ensureLoaded();
    if (_totalOrbs < amount) return false;
    _totalOrbs -= amount;
    _persistProgress(true);
    return true;
  }

  function beginRun() {
    _ensureLoaded();
    _bestBeforeRun = _normalProgress[_progKey(_curIdx)] || 0;
    _newBestState = null;
    /* Refresh lai toan bo Secret Coin trong man va danh so coinIdx 0..2 theo chieu ngang */
    if (_obstacles && _obstacles.length) {
      var cIdx = 0;
      for (var i = 0; i < _obstacles.length; i++) {
        var o = _obstacles[i];
        if (o && o.type === GC.OBJ_COIN) {
          o.collected = false;
          o.pickupTicks = 0;
          o.coinIdx = cIdx++;
        }
      }
    }
  }

  function getLevelCoins(idx) {
    _ensureLoaded();
    var arr = _levelCoins[_progKey(idx)];
    return arr ? [!!arr[0], !!arr[1], !!arr[2]] : [false, false, false];
  }

  function isCoinCollectedBefore(coinIdx) {
    _ensureLoaded();
    var arr = _levelCoins[_progKey(_curIdx)];
    return !!(arr && arr[coinIdx]);
  }

  function checkNewBestOnDeath(pct) {
    if (window.AchievementNotifier && AchievementNotifier.onCrash) {
      AchievementNotifier.onCrash(Math.floor(pct || 0), _practiceMode);
    }
    if (_practiceMode) return null;
    var p = Math.min(100, Math.floor(pct || 0));
    if (p <= _bestBeforeRun || p < 1) return null;
    var meta = getLevelMeta(_curIdx);
    var lvlOrbs = (meta && meta.orbs) ? meta.orbs : 50;
    var oldOrbs = Math.floor(lvlOrbs * (_bestBeforeRun / 100));
    var newOrbs = Math.floor(lvlOrbs * (p / 100));
    var earned = Math.max(0, newOrbs - oldOrbs);
    var beforeTotal = _totalOrbs;
    _totalOrbs += earned;
    _bestBeforeRun = p;
    _newBestState = {
      pct: p,
      orbs: earned,
      totalBefore: beforeTotal,
      totalAfter: _totalOrbs
    };
    _persistProgress(true);
    return _newBestState;
  }

  function getNewBestState() {
    return _newBestState;
  }

  function recordWin() {
    var meta = getLevelMeta(_curIdx);
    var lvlOrbs = (meta && meta.orbs) ? meta.orbs : 50;
    var lvlStars = (meta && meta.stars) ? meta.stars : 1;
    var earnedOrbs = 0;
    var pKey = _progKey(_curIdx);
    var lvlName = (meta && meta.name) ? meta.name : 'Level';
    var isBuiltIn = (!_onlineMeta && _curIdx >= 0 && _curIdx < 22);
    var allThreeCoins = false;
    if (!_practiceMode) {
      var oldOrbs = Math.floor(lvlOrbs * (_bestBeforeRun / 100));
      earnedOrbs = Math.max(0, lvlOrbs - oldOrbs);
      _totalOrbs += earnedOrbs;
      _bestBeforeRun = 100;
      _normalProgress[pKey] = 100;
      /* Luu cac Secret Coin da an trong luot thang Normal mode */
      if (_obstacles && _obstacles.length) {
        var prevArr = _levelCoins[pKey] ? _levelCoins[pKey].slice(0) : [false, false, false];
        for (var ci = 0; ci < _obstacles.length; ci++) {
          var co = _obstacles[ci];
          if (co && co.type === GC.OBJ_COIN && co.collected) {
            var cSlot = (co.coinIdx !== undefined) ? co.coinIdx : 0;
            if (cSlot >= 0 && cSlot < 3) prevArr[cSlot] = true;
          }
        }
        _levelCoins[pKey] = prevArr;
        allThreeCoins = !!(prevArr[0] && prevArr[1] && prevArr[2]);
      }
    } else {
      _practiceProgress[pKey] = 100;
    }
    _persistProgress(true);
    if (window.AchievementNotifier && AchievementNotifier.notify) {
      if (!_practiceMode) {
        var rewardVar = isBuiltIn ? Math.min(25, _curIdx + 4) : 0;
        if (isBuiltIn && window.MenuGarage && MenuGarage.unlockByKind) {
          MenuGarage.unlockByKind('cube', rewardVar);
        }
        AchievementNotifier.notify({
          id: 'lvl_norm_' + pKey,
          title: lvlName + '!',
          desc: 'Completed ' + lvlName + ' in Normal mode!',
          kind: isBuiltIn ? 'icon' : 'star',
          variant: rewardVar,
          style: 'brown'
        });
        if (isBuiltIn && allThreeCoins) {
          AchievementNotifier.notify({
            id: 'lvl_coins_' + pKey,
            title: lvlName + ' Coins!',
            desc: 'Collected all 3 Secret Coins!',
            kind: 'coin',
            style: 'blue'
          });
        }
      } else if (isBuiltIn) {
        AchievementNotifier.notify({
          id: 'lvl_prac_' + pKey,
          title: lvlName + '!',
          desc: 'Completed ' + lvlName + ' in Practice mode!',
          kind: 'color',
          style: 'brown'
        });
      }
      if (AchievementNotifier.checkStats) AchievementNotifier.checkStats();
    }
    if (window.KaiAds && KaiAds.onSession) {
      try { KaiAds.onSession(); } catch (eAdS) {}
    }
    return {
      stars: _practiceMode ? 0 : lvlStars,
      orbs: earnedOrbs
    };
  }

  function updateProgress(pct) {
    _ensureLoaded();
    var p = Math.min(100, Math.max(1, Math.floor(pct)));
    var pKey = _progKey(_curIdx);
    if (_practiceMode) {
      if (!_practiceProgress[pKey] || p > _practiceProgress[pKey]) {
        _practiceProgress[pKey] = p;
        _persistProgress(false);
      }
    } else {
      if (!_normalProgress[pKey] || p > _normalProgress[pKey]) {
        _normalProgress[pKey] = p;
        _persistProgress(false);
      }
    }
  }

  function isPracticeMode() {
    return _practiceMode;
  }

  function setPracticeMode(v) {
    _practiceMode = !!v;
    if (!_practiceMode) _checkpoints = [];
  }

  function clearCheckpoints() {
    _checkpoints = [];
  }

  function addCheckpoint(cp) {
    if (!cp) return;
    cp.age = 0;
    _checkpoints.push(cp);
    if (_checkpoints.length > 50) {
      _checkpoints.shift();
    }
  }

  function markCheckpoint() {
    if (!_practiceMode || !window.Player || !Player.getState) return false;
    if (window.MenuPause && MenuPause.getOption && MenuPause.getOption('disableCheckpoints')) return false;
    var st = Player.getState();
    if (!st || !st.alive || st.finished) return false;
    var camX = window.Camera && Camera.getX ? Camera.getX() : 0;
    var camY = window.Camera && Camera.getY ? Camera.getY() : 0;
    var worldX = camX + st.x;
    addCheckpoint({
      worldX: worldX,
      px: st.x,
      py: st.y,
      gravDir: st.gravDir || 1,
      flipped: !!st.flipped,
      mini: !!st.mini,
      mode: st.mode || 0,
      onGroundX: !!st.onGroundX,
      camX: camX,
      camY: camY,
      speed: (window.Camera && Camera.getSpeed) ? Camera.getSpeed() : GC.SCROLL_SPEED_DEFAULT
    });
    if (window.Renderer && Renderer.addEffect) {
      Renderer.addEffect('orb', worldX + (GC.PLAYER_SIZE || 22) / 2, st.y + (GC.PLAYER_SIZE || 22) / 2, '#38ff1c', 0);
    }
    return true;
  }

  function removeLastCheckpoint() {
    if (!_practiceMode || !_checkpoints.length) return false;
    _checkpoints.pop();
    return true;
  }

  function getCheckpoints() {
    return _checkpoints;
  }

  function getLastCheckpoint() {
    if (!_checkpoints.length) return null;
    return _checkpoints[_checkpoints.length - 1];
  }

  function respawnAtCheckpoint() {
    if (window.MenuPause && MenuPause.getOption && MenuPause.getOption('disableCheckpoints')) return false;
    var cp = getLastCheckpoint();
    if (!cp || !window.Player || !Player.getState) return false;
    var st = Player.getState();
    if (!st) return false;
    st.alive = true;
    st.deadTicks = 0;
    st.finished = false;
    st.x = cp.px;
    st.y = cp.py;
    st.vy = 0;
    st.angle = 0;
    st.gravDir = cp.gravDir || 1;
    st.flipped = !!cp.flipped;
    st.flipScale = st.flipped ? -1 : 1;
    st.mini = !!cp.mini;
    st.onGroundX = !!cp.onGroundX;
    st.jumpBuffer = 0;
    st.orbReady = false;
    st.respawnRingTicks = 60;
    st.attempt = (st.attempt || 1) + 1;
    if (Player.setMode) Player.setMode(cp.mode || 0);
    if (window.Camera) {
      if (Camera.setPos) Camera.setPos(cp.camX, cp.camY);
      if (Camera.setSpeed) Camera.setSpeed(cp.speed || GC.SCROLL_SPEED_DEFAULT);
    }
    if (window.Renderer && Renderer.clearEffects) Renderer.clearEffects();
    /* Reset cac trigger phia truoc checkpoint */
    for (var i = 0; i < _obstacles.length; i++) {
      if (_obstacles[i].x >= cp.worldX - 16) {
        _obstacles[i].triggered = false;
      }
    }
    _resetMoveState();
    if (_moveTrig && _moveTrig.length) {
      updateMoves(cp.camX, 10000);
    }
    return true;
  }

  /* ---------- Sprite/decoration + Color Trigger tu level goc (61-levels-deco.js) ---------- */
  var _deco = null;
  var _colTrig = [];
  var _enterTrig = [];
  var _moveTrig = [];
  var _moveTrigDone = [];
  var _activeMoves = [];
  var _groupOffsets = {};
  var _alphaTrig = [];
  var _alphaTrigDone = [];
  var _activeAlphas = [];
  var _groupAlphas = {};
  var _toggleTrig = [];
  var _toggleTrigDone = [];
  var _groupDisabled = {};
  var _rotTrig = [];
  var _rotTrigDone = [];
  var _activeRots = [];
  var _groupRots = {};
  var _followTrig = [];
  var _followTrigDone = [];
  var _activeFollows = [];
  var _shakeTrig = [];
  var _shakeTrigDone = [];
  var _shakeActive = null;
  var _shakeOut = { x: 0, y: 0 };
  var _spawnTrig = [];
  var _spawnTrigDone = [];
  var _pendingSpawns = [];
  var _spawnedGroups = {};
  var _chTrig = [];
  var _chTrigIdx = 0;
  var _liveColors = {};
  var _groupRotCenter = {};
  var _activeChFades = [];
  var _chPulseTrig = [];
  var _chPulseIdx = 0;
  var _chPulseDone = [];
  var _activeChPulses = {};
  var _playerVisTrig = [];
  var _camZoomTrig = [];
  var _camStaticTrig = [];
  var _camOffsetTrig = [];
  var _tpTrig = [];
  var _gradTrig = [];
  var _activeGrads = {};
  var _scaleTrig = [];
  var _activeScales = [];
  var _groupScales = {};
  var _shaderTrig = [];
  var _activeShaderFades = [];
  var _shaderState = {
    cgSpd: 0, cgStr: 0, cgRgb: 0,
    chrX: 0, chrY: 0,
    glStr: 0, glSpd: 0,
    blur: 0,
    gray: 0, sepia: 0, invert: 0,
    cR: 1, cG: 1, cB: 1,
    active: false
  };
  var _camState = {
    staticOn: false, staticGid: 0, staticMode: 0, staticFollow: 0,
    staticX: 0, staticY: 0, staticFromX: 0, staticFromY: 0,
    staticTargetX: 0, staticTargetY: 0, staticDur: 0, staticElapsed: 0,
    offX: 0, offY: 0, offFromX: 0, offFromY: 0, offToX: 0, offToY: 0, offDur: 0, offElapsed: 0,
    zoom: 1, zoomFrom: 1, zoomTo: 1, zoomDur: 0, zoomElapsed: 0
  };
  var _trigSplit = null;
  var _trigCur = null;
  var _firedSpawns = [];
  var _prevMoveCamX = null;
  var _prevMoveCamY = null;
  var _prevMovePlayX = null;
  var _prevMovePlayY = null;
  var _col0 = [[40, 125, 255], [0, 102, 255]];
  var _colOut = { bg: 'rgb(40,125,255)', gnd: 'rgb(0,102,255)', bgRGB: [40, 125, 255], gndRGB: [0, 102, 255] };
  var _loadedIdx = -1;
  var _loadedObjects = null;
  var _loadedDeco = null;

  function _splitTrigList(arr, spIdx) {
    var xList = [], spMap = {};
    for (var i = 0; i < arr.length; i++) {
      var sg = arr[i][spIdx];
      if (sg) {
        if (typeof sg === 'string') {
          var sps = sg.split('.');
          for (var si = 0; si < sps.length; si++) {
            var gn = parseInt(sps[si], 10);
            if (gn > 0) {
              if (!spMap[gn]) spMap[gn] = [];
              spMap[gn].push(arr[i]);
            }
          }
        } else {
          if (!spMap[sg]) spMap[sg] = [];
          spMap[sg].push(arr[i]);
        }
      } else {
        xList.push(arr[i]);
      }
    }
    return { x: xList, sp: spMap };
  }

  function _buildTrigIndex() {
    _trigSplit = {
      spawn: _splitTrigList(_spawnTrig, 3),
      move: _splitTrigList(_moveTrig, 9),
      follow: _splitTrigList(_followTrig, 6),
      alpha: _splitTrigList(_alphaTrig, 4),
      toggle: _splitTrigList(_toggleTrig, 3),
      rot: _splitTrigList(_rotTrig, 5),
      shake: _splitTrigList(_shakeTrig, 3),
      chPulse: _splitTrigList(_chPulseTrig, 6),
      camZoom: _splitTrigList(_camZoomTrig, 3),
      camStatic: _splitTrigList(_camStaticTrig, 6),
      camOffset: _splitTrigList(_camOffsetTrig, 5),
      tp: _splitTrigList(_tpTrig, 2),
      grad: _splitTrigList(_gradTrig, 13),
      scale: _splitTrigList(_scaleTrig, 6),
      shader: _splitTrigList(_shaderTrig, 7)
    };
  }

  function _resetCamState() {
    _camState.staticOn = false;
    _camState.staticGid = 0;
    _camState.staticMode = 0;
    _camState.staticFollow = 0;
    _camState.staticX = 0; _camState.staticY = 0;
    _camState.staticFromX = 0; _camState.staticFromY = 0;
    _camState.staticTargetX = 0; _camState.staticTargetY = 0;
    _camState.staticDur = 0; _camState.staticElapsed = 0;
    _camState.offX = 0; _camState.offY = 0;
    _camState.offFromX = 0; _camState.offFromY = 0;
    _camState.offToX = 0; _camState.offToY = 0;
    _camState.offDur = 0; _camState.offElapsed = 0;
    _camState.zoom = 1; _camState.zoomFrom = 1; _camState.zoomTo = 1;
    _camState.zoomDur = 0; _camState.zoomElapsed = 0;
  }

  function getGroupCenterPos(gid) {
    if (!gid || !_deco || !_deco.groupCenters || !_deco.groupCenters[gid]) return null;
    var ctr = _deco.groupCenters[gid];
    var cx = ctr[0], cy = ctr[1];
    var cGids = ctr[2];
    if (cGids && cGids.length) {
      for (var i = 0; i < cGids.length; i++) {
        var cOffA = _groupOffsets[cGids[i]];
        if (cOffA) { cx += cOffA.dx; cy += cOffA.dy; }
      }
    } else {
      var cOff = _groupOffsets[gid];
      if (cOff) { cx += cOff.dx; cy += cOff.dy; }
    }
    return { x: cx, y: cy };
  }

  function getCameraState() {
    return _camState;
  }

  function _resetShaderState() {
    _activeShaderFades = [];
    _shaderState.cgSpd = 0; _shaderState.cgStr = 0; _shaderState.cgRgb = 0;
    _shaderState.chrX = 0; _shaderState.chrY = 0;
    _shaderState.glStr = 0; _shaderState.glSpd = 0;
    _shaderState.blur = 0;
    _shaderState.gray = 0; _shaderState.sepia = 0; _shaderState.invert = 0;
    _shaderState.cR = 1; _shaderState.cG = 1; _shaderState.cB = 1;
    _shaderState.active = false;
  }

  function _refreshShaderActive() {
    var s = _shaderState;
    s.active = (
      Math.abs(s.cgStr) > 0.005 || Math.abs(s.cgRgb) > 0.01 ||
      Math.abs(s.chrX) > 0.005 || Math.abs(s.chrY) > 0.005 ||
      Math.abs(s.glStr) > 0.005 || s.blur > 0.01 ||
      s.gray > 0.01 || s.sepia > 0.01 || s.invert > 0.01 ||
      Math.abs(s.cR - 1) > 0.01 || Math.abs(s.cG - 1) > 0.01 || Math.abs(s.cB - 1) > 0.01
    );
  }

  function getShaderState() {
    return _shaderState;
  }

  function _resetMoveState() {
    _groupOffsets = {};
    _activeMoves = [];
    _moveTrigDone = [];
    _groupAlphas = {};
    _activeAlphas = [];
    _alphaTrigDone = [];
    _groupDisabled = {};
    _toggleTrigDone = [];
    _groupRots = {};
    _groupRotCenter = {};
    _activeRots = [];
    _activeChFades = [];
    _chPulseIdx = 0;
    _chPulseDone = [];
    _activeChPulses = {};
    _rotTrigDone = [];
    _activeFollows = [];
    _followTrigDone = [];
    _shakeTrigDone = [];
    _shakeActive = null;
    _shakeOut.x = 0; _shakeOut.y = 0;
    _spawnTrigDone = [];
    _pendingSpawns = [];
    _spawnedGroups = {};
    _firedSpawns = [];
    _activeGrads = {};
    _activeScales = [];
    _groupScales = {};
    _resetCamState();
    _resetShaderState();
    _trigCur = { spawn: 0, move: 0, follow: 0, alpha: 0, toggle: 0, rot: 0, shake: 0, chPulse: 0, camZoom: 0, camStatic: 0, camOffset: 0, tp: 0, grad: 0, scale: 0, shader: 0 };
    _chTrigIdx = 0;
    _liveColors = {};
    if (_deco && _deco.initCols) {
      for (var ic in _deco.initCols) {
        if (_deco.initCols.hasOwnProperty(ic)) {
          var v = _deco.initCols[ic];
          _liveColors[ic] = { hex: v[0], alpha: v[1], blend: v[2] };
        }
      }
    }
    _prevMoveCamX = null;
    _prevMoveCamY = null;
    _prevMovePlayX = null;
    _prevMovePlayY = null;
    for (var i = 0; i < _obstacles.length; i++) {
      var ob = _obstacles[i];
      if (ob.baseX !== undefined) ob.x = ob.baseX;
      if (ob.baseY !== undefined) ob.y = ob.baseY;
    }
  }

  function _easeGD(t, type) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    if (!type) return t;
    var cat = type % 3; /* 1: InOut, 2: In, 0: Out */
    if (type <= 3 || (type >= 13 && type <= 15)) {
      if (cat === 1) return -(Math.cos(Math.PI * t) - 1) / 2;
      if (cat === 2) return t * t;
      return 1 - (1 - t) * (1 - t);
    }
    if (type >= 4 && type <= 6) {
      /* Elastic */
      var p = 0.4;
      if (cat === 0) return Math.pow(2, -10 * t) * Math.sin((t - p / 4) * (2 * Math.PI) / p) + 1;
      if (cat === 2) return -Math.pow(2, 10 * t - 10) * Math.sin((t * 10 - 10.75) * (2 * Math.PI) / 3);
      return 0.5 * (1 - Math.cos(Math.PI * t));
    }
    if (type >= 7 && type <= 9) {
      /* Bounce */
      var n1 = 7.5625, d1 = 2.75, bt = t;
      if (bt < 1 / d1) return n1 * bt * bt;
      if (bt < 2 / d1) { bt -= 1.5 / d1; return n1 * bt * bt + 0.75; }
      if (bt < 2.5 / d1) { bt -= 2.25 / d1; return n1 * bt * bt + 0.9375; }
      bt -= 2.625 / d1;
      return n1 * bt * bt + 0.984375;
    }
    if (type >= 16 && type <= 18) {
      /* Back */
      var c1 = 1.70158;
      var u = t - 1;
      return 1 + (c1 + 1) * u * u * u + c1 * u * u;
    }
    /* Exponential / default */
    if (cat === 2) return Math.pow(2, 10 * t - 10);
    if (cat === 0) return 1 - Math.pow(2, -10 * t);
    return -(Math.cos(Math.PI * t) - 1) / 2;
  }

  function _rearmSpawnedGroup(sgid) {
    var i;
    for (i = 0; i < _spawnTrig.length; i++) if (_spawnTrig[i][3] === sgid) _spawnTrigDone[i] = false;
    for (i = 0; i < _chPulseTrig.length; i++) if (_chPulseTrig[i][6] === sgid) _chPulseDone[i] = false;
    for (i = 0; i < _moveTrig.length; i++) if (_moveTrig[i][9] === sgid) _moveTrigDone[i] = false;
    for (i = 0; i < _alphaTrig.length; i++) if (_alphaTrig[i][4] === sgid) _alphaTrigDone[i] = false;
    for (i = 0; i < _toggleTrig.length; i++) if (_toggleTrig[i][3] === sgid) _toggleTrigDone[i] = false;
    for (i = 0; i < _rotTrig.length; i++) if (_rotTrig[i][5] === sgid) _rotTrigDone[i] = false;
  }

  function updateMoves(camX, dt) {
    if (!_moveTrig.length && !_alphaTrig.length && !_toggleTrig.length && !_rotTrig.length && !_followTrig.length && !_shakeTrig.length && !_chTrig.length && !_chPulseTrig.length && !_spawnTrig.length && !_camZoomTrig.length && !_camStaticTrig.length && !_camOffsetTrig.length && !_tpTrig.length && !_gradTrig.length && !_scaleTrig.length && !_shaderTrig.length) return;
    if (!_trigSplit) _buildTrigIndex();
    if (!_trigCur) _trigCur = { spawn: 0, move: 0, follow: 0, alpha: 0, toggle: 0, rot: 0, shake: 0, chPulse: 0, camZoom: 0, camStatic: 0, camOffset: 0, tp: 0, grad: 0, scale: 0, shader: 0 };
    var curCamX = (window.Camera && Camera.getRenderX) ? Camera.getRenderX() : camX;
    var curCamY = (window.Camera && Camera.getRenderY) ? Camera.getRenderY() : ((window.Camera && Camera.getY) ? Camera.getY() : 0);
    var dCamX = (_prevMoveCamX !== null) ? (curCamX - _prevMoveCamX) : 0;
    var dCamY = (_prevMoveCamY !== null) ? (curCamY - _prevMoveCamY) : 0;
    _prevMoveCamX = curCamX;
    _prevMoveCamY = curCamY;
    var pStObj = (window.Player && Player.getState) ? Player.getState() : null;
    var pStX = pStObj ? (pStObj.x || 0) : (GC.PLAYER_X || 104);
    var pStY = pStObj ? (pStObj.y || 0) : 0;
    var curPlayX = camX + pStX;
    var dPlayX = (_prevMovePlayX !== null) ? (curPlayX - _prevMovePlayX) : 0;
    var dPlayY = (_prevMovePlayY !== null) ? (pStY - _prevMovePlayY) : 0;
    _prevMovePlayX = curPlayX;
    _prevMovePlayY = pStY;
    var camY = curCamY;
    var trigX = camX + Math.max(0, pStX) + (_curIdx === -1 ? 24 : 0);
    var dtSec = (dt || 16.67) / 1000;
    var dirty = false;
    var ts = _trigSplit, tc = _trigCur;

    /* 1. Spawn triggers (O(1) monotone cursor + spawn chain) */
    var firedNow = [];
    var spX = ts.spawn.x;
    while (tc.spawn < spX.length && spX[tc.spawn][0] <= trigX) {
      var sp = spX[tc.spawn++];
      if ((sp[2] || 0) <= 0.005) {
        _spawnedGroups[sp[1]] = true;
        firedNow.push(sp[1]);
      } else {
        _pendingSpawns.push({ gid: sp[1], rem: Math.max(0.03, sp[2] || 0) });
      }
    }
    for (var psi = _pendingSpawns.length - 1; psi >= 0; psi--) {
      _pendingSpawns[psi].rem -= dtSec;
      if (_pendingSpawns[psi].rem <= 0) {
        var sgDone = _pendingSpawns[psi].gid;
        _pendingSpawns.splice(psi, 1);
        _spawnedGroups[sgDone] = true;
        firedNow.push(sgDone);
      }
    }
    /* Chained spawn triggers (spawn -> spawn) */
    for (var fni = 0; fni < firedNow.length; fni++) {
      var subSp = ts.spawn.sp[firedNow[fni]];
      if (subSp) {
        for (var ssi = 0; ssi < subSp.length; ssi++) {
          _pendingSpawns.push({ gid: subSp[ssi][1], rem: Math.max(0.03, subSp[ssi][2] || 0) });
        }
      }
    }

    /* Snapshot group offsets before Move tick so Follow triggers can track deltas */
    var prevOffs = null;
    if (_activeFollows.length) {
      prevOffs = {};
      for (var pfi = 0; pfi < _activeFollows.length; pfi++) {
        var fg = _activeFollows[pfi].followGid;
        var fo = _groupOffsets[fg];
        prevOffs[fg] = fo ? [fo.dx, fo.dy] : [0, 0];
      }
    }

    function _applyMove(m) {
      var gid = m[1];
      if (!_groupOffsets[gid]) _groupOffsets[gid] = { dx: 0, dy: 0 };
      var lkX = m[6] || 0;
      var lkY = m[7] || 0;
      var lkFlags = m[10] || 0;
      if (lkFlags & 4) {
        /* 2.2 UI Trigger (3613): neo tam tham chieu m[8] (k71) vao giua Camera & khoa theo Camera X/Y */
        var refU = getGroupCenterPos(m[8] || gid);
        if (refU) {
          var targetCX = curCamX + (GC.CANVAS_W || 320) * 0.5;
          var targetCY = curCamY + (GC.CANVAS_H || 240) * 0.5;
          _groupOffsets[gid].dx += (targetCX - refU.x);
          _groupOffsets[gid].dy += (targetCY - refU.y);
          dirty = true;
        }
        _activeMoves.push({
          gid: gid, dx: 0, dy: 0, dur: 99999, easing: 0,
          lockX: 1, lockY: 1, lockFlags: 0,
          elapsed: 0, lastDx: 0, lastDy: 0
        });
        return;
      }
      if (m[4] <= 0.001 && !lkX && !lkY) {
        _groupOffsets[gid].dx += m[2];
        _groupOffsets[gid].dy += m[3];
        dirty = true;
      } else {
        if (lkX && !m[9] && trigX - m[0] > 28) {
          var catchX = (lkFlags & 1)
            ? Math.max(0, curPlayX - Math.max(0, m[0]))
            : Math.max(0, curCamX - Math.max(0, m[0] - (GC.PLAYER_X || 104)));
          if (catchX > 0) {
            _groupOffsets[gid].dx += catchX * lkX;
            dirty = true;
          }
        }
        _activeMoves.push({
          gid: gid, dx: m[2], dy: m[3], dur: Math.max(0.001, m[4] || 0), easing: m[5] || 0,
          lockX: lkX, lockY: lkY, lockFlags: lkFlags,
          elapsed: 0, lastDx: 0, lastDy: 0
        });
      }
    }
    var mvX = ts.move.x;
    while (tc.move < mvX.length && mvX[tc.move][0] <= trigX) _applyMove(mvX[tc.move++]);
    for (var fmi = 0; fmi < firedNow.length; fmi++) {
      var mSp = ts.move.sp[firedNow[fmi]];
      if (mSp) { for (var msi = 0; msi < mSp.length; msi++) _applyMove(mSp[msi]); }
    }

    for (var ai = _activeMoves.length - 1; ai >= 0; ai--) {
      var mv = _activeMoves[ai];
      mv.elapsed += dtSec;
      var t = Math.min(1, mv.elapsed / mv.dur);
      var u = _easeGD(t, mv.easing);
      var curDx = mv.dx * u;
      var curDy = mv.dy * u;
      var refDX = (mv.lockFlags & 1) ? dPlayX : dCamX;
      var refDY = (mv.lockFlags & 2) ? dPlayY : dCamY;
      var ddx = (curDx - mv.lastDx) + (mv.lockX ? refDX * mv.lockX : 0);
      var ddy = (curDy - mv.lastDy) + (mv.lockY ? refDY * mv.lockY : 0);
      if (ddx !== 0 || ddy !== 0) {
        _groupOffsets[mv.gid].dx += ddx;
        _groupOffsets[mv.gid].dy += ddy;
        mv.lastDx = curDx;
        mv.lastDy = curDy;
        dirty = true;
      }
      if (t >= 1) {
        _activeMoves.splice(ai, 1);
      }
    }

    /* Follow triggers (id 1347) */
    function _applyFollow(fl) {
      if (!_groupOffsets[fl[1]]) _groupOffsets[fl[1]] = { dx: 0, dy: 0 };
      _activeFollows.push({ gid: fl[1], followGid: fl[2], xm: fl[3], ym: fl[4], dur: Math.max(0.01, fl[5] || 0), elapsed: 0 });
    }
    var flX = ts.follow.x;
    while (tc.follow < flX.length && flX[tc.follow][0] <= trigX) _applyFollow(flX[tc.follow++]);
    for (var ffi = 0; ffi < firedNow.length; ffi++) {
      var fSp = ts.follow.sp[firedNow[ffi]];
      if (fSp) { for (var fsi = 0; fsi < fSp.length; fsi++) _applyFollow(fSp[fsi]); }
    }
    if (prevOffs && _activeFollows.length) {
      for (var afi = _activeFollows.length - 1; afi >= 0; afi--) {
        var af = _activeFollows[afi];
        af.elapsed += dtSec;
        var po = prevOffs[af.followGid];
        var co = _groupOffsets[af.followGid];
        if (po && co) {
          var dfx = (co.dx - po[0]) * af.xm;
          var dfy = (co.dy - po[1]) * af.ym;
          if (dfx !== 0 || dfy !== 0) {
            if (!_groupOffsets[af.gid]) _groupOffsets[af.gid] = { dx: 0, dy: 0 };
            _groupOffsets[af.gid].dx += dfx;
            _groupOffsets[af.gid].dy += dfy;
            dirty = true;
          }
        }
        if (af.elapsed >= af.dur) _activeFollows.splice(afi, 1);
      }
    }

    var isOnlineLayoutLDM = !!(window.Renderer && Renderer.isLowDetail && Renderer.isLowDetail() &&
      _curIdx === -1 && _deco && (_deco.totalDeco || 0) > 600);

    /* Dynamic Alpha & Toggle triggers */
    if (!isOnlineLayoutLDM) {
      function _applyAlpha(at) {
        var agid = at[1];
        var targetOp = at[2];
        var aDur = at[3] || 0;
        for (var aci = _activeAlphas.length - 1; aci >= 0; aci--) {
          if (_activeAlphas[aci].gid === agid) _activeAlphas.splice(aci, 1);
        }
        if (aDur <= 0.005) {
          _groupAlphas[agid] = targetOp;
        } else {
          var fromOp = (_groupAlphas[agid] !== undefined) ? _groupAlphas[agid] : 1;
          _activeAlphas.push({ gid: agid, from: fromOp, to: targetOp, dur: aDur, elapsed: 0 });
        }
      }
      var alX = ts.alpha.x;
      while (tc.alpha < alX.length && alX[tc.alpha][0] <= trigX) _applyAlpha(alX[tc.alpha++]);
      for (var fai = 0; fai < firedNow.length; fai++) {
        var aSp = ts.alpha.sp[firedNow[fai]];
        if (aSp) { for (var asi = 0; asi < aSp.length; asi++) _applyAlpha(aSp[asi]); }
      }
      for (var aai = _activeAlphas.length - 1; aai >= 0; aai--) {
        var am = _activeAlphas[aai];
        am.elapsed += dtSec;
        var at2 = Math.min(1, am.elapsed / am.dur);
        _groupAlphas[am.gid] = am.from + (am.to - am.from) * at2;
        if (at2 >= 1) _activeAlphas.splice(aai, 1);
      }
    }

    /* Toggle triggers (id 1049): disable/enable physics collisions for target group */
    var tgX = ts.toggle.x;
    while (tc.toggle < tgX.length && tgX[tc.toggle][0] <= trigX) {
      var tg = tgX[tc.toggle++];
      _groupDisabled[tg[1]] = !tg[2];
    }
    for (var ftgi = 0; ftgi < firedNow.length; ftgi++) {
      var tgSp = ts.toggle.sp[firedNow[ftgi]];
      if (tgSp) { for (var tgsi = 0; tgsi < tgSp.length; tgsi++) _groupDisabled[tgSp[tgsi][1]] = !tgSp[tgsi][2]; }
    }

    /* Rotate, Shake, Color & Pulse triggers (bo qua trigger thuan trang tri khi LDM Layout dang bat tren map online nang) */
    if (!isOnlineLayoutLDM) {
      function _applyRot(rt) {
        if (rt[6] > 0) _groupRotCenter[rt[1]] = rt[6];
        if ((rt[3] || 0) <= 0.005) {
          _groupRots[rt[1]] = (_groupRots[rt[1]] || 0) + rt[2];
        } else {
          _activeRots.push({ gid: rt[1], deg: rt[2], dur: rt[3], easing: rt[4] || 0, elapsed: 0, lastDeg: 0 });
        }
      }
      var rtX = ts.rot.x;
      while (tc.rot < rtX.length && rtX[tc.rot][0] <= trigX) _applyRot(rtX[tc.rot++]);
      for (var fri = 0; fri < firedNow.length; fri++) {
        var rSp = ts.rot.sp[firedNow[fri]];
        if (rSp) { for (var rsi = 0; rsi < rSp.length; rsi++) _applyRot(rSp[rsi]); }
      }
      for (var ari = _activeRots.length - 1; ari >= 0; ari--) {
        var ar = _activeRots[ari];
        ar.elapsed += dtSec;
        var rt2 = Math.min(1, ar.elapsed / ar.dur);
        var curDeg = ar.deg * _easeGD(rt2, ar.easing);
        _groupRots[ar.gid] = (_groupRots[ar.gid] || 0) + (curDeg - ar.lastDeg);
        ar.lastDeg = curDeg;
        if (rt2 >= 1) _activeRots.splice(ari, 1);
      }

      /* Shake triggers (id 1520) */
      function _applyShake(sk) {
        _shakeActive = { str: Math.min(5, Math.max(0.5, (sk[1] || 1) * 1.8)), rem: Math.min(2.5, sk[2] || 0.35) };
      }
      var skX = ts.shake.x;
      while (tc.shake < skX.length && skX[tc.shake][0] <= trigX) _applyShake(skX[tc.shake++]);
      for (var fski = 0; fski < firedNow.length; fski++) {
        var skSp = ts.shake.sp[firedNow[fski]];
        if (skSp) { for (var sksi = 0; sksi < skSp.length; sksi++) _applyShake(skSp[sksi]); }
      }
      if (_shakeActive) {
        _shakeActive.rem -= dtSec;
        if (_shakeActive.rem <= 0) {
          _shakeActive = null;
          _shakeOut.x = 0; _shakeOut.y = 0;
        } else {
          var amp = _shakeActive.str;
          _shakeOut.x = (Math.random() * 2 - 1) * amp;
          _shakeOut.y = (Math.random() * 2 - 1) * amp;
        }
      }

      /* Live Color channel triggers (id 899) voi ho tro chuyen mau muot theo duration */
      while (_chTrigIdx < _chTrig.length && _chTrig[_chTrigIdx][0] <= trigX) {
        var lc = _chTrig[_chTrigIdx++];
        var lCh = lc[1], lHex = lc[2], lAlp = lc[3], lBld = lc[4], lDur = lc[5] || 0;
        for (var cfi = _activeChFades.length - 1; cfi >= 0; cfi--) {
          if (_activeChFades[cfi].ch === lCh) _activeChFades.splice(cfi, 1);
        }
        if (lDur <= 0.02 || !_liveColors[lCh]) {
          _liveColors[lCh] = { hex: lHex, alpha: lAlp, blend: lBld };
        } else {
          var prevC = _liveColors[lCh];
          var fRgb = _hexRGB(prevC.hex || '#ffffff');
          var tRgb = _hexRGB(lHex || '#ffffff');
          _activeChFades.push({
            ch: lCh, fr: fRgb[0], fg: fRgb[1], fb: fRgb[2], fa: prevC.alpha !== undefined ? prevC.alpha : 1,
            tr: tRgb[0], tg: tRgb[1], tb: tRgb[2], ta: lAlp, blend: lBld, dur: lDur, elapsed: 0
          });
        }
      }
      for (var acfi = _activeChFades.length - 1; acfi >= 0; acfi--) {
        var cf = _activeChFades[acfi];
        cf.elapsed += dtSec;
        var ct2 = Math.min(1, cf.elapsed / cf.dur);
        var cr = Math.round(cf.fr + (cf.tr - cf.fr) * ct2);
        var cg = Math.round(cf.fg + (cf.tg - cf.fg) * ct2);
        var cb = Math.round(cf.fb + (cf.tb - cf.fb) * ct2);
        var ca = cf.fa + (cf.ta - cf.fa) * ct2;
        var h2r = (cr < 16 ? '0' : '') + cr.toString(16);
        var h2g = (cg < 16 ? '0' : '') + cg.toString(16);
        var h2b = (cb < 16 ? '0' : '') + cb.toString(16);
        _liveColors[cf.ch] = { hex: '#' + h2r + h2g + h2b, alpha: ca, blend: cf.blend };
        if (ct2 >= 1) _activeChFades.splice(acfi, 1);
      }

      /* Channel Pulse triggers (id 1006 -> color channel 1..999 & 1002 Line, ho tro Spawn Triggered) */
      function _applyChPulse(cp0) {
        var cpRgb = _hexRGB(cp0[2]);
        _activeChPulses[cp0[1]] = {
          r: cpRgb[0], g: cpRgb[1], b: cpRgb[2], hex: cp0[2],
          fi: cp0[3] || 0, ho: cp0[4] || 0, fo: Math.max(0.05, cp0[5] || 0.25), elapsed: 0
        };
      }
      var cpX = ts.chPulse.x;
      while (tc.chPulse < cpX.length && cpX[tc.chPulse][0] <= trigX) _applyChPulse(cpX[tc.chPulse++]);
      for (var fcpi = 0; fcpi < firedNow.length; fcpi++) {
        var cpSp = ts.chPulse.sp[firedNow[fcpi]];
        if (cpSp) { for (var cpsi = 0; cpsi < cpSp.length; cpsi++) _applyChPulse(cpSp[cpsi]); }
      }
      for (var cpk in _activeChPulses) {
        if (!_activeChPulses.hasOwnProperty(cpk)) continue;
        var cpA = _activeChPulses[cpk];
        cpA.elapsed += dtSec;
        var totP = cpA.fi + cpA.ho + cpA.fo;
        if (cpA.elapsed >= totP) {
          delete _activeChPulses[cpk];
        }
      }
    } else {
      /* Van giu kenh mau 1002 (Line) de duong vien mat dat hien ro khi LDM Layout */
      while (_chTrigIdx < _chTrig.length && _chTrig[_chTrigIdx][0] <= trigX) {
        var lcL = _chTrig[_chTrigIdx++];
        if (lcL[1] === 1002) {
          _liveColors[1002] = { hex: lcL[2], alpha: lcL[3], blend: lcL[4] };
        }
      }
    }

    if (dirty) {
      for (var oi = 0; oi < _movingObstacles.length; oi++) {
        var ob = _movingObstacles[oi];
        var sx = 0, sy = 0;
        for (var gi = 0; gi < ob.gids.length; gi++) {
          var off = _groupOffsets[ob.gids[gi]];
          if (off) { sx += off.dx; sy += off.dy; }
        }
        ob.x = ob.baseX + sx;
        ob.y = ob.baseY + sy;
      }
    }

    /* 2.2 Camera Zoom (1913), Static Camera (1914), Camera Offset (1916), Teleport Trigger (3022) */
    if (_camZoomTrig.length) {
      function _applyCamZoom(cz) {
        _camState.zoomFrom = _camState.zoom;
        _camState.zoomTo = Math.max(0.25, Math.min(2.4, cz[1] || 1));
        _camState.zoomDur = cz[2] || 0;
        _camState.zoomElapsed = 0;
        if (_camState.zoomDur <= 0.01) _camState.zoom = _camState.zoomTo;
      }
      var czX = ts.camZoom.x;
      while (tc.camZoom < czX.length && czX[tc.camZoom][0] <= trigX) _applyCamZoom(czX[tc.camZoom++]);
      for (var fczi = 0; fczi < firedNow.length; fczi++) {
        var czSp = ts.camZoom.sp[firedNow[fczi]];
        if (czSp) { for (var czsi = 0; czsi < czSp.length; czsi++) _applyCamZoom(czSp[czsi]); }
      }
      if (_camState.zoomDur > 0.01 && _camState.zoomElapsed < _camState.zoomDur) {
        _camState.zoomElapsed += dtSec;
        var zt = Math.min(1, _camState.zoomElapsed / _camState.zoomDur);
        var zu = _easeGD(zt, 1);
        _camState.zoom = _camState.zoomFrom + (_camState.zoomTo - _camState.zoomFrom) * zu;
      }
    }

    if (_camOffsetTrig.length) {
      function _applyCamOffset(co) {
        var modeO = co[3] || 0;
        _camState.offFromX = _camState.offX;
        _camState.offFromY = _camState.offY;
        _camState.offToX = (modeO === 2) ? _camState.offX : (co[1] || 0);
        _camState.offToY = (modeO === 1) ? _camState.offY : (co[2] || 0);
        _camState.offDur = co[4] || 0;
        _camState.offElapsed = 0;
        if (_camState.offDur <= 0.01) {
          _camState.offX = _camState.offToX;
          _camState.offY = _camState.offToY;
        }
      }
      var coX = ts.camOffset.x;
      while (tc.camOffset < coX.length && coX[tc.camOffset][0] <= trigX) _applyCamOffset(coX[tc.camOffset++]);
      for (var fcoi = 0; fcoi < firedNow.length; fcoi++) {
        var coSp = ts.camOffset.sp[firedNow[fcoi]];
        if (coSp) { for (var cosi = 0; cosi < coSp.length; cosi++) _applyCamOffset(coSp[cosi]); }
      }
      if (_camState.offDur > 0.01 && _camState.offElapsed < _camState.offDur) {
        _camState.offElapsed += dtSec;
        var ot = Math.min(1, _camState.offElapsed / _camState.offDur);
        var ou = _easeGD(ot, 1);
        _camState.offX = _camState.offFromX + (_camState.offToX - _camState.offFromX) * ou;
        _camState.offY = _camState.offFromY + (_camState.offToY - _camState.offFromY) * ou;
      }
    }

    if (_camStaticTrig.length) {
      function _applyCamStatic(cs) {
        var tGid = cs[1] || 0;
        var exitS = cs[2] || 0;
        if (exitS) {
          _camState.staticOn = false;
          _camState.staticGid = 0;
          return;
        }
        if (tGid > 0) {
          var posS = getGroupCenterPos(tGid);
          if (posS) {
            var curRX = (window.Camera && Camera.getRenderX) ? Camera.getRenderX() : camX;
            var curRY = (window.Camera && Camera.getRenderY) ? Camera.getRenderY() : camY;
            var cw0 = (GC.CANVAS_W || 320) * 0.5;
            var ch0 = (GC.CANVAS_H || 240) * 0.5;
            _camState.staticOn = true;
            _camState.staticGid = tGid;
            _camState.staticMode = cs[3] || 0;
            _camState.staticFollow = cs[4] || 0;
            _camState.staticFromX = curRX + cw0;
            _camState.staticFromY = curRY + ch0;
            _camState.staticTargetX = posS.x;
            _camState.staticTargetY = posS.y;
            _camState.staticDur = cs[5] || 0;
            _camState.staticElapsed = 0;
            if (_camState.staticDur <= 0.01) {
              _camState.staticX = posS.x;
              _camState.staticY = posS.y;
            }
          }
        }
      }
      var csX = ts.camStatic.x;
      while (tc.camStatic < csX.length && csX[tc.camStatic][0] <= trigX) _applyCamStatic(csX[tc.camStatic++]);
      for (var fcsi = 0; fcsi < firedNow.length; fcsi++) {
        var csSp = ts.camStatic.sp[firedNow[fcsi]];
        if (csSp) { for (var cssi = 0; cssi < csSp.length; cssi++) _applyCamStatic(csSp[cssi]); }
      }
      if (_camState.staticOn) {
        if (_camState.staticFollow && _camState.staticGid) {
          var fpS = getGroupCenterPos(_camState.staticGid);
          if (fpS) {
            _camState.staticTargetX = fpS.x;
            _camState.staticTargetY = fpS.y;
          }
        }
        if (_camState.staticDur > 0.01 && _camState.staticElapsed < _camState.staticDur) {
          _camState.staticElapsed += dtSec;
          var stT = Math.min(1, _camState.staticElapsed / _camState.staticDur);
          var stU = _easeGD(stT, 1);
          _camState.staticX = _camState.staticFromX + (_camState.staticTargetX - _camState.staticFromX) * stU;
          _camState.staticY = _camState.staticFromY + (_camState.staticTargetY - _camState.staticFromY) * stU;
        } else {
          _camState.staticX = _camState.staticTargetX;
          _camState.staticY = _camState.staticTargetY;
        }
      }
    }

    if (_tpTrig.length) {
      function _applyTpTrig(tp) {
        var posT = getGroupCenterPos(tp[1]);
        if (posT && window.Player && Player.getState) {
          var pstT = Player.getState();
          pstT.y = Math.round(posT.y - (pstT.h || GC.PLAYER_SIZE) / 2);
          pstT.onGroundX = false;
          if (window.Camera && Camera.setPos) {
            var curWX = camX + (pstT.x || GC.PLAYER_X);
            var nxT = (Math.abs(posT.x - curWX) > 48) ? (posT.x - (pstT.x || GC.PLAYER_X)) : undefined;
            Camera.setPos(nxT, Math.min(-28, pstT.y - 108));
          }
        }
      }
      var tpX = ts.tp.x;
      while (tc.tp < tpX.length && tpX[tc.tp][0] <= trigX) _applyTpTrig(tpX[tc.tp++]);
      for (var ftpi = 0; ftpi < firedNow.length; ftpi++) {
        var tpSp = ts.tp.sp[firedNow[ftpi]];
        if (tpSp) { for (var tpsi = 0; tpsi < tpSp.length; tpsi++) _applyTpTrig(tpSp[tpsi]); }
      }
    }

    /* 2.2 Gradient Trigger (id 2903) */
    if (_gradTrig.length) {
      function _applyGradTrig(g) {
        var gidKey = g[1] || 0;
        if (g[4]) delete _activeGrads[gidKey];
        else _activeGrads[gidKey] = g;
      }
      var grX = ts.grad.x;
      while (tc.grad < grX.length && grX[tc.grad][0] <= trigX) _applyGradTrig(grX[tc.grad++]);
      for (var fgri = 0; fgri < firedNow.length; fgri++) {
        var grSp = ts.grad.sp[firedNow[fgri]];
        if (grSp) { for (var grsi = 0; grsi < grSp.length; grsi++) _applyGradTrig(grSp[grsi]); }
      }
    }

    /* 2.2 Scale Trigger (id 2067) */
    if (_scaleTrig.length) {
      function _applyScaleTrig(sc) {
        var sGid = sc[1], cGid = sc[2] || sc[1], sxT = sc[3] || 1, syT = sc[4] || 1, sDur = sc[5] || 0;
        for (var rsci = _activeScales.length - 1; rsci >= 0; rsci--) {
          if (_activeScales[rsci].gid === sGid) _activeScales.splice(rsci, 1);
        }
        var prevS = _groupScales[sGid] || { sx: 1, sy: 1, cGid: cGid };
        var toX = Math.max(-64, Math.min(64, prevS.sx * sxT));
        var toY = Math.max(-64, Math.min(64, prevS.sy * syT));
        if (sDur <= 0.01) {
          _groupScales[sGid] = { sx: toX, sy: toY, cGid: cGid };
        } else {
          _activeScales.push({
            gid: sGid, cGid: cGid,
            fromX: prevS.sx, fromY: prevS.sy,
            toX: toX, toY: toY,
            dur: sDur, elapsed: 0
          });
        }
      }
      var scX = ts.scale.x;
      while (tc.scale < scX.length && scX[tc.scale][0] <= trigX) _applyScaleTrig(scX[tc.scale++]);
      for (var fsci = 0; fsci < firedNow.length; fsci++) {
        var scSp = ts.scale.sp[firedNow[fsci]];
        if (scSp) { for (var scsi = 0; scsi < scSp.length; scsi++) _applyScaleTrig(scSp[scsi]); }
      }
      for (var asi = _activeScales.length - 1; asi >= 0; asi--) {
        var acs = _activeScales[asi];
        acs.elapsed += dtSec;
        var stS = Math.min(1, acs.elapsed / acs.dur);
        _groupScales[acs.gid] = {
          sx: acs.fromX + (acs.toX - acs.fromX) * stS,
          sy: acs.fromY + (acs.toY - acs.fromY) * stS,
          cGid: acs.cGid
        };
        if (stS >= 1) _activeScales.splice(asi, 1);
      }
    }

    /* 2.2 Shader Triggers (2911 VHS Chromatic Glitch, 2923 Edit Color, 2909 Glitch, 2910 Chromatic, 2915 Blur, 2919..2921) */
    if (_shaderTrig.length) {
      function _setShFade(key, toVal, dur) {
        for (var fi = _activeShaderFades.length - 1; fi >= 0; fi--) {
          if (_activeShaderFades[fi].k === key) _activeShaderFades.splice(fi, 1);
        }
        if (dur <= 0.01) {
          _shaderState[key] = toVal;
        } else {
          _activeShaderFades.push({ k: key, from: _shaderState[key], to: toVal, dur: dur, elapsed: 0 });
        }
      }
      function _applyShaderTrig(sh) {
        var sid = sh[1], dur = sh[2] || 0;
        if (sid === 2911) {
          _setShFade('cgSpd', sh[3], dur);
          _setShFade('cgStr', sh[4], dur);
          _setShFade('cgRgb', sh[5], dur);
        } else if (sid === 2923) {
          _setShFade('cR', sh[3], dur);
          _setShFade('cG', sh[4], dur);
          _setShFade('cB', sh[5], dur);
        } else if (sid === 2910) {
          _setShFade('chrX', sh[3], dur);
          _setShFade('chrY', sh[4], dur);
        } else if (sid === 2909) {
          _setShFade('glStr', sh[3], dur);
          _setShFade('glSpd', sh[4], dur);
        } else if (sid === 2915) {
          _setShFade('blur', Math.max(Math.abs(sh[3] || 0), Math.abs(sh[4] || 0)), dur);
        } else if (sid === 2919) {
          _setShFade('gray', sh[3], dur);
        } else if (sid === 2920) {
          _setShFade('sepia', sh[3], dur);
        } else if (sid === 2921) {
          _setShFade('invert', sh[3], dur);
        }
        _refreshShaderActive();
      }
      var shX = ts.shader.x;
      while (tc.shader < shX.length && shX[tc.shader][0] <= trigX) _applyShaderTrig(shX[tc.shader++]);
      for (var fshi = 0; fshi < firedNow.length; fshi++) {
        var shSp = ts.shader.sp[firedNow[fshi]];
        if (shSp) { for (var shsi = 0; shsi < shSp.length; shsi++) _applyShaderTrig(shSp[shsi]); }
      }
      if (_activeShaderFades.length) {
        for (var asfi = _activeShaderFades.length - 1; asfi >= 0; asfi--) {
          var asf = _activeShaderFades[asfi];
          asf.elapsed += dtSec;
          var ft = Math.min(1, asf.elapsed / asf.dur);
          _shaderState[asf.k] = asf.from + (asf.to - asf.from) * ft;
          if (ft >= 1) _activeShaderFades.splice(asfi, 1);
        }
        _refreshShaderActive();
      }
    }
  }

  function isObstacleDisabled(ob) {
    if (!ob || !ob.gids) return false;
    for (var i = 0; i < ob.gids.length; i++) {
      if (_groupDisabled[ob.gids[i]]) return true;
    }
    return false;
  }

  var _orbitOut = { x: 0, y: 0 };
  function applyDecoGroupOrbit(li, objIdx, wx, wy) {
    if (!_deco || !_deco._dyn || !_deco.groupCenters) return null;
    var gids = _deco._dyn[li + '_' + objIdx];
    if (!gids) return null;
    var x = wx, y = wy, moved = false;
    for (var i = 0; i < gids.length; i++) {
      var gid = gids[i];
      var deg = _groupRots[gid];
      var cGid = _groupRotCenter[gid];
      if (!deg || !cGid) continue;
      var ctr = _deco.groupCenters[cGid];
      if (!ctr) continue;
      var cx = ctr[0], cy = ctr[1];
      var cGids = ctr[2];
      if (cGids && cGids.length) {
        for (var cgi = 0; cgi < cGids.length; cgi++) {
          var cOffA = _groupOffsets[cGids[cgi]];
          if (cOffA) { cx += cOffA.dx; cy += cOffA.dy; }
        }
      } else {
        var cOff = _groupOffsets[cGid];
        if (cOff) { cx += cOff.dx; cy += cOff.dy; }
      }
      var rad = deg * Math.PI / 180;
      var cosA = Math.cos(rad), sinA = Math.sin(rad);
      var dx = x - cx, dy = y - cy;
      x = cx + dx * cosA - dy * sinA;
      y = cy + dx * sinA + dy * cosA;
      moved = true;
    }
    if (!moved) return null;
    _orbitOut.x = x;
    _orbitOut.y = y;
    return _orbitOut;
  }

  function getDecoGroupRot(li, objIdx) {
    if (!_deco || !_deco._dyn) return 0;
    var gids = _deco._dyn[li + '_' + objIdx];
    if (!gids) return 0;
    var r = 0;
    for (var i = 0; i < gids.length; i++) {
      var gr = _groupRots[gids[i]];
      if (gr) r += gr;
    }
    return r;
  }

  var _scaleOut = { x: 0, y: 0, sx: 1, sy: 1 };
  function applyDecoGroupScale(li, objIdx, wx, wy) {
    if (!_deco || !_deco._dyn) return null;
    var gids = _deco._dyn[li + '_' + objIdx];
    if (!gids) return null;
    var x = wx, y = wy, sx = 1, sy = 1, changed = false;
    for (var i = 0; i < gids.length; i++) {
      var gs = _groupScales[gids[i]];
      if (!gs) continue;
      var ctr = getGroupCenterPos(gs.cGid || gids[i]);
      if (ctr) {
        x = ctr.x + (x - ctr.x) * gs.sx;
        y = ctr.y + (y - ctr.y) * gs.sy;
      }
      sx *= gs.sx;
      sy *= gs.sy;
      changed = true;
    }
    if (!changed) return null;
    _scaleOut.x = x; _scaleOut.y = y;
    _scaleOut.sx = sx; _scaleOut.sy = sy;
    return _scaleOut;
  }

  function getActiveGradients() {
    return _activeGrads;
  }

  function getScreenShake() {
    return _shakeActive ? _shakeOut : null;
  }

  function _rgbToHex(rgb) {
    var r = Math.max(0, Math.min(255, Math.round(rgb[0] || 0)));
    var g = Math.max(0, Math.min(255, Math.round(rgb[1] || 0)));
    var b = Math.max(0, Math.min(255, Math.round(rgb[2] || 0)));
    return '#' + (r < 16 ? '0' : '') + r.toString(16) + (g < 16 ? '0' : '') + g.toString(16) + (b < 16 ? '0' : '') + b.toString(16);
  }

  function getLiveColor(chId, depth) {
    var d = depth || 0;
    var base = _liveColors[chId] || null;
    if (d < 2 && _deco && _deco.copyCols && _deco.copyCols[chId]) {
      var cc = _deco.copyCols[chId];
      var srcId = cc[0];
      var srcHex = null;
      if (srcId === 1000) srcHex = _rgbToHex(_colOut.bgRGB);
      else if (srcId === 1001) srcHex = _rgbToHex(_colOut.gndRGB);
      else {
        var srcCol = getLiveColor(srcId, d + 1);
        if (srcCol) srcHex = srcCol.hex;
      }
      if (srcHex) {
        if (cc[3] && window.GDApi && GDApi.applyHSV) srcHex = GDApi.applyHSV(srcHex, cc[3]);
        base = { hex: srcHex, alpha: cc[1], blend: cc[2] };
      }
    }
    var cp = _activeChPulses[chId];
    if (!cp) return base;
    var k = 1;
    if (cp.fi > 0.005 && cp.elapsed < cp.fi) k = cp.elapsed / cp.fi;
    else if (cp.elapsed > cp.fi + cp.ho) k = Math.max(0, 1 - (cp.elapsed - cp.fi - cp.ho) / cp.fo);
    if (k <= 0.02) return base;
    var bRgb = base ? _hexRGB(base.hex || '#ffffff') : [255, 255, 255];
    var r = Math.round(bRgb[0] + (cp.r - bRgb[0]) * k);
    var g = Math.round(bRgb[1] + (cp.g - bRgb[1]) * k);
    var b = Math.round(bRgb[2] + (cp.b - bRgb[2]) * k);
    var hr = (r < 16 ? '0' : '') + r.toString(16);
    var hg = (g < 16 ? '0' : '') + g.toString(16);
    var hb = (b < 16 ? '0' : '') + b.toString(16);
    return { hex: '#' + hr + hg + hb, alpha: base ? base.alpha : 1, blend: base ? base.blend : 0 };
  }

  var _defLineCol = { hex: '#ffffff', alpha: 1, blend: 0 };
  function getLineColor() {
    var lc = getLiveColor(1002);
    return lc || _defLineCol;
  }

  function isPlayerHidden(px) {
    if (!_playerVisTrig || !_playerVisTrig.length) return false;
    var hid = false;
    for (var i = 0; i < _playerVisTrig.length; i++) {
      if (_playerVisTrig[i][0] > px) break;
      hid = !!_playerVisTrig[i][1];
    }
    return hid;
  }

  var _decoOffOut = { dx: 0, dy: 0 };
  function getDecoGroupOffset(li, objIdx) {
    if (!_deco || !_deco._dyn) return null;
    var gids = _deco._dyn[li + '_' + objIdx];
    if (!gids) return null;
    var dx = 0, dy = 0;
    for (var i = 0; i < gids.length; i++) {
      var off = _groupOffsets[gids[i]];
      if (off) { dx += off.dx; dy += off.dy; }
    }
    if (dx === 0 && dy === 0) return null;
    _decoOffOut.dx = dx;
    _decoOffOut.dy = dy;
    return _decoOffOut;
  }

  function getDecoGroupAlpha(li, objIdx) {
    if (!_deco || !_deco._dyn) return 1;
    var gids = _deco._dyn[li + '_' + objIdx];
    if (!gids) return 1;
    var a = 1;
    for (var i = 0; i < gids.length; i++) {
      var gid = gids[i];
      if (_groupDisabled[gid]) return 0;
      var ga = _groupAlphas[gid];
      if (ga !== undefined) a *= ga;
    }
    return a;
  }

  function _hexRGB(h) {
    var n = parseInt(String(h).replace('#', ''), 16);
    if (isNaN(n)) return [0, 0, 0];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function _prepareDeco(idx) {
    _deco = null;
    _colTrig = [];
    _enterTrig = [];
    _moveTrig = [];
    _alphaTrig = [];
    _toggleTrig = [];
    _rotTrig = [];
    _followTrig = [];
    _shakeTrig = [];
    _spawnTrig = [];
    _chTrig = [];
    _chPulseTrig = [];
    _playerVisTrig = [];
    _camZoomTrig = [];
    _camStaticTrig = [];
    _camOffsetTrig = [];
    _tpTrig = [];
    _gradTrig = [];
    _scaleTrig = [];
    _shaderTrig = [];
    _trigSplit = null;
    _resetMoveState();
    var src = window.LEVEL_DECO;
    var L = (idx === _loadedIdx && _loadedDeco) ? _loadedDeco : ((src && src.levels && src.levels[idx]) ? src.levels[idx] : null);
    if (!L) {
      var m = getLevelMeta(idx);
      _col0 = [_hexRGB(m.bgColor || '#287dff'), _hexRGB(m.gndColor || '#0066ff')];
      return;
    }
    _deco = L;
    _col0 = [_hexRGB(L.bg), _hexRGB(L.gnd)];
    var cs = L.colors || [];
    for (var i = 0; i < cs.length; i++) {
      _colTrig.push({ x: cs[i][0], t: cs[i][1], rgb: _hexRGB(cs[i][2]), d: cs[i][3] || 0 });
    }
    _enterTrig = L.enters || [];
    _moveTrig = L.moves || [];
    _alphaTrig = L.alphas || [];
    _toggleTrig = L.toggles || [];
    _rotTrig = L.rotates || [];
    _followTrig = L.follows || [];
    _shakeTrig = L.shakes || [];
    _spawnTrig = L.spawns || [];
    _chTrig = L.chTrigs || [];
    _chPulseTrig = L.chPulses || [];
    _playerVisTrig = L.playerVis || [];
    _camZoomTrig = L.camZooms || [];
    _camStaticTrig = L.camStatics || [];
    _camOffsetTrig = L.camOffsets || [];
    _tpTrig = L.tpTrigs || [];
    _gradTrig = L.gradients || [];
    _scaleTrig = L.scales || [];
    _shaderTrig = L.shaders || [];
    _buildTrigIndex();
    _resetMoveState();
    if (L.gMap && L.gMap.length && !L._dyn) {
      var dyn = {};
      for (var gi = 0; gi < L.gMap.length; gi++) {
        var ge = L.gMap[gi];
        dyn[ge[0] + '_' + ge[1]] = ge.slice(2);
      }
      L._dyn = dyn;
    }
    if (window.Assets) {
      if (Assets.ensureLevelSheets) Assets.ensureLevelSheets(idx);
      if (Assets.loadImageLazy) {
        if (L.bgTex && L.bgTex !== 'game_bg_01_001.png') Assets.loadImageLazy(L.bgTex);
        if (L.gndTex && L.gndTex !== 'groundSquare_01_001.png') Assets.loadImageLazy(L.gndTex);
      }
    }
  }

  function getEnterEffectAt(px) {
    var mode = 0;
    for (var i = 0; i < _enterTrig.length; i++) {
      if (_enterTrig[i][0] > px) break;
      mode = _enterTrig[i][1];
    }
    return mode;
  }

  function getDeco() {
    return _deco;
  }

  var _cur0Tmp = [0, 0, 0];
  var _cur1Tmp = [0, 0, 0];
  var _lastColPx = -999999;

  /* Mau BG / Ground tai vi tri player (worldX) - fade theo thoi gian trigger * toc do */
  function getColorsAt(px) {
    var rpx = Math.round(px);
    if (rpx === _lastColPx) return _colOut;
    _lastColPx = rpx;
    var cur0 = _cur0Tmp;
    var cur1 = _cur1Tmp;
    cur0[0] = _col0[0][0]; cur0[1] = _col0[0][1]; cur0[2] = _col0[0][2];
    cur1[0] = _col0[1][0]; cur1[1] = _col0[1][1]; cur1[2] = _col0[1][2];
    var speed = GC.SCROLL_SPEED_DEFAULT || 249;
    for (var i = 0; i < _colTrig.length; i++) {
      var c = _colTrig[i];
      if (c.x > px) break;
      var cur = (c.t === 0) ? cur0 : cur1;
      var dist = c.d * speed;
      var t = dist > 0 ? Math.min(1, (px - c.x) / dist) : 1;
      cur[0] = cur[0] + (c.rgb[0] - cur[0]) * t;
      cur[1] = cur[1] + (c.rgb[1] - cur[1]) * t;
      cur[2] = cur[2] + (c.rgb[2] - cur[2]) * t;
    }
    var br = Math.round(cur0[0]), bg = Math.round(cur0[1]), bb = Math.round(cur0[2]);
    var gr = Math.round(cur1[0]), gg = Math.round(cur1[1]), gb = Math.round(cur1[2]);
    _colOut.bgRGB[0] = br; _colOut.bgRGB[1] = bg; _colOut.bgRGB[2] = bb;
    _colOut.gndRGB[0] = gr; _colOut.gndRGB[1] = gg; _colOut.gndRGB[2] = gb;
    var bgK = (br << 16) | (bg << 8) | bb;
    var gndK = (gr << 16) | (gg << 8) | gb;
    if (bgK !== _colOut._bgK) {
      _colOut._bgK = bgK;
      _colOut.bg = 'rgb(' + br + ',' + bg + ',' + bb + ')';
    }
    if (gndK !== _colOut._gndK) {
      _colOut._gndK = gndK;
      _colOut.gnd = 'rgb(' + gr + ',' + gg + ',' + gb + ')';
    }
    return _colOut;
  }

  function loadOfficialLevel(idx) {
    if (idx !== undefined && idx !== null) {
      _curIdx = idx;
    }
    if (_curIdx === -1 && _onlineMeta) {
      loadOnlineLevel(_onlineMeta);
      return;
    }
    _onlineMeta = null;
    var meta = getLevelMeta(_curIdx);
    _prepareDeco(_curIdx);
    _checkpoints = [];
    _obstacles = [];
    _movingObstacles = [];
    _lastColPx = -999999;
    var rawObjs = (_curIdx === _loadedIdx && _loadedObjects) ? _loadedObjects : (meta && meta.objects ? meta.objects : null);
    if (rawObjs && rawObjs.length) {
      for (var i = 0; i < rawObjs.length; i++) {
        var a = rawObjs[i];
        if (a && a.length >= 5) {
          var obItem = {
            type: a[0],
            x: a[1],
            y: a[2],
            baseX: a[1],
            baseY: a[2],
            w: a[3],
            h: a[4],
            extra: a[5] || 0,
            toMode: a[5] || 0,
            gids: a[6] || null,
            triggered: false,
            collected: false
          };
          _obstacles.push(obItem);
          if (obItem.gids) _movingObstacles.push(obItem);
        } else if (a && typeof a === 'object') {
          _obstacles.push({
            type: a.type !== undefined ? a.type : GC.OBJ_BLOCK,
            x: a.x || 0,
            y: a.y || 0,
            w: a.w || 24,
            h: a.h || 24,
            extra: a.extra || 0,
            toMode: a.toMode || 0,
            triggered: false,
            collected: false
          });
        }
      }
    } else {
      loadDemo();
    }
  }

  function loadLevelAsync(idx, cb) {
    var meta = getLevelMeta(idx);
    if ((idx === _loadedIdx && _loadedObjects) || (meta && meta.objects && meta.objects.length)) {
      loadOfficialLevel(idx);
      if (cb) cb();
      return;
    }
    /* Giai phong level cu khoi RAM truoc khi tai level moi */
    _loadedIdx = -1;
    _loadedObjects = null;
    _loadedDeco = null;
    _deco = null;
    _obstacles = [];
    _colTrig = [];

    var done = false;
    window.__GD_LOAD_LEVEL = function (li, payload) {
      if (done) return;
      done = true;
      _loadedIdx = li;
      _loadedObjects = (payload && payload.objects) ? payload.objects : [];
      _loadedDeco = (payload && payload.deco) ? payload.deco : null;
      loadOfficialLevel(li);
      if (cb) cb();
    };
    try {
      var sc = document.createElement('script');
      sc.src = 'assets/levels/lvl_' + (idx + 1) + '.js';
      sc.onload = function () {
        try { if (sc.parentNode) sc.parentNode.removeChild(sc); } catch (e) {}
        if (!done) { done = true; loadOfficialLevel(idx); if (cb) cb(); }
      };
      sc.onerror = function () {
        try { if (sc.parentNode) sc.parentNode.removeChild(sc); } catch (e) {}
        if (!done) { done = true; loadOfficialLevel(idx); if (cb) cb(); }
      };
      (document.head || document.body || document.documentElement).appendChild(sc);
    } catch (e) {
      if (!done) { done = true; loadOfficialLevel(idx); if (cb) cb(); }
    }
  }

  function loadOnlineLevel(parsed) {
    _curIdx = -1;
    _onlineMeta = parsed || null;
    _deco = null;
    _colTrig = [];
    _enterTrig = [];
    _moveTrig = [];
    _alphaTrig = [];
    _toggleTrig = [];
    _rotTrig = [];
    _followTrig = [];
    _shakeTrig = [];
    _spawnTrig = [];
    _chTrig = [];
    _chPulseTrig = [];
    _playerVisTrig = [];
    _camZoomTrig = [];
    _camStaticTrig = [];
    _camOffsetTrig = [];
    _tpTrig = [];
    _gradTrig = [];
    _scaleTrig = [];
    _shaderTrig = [];
    _trigSplit = null;
    _resetMoveState();
    _lastColPx = -999999;

    if (parsed && parsed.deco) {
      var L = parsed.deco;
      _deco = L;
      _col0 = [_hexRGB(L.bg || (parsed.bgColor || '#0032ff')), _hexRGB(L.gnd || (parsed.gndColor || '#001996'))];
      var cs = L.colors || [];
      for (var ci = 0; ci < cs.length; ci++) {
        _colTrig.push({ x: cs[ci][0], t: cs[ci][1], rgb: _hexRGB(cs[ci][2]), d: cs[ci][3] || 0 });
      }
      _enterTrig = L.enters || [];
      _moveTrig = L.moves || [];
      _alphaTrig = L.alphas || [];
      _toggleTrig = L.toggles || [];
      _rotTrig = L.rotates || [];
      _followTrig = L.follows || [];
      _shakeTrig = L.shakes || [];
      _spawnTrig = L.spawns || [];
      _chTrig = L.chTrigs || [];
      _chPulseTrig = L.chPulses || [];
      _playerVisTrig = L.playerVis || [];
      _camZoomTrig = L.camZooms || [];
      _camStaticTrig = L.camStatics || [];
      _camOffsetTrig = L.camOffsets || [];
      _tpTrig = L.tpTrigs || [];
      _gradTrig = L.gradients || [];
      _scaleTrig = L.scales || [];
      _shaderTrig = L.shaders || [];
      _buildTrigIndex();
      _resetMoveState();
      if (L.gMap && L.gMap.length && !L._dyn) {
        var dyn = {};
        for (var gi = 0; gi < L.gMap.length; gi++) {
          var ge = L.gMap[gi];
          dyn[ge[0] + '_' + ge[1]] = ge.slice(2);
        }
        L._dyn = dyn;
      }
      if (window.Assets) {
        if (Assets.ensureLevelSheets) Assets.ensureLevelSheets(18);
        if (Assets.loadImageLazy) {
          if (L.bgTex && L.bgTex !== 'game_bg_01_001.png') Assets.loadImageLazy(L.bgTex);
          if (L.gndTex && L.gndTex !== 'groundSquare_01_001.png') Assets.loadImageLazy(L.gndTex);
        }
      }
    } else {
      _col0 = [_hexRGB((parsed && parsed.bgColor) || '#0032ff'), _hexRGB((parsed && parsed.gndColor) || '#001996')];
      if (window.Assets && Assets.ensureLevelSheets) Assets.ensureLevelSheets(0);
    }

    _checkpoints = [];
    _obstacles = [];
    _movingObstacles = [];
    var mvGidsMap = (_deco && (_deco.movedGids || _deco.lockGids)) ? _deco.movedGids : null;
    var lkGidsMap = (_deco && _deco.lockGids) ? _deco.lockGids : null;
    if (parsed && parsed.objects && parsed.objects.length) {
      for (var i = 0; i < parsed.objects.length; i++) {
        var a = parsed.objects[i];
        var obItem = {
          type: a[0],
          x: a[1],
          y: a[2],
          baseX: a[1],
          baseY: a[2],
          w: a[3],
          h: a[4],
          extra: a[5] || 0,
          toMode: a[5] || 0,
          gids: a[6] || null,
          triggered: false,
          collected: false
        };
        _obstacles.push(obItem);
        if (obItem.gids) {
          var canMove = !(mvGidsMap || lkGidsMap);
          if (!canMove) {
            for (var mgi = 0; mgi < obItem.gids.length; mgi++) {
              var mg = obItem.gids[mgi];
              if ((mvGidsMap && mvGidsMap[mg]) || (lkGidsMap && lkGidsMap[mg])) { canMove = true; break; }
            }
          }
          if (canMove) {
            obItem._isMoving = true;
            _movingObstacles.push(obItem);
          }
        }
      }
      _obstacles.sort(function (a, b) { return a.x - b.x; });
    } else if (!parsed || !parsed.objects) {
      _obstacles = [
        { type: GC.OBJ_SPIKE, x: 408, y: GC.GROUND_Y - 24, baseX: 408, baseY: GC.GROUND_Y - 24, w: 24, h: 24, extra: 0 },
        { type: GC.OBJ_SPIKE, x: 768, y: GC.GROUND_Y - 24, baseX: 768, baseY: GC.GROUND_Y - 24, w: 24, h: 24, extra: 0 }
      ];
    }
  }

  function loadLevel(data) {
    _obstacles = [];
    if (!data || !data.objects) return;

    for (var i = 0; i < data.objects.length; i++) {
      var s = data.objects[i];
      _obstacles.push({
        type:   s.type !== undefined ? s.type : GC.OBJ_BLOCK,
        x:      s.x !== undefined ? s.x : 0,
        y:      s.y !== undefined ? s.y : 0,
        w:      s.w !== undefined ? s.w : 24,
        h:      s.h !== undefined ? s.h : 24,
        extra:  s.extra || 0,
        toMode: s.toMode || GC.MODE_CUBE,
        t:      s.t !== undefined ? s.t : 0
      });
    }
    _obstacles.sort(function (a, b) { return a.x - b.x; });
  }

  function loadDemo() {
    var hasCur = (_curIdx === _loadedIdx && _loadedObjects && _loadedObjects.length) ||
                 (window.OFFICIAL_LEVELS && OFFICIAL_LEVELS[_curIdx] && OFFICIAL_LEVELS[_curIdx].objects && OFFICIAL_LEVELS[_curIdx].objects.length);
    if (hasCur) {
      loadOfficialLevel(_curIdx);
      return;
    }
    var cam = 0;
    _obstacles = [
      { type: GC.OBJ_SPIKE, x: cam + 408, y: GC.GROUND_Y - 24, w: 24, h: 24, extra: 0 },
      { type: GC.OBJ_SPIKE, x: cam + 768, y: GC.GROUND_Y - 12, w: 24, h: 12, extra: 0 },
      { type: GC.OBJ_SPIKE, x: cam + 792, y: GC.GROUND_Y - 24, w: 24, h: 24, extra: 0 },
      { type: GC.OBJ_SPIKE, x: cam + 1152, y: GC.GROUND_Y - 24, w: 24, h: 24, extra: 0 },
      { type: GC.OBJ_SPIKE, x: cam + 1176, y: GC.GROUND_Y - 24, w: 24, h: 24, extra: 0 },
      { type: GC.OBJ_BLOCK, x: cam + 1200, y: GC.GROUND_Y - 24, w: 24, h: 24, extra: 0 }
    ];
  }

  function resetTriggerStates() {
    for (var i = 0; i < _obstacles.length; i++) {
      _obstacles[i].triggered = false;
      _obstacles[i]._cpPassed = false;
      _obstacles[i].collected = false;
    }
    _resetMoveState();
  }

  function resetLevel() {
    _obstacles = [];
  }

  function getActiveObstacles() {
    return _obstacles;
  }

  /* Tim nhanh chi so obstacle dau tien co baseX >= minX - 160 bang Binary Search O(log N) */
  function findFirstObstacleIdx(minX) {
    var n = _obstacles.length;
    if (n <= 16) return 0;
    var target = minX - 160;
    var lo = 0, hi = n - 1;
    while (lo < hi) {
      var mid = (lo + hi) >> 1;
      var ox = _obstacles[mid].baseX !== undefined ? _obstacles[mid].baseX : _obstacles[mid].x;
      if (ox < target) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  return {
    loadLevel: loadLevel,
    loadOfficialLevel: loadOfficialLevel,
    loadLevelAsync: loadLevelAsync,
    loadOnlineLevel: loadOnlineLevel,
    loadDemo: loadDemo,
    resetLevel: resetLevel,
    resetTriggerStates: resetTriggerStates,
    getActiveObstacles: getActiveObstacles,
    getMovingObstacles: function () { return _movingObstacles; },
    findFirstObstacleIdx: findFirstObstacleIdx,
    flushProgress: _flushProgress,
    getLevelCount: getLevelCount,
    getLevelMeta: getLevelMeta,
    getCurrentLevel: getCurrentLevel,
    getCurrentIndex: getCurrentIndex,
    getNormalPercent: getNormalPercent,
    getPracticePercent: getPracticePercent,
    getLevelCoins: getLevelCoins,
    isCoinCollectedBefore: isCoinCollectedBefore,
    recordAttempt: recordAttempt,
    recordJump: recordJump,
    getLevelAttempts: getLevelAttempts,
    getLevelJumps: getLevelJumps,
    getTotalOrbs: getTotalOrbs,
    spendOrbs: spendOrbs,
    beginRun: beginRun,
    checkNewBestOnDeath: checkNewBestOnDeath,
    getNewBestState: getNewBestState,
    recordWin: recordWin,
    updateProgress: updateProgress,
    isPracticeMode: isPracticeMode,
    setPracticeMode: setPracticeMode,
    clearCheckpoints: clearCheckpoints,
    addCheckpoint: addCheckpoint,
    markCheckpoint: markCheckpoint,
    removeLastCheckpoint: removeLastCheckpoint,
    getCheckpoints: getCheckpoints,
    getLastCheckpoint: getLastCheckpoint,
    respawnAtCheckpoint: respawnAtCheckpoint,
    getDeco: getDeco,
    getColorsAt: getColorsAt,
    getEnterEffectAt: getEnterEffectAt,
    updateMoves: updateMoves,
    getDecoGroupOffset: getDecoGroupOffset,
    applyDecoGroupOrbit: applyDecoGroupOrbit,
    getDecoGroupAlpha: getDecoGroupAlpha,
    getDecoGroupRot: getDecoGroupRot,
    applyDecoGroupScale: applyDecoGroupScale,
    getActiveGradients: getActiveGradients,
    isObstacleDisabled: isObstacleDisabled,
    getScreenShake: getScreenShake,
    getLiveColor: getLiveColor,
    getLineColor: getLineColor,
    isPlayerHidden: isPlayerHidden,
    getCameraState: getCameraState,
    getShaderState: getShaderState,
    getGroupCenterPos: getGroupCenterPos,
    getGroupOffsetById: function (gid) { return _groupOffsets[gid] || null; },
    getGroupAlphaById: function (gid) {
      if (_groupDisabled[gid]) return 0;
      return _groupAlphas[gid] !== undefined ? _groupAlphas[gid] : 1;
    },
    reloadProgress: function () { _loaded = false; _ensureLoaded(); }
  };
})();
