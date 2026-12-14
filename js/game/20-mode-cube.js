/* Player -- central player-state manager (ES5) */
window.Player = (function () {
  var _state = {
    x: 0,
    y: GC.GROUND_Y - GC.PLAYER_SIZE,
    vy: 0,
    angle: 0,
    gravDir: 1,
    mode: GC.MODE_CUBE,
    onGroundX: true,
    alive: true,
    deadTicks: 0,
    percentage: 0,
    attempt: 1,
    w: GC.PLAYER_SIZE,
    h: GC.PLAYER_SIZE,
    finished: false,
    winTicks: 0,
    runTimeTicks: 0,
    runJumps: 0,
    coinsCollected: 0,
    roomGnd: GC.GROUND_Y,
    roomCeil: GC.GROUND_Y - 240,
    /* GD jump buffer: .c updateJump dem 0x8f4 < 2 (PlayerObject::updateJump) */
    jumpBuffer: 0,
    orbReady: false,
    introDelay: 0,
    respawnRingTicks: 0,
    pendingMusic: null,
    flipped: false,
    flipScale: 1
  };

  /* GD LevelSettingsObject kA4 start speed enum: 0=1x, 1=0.5x, 2=2x, 3=3x, 4=4x */
  var KA4_SPEED = [250, 201, 310, 375, 461];

  function reset(resetAttemptCount) {
    _state.x = resetAttemptCount ? -(GC.PLAYER_SIZE + 8) : 0;
    _state.y = GC.GROUND_Y - GC.PLAYER_SIZE;
    _state.vy = 0;
    _state.angle = 0;
    _state.gravDir = 1;
    _state.mode = GC.MODE_CUBE;
    _state.onGroundX = true;
    _state.touchBottom = false;
    _state.touchTop = false;
    _state.holdActive = false;
    _state.alive = true;
    _state.deadTicks = 0;
    _state.percentage = 0;
    if (resetAttemptCount) {
      _state.attempt = 1;
      _state.introDelay = 60; /* 1 giay dung yen o giua truoc khi nhan vat di ra & nhac chay */
      _state.respawnRingTicks = 0;
    } else {
      _state.attempt++;
      _state.introDelay = 0;
      _state.respawnRingTicks = 60; /* 1 giay vong tron xanh thu vao tam khi hoi sinh */
    }
    _state.pendingMusic = null;
    _state.w = GC.PLAYER_SIZE;
    _state.h = GC.PLAYER_SIZE;
    _state.mini = false;
    _state.dual = false;
    _state.finished = false;
    _state.winTicks = 0;
    _state.runTimeTicks = 0;
    _state._audioSyncOff = undefined;
    _state.roomGnd = GC.GROUND_Y;
    _state.roomCeil = GC.GROUND_Y - 240;
    if (resetAttemptCount) {
      _state.runJumps = 0;
    }
    _state.coinsCollected = 0;
    _state.jumpBuffer = 0;
    _state.orbReady = false;
    _state.flipped = false;
    _state.flipScale = 1;
    _state._spawnHold = false;
    _state._upTakeoffY = undefined;
    _state._lastGroundY = undefined;
    _state._inStaticView = false;
    _state._lastStaticGid = 0;

    if (window.Camera) Camera.reset();

    /* Ap dung cau hinh khoi dau rieng cua tung map (GJBaseGameLayer::setupLevelStart & resetPlayer):
       kA2=startMode, kA3=startMini, kA4=startSpeed, kA8=startDual, kA11=startGravity, kA36=spawnGroup */
    var curLvl = (window.LevelManager && LevelManager.getCurrentLevel) ? LevelManager.getCurrentLevel() : null;
    if (curLvl) {
      _state.mini = !!curLvl.startMini;
      _state.gravDir = (curLvl.startGravity === -1) ? -1 : 1;
      _state.dual = !!curLvl.startDual;
      var sMode = (curLvl.startMode >= 0 && curLvl.startMode <= 6) ? curLvl.startMode : GC.MODE_CUBE;
      if (sMode !== GC.MODE_CUBE || _state.mini) {
        setMode(sMode);
      }
      var isCeilStart = (sMode === GC.MODE_SHIP || sMode === GC.MODE_BALL ||
        sMode === GC.MODE_UFO || sMode === GC.MODE_WAVE || sMode === GC.MODE_SPIDER);
      if (isCeilStart) {
        var rH = (sMode === GC.MODE_BALL) ? 192 : ((sMode === GC.MODE_SPIDER) ? 216 : 240);
        _state.roomGnd = GC.GROUND_Y;
        _state.roomCeil = GC.GROUND_Y - rH;
      }
      if (curLvl.startY !== undefined && curLvl.startY !== null) {
        _state.y = Math.round(curLvl.startY - (_state.h || GC.PLAYER_SIZE) * 0.5);
        _state.onGroundX = false;
        _state._spawnHold = true;
        if (isCeilStart) {
          var rHS = (sMode === GC.MODE_BALL) ? 192 : ((sMode === GC.MODE_SPIDER) ? 216 : 240);
          _state.roomGnd = curLvl.startY + rHS * 0.5;
          _state.roomCeil = curLvl.startY - rHS * 0.5;
        }
        if (window.Camera && Camera.setPos) {
          Camera.setPos(0, Math.min(-28, _state.y - 108));
        }
      } else {
        _state.y = GC.GROUND_Y - (_state.h || GC.PLAYER_SIZE);
      }
      if (curLvl.startSpeed && window.Camera && Camera.setSpeed) {
        Camera.setSpeed(KA4_SPEED[curLvl.startSpeed] || GC.SCROLL_SPEED_DEFAULT);
      }
    }

    if (window.Renderer && Renderer.clearEffects) Renderer.clearEffects();
    if (window.LevelManager && LevelManager.beginRun) LevelManager.beginRun();
  }

  function kill() {
    if (!_state.alive) return;
    _state.alive = false;
    _state.deadTicks = 0;
    var isPrac = (window.LevelManager && LevelManager.isPracticeMode && LevelManager.isPracticeMode());
    if (!isPrac && window.AudioManager) {
      if (AudioManager.stopMusic) AudioManager.stopMusic();
      else if (AudioManager.pauseMusic) AudioManager.pauseMusic();
    }
    if (window.LevelManager) {
      if (LevelManager.checkNewBestOnDeath) {
        LevelManager.checkNewBestOnDeath(_state.percentage);
      }
      if (LevelManager.flushProgress) {
        LevelManager.flushProgress();
      }
    }
  }
  function win() {
    if (_state.finished) return;
    _state.alive = false;
    _state.finished = true;
    _state.winTicks = 0;
  }

  function jump() {
    if (!_state.alive || _state.introDelay > 0) return;
    _state.orbReady = true;
    var ctrl = (MODE_REGISTRY && MODE_REGISTRY[_state.mode]) ? MODE_REGISTRY[_state.mode] : null;
    if (ctrl && ctrl.jump) {
      if (ctrl.needsGround && !_state.onGroundX) {
        /* Nhan som khi dang bay: nho 6 ticks (~0.1s), dap khi cham dat */
        _state.jumpBuffer = 6;
      } else {
        _state.jumpBuffer = 0;
        ctrl.jump(_state);
        _state.runJumps = (_state.runJumps || 0) + 1;
        if (window.LevelManager && LevelManager.recordJump) LevelManager.recordJump();
      }
    }
  }

  /* Physics goi cuoi moi tick: dap buffer neu vua cham dat */
  function consumeBuffer() {
    if (!_state.alive || !_state.jumpBuffer) return;
    var ctrl = (MODE_REGISTRY && MODE_REGISTRY[_state.mode]) ? MODE_REGISTRY[_state.mode] : null;
    if (ctrl && ctrl.jump && ctrl.needsGround && _state.onGroundX) {
      _state.jumpBuffer = 0;
      ctrl.jump(_state);
      _state.runJumps = (_state.runJumps || 0) + 1;
      if (window.LevelManager && LevelManager.recordJump) LevelManager.recordJump();
    }
  }

  function hold(val) {
    if (!_state.alive) return;
    if (!val) _state.orbReady = false;
    var ctrl = (MODE_REGISTRY && MODE_REGISTRY[_state.mode]) ? MODE_REGISTRY[_state.mode] : null;
    if (ctrl && ctrl.hold) { ctrl.hold(val, _state); }
  }

  function release() {
    if (!_state.alive) return;
    var ctrl = (MODE_REGISTRY && MODE_REGISTRY[_state.mode]) ? MODE_REGISTRY[_state.mode] : null;
    if (ctrl && ctrl.release) { ctrl.release(_state); }
  }

  function getState() { return _state; }
  function isAlive() { return _state.alive; }
  function getAttempt() { return _state.attempt; }
  function getPercent() { return _state.percentage; }

  var _hitOut = { x: 0, y: 0, w: GC.PLAYER_SIZE, h: GC.PLAYER_SIZE };
  function getHitbox() {
    _hitOut.x = _state.x;
    _hitOut.y = _state.y;
    _hitOut.w = _state.w || GC.PLAYER_SIZE;
    _hitOut.h = _state.h || GC.PLAYER_SIZE;
    return _hitOut;
  }

  function setMode(idx) {
    var oldH = _state.h || GC.PLAYER_SIZE;
    var ctrl = (MODE_REGISTRY && MODE_REGISTRY[_state.mode]) ? MODE_REGISTRY[_state.mode] : null;
    if (ctrl && ctrl.exit) { ctrl.exit(_state); }
    _state.mode = idx;
    var newCtrl = (MODE_REGISTRY && MODE_REGISTRY[idx]) ? MODE_REGISTRY[idx] : null;
    if (newCtrl && newCtrl.enter) { newCtrl.enter(_state); }
    /* Giu nguyen ti le 0.6x (PlayerObject::togglePlayerScale) khi doi mode trong luc dang Mini */
    if (_state.mini) {
      _state.w = Math.max(8, Math.round((_state.w || GC.PLAYER_SIZE) * 0.6));
      _state.h = Math.max(8, Math.round((_state.h || GC.PLAYER_SIZE) * 0.6));
    }
    var newH = _state.h || GC.PLAYER_SIZE;
    if (newH !== oldH) {
      _state.y += Math.round((oldH - newH) / 2);
    }
  }

  return {
    reset: reset,
    kill: kill,
    win: win,
    jump: jump,
    hold: hold,
    release: release,
    consumeBuffer: consumeBuffer,
    getState: getState,
    isAlive: isAlive,
    getAttempt: getAttempt,
    getPercent: getPercent,
    getHitbox: getHitbox,
    setMode: setMode
  };
})();

/* MODE_REGISTRY global */
window.MODE_REGISTRY = {};
