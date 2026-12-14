/* Game Loop - Fixed timestep + variable rendering */
window.GameLoop = (function () {
  var running = false;
  var lastTime = 0;
  var accumulator = 0;
  var lagFrames = 0;
  var fpsFrameCount = 0;
  var fpsLastTime = 0;
  var currentFPS = 30;
  var _lastPaintT = 0; /* 30fps paint gate cho KaiOS / man nho (giong pfa-src_2.5) */
  var _lastScene = '';
  var _uiDirty = true;
  if (typeof window !== 'undefined' && window.addEventListener) {
    var _markUiDirty = function () { _uiDirty = true; };
    window.addEventListener('keydown', _markUiDirty, true);
    window.addEventListener('keyup', _markUiDirty, true);
    window.addEventListener('mousedown', _markUiDirty, true);
    window.addEventListener('touchstart', _markUiDirty, true);
  }

  var _framePacket = {
    dt: 0,
    alpha: 0,
    physicsTicks: 0,
    lag: false
  };

  function tick(timestamp) {
    if (!running) { return; }

    requestAnimationFrame(tick);

    var frameDelta = timestamp - lastTime;
    lastTime = timestamp;

    if (!(frameDelta >= 0)) frameDelta = GC.FIXED_DT;
    if (frameDelta > GC.MAX_FRAME_TIME) {
      frameDelta = GC.MAX_FRAME_TIME;
    }

    accumulator += frameDelta;

    /* Lag detection for adaptive quality */
    if (frameDelta > GC.FIXED_DT * 2) {
      lagFrames += 3;
    } else if (frameDelta < GC.FIXED_DT * 1.3) {
      lagFrames = Math.max(0, lagFrames - 1);
    }
    var isLagging = lagFrames > 6;

    _framePacket.dt = frameDelta;
    _framePacket.lag = isLagging;

    /* Process input ONCE per frame (before physics) */
    if (window.Input && Input.process) { Input.process(); }

    if (window.GameManager && GameManager.updateTransition) {
      GameManager.updateTransition();
    }
    var isTrans = (window.GameManager && GameManager.isTransitioning && GameManager.isTransitioning());

    var scene = (window.GameManager && GameManager.getCurrentScene)
      ? GameManager.getCurrentScene() : GC.SCENE_LEVEL;

    /* Loading, Menu hoac Level Select scene: khong chay physics */
    if (isTrans && scene !== GC.SCENE_LEVEL) {
      /* Tam khoa input menu trong luc dang chuyen canh fade */
    } else if (scene === GC.SCENE_LOADING) {
      if (window.GameManager && GameManager.updateLoading) { GameManager.updateLoading(); }
    } else if (scene === GC.SCENE_MENU) {
      if (window.MenuHome && MenuHome.update) { MenuHome.update(); }
    } else if (scene === GC.SCENE_SELECT) {
      if (window.MenuSelect && MenuSelect.update) { MenuSelect.update(); }
    } else if (scene === GC.SCENE_TOWER) {
      if (window.MenuTower && MenuTower.update) { MenuTower.update(); }
    } else if (scene === GC.SCENE_TOWER_INNER) {
      if (window.MenuTowerInner && MenuTowerInner.update) { MenuTowerInner.update(); }
    } else if (scene === GC.SCENE_PLATFORMER) {
      if (window.PlatformerGame && PlatformerGame.update) { PlatformerGame.update(); }
    } else if (scene === GC.SCENE_GARAGE) {
      if (window.MenuGarage && MenuGarage.update) { MenuGarage.update(); }
    } else if (scene === GC.SCENE_SHOP) {
      if (window.MenuShop && MenuShop.update) { MenuShop.update(); }
    } else if (scene === GC.SCENE_CREATOR) {
      if (window.MenuCreator && MenuCreator.update) { MenuCreator.update(); }
    } else if (scene === GC.SCENE_MY_LEVELS) {
      if (window.MenuMyLevels && MenuMyLevels.update) { MenuMyLevels.update(); }
    } else if (scene === GC.SCENE_EDIT_LEVEL) {
      if (window.MenuEditLevel && MenuEditLevel.update) { MenuEditLevel.update(); }
    } else if (scene === GC.SCENE_EDITOR) {
      if (window.MenuEditor && MenuEditor.update) { MenuEditor.update(); }
    } else if (scene === GC.SCENE_SEARCH) {
      if (window.MenuSearch && MenuSearch.update) { MenuSearch.update(); }
    } else if (scene === GC.SCENE_BROWSER) {
      if (window.MenuBrowser && MenuBrowser.update) { MenuBrowser.update(); }
    } else if (scene === GC.SCENE_LEVEL_INFO) {
      if (window.MenuLevelInfo && MenuLevelInfo.update) { MenuLevelInfo.update(); }
    } else if (scene === GC.SCENE_PAUSE) {
      if (window.MenuPause && MenuPause.update) { MenuPause.update(); }
    } else {
      var pSt = (window.Player && Player.getState) ? Player.getState() : null;
      if (pSt && pSt.finished) {
        if (window.MenuComplete && MenuComplete.update) MenuComplete.update();
      } else if (Input.isPressed(Input.KEY_BACK)) {
        if (window.AudioManager && AudioManager.pauseMusic) AudioManager.pauseMusic();
        if (window.MenuPause && MenuPause.open) MenuPause.open();
        GameManager.switchTo(GC.SCENE_PAUSE);
      } else if (window.Player && !Player.isAlive() && Input.isJumpPressed()) {
        /* Chet: Enter de choi lai ngay (tu checkpoint neu dang Practice Mode) */
        var didCp = (window.LevelManager && LevelManager.isPracticeMode && LevelManager.isPracticeMode()
          && LevelManager.respawnAtCheckpoint && LevelManager.respawnAtCheckpoint());
        if (!didCp) {
          Player.reset(false);
          if (window.LevelManager && LevelManager.resetTriggerStates) {
            LevelManager.resetTriggerStates();
          }
        }
        if (window.LevelManager && LevelManager.recordAttempt) {
          LevelManager.recordAttempt();
        }
        if (window.AudioManager && window.LevelManager && LevelManager.getCurrentLevel) {
          var isPrac = LevelManager.isPracticeMode && LevelManager.isPracticeMode();
          var m = LevelManager.getCurrentLevel();
          var trackName = (m && m.music) ? m.music : 'StereoMadness.mp3';
          var songOff = (m && m.songOffset) || 0;
          if (isPrac) {
            var useSync = (window.MenuPause && MenuPause.getOption && MenuPause.getOption('practiceMusicSync'));
            if (useSync) AudioManager.playMusic(trackName, !didCp, songOff);
            else AudioManager.playMusic('practice', false);
          } else {
            AudioManager.playMusic(trackName, true, songOff);
          }
        }
      } else if (window.Player && window.Input) {
        if (window.LevelManager && LevelManager.isPracticeMode && LevelManager.isPracticeMode()) {
          if (Input.isPressed(52) || Input.isPressed(100) || Input.isPressed(90)) { /* 4 or Z: dat checkpoint */
            if (LevelManager.markCheckpoint) LevelManager.markCheckpoint();
          } else if (Input.isPressed(54) || Input.isPressed(102) || Input.isPressed(88)) { /* 6 or X: bo checkpoint */
            if (LevelManager.removeLastCheckpoint) LevelManager.removeLastCheckpoint();
          }
        }
        if (Input.isJumpPressed()) {
          Player.jump();
        }
        if (Input.isJumpDown()) {
          Player.hold(true);
        } else {
          Player.hold(false);
        }
      }
    }

    /* Fixed-step physics loop */
    var ticks = 0;
    if (scene !== GC.SCENE_LEVEL) {
      accumulator = 0;
    } else {
      /* Dong bo toc do physics voi dong ho nhac (AudioManager.getTime) de khi lag khong bi cham/lech nhac */
      var pAliveSt = (window.Player && Player.isAlive && Player.isAlive() && Player.getState) ? Player.getState() : null;
      if (pAliveSt && window.AudioManager && AudioManager.isPlaying && AudioManager.isPlaying() && AudioManager.getTime) {
        var isPracMode = (window.LevelManager && LevelManager.isPracticeMode && LevelManager.isPracticeMode());
        var hasCp = (isPracMode && LevelManager.getCheckpoints && LevelManager.getCheckpoints().length > 0);
        var syncPrac = (isPracMode && window.MenuPause && MenuPause.getOption && MenuPause.getOption('practiceMusicSync') && !hasCp);
        if (!isPracMode || syncPrac) {
          var mTime = AudioManager.getTime();
          var pTime = ((pAliveSt.runTimeTicks || 0) * GC.FIXED_DT + accumulator) / 1000;
          if (mTime > 0.02 && mTime < 600) {
            if (pAliveSt._audioSyncOff === undefined && (pAliveSt.runTimeTicks || 0) < 40) {
              pAliveSt._audioSyncOff = mTime - pTime;
            }
            var targetTime = mTime - (pAliveSt._audioSyncOff || 0);
            var driftSec = targetTime - pTime;
            /* Chi bu khi thuc su bi hut nhac > 120ms do lag spike (tranh cong trung voi frameDelta gay giat) */
            if (driftSec > 0.12 && driftSec < 1.5) {
              accumulator += Math.min(34, (driftSec - 0.08) * 1000 * 0.5);
              pAliveSt._audioSyncOff += (driftSec - 0.08) * 0.5;
            } else if (driftSec >= 1.5 || driftSec < -0.25) {
              pAliveSt._audioSyncOff = mTime - pTime;
            }
          }
        }
      }

      while (accumulator >= GC.FIXED_DT && ticks < GC.MAX_TICKS_PER_FRAME) {
        if (window.Physics && Physics.tick) { Physics.tick(GC.FIXED_DT); }
        if (window.Camera && Camera.update && (!window.Player || Player.isAlive())) {
          Camera.update(GC.FIXED_DT);
        }
        accumulator -= GC.FIXED_DT;
        ticks++;
      }
      if (ticks >= GC.MAX_TICKS_PER_FRAME && accumulator > GC.FIXED_DT * 2) {
        accumulator = GC.FIXED_DT;
      }
    }
    _framePacket.physicsTicks = ticks;
    _framePacket.alpha = accumulator / GC.FIXED_DT;

    /* Render: ở Low Detail Mode, gameplay khóa paint 30 FPS ổn định (giữ 60Hz vật lý & bấm phím),
       Level Select mượt 30 FPS khi trượt trang, các màn UI tĩnh vẽ tức thì khi bấm phím và nghỉ ~8 FPS khi đứng yên */
    if (scene !== _lastScene || isTrans) {
      _lastScene = scene;
      _uiDirty = true;
    }
    var isLDMLoop = !!(window.Renderer && Renderer.isLowDetail && Renderer.isLowDetail());
    var minPaintGap = 0;
    if (isLDMLoop) {
      if (scene === GC.SCENE_LEVEL || scene === GC.SCENE_PLATFORMER ||
          scene === GC.SCENE_MENU || scene === GC.SCENE_LOADING || scene === GC.SCENE_EDITOR) {
        minPaintGap = 31;
      } else if (scene === GC.SCENE_SELECT) {
        var selSl = (window.MenuSelect && MenuSelect.getSlideState) ? MenuSelect.getSlideState() : null;
        minPaintGap = _uiDirty ? 0 : ((selSl && selSl.t < 1) ? 31 : 120);
      } else if (scene === GC.SCENE_GARAGE) {
        var gPend = !!(window.Renderer && Renderer.hasGaragePending && Renderer.hasGaragePending());
        minPaintGap = _uiDirty ? 0 : (gPend ? 31 : 120);
      } else {
        /* Shop, Creator, Search, Browser, LevelInfo, Pause: vẽ ngay khi bấm phím/chuột, đứng yên chỉ refresh ~8fps */
        minPaintGap = _uiDirty ? 0 : 120;
      }
    }
    if (!minPaintGap || (timestamp - _lastPaintT) >= minPaintGap) {
      _lastPaintT = timestamp;
      _uiDirty = false;
      if (window.Renderer && Renderer.render) { Renderer.render(_framePacket); }
      fpsFrameCount++;
    }
    if (timestamp - fpsLastTime >= 1000) {
      currentFPS = fpsFrameCount;
      fpsFrameCount = 0;
      fpsLastTime = timestamp;
    }
  }

  function start() {
    if (running) return;
    running = true;
    lastTime = (typeof performance !== 'undefined') ? performance.now() : Date.now();
    fpsLastTime = lastTime;
    _lastPaintT = 0;
    accumulator = 0;
    lagFrames = 0;
    fpsFrameCount = 0;
    requestAnimationFrame(tick);
  }

  function stop() {
    running = false;
  }

  function isRunning() {
    return running;
  }

  function getFPS() {
    return currentFPS;
  }

  return {
    start: start,
    stop: stop,
    isRunning: isRunning,
    getFPS: getFPS
  };
})();
