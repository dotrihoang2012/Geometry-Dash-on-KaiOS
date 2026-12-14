/* Renderer -- Sprite-based GD renderer for KaiOS 240x320 (ES5)
   Uses GC constants, Camera, Player, LevelManager, DebugOverlay globals.
   Sprites from GJ_GameSheet-hd.png + game-atlas.json via Assets.drawSprite()
   Layer order: Clear → BG → Ground → Obstacles → Player → Particles → HUD → Debug */
window.Renderer = (function () {
  var canvas;
  var ctx;
  var W = GC.CANVAS_W || 320;
  var H = GC.CANVAS_H || 240;
  var renderScale = 3;

  /* Pre-computed colour strings */
  function _rgb(arr) {
    if (!arr) return 'rgb(255,0,255)';
    return 'rgb(' + arr[0] + ',' + arr[1] + ',' + arr[2] + ')';
  }

  var BG_COL   = _rgb(GC.COLORS.BG);
  var GND_COL  = _rgb(GC.COLORS.GROUND);
  var GND_LINE = _rgb(GC.COLORS.GROUND_LINE);
  var P_COL    = _rgb(GC.COLORS.PLAYER_DEFAULT);
  var SPIKE_C  = _rgb(GC.COLORS.SPIKE);
  var HUD_C    = _rgb(GC.COLORS.HUD);

  /* Mode palette colours */
  var MODE_COLORS = [
    '#28ff64',   /* cube   - green */
    '#00c8ff',   /* ship   - cyan */
    '#ff00ff',   /* ball   - magenta */
    '#ffff00',   /* ufo    - yellow */
    '#00ffc8',   /* wave   - teal */
    '#ff8800',   /* robot  - orange */
    '#8800ff'    /* spider - purple */
  ];

  /* Vet duoi player kieu GD (luu vi tri cac frame truoc) */
  var trail = [];
  var TRAIL_N = 8;
  var camZoom = 0.85;
  var _playAnimTick = 0;
  var _frozenAudioPulse = 0;
  var _bgGrad = null;
  var _bgGradKey = '';
  var _bgTileCv = null;
  var _bgTileCache = {};
  var _gndTileCv = null;
  var _gndTileCache = {};
  var _gndVigGrad = null;
  var _gndLineGrad = null;
  var _ceilLineGrad = null;
  var _fricGlowCv = null;
  var _padGlowCache = {};
  var _palCache = {};
  var _menuShadeGrad = null;
  var _tintScratchCv = null;
  var _tintScratchCtx = null;
  var _SOCIAL_SPRITES = [
    'gj_fbIcon_001.png',
    'gj_twIcon_001.png',
    'gj_ytIcon_001.png',
    'gj_twitchIcon_001.png'
  ];
  var _gndPtPool = [];
  var _shipPtPool = [];
  var _wavePtPool = [];
  for (var _gpi = 0; _gpi < 24; _gpi++) {
    _gndPtPool.push({ x: 0, y: 0, vx: 0, vy: 0, sz: 2, a: 0, glow: false });
  }
  for (var _spi = 0; _spi < 24; _spi++) _shipPtPool.push({ wx: 0, wy: 0 });
  for (var _wpi = 0; _wpi < 30; _wpi++) _wavePtPool.push({ wx: 0, wy: 0 });
  function _allocGndPt(x, y, vx, vy, sz, a, glow) {
    var o = _gndPtPool.length ? _gndPtPool.pop() : { x: 0, y: 0, vx: 0, vy: 0, sz: 2, a: 0, glow: false };
    o.x = x; o.y = y; o.vx = vx; o.vy = vy; o.sz = sz; o.a = a; o.glow = !!glow;
    return o;
  }
  function _allocShipPt(wx, wy) {
    var o = _shipPtPool.length ? _shipPtPool.pop() : { wx: 0, wy: 0 };
    o.wx = wx; o.wy = wy;
    return o;
  }
  function _allocWavePt(wx, wy) {
    var o = _wavePtPool.length ? _wavePtPool.pop() : { wx: 0, wy: 0 };
    o.wx = wx; o.wy = wy;
    return o;
  }

  /* No tung khi chet: frames goc tu PlayerExplosion_16 */
  var deathAge = -1;
  var deathY = 0;
  var deathSparks = [];
  var BOOM = ['002', '003', '004', '005', '006', '007', '008', '009', '010', '011',
              '012', '013', '014', '015', '016', '017', '018', '019'];

  /* ================================================================ */
  /*  PUBLIC                                                            */
  /* ================================================================ */

  function init() {
    canvas = document.getElementById('gameCanvas');
    if (!canvas) { console.error('Renderer: no #gameCanvas'); return; }
    ctx = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d');
    W = GC.CANVAS_W || 320;
    H = GC.CANVAS_H || 240;
    fitScreen();
    try {
      var _fsResizeTimer = null;
      var _oriTimer = null;
      var _oriRaf = null;
      function _onFSChange() {
        fitScreen();
        if (_fsResizeTimer) clearTimeout(_fsResizeTimer);
        _fsResizeTimer = setTimeout(function () {
          _fsResizeTimer = null;
          fitScreen();
        }, 120);
      }
      function _onOrientChange() {
        if (_oriTimer) { clearTimeout(_oriTimer); _oriTimer = null; }
        if (_oriRaf && window.cancelAnimationFrame) { cancelAnimationFrame(_oriRaf); _oriRaf = null; }
        fitScreen();
        _oriTimer = setTimeout(function () {
          fitScreen();
          if (window.requestAnimationFrame) {
            _oriRaf = requestAnimationFrame(function () {
              fitScreen();
              _oriTimer = null;
              _oriRaf = null;
            });
          } else {
            _oriTimer = null;
          }
        }, 300);
      }
      window.addEventListener('resize', fitScreen, false);
      window.addEventListener('mozbrowserresize', fitScreen, false);
      window.addEventListener('orientationchange', _onOrientChange, false);
      window.addEventListener('mozfullscreenchange', _onFSChange, false);
      document.addEventListener('mozfullscreenchange', _onFSChange, false);
      document.addEventListener('fullscreenchange', _onFSChange, false);
      document.addEventListener('webkitfullscreenchange', _onFSChange, false);
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) setTimeout(fitScreen, 80);
      }, false);
    } catch (e) {}
  }

  var lowDetail = (function () {
    if (window.Storage && Storage.getSettings) {
      try { return !!(Storage.getSettings() && Storage.getSettings().lowDetail); } catch (e) {}
    }
    return false;
  })();
  var textureQuality = (function () {
    if (window.Storage && Storage.getSettings) {
      try {
        var s = Storage.getSettings();
        if (s && s.textureQuality) return String(s.textureQuality).toLowerCase();
      } catch (e) {}
    }
    return 'low';
  })();
  var lowQuality = (textureQuality === 'low');
  var noGlowFade = !!(lowDetail || lowQuality);

  /* Giu ti le 4:3 ngang (Landscape) + KaiOS 2.5 availWidth/availHeight clamp giong Midi/pfa-src_2.5 */
  function fitScreen() {
    try {
      var swRaw = (typeof screen !== 'undefined' && screen.availWidth) ? screen.availWidth : (window.innerWidth || W);
      var shRaw = (typeof screen !== 'undefined' && screen.availHeight) ? screen.availHeight : (window.innerHeight || H);
      var iw = window.innerWidth || swRaw;
      var ih = window.innerHeight || shRaw;
      var vw = Math.min(swRaw, iw) || W;
      var vh = Math.min(shRaw, ih) || H;
      var s = Math.min(vw / W, vh / H);
      if (!(s > 0)) s = 1;
      var cssW = Math.floor(W * s);
      var cssH = Math.floor(H * s);
      if (canvas) {
        canvas.style.width = cssW + 'px';
        canvas.style.height = cssH + 'px';
      }

      var isSmallDevice = (vw <= 420 && vh <= 360) || s <= 1.25 ||
        (typeof navigator !== 'undefined' && (!!navigator.mozApps || !!navigator.b2g) && vw <= 480);

      var effQual = textureQuality || 'low';
      if (effQual === 'auto') {
        effQual = isSmallDevice ? 'low' : (s >= 1.8 ? 'high' : 'medium');
      }

      var optLowDet = false;
      var optExtraLDM = false;
      if (window.Storage && Storage.getSettings) {
        try {
          var stLD = Storage.getSettings();
          optLowDet = !!(stLD && stLD.lowDetail);
          optExtraLDM = !!(stLD && stLD.extraLDM);
        } catch (eLD) {}
      }
      /* Texture Quality (Low/Medium/High/Auto) dieu khien do phan giai renderScale.
         Khi bat Low Detail Mode: ha do phan giai toi da xuong 0.5x (160x120, giam 75% so pixel,
         ti le chia 2 chan khong noi suy phan so), va neu bat them Extra LDM thi 0.375x (120x90, giam 86% pixel). */
      lowDetail = optLowDet;
      lowQuality = (effQual === 'low');
      noGlowFade = !!(lowDetail || lowQuality);
      if (lowDetail) {
        renderScale = optExtraLDM ? 0.375 : 0.5; /* 120x90 (Extra LDM, -86% px) hoac 160x120 (LDM, -75% px) */
      } else if (lowQuality) {
        renderScale = 1; /* Giu dung 320x240 goc */
      } else if (effQual === 'medium') {
        renderScale = (!isSmallDevice && s >= 1.4) ? 1.5 : 1;
      } else {
        /* high: toi da 3x (960x720) tren man hinh lon cho cuc sac net, van giu 1x tren KaiOS nho */
        renderScale = (!isSmallDevice && s >= 1.5) ? Math.min(3, Math.max(2, Math.round(s))) : 1;
      }

      if (canvas) {
        canvas.width = Math.round(W * renderScale);
        canvas.height = Math.round(H * renderScale);
        try {
          canvas.style.imageRendering = lowDetail ? 'pixelated' : '';
          if (lowDetail && !canvas.style.imageRendering) canvas.style.imageRendering = '-moz-crisp-edges';
        } catch (eIR) {}
      }
      if (ctx) {
        ctx.setTransform(renderScale, 0, 0, renderScale, 0, 0);
        if (ctx.imageSmoothingEnabled !== undefined) {
          ctx.imageSmoothingEnabled = !lowDetail;
        }
        if (ctx.imageSmoothingQuality !== undefined) {
          ctx.imageSmoothingQuality = (effQual === 'high') ? 'high' : ((effQual === 'medium') ? 'medium' : 'low');
        }
      }
    } catch (e) {}
  }

  function setTextureQuality(q) {
    textureQuality = String(q || 'low').toLowerCase();
    fitScreen();
    _clearDecoChunks();
    _modeSpriteCache = {};
    if (window.Assets && Assets.clearSpriteCache) Assets.clearSpriteCache();
  }

  function render(frame) {
    if (!ctx) return;
    try {
      ctx.setTransform(renderScale, 0, 0, renderScale, 0, 0);
    } catch (eT) {}

    var scene = (window.GameManager && GameManager.getCurrentScene)
      ? GameManager.getCurrentScene() : GC.SCENE_LEVEL;

    /* Man hinh LoadingLayer kieu GD goc */
    if (scene === GC.SCENE_LOADING) {
      _drawLoading();
      if (window.DebugOverlay && DebugOverlay.draw) {
        DebugOverlay.draw(ctx, frame);
      }
      _drawTransition();
      return;
    }

    /* Menu chinh kieu GD */
    if (scene === GC.SCENE_MENU) {
      _drawMenu();
      if (window.DebugOverlay && DebugOverlay.draw) {
        DebugOverlay.draw(ctx, frame);
      }
      _drawTransition();
      return;
    }

    /* Man hinh chon 22 Level (LevelSelectLayer) */
    if (scene === GC.SCENE_SELECT) {
      _drawLevelSelect();
      if (window.DebugOverlay && DebugOverlay.draw) {
        DebugOverlay.draw(ctx, frame);
      }
      _drawTransition();
      return;
    }

    /* Man hinh The Tower ben ngoai (LevelAreaLayer) */
    if (scene === GC.SCENE_TOWER) {
      _drawTower();
      if (window.DebugOverlay && DebugOverlay.draw) { DebugOverlay.draw(ctx, frame); }
      _drawTransition();
      return;
    }

    /* Man hinh The Tower ben trong (LevelAreaInnerLayer + Music Credits) */
    if (scene === GC.SCENE_TOWER_INNER) {
      _drawTowerInner();
      if (window.DebugOverlay && DebugOverlay.draw) { DebugOverlay.draw(ctx, frame); }
      _drawTransition();
      return;
    }

    /* Man hinh Platformer The Tower + Platformer Pause */
    if (scene === GC.SCENE_PLATFORMER) {
      _drawPlatformer();
      if (window.DebugOverlay && DebugOverlay.draw) { DebugOverlay.draw(ctx, frame); }
      _drawTransition();
      return;
    }

    /* Man hinh Character Select (GJGarageLayer) */
    if (scene === GC.SCENE_GARAGE) {
      _drawGarage();
      if (window.DebugOverlay && DebugOverlay.draw) {
        DebugOverlay.draw(ctx, frame);
      }
      _drawTransition();
      return;
    }

    /* Man hinh The Shop (GJShopLayer) */
    if (scene === GC.SCENE_SHOP) {
      _drawShop();
      if (window.DebugOverlay && DebugOverlay.draw) {
        DebugOverlay.draw(ctx, frame);
      }
      _drawTransition();
      return;
    }

    /* Man hinh CreatorLayer */
    if (scene === GC.SCENE_CREATOR) {
      _drawCreator();
      if (window.DebugOverlay && DebugOverlay.draw) { DebugOverlay.draw(ctx, frame); }
      _drawTransition();
      return;
    }

    /* Man hinh My Levels (Create -> LevelBrowserLayer local) */
    if (scene === GC.SCENE_MY_LEVELS) {
      _drawMyLevels();
      if (window.DebugOverlay && DebugOverlay.draw) { DebugOverlay.draw(ctx, frame); }
      _drawTransition();
      return;
    }

    /* Man hinh EditLevelLayer (bam NEW / View) */
    if (scene === GC.SCENE_EDIT_LEVEL) {
      _drawEditLevel();
      if (window.DebugOverlay && DebugOverlay.draw) { DebugOverlay.draw(ctx, frame); }
      _drawTransition();
      return;
    }

    /* Man hinh LevelEditorLayer + EditorUI */
    if (scene === GC.SCENE_EDITOR) {
      _drawEditor();
      if (window.DebugOverlay && DebugOverlay.draw) { DebugOverlay.draw(ctx, frame); }
      _drawTransition();
      return;
    }

    /* Man hinh LevelSearchLayer */
    if (scene === GC.SCENE_SEARCH) {
      _drawSearch();
      if (window.DebugOverlay && DebugOverlay.draw) { DebugOverlay.draw(ctx, frame); }
      _drawTransition();
      return;
    }

    /* Man hinh LevelBrowserLayer */
    if (scene === GC.SCENE_BROWSER) {
      _drawBrowser();
      if (window.DebugOverlay && DebugOverlay.draw) { DebugOverlay.draw(ctx, frame); }
      _drawTransition();
      return;
    }

    /* Man hinh LevelInfoLayer (Preview Level) */
    if (scene === GC.SCENE_LEVEL_INFO) {
      _drawLevelInfo();
      if (window.DebugOverlay && DebugOverlay.draw) { DebugOverlay.draw(ctx, frame); }
      _drawTransition();
      return;
    }

    var logicCamX = 0;
    var camX = 0;
    var camY = 0;
    if (window.Camera) {
      if (Camera.getX) logicCamX = Camera.getX();
      camX = Camera.getRenderX ? Camera.getRenderX() : logicCamX;
      camY = Camera.getRenderY ? Camera.getRenderY() : (Camera.getY ? Camera.getY() : 0);
    }
    var camXOff = logicCamX - camX;

    /* ---- Layer 0: Nen xanh GD + pattern o vuong parallax ---- */
    _drawGameBG(camX, camY);

    /* Goc nhin thu nho nhe 0.85 * GD 2.2 Camera Zoom Trigger (id 1913) */
    var isPaused = (scene === GC.SCENE_PAUSE);
    var pSt = (window.Player && Player.getState) ? Player.getState() : null;
    var pm = pSt ? pSt.mode : 0;
    var camSt = (window.LevelManager && LevelManager.getCameraState) ? LevelManager.getCameraState() : null;
    var lvlZoom = (camSt && camSt.zoom > 0.1) ? camSt.zoom : 1.0;
    var wantZoom = Math.max(0.32, Math.min(2.2, 0.85 * lvlZoom));
    if (!isPaused) {
      _playAnimTick += 1.65;
      _frozenAudioPulse = (window.AudioManager && AudioManager.getPulse) ? AudioManager.getPulse() : 0;
      if (camSt && camSt.zoomDur <= 0.01) {
        camZoom = wantZoom;
      } else {
        camZoom += (wantZoom - camZoom) * 0.18;
        if (Math.abs(wantZoom - camZoom) < 0.002) camZoom = wantZoom;
      }
    }

    ctx.save();
    var shkOff = (window.MenuPause && MenuPause.getOption && MenuPause.getOption('disableShake'));
    var shk = (!isPaused && !shkOff && window.LevelManager && LevelManager.getScreenShake) ? LevelManager.getScreenShake() : null;
    if (shk) ctx.translate(shk.x, shk.y);
    /* GJBaseGameLayer::shakeCamera(1.95s, 3.0, 0.0) trong suot luc 8 tia CCLightStrip roi ra (wt = 44..158) */
    if (!isPaused && !shkOff && pSt && pSt.finished) {
      var wtShk = pSt.winTicks || 0;
      if (wtShk >= 44 && wtShk <= 158) {
        var shkAmp = 2.8;
        ctx.translate((Math.random() - 0.5) * 2 * shkAmp, (Math.random() - 0.5) * 2 * shkAmp);
      }
    }
    if (camZoom !== 1.0) {
      ctx.translate(W / 2, H / 2);
      ctx.scale(camZoom, camZoom);
      ctx.translate(-W / 2, -H / 2);
    }
    /* Mirror Portal (GJBaseGameLayer::toggleFlipped): lat ngang toan bo man choi (di nguoc lai) */
    if (pSt && pSt.flipScale !== undefined && pSt.flipScale !== 1) {
      var fs = pSt.flipScale;
      if (Math.abs(fs) < 0.04) fs = (fs < 0 ? -0.04 : 0.04);
      ctx.translate(W / 2, 0);
      ctx.scale(fs, 1);
      ctx.translate(-W / 2, 0);
    }

    /* ---- Layer 1: Chu ATTEMPT N + dom sang glitterEffect + 2.2 BG Gradients (2903) ---- */
    _drawGradients(camX, camY, false);
    _drawAttemptText(camX, camY);
    _drawGlitterParticles(camX, camY, isPaused);

    /* ---- Layer 2: Obstacles & Behind-Player Deco (B5..B1) ---- */
    _drawObstacles(camX, camY, isPaused);

    /* ---- Layer 3: End Portal & Player ---- */
    _drawEndPortal(camX, camY, frame);
    _drawPlayer(frame, camY, isPaused, camXOff);

    /* ---- Layer 3.5: Foreground Deco (T1..T4, tren Player, duoi Ground kieu GD goc) + FG Gradients ---- */
    _drawForegroundDeco(camX, camY);
    _drawGradients(camX, camY, true);

    /* ---- Layer 4: Ground & Ceiling (GJGroundLayer che phan duoi gy<0) + Level Effects ---- */
    _drawGround(camX, camY);
    _drawCeiling(camX, camY);
    _drawLevelEffects(camX, camY, !isPaused);

    ctx.restore();

    /* ---- Layer 4.05: GD 2.2 Shader Post-Processing (VHS Chromatic Glitch 2911, Edit Color 2923, Glitch 2909, Chromatic 2910, Gray/Sepia/Invert) ---- */
    _drawShaderPostProcess(frame, isPaused);

    /* ---- Layer 4.1: Gameplay HUD (giu 100% cho toi khi EndLevelLayer truot xuong o wt=248) ---- */
    if (scene === GC.SCENE_LEVEL && (!pSt || !pSt.finished || (pSt.winTicks || 0) < 248)) {
      _drawHUD();
    }

    /* ---- Layer 4.2: NEW BEST! + Orbs bay len khi dat ky luc % moi ---- */
    if (scene === GC.SCENE_LEVEL && window.Player && !Player.isAlive()
        && window.LevelManager && LevelManager.getNewBestState) {
      var nb = LevelManager.getNewBestState();
      if (nb) {
        var pst = Player.getState();
        _drawNewBestOverlay(nb, pst ? (pst.deadTicks || 0) : 0);
      }
    }

    /* ---- Layer 4.3: PlayLayer::showCompleteText() (wt = 158..248, 1.5s) -> PlayLayer::showEndLayer() (wt >= 248) ---- */
    if (scene === GC.SCENE_LEVEL && pSt && pSt.finished) {
      var wt = pSt.winTicks || 0;
      if (wt >= 156 && wt < 248) {
        if (wt < 168) {
          ctx.fillStyle = 'rgba(255, 255, 240, ' + ((1 - (wt - 156) / 12) * 0.45).toFixed(2) + ')';
          ctx.fillRect(0, 0, W, H);
        }
        var bAge = Math.max(0, wt - 158);
        if (bAge > 0) {
          var pCol1 = '#7dff00', pCol2 = '#00ffff';
          if (window.Storage && Storage.getColors) {
            var pcL = Storage.getColors();
            if (pcL && pcL.c1) pCol1 = pcL.c1;
            if (pcL && pcL.c2) pCol2 = pcL.c2;
          }
          var txtCX = W * 0.5, txtCY = H * 0.5 - 12;
          var wxL = W, wyL = H * 0.5;
          ctx.save();
          try { ctx.globalCompositeOperation = 'lighter'; } catch (eLC0) {}

          /* 1. PlayLayer::spawnCircle() x 5 (moi 0.05s = 3 frames): 5 vong song no bung TU BUC TUONG phu het man hinh */
          for (var sc = 0; sc < 5; sc++) {
            var sAge = bAge - sc * 3;
            if (sAge <= 0 || sAge > 36) continue;
            var sT = sAge / 36;
            var sEase = 1 - (1 - sT) * (1 - sT);
            var sRad = 10 + sEase * 430;
            if (sc === 0) {
              ctx.globalAlpha = (1 - sT) * 0.30;
              ctx.fillStyle = pCol1;
              ctx.beginPath();
              ctx.arc(wxL, wyL, sRad, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.globalAlpha = (1 - sT) * 0.72;
            ctx.strokeStyle = (sc % 2 === 0) ? pCol1 : pCol2;
            ctx.lineWidth = (sc === 0) ? 2.2 : 1.3;
            ctx.beginPath();
            ctx.arc(wxL, wyL, sRad, 0, Math.PI * 2);
            ctx.stroke();
          }

          /* 2. CCCircleWave tai chinh giua chu LEVEL COMPLETE! (rad 10 -> 250, dur 0.66s = 40f) */
          if (bAge <= 44) {
            var cwT = bAge / 44;
            var cwEase = 1 - (1 - cwT) * (1 - cwT);
            var cwRad = 10 + cwEase * 195;
            ctx.globalAlpha = (1 - cwT) * 0.28;
            ctx.fillStyle = pCol2;
            ctx.beginPath();
            ctx.arc(txtCX, txtCY, cwRad, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = (1 - cwT) * 0.75;
            ctx.strokeStyle = pCol1;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(txtCX, txtCY, cwRad, 0, Math.PI * 2);
            ctx.stroke();
          }

          /* 3. levelComplete01.plist: ~80 hat vuong xoay bung tu dai ngang sau chu LEVEL COMPLETE! */
          var cfCols = [pCol1, pCol2, '#ffff99', '#ffffff'];
          for (var cf = 0; cf < 80; cf++) {
            var sx0 = txtCX + (((cf * 37) % 200) - 100);
            var sy0 = txtCY + (((cf * 23) % 24) - 12);
            var ang = ((cf * 2.39996) % (Math.PI * 2));
            var spd = 0.8 + (cf % 7) * 0.36;
            var cfMax = 28 + (cf % 5) * 9;
            if (bAge > cfMax) continue;
            var cfT = bAge / cfMax;
            var dist = (1 - (1 - cfT) * (1 - cfT)) * spd * 44;
            var cfx = sx0 + Math.cos(ang) * dist;
            var cfy = sy0 + Math.sin(ang) * dist;
            var cfsz = 4.5 - cfT * 2.5;
            ctx.save();
            ctx.globalAlpha = (1 - cfT) * 0.90;
            ctx.fillStyle = cfCols[cf % 4];
            ctx.translate(cfx, cfy);
            ctx.rotate(cf + bAge * (cf % 2 === 0 ? 0.10 : -0.09));
            ctx.fillRect(-cfsz * 0.5, -cfsz * 0.5, cfsz, cfsz);
            ctx.restore();
          }

          /* 4. PlayLayer::spawnFirework() x 10 (moi ~0.15s = 9 frames) */
          for (var fw = 0; fw < 10; fw++) {
            var fwAge = bAge - fw * 8;
            if (fwAge <= 0 || fwAge > 26) continue;
            var fwT = fwAge / 26;
            var fwx = 36 + ((fw * 97 + 41) % 248);
            var fwy = 34 + ((fw * 61 + 29) % 156);
            var fwCol = (fw % 3 === 0) ? pCol1 : ((fw % 3 === 1) ? pCol2 : '#ffee66');
            ctx.globalAlpha = (1 - fwT) * 0.72;
            ctx.strokeStyle = fwCol;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(fwx, fwy, 4 + fwT * 28, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = fwCol;
            for (var fk = 0; fk < 8; fk++) {
              var fa = (fk / 8) * Math.PI * 2 + fw;
              var fr = fwT * 32;
              ctx.fillRect(fwx + Math.cos(fa) * fr - 1.5, fwy + Math.sin(fa) * fr - 1.5, 3, 3);
            }
          }
          ctx.restore();

          /* 5. GJ_levelComplete_001.png bat ra voi CCEaseElasticOut(0.66s = 40f, period=0.60) */
          var popB = _gdEaseElasticOut(Math.min(1, bAge / 40), 0.60);
          if (popB >= 0.25) {
            var isPracB = (window.LevelManager && LevelManager.isPracticeMode && LevelManager.isPracticeMode());
            var bSpr = isPracB ? 'GJ_practiceComplete_001.png' : 'GJ_levelComplete_001.png';
            var bwB = Math.round(256 * popB), bhB = Math.round(30 * popB);
            ctx.save();
            ctx.imageSmoothingEnabled = true;
            if (window.Assets && Assets.drawSprite) {
              Assets.drawSprite(ctx, bSpr, Math.round(txtCX - bwB / 2), Math.round(txtCY - bhB / 2), bwB, bhB);
            } else {
              _logoText(isPracB ? 'PRACTICE COMPLETE!' : 'LEVEL COMPLETE!', txtCX, txtCY, Math.round(16 * popB));
            }
            ctx.restore();
          }
        }
      } else if (wt >= 248) {
        _drawEndLevelOverlay(pSt);
      }
    }

    if (scene === GC.SCENE_LEVEL && (!pSt || !pSt.finished) && window.LevelManager && LevelManager.isPracticeMode && LevelManager.isPracticeMode()) {
      ctx.save();
      var _drawPracticeBtnBox = function (x, y, w, h, rTL, rTR, rBR, rBL) {
        ctx.beginPath();
        ctx.moveTo(x + rTL, y);
        ctx.lineTo(x + w - rTR, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + rTR);
        ctx.lineTo(x + w, y + h - rBR);
        ctx.quadraticCurveTo(x + w, y + h, x + w - rBR, y + h);
        ctx.lineTo(x + rBL, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - rBL);
        ctx.lineTo(x, y + rTL);
        ctx.quadraticCurveTo(x, y, x + rTL, y);
        ctx.closePath();
      };

      /* Nut dat checkpoint (4): bo 2 goc trai */
      _drawPracticeBtnBox(118, 204, 42, 24, 10, 2, 2, 10);
      ctx.fillStyle = 'rgba(10, 26, 78, 0.72)'; ctx.fill();
      ctx.save(); ctx.clip();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
      ctx.fillRect(118, 204, 42, 11);
      ctx.restore();
      _drawPracticeBtnBox(118, 204, 42, 24, 10, 2, 2, 10);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.stroke();

      /* Nut bo checkpoint (6): bo 2 goc phai */
      _drawPracticeBtnBox(164, 204, 34, 24, 2, 10, 10, 2);
      ctx.fillStyle = 'rgba(10, 26, 78, 0.72)'; ctx.fill();
      ctx.save(); ctx.clip();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
      ctx.fillRect(164, 204, 34, 11);
      ctx.restore();
      _drawPracticeBtnBox(164, 204, 34, 24, 2, 10, 10, 2);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.stroke();

      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'checkpoint_01_001.png', 133, 205, 12, 20);
        Assets.drawSprite(ctx, 'checkpoint_01_001.png', 175, 206, 11, 18);
      }
      ctx.strokeStyle = '#ff2222';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(180.5, 215, 7.5, 0, Math.PI * 2);
      ctx.moveTo(175.5, 220);
      ctx.lineTo(185.5, 210);
      ctx.stroke();

      _whiteText('4', 139, 230, 8.0, 'center');
      _whiteText('6', 181, 230, 8.0, 'center');
      ctx.restore();
    }

    /* ---- Layer 4.5: Pause Overlay (PauseLayer) ---- */
    if (scene === GC.SCENE_PAUSE) {
      _drawPauseOverlay();
    }

    /* ---- Layer 5: Debug ---- */
    if (window.DebugOverlay && DebugOverlay.draw) {
      DebugOverlay.draw(ctx, frame);
    }

    /* ---- Layer 6: Fade Transition Overlay ---- */
    _drawTransition();
  }

  /* AchievementBar (AchievementNotifier) hien o dinh man hinh giong code C++ */
  function _drawAchievementBanner() {
    if (!window.AchievementNotifier || !AchievementNotifier.tick) return;
    var bar = AchievementNotifier.tick();
    if (!bar) return;

    var age = bar.age || 0;
    var dur = bar.dur || 192;
    var bw = 224;
    var bh = 44;
    var cx = W / 2;
    var cy = 6 + bh / 2;

    /* AchievementBar::show: CCScaleTo(0.65 -> 1.0, EaseInOut), hold, CCFadeOut(EaseIn) */
    var sc = 1.0;
    if (age < 14) {
      var tIn = age / 14;
      var easeIn = (tIn < 0.5) ? (2 * tIn * tIn) : (1 - Math.pow(-2 * tIn + 2, 2) / 2);
      sc = 0.65 + 0.35 * easeIn;
    }
    var alpha = 1.0;
    if (age > dur - 22) {
      var tOut = (age - (dur - 22)) / 22;
      alpha = Math.max(0, 1 - tOut * tOut);
    }
    if (alpha <= 0.01) return;

    var bx = -bw / 2;
    var by = -bh / 2;
    var bgSpr = (bar.style === 'blue') ? 'GJ_square02-hd.png' : 'GJ_square01-hd.png';

    try {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(Math.round(cx), Math.round(cy));
      if (sc !== 1.0) ctx.scale(sc, sc);

      /* Glow vang phia sau (achievementGlow_001.png trong C++ fade in 0.3s, hold 0.5s, fade out) */
      var glowA = 0;
      if (age < 18) glowA = (age / 18) * 0.48;
      else if (age < 48) glowA = 0.48;
      else if (age < 82) glowA = 0.48 * (1 - (age - 48) / 34);
      if (glowA > 0.01) {
        ctx.save();
        ctx.globalAlpha = alpha * glowA;
        ctx.fillStyle = (bar.style === 'blue') ? '#44ddff' : '#ffdd44';
        _roundRect(bx - 4, by - 3, bw + 8, bh + 6, 10);
        ctx.fill();
        ctx.restore();
      }

      /* Khung 9-slice GD that (GJ_square01-hd.png / GJ_square02-hd.png) */
      if (!(window.Assets && Assets.draw9Slice && Assets.draw9Slice(ctx, bgSpr, bx, by, bw, bh, 28, 10))) {
        ctx.fillStyle = (bar.style === 'blue') ? '#1a4a8a' : '#8b4d1d';
        _roundRect(bx, by, bw, bh, 8);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      /* O icon thuong ben trai (nen toi square02_001-hd.png giong GD) */
      var ix = bx + 9;
      var iy = by + 7;
      var isz = 30;
      ctx.save();
      ctx.globalAlpha = alpha * 0.55;
      if (!(window.Assets && Assets.draw9Slice && Assets.draw9Slice(ctx, 'square02_001-hd.png', ix, iy, isz, isz, 18, 6))) {
        ctx.fillStyle = '#000000';
        _roundRect(ix, iy, isz, isz, 5);
        ctx.fill();
      }
      ctx.restore();

      var k = bar.kind || 'icon';
      var tabMap = { icon: 0, cube: 0, ship: 1, ball: 2, ufo: 3, bird: 3, wave: 4, dart: 4, robot: 5, spider: 6 };
      if (k === 'color' || k === 'color2') {
        var sw = 18;
        ctx.fillStyle = '#000000';
        ctx.fillRect(ix + (isz - sw) / 2 - 1, iy + (isz - sw) / 2 - 1, sw + 2, sw + 2);
        ctx.fillStyle = bar.colorHex || '#ff55ff';
        ctx.fillRect(ix + (isz - sw) / 2, iy + (isz - sw) / 2, sw, sw);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.strokeRect(ix + (isz - sw) / 2 + 0.5, iy + (isz - sw) / 2 + 0.5, sw - 1, sw - 1);
      } else if (k === 'star') {
        if (window.Assets && Assets.drawSprite) {
          Assets.drawSprite(ctx, 'GJ_starsIcon_001.png', ix + 5, iy + 5, 20, 20);
        }
      } else if (tabMap[k] !== undefined) {
        var gCols = (window.MenuGarage && MenuGarage.getColors) ? MenuGarage.getColors() : { col1: '#7dff00', col2: '#00ffff' };
        _drawGarageTabIcon(tabMap[k], ix + 3, iy + 3, 24, bar.variant || 0, gCols.col1, gCols.col2);
      } else if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_starsIcon_001.png', ix + 5, iy + 5, 20, 20);
      }

      /* Tieu de vang (goldFont) + mo ta trang (bigFont/chatFont) ben phai */
      var tx = bx + 46;
      var maxTextW = bw - 54;
      var titleStr = String(bar.title || 'Achievement!');
      var descStr = String(bar.desc || '');
      var titleSz = (titleStr.length > 18) ? 8.2 : 9.6;
      var descSz = (descStr.length > 28) ? 6.0 : 6.8;
      _goldTextAligned(titleStr, tx, by + 15, titleSz, 'left');
      _whiteText(descStr, tx, by + 31, descSz, 'left');

      /* Lop chot trang (square02b_001.png fade out trong C++ AchievementBar::show) */
      if (age < 22) {
        var flashA = Math.max(0, 1 - age / 22) * 0.65;
        ctx.save();
        ctx.globalAlpha = alpha * flashA;
        ctx.fillStyle = '#ffffff';
        _roundRect(bx + 2, by + 2, bw - 4, bh - 4, 7);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    } catch (eAb) {
      try { ctx.restore(); } catch (eAb2) {}
    }
  }

  function _drawTransition() {
    _drawAchievementBanner();
    var alpha = (window.GameManager && GameManager.getTransitionAlpha)
      ? GameManager.getTransitionAlpha() : 0;
    if (alpha > 0.01) {
      try {
        ctx.fillStyle = 'rgba(0, 0, 0, ' + Math.min(1, alpha).toFixed(3) + ')';
        ctx.fillRect(0, 0, W, H);
      } catch (e) {}
    }
  }

  /* ================================================================ */
  /*  GAMEPLAY BG, ATTEMPT TEXT, GROUND, OBSTACLES, PLAYER            */
  /* ================================================================ */

  /* Chu trang vien den day tu bigFont.png (bigFont.fnt trong GD) */
  function _whiteText(str, x, y, size, align) {
    if (window.Assets && Assets.drawBMText) {
      if (Assets.drawBMText(ctx, 'bigFont.png', str, x, y, size, align || 'center')) {
        return;
      }
    }
    try {
      ctx.font = '900 ' + size + 'px "Arial Black", Impact, sans-serif';
      ctx.textAlign = align || 'center';
      ctx.textBaseline = 'middle';

      /* Bong do den lech duoi phai */
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillText(str, x + 1.2, y + 1.6);

      /* Vien den day bo tron */
      ctx.lineWidth = Math.max(2.6, size * 0.32);
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#000000';
      ctx.strokeText(str, x, y);

      /* Chu trang tinh */
      ctx.fillStyle = '#ffffff';
      ctx.fillText(str, x, y);
    } catch (e) {
      try {
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = align || 'center';
        ctx.fillText(str, x, y);
      } catch (e2) {}
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  }

  /* Chu manh tu chatFont.png (ho tro mau sac) */
  function _chatText(str, x, y, size, align, color) {
    if (!str) return;
    if (window.Assets && Assets.drawBMText) {
      if (Assets.drawBMText(ctx, 'chatFont.png', str, x, y, size, align || 'center', color)) {
        return;
      }
    }
    try {
      ctx.font = 'bold ' + size + 'px Arial, sans-serif';
      ctx.fillStyle = color || '#ffffff';
      ctx.textAlign = align || 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(str, x, y);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
    } catch (e) {}
  }

  function _roundRect(x, y, w, h, r) {
    if (r > h / 2) r = h / 2;
    if (r > w / 2) r = w / 2;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  /* Nen gameplay: mau dong theo Color Trigger + o vuong game_bg_01_001.png (pre-baked 240x240) */
  function _drawGameBG(camX, camY) {
    var cols = (window.LevelManager && LevelManager.getColorsAt)
      ? LevelManager.getColorsAt(camX + (GC.PLAYER_X || 104)) : null;
    var meta = (window.LevelManager && LevelManager.getCurrentLevel)
      ? LevelManager.getCurrentLevel() : null;
    var topCol = cols ? cols.bg : ((meta && meta.bgColor) ? meta.bgColor : '#203bd6');

    var bgH = Math.min(H, Math.max(0, Math.ceil(GC.GROUND_Y - (camY || 0)) + 2));
    if (bgH <= 0) return;

    ctx.fillStyle = topCol;
    ctx.fillRect(0, 0, W, bgH);

    /* Khi bat Low Detail Mode: dung nen mau phang sieu nhe, bo blit tile BG (giam 2 blit full-screen/frame) */
    if (lowDetail) {
      return;
    }

    /* Luon ve van nen game_bg_XX_001.png (ca khi Low Detail Mode, chi ton 2 blit/frame) */
    var bgMaxC = (cols && cols.bgRGB) ? Math.max(cols.bgRGB[0], cols.bgRGB[1], cols.bgRGB[2]) : 255;
    var bgMinC = (cols && cols.bgRGB) ? Math.min(cols.bgRGB[0], cols.bgRGB[1], cols.bgRGB[2]) : 0;
    var bgLum = (cols && cols.bgRGB)
      ? (bgMaxC < 8 ? 0 : Math.max(0.38, Math.min(1, (cols.bgRGB[0] + cols.bgRGB[1] + cols.bgRGB[2]) / 420)))
      : 1;
    var bgWhiteFade = (bgMinC > 180) ? Math.max(0.08, 1 - (bgMinC - 180) / 80) : 1;
    var bgTileA = bgLum * bgWhiteFade;
    if (bgTileA > 0.02 && window.Assets && Assets.drawSprite) {
      try {
        var decoBg = (window.LevelManager && LevelManager.getDeco) ? LevelManager.getDeco() : null;
        var bgTexName = (decoBg && decoBg.bgTex) ? decoBg.bgTex : 'game_bg_01_001.png';
        var TW = 240;
        var tileCv = _bgTileCache[bgTexName] || null;
        if (!tileCv) {
          var srcBg = Assets.getSheetByName ? Assets.getSheetByName(bgTexName) : null;
          if (!srcBg && bgTexName !== 'game_bg_01_001.png' && Assets.loadImageLazy) {
            srcBg = Assets.loadImageLazy(bgTexName);
          }
          if (srcBg && srcBg.complete && srcBg.naturalWidth) {
            var bc = document.createElement('canvas');
            bc.width = TW; bc.height = H;
            var bctx = bc.getContext('2d');
            if (bctx) {
              bctx.globalAlpha = 0.28;
              bctx.drawImage(srcBg, 0, 0, TW, H);
              bctx.globalAlpha = 1.0;
              bctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
              bctx.fillRect(0, 0, TW, H);
              _bgTileCache[bgTexName] = bc;
              if (bgTexName === 'game_bg_01_001.png') _bgTileCv = bc;
              tileCv = bc;
            }
          } else {
            tileCv = _bgTileCache['game_bg_01_001.png'] || _bgTileCv;
          }
        }
        var offX = -Math.floor((((camX * 0.22) % TW) + TW) % TW);
        if (tileCv) {
          if (bgTileA < 0.99) ctx.globalAlpha = bgTileA;
          for (var tx0 = offX; tx0 < W; tx0 += TW) {
            var dL = Math.max(0, tx0);
            var dR = Math.min(W, tx0 + TW);
            var dW = dR - dL;
            if (dW > 0) {
              ctx.drawImage(tileCv, dL - tx0, 0, dW, bgH, dL, 0, dW, bgH);
            }
          }
          if (bgTileA < 0.99) ctx.globalAlpha = 1.0;
          return;
        }
        ctx.globalAlpha = 0.28 * bgTileA;
        for (var tx = offX; tx < W; tx += TW) {
          Assets.drawSprite(ctx, 'game_bg_01_001.png', tx, 0, TW, H);
        }
        ctx.globalAlpha = 1.0;
      } catch (e2) {
        try { ctx.globalAlpha = 1.0; } catch (e3) {}
      }
    }

    /* Phu toi nhe de block & spike noi bat tren moi nen mau (giam ve 0 khi nen trang tinh #ffffff) */
    var darkA = (1 - bgMinC / 255) * 0.14;
    if (darkA > 0.01) {
      try {
        ctx.fillStyle = 'rgba(0, 0, 0, ' + darkA.toFixed(3) + ')';
        ctx.fillRect(0, 0, W, bgH);
      } catch (e4) {}
    }
  }

  /* Chu Attempt N troi trong the gioi man choi (worldX = 240, worldY = 58) */
  function _drawAttemptText(camX, camY) {
    var isPracA = (window.LevelManager && LevelManager.isPracticeMode && LevelManager.isPracticeMode());
    if (window.MenuPause && MenuPause.getOption) {
      if (!isPracA && MenuPause.getOption('hideAttempts')) return;
      if (isPracA && MenuPause.getOption('hidePracAttempts')) return;
    }
    var att = (window.Player && Player.getAttempt) ? Player.getAttempt() : 1;
    var sx = Math.floor((W / 2) - camX);
    var sy = Math.floor(58 - camY);
    if (sx < -140 || sx > W + 140) return;
    _whiteText('Attempt ' + att, sx, sy, 15.5, 'center');
  }

  function _drawGround(camX, camY) {
    var gndY = Math.floor(GC.GROUND_Y - camY);
    if (gndY >= H + 40) return;

    var cols = (window.LevelManager && LevelManager.getColorsAt)
      ? LevelManager.getColorsAt(camX + (GC.PLAYER_X || 104)) : null;
    var meta = (window.LevelManager && LevelManager.getCurrentLevel)
      ? LevelManager.getCurrentLevel() : null;
    var gndCol = cols ? cols.gnd : ((meta && meta.gndColor) ? meta.gndColor : '#00129a');

    /* Nen dat theo mau trigger kieu GD goc (keo rong 2 ben khi zoom 0.85) */
    ctx.fillStyle = gndCol;
    ctx.fillRect(-40, gndY, W + 80, H + 60 - gndY);

    /* Van o vuong dat groundSquare_XX_001.png cuon theo camera (bo blit tile khi Low Detail Mode) */
    var gndMaxC = (cols && cols.gndRGB) ? Math.max(cols.gndRGB[0], cols.gndRGB[1], cols.gndRGB[2]) : 255;
    var gndLum = (cols && cols.gndRGB)
      ? (gndMaxC < 8 ? 0 : Math.max(0.35, Math.min(1, (cols.gndRGB[0] + cols.gndRGB[1] + cols.gndRGB[2]) / 360)))
      : 1;
    if (!lowDetail && gndLum > 0.02 && window.Assets && Assets.drawSprite) {
      try {
        var decoG = (window.LevelManager && LevelManager.getDeco) ? LevelManager.getDeco() : null;
        var gndTexName = (decoG && decoG.gndTex) ? decoG.gndTex : 'groundSquare_01_001.png';
        var TW = 96;
        var gTileCv = _gndTileCache[gndTexName] || null;
        if (!gTileCv) {
          var srcGnd = Assets.getSheetByName ? Assets.getSheetByName(gndTexName) : null;
          if (!srcGnd && gndTexName !== 'groundSquare_01_001.png' && Assets.loadImageLazy) {
            srcGnd = Assets.loadImageLazy(gndTexName);
          }
          if (srcGnd && srcGnd.complete && srcGnd.naturalWidth) {
            var gc = document.createElement('canvas');
            gc.width = TW; gc.height = TW;
            var gctx = gc.getContext('2d');
            if (gctx) {
              gctx.globalAlpha = 0.62;
              gctx.drawImage(srcGnd, 0, 0, TW, TW);
              gctx.globalAlpha = 1.0;
              gctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
              gctx.fillRect(0, 0, TW, TW);
              _gndTileCache[gndTexName] = gc;
              if (gndTexName === 'groundSquare_01_001.png') _gndTileCv = gc;
              gTileCv = gc;
            }
          } else {
            gTileCv = _gndTileCache['groundSquare_01_001.png'] || _gndTileCv;
          }
        }
        var off = -Math.floor(camX % TW);
        var gStart = (off > -32) ? (off - TW) : off;
        var gEnd = W + 36;
        var botLim = H + 70;
        if (gTileCv) {
          if (gndLum < 0.99) ctx.globalAlpha = gndLum;
          for (var tx0 = gStart; tx0 < gEnd; tx0 += TW) {
            ctx.drawImage(gTileCv, tx0, gndY);
          }
          if (gndLum < 0.99) ctx.globalAlpha = 1.0;
        } else {
          ctx.globalAlpha = 0.62 * gndLum;
          for (var tx = gStart; tx < gEnd; tx += TW) {
            Assets.drawSprite(ctx, 'groundSquare_01_001.png', tx, gndY, TW, TW);
          }
          ctx.globalAlpha = 1.0;
          ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
          ctx.fillRect(-40, gndY, W + 80, botLim - gndY);
        }
      } catch (e) {
        try { ctx.globalAlpha = 1.0; } catch (e0) {}
      }
    }

    /* Duong vien mat dat theo kenh mau 1002 (Line) trong GD (mac dinh #ffffff, #000000 an khi nen den) */
    var lineCol = (window.LevelManager && LevelManager.getLineColor) ? LevelManager.getLineColor() : null;
    var lHex = (lineCol && lineCol.hex) ? lineCol.hex : '#ffffff';
    var lAlp = (lineCol && lineCol.alpha !== undefined) ? lineCol.alpha : 1;
    if (lAlp > 0.02) {
      if (lAlp < 0.99 || (!noGlowFade && lineCol && lineCol.blend)) {
        ctx.save();
        if (lAlp < 0.99) ctx.globalAlpha = lAlp;
        if (!noGlowFade && lineCol && lineCol.blend) ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = lHex;
        ctx.fillRect(-40, gndY, W + 80, 1.5);
        ctx.restore();
      } else {
        ctx.fillStyle = lHex;
        ctx.fillRect(-40, gndY, W + 80, 1.5);
      }
    }
  }

  /* Tran ngan cach phia tren khi o che do bay (Ship, UFO, Ball, Wave, Spider) */
  function _drawCeiling(camX, camY) {
    if (!window.Player || !Player.getState) return;
    var p = Player.getState();
    if (!p) return;
    var m = p.mode;
    if (m !== GC.MODE_SHIP && m !== GC.MODE_BALL && m !== GC.MODE_UFO &&
        m !== GC.MODE_WAVE && m !== GC.MODE_SPIDER) {
      return;
    }
    var ceilY = Math.floor(((p.roomCeil !== undefined) ? p.roomCeil : (GC.GROUND_Y - 240)) - (camY || 0));
    if (ceilY <= -40) return;

    var cols = (window.LevelManager && LevelManager.getColorsAt)
      ? LevelManager.getColorsAt(camX + (GC.PLAYER_X || 104)) : null;
    var ceilCol = cols ? cols.gnd : '#00129a';
    var ceilLum = (cols && cols.gndRGB) ? Math.min(1, (cols.gndRGB[0] + cols.gndRGB[1] + cols.gndRGB[2]) / 360) : 1;

    ctx.fillStyle = ceilCol;
    ctx.fillRect(-40, -60, W + 80, ceilY + 60);

    if (!lowDetail && ceilLum > 0.02 && _gndTileCv) {
      try {
        var TW = 68;
        var off = -Math.floor(camX % TW);
        if (ceilLum < 0.99) ctx.globalAlpha = ceilLum;
        for (var tx = off - TW; tx < W + TW; tx += TW) {
          var th = Math.min(TW, ceilY + 60);
          if (th > 0) {
            ctx.drawImage(_gndTileCv, 0, TW - th, TW, th, tx, ceilY - th, TW, th);
          }
        }
        if (ceilLum < 0.99) ctx.globalAlpha = 1.0;
      } catch (e) {
        try { ctx.globalAlpha = 1.0; } catch (eC0) {}
      }
    }

    try {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
      ctx.fillRect(-40, -60, W + 80, ceilY + 60);

      var cLineCol = (window.LevelManager && LevelManager.getLineColor) ? LevelManager.getLineColor() : null;
      if (cLineCol && cLineCol.hex && cLineCol.hex !== '#ffffff') {
        if ((cLineCol.alpha === undefined || cLineCol.alpha > 0.02)) {
          ctx.fillStyle = cLineCol.hex;
          ctx.fillRect(-40, ceilY - 1.5, W + 80, 1.5);
        }
      } else {
        if (!_ceilLineGrad) {
          var lg = ctx.createLinearGradient(-40, 0, W + 40, 0);
          lg.addColorStop(0, 'rgba(180,220,255,0.25)');
          lg.addColorStop(0.2, '#ffffff');
          lg.addColorStop(0.8, '#ffffff');
          lg.addColorStop(1, 'rgba(180,220,255,0.25)');
          _ceilLineGrad = lg;
        }
        ctx.fillStyle = _ceilLineGrad;
        ctx.fillRect(-40, ceilY - 1.5, W + 80, 1.5);
      }
    } catch (e2) {}
  }

  /* ================================================================ */
  /*  OBSTACLES                                                        */
  /* ================================================================ */

  /* Ve Spike den tuyen vien trang phat sang y het Screenshot 2 */
  function _drawSpike(sx, sy, dw, dh, dir) {
    try {
      ctx.save();
      ctx.beginPath();
      if (dir === 1) {
        /* Mui nhon quay xuong */
        ctx.moveTo(sx + dw / 2, sy + dh);
        ctx.lineTo(sx + dw - 1, sy);
        ctx.lineTo(sx + 1, sy);
      } else if (dir === 2) {
        /* Mui nhon quay sang trai */
        ctx.moveTo(sx, sy + dh / 2);
        ctx.lineTo(sx + dw, sy + 1);
        ctx.lineTo(sx + dw, sy + dh - 1);
      } else if (dir === 3) {
        /* Mui nhon quay sang phai */
        ctx.moveTo(sx + dw, sy + dh / 2);
        ctx.lineTo(sx, sy + 1);
        ctx.lineTo(sx, sy + dh - 1);
      } else {
        /* Mac dinh: mui nhon quay len (Screenshot 2) */
        ctx.moveTo(sx + dw / 2, sy + 1);
        ctx.lineTo(sx + dw - 1, sy + dh);
        ctx.lineTo(sx + 1, sy + dh);
      }
      ctx.closePath();

      if (!noGlowFade) {
        /* Glow xanh trang nhe ben ngoai */
        ctx.lineJoin = 'miter';
        ctx.strokeStyle = 'rgba(180, 215, 255, 0.55)';
        ctx.lineWidth = 3.2;
        ctx.stroke();

        /* Ruot den gradient xanh den o day */
        var sg = ctx.createLinearGradient(0, sy, 0, sy + dh);
        sg.addColorStop(0, '#000000');
        sg.addColorStop(0.75, '#05081a');
        sg.addColorStop(1, '#182b6e');
        ctx.fillStyle = sg;
      } else {
        ctx.fillStyle = '#060b22';
      }
      ctx.fill();

      /* Vien trang sac net */
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = noGlowFade ? 1.1 : 1.4;
      ctx.stroke();
      ctx.restore();
    } catch (e) {
      try { ctx.restore(); } catch (e2) {}
      ctx.fillStyle = '#000';
      ctx.fillRect(sx, sy, dw, dh);
    }
  }

  /* Ve Block vuong / Slab kieu GD goc (ruot den xanh + vien trang sang) */
  function _drawBlock(sx, sy, dw, dh) {
    try {
      ctx.fillStyle = 'rgba(2, 6, 28, 0.90)';
      ctx.fillRect(sx, sy, dw, dh);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.3;
      ctx.strokeRect(sx + 0.5, sy + 0.5, dw - 1, dh - 1);
      if (dw >= 14 && dh >= 14) {
        ctx.strokeStyle = 'rgba(90, 140, 255, 0.35)';
        ctx.lineWidth = 1;
        ctx.strokeRect(sx + 3.5, sy + 3.5, dw - 7, dh - 7);
      }
    } catch (e) {}
  }

  var _blkGlowCache = {};

  /* Cache sprite to den tuyen #000000 (dung cho pit_, d_spikes_... co co fl & 4) */
  function _getBlackGlowCanvas(si, sp, img) {
    var bkey = sp[0] + '_' + sp[1] + '_' + sp[2];
    if (_blkGlowCache[bkey]) return _blkGlowCache[bkey];
    try {
      var ss = img._sheetScale || 1;
      var nw = img.naturalWidth || img.width || 0;
      var nh = img.naturalHeight || img.height || 0;
      if (nw <= 0 || nh <= 0) return null;
      var srot = sp[5];
      var rx0 = sp[1] * ss, ry0 = sp[2] * ss;
      var rx1 = rx0 + (srot ? sp[4] : sp[3]) * ss;
      var ry1 = ry0 + (srot ? sp[3] : sp[4]) * ss;
      if (ss < 0.99 && (rx1 - rx0) >= 3 && (ry1 - ry0) >= 3) {
        var cx0 = Math.ceil(rx0), cy0 = Math.ceil(ry0);
        var cx1 = Math.floor(rx1), cy1 = Math.floor(ry1);
        if (cx1 - cx0 >= 2) { rx0 = cx0; rx1 = cx1; }
        if (cy1 - cy0 >= 2) { ry0 = cy0; ry1 = cy1; }
      }
      var sx = Math.max(0, Math.min(nw - 1, rx0));
      var sy = Math.max(0, Math.min(nh - 1, ry0));
      var srcW = Math.max(1, Math.min(nw - sx, rx1 - rx0));
      var srcH = Math.max(1, Math.min(nh - sy, ry1 - ry0));
      var sw = Math.max(1, Math.round(srot ? srcH : srcW)), sh = Math.max(1, Math.round(srot ? srcW : srcH));
      var blk = document.createElement('canvas');
      blk.width = sw;
      blk.height = sh;
      blk._rawW = sp[3];
      blk._rawH = sp[4];
      var bctx = blk.getContext('2d');
      /* Ve nen den truoc, sau do dung destination-in cat theo alpha cua sprite (tranh loi source-in tren 1 so GPU/trinh duyet) */
      bctx.fillStyle = '#000000';
      bctx.fillRect(0, 0, sw, sh);
      bctx.globalCompositeOperation = 'destination-in';
      if (srot) {
        bctx.save();
        bctx.translate(sw / 2, sh / 2);
        bctx.rotate(-Math.PI / 2);
        bctx.drawImage(img, sx, sy, srcW, srcH, -sh / 2, -sw / 2, sh, sw);
        bctx.restore();
      } else {
        bctx.drawImage(img, sx, sy, srcW, srcH, 0, 0, sw, sh);
      }
      _blkGlowCache[bkey] = blk;
      return blk;
    } catch (e) {
      return null;
    }
  }

  var _tintCache = {};
  var _tintKeys = [];

  /* Nhuom mau sprite theo Color Channel (nhan RGB chinh xac, giu nguyen 100% alpha goc khong lam toi vien/nut khe) */
  function _getTintedSpriteCanvas(si, sp, img, hexCol) {
    var key = sp[0] + '_' + sp[1] + '_' + sp[2] + '_' + hexCol;
    if (_tintCache[key]) return _tintCache[key];
    try {
      var ss = img._sheetScale || 1;
      var nw = img.naturalWidth || img.width || 0;
      var nh = img.naturalHeight || img.height || 0;
      if (nw <= 0 || nh <= 0) return null;
      var srot = sp[5];
      var rx0 = sp[1] * ss, ry0 = sp[2] * ss;
      var rx1 = rx0 + (srot ? sp[4] : sp[3]) * ss;
      var ry1 = ry0 + (srot ? sp[3] : sp[4]) * ss;
      /* Khi sheet bi downscale 0.5x (dist-kaios), co vao trong ranh gioi nguyen de tranh lay mau 0.5px vien den ngoai atlas */
      if (ss < 0.99 && (rx1 - rx0) >= 3 && (ry1 - ry0) >= 3) {
        var cx0 = Math.ceil(rx0), cy0 = Math.ceil(ry0);
        var cx1 = Math.floor(rx1), cy1 = Math.floor(ry1);
        if (cx1 - cx0 >= 2) { rx0 = cx0; rx1 = cx1; }
        if (cy1 - cy0 >= 2) { ry0 = cy0; ry1 = cy1; }
      }
      var sx = Math.max(0, Math.min(nw - 1, rx0));
      var sy = Math.max(0, Math.min(nh - 1, ry0));
      var srcW = Math.max(1, Math.min(nw - sx, rx1 - rx0));
      var srcH = Math.max(1, Math.min(nh - sy, ry1 - ry0));
      var sw = Math.max(1, Math.round(srot ? srcH : srcW)), sh = Math.max(1, Math.round(srot ? srcW : srcH));
      if (!_tintScratchCv) {
        _tintScratchCv = document.createElement('canvas');
        _tintScratchCtx = _tintScratchCv.getContext('2d');
      }
      if (_tintScratchCv.width < sw) _tintScratchCv.width = sw;
      if (_tintScratchCv.height < sh) _tintScratchCv.height = sh;
      var rctx = _tintScratchCtx;
      rctx.clearRect(0, 0, sw, sh);
      if (srot) {
        rctx.save();
        rctx.translate(sw / 2, sh / 2);
        rctx.rotate(-Math.PI / 2);
        rctx.drawImage(img, sx, sy, srcW, srcH, -sh / 2, -sw / 2, sh, sw);
        rctx.restore();
      } else {
        rctx.drawImage(img, sx, sy, srcW, srcH, 0, 0, sw, sh);
      }

      var c = document.createElement('canvas');
      c.width = sw;
      c.height = sh;
      var cctx = c.getContext('2d');
      cctx.drawImage(_tintScratchCv, 0, 0, sw, sh, 0, 0, sw, sh);
      var didPixelMul = false;
      if (hexCol && hexCol.charAt(0) === '#' && hexCol.length >= 7) {
        try {
          var tr = parseInt(hexCol.slice(1, 3), 16);
          var tg = parseInt(hexCol.slice(3, 5), 16);
          var tb = parseInt(hexCol.slice(5, 7), 16);
          var idata = cctx.getImageData(0, 0, sw, sh);
          var dd = idata.data;
          for (var pi = 0; pi < dd.length; pi += 4) {
            if (dd[pi + 3] === 0) continue;
            dd[pi] = (dd[pi] * tr + 127) / 255 | 0;
            dd[pi + 1] = (dd[pi + 1] * tg + 127) / 255 | 0;
            dd[pi + 2] = (dd[pi + 2] * tb + 127) / 255 | 0;
          }
          cctx.putImageData(idata, 0, 0);
          didPixelMul = true;
        } catch (ePix) {}
      }
      if (!didPixelMul) {
        cctx.globalCompositeOperation = 'multiply';
        cctx.fillStyle = hexCol;
        cctx.fillRect(0, 0, sw, sh);
        cctx.globalCompositeOperation = 'destination-in';
        cctx.drawImage(_tintScratchCv, 0, 0, sw, sh, 0, 0, sw, sh);
      }

      _tintCache[key] = c;
      _tintKeys.push(key);
      while (_tintKeys.length > 256) {
        delete _tintCache[_tintKeys.shift()];
      }
      return c;
    } catch (e) {
      return null;
    }
  }

  function _findStartIdx(seg, minX) {
    var lo = 0;
    var hi = (seg.length / 6) - 1;
    while (lo < hi) {
      var mid = (lo + hi) >> 1;
      if (seg[mid * 6] < minX) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  /* Chunk Pre-render Cache (CHUNK_W=128 giam 50% thoi gian build chunk moi + scale 0.5x khi Low Detail -> 4x it pixel) */
  var CHUNK_W = 128;
  var CHUNK_H = 384;
  var _chunkScale = 1;
  var _chunkDecoRef = null;
  var _chunkSh1Ready = false;
  var _chunkSh2Ready = false;
  var _chunkSh3Ready = false;
  var _chunkSh4Ready = false;
  var _chunkPool = [];
  var _chunkPoolCursor = 0;
  var CHUNK_POOL_SIZE = 12;
  var _liveHsvCache = {};

  function _clearDecoChunks() {
    var wantScale = lowDetail ? 0.5 : 1;
    if (_chunkScale !== wantScale) {
      _chunkPool = [];
      _chunkPoolCursor = 0;
      _chunkScale = wantScale;
    } else {
      for (var i = 0; i < _chunkPool.length; i++) {
        _chunkPool[i].idx = -1;
        _chunkPool[i].yTop = -999999;
        _chunkPool[i].fg = false;
      }
    }
    _chunkDecoRef = null;
    _liveHsvCache = {};
  }

  var _GLOW_SKIP_PREFIXES = [
    'lightsquare',
    'd_gradient_', 'd_flashRing_', 'd_ringSeg_', 'd_rainbow_', 'd_waveBG_',
    'glow_', 'd_glow_', 'd_beam_', 'd_ray_', 'd_effect_', 'd_light_'
  ];
  var _LOW_DETAIL_SKIP_PREFIXES = [
    'lightsquare', 'checkpoint_d_',
    'd_gradient_', 'd_flashRing_', 'd_ringSeg_', 'd_rainbow_', 'd_waveBG_',
    'glow_', 'd_glow_', 'd_beam_', 'd_ray_', 'd_effect_', 'd_light_',
    'd_cloud_', 'd_roundCloud', 'd_artCloud',
    'd_art_', 'd_circle', 'd_spiral', 'd_cross', 'd_zag',
    'd_geometric', 'd_exmark', 'd_arrow', 'd_skull', 'd_heart',
    'd_rotatingSquare'
  ];

  function _isGlowSpriteName(sName) {
    if (!sName) return false;
    for (var i = 0; i < _GLOW_SKIP_PREFIXES.length; i++) {
      if (sName.indexOf(_GLOW_SKIP_PREFIXES[i]) === 0) return true;
    }
    return false;
  }

  function _isSkippedInLowDetail(sName) {
    if (!sName) return false;
    for (var i = 0; i < _LOW_DETAIL_SKIP_PREFIXES.length; i++) {
      if (sName.indexOf(_LOW_DETAIL_SKIP_PREFIXES[i]) === 0) return true;
    }
    return false;
  }

  var _AUDIO_PULSE_PREFIXES = [
    'ring_0', 'gravring', 'spiderRing', 'd_flashRing_', 'd_ringSeg_',
    'd_ball_', 'd_small_ball_', 'rod_ball_', 'd_circle_',
    'd_heart_', 'd_skull_', 'd_exmark_'
  ];
  var _ACTIVE_RING_PREFIXES = ['ring_0', 'gravring', 'spiderRing'];

  function _isActiveRingSprite(sName) {
    if (!sName) return false;
    for (var i = 0; i < _ACTIVE_RING_PREFIXES.length; i++) {
      if (sName.indexOf(_ACTIVE_RING_PREFIXES[i]) === 0) return true;
    }
    return false;
  }

  var ROD_BALL_RECTS = {
    'rod_01_001.png': [1431, 1647, 60, 60],
    'rod_02_001.png': [1493, 1691, 60, 60],
    'rod_03_001.png': [1555, 1718, 60, 60]
  };

  function _drawRodBall(sh0, rb, x, y, sz) {
    if (!sh0 || !rb) return;
    var ss = sh0._sheetScale || 1;
    var prevSm = ctx.imageSmoothingEnabled;
    if (prevSm !== undefined) ctx.imageSmoothingEnabled = true;
    ctx.drawImage(sh0, rb[0] * ss, rb[1] * ss, rb[2] * ss, rb[3] * ss, x - sz / 2, y - sz / 2, sz, sz);
    if (prevSm !== undefined) ctx.imageSmoothingEnabled = prevSm;
  }

  var _PAD_COL_1 = [255, 235, 60];
  var _PAD_COL_2 = [255, 65, 65];
  var _PAD_COL_3 = [255, 90, 225];
  var _PAD_COL_G = [0, 225, 255];
  var _PAD_COL_S = [190, 80, 255];
  var _ORB_COL_L = [80, 255, 80];
  var _orbGlowCache = {};
  function _getPadGlowColor(sName) {
    if (!sName) return null;
    if (sName.indexOf('bump_01') === 0) return _PAD_COL_1;
    if (sName.indexOf('bump_02') === 0) return _PAD_COL_2;
    if (sName.indexOf('bump_03') === 0) return _PAD_COL_3;
    if (sName.indexOf('gravbump_') === 0) return _PAD_COL_G;
    if (sName.indexOf('spiderBump_') === 0) return _PAD_COL_S;
    return null;
  }
  function _getOrbGlowColor(sName) {
    if (!sName) return null;
    if (sName.indexOf('ring_01') === 0) return _PAD_COL_1;
    if (sName.indexOf('ring_02') === 0) return _PAD_COL_3;
    if (sName.indexOf('ring_03') === 0) return _PAD_COL_2;
    if (sName.indexOf('ring_04') === 0) return _ORB_COL_L;
    if (sName.indexOf('gravJumpRing') === 0) return _PAD_COL_G;
    if (sName.indexOf('dashRing') === 0) return _ORB_COL_L;
    if (sName.indexOf('spiderRing') === 0) return _PAD_COL_S;
    return null;
  }

  function _drawOrbGlowAndParticles(cx, cy, dw, dh, rgb, seed, nowTick) {
    if (!rgb) return;
    var r = rgb[0], g = rgb[1], b = rgb[2];
    var rad = Math.max(15, dw * 0.78);
    try {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var pk = (r << 16) | (g << 8) | b;
      var ogCv = _orbGlowCache[pk];
      if (!ogCv) {
        ogCv = document.createElement('canvas');
        ogCv.width = 48; ogCv.height = 48;
        var ogCtx = ogCv.getContext('2d');
        if (ogCtx) {
          var grd = ogCtx.createRadialGradient(24, 24, 3, 24, 24, 23);
          grd.addColorStop(0, 'rgba(255,255,255,0.55)');
          grd.addColorStop(0.35, 'rgba(' + r + ',' + g + ',' + b + ',0.48)');
          grd.addColorStop(0.75, 'rgba(' + r + ',' + g + ',' + b + ',0.16)');
          grd.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
          ogCtx.fillStyle = grd;
          ogCtx.fillRect(0, 0, 48, 48);
        }
        _orbGlowCache[pk] = ogCv;
      }
      ctx.drawImage(ogCv, cx - rad, cy - rad, rad * 2, rad * 2);

      /* 10 hat vuong phat sang xoáy hut vao tam Orb (giong anh GD) */
      for (var oi = 0; oi < 10; oi++) {
        var h1 = ((seed * 19 + oi * 61) & 255) / 255;
        var h2 = ((seed * 37 + oi * 89) & 255) / 255;
        var spd = 0.45 + h1 * 0.35;
        var life = ((nowTick * spd + h2 * 36) % 36) / 36; /* 0 (ngoai) -> 1 (vao tam) */
        var baseAng = oi * 0.6283 + h1 * 1.2;
        var ang = baseAng + life * 1.15; /* Xoay nhe khi hut vao trong */
        var dist = rad * (1.05 - life * 0.92);
        var px = cx + Math.cos(ang) * dist;
        var py = cy + Math.sin(ang) * dist;
        var psz = Math.max(1.0, (3.2 - life * 2.1));
        var al = (life < 0.2 ? (life / 0.2) : (1 - (life - 0.2) / 0.8)) * 0.92;
        ctx.fillStyle = 'rgba(' + Math.min(255, r + 60) + ',' + Math.min(255, g + 60) + ',' + Math.min(255, b + 60) + ',' + al.toFixed(2) + ')';
        ctx.fillRect(px - psz / 2, py - psz / 2, psz, psz);
      }
      ctx.restore();
    } catch (eOG) {
      try { ctx.restore(); } catch (eOG2) {}
    }
  }

  function _drawPadGlowAndParticles(cx, cy, dw, dh, rgb, seed, nowTick) {
    if (!rgb) return;
    var r = rgb[0], g = rgb[1], b = rgb[2];
    var gy = cy + dh * 0.35;
    var gw = Math.max(18, dw * 1.15);
    var gh = Math.max(14, dw * 0.85);
    try {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var pk = (r << 16) | (g << 8) | b;
      var pgCv = _padGlowCache[pk];
      if (!pgCv) {
        pgCv = document.createElement('canvas');
        pgCv.width = 48;
        pgCv.height = 24;
        var pgCtx = pgCv.getContext('2d');
        if (pgCtx) {
          var grad = pgCtx.createRadialGradient(24, 24, 1, 24, 18, 22);
          grad.addColorStop(0, 'rgba(255,255,255,0.65)');
          grad.addColorStop(0.28, 'rgba(' + r + ',' + g + ',' + b + ',0.55)');
          grad.addColorStop(0.65, 'rgba(' + r + ',' + g + ',' + b + ',0.20)');
          grad.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
          pgCtx.fillStyle = grad;
          pgCtx.fillRect(0, 0, 48, 24);
        }
        _padGlowCache[pk] = pgCv;
      }
      var rad = gw * 0.72;
      ctx.drawImage(pgCv, cx - rad, gy - rad, rad * 2, rad);

      /* Cac hat vuong nho bay len tu Jump Pad */
      for (var pi = 0; pi < 9; pi++) {
        var h1 = ((seed * 17 + pi * 53) & 255) / 255;
        var h2 = ((seed * 31 + pi * 97) & 255) / 255;
        var spd = 0.35 + h1 * 0.45;
        var life = ((nowTick * spd + h2 * 40) % 40) / 40;
        var px = cx + (h1 - 0.5) * dw * 0.85 + Math.sin(life * 5 + pi) * 1.8;
        var py = gy - 2 - life * (24 + h2 * 22);
        var psz = (1.2 + (1 - life) * 1.6);
        ctx.fillStyle = 'rgba(' + Math.min(255, r + 40) + ',' + Math.min(255, g + 40) + ',' + Math.min(255, b + 40) + ',' + ((1 - life) * 0.85).toFixed(2) + ')';
        ctx.fillRect(px - psz / 2, py - psz / 2, psz, psz);
      }
      ctx.restore();
    } catch (eG) {
      try { ctx.restore(); } catch (eR) {}
    }
  }

  function _isAudioPulseSprite(sName) {
    if (!sName) return false;
    for (var i = 0; i < _AUDIO_PULSE_PREFIXES.length; i++) {
      if (sName.indexOf(_AUDIO_PULSE_PREFIXES[i]) === 0) return true;
    }
    return false;
  }

  function _parsePalEntry(entry) {
    if (!entry) return null;
    if (_palCache[entry]) return _palCache[entry];
    var bar = entry.indexOf('|');
    var res;
    if (bar === -1) {
      res = { hex: entry, alpha: 1, blend: 0 };
    } else {
      var parts = entry.split('|');
      res = {
        hex: parts[0] || '#ffffff',
        alpha: parseFloat(parts[1]) || 1,
        blend: parseInt(parts[2], 10) || 0
      };
    }
    _palCache[entry] = res;
    return res;
  }

  var _spriteMetaReady = false;
  var _spriteLowSkip = [];
  var _spriteGlowSkip = [];
  var _spritePulse = [];
  var _spriteSpin = [];
  var _spriteSym = [];
  var _spriteActiveRing = [];
  var _spriteRodBall = [];
  var _spritePadGlow = [];
  var _spriteOrbGlow = [];
  var _spriteNeedSolid = [];

  function _ensureSpriteMeta(LD) {
    if (_spriteMetaReady || !LD || !LD.names) return;
    _spriteMetaReady = true;
    var names = LD.names;
    for (var i = 0; i < names.length; i++) {
      var sn = names[i] || '';
      _spriteLowSkip[i] = _isSkippedInLowDetail(sn);
      _spriteGlowSkip[i] = _isGlowSpriteName(sn);
      _spritePulse[i] = _isAudioPulseSprite(sn);
      _spriteSpin[i] = !!(sn && (sn.indexOf('sawblade_') === 0 || sn.indexOf('blade_') === 0 ||
        sn.indexOf('darkblade_') === 0 || sn.indexOf('d_cogwheel_') === 0 ||
        sn.indexOf('blackCogwheel_') === 0 || sn.indexOf('d_wheel_') === 0 ||
        sn.indexOf('d_cartwheel_') === 0 || sn.indexOf('d_spikewheel_') === 0));
      _spriteSym[i] = (sn === 'sawblade_01_001.png' || sn === 'd_wheel_01_001.png') ? 2
        : ((sn === 'd_cogwheel_01_001.png' || sn === 'blackCogwheel_01_001.png' ||
            sn === 'blackCogwheel_01_color_001.png' || sn === 'blade_01_001.png' ||
            sn === 'blade_b_01_001.png' || sn === 'darkblade_01_001.png' ||
            sn === 'd_cartwheel_01_001.png' || sn === 'd_spikewheel_01_001.png') ? 4 : 0);
      _spriteActiveRing[i] = _isActiveRingSprite(sn);
      _spriteRodBall[i] = ROD_BALL_RECTS[sn] || null;
      _spritePadGlow[i] = _getPadGlowColor(sn);
      _spriteOrbGlow[i] = _getOrbGlowColor(sn);
      _spriteNeedSolid[i] = (sn && sn.indexOf('slope') === -1)
        ? ((sn.indexOf('blockOutline_01') === 0 || sn.indexOf('blockOutline_02') === 0 ||
            sn.indexOf('blockOutline_03') === 0 || sn.indexOf('blockOutline_04') === 0 ||
            sn.indexOf('blockOutline_05') === 0 || sn.indexOf('blockOutline_06') === 0 ||
            sn.indexOf('lightsquare_01_') === 0) ? 2
          : ((sn.indexOf('square_') === 0 || sn.indexOf('plank_') === 0 ||
              sn.indexOf('block00') === 0 || sn.indexOf('d_bar_') === 0 ||
              sn.indexOf('d_smallbar_') === 0) ? 1 : 0))
        : 0;
    }
  }

  function _getOrBuildChunk(deco, cIdx, yTop, sh0, sh1, sh2, sh3, sh4, fgOnly) {
    var wantScale = lowDetail ? 0.5 : 1;
    if (_chunkScale !== wantScale) {
      _chunkPool = [];
      _chunkPoolCursor = 0;
      _chunkScale = wantScale;
    }
    var fgFlag = !!fgOnly;
    var slot = null;
    for (var pi = 0; pi < _chunkPool.length; pi++) {
      if (_chunkPool[pi].idx === cIdx && _chunkPool[pi].yTop === yTop && _chunkPool[pi].fg === fgFlag) return _chunkPool[pi].cv;
    }
    if (_chunkPool.length < CHUNK_POOL_SIZE) {
      var newCv = document.createElement('canvas');
      newCv.width = Math.round(CHUNK_W * _chunkScale);
      newCv.height = Math.round(CHUNK_H * _chunkScale);
      var newCtx = newCv.getContext('2d');
      if (!newCtx) return null;
      if (newCtx.imageSmoothingEnabled !== undefined) newCtx.imageSmoothingEnabled = !lowDetail;
      slot = { idx: cIdx, yTop: yTop, fg: fgFlag, cv: newCv, ctx: newCtx };
      _chunkPool.push(slot);
    } else {
      slot = _chunkPool[_chunkPoolCursor % CHUNK_POOL_SIZE];
      _chunkPoolCursor++;
      slot.idx = cIdx;
      slot.yTop = yTop;
      slot.fg = fgFlag;
      slot.ctx.setTransform(1, 0, 0, 1, 0, 0);
      slot.ctx.clearRect(0, 0, slot.cv.width, slot.cv.height);
    }
    var cv = slot.cv;
    var cctx = slot.ctx;
    cctx.setTransform(_chunkScale, 0, 0, _chunkScale, 0, 0);

    var LD = window.LEVEL_DECO;
    var isCustomSp = !!(deco && deco.sprites);
    var spArr = isCustomSp ? deco.sprites : LD.sprites;
    if (!isCustomSp) _ensureSpriteMeta(LD);
    var hasDyn = !!(deco._dyn && ((deco.moves && deco.moves.length) || (deco.alphas && deco.alphas.length) || (deco.toggles && deco.toggles.length) || (deco.scales && deco.scales.length)));
    var extraLDMC = !!(window.MenuPause && MenuPause.getOption && MenuPause.getOption('extraLDM'));
    var isHeavyLowC = lowDetail && isCustomSp && ((deco.totalDeco || 0) > 3000);
    var lowMinDecoC = 24;
    var layers = deco.layers || [];
    var x0 = cIdx * CHUNK_W;
    var minX = x0 - 192;
    var maxX = x0 + CHUNK_W + 192;

    cctx.fillStyle = 'rgba(0, 4, 22, 0.55)';
    for (var li = 0; li < layers.length; li++) {
      if (deco.layerZs) {
        var lzC = deco.layerZs[li];
        if (fgFlag ? (lzC < 4000) : (lzC >= 4000)) continue;
      } else if (fgFlag) {
        continue;
      }
      var seg = layers[li];
      if (!seg || seg.length < 6) continue;
      var start = _findStartIdx(seg, minX);
      for (var k = start * 6; k < seg.length; k += 6) {
        var wx = seg[k];
        if (wx > maxX) break;
        if (wx < minX) continue;
        var wy = seg[k + 1];
        var si = seg[k + 2];
        var rot = seg[k + 3];
        var fl = seg[k + 4];
        var sc = seg[k + 5];
        var sp = spArr[si];
        if (!sp) continue;
        var isGameplayC = !!(fl & 65536);
        var isHeavyQualLowC = (!lowDetail && isCustomSp && textureQuality === 'low' && (deco.totalDeco || 0) > 6000);
        if (isHeavyQualLowC && !isGameplayC && ((fl & 32768) || (fl & 131072))) continue;
        if (noGlowFade && isCustomSp && deco.glowSp && deco.glowSp[si]) continue;
        if (noGlowFade && !isCustomSp && _spriteGlowSkip[si]) continue;
        if (lowDetail && isCustomSp) {
          /* Low Detail online: bo k103 High Detail, detail sub-sprite, radial glow, foreground deco;
             voi map nang (>600 deco) hoac Extra LDM chi giu 100% vat the gameplay sach gon sieu muot */
          if ((fl & 32768) || (fl & 131072)) continue;
          if (deco.glowSp && deco.glowSp[si]) continue;
          if (!isGameplayC && (extraLDMC || isHeavyLowC || fgFlag)) continue;
        }
        /* Tach rieng sprite dong, sprite kenh mau doi live (chi khi !lowDetail) & sprite additive glow khoi Chunk Cache tinh */
        var cObjKey = li + '_' + (k / 6);
        var isCustAnim = isCustomSp && (lowDetail
          ? (isGameplayC && deco.pulseSp && deco.pulseSp[si])
          : ((deco.spinSp && deco.spinSp[si]) || (deco.pulseSp && deco.pulseSp[si]) || (!noGlowFade && deco.glowSp && deco.glowSp[si])));
        var isLiveColC = !lowDetail && isCustomSp && !!(deco.lockCh && deco.lockCh[cObjKey]);
        if (isCustAnim || isLiveColC || (!isCustomSp && ((lowDetail && _spriteLowSkip[si]) || _spritePulse[si] || (!lowDetail && _spriteSpin[si]))) || (hasDyn && deco._dyn[cObjKey])) {
          continue;
        }
        var img = (sp[0] === 4) ? sh4 : ((sp[0] === 3) ? sh3 : ((sp[0] === 2) ? sh2 : (sp[0] ? sh1 : sh0)));
        if (!img) continue;
        var ss = img._sheetScale || 1;
        var fx, fy;
        if (sc < 0) {
          var psc = -sc;
          fx = 0.4 * ((psc >> 12) / 100);
          fy = 0.4 * ((psc & 4095) / 100);
        } else {
          fx = fy = 0.4 * (sc / 100);
        }
        var sw = sp[3], sh_h = sp[4], srot = sp[5];
        var dw = sw * fx, dh = sh_h * fy;
        var maxD = Math.max(dw, dh);
        if (isHeavyQualLowC && !isGameplayC && maxD < 8) continue;
        if (lowDetail && isCustomSp && !isGameplayC && maxD < lowMinDecoC) continue;
        var cx = wx - x0 + sp[6] * fx;
        var cy = wy - yTop - sp[7] * fy;
        if (cy + maxD < 0 || cy - maxD > CHUNK_H) continue;

        var needSolid = isCustomSp ? 0 : _spriteNeedSolid[si];
        var symN = isCustomSp ? ((lowDetail && !isGameplayC) ? 0 : ((deco.symSp && deco.symSp[si]) || 0)) : _spriteSym[si];

        var colIdx = (fl >> 3) & 0x3ff;
        var palRaw = (colIdx > 0 && deco.palette && deco.palette[colIdx - 1]) ? deco.palette[colIdx - 1] : null;
        var pal = palRaw ? _parsePalEntry(palRaw) : null;
        if (pal && pal.blend) {
          if (pal.hex === '#000000') continue;
          if (!noGlowFade && isCustomSp) continue;
        }
        var wPairC = (deco.warps && deco.warps[cObjKey]) ? deco.warps[cObjKey] : null;
        if (!rot && !wPairC && !(fl & 7) && !pal && !srot && !symN) {
          if (needSolid) {
            if (needSolid === 2) {
              var sfw = 60 * fx, sfh = 60 * fy;
              cctx.fillRect((wx - x0) - sfw / 2 + 0.5, (wy - yTop) - sfh / 2 + 0.5, sfw - 1, sfh - 1);
            } else {
              cctx.fillRect(cx - dw / 2 + 0.5, cy - dh / 2 + 0.5, dw - 1, dh - 1);
            }
          }
          cctx.drawImage(img, sp[1] * ss, sp[2] * ss, sw * ss, sh_h * ss, cx - dw / 2, cy - dh / 2, dw, dh);
          continue;
        }
        cctx.save();
        if (pal) {
          if (pal.alpha < 0.99) cctx.globalAlpha = pal.alpha;
          if (!noGlowFade && pal.blend) cctx.globalCompositeOperation = 'lighter';
        }
        /* Ap dung spriteOffset (sp[6], sp[7]) trong he toa do local SAU khi xoay/lat/warp de cong ngang va deco xoay khop chinh xac */
        cctx.translate(wx - x0, wy - yTop);
        if (wPairC) {
          var rxC = wPairC[0] * Math.PI / 180;
          var ryC = wPairC[1] * Math.PI / 180;
          cctx.transform(Math.cos(ryC), Math.sin(ryC), -Math.sin(rxC), Math.cos(rxC), 0, 0);
        } else if (rot) {
          cctx.rotate(rot * Math.PI / 180);
        }
        if ((fl & 1) || (fl & 2)) cctx.scale((fl & 1) ? -1 : 1, (fl & 2) ? -1 : 1);
        if (needSolid === 2) {
          var sfw2 = 60 * fx, sfh2 = 60 * fy;
          cctx.fillStyle = 'rgba(0, 4, 22, 0.55)';
          cctx.fillRect(-sfw2 / 2 + 0.5, -sfh2 / 2 + 0.5, sfw2 - 1, sfh2 - 1);
        }
        if (symN > 1) {
          /* Luoi cua nua vong (sawblade_01: 2x) hoac 1/4 vong (blade_01: 4x) -> ve du 360 do */
          var symStep = (Math.PI * 2) / symN;
          var symImg = (fl & 4) ? _getBlackGlowCanvas(si, sp, img) : ((pal && pal.hex !== '#ffffff') ? _getTintedSpriteCanvas(si, sp, img, pal.hex) : null);
          for (var syi = 0; syi < symN; syi++) {
            cctx.save();
            if (syi > 0) cctx.rotate(syi * symStep);
            if (sp[6] || sp[7]) cctx.translate(sp[6] * fx, -sp[7] * fy);
            if (symImg) {
              cctx.drawImage(symImg, -dw / 2, -dh / 2, dw, dh);
            } else if (srot) {
              cctx.rotate(-Math.PI / 2);
              cctx.drawImage(img, sp[1] * ss, sp[2] * ss, sh_h * ss, sw * ss, -dh / 2, -dw / 2, dh, dw);
            } else {
              cctx.drawImage(img, sp[1] * ss, sp[2] * ss, sw * ss, sh_h * ss, -dw / 2, -dh / 2, dw, dh);
            }
            cctx.restore();
          }
          cctx.restore();
          continue;
        }
        if (sp[6] || sp[7]) cctx.translate(sp[6] * fx, -sp[7] * fy);
        if (needSolid === 1) {
          cctx.fillStyle = 'rgba(0, 4, 22, 0.55)';
          cctx.fillRect(-dw / 2 + 0.5, -dh / 2 + 0.5, dw - 1, dh - 1);
        }
        if (fl & 4) {
          var bgc = _getBlackGlowCanvas(si, sp, img);
          if (bgc) {
            cctx.drawImage(bgc, -dw / 2, -dh / 2, dw, dh);
            cctx.restore();
            continue;
          }
        }
        if (pal && pal.hex !== '#ffffff') {
          var tcv = _getTintedSpriteCanvas(si, sp, img, pal.hex);
          if (tcv) {
            cctx.drawImage(tcv, -dw / 2, -dh / 2, dw, dh);
            cctx.restore();
            continue;
          }
        }
        if (srot) {
          cctx.rotate(-Math.PI / 2);
          cctx.drawImage(img, sp[1] * ss, sp[2] * ss, sh_h * ss, sw * ss, -dh / 2, -dw / 2, dh, dw);
        } else {
          cctx.drawImage(img, sp[1] * ss, sp[2] * ss, sw * ss, sh_h * ss, -dw / 2, -dh / 2, dw, dh);
        }
        cctx.restore();
      }
    }

    return cv;
  }

  var _DEFAULT_DECO_SHEETS = ['GJ_GameSheet-hd.png', 'GJ_GameSheet02-hd.png', 'PixelSheet_01-hd.png', 'FireSheet_01-hd.png', 'GJ_ParticleSheet-hd.png'];

  /* GD 2.2 Gradient Trigger (id 2903): fullscreen sky gradient hoac vertex-mode polygon noi 4 group dinh */
  function _drawGradients(camX, camY, fgPass) {
    if (lowDetail || !window.LevelManager || !LevelManager.getActiveGradients) return;
    var active = LevelManager.getActiveGradients();
    var list = [];
    for (var gk in active) {
      if (!active.hasOwnProperty(gk)) continue;
      var g = active[gk];
      var lay = g[2] || 1;
      if (fgPass ? (lay < 7) : (lay >= 7)) continue;
      list.push(g);
    }
    if (!list.length) return;
    list.sort(function (a, b) { return (a[2] - b[2]) || (a[0] - b[0]) || (a[1] - b[1]); });

    var z = (camZoom && camZoom > 0.1) ? camZoom : 1.0;
    var viewL = Math.floor((W / 2) - (W / 2) / z) - 24;
    var viewR = Math.ceil((W / 2) + (W / 2) / z) + 24;
    var viewT = Math.floor((H / 2) - (H / 2) / z) - 24;
    var viewB = Math.ceil((H / 2) + (H / 2) / z) + 24;

    function _gradCol(chId) {
      if (!chId) return { hex: '#ffffff', alpha: 1 };
      if (chId === 1000 || chId === 1001) {
        var cc = LevelManager.getColorsAt ? LevelManager.getColorsAt(camX + (GC.PLAYER_X || 104)) : null;
        return { hex: cc ? (chId === 1001 ? cc.gnd : cc.bg) : '#000000', alpha: 1 };
      }
      var lc = LevelManager.getLiveColor ? LevelManager.getLiveColor(chId) : null;
      return lc ? { hex: lc.hex || '#ffffff', alpha: lc.alpha !== undefined ? lc.alpha : 1 } : { hex: '#ffffff', alpha: 1 };
    }

    function _hexToRGBA(hex, a) {
      var s = String(hex || '#ffffff');
      var alpha = Math.max(0, Math.min(1, a)).toFixed(3);
      if (s.indexOf('rgb(') === 0 || s.indexOf('rgba(') === 0) {
        var m = s.match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
        if (m) return 'rgba(' + m[1] + ',' + m[2] + ',' + m[3] + ',' + alpha + ')';
      }
      var n = parseInt(s.replace('#', ''), 16);
      if (isNaN(n)) n = 0xffffff;
      return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + alpha + ')';
    }

    for (var i = 0; i < list.length; i++) {
      var gr = list[i];
      var vMode = gr[3];
      var c1 = _gradCol(gr[5]);
      var c2 = _gradCol(gr[6] || gr[5]);
      if (c1.alpha <= 0.01 && c2.alpha <= 0.01) continue;
      var rgba1 = _hexToRGBA(c1.hex, c1.alpha);
      var rgba2 = _hexToRGBA(c2.hex, c2.alpha);
      var useBlend = !noGlowFade && !!gr[12];
      try {
        ctx.save();
        if (useBlend) ctx.globalCompositeOperation = 'lighter';
        if (!vMode) {
          /* Fullscreen gradient */
          if (rgba1 === rgba2) {
            ctx.fillStyle = rgba1;
          } else {
            var rad = ((gr[11] || 0) * Math.PI) / 180;
            var gx0 = W / 2 - Math.cos(rad) * W * 0.6;
            var gy0 = H / 2 - Math.sin(rad) * H * 0.6;
            var gx1 = W / 2 + Math.cos(rad) * W * 0.6;
            var gy1 = H / 2 + Math.sin(rad) * H * 0.6;
            var lg = ctx.createLinearGradient(gx0, gy0, gx1, gy1);
            lg.addColorStop(0, rgba1);
            lg.addColorStop(1, rgba2);
            ctx.fillStyle = lg;
          }
          ctx.fillRect(viewL, viewT, viewR - viewL, viewB - viewT);
        } else if (LevelManager.getGroupCenterPos) {
          /* Vertex mode: BL=gr[7], BR=gr[8], TL=gr[9], TR=gr[10] */
          var pBL = LevelManager.getGroupCenterPos(gr[7]);
          var pBR = LevelManager.getGroupCenterPos(gr[8]);
          var pTL = LevelManager.getGroupCenterPos(gr[9]);
          var pTR = LevelManager.getGroupCenterPos(gr[10]);
          var pts = [];
          if (pBL) pts.push(pBL);
          if (pBR) pts.push(pBR);
          if (pTR) pts.push(pTR);
          if (pTL) pts.push(pTL);
          if (pts.length >= 3) {
            var minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
            for (var pi = 0; pi < pts.length; pi++) {
              var sx = pts[pi].x - camX, sy = pts[pi].y - camY;
              if (sx < minX) minX = sx; if (sx > maxX) maxX = sx;
              if (sy < minY) minY = sy; if (sy > maxY) maxY = sy;
            }
            if (maxX >= viewL && minX <= viewR && maxY >= viewT && minY <= viewB) {
              ctx.beginPath();
              ctx.moveTo(pts[0].x - camX, pts[0].y - camY);
              for (var pi2 = 1; pi2 < pts.length; pi2++) {
                ctx.lineTo(pts[pi2].x - camX, pts[pi2].y - camY);
              }
              ctx.closePath();
              if (rgba1 === rgba2) {
                ctx.fillStyle = rgba1;
              } else {
                var lg2 = ctx.createLinearGradient(minX, maxY, minX, minY);
                lg2.addColorStop(0, rgba1);
                lg2.addColorStop(1, rgba2);
                ctx.fillStyle = lg2;
              }
              ctx.fill();
            }
          }
        }
        ctx.restore();
      } catch (eG) {
        try { ctx.restore(); } catch (eG2) {}
      }
    }
  }

  var _shCv = null, _shCtx = null;
  var _shR = null, _shRCtx = null;
  var _shB = null, _shBCtx = null;
  var _vhsScanCv = null;

  function _ensureShaderBuffers() {
    var tw = Math.min((canvas && canvas.width) || W, 640);
    var th = Math.min((canvas && canvas.height) || H, 480);
    if (!_shCv) {
      _shCv = document.createElement('canvas');
      _shR = document.createElement('canvas');
      _shB = document.createElement('canvas');
      _shCtx = _shCv.getContext('2d');
      _shRCtx = _shR.getContext('2d');
      _shBCtx = _shB.getContext('2d');
    }
    if (_shCv.width !== tw || _shCv.height !== th) {
      _shCv.width = tw; _shCv.height = th;
      _shR.width = tw; _shR.height = th;
      _shB.width = tw; _shB.height = th;
    }
    if (!_vhsScanCv) {
      _vhsScanCv = document.createElement('canvas');
      _vhsScanCv.width = W; _vhsScanCv.height = H;
      var sctx = _vhsScanCv.getContext('2d');
      if (sctx) {
        sctx.fillStyle = 'rgba(0,0,0,0.13)';
        for (var sy = 0; sy < H; sy += 2) {
          sctx.fillRect(0, sy, W, 1);
        }
        /* Subtle CRT edge vignette */
        var vg = sctx.createRadialGradient(W * 0.5, H * 0.5, H * 0.34, W * 0.5, H * 0.5, W * 0.68);
        vg.addColorStop(0, 'rgba(0,0,0,0)');
        vg.addColorStop(1, 'rgba(0,0,0,0.22)');
        sctx.fillStyle = vg;
        sctx.fillRect(0, 0, W, H);
      }
    }
    return { w: tw, h: th };
  }

  function _drawShaderPostProcess(frame, isPaused) {
    if (lowDetail || !canvas || !window.LevelManager || !LevelManager.getShaderState) return;
    var sh = LevelManager.getShaderState();
    if (!sh || !sh.active) return;

    var tTick = isPaused ? _playAnimTick : (frame || _playAnimTick || 0);
    var hasVHS = (Math.abs(sh.cgStr) >= 0.04 || Math.abs(sh.cgRgb) >= 0.15);
    var hasGlitch = (Math.abs(sh.cgStr) >= 0.04 || Math.abs(sh.glStr) > 0.005);
    var rgbShift = Math.min(5.0, Math.abs(sh.cgRgb || 0) * 4.5 + Math.abs(sh.chrX || 0) * 6.0);
    var rgbShiftY = Math.min(4.0, Math.abs(sh.chrY || 0) * 5.0);

    try {
      ctx.save();

      /* 1. Chromatic Aberration / VHS RGB Fringe (non-destructive: works on all browsers/Gecko/KaiOS without green-screen risk) */
      if (rgbShift >= 0.45 || rgbShiftY >= 0.45 || hasGlitch) {
        var buf = _ensureShaderBuffers();
        var bw = buf.w, bh = buf.h;
        if (_shCtx) {
          _shCtx.globalCompositeOperation = 'source-over';
          _shCtx.clearRect(0, 0, bw, bh);
          _shCtx.drawImage(canvas, 0, 0, canvas.width, canvas.height, 0, 0, bw, bh);

          /* VHS horizontal glitch tear strips */
          if (hasGlitch) {
            var gSpd = Math.max(1, Math.min(18, Math.abs(sh.cgSpd || sh.glSpd || 20) * 0.14));
            var gStep = Math.floor(tTick * gSpd * 0.2);
            var gAmp = Math.min(8, Math.max(1.5, (Math.abs(sh.cgStr || 0) + Math.abs(sh.glStr || 0)) * 22));
            var nStrips = hasVHS ? 5 : 3;
            for (var gi = 0; gi < nStrips; gi++) {
              var h1 = Math.sin((gStep + 1) * 12.9898 + gi * 78.233) * 43758.5453;
              h1 = h1 - Math.floor(h1);
              var h2 = Math.sin((gStep + 1) * 39.3468 + gi * 11.135) * 24634.6345;
              h2 = h2 - Math.floor(h2);
              var h3 = Math.sin((gStep + 1) * 93.989 + gi * 67.345) * 19283.746;
              h3 = h3 - Math.floor(h3);
              if (h3 > 0.62) continue;
              var stripY = Math.floor(h1 * (H - 8));
              var stripH = 2 + Math.floor(h2 * 7);
              var stripDx = ((h3 / 0.62) * 2 - 1) * gAmp;
              var sySrc = Math.floor((stripY / H) * bh);
              var shSrc = Math.max(1, Math.floor((stripH / H) * bh));
              ctx.drawImage(_shCv, 0, sySrc, bw, shSrc, stripDx, stripY, W, stripH);
            }
            /* Re-capture torn frame for chromatic split */
            if (rgbShift >= 0.45 || rgbShiftY >= 0.45) {
              _shCtx.globalCompositeOperation = 'source-over';
              _shCtx.clearRect(0, 0, bw, bh);
              _shCtx.drawImage(canvas, 0, 0, canvas.width, canvas.height, 0, 0, bw, bh);
            }
          }

          if ((rgbShift >= 0.45 || rgbShiftY >= 0.45) && _shRCtx && _shBCtx) {
            var jitt = hasVHS ? (Math.sin(tTick * 0.55) * 0.55 * Math.min(1, Math.abs(sh.cgStr || 0.15) * 4)) : 0;
            var dx = rgbShift + jitt;
            var dy = rgbShiftY;

            _shRCtx.globalCompositeOperation = 'source-over';
            _shRCtx.clearRect(0, 0, bw, bh);
            _shRCtx.drawImage(_shCv, 0, 0);
            _shRCtx.globalCompositeOperation = 'multiply';
            _shRCtx.fillStyle = '#ff2828';
            _shRCtx.fillRect(0, 0, bw, bh);
            _shRCtx.globalCompositeOperation = 'source-over';

            _shBCtx.globalCompositeOperation = 'source-over';
            _shBCtx.clearRect(0, 0, bw, bh);
            _shBCtx.drawImage(_shCv, 0, 0);
            _shBCtx.globalCompositeOperation = 'multiply';
            _shBCtx.fillStyle = '#00e8ff';
            _shBCtx.fillRect(0, 0, bw, bh);
            _shBCtx.globalCompositeOperation = 'source-over';

            /* Non-destructive screen blend of shifted Red & Cyan VHS fringes over intact full-color scene */
            ctx.globalCompositeOperation = 'screen';
            ctx.globalAlpha = 0.28;
            ctx.drawImage(_shR, 0, 0, bw, bh, -dx, -dy, W, H);
            ctx.drawImage(_shB, 0, 0, bw, bh, dx, dy, W, H);
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = 'source-over';
          }
        }
      }

      /* 2. VHS Scanlines + Drifting Tape Tracking Bar + Static Dashes */
      if (hasVHS) {
        if (_vhsScanCv) {
          ctx.drawImage(_vhsScanCv, 0, 0, W, H);
        }
        var trackY = ((tTick * 0.65) % (H + 28)) - 14;
        ctx.fillStyle = 'rgba(255,255,255,0.09)';
        ctx.fillRect(0, trackY, W, 6);
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.fillRect(0, trackY + 6, W, 2);
        var nSeed = Math.floor(tTick * 0.5);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        for (var ni = 0; ni < 10; ni++) {
          var nx = ((nSeed * 73 + ni * 137) % W);
          var ny = trackY + ((nSeed * 19 + ni * 31) % 6);
          var nw = 4 + ((nSeed + ni * 17) % 14);
          ctx.fillRect(nx, ny, nw, 1);
        }
        /* Subtle horizontal VHS noise flecks across frame */
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        for (var fi2 = 0; fi2 < 6; fi2++) {
          var fx = ((nSeed * 97 + fi2 * 191) % W);
          var fy = ((nSeed * 53 + fi2 * 83) % H);
          ctx.fillRect(fx, fy, 6 + (fi2 % 3) * 4, 1);
        }
      }

      /* 3. Grayscale (2919) / Sepia (2920) / Invert (2921) */
      if (sh.gray > 0.01) {
        ctx.globalCompositeOperation = 'saturation';
        ctx.fillStyle = 'rgba(128,128,128,' + Math.max(0, Math.min(1, sh.gray)).toFixed(2) + ')';
        ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'source-over';
      }
      if (sh.sepia > 0.01) {
        var sa = Math.max(0, Math.min(1, sh.sepia));
        ctx.globalCompositeOperation = 'saturation';
        ctx.fillStyle = 'rgba(128,128,128,' + (sa * 0.85).toFixed(2) + ')';
        ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = 'rgba(255,224,180,' + (sa * 0.55).toFixed(2) + ')';
        ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'source-over';
      }
      if (sh.invert > 0.01) {
        ctx.globalCompositeOperation = 'difference';
        ctx.globalAlpha = Math.max(0, Math.min(1, sh.invert));
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }

      /* 4. Edit Color (2923): exact RGB channel multiply (e.g. L1ke a dr3am fade-in, RGB flashes, warm golden VHS tint) */
      if (Math.abs(sh.cR - 1) > 0.01 || Math.abs(sh.cG - 1) > 0.01 || Math.abs(sh.cB - 1) > 0.01) {
        var mr = Math.max(0, Math.min(1, sh.cR));
        var mg = Math.max(0, Math.min(1, sh.cG));
        var mb = Math.max(0, Math.min(1, sh.cB));
        if (mr < 0.995 || mg < 0.995 || mb < 0.995) {
          ctx.globalCompositeOperation = 'multiply';
          ctx.fillStyle = 'rgb(' + Math.round(mr * 255) + ',' + Math.round(mg * 255) + ',' + Math.round(mb * 255) + ')';
          ctx.fillRect(0, 0, W, H);
          ctx.globalCompositeOperation = 'source-over';
        }
        if (sh.cR > 1.05 || sh.cG > 1.05 || sh.cB > 1.05) {
          var br = Math.max(0, Math.min(1, (sh.cR - 1) * 0.35));
          var bg = Math.max(0, Math.min(1, (sh.cG - 1) * 0.35));
          var bb = Math.max(0, Math.min(1, (sh.cB - 1) * 0.35));
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = 'rgb(' + Math.round(br * 255) + ',' + Math.round(bg * 255) + ',' + Math.round(bb * 255) + ')';
          ctx.fillRect(0, 0, W, H);
          ctx.globalCompositeOperation = 'source-over';
        }
      }

      ctx.restore();
    } catch (eSh) {
      try { ctx.restore(); } catch (eSh2) {}
    }
  }

  function _drawDecoLayers(deco, camX, camY, fgPass) {
    var isFg = !!fgPass;
    if (isFg && (lowDetail || !deco || !deco.layerZs)) return false;
    var LD = window.LEVEL_DECO;
    var isOnlineCustom = !!(deco && deco.sprites);
    /* Low Detail tren map online (>600 deco) hoac Extra LDM: bo han deco nang, chuyen sang Layout gameplay sieu muot */
    if (lowDetail && isOnlineCustom) {
      var extraLDMTop = !!(window.MenuPause && MenuPause.getOption && MenuPause.getOption('extraLDM'));
      if (extraLDMTop || (deco.totalDeco || 0) > 600) return false;
    }
    if ((!isOnlineCustom && (!LD || !LD.sprites)) || !window.Assets || !Assets.getSheetByName) return false;
    var sheets = (LD && LD.sheets) ? LD.sheets : _DEFAULT_DECO_SHEETS;
    var sh0 = Assets.getSheetByName(sheets[0]);
    var sh1 = Assets.getSheetByName(sheets[1]);
    var sh2 = sheets[2] ? Assets.getSheetByName(sheets[2]) : null;
    var sh3 = sheets[3] ? Assets.getSheetByName(sheets[3]) : null;
    var sh4 = Assets.getSheetByName('GJ_ParticleSheet-hd.png');
    if (!sh0 || !sh0.complete || !sh0.naturalWidth) return false;
    if (!sh1 || !sh1.complete || !sh1.naturalWidth) sh1 = null;
    if (!sh2 || !sh2.complete || !sh2.naturalWidth) sh2 = null;
    if (!sh3 || !sh3.complete || !sh3.naturalWidth) sh3 = null;
    if (!sh4 || !sh4.complete || !sh4.naturalWidth) sh4 = null;

    var z = (camZoom && camZoom > 0.1) ? camZoom : 1.0;
    var viewL = Math.floor((W / 2) - (W / 2) / z);
    var viewR = Math.ceil((W / 2) + (W / 2) / z);
    var fadeW = (noGlowFade || deco.noFadeAll) ? 0 : 22; /* Low quality / Low detail & map Don't Fade (iSpy/SUNSET): khong fade sat 2 mep */
    var edgeL = viewL + fadeW;
    var edgeR = viewR - fadeW;
    var enterMode = (noGlowFade || deco.noFadeAll) ? 55 : ((window.LevelManager && LevelManager.getEnterEffectAt)
      ? LevelManager.getEnterEffectAt(camX + W * 0.5) : 0);
    var edgesOnly = false;

    /* Dung chunk cache cho vung giua [edgeL..edgeR] bang 9-arg drawImage (khong can ctx.clip),
       2 mep sat vien [viewL..edgeL] va [edgeR..viewR] ve fade/enter effect khi !lowDetail */
    var sh1Ready = !!sh1;
    var sh2Ready = !!sh2;
    var sh3Ready = !!sh3;
    var sh4Ready = !!sh4;
    if (_chunkDecoRef !== deco || _chunkSh1Ready !== sh1Ready || _chunkSh2Ready !== sh2Ready || _chunkSh3Ready !== sh3Ready || _chunkSh4Ready !== sh4Ready) {
      _clearDecoChunks();
      _chunkDecoRef = deco;
      _chunkSh1Ready = sh1Ready;
      _chunkSh2Ready = sh2Ready;
      _chunkSh3Ready = sh3Ready;
      _chunkSh4Ready = sh4Ready;
    }
    var cStart = Math.floor((camX + edgeL) / CHUNK_W);
    var cEnd = Math.floor((camX + edgeR) / CHUNK_W);
    var ySnap = lowDetail ? 128 : 96;
    var yTop = Math.floor((camY - 48) / ySnap) * ySnap;
    var drawY = Math.round(yTop - camY);
    var viewT = Math.floor((H / 2) - (H / 2) / z);
    var viewB = Math.ceil((H / 2) + (H / 2) / z);
    var gndLim = Math.ceil(GC.GROUND_Y - camY) + 4;
    if (viewB > gndLim) viewB = gndLim;
    function _blitStaticChunks() {
      for (var ci = cStart; ci <= cEnd; ci++) {
        if (ci < 0) continue;
        var chunkCv = _getOrBuildChunk(deco, ci, yTop, sh0, sh1, sh2, sh3, sh4, isFg);
        if (chunkCv) {
          var dx0 = Math.round(ci * CHUNK_W - camX);
          var sL = Math.max(edgeL, dx0);
          var sR = Math.min(edgeR, dx0 + CHUNK_W);
          var sW = sR - sL;
          var sT = Math.max(viewT, drawY);
          var sB = Math.min(viewB, drawY + CHUNK_H);
          var sH = sB - sT;
          if (sW > 0 && sH > 0) {
            ctx.drawImage(chunkCv, (sL - dx0) * _chunkScale, (sT - drawY) * _chunkScale, sW * _chunkScale, sH * _chunkScale, sL, sT, sW, sH);
          }
        }
      }
    }
    _ensureSpriteMeta(LD);
    var hasBgDynSplit = !lowDetail && !isFg && !!(deco.layerZs && deco._dyn && ((deco.moves && deco.moves.length) || (deco.alphas && deco.alphas.length) || (deco.toggles && deco.toggles.length)));
    if (!hasBgDynSplit) {
      _blitStaticChunks();
    }
    edgesOnly = true;
    var hasDyn2 = !!(deco._dyn && ((deco.moves && deco.moves.length) || (deco.alphas && deco.alphas.length) || (deco.toggles && deco.toggles.length) || (deco.scales && deco.scales.length)));
    var isPracPulse = !!(window.LevelManager && LevelManager.isPracticeMode && LevelManager.isPracticeMode());
    var isMusicActive = !!(window.AudioManager && AudioManager.isPlaying && AudioManager.isPlaying());
    var audioPulse = isPracPulse
      ? 0.43
      : ((isMusicActive || _frozenAudioPulse > 0.005)
        ? _frozenAudioPulse
        : (0.28 + 0.28 * Math.sin(_playAnimTick * 0.14)));
    var minX = camX + viewL - (hasDyn2 ? (lowDetail ? 120 : 240) : 28);
    var maxX = camX + viewR + (hasDyn2 ? (lowDetail ? 120 : 240) : 28);

    /* Fast-path cho Low detail: chi duyet danh sach Ring / Pulse / RodBall da lap chi muc san (~2-6 cai tren man) thay vi quet 250 sprite moi frame */
    if (lowDetail && !hasDyn2 && !deco.sprites) {
      if (!deco._pulseList) {
        var pArr = [];
        var rLayers = deco.layers || [];
        for (var rli = 0; rli < rLayers.length; rli++) {
          var rSeg = rLayers[rli];
          if (!rSeg || rSeg.length < 6) continue;
          for (var rk = 0; rk < rSeg.length; rk += 6) {
            var rsi = rSeg[rk + 2];
            if (_spritePulse[rsi] || _spriteRodBall[rsi]) {
              pArr.push(rSeg[rk], rSeg[rk + 1], rsi, rSeg[rk + 3], rSeg[rk + 4], rSeg[rk + 5]);
            }
          }
        }
        deco._pulseList = pArr;
      }
      var pList = deco._pulseList;
      var pSc = 0.72 + audioPulse * 0.65;
      for (var ri = 0; ri < pList.length; ri += 6) {
        var rwx = pList[ri];
        if (rwx < minX || rwx > maxX) continue;
        var rsi2 = pList[ri + 2];
        var rsp = LD.sprites[rsi2];
        if (!rsp) continue;
        var rBaseF = 0.4 * (pList[ri + 5] / 100);
        var rRod = _spriteRodBall[rsi2];
        if (rRod) {
          var rdh0 = rsp[4] * rBaseF;
          var rcx0 = rwx - camX + rsp[6] * rBaseF;
          var rcy0 = pList[ri + 1] - camY - rsp[7] * rBaseF;
          if (rcy0 + rdh0 < -40 || rcy0 - rdh0 > H + 40) continue;
          var rRot0 = pList[ri + 3];
          var rFl0 = pList[ri + 4];
          var rbSz0 = rRod[2] * rBaseF * (0.18 + audioPulse * 0.62);
          if (!rRot0 && !(rFl0 & 3)) {
            _drawRodBall(sh0, rRod, rcx0, rcy0 - rdh0 / 2 - 2 * rBaseF, rbSz0);
          } else {
            ctx.save();
            ctx.translate(rcx0, rcy0);
            if (rRot0) ctx.rotate(rRot0 * Math.PI / 180);
            if ((rFl0 & 1) || (rFl0 & 2)) ctx.scale((rFl0 & 1) ? -1 : 1, (rFl0 & 2) ? -1 : 1);
            _drawRodBall(sh0, rRod, 0, -rdh0 / 2 - 2 * rBaseF, rbSz0);
            ctx.restore();
          }
          continue;
        }
        var rImg = (rsp[0] === 3) ? sh3 : ((rsp[0] === 2) ? sh2 : (rsp[0] ? sh1 : sh0));
        if (!rImg) continue;
        var rss = rImg._sheetScale || 1;
        var rf = rBaseF * pSc;
        var rdw = rsp[3] * rf, rdh = rsp[4] * rf;
        var rcx = rwx - camX + rsp[6] * rf;
        var rcy = pList[ri + 1] - camY - rsp[7] * rf;
        if (rcy + rdh < -40 || rcy - rdh > H + 40) continue;
        var rRot = pList[ri + 3];
        var rFl = pList[ri + 4];
        if (!rsp[5] && !rRot && !(rFl & 3)) {
          ctx.drawImage(rImg, rsp[1] * rss, rsp[2] * rss, rsp[3] * rss, rsp[4] * rss, rcx - rdw / 2, rcy - rdh / 2, rdw, rdh);
        } else {
          ctx.save();
          ctx.translate(rcx, rcy);
          if (rRot) ctx.rotate(rRot * Math.PI / 180);
          if ((rFl & 1) || (rFl & 2)) ctx.scale((rFl & 1) ? -1 : 1, (rFl & 2) ? -1 : 1);
          if (rsp[5]) {
            ctx.rotate(-Math.PI / 2);
            ctx.drawImage(rImg, rsp[1] * rss, rsp[2] * rss, rsp[4] * rss, rsp[3] * rss, -rdh / 2, -rdw / 2, rdh, rdw);
          } else {
            ctx.drawImage(rImg, rsp[1] * rss, rsp[2] * rss, rsp[3] * rss, rsp[4] * rss, -rdw / 2, -rdh / 2, rdw, rdh);
          }
          ctx.restore();
        }
      }
      return true;
    }

    var layers = deco.layers || [];
    var midMinWX = camX + edgeL + 14;
    var midMaxWX = camX + edgeR - 14;
    var padTick = _playAnimTick;
    var isCustomSp2 = !!(deco && deco.sprites);
    var extraLDM = !!(window.MenuPause && MenuPause.getOption && MenuPause.getOption('extraLDM'));
    var isHeavyLow = lowDetail && isCustomSp2 && ((deco.totalDeco || 0) > 3000);
    var lowOnlyGameplay = lowDetail && isCustomSp2 && (extraLDM || isHeavyLow);
    var lowMinDeco = 24;
    var lowDecoBudget = 16;
    var lowDecoDrawn = 0;
    var lowOffLiveDrawn = 0;
    var lowOffLiveBudget = 24;
    var spinDeg = (_playAnimTick * 4.2) % 360;

    /* Index tat ca group co Move/Follow/Lock (k58/k59/901/1347) theo tung layer de khong bao gio mat parallax (nhu nhom 2,3,4,6 trong iSpy!) */
    var idxGids = deco.movedGids || deco.lockGids;
    if (hasDyn2 && idxGids && !deco._lockByLayer) {
      var lbl = [];
      for (var lli = 0; lli < layers.length; lli++) lbl[lli] = {};
      for (var dk in deco._dyn) {
        if (!deco._dyn.hasOwnProperty(dk)) continue;
        var gArr = deco._dyn[dk];
        var us = dk.indexOf('_');
        var lIdx = parseInt(dk.substring(0, us), 10);
        var oIdx = parseInt(dk.substring(us + 1), 10);
        if (!lbl[lIdx]) continue;
        for (var gii = 0; gii < gArr.length; gii++) {
          var mg = gArr[gii];
          if (idxGids[mg]) {
            if (!lbl[lIdx][mg]) lbl[lIdx][mg] = [];
            lbl[lIdx][mg].push(oIdx * 6);
          }
        }
      }
      var lblArr = [];
      for (var lli2 = 0; lli2 < layers.length; lli2++) {
        var bks = [];
        for (var gk in lbl[lli2]) {
          if (lbl[lli2].hasOwnProperty(gk)) {
            bks.push({ gid: parseInt(gk, 10), items: lbl[lli2][gk] });
          }
        }
        lblArr[lli2] = bks;
      }
      deco._lockByLayer = lblArr;
    }

    /* Pre-index cac layer thuc su co vat the can ve live khi Low Detail (tranh quet 150 layer rong moi frame) */
    if (lowDetail && isCustomSp2 && !deco._lowLiveLay) {
      var lll = [];
      for (var lli3 = 0; lli3 < layers.length; lli3++) {
        var seg3 = layers[lli3];
        var hasAny = false;
        if (seg3 && seg3.length >= 6) {
          var isFg3 = !!(deco.layerZs && deco.layerZs[lli3] >= 4000);
          for (var k3 = 0; k3 < seg3.length; k3 += 6) {
            var fl3 = seg3[k3 + 4];
            if ((fl3 & 32768) || (fl3 & 131072)) continue;
            var si3 = seg3[k3 + 2];
            if (deco.glowSp && deco.glowSp[si3]) continue;
            var isGp3 = !!(fl3 & 65536);
            if (!isGp3 && (isFg3 || isHeavyLow)) continue;
            var isDyn3 = hasDyn2 ? !!(deco._dyn[lli3 + '_' + (k3 / 6)]) : false;
            if (isDyn3 || (isGp3 && deco.pulseSp && deco.pulseSp[si3])) {
              hasAny = true;
              break;
            }
          }
        }
        lll[lli3] = hasAny ? 1 : 0;
      }
      deco._lowLiveLay = lll;
    }

    var chunksBlitted = !hasBgDynSplit;
    for (var li = 0; li < layers.length; li++) {
      if (deco.layerZs) {
        var lzL = deco.layerZs[li];
        if (isFg ? (lzL < 4000) : (lzL >= 4000)) continue;
        if (!chunksBlitted && lzL >= 0) {
          _blitStaticChunks();
          chunksBlitted = true;
        }
      } else if (isFg) {
        continue;
      }
      if (lowDetail && isCustomSp2 && deco._lowLiveLay && !deco._lowLiveLay[li]) continue;
      var seg = layers[li];
      if (!seg || seg.length < 6) continue;
      var start = _findStartIdx(seg, minX);
      /* Collect only currently active & visible moved/locked buckets for this layer */
      var lkList = null;
      var lkMulti = false;
      var lkSeen = null;
      var lkBks = (deco._lockByLayer && deco._lockByLayer[li]) ? deco._lockByLayer[li] : null;
      if (lkBks && lkBks.length && window.LevelManager && LevelManager.getGroupOffsetById) {
        for (var bi = 0; bi < lkBks.length; bi++) {
          var bk = lkBks[bi];
          var goff = LevelManager.getGroupOffsetById(bk.gid);
          if (!goff) continue;
          var isLkGroup = !!(deco.lockGids && deco.lockGids[bk.gid]);
          if (isLkGroup ? (goff.dx === 0 && goff.dy === 0) : (Math.abs(goff.dx) < 120)) continue;
          if (LevelManager.getGroupAlphaById && LevelManager.getGroupAlphaById(bk.gid) <= 0.02) continue;
          if (!lkList) {
            lkList = bk.items;
          } else {
            if (!lkMulti) { lkList = lkList.slice(0); lkMulti = true; lkSeen = {}; }
            for (var bki = 0; bki < bk.items.length; bki++) lkList.push(bk.items[bki]);
          }
        }
      }
      var lkIdx = 0;
      var k = start * 6;
      while (true) {
        var fromLk = false;
        if (lkList && lkIdx < lkList.length) {
          k = lkList[lkIdx++];
          if (lkSeen) {
            if (lkSeen[k]) continue;
            lkSeen[k] = 1;
          }
          if (k >= start * 6 && seg[k] >= minX && seg[k] <= maxX) continue;
          fromLk = true;
        } else {
          if (lkList && lkIdx === lkList.length) {
            lkIdx++;
            k = start * 6;
          }
          if (k >= seg.length) break;
          if (seg[k] > maxX) break;
        }
        var wx = seg[k];
        var curK = k;
        if (!fromLk) k += 6;
        if (!fromLk && wx < minX) continue;
        var si = seg[curK + 2];
        var fl = seg[curK + 4];
        var isGameplay2 = !!(fl & 65536);
        var isHeavyOnlineQualLow = (!lowDetail && isCustomSp2 && textureQuality === 'low' && (deco.totalDeco || 0) > 6000);
        if (isHeavyOnlineQualLow && !isGameplay2) {
          if ((fl & 32768) || (fl & 131072)) continue; /* Bo k103 High Detail & detail sub-sprite tren map sieu nang khi Texture Quality: Low */
        }
        if (noGlowFade && isCustomSp2 && deco.glowSp && deco.glowSp[si]) continue;
        if (noGlowFade && !isCustomSp2 && _spriteGlowSkip[si]) continue;
        if (lowDetail && isCustomSp2) {
          if ((fl & 32768) || (fl & 131072)) continue;
          if (deco.glowSp && deco.glowSp[si]) continue;
          if (!isGameplay2 && (lowOnlyGameplay || isFg || lowDecoDrawn >= lowDecoBudget)) continue;
        }
        var isPulse = isCustomSp2 ? (lowDetail ? (isGameplay2 && !!(deco.pulseSp && deco.pulseSp[si])) : !!(deco.pulseSp && deco.pulseSp[si])) : _spritePulse[si];
        var isSpin = isCustomSp2 ? (!lowDetail && !!(deco.spinSp && deco.spinSp[si])) : (!lowDetail && _spriteSpin[si]);
        var rodBall = isCustomSp2 ? null : _spriteRodBall[si];
        var padGlow = (noGlowFade || extraLDM || isCustomSp2) ? null : _spritePadGlow[si];
        var orbGlow = (noGlowFade || extraLDM || isCustomSp2) ? null : _spriteOrbGlow[si];
        var objIdx = curK / 6;
        var objKey = li + '_' + objIdx;
        var isDyn = hasDyn2 ? !!(deco._dyn[objKey]) : false;
        var isGlowSp2 = !noGlowFade && isCustomSp2 && !!(deco.glowSp && deco.glowSp[si]);
        var lChId0 = (!lowDetail && isCustomSp2 && deco.lockCh) ? (deco.lockCh[objKey] || 0) : 0;
        var colIdx = (fl >> 3) & 0x3ff;
        var palRaw = (colIdx > 0 && deco.palette && deco.palette[colIdx - 1]) ? deco.palette[colIdx - 1] : null;
        var pal = palRaw ? _parsePalEntry(palRaw) : null;
        if (!lChId0 && pal && pal.blend && pal.hex === '#000000') continue;
        var isLiveDraw = isDyn || isGlowSp2 || !!lChId0 || (!noGlowFade && isCustomSp2 && !!(pal && pal.blend));
        if (!fromLk && edgesOnly && (noGlowFade || deco.noFadeAll || (wx >= midMinWX && wx <= midMaxWX)) && !isPulse && !isSpin && !rodBall && !padGlow && !orbGlow && !isLiveDraw) continue;
        var wy = seg[curK + 1];
        var gAlpha = 1;
        var gScX = 1, gScY = 1;
        if (isDyn && window.LevelManager) {
          if (LevelManager.getDecoGroupAlpha) {
            gAlpha = LevelManager.getDecoGroupAlpha(li, objIdx);
            if (gAlpha <= 0.02) continue;
          }
          if (LevelManager.getDecoGroupOffset) {
            var mOff = LevelManager.getDecoGroupOffset(li, objIdx);
            if (mOff) { wx += mOff.dx; wy += mOff.dy; }
          }
          if (LevelManager.applyDecoGroupScale) {
            var scP = LevelManager.applyDecoGroupScale(li, objIdx, wx, wy);
            if (scP) { wx = scP.x; wy = scP.y; gScX = scP.sx; gScY = scP.sy; }
          }
          if (LevelManager.applyDecoGroupOrbit) {
            var orbP = LevelManager.applyDecoGroupOrbit(li, objIdx, wx, wy);
            if (orbP) { wx = orbP.x; wy = orbP.y; }
          }
        }
        if (fromLk && (wx < minX - 240 || wx > maxX + 240)) continue;
        var gRot = (isDyn && window.LevelManager && LevelManager.getDecoGroupRot) ? LevelManager.getDecoGroupRot(li, objIdx) : 0;
        var rot = seg[curK + 3] + gRot + (isSpin ? spinDeg : 0);
        var sc = seg[curK + 5];
        var sp = isCustomSp2 ? deco.sprites[si] : LD.sprites[si];
        if (!sp) continue;
        if (!isCustomSp2 && lowDetail) {
          if (_spriteLowSkip[si]) continue;
          if (lowOffLiveDrawn >= lowOffLiveBudget) continue;
        }
        var img = (sp[0] === 4) ? sh4 : ((sp[0] === 3) ? sh3 : ((sp[0] === 2) ? sh2 : (sp[0] ? sh1 : sh0)));
        if (!img) continue;
        var ss2 = img._sheetScale || 1;

        var fx2, fy2;
        if (sc < 0) {
          var psc2 = -sc;
          fx2 = 0.4 * ((psc2 >> 12) / 100);
          fy2 = 0.4 * ((psc2 & 4095) / 100);
        } else {
          fx2 = fy2 = 0.4 * (sc / 100);
        }
        if (gScX !== 1 || gScY !== 1) {
          fx2 *= gScX;
          fy2 *= gScY;
        }
        var f = fy2;
        var sw = sp[3], sh_h = sp[4], srot = sp[5];
        var dw = sw * fx2;
        var dh = sh_h * fy2;
        if (dw < 1.2 && dh < 1.2) continue;
        if (isHeavyOnlineQualLow && !isGameplay2 && Math.max(dw, dh) < 8) continue;
        if (lowDetail && isCustomSp2 && !isGameplay2 && Math.max(dw, dh) < lowMinDeco) continue;
        var cx = wx - camX + sp[6] * fx2;
        var cy = wy - camY - sp[7] * fy2;
        var symN2 = isCustomSp2 ? (((lowDetail || isHeavyOnlineQualLow) && !isGameplay2) ? 0 : ((deco.symSp && deco.symSp[si]) || 0)) : _spriteSym[si];
        var halfSpan = Math.max(dw, dh) * (symN2 > 1 ? 1.05 : 0.72) + 8;
        if (cy + halfSpan < -60 || cy - halfSpan > H + 60) continue;
        if (cx + halfSpan < viewL || cx - halfSpan > viewR) continue;
        if (lowDetail && isCustomSp2 && !isGameplay2) lowDecoDrawn++;
        if (lowDetail && !isCustomSp2) lowOffLiveDrawn++;

        /* Tinh Enter/Fade Effect o 2 mep man hinh (giu gAlpha, ton trong co Don't Fade 8192 & Don't Enter 16384!) */
        var efAlpha = gAlpha;
        var efScale = 1;
        var efRot = 0;
        var isNoFade = !!(fl & 8192);
        var isNoEnter = !!(fl & 16384);
        if (enterMode !== 55 && fadeW > 0 && !isNoFade) {
          var edgeSpan = fadeW + 6;
          var eFactor = 1;
          if (cx > edgeR) {
            eFactor = 1 - (cx - edgeR) / edgeSpan;
            if (eFactor <= 0) {
              if (halfSpan <= 28) continue;
              eFactor = 0;
            }
          } else if (cx < edgeL) {
            eFactor = 1 - (edgeL - cx) / edgeSpan;
            if (eFactor <= 0) {
              if (halfSpan <= 28) continue;
              eFactor = 0;
            }
          } else if (edgesOnly && !isPulse && !isSpin && !rodBall && !padGlow && !orbGlow && !isLiveDraw) {
            continue;
          }
          if (eFactor <= 0.01) continue;
          efAlpha = gAlpha * eFactor;
          if (eFactor < 1 && enterMode && !isNoEnter) {
            var inv = 1 - eFactor;
            if (enterMode === 22 || enterMode === 56) cy += inv * 26;
            else if (enterMode === 23 || enterMode === 57) cy -= inv * 26;
            else if (enterMode === 24 || enterMode === 58) cx += inv * 24;
            else if (enterMode === 25 || enterMode === 59) cx -= inv * 24;
            else if (enterMode === 26) efScale = 0.25 + 0.75 * eFactor;
            else if (enterMode === 27) efScale = 1.7 - 0.7 * eFactor;
            else if (enterMode === 28) efRot = inv * 90;
          }
        } else if (edgesOnly && !isPulse && !isSpin && !rodBall && !padGlow && !orbGlow && !isLiveDraw) {
          if (cx >= edgeL && cx <= edgeR) continue;
        }
        if (isPulse) {
          efScale *= (0.72 + audioPulse * 0.65);
        }

        try {
          /* Fast-path: o giua man hinh, khong xoay, khong lat, khong to den -> ve thang */
          var needSolid = isCustomSp2 ? 0 : _spriteNeedSolid[si];
          var hasLivePal = false;
          if (lChId0 && window.LevelManager && LevelManager.getLiveColor) {
            var lCol = LevelManager.getLiveColor(lChId0);
            if (lCol) {
              hasLivePal = true;
              var lHex = lCol.hex || '#ffffff';
              var lHsv = (deco.hsvCh && deco.hsvCh[objKey]) ? deco.hsvCh[objKey] : null;
              if (lHsv && window.GDApi && GDApi.applyHSV) {
                var hk = lHex + '|' + lHsv;
                var hHex = _liveHsvCache[hk];
                if (!hHex) {
                  hHex = GDApi.applyHSV(lHex, lHsv);
                  _liveHsvCache[hk] = hHex;
                }
                lHex = hHex;
              }
              var lAlp = lCol.alpha !== undefined ? lCol.alpha : 1;
              if (lCol.blend && lHex === '#000000') continue;
              var lBld = (!noGlowFade && lCol.blend) ? 1 : 0;
              if (isGlowSp2) {
                lAlp = Math.min(lAlp, 0.62);
                lBld = 1;
              }
              pal = { hex: lHex, alpha: lAlp, blend: lBld };
            }
          }
          var useBlack = hasLivePal ? (pal && pal.hex === '#000000' && pal.alpha >= 0.99 && !pal.blend) : !!(fl & 4);
          var finalAlpha = efAlpha * (pal ? pal.alpha : 1);
          if (finalAlpha <= 0.01) continue;
          var wPairD = (deco.warps && deco.warps[objKey]) ? deco.warps[objKey] : null;
          if (finalAlpha >= 0.99 && efScale === 1 && !efRot && !rot && !wPairD && !(fl & 3) && !useBlack && (!pal || (pal.hex === '#ffffff' && !pal.blend)) && !srot && !symN2) {
            if (!edgesOnly || (!rodBall && !padGlow && !orbGlow)) {
              if (needSolid) {
                ctx.fillStyle = 'rgba(0, 4, 22, 0.55)';
                if (needSolid === 2) {
                  var sfwD = 60 * fx2, sfhD = 60 * fy2;
                  ctx.fillRect((cx - sp[6] * fx2) - sfwD / 2 + 0.5, (cy + sp[7] * fy2) - sfhD / 2 + 0.5, sfwD - 1, sfhD - 1);
                } else {
                  ctx.fillRect(cx - dw / 2 + 0.5, cy - dh / 2 + 0.5, dw - 1, dh - 1);
                }
              }
              ctx.drawImage(img, sp[1] * ss2, sp[2] * ss2, sw * ss2, sh_h * ss2, cx - dw / 2, cy - dh / 2, dw, dh);
            }
            if (padGlow) {
              _drawPadGlowAndParticles(cx, cy, dw, dh, padGlow, Math.round(wx), padTick);
            }
            if (orbGlow) {
              _drawOrbGlowAndParticles(cx, cy, dw, dh, orbGlow, Math.round(wx), padTick);
            }
            if (rodBall) {
              var rbSz = rodBall[2] * f * (0.18 + audioPulse * 0.62);
              _drawRodBall(sh0, rodBall, cx, cy - dh / 2 - 2 * f, rbSz);
            }
            continue;
          }

          ctx.save();
          if (finalAlpha < 0.99) ctx.globalAlpha = finalAlpha;
          if (!noGlowFade && pal && pal.blend) ctx.globalCompositeOperation = 'lighter';
          ctx.translate(cx - sp[6] * fx2, cy + sp[7] * fy2);
          if (efScale !== 1) ctx.scale(efScale, efScale);
          if (wPairD) {
            var rxD = (wPairD[0] + gRot + efRot) * Math.PI / 180;
            var ryD = (wPairD[1] + gRot + efRot) * Math.PI / 180;
            ctx.transform(Math.cos(ryD), Math.sin(ryD), -Math.sin(rxD), Math.cos(rxD), 0, 0);
          } else if (rot || efRot) {
            ctx.rotate((rot + efRot) * Math.PI / 180);
          }
          if ((fl & 1) || (fl & 2)) ctx.scale((fl & 1) ? -1 : 1, (fl & 2) ? -1 : 1);
          if (needSolid === 2 && (!edgesOnly || (!rodBall && !padGlow) || efAlpha < 0.99)) {
            var sfwD2 = 60 * fx2, sfhD2 = 60 * fy2;
            ctx.fillStyle = 'rgba(0, 4, 22, 0.55)';
            ctx.fillRect(-sfwD2 / 2 + 0.5, -sfhD2 / 2 + 0.5, sfwD2 - 1, sfhD2 - 1);
          }
          if (symN2 > 1 && (!edgesOnly || (!rodBall && !padGlow) || efAlpha < 0.99)) {
            var symStep2 = (Math.PI * 2) / symN2;
            var symImg2 = useBlack ? _getBlackGlowCanvas(si, sp, img) : ((pal && pal.hex !== '#ffffff') ? _getTintedSpriteCanvas(si, sp, img, pal.hex) : null);
            for (var syi2 = 0; syi2 < symN2; syi2++) {
              ctx.save();
              if (syi2 > 0) ctx.rotate(syi2 * symStep2);
              if (sp[6] || sp[7]) ctx.translate(sp[6] * fx2, -sp[7] * fy2);
              if (symImg2) {
                ctx.drawImage(symImg2, -dw / 2, -dh / 2, dw, dh);
              } else if (srot) {
                ctx.rotate(-Math.PI / 2);
                ctx.drawImage(img, sp[1] * ss2, sp[2] * ss2, sh_h * ss2, sw * ss2, -dh / 2, -dw / 2, dh, dw);
              } else {
                ctx.drawImage(img, sp[1] * ss2, sp[2] * ss2, sw * ss2, sh_h * ss2, -dw / 2, -dh / 2, dw, dh);
              }
              ctx.restore();
            }
            ctx.restore();
            continue;
          }
          if (sp[6] || sp[7]) ctx.translate(sp[6] * fx2, -sp[7] * fy2);

          if (!edgesOnly || (!rodBall && !padGlow) || efAlpha < 0.99) {
            if (needSolid === 1) {
              ctx.fillStyle = 'rgba(0, 4, 22, 0.55)';
              ctx.fillRect(-dw / 2 + 0.5, -dh / 2 + 0.5, dw - 1, dh - 1);
            }

            if (useBlack) {
              var bgc = _getBlackGlowCanvas(si, sp, img);
              if (bgc) {
                ctx.drawImage(bgc, -dw / 2, -dh / 2, dw, dh);
                if (padGlow) {
                  _drawPadGlowAndParticles(0, 0, dw, dh, padGlow, Math.round(wx), padTick);
                }
                if (rodBall) {
                  var rbSzB = rodBall[2] * f * (0.18 + audioPulse * 0.62);
                  _drawRodBall(sh0, rodBall, 0, -dh / 2 - 2 * f, rbSzB);
                }
                ctx.restore();
                continue;
              }
            }

            if (pal && pal.hex !== '#ffffff') {
              var tcv2 = _getTintedSpriteCanvas(si, sp, img, pal.hex);
              if (tcv2) {
                ctx.drawImage(tcv2, -dw / 2, -dh / 2, dw, dh);
                if (padGlow) _drawPadGlowAndParticles(0, 0, dw, dh, padGlow, Math.round(wx), padTick);
                if (rodBall) {
                  var rbSzT = rodBall[2] * f * (0.18 + audioPulse * 0.62);
                  _drawRodBall(sh0, rodBall, 0, -dh / 2 - 2 * f, rbSzT);
                }
                ctx.restore();
                continue;
              }
            }

            if (srot) {
              ctx.rotate(-Math.PI / 2);
              ctx.drawImage(img, sp[1] * ss2, sp[2] * ss2, sh_h * ss2, sw * ss2, -dh / 2, -dw / 2, dh, dw);
            } else {
              ctx.drawImage(img, sp[1] * ss2, sp[2] * ss2, sw * ss2, sh_h * ss2, -dw / 2, -dh / 2, dw, dh);
            }
          }
          if (padGlow) {
            _drawPadGlowAndParticles(0, 0, dw, dh, padGlow, Math.round(wx), padTick);
          }
          if (orbGlow) {
            _drawOrbGlowAndParticles(0, 0, dw, dh, orbGlow, Math.round(wx), padTick);
          }
          if (rodBall) {
            var rbSz2 = rodBall[2] * f * (0.18 + audioPulse * 0.62);
            _drawRodBall(sh0, rodBall, 0, -dh / 2 - 2 * f, rbSz2);
          }
          ctx.restore();
        } catch (eD) {
          try { ctx.restore(); } catch (eR) {}
        }
      }
    }
    if (!chunksBlitted) {
      _blitStaticChunks();
      chunksBlitted = true;
    }

    /* Ve chu trong level (id = 914 Text Object: "GG", "Good Luck!", ten creator...) theo dung Z-Layer (pass bg/fg) & group alpha/offset */
    if (deco.texts && deco.texts.length) {
      var tMinX = camX - 180;
      var tMaxX = camX + W + 180;
      for (var ti = 0; ti < deco.texts.length; ti++) {
        var txObj = deco.texts[ti];
        var tLay = (txObj[7] !== undefined) ? txObj[7] : 3;
        var isFgTxt = (tLay >= 5);
        if (deco.layerZs && (isFg ? !isFgTxt : isFgTxt)) continue;
        var twx = txObj[0];
        var twy = txObj[1];
        var tAl = txObj[6] !== undefined ? txObj[6] : 1;
        var tGids = txObj[8] || null;
        if (tGids && window.LevelManager) {
          for (var tgi = 0; tgi < tGids.length; tgi++) {
            if (LevelManager.getGroupAlphaById) tAl *= LevelManager.getGroupAlphaById(tGids[tgi]);
            if (LevelManager.getGroupOffsetById) {
              var tOff = LevelManager.getGroupOffsetById(tGids[tgi]);
              if (tOff) { twx += tOff.dx; twy += tOff.dy; }
            }
          }
          if (tAl <= 0.02) continue;
        }
        if (twx < tMinX || twx > tMaxX) continue;
        var tcx = twx - camX;
        var tcy = twy - camY;
        if (tcy < -60 || tcy > H + 60) continue;
        var tStr = txObj[2];
        var tRot = txObj[3] || 0;
        var tSc = (txObj[4] || 100) / 100;
        var tCol = txObj[5] || '#ffffff';
        var fSz = Math.max(6, Math.min(28, Math.round(13 * tSc)));
        var tLines = String(tStr).split('\n');
        try {
          ctx.save();
          if (tAl < 0.99) ctx.globalAlpha = tAl;
          ctx.translate(Math.round(tcx), Math.round(tcy));
          if (tRot) ctx.rotate(tRot * Math.PI / 180);
          var lh = fSz * 1.15;
          var yOff0 = -((tLines.length - 1) * lh) * 0.5;
          for (var tli = 0; tli < tLines.length; tli++) {
            var lineStr = tLines[tli];
            if (!lineStr) continue;
            var ly = yOff0 + tli * lh;
            if (window.Assets && Assets.drawBMText) {
              Assets.drawBMText(ctx, 'bigFont.png', lineStr, 0, ly, fSz, 'center', tCol);
            } else {
              ctx.font = 'bold ' + fSz + 'px sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.strokeStyle = '#000000';
              ctx.lineWidth = 2;
              ctx.strokeText(lineStr, 0, ly);
              ctx.fillStyle = tCol;
              ctx.fillText(lineStr, 0, ly);
            }
          }
          ctx.restore();
        } catch (eTx) {
          try { ctx.restore(); } catch (eTx2) {}
        }
      }
    }

    /* Hieu ung Pulse Trigger (id = 1006: nhay sang nen/man hinh theo nhip - tat khi Low Quality / Low Detail) */
    if (!noGlowFade && (isFg || !deco.layerZs) && deco.pulses && deco.pulses.length) {
      var curSpd = (window.Camera && Camera.getSpeed) ? (Camera.getSpeed() || 250) : 250;
      var pCamX = camX + GC.PLAYER_X;
      for (var pi = 0; pi < deco.pulses.length; pi++) {
        var pu = deco.pulses[pi];
        var dxP = pCamX - pu[0];
        if (dxP < 0) break;
        var dtP = dxP / curSpd;
        var pIn = pu[3] || 0, pHold = pu[4] || 0, pOut = pu[5] || 0.25;
        var pTot = pIn + pHold + pOut;
        if (dtP > pTot || pTot <= 0) continue;
        var pAlpha = 0;
        if (dtP < pIn && pIn > 0) pAlpha = dtP / pIn;
        else if (dtP < pIn + pHold) pAlpha = 1;
        else if (pOut > 0) pAlpha = Math.max(0, 1 - (dtP - pIn - pHold) / pOut);
        if (pAlpha > 0.02) {
          try {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = Math.min(0.32, pAlpha * 0.28);
            ctx.fillStyle = pu[2] || '#ffffff';
            ctx.fillRect(0, 0, W, pu[1] === 1 ? H : GC.GROUND_Y);
            ctx.restore();
          } catch (ePu) {
            try { ctx.restore(); } catch (ePu2) {}
          }
        }
      }
    }

    return true;
  }

  function _drawForegroundDeco(camX, camY) {
    var deco = (window.LevelManager && LevelManager.getDeco) ? LevelManager.getDeco() : null;
    if (deco && deco.layerZs) {
      _drawDecoLayers(deco, camX, camY, true);
    }
  }

  function _drawObstacles(camX, camY, isPaused) {
    var deco = (window.LevelManager && LevelManager.getDeco) ? LevelManager.getDeco() : null;
    var drewDeco = deco ? _drawDecoLayers(deco, camX, camY, false) : false;

    /* Ve cac Checkpoint kim cuong xanh trong Practice Mode */
    if (window.LevelManager && LevelManager.isPracticeMode && LevelManager.isPracticeMode()
        && LevelManager.getCheckpoints) {
      var cps = LevelManager.getCheckpoints();
      for (var ci = 0; ci < cps.length; ci++) {
        var cp = cps[ci];
        if (cp.age === undefined) cp.age = 12;
        else if (!isPaused && cp.age < 12) cp.age++;
        var scPop = (cp.age < 10) ? (1.35 - 0.035 * cp.age) : 1;
        var cw = 14 * scPop, ch = 25 * scPop;
        var cpx = Math.round(cp.worldX - camX + 4 - (cw - 14) / 2);
        var cpy = Math.round(cp.py - camY - 3 - (ch - 25) / 2);
        if (cpx < -24 || cpx > W + 24) continue;
        if (window.Assets && Assets.drawSprite) {
          Assets.drawSprite(ctx, 'checkpoint_01_001.png', cpx, cpy, cw, ch);
        } else {
          ctx.fillStyle = '#38ff1c';
          ctx.fillRect(cpx + 3, cpy + 5, 8, 12);
        }
      }
    }

    if (!window.LevelManager || !LevelManager.getActiveObstacles) return;
    var objects = LevelManager.getActiveObstacles();
    if (!objects || !objects.length) return;

    var obStart = (LevelManager.findFirstObstacleIdx) ? LevelManager.findFirstObstacleIdx(camX) : 0;
    for (var i = obStart; i < objects.length; i++) {
      var o = objects[i];
      if (!o) continue;
      if (o.gids && LevelManager.isObstacleDisabled && LevelManager.isObstacleDisabled(o)) continue;

      var dw = o.w || 24;
      var dh = o.h || 24;
      var sx = Math.floor(o.x - camX);
      var sy = Math.floor((o.y || 0) - camY);

      /* Viewport culling */
      if (sx + dw < -32) continue;
      if (sx > W + 48) break;
      if (sy + dh < -32 || sy > H + 32) continue;

      var type = o.type !== undefined ? o.type : GC.OBJ_BLOCK;

      if (drewDeco) {
        /* Secret Coin: xoay 4 frame (secretCoin_01_001..004, hoac vien trang secretCoin_b_01_001..004 neu da an truoc do) + nay len & bien mat khi an */
        if (type === GC.OBJ_COIN) {
          _drawSecretCoin(o, sx, sy, dw, dh, isPaused);
        }
        continue;
      }

      if (type === GC.OBJ_SPIKE) {
        _drawSpike(sx, sy, dw, dh, o.extra || 0);
      } else if (type === GC.OBJ_BLOCK) {
        _drawBlock(sx, sy, dw, dh);
      } else if (type === GC.OBJ_SLOPE) {
        var sOri = o.extra || 0;
        ctx.fillStyle = '#0d1533';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        if (sOri === 0) {
          ctx.moveTo(sx, sy + dh); ctx.lineTo(sx + dw, sy); ctx.lineTo(sx + dw, sy + dh);
        } else if (sOri === 1) {
          ctx.moveTo(sx, sy); ctx.lineTo(sx + dw, sy + dh); ctx.lineTo(sx, sy + dh);
        } else if (sOri === 2) {
          ctx.moveTo(sx, sy); ctx.lineTo(sx + dw, sy + dh); ctx.lineTo(sx + dw, sy);
        } else {
          ctx.moveTo(sx, sy + dh); ctx.lineTo(sx + dw, sy); ctx.lineTo(sx, sy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (type === GC.OBJ_PORTAL) {
        _drawPortal(sx, sy, dw, dh, o.extra !== undefined ? o.extra : o.toMode);
      } else if (type === GC.OBJ_JUMP_PAD || type === GC.OBJ_GRAVITY_PAD) {
        var padCol = (type === GC.OBJ_GRAVITY_PAD) ? '#00e5ff'
          : ((o.extra === 1) ? '#ff55dd' : ((o.extra === 2) ? '#ff3333' : '#ffee00'));
        ctx.fillStyle = padCol;
        ctx.fillRect(sx + 2, sy + dh - 5, dw - 4, 5);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.strokeRect(sx + 2, sy + dh - 5, dw - 4, 5);
      } else if (type === GC.OBJ_JUMP_ORB) {
        _drawOrb(sx + dw / 2, sy + dh / 2, o.extra || 0);
      } else if (type === GC.OBJ_SPEED_CHANGE) {
        var spCols = ['#ffaa00', '#00ccff', '#33ff66', '#ff55cc', '#ff3333'];
        ctx.strokeStyle = spCols[o.extra || 0] || '#ffaa00';
        ctx.lineWidth = 2;
        ctx.strokeRect(sx + 2, sy + 2, dw - 4, dh - 4);
      } else if (type === GC.OBJ_COIN) {
        _drawSecretCoin(o, sx, sy, dw, dh, isPaused);
      } else if (type === GC.OBJ_SAW) {
        if (lowDetail) {
          ctx.fillStyle = '#181828';
          ctx.strokeStyle = '#ff6666';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(sx + dw / 2, sy + dh / 2, Math.min(dw, dh) * 0.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          _drawSpriteSafe(GC.SP_SAW, sx, sy, dw, dh);
        }
      }
    }
  }

  var _COIN_GOLD_FRAMES  = ['secretCoin_01_001.png', 'secretCoin_01_002.png', 'secretCoin_01_003.png', 'secretCoin_01_004.png'];
  var _COIN_GHOST_FRAMES = ['secretCoin_b_01_001.png', 'secretCoin_b_01_002.png', 'secretCoin_b_01_003.png', 'secretCoin_b_01_004.png'];
  var _COIN_W_RATIOS     = [1.0, 0.85, 0.25, 0.85]; /* Dung ti le w/h cua 4 frame coin (80x80, 68x80, 20x80, 68x80) */

  function _drawSecretCoin(o, sx, sy, dw, dh, isPaused) {
    var pt = o.pickupTicks || 0;
    if (o.collected && (pt <= 0 || pt > 34)) return;
    if (o.collected && !isPaused) {
      o.pickupTicks = pt + 1;
      pt = o.pickupTicks;
      if (pt > 34) return;
    }
    var alreadyGot = (window.LevelManager && LevelManager.isCoinCollectedBefore && o.coinIdx !== undefined)
      ? LevelManager.isCoinCollectedBefore(o.coinIdx) : false;
    var spinRate = o.collected ? 0.35 : 0.14;
    var fIdx = Math.floor((_playAnimTick * spinRate) % 4);
    var spr = (alreadyGot ? _COIN_GHOST_FRAMES : _COIN_GOLD_FRAMES)[fIdx];

    var dy = 0, sc = 1, alpha = alreadyGot ? 0.72 : 1.0;
    if (o.collected && pt > 0) {
      var t = Math.min(1, pt / 34);
      dy = -Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.5) * 34;
      sc = 1 + t * 0.22;
      alpha = (1 - t) * (alreadyGot ? 0.75 : 1.0);
    }
    var rw = dw * sc * _COIN_W_RATIOS[fIdx], rh = dh * sc;
    var rx = sx + (dw - rw) / 2;
    var ry = sy + (dh - rh) / 2 + dy;
    ctx.save();
    if (alpha < 0.99) ctx.globalAlpha = Math.max(0, alpha);
    if (!(window.Assets && Assets.drawSprite && Assets.drawSprite(ctx, spr, rx, ry, rw, rh))) {
      if (!(window.Assets && Assets.drawSprite && Assets.drawSprite(ctx, 'GJ_coinsIcon_001.png', rx, ry, rw, rh))) {
        ctx.fillStyle = alreadyGot ? 'rgba(255,255,255,0.45)' : '#ffd700';
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(rx + rw / 2, ry + rh / 2, rw / 2 - 1, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      }
    }
    ctx.restore();
  }

  /* Cong dich chuyen kieu GD */
  function _drawPortal(x, y, w, h, toMode) {
    var cx = x + w / 2, cy = y + h / 2;
    var rx = Math.max(6, w / 2), ry = Math.max(12, h / 2);
    var pCols = ['#00ff66', '#ff44cc', '#ff6600', '#ffee00', '#00ddff', '#ffffff', '#aa44ff'];
    var col = (toMode === 10) ? '#0099ff'
      : ((toMode === 11) ? '#ffee00'
      : ((toMode === 99) ? '#22ff66'
      : ((toMode === 101) ? '#ff55ee'
      : ((toMode === 45 || toMode === 286) ? '#ff9900'
      : ((toMode === 46 || toMode === 287) ? '#00ccff'
      : (pCols[toMode] || '#00ff66'))))));
    try {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(rx / ry, 1);
      ctx.strokeStyle = col;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, ry - 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, ry - 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } catch (e) {
      try { ctx.restore(); } catch (e2) {}
      ctx.fillStyle = col;
      ctx.fillRect(x, y, w, h);
    }
  }

  /* Orb nhay GD */
  function _drawOrb(cx, cy, extra) {
    var cols = ['#ffee00', '#ff55dd', '#ff2222', '#00e5ff', '#22ff44', '#222222'];
    var c = cols[extra] || '#ffee00';
    try {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(cx, cy, 6, 0, Math.PI * 2);
      ctx.fill();
    } catch (e) {}
  }

  function _drawSpriteSafe(name, dx, dy, dw, dh) {
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, name, dx, dy, dw, dh);
    } else {
      ctx.fillStyle = '#888';
      ctx.fillRect(dx, dy, dw || 24, dh || 24);
    }
  }

  /* ================================================================ */
  /*  PLAYER (GD Icon 1 xanh la + tam cyan + hat bui cyan khi truot)  */
  /* ================================================================ */

  var groundParticles = [];
  var levelEffects = [];
  var waveTrail = [];
  var shipTrail = [];
  var lastPlayerMode = -1;

  var _glitterPts = [];
  var _glitterSpawnAcc = 0;

  /* Dom sang nen khi o che do bay (glitterEffect.plist + PlayLayer::toggleGlitter trong code C++):
     - maxParticles=30, square.png, startSize=4..6 -> finishSize=0, lifespan=1.0+-0.8s
     - startColor = mau chinh nhan vat (c1), additive blend (GL_SRC_ALPHA, GL_ONE) */
  function _drawGlitterParticles(camX, camY, isPaused) {
    if (noGlowFade) return;
    var p = (window.Player && Player.getState) ? Player.getState() : null;
    var m = p ? p.mode : 0;
    var active = !!(p && (m === GC.MODE_SHIP || m === GC.MODE_BALL || m === GC.MODE_UFO ||
      m === GC.MODE_WAVE || m === GC.MODE_SPIDER));

    if (!isPaused) {
      if (active && _glitterPts.length < 30) {
        _glitterSpawnAcc += 0.55;
        while (_glitterSpawnAcc >= 1 && _glitterPts.length < 30) {
          _glitterSpawnAcc -= 1;
          var ml = 16 + Math.floor(Math.random() * 90);
          _glitterPts.push({
            wx: camX + W * 0.5 + (Math.random() - 0.5) * W * 1.45,
            wy: camY + H * 0.5 + (Math.random() - 0.5) * H * 1.35,
            vy: (Math.random() - 0.5) * 0.65,
            life: 0,
            maxLife: ml,
            sz0: 3.2 + Math.random() * 2.8,
            a0: 0.42 + Math.random() * 0.28
          });
        }
      }
      for (var ui = _glitterPts.length - 1; ui >= 0; ui--) {
        var gp = _glitterPts[ui];
        gp.life++;
        gp.wy += gp.vy;
        if (gp.life >= gp.maxLife) {
          _glitterPts.splice(ui, 1);
        }
      }
    }

    if (!_glitterPts.length) return;
    var pCol = '#7dff00';
    if (window.Storage && Storage.getColors) {
      var pc = Storage.getColors();
      if (pc && pc.c1) pCol = pc.c1;
    }

    ctx.save();
    try { ctx.globalCompositeOperation = 'lighter'; } catch (e0) {}
    ctx.fillStyle = pCol;
    for (var di = 0; di < _glitterPts.length; di++) {
      var pt = _glitterPts[di];
      var sx = pt.wx - camX;
      var sy = pt.wy - camY;
      if (sx < -60 || sx > W + 60 || sy < -60 || sy > H + 60) continue;
      var frac = pt.life / pt.maxLife;
      var fadeIn = Math.min(1, pt.life / 8);
      var a = pt.a0 * fadeIn * (1 - frac);
      var sz = pt.sz0 * (1 - frac * 0.85);
      if (a <= 0.02 || sz <= 0.4) continue;
      ctx.globalAlpha = a;
      ctx.fillRect(Math.round(sx - sz * 0.5), Math.round(sy - sz * 0.5), sz, sz);
    }
    ctx.restore();
  }

  function clearEffects() {
    levelEffects.length = 0;
    groundParticles.length = 0;
    waveTrail.length = 0;
    shipTrail.length = 0;
    _glitterPts.length = 0;
    _glitterSpawnAcc = 0;
    lastPlayerMode = -1;
  }

  function addEffect(type, wx, wy, col, dir) {
    if (levelEffects.length > 28) levelEffects.shift();
    var sparks = [];
    var n = (type === 'land') ? 5 : ((type === 'portal' || type === 'coin') ? 10 : 8);
    for (var i = 0; i < n; i++) {
      var a;
      if (type === 'pad') {
        a = -Math.PI / 2 + (Math.random() - 0.5) * 1.4;
        if (dir > 0) a = Math.PI / 2 + (Math.random() - 0.5) * 1.4;
      } else if (type === 'land') {
        a = (i < 3 ? Math.PI : 0) + (Math.random() - 0.5) * 0.7;
      } else {
        a = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.35;
      }
      var spd = (type === 'land') ? (0.8 + Math.random() * 1.4) : (1.3 + Math.random() * 2.2);
      sparks.push({ vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, sz: 1.5 + Math.random() * 2 });
    }
    levelEffects.push({
      type: type,
      x: wx,
      y: wy,
      col: col || '#ffee00',
      age: 0,
      maxAge: (type === 'portal' || type === 'coin') ? 24 : 18,
      sparks: sparks
    });
  }

  function _drawLevelEffects(camX, camY, stepAge) {
    if (noGlowFade) {
      levelEffects.length = 0;
      return;
    }
    for (var i = levelEffects.length - 1; i >= 0; i--) {
      var fx = levelEffects[i];
      if (stepAge) fx.age++;
      if (fx.age >= fx.maxAge) {
        levelEffects.splice(i, 1);
        continue;
      }
      var t = fx.age / fx.maxAge;
      var sx = fx.x - camX;
      var sy = fx.y - camY;
      if (sx < -60 || sx > W + 60) continue;

      try {
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - t);
        if (fx.type === 'orb' || fx.type === 'coin') {
          ctx.strokeStyle = fx.col;
          ctx.lineWidth = Math.max(1, 2.5 * (1 - t));
          ctx.beginPath();
          ctx.arc(sx, sy, 6 + t * 22, 0, Math.PI * 2);
          ctx.stroke();
        } else if (fx.type === 'portal') {
          ctx.strokeStyle = fx.col;
          ctx.lineWidth = Math.max(1, 3 * (1 - t));
          ctx.beginPath();
          ctx.ellipse(sx, sy, 6 + t * 18, 18 + t * 24, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else if (fx.type === 'pad') {
          ctx.strokeStyle = fx.col;
          ctx.lineWidth = Math.max(1, 2.2 * (1 - t));
          ctx.beginPath();
          ctx.ellipse(sx, sy, 8 + t * 16, 3 + t * 6, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (!lowDetail) {
          ctx.fillStyle = fx.col;
          for (var j = 0; j < fx.sparks.length; j++) {
            var sp = fx.sparks[j];
            var px = sx + sp.vx * fx.age * 0.7;
            var py = sy + sp.vy * fx.age * 0.7;
            ctx.fillRect(Math.round(px - sp.sz / 2), Math.round(py - sp.sz / 2), Math.ceil(sp.sz), Math.ceil(sp.sz));
          }
        }
        ctx.restore();
      } catch (eFx) {
        try { ctx.restore(); } catch (eR) {}
      }
    }
  }

  function _drawPlayer(frame, camY, isPaused, camXOff) {
    if (!window.Player) return;
    var p = Player.getState();
    var sx = ((p && p.x !== undefined) ? p.x : GC.PLAYER_X) + (camXOff || 0);
    if (!p || !p.alive) {
      groundParticles.length = 0;
      waveTrail.length = 0;
      shipTrail.length = 0;
      if (p && p.finished) {
        /* Hieu ung ve dich kieu PlayLayer::playEndAnimationToPos + CCLightStrip trong GD goc */
        var wt = p.winTicks || 0;
        var fMode = (p.mode !== undefined) ? p.mode : GC.MODE_CUBE;
        var fPw = p.w || GC.PLAYER_SIZE;
        var fPh = p.h || GC.PLAYER_SIZE;
        /* Mep phai that cua viewport sau khi zoom 0.85 -> dat buc tuong End Wall sat mep phai */
        var edgeX = Math.round(W * 0.5 + (W * 0.5) / (camZoom || 1));
        var targetSX = edgeX - 8;
        var targetSY = Math.round(H * 0.5);
        var startSY = Math.floor(p.y - (camY || 0));

        /* 1. Buc tuong End Wall sat mep phai + glow mau nhan vat (giu nguyen ke ca sau khi thang) + vong song + CCLightStrip */
        try {
          ctx.save();
          var wallA = Math.min(1, 0.55 + wt / 16) * Math.max(0, 1 - Math.max(0, wt - 76) / 36);
          var pEndC1 = '#7dff00';
          if (window.Storage && Storage.getColors) {
            var pcE = Storage.getColors();
            if (pcE && pcE.c1 && pcE.c1.length === 7) pEndC1 = pcE.c1;
          }
          var er1 = parseInt(pEndC1.slice(1, 3), 16) || 125;
          var eg1 = parseInt(pEndC1.slice(3, 5), 16) || 255;
          var eb1 = parseInt(pEndC1.slice(5, 7), 16) || 0;
          var camXE = (window.Camera && Camera.getX) ? Camera.getX() : 0;
          var colsE = (window.LevelManager && LevelManager.getColorsAt)
            ? LevelManager.getColorsAt(camXE + (GC.PLAYER_X || 104)) : null;
          var gridBorder = (colsE && colsE.bg) ? colsE.bg : '#2e6ee0';

          /* Cot tuong o vuong den vien theo mau nen sat mep phai (EndPortalObject) - LUON HIEN KE CA KHI THANG */
          for (var wy0 = -60; wy0 < H + 60; wy0 += 14) {
            ctx.fillStyle = '#060912';
            ctx.fillRect(targetSX, wy0, 14, 14);
            ctx.strokeStyle = gridBorder;
            ctx.lineWidth = 1;
            ctx.strokeRect(targetSX + 0.5, wy0 + 0.5, 13, 13);
          }

          /* Glow mem gon sat mat trai buc tuong theo mau nhan vat (additive) - LUON CON KE CA KHI THANG */
          ctx.save();
          try { ctx.globalCompositeOperation = 'lighter'; } catch (eL0) {}
          var wallGrd = ctx.createLinearGradient(targetSX - 34, 0, targetSX, 0);
          wallGrd.addColorStop(0, 'rgba(' + er1 + ',' + eg1 + ',' + eb1 + ',0)');
          wallGrd.addColorStop(0.50, 'rgba(' + er1 + ',' + eg1 + ',' + eb1 + ',0.28)');
          wallGrd.addColorStop(0.84, 'rgba(' + er1 + ',' + eg1 + ',' + eb1 + ',0.72)');
          wallGrd.addColorStop(1, 'rgba(255, 255, 245, 0.96)');
          ctx.fillStyle = wallGrd;
          ctx.fillRect(targetSX - 34, -50, 34, H + 100);

          /* Tam sang giua luc dang hut va phat tia */
          if (wallA > 0.01) {
            var coreR = 50 + Math.min(34, wt * 0.85);
            var coreGrd = ctx.createRadialGradient(targetSX, targetSY, 2, targetSX, targetSY, coreR);
            coreGrd.addColorStop(0, 'rgba(255, 255, 235, ' + (0.72 * wallA).toFixed(3) + ')');
            coreGrd.addColorStop(0.4, 'rgba(' + er1 + ',' + eg1 + ',' + eb1 + ',' + (0.34 * wallA).toFixed(3) + ')');
            coreGrd.addColorStop(1, 'rgba(' + er1 + ',' + eg1 + ',' + eb1 + ',0)');
            ctx.fillStyle = coreGrd;
            ctx.beginPath();
            ctx.arc(targetSX, targetSY, coreR, 0, Math.PI * 2);
            ctx.fill();
          }

          /* endEffectPortal.plist: 68 hat vuong mau nhan vat hut 1.4x va rong vao tam buc tuong */
          var pfW = _playAnimTick * 0.76;
          ctx.fillStyle = pEndC1;
          for (var pwi = 0; pwi < 68; pwi++) {
            var pSeed = (pwi * 73 + 19);
            var pPeriod = 32 + (pwi % 5) * 8;
            var pProg = ((pfW * (0.88 + (pwi % 3) * 0.20) + pSeed) % pPeriod) / pPeriod;
            var pAng = Math.PI + (((pSeed * 41) % 180) - 90) * (Math.PI / 180);
            var pMaxR = 95 + ((pSeed * 29) % 85);
            var pR = pMaxR * (1 - pProg) + 4 * pProg;
            var pwx = targetSX + Math.cos(pAng) * pR * 1.42;
            var pwy = targetSY + Math.sin(pAng) * pR * 1.15;
            var pSz0 = 3.8 + (pwi % 4) * 0.85;
            var pwsz = pSz0 * (1 - pProg) + 1.2 * pProg;
            ctx.globalAlpha = Math.min(1, pProg * 4) * (0.45 + 0.55 * pProg);
            ctx.fillRect(Math.round(pwx - pwsz * 0.5), Math.round(pwy - pwsz * 0.5), pwsz, pwsz);
          }
          ctx.restore();

          /* CCCircleWave: 2 vong song no ngay luc dap vao tuong (wt = 44..84) */
          var pWCol1 = pEndC1, pWCol2 = '#00ffff';
          if (window.Storage && Storage.getColors) {
            var pcW = Storage.getColors();
            if (pcW && pcW.c2) pWCol2 = pcW.c2;
          }
          if (wt >= 44 && wt < 92) {
            ctx.save();
            try { ctx.globalCompositeOperation = 'lighter'; } catch (eL1) {}
            for (var ci = 0; ci < 2; ci++) {
              var cAge = wt - (44 + ci * 8);
              if (cAge <= 0 || cAge > 40) continue;
              var ct = cAge / 40;
              var cEase = 1 - (1 - ct) * (1 - ct);
              var rad = 10 + cEase * 430;
              ctx.globalAlpha = (1 - ct) * 0.65;
              ctx.strokeStyle = (ci === 0) ? pWCol1 : pWCol2;
              ctx.lineWidth = (ci === 0) ? 2.0 : 1.2;
              ctx.beginPath();
              ctx.arc(targetSX, targetSY, rad, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.restore();
          }

          /* CCLightFlash::playEffect (chuan C++: 8 tia mau chinh nhan vat c1, moi tia cach nhau 0.195s = ~12 frames, dur 0.18s = 11f, fade 0.40s = 24f sau wt=158) */
          if (wt >= 44 && wt < 186) {
            /* [angleOff (-45..+45 deg), halfFarW, startTick (cach 12f), maxAlpha (155+-100 / 255)] */
            var rayDefs = [
              [-0.58, 9.5,  46, 0.58],
              [0.44,  11.0, 58, 0.72],
              [-0.18, 12.0, 70, 0.80],
              [0.72,  8.5,  82, 0.50],
              [-0.74, 10.0, 94, 0.62],
              [0.14,  13.0, 106, 0.85],
              [-0.38, 10.5, 118, 0.68],
              [0.56,  11.5, 130, 0.76]
            ];
            var rayFade = Math.max(0, 1 - Math.max(0, wt - 158) / 24);
            ctx.save();
            try { ctx.globalCompositeOperation = 'lighter'; } catch (eLR) {}
            ctx.fillStyle = pEndC1;
            for (var ri = 0; ri < rayDefs.length; ri++) {
              var rd = rayDefs[ri];
              var rAge = wt - rd[2];
              if (rAge <= 0) continue;
              /* CCEaseOut(2.0), dur = 0.18s (~11 frames) */
              var rt = Math.min(1, rAge / 11);
              var rEase = 1 - (1 - rt) * (1 - rt);
              var rLen = rEase * 480;
              var rAng = Math.PI + rd[0];
              var wNear = (1.5 + rd[1] * 0.12) * rEase;
              var wFar = rd[1] * rEase;
              var dxR = Math.cos(rAng), dyR = Math.sin(rAng);
              var pxR = -dyR, pyR = dxR;
              var exR = targetSX + dxR * rLen;
              var eyR = targetSY + dyR * rLen;

              ctx.globalAlpha = rd[3] * rayFade;
              ctx.beginPath();
              ctx.moveTo(targetSX + pxR * wNear, targetSY + pyR * wNear);
              ctx.lineTo(exR + pxR * wFar, eyR + pyR * wFar);
              ctx.lineTo(exR - pxR * wFar, eyR - pyR * wFar);
              ctx.lineTo(targetSX - pxR * wNear, targetSY - pyR * wNear);
              ctx.closePath();
              ctx.fill();
            }
            ctx.restore();
          }

          ctx.restore();
        } catch (eEnd) {
          try { ctx.restore(); } catch (eEnd2) {}
        }

        /* 2. Nhan vat hut TU TU roi NHANH DAN (CCEaseIn u^3, wt = 0..44) lao thang vao tam End Wall */
        if (wt <= 44) {
          var u = Math.min(1, wt / 44);
          var easeIn = u * u * u;
          /* Luc dau troi luoi lui nhe + cong len, sau do gia toc nhanh dan lao vao targetSX, targetSY */
          var backArc = -Math.sin(u * Math.PI) * 26 * (1 - u * 0.45);
          var curX = sx + (targetSX - sx) * easeIn + backArc;
          var curY = startSY + (targetSY - startSY) * easeIn - Math.sin(u * Math.PI) * 28 * (1 - u * 0.35);
          var scW = Math.max(0.18, 1 - easeIn * 0.78);

          /* Vet o vuong rong day mau nhan vat xoay theo cung bay (giãn ra khi tang toc!) */
          var gCol1 = '#7dff00', gCol2 = '#00ffff';
          if (window.Storage && Storage.getColors) {
            var pcG = Storage.getColors();
            if (pcG && pcG.c1) gCol1 = pcG.c1;
            if (pcG && pcG.c2) gCol2 = pcG.c2;
          }
          ctx.save();
          try { ctx.globalCompositeOperation = 'lighter'; } catch (eGT) {}
          for (var vi = 7; vi >= 1; vi--) {
            var vu = Math.max(0, u - vi * 0.042);
            if (vu <= 0.001) continue;
            var ve = vu * vu * vu;
            var vBack = -Math.sin(vu * Math.PI) * 26 * (1 - vu * 0.45);
            var vx = sx + (targetSX - sx) * ve + vBack;
            var vy = startSY + (targetSY - startSY) * ve - Math.sin(vu * Math.PI) * 28 * (1 - vu * 0.35);
            ctx.save();
            ctx.globalAlpha = Math.max(0.05, (1 - vi / 8) * 0.62);
            ctx.strokeStyle = (vi <= 3) ? gCol1 : gCol2;
            ctx.lineWidth = 4.6;
            ctx.translate(vx + fPw / 2, vy + fPh / 2);
            ctx.rotate((wt - vi * 2.2) * (0.10 + vu * 0.14));
            var vsz = 19 * Math.max(0.45, 1 - ve * 0.35);
            ctx.strokeRect(-vsz / 2, -vsz / 2, vsz, vsz);
            ctx.restore();
          }
          ctx.restore();

          ctx.save();
          ctx.translate(curX + fPw / 2, curY + fPh / 2);
          ctx.scale(scW, scW);
          if (fMode === GC.MODE_SHIP) {
            _drawGDShip(-fPw / 2, -fPh / 2, fPw, fPh, wt * 8, p);
          } else if (fMode === GC.MODE_BALL) {
            _drawGDBall(-fPw / 2, -fPh / 2, fPw, fPh, wt * 14, p);
          } else if (fMode === GC.MODE_UFO) {
            ctx.rotate((wt * 8) * Math.PI / 180);
            _drawGDUFO(-fPw / 2, -fPh / 2, fPw, fPh, p);
          } else if (fMode === GC.MODE_WAVE) {
            ctx.rotate((wt * 10) * Math.PI / 180);
            _drawGDWave(-fPw / 2, -fPh / 2, fPw, fPh, p);
          } else if (fMode === GC.MODE_ROBOT) {
            ctx.rotate((wt * 10) * Math.PI / 180);
            _drawGDRobot(-fPw / 2, -fPh / 2, fPw, fPh, p);
          } else if (fMode === GC.MODE_SPIDER) {
            ctx.rotate((wt * 10) * Math.PI / 180);
            _drawGDSpider(-fPw / 2, -fPh / 2, fPw, fPh, p);
          } else {
            _drawGDCube(-fPw / 2, -fPh / 2, fPw, fPh, wt * 14);
          }
          ctx.restore();
        }
        return;
      }
      if (p) {
        if (deathAge < 0) {
          deathY = Math.floor(p.y - (camY || 0));
          deathSparks = [];
          var shardCols = ['#7dff00', '#7dff00', '#00ffff', '#1838d8', '#ffffff'];
          for (var sp = 0; sp < 32; sp++) {
            var ang = Math.random() * Math.PI * 2;
            var spd = 0.8 + Math.random() * 3.8;
            var isBig = (sp < 10);
            deathSparks.push({
              x: sx + 11 + (Math.random() - 0.5) * 12,
              y: deathY + 11 + (Math.random() - 0.5) * 12,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 0.9,
              w: isBig ? (4 + Math.random() * 3.5) : (1.5 + Math.random() * 2.5),
              h: isBig ? (4 + Math.random() * 3.5) : (1.5 + Math.random() * 2.5),
              rot: Math.random() * Math.PI * 2,
              vrot: (Math.random() - 0.5) * 0.35,
              border: isBig,
              col: shardCols[Math.floor(Math.random() * shardCols.length)],
              life: 24 + Math.random() * 18
            });
          }
        }
        /* Dong bo theo deadTicks (60Hz) thay vi FPS man hinh */
        deathAge = (p.deadTicks !== undefined) ? p.deadTicks : (deathAge + 1);
        _drawExplosion(sx + 11, deathY + 11, deathAge);
      }
      return;
    }
    deathAge = -1;
    if (p.introDelay > 0) return;

    /* 2 vong tron xanh-cyan thu hep vao tam nhan vat trong 1 giay khi hoi sinh (giong anh GD) */
    if (p.respawnRingTicks > 0) {
      var rcx = sx + (p.w || GC.PLAYER_SIZE) * 0.5;
      var rcy = Math.floor(p.y - (camY || 0)) + (p.h || GC.PLAYER_SIZE) * 0.5;
      var rt = 1 - (p.respawnRingTicks / 60); /* 0 -> 1 trong 1 giay */
      try {
        ctx.save();
        ctx.strokeStyle = '#50ffdd';
        ctx.lineWidth = 1.1;
        for (var ri = 0; ri < 2; ri++) {
          var rSub = (rt - ri * 0.16) / 0.84;
          if (rSub > 0 && rSub < 1) {
            var rad = 46 * (1 - rSub) + 4;
            var rAl = (rSub < 0.15 ? (rSub / 0.15) : (1 - (rSub - 0.15) / 0.85)) * 0.92;
            ctx.globalAlpha = rAl;
            ctx.beginPath();
            ctx.arc(rcx, rcy, rad, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        ctx.restore();
      } catch (eRR) { try { ctx.restore(); } catch (eRR2) {} }
    }

    if (window.LevelManager && LevelManager.isPlayerHidden) {
      var pCamXVis = (window.Camera && Camera.getX) ? Camera.getX() : 0;
      if (LevelManager.isPlayerHidden(pCamXVis + sx)) return;
    }

    var sy = Math.floor(p.y - (camY || 0));
    var pw = p.w || GC.PLAYER_SIZE;
    var ph = p.h || GC.PLAYER_SIZE;
    var mode = p.mode !== undefined ? p.mode : GC.MODE_CUBE;

    /* Hat bui vuong cyan + tia lua ma sat + vet duoi Ship/UFO (tat hoan toan khi Low quality de tang FPS) */
    var mScP = p.mini ? 0.6 : 1.0;
    var gDirP = (p.gravDir && p.gravDir < 0) ? -1 : 1;
    var angRad = ((p.angle || 0) * Math.PI) / 180;
    var cosA = Math.cos(angRad), sinA = Math.sin(angRad);
    var shipNozX = sx + pw * 0.5 + (-12 * mScP) * cosA - (2 * mScP * gDirP) * sinA;
    var shipNozY = p.y + ph * 0.5 + (-12 * mScP) * sinA + (2 * mScP * gDirP) * cosA;
    if (!noGlowFade && !isPaused && (p.onGroundX || mode === GC.MODE_SHIP || mode === GC.MODE_UFO)) {
      if (groundParticles.length < 18) {
        groundParticles.push(_allocGndPt(
          (mode === GC.MODE_SHIP) ? shipNozX : (sx - 1),
          (mode === GC.MODE_SHIP)
            ? (Math.floor(shipNozY - (camY || 0)) + (Math.random() - 0.5) * 3 * mScP)
            : ((mode === GC.MODE_UFO)
              ? (sy + ph * 0.55 + (Math.random() - 0.5) * 4 * mScP)
              : (gDirP > 0 ? (sy + ph - 2 - Math.random() * 4 * mScP) : (sy + 2 + Math.random() * 4 * mScP))),
          -1.6 - Math.random() * 1.8,
          (mode === GC.MODE_SHIP || mode === GC.MODE_UFO)
            ? ((Math.random() - 0.5) * 0.7)
            : (gDirP > 0 ? (-0.15 - Math.random() * 0.55) : (0.15 + Math.random() * 0.55)),
          (1.5 + Math.random() * 2.5) * mScP,
          0.95,
          false
        ));
      }
    }

    if (!noGlowFade && !isPaused && (p.touchBottom || p.touchTop)) {
      var maxSp = 22;
      if (p.touchBottom && groundParticles.length < maxSp) {
        for (var fiB = 0; fiB < 2; fiB++) {
          groundParticles.push(_allocGndPt(
            sx + pw * (0.2 + Math.random() * 0.65),
            sy + ph - 1,
            -1.4 - Math.random() * 2.1,
            -0.35 - Math.random() * 0.95,
            1.4 + Math.random() * 2.4,
            1.0,
            true
          ));
        }
      }
      if (p.touchTop && groundParticles.length < maxSp) {
        for (var fiT = 0; fiT < 2; fiT++) {
          groundParticles.push(_allocGndPt(
            sx + pw * (0.2 + Math.random() * 0.65),
            sy + 1,
            -1.4 - Math.random() * 2.1,
            0.35 + Math.random() * 0.95,
            1.4 + Math.random() * 2.4,
            1.0,
            true
          ));
        }
      }
    }

    /* Vet duoi sang cho che do Wave + Vet dai mo phat sang cho Ship / UFO */
    if (mode !== lastPlayerMode) {
      if (mode !== GC.MODE_WAVE) {
        while (waveTrail.length) _wavePtPool.push(waveTrail.pop());
      }
      if (mode !== GC.MODE_SHIP && mode !== GC.MODE_UFO) {
        while (shipTrail.length) _shipPtPool.push(shipTrail.pop());
      }
      lastPlayerMode = mode;
    }
    var camXNow = (window.Camera && Camera.getX) ? Camera.getX() : 0;
    if (!noGlowFade && (mode === GC.MODE_SHIP || mode === GC.MODE_UFO)) {
      if (!isPaused) {
        var nozWX = (mode === GC.MODE_SHIP) ? (camXNow + shipNozX) : (camXNow + sx + pw * 0.5 - 9);
        var nozWY = (mode === GC.MODE_SHIP) ? shipNozY : (p.y + ph * 0.55);
        shipTrail.push(_allocShipPt(nozWX, nozWY));
        while (shipTrail.length > 8) _shipPtPool.push(shipTrail.shift());
      }
      if (shipTrail.length > 1) {
        try {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          var stLen = shipTrail.length;
          ctx.fillStyle = 'rgba(215, 248, 255, 0.36)';
          ctx.beginPath();
          for (var si = 0; si < stLen; si++) {
            var stT = si / (stLen - 1);
            var px = shipTrail[si].wx - camXNow;
            var py = shipTrail[si].wy - (camY || 0);
            var dx = (si < stLen - 1)
              ? (shipTrail[si + 1].wx - shipTrail[si].wx)
              : (shipTrail[si].wx - shipTrail[si - 1].wx);
            var dy = (si < stLen - 1)
              ? (shipTrail[si + 1].wy - shipTrail[si].wy)
              : (shipTrail[si].wy - shipTrail[si - 1].wy);
            var dl = Math.sqrt(dx * dx + dy * dy) || 1;
            var hw = stT * 3.0 * mScP;
            var nx = (-dy / dl) * hw;
            var ny = (dx / dl) * hw;
            if (si === 0) ctx.moveTo(px + nx, py + ny);
            else ctx.lineTo(px + nx, py + ny);
          }
          for (var bi = stLen - 1; bi >= 0; bi--) {
            var stTb = bi / (stLen - 1);
            var pxb = shipTrail[bi].wx - camXNow;
            var pyb = shipTrail[bi].wy - (camY || 0);
            var dxb = (bi < stLen - 1)
              ? (shipTrail[bi + 1].wx - shipTrail[bi].wx)
              : (shipTrail[bi].wx - shipTrail[bi - 1].wx);
            var dyb = (bi < stLen - 1)
              ? (shipTrail[bi + 1].wy - shipTrail[bi].wy)
              : (shipTrail[bi].wy - shipTrail[bi - 1].wy);
            var dlb = Math.sqrt(dxb * dxb + dyb * dyb) || 1;
            var hwb = stTb * 3.0 * mScP;
            ctx.lineTo(pxb - (-dyb / dlb) * hwb, pyb - (dxb / dlb) * hwb);
          }
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } catch (eSt) {
          try { ctx.restore(); } catch (eSt2) {}
        }
      }
    }
    if (mode === GC.MODE_WAVE) {
      if (!isPaused) {
        waveTrail.push(_allocWavePt(camXNow + sx + pw / 2, p.y + ph / 2));
        if (waveTrail.length > 26) _wavePtPool.push(waveTrail.shift());
      }
      if (waveTrail.length > 1) {
        try {
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          var swWave = (window.MenuPause && MenuPause.getOption && MenuPause.getOption('switchWaveColor'));
          var gStW = (window.MenuGarage && MenuGarage.getState) ? MenuGarage.getState() : null;
          ctx.strokeStyle = swWave ? ((gStW && gStW.color2) || '#ff40ff') : 'rgba(0, 255, 255, 0.45)';
          ctx.lineWidth = 7 * mScP;
          ctx.beginPath();
          for (var wi = 0; wi < waveTrail.length; wi++) {
            var wpx = waveTrail[wi].wx - camXNow;
            var wpy = waveTrail[wi].wy - (camY || 0);
            if (wi === 0) ctx.moveTo(wpx, wpy);
            else ctx.lineTo(wpx, wpy);
          }
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.5 * mScP;
          ctx.stroke();
          ctx.restore();
        } catch (eW) {
          try { ctx.restore(); } catch (eW2) {}
        }
      }
    }

    for (var pi = groundParticles.length - 1; pi >= 0; pi--) {
      var pt = groundParticles[pi];
      if (!isPaused) {
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.a -= 0.042;
        if (pt.a <= 0.04) {
          _gndPtPool.push(pt);
          groundParticles.splice(pi, 1);
          continue;
        }
      }
      try {
        if (pt.glow) {
          if (noGlowFade) continue;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = pt.a;
          ctx.fillStyle = (pt.a > 0.65) ? '#ffffff' : '#ffee99';
          ctx.fillRect(Math.round(pt.x), Math.round(pt.y), Math.ceil(pt.sz), Math.ceil(pt.sz));
          ctx.restore();
        } else {
          ctx.globalAlpha = pt.a;
          ctx.fillStyle = (pt.a > 0.6) ? '#aaffff' : '#33ddff';
          ctx.fillRect(Math.round(pt.x), Math.round(pt.y), Math.ceil(pt.sz), Math.ceil(pt.sz));
        }
      } catch (ePt) {}
    }
    try { ctx.globalAlpha = 1.0; } catch (eA0) {}

    /* Ve Glow ma sat tai diem cham san / tran (dung yen tai cho khi Pause, tat khi Low quality / Low detail) */
    if (!noGlowFade && (p.touchBottom || p.touchTop)) {
      try {
        if (!_fricGlowCv) {
          _fricGlowCv = document.createElement('canvas');
          _fricGlowCv.width = 28;
          _fricGlowCv.height = 28;
          var fgCtx = _fricGlowCv.getContext('2d');
          if (fgCtx) {
            var fgGrd = fgCtx.createRadialGradient(14, 14, 1, 14, 14, 14);
            fgGrd.addColorStop(0, 'rgba(255, 255, 220, 0.55)');
            fgGrd.addColorStop(0.5, 'rgba(255, 230, 120, 0.25)');
            fgGrd.addColorStop(1, 'rgba(255, 230, 120, 0)');
            fgCtx.fillStyle = fgGrd;
            fgCtx.fillRect(0, 0, 28, 28);
          }
        }
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        var gx = Math.round(sx + pw * 0.45);
        if (p.touchBottom) {
          ctx.drawImage(_fricGlowCv, 0, 0, 28, 14, gx - 14, sy + ph - 14, 28, 14);
        }
        if (p.touchTop) {
          ctx.drawImage(_fricGlowCv, 0, 14, 28, 14, gx - 14, sy, 28, 14);
        }
        ctx.restore();
      } catch (eFg) {
        try { ctx.restore(); } catch (eFg2) {}
      }
    }

    /* Ve Player theo mode (dung sprite that GD + mau Garage + glow + chuyen dong tung bo phan) */
    if (mode === GC.MODE_CUBE) {
      _drawGDCube(sx, sy, pw, ph, p.angle || 0);
    } else if (mode === GC.MODE_SHIP) {
      _drawGDShip(sx, sy, pw, ph, p.angle || 0, p);
    } else if (mode === GC.MODE_BALL) {
      _drawGDBall(sx, sy, pw, ph, p.angle || 0, p);
    } else if (mode === GC.MODE_UFO) {
      _drawGDUFO(sx, sy, pw, ph, p);
    } else if (mode === GC.MODE_WAVE) {
      _drawGDWave(sx, sy, pw, ph, p);
    } else if (mode === GC.MODE_ROBOT) {
      _drawGDRobot(sx, sy, pw, ph, p);
    } else if (mode === GC.MODE_SPIDER) {
      _drawGDSpider(sx, sy, pw, ph, p);
    } else {
      _drawGDCube(sx, sy, pw, ph, p.angle || 0);
    }

    /* Hitbox debug / Pause Settings (Show Hitboxes in Practice Mode / Hitbox On Death) */
    var dbgHb = (window.DebugOverlay && DebugOverlay.isHitboxOn && DebugOverlay.isHitboxOn());
    var isPracHb = (window.LevelManager && LevelManager.isPracticeMode && LevelManager.isPracticeMode()
      && window.MenuPause && MenuPause.getOption && MenuPause.getOption('showHitboxes'));
    var deathHb = (!p.alive && window.MenuPause && MenuPause.getOption && MenuPause.getOption('hitboxOnDeath'));
    if (dbgHb || isPracHb || deathHb) {
      ctx.strokeStyle = '#00ff00';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx, sy, pw, ph);
      if (isPracHb || deathHb) {
        var camXHb = window.Camera ? Camera.getX() : 0;
        var obs = (window.LevelManager && LevelManager.getActiveObstacles)
          ? LevelManager.getActiveObstacles() : [];
        for (var hi = 0; hi < obs.length; hi++) {
          var ho = obs[hi];
          var hw = ho.w || 24;
          var hh = ho.h || 24;
          if (ho.x + hw < camXHb - 24 || ho.x > camXHb + W + 24) continue;
          var hx = ho.x - camXHb;
          var hy = ho.y - camY;
          var isHaz = (ho.type === GC.OBJ_SPIKE || ho.type === GC.OBJ_SPIKE_DOWN ||
                       ho.type === GC.OBJ_SAW || ho.type === GC.OBJ_THORN);
          ctx.strokeStyle = isHaz ? '#ff2222' : '#00d8ff';
          if (ho.type === GC.OBJ_SLOPE) {
            var ori = ho.extra || 0;
            ctx.beginPath();
            if (ori === 0) {
              ctx.moveTo(hx, hy + hh); ctx.lineTo(hx + hw, hy); ctx.lineTo(hx + hw, hy + hh);
            } else if (ori === 1) {
              ctx.moveTo(hx, hy); ctx.lineTo(hx + hw, hy + hh); ctx.lineTo(hx, hy + hh);
            } else if (ori === 2) {
              ctx.moveTo(hx, hy); ctx.lineTo(hx + hw, hy + hh); ctx.lineTo(hx + hw, hy);
            } else {
              ctx.moveTo(hx, hy + hh); ctx.lineTo(hx + hw, hy); ctx.lineTo(hx, hy);
            }
            ctx.closePath();
            ctx.stroke();
          } else {
            ctx.strokeRect(hx, hy, hw, hh);
          }
        }
      }
    }
  }

  var _cubeCvCache = null;

  function _resolveIconPad(prefix, v, fallbackMod, suffix) {
    var n = (v || 0) + 1;
    var exact = (n < 10) ? ('0' + n) : String(n);
    if (window.Assets && Assets.getSpriteRect && Assets.getSpriteRect(prefix + exact + suffix)) {
      return exact;
    }
    var fn = ((v || 0) % fallbackMod) + 1;
    return (fn < 10) ? ('0' + fn) : String(fn);
  }

  /* Cube GD dung sprite that player_01..27 + cac icon mua trong Shop (cache theo icon + mau) */
  function _drawGDCube(x, y, w, h, angleDeg) {
    try {
      var selCube = (window.MenuGarage && MenuGarage.getSelectedCube) ? MenuGarage.getSelectedCube() : 0;
      var cols = (window.MenuGarage && MenuGarage.getColors) ? MenuGarage.getColors() : ['#7dff00', '#00ffff'];
      var glow = (window.MenuGarage && MenuGarage.getGlow) ? MenuGarage.getGlow() : null;
      var pad = _resolveIconPad('player_', selCube, 27, '_001.png');
      var oc = _getTintedIconCanvas(
        'player_' + pad + '_001.png',
        'player_' + pad + '_2_001.png',
        'player_' + pad + '_extra_001.png',
        cols[0], cols[1],
        glow ? ('player_' + pad + '_glow_001.png') : null,
        glow
      );
      if (oc) {
        /* _getTintedIconCanvas co 3px padding moi canh tren canvas 48x48 (42/48) -> bu 1.18x de vien Cube bam sat mat dat/block khong bi ho khe */
        var dw = Math.round(w * 1.18);
        var dh = Math.round(h * 1.18);
        var cx = Math.round(x + w / 2);
        var cy = Math.round(y + h / 2);
        if (!angleDeg) {
          ctx.drawImage(oc, cx - Math.round(dw / 2), cy - Math.round(dh / 2), dw, dh);
        } else {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(angleDeg * Math.PI / 180);
          ctx.drawImage(oc, -Math.round(dw / 2), -Math.round(dh / 2), dw, dh);
          ctx.restore();
        }
        return;
      }
      if (!_cubeCvCache) {
        var cw = 22, ch = 22;
        var c = document.createElement('canvas');
        c.width = cw;
        c.height = ch;
        var cctx = c.getContext('2d');
        if (cctx) {
          cctx.fillStyle = '#000000';
          cctx.fillRect(0, 0, cw, ch);
          cctx.fillStyle = cols[0] || '#7dff00';
          cctx.fillRect(1, 1, cw - 2, ch - 2);
          var in1 = Math.max(10, Math.round(cw * 0.56));
          var o1 = Math.round((cw - in1) / 2);
          cctx.fillStyle = '#000000';
          cctx.fillRect(o1, o1, in1, in1);
          var in2 = Math.max(8, in1 - 2);
          var o2 = Math.round((cw - in2) / 2);
          cctx.fillStyle = '#1838d8';
          cctx.fillRect(o2, o2, in2, in2);
          var in3 = Math.max(6, in2 - 2);
          var o3 = Math.round((cw - in3) / 2);
          cctx.fillStyle = '#000000';
          cctx.fillRect(o3, o3, in3, in3);
          var in4 = Math.max(4, in3 - 2);
          var o4 = Math.round((cw - in4) / 2);
          cctx.fillStyle = cols[1] || '#00ffff';
          cctx.fillRect(o4, o4, in4, in4);
          _cubeCvCache = c;
        }
      }
      if (_cubeCvCache) {
        if (!angleDeg) {
          ctx.drawImage(_cubeCvCache, Math.round(x), Math.round(y), w, h);
        } else {
          ctx.save();
          ctx.translate(Math.round(x + w / 2), Math.round(y + h / 2));
          ctx.rotate(angleDeg * Math.PI / 180);
          ctx.drawImage(_cubeCvCache, -Math.round(w / 2), -Math.round(h / 2), w, h);
          ctx.restore();
        }
        return;
      }
    } catch (e0) {}
    ctx.fillStyle = '#7dff00';
    ctx.fillRect(x, y, w, h);
  }

  var _vehPartCache = {};
  var _shipCanvasKey = '';
  var _shipCanvas = null;

  function _getPlayerCols() {
    var cols = (window.MenuGarage && MenuGarage.getColors) ? MenuGarage.getColors() : ['#7dff00', '#00ffff'];
    var glow = (!noGlowFade && window.MenuGarage && MenuGarage.getGlow) ? MenuGarage.getGlow() : null;
    return { c1: cols[0] || '#7dff00', c2: cols[1] || '#00ffff', glow: glow };
  }

  function _tintSpritePart(img, r, colHex) {
    var ss = img._sheetScale || 1;
    var nw = img.naturalWidth || img.width || 0;
    var nh = img.naturalHeight || img.height || 0;
    if (nw <= 0 || nh <= 0) return null;
    var sx = Math.max(0, Math.min(nw - 1, r.x * ss));
    var sy = Math.max(0, Math.min(nh - 1, r.y * ss));
    var srcW = Math.max(1, Math.min(nw - sx, (r.rot ? r.h : r.w) * ss));
    var srcH = Math.max(1, Math.min(nh - sy, (r.rot ? r.w : r.h) * ss));
    var c = document.createElement('canvas');
    c.width = r.w;
    c.height = r.h;
    var cctx = c.getContext('2d');
    if (r.rot) {
      cctx.save();
      cctx.translate(r.w / 2, r.h / 2);
      cctx.rotate(-Math.PI / 2);
      cctx.drawImage(img, sx, sy, srcW, srcH, -r.h / 2, -r.w / 2, r.h, r.w);
      cctx.restore();
    } else {
      cctx.drawImage(img, sx, sy, srcW, srcH, 0, 0, r.w, r.h);
    }
    if (colHex) {
      var m = document.createElement('canvas');
      m.width = r.w;
      m.height = r.h;
      var mctx = m.getContext('2d');
      mctx.drawImage(c, 0, 0);
      mctx.globalCompositeOperation = 'multiply';
      mctx.fillStyle = colHex;
      mctx.fillRect(0, 0, r.w, r.h);
      mctx.globalCompositeOperation = 'destination-in';
      mctx.drawImage(c, 0, 0);
      return m;
    }
    return c;
  }

  function _getVehPart(frameName, colHex) {
    if (!frameName || !window.Assets || !Assets.getSpriteRect || !Assets.getSheetByName) return null;
    var key = frameName + '|' + (colHex || '');
    if (_vehPartCache[key]) return _vehPartCache[key];
    var r = Assets.getSpriteRect(frameName);
    if (!r) return null;
    var img = Assets.getSheetByName(r.sheet);
    if (!img || !img.complete || !img.naturalWidth) return null;
    try {
      var cv = _tintSpritePart(img, r, colHex);
      if (cv) _vehPartCache[key] = cv;
      return cv;
    } catch (e) {
      return null;
    }
  }

  function _getShipCanvas(c1, c2, glow) {
    c1 = c1 || '#7dff00';
    c2 = c2 || '#00ffff';
    var key = c1 + '|' + c2 + '|' + (glow || '');
    if (_shipCanvas && _shipCanvasKey === key) return _shipCanvas;
    var p1 = _getVehPart('ship_01_001.png', c1);
    var p2 = _getVehPart('ship_01_2_001.png', c2);
    if (!p1 || !p2) return null;
    var pg = glow ? _getVehPart('ship_01_glow_001.png', glow) : null;
    try {
      var cw = p1.width + 6, ch = p1.height + 6;
      var c = document.createElement('canvas');
      c.width = cw;
      c.height = ch;
      var cctx = c.getContext('2d');
      if (pg) {
        cctx.save();
        cctx.globalCompositeOperation = 'lighter';
        cctx.globalAlpha = 0.72;
        cctx.drawImage(pg, (cw - pg.width) / 2, (ch - pg.height) / 2);
        cctx.restore();
      }
      cctx.drawImage(p1, (cw - p1.width) / 2, (ch - p1.height) / 2);
      cctx.drawImage(p2, (cw - p2.width) / 2 + 2, (ch - p2.height) / 2 - 10);
      _shipCanvas = c;
      _shipCanvasKey = key;
      return c;
    } catch (e) {
      return null;
    }
  }

  /* Ship GD: dung sprite theo icon da chon trong Garage (ship_01..ship_27...) + mau Garage + glow + lat trong luc + Cube ngoi tren */
  function _drawGDShip(x, y, w, h, angleDeg, p) {
    var pc = _getPlayerCols();
    var gDir = (p && p.gravDir) ? p.gravDir : 1;
    var selShip = (window.MenuGarage && MenuGarage.getSelectedVehicle) ? MenuGarage.getSelectedVehicle(1) : 0;
    var sPad = _resolveIconPad('ship_', selShip, 7, '_001.png');
    try {
      ctx.save();
      ctx.translate(Math.round(x + w / 2), Math.round(y + h / 2));
      if (angleDeg) ctx.rotate(angleDeg * Math.PI / 180);
      if (gDir < 0) ctx.scale(1, -1);

      /* 1. Cube nho ngoi o khoang lai */
      var cSz = Math.max(7, Math.round(h * 0.72));
      _drawGDCube(-cSz * 0.5, -cSz * 0.95, cSz, cSz, 0);

      /* 2. Sprite Ship (ship_01 dung _getShipCanvas, cac ship khac dung _getTintedIconCanvas) */
      if (sPad === '01') {
        var sc = _getShipCanvas(pc.c1, pc.c2, pc.glow);
        if (sc) {
          var scaleS = (w / 24) * 0.36;
          var dw = sc.width * scaleS;
          var dh = sc.height * scaleS;
          ctx.drawImage(sc, -dw / 2, -dh / 2 + 2, dw, dh);
        } else {
          ctx.fillStyle = pc.c1;
          ctx.fillRect(-10, -2, 20, 8);
        }
      } else {
        var shipOc = _getTintedIconCanvas(
          'ship_' + sPad + '_001.png', 'ship_' + sPad + '_2_001.png', 'ship_' + sPad + '_extra_001.png',
          pc.c1, pc.c2,
          pc.glow ? ('ship_' + sPad + '_glow_001.png') : null,
          pc.glow
        );
        if (shipOc) {
          var sSz = Math.round(w * 1.45);
          ctx.drawImage(shipOc, -sSz / 2, -sSz / 2 + 2, sSz, sSz);
        } else {
          ctx.fillStyle = pc.c1;
          ctx.fillRect(-10, -2, 20, 8);
        }
      }
      ctx.restore();
    } catch (e) {
      try { ctx.restore(); } catch (e2) {}
    }
  }

  /* Ball GD: player_ball theo icon da chon trong Garage xoay lien tuc theo huong lan + glow */
  function _drawGDBall(x, y, w, h, angleDeg, p) {
    var pc = _getPlayerCols();
    var gDir = (p && p.gravDir) ? p.gravDir : 1;
    var ang = angleDeg || ((_playAnimTick * 9 * gDir) % 360);
    var selBall = (window.MenuGarage && MenuGarage.getSelectedVehicle) ? MenuGarage.getSelectedVehicle(2) : 0;
    var bPad = _resolveIconPad('player_ball_', selBall, 5, '_001.png');
    try {
      ctx.save();
      ctx.translate(Math.round(x + w / 2), Math.round(y + h / 2));
      ctx.rotate(ang * Math.PI / 180);
      var oc = _getTintedIconCanvas(
        'player_ball_' + bPad + '_001.png', 'player_ball_' + bPad + '_2_001.png', 'player_ball_' + bPad + '_extra_001.png',
        pc.c1, pc.c2,
        pc.glow ? ('player_ball_' + bPad + '_glow_001.png') : null,
        pc.glow
      );
      if (oc) {
        var sz = Math.round(w * 1.18);
        ctx.drawImage(oc, -sz / 2, -sz / 2, sz, sz);
      } else {
        _drawCircle(0, 0, w / 2, pc.c1);
      }
      ctx.restore();
    } catch (e) {
      try { ctx.restore(); } catch (e2) {}
    }
  }

  /* UFO GD (bird_XX): Cube ngoi trong vom kinh + than dia bay theo icon da chon trong Garage */
  function _drawGDUFO(x, y, w, h, p) {
    var pc = _getPlayerCols();
    var gDir = (p && p.gravDir) ? p.gravDir : 1;
    var vy = (p && p.vy) ? p.vy : 0;
    var tilt = Math.max(-18, Math.min(18, vy * 0.04));
    var squash = (vy * gDir < -180) ? 1.08 : 1.0;
    var selUfo = (window.MenuGarage && MenuGarage.getSelectedVehicle) ? MenuGarage.getSelectedVehicle(3) : 0;
    var uPad = _resolveIconPad('bird_', selUfo, 7, '_001.png');
    try {
      ctx.save();
      ctx.translate(Math.round(x + w / 2), Math.round(y + h / 2));
      if (tilt) ctx.rotate(tilt * Math.PI / 180);
      if (gDir < 0) ctx.scale(1, -1);
      if (squash !== 1) ctx.scale(1 / squash, squash);

      if (uPad !== '01') {
        var cSzU = Math.max(6, Math.round(h * 0.56));
        _drawGDCube(-cSzU * 0.5, -cSzU * 0.95, cSzU, cSzU, 0);
        var ufoOc = _getTintedIconCanvas(
          'bird_' + uPad + '_001.png', 'bird_' + uPad + '_2_001.png', 'bird_' + uPad + '_3_001.png',
          pc.c1, pc.c2,
          pc.glow ? ('bird_' + uPad + '_glow_001.png') : null,
          pc.glow, true
        );
        if (ufoOc) {
          var uSz = Math.round(w * 1.38);
          ctx.drawImage(ufoOc, -uSz / 2, -uSz / 2, uSz, uSz);
          ctx.restore();
          return;
        }
      }

      var b1 = _getVehPart('bird_01_001.png', pc.c1);
      var b2 = _getVehPart('bird_01_2_001.png', pc.c2);
      var b3 = _getVehPart('bird_01_3_001.png', null);
      var bg = pc.glow ? _getVehPart('bird_01_glow_001.png', pc.glow) : null;
      var uRatio = (w || 22) / 22;
      var sc = 0.72 * uRatio;

      if (bg) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.65;
        ctx.drawImage(bg, -bg.width * sc / 2, -bg.height * sc / 2 + 4 * uRatio, bg.width * sc, bg.height * sc);
        ctx.restore();
      }
      /* Cube nho ngoi trong khoang kinh UFO */
      _drawGDCube(-5.5 * uRatio, -11.5 * uRatio, 11 * uRatio, 11 * uRatio, 0);
      /* Vom kinh trong suot ben tren Cube */
      if (b3) {
        ctx.save();
        ctx.globalAlpha = 0.75;
        ctx.drawImage(b3, -b3.width * sc / 2, -b3.height * sc / 2 - 4 * uRatio, b3.width * sc, b3.height * sc);
        ctx.restore();
      }
      /* Dia UFO phia duoi */
      if (b2) ctx.drawImage(b2, -b2.width * sc / 2, -b2.height * sc / 2 + 2.5 * uRatio, b2.width * sc, b2.height * sc);
      if (b1) ctx.drawImage(b1, -b1.width * sc / 2, -b1.height * sc / 2 + 4.5 * uRatio, b1.width * sc, b1.height * sc);
      if (!b1) _drawCircle(0, 0, 10 * uRatio, pc.c1);
      ctx.restore();
    } catch (e) {
      try { ctx.restore(); } catch (e2) {}
    }
  }

  /* Wave GD (dart_XX): mui ten xoay dung goc bay +-45 do + glow sang ruc */
  function _drawGDWave(x, y, w, h, p) {
    var pc = _getPlayerCols();
    var vy = (p && p.vy) ? p.vy : 0;
    var spd = (window.Camera && Camera.getSpeed) ? (Camera.getSpeed() || 250) : 250;
    var angRad = Math.atan2(vy, spd);
    var selWave = (window.MenuGarage && MenuGarage.getSelectedVehicle) ? MenuGarage.getSelectedVehicle(4) : 0;
    var wPad = _resolveIconPad('dart_', selWave, 5, '_001.png');
    try {
      ctx.save();
      ctx.translate(Math.round(x + w / 2), Math.round(y + h / 2));
      ctx.rotate(angRad);
      if (wPad !== '01') {
        var wOc = _getTintedIconCanvas(
          'dart_' + wPad + '_001.png', 'dart_' + wPad + '_2_001.png', 'dart_' + wPad + '_extra_001.png',
          pc.c1, pc.c2,
          pc.glow ? ('dart_' + wPad + '_glow_001.png') : null,
          pc.glow
        );
        if (wOc) {
          var wSz = Math.round(w * 1.45);
          ctx.drawImage(wOc, -wSz / 2, -wSz / 2, wSz, wSz);
          ctx.restore();
          return;
        }
      }
      var d1 = _getVehPart('dart_01_001.png', pc.c1);
      var d2 = _getVehPart('dart_01_2_001.png', pc.c2);
      var dg = _getVehPart('dart_01_glow_001.png', pc.glow || pc.c2);
      var wRatio = (w || 14) / 14;
      var sc = 0.78 * wRatio;
      if (dg) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = pc.glow ? 0.78 : 0.35;
        ctx.drawImage(dg, -dg.width * sc / 2, -dg.height * sc / 2, dg.width * sc, dg.height * sc);
        ctx.restore();
      }
      if (d2) ctx.drawImage(d2, -d2.width * sc / 2 - 4 * wRatio, -d2.height * sc / 2, d2.width * sc, d2.height * sc);
      if (d1) ctx.drawImage(d1, -d1.width * sc / 2, -d1.height * sc / 2, d1.width * sc, d1.height * sc);
      if (!d1) _drawDiamond(-5 * wRatio, -7 * wRatio, 10 * wRatio, 14 * wRatio, pc.c2);
      ctx.restore();
    } catch (e) {
      try { ctx.restore(); } catch (e2) {}
    }
  }

  /* RobTop Robot_AnimDesc.plist exact keyframes: [tag(0..6), x, y, rotDeg]
     0:back_shin(03), 1:back_thigh(02), 2:back_foot(04), 3:head(01), 4:front_shin(03), 5:front_thigh(02), 6:front_foot(04) */
  var _ROBOT_ANIM = {
    run: [
      [[0,-7.5,-5.17,100.3],[1,-3.65,-1.95,26.6],[2,-14.5,-4.92,114.6],[3,0.33,5.97,-3.8],[4,-0.57,-5.55,-54.7],[5,-4.17,-0.23,-16.3],[6,6.1,-8.07,-36.6]],
      [[0,-4.62,-5.83,89.7],[1,-1.98,-2.4,4.3],[2,-12.22,-6.62,108.5],[3,0.35,5.25,-2.8],[4,-0.7,-7.33,-58.7],[5,-5.25,-2.0,0.3],[6,4.95,-9.62,-18.3]],
      [[0,-1.75,-6.47,78.7],[1,-0.3,-2.83,-17.5],[2,-9.97,-8.3,102.8],[3,0.42,4.33,-2.0],[4,-0.8,-9.05,-62.4],[5,-6.12,-2.52,16.8],[6,3.85,-11.22,0.0]],
      [[0,0.78,-4.65,63.4],[1,1.43,-0.28,-28.1],[2,-4.97,-8.18,73.5],[3,0.38,3.85,0.1],[4,-5.08,-7.42,-35.8],[5,-6.97,-1.38,30.1],[6,-1.82,-11.22,0.0]],
      [[0,2.42,-2.08,26.4],[1,-0.9,3.3,-38.6],[2,0.05,-8.03,44.1],[3,0.33,4.45,0.5],[4,-9.35,-5.78,-9.0],[5,-7.83,-0.17,43.1],[6,-7.5,-11.22,0.0]],
      [[0,4.6,-2.75,-4.8],[1,-1.12,2.42,-40.9],[2,6.12,-6.58,-2.3],[3,0.33,5.47,0.0],[4,-11.1,-3.2,24.5],[5,-7.58,1.15,53.4],[6,-13.53,-8.68,41.6]],
      [[0,5.95,-2.62,-58.2],[1,-1.85,2.8,-42.9],[2,12.2,-5.17,-48.9],[3,0.45,6.6,-1.8],[4,-12.9,-0.62,58.4],[5,-7.42,2.4,63.7],[6,-18.45,-4.53,83.5]],
      [[0,3.33,-4.33,-57.7],[1,-2.1,1.4,-8.5],[2,9.95,-6.65,-42.9],[3,0.33,7.08,-3.8],[4,-11.9,-2.1,79.5],[5,-7.22,1.0,45.1],[6,-18.2,-3.92,99.0]],
      [[0,0.65,-6.0,-56.9],[1,-2.83,0.1,14.6],[2,7.67,-8.07,-36.6],[3,0.28,6.45,-4.0],[4,-10.88,-3.6,100.3],[5,-7.03,-0.4,26.6],[6,-17.88,-3.35,114.6]],
      [[0,-1.25,-7.2,-52.2],[1,-3.17,-1.4,36.8],[2,4.95,-9.65,-18.3],[3,0.25,5.62,-3.8],[4,-8.55,-4.95,89.7],[5,-5.9,-1.52,4.3],[6,-16.18,-5.75,108.5]],
      [[0,-3.17,-8.35,-47.6],[1,-3.88,-2.75,48.1],[2,2.27,-11.22,0.0],[3,0.38,4.53,-1.8],[4,-6.25,-6.35,78.7],[5,-4.8,-2.67,-17.5],[6,-14.47,-8.18,102.8]],
      [[0,-5.2,-7.28,-11.0],[1,-4.03,-1.27,33.8],[2,-2.45,-11.22,0.0],[3,0.33,3.77,0.6],[4,-4.9,-5.85,71.7],[5,-3.73,-1.62,-26.6],[6,-10.95,-8.55,81.7]],
      [[0,-7.2,-6.12,25.1],[1,-4.1,0.28,19.3],[2,-7.17,-11.22,0.0],[3,0.4,4.72,0.6],[4,-4.03,-6.05,58.2],[5,-2.6,-0.6,-35.3],[6,-6.78,-9.53,54.0]],
      [[0,-9.68,-4.17,47.1],[1,-4.97,1.05,36.8],[2,-11.72,-7.83,41.6],[3,0.38,5.62,-0.5],[4,0.42,-4.72,3.0],[5,-2.1,0.28,-39.1],[6,1.23,-10.35,5.8]],
      [[0,-12.12,-2.2,69.2],[1,-5.85,1.85,54.4],[2,-16.32,-4.42,83.5],[3,0.3,6.53,-1.5],[4,4.47,-4.2,-58.2],[5,-1.62,1.12,-42.9],[6,9.72,-6.08,-48.9]],
      [[0,-9.8,-3.7,84.7],[1,-4.75,-0.07,40.6],[2,-15.4,-4.67,99.0],[3,0.38,6.17,-2.5],[4,1.95,-4.88,-56.4],[5,-2.6,0.5,-29.6],[6,7.92,-7.08,-42.9]]
    ],
    jump: [
      [[0,-5.25,-4.17,-39.0],[1,-4.03,1.8,26.6],[2,-2.25,-9.07,7.6],[3,0.33,6.6,-7.8],[4,-7.6,-3.58,-20.4],[5,-7.55,1.07,39.8],[6,-4.65,-9.88,21.4]],
      [[0,-5.88,-4.2,-31.9],[1,-4.03,1.8,26.6],[2,-3.1,-9.25,9.8],[3,0.33,6.88,-10.0],[4,-7.95,-4.05,-20.4],[5,-7.78,0.7,39.8],[6,-5.1,-10.32,18.9]],
      [[0,-6.53,-4.28,-23.3],[1,-4.03,1.8,26.6],[2,-4.03,-9.4,12.5],[3,0.33,7.1,-12.0],[4,-8.35,-4.58,-20.4],[5,-8.05,0.33,39.8],[6,-5.65,-10.88,15.9]],
      [[0,-6.3,-4.22,-28.5],[1,-4.05,1.8,26.6],[2,-3.6,-9.35,11.7],[3,0.33,7.0,-11.0],[4,-8.18,-4.38,-20.4],[5,-7.95,0.53,39.8],[6,-5.42,-10.65,17.1]],
      [[0,-5.85,-4.1,-39.1],[1,-4.03,1.8,26.6],[2,-2.55,-9.22,9.8],[3,0.33,6.75,-9.0],[4,-7.83,-3.88,-20.3],[5,-7.7,0.85,39.8],[6,-4.92,-10.18,19.6]]
    ],
    fall: [
      [[0,-0.93,-8.0,-33.4],[1,-2.92,-1.02,36.8],[2,2.95,-11.25,-21.9],[3,0.25,5.62,1.9],[4,-6.78,-6.67,-8.2],[5,-6.15,-0.4,47.8],[6,-4.35,-11.8,-14.7]],
      [[0,-1.18,-7.7,-35.6],[1,-2.95,-0.8,39.7],[2,2.88,-11.0,-26.5],[3,0.3,5.65,3.0],[4,-6.97,-6.9,-11.1],[5,-6.33,-0.35,49.1],[6,-4.28,-11.65,-18.8]],
      [[0,-1.43,-7.38,-38.1],[1,-2.92,-0.53,42.8],[2,2.83,-10.62,-31.4],[3,0.25,5.62,4.2],[4,-7.15,-7.05,-14.1],[5,-6.4,-0.28,50.5],[6,-4.22,-11.43,-23.1]],
      [[0,-1.32,-7.53,-36.9],[1,-2.95,-0.68,41.3],[2,2.83,-10.8,-29.1],[3,0.2,5.67,3.6],[4,-7.08,-7.0,-12.6],[5,-6.33,-0.3,49.9],[6,-4.25,-11.53,-21.0]],
      [[0,-1.07,-7.83,-34.6],[1,-2.9,-0.93,38.4],[2,2.92,-11.07,-24.5],[3,0.23,5.62,2.5],[4,-6.85,-6.78,-9.8],[5,-6.2,-0.38,48.6],[6,-4.35,-11.7,-16.8]]
    ]
  };

  function _drawGDRobot(x, y, w, h, p) {
    var pc = _getPlayerCols();
    var gDir = (p && p.gravDir) ? p.gravDir : 1;
    var onG = !!(p && p.onGroundX);
    var vy = (p && p.vy) ? p.vy : 0;
    var selR = (window.MenuGarage && MenuGarage.getSelectedVehicle) ? MenuGarage.getSelectedVehicle(5) : 0;
    var rPad = _resolveIconPad('robot_', selR, 5, '_01_001.png');
    var animSeq = onG ? _ROBOT_ANIM.run : ((vy * gDir < 0) ? _ROBOT_ANIM.jump : _ROBOT_ANIM.fall);
    var fpsMul = onG ? 0.42 : 0.25;
    var fPos = (_playAnimTick * fpsMul) % animSeq.length;
    var f0 = Math.floor(fPos);
    var f1 = (f0 + 1) % animSeq.length;
    var ft = fPos - f0;
    var fr0 = animSeq[f0];
    var fr1 = animSeq[f1];
    try {
      ctx.save();
      ctx.translate(Math.round(x + w / 2), Math.round(y + h / 2));
      if (gDir < 0) ctx.scale(1, -1);

      var hd1 = _getVehPart('robot_' + rPad + '_01_001.png', pc.c1) || _getVehPart('robot_01_01_001.png', pc.c1);
      var hd2 = _getVehPart('robot_' + rPad + '_01_2_001.png', pc.c2) || _getVehPart('robot_01_01_2_001.png', pc.c2);
      var hdg = pc.glow ? (_getVehPart('robot_' + rPad + '_01_glow_001.png', pc.glow) || _getVehPart('robot_01_01_glow_001.png', pc.glow)) : null;
      var lg1 = _getVehPart('robot_' + rPad + '_02_001.png', pc.c1) || _getVehPart('robot_01_02_001.png', pc.c1);
      var lg2 = _getVehPart('robot_' + rPad + '_03_001.png', pc.c2) || _getVehPart('robot_01_03_001.png', pc.c2);
      var ft1 = _getVehPart('robot_' + rPad + '_04_001.png', pc.c1) || _getVehPart('robot_01_04_001.png', pc.c1);

      /* 1 GD block = 30 Cocos2d units; scale smoothly for Normal (22px) and Mini (14px) */
      var uSc = (w || GC.PLAYER_SIZE) / 30;
      var spSc = uSc * 0.52; /* -hd sprite scale relative to Cocos2d points */

      /* Lua phan luc duoi chan khi dang bay len */
      if (!onG && vy * gDir < -40) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        var flH = (6 + ((_playAnimTick * 3) % 5)) * uSc;
        ctx.fillStyle = pc.c2;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.moveTo(-4 * uSc, 11 * uSc); ctx.lineTo(4 * uSc, 11 * uSc); ctx.lineTo(0, 11 * uSc + flH);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      for (var pi = 0; pi < fr0.length; pi++) {
        var a0 = fr0[pi], a1 = fr1[pi];
        var tag = a0[0];
        var px = (a0[1] + (a1[1] - a0[1]) * ft) * uSc;
        var py = -(a0[2] + (a1[2] - a0[2]) * ft) * uSc;
        var dr = a1[3] - a0[3];
        if (dr > 180) dr -= 360;
        else if (dr < -180) dr += 360;
        var rotRad = (a0[3] + dr * ft) * Math.PI / 180;

        ctx.save();
        ctx.translate(px, py);
        if (rotRad) ctx.rotate(rotRad);
        if (tag <= 2) ctx.globalAlpha = 0.72; /* back leg darker (back01/02/03) */

        if (tag === 3) {
          if (hdg) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.68;
            ctx.drawImage(hdg, -hdg.width * spSc / 2, -hdg.height * spSc / 2, hdg.width * spSc, hdg.height * spSc);
            ctx.restore();
          }
          if (hd2) ctx.drawImage(hd2, -hd2.width * spSc / 2, -hd2.height * spSc / 2, hd2.width * spSc, hd2.height * spSc);
          if (hd1) ctx.drawImage(hd1, -hd1.width * spSc / 2, -hd1.height * spSc / 2, hd1.width * spSc, hd1.height * spSc);
        } else if (tag === 1 || tag === 5) {
          if (lg1) ctx.drawImage(lg1, -lg1.width * spSc / 2, -lg1.height * spSc / 2, lg1.width * spSc, lg1.height * spSc);
        } else if (tag === 0 || tag === 4) {
          if (lg2) ctx.drawImage(lg2, -lg2.width * spSc / 2, -lg2.height * spSc / 2, lg2.width * spSc, lg2.height * spSc);
        } else if (tag === 2 || tag === 6) {
          if (ft1) ctx.drawImage(ft1, -ft1.width * spSc / 2, -ft1.height * spSc / 2, ft1.width * spSc, ft1.height * spSc);
        }
        ctx.restore();
      }
      if (!hd1) _drawGDCube(-w / 2, -h / 2, w, h, 0);
      ctx.restore();
    } catch (e) {
      try { ctx.restore(); } catch (e2) {}
    }
  }

  /* Spider GD (spider_01): than + mat phat sang + 4 chan bo nhanh + lat trong luc */
  function _drawGDSpider(x, y, w, h, p) {
    var pc = _getPlayerCols();
    var gDir = (p && p.gravDir) ? p.gravDir : 1;
    var onG = !!(p && p.onGroundX);
    var ph = _playAnimTick * 0.44;
    var bob = onG ? Math.sin(ph * 2) * 1.1 : 0;
    try {
      ctx.save();
      ctx.translate(Math.round(x + w / 2), Math.round(y + h / 2));
      if (gDir < 0) ctx.scale(1, -1);

      var selS = (window.MenuGarage && MenuGarage.getSelectedVehicle) ? MenuGarage.getSelectedVehicle(6) : 0;
      var sPad = _resolveIconPad('spider_', selS, 3, '_01_001.png');
      var bd1 = _getVehPart('spider_' + sPad + '_01_001.png', pc.c1);
      var bd2 = _getVehPart('spider_' + sPad + '_01_2_001.png', pc.c2);
      var bde = _getVehPart('spider_' + sPad + '_01_extra_001.png', null);
      var bdg = pc.glow ? _getVehPart('spider_' + sPad + '_01_glow_001.png', pc.glow) : null;
      var lBack = _getVehPart('spider_' + sPad + '_02_001.png', pc.c1);
      var lMid = _getVehPart('spider_' + sPad + '_03_001.png', pc.c1);
      var lFront = _getVehPart('spider_' + sPad + '_04_001.png', pc.c1);
      var spRatio = (w || 22) / 22;
      var sc = 0.66 * spRatio;

      function drawSpLeg(imgL, ox, oy, ang, dim) {
        if (!imgL) return;
        ctx.save();
        if (dim) ctx.globalAlpha = 0.72;
        ctx.translate(ox * spRatio, oy * spRatio);
        ctx.rotate(ang);
        ctx.drawImage(imgL, -imgL.width * sc / 2, -2 * spRatio, imgL.width * sc, imgL.height * sc);
        ctx.restore();
      }

      var a1 = onG ? Math.sin(ph) * 0.48 : 0.35;
      var a2 = onG ? Math.sin(ph + 1.6) * 0.48 : -0.25;
      var a3 = onG ? Math.sin(ph + 3.1) * 0.48 : 0.25;
      var a4 = onG ? Math.sin(ph + 4.7) * 0.48 : -0.35;

      /* 2 chan phia sau */
      drawSpLeg(lBack, -7, 2, a1 + 0.25, true);
      drawSpLeg(lMid, 3, 2, a3 - 0.15, true);

      /* Than + mat phat sang + glow */
      var bobS = bob * spRatio;
      if (bdg) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.7;
        ctx.drawImage(bdg, -bdg.width * sc / 2, -bdg.height * sc / 2 - 2 * spRatio + bobS, bdg.width * sc, bdg.height * sc);
        ctx.restore();
      }
      if (bd1) ctx.drawImage(bd1, -bd1.width * sc / 2, -bd1.height * sc / 2 - 2 * spRatio + bobS, bd1.width * sc, bd1.height * sc);
      if (bd2) ctx.drawImage(bd2, -bd2.width * sc / 2 + 3 * spRatio, -bd2.height * sc / 2 - 1 * spRatio + bobS, bd2.width * sc, bd2.height * sc);
      if (bde) ctx.drawImage(bde, -bde.width * sc / 2 + 3 * spRatio, -bde.height * sc / 2 - 1 * spRatio + bobS, bde.width * sc, bde.height * sc);

      /* 2 chan phia truoc */
      drawSpLeg(lMid, -2, 2, a2, false);
      drawSpLeg(lFront, 7, 3, a4 - 0.25, false);

      if (!bd1) _drawGDCube(-w / 2, -h / 2, w, h, 0);
      ctx.restore();
    } catch (e) {
      try { ctx.restore(); } catch (e2) {}
    }
  }

  function _drawCircle(x, y, r, col) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();

    /* Eye */
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x, y - 2, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  /* Hieu ung vo tung random thanh nhieu manh khi chet (DeathEffect 1 trong GD) */
  function _drawExplosion(cx, cy, age) {
    /* Vong tron CCCircleWave lan rong tu tam */
    var waveT = Math.min(1, age / 20);
    if (waveT < 1) {
      try {
        ctx.save();
        ctx.globalAlpha = (1 - waveT) * 0.9;
        ctx.strokeStyle = '#7dff00';
        ctx.lineWidth = Math.max(1, 2.5 * (1 - waveT));
        ctx.beginPath();
        ctx.arc(cx, cy, 6 + waveT * 34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } catch (eW) {}
    }

    /* Chop sang nhe luc moi vo (age < 5) */
    if (age < 5) {
      try {
        ctx.save();
        ctx.globalAlpha = (1 - age / 5) * 0.75;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx, cy, 10 + age * 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } catch (eF) {}
    }

    /* Cac manh vo random xoay & roi voi trong luc nhe */
    for (var i = 0; i < deathSparks.length; i++) {
      var s = deathSparks[i];
      if (age >= s.life) continue;
      var a = Math.max(0, 1 - (age / s.life));
      var sx = s.x + s.vx * age;
      var sy = s.y + s.vy * age + 0.08 * age * age;
      try {
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(sx, sy);
        ctx.rotate(s.rot + s.vrot * age);
        if (s.border) {
          ctx.fillStyle = '#000000';
          ctx.fillRect(-s.w / 2 - 0.8, -s.h / 2 - 0.8, s.w + 1.6, s.h + 1.6);
        }
        ctx.fillStyle = s.col;
        ctx.fillRect(-s.w / 2, -s.h / 2, s.w, s.h);
        ctx.restore();
      } catch (eS) {
        try { ctx.restore(); } catch (eR) {}
      }
    }
  }

  /* Man hinh NEW BEST! + % moi + Orbs bay len goc tren phai kieu PlayLayer::showNewBest */
  function _drawNewBestOverlay(nb, age) {
    if (age < 8) return;
    var t = Math.min(1, (age - 8) / 14);
    var pop = (t < 0.7) ? (0.4 + 0.75 * (t / 0.7)) : (1.15 - 0.15 * ((t - 0.7) / 0.3));

    /* 1. Tieu de GJ_newBest_001.png (573x97 -> ~184x31) */
    if (window.Assets && Assets.drawSprite) {
      var nbW = 184 * pop;
      var nbH = 31 * pop;
      Assets.drawSprite(ctx, 'GJ_newBest_001.png', (W - nbW) / 2, 74 - nbH / 2, nbW, nbH);
    } else {
      _goldText('NEW BEST!', W / 2, 74, 18, 'center');
    }

    /* 2. Phan tram ky luc moi */
    _whiteText(nb.pct + '%', W / 2, 110, 16, 'center');

    /* 3. So Orbs nhan them (+12 + icon) va cac vien Orb bay len goc tren phai */
    if (nb.orbs > 0) {
      var orbStr = '+' + nb.orbs;
      var tw = (window.Assets && Assets.measureBMText)
        ? Assets.measureBMText('bigFont.png', orbStr, 10) : (orbStr.length * 8);
      var iconSz = 12;
      var totalW = tw + 4 + iconSz;
      var startX = (W - totalW) / 2;
      _whiteText(orbStr, startX, 136, 10, 'left');
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'currencyOrbIcon_001.png', startX + tw + 4, 136 - iconSz / 2, iconSz, iconSz);
      }

      /* Cac vien orb ban ra tu NEW BEST & bay tu khap man hinh len goc tren phai kem duoi pixel xanh */
      var flyAge = age - 10;
      var orbCount = Math.min(28, Math.max(14, nb.orbs));
      var arrived = 0;
      for (var i = 0; i < orbCount; i++) {
        var h1 = ((i * 73 + 19) % 100) / 100;
        var h2 = ((i * 41 + 53) % 100) / 100;
        var delay = (i % 9) * 3 + Math.floor(i / 9) * 5;
        var durF = 44 + (i % 4) * 5;
        var ft = (flyAge - delay) / durF;
        if (ft >= 1) {
          arrived++;
          continue;
        }
        if (ft > 0) {
          /* Nua dau ban tung len/toa ra tu tam NEW BEST; nua sau roi & quet tu khap man hinh */
          var sx0, sy0, cx0, cy0;
          if (i % 2 === 0) {
            var ang = (h1 * Math.PI * 2);
            sx0 = W / 2 + Math.cos(ang) * (10 + h2 * 24);
            sy0 = 104 + Math.sin(ang) * (8 + h2 * 18);
            cx0 = W / 2 + Math.cos(ang) * (75 + h2 * 95);
            cy0 = 110 + Math.sin(ang) * (55 + h1 * 70) - 24;
          } else {
            var edge = i % 4;
            if (edge === 1) { sx0 = 12 + h1 * 120; sy0 = H - 8 - h2 * 60; }
            else if (edge === 3) { sx0 = 18 + h1 * 240; sy0 = 18 + h2 * 65; }
            else { sx0 = W - 20 - h1 * 90; sy0 = H - 10 - h2 * 80; }
            cx0 = (sx0 + W) * 0.5 + (h2 - 0.5) * 70;
            cy0 = Math.min(H - 20, sy0 + (h1 - 0.65) * 80);
          }
          var ex0 = W - 14;
          var ey0 = 12;

          /* Ve duoi hat pixel xanh cyan phia sau moi vien orb */
          for (var tr = 3; tr >= 1; tr--) {
            var tu = Math.max(0, ft - tr * 0.045);
            var uu = tu * tu * (3 - 2 * tu);
            var tx = (1 - uu) * (1 - uu) * sx0 + 2 * (1 - uu) * uu * cx0 + uu * uu * ex0;
            var ty = (1 - uu) * (1 - uu) * sy0 + 2 * (1 - uu) * uu * cy0 + uu * uu * ey0;
            ctx.fillStyle = (tr === 1) ? '#58e8ff' : '#1898ff';
            ctx.fillRect(Math.round(tx - 1), Math.round(ty - 1), 2, 2);
          }

          var u = ft * ft * (3 - 2 * ft);
          var px = (1 - u) * (1 - u) * sx0 + 2 * (1 - u) * u * cx0 + u * u * ex0;
          var py = (1 - u) * (1 - u) * sy0 + 2 * (1 - u) * u * cy0 + u * u * ey0;

          if (window.Assets && Assets.drawSprite) {
            Assets.drawSprite(ctx, 'currencyOrb_001.png', px - 5.5, py - 5.5, 11, 11);
          }
        }
      }

      /* Goc tren phai: Tong so Orbs mau cyan sang tang dan khi orb bay toi */
      var curDisp = nb.totalBefore + Math.round((nb.totalAfter - nb.totalBefore) * (arrived / orbCount));
      var dispStr = String(curDisp);
      if (window.Assets && Assets.drawBMText) {
        Assets.drawBMText(ctx, 'bigFont.png', dispStr, W - 22, 12, 9.5, 'right', '#40f0ff');
      } else {
        _whiteText(dispStr, W - 22, 12, 9.5, 'right');
      }
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'currencyOrbIcon_001.png', W - 19, 6, 12, 12);
      }
    }
  }

  /* Diamond for wave mode */
  function _drawDiamond(x, y, w, h, col) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w, y + h / 2);
    ctx.lineTo(x + w / 2, y + h);
    ctx.lineTo(x, y + h / 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  /* ================================================================ */
  /*  HUD                                                              */
  /* ================================================================ */

  function _drawPillBar(x, y, w, h, pct, fillCol, bgCol, strokeCol) {
    if (lowDetail) {
      if (bgCol && bgCol !== 'transparent') {
        ctx.fillStyle = bgCol;
        ctx.fillRect(x, y, w, h);
      }
      if (pct > 0) {
        var fwL = Math.round((w - 2) * Math.min(1, Math.max(0, pct / 100)));
        if (fwL > 0) {
          ctx.fillStyle = fillCol || '#00ff00';
          ctx.fillRect(x + 1, y + 1, fwL, h - 2);
        }
      }
      ctx.strokeStyle = strokeCol || '#000000';
      ctx.lineWidth = 0.75;
      ctx.strokeRect(x, y, w, h);
      return;
    }
    var r = h / 2;
    try {
      if (bgCol && bgCol !== 'transparent') {
        ctx.fillStyle = bgCol;
        _roundRect(x, y, w, h, r);
        ctx.fill();
      }
      if (pct > 0) {
        var fw = Math.round((w - 2) * Math.min(1, Math.max(0, pct / 100)));
        if (fw > 0) {
          ctx.save();
          _roundRect(x + 1, y + 1, w - 2, h - 2, Math.max(1, (h - 2) / 2));
          ctx.clip();
          ctx.fillStyle = fillCol || '#00ff00';
          ctx.fillRect(x + 1, y + 1, fw, h - 2);
          ctx.restore();
        }
      }
      ctx.strokeStyle = strokeCol || '#000000';
      ctx.lineWidth = 0.75;
      _roundRect(x, y, w, h, r);
      ctx.stroke();
    } catch (eBar) {}
  }

  function _drawHUD() {
    var att = window.Player ? Player.getAttempt() : 1;
    var pct = window.Player ? Player.getPercent() : 0;
    var pSt = (window.Player && Player.getState) ? Player.getState() : null;
    var showBar  = (window.MenuPause && MenuPause.getOption) ? MenuPause.getOption('showProgressBar') : false;
    var showPct  = (window.MenuPause && MenuPause.getOption) ? MenuPause.getOption('showPercentage') : false;
    var showTime = (window.MenuPause && MenuPause.getOption) ? MenuPause.getOption('showTime') : false;
    var showInfo = (window.MenuPause && MenuPause.getOption) ? MenuPause.getOption('showInfoLabel') : false;
    var showVis  = (window.MenuPause && MenuPause.getOption) ? MenuPause.getOption('audioVisualizer') : false;

    /* Progress Bar hinh vien thuoc bo tron 2 dau (khi bat Show Progress Bar) */
    if (showBar) {
      var bx = Math.round((W - 126) / 2);
      _drawPillBar(bx, 3, 126, 5, pct, '#00ff22', 'transparent', '#ffffff');
    }

    if (showInfo) {
      var pxVal = pSt ? Math.round((window.Camera ? Camera.getX() : 0) + pSt.x) : 0;
      _whiteText('Att ' + att + '  X:' + pxVal, 4, 6, 5.2, 'left');
    }

    if (showPct) {
      var useDec = (window.MenuPause && MenuPause.getOption && MenuPause.getOption('pctDecimals'));
      var label = useDec ? (Number(pct || 0).toFixed(2) + '%') : (Math.floor(pct) + '%');
      var pctX = showBar ? (Math.round((W + 126) / 2) + 4) : (W / 2);
      var pctY = showBar ? 5.5 : 6;
      _whiteText(label, pctX, pctY, 6.8, showBar ? 'left' : 'center');
    }

    if (showTime && pSt) {
      var secs = (pSt.runTimeTicks || 0) / 60;
      var mins = Math.floor(secs / 60);
      var rem = (secs % 60).toFixed(1);
      if (rem.length < 4) rem = '0' + rem;
      _whiteText(mins + ':' + rem, W - 6, 6, 5.6, 'right');
    }

    if (showVis && window.AudioManager && AudioManager.isPlaying && AudioManager.isPlaying()) {
      var now = Date.now ? Date.now() : 0;
      var pulseV = (AudioManager.getPulse) ? AudioManager.getPulse() : 0.5;
      for (var vi = 0; vi < 8; vi++) {
        var vh = 2 + Math.round((3 + pulseV * 9) * (0.45 + 0.55 * Math.sin(now * 0.018 + vi * 1.1)));
        ctx.fillStyle = 'rgba(0, 255, 180, 0.78)';
        ctx.fillRect(W - 38 + vi * 4, H - 6 - vh, 3, vh);
      }
    }
  }

  /* ================================================================ */
  /*  MENU (phong cach GD: nen nau vang + logo xanh + 3 nut goc)      */
  /* ================================================================ */

  /* Logo GD: vien den + bong trang + xanh 2 tone, gian chu rong kieu GD */
  function _logoText(str, x, y, size) {
    var widths = [];
    var total = 0;
    var i, ch, w;
    try {
      ctx.font = 'bold ' + size + 'px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      for (i = 0; i < str.length; i++) {
        w = ctx.measureText(str.charAt(i)).width + size * 0.12;
        widths.push(w);
        total += w;
      }
      var sx = x - total / 2;
      for (i = 0; i < str.length; i++) {
        ch = str.charAt(i);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillText(ch, sx + 2, y + 3);
        ctx.lineWidth = Math.max(4, size / 5);
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#0a0a0a';
        ctx.strokeText(ch, sx, y);
        ctx.fillStyle = '#37b500';
        ctx.fillText(ch, sx, y);
        ctx.save();
        ctx.beginPath();
        ctx.rect(sx, y - size / 2, widths[i], size / 2 + 1);
        ctx.clip();
        ctx.fillStyle = '#8dff3f';
        ctx.fillText(ch, sx, y);
        ctx.restore();
        sx += widths[i];
      }
    } catch (e) {
      try {
        ctx.fillStyle = '#5dff2e';
        ctx.textAlign = 'center';
        ctx.fillText(str, x, y);
      } catch (e2) {}
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  }

  /* ================================================================ */
  /*  LOADING LAYER (sao chep 1:1 LoadingLayer::init trong GD goc)    */
  /* ================================================================ */

  var _fmodBlackCanvas = null;

  /* Chu vang tu goldFont.png (goldFont.fnt trong GD) */
  function _goldText(str, x, y, size) {
    if (window.Assets && Assets.drawBMText) {
      if (Assets.drawBMText(ctx, 'goldFont.png', str, x, y, size, 'center')) {
        return;
      }
    }
    try {
      ctx.font = '900 ' + size + 'px "Arial Black", Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      /* Bong do den lech duoi phai */
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillText(str, x + 1, y + 1.5);

      /* Vien den bo tron */
      ctx.lineWidth = Math.max(2.5, size * 0.30);
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#000000';
      ctx.strokeText(str, x, y);

      /* Gradient vang sang -> cam vang */
      var gg = ctx.createLinearGradient(0, y - size * 0.55, 0, y + size * 0.55);
      gg.addColorStop(0, '#fff46b');
      gg.addColorStop(0.5, '#ffbe18');
      gg.addColorStop(1, '#dc7600');
      ctx.fillStyle = gg;
      ctx.fillText(str, x, y);
    } catch (e) {
      try {
        ctx.fillStyle = '#ffbe18';
        ctx.textAlign = 'center';
        ctx.fillText(str, x, y);
      } catch (e2) {}
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  }

  /* To den sprite fmodLogo.png (von mau trang trong GJ_LaunchSheet-hd.png) */
  function _drawFmodBlack(dx, dy, dw, dh) {
    if (!window.Assets) return;
    if (!_fmodBlackCanvas) {
      var img = Assets.getSheetByName ? Assets.getSheetByName('GJ_LaunchSheet-hd.png') : null;
      var r = Assets.getSpriteRect ? Assets.getSpriteRect('fmodLogo.png') : null;
      if (img && img.complete && img.naturalWidth > 0 && r) {
        try {
          var c = document.createElement('canvas');
          c.width = r.w;
          c.height = r.h;
          var cctx = c.getContext('2d');
          var ss = img._sheetScale || 1;
          var nw = img.naturalWidth || img.width;
          var nh = img.naturalHeight || img.height;
          var sx = Math.max(0, Math.min(nw - 1, r.x * ss));
          var sy = Math.max(0, Math.min(nh - 1, r.y * ss));
          var sw = Math.max(1, Math.min(nw - sx, r.w * ss));
          var sh = Math.max(1, Math.min(nh - sy, r.h * ss));
          cctx.drawImage(img, sx, sy, sw, sh, 0, 0, r.w, r.h);
          cctx.globalCompositeOperation = 'source-in';
          cctx.fillStyle = '#000000';
          cctx.fillRect(0, 0, r.w, r.h);
          _fmodBlackCanvas = c;
        } catch (e) {}
      }
    }
    if (_fmodBlackCanvas) {
      try {
        ctx.drawImage(_fmodBlackCanvas, Math.round(dx), Math.round(dy), Math.round(dw), Math.round(dh));
        return;
      } catch (e2) {}
    }
    /* Fallback neu sheet chua kip giai nen */
    try {
      ctx.fillStyle = '#000000';
      ctx.font = 'bold 9px sans-serif';
      ctx.fillText('fmod', dx + 4, dy + 2);
    } catch (e3) {}
  }

  function _drawLoading() {
    /* 1. Nen xanh lam dam kieu LoadingLayer (game_bg_01_001.png tint RGB(0, 102, 255)) */
    ctx.fillStyle = '#002c7d';
    ctx.fillRect(0, 0, W, H);

    if (window.Assets && Assets.drawSprite) {
      try {
        ctx.globalAlpha = 0.45;
        Assets.drawSprite(ctx, 'game_bg_01_001.png', 0, 0, 240, 240);
        Assets.drawSprite(ctx, 'game_bg_01_001.png', 240, 0, 240, 240);
        ctx.globalAlpha = 1.0;
      } catch (eBg) {
        try { ctx.globalAlpha = 1.0; } catch (eA) {}
      }
    }

    try {
      ctx.fillStyle = 'rgba(0, 38, 122, 0.48)';
      ctx.fillRect(0, 0, W, H);
    } catch (eTint) {}

    /* 2. Icon RobTop tren cung tu GJ_LaunchSheet-hd.png (RobTopLogoBig_001.png) */
    var rtW = 84, rtH = 30;
    var rtX = Math.round((W - rtW) / 2), rtY = 36;
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'RobTopLogoBig_001.png', rtX, rtY, rtW, rtH);
    }

    /* 3. Icon GEOMETRY DASH chinh giua tu GJ_LaunchSheet-hd.png (GJ_logo_001.png) */
    var lgW = 264, lgH = 30;
    var lgX = Math.round((W - lgW) / 2), lgY = 92;
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'GJ_logo_001.png', lgX, lgY, lgW, lgH);
    }

    /* 4. Thanh tien trinh: dung sliderBar-hd.png de to ruot, slidergroove-hd.png lam khung vien */
    var prog = (window.GameManager && GameManager.getLoadProgress) ? GameManager.getLoadProgress() : 0.65;
    if (prog < 0) prog = 0;
    if (prog > 1) prog = 1;

    var barW = 136, barH = 10;
    var barX = Math.round((W - barW) / 2), barY = 151;
    var innerW = Math.round((barW - 4) * prog);

    /* To ruot thanh tien trinh bang sliderBar-hd.png (ve truoc de nam duoi vien slidergroove-hd.png) */
    if (innerW > 0 && window.Assets && Assets.drawSprite) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(barX + 2, barY + 2, innerW, barH - 4);
      ctx.clip();
      for (var sx = barX + 2; sx < barX + 2 + innerW; sx += 24) {
        Assets.drawSprite(ctx, 'sliderBar-hd.png', sx, barY + 2, 24, barH - 4);
      }
      ctx.restore();
    }

    /* Khung vien vang bo tron (slidergroove-hd.png) de len tren */
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'slidergroove-hd.png', barX, barY, barW, barH);
    }

    /* 5. Cau Quote vang ngau nhien (1 dong, chi xuong dong khi qua dai) */
    var qStr = (window.GameManager && GameManager.getLoadQuote) ? GameManager.getLoadQuote() : 'Why are you back? Just to suffer?';
    if (qStr) {
      var nl = qStr.indexOf('\n');
      if (nl !== -1 || qStr.length > 38) {
        var mid = (nl !== -1) ? nl : qStr.lastIndexOf(' ', Math.ceil(qStr.length / 2) + 4);
        if (mid <= 0) mid = qStr.indexOf(' ', 14);
        if (mid > 0) {
          var qL1 = qStr.slice(0, mid);
          var qL2 = qStr.slice(mid + 1);
          var maxL = Math.max(qL1.length, qL2.length);
          var qSz2 = maxL > 28 ? 8.2 : 9.0;
          _goldText(qL1, W / 2, 178, qSz2);
          _goldText(qL2, W / 2, 193, qSz2);
        } else {
          _goldText(qStr, W / 2, 185, 8.0);
        }
      } else {
        _goldText(qStr, W / 2, 185, qStr.length > 28 ? 8.5 : 9.5);
      }
    }

    /* 6. Dong chu Loading game resources */
    _goldText('Loading game resources', W / 2, 211, 6.5);

    /* 7. Goc duoi phai: Icon fmodLogo.png (den) & cocos2DxLogo.png tu GJ_LaunchSheet-hd.png */
    _drawFmodBlack(270, 205, 42, 11);
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'cocos2DxLogo.png', 270, 219, 42, 11);
    }
  }

  /* Ve nhan vat ngau nhien chay o nen MenuGameLayer (7 modes: Cube, Ship, Ball, UFO, Wave, Robot, Spider) */
  function _drawMenuBgPlayer(bgState) {
    if (!bgState) return;
    var bp = bgState.player;
    var boom = bgState.boom;

    /* Neu vua click no tung nhan vat (MenuGameLayer::destroyPlayer) */
    if (boom) {
      try {
        var rad = 6 + boom.age * 2.1;
        var alpha = Math.max(0, 1 - boom.age / 28);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = boom.col || '#7dff00';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(boom.x, boom.y, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = boom.col || '#7dff00';
        for (var bi = 0; bi < 8; bi++) {
          var ang = bi * Math.PI / 4;
          var dist = boom.age * 1.6;
          ctx.fillRect(boom.x + Math.cos(ang) * dist - 1.5, boom.y + Math.sin(ang) * dist - 1.5, 3, 3);
        }
        ctx.restore();
      } catch (eB) {}
    }

    if (!bp || bp.hidden) return;

    /* 1. Hat bui / lua duoi sau nhan vat */
    var pts = bp.particles || [];
    for (var pi = 0; pi < pts.length; pi++) {
      var pt = pts[pi];
      try {
        ctx.save();
        ctx.globalAlpha = pt.a;
        ctx.fillStyle = (pt.a > 0.55) ? bp.col2 : bp.col1;
        ctx.fillRect(pt.x, pt.y, pt.sz, pt.sz);
        ctx.restore();
      } catch (eP) {}
    }

    /* 2. Vet duoi Wave (placeStreakPoint) */
    if (bp.mode === 4 && bp.waveTrail && bp.waveTrail.length > 0) {
      try {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = bp.col1;
        ctx.lineWidth = Math.max(3, bp.size * 0.28);
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.moveTo(bp.waveTrail[0].x, bp.waveTrail[0].y);
        for (var wi = 1; wi < bp.waveTrail.length; wi++) {
          ctx.lineTo(bp.waveTrail[wi].x, bp.waveTrail[wi].y);
        }
        ctx.lineTo(bp.x + bp.size / 2, bp.y + bp.size / 2);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.globalAlpha = 0.92;
        ctx.stroke();
        ctx.restore();
      } catch (eW) {}
    }

    /* 3. Ve nhan vat bang 30 sprite GD 2.2 rieng cua HomeScreen (khong trung Achievements/Shop, giong MenuGameLayer::resetPlayer trong C++) */
    if (window.Assets && Assets.ensureMenuBgSheets) Assets.ensureMenuBgSheets();
    var sz = bp.size || 20;
    var cx = bp.x + sz / 2;
    var cy = bp.y + sz / 2;
    var hs = sz / 2;
    var c1 = bp.col1 || '#7dff00';
    var c2 = bp.col2 || '#00ffff';
    var glowCol = bp.hasGlow ? c2 : null;
    var id = bp.iconId || '35';
    var pid = bp.pilotId || '35';

    try {
      ctx.save();
      ctx.translate(cx, cy);
      if (bp.angle) {
        ctx.rotate(bp.angle * Math.PI / 180);
      }

      if (bp.mode === 0) {
        _drawTintedSpriteIcon('player_' + id + '_001.png', 'player_' + id + '_2_001.png', 'player_' + id + '_extra_001.png',
          -hs, -hs, sz, c1, c2, glowCol ? ('player_' + id + '_glow_001.png') : null, glowCol);
      } else if (bp.mode === 1) {
        var pSz = Math.round(sz * 0.56);
        _drawTintedSpriteIcon('player_' + pid + '_001.png', 'player_' + pid + '_2_001.png', 'player_' + pid + '_extra_001.png',
          -pSz * 0.5, -hs * 0.88, pSz, c1, c2, glowCol ? ('player_' + pid + '_glow_001.png') : null, glowCol);
        var shipSz = Math.round(sz * 1.32);
        _drawTintedSpriteIcon('ship_' + id + '_001.png', 'ship_' + id + '_2_001.png', 'ship_' + id + '_extra_001.png',
          -shipSz * 0.5, -shipSz * 0.36, shipSz, c1, c2, glowCol ? ('ship_' + id + '_glow_001.png') : null, glowCol);
      } else if (bp.mode === 2) {
        _drawTintedSpriteIcon('player_ball_' + id + '_001.png', 'player_ball_' + id + '_2_001.png', 'player_ball_' + id + '_extra_001.png',
          -hs, -hs, sz, c1, c2, glowCol ? ('player_ball_' + id + '_glow_001.png') : null, glowCol);
      } else if (bp.mode === 3) {
        var uSz = Math.round(sz * 0.50);
        _drawTintedSpriteIcon('player_' + pid + '_001.png', 'player_' + pid + '_2_001.png', 'player_' + pid + '_extra_001.png',
          -uSz * 0.5, -hs * 0.72, uSz, c1, c2, glowCol ? ('player_' + pid + '_glow_001.png') : null, glowCol);
        var ufoSz = Math.round(sz * 1.24);
        _drawTintedSpriteIcon('bird_' + id + '_001.png', 'bird_' + id + '_2_001.png', 'bird_' + id + '_3_001.png',
          -ufoSz * 0.5, -ufoSz * 0.48, ufoSz, c1, c2, glowCol ? ('bird_' + id + '_glow_001.png') : null, glowCol, true);
      } else if (bp.mode === 4) {
        _drawTintedSpriteIcon('dart_' + id + '_001.png', 'dart_' + id + '_2_001.png', 'dart_' + id + '_extra_001.png',
          -hs, -hs, sz, c1, c2, glowCol ? ('dart_' + id + '_glow_001.png') : null, glowCol);
      } else if (bp.mode === 5) {
        var rSz = Math.round(sz * 1.15);
        var rx = -rSz * 0.5, ry = -rSz * 0.5;
        var rHead = _getTintedIconCanvas('robot_' + id + '_01_001.png', 'robot_' + id + '_01_2_001.png', null, c1, c2, glowCol ? ('robot_' + id + '_01_glow_001.png') : null, glowCol);
        var rThigh = _getTintedIconCanvas('robot_' + id + '_02_001.png', 'robot_' + id + '_02_2_001.png', null, c1, c2, null, null);
        var rCalf = _getTintedIconCanvas('robot_' + id + '_03_001.png', 'robot_' + id + '_03_2_001.png', null, c1, c2, null, null);
        var rFoot = _getTintedIconCanvas('robot_' + id + '_04_001.png', 'robot_' + id + '_04_2_001.png', null, c1, c2, null, null);
        if (rHead) {
          ctx.save(); ctx.globalAlpha = 0.65;
          if (rCalf) ctx.drawImage(rCalf, rx + rSz * 0.36, ry + rSz * 0.56, rSz * 0.22, rSz * 0.28);
          if (rFoot) ctx.drawImage(rFoot, rx + rSz * 0.42, ry + rSz * 0.68, rSz * 0.36, rSz * 0.24);
          ctx.restore();
          ctx.drawImage(rHead, rx + rSz * 0.14, ry + rSz * 0.04, rSz * 0.74, rSz * 0.62);
          if (rCalf) ctx.drawImage(rCalf, rx + rSz * 0.22, ry + rSz * 0.54, rSz * 0.24, rSz * 0.30);
          if (rFoot) ctx.drawImage(rFoot, rx + rSz * 0.24, ry + rSz * 0.68, rSz * 0.42, rSz * 0.26);
          if (rThigh) ctx.drawImage(rThigh, rx + rSz * 0.14, ry + rSz * 0.44, rSz * 0.28, rSz * 0.32);
        }
      } else if (bp.mode === 6) {
        var sSz = Math.round(sz * 1.15);
        var sx0 = -sSz * 0.5, sy0 = -sSz * 0.5;
        var sHead = _getTintedIconCanvas('spider_' + id + '_01_001.png', 'spider_' + id + '_01_2_001.png', 'spider_' + id + '_01_extra_001.png', c1, c2, glowCol ? ('spider_' + id + '_01_glow_001.png') : null, glowCol);
        var sLeg1 = _getTintedIconCanvas('spider_' + id + '_02_001.png', 'spider_' + id + '_02_2_001.png', null, c1, c2, null, null);
        var sLeg2 = _getTintedIconCanvas('spider_' + id + '_03_001.png', 'spider_' + id + '_03_2_001.png', null, c1, c2, null, null);
        if (sHead) {
          if (sLeg1) {
            ctx.drawImage(sLeg1, sx0 + sSz * 0.04, sy0 + sSz * 0.48, sSz * 0.36, sSz * 0.46);
            ctx.drawImage(sLeg1, sx0 + sSz * 0.54, sy0 + sSz * 0.48, sSz * 0.36, sSz * 0.46);
          }
          ctx.drawImage(sHead, sx0 + sSz * 0.14, sy0 + sSz * 0.06, sSz * 0.76, sSz * 0.62);
          if (sLeg2) ctx.drawImage(sLeg2, sx0 + sSz * 0.24, sy0 + sSz * 0.50, sSz * 0.36, sSz * 0.44);
        }
      } else if (bp.mode === 7) {
        /* Mode 7: Swing (GD 2.2) */
        var swSz = Math.round(sz * 1.12);
        _drawTintedSpriteIcon('swing_' + id + '_001.png', 'swing_' + id + '_2_001.png', 'swing_' + id + '_extra_001.png',
          -swSz * 0.5, -swSz * 0.5, swSz, c1, c2, glowCol ? ('swing_' + id + '_glow_001.png') : null, glowCol);
      }

      ctx.restore();
    } catch (eDraw) {
      try { ctx.restore(); } catch (eR) {}
    }
  }

  function _drawMenu() {
    var i;
    var bgState = (window.MenuHome && MenuHome.getBgState) ? MenuHome.getBgState() : null;
    var scrollX = (bgState && bgState.scrollX) ? bgState.scrollX : 0;
    var topCol = (bgState && bgState.topCol) ? bgState.topCol : 'rgb(229,165,40)';
    var gndCol = (bgState && bgState.gndCol) ? bgState.gndCol : 'rgb(57,41,10)';
    var gndDimCol = (bgState && bgState.gndDimCol) ? bgState.gndDimCol : 'rgba(50,36,9,0.58)';

    /* 1. Nen MenuGameLayer: to mau nen + 1 static shade gradient duy nhat (bo gradient + tile BG + bg player khi Low Detail) */
    ctx.fillStyle = topCol;
    ctx.fillRect(0, 0, W, H);
    if (!lowDetail) {
      try {
        if (!_menuShadeGrad) {
          var sg = ctx.createLinearGradient(0, 0, 0, H);
          sg.addColorStop(0, 'rgba(0,0,0,0)');
          sg.addColorStop(0.65, 'rgba(0,0,0,0.24)');
          sg.addColorStop(1, 'rgba(0,0,0,0.55)');
          _menuShadeGrad = sg;
        }
        ctx.fillStyle = _menuShadeGrad;
        ctx.fillRect(0, 0, W, H);
      } catch (e) {}

      if (window.Assets && Assets.drawSprite) {
        try {
          var bgOff = -((scrollX * 0.14) % 190);
          ctx.globalAlpha = 0.28;
          for (var bgX = bgOff; bgX < W + 190; bgX += 190) {
            Assets.drawSprite(ctx, 'game_bg_01_001.png', bgX, 0, 190, 190);
          }
          ctx.globalAlpha = 1.0;
        } catch (e2) {
          try { ctx.globalAlpha = 1.0; } catch (e3) {}
        }
      }

      /* 2. Nhan vat ngau nhien chay o nen MenuGameLayer */
      _drawMenuBgPlayer(bgState);
    }

    /* 3. State dieu huong tu MenuHome */
    var curRow = (window.MenuHome && MenuHome.getRow) ? MenuHome.getRow() : 1;
    var curCol = (window.MenuHome && MenuHome.getCol) ? MenuHome.getCol() : 1;
    var rows = (window.MenuHome && MenuHome.getRows) ? MenuHome.getRows() : [];
    var pulse = (window.MenuHome && MenuHome.getPulse) ? MenuHome.getPulse() : 0;
    var breathe = Math.floor(Math.sin(pulse * 6.283) * 2);

    /* 4. TANG 1: Header - Close Button & Logo (bo qua 'profile' vi 8b chi ve khi da dang nhap) */
    var r0 = rows[0] || [];
    for (i = 0; i < r0.length; i++) {
      var it0 = r0[i];
      if (it0.key === 'profile') continue;
      var isSel0 = (curRow === 0 && curCol === i);
      var szBonus0 = isSel0 ? (2 + breathe) : 0;
      var bx0 = it0.x - szBonus0 / 2;
      var by0 = it0.y - szBonus0 / 2;
      var bw0 = it0.w + szBonus0;
      var bh0 = it0.h + szBonus0;

      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, it0.sprite, bx0, by0, bw0, bh0);
      }
    }

    /* Logo GD Landscape goc tu GJ_LaunchSheet-hd.png: GJ_logo_001.png */
    var logoW = 216;
    var logoH = 25;
    var logoX = Math.round((W - logoW) / 2);
    var logoY = 10;
    var hasLogo = false;
    if (window.Assets && Assets.drawSprite) {
      hasLogo = Assets.drawSprite(ctx, 'GJ_logo_001.png', logoX, logoY, logoW, logoH);
    }
    if (!hasLogo) {
      _logoText('GEOMETRY DASH', W / 2, 22, 22);
    }

    /* 5. TANG 2: Hero Items (Garage, Play, Create, Daily) - khong ve chu thich ben duoi */
    var r1 = rows[1] || [];
    for (i = 0; i < r1.length; i++) {
      var it1 = r1[i];
      var isSel1 = (curRow === 1 && curCol === i);
      var szBonus1 = (isSel1 && it1.key !== 'play') ? (3 + breathe) : 0;
      var bx1 = it1.x - szBonus1 / 2;
      var by1 = it1.y - szBonus1 / 2;
      var bw1 = it1.w + szBonus1;
      var bh1 = it1.h + szBonus1;

      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, it1.sprite, bx1, by1, bw1, bh1);
      }
    }

    /* 6. Duong phan cach mat dat (Landscape) */
    var gndTop = 188;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, gndTop, W, 1.5);

    /* 7. Mat dat cuon ngang: 1 hang tile groundSquare_01_001.png (bo tile khi Low Detail Mode) */
    ctx.fillStyle = gndCol;
    ctx.fillRect(0, gndTop + 1.5, W, H - (gndTop + 1.5));

    if (!lowDetail && window.Assets && Assets.drawSprite) {
      try {
        var TW = 52;
        var gndOff = -Math.floor(scrollX % TW);
        ctx.globalAlpha = 0.55;
        for (var tx = gndOff - TW; tx < W + TW; tx += TW) {
          Assets.drawSprite(ctx, 'groundSquare_01_001.png', tx, gndTop + 1.5, TW, TW);
        }
        ctx.globalAlpha = 1.0;
      } catch (eTile) {
        try { ctx.globalAlpha = 1.0; } catch (eA) {}
      }
    }

    if (!lowDetail) {
      try {
        ctx.fillStyle = gndDimCol;
        ctx.fillRect(0, gndTop + 1.5, W, H - (gndTop + 1.5));
      } catch (eDim) {}
    }

    /* 8. Ben trai mat dat (chuan GD 2.2): hang tren FB/TW/YT/Twitch, hang duoi RobTop + Discord (co the focus bang D-pad Row 3) */
    var r3 = rows[3] || [];
    if (window.Assets && Assets.drawSprite) {
      for (var sc = 0; sc < r3.length; sc++) {
        var it3 = r3[sc];
        var isSel3 = (curRow === 3 && curCol === sc);
        var b3 = isSel3 ? (2.5 + breathe * 0.8) : 0;
        var sx3 = it3.x - b3 / 2;
        var sy3 = it3.y - b3 / 2;
        var sw3 = it3.w + b3;
        var sh3 = it3.h + b3;
        Assets.drawSprite(ctx, it3.sprite, sx3, sy3, sw3, sh3);
        if (isSel3) {
          ctx.save();
          ctx.strokeStyle = '#ffee33';
          ctx.lineWidth = 1.4;
          _roundRect(sx3 - 1.5, sy3 - 1.5, sw3 + 3, sh3 + 3, 3);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    /* 8b. Nut Profile ben trai khi da dang nhap (HoangDoTri + GJ_profileButton_001 + <- View Profile) */
    var loggedHomeU = (window.MenuHome && MenuHome.getLoggedUser) ? MenuHome.getLoggedUser() : '';
    var profItem = (rows[0] && rows[0][1]) ? rows[0][1] : null;
    if (loggedHomeU && profItem && window.Assets && Assets.drawSprite) {
      var isProfSel = (curRow === 0 && curCol === 1);
      var pb = isProfSel ? (2.5 + breathe) : 0;
      var pbx = profItem.x - pb / 2, pby = profItem.y - pb / 2, pbw = profItem.w + pb, pbh = profItem.h + pb;
      _goldTextAligned(loggedHomeU, profItem.x + profItem.w / 2 + 4, profItem.y - 7, 6.2, 'center');
      Assets.drawSprite(ctx, 'GJ_profileButton_001.png', pbx, pby, pbw, pbh);
      if (isProfSel) {
        ctx.strokeStyle = '#ffff00'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(pbx + pbw / 2, pby + pbh / 2, pbw / 2 + 1.5, 0, Math.PI * 2); ctx.stroke();
      }
      /* Sprite goc <- View Profile (GJ_viewProfileTxt_001.png): chi hien khi moi Sign In, nhan vao Profile roi thi an vinh vien */
      var accHomeInfo = (window.MenuHome && MenuHome.getAccountInfo) ? MenuHome.getAccountInfo() : null;
      if (!(accHomeInfo && accHomeInfo.viewedProfile)) {
        Assets.drawSprite(ctx, 'GJ_viewProfileTxt_001.png', profItem.x + profItem.w + 2, profItem.y + 8, 56, 15);
      }
    }

    /* 9. Giua mat dat: Dock cac nut tron (Row 2) */
    var r2 = rows[2] || [];
    for (i = 0; i < r2.length; i++) {
      var it2 = r2[i];
      var isSel2 = (curRow === 2 && curCol === i);
      var szBonus2 = isSel2 ? (3 + breathe) : 0;
      var bx2 = it2.x - szBonus2 / 2;
      var by2 = it2.y - szBonus2 / 2;
      var bw2 = it2.w + szBonus2;
      var bh2 = it2.h + szBonus2;

      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, it2.sprite, bx2, by2, bw2, bh2);
      }
    }

    /* 10. Neu dang mo Popup tren Home (Newgrounds, Stats, Settings, Achievements, Daily, More Games) */
    var popup = (window.MenuHome && MenuHome.getPopupState) ? MenuHome.getPopupState() : null;
    if (popup && popup.type) {
      _drawHomePopup(popup);
    }
  }

  /* ================================================================ */
  /*  HOME POPUPS (Newgrounds, Stats, Settings, Ach, Daily, More)     */
  /* ================================================================ */

  function _goldTextAligned(str, x, y, size, align) {
    if (window.Assets && Assets.drawBMText) {
      if (Assets.drawBMText(ctx, 'goldFont.png', str, x, y, size, align || 'center')) {
        return;
      }
    }
    try {
      ctx.font = '900 ' + size + 'px "Arial Black", Impact, sans-serif';
      ctx.textAlign = align || 'center';
      ctx.textBaseline = 'middle';

      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillText(str, x + 1, y + 1.4);

      ctx.lineWidth = Math.max(2.4, size * 0.30);
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#000000';
      ctx.strokeText(str, x, y);

      var gg = ctx.createLinearGradient(0, y - size * 0.55, 0, y + size * 0.55);
      gg.addColorStop(0, '#fff46b');
      gg.addColorStop(0.5, '#ffbe18');
      gg.addColorStop(1, '#dc7600');
      ctx.fillStyle = gg;
      ctx.fillText(str, x, y);
    } catch (e) {}
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  }

  function _drawGreenBtn(label, x, y, w, h, isSelected, fontSize) {
    var bonus = isSelected ? 1.5 : 0;
    var bx = x - bonus / 2;
    var by = y - bonus / 2;
    var bw = w + bonus;
    var bh = h + bonus;

    var drawn = false;
    if (window.Assets && Assets.draw9Slice) {
      drawn = Assets.draw9Slice(ctx, 'GJ_button_01-hd.png', bx, by, bw, bh, 20, 6);
    }
    if (!drawn) {
      try {
        ctx.fillStyle = '#000000';
        _roundRect(bx - 1, by - 1, bw + 2, bh + 2, 5);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        _roundRect(bx, by, bw, bh, 4);
        ctx.fill();
        var bg = ctx.createLinearGradient(0, by + 2, 0, by + bh - 2);
        bg.addColorStop(0, '#7dff1e');
        bg.addColorStop(0.5, '#66d814');
        bg.addColorStop(0.51, '#4eb80a');
        bg.addColorStop(1, '#3fa006');
        ctx.fillStyle = bg;
        _roundRect(bx + 1.5, by + 1.5, bw - 3, bh - 3, 3);
        ctx.fill();
      } catch (eBtn) {}
    }

    _goldTextAligned(label, bx + bw / 2, by + bh / 2 + 0.5, fontSize || 9, 'center');
  }

  function _drawDropDownFrame(title, darkInterior) {
    if (darkInterior) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.68)';
      ctx.fillRect(46, 36, 228, 172);
    }

    if (window.Assets && Assets.drawSprite) {
      /* 2 day xich treo bang */
      Assets.drawSprite(ctx, 'chain_01_001.png', 59, -4, 6, 24);
      Assets.drawSprite(ctx, 'chain_01_001.png', 255, -4, 6, 24);

      /* Mui ten hong Back goc tren trai */
      Assets.drawSprite(ctx, 'GJ_arrow_03_001.png', 6, 4, 20, 24);

      /* 2 thanh doc hai ben */
      Assets.drawSprite(ctx, 'GJ_table_side_001.png', 40, 36, 12, 172, false);
      Assets.drawSprite(ctx, 'GJ_table_side_001.png', 268, 36, 12, 172, true);

      /* Thanh ngang tren & duoi */
      Assets.drawSprite(ctx, 'GJ_table_top_001.png', 37, 16, 246, 28);
      Assets.drawSprite(ctx, 'GJ_table_bottom_001.png', 38, 202, 244, 27);
    }

    _whiteText(title, W / 2, 27, 13, 'center');
  }

  function _drawSpriteFlipY(name, dx, dy, dw, dh, flipX, flipY) {
    if (!window.Assets || !Assets.getSpriteRect) return;
    var r = Assets.getSpriteRect(name);
    if (!r) return;
    var img = Assets.getSheetByName ? Assets.getSheetByName(r.sheet) : null;
    if (!img || !img.complete || !img.naturalWidth) return;
    var ss = img._sheetScale || 1;
    try {
      ctx.save();
      ctx.translate(dx + (flipX ? dw : 0), dy + (flipY ? dh : 0));
      ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
      ctx.drawImage(img, r.x * ss, r.y * ss, r.w * ss, r.h * ss, 0, 0, dw, dh);
      ctx.restore();
    } catch (e) {
      try { ctx.restore(); } catch (e2) {}
    }
  }

  function _drawHomePopup(popup) {
    var t = popup.type;
    var anim = (popup.anim !== undefined) ? popup.anim : 1;

    /* Lop phu toi mo phia sau tat ca Popup */
    ctx.fillStyle = 'rgba(0, 0, 0, ' + (0.46 * Math.min(1, anim)).toFixed(3) + ')';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    if (anim < 1) {
      if (t === 'newgrounds' || t === 'daily' || t === 'follow') {
        /* Hieu ung dap thang vao mat (CCEaseBackOut pop scale tu tam) */
        var u = anim - 1;
        var sc = Math.max(0.05, 1 + 2.7 * u * u * u + 1.7 * u * u);
        ctx.translate(W / 2, H / 2);
        ctx.scale(sc, sc);
        ctx.translate(-W / 2, -H / 2);
      } else {
        /* Hieu ung truot tu tren xuong (GJDropDownLayer: settings, stats, ach, more) */
        var ease = 1 - Math.pow(1 - anim, 3);
        ctx.translate(0, Math.round(-235 * (1 - ease)));
      }
    }
    _drawHomePopupBody(popup);
    ctx.restore();
  }

  function _drawHomePopupBody(popup) {
    var t = popup.type;

    /* 1. NEWGROUNDS DIALOG */
    if (t === 'newgrounds') {
      var ngDrawn = false;
      if (window.Assets && Assets.draw9Slice) {
        ngDrawn = Assets.draw9Slice(ctx, 'square01_001-hd.png', 66, 68, 188, 104, 44, 15);
      }
      if (!ngDrawn) {
        ctx.fillStyle = '#001829';
        ctx.fillRect(68, 70, 184, 100);
        ctx.strokeStyle = '#d0d8e0';
        ctx.lineWidth = 3;
        ctx.strokeRect(68, 70, 184, 100);
      }

      _goldTextAligned('Newgrounds', W / 2, 88, 12, 'center');

      _chatText('Visit Newgrounds to find awesome', W / 2, 109, 7.5, 'center');
      _chatText('music?', W / 2, 122, 7.5, 'center');

      _drawGreenBtn('Cancel', 96, 139, 66, 22, popup.ngCol === 0, 11.5);
      _drawGreenBtn('Open', 172, 139, 52, 22, popup.ngCol === 1, 11.5);
      return;
    }

    /* 2. STATS DROPDOWN LAYER (tong hop day du tat ca man Official + Online, khong co khoang trong) */
    if (t === 'stats') {
      var prog = (window.Storage && Storage.getProgress) ? (Storage.getProgress() || {}) : {};
      var totalAtt = 0, totalJumps = 0, compOff = 0, compOnl = 0, compInsane = 0, compDemon = 0, sk;
      if (prog.attempts) {
        for (sk in prog.attempts) {
          if (prog.attempts.hasOwnProperty(sk)) totalAtt += (Number(prog.attempts[sk]) || 0);
        }
      }
      if (prog.jumps) {
        for (sk in prog.jumps) {
          if (prog.jumps.hasOwnProperty(sk)) totalJumps += (Number(prog.jumps[sk]) || 0);
        }
      }
      if (prog.bestPercent) {
        for (sk in prog.bestPercent) {
          if (!prog.bestPercent.hasOwnProperty(sk)) continue;
          if ((Number(prog.bestPercent[sk]) || 0) >= 100) {
            if (String(sk).indexOf('online_') === 0) {
              compOnl++;
            } else {
              compOff++;
              var lIdx = parseInt(sk, 10);
              var metaL = (window.OFFICIAL_LEVELS && OFFICIAL_LEVELS[lIdx]) ? OFFICIAL_LEVELS[lIdx] : null;
              if (metaL) {
                if (metaL.diff === 5) compInsane++;
                else if (metaL.diff === 6) compDemon++;
              }
            }
          }
        }
      }
      var statsRows = [
        ['Total Jumps:', String(totalJumps)],
        ['Total Attempts:', String(totalAtt)],
        ['Collected Stars:', String(Number(prog.totalStars) || 0)],
        ['Collected Diamonds:', String(Number(prog.diamonds) || 0)],
        ['Total Orbs Collected:', String(Number(prog.orbs) || 0)],
        ['Completed Levels:', String(compOff)],
        ['Completed Online Levels:', String(compOnl)],
        ['Completed Insane Levels:', String(compInsane)],
        ['Completed Demon Levels:', String(compDemon)],
        ['Completed Daily Levels:', String(Number(prog.dailyCompleted) || 0)],
        ['Collected Secret Coins:', String(Number(prog.totalCoins) || 0)],
        ['Collected User Coins:', String(Number(prog.userCoins) || 0)],
        ['Completed Map Packs:', String(Number(prog.mapPacks) || 0)],
        ['Completed Gauntlets:', String(Number(prog.gauntlets) || 0)],
        ['Liked/Disliked Levels:', String(Number(prog.likedLevels) || 0)],
        ['Rated Levels:', String(Number(prog.ratedLevels) || 0)],
        ['Collected List Rewards:', String(Number(prog.listRewards) || 0)],
        ['Destroyed Players:', String(Number(prog.playersDestroyed) || 0)]
      ];

      try {
        ctx.save();
        ctx.beginPath();
        ctx.rect(48, 36, 224, 172);
        ctx.clip();

        /* Fill nen nau kin tu sat thanh xanh tren xuong thanh xanh duoi (khong de lo khe trong) */
        ctx.fillStyle = '#995533';
        ctx.fillRect(48, 36, 224, 172);

        var sRowH = 29;
        var sScroll = popup.statsScroll || 0;
        for (var si = 0; si < statsRows.length; si++) {
          var sry = 38 + (si - sScroll) * sRowH;
          if (sry + sRowH < 34 || sry > 210) continue;
          ctx.fillStyle = (si % 2 === 0) ? '#995533' : '#a85f3a';
          ctx.fillRect(48, sry, 224, sRowH);
          ctx.fillStyle = '#6b381e';
          ctx.fillRect(48, sry + sRowH - 1, 224, 1);

          _goldTextAligned(statsRows[si][0], 58, sry + 14.5, 8.6, 'left');
          _goldTextAligned(statsRows[si][1], 256, sry + 14.5, 8.8, 'right');
        }
        ctx.restore();
      } catch (eSt) {
        try { ctx.restore(); } catch (eSt2) {}
      }

      _drawDropDownFrame('Stats', false);
      return;
    }

    /* 3. SETTINGS DROPDOWN LAYER */
    if (t === 'settings') {
      _drawDropDownFrame('Settings', true);

      /* Goc tren phai: o khoa bac + 10 C */
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_secretLock_001.png', 300, 5, 14, 19);
        _whiteText('10', 304, 30, 7.5, 'right');
        Assets.drawSprite(ctx, 'GJ_coinsIcon2_001.png', 306, 25, 9, 9);
      }

      /* 3 hang nut xanh la */
      _drawGreenBtn('Account', 65, 49, 92, 23, popup.settingsRow === 0 && popup.settingsCol === 0, 12);
      _drawGreenBtn('How To Play', 163, 49, 92, 23, popup.settingsRow === 0 && popup.settingsCol === 1, 10.5);

      _drawGreenBtn('Options', 65, 79, 92, 23, popup.settingsRow === 1 && popup.settingsCol === 0, 12);
      _drawGreenBtn('Graphics', 163, 79, 92, 23, popup.settingsRow === 1 && popup.settingsCol === 1, 12);

      _drawGreenBtn('Rate', 65, 109, 59, 23, popup.settingsRow === 2 && popup.settingsCol === 0, 12);
      _drawGreenBtn('Songs', 130.5, 109, 59, 23, popup.settingsRow === 2 && popup.settingsCol === 1, 12);
      _drawGreenBtn('Help', 196, 109, 59, 23, popup.settingsRow === 2 && popup.settingsCol === 2, 12);

      /* Hai thanh truot MUSIC & SFX */
      var musicVol = (window.AudioManager && AudioManager.getMusicVolume) ? AudioManager.getMusicVolume() : 1.0;
      var sfxVol = (window.AudioManager && AudioManager.getSfxVolume) ? AudioManager.getSfxVolume() : 1.0;

      _whiteText('Music', W / 2, 144, 9.5, 'center');
      _drawPauseSlider(95, 154, 130, 7, musicVol, popup.settingsRow === 3 && popup.settingsCol === 0);

      _whiteText('SFX', W / 2, 174, 9.5, 'center');
      _drawPauseSlider(95, 184, 130, 7, sfxVol, popup.settingsRow === 4);

      /* Checkbox MENU MUSIC ben phai */
      var isMMFocus = (popup.settingsRow === 5 || (popup.settingsRow === 3 && popup.settingsCol === 1));
      _whiteText('Menu', 250, 150, 6.2, 'center');
      _whiteText('Music', 250, 158, 6.2, 'center');
      if (window.Assets && Assets.drawSprite) {
        var chkSpr = popup.menuMusicOn ? 'GJ_checkOn_001.png' : 'GJ_checkOff_001.png';
        var chkBonus = isMMFocus ? 3 : 0;
        Assets.drawSprite(ctx, chkSpr, 243 - chkBonus / 2, 165 - chkBonus / 2, 15 + chkBonus, 15 + chkBonus);
        if (isMMFocus) {
          ctx.strokeStyle = '#ffff00';
          ctx.lineWidth = 1.4;
          ctx.strokeRect(241 - chkBonus / 2, 163 - chkBonus / 2, 19 + chkBonus, 19 + chkBonus);
        }
      }
      return;
    }

    /* 3a0. MORE OPTIONS POPUP (MoreOptionsLayer -- 3 trang x 8 tuy chon tu code C++) */
    if (t === 'more_options') {
      if (window.Assets && Assets.draw9Slice) {
        Assets.draw9Slice(ctx, 'square01_001-hd.png', 16, 12, 288, 214, 44, 15);
      } else {
        ctx.fillStyle = '#995533';
        ctx.fillRect(16, 12, 288, 214);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
        ctx.strokeRect(16, 12, 288, 214);
      }
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_closeBtn_001.png', 8, 8, 24, 24);
        Assets.drawSprite(ctx, 'GJ_arrow_01_001.png', 6, 108, 14, 18, false);
        Assets.drawSprite(ctx, 'GJ_arrow_01_001.png', W - 20, 108, 14, 18, true);
      }

      _goldTextAligned(popup.moreOptTitle || 'Options', W / 2, 30, 11.2, 'center');

      var mItems = popup.moreOptItems || [];
      var focusInfo = '';
      for (var mc = 0; mc < 2; mc++) {
        for (var mr = 0; mr < 4; mr++) {
          var mIdx = mc * 4 + mr;
          var mIt = mItems[mIdx];
          if (!mIt) continue;
          var mx0 = (mc === 0) ? 34 : 164;
          var my0 = 54 + mr * 32;
          var mSel = (popup.moreOptCol === mc && popup.moreOptRow === mr);
          if (mSel) {
            focusInfo = mIt.info || '';
            ctx.fillStyle = 'rgba(255, 255, 160, 0.14)';
            _roundRect(mx0 - 3, my0 - 2, 126, 26, 5); ctx.fill();
            ctx.strokeStyle = '#ffff00'; ctx.lineWidth = 1.4;
            _roundRect(mx0 - 3, my0 - 2, 126, 26, 5); ctx.stroke();
          }
          if (window.Assets && Assets.drawSprite) {
            var cSz = mSel ? 20 : 18;
            Assets.drawSprite(ctx, mIt.on ? 'GJ_checkOn_001.png' : 'GJ_checkOff_001.png',
              mx0 - (cSz - 18) / 2, my0 + 2 - (cSz - 18) / 2, cSz, cSz);
          } else {
            ctx.fillStyle = mIt.on ? '#44ff44' : '#666666';
            ctx.fillRect(mx0, my0 + 2, 18, 18);
          }
          _whiteText(mIt.label, mx0 + 23, my0 + 11, 6.2, 'left');
        }
      }

      /* Thanh mo ta chuc nang (tooltip tu code C++) o duoi */
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      _roundRect(28, 182, 264, 24, 5); ctx.fill();
      if (focusInfo) {
        _chatText(focusInfo, W / 2, 194, 5.4, 'center', '#ffffff');
      }

      /* Cham trang (Page 1/3) */
      var totP = popup.moreOptTotal || 3;
      var curP = popup.moreOptPage || 0;
      var dotSp = 12;
      var dotStart = W / 2 - ((totP - 1) * dotSp) / 2;
      for (var d = 0; d < totP; d++) {
        if (window.Assets && Assets.drawSprite) {
          Assets.drawSprite(ctx, d === curP ? 'gj_navDotBtn_on_001.png' : 'gj_navDotBtn_off_001.png',
            dotStart + d * dotSp - 3, 211, 6, 6);
        }
      }
      return;
    }

    /* 3a. GRAPHICS / VIDEO OPTIONS POPUP (Texture Quality + 4-way Orientation + Fullscreen) */
    if (t === 'graphics') {
      if (window.Assets && Assets.draw9Slice) {
        Assets.draw9Slice(ctx, 'square01_001-hd.png', 20, 12, 280, 214, 44, 15);
      } else {
        ctx.fillStyle = '#995533';
        ctx.fillRect(20, 12, 280, 214);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(20, 12, 280, 214);
      }
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_closeBtn_001.png', 12, 8, 24, 24);
      }

      _goldTextAligned('Video Options', W / 2, 30, 12.5, 'center');

      /* Row 0: Texture Quality */
      _goldTextAligned('Texture Quality', W / 2, 57, 10.0, 'center');
      var qFocused = (popup.gfxRow === 0);
      var qLabel = popup.gfxQualLabel || 'Low';
      if (window.Assets && Assets.drawSprite) {
        var arB = qFocused ? 2 : 0;
        Assets.drawSprite(ctx, 'GJ_arrow_01_001.png', 74 - arB / 2, 70 - arB / 2, 15 + arB, 19 + arB, false);
        Assets.drawSprite(ctx, 'GJ_arrow_01_001.png', 231 - arB / 2, 70 - arB / 2, 15 + arB, 19 + arB, true);
      }
      _whiteText(qLabel, W / 2, 80, 11.5, 'center');

      /* Row 1: Orientation (4 lat: Landscape 1 / Landscape 2 / Portrait 1 / Portrait 2) */
      _goldTextAligned('Orientation', W / 2, 100, 10.0, 'center');
      var oFocused = (popup.gfxRow === 1);
      var oLabel = popup.gfxOrientLabel || 'Landscape 1';
      if (window.Assets && Assets.drawSprite) {
        var arO = oFocused ? 2 : 0;
        Assets.drawSprite(ctx, 'GJ_arrow_01_001.png', 64 - arO / 2, 113 - arO / 2, 15 + arO, 19 + arO, false);
        Assets.drawSprite(ctx, 'GJ_arrow_01_001.png', 241 - arO / 2, 113 - arO / 2, 15 + arO, 19 + arO, true);
      }
      _whiteText(oLabel, W / 2, 123, 10.5, 'center');

      /* Row 2: Fullscreen checkbox (dung sprite GJ_checkOff / GJ_checkOn giong GD goc) */
      var fsFocused = (popup.gfxRow === 2);
      var fsOn = !!popup.gfxFullscreen;
      var cbX = 104, cbY = 146, cbSz = fsFocused ? 20 : 18;
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, fsOn ? 'GJ_checkOn_001.png' : 'GJ_checkOff_001.png',
          cbX - (cbSz - 18) / 2, cbY - (cbSz - 18) / 2, cbSz, cbSz);
      } else {
        ctx.fillStyle = fsOn ? '#44ff44' : '#888888';
        ctx.fillRect(cbX, cbY, 18, 18);
        ctx.strokeStyle = '#ffffff';
        ctx.strokeRect(cbX, cbY, 18, 18);
      }
      _whiteText('Fullscreen', cbX + 26, cbY + 9, fsFocused ? 11.5 : 10.8, 'left');

      /* Row 3: Back / Apply */
      _drawGreenBtn('Back', 74, 182, 80, 25, popup.gfxRow === 3 && popup.gfxCol === 0, 12.0);
      _drawGreenBtn('Apply', 166, 182, 80, 25, popup.gfxRow === 3 && popup.gfxCol === 1, 12.0);
      return;
    }

  /* Vong xoay LoadingCircle chuan GD (vong trang mo xoay tron) */
  function _drawGDLoadingCircle(cx, cy, rad) {
    var r = rad || 18;
    var ang = ((Date.now ? Date.now() : 0) * 0.0065) % (Math.PI * 2);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    var segs = 16;
    for (var i = 0; i < segs; i++) {
      var a0 = (i / segs) * Math.PI * 1.65;
      var a1 = ((i + 1.15) / segs) * Math.PI * 1.65;
      ctx.strokeStyle = 'rgba(255, 255, 255, ' + ((i / segs) * 0.85).toFixed(2) + ')';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, r, a0, a1);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* 3a1. ACCOUNT LAYER + SAVE/LOAD/MORE/UNLINK + PROFILE + MESSAGES + FRIENDS + REQUESTS + SETTINGS + POST */
    if (t === 'account') {
      _drawDropDownFrame('Account', true);
      var loggedU = popup.accLoggedUser || '';
      if (loggedU) {
        _goldTextAligned('Linked to account: ' + loggedU, W / 2, 54, 8.8, 'center');
        _drawGreenBtn('Save', 94, 86,  132, 26, popup.accRow === 0, 12.0);
        _drawGreenBtn('Load', 94, 118, 132, 26, popup.accRow === 1, 12.0);
        _drawGreenBtn('More', 94, 150, 132, 26, popup.accRow === 2, 12.0);
      } else {
        _goldTextAligned('Not logged in', W / 2, 54, 11.5, 'center');
        _whiteText('Create an account to back up', W / 2, 68, 6.4, 'center');
        _whiteText('and load your data from the cloud', W / 2, 78, 6.4, 'center');
        _drawGreenBtn('Log in',   106, 88,  108, 24, popup.accRow === 0, 11.5);
        _drawGreenBtn('Help',     106, 120, 108, 24, popup.accRow === 1, 11.5);
        _drawGreenBtn('Register', 106, 152, 108, 24, popup.accRow === 2, 11.5);
      }
      if (popup.accMsg) {
        _goldTextAligned(popup.accMsg, W / 2, 190, 6.5, 'center');
      }
      if (popup.accBusy) _drawGDLoadingCircle(W / 2, H / 2, 18);
      return;
    }

    if (t === 'account_save_confirm' || t === 'account_load_confirm') {
      var isLd = (t === 'account_load_confirm');
      if (window.Assets && Assets.draw9Slice) {
        Assets.draw9Slice(ctx, 'GJ_square02-hd.png', 40, 44, 240, 148, 40, 14);
      } else {
        ctx.fillStyle = '#002858'; ctx.fillRect(40, 44, 240, 148);
      }
      _goldTextAligned(isLd ? 'Load Data' : 'Save Data', W / 2, 64, 12.5, 'center');
      if (isLd) {
        _chatText('Do you want to download your', W / 2, 88, 7.6, 'center', '#ffffff');
        _chatText('account data from the cloud?', W / 2, 101, 7.6, 'center', '#5ab4ff');
        _chatText('This will merge current data with the', W / 2, 116, 7.2, 'center', '#ffee30');
        _chatText('saved data.', W / 2, 129, 7.2, 'center', '#ffee30');
      } else {
        _chatText('Do you want to backup your', W / 2, 88, 7.6, 'center', '#ffffff');
        _chatText('account data to the cloud?', W / 2, 101, 7.6, 'center', '#5ab4ff');
        _chatText('This will overwrite your previous', W / 2, 116, 7.2, 'center', '#ffee30');
        _chatText('cloud save.', W / 2, 129, 7.2, 'center', '#ffee30');
      }
      _drawGreenBtn('Cancel', 76, 148, 76, 26, popup.accConfirmCol === 0, 11.2);
      _drawGreenBtn(isLd ? 'Load' : 'Save', 168, 148, 76, 26, popup.accConfirmCol === 1, 11.2);
      return;
    }

    if (t === 'account_more') {
      _drawDropDownFrame('Account Help', true);
      _goldTextAligned('Linked to account: ' + (popup.accLoggedUser || ''), W / 2, 54, 8.8, 'center');
      _drawGreenBtn('Refresh Login',  84, 86,  152, 26, popup.accMoreRow === 0, 10.5);
      _drawGreenBtn('Manage Account', 84, 118, 152, 26, popup.accMoreRow === 1, 10.2);
      _drawGreenBtn('Unlink Account', 84, 150, 152, 26, popup.accMoreRow === 2, 10.2);
      return;
    }

    if (t === 'account_unlink_confirm') {
      if (window.Assets && Assets.draw9Slice) {
        Assets.draw9Slice(ctx, 'GJ_square02-hd.png', 40, 44, 240, 148, 40, 14);
      } else {
        ctx.fillStyle = '#002858'; ctx.fillRect(40, 44, 240, 148);
      }
      _goldTextAligned('Unlink Account', W / 2, 64, 12.0, 'center');
      _chatText('Are you sure you want to unlink from', W / 2, 88, 7.4, 'center', '#ffffff');
      _chatText('the account ' + (popup.accLoggedUser || '') + '?', W / 2, 101, 7.6, 'center', '#5ab4ff');
      _chatText('Unlinking will delete all data from', W / 2, 116, 7.2, 'center', '#ffee30');
      _chatText('this device.', W / 2, 129, 7.2, 'center', '#ffee30');
      _drawGreenBtn('Cancel', 76, 148, 76, 26, popup.accConfirmCol === 0, 11.2);
      _drawGDRoundBtn(168, 148, 76, 26, '#e0e0e0', '#808080', popup.accConfirmCol === 1);
      _goldTextAligned('Unlink', 206, 161, 11.2, 'center');
      return;
    }

    if (t === 'profile') {
      if (window.Assets && Assets.draw9Slice) {
        Assets.draw9Slice(ctx, 'square01_001-hd.png', 18, 12, 284, 206, 44, 14);
      } else {
        ctx.fillStyle = '#995533'; ctx.fillRect(18, 12, 284, 206);
      }
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_closeBtn_001.png', 8, 6, 26, 26);
        Assets.drawSprite(ctx, 'GJ_infoIcon_001.png', W / 2 + 54, 19, 11, 11);
      }
      var pd = popup.profData || {};
      var pName = pd.userName || popup.accLoggedUser || 'Player';
      _whiteText(pName, W / 2, 26, 12.0, 'center');

      /* Hang chi so: Stars, Moons, Secret Coins, User Coins, Demons */
      var pStats = [
        [String(pd.stars || 0), 'GJ_starsIcon_001.png'],
        [String(pd.moons || 0), 'GJ_moonsIcon_001.png'],
        [String(pd.secretCoins || 0), 'GJ_coinsIcon_001.png'],
        [String(pd.userCoins || 0), 'GJ_coinsIcon2_001.png'],
        [String(pd.demons || 0), 'diffIcon_06_btn_001.png']
      ];
      var sxP = 76;
      for (var psi = 0; psi < pStats.length; psi++) {
        _whiteText(pStats[psi][0], sxP, 48, 8.2, 'right');
        if (window.Assets && Assets.drawSprite) {
          Assets.drawSprite(ctx, pStats[psi][1], sxP + 3, 42, 12, 12);
        }
        sxP += 42;
      }

      /* Khung trung bay 8 icon (Cube, Ship, Ball, UFO, Wave, Robot, Spider, Swing) to dung mau + du chan/vom */
      if (window.Assets && Assets.ensureGarageSheets) Assets.ensureGarageSheets('selected');
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      _roundRect(42, 62, 236, 30, 6); ctx.fill();
      var gStP = (window.MenuGarage && MenuGarage.getState) ? MenuGarage.getState() : null;
      var icCol1 = (gStP && gStP.color1) || '#7dff00';
      var icCol2 = (gStP && gStP.color2) || '#00ffff';
      var icGlow = (gStP && gStP.glowOn) ? (gStP.glowColor || icCol2) : null;
      var selArr = (gStP && gStP.selByTab) ? gStP.selByTab : [0, 0, 0, 0, 0, 0, 0, 0];
      for (var ii = 0; ii < 8; ii++) {
        var ix = 54 + ii * 28;
        _drawGarageTabIcon(ii, ix, 68, 18, selArr[ii] || 0, icCol1, icCol2, icGlow);
      }

      /* Khung binh luan / status updates */
      ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
      _roundRect(42, 98, 236, 86, 6); ctx.fill();
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_chatBtn_01_001.png', 20, 102, 18, 18);
      }
      var comms = popup.profComments || [];
      if (popup.accBusy) {
        _drawGDLoadingCircle(W / 2, 140, 16);
      } else if (comms.length) {
        for (var ci = 0; ci < Math.min(3, comms.length); ci++) {
          var cy = 106 + ci * 26;
          ctx.fillStyle = (ci % 2 === 0) ? 'rgba(0,0,0,0.14)' : 'rgba(0,0,0,0.06)';
          ctx.fillRect(46, cy, 228, 24);
          _chatText(String(comms[ci].text || '').slice(0, 40), 52, cy + 9, 6.2, 'left', '#ffffff');
          _goldTextAligned((comms[ci].age || '') + ' ago', 268, cy + 17, 4.8, 'right');
        }
      }

      /* Thanh 6 nut duoi: Reload, Messages, Friends, Requests, Settings, Post Update */
      var pBtns = [
        { spr: 'GJ_replayBtn_001.png', x: 10, y: 202, w: 26, h: 26 },
        { spr: 'accountBtn_messages_001.png', x: 80, y: 200, w: 28, h: 28 },
        { spr: 'accountBtn_friends_001.png', x: 124, y: 200, w: 28, h: 28 },
        { spr: 'accountBtn_requests_001.png', x: 168, y: 200, w: 28, h: 28 },
        { spr: 'accountBtn_settings_001.png', x: 212, y: 200, w: 28, h: 28 },
        { spr: 'GJ_chatBtn_001.png', x: 284, y: 202, w: 26, h: 26 }
      ];
      for (var pbi = 0; pbi < pBtns.length; pbi++) {
        var pb = pBtns[pbi];
        var isS = (popup.profBtnIdx === pbi);
        var bon = isS ? 3 : 0;
        if (window.Assets && Assets.drawSprite) {
          Assets.drawSprite(ctx, pb.spr, pb.x - bon / 2, pb.y - bon / 2, pb.w + bon, pb.h + bon);
        }
        if (isS) {
          ctx.strokeStyle = '#ffff00'; ctx.lineWidth = 1.6;
          _roundRect(pb.x - 2, pb.y - 2, pb.w + 4, pb.h + 4, 6); ctx.stroke();
        }
      }
      return;
    }

    if (t === 'profile_messages' || t === 'profile_friends' || t === 'profile_requests') {
      if (window.Assets && Assets.draw9Slice) {
        Assets.draw9Slice(ctx, 'square01_001-hd.png', 18, 12, 284, 214, 44, 14);
      } else {
        ctx.fillStyle = '#995533'; ctx.fillRect(18, 12, 284, 214);
      }
      var titleSub = (t === 'profile_messages') ? 'Messages' : ((t === 'profile_friends') ? 'Friends' : 'Friend Requests');
      var topRSpr = (t === 'profile_messages') ? 'accountBtn_messagessent_001.png' : ((t === 'profile_friends') ? 'accountBtn_blocked_001.png' : 'accountBtn_pending_001.png');
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_backBtn_001.png', 8, 6, 26, 26);
        Assets.drawSprite(ctx, topRSpr, 282, 6, 26, 26);
        Assets.drawSprite(ctx, 'GJ_replayBtn_001.png', 284, 202, 26, 26);
        if (t !== 'profile_friends') {
          Assets.drawSprite(ctx, 'GJ_trashBtn_001.png', 22, 204, 18, 18);
          Assets.drawSprite(ctx, 'GJ_checkOff_001.png', 48, 206, 14, 14);
          _goldTextAligned('All', 66, 213, 7.2, 'left');
        }
      }
      _whiteText(titleSub, W / 2, 24, 12.0, 'center');
      if (t !== 'profile_messages') {
        _chatText('Tap on a user to view their profile', W / 2, 39, 5.8, 'center', '#ffffff');
      }
      ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
      _roundRect(42, 48, 236, 148, 6); ctx.fill();

      var pList = popup.profListItems || [];
      if (popup.accBusy) {
        _drawGDLoadingCircle(W / 2, 122, 18);
      } else if (!pList.length) {
        _goldTextAligned('Nothing found', W / 2, 122, 9.2, 'center');
      } else {
        for (var li = 0; li < Math.min(5, pList.length); li++) {
          var ly = 54 + li * 28;
          ctx.fillStyle = (li % 2 === 0) ? 'rgba(0,0,0,0.14)' : 'rgba(0,0,0,0.06)';
          ctx.fillRect(46, ly, 228, 26);
          _goldTextAligned(pList[li].userName || 'Player', 54, ly + 9, 7.2, 'left');
          if (pList[li].subject || pList[li].comment) {
            _chatText(String(pList[li].subject || pList[li].comment).slice(0, 34), 54, ly + 20, 5.5, 'left', '#ffffff');
          }
        }
      }
      return;
    }

    if (t === 'profile_settings') {
      if (window.Assets && Assets.draw9Slice) {
        Assets.draw9Slice(ctx, 'GJ_square01-hd.png', 24, 6, 272, 226, 44, 14);
      } else {
        ctx.fillStyle = '#995533'; ctx.fillRect(24, 6, 272, 226);
      }
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_closeBtn_001.png', 10, 4, 24, 24);
      }
      var ps = popup.profSet || { msg: 1, freq: 0, comm: 0 };
      var _drawRadioRow = function (title, optsArr, selVal, y, isRowSel) {
        _goldTextAligned(title, W / 2, y, 6.4, 'center');
        ctx.fillStyle = isRowSel ? 'rgba(255,255,160,0.12)' : 'rgba(0,0,0,0.18)';
        _roundRect(48, y + 6, 224, 18, 4); ctx.fill();
        if (isRowSel) { ctx.strokeStyle = '#ffff00'; ctx.lineWidth = 1; _roundRect(48, y + 6, 224, 18, 4); ctx.stroke(); }
        var step = 224 / optsArr.length;
        for (var oi = 0; oi < optsArr.length; oi++) {
          var ox = 58 + oi * step;
          if (window.Assets && Assets.drawSprite) {
            Assets.drawSprite(ctx, (selVal === oi) ? 'GJ_checkOn_001.png' : 'GJ_checkOff_001.png', ox, y + 8, 14, 14);
          }
          _whiteText(optsArr[oi], ox + 17, y + 15, 6.4, 'left');
        }
      };
      _drawRadioRow('Allow messages from:', ['All', 'Friends', 'None'], ps.msg, 16, popup.profSetRow === 0);
      _drawRadioRow('Allow friend requests from:', ['All', 'None'], ps.freq, 46, popup.profSetRow === 1);
      _drawRadioRow('Show comment history to:', ['All', 'Friends', 'Me'], ps.comm, 76, popup.profSetRow === 2);

      var socList = popup.profSocialFields || [
        { key: 'yt',     title: 'YouTube:',   ph: 'youtube.com/...',     x: 42,  y: 110 },
        { key: 'tw',     title: 'Twitter:',   ph: 'twitter.com/...',     x: 166, y: 110 },
        { key: 'twitch', title: 'Twitch:',    ph: 'twitch.tv/...',       x: 42,  y: 138 },
        { key: 'ig',     title: 'Instagram:', ph: 'instagram.com/...',   x: 166, y: 138 },
        { key: 'tt',     title: 'TikTok:',    ph: 'tiktok.com/@...',     x: 42,  y: 166 },
        { key: 'dc',     title: 'Discord:',   ph: 'Discord username...', x: 166, y: 166 },
        { key: 'custom', title: 'Custom:',    ph: 'custom...',           x: 42,  y: 194 }
      ];
      for (var si = 0; si < socList.length; si++) {
        var sf = socList[si];
        var sfRow = 3 + Math.floor(si / 2);
        var isRightS = (si % 2 === 1);
        var isBoxSel = (popup.profSetRow === sfRow && popup.profSetCol === (isRightS ? 2 : 0));
        var isInfoSel = (popup.profSetRow === sfRow && popup.profSetCol === (isRightS ? 3 : 1));
        var lblW = (window.Assets && Assets.measureBMText) ? Assets.measureBMText('goldFont.png', sf.title, 5.8) : (sf.title.length * 4.2);
        var grpW = lblW + 12;
        var lblX = sf.x + 55 - grpW * 0.5;
        _goldTextAligned(sf.title, lblX, sf.y, 5.8, 'left');
        var iBtnX = lblX + lblW + 3;
        var iBtnY = sf.y - 4.5;
        if (window.Assets && Assets.drawSprite) {
          Assets.drawSprite(ctx, 'GJ_infoIcon_001.png', iBtnX, iBtnY, 9, 9);
        } else {
          ctx.fillStyle = '#33aaff';
          ctx.beginPath(); ctx.arc(iBtnX + 4.5, iBtnY + 4.5, 4.5, 0, Math.PI * 2); ctx.fill();
        }
        if (isInfoSel) {
          ctx.strokeStyle = '#ffff00'; ctx.lineWidth = 1.1;
          ctx.strokeRect(iBtnX - 1, iBtnY - 1, 11, 11);
        }
        ctx.fillStyle = isBoxSel ? 'rgba(255,255,160,0.16)' : 'rgba(0,0,0,0.28)';
        _roundRect(sf.x, sf.y + 6, 110, 15, 4); ctx.fill();
        if (isBoxSel) {
          ctx.strokeStyle = '#ffff00'; ctx.lineWidth = 1.1;
          _roundRect(sf.x, sf.y + 6, 110, 15, 4); ctx.stroke();
        }
        var curVal = ps[sf.key] || '';
        var dispVal = curVal ? (curVal.length > 18 ? (curVal.slice(0, 17) + '...') : curVal) : sf.ph;
        _chatText(dispVal, sf.x + 55, sf.y + 13.5, 5.2, 'center', curVal ? '#ffffff' : '#78aaff');
      }
      _drawGDRoundBtn(162, 196, 52, 22, '#e0e0e0', '#808080', popup.profSetRow === 6 && popup.profSetCol === 2);
      _whiteText('Cancel', 188, 207, 7.6, 'center');
      _drawGreenBtn('Update', 222, 196, 56, 22, popup.profSetRow === 6 && popup.profSetCol === 3, 8.2);

      if (popup.profSetMsg) {
        _chatText(popup.profSetMsg, W / 2, 226, 5.6, 'center', '#ff8888');
      }
      if (popup.accBusy) {
        _drawGDLoadingCircle(W / 2, H / 2, 18);
      }

      /* Popup chu (i) giai thich chi tiet tung o mang xa hoi (GJAccountSettingsLayer -> FLAlertLayer) */
      if (popup.profSetInfoIdx >= 0 && socList[popup.profSetInfoIdx]) {
        var infObj = socList[popup.profSetInfoIdx];
        ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
        ctx.fillRect(0, 0, W, H);
        var bxI = 26, byI = 38, bwI = 268, bhI = 164;
        if (window.Assets && Assets.draw9Slice) {
          Assets.draw9Slice(ctx, 'square01_001-hd.png', bxI, byI, bwI, bhI, 40, 14);
        } else {
          ctx.fillStyle = '#002858'; ctx.fillRect(bxI, byI, bwI, bhI);
        }
        _goldTextAligned(infObj.title, W / 2, byI + 18, 10.5, 'center');

        /* Parse the mau GD (<cr>, <cl>, <ca>, <cb>, <cp>, <cg>, <co>, <cy>, </c>) + tu dong xuong dong can giua */
        var tagCols = {
          cr: '#ff4444', cl: '#5fa4ff', ca: '#4ce8ff', cb: '#5a8aff',
          cp: '#ff66dd', cg: '#48ff48', co: '#ff9922', cy: '#ffee44'
        };
        var rawInfo = String(infObj.info || '');
        var paras = rawInfo.split('\n');
        var fSzI = 6.2;
        var maxLineW = bwI - 28;
        var linesOut = [];
        var _measSeg = function (txt) {
          if (!txt) return 0;
          if (window.Assets && Assets.measureBMText) {
            var mw = Assets.measureBMText('chatFont.png', txt, fSzI);
            if (mw > 0) return mw;
          }
          ctx.font = 'bold ' + fSzI + 'px Arial, sans-serif';
          return ctx.measureText(txt).width;
        };
        for (var pi = 0; pi < paras.length; pi++) {
          var pStr = paras[pi];
          var tokens = [];
          var curCol = '#ffffff';
          var rx = /<(c[a-z])>|(<\/c>)|([^<]+)/g;
          var mm;
          while ((mm = rx.exec(pStr)) !== null) {
            if (mm[1]) curCol = tagCols[mm[1]] || '#ffffff';
            else if (mm[2]) curCol = '#ffffff';
            else if (mm[3]) {
              var words = mm[3].split(/(\s+)/);
              for (var wi = 0; wi < words.length; wi++) {
                if (words[wi]) tokens.push({ t: words[wi], c: curCol });
              }
            }
          }
          var curLine = [];
          var curW = 0;
          for (var ti = 0; ti < tokens.length; ti++) {
            var tk = tokens[ti];
            var tw = _measSeg(tk.t);
            if (curLine.length > 0 && curW + tw > maxLineW && tk.t.trim() !== '') {
              linesOut.push({ segs: curLine, w: curW });
              curLine = [];
              curW = 0;
              if (tk.t.trim() === '') continue;
            }
            if (curLine.length === 0 && tk.t.trim() === '') continue;
            curLine.push({ t: tk.t, c: tk.c, w: tw });
            curW += tw;
          }
          if (curLine.length > 0) linesOut.push({ segs: curLine, w: curW });
        }
        var lineH = 11.2;
        var bodyMidY = byI + 78;
        var startY = bodyMidY - ((linesOut.length - 1) * lineH) * 0.5;
        for (var li2 = 0; li2 < linesOut.length; li2++) {
          var ln = linesOut[li2];
          var lx = W * 0.5 - ln.w * 0.5;
          var ly = startY + li2 * lineH;
          for (var sgi = 0; sgi < ln.segs.length; sgi++) {
            var seg = ln.segs[sgi];
            _chatText(seg.t, lx, ly, fSzI, 'left', seg.c);
            lx += seg.w;
          }
        }
        _drawGreenBtn('OK', W / 2 - 30, byI + bhI - 33, 60, 23, true, 10.5);
      }
      return;
    }

    if (t === 'profile_post') {
      if (window.Assets && Assets.draw9Slice) {
        Assets.draw9Slice(ctx, 'square01_001-hd.png', 28, 44, 264, 146, 44, 14);
      } else {
        ctx.fillStyle = '#995533'; ctx.fillRect(28, 44, 264, 146);
      }
      _whiteText('Post Update', W / 2, 60, 11.0, 'center');
      var remCh = Math.max(0, 140 - (popup.profPostText || '').length);
      _chatText(String(remCh), 278, 58, 7.5, 'right', 'rgba(0,0,0,0.55)');
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      _roundRect(44, 74, 232, 60, 6); ctx.fill();
      if (popup.profPostText) {
        _chatText(popup.profPostText.slice(0, 42), W / 2, 102, 7.0, 'center', '#ffffff');
      } else {
        _chatText('Insert comment', W / 2, 104, 8.2, 'center', 'rgba(255,255,255,0.45)');
      }
      _drawGreenBtn('Cancel', 76,  144, 76, 26, popup.profPostCol === 0, 11.2);
      _drawGreenBtn('Submit', 168, 144, 76, 26, popup.profPostCol === 1, 11.2);
      if (popup.accBusy) _drawGDLoadingCircle(W / 2, H / 2, 18);
      return;
    }

    if (t === 'account_help') {
      if (window.Assets && Assets.draw9Slice) {
        Assets.draw9Slice(ctx, 'GJ_square02-hd.png', 52, 64, 216, 110, 40, 14);
      } else {
        ctx.fillStyle = '#002858'; ctx.fillRect(52, 64, 216, 110);
      }
      _goldTextAligned('Help', W / 2, 84, 12.5, 'center');
      _chatText('Open the account help page?', W / 2, 112, 8.6, 'center');
      _drawGreenBtn('Cancel', 78,  134, 74, 24, popup.accHelpCol === 0, 11.0);
      _drawGreenBtn('Yes',    168, 134, 74, 24, popup.accHelpCol === 1, 11.0);
      return;
    }

    if (t === 'account_login') {
      if (window.Assets && Assets.draw9Slice) {
        Assets.draw9Slice(ctx, 'square01_001-hd.png', 48, 8, 224, 222, 44, 14);
      } else {
        ctx.fillStyle = '#995533'; ctx.fillRect(48, 8, 224, 222);
      }
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_arrow_03_001.png', 4, 5, 22, 24);
      }
      _whiteText('Login', W / 2, 23, 11.5, 'center');

      var _drawAccField = function (label, val, ph, fy, fh, isPass, isSel) {
        _whiteText(label, 74, fy - 7, 6.6, 'left');
        var fDrawn = false;
        if (window.Assets && Assets.draw9Slice) {
          ctx.save();
          ctx.globalAlpha = isSel ? 0.85 : 0.65;
          fDrawn = Assets.draw9Slice(ctx, 'square02_001-hd.png', 74, fy, 172, fh, 28, 6);
          ctx.restore();
        }
        if (!fDrawn) {
          ctx.fillStyle = isSel ? '#4c2610' : '#5c3118';
          _roundRect(74, fy, 172, fh, 4);
          ctx.fill();
        }
        if (isSel) {
          ctx.strokeStyle = '#ffee44';
          ctx.lineWidth = 1.2;
          _roundRect(74, fy, 172, fh, 4);
          ctx.stroke();
        }
        var disp = val ? (isPass ? val.replace(/./g, '*') : val) : ph;
        if (window.Assets && Assets.drawBMText) {
          Assets.drawBMText(ctx, 'bigFont.png', disp, W / 2, fy + fh / 2, 8.2, 'center', val ? '#ffffff' : '#78aaff');
        } else {
          _whiteText(disp, W / 2, fy + fh / 2, 8.2, 'center');
        }
      };

      _drawAccField('Username:', popup.accUser || '', 'Username', 50, 21, false, popup.accLoginRow === 0);
      _drawAccField('Password:', popup.accPass || '', 'Password', 88, 21, true,  popup.accLoginRow === 1);

      /* 2 nut xam xanh: Forgot Username / Forgot Password */
      var _drawGrayBtn = function (lbl, bx, by, bw, bh, sel) {
        var bOff = sel ? 1 : 0;
        if (window.Assets && Assets.draw9Slice) {
          Assets.draw9Slice(ctx, 'GJ_button_04-hd.png', bx - bOff, by - bOff, bw + bOff * 2, bh + bOff * 2, 16, 7);
        } else {
          ctx.fillStyle = '#607090'; ctx.fillRect(bx, by, bw, bh);
        }
        _goldTextAligned(lbl, bx + bw / 2, by + bh / 2, 7.2, 'center');
        if (sel) {
          ctx.strokeStyle = '#ffee44'; ctx.lineWidth = 1.2;
          _roundRect(bx - 1, by - 1, bw + 2, bh + 2, 4); ctx.stroke();
        }
      };
      _drawGrayBtn('Forgot Username', 114, 122, 92, 19, popup.accLoginRow === 2);
      _drawGrayBtn('Forgot Password', 114, 148, 92, 19, popup.accLoginRow === 3);

      if (popup.accMsg) {
        _goldTextAligned(popup.accMsg, W / 2, 177, 6.2, 'center');
      }
      _drawGreenBtn('Cancel', 88,  188, 68, 24, popup.accLoginRow === 4 && popup.accLoginCol === 0, 10.5);
      _drawGreenBtn('Login',  164, 188, 68, 24, popup.accLoginRow === 4 && popup.accLoginCol === 1, 10.5);
      if (popup.accBusy) _drawGDLoadingCircle(W / 2, H / 2, 18);
      return;
    }

    if (t === 'account_register') {
      if (window.Assets && Assets.draw9Slice) {
        Assets.draw9Slice(ctx, 'square01_001-hd.png', 48, 6, 224, 228, 44, 14);
      } else {
        ctx.fillStyle = '#995533'; ctx.fillRect(48, 6, 224, 228);
      }
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_arrow_03_001.png', 4, 5, 22, 24);
      }
      _whiteText('Register Account', W / 2, 19, 10.2, 'center');

      var _drawRegField = function (label, val, ph, fy, isPass, isSel) {
        _whiteText(label, 74, fy - 6, 5.8, 'left');
        var rDrawn = false;
        if (window.Assets && Assets.draw9Slice) {
          ctx.save();
          ctx.globalAlpha = isSel ? 0.85 : 0.65;
          rDrawn = Assets.draw9Slice(ctx, 'square02_001-hd.png', 74, fy, 172, 18, 28, 5);
          ctx.restore();
        }
        if (!rDrawn) {
          ctx.fillStyle = isSel ? '#4c2610' : '#5c3118';
          _roundRect(74, fy, 172, 18, 4);
          ctx.fill();
        }
        if (isSel) {
          ctx.strokeStyle = '#ffee44'; ctx.lineWidth = 1.2;
          _roundRect(74, fy, 172, 18, 4); ctx.stroke();
        }
        var disp = val ? (isPass ? val.replace(/./g, '*') : val) : ph;
        if (window.Assets && Assets.drawBMText) {
          Assets.drawBMText(ctx, 'bigFont.png', disp, W / 2, fy + 9, 7.2, 'center', val ? '#ffffff' : '#78aaff');
        } else {
          _whiteText(disp, W / 2, fy + 9, 7.2, 'center');
        }
      };

      _drawRegField('Username: (shown to other players)', popup.accUser || '',   'Username',         42,  false, popup.accRegRow === 0);
      _drawRegField('Password:',                          popup.accPass || '',   'Password',         72,  true,  popup.accRegRow === 1);
      _drawRegField('Confirm Password:',                  popup.accPass2 || '',  'Confirm Password', 102, true,  popup.accRegRow === 2);
      _drawRegField('Email:',                             popup.accEmail || '',  'Email',            132, false, popup.accRegRow === 3);
      _drawRegField('Verify Email:',                      popup.accEmail2 || '', 'Verify Email',     162, false, popup.accRegRow === 4);

      if (popup.accMsg) {
        _goldTextAligned(popup.accMsg, W / 2, 187, 5.8, 'center');
      }
      _drawGreenBtn('Cancel', 88,  196, 68, 23, popup.accRegRow === 5 && popup.accRegCol === 0, 10.2);
      _drawGreenBtn('Submit', 164, 196, 68, 23, popup.accRegRow === 5 && popup.accRegCol === 1, 10.2);
      return;
    }

    /* 3a2. SUPPORT LAYER (Help trong Settings - khong co Low Detail Mode) */
    if (t === 'support') {
      _drawDropDownFrame('Support', true);

      /* Row 0: Links, Contact, SFX */
      _drawGreenBtn('Links',   56,  50, 62, 23, popup.supportRow === 0 && popup.supportCol === 0, 10.5);
      _drawGreenBtn('Contact', 129, 50, 62, 23, popup.supportRow === 0 && popup.supportCol === 1, 9.8);
      _drawGreenBtn('SFX',     202, 50, 62, 23, popup.supportRow === 0 && popup.supportCol === 2, 10.5);

      /* Row 1: Privacy, ToS */
      _drawGreenBtn('Privacy', 92,  82, 62, 23, popup.supportRow === 1 && popup.supportCol === 0, 10.0);
      _drawGreenBtn('ToS',     166, 82, 62, 23, popup.supportRow === 1 && popup.supportCol === 1, 10.5);

      /* Developed By: RobTopLogoBig_001.png */
      _chatText('Developed By:', 146, 132, 8.2, 'right');
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'RobTopLogoBig_001.png', 154, 121, 76, 22);
      }

      /* Powered By: cocos2DxLogo.png */
      _chatText('Powered By:', 146, 160, 8.2, 'right');
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'cocos2DxLogo.png', 156, 152, 68, 17);
      }

      /* FMOD credit dong vang ben duoi */
      _goldTextAligned('FMOD Studio by Firelight Technologies Pty Ltd.', W / 2, 188, 6.2, 'center');
      return;
    }

    /* 3b. HOW TO PLAY POPUP (5 trang) */
    if (t === 'howto') {
      var hp = popup.howtoPage || 0;
      if (window.Assets && Assets.draw9Slice) {
        Assets.draw9Slice(ctx, 'square01_001-hd.png', 16, 12, 288, 214, 44, 15);
      } else {
        ctx.fillStyle = '#8b4513'; ctx.fillRect(16, 12, 288, 214);
      }
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_closeBtn_001.png', 8, 8, 24, 24);
      }
      _whiteText('How To Play', W / 2, 32, 12.5, 'center');

      var _drawColoredLine = function (parts, y, sz) {
        var tot = 0, i;
        for (i = 0; i < parts.length; i++) {
          tot += (window.Assets && Assets.measureBMText) ? Assets.measureBMText('bigFont.png', parts[i][0], sz) : parts[i][0].length * 5;
        }
        var curX = W / 2 - tot / 2;
        for (i = 0; i < parts.length; i++) {
          if (window.Assets && Assets.drawBMText) {
            Assets.drawBMText(ctx, 'bigFont.png', parts[i][0], curX, y, sz, 'left', parts[i][1]);
          }
          curX += (window.Assets && Assets.measureBMText) ? Assets.measureBMText('bigFont.png', parts[i][0], sz) : parts[i][0].length * 5;
        }
      };

      if (hp === 0) {
        _drawColoredLine([['Press ', '#40ff40'], ['OK or 5', '#ffe030'], [' to jump.', '#ffffff']], 68, 6.8);
        _drawColoredLine([['Hold ', '#40ff40'], ['OK or 5', '#ffe030'], [' to keep jumping.', '#ffffff']], 88, 6.4);
      } else if (hp === 1) {
        _drawColoredLine([['Hold ', '#40ff40'], ['OK or 5', '#ffe030'], [' to fly up.', '#ffffff']], 68, 6.8);
        _drawColoredLine([['Release ', '#40ff40'], ['OK or 5', '#ffe030'], [' to fly down.', '#ffffff']], 88, 6.4);
      } else if (hp === 2) {
        _drawColoredLine([['You can enter ', '#ffffff'], ['Practice Mode', '#40c8ff'], [' from', '#ffffff']], 60, 6.4);
        _whiteText('the pause menu.', W / 2, 74, 6.4, 'center');
        _whiteText('Practice mode lets you place', W / 2, 90, 6.4, 'center');
        if (window.Assets && Assets.drawBMText) Assets.drawBMText(ctx, 'bigFont.png', 'Checkpoints.', W / 2, 106, 6.8, 'center', '#40ff40');
      } else if (hp === 3) {
        _whiteText('You can place checkpoints manually, or', W / 2, 58, 5.4, 'center');
        _whiteText('use the auto-checkpoint feature.', W / 2, 72, 5.4, 'center');
        _whiteText('Press the delete button to remove your', W / 2, 86, 5.4, 'center');
        _whiteText('last checkpoint.', W / 2, 100, 5.4, 'center');
      } else {
        _drawColoredLine([['Jump Orbs', '#ffe030'], [' activate when you are on', '#ffffff']], 58, 5.8);
        _whiteText('top of them.', W / 2, 72, 5.8, 'center');
        _drawColoredLine([['Press ', '#40ff40'], ['OK or 5', '#ffe030'], [' while touching an orb to', '#ffffff']], 88, 5.2);
        _whiteText('interact with it and use its effect.', W / 2, 102, 5.6, 'center');
      }

      /* Khung minh hoa dung anh tutorial_01..05.png goc tu ref */
      var tutImg = (window.Assets && Assets.getSheetByName) ? Assets.getSheetByName('tutorial_0' + (hp + 1) + '.png') : null;
      if (tutImg && tutImg.complete && tutImg.naturalWidth) {
        ctx.save();
        _roundRect(28, 140, 200, 60, 6);
        ctx.clip();
        ctx.drawImage(tutImg, 28, 140, 200, 60);
        ctx.restore();
        ctx.strokeStyle = '#000000'; ctx.lineWidth = 1.4;
        _roundRect(28, 140, 200, 60, 6); ctx.stroke();
      } else {
        ctx.fillStyle = '#0048b8'; ctx.strokeStyle = '#000000'; ctx.lineWidth = 1.4;
        _roundRect(28, 140, 200, 60, 6); ctx.fill(); ctx.stroke();
      }

      _drawGreenBtn(hp < 4 ? 'Next' : 'Exit', 238, 160, 50, 26, true, 10.5);
      return;
    }

    /* 3c. SOUNDTRACK POPUP (Songs list) */
    if (t === 'songs' || t === 'songdetail') {
      var ARTISTS = [
        'ForeverBound', 'DJVI', 'Step', 'DJVI', 'DJVI', 'DJVI',
        'Waterflame', 'Waterflame', 'DJVI', 'DJVI', 'Waterflame', 'DJ-Nate',
        'Waterflame', 'DJ-Nate', 'DJ-Nate', 'Waterflame', 'Waterflame', 'DJ-Nate',
        'Waterflame', 'F-777', 'MDK', 'MDK'
      ];
      var lvList = window.OFFICIAL_LEVELS || [];

      if (t === 'songs') {
        try {
          ctx.save();
          ctx.beginPath();
          ctx.rect(48, 36, 224, 172);
          ctx.clip();
          ctx.fillStyle = '#995533';
          ctx.fillRect(48, 36, 224, 172);

          var sc = popup.songsScroll || 0;
          for (var si = 0; si < 4 && (sc + si) < lvList.length; si++) {
            var sIdx = sc + si;
            var lv = lvList[sIdx];
            var ry = 36 + si * 43;
            var isSel = (sIdx === (popup.songSelIdx || 0));
            ctx.fillStyle = (si % 2 === 0) ? '#9e5d38' : '#854c2b';
            ctx.fillRect(48, ry, 224, 43);
            ctx.fillStyle = '#6b381e';
            ctx.fillRect(48, ry + 42, 224, 1);
            if (isSel) {
              ctx.strokeStyle = '#ffff00';
              ctx.lineWidth = 1.2;
              ctx.strokeRect(49, ry + 1, 222, 40);
            }
            _whiteText(lv.name || 'Track', 58, ry + 15, 7.8, 'left');
            _goldTextAligned('by ' + (ARTISTS[sIdx] || 'DJVI'), 58, ry + 30, 6.4, 'left');
            _drawGreenBtn('View', 218, ry + 11, 44, 21, isSel, 9.0);
          }
          ctx.restore();
        } catch (eSng) {
          try { ctx.restore(); } catch (eSng2) {}
        }

        _drawDropDownFrame('Soundtrack', false);
        return;
      }

      /* 3d. SONG DETAIL POPUP */
      var sdIdx = popup.songDetailIdx || 0;
      var sdLv = lvList[sdIdx] || { name: 'Stereo Madness', music: 'StereoMadness.mp3' };
      var sdArt = ARTISTS[sdIdx] || 'ForeverBound';
      if (window.Assets && Assets.draw9Slice) {
        Assets.draw9Slice(ctx, 'square01_001-hd.png', 16, 14, 288, 210, 44, 15);
      } else {
        ctx.fillStyle = '#8b4513'; ctx.fillRect(16, 14, 288, 210);
      }
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_closeBtn_001.png', 8, 8, 24, 24);
      }
      _whiteText(sdLv.name || 'Track', W / 2, 36, 12.5, 'center');
      _goldTextAligned(sdArt, W / 2, 58, 9.5, 'center');
      _drawGreenBtn('Download Soundtrack', 78, 86, 164, 28, true, 9.0);
      _whiteText('More by ' + sdArt, W / 2, 134, 6.8, 'center');
      _drawGreenBtn('Newgrounds', 44, 152, 74, 24, false, 7.2);
      _drawGreenBtn('YouTube', 124, 152, 72, 24, false, 7.8);
      _drawGreenBtn('Instagram', 202, 152, 74, 24, false, 7.2);
      _drawGreenBtn('BPM', 262, 186, 32, 22, false, 6.5);
      return;
    }

    /* 4. ACHIEVEMENTS DROPDOWN LAYER */
    if (t === 'ach') {
      if (window.Assets && Assets.ensureGarageSheets) Assets.ensureGarageSheets('selected');
      var _np = function (i) { return (window.LevelManager && LevelManager.getNormalPercent) ? LevelManager.getNormalPercent(i) : 0; };
      var _pp = function (i) { return (window.LevelManager && LevelManager.getPracticePercent) ? LevelManager.getPracticePercent(i) : 0; };
      var stg = (window.Storage && Storage.getStats) ? Storage.getStats() : {};
      var offLvls = window.OFFICIAL_LEVELS || [];
      var pracTitles = [
        'Stereo Bump','On my way','Bounce','Dry Out','Base After Base','Cant Let Go',
        'Jumper Practice','Time Warp','Cycles Practice','xStep Practice','Clutterfunk Practice',
        'Theory Practice','Electroman Practice','Clubstep Practice','Dynamix Practice',
        'Hexagon Practice','Blast Practice','TOE 2 Practice','Dominator Practice',
        'Deadlocked Practice','Fingerdash Practice','Dash Practice'
      ];
      var colRewards = [
        '#ff4040','#ff9632','#ffff00','#00ff96','#32c8ff','#7d00ff','#ff55cc','#00ffd0',
        '#ffaa00','#7dff00','#0096ff','#cc44ff','#ff3366','#44ffcc','#ffee55','#6688ff',
        '#ff6644','#44dd88','#aa66ff','#ff2288','#22ccff','#aaff00'
      ];
      var allAch = [];
      for (var li = 0; li < 22; li++) {
        var lName = (offLvls[li] && offLvls[li].name) ? offLvls[li].name : ('Level ' + (li + 1));
        allAch.push({
          title: pracTitles[li] || (lName + ' Practice'),
          desc1: "Complete '" + lName + "' in",
          desc2: 'Practice mode',
          pct: _pp(li),
          rewardKind: 'color',
          rewardVal: colRewards[li % colRewards.length]
        });
        allAch.push({
          title: lName + '!',
          desc1: "Complete '" + lName + "' in",
          desc2: 'Normal mode',
          pct: _np(li),
          rewardKind: 'cube',
          rewardVal: (li + 4) % 14
        });
      }
      /* 16 thanh tuu cot moc (Stars, Coins, Jumps, Attempts, Demons, Orbs, Tower) -> tong 60 (6 trang x 10) */
      var totStars = stg.stars || 0;
      var totCoins = stg.coins || 0;
      var totJumps = stg.jumps || 0;
      var totAtt = stg.attempts || 0;
      var totDem = stg.demons || 0;
      var totOrbs = stg.orbs || 0;
      var milestones = [
        { title: 'Star Collector',  desc1: 'Collect 5 Stars',       desc2: 'across all levels', pct: Math.min(100, Math.floor(totStars * 100 / 5)),   rewardKind: 'color', rewardVal: '#ffee00' },
        { title: 'Star Hunter',     desc1: 'Collect 15 Stars',      desc2: 'across all levels', pct: Math.min(100, Math.floor(totStars * 100 / 15)),  rewardKind: 'cube',  rewardVal: 1 },
        { title: 'Star Master',     desc1: 'Collect 50 Stars',      desc2: 'across all levels', pct: Math.min(100, Math.floor(totStars * 100 / 50)),  rewardKind: 'cube',  rewardVal: 2 },
        { title: 'Star Legend',     desc1: 'Collect 100 Stars',     desc2: 'across all levels', pct: Math.min(100, Math.floor(totStars * 100 / 100)), rewardKind: 'cube',  rewardVal: 3 },
        { title: 'Shiny!',          desc1: 'Collect 3 Secret Coins',desc2: 'in official levels',pct: Math.min(100, Math.floor(totCoins * 100 / 3)),   rewardKind: 'color', rewardVal: '#ffaa00' },
        { title: 'Coin Collector',  desc1: 'Collect 10 Secret Coins',desc2:'in official levels',pct: Math.min(100, Math.floor(totCoins * 100 / 10)),  rewardKind: 'cube',  rewardVal: 10 },
        { title: 'Treasure Hunter', desc1: 'Collect 30 Secret Coins',desc2:'in official levels',pct: Math.min(100, Math.floor(totCoins * 100 / 30)),  rewardKind: 'cube',  rewardVal: 11 },
        { title: 'Hopper',          desc1: 'Jump 100 times',        desc2: 'in any level',      pct: Math.min(100, Math.floor(totJumps * 100 / 100)), rewardKind: 'color', rewardVal: '#00ff88' },
        { title: 'Kangaroo',        desc1: 'Jump 1,000 times',      desc2: 'in any level',      pct: Math.min(100, Math.floor(totJumps * 100 / 1000)),rewardKind: 'cube',  rewardVal: 12 },
        { title: 'Sky Walker',      desc1: 'Jump 5,000 times',      desc2: 'in any level',      pct: Math.min(100, Math.floor(totJumps * 100 / 5000)),rewardKind: 'cube',  rewardVal: 13 },
        { title: 'Persistence',     desc1: 'Make 50 Attempts',      desc2: 'in any level',      pct: Math.min(100, Math.floor(totAtt * 100 / 50)),    rewardKind: 'color', rewardVal: '#ff5555' },
        { title: 'Never Give Up',   desc1: 'Make 500 Attempts',     desc2: 'in any level',      pct: Math.min(100, Math.floor(totAtt * 100 / 500)),   rewardKind: 'color', rewardVal: '#cc00ff' },
        { title: 'Demon Slayer',    desc1: 'Complete 1 Demon',      desc2: 'in Normal mode',    pct: Math.min(100, Math.floor(totDem * 100 / 1)),     rewardKind: 'cube',  rewardVal: 9 },
        { title: 'Demon Master',    desc1: 'Complete 3 Demons',     desc2: 'in Normal mode',    pct: Math.min(100, Math.floor(totDem * 100 / 3)),     rewardKind: 'cube',  rewardVal: 8 },
        { title: 'Mana Seeker',     desc1: 'Collect 500 Mana Orbs', desc2: 'by playing levels', pct: Math.min(100, Math.floor(totOrbs * 100 / 500)),  rewardKind: 'color', rewardVal: '#00e5ff' },
        { title: 'Orb Tycoon',      desc1: 'Collect 2,500 Mana Orbs',desc2:'by playing levels', pct: Math.min(100, Math.floor(totOrbs * 100 / 2500)), rewardKind: 'color', rewardVal: '#ff00aa' }
      ];
      for (var mi = 0; mi < milestones.length; mi++) allAch.push(milestones[mi]);

      var perPage = 10;
      var totalAch = allAch.length;
      var totalPages = Math.ceil(totalAch / perPage);
      var curPage = Math.max(0, Math.min(totalPages - 1, popup.achPage || 0));
      var pageStartIdx = curPage * perPage;
      var achList = allAch.slice(pageStartIdx, pageStartIdx + perPage);

      try {
        ctx.save();
        ctx.beginPath();
        ctx.rect(48, 36, 224, 172);
        ctx.clip();
        ctx.fillStyle = '#995533';
        ctx.fillRect(48, 36, 224, 172);

        var aRowH = 56;
        var aScroll = popup.achScroll || 0;
        for (var ai = 0; ai < achList.length; ai++) {
          var ary = 41 + (ai - aScroll) * aRowH;
          if (ary + aRowH < 36 || ary > 210) continue;

          ctx.fillStyle = (ai % 2 === 0) ? '#995533' : '#a85f3a';
          ctx.fillRect(48, ary, 224, aRowH);
          ctx.fillStyle = '#6b381e';
          ctx.fillRect(48, ary + aRowH - 1, 224, 1);

          var achItem = achList[ai];
          var isDone = achItem.pct >= 100;

          if (isDone) {
            /* Da hoan thanh: hien icon phan thuong mo khoa ben trai + dau tich xanh ben phai */
            if (achItem.rewardKind === 'cube') {
              _drawGarageTabIcon(0, 60, ary + 15, 22, achItem.rewardVal, '#b4b4b4', '#ffffff', null);
            } else {
              ctx.fillStyle = '#000000';
              ctx.fillRect(61, ary + 16, 20, 20);
              ctx.fillStyle = achItem.rewardVal || '#7dff00';
              ctx.fillRect(62.5, ary + 17.5, 17, 17);
            }
            if (window.Assets && Assets.drawSprite) {
              Assets.drawSprite(ctx, 'GJ_completesIcon_001.png', 246, ary + 19, 17, 16);
            }
          } else {
            /* Chua hoan thanh: o vuong xam + o khoa vang + % vang ben duoi */
            ctx.fillStyle = '#000000';
            ctx.fillRect(61, ary + 13, 21, 23);
            ctx.fillStyle = '#a0a0a0';
            ctx.fillRect(62, ary + 14, 19, 21);
            ctx.strokeStyle = '#d4d4d4';
            ctx.lineWidth = 1;
            ctx.strokeRect(62.5, ary + 14.5, 18, 20);

            if (window.Assets && Assets.drawSprite) {
              Assets.drawSprite(ctx, 'GJ_lock_001.png', 65, ary + 16.5, 13, 16);
            }
            if (achItem.pct > 0) {
              _goldTextAligned(achItem.pct + '%', 71.5, ary + 43, 7.5, 'center');
            }
          }

          _goldTextAligned(achItem.title, 90, ary + 13, 9.5, 'left');
          _chatText(achItem.desc1, 90, ary + 28, 7.0, 'left');
          _chatText(achItem.desc2, 90, ary + 39.5, 7.0, 'left');
        }
        ctx.restore();
      } catch (eAch) {
        try { ctx.restore(); } catch (eAch2) {}
      }

      _drawDropDownFrame('Achievements', false);

      var pStart = pageStartIdx + 1;
      var pEnd = Math.min(totalAch, pageStartIdx + perPage);
      _goldTextAligned(pStart + ' to ' + pEnd + ' of ' + totalAch, 316, 10, 8, 'right');

      if (window.Assets && Assets.drawSprite) {
        if (curPage < totalPages - 1) {
          Assets.drawSprite(ctx, 'GJ_arrow_01_001.png', 296, 106, 19, 23, true);
        }
        if (curPage > 0) {
          Assets.drawSprite(ctx, 'GJ_arrow_01_001.png', 5, 106, 19, 23, false);
        }
      }
      return;
    }

    /* 5. DAILY REWARDS LAYER */
    if (t === 'daily') {
      /* Khi dang mo hop (RewardUnlockLayer): Hien khung xanh rieng y het 3 anh Screenshot */
      if (popup.rewardBox) {
        _drawRewardUnlockOverlay(popup.rewardBox, false);
        return;
      }

      var dlDrawn = false;
      if (window.Assets && Assets.draw9Slice) {
        dlDrawn = Assets.draw9Slice(ctx, 'GJ_square02-hd.png', 54, 38, 212, 166, 28, 10);
      }
      if (!dlDrawn) {
        ctx.fillStyle = '#283593';
        ctx.fillRect(55, 39, 210, 164);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(55, 39, 210, 164);
      }

      if (window.Assets && Assets.drawSprite) {
        /* 4 goc trang tri xanh cyan (rewardCorner_001.png) */
        Assets.drawSprite(ctx, 'rewardCorner_001.png', 55, 177, 26, 26, false);
        Assets.drawSprite(ctx, 'rewardCorner_001.png', 239, 177, 26, 26, true);
        _drawSpriteFlipY('rewardCorner_001.png', 55, 39, 26, 26, false, true);
        _drawSpriteFlipY('rewardCorner_001.png', 239, 39, 26, 26, true, true);

        /* Tieu de REWARDS */
        Assets.drawSprite(ctx, 'rewardsLabel_001.png', 102, 48, 116, 24);

        /* Nut Close [X] goc tren trai khung */
        Assets.drawSprite(ctx, 'GJ_closeBtn_001.png', 46, 29, 26, 26);

        /* Icon Ruong FREE goc tren phai khung (sprite da co san chu FREE) */
        Assets.drawSprite(ctx, 'GJ_freeChestBtn_001.png', 248, 28, 26, 23);

        /* Ruong nho ben trai (5h): getRewardFrame(1, ready ? 2 : 1) -> _01 (mo + vien net dut) khi dang dem nguoc */
        var c1Bonus = (popup.dailyCol === 0 && !popup.rewardBox) ? 2 : 0;
        if (!popup.chest1Open) {
          Assets.drawSprite(ctx, 'chest_shadow_001.png', 88, 148, 56, 8);
          Assets.drawSprite(ctx, 'chest_01_02_001.png', 89 - c1Bonus / 2, 107 - c1Bonus / 2, 54 + c1Bonus, 48 + c1Bonus);
        } else {
          Assets.drawSprite(ctx, 'chest_01_01_001.png', 88 - c1Bonus / 2, 105 - c1Bonus / 2, 56 + c1Bonus, 50 + c1Bonus);
        }

        /* Ruong lon ben phai (24h): getRewardFrame(2, ready ? 2 : 1) -> _01 (mo + vien net dut) khi dang dem nguoc */
        var c2Bonus = (popup.dailyCol === 1 && !popup.rewardBox) ? 2 : 0;
        if (!popup.chest2Open) {
          Assets.drawSprite(ctx, 'chest_shadow_001.png', 166, 148, 76, 10);
          Assets.drawSprite(ctx, 'chest_02_02_001.png', 168 - c2Bonus / 2, 94 - c2Bonus / 2, 72 + c2Bonus, 62 + c2Bonus);
        } else {
          Assets.drawSprite(ctx, 'chest_02_01_001.png', 167 - c2Bonus / 2, 92 - c2Bonus / 2, 74 + c2Bonus, 64 + c2Bonus);
        }
      }

      if (popup.chest1Open && popup.chest1RemStr) {
        _whiteText(popup.chest1RemStr, 116, 174, 8.2, 'center');
      } else {
        _whiteText('Open', 116, 174, 9, 'center');
      }

      if (popup.chest2Open && popup.chest2RemStr) {
        _whiteText(popup.chest2RemStr, 204, 174, 8.2, 'center');
      } else {
        _whiteText('Open', 204, 174, 9, 'center');
      }
      return;
    }

    /* 5b. FOLLOW ROBTOP GAMES! (GJFollowRewardPage - an goc Free trong Rewards) */
    if (t === 'follow') {
      var fx = 34, fy = 22, fw = 252, fh = 196;
      if (!(window.Assets && Assets.draw9Slice && Assets.draw9Slice(ctx, 'GJ_square01-hd.png', fx, fy, fw, fh, 28, 10))) {
        ctx.fillStyle = '#995533';
        ctx.fillRect(fx, fy, fw, fh);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(fx, fy, fw, fh);
      }

      if (window.Assets && Assets.drawSprite) {
        /* 4 goc vang bac thang (dailyLevelCorner_001.png) */
        Assets.drawSprite(ctx, 'dailyLevelCorner_001.png', fx + 1, fy + fh - 27, 26, 26, false);
        Assets.drawSprite(ctx, 'dailyLevelCorner_001.png', fx + fw - 27, fy + fh - 27, 26, 26, true);
        _drawSpriteFlipY('dailyLevelCorner_001.png', fx + 1, fy + 1, 26, 26, false, true);
        _drawSpriteFlipY('dailyLevelCorner_001.png', fx + fw - 27, fy + 1, 26, 26, true, true);

        /* Nut Close [X] goc tren trai */
        Assets.drawSprite(ctx, 'GJ_closeBtn_001.png', fx - 10, fy - 9, 26, 26);
      }

      _whiteText('Follow RobTop Games!', W / 2, 41, 11.2, 'center');
      _whiteText('Earn rewards!', W / 2, 58, 7.6, 'center');

      var fItems = popup.followItems || [];
      var fClaimed = popup.followClaimed || {};
      var fColsX = [96, 160, 224];
      var fRowsY = [104, 166];
      for (var fi2 = 0; fi2 < fItems.length; fi2++) {
        var fit = fItems[fi2];
        var fr2 = Math.floor(fi2 / 3);
        var fc2 = fi2 % 3;
        var fcx = fColsX[fc2];
        var fcy = fRowsY[fr2];
        var isFSel = (popup.followRow === fr2 && popup.followCol === fc2);
        var isClaimed = !!fClaimed[fit.key];
        var fBon = isFSel ? 3 : 0;

        _goldTextAligned(fit.label, fcx, fcy - 24, 7.2, 'center');

        if (window.Assets && Assets.drawSprite) {
          var cw2 = 38 + fBon, ch2 = 31 + fBon;
          if (isClaimed) {
            Assets.drawSprite(ctx, 'chest_03_04_back_001.png', fcx - cw2 * 0.45, fcy - ch2 * 0.65, cw2 * 0.9, ch2 * 0.6);
            Assets.drawSprite(ctx, 'chest_03_04_001.png', fcx - cw2 / 2, fcy - ch2 * 0.15, cw2, ch2 * 0.52);
          } else {
            Assets.drawSprite(ctx, 'chest_03_02_001.png', fcx - cw2 / 2, fcy - ch2 / 2, cw2, ch2);
          }
          var icSz = 20 + fBon * 0.5;
          Assets.drawSprite(ctx, fit.icon, fcx - icSz / 2, fcy - icSz / 2 - 1, icSz, icSz);
          if (isClaimed) {
            Assets.drawSprite(ctx, 'GJ_completesIcon_001.png', fcx + 10, fcy + 4, 11, 10);
          }
        }
        if (isFSel) {
          ctx.strokeStyle = '#ffee44';
          ctx.lineWidth = 1.3;
          ctx.strokeRect(fcx - 22, fcy - 18, 44, 36);
        }
      }

      if (popup.followMsg) {
        _goldTextAligned(popup.followMsg, W / 2, 205, 6.4, 'center');
      }
      return;
    }

    /* 6. MORE GAMES (ROBTOP GAMES) DROPDOWN LAYER */
    if (t === 'more') {
      _drawDropDownFrame('RobTop Games', true);
      _whiteText('Nothing here yet... sorry :(', W / 2, 122, 10.5, 'center');
      return;
    }
  }

  /* ================================================================ */
  /*  LEVEL SELECT LAYER (sao chep 1:1 LevelSelectLayer::init trong GD)*/
  /* ================================================================ */

  function _getSelectPageColors(idx) {
    var meta = null;
    if (idx < 22 && window.LevelManager && LevelManager.getLevelMeta) {
      meta = LevelManager.getLevelMeta(idx);
    }
    if (meta) {
      return { top: meta.bgColor || '#00288c', bot: meta.gndColor || '#00124a' };
    }
    if (idx === 22) return { top: '#26184a', bot: '#100824' };
    return { top: '#00288c', bot: '#00124a' };
  }

  function _lerpHexColor(h1, h2, t) {
    var n1 = parseInt(String(h1).replace('#', ''), 16);
    var n2 = parseInt(String(h2).replace('#', ''), 16);
    if (isNaN(n1) || isNaN(n2)) return h2;
    var r1 = (n1 >> 16) & 255, g1 = (n1 >> 8) & 255, b1 = n1 & 255;
    var r2 = (n2 >> 16) & 255, g2 = (n2 >> 8) & 255, b2 = n2 & 255;
    var r = Math.round(r1 + (r2 - r1) * t);
    var g = Math.round(g1 + (g2 - g1) * t);
    var b = Math.round(b1 + (b2 - b1) * t);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function _drawSelectPage(pIdx, offX) {
    var meta = null;
    if (pIdx < 22 && window.LevelManager && LevelManager.getLevelMeta) {
      meta = LevelManager.getLevelMeta(pIdx);
    }
    if (pIdx < 22 && meta) {
      var cardX = 54 + offX;
      var cardY = 40;
      var cardW = 212;
      var cardH = 72;

      /* Khung card bo tron mau xanh den ban trong suot */
      try {
        ctx.fillStyle = 'rgba(0, 4, 32, 0.54)';
        _roundRect(cardX, cardY, cardW, cardH, 6);
        ctx.fill();
      } catch (eCard) {
        ctx.fillStyle = 'rgba(0, 4, 32, 0.54)';
        ctx.fillRect(cardX, cardY, cardW, cardH);
      }

      /* Icon do kho (diffIcon_01_btn_001.png .. diffIcon_06_btn_001.png) */
      var diffNum = meta.diff || 1;
      if (diffNum < 1) diffNum = 1;
      if (diffNum > 6) diffNum = 6;
      var diffSprite = 'diffIcon_0' + diffNum + '_btn_001.png';
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, diffSprite, cardX + 12, cardY + 21, 20, 20);
      }

      /* Ten Level (Stereo Madness, ...) */
      var lvlName = meta.name || 'Stereo Madness';
      var nameSize = (lvlName.length > 16) ? 10.5 : ((lvlName.length > 13) ? 12 : 13.5);
      _whiteText(lvlName, cardX + 118, cardY + 32, nameSize, 'center');

      /* Goc tren phai Card: So Sao + GJ_starsIcon_001.png */
      _whiteText(String(meta.stars || 1), cardX + cardW - 18, cardY + 10, 9.5, 'right');
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_starsIcon_001.png', cardX + cardW - 15, cardY + 4, 10, 10);
      }

      /* Goc duoi trai Card: 0/50 + currencyOrbIcon_001.png */
      var normPct = (window.LevelManager && LevelManager.getNormalPercent)
        ? LevelManager.getNormalPercent(pIdx) : 0;
      var totalOrbs = meta.orbs || 50;
      var curOrbs = Math.floor(totalOrbs * (normPct / 100));
      var orbStr = curOrbs + '/' + totalOrbs;
      _whiteText(orbStr, cardX + 6, cardY + cardH - 9, 7.5, 'left');
      if (window.Assets && Assets.drawSprite) {
        var orbTextW = (Assets.measureBMText)
          ? Assets.measureBMText('bigFont.png', orbStr, 7.5)
          : (orbStr.length * 6.2);
        var orbOffsetX = cardX + 6 + orbTextW + 3;
        Assets.drawSprite(ctx, 'currencyOrbIcon_001.png', orbOffsetX, cardY + cardH - 14, 9, 9);
      }

      /* Goc duoi phai Card: 3 Secret Coins (vang neu da an & thang, xam neu chua) */
      if (window.Assets && Assets.drawSprite) {
        var lvlCoinsArr = (window.LevelManager && LevelManager.getLevelCoins)
          ? LevelManager.getLevelCoins(pIdx) : [false, false, false];
        for (var ci = 0; ci < 3; ci++) {
          var cSpr = lvlCoinsArr[ci] ? 'GJ_coinsIcon_001.png' : 'GJ_coinsIcon_gray_001.png';
          Assets.drawSprite(ctx, cSpr, cardX + cardW - 48 + ci * 15, cardY + cardH - 19, 14, 14);
        }
      }

      /* Thanh Normal Mode */
      var cxPage = W / 2 + offX;
      _whiteText('Normal Mode', cxPage, 127, 8.5, 'center');
      var barX = 54 + offX, barW = 212, barH = 15;
      var nBarY = 135;
      _drawPillBar(barX, nBarY, barW, barH, normPct, '#00ff00', 'rgba(0, 4, 32, 0.58)');
      _whiteText(normPct + '%', cxPage, nBarY + 8, 9, 'center');

      /* Thanh Practice Mode */
      var pracPct = (window.LevelManager && LevelManager.getPracticePercent)
        ? LevelManager.getPracticePercent(pIdx) : 0;
      _whiteText('Practice Mode', cxPage, 164, 8.5, 'center');
      var pBarY = 172;
      _drawPillBar(barX, pBarY, barW, barH, pracPct, '#00d8ff', 'rgba(0, 4, 32, 0.58)');
      _whiteText(pracPct + '%', cxPage, pBarY + 8, 9, 'center');
    } else if (pIdx === 22) {
      /* Trang 23: The Tower */
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'theTowerLabel_001.png', Math.round((W - 90) / 2 + offX), 34, 90, 42);
        Assets.drawSprite(ctx, 'theTowerDoor_001.png', Math.round((W - 96) / 2 + offX), 82, 96, 95);
      } else {
        _whiteText('The Tower', W / 2 + offX, 95, 15, 'center');
      }
    } else {
      /* Trang 24: Coming Soon! */
      try {
        ctx.fillStyle = 'rgba(0, 4, 32, 0.54)';
        _roundRect(54 + offX, 46, 212, 80, 6);
        ctx.fill();
      } catch (eCS) {}
      _whiteText('Coming Soon!', W / 2 + offX, 86, 15, 'center');
    }
  }

  function _drawLevelSelect() {
    var pageIdx = (window.MenuSelect && MenuSelect.getPage) ? MenuSelect.getPage() : 0;
    var totalPages = (window.MenuSelect && MenuSelect.getTotalPages) ? MenuSelect.getTotalPages() : 24;
    var slide = (window.MenuSelect && MenuSelect.getSlideState)
      ? MenuSelect.getSlideState() : { page: pageIdx, fromPage: pageIdx, dir: 0, t: 1 };
    var toast = (window.MenuSelect && MenuSelect.getToast) ? MenuSelect.getToast() : null;

    var easePos = 1;
    var easeCol = 1;
    if (slide.t < 1) {
      /* CCEaseBackOut: truot qua tam ~12px roi day nhe ve giua */
      var u = slide.t - 1;
      var ov = 1.12;
      easePos = 1 + (ov + 1) * u * u * u + ov * u * u;
      easeCol = Math.max(0, Math.min(1, easePos));
    }
    var cFrom = _getSelectPageColors(slide.fromPage);
    var cTo = _getSelectPageColors(pageIdx);
    var bgTop = (easeCol < 1) ? _lerpHexColor(cFrom.top, cTo.top, easeCol) : cTo.top;
    var bgBot = (easeCol < 1) ? _lerpHexColor(cFrom.bot, cTo.bot, easeCol) : cTo.bot;

    /* 1. Nen gradient tron doi mau dan theo LevelSelectLayer::scrollLayerMoved (bo gradient + ground tile khi Low Detail) */
    if (lowDetail) {
      ctx.fillStyle = bgTop;
      ctx.fillRect(0, 0, W, H);
    } else {
      try {
        var g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, bgTop);
        g.addColorStop(1, bgBot);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      } catch (e0) {
        ctx.fillStyle = bgTop;
        ctx.fillRect(0, 0, W, H);
      }
    }

    /* 2. Mat dat phia duoi (y = 203..240) + duong vien sang */
    var gndTop = 203;
    ctx.fillStyle = bgBot;
    ctx.fillRect(0, gndTop, W, H - gndTop);

    if (lowDetail) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
      ctx.fillRect(0, gndTop, W, H - gndTop);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, gndTop, W, 1.5);
    } else {
      if (window.Assets && Assets.drawSprite) {
        try {
          var TW = 68;
          ctx.globalAlpha = 0.45;
          for (var tx = 0; tx < W + TW; tx += TW) {
            Assets.drawSprite(ctx, 'groundSquare_01_001.png', tx, gndTop, TW, TW);
          }
          ctx.globalAlpha = 1.0;
        } catch (eGnd) {
          try { ctx.globalAlpha = 1.0; } catch (eA2) {}
        }
      }

      try {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fillRect(0, gndTop, W, H - gndTop);

        /* Vignette toi 2 goc dat */
        var vg = ctx.createLinearGradient(0, 0, W, 0);
        vg.addColorStop(0, 'rgba(0,0,15,0.65)');
        vg.addColorStop(0.22, 'rgba(0,0,15,0)');
        vg.addColorStop(0.78, 'rgba(0,0,15,0)');
        vg.addColorStop(1, 'rgba(0,0,15,0.65)');
        ctx.fillStyle = vg;
        ctx.fillRect(0, gndTop, W, H - gndTop);

        /* Duong ke sang ngang mat dat */
        var lg = ctx.createLinearGradient(0, 0, W, 0);
        lg.addColorStop(0, 'rgba(180,220,255,0.15)');
        lg.addColorStop(0.3, 'rgba(220,240,255,0.85)');
        lg.addColorStop(0.5, '#ffffff');
        lg.addColorStop(0.7, 'rgba(220,240,255,0.85)');
        lg.addColorStop(1, 'rgba(180,220,255,0.15)');
        ctx.fillStyle = lg;
        ctx.fillRect(0, gndTop, W, 1.5);
      } catch (eLine) {}
    }

    /* 3. Noi dung Trang truot muot (trang cu truot ra + trang moi di qua tam ~12px roi day ve giua) */
    if (slide.t < 1 && slide.dir !== 0) {
      _drawSelectPage(slide.fromPage, Math.round(-slide.dir * W * easePos));
      _drawSelectPage(pageIdx, Math.round(slide.dir * W * (1 - easePos)));
    } else {
      _drawSelectPage(pageIdx, 0);
    }

    var infoFocused = (window.MenuSelect && MenuSelect.isInfoFocused && MenuSelect.isInfoFocused());
    var infoOpen = (window.MenuSelect && MenuSelect.isInfoOpen && MenuSelect.isInfoOpen());

    /* 4. Top Bar chinh giua + Nut Back (trai) + Nut Info (phai) */
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'GJ_topBar_001.png', Math.round((W - 190) / 2), 0, 190, 23);
      Assets.drawSprite(ctx, 'GJ_arrow_01_001.png', 7, 5, 19, 23);
      if (infoFocused) {
        try {
          ctx.strokeStyle = 'rgba(255, 255, 140, 0.85)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(W - 12.5, 13.5, 9, 0, Math.PI * 2);
          ctx.stroke();
        } catch (eIf) {}
        Assets.drawSprite(ctx, 'GJ_infoIcon_001.png', W - 20.5, 5.5, 16, 16);
      } else {
        Assets.drawSprite(ctx, 'GJ_infoIcon_001.png', W - 19, 7, 13, 13);
      }

      /* 5. Mui ten chuyen trang Trai (flipX) & Phai */
      Assets.drawSprite(ctx, 'navArrowBtn_001.png', 8, 100, 17, 39, true);
      Assets.drawSprite(ctx, 'navArrowBtn_001.png', W - 25, 100, 17, 39, false);

      /* 6. Goc kim loai duoi Trai & Phai (flipX) */
      Assets.drawSprite(ctx, 'GJ_sideArt_001.png', 0, H - 48, 48, 48, false);
      Assets.drawSprite(ctx, 'GJ_sideArt_001.png', W - 48, H - 48, 48, 48, true);
    }

    /* 7. Chu Download the soundtrack (hoac Toast) & 24 cham tron phan trang */
    _whiteText(toast ? toast : 'Download the soundtrack', W / 2, 214, 8, 'center');

    var dotSpacing = 10;
    var totalDotsW = (totalPages - 1) * dotSpacing;
    var startDotX = Math.round((W - totalDotsW) / 2) - 2;
    if (lowDetail) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.40)';
      for (var dL = 0; dL < totalPages; dL++) {
        if (dL !== pageIdx) ctx.fillRect(startDotX + dL * dotSpacing + 1, 227, 3, 3);
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(startDotX + pageIdx * dotSpacing, 226, 5, 5);
    } else if (window.Assets && Assets.drawSprite) {
      for (var d = 0; d < totalPages; d++) {
        var dotSprite = (d === pageIdx) ? 'gj_navDotBtn_on_001.png' : 'gj_navDotBtn_off_001.png';
        Assets.drawSprite(ctx, dotSprite, startDotX + d * dotSpacing, 226, 5, 5);
      }
    }

    /* 8. Popup Level Stats khi nhan nut (i) */
    if (infoOpen && pageIdx < 22) {
      _drawLevelStatsPopup(pageIdx);
    }
  }

  function _drawColorStatLine(label, val, labelCol, y) {
    var sz = 8.5;
    var valStr = ' ' + val;
    var w1 = (window.Assets && Assets.measureBMText) ? Assets.measureBMText('chatFont.png', label, sz) : (label.length * 4.8);
    var w2 = (window.Assets && Assets.measureBMText) ? Assets.measureBMText('chatFont.png', valStr, sz) : (valStr.length * 4.8);
    var sx = (W - (w1 + w2)) / 2;
    _chatText(label, sx, y, sz, 'left', labelCol);
    _chatText(valStr, sx + w1, y, sz, 'left', '#ffffff');
  }

  function _drawLevelStatsPopup(pIdx) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.50)';
    ctx.fillRect(0, 0, W, H);

    var drawn = false;
    if (window.Assets && Assets.draw9Slice) {
      drawn = Assets.draw9Slice(ctx, 'square01_001-hd.png', 48, 38, 224, 162, 44, 15);
    }
    if (!drawn) {
      ctx.fillStyle = '#001829';
      ctx.fillRect(50, 40, 220, 158);
      ctx.strokeStyle = '#d0d8e0';
      ctx.lineWidth = 3;
      ctx.strokeRect(50, 40, 220, 158);
    }

    _goldTextAligned('Level Stats', W / 2, 58, 12.5, 'center');

    var meta = (window.LevelManager && LevelManager.getLevelMeta)
      ? LevelManager.getLevelMeta(pIdx) : null;
    var lvlName = (meta && meta.name) ? meta.name : 'Stereo Madness';
    var att = (window.LevelManager && LevelManager.getLevelAttempts)
      ? LevelManager.getLevelAttempts(pIdx) : 0;
    var jmp = (window.LevelManager && LevelManager.getLevelJumps)
      ? LevelManager.getLevelJumps(pIdx) : 0;
    var normPct = (window.LevelManager && LevelManager.getNormalPercent)
      ? LevelManager.getNormalPercent(pIdx) : 0;
    var pracPct = (window.LevelManager && LevelManager.getPracticePercent)
      ? LevelManager.getPracticePercent(pIdx) : 0;

    _chatText(lvlName, W / 2, 80, 9.0, 'center', '#ffff00');

    _drawColorStatLine('Total Attempts:', String(att), '#32ff32', 96);
    _drawColorStatLine('Total Jumps:', String(jmp), '#5ab4ff', 111);
    _drawColorStatLine('Normal:', normPct + '%', '#ee44ff', 126);
    _drawColorStatLine('Practice:', pracPct + '%', '#ff9933', 141);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    _drawGreenBtn('OK', W / 2 - 26, 161, 52, 22, true, 12);
  }

  /* ================================================================ */
  /*  PAUSE LAYER OVERLAY (sao chep 1:1 PauseLayer::customSetup GD)   */
  /* ================================================================ */

  function _drawPauseSlider(barX, barY, barW, barH, val, isSelected) {
    if (val < 0) val = 0;
    if (val > 1) val = 1;

    try {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.fillRect(barX + 2, barY + 1, barW - 4, barH - 2);
    } catch (e0) {}

    var innerW = Math.round((barW - 4) * val);
    if (innerW > 0 && window.Assets && Assets.drawSprite) {
      try {
        ctx.save();
        ctx.beginPath();
        ctx.rect(barX + 2, barY + 1, innerW, barH - 2);
        ctx.clip();
        for (var sx = barX + 2; sx < barX + 2 + innerW; sx += 24) {
          Assets.drawSprite(ctx, 'sliderBar-hd.png', sx, barY + 1, 24, barH - 2);
        }
        ctx.restore();
      } catch (e1) {
        try { ctx.restore(); } catch (e2) {}
      }
    }

    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'slidergroove-hd.png', barX, barY, barW, barH);
      var thumbSprite = isSelected ? 'sliderthumbsel-hd.png' : 'sliderthumb-hd.png';
      var thumbCX = barX + 4 + Math.round((barW - 8) * val);
      var thumbCY = barY + barH / 2;
      Assets.drawSprite(ctx, thumbSprite, Math.round(thumbCX - 7.5), Math.round(thumbCY - 7.5), 15, 15);
    }
  }

  function _drawPauseOverlay() {
    var lvlIdx = (window.LevelManager && LevelManager.getCurrentIndex) ? LevelManager.getCurrentIndex() : 0;
    var meta = (window.LevelManager && LevelManager.getLevelMeta) ? LevelManager.getLevelMeta(lvlIdx) : null;
    var isPrac = (window.LevelManager && LevelManager.isPracticeMode) ? LevelManager.isPracticeMode() : false;

    var curRow = (window.MenuPause && MenuPause.getRow) ? MenuPause.getRow() : 1;
    var curCol = (window.MenuPause && MenuPause.getCol) ? MenuPause.getCol() : 1;
    var toast  = (window.MenuPause && MenuPause.getToast) ? MenuPause.getToast() : null;

    /* 1. Khung bang den ban trong suot bo goc tron phu len man choi */
    try {
      ctx.fillStyle = 'rgba(0, 0, 8, 0.72)';
      _roundRect(7, 7, 306, 226, 16);
      ctx.fill();
    } catch (ePanel) {
      ctx.fillStyle = 'rgba(0, 0, 8, 0.72)';
      ctx.fillRect(7, 7, 306, 226);
    }

    /* 2. Ten Level chinh giua tren cung + Nut Settings goc phai tren */
    var lvlName = (meta && meta.name) ? meta.name : 'Stereo Madness';
    var titleSize = (lvlName.length > 16) ? 12.5 : 15;
    _whiteText(lvlName, W / 2, 24, titleSize, 'center');

    if (window.Assets && Assets.drawSprite) {
      var gearBonus = (curRow === 0) ? 2 : 0;
      Assets.drawSprite(
        ctx,
        'GJ_optionsBtn_001.png',
        288 - gearBonus / 2,
        15 - gearBonus / 2,
        18 + gearBonus,
        18 + gearBonus
      );
    }

    /* 3. Thanh tien trinh Normal Mode */
    var normPct = (window.LevelManager && LevelManager.getNormalPercent)
      ? LevelManager.getNormalPercent(lvlIdx) : 1;
    var barX = 54, barW = 212, barH = 15;

    _whiteText('Normal Mode', W / 2, 46, 8, 'center');
    var nBarY = 53;
    _drawPillBar(barX, nBarY, barW, barH, normPct, '#00ff00', 'rgba(0, 0, 0, 0.55)');
    _whiteText(normPct + '%', W / 2, nBarY + 8, 8.5, 'center');

    /* 4. Thanh tien trinh Practice Mode */
    var pracPct = (window.LevelManager && LevelManager.getPracticePercent)
      ? LevelManager.getPracticePercent(lvlIdx) : 0;

    _whiteText('Practice Mode', W / 2, 82, 8, 'center');
    var pBarY = 89;
    _drawPillBar(barX, pBarY, barW, barH, pracPct, '#00e5ff', 'rgba(0, 0, 0, 0.55)');
    _whiteText(pracPct + '%', W / 2, pBarY + 8, 8.5, 'center');

    /* 5. Chu viet tay Practice Mode + mui ten cong + 4 nut tron chinh giua */
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'GJ_practiceTxt_001.png', 19, 116, 42, 27);

      var btns = [
        { sprite: isPrac ? 'GJ_normalBtn_001.png' : 'GJ_practiceBtn_001.png', x: 65,  y: 122, w: 36, h: 36 },
        { sprite: 'GJ_playBtn2_001.png',                                       x: 113, y: 116, w: 47, h: 47 },
        { sprite: 'GJ_menuBtn_001.png',                                        x: 172, y: 122, w: 36, h: 36 },
        { sprite: 'GJ_replayBtn_001.png',                                      x: 220, y: 122, w: 36, h: 36 }
      ];

      for (var bi = 0; bi < btns.length; bi++) {
        var b = btns[bi];
        var isSelBtn = (curRow === 1 && curCol === bi);
        var bonus = isSelBtn ? 3 : 0;
        Assets.drawSprite(
          ctx,
          b.sprite,
          b.x - bonus / 2,
          b.y - bonus / 2,
          b.w + bonus,
          b.h + bonus
        );
      }
    }

    /* 6. Hai thanh truot Music va SFX o phia duoi */
    var musicVol = (window.AudioManager && AudioManager.getMusicVolume) ? AudioManager.getMusicVolume() : 1.0;
    var sfxVol   = (window.AudioManager && AudioManager.getSfxVolume) ? AudioManager.getSfxVolume() : 1.0;

    _whiteText('Music', 97, 184, 8.5, 'center');
    _drawPauseSlider(45, 197, 104, 7, musicVol, (curRow === 2 && curCol === 0));

    _whiteText('SFX', 223, 184, 8.5, 'center');
    _drawPauseSlider(171, 197, 104, 7, sfxVol, (curRow === 2 && curCol === 1));

    if (toast) {
      _whiteText(toast, W / 2, 222, 7.5, 'center');
    }

    if (window.MenuPause && MenuPause.isSettingsOpen && MenuPause.isSettingsOpen()) {
      _drawPauseSettingsPopup();
    }
  }

  function _drawPauseSettingsPopup() {
    var st = (window.MenuPause && MenuPause.getSettingsState) ? MenuPause.getSettingsState() : null;
    if (!st || !st.open) return;

    /* 1. Nen toi phia sau */
    ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
    ctx.fillRect(0, 0, W, H);

    /* 2. Khung xanh lam bo goc tron (GameOptionsLayer) */
    var px = 18, py = 14, pw = 284, ph = 212;
    try {
      var bg = ctx.createLinearGradient(0, py, 0, py + ph);
      bg.addColorStop(0, '#2d43a8');
      bg.addColorStop(1, '#1d2d78');
      ctx.fillStyle = bg;
      _roundRect(px, py, pw, ph, 10);
      ctx.fill();
    } catch (eB) {
      ctx.fillStyle = '#24368c';
      ctx.fillRect(px, py, pw, ph);
    }
    try {
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 3;
      _roundRect(px, py, pw, ph, 10);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      _roundRect(px + 1, py + 1, pw - 2, ph - 2, 9);
      ctx.stroke();
    } catch (eS) {}

    /* 3. Nut X dong goc trai tren */
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'GJ_closeBtn_001.png', 10, 6, 26, 26);
    }

    /* 4. 2 cot tuy chon (11 checkboxes) */
    var defs = st.defs || [];
    var opts = st.opts || {};
    for (var i = 0; i < defs.length; i++) {
      var d = defs[i];
      var ox = (d.col === 0) ? 28 : 166;
      var oy = 28 + d.row * 26;
      var isSel = (st.col === d.col && st.row === d.row);
      var checked = !!opts[d.key];

      /* Icon (i) cho Show Hitboxes & Hitbox On Death */
      if (d.info && window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_infoIcon_001.png', ox - 7, oy - 3, 9, 9);
      }

      /* O vuong checkbox */
      try {
        ctx.fillStyle = (d.key === 'practiceMusicSync' && !checked) ? '#606060' : '#969696';
        _roundRect(ox, oy, 16, 16, 3);
        ctx.fill();
        ctx.strokeStyle = isSel ? '#ffee44' : '#111111';
        ctx.lineWidth = isSel ? 2 : 1.5;
        _roundRect(ox, oy, 16, 16, 3);
        ctx.stroke();
      } catch (eC) {}

      /* Dau tich xanh la khi bat */
      if (checked) {
        try {
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 4.2;
          ctx.beginPath();
          ctx.moveTo(ox + 3, oy + 9);
          ctx.lineTo(ox + 7, oy + 13);
          ctx.lineTo(ox + 15, oy + 2);
          ctx.stroke();
          ctx.strokeStyle = '#6dff00';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(ox + 3, oy + 9);
          ctx.lineTo(ox + 7, oy + 13);
          ctx.lineTo(ox + 15, oy + 2);
          ctx.stroke();
          ctx.restore();
        } catch (eT) {}
      }

      /* Nhan chu trang vien den */
      _whiteText(d.label, ox + 22, oy + 8, 5.8, 'left');
    }

    /* 5. Hai nut duoi: Platformer UI & Practice UI */
    var btnY = 190, btnW = 102, btnH = 23;
    var uBtns = [
      { x: 46,  label: 'PLATFORMER UI', col: 0 },
      { x: 172, label: 'PRACTICE UI',   col: 1 }
    ];
    for (var bi = 0; bi < uBtns.length; bi++) {
      var ub = uBtns[bi];
      var uSel = (st.row === 6 && st.col === ub.col);
      var bOff = uSel ? 1 : 0;
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_button_01.png', ub.x - bOff, btnY - bOff, btnW + bOff * 2, btnH + bOff * 2);
      }
      _goldText(ub.label, ub.x + btnW / 2, btnY + btnH / 2, 7.2);
      if (uSel) {
        try {
          ctx.strokeStyle = '#ffee44';
          ctx.lineWidth = 1.5;
          _roundRect(ub.x - 1, btnY - 1, btnW + 2, btnH + 2, 6);
          ctx.stroke();
        } catch (eU) {}
      }
    }

    if (st.toast) {
      _whiteText(st.toast, W / 2, 220, 6.2, 'center');
    }
  }

  /* ================================================================ */
  /*  GARAGE LAYER (GJGarageLayer) & THE SHOP (GJShopLayer)           */
  /* ================================================================ */

  function _drawGarageIconPreview(x, y, sz, variant, col1, col2) {
    var v = variant || 0;
    try {
      ctx.save();
      ctx.translate(Math.round(x + sz / 2), Math.round(y + sz / 2));
      var hs = sz / 2;
      ctx.fillStyle = '#000000';
      ctx.fillRect(-hs, -hs, sz, sz);
      ctx.fillStyle = col1 || '#7dff00';
      ctx.fillRect(-hs + 1, -hs + 1, sz - 2, sz - 2);
      if (v === 0) {
        var in1 = Math.max(8, Math.round(sz * 0.56));
        ctx.fillStyle = '#000000';
        ctx.fillRect(-in1 / 2, -in1 / 2, in1, in1);
        ctx.fillStyle = '#606060';
        ctx.fillRect(-in1 / 2 + 1, -in1 / 2 + 1, in1 - 2, in1 - 2);
        var in2 = Math.max(4, in1 - 4);
        ctx.fillStyle = '#000000';
        ctx.fillRect(-in2 / 2, -in2 / 2, in2, in2);
        ctx.fillStyle = col2 || '#00ffff';
        ctx.fillRect(-in2 / 2 + 1, -in2 / 2 + 1, in2 - 2, in2 - 2);
      } else if (v === 1) {
        /* 2 mat + mieng ngang */
        ctx.fillStyle = '#000000';
        ctx.fillRect(-sz * 0.28, -sz * 0.24, sz * 0.20, sz * 0.20);
        ctx.fillRect(sz * 0.08, -sz * 0.24, sz * 0.20, sz * 0.20);
        ctx.fillRect(-sz * 0.28, sz * 0.08, sz * 0.56, sz * 0.16);
        ctx.fillStyle = col2 || '#00ffff';
        ctx.fillRect(-sz * 0.24, -sz * 0.20, sz * 0.12, sz * 0.12);
        ctx.fillRect(sz * 0.12, -sz * 0.20, sz * 0.12, sz * 0.12);
        ctx.fillRect(-sz * 0.24, sz * 0.11, sz * 0.48, sz * 0.10);
      } else if (v === 2) {
        /* Icon chu C / T */
        ctx.fillStyle = '#000000';
        ctx.fillRect(-sz * 0.30, -sz * 0.30, sz * 0.35, sz * 0.60);
        ctx.fillStyle = col2 || '#ffffff';
        ctx.fillRect(-sz * 0.24, -sz * 0.22, sz * 0.22, sz * 0.44);
        ctx.fillStyle = '#000000';
        ctx.fillRect(sz * 0.02, -sz * 0.08, sz * 0.28, sz * 0.16);
      } else {
        /* Creeper-like 2 mat + mieng vuong */
        ctx.fillStyle = '#000000';
        ctx.fillRect(-sz * 0.26, -sz * 0.24, sz * 0.18, sz * 0.18);
        ctx.fillRect(sz * 0.08, -sz * 0.24, sz * 0.18, sz * 0.18);
        ctx.fillRect(-sz * 0.24, sz * 0.06, sz * 0.48, sz * 0.16);
        ctx.fillStyle = col2 || '#00ffff';
        ctx.fillRect(-sz * 0.22, -sz * 0.20, sz * 0.10, sz * 0.10);
        ctx.fillRect(sz * 0.12, -sz * 0.20, sz * 0.10, sz * 0.10);
      }
      ctx.restore();
    } catch (e) {
      try { ctx.restore(); } catch (e2) {}
    }
  }

  var _modeSpriteCache = {};
  var _iconTmpCv = null, _iconTmpCtx = null;
  var _iconTintCv = null, _iconTintCtx = null;
  var _garageBuildBudget = -1; /* -1 = khong gioi han; >= 0 = gioi han so icon build moi/frame trong Garage */
  var _garagePending = false;

  function _getIconScratch(w, h) {
    var rw = Math.max(1, Math.round(w)), rh = Math.max(1, Math.round(h));
    if (!_iconTmpCv) {
      _iconTmpCv = document.createElement('canvas');
      _iconTmpCtx = _iconTmpCv.getContext('2d');
      _iconTintCv = document.createElement('canvas');
      _iconTintCtx = _iconTintCv.getContext('2d');
    }
    if (_iconTmpCv.width < rw || _iconTmpCv.height < rh) {
      var nw = Math.max(_iconTmpCv.width, rw, 128);
      var nh = Math.max(_iconTmpCv.height, rh, 128);
      _iconTmpCv.width = nw; _iconTmpCv.height = nh;
      _iconTintCv.width = nw; _iconTintCv.height = nh;
    }
    return { tCv: _iconTmpCv, tCtx: _iconTmpCtx, cCv: _iconTintCv, cCtx: _iconTintCtx };
  }

  function _getTintedIconCanvas(mainName, secName, extraName, col1, col2, glowName, glowCol, extraBehind) {
    if (!window.Assets || !Assets.getSpriteRect || !Assets.getSheetByName) return null;
    var r1 = Assets.getSpriteRect(mainName);
    if (!r1) return null;
    var img1 = Assets.getSheetByName(r1.sheet);
    if (!img1 && Assets.loadImageLazy && r1.sheet) {
      img1 = Assets.loadImageLazy(r1.sheet);
    }
    if (!img1 || !img1.complete || !img1.naturalWidth) { _garagePending = true; return null; }

    var key = mainName + '|' + (secName || '') + '|' + (extraName || '') + '|' + (col1 || '') + '|' + (col2 || '') + '|' + (glowCol || '') + '|' + (extraBehind ? 1 : 0);
    var oc = _modeSpriteCache[key];
    if (!oc) {
      if (_garageBuildBudget === 0) { _garagePending = true; return null; }
      if (_garageBuildBudget > 0) _garageBuildBudget--;
      try {
        var cw = lowDetail ? 32 : 48, ch = lowDetail ? 32 : 48;
        oc = document.createElement('canvas');
        oc.width = cw; oc.height = ch;
        var octx = oc.getContext('2d');

        var rg = (glowName && glowCol) ? Assets.getSpriteRect(glowName) : null;
        var r2 = secName ? Assets.getSpriteRect(secName) : null;
        var r3 = extraName ? Assets.getSpriteRect(extraName) : null;

        /* Tinh khung bao tong hop theo spriteOffset (ox, oy) de UFO dome / Spider eye / Ship wing / Jetpack khop 100% */
        var minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
        var bList = [r1, r2, r3];
        for (var bi = 0; bi < bList.length; bi++) {
          var br = bList[bi];
          if (!br) continue;
          var box = br.ox || 0;
          var boy = -(br.oy || 0);
          if (box - br.w / 2 < minX) minX = box - br.w / 2;
          if (box + br.w / 2 > maxX) maxX = box + br.w / 2;
          if (boy - br.h / 2 < minY) minY = boy - br.h / 2;
          if (boy + br.h / 2 > maxY) maxY = boy + br.h / 2;
        }
        var boxW = Math.max(1, maxX - minX);
        var boxH = Math.max(1, maxY - minY);
        var midX = (minX + maxX) / 2;
        var midY = (minY + maxY) / 2;
        var scale = Math.min((cw - 6) / boxW, (ch - 6) / boxH);

        function drawPart(r, img, tint) {
          if (!r || !img || !img.complete || !img.naturalWidth) return;
          var ss = img._sheetScale || 1;
          var sc = _getIconScratch(r.w, r.h);
          var tctx = sc.tCtx, cctx = sc.cCtx;
          if (!tctx) return;
          tctx.globalCompositeOperation = 'source-over';
          tctx.clearRect(0, 0, r.w, r.h);
          if (r.rot) {
            tctx.save();
            tctx.translate(r.w / 2, r.h / 2);
            tctx.rotate(-Math.PI / 2);
            tctx.drawImage(img, r.x * ss, r.y * ss, r.h * ss, r.w * ss, -r.h / 2, -r.w / 2, r.h, r.w);
            tctx.restore();
          } else {
            tctx.drawImage(img, r.x * ss, r.y * ss, r.w * ss, r.h * ss, 0, 0, r.w, r.h);
          }
          var srcCv = sc.tCv;
          if (tint && cctx) {
            cctx.globalCompositeOperation = 'source-over';
            cctx.clearRect(0, 0, r.w, r.h);
            cctx.drawImage(sc.tCv, 0, 0, r.w, r.h, 0, 0, r.w, r.h);
            cctx.globalCompositeOperation = 'multiply';
            cctx.fillStyle = tint;
            cctx.fillRect(0, 0, r.w, r.h);
            cctx.globalCompositeOperation = 'destination-in';
            cctx.drawImage(sc.tCv, 0, 0, r.w, r.h, 0, 0, r.w, r.h);
            cctx.globalCompositeOperation = 'source-over';
            srcCv = sc.cCv;
          }
          var dw = r.w * scale, dh = r.h * scale;
          var dx = cw / 2 + ((r.ox || 0) - midX) * scale - dw / 2;
          var dy = ch / 2 + (-(r.oy || 0) - midY) * scale - dh / 2;
          octx.drawImage(srcCv, 0, 0, r.w, r.h, dx, dy, dw, dh);
        }

        if (rg) drawPart(rg, Assets.getSheetByName(rg.sheet), glowCol);
        if (extraBehind && r3) drawPart(r3, Assets.getSheetByName(r3.sheet), null);
        if (r2) drawPart(r2, Assets.getSheetByName(r2.sheet), col2 || '#00ffff');
        drawPart(r1, img1, col1 || '#7dff00');
        if (!extraBehind && r3) drawPart(r3, Assets.getSheetByName(r3.sheet), null);
        _modeSpriteCache[key] = oc;
      } catch (e) {
        return null;
      }
    }
    return oc;
  }

  var _GD_ICON_PREFIXES = ['player', 'ship', 'player_ball', 'bird', 'dart', 'robot', 'spider', 'swing', 'jetpack'];
  var _realIconCache = {};
  var _realIconCacheKeys = [];

  function _buildRealIconPartCanvas(img, pe, col1, col2, glowCol, extraBehind) {
    if (!img || !img.complete || !img.naturalWidth || !pe || !pe.m) return null;
    var m = pe.m, s = pe.s || null, e = pe.e || null, g = (glowCol && pe.g) ? pe.g : null;
    var cw = lowDetail ? 32 : 48, ch = lowDetail ? 32 : 48;
    var oc = document.createElement('canvas');
    oc.width = cw; oc.height = ch;
    var octx = oc.getContext('2d');
    if (!octx) return null;

    var minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    var bList = [m, s, e];
    for (var bi = 0; bi < bList.length; bi++) {
      var br = bList[bi];
      if (!br) continue;
      var box = br[4] || 0;
      var boy = -(br[5] || 0);
      if (box - br[2] / 2 < minX) minX = box - br[2] / 2;
      if (box + br[2] / 2 > maxX) maxX = box + br[2] / 2;
      if (boy - br[3] / 2 < minY) minY = boy - br[3] / 2;
      if (boy + br[3] / 2 > maxY) maxY = boy + br[3] / 2;
    }
    var boxW = Math.max(1, maxX - minX);
    var boxH = Math.max(1, maxY - minY);
    var midX = (minX + maxX) / 2;
    var midY = (minY + maxY) / 2;
    var scale = Math.min((cw - 6) / boxW, (ch - 6) / boxH);

    function drawF(fr, tint) {
      if (!fr) return;
      var fx = fr[0], fy = fr[1], fw = fr[2], fh = fr[3], fox = fr[4] || 0, foy = fr[5] || 0, frot = fr[6];
      var tw = Math.max(1, Math.round(fw)), th = Math.max(1, Math.round(fh));
      var sc = _getIconScratch(tw, th);
      var tctx = sc.tCtx, cctx = sc.cCtx;
      if (!tctx) return;
      tctx.globalCompositeOperation = 'source-over';
      tctx.clearRect(0, 0, tw, th);
      if (frot) {
        tctx.save();
        tctx.translate(tw / 2, th / 2);
        tctx.rotate(-Math.PI / 2);
        tctx.drawImage(img, fx, fy, fh, fw, -th / 2, -tw / 2, th, tw);
        tctx.restore();
      } else {
        tctx.drawImage(img, fx, fy, fw, fh, 0, 0, tw, th);
      }
      var srcCv = sc.tCv;
      if (tint && cctx) {
        cctx.globalCompositeOperation = 'source-over';
        cctx.clearRect(0, 0, tw, th);
        cctx.drawImage(sc.tCv, 0, 0, tw, th, 0, 0, tw, th);
        cctx.globalCompositeOperation = 'multiply';
        cctx.fillStyle = tint;
        cctx.fillRect(0, 0, tw, th);
        cctx.globalCompositeOperation = 'destination-in';
        cctx.drawImage(sc.tCv, 0, 0, tw, th, 0, 0, tw, th);
        cctx.globalCompositeOperation = 'source-over';
        srcCv = sc.cCv;
      }
      var dw = fw * scale, dh = fh * scale;
      var dx = cw / 2 + (fox - midX) * scale - dw / 2;
      var dy = ch / 2 + (-foy - midY) * scale - dh / 2;
      octx.drawImage(srcCv, 0, 0, tw, th, dx, dy, dw, dh);
    }

    if (g) drawF(g, glowCol);
    if (extraBehind && e) drawF(e, null);
    if (s) drawF(s, col2 || '#00ffff');
    drawF(m, col1 || '#7dff00');
    if (!extraBehind && e) drawF(e, null);
    return oc;
  }

  /* Ve dung icon GD 2.2 that (du 1,207 icon Cube/Ship/Ball/UFO/Wave/Robot/Spider/Swing/Jetpack) */
  function _drawRealGDIcon(iconType, iconId, x, y, sz, col1, col2, glowCol) {
    if (!window.Assets || !Assets.getIconMeta || !Assets.getIconSheet) return false;
    var tIdx = parseInt(iconType, 10) || 0;
    if (tIdx < 0 || tIdx >= _GD_ICON_PREFIXES.length) tIdx = 0;
    var pref = _GD_ICON_PREFIXES[tIdx];
    var idNum = parseInt(iconId, 10);
    if (!(idNum >= 0)) idNum = 1;
    var pad = (idNum < 10) ? ('0' + idNum) : String(idNum);
    var key = pref + '_' + pad;
    var meta = Assets.getIconMeta(key);
    if (!meta && idNum !== 1) {
      key = pref + '_01';
      meta = Assets.getIconMeta(key);
    }
    if (!meta) return false;

    var img = Assets.getIconSheet(key);
    if (!img || !img.complete || !img.naturalWidth) { _garagePending = true; return false; }

    var cKey = key + '|' + (col1 || '') + '|' + (col2 || '') + '|' + (glowCol || '');
    var oc = _realIconCache[cKey];
    if (!oc) {
      if (_garageBuildBudget === 0) { _garagePending = true; return false; }
      if (_garageBuildBudget > 0) _garageBuildBudget--;
      try {
        if (tIdx === 5 && meta.p1) {
          /* Robot 4 bo phan */
          var rCv = document.createElement('canvas');
          rCv.width = 48; rCv.height = 48;
          var rctx = rCv.getContext('2d');
          var rH = _buildRealIconPartCanvas(img, meta.p1, col1, col2, glowCol, false);
          var rT = meta.p2 ? _buildRealIconPartCanvas(img, meta.p2, col1, col2, null, false) : null;
          var rC = meta.p3 ? _buildRealIconPartCanvas(img, meta.p3, col1, col2, null, false) : null;
          var rF = meta.p4 ? _buildRealIconPartCanvas(img, meta.p4, col1, col2, null, false) : null;
          if (rctx && rH) {
            rctx.save(); rctx.globalAlpha = 0.65;
            if (rC) rctx.drawImage(rC, 48 * 0.36, 48 * 0.56, 48 * 0.22, 48 * 0.28);
            if (rF) rctx.drawImage(rF, 48 * 0.42, 48 * 0.68, 48 * 0.36, 48 * 0.24);
            rctx.restore();
            rctx.drawImage(rH, 48 * 0.14, 48 * 0.04, 48 * 0.74, 48 * 0.62);
            if (rC) {
              rctx.save(); rctx.translate(48 * 0.32, 48 * 0.67); rctx.rotate(-0.42);
              rctx.drawImage(rC, -48 * 0.12, -48 * 0.15, 48 * 0.24, 48 * 0.30); rctx.restore();
            }
            if (rF) rctx.drawImage(rF, 48 * 0.24, 48 * 0.68, 48 * 0.42, 48 * 0.26);
            if (rT) {
              rctx.save(); rctx.translate(48 * 0.24, 48 * 0.56); rctx.rotate(0.45);
              rctx.drawImage(rT, -48 * 0.15, -48 * 0.17, 48 * 0.30, 48 * 0.34); rctx.restore();
            }
            oc = rCv;
          }
        } else if (tIdx === 6 && meta.p1) {
          /* Spider 4 chan */
          var sCv = document.createElement('canvas');
          sCv.width = 48; sCv.height = 48;
          var sctx = sCv.getContext('2d');
          var sH = _buildRealIconPartCanvas(img, meta.p1, col1, col2, glowCol, false);
          var sL1 = meta.p2 ? _buildRealIconPartCanvas(img, meta.p2, col1, col2, null, false) : null;
          var sL2 = meta.p3 ? _buildRealIconPartCanvas(img, meta.p3, col1, col2, null, false) : null;
          if (sctx && sH) {
            var bk = sL1 || sL2;
            if (bk) {
              sctx.save(); sctx.globalAlpha = 0.72;
              sctx.save(); sctx.translate(48 * 0.58, 48 * 0.68); sctx.rotate(-0.10);
              sctx.drawImage(bk, -48 * 0.17, -48 * 0.22, 48 * 0.34, 48 * 0.44); sctx.restore();
              sctx.save(); sctx.translate(48 * 0.80, 48 * 0.68); sctx.scale(-1, 1); sctx.rotate(0.24);
              sctx.drawImage(bk, -48 * 0.17, -48 * 0.22, 48 * 0.34, 48 * 0.44); sctx.restore();
              sctx.restore();
            }
            if (sL1) {
              sctx.save(); sctx.translate(48 * 0.20, 48 * 0.64); sctx.rotate(0.42);
              sctx.drawImage(sL1, -48 * 0.19, -48 * 0.24, 48 * 0.38, 48 * 0.48); sctx.restore();
            }
            sctx.drawImage(sH, 48 * 0.14, 48 * 0.06, 48 * 0.76, 48 * 0.62);
            if (sL2) {
              sctx.save(); sctx.translate(48 * 0.40, 48 * 0.67); sctx.rotate(0.08);
              sctx.drawImage(sL2, -48 * 0.19, -48 * 0.24, 48 * 0.38, 48 * 0.48); sctx.restore();
            }
            oc = sCv;
          }
        } else {
          oc = _buildRealIconPartCanvas(img, meta, col1, col2, glowCol, !!meta.b);
        }
        if (oc) {
          if (_realIconCacheKeys.length >= 64) {
            var oldCK = _realIconCacheKeys.shift();
            if (oldCK) delete _realIconCache[oldCK];
          }
          _realIconCache[cKey] = oc;
          _realIconCacheKeys.push(cKey);
        }
      } catch (eRI) {
        return false;
      }
    }
    if (!oc) return false;
    ctx.drawImage(oc, x, y, sz, sz);
    return true;
  }

  function _drawTintedSpriteIcon(mainName, secName, extraName, x, y, sz, col1, col2, glowName, glowCol, extraBehind) {
    var oc = _getTintedIconCanvas(mainName, secName, extraName, col1, col2, glowName, glowCol, extraBehind);
    if (!oc) return false;
    ctx.drawImage(oc, x, y, sz, sz);
    return true;
  }

  function _drawGarageTabIcon(tab, x, y, sz, variant, col1, col2, glowCol) {
    var v = variant || 0;
    if (!tab) {
      var pad = _resolveIconPad('player_', v, 27, '_001.png');
      if (_drawTintedSpriteIcon(
        'player_' + pad + '_001.png',
        'player_' + pad + '_2_001.png',
        'player_' + pad + '_extra_001.png',
        x, y, sz, col1, col2,
        glowCol ? ('player_' + pad + '_glow_001.png') : null,
        glowCol
      )) {
        return;
      }
      _drawGarageIconPreview(x, y, sz, v, col1, col2);
      return;
    }
    if (tab === 1) {
      var sp1 = _resolveIconPad('ship_', v, 7, '_001.png');
      if (_drawTintedSpriteIcon('ship_' + sp1 + '_001.png', 'ship_' + sp1 + '_2_001.png', 'ship_' + sp1 + '_extra_001.png', x, y, sz, col1, col2, glowCol ? ('ship_' + sp1 + '_glow_001.png') : null, glowCol)) return;
    }
    if (tab === 2) {
      var sp2 = _resolveIconPad('player_ball_', v, 5, '_001.png');
      if (_drawTintedSpriteIcon('player_ball_' + sp2 + '_001.png', 'player_ball_' + sp2 + '_2_001.png', 'player_ball_' + sp2 + '_extra_001.png', x, y, sz, col1, col2, glowCol ? ('player_ball_' + sp2 + '_glow_001.png') : null, glowCol)) return;
    }
    if (tab === 3) {
      /* UFO: vom kinh (_3_001.png) nam phia sau than dia bay */
      var sp3 = _resolveIconPad('bird_', v, 7, '_001.png');
      if (_drawTintedSpriteIcon('bird_' + sp3 + '_001.png', 'bird_' + sp3 + '_2_001.png', 'bird_' + sp3 + '_3_001.png', x, y, sz, col1, col2, glowCol ? ('bird_' + sp3 + '_glow_001.png') : null, glowCol, true)) return;
    }
    if (tab === 4) {
      var sp4 = _resolveIconPad('dart_', v, 5, '_001.png');
      if (_drawTintedSpriteIcon('dart_' + sp4 + '_001.png', 'dart_' + sp4 + '_2_001.png', 'dart_' + sp4 + '_extra_001.png', x, y, sz, col1, col2, glowCol ? ('dart_' + sp4 + '_glow_001.png') : null, glowCol)) return;
    }
    if (tab === 5) {
      /* Robot day du: 2 chan (chan sau toi hon) gan khit vao than/dau khong tach roi */
      var sp5 = _resolveIconPad('robot_', v, 5, '_01_001.png');
      var rHead  = _getTintedIconCanvas('robot_' + sp5 + '_01_001.png', 'robot_' + sp5 + '_01_2_001.png', null, col1, col2, glowCol ? ('robot_' + sp5 + '_01_glow_001.png') : null, glowCol);
      var rThigh = _getTintedIconCanvas('robot_' + sp5 + '_02_001.png', 'robot_' + sp5 + '_02_2_001.png', null, col1, col2, null, null);
      var rCalf  = _getTintedIconCanvas('robot_' + sp5 + '_03_001.png', 'robot_' + sp5 + '_03_2_001.png', null, col1, col2, null, null);
      var rFoot  = _getTintedIconCanvas('robot_' + sp5 + '_04_001.png', 'robot_' + sp5 + '_04_2_001.png', null, col1, col2, null, null);
      if (rHead) {
        ctx.save();
        /* Chan sau (toi hon, nam sau than) */
        ctx.save();
        ctx.globalAlpha = 0.65;
        if (rCalf)  ctx.drawImage(rCalf,  x + sz * 0.36, y + sz * 0.56, sz * 0.22, sz * 0.28);
        if (rFoot)  ctx.drawImage(rFoot,  x + sz * 0.42, y + sz * 0.68, sz * 0.36, sz * 0.24);
        ctx.restore();
        /* Dau robot */
        ctx.drawImage(rHead, x + sz * 0.14, y + sz * 0.04, sz * 0.74, sz * 0.62);
        /* Chan truoc: gan khit tu duoi dau xuong ban chan */
        if (rCalf) {
          ctx.save();
          ctx.translate(x + sz * 0.32, y + sz * 0.67);
          ctx.rotate(-0.42);
          ctx.drawImage(rCalf, -sz * 0.12, -sz * 0.15, sz * 0.24, sz * 0.30);
          ctx.restore();
        }
        if (rFoot)  ctx.drawImage(rFoot,  x + sz * 0.24, y + sz * 0.68, sz * 0.42, sz * 0.26);
        if (rThigh) {
          ctx.save();
          ctx.translate(x + sz * 0.24, y + sz * 0.56);
          ctx.rotate(0.45);
          ctx.drawImage(rThigh, -sz * 0.15, -sz * 0.17, sz * 0.30, sz * 0.34);
          ctx.restore();
        }
        ctx.restore();
        return;
      }
    }
    if (tab === 6) {
      /* Spider 4 chan dung chuan GD: 2 chan sau toi mau + than + 2 chan truoc gan khit vao than */
      var sp6 = _resolveIconPad('spider_', v, 3, '_01_001.png');
      var sHead = _getTintedIconCanvas('spider_' + sp6 + '_01_001.png', 'spider_' + sp6 + '_01_2_001.png', 'spider_' + sp6 + '_01_extra_001.png', col1, col2, glowCol ? ('spider_' + sp6 + '_01_glow_001.png') : null, glowCol);
      var sLeg1 = _getTintedIconCanvas('spider_' + sp6 + '_02_001.png', 'spider_' + sp6 + '_02_2_001.png', null, col1, col2, null, null);
      var sLeg2 = _getTintedIconCanvas('spider_' + sp6 + '_03_001.png', 'spider_' + sp6 + '_03_2_001.png', null, col1, col2, null, null);
      var sLeg1Dark = _getTintedIconCanvas('spider_' + sp6 + '_02_001.png', 'spider_' + sp6 + '_02_2_001.png', null, '#3c6e18', col2, null, null);
      if (sHead) {
        ctx.save();
        /* 1. Hai chan sau (toi mau, nam sau than, gan sat duoi bung) */
        var bkLeg = sLeg1Dark || sLeg1 || sLeg2;
        if (bkLeg) {
          /* Chan giua phai */
          ctx.save();
          ctx.translate(x + sz * 0.58, y + sz * 0.68);
          ctx.rotate(-0.10);
          ctx.drawImage(bkLeg, -sz * 0.17, -sz * 0.22, sz * 0.34, sz * 0.44);
          ctx.restore();
          /* Chan ngoai cung ben phai (lat ngang, cong ra truoc) */
          ctx.save();
          ctx.translate(x + sz * 0.80, y + sz * 0.68);
          ctx.scale(-1, 1);
          ctx.rotate(0.24);
          ctx.drawImage(bkLeg, -sz * 0.17, -sz * 0.22, sz * 0.34, sz * 0.44);
          ctx.restore();
        }
        /* 2. Chan sau ben trai (cong ve phia sau-trai, gan sat mep duoi trai than) */
        if (sLeg1) {
          ctx.save();
          ctx.translate(x + sz * 0.20, y + sz * 0.64);
          ctx.rotate(0.42);
          ctx.drawImage(sLeg1, -sz * 0.19, -sz * 0.24, sz * 0.38, sz * 0.48);
          ctx.restore();
        }
        /* 3. Than + mat Spider */
        ctx.drawImage(sHead, x + sz * 0.14, y + sz * 0.06, sz * 0.76, sz * 0.62);
        /* 4. Chan truoc ben trai (nam de len mep duoi-trai cua than) */
        if (sLeg2) {
          ctx.save();
          ctx.translate(x + sz * 0.40, y + sz * 0.67);
          ctx.rotate(0.08);
          ctx.drawImage(sLeg2, -sz * 0.19, -sz * 0.24, sz * 0.38, sz * 0.48);
          ctx.restore();
        }
        ctx.restore();
        return;
      }
    }
    if (tab === 7) {
      var sp7 = _resolveIconPad('swing_', v, 1, '_001.png');
      if (_drawTintedSpriteIcon('swing_' + sp7 + '_001.png', 'swing_' + sp7 + '_2_001.png', 'swing_' + sp7 + '_extra_001.png', x, y, sz, col1, col2, glowCol ? ('swing_' + sp7 + '_glow_001.png') : null, glowCol)) return;
    }
    if (tab === 8 && _drawTintedSpriteIcon('jetpack_01_001.png', 'jetpack_01_2_001.png', null, x, y, sz, col1, col2)) return;
    if (tab === 9 && window.Assets && Assets.drawSprite && Assets.drawSprite(ctx, 'shipfireIcon_01_001.png', x, y, sz, sz)) return;
    if (tab === 10 && window.Assets && Assets.drawSprite && Assets.drawSprite(ctx, 'explosionIcon_01_001.png', x, y, sz, sz)) return;
    var c1 = col1 || '#7dff00';
    var c2 = col2 || '#00ffff';
    var cx = x + sz / 2;
    var cy = y + sz / 2;
    var r = sz * 0.42;
    try {
      ctx.save();
      if (tab === 1) {
        /* Ship */
        var sc = _getShipCanvas();
        if (sc) {
          var sw = sz * 1.15;
          var sh = sw * (sc.height / sc.width);
          ctx.drawImage(sc, cx - sw / 2, cy - sh / 2, sw, sh);
          ctx.restore();
          return;
        }
        ctx.translate(cx, cy);
        ctx.fillStyle = c1;
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-r, -r * 0.2);
        ctx.lineTo(r, 0);
        ctx.lineTo(r * 0.6, r * 0.55);
        ctx.lineTo(-r * 0.85, r * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (tab === 2) {
        /* Ball */
        ctx.translate(cx, cy);
        ctx.fillStyle = c1;
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (var i = 0; i < 16; i++) {
          var ang = (i / 16) * Math.PI * 2;
          var rr = (i % 2 === 0) ? r * 1.05 : r * 0.78;
          if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
          else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = c2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (tab === 3) {
        /* UFO */
        ctx.translate(cx, cy);
        ctx.fillStyle = 'rgba(200,245,255,0.65)';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.58, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = c1;
        ctx.beginPath();
        ctx.ellipse(0, r * 0.25, r, r * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = c2;
        ctx.fillRect(-r * 0.45, r * 0.14, r * 0.9, r * 0.2);
      } else if (tab === 4) {
        /* Wave */
        ctx.translate(cx, cy);
        ctx.fillStyle = c1;
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(r, 0);
        ctx.lineTo(-r * 0.75, -r * 0.72);
        ctx.lineTo(-r * 0.35, 0);
        ctx.lineTo(-r * 0.75, r * 0.72);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = c2;
        ctx.beginPath();
        ctx.moveTo(r * 0.45, 0);
        ctx.lineTo(-r * 0.35, -r * 0.28);
        ctx.lineTo(-r * 0.35, r * 0.28);
        ctx.closePath();
        ctx.fill();
      } else if (tab === 5) {
        /* Robot */
        ctx.translate(cx, cy);
        ctx.fillStyle = c1;
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.2;
        ctx.fillRect(-r * 0.6, -r * 0.75, r * 1.2, r * 0.95);
        ctx.strokeRect(-r * 0.6, -r * 0.75, r * 1.2, r * 0.95);
        ctx.fillStyle = c2;
        ctx.fillRect(-r * 0.35, -r * 0.45, r * 0.7, r * 0.26);
        ctx.fillStyle = '#000000';
        ctx.fillRect(-r * 0.45, r * 0.2, r * 0.25, r * 0.58);
        ctx.fillRect(r * 0.2, r * 0.2, r * 0.25, r * 0.58);
      } else if (tab === 6) {
        /* Spider */
        ctx.translate(cx, cy);
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-r * 0.4, r * 0.1); ctx.lineTo(-r * 0.95, r * 0.75);
        ctx.moveTo(r * 0.4, r * 0.1); ctx.lineTo(r * 0.95, r * 0.75);
        ctx.moveTo(-r * 0.2, r * 0.2); ctx.lineTo(-r * 0.55, r * 0.85);
        ctx.moveTo(r * 0.2, r * 0.2); ctx.lineTo(r * 0.55, r * 0.85);
        ctx.stroke();
        ctx.fillStyle = c1;
        ctx.fillRect(-r * 0.6, -r * 0.55, r * 1.2, r * 0.85);
        ctx.strokeRect(-r * 0.6, -r * 0.55, r * 1.2, r * 0.85);
        ctx.fillStyle = c2;
        ctx.fillRect(-r * 0.28, -r * 0.28, r * 0.56, r * 0.32);
      } else if (tab === 7) {
        /* Swing */
        ctx.translate(cx, cy);
        ctx.fillStyle = c1;
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = c2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (tab === 8) {
        /* Jetpack */
        ctx.translate(cx, cy);
        ctx.fillStyle = c1;
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.2;
        ctx.fillRect(-r * 0.65, -r * 0.75, r * 0.55, r * 1.3);
        ctx.strokeRect(-r * 0.65, -r * 0.75, r * 0.55, r * 1.3);
        ctx.fillRect(r * 0.1, -r * 0.75, r * 0.55, r * 1.3);
        ctx.strokeRect(r * 0.1, -r * 0.75, r * 0.55, r * 1.3);
        ctx.fillStyle = c2;
        ctx.fillRect(-r * 0.52, r * 0.55, r * 0.3, r * 0.32);
        ctx.fillRect(r * 0.23, r * 0.55, r * 0.3, r * 0.32);
      } else if (tab === 9) {
        /* Trail */
        ctx.translate(cx, cy);
        ctx.strokeStyle = c2;
        ctx.lineWidth = Math.max(2.5, sz * 0.22);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-r * 0.8, r * 0.7);
        ctx.quadraticCurveTo(0, -r * 0.1, r * 0.8, -r * 0.7);
        ctx.stroke();
        ctx.strokeStyle = c1;
        ctx.lineWidth = Math.max(1.2, sz * 0.1);
        ctx.stroke();
      } else {
        /* Death Effect */
        ctx.translate(cx, cy);
        ctx.fillStyle = c2;
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        for (var j = 0; j < 12; j++) {
          var a2 = (j / 12) * Math.PI * 2;
          var r2 = (j % 2 === 0) ? r * 0.95 : r * 0.42;
          if (j === 0) ctx.moveTo(Math.cos(a2) * r2, Math.sin(a2) * r2);
          else ctx.lineTo(Math.cos(a2) * r2, Math.sin(a2) * r2);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    } catch (e) {
      try { ctx.restore(); } catch (e2) {}
    }
  }

  function _drawGarage() {
    var st = (window.MenuGarage && MenuGarage.getState) ? MenuGarage.getState() : {
      tabIdx: 0, pageIdx: 0, totalPages: 14, selCube: 0,
      colors: ['#7dff00', '#00ffff'], focusArea: 'grid', gridRow: 0, gridCol: 0, toast: null
    };
    var cols = st.colors || ['#7dff00', '#00ffff'];

    /* 1. Nen xam GJGarageLayer + gradient nhe (mau phang sieu nhe khi Low Detail) */
    if (lowDetail) {
      ctx.fillStyle = '#646464';
      ctx.fillRect(0, 0, W, H);
    } else {
      try {
        var g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#787878');
        g.addColorStop(0.5, '#646464');
        g.addColorStop(1, '#525252');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      } catch (e0) {
        ctx.fillStyle = '#686868';
        ctx.fillRect(0, 0, W, H);
      }
    }

    /* 2. 4 goc kim loai (duoi + tren lat nguoc) & Nut Back hong */
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'GJ_sideArt_001.png', 0, H - 38, 38, 38, false);
      Assets.drawSprite(ctx, 'GJ_sideArt_001.png', W - 38, H - 38, 38, 38, true);
      _drawSpriteFlipY('GJ_sideArt_001.png', 0, 0, 38, 38, false, true);
      _drawSpriteFlipY('GJ_sideArt_001.png', W - 38, 0, 38, 38, true, true);
      Assets.drawSprite(ctx, 'GJ_arrow_03_001.png', 6, 4, 20, 24);
    }

    /* 3. Bien THE SHOP treo day thung ben trai (shopRope_001.png) + 2 nut Shards & Paint */
    if (window.Assets && Assets.drawSprite) {
      var shB = (st.focusArea === 'shop') ? 3 : 0;
      Assets.drawSprite(ctx, 'shopRope_001.png', 52 - shB / 2, -4, 42 + shB, 66 + shB);
      var srB = (st.focusArea === 'shards') ? 2 : 0;
      Assets.drawSprite(ctx, 'GJ_shardsBtn_001.png', 9 - srB / 2, 48 - srB / 2, 22 + srB, 22 + srB);
      var paB = (st.focusArea === 'paint') ? 2 : 0;
      Assets.drawSprite(ctx, 'GJ_paintBtn_001.png', 8 - paB / 2, 78 - paB / 2, 24 + paB, 22 + paB);
    }

    /* 4. Tieu de ten Player + What's your name? (hoac ten vang + o khoa khi da Sign In) + Nhan vat xem truoc + Duong ke sang */
    var accInfoG = (window.MenuHome && MenuHome.getAccountInfo) ? MenuHome.getAccountInfo() : null;
    var hasAccName = !!(accInfoG && accInfoG.loggedIn);
    var pNameStr = (hasAccName && accInfoG.userName) ? accInfoG.userName : (st.playerName || 'Player');
    if (hasAccName) {
      /* Da dang nhap tai khoan: ten chu vang (goldFont.fnt) + o khoa ben phai, khoa sua ten giong GJGarageLayer::init */
      _goldTextAligned(pNameStr, W / 2, 24, 14.5, 'center');
      var accNameW = (window.Assets && Assets.measureBMText) ? Assets.measureBMText('goldFont.png', pNameStr, 14.5) : (pNameStr.length * 8.5);
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_lockGray_001.png', W / 2 + accNameW * 0.5 + 4, 12, 10, 12);
      }
    } else {
      if (st.focusArea === 'name') {
        ctx.strokeStyle = '#00ffff';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(116, 12, 88, 24);
      }
      _whiteText(pNameStr, W / 2, 25, 15, 'center');
      if (pNameStr === 'Player' && window.Assets && Assets.drawSprite) {
        var nmB = (st.focusArea === 'name') ? 2 : 0;
        Assets.drawSprite(ctx, 'GJ_nameTxt_001.png', 194 - nmB / 2, 7 - nmB / 2, 50 + nmB, 22 + nmB);
      }
    }

    var selForTab = (st.selByTab && st.selByTab[st.tabIdx] !== undefined) ? st.selByTab[st.tabIdx] : st.selCube;
    var glowCol = st.glowOn ? st.glow : null;
    _drawGarageTabIcon(st.tabIdx, W / 2 - 14, 48, 28, selForTab, cols[0], cols[1], glowCol);

    if (lowDetail) {
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillRect(48, 81, W - 96, 1);
    } else {
      try {
        var lg = ctx.createLinearGradient(32, 0, W - 32, 0);
        lg.addColorStop(0, 'rgba(255,255,255,0)');
        lg.addColorStop(0.25, '#ffffff');
        lg.addColorStop(0.75, '#ffffff');
        lg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = lg;
        ctx.fillRect(32, 81, W - 64, 1);
      } catch (eL) {}
    }

    /* 5. Bang 7 chi so o goc tren phai (doc truc tiep tu Storage) */
    var progG = (window.Storage && Storage.getProgress) ? (Storage.getProgress() || {}) : {};
    var orbs = (window.LevelManager && LevelManager.getTotalOrbs) ? LevelManager.getTotalOrbs() : (progG.orbs || 0);
    var starsG = progG.totalStars || 0;
    var coinsG = progG.totalCoins || 0;
    var diasG = progG.diamonds || 0;
    var statList = [
      { v: String(starsG), spr: 'GJ_starsIcon_001.png' },
      { v: '0', spr: 'GJ_moonsIcon_001.png' },
      { v: String(coinsG), spr: 'GJ_coinsIcon_001.png' },
      { v: '0', spr: 'GJ_coinsIcon2_001.png' },
      { v: String(orbs), spr: 'currencyOrbIcon_001.png' },
      { v: String(diasG), spr: 'GJ_diamondsIcon_001.png' },
      { v: String(diasG), spr: 'GJ_diamondsIcon_001.png' }
    ];
    for (var si = 0; si < statList.length; si++) {
      var sy = 7 + si * 10;
      _whiteText(statList[si].v, W - 16, sy, 6.2, 'right');
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, statList[si].spr, W - 13, sy - 4, 8, 8);
      }
    }

    /* 6. Hang 11 nut tron chon loai Icon */
    var tabSprites = [
      ['gj_iconBtn_on_001.png', 'gj_iconBtn_off_001.png'],
      ['gj_shipBtn_on_001.png', 'gj_shipBtn_off_001.png'],
      ['gj_ballBtn_on_001.png', 'gj_ballBtn_off_001.png'],
      ['gj_birdBtn_on_001.png', 'gj_birdBtn_off_001.png'],
      ['gj_dartBtn_on_001.png', 'gj_dartBtn_off_001.png'],
      ['gj_robotBtn_on_001.png', 'gj_robotBtn_off_001.png'],
      ['gj_spiderBtn_on_001.png', 'gj_spiderBtn_off_001.png'],
      ['gj_swingBtn_on_001.png', 'gj_swingBtn_off_001.png'],
      ['gj_jetpackBtn_on_001.png', 'gj_jetpackBtn_off_001.png'],
      ['gj_streakBtn_on_001.png', 'gj_streakBtn_off_001.png'],
      ['gj_explosionBtn_on_001.png', 'gj_explosionBtn_off_001.png']
    ];
    if (window.Assets && Assets.drawSprite) {
      for (var ti = 0; ti < tabSprites.length; ti++) {
        var tx = 45 + ti * 21;
        var isOn = (st.tabIdx === ti);
        var tSpr = isOn ? tabSprites[ti][0] : tabSprites[ti][1];
        Assets.drawSprite(ctx, tSpr, tx, 86, 19, 19);
        if (st.focusArea === 'tabs' && isOn) {
          ctx.strokeStyle = '#00ffff';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(tx - 1, 85, 21, 21);
        }
      }
    }

    /* 7. Chu Tap [lock] for more info! (dung dung anh goc GJ_unlockTxt_001.png tu GJ_GameSheet03-hd) hoac thong bao toast */
    if (st.toast) {
      _whiteText(st.toast, W / 2, 121, 7.5, 'center');
    } else if (!(window.Assets && Assets.drawSprite && Assets.drawSprite(ctx, 'GJ_unlockTxt_001.png', W / 2 - 53, 112, 106, 18))) {
      var preStr = 'Tap ';
      var postStr = ' for more info!';
      var lockW = 9, lockH = 11, szInfo = 7.0;
      var wPre = (window.Assets && Assets.measureBMText) ? Assets.measureBMText('chatFont.png', preStr, szInfo) : 0;
      var wPost = (window.Assets && Assets.measureBMText) ? Assets.measureBMText('chatFont.png', postStr, szInfo) : 0;
      if (!wPre || !wPost) {
        try {
          ctx.font = 'bold ' + szInfo + 'px Arial, sans-serif';
          wPre = ctx.measureText(preStr).width;
          wPost = ctx.measureText(postStr).width;
        } catch (eM) {
          wPre = 14;
          wPost = 46;
        }
      }
      var x0Info = (W - (wPre + lockW + wPost)) * 0.5;
      _chatText(preStr, x0Info, 121, szInfo, 'left', '#ffffff');
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_lockGray_001.png', x0Info + wPre, 115, lockW, lockH);
      }
      _chatText(postStr, x0Info + wPre + lockW, 121, szInfo, 'left', '#ffffff');
    }

    /* 8. Khung xam bo goc chua luoi 12x3 Icon (dung 9-slice square02_001-hd.png goc GD; bo 9-slice khi Low Detail) */
    var gGridDrawn = false;
    if (!lowDetail && window.Assets && Assets.draw9Slice) {
      ctx.save();
      ctx.globalAlpha = 0.42;
      gGridDrawn = Assets.draw9Slice(ctx, 'square02_001-hd.png', 41, 134, 238, 72, 28, 8);
      ctx.restore();
    }
    if (!gGridDrawn) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      if (lowDetail) ctx.fillRect(41, 134, 238, 72);
      else { _roundRect(41, 134, 238, 72, 6); ctx.fill(); }
    }

    var selGridIdx = (st.selByTab && st.selByTab[st.tabIdx] !== undefined) ? st.selByTab[st.tabIdx] : st.selCube;
    /* Gioi han so icon canvas duoc build moi moi frame (3 o Low Detail/Low Quality, 6 o Medium/High) de vao Garage muot ngay lap tuc */
    _garagePending = false;
    _garageBuildBudget = noGlowFade ? 3 : 6;
    /* Batch o nen toi cho cac icon bi khoa trong Low Detail (1 lan set fillStyle thay vi 32 lan) */
    if (lowDetail) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      for (var rl0 = 0; rl0 < 3; rl0++) {
        for (var cl0 = 0; cl0 < 12; cl0++) {
          var idxL0 = st.pageIdx * 36 + rl0 * 12 + cl0;
          var unlL0 = (window.MenuGarage && MenuGarage.isIconUnlocked)
            ? MenuGarage.isIconUnlocked(st.tabIdx, idxL0)
            : ((st.pageIdx === 0) && ((st.tabIdx === 0 && idxL0 < 4) || (st.tabIdx > 0 && idxL0 === 0)));
          if (!unlL0) ctx.fillRect(46 + cl0 * 19.3, 139 + rl0 * 22.5, 16, 16);
        }
      }
    }
    for (var r = 0; r < 3; r++) {
      for (var c = 0; c < 12; c++) {
        var gx = 45 + c * 19.3;
        var gy = 138 + r * 22.5;
        var idx = st.pageIdx * 36 + r * 12 + c;
        var isUnlocked = (window.MenuGarage && MenuGarage.isIconUnlocked)
          ? MenuGarage.isIconUnlocked(st.tabIdx, idx)
          : ((st.pageIdx === 0) && ((st.tabIdx === 0 && idx < 4) || (st.tabIdx > 0 && idx === 0)));
        if (isUnlocked) {
          _drawGarageTabIcon(st.tabIdx, gx + 1, gy + 1, 16, idx, '#b4b4b4', '#ffffff', null);
          if (idx === selGridIdx) {
            if (window.Assets && Assets.drawSprite) {
              Assets.drawSprite(ctx, 'GJ_select_001.png', gx - 1, gy - 1, 20, 20);
            } else {
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 1.2;
              ctx.strokeRect(gx - 0.5, gy - 0.5, 19, 19);
            }
          }
        } else {
          if (!lowDetail) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
            ctx.fillRect(gx + 1, gy + 1, 16, 16);
          }
          if (!noGlowFade) {
            ctx.save();
            ctx.globalAlpha = 0.26;
            _drawGarageTabIcon(st.tabIdx, gx + 1, gy + 1, 16, idx, '#202020', '#484848', null);
            ctx.restore();
          }
          if (lowDetail) {
            /* O khoa vector cuc nhe (2 fillRect + 1 strokeRect -> bo 32 drawImage/frame!) */
            ctx.fillStyle = '#9aa2ad';
            ctx.fillRect(gx + 5, gy + 8, 8, 6);
            ctx.strokeStyle = '#9aa2ad';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(gx + 6.5, gy + 4.5, 5, 3.5);
          } else if (window.Assets && Assets.drawSprite) {
            Assets.drawSprite(ctx, 'GJ_lockGray_001.png', gx + 4, gy + 3, 10, 12);
          }
        }
        if (!st.subPopup && st.focusArea === 'grid' && st.gridRow === r && st.gridCol === c) {
          ctx.strokeStyle = '#00ffff';
          ctx.lineWidth = 1.4;
          ctx.strokeRect(gx - 1, gy - 1, 20, 20);
        }
      }
    }
    _garageBuildBudget = -1;

    /* 9. Hai mui ten xanh chuyen trang & cham tron phan trang o day */
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'GJ_arrow_01_001.png', 15, 160, 15, 19, false);
      Assets.drawSprite(ctx, 'GJ_arrow_01_001.png', W - 30, 160, 15, 19, true);
    }
    var dotSp = 12;
    var totDW = (st.totalPages - 1) * dotSp;
    var sDotX = Math.round((W - totDW) / 2) - 3;
    if (lowDetail) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.40)';
      for (var dG = 0; dG < st.totalPages; dG++) {
        if (dG !== st.pageIdx) ctx.fillRect(sDotX + dG * dotSp + 1, 218, 4, 4);
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sDotX + st.pageIdx * dotSp, 217, 6, 6);
    } else if (window.Assets && Assets.drawSprite) {
      for (var d = 0; d < st.totalPages; d++) {
        var dSpr = (d === st.pageIdx) ? 'gj_navDotBtn_on_001.png' : 'gj_navDotBtn_off_001.png';
        Assets.drawSprite(ctx, dSpr, sDotX + d * dotSp, 217, 7, 7);
      }
    }

    /* 10. Popup Bang Mau (CharacterColorPage) */
    if (st.subPopup === 'color') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(0, 0, W, H);

      /* Khung xam goc GJ_square04-hd.png (9-slice) */
      if (!window.Assets || !Assets.draw9Slice || !Assets.draw9Slice(ctx, 'GJ_square04-hd.png', 14, 10, 292, 220, 28, 10)) {
        ctx.fillStyle = '#4f4f4f';
        ctx.fillRect(14, 10, 292, 220);
      }

      /* Nut X xanh goc tren trai */
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_closeBtn_001.png', 8, 4, 24, 24);
      }

      /* 3 nut COL1 / COL2 / GLOW dung 9-slice GJ_button_01-hd.png / GJ_button_04-hd.png */
      var cTabs = ['COL1', 'COL2', 'GLOW'];
      for (var ct = 0; ct < 3; ct++) {
        var bx = 204 + ct * 33;
        var by = 15;
        var isAct = (st.colorTab === ct);
        var bSpr = isAct ? 'GJ_button_01-hd.png' : 'GJ_button_04-hd.png';
        if (!window.Assets || !Assets.draw9Slice || !Assets.draw9Slice(ctx, bSpr, bx, by, 30, 14, 16, 4)) {
          ctx.fillStyle = isAct ? '#50c81e' : '#7a7a7a';
          ctx.fillRect(bx, by, 30, 14);
        }
        _whiteText(cTabs[ct], bx + 15, by + 7.5, 6.2, 'center');
      }

      /* Dai xem truoc 8 loai nhan vat (Cube, Ship, Ball, UFO, Wave, Robot, Spider, Swing) */
      try {
        ctx.fillStyle = '#3b3b3b';
        _roundRect(22, 34, 276, 42, 6);
        ctx.fill();
      } catch (ePr) {
        ctx.fillStyle = '#3b3b3b';
        ctx.fillRect(22, 34, 276, 42);
      }
      var selCubeIdx = (st.selByTab && st.selByTab[0]) ? st.selByTab[0] : 0;
      for (var vi = 0; vi < 8; vi++) {
        var vx = 30 + vi * 33;
        _drawGarageTabIcon(vi, vx, 43, 24, (vi === 0) ? selCubeIdx : 0, cols[0], cols[1], glowCol);
      }

      /* 8 nhom mau (4 cot x 2 hang) + 7 o xam/trang/den */
      var cGroups = (window.MenuGarage && MenuGarage.getColorGroups) ? MenuGarage.getColorGroups() : [];
      var gCols = (window.MenuGarage && MenuGarage.getGrayColors) ? MenuGarage.getGrayColors() : [];
      var gxs = [24, 93, 162, 231];
      var gys = [84, 146];
      var tSz = 14, tGap = 15.5;
      var flatIdx = 0;

      var _drawColorTile = function (tx, ty, hex, fIdx) {
        var unl = (window.MenuGarage && MenuGarage.isColorUnlocked) ? MenuGarage.isColorUnlocked(hex) : true;
        try {
          ctx.fillStyle = hex;
          _roundRect(tx, ty, tSz, tSz, 2.5);
          ctx.fill();
          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        } catch (eTl) {
          ctx.fillStyle = hex;
          ctx.fillRect(tx, ty, tSz, tSz);
        }
        if (!unl && window.Assets && Assets.drawSprite) {
          Assets.drawSprite(ctx, 'GJ_lockGray_001.png', tx + 3.2, ty + 2.2, 7.6, 9.2);
        }
        var hLow = String(hex).toLowerCase();
        if (hLow === String(cols[0]).toLowerCase() && window.Assets && Assets.drawSprite) {
          Assets.drawSprite(ctx, 'GJ_select_001.png', tx - 2, ty - 2, tSz + 4, tSz + 4);
        }
        if (hLow === String(cols[1]).toLowerCase()) {
          ctx.strokeStyle = '#222222';
          ctx.lineWidth = 1.6;
          ctx.strokeRect(tx - 1.2, ty - 1.2, tSz + 2.4, tSz + 2.4);
        }
        if (st.colorCursor === fIdx) {
          ctx.strokeStyle = '#00ffff';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(tx - 1.5, ty - 1.5, tSz + 3, tSz + 3);
        }
      };

      for (var gi = 0; gi < cGroups.length; gi++) {
        var gx0 = gxs[gi % 4];
        var gy0 = gys[Math.floor(gi / 4)];
        var grp = cGroups[gi];
        for (var ci = 0; ci < grp.length; ci++) {
          _drawColorTile(gx0 + (ci % 4) * tGap, gy0 + Math.floor(ci / 4) * tGap, grp[ci], flatIdx++);
        }
      }
      for (var gsi = 0; gsi < gCols.length; gsi++) {
        _drawColorTile(186 + gsi * tGap, 197, gCols[gsi], flatIdx++);
      }
      return;
    }

    /* 11. Popup SHARDS OF POWER (nut thu 2 ben trai) */
    if (st.subPopup === 'shards') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
      ctx.fillRect(0, 0, W, H);

      var spX = 24, spY = 12, spW = 272, spH = 216;
      if (!window.Assets || !Assets.draw9Slice || !Assets.draw9Slice(ctx, 'GJ_square01-hd.png', spX, spY, spW, spH, 28, 10)) {
        ctx.fillStyle = '#9a5528';
        ctx.fillRect(spX, spY, spW, spH);
      }

      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'dailyLevelCorner_001.png', spX + 1, spY + spH - 25, 24, 24, false);
        Assets.drawSprite(ctx, 'dailyLevelCorner_001.png', spX + spW - 25, spY + spH - 25, 24, 24, true);
        _drawSpriteFlipY('dailyLevelCorner_001.png', spX + 1, spY + 1, 24, 24, false, true);
        _drawSpriteFlipY('dailyLevelCorner_001.png', spX + spW - 25, spY + 1, 24, 24, true, true);
        Assets.drawSprite(ctx, 'GJ_closeBtn_001.png', 10, 4, 24, 24);
        /* Tieu de day du "SHARDS OF POWER" (label_shards + label_of + label_power) chuan GD goc */
        var tSc = 0.345;
        var wSh = 246 * tSc, hSh = 66 * tSc;
        var wOf = 75 * tSc,  hOf = 48 * tSc;
        var wPw = 227 * tSc, hPw = 66 * tSc;
        var tGap = 4;
        var tx0 = (W - (wSh + tGap + wOf + tGap + wPw)) * 0.5;
        var ty0 = 17;
        Assets.drawSprite(ctx, 'label_shards_001.png', tx0, ty0, wSh, hSh);
        Assets.drawSprite(ctx, 'label_of_001.png', tx0 + wSh + tGap, ty0 + 4.5, wOf, hOf);
        Assets.drawSprite(ctx, 'label_power_001.png', tx0 + wSh + tGap + wOf + tGap, ty0, wPw, hPw);
        /* Mui ten xanh chuyen trang 1 / 2 */
        Assets.drawSprite(ctx, 'GJ_arrow_01_001.png', 298, 108, 17, 21, true);
        if (st.shardsPage > 0) {
          Assets.drawSprite(ctx, 'GJ_arrow_01_001.png', 5, 108, 17, 21, false);
        }
      }

      /* Huy hieu so trang (1) / (2) goc tren phai khung */
      ctx.fillStyle = '#555555';
      ctx.beginPath();
      ctx.arc(285, 23, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      _goldTextAligned(String((st.shardsPage || 0) + 1), 285, 23.5, 9.5, 'center');

      var shardPages = [
        [
          { key: 'fireShard',   labelSpr: 'fireShardLabel_001.png',   small: 'fireShardSmall_001.png',   lw: 72 },
          { key: 'iceShard',    labelSpr: 'iceShardLabel_001.png',    small: 'iceShardSmall_001.png',    lw: 66 },
          { key: 'poisonShard', labelSpr: 'poisonShardLabel_001.png', small: 'poisonShardSmall_001.png', lw: 86 }
        ],
        [
          { key: 'shadowShard', labelSpr: 'shadowShardLabel_001.png', small: 'shadowShardSmall_001.png', lw: 90 },
          { key: 'lavaShard',   labelSpr: 'lavaShardLabel_001.png',   small: 'lavaShardSmall_001.png',   lw: 72 },
          { key: 'bonusShard',  labelSpr: 'bonusShardLabel_001.png',  small: 'bonusShardSmall_001.png',  lw: 84 }
        ]
      ];
      var rowsS = shardPages[st.shardsPage || 0];
      var milestones = [5, 15, 35, 65, 100];
      var nodeTabs = [0, 2, 5, 1, 7];

      for (var sr = 0; sr < rowsS.length; sr++) {
        var rInfo = rowsS[sr];
        var cntS = progG[rInfo.key] || 0;
        var rowY = 50 + sr * 58;

        /* Tieu de loai Shard + so luong + icon shard nho */
        var hdrX = W / 2 - (rInfo.lw + 26) / 2;
        if (window.Assets && Assets.drawSprite) {
          Assets.drawSprite(ctx, rInfo.labelSpr, hdrX, rowY, rInfo.lw, 11);
        }
        _whiteText(String(cntS), hdrX + rInfo.lw + 10, rowY + 5.5, 8.2, 'center');
        if (window.Assets && Assets.drawSprite) {
          Assets.drawSprite(ctx, rInfo.small, hdrX + rInfo.lw + 18, rowY - 1, 9, 12);
        }

        /* 5 moc 5 - 15 - 35 - 65 - 100 noi bang thanh nau */
        var nStartX = 64, nStepX = 48, nY = rowY + 26;
        ctx.fillStyle = '#5c3014';
        ctx.fillRect(nStartX, nY - 2, nStepX * 4, 4);

        for (var mi = 0; mi < 5; mi++) {
          var nx = nStartX + mi * nStepX;
          var unlockedM = (cntS >= milestones[mi]);
          if (unlockedM) {
            _drawGarageTabIcon(nodeTabs[mi], nx - 9, nY - 9, 18, (mi + sr + 1) % 10, cols[0], cols[1], null);
          } else {
            ctx.fillStyle = 'rgba(45, 22, 8, 0.72)';
            ctx.fillRect(nx - 9, nY - 9, 18, 18);
            if (window.Assets && Assets.drawSprite) {
              Assets.drawSprite(ctx, 'GJ_lockGray_001.png', nx - 5.5, nY - 6.5, 11, 13);
            }
          }
          _goldTextAligned(String(milestones[mi]), nx - 4, nY + 17, 7.2, 'right');
          if (window.Assets && Assets.drawSprite) {
            Assets.drawSprite(ctx, rInfo.small, nx - 1, nY + 11.5, 7, 9);
          }
        }
      }
    }
  }

  /* Keyframe goc 14 frame "react01" trich truc tiep tu GJShopKeeper_AnimDesc.plist (AnimatedShopKeeper::playReactAnimation)
     Thu tu bone [x, y, sx, sy, rotDeg]: 0:mouth, 1:torso, 2:head, 3:L_eye, 4:R_eye, 5:L_pupil, 6:R_pupil, 7:jaw, 8:L_hand, 9:R_hand */
  var _SHOP_REACT01 = [
    [[-1,12,1,1,0],[0,-20.5,1,1,0],[0,25.5,1,1,0],[-15,25,1,1,0],[15,25,1,1,0],[-14,23,1,1,0],[14,23,1,1,0],[-0.03,0.5,1,1,0],[-24.62,-36.25,1,1,0],[24.62,-36.25,1,1,0]],
    [[0.5,24.5,1,1,0],[0,-19.5,0.962,1.056,0],[-0.97,43,1,1,-8.2],[-15.75,40.35,1,1,-8.2],[13.9,44.65,1,1,-8.2],[-13.97,36.52,1,1,-8.2],[13.68,40.55,1,1,-8.2],[0,1.5,1,1,5.2],[-23.88,-36.25,1,1,0],[23.88,-36.25,1,1,0]],
    [[0.5,27.5,1,1,0],[0,-18.62,0.904,1.104,0],[-0.97,46,1,1,-8.2],[-15.75,43.35,1,1,-8.2],[13.9,47.65,1,1,-8.2],[-13.72,39.27,1,1,-8.2],[13.93,43.3,1,1,-8.2],[-0.28,3,1,1,7.7],[-23.12,-36.25,1,1,0],[23.12,-36.25,1,1,0]],
    [[0.5,28.25,1,1,0],[0,-18.62,0.884,1.104,0],[-0.97,46.5,1,1,-8.2],[-15.75,43.85,1,1,-8.2],[13.9,48.15,1,1,-8.2],[-14.22,41.02,1,1,-8.2],[13.43,45.05,1,1,-8.2],[-0.28,4,1,1,8.4],[-22.62,-36.25,1,1,0],[22.62,-36.25,1,1,0]],
    [[0.5,27,1,1,0],[0,-19.3,0.933,1.069,0],[-0.97,43,1,1,-8.2],[-15.75,41.1,1,1,-8.2],[13.9,45.4,1,1,-8.2],[-14.47,39.77,1,1,-8.2],[13.18,43.8,1,1,-8.2],[0.5,6.75,1,1,2],[-23.88,-36.25,1,1,0],[23.88,-36.25,1,1,0]],
    [[-0.25,19,0.957,1.074,0],[0,-19.8,0.966,1.034,0],[-0.4,34.8,0.994,1.073,-4.6],[-15.35,36.02,1,1,-4.1],[14.45,38.2,1,1,-4.1],[-14.2,35.6,1,1,-4.1],[13.55,37.65,1,1,-4.1],[0.78,8.88,1,1,1],[-24.25,-36.25,1,1,0],[24.25,-36.25,1,1,0]],
    [[-1,10.5,1,1,0],[0,-20.82,1.015,0.978,0],[-0.03,17.95,1,1.061,-2.5],[-15,23.5,1,1,0],[15,23.5,1,1,0],[-14,24,1,1,0],[14,24,1,1,0],[0,2,1,1,2.5],[-24.62,-36.25,1,1,0],[24.62,-36.25,1,1,0]],
    [[-1.02,-6.78,1.037,0.56,0],[0,-21.9,1.105,0.923,0],[0,1.25,1.074,1,0],[-15,5.5,1,1,0],[15,5.5,1,1,0],[-14,4.25,1,1,0],[14,4.25,1,1,0],[-0.03,-10.53,1.074,0.88,1.9],[-25.12,-36.25,1,1,0],[25.12,-36.25,1,1,0]],
    [[-1.05,-7.38,1.125,0.538,0],[0,-22.4,1.153,0.923,0],[0,-1.1,1.134,0.96,0],[-15,2.75,1,1,0],[15,2.75,1,1,0],[-14,0.5,1,1,0],[14,0.5,1,1,0],[0,-12.47,1.134,0.845,1.2],[-25.62,-36.25,1,1,0],[25.62,-36.25,1,1,0]],
    [[-1.02,-1.38,1.048,0.751,0],[0,-21.18,1.053,0.962,0],[0,2.92,1.108,0.933,0],[-15,5.25,1,1,0],[15,5.25,1,1,0],[-14,2.5,1,1,0],[14,2.5,1,1,0],[0,-10.2,1.107,0.865,0.8],[-25.12,-36.25,1,1,0],[25.12,-36.25,1,1,0]],
    [[-1,4.85,1.009,0.89,0],[0,-20.8,1.026,0.981,0],[0,8.18,1.009,1,0],[-15,9.88,1,1,0],[15,9.88,1,1,0],[-14,8.62,1,1,0],[14,8.62,1,1,0],[0,-7.38,1.047,0.911,0],[-24.88,-36.25,1,1,0],[24.88,-36.25,1,1,0]],
    [[-0.97,7.22,1.006,0.927,0],[0,-20.68,1.018,0.987,0],[0,15.45,1.006,1,0],[-15,16.25,1,1,0],[15,16.25,1,1,0],[-14,14.75,1,1,0],[14,14.75,1,1,0],[0,-4.7,1.031,0.941,0],[-24.8,-36.25,1,1,0],[24.8,-36.25,1,1,0]],
    [[-0.95,9.57,1.003,0.963,0],[0,-20.55,1.009,0.994,0],[0,20.48,1.003,1,0],[-15,20.62,1,1,0],[15,20.62,1,1,0],[-14,18.88,1,1,0],[14,18.88,1,1,0],[0,-2.02,1.016,0.97,0],[-24.7,-36.25,1,1,0],[24.7,-36.25,1,1,0]],
    [[-1,12,1,1,0],[0,-20.5,1,1,0],[0,25.5,1,1,0],[-15,25,1,1,0],[15,25,1,1,0],[-14,23,1,1,0],[14,23,1,1,0],[-0.03,0.5,1,1,0],[-24.62,-36.25,1,1,0],[24.62,-36.25,1,1,0]]
  ];
  var _SHOP_REACT_PARTS = [
    ['shopKeeper_mouth_01_001.png', 42, 42, false],
    ['shopKeeper_torso_01_001.png', 52, 36, false],
    ['shopKeeper_head_01_001.png',  67, 33, false],
    ['shopKeeper_eye_01_001.png',   18, 18, false],
    ['shopKeeper_eye_01_001.png',   18, 18, false],
    ['shopKeeper_pupil_01_001.png',  7,  7, false],
    ['shopKeeper_pupil_01_001.png',  7,  7, false],
    ['shopKeeper_jaw_01_001.png',   67, 25, false],
    ['shopKeeper_hand_01_001.png',  21, 12, false],
    ['shopKeeper_hand_01_001.png',  21, 12, true]
  ];

  function _drawShopkeeper(cx, cy, mouthOpen, animSt) {
    if (!window.Assets || !Assets.drawSprite) return;
    var t = (animSt && animSt.ticks) ? animSt.ticks : 0;
    var react = (animSt && animSt.react) ? animSt.react : null;
    var rTicks = (animSt && animSt.reactTicks) ? animSt.reactTicks : 0;
    var lookX = (animSt && typeof animSt.lookX === 'number') ? animSt.lookX : 0;
    var isTalking = !!mouthOpen;

    /* Chay dung animation xuong "react01" (14 frame GJShopKeeper_AnimDesc.plist) khi bam vao The Shopkeeper */
    if (react === 'react01' && rTicks > 0 && !isTalking) {
      var fPos = ((35 - rTicks) / 35) * (_SHOP_REACT01.length - 1);
      if (fPos < 0) fPos = 0;
      var f0 = Math.floor(fPos);
      var f1 = Math.min(_SHOP_REACT01.length - 1, f0 + 1);
      var ft = fPos - f0;
      var fr0 = _SHOP_REACT01[f0];
      var fr1 = _SHOP_REACT01[f1];
      var sc = 0.567;
      var oy = cy + 14.5;
      for (var bi = 0; bi < _SHOP_REACT_PARTS.length; bi++) {
        var b0 = fr0[bi], b1 = fr1[bi];
        var bp = _SHOP_REACT_PARTS[bi];
        var bx = b0[0] + (b1[0] - b0[0]) * ft;
        var by2 = b0[1] + (b1[1] - b0[1]) * ft;
        var bsx = b0[2] + (b1[2] - b0[2]) * ft;
        var bsy = b0[3] + (b1[3] - b0[3]) * ft;
        var brot = b0[4] + (b1[4] - b0[4]) * ft;
        var bw = bp[1] * sc;
        var bh = bp[2] * sc;
        ctx.save();
        ctx.translate(cx + bx * sc, oy - by2 * sc);
        if (brot) ctx.rotate(brot * Math.PI / 180);
        if (bsx !== 1 || bsy !== 1 || bp[3]) ctx.scale(bp[3] ? -bsx : bsx, bsy);
        Assets.drawSprite(ctx, bp[0], -bw * 0.5, -bh * 0.5, bw, bh);
        ctx.restore();
      }
      return;
    }

    /* Hieu ung tho/nhun nhip nhang + nay len khi tuong tac (giong GJShopKeeper_AnimDesc) */
    var breath = Math.sin(t * 0.085);
    var headBob = breath * 1.6;
    var torsoBob = breath * 0.7;
    var bounceY = 0;
    var shakeX = 0;
    var headTilt = Math.sin(t * 0.042) * 0.035;
    if (react === 'happy' && rTicks > 0) {
      bounceY = -Math.abs(Math.sin(rTicks * 0.35)) * 4.5;
      headTilt = Math.sin(rTicks * 0.45) * 0.08;
    } else if (react === 'angry' && rTicks > 0) {
      shakeX = Math.sin(rTicks * 1.4) * 2.2;
      bounceY = -Math.sin((rTicks / 42) * Math.PI) * 2.0;
    } else if (react === 'tap' && rTicks > 0) {
      bounceY = -Math.abs(Math.sin(rTicks * 0.32)) * 3.5;
    }

    var jawDrop = 0;
    var jawSpr = 'shopKeeper_jaw_01_001.png';
    if (isTalking) {
      var talkWave = Math.sin(t * 0.45);
      jawDrop = 3.2 + (talkWave * 0.5 + 0.5) * 3.0;
      jawSpr = (talkWave > 0.25) ? 'shopKeeper_jaw_03_001.png' : 'shopKeeper_jaw_02_001.png';
    } else if (react === 'happy' && rTicks > 0) {
      jawDrop = 4.5;
      jawSpr = 'shopKeeper_jaw_03_001.png';
    } else if ((react === 'tap' || react === 'angry') && rTicks > 20) {
      jawDrop = 3.5;
      jawSpr = 'shopKeeper_jaw_02_001.png';
    }

    /* Chop mat tu nhien moi ~160 tick, hoac mat gian/heo khi react */
    var blinkPhase = t % 170;
    var eyeSpr = 'shopKeeper_eye_01_001.png';
    var eyeH = 10;
    var showPupil = true;
    var pupilSpr = 'shopKeeper_pupil_01_001.png';
    if (react === 'angry' && rTicks > 0) {
      eyeSpr = 'shopKeeper_eye_03_001.png';
      eyeH = 6.5;
      pupilSpr = 'shopKeeper_pupil_02_001.png';
    } else if (blinkPhase >= 162 && blinkPhase <= 168) {
      if (blinkPhase === 164 || blinkPhase === 165 || blinkPhase === 166) {
        eyeSpr = 'shopKeeper_eye_04_001.png';
        eyeH = 3.5;
        showPupil = false;
      } else {
        eyeSpr = 'shopKeeper_eye_02_001.png';
        eyeH = 7.5;
      }
    }

    /* Than + tay bam quay */
    var by = cy + bounceY;
    Assets.drawSprite(ctx, 'shopKeeper_torso_01_001.png', cx - 14 + shakeX * 0.4, by + 16 + torsoBob, 28, 19);
    Assets.drawSprite(ctx, 'shopKeeper_hand_01_001.png', cx - 18, cy + 28 + Math.max(0, torsoBob * 0.4), 12, 7);
    Assets.drawSprite(ctx, 'shopKeeper_hand_01_001.png', cx + 6, cy + 28 + Math.max(0, torsoBob * 0.4), 12, 7, true);

    /* Dau + ham + mat co nghieng nhe */
    ctx.save();
    ctx.translate(cx + shakeX, by + headBob);
    if (headTilt) ctx.rotate(headTilt);

    if (jawDrop > 0.5) {
      Assets.drawSprite(ctx, 'shopKeeper_mouth_01_001.png', -12, 2, 24, 18 + jawDrop);
      Assets.drawSprite(ctx, jawSpr, -19, 8 + jawDrop, 38, 14);
    } else {
      Assets.drawSprite(ctx, 'shopKeeper_jaw_01_001.png', -19, 7, 38, 14);
    }
    Assets.drawSprite(ctx, 'shopKeeper_head_01_001.png', -19, -10, 38, 19);

    var ey = -6 + (10 - eyeH) * 0.5;
    Assets.drawSprite(ctx, eyeSpr, -12, ey, 10, eyeH);
    Assets.drawSprite(ctx, eyeSpr, 2, ey, 10, eyeH);
    if (showPupil) {
      var pxOff = lookX * 1.8 + Math.sin(t * 0.03) * 0.7;
      var pyOff = (isTalking ? 0.5 : 0) + Math.cos(t * 0.025) * 0.4;
      Assets.drawSprite(ctx, pupilSpr, -9 + pxOff, -3 + pyOff, 4, 4);
      Assets.drawSprite(ctx, pupilSpr, 5 + pxOff, -3 + pyOff, 4, 4);
    }
    ctx.restore();

    /* Tia sang lap lanh khi mua hang thanh cong */
    if (react === 'happy' && rTicks > 0) {
      ctx.save();
      ctx.fillStyle = '#ffee44';
      for (var si = 0; si < 5; si++) {
        var ang = (t * 0.12) + si * 1.25;
        var rad = 20 + ((48 - rTicks) * 0.45);
        var sx = cx + Math.cos(ang) * rad;
        var sy = cy + Math.sin(ang) * (rad * 0.7) - 4;
        ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
      }
      ctx.restore();
    }
  }

  function _drawShopItemIcon(it, x, y, sz) {
    if (window.Assets && Assets.ensureShopSheets) Assets.ensureShopSheets();
    /* O mau Primary (col1) / Secondary (col2) chuan GD Shop */
    if (it.kind === 'col1' || it.kind === 'col2') {
      var pad = 2;
      ctx.save();
      ctx.fillStyle = it.hex || '#640096';
      ctx.fillRect(x + pad, y + pad, sz - pad * 2, sz - pad * 2);
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2.0;
      ctx.strokeRect(x + pad, y + pad, sz - pad * 2, sz - pad * 2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.0;
      ctx.strokeRect(x + pad + 1.5, y + pad + 1.5, sz - pad * 2 - 3, sz - pad * 2 - 3);
      _whiteText(it.kind === 'col1' ? 'C1' : 'C2', x + sz * 0.5, y + sz * 0.54, 7.2, 'center');
      ctx.restore();
      return;
    }
    /* Trail (unlockType=10) & Death Effect (unlockType=11) */
    if (it.kind === 'trail') {
      _drawGarageTabIcon(9, x, y, sz, it.variant || 5, (it.variant === 6) ? '#ff55cc' : '#ffaa22', '#00ffff', null);
      return;
    }
    if (it.kind === 'death') {
      _drawGarageTabIcon(10, x, y, sz, it.variant || 8, (it.variant === 11) ? '#ff4488' : '#40ff88', '#ffff66', null);
      return;
    }
    var c1 = '#ffffff';
    var c2 = '#00ffff';
    var sid = it.spriteId;
    if (sid) {
      if (it.kind === 'cube') {
        if (_drawTintedSpriteIcon('player_' + sid + '_001.png', 'player_' + sid + '_2_001.png', 'player_' + sid + '_extra_001.png', x, y, sz, c1, c2, null, null)) return;
      } else if (it.kind === 'ship') {
        if (_drawTintedSpriteIcon('ship_' + sid + '_001.png', 'ship_' + sid + '_2_001.png', 'ship_' + sid + '_extra_001.png', x, y, sz, c1, c2, null, null)) return;
      } else if (it.kind === 'ball') {
        if (_drawTintedSpriteIcon('player_ball_' + sid + '_001.png', 'player_ball_' + sid + '_2_001.png', 'player_ball_' + sid + '_extra_001.png', x, y, sz, c1, c2, null, null)) return;
      } else if (it.kind === 'ufo') {
        if (_drawTintedSpriteIcon('bird_' + sid + '_001.png', 'bird_' + sid + '_2_001.png', 'bird_' + sid + '_3_001.png', x, y, sz, c1, c2, null, null, true)) return;
      } else if (it.kind === 'wave') {
        if (_drawTintedSpriteIcon('dart_' + sid + '_001.png', 'dart_' + sid + '_2_001.png', 'dart_' + sid + '_extra_001.png', x, y, sz, c1, c2, null, null)) return;
      } else if (it.kind === 'swing') {
        if (_drawTintedSpriteIcon('swing_' + sid + '_001.png', 'swing_' + sid + '_2_001.png', 'swing_' + sid + '_extra_001.png', x, y, sz, c1, c2, null, null)) return;
      } else if (it.kind === 'robot') {
        var rH = _getTintedIconCanvas('robot_' + sid + '_01_001.png', 'robot_' + sid + '_01_2_001.png', null, c1, c2, null, null);
        var rT = _getTintedIconCanvas('robot_' + sid + '_02_001.png', 'robot_' + sid + '_02_2_001.png', null, c1, c2, null, null);
        var rC = _getTintedIconCanvas('robot_' + sid + '_03_001.png', 'robot_' + sid + '_03_2_001.png', null, c1, c2, null, null);
        var rF = _getTintedIconCanvas('robot_' + sid + '_04_001.png', 'robot_' + sid + '_04_2_001.png', null, c1, c2, null, null);
        if (rH) {
          ctx.drawImage(rH, x + sz * 0.14, y + sz * 0.04, sz * 0.74, sz * 0.62);
          if (rC) ctx.drawImage(rC, x + sz * 0.24, y + sz * 0.54, sz * 0.24, sz * 0.30);
          if (rF) ctx.drawImage(rF, x + sz * 0.26, y + sz * 0.68, sz * 0.42, sz * 0.26);
          if (rT) ctx.drawImage(rT, x + sz * 0.14, y + sz * 0.44, sz * 0.28, sz * 0.32);
          return;
        }
      } else if (it.kind === 'spider') {
        var sH = _getTintedIconCanvas('spider_' + sid + '_01_001.png', 'spider_' + sid + '_01_2_001.png', 'spider_' + sid + '_01_extra_001.png', c1, c2, null, null);
        var sL1 = _getTintedIconCanvas('spider_' + sid + '_02_001.png', 'spider_' + sid + '_02_2_001.png', null, c1, c2, null, null);
        var sL2 = _getTintedIconCanvas('spider_' + sid + '_03_001.png', 'spider_' + sid + '_03_2_001.png', null, c1, c2, null, null);
        if (sH) {
          if (sL1) {
            ctx.drawImage(sL1, x + sz * 0.04, y + sz * 0.48, sz * 0.36, sz * 0.46);
            ctx.drawImage(sL1, x + sz * 0.54, y + sz * 0.48, sz * 0.36, sz * 0.46);
          }
          ctx.drawImage(sH, x + sz * 0.14, y + sz * 0.06, sz * 0.76, sz * 0.62);
          if (sL2) ctx.drawImage(sL2, x + sz * 0.24, y + sz * 0.50, sz * 0.36, sz * 0.44);
          return;
        }
      }
    }
    var kindToTab = { cube: 0, ship: 1, ball: 2, ufo: 3, wave: 4, robot: 5, spider: 6, swing: 7 };
    var tab = (kindToTab[it.kind] !== undefined) ? kindToTab[it.kind] : 0;
    _drawGarageTabIcon(tab, x, y, sz, it.variant || 0, c1, c2, null);
  }

  /* ---- GD DialogLayer (CCEaseElasticOut + Typewriter + Color/Delay tags) ---- */
  function _gdEaseElasticOut(t, period) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    var p = period || 0.65;
    return Math.pow(2, -10 * t) * Math.sin((t - p / 4) * (Math.PI * 2) / p) + 1;
  }

  function _parseGDDialogTokens(raw, defaultColor) {
    var colMap = {
      y: '#ffff30', g: '#40ff40', r: '#ff4848', b: '#5ab4ff',
      o: '#ffa028', p: '#dd77ff', l: '#88ff88', c: '#50ffff'
    };
    var tokens = [];
    var curCol = defaultColor || '#ffffff';
    var s = String(raw || '');
    var i = 0;
    while (i < s.length) {
      if (s.charAt(i) === '<') {
        var close = s.indexOf('>', i);
        if (close !== -1) {
          var tag = s.substring(i + 1, close);
          if (tag === '/c') {
            curCol = defaultColor || '#ffffff';
          } else if (tag.length === 2 && tag.charAt(0) === 'c' && colMap[tag.charAt(1)]) {
            curCol = colMap[tag.charAt(1)];
          } else if (tag.length >= 2 && tag.charAt(0) === 'd') {
            var ds = parseInt(tag.substring(1), 10) || 0;
            tokens.push({ delay: Math.round(ds * 0.6) });
          }
          i = close + 1;
          continue;
        }
      }
      tokens.push({ ch: s.charAt(i), col: curCol });
      i++;
    }
    return tokens;
  }

  function _drawGDDialogLayer(opts) {
    var ticks = opts.ticks || 0;
    var side = opts.side || 2; /* 1=scale, 2=left, 3=right */
    var instant = !!opts.instant;
    var closing = !!opts.closing;
    var closeT = closing ? Math.min(1, (opts.closeTicks || 0) / 10) : 0;
    var dur = 30; /* 0.5s @ 60fps = DialogLayer::animateIn */
    var tNorm = Math.min(1, ticks / dur);
    var ease = _gdEaseElasticOut(tNorm, 0.62);

    /* Backdrop fade-in / fade-out */
    var bgAlpha = closing ? (0.45 * (1 - closeT)) : Math.min(0.45, (ticks / 14) * 0.45);
    ctx.fillStyle = 'rgba(0, 0, 0, ' + bgAlpha.toFixed(3) + ')';
    ctx.fillRect(0, 0, W, H);

    var bx = 34, by = 78, bw = 252, bh = 80;
    var cx = bx + bw / 2, cy = by + bh / 2;

    ctx.save();
    if (closing) {
      var eOut = closeT * closeT;
      ctx.globalAlpha = Math.max(0, 1 - closeT);
      if (side === 1) {
        var scO = 1 - 0.55 * eOut;
        ctx.translate(cx, cy);
        ctx.scale(scO, scO);
        ctx.translate(-cx, -cy);
      } else if (side === 2) {
        ctx.translate(-W * 0.75 * eOut, 0);
      } else {
        ctx.translate(W * 0.75 * eOut, 0);
      }
    } else if (side === 1) {
      var sc = 0.15 + 0.85 * ease;
      ctx.translate(cx, cy);
      ctx.scale(sc, sc);
      ctx.translate(-cx, -cy);
    } else if (side === 2) {
      ctx.translate((1 - ease) * (-W), 0);
    } else {
      ctx.translate((1 - ease) * W, 0);
    }

    if (!(window.Assets && Assets.draw9Slice && Assets.draw9Slice(ctx, 'GJ_square02-hd.png', bx, by, bw, bh, 28, 10))) {
      ctx.fillStyle = '#1e3290';
      _roundRect(bx, by, bw, bh, 8); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6;
      _roundRect(bx, by, bw, bh, 8); ctx.stroke();
    }

    /* Portrait box ben trai (khung vuong vien den 1.5px sat anh giong GD DialogLayer) */
    var px = bx + 11, py = by + 12, pw = 50, ph = 52;
    if (opts.portraitSprite && window.Assets && Assets.drawSprite) {
      ctx.fillStyle = '#141830';
      ctx.fillRect(px, py, pw, ph);
      Assets.drawSprite(ctx, opts.portraitSprite, px, py, pw, ph);
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(px, py, pw, ph);
    } else if (opts.drawPortrait) {
      ctx.fillStyle = '#14205c';
      ctx.fillRect(px, py, pw, ph);
      opts.drawPortrait(px + pw / 2, py + ph / 2);
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(px, py, pw, ph);
    }

    /* Inner darker text backing (giong anh Keymaster) */
    ctx.fillStyle = 'rgba(10, 18, 56, 0.25)';
    _roundRect(px + pw + 6, py, bw - pw - 26, ph, 6);
    ctx.fill();

    /* Speaker title */
    var tx = px + pw + 11;
    var spk = opts.speaker || 'The Shopkeeper';
    if (opts.speakerColor && window.Assets && Assets.drawBMText) {
      Assets.drawBMText(ctx, 'bigFont.png', spk, tx, by + 18, 9.2, 'left', opts.speakerColor);
    } else {
      _whiteText(spk, tx, by + 18, 9.2, 'left');
    }

    /* Typewriter rich text (chay tung ky tu, ho tro <cy>/<cg>/<cr>/<cb>/<d020>) */
    var tokens = _parseGDDialogTokens(opts.text || '', opts.defaultColor || '#ffffff');
    var budget = instant ? 99999 : Math.floor(Math.max(0, ticks - 6) * 0.75);
    var cSz = 7.4;
    var maxLineW = bw - pw - 36;

    /* Tinh so ky tu hien thi tinh den budget (co tru delay <dNNN>) */
    var visibleChars = [];
    var used = 0;
    var allDone = true;
    for (var ti = 0; ti < tokens.length; ti++) {
      var tk = tokens[ti];
      if (tk.delay) {
        used += Math.max(1, Math.round(tk.delay * 0.75));
        if (!instant && used > budget) { allDone = false; break; }
      } else {
        used += 1;
        if (!instant && used > budget) { allDone = false; break; }
        visibleChars.push(tk);
      }
    }

    /* Xuong dong theo \n hoac word-wrap */
    var lines = [[]];
    var curW = 0;
    var measureCh = function (c) {
      return (window.Assets && Assets.measureBMText) ? Assets.measureBMText('chatFont.png', c, cSz) : (cSz * 0.52);
    };
    for (var ci = 0; ci < visibleChars.length; ci++) {
      var vc = visibleChars[ci];
      if (vc.ch === '\n') {
        lines.push([]);
        curW = 0;
        continue;
      }
      var cw = measureCh(vc.ch);
      if (vc.ch === ' ') {
        /* Look ahead next word width */
        var nw = 0;
        for (var li = ci + 1; li < visibleChars.length && visibleChars[li].ch !== ' ' && visibleChars[li].ch !== '\n'; li++) {
          nw += measureCh(visibleChars[li].ch);
        }
        if (curW + cw + nw > maxLineW && lines[lines.length - 1].length > 0) {
          lines.push([]);
          curW = 0;
          continue;
        }
      }
      lines[lines.length - 1].push(vc);
      curW += cw;
    }

    var startY = (lines.length <= 1) ? (by + 42) : (by + 36);
    for (var ln = 0; ln < Math.min(3, lines.length); ln++) {
      var lx = tx;
      var ly = startY + ln * 13;
      var rowChars = lines[ln];
      /* Gom cac ky tu cung mau thanh run de ve nhanh & dep */
      var rIdx = 0;
      while (rIdx < rowChars.length) {
        var rCol = rowChars[rIdx].col;
        var runStr = '';
        while (rIdx < rowChars.length && rowChars[rIdx].col === rCol) {
          runStr += rowChars[rIdx].ch;
          rIdx++;
        }
        _chatText(runStr, lx, ly, cSz, 'left', rCol);
        lx += (window.Assets && Assets.measureBMText)
          ? Assets.measureBMText('chatFont.png', runStr, cSz)
          : (runStr.length * cSz * 0.52);
      }
    }

    /* O vuong nho mau cyan nhun nhay o canh duoi dialog (giong anh Keymaster) */
    if (allDone) {
      var bob = Math.sin(ticks * 0.18) * 1.6;
      ctx.fillStyle = '#000000';
      ctx.fillRect(cx - 5, by + bh - 6 + bob, 10, 10);
      ctx.fillStyle = '#38d8ff';
      ctx.fillRect(cx - 3.6, by + bh - 4.6 + bob, 7.2, 7.2);
      ctx.fillStyle = '#90f4ff';
      ctx.fillRect(cx - 3.6, by + bh - 4.6 + bob, 7.2, 2.2);
    }

    ctx.restore();
  }

  /* 7. Dialog The Shopkeeper khi khong du Orbs / da mua / tro chuyen */
  function _drawShopDialogOverlay(st) {
    if (!st.dialog) return;
    var spkTitle = (st.dialog === 'talk' && st.talkSpeaker) ? st.talkSpeaker : 'The Shopkeeper';
    var isZol = (spkTitle === 'Zolguroth');
    var msg = '';
    var defCol = '#ffffff';
    if (st.dialog === 'poor') {
      msg = 'You cannot <cg>afford</c> that <cb>item</c>.';
    } else if (st.dialog === 'bought') {
      msg = '<cg>Item purchased!</c><d015>\nUnlocked in Garage.';
    } else if (st.dialog === 'talk') {
      msg = st.talkMsg || 'Can I help you?';
      if (isZol) defCol = '#ff5555';
      else if (msg.indexOf('package') !== -1) defCol = '#66ff66';
    } else {
      msg = 'You already own this <cb>item</c>.';
    }
    _drawGDDialogLayer({
      ticks: st.dialogTicks || 0,
      side: st.dialogSide || 2,
      instant: !!st.dialogInstant,
      speaker: spkTitle,
      speakerColor: isZol ? '#ff4444' : null,
      text: msg,
      defaultColor: defCol,
      drawPortrait: function (pcx, pcy) {
        _drawShopkeeper(pcx, pcy - 6, true, {
          ticks: (st.animTicks || 0) + (st.dialogTicks || 0),
          react: st.keeperReact,
          reactTicks: st.keeperReactTicks,
          lookX: 0.6
        });
      }
    });
  }

  function _gdEaseBounceOut(t) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    if (t < 1 / 2.75) return 7.5625 * t * t;
    if (t < 2 / 2.75) { t -= 1.5 / 2.75; return 7.5625 * t * t + 0.75; }
    if (t < 2.5 / 2.75) { t -= 2.25 / 2.75; return 7.5625 * t * t + 0.9375; }
    t -= 2.625 / 2.75;
    return 7.5625 * t * t + 0.984375;
  }

  function _drawShop() {
    var st = (window.MenuShop && MenuShop.getState) ? MenuShop.getState() : {
      pageIdx: 0, totalPages: 5, items: [], row: 0, col: 0, purchased: {}, dialog: null, dialogTicks: 0, enterTicks: 30, exitTicks: -1
    };

    /* CCTransitionMoveInT(0.5s) + CCEaseBounceOut tu GJGarageLayer::onShop */
    var fastM = (window.MenuPause && MenuPause.getOption && MenuPause.getOption('fastMenu'));
    var enterDur = fastM ? 18 : 30;
    var et = (st.enterTicks !== undefined) ? st.enterTicks : enterDur;
    var xt = (st.exitTicks !== undefined) ? st.exitTicks : -1;
    var shopOffY = 0;
    if (xt >= 0) {
      var tp = Math.min(1, xt / 18);
      shopOffY = -(tp * tp) * H;
      _drawGarage();
    } else if (et < enterDur) {
      var ep = _gdEaseBounceOut(Math.max(0, Math.min(1, et / enterDur)));
      shopOffY = -(1 - ep) * H;
      _drawGarage();
    }

    ctx.save();
    if (shopOffY !== 0) ctx.translate(0, Math.round(shopOffY));

    /* 1. Nen go toi GJ_ShopSheet01 (shopBG_001.png) */
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'shopBG_001.png', 0, 0, W, H);
    } else {
      ctx.fillStyle = '#2b1408';
      ctx.fillRect(0, 0, W, H);
    }

    /* 2. Day xanh treo bien THE SHOP + Nut Back hong + So Orbs goc tren phai */
    ctx.strokeStyle = '#38c818';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(96, 0); ctx.lineTo(96, 16);
    ctx.moveTo(148, 0); ctx.lineTo(148, 16);
    ctx.stroke();

    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'GJ_arrow_03_001.png', 6, 4, 20, 24);
      Assets.drawSprite(ctx, 'shopSign_001.png', 75, 11, 88, 36);
      Assets.drawSprite(ctx, 'plushies_001.png', 52, 54, 58, 44);
    }

    var totalOrbs = (window.LevelManager && LevelManager.getTotalOrbs) ? LevelManager.getTotalOrbs() : 0;
    _whiteText(String(totalOrbs), W - 24, 12, 10, 'right');
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'currencyOrbIcon_001.png', W - 20, 6, 13, 13);
    }

    /* 3. Nhan vat The Shopkeeper dung sau quay ben phai (co hieu ung tho, chop mat, liec nhin, phan ung & khung focus khi chon) */
    var isKeeperFocused = (!st.dialog && st.row === -1);
    var shopAnim = {
      ticks: st.animTicks || 0,
      react: st.keeperReact || null,
      reactTicks: st.keeperReactTicks || 0,
      lookX: isKeeperFocused ? 0 : (((st.col !== undefined ? st.col : 1.5) - 1.5) / 1.5)
    };
    _drawShopkeeper(226, 56, !!st.dialog, shopAnim);
    if (isKeeperFocused) {
      ctx.save();
      ctx.strokeStyle = '#00ffff';
      ctx.lineWidth = 1.6;
      var kPulse = Math.sin((st.animTicks || 0) * 0.14) * 1.2;
      ctx.strokeRect(202 - kPulse, 40 - kPulse, 48 + kPulse * 2, 50 + kPulse * 2);
      ctx.restore();
    }

    /* 4. Ke go 2 tang o giua (storeDesk_001.png) */
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'storeDesk_001.png', 22, 92, 276, 130);
    } else {
      ctx.fillStyle = '#4e270e';
      ctx.fillRect(24, 94, 272, 126);
    }

    /* 5. 8 mon do tren ke go */
    var items = st.items || [];
    for (var i = 0; i < items.length; i++) {
      var r = Math.floor(i / 4);
      var c = i % 4;
      var ix = 62 + c * 62;
      var iy = (r === 0) ? 114 : 168;
      var it = items[i];
      var isSel = (!st.dialog && st.row === r && st.col === c);

      if (isSel) {
        ctx.strokeStyle = '#00ffff';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(ix - 14, iy - 4, 28, 36);
      }

      _drawShopItemIcon(it, ix - 9, iy, 18);

      if (st.purchased && st.purchased[it.id]) {
        _whiteText('Owned', ix, iy + 25, 6.2, 'center');
      } else {
        var pStr = it.price.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        _whiteText(pStr, ix - 4, iy + 25, 6.5, 'center');
        if (window.Assets && Assets.drawSprite) {
          var pw = (Assets.measureBMText) ? Assets.measureBMText('bigFont.png', pStr, 6.5) : (pStr.length * 4.5);
          Assets.drawSprite(ctx, 'currencyOrbIcon_001.png', ix - 4 + pw / 2 + 2, iy + 21, 7, 7);
        }
      }
    }

    /* 6. Mui ten chuyen trang & 5 cham tron o duoi */
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'GJ_arrow_01_001.png', 10, 148, 15, 20, false);
      Assets.drawSprite(ctx, 'GJ_arrow_01_001.png', W - 25, 148, 15, 20, true);

      var sDotSp = 14;
      var sTotW = (st.totalPages - 1) * sDotSp;
      var sStart = Math.round((W - sTotW) / 2) - 3;
      for (var d = 0; d < st.totalPages; d++) {
        var sd = (d === st.pageIdx) ? 'gj_navDotBtn_on_001.png' : 'gj_navDotBtn_off_001.png';
        Assets.drawSprite(ctx, sd, sStart + d * sDotSp, 228, 6, 6);
      }
    }

    _drawShopDialogOverlay(st);
    ctx.restore();
  }

  /* Cong dich 100% (EndPortalObject): tu 97.5% buc tuong End Wall + glow mau nhan vat truot vao sat mep phai */
  function _drawEndPortal(camX, camY, frame) {
    var pStE = (window.Player && Player.getState) ? Player.getState() : null;
    if (pStE && pStE.finished) return; /* 100% tro di _drawPlayer giu buc tuong + glow + hat lien tuc */
    var meta = (window.LevelManager && LevelManager.getCurrentLevel)
      ? LevelManager.getCurrentLevel() : null;
    var lvlLen = (meta && meta.length) ? meta.length : 21336;
    var pctNow = (camX / lvlLen) * 100;
    if (pctNow < 97.5) return;
    /* Tu 97.5% -> 100%: buc tuong truot tu edgeX+6 vao edgeX-8 (sat mep phai that) */
    var pT = Math.max(0, Math.min(1, (pctNow - 97.5) / 2.5));
    var edgeX = Math.round(W * 0.5 + (W * 0.5) / (camZoom || 1));
    var wallX = Math.round((edgeX + 6) - pT * 14);

    var pEndC1 = '#7dff00';
    if (window.Storage && Storage.getColors) {
      var pcE = Storage.getColors();
      if (pcE && pcE.c1 && pcE.c1.length === 7) pEndC1 = pcE.c1;
    }
    var er1 = parseInt(pEndC1.slice(1, 3), 16) || 125;
    var eg1 = parseInt(pEndC1.slice(3, 5), 16) || 255;
    var eb1 = parseInt(pEndC1.slice(5, 7), 16) || 0;
    var colsE = (window.LevelManager && LevelManager.getColorsAt)
      ? LevelManager.getColorsAt(camX + (GC.PLAYER_X || 104)) : null;
    var gridBorder = (colsE && colsE.bg) ? colsE.bg : '#2e6ee0';

    /* 1. Cot tuong o vuong den vien theo mau nen (EndPortalObject) sat mep phai */
    for (var gy = -60; gy < H + 60; gy += 14) {
      ctx.fillStyle = '#060912';
      ctx.fillRect(wallX, gy, 14, 14);
      ctx.strokeStyle = gridBorder;
      ctx.lineWidth = 1;
      ctx.strokeRect(wallX + 0.5, gy + 0.5, 13, 13);
    }

    /* 2. Luong glow gon mau nhan vat (additive) ngay sat mat trai buc tuong */
    ctx.save();
    try { ctx.globalCompositeOperation = 'lighter'; } catch (eL) {}
    try {
      var beamW = 24 + pT * 10;
      var bg = ctx.createLinearGradient(wallX - beamW, 0, wallX, 0);
      bg.addColorStop(0, 'rgba(' + er1 + ',' + eg1 + ',' + eb1 + ',0)');
      bg.addColorStop(0.50, 'rgba(' + er1 + ',' + eg1 + ',' + eb1 + ',' + (0.28 * pT).toFixed(3) + ')');
      bg.addColorStop(0.84, 'rgba(' + er1 + ',' + eg1 + ',' + eb1 + ',' + (0.72 * pT).toFixed(3) + ')');
      bg.addColorStop(1, 'rgba(255, 255, 245, ' + (0.96 * pT).toFixed(3) + ')');
      ctx.fillStyle = bg;
      ctx.fillRect(wallX - beamW, -50, beamW, H + 100);
    } catch (eB) {}

    /* 3. endEffectPortal.plist: 68 hat vuong mau nhan vat hut 1.4x & rong vao (wallX, H/2) */
    var f = _playAnimTick * 0.76;
    var cyE = Math.round(H * 0.5);
    try {
      ctx.fillStyle = pEndC1;
      for (var pi = 0; pi < 68; pi++) {
        var seed = (pi * 73 + 19);
        var period = 32 + (pi % 5) * 8;
        var prog = ((f * (0.88 + (pi % 3) * 0.20) + seed) % period) / period;
        var ang = Math.PI + (((seed * 41) % 180) - 90) * (Math.PI / 180);
        var maxR = 95 + ((seed * 29) % 85);
        var rad = maxR * (1 - prog) + 4 * prog;
        var px = wallX + Math.cos(ang) * rad * 1.42;
        var py = cyE + Math.sin(ang) * rad * 1.15;
        var sz0 = 3.8 + (pi % 4) * 0.85;
        var sz = sz0 * (1 - prog) + 1.2 * prog;
        ctx.globalAlpha = Math.min(1, prog * 4) * (0.45 + 0.55 * prog) * (0.25 + 0.75 * pT);
        ctx.fillRect(Math.round(px - sz * 0.5), Math.round(py - sz * 0.5), sz, sz);
      }
    } catch (eP) {}
    ctx.restore();
  }

  /* Bang LEVEL COMPLETE! (EndLevelLayer) truot tu tren xuong sau 1.5s showCompleteText (wt >= 248) */
  function _drawEndLevelOverlay(st) {
    var age = Math.max(0, (st.winTicks || 248) - 248);
    var anim = Math.min(1, age / 24);
    var ease = _gdEaseBounceOut(anim);
    var dropY = Math.round(-235 * (1 - ease));

    ctx.fillStyle = 'rgba(0, 0, 0, ' + (0.48 * anim).toFixed(3) + ')';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(0, dropY);

    /* Khung bang GJDropDownLayer */
    _drawDropDownFrame('', true);

    /* Tieu de LEVEL COMPLETE! (hoac PRACTICE COMPLETE!) */
    var isPrac = (window.LevelManager && LevelManager.isPracticeMode && LevelManager.isPracticeMode());
    var titleSpr = isPrac ? 'GJ_practiceComplete_001.png' : 'GJ_levelComplete_001.png';
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, titleSpr, 64, 48, 192, 23);
    } else {
      _logoText(isPrac ? 'PRACTICE COMPLETE!' : 'LEVEL COMPLETE!', W / 2, 60, 16);
    }

    /* Thong so vang: Attempts, Jumps, Time */
    var att = st.attempt || 1;
    var jmp = st.runJumps || 0;
    var sec = Math.floor((st.runTimeTicks || 0) / 60);
    var mm = Math.floor(sec / 60);
    var ss = sec % 60;
    var timeStr = (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;

    _goldTextAligned('Attempts: ' + att, 140, 88, 10, 'center');
    _goldTextAligned('Jumps: ' + jmp, 140, 105, 10, 'center');
    _goldTextAligned('Time: ' + timeStr, 140, 122, 10, 'center');

    /* Ben phai: +Stars & +Orbs */
    var rw = st.winReward || { stars: isPrac ? 0 : 1, orbs: 0 };
    if (rw.stars > 0) {
      _whiteText('+' + rw.stars, 232, 92, 10, 'right');
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_starsIcon_001.png', 236, 84, 15, 15);
      }
    }
    if (rw.orbs > 0) {
      _whiteText('+' + rw.orbs, 232, 120, 10, 'right');
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'currencyOrbIcon_001.png', 236, 113, 14, 14);
      }
    }

    /* 3 Secret Coins o duoi */
    var gotCoins = st.coinsCollected || 0;
    for (var ci = 0; ci < 3; ci++) {
      var cx = 114 + ci * 46;
      var cy = 152;
      if (ci < gotCoins && window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_coinsIcon_001.png', cx - 11, cy - 11, 22, 22);
      } else {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 1.4;
        if (ctx.setLineDash) ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(cx, cy, 11, 0, Math.PI * 2);
        ctx.stroke();
        if (ctx.setLineDash) ctx.setLineDash([]);
        ctx.restore();
        if (window.Assets && Assets.drawSprite) {
          ctx.save();
          ctx.globalAlpha = 0.45;
          Assets.drawSprite(ctx, 'GJ_coinsIcon_gray_001.png', cx - 7, cy - 7, 14, 14);
          ctx.restore();
        }
      }
    }

    /* 2 nut tron o day: Replay (trai) & Menu (phai) */
    var selCol = (window.MenuComplete && MenuComplete.getCol) ? MenuComplete.getCol() : 1;
    if (window.Assets && Assets.drawSprite) {
      var b0 = (selCol === 0) ? 4 : 0;
      var b1 = (selCol === 1) ? 4 : 0;
      Assets.drawSprite(ctx, 'GJ_replayBtn_001.png', 94 - b0 / 2, 176 - b0 / 2, 34 + b0, 34 + b0);
      Assets.drawSprite(ctx, 'GJ_menuBtn_001.png', 192 - b1 / 2, 176 - b1 / 2, 34 + b1, 34 + b1);
    }

    ctx.restore();
  }

  /* ================================================================ */
  /*  CREATOR LAYER, LEVEL SEARCH LAYER & LEVEL BROWSER LAYER         */
  /* ================================================================ */

  function _drawGDBlueBgAndCorners(showBack) {
    try {
      var bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#0056d6');
      bg.addColorStop(1, '#002c88');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
    } catch (e) {
      ctx.fillStyle = '#0042b0';
      ctx.fillRect(0, 0, W, H);
    }
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'GJ_sideArt_001.png', 0, H - 36, 36, 36, false);
      Assets.drawSprite(ctx, 'GJ_sideArt_001.png', W - 36, H - 36, 36, 36, true);
      _drawSpriteFlipY('GJ_sideArt_001.png', 0, 0, 36, 36, false, true);
      if (showBack) {
        Assets.drawSprite(ctx, 'GJ_arrow_03_001.png', 6, 4, 19, 23);
      }
    }
  }

  function _drawCreatorCellIcon(key, cx, cy) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = '#000000';
    if (key === 'create') {
      /* Bua & Co le xanh ngoc */
      ctx.strokeStyle = '#000000';
      ctx.fillStyle = '#00e5ff';
      ctx.save(); ctx.rotate(-0.7);
      ctx.fillRect(-10, -2, 20, 4); ctx.strokeRect(-10, -2, 20, 4);
      ctx.fillRect(-10, -5, 6, 10); ctx.strokeRect(-10, -5, 6, 10);
      ctx.restore();
      ctx.save(); ctx.rotate(0.7);
      ctx.fillRect(-10, -2, 20, 4); ctx.strokeRect(-10, -2, 20, 4);
      ctx.beginPath(); ctx.arc(9, 0, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    } else if (key === 'saved') {
      /* Thu muc vang + mui ten xanh */
      ctx.fillStyle = '#ffbe20';
      ctx.fillRect(-10, -5, 8, 4); ctx.strokeRect(-10, -5, 8, 4);
      ctx.fillRect(-10, -2, 20, 12); ctx.strokeRect(-10, -2, 20, 12);
      ctx.fillStyle = '#38e0ff';
      ctx.beginPath(); ctx.arc(6, -6, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (key === 'scores') {
      /* Buc vinh quang 1-2-3 + cup vang */
      ctx.fillStyle = '#28d8ff';
      ctx.fillRect(-11, 2, 7, 8); ctx.strokeRect(-11, 2, 7, 8);
      ctx.fillRect(-4, -3, 8, 13); ctx.strokeRect(-4, -3, 8, 13);
      ctx.fillRect(4, 4, 7, 6); ctx.strokeRect(4, 4, 7, 6);
      ctx.fillStyle = '#ffd200';
      ctx.fillRect(-3, -9, 6, 5); ctx.strokeRect(-3, -9, 6, 5);
    } else if (key === 'quests') {
      /* Cuon giay nhiem vu */
      ctx.fillStyle = '#f2c17e';
      ctx.fillRect(-8, -8, 16, 17); ctx.strokeRect(-8, -8, 16, 17);
      ctx.fillStyle = '#a06020';
      ctx.fillRect(-5, -4, 10, 1.6);
      ctx.fillRect(-5, 0, 8, 1.6);
      ctx.fillRect(-5, 4, 9, 1.6);
    } else if (key === 'versus') {
      /* 2 thanh kiem bat cheo */
      ctx.fillStyle = '#888888';
      ctx.save(); ctx.rotate(-0.7); ctx.fillRect(-11, -1.5, 22, 3); ctx.strokeRect(-11, -1.5, 22, 3); ctx.restore();
      ctx.save(); ctx.rotate(0.7); ctx.fillRect(-11, -1.5, 22, 3); ctx.strokeRect(-11, -1.5, 22, 3); ctx.restore();
    } else if (key === 'themap') {
      ctx.fillStyle = '#888888';
      ctx.fillRect(-10, -7, 20, 14); ctx.strokeRect(-10, -7, 20, 14);
    } else if (key === 'daily') {
      /* Vuong mien vang do */
      ctx.fillStyle = '#ffd200';
      ctx.beginPath();
      ctx.moveTo(-10, 6); ctx.lineTo(-11, -5); ctx.lineTo(-5, 0); ctx.lineTo(0, -8);
      ctx.lineTo(5, 0); ctx.lineTo(11, -5); ctx.lineTo(10, 6); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e02020';
      ctx.fillRect(-7, 2, 14, 4);
    } else if (key === 'weekly') {
      /* Vuong mien bac den mat xanh */
      ctx.fillStyle = '#404854';
      ctx.beginPath();
      ctx.moveTo(-10, 6); ctx.lineTo(-10, -5); ctx.lineTo(-4, -1); ctx.lineTo(0, -8);
      ctx.lineTo(4, -1); ctx.lineTo(10, -5); ctx.lineTo(10, 6); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#38e8ff';
      ctx.fillRect(-6, 1, 4, 2.5); ctx.fillRect(2, 1, 4, 2.5);
    } else if (key === 'event') {
      /* Mat quai tim mat vang */
      ctx.fillStyle = '#803090';
      ctx.beginPath(); ctx.arc(0, 1, 9, Math.PI, 0); ctx.lineTo(9, 6); ctx.lineTo(-9, 6); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffe030';
      ctx.fillRect(-6, 0, 4, 3); ctx.fillRect(2, 0, 4, 3);
    } else if (key === 'gauntlets') {
      /* Dao dung nham */
      ctx.fillStyle = '#383842';
      ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(0, -9); ctx.lineTo(10, 0); ctx.lineTo(5, 9); ctx.lineTo(-5, 9); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff6a00';
      ctx.beginPath(); ctx.arc(0, 1, 3.5, 0, Math.PI * 2); ctx.fill();
    } else if (key === 'featured') {
      /* Ngoi sao vang */
      ctx.fillStyle = '#ffd200';
      ctx.beginPath();
      for (var i = 0; i < 10; i++) {
        var ang = -Math.PI / 2 + i * Math.PI / 5;
        var rr = (i % 2 === 0) ? 10 : 4.5;
        if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (key === 'lists') {
      /* Quyen sach do */
      ctx.fillStyle = '#a84228';
      ctx.fillRect(-8, -9, 16, 18); ctx.strokeRect(-8, -9, 16, 18);
      ctx.fillStyle = '#20a8ff';
      ctx.beginPath(); ctx.arc(0, -1, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (key === 'paths') {
      /* 3 ngoc luc giac */
      ctx.fillStyle = '#38d8ff'; ctx.fillRect(-10, -5, 6, 10); ctx.strokeRect(-10, -5, 6, 10);
      ctx.fillStyle = '#7dff00'; ctx.fillRect(4, -5, 6, 10); ctx.strokeRect(4, -5, 6, 10);
      ctx.fillStyle = '#ffbe18'; ctx.fillRect(-4, -7, 8, 14); ctx.strokeRect(-4, -7, 8, 14);
    } else if (key === 'mappacks') {
      /* 3 thu muc nhieu mau */
      ctx.fillStyle = '#ff68b4'; ctx.fillRect(-10, -6, 9, 8); ctx.strokeRect(-10, -6, 9, 8);
      ctx.fillStyle = '#40d0ff'; ctx.fillRect(1, -6, 9, 8); ctx.strokeRect(1, -6, 9, 8);
      ctx.fillStyle = '#ffd250'; ctx.fillRect(-5, -1, 10, 9); ctx.strokeRect(-5, -1, 10, 9);
    } else if (key === 'search') {
      /* Kinh lup xanh ngoc */
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(3, 3); ctx.lineTo(10, 10); ctx.stroke();
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(3, 3); ctx.lineTo(10, 10); ctx.stroke();
      ctx.fillStyle = 'rgba(0,229,255,0.45)';
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(-2, -2, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function _drawCreator() {
    var st = (window.MenuCreator && MenuCreator.getState) ? MenuCreator.getState() : { grid: [], row: 2, col: 4 };
    _drawGDBlueBlueBgAndFrame(true);

    var frNow = (typeof frame !== 'undefined') ? frame : 0;
    /* Goc tren phai: Vault of Secrets (Lock + 50 Diamond khi khoa, GJ_lock_open khi >= 50 Diamonds, focus duoc) */
    var vaultPulse = st.focusVault ? (Math.sin(frNow * 0.14) * 1.4 + 2) : 0;
    if (window.Assets && Assets.drawSprite) {
      if (st.vaultUnlocked) {
        var vlW = 16 + vaultPulse, vlH = 21 + vaultPulse;
        var vlX = W - 25 - vaultPulse / 2, vlY = 6 - vaultPulse / 2;
        if (!Assets.drawSprite(ctx, 'GJ_lock_open_001.png', vlX, vlY, vlW, vlH)) {
          Assets.drawSprite(ctx, 'GJ_lock_001.png', vlX, vlY, vlW, vlH);
        }
        if (st.focusVault) {
          ctx.strokeStyle = '#ffff00'; ctx.lineWidth = 1.6;
          _roundRect(vlX - 2, vlY - 2, vlW + 4, vlH + 4, 4); ctx.stroke();
        }
      } else {
        var lkW = 13 + vaultPulse, lkH = 16 + vaultPulse;
        var lkX = W - 24 - vaultPulse / 2, lkY = 5 - vaultPulse / 2;
        Assets.drawSprite(ctx, 'GJ_lockGray_001.png', lkX, lkY, lkW, lkH);
        _whiteText('50', W - 21, 27, 6.5, 'right');
        Assets.drawSprite(ctx, 'GJ_diamondsIcon_001.png', W - 18, 23, 9, 9);
        if (st.focusVault) {
          ctx.strokeStyle = '#ffff00'; ctx.lineWidth = 1.6;
          _roundRect(W - 35, 3, 30, 31, 4); ctx.stroke();
        }
      }
    }

    /* Goc duoi phai: Cua tim Demon Guardian / Keymaster (closed khi < 5 keys, open khi da mo khoa) */
    var doorPulse = st.focusDoor ? (Math.sin(frNow * 0.14) * 1.5 + 2) : 0;
    if (window.Assets && Assets.drawSprite) {
      var drSpr = st.treasureUnlocked ? 'secretDoorBtn2_open_001.png' : 'secretDoorBtn2_closed_001.png';
      var drW = (st.treasureUnlocked ? 25 : 21) + doorPulse, drH = 27 + doorPulse;
      var drX = W - (st.treasureUnlocked ? 30 : 27) - doorPulse / 2, drY = H - 31 - doorPulse / 2;
      if (!Assets.drawSprite(ctx, drSpr, drX, drY, drW, drH)) {
        Assets.drawSprite(ctx, 'secretDoorBtn2_closed_001.png', drX, drY, drW, drH);
      }
      if (st.focusDoor) {
        ctx.strokeStyle = '#ffff00';
        ctx.lineWidth = 1.6;
        _roundRect(drX - 1.5, drY - 1.5, drW + 3, drH + 3, 4);
        ctx.stroke();
      }
    }

    var creatorSprites = {
      create: 'GJ_createBtn_001.png',
      saved: 'GJ_savedBtn_001.png',
      scores: 'GJ_highscoreBtn_001.png',
      quests: 'GJ_challengeBtn_001.png',
      versus: 'GJ_versusBtn_001.png',
      themap: 'GJ_mapBtn_001.png',
      daily: 'GJ_dailyBtn_001.png',
      weekly: 'GJ_weeklyBtn_001.png',
      event: 'GJ_eventBtn_001.png',
      gauntlets: 'GJ_gauntletsBtn_001.png',
      featured: 'GJ_featuredBtn_001.png',
      lists: 'GJ_listsBtn_001.png',
      paths: 'GJ_pathsBtn_001.png',
      mappacks: 'GJ_mapPacksBtn_001.png',
      search: 'GJ_searchBtn_001.png'
    };

    /* Luoi 5x3 = 15 nut dung sprite goc GD (giu dung ti le vuong 1:1) */
    var pulse = Math.sin((typeof frame !== 'undefined' ? frame : 0) * 0.12) * 1.2;
    for (var r = 0; r < st.grid.length; r++) {
      for (var c = 0; c < st.grid[r].length; c++) {
        var item = st.grid[r][c];
        var bx = 35 + c * 52;
        var by = 36 + r * 58;
        var bw = 46, bh = 46;
        var isSel = (!st.focusDoor && !st.focusVault && !st.pathsOpen && !st.keymasterDialog && !(st.quests && st.quests.open) && !(st.vault && st.vault.open) && !(st.treasure && st.treasure.open) && r === st.row && c === st.col);
        var bon = isSel ? (3.5 + pulse) : 0;
        var rx = bx - bon / 2, ry = by - bon / 2, rw = bw + bon, rh = bh + bon;
        var spr = creatorSprites[item.key];
        if (spr && window.Assets && Assets.drawSprite && Assets.drawSprite(ctx, spr, rx, ry, rw, rh)) {
          if (item.locked) {
            ctx.fillStyle = 'rgba(30, 30, 30, 0.55)';
            _roundRect(rx + 1, ry + 1, rw - 2, rh - 2, 4);
            ctx.fill();
          }
          if (isSel) {
            ctx.strokeStyle = '#ffff00';
            ctx.lineWidth = 1.6;
            _roundRect(rx - 1, ry - 1, rw + 2, rh + 2, 5);
            ctx.stroke();
          }
        } else {
          _drawGDRoundBtn(rx, ry, rw, rh, '#b8f818', '#4fa800', isSel);
          _drawCreatorCellIcon(item.key, rx + rw / 2, ry + rh * 0.40);
          _whiteText(item.label, rx + rw / 2, ry + rh - 9, 5.4, 'center');
        }
      }
    }

    /* Overlay Paths of Power (GJPathsLayer -- vong tron da + 10 bieu tuong Path) */
    if (st.pathsOpen) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.fillRect(0, 0, W, H);
      var pcx = W / 2, pcy = 122, pDiam = 176;
      if (!(window.Assets && Assets.drawSprite && Assets.drawSprite(ctx, 'pathSelectBG_001.png', pcx - pDiam / 2, pcy - pDiam / 2, pDiam, pDiam))) {
        ctx.fillStyle = '#6c7288';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(pcx, pcy, pDiam / 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      /* Nut X close goc tren trai vong tron */
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_closeBtn_001.png', pcx - 94, pcy - 102, 26, 26);
        /* Tieu de PATHS OF POWER o giua vong tron */
        if (!Assets.drawSprite(ctx, 'label_paths_001.png', pcx - 36, pcy - 26, 72, 18)) {
          _goldTextAligned('PATHS', pcx, pcy - 16, 10, 'center');
        }
        if (!Assets.drawSprite(ctx, 'label_of_001.png', pcx - 13, pcy - 6, 26, 13)) {
          _goldTextAligned('OF', pcx, pcy + 1, 7.5, 'center');
        }
        if (!Assets.drawSprite(ctx, 'label_power_001.png', pcx - 38, pcy + 10, 76, 18)) {
          _goldTextAligned('POWER', pcx, pcy + 19, 10, 'center');
        }
      }
      /* 10 Path emblems xung quanh vong tron (pathIcon_01..10_001.png + khoa) */
      var ringR = 80;
      for (var pi = 0; pi < 10; pi++) {
        var ang = -Math.PI / 2 + pi * (Math.PI * 2 / 10);
        var hx = pcx + Math.cos(ang) * ringR;
        var hy = pcy + Math.sin(ang) * ringR;
        var pSel = (pi === (st.pathsSel || 0));
        var pSz = pSel ? 34 : 30;
        var pNameSpr = 'pathIcon_' + (pi + 1 < 10 ? '0' : '') + (pi + 1) + '_001.png';
        ctx.save();
        if (!pSel) ctx.globalAlpha = 0.85;
        if (!(window.Assets && Assets.drawSprite && Assets.drawSprite(ctx, pNameSpr, hx - pSz / 2, hy - pSz / 2, pSz, pSz))) {
          ctx.fillStyle = '#484c58';
          ctx.strokeStyle = '#000'; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(hx, hy, pSz * 0.45, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        /* Lop phu toi + o khoa xam (locked path) */
        ctx.fillStyle = 'rgba(20, 22, 28, 0.55)';
        ctx.beginPath(); ctx.arc(hx, hy, pSz * 0.36, 0, Math.PI * 2); ctx.fill();
        if (window.Assets && Assets.drawSprite) {
          Assets.drawSprite(ctx, 'GJ_lockGray_001.png', hx - 6.5, hy - 7.5, 13, 15);
        }
        if (pSel) {
          ctx.strokeStyle = '#ffff00';
          ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.arc(hx, hy, pSz * 0.52, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
      }
      if (st.pathNames && st.pathNames[st.pathsSel || 0]) {
        _whiteText('Path of ' + st.pathNames[st.pathsSel || 0], W / 2, H - 10, 6.8, 'center');
      }
    }

    /* Overlay Quests (ChallengesPage + ChallengeNode -- lay tu getGJChallenges.php) */
    if (st.quests && st.quests.open) {
      _drawCreatorQuestsOverlay(st.quests);
    }

    /* Overlay Vault of Secrets (SecretLayer2) */
    if (st.vault && st.vault.open) {
      _drawVaultOfSecretsOverlay(st.vault);
    }

    /* Overlay Treasure Room (SecretRewardsLayer) */
    if (st.treasure && st.treasure.open) {
      _drawTreasureRoomOverlay(st.treasure);
    }

    /* Overlay DialogLayer The Keymaster (truot + nay ElasticOut khi vao, truot mo khi ra) */
    if (st.keymasterDialog) {
      _drawGDDialogLayer({
        ticks: st.keymasterDialog.ticks || 0,
        side: st.keymasterDialog.side || 2,
        instant: !!st.keymasterDialog.instant,
        closing: !!st.keymasterDialog.closing,
        closeTicks: st.keymasterDialog.closeTicks || 0,
        portraitSprite: 'dialogIcon_002.png',
        speaker: st.keymasterDialog.speaker || 'The Keymaster',
        text: st.keymasterDialog.text || 'Bring me <cy>5</c> <cg>keys</c>,<d020>\nand I will let you pass.'
      });
    }

    if (st.toast && !st.pathsOpen && !st.keymasterDialog) {
      _whiteText(st.toast, W / 2, H - 12, 6.8, 'center');
    }

    /* CCTransitionFade(0.5s) khi vao / ra Vault of Secrets & Treasure Room */
    if (st.fadeAlpha > 0.005) {
      ctx.fillStyle = 'rgba(0, 0, 0, ' + st.fadeAlpha.toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
    }
  }

  /* Vault of Secrets (SecretLayer2) UI chuan libcocos2dcpp.so 0x942208 + SecretSheet.png */
  function _drawVaultOfSecretsOverlay(vs) {
    var frV = (typeof frame !== 'undefined') ? frame : 0;
    /* Nen gradient xanh duong dam cua SecretLayer2 (rgb(0,50,120) tren GJ_gradientBG) */
    var bgG = ctx.createLinearGradient(0, 0, 0, H);
    bgG.addColorStop(0, '#001c4d');
    bgG.addColorStop(0.5, '#003278');
    bgG.addColorStop(1, '#001438');
    ctx.fillStyle = bgG;
    ctx.fillRect(0, 0, W, H);

    /* Nut Back goc tren trai */
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'GJ_arrow_03_001.png', 10, 8, 17, 21);
    }

    /* Tieu de vang: Vault of Secrets (goldFont.fnt) */
    _goldTextAligned('Vault of Secrets', W / 2, 20, 11.2, 'center');

    /* Cau noi cua The Keymaster (bigFont.fnt giong SecretLayer2::init) */
    var msgTxt = vs.msg || 'I have heard about you';
    var msgSz = msgTxt.length > 36 ? 5.2 : (msgTxt.length > 26 ? 6.0 : 6.8);
    if (window.Assets && Assets.drawBMText && vs.msgCol && vs.msgCol !== '#ffffff') {
      Assets.drawBMText(ctx, 'bigFont.png', msgTxt, W / 2, 46, msgSz, 'center', vs.msgCol);
    } else {
      _whiteText(msgTxt, W / 2, 46, msgSz, 'center');
    }

    /* O nhap ma bi mat toi mo (square02b_small tint den opacity 120) */
    var ibX = 77, ibY = 66, ibW = 166, ibH = 26;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    _roundRect(ibX, ibY, ibW, ibH, 6);
    ctx.fill();
    var hasIn = vs.input && vs.input.length > 0;
    var blink = (Math.floor(frV / 22) % 2 === 0) ? '|' : '';
    if (hasIn) {
      _whiteText(vs.input + blink, W / 2, ibY + 13, 7.6, 'center');
    } else {
      ctx.save();
      ctx.globalAlpha = 0.55;
      _whiteText('...', W / 2, ibY + 14, 7.6, 'center');
      ctx.restore();
    }

    /* Nut The Keymaster chuan SecretSheet.png: GJ_secretLock2_2 (o khoa duoi) + GJ_secretLock2 (mat Keymaster mat xanh cyan tren) */
    var shX = vs.shake ? Math.sin(vs.shake * 1.9) * 3 : 0;
    var bobY = Math.sin(frV * 0.08) * 1.6;
    var lkCx = W / 2 + shX, lkCy = 148 + bobY;
    if (window.Assets && Assets.drawSprite) {
      /* Than khoa xam duoi cam Keymaster (GJ_secretLock2_2_001.png 37x44) */
      Assets.drawSprite(ctx, 'GJ_secretLock2_2_001.png', lkCx - 16, lkCy + 14, 32, 34);
      /* Mat Keymaster mat xanh duong phat sang (GJ_secretLock2_001.png 70x72) */
      if (!Assets.drawSprite(ctx, 'GJ_secretLock2_001.png', lkCx - 30, lkCy - 32, 60, 62)) {
        Assets.drawSprite(ctx, 'dialogIcon_002.png', lkCx - 24, lkCy - 26, 48, 50);
      }
    }

    /* Nut The Challenge ben trai (chi hien ra khi nhap "thechallenge") */
    if (vs.challengeShown) {
      _whiteText('The', 56, 114, 6.2, 'center');
      _whiteText('Challenge', 56, 125, 6.2, 'center');
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_playBtn2_001.png', 36, 134, 40, 40);
      }
      _whiteText('200', 52, 184, 5.8, 'right');
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_diamondsIcon_001.png', 55, 179, 9, 9);
      }
    }

    /* Canh cua go Chamber of Time goc duoi phai (secretDoor_closed_001.png tu SecretSheet.png) */
    if (window.Assets && Assets.drawSprite) {
      if (!Assets.drawSprite(ctx, 'secretDoor_closed_001.png', W - 36, H - 46, 28, 36)) {
        Assets.drawSprite(ctx, 'secretDoorBtn_closed_001.png', W - 34, H - 46, 26, 36);
      }
    }
  }

  /* Treasure Room (SecretRewardsLayer) UI chuan libcocos2dcpp.so 0xa62320 + TreasureRoomSheet.png */
  function _drawTreasureRoomOverlay(tr) {
    var frT = (typeof frame !== 'undefined') ? frame : 0;
    var tier = (tr.tiers && tr.tiers[tr.tier]) ? tr.tiers[tr.tier] : { cost: 1, count: 8, title: '1 Key Chests', closed: 'chest_01_02_001.png', open: 'chest_01_04_001.png' };

    /* Mau nen tung trang dung theo SecretRewardsLayer::getPageColor (0xa60a98) */
    var tierBgs = [
      ['#241446', '#462478'],
      ['#2c1042', '#4b1b6e'],
      ['#0e1f46', '#193278'],
      ['#36140c', '#64281b']
    ];
    var bgPair = tierBgs[tr.tier % tierBgs.length];
    var tGrad = ctx.createLinearGradient(0, 0, 0, H);
    tGrad.addColorStop(0, bgPair[0]);
    tGrad.addColorStop(0.82, bgPair[1]);
    tGrad.addColorStop(1, '#120820');
    ctx.fillStyle = tGrad;
    ctx.fillRect(0, 0, W, H);

    /* Mang nhen 2 goc tren (treasureRoomSpiderweb_001.png) */
    if (window.Assets && Assets.drawSprite) {
      ctx.save();
      ctx.globalAlpha = 0.28;
      Assets.drawSprite(ctx, 'treasureRoomSpiderweb_001.png', 0, 0, 44, 44, true);
      Assets.drawSprite(ctx, 'treasureRoomSpiderweb_001.png', W - 44, 0, 44, 44, false);
      ctx.restore();
    }

    /* San da ham chau bau phia duoi (treasureRoomGround_001.png) */
    if (!(window.Assets && Assets.drawSprite && Assets.drawSprite(ctx, 'treasureRoomGround_001.png', 0, H - 22, W, 22))) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.fillRect(0, H - 22, W, 22);
    }

    /* Day treo Shop (shopRope2..5) + Nut Back */
    if (window.Assets && Assets.drawSprite) {
      var ropeSpr = 'shopRope' + (2 + (tr.tier % 4)) + '_001.png';
      Assets.drawSprite(ctx, ropeSpr, W - 44, -2, 22, 30);
      Assets.drawSprite(ctx, 'GJ_arrow_03_001.png', 10, 8, 17, 21);
    }

    /* Tieu de chinh goc: THE TREASURE ROOM (treasureRoomLabel_001.png) */
    if (!(window.Assets && Assets.drawSprite && Assets.drawSprite(ctx, 'treasureRoomLabel_001.png', W / 2 - 96, 7, 192, 21))) {
      _goldTextAligned('THE TREASURE ROOM', W / 2, 16, 10.5, 'center');
    }

    /* Nhan Tier + gia key goc (tier1/tier2label + chest_03..06_price_001.png) */
    var priceSprs = ['chest_03_price_001.png', 'chest_04_price_001.png', 'chest_05_price_001.png', 'chest_06_price_001.png'];
    var tierPriceSpr = priceSprs[tr.tier % priceSprs.length];
    if (window.Assets && Assets.drawSprite) {
      var tLbl = (tr.tier < 2) ? 'tier1label_001.png' : 'tier2label_001.png';
      Assets.drawSprite(ctx, tLbl, W / 2 - 54, 31, 46, 16);
      Assets.drawSprite(ctx, tierPriceSpr, W / 2 + 2, 33, 44, 13);
    }

    /* HUD goc tren phai: Demon Keys (GJ_bigKey_001.png) -- an khi dang mo ruong RewardUnlockLayer de khong de bo dem Orbs/Diamonds/Shards */
    if (!tr.popup) {
      _whiteText(String(tr.keys || 0), W - 26, 44, 6.8, 'right');
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_bigKey_001.png', W - 23, 38, 19, 11);
      }
    }

    /* Mui ten chuyen trang tier trai / phai */
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'GJ_arrow_01_001.png', 8, 116, 15, 20, false);
      Assets.drawSprite(ctx, 'GJ_arrow_01_001.png', W - 23, 116, 15, 20, true);
    }

    /* Luoi Ruong Demon tren be da chestPlatform_01_001.png (truot ngang khi doi trang) */
    var cols = (tier.count > 4) ? 4 : tier.count;
    var rows = Math.ceil(tier.count / cols);
    var startX = (W - cols * 64) / 2 + 32 + (tr.slideX || 0);
    var startY = (rows === 1) ? 134 : 96;
    var openedCnt = 0;

    for (var ci = 0; ci < tier.count; ci++) {
      var cr = Math.floor(ci / cols);
      var cc = ci % cols;
      var cx = startX + cc * 64;
      var cy = startY + cr * 68;
      var cKey = tier.cost + '_' + ci;
      var isOpened = !!(tr.openedMap && tr.openedMap[cKey]);
      if (isOpened) openedCnt++;
      var isSel = (ci === (tr.sel || 0) && !tr.popup);
      var isAnim = !!(tr.anim && tr.anim.tier === tr.tier && tr.anim.idx === ci);
      var shakeDx = isAnim ? Math.sin(tr.anim.ticks * 1.8) * 3 : 0;

      /* Be da duoi ruong (chestPlatform_01_001.png) + bong */
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'chestPlatform_01_001.png', cx - 26, cy + 12, 52, 11);
        Assets.drawSprite(ctx, 'chest_shadow_001.png', cx - 20, cy + 10, 40, 6);
      }
      if (isSel) {
        ctx.strokeStyle = '#ffff00';
        ctx.lineWidth = 1.6;
        _roundRect(cx - 27, cy - 21, 54, 46, 6);
        ctx.stroke();
      }
      var spr = isOpened ? tier.open : tier.closed;
      var cw = isOpened ? 40 : 38;
      var ch = isOpened ? 21 : 30;
      var cyDraw = isOpened ? (cy - 5) : (cy - 15);
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, spr, cx - cw / 2 + shakeDx, cyDraw, cw, ch);
      }
      if (!isOpened) {
        if (!(window.Assets && Assets.drawSprite && Assets.drawSprite(ctx, tierPriceSpr, cx - 18, cy + 23, 36, 11))) {
          _whiteText(String(tier.cost), cx - 2, cy + 27, 5.2, 'right');
        }
      } else {
        _chatText('OPENED', cx, cy + 28, 4.8, 'center', '#70ff80');
      }
    }

    /* Bo dem ruong da mo + trang hien tai tren san da */
    _whiteText(openedCnt + ' / ' + tier.count, W / 2, H - 13, 6.2, 'center');
    for (var pi = 0; pi < tr.tiers.length; pi++) {
      ctx.fillStyle = (pi === tr.tier) ? '#ffffff' : 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(W / 2 - 15 + pi * 10, H - 4, (pi === tr.tier) ? 2.4 : 1.7, 0, Math.PI * 2);
      ctx.fill();
    }

    /* Hieu ung mo ruong RewardUnlockLayer (dung chung voi Daily Rewards: roi -> rung -> bung sang -> hat bay len HUD -> nut CLAIM) */
    if (tr.popup) {
      _drawRewardUnlockOverlay(tr.popup, true);
    }
  }

  /* Shared RewardUnlockLayer animation (chestType 1..4) dung cho ca Daily Rewards lan Treasure Room */
  function _drawRewardUnlockOverlay(rb, withDimBg) {
    if (!rb) return;
    var rt = rb.ticks || 0;
    var closing = !!rb.closing;
    var closeT = closing ? Math.min(1, (rb.closeTicks || 0) / 10) : 0;
    var enterT = Math.min(1, rt / 12);
    var popBoxSc = closing
      ? (1 - 0.35 * (closeT * closeT))
      : (0.45 + 0.55 * _gdEaseElasticOut(enterT, 0.72));
    var boxAlpha = closing ? Math.max(0, 1 - closeT) : Math.min(1, rt / 5);

    if (withDimBg) {
      var dimA = closing ? (0.58 * (1 - closeT)) : Math.min(0.58, (rt / 10) * 0.58);
      ctx.fillStyle = 'rgba(0, 0, 0, ' + dimA.toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    var cNum = Math.max(1, Math.min(4, Number(rb.chestType) || 1));
    var cPref = 'chest_0' + cNum + '_';
    var isBig = (cNum >= 2);
    var fX = 44, fY = 22, fW = 232, fH_box = 188;

    ctx.save();
    if (boxAlpha < 0.99) ctx.globalAlpha = boxAlpha;
    if (Math.abs(popBoxSc - 1) > 0.002) {
      ctx.translate(W / 2, H / 2);
      ctx.scale(popBoxSc, popBoxSc);
      ctx.translate(-W / 2, -H / 2);
    }

    var rbDrawn = false;
    if (window.Assets && Assets.draw9Slice) {
      rbDrawn = Assets.draw9Slice(ctx, 'GJ_square02-hd.png', fX, fY, fW, fH_box, 28, 10);
    }
    if (!rbDrawn) {
      ctx.fillStyle = '#283593';
      ctx.fillRect(fX + 1, fY + 1, fW - 2, fH_box - 2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(fX + 1, fY + 1, fW - 2, fH_box - 2);
    }
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'rewardCorner_001.png', fX + 1, fY + fH_box - 27, 26, 26, false);
      Assets.drawSprite(ctx, 'rewardCorner_001.png', fX + fW - 27, fY + fH_box - 27, 26, 26, true);
      _drawSpriteFlipY('rewardCorner_001.png', fX + 1, fY + 1, 26, 26, false, true);
      _drawSpriteFlipY('rewardCorner_001.png', fX + fW - 27, fY + 1, 26, 26, true, true);
    }

    var cx = W / 2;
    var floorY = 148;
    var dropY = floorY;
    var sqX = 1.0, sqY = 1.0;
    var shakeX = 0, shakeY = 0, shakeRot = 0;

    /* Phase 1 (rt 0..24): Ruong roi tu tren xuong roi nay nhe 2 nhip */
    if (rt < 11) {
      var dt0 = rt / 11;
      dropY = 34 + (floorY - 34) * (dt0 * dt0);
      sqX = 0.94; sqY = 1.06;
    } else if (rt < 18) {
      var bt1 = (rt - 11) / 7;
      dropY = floorY - Math.sin(bt1 * Math.PI) * 14;
      if (rt < 13) { sqX = 1.12; sqY = 0.88; }
      else { sqX = 0.97; sqY = 1.03; }
    } else if (rt < 24) {
      var bt2 = (rt - 18) / 6;
      dropY = floorY - Math.sin(bt2 * Math.PI) * 4.5;
      if (rt === 18) { sqX = 1.06; sqY = 0.94; }
    } else if (rt < 42) {
      /* Phase 2 (rt 24..42): Dung yen 1 nhip roi rung manh dan truoc khi bung mo */
      if (rt >= 27) {
        var shP = (rt - 27) / 15;
        var amp = 1.2 + shP * 3.2;
        shakeX = Math.sin(rt * 2.7) * amp;
        shakeY = Math.cos(rt * 3.4) * (amp * 0.45);
        shakeRot = Math.sin(rt * 2.4) * (0.04 + shP * 0.06);
        sqX = 1.0 + shP * 0.08 * Math.sin(rt * 1.9);
        sqY = 1.0 + shP * 0.08 * Math.cos(rt * 1.9);
      }
    } else if (rt < 46) {
      sqX = 1.14; sqY = 0.88;
    }

    /* Bong den oval duoi day ruong */
    if (window.Assets && Assets.drawSprite) {
      var shScale = (rt < 11) ? (0.45 + 0.55 * (rt / 11)) : Math.max(0.78, 1 - (floorY - dropY) * 0.012);
      var shW = (isBig ? 78 : 68) * shScale;
      var shH = (isBig ? 12 : 10) * shScale;
      Assets.drawSprite(ctx, 'chest_shadow_001.png', cx - shW / 2, floorY + 12 - shH / 2, shW, shH);
    }

    /* Ve Ruong (dong -> he mo -> bung mo voi luong sang & hat sang bay len) */
    if (window.Assets && Assets.drawSprite) {
      var baseW = isBig ? 76 : 64;
      var baseH = isBig ? 62 : 52;
      var bw = baseW * sqX;
      var bh = baseH * sqY;
      if (rt < 42) {
        ctx.save();
        ctx.translate(cx + shakeX, dropY + 14 + shakeY - bh / 2);
        if (shakeRot) ctx.rotate(shakeRot);
        Assets.drawSprite(ctx, cPref + '02_001.png', -bw / 2, -bh / 2, bw, bh);
        ctx.restore();
      } else if (rt < 45) {
        Assets.drawSprite(ctx, cPref + '03_001.png', cx - bw / 2, floorY + 14 - bh, bw, bh);
        Assets.drawSprite(ctx, cPref + '03_glow_001.png', cx - bw * 0.65, floorY + 14 - bh * 0.72, bw * 1.3, 20);
      } else {
        var openBack = cPref + '04_back_001.png';
        var openFront = cPref + '04_001.png';
        var frontW = baseW;
        var frontH = isBig ? 34 : 28;
        var backW = baseW * 0.90;
        var backH = isBig ? 38 : 30;
        var frontY = floorY + 14 - frontH;
        var backY = frontY - backH + 5;

        /* 1. Nap ruong mo phia sau */
        Assets.drawSprite(ctx, openBack, cx - backW / 2, backY, backW, backH);

        /* 2. Luong anh sang & 5 tia sang toa len tu ben trong long ruong */
        try {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          var cR = 255, cG = 195, cB = 25;
          var coneGrd = ctx.createLinearGradient(cx, frontY + 4, cx, backY - 12);
          coneGrd.addColorStop(0, 'rgba(255, 255, 200, 0.95)');
          coneGrd.addColorStop(0.45, 'rgba(' + cR + ',' + cG + ',' + cB + ', 0.65)');
          coneGrd.addColorStop(1, 'rgba(' + cR + ',' + cG + ',' + cB + ', 0)');
          ctx.fillStyle = coneGrd;
          ctx.beginPath();
          ctx.moveTo(cx - backW * 0.42, frontY + 3);
          ctx.lineTo(cx + backW * 0.42, frontY + 3);
          ctx.lineTo(cx + backW * 0.62, backY - 10);
          ctx.lineTo(cx - backW * 0.62, backY - 10);
          ctx.closePath();
          ctx.fill();

          var rayAngles = [-0.55, -0.28, 0, 0.28, 0.55];
          for (var ryi = 0; ryi < rayAngles.length; ryi++) {
            var rAng = -Math.PI / 2 + rayAngles[ryi] + Math.sin(rt * 0.05 + ryi) * 0.04;
            var rLen = 42 + (ryi % 2) * 10;
            var rGrd = ctx.createLinearGradient(cx, frontY + 2, cx + Math.cos(rAng) * rLen, frontY + 2 + Math.sin(rAng) * rLen);
            rGrd.addColorStop(0, 'rgba(255, 255, 190, 0.42)');
            rGrd.addColorStop(1, 'rgba(' + cR + ',' + cG + ',' + cB + ', 0)');
            ctx.fillStyle = rGrd;
            ctx.beginPath();
            ctx.moveTo(cx, frontY + 4);
            ctx.lineTo(cx + Math.cos(rAng - 0.11) * rLen, frontY + 4 + Math.sin(rAng - 0.11) * rLen);
            ctx.lineTo(cx + Math.cos(rAng + 0.11) * rLen, frontY + 4 + Math.sin(rAng + 0.11) * rLen);
            ctx.closePath();
            ctx.fill();
          }

          for (var spi = 0; spi < 12; spi++) {
            var spProg = ((rt * 0.035 + spi * 0.19) % 1);
            var spX = cx + (((spi * 47) % 100) / 100 - 0.5) * (backW * 0.9);
            var spY = frontY + 2 - spProg * (backH + 10);
            var spSz = 1.2 + (1 - spProg) * 1.4;
            ctx.fillStyle = 'rgba(255, 240, 120, ' + (1 - spProg).toFixed(2) + ')';
            ctx.fillRect(spX - spSz / 2, spY - spSz / 2, spSz, spSz);
          }
          ctx.restore();
        } catch (eGl) {
          try { ctx.restore(); } catch (eGl2) {}
        }

        /* 3. Than truoc cua ruong */
        Assets.drawSprite(ctx, openFront, cx - frontW / 2, frontY, frontW, frontH);
      }
    }

    /* Phase 3: Hien cac phan thuong xep hinh vong cung phia tren ruong ngay khi mo hop */
    if (rt >= 45 && rb.items && rb.items.length) {
      var nIt = rb.items.length;
      var arcPos = (nIt === 2)
        ? [{ x: 118, y: 72 }, { x: 202, y: 72 }]
        : ((nIt === 3)
          ? [{ x: 102, y: 80 }, { x: 156, y: 54 }, { x: 212, y: 80 }]
          : [{ x: 92, y: 84 }, { x: 136, y: 56 }, { x: 184, y: 56 }, { x: 226, y: 84 }]);

      for (var ii = 0; ii < nIt; ii++) {
        var it = rb.items[ii];
        var itAge = Math.max(0, rt - 45 - ii * 4);
        if (itAge <= 0) continue;
        var u = Math.min(1, itAge / 12);
        var popSc = (u < 0.7) ? (u / 0.7 * 1.15) : (1.15 - 0.15 * ((u - 0.7) / 0.3));
        var targetP = arcPos[ii] || { x: cx, y: 70 };
        var ix = cx + (targetP.x - cx) * u;
        var iy = 122 + (targetP.y - 122) * u;

        ctx.save();
        ctx.translate(ix, iy);
        ctx.scale(popSc, popSc);
        _whiteText('+' + it.count, -4, 1, 10.5, 'right');
        if (window.Assets && Assets.drawSprite) {
          var iw = (it.type === 'key') ? 23 : ((it.type === 'shard') ? 16 : 20);
          var ih = (it.type === 'key') ? 14 : ((it.type === 'shard') ? 20 : 19);
          Assets.drawSprite(ctx, it.icon, 1, -ih / 2, iw, ih);
        }
        ctx.restore();
      }
    }

    /* Phase 3b (rt >= 44): Hat vat pham bung parabol roi keo cong Bezier len goc tren phai + bo dem tang dan */
    if (rt >= 44 && rb.flyList) {
      var ct = rt - 44;
      var orbArrived = 0, orbTotal = 0;
      var diaArrived = 0, diaTotal = 0;
      var extArrived = 0, extTotal = 0;

      var _evalFlyPos = function (fp, uNorm) {
        var split = 0.44;
        if (uNorm <= split) {
          var a = uNorm / split;
          return {
            x: cx + fp.vx * a,
            y: 126 + fp.vy0 * a + 0.5 * fp.grav * a * a
          };
        }
        var endX = cx + fp.vx;
        var endY = 126 + fp.vy0 + 0.5 * fp.grav;
        var h = (uNorm - split) / (1 - split);
        var eh = h * h;
        var ctrlX = (endX < cx) ? (endX - 18) : (Math.min(W - 8, endX + 36));
        var ctrlY = Math.min(endY, fp.ty) - 24;
        return {
          x: (1 - eh) * (1 - eh) * endX + 2 * (1 - eh) * eh * ctrlX + eh * eh * fp.tx,
          y: (1 - eh) * (1 - eh) * endY + 2 * (1 - eh) * eh * ctrlY + eh * eh * fp.ty
        };
      };

      for (var fi = 0; fi < rb.flyList.length; fi++) {
        var fp = rb.flyList[fi];
        if (fp.kind === 'orb') orbTotal++;
        else if (fp.kind === 'diamond') diaTotal++;
        else extTotal++;

        var fAge = ct - (fp.delay || 0);
        if (fAge <= 0) continue;
        var fU = fAge / (fp.dur || 48);
        if (fU >= 1) {
          if (fp.kind === 'orb') orbArrived++;
          else if (fp.kind === 'diamond') diaArrived++;
          else extArrived++;
          continue;
        }

        var pos = _evalFlyPos(fp, fU);
        var px = pos.x, py = pos.y;

        for (var ti = 1; ti <= 4; ti++) {
          var tU = Math.max(0, fU - ti * 0.036);
          var tPos = _evalFlyPos(fp, tU);
          ctx.fillStyle = (fp.kind === 'diamond' && ti <= 2) ? '#ffffff' : '#38e8ff';
          var tSz = (5 - ti) * 0.9;
          ctx.fillRect(Math.round(tPos.x - tSz / 2 + (ti % 2)), Math.round(tPos.y - tSz / 2), Math.ceil(tSz), Math.ceil(tSz));
        }

        if (fp.kind === 'diamond') {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.45;
          ctx.fillStyle = '#c8f4ff';
          ctx.beginPath();
          ctx.arc(px, py, (fp.sz || 15) * 0.72, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        if (window.Assets && Assets.drawSprite) {
          var fsz = fp.sz || 12;
          if (fp.rot) {
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(fp.rot);
            Assets.drawSprite(ctx, fp.icon, -fsz / 2, -fsz / 2, fsz, fsz * 0.92);
            ctx.restore();
          } else {
            Assets.drawSprite(ctx, fp.icon, px - fsz / 2, py - fsz / 2, fsz, fsz);
          }
        }
      }

      var curOrbs = rb.orbsBefore + Math.round((rb.orbsAfter - rb.orbsBefore) * (orbTotal ? (orbArrived / orbTotal) : 1));
      var curDias = rb.diasBefore + Math.round((rb.diasAfter - rb.diasBefore) * (diaTotal ? (diaArrived / diaTotal) : 1));
      var curExt  = rb.extraBefore + Math.round((rb.extraAfter - rb.extraBefore) * (extTotal ? (extArrived / extTotal) : 1));

      _whiteText(String(curOrbs), 298, 11, 8.8, 'right');
      _whiteText(String(curDias), 298, 30, 8.8, 'right');
      if (rb.extraSmallIcon) {
        _whiteText(String(curExt), 298, 49, 8.8, 'right');
      }
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'currencyOrbIcon_001.png', 302, 4, 14, 13);
        Assets.drawSprite(ctx, 'GJ_bigDiamond_001.png', 302, 23, 14, 13);
        if (rb.extraSmallIcon) {
          var isKey = rb.extraSmallIcon === 'GJ_bigKey_001.png';
          Assets.drawSprite(ctx, rb.extraSmallIcon, 303, isKey ? 44 : 41, isKey ? 14 : 11, isKey ? 9 : 14);
        }
      }
    }

    /* Phase 4 (rt >= 94): Nut CLAIM hien dan len o canh duoi khung */
    if (rt >= 94) {
      var clT = Math.min(1, (rt - 94) / 12);
      var clSc = (clT < 0.75) ? (0.3 + 0.82 * (clT / 0.75)) : (1.12 - 0.12 * ((clT - 0.75) / 0.25));
      ctx.save();
      ctx.globalAlpha = clT;
      ctx.translate(cx, fY + fH_box - 4);
      ctx.scale(clSc, clSc);
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_rewardBtn_001.png', -20, -20, 40, 40);
      } else {
        _drawGreenBtn('CLAIM', -30, -11, 60, 22, true, 10);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function _formatQuestTime(sec) {
    var s = Math.max(0, Math.floor(sec || 0));
    if (s <= 0) return 'Ready!';
    var d = Math.floor(s / 86400);
    var h = Math.floor((s % 86400) / 3600);
    var m = Math.floor((s % 3600) / 60);
    var r = s % 60;
    if (d > 0) return d + 'days ' + h + 'h';
    if (h > 0) return h + 'h ' + m + 'm';
    if (m > 0) return m + 'm ' + r + 's';
    return r + 's';
  }

  function _drawCreatorQuestsOverlay(qSt) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
    ctx.fillRect(0, 0, W, H);

    var bx = 27, by = 11, bw = 266, bh = 218;
    var has9 = !!(window.Assets && Assets.draw9Slice);
    if (!(has9 && Assets.draw9Slice(ctx, 'GJ_square01-hd.png', bx, by, bw, bh, 28, 10))) {
      ctx.fillStyle = '#9a5632';
      _roundRect(bx, by, bw, bh, 8);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    /* 4 goc vang bac thang (ChallengesPage::init -> dailyLevelCorner_001.png) */
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'dailyLevelCorner_001.png', bx + 2, by + bh - 26, 24, 24, false);
      Assets.drawSprite(ctx, 'dailyLevelCorner_001.png', bx + bw - 26, by + bh - 26, 24, 24, true);
      _drawSpriteFlipY('dailyLevelCorner_001.png', bx + 2, by + 2, 24, 24, false, true);
      _drawSpriteFlipY('dailyLevelCorner_001.png', bx + bw - 26, by + 2, 24, 24, true, true);
      /* Nut Close X goc tren trai & Info (i) goc tren phai */
      Assets.drawSprite(ctx, 'GJ_closeBtn_001.png', 17, 2, 26, 26);
      Assets.drawSprite(ctx, 'GJ_infoIcon_001.png', 282, 4, 17, 17);
    }

    if (qSt.loading) {
      var ang = ((typeof _animFrame !== 'undefined' ? _animFrame : 0) * 0.14);
      ctx.save();
      ctx.translate(W / 2, 112);
      ctx.rotate(ang);
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'loadingCircle.png', -16, -16, 32, 32);
      }
      ctx.restore();
      _goldTextAligned('Loading quests...', W / 2, 142, 7.2, 'center');
    } else if (qSt.error && (!qSt.list || !qSt.list.length)) {
      _goldTextAligned(String(qSt.error), W / 2, 106, 7.2, 'center');
      _drawGDRoundBtn(122, 124, 76, 24, '#b8f818', '#4fa800', true);
      _whiteText('Retry', W / 2, 139, 7.6, 'center');
    } else {
      var list = qSt.list || [];
      for (var i = 0; i < list.length && i < 3; i++) {
        var q = list[i];
        var cx = 62, cy = 26 + i * 59, cw = 196, ch = 50;
        if (!(has9 && Assets.draw9Slice(ctx, 'GJ_square02-hd.png', cx, cy, cw, ch, 26, 9))) {
          ctx.fillStyle = '#3341a8';
          _roundRect(cx, cy, cw, ch, 6);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
        if (i === qSt.sel && !qSt.infoOpen) {
          ctx.save();
          ctx.strokeStyle = 'rgba(255, 255, 80, 0.85)';
          ctx.lineWidth = 1.3;
          _roundRect(cx - 1, cy - 1, cw + 2, ch + 2, 7);
          ctx.stroke();
          ctx.restore();
        }

        /* 1. Tieu de trang + icon loai Quest (Orb / Silver Coin / Star) */
        var titleStr = String(q.name || 'Quest');
        var titleX = cx + 10, titleY = cy + 14.5;
        _whiteText(titleStr, titleX, titleY, 8.8, 'left');
        var tW = _measurePusab('bigFont.png', titleStr, 8.8);
        var typeSpr = (q.type === 2) ? 'GJ_coinsIcon2_001.png' : ((q.type === 3) ? 'GJ_starsIcon_001.png' : 'currencyOrbIcon_001.png');
        if (window.Assets && Assets.drawSprite) {
          Assets.drawSprite(ctx, typeSpr, Math.min(cx + 134, titleX + tW + 4.5), cy + 8.5, 11.5, 11.5);
        }

        /* 2. Mo ta vang (ChallengeNode::init) */
        var descStr;
        if (q.type === 2) descStr = (q.goal === 1) ? 'Collect 1 Silver Coin.' : ('Collect ' + q.goal + ' Silver Coins.');
        else if (q.type === 3) descStr = 'Collect ' + q.goal + ' Stars/Moons.';
        else descStr = 'Collect ' + q.goal + ' Mana Orbs.';
        _goldTextAligned(descStr, cx + 10, cy + 27, 6.2, 'left');

        /* 3. Thanh tien do xanh la + so cur / goal */
        var px = cx + 9, py = cy + 35, pw = 114, ph = 9;
        ctx.fillStyle = '#1e2458';
        _roundRect(px, py, pw, ph, 4.5);
        ctx.fill();
        var frac = q.goal > 0 ? Math.max(0, Math.min(1, (q.cur || 0) / q.goal)) : 0;
        if (frac > 0) {
          ctx.save();
          _roundRect(px, py, pw, ph, 4.5);
          ctx.clip();
          ctx.fillStyle = '#00ff19';
          var fw = Math.max(4, pw * frac);
          _roundRect(px, py, fw, ph, 4);
          ctx.fill();
          ctx.restore();
        }
        _whiteText((q.cur || 0) + ' / ' + q.goal, px + pw / 2, py + 6.7, 5.8, 'center');

        /* 4. Phan thuong ben phai (10x + Diamond hoac nut Claim GJ_rewardBtn_001.png) */
        var canClaim = (q.cur >= q.goal && !q.claimed);
        if (canClaim && window.Assets && Assets.drawSprite) {
          var cp = Math.sin((typeof _animFrame !== 'undefined' ? _animFrame : 0) * 0.16) * 1.2;
          Assets.drawSprite(ctx, 'GJ_rewardBtn_001.png', cx + cw - 52 - cp / 2, cy + 16 - cp / 2, 44 + cp, 19 + cp);
        } else {
          ctx.save();
          if (q.claimed) ctx.globalAlpha = 0.55;
          _whiteText((q.reward || 0) + 'x', cx + cw - 36, cy + 29, 9.2, 'right');
          if (window.Assets && Assets.drawSprite) {
            Assets.drawSprite(ctx, 'GJ_bigDiamond_001.png', cx + cw - 32, cy + 15, 22, 20);
          }
          ctx.restore();
          if (q.claimed && window.Assets && Assets.drawSprite) {
            Assets.drawSprite(ctx, 'GJ_completesIcon_001.png', cx + cw - 24, cy + 20, 14, 14);
          }
        }
      }
    }

    /* Dong dem nguoc vang phia duoi */
    _goldTextAligned('New quests in: ' + _formatQuestTime(qSt.remSec), W / 2, by + bh - 9.5, 7.2, 'center');

    /* Popup (i) FLAlertLayer */
    if (qSt.infoOpen) {
      _drawRichAlertPopup(
        'Quests',
        '<cg>Quests</c> are small daily challenges that give <cy>rewards</c>. The type of quest is decided randomly. You can have maximum 3 active and 3 queued at a time. Queued quests are indicated by <cl>dots</c> to the right of a quest.'
      );
    }
  }

  function _drawGDBlueBlueBgAndFrame(showBack) {
    _drawGDBlueBgAndCorners(showBack);
  }

  function _drawGDRoundBtn(x, y, w, h, colorTop, colorBot, isSel) {
    var b = isSel ? 2 : 0;
    var rx = x - b / 2, ry = y - b / 2, rw = w + b, rh = h + b;
    var sprName = 'GJ_button_01-hd.png';
    if (colorTop === '#44f4ff' || colorBot === '#00a4d8') sprName = 'GJ_button_02-hd.png';
    else if (colorTop === '#e0e0e0' || colorBot === '#808080') sprName = 'GJ_button_04-hd.png';
    var dstCap = Math.min(6, Math.max(3, Math.floor(Math.min(rw, rh) / 3)));
    var drawn = (window.Assets && Assets.draw9Slice)
      ? Assets.draw9Slice(ctx, sprName, rx, ry, rw, rh, 20, dstCap)
      : false;
    if (!drawn) {
      try {
        var grd = ctx.createLinearGradient(0, ry, 0, ry + rh);
        grd.addColorStop(0, colorTop);
        grd.addColorStop(1, colorBot);
        ctx.fillStyle = grd;
      } catch (e) { ctx.fillStyle = colorTop; }
      _roundRect(rx, ry, rw, rh, 5); ctx.fill();
      ctx.strokeStyle = isSel ? '#ffff00' : '#ffffff';
      ctx.lineWidth = isSel ? 1.5 : 1.1;
      _roundRect(rx, ry, rw, rh, 5); ctx.stroke();
    } else if (isSel) {
      ctx.strokeStyle = '#ffff00';
      ctx.lineWidth = 1.2;
      _roundRect(rx - 0.5, ry - 0.5, rw + 1, rh + 1, 4);
      ctx.stroke();
    }
  }

  function _drawDemonFace(cx, cy, r, idx) {
    var cols = ['#ff3838', '#7838b8', '#a82890', '#c82828', '#c02020', '#981010'];
    var eyes = ['#38ff38', '#38e8ff', '#38ffa0', '#38ff38', '#ffe830', '#ffe830'];
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#e0e0e0';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 1.0;
    /* Sung */
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, -r * 0.4); ctx.lineTo(-r * 1.0, -r * 1.05); ctx.lineTo(-r * 0.25, -r * 0.75);
    ctx.moveTo(r * 0.7, -r * 0.4);  ctx.lineTo(r * 1.0, -r * 1.05);  ctx.lineTo(r * 0.25, -r * 0.75);
    ctx.fill(); ctx.stroke();
    if (idx === 5) {
      /* Extreme Demon them sung phu */
      ctx.beginPath();
      ctx.moveTo(-r * 0.9, -r * 0.1); ctx.lineTo(-r * 1.2, -r * 0.5); ctx.lineTo(-r * 0.75, -r * 0.45);
      ctx.moveTo(r * 0.9, -r * 0.1);  ctx.lineTo(r * 1.2, -r * 0.5);  ctx.lineTo(r * 0.75, -r * 0.45);
      ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = cols[idx] || '#ff3838';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = eyes[idx] || '#38ff38';
    ctx.fillRect(-r * 0.5, -r * 0.25, r * 0.35, r * 0.22);
    ctx.fillRect(r * 0.15, -r * 0.25, r * 0.35, r * 0.22);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-r * 0.45, r * 0.18, r * 0.9, r * 0.3);
    ctx.strokeRect(-r * 0.45, r * 0.18, r * 0.9, r * 0.3);
    ctx.restore();
  }

  function _drawSearch() {
    var st = (window.MenuSearch && MenuSearch.getState) ? MenuSearch.getState() : null;
    if (!st) return;
    _drawGDBlueBgAndCorners(true);

    /* 1. Thanh nhap tu khoa + 3 nut Search / User / Clear (dung 9-slice square02_001-hd.png goc GD, opacity 115/255) */
    var _drawDarkPanel = function (px, py, pw, ph, cap, alpha) {
      if (window.Assets && Assets.draw9Slice) {
        ctx.save();
        ctx.globalAlpha = (alpha !== undefined) ? alpha : 0.45;
        var ok = Assets.draw9Slice(ctx, 'square02_001-hd.png', px, py, pw, ph, 28, cap || 8);
        ctx.restore();
        if (ok) return true;
      }
      ctx.fillStyle = '#00246a';
      _roundRect(px, py, pw, ph, 6); ctx.fill();
      return false;
    };
    _drawDarkPanel(44, 10, 140, 24, 7, 0.50);
    if (st.focusRow === 0 && st.focusCol === 0) {
      ctx.strokeStyle = '#ffff00'; ctx.lineWidth = 1.2;
      _roundRect(44, 10, 140, 24, 5); ctx.stroke();
    }
    if (st.queryText) {
      _whiteText(st.queryText, 52, 22, 7.0, 'left');
    } else {
      ctx.save(); ctx.globalAlpha = 0.45;
      _whiteText('Enter a level, user or ID', 114, 22, 6.2, 'center');
      ctx.restore();
    }

    if (window.Assets && Assets.drawSprite && Assets.drawSprite(ctx, 'gj_findBtn_001.png', 188, 10, 26, 24)) {
      if (st.focusRow === 0 && st.focusCol === 1) {
        ctx.strokeStyle = '#ffff00'; ctx.lineWidth = 1.4;
        ctx.strokeRect(187, 9, 28, 26);
      }
    } else {
      _drawGDRoundBtn(188, 10, 26, 24, '#b8f818', '#4fa800', st.focusRow === 0 && st.focusCol === 1);
      _drawCreatorCellIcon('search', 201, 22);
    }

    _drawGDRoundBtn(218, 10, 26, 24, '#b8f818', '#4fa800', st.focusRow === 0 && st.focusCol === 2);
    if (window.Assets && Assets.drawSprite && Assets.drawSprite(ctx, 'GJ_sFriendsIcon_001.png', 223, 14, 16, 16)) {
    } else {
      ctx.fillStyle = '#ffbe20'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(231, 19, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillRect(225, 24, 12, 5); ctx.strokeRect(225, 24, 12, 5);
    }

    if (window.Assets && Assets.drawSprite && Assets.drawSprite(ctx, 'GJ_trashBtn_001.png', 249, 10, 24, 24)) {
    } else {
      _drawGDRoundBtn(248, 10, 26, 24, '#e0e0e0', '#808080', false);
      _whiteText('X', 261, 22, 10, 'center');
    }

    /* Cot phai: X vang, + xanh la (Advanced Options), Lists */
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'GJ_closeBtn_001.png', 292, 10, 22, 22);
      Assets.drawSprite(ctx, 'GJ_plusBtn_001.png', 292, 41, 22, 22);
      Assets.drawSprite(ctx, 'GJ_viewListsBtn_001.png', 292, 73, 22, 22);
    }

    /* 2. Quick Search (dung 9-slice square02_001-hd.png goc GD) */
    _whiteText('Quick Search', W / 2, 43, 8.2, 'center');
    _drawDarkPanel(40, 50, 238, 86, 9, 0.45);
    var qIcons = {
      downloads: 'GJ_sDownloadIcon_001.png',
      likes:     'GJ_sLikeIcon_001.png',
      sent:      'GJ_sModIcon_001.png',
      trending:  'GJ_sTrendingIcon_001.png',
      recent:    'GJ_sRecentIcon_001.png',
      magic:     'GJ_sMagicIcon_001.png',
      awarded:   'GJ_sStarsIcon_001.png',
      followed:  'GJ_sFollowedIcon_001.png',
      friends:   'GJ_sFriendsIcon_001.png'
    };
    for (var q = 0; q < st.quickBtns.length; q++) {
      var qb = st.quickBtns[q];
      var qr = Math.floor(q / 3), qc = q % 3;
      var qx = 46 + qc * 76, qy = 56 + qr * 26;
      var isQSel = (st.focusRow === qr + 1 && st.focusCol === qc);
      if (window.Assets && Assets.drawSprite && Assets.drawSprite(ctx, 'GJ_longBtn01_001.png', qx, qy, 72, 22)) {
        if (isQSel) {
          ctx.strokeStyle = '#ffff00'; ctx.lineWidth = 1.4;
          _roundRect(qx - 1, qy - 1, 74, 24, 5); ctx.stroke();
        }
      } else {
        _drawGDRoundBtn(qx, qy, 72, 22, '#b8f818', '#4fa800', isQSel);
      }
      _whiteText(qb.label, qx + 28, qy + 11, 4.9, 'center');
      if (qIcons[qb.key] && window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, qIcons[qb.key], qx + 54, qy + 4, 13, 13);
      }
    }

    /* 3. Filters (dung 9-slice square02_001-hd.png goc GD) */
    _whiteText('Filters', W / 2, 145, 8.2, 'center');
    _drawDarkPanel(40, 152, 244, 44, 8, 0.45);

    var diffSprites = [
      'diffIcon_00_btn_001.png', 'diffIcon_01_btn_001.png', 'diffIcon_02_btn_001.png',
      'diffIcon_03_btn_001.png', 'diffIcon_04_btn_001.png', 'diffIcon_05_btn_001.png',
      'diffIcon_06_btn_001.png', 'diffIcon_auto_btn_001.png'
    ];
    for (var d = 0; d < 8; d++) {
      var dx = 44 + d * 29.5;
      var isOn = !!st.selDiffs[d];
      var isCur = (st.focusRow === 4 && st.focusCol === d);
      ctx.save();
      if (!isOn) ctx.globalAlpha = 0.45;
      if (diffSprites[d] && window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, diffSprites[d], dx + 4, 156, 20, 20);
      }
      _whiteText(st.diffs[d].label, dx + 14, 185, 4.8, 'center');
      ctx.restore();
      if (isCur) {
        ctx.strokeStyle = '#ffff00'; ctx.lineWidth = 1.2;
        ctx.strokeRect(dx + 1, 154, 26, 38);
      }
    }

    /* Nut (+) xanh cyan ben phai khi chon Demon */
    if (st.selDiffs[6]) {
      if (window.Assets && Assets.drawSprite && Assets.drawSprite(ctx, 'GJ_plus2Btn_001.png', 290, 162, 20, 20)) {
      } else {
        ctx.fillStyle = '#38e8ff'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(300, 172, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        _whiteText('+', 300, 172, 11, 'center');
      }
    }

    /* 4. Length bar + Star (dung 9-slice square02_001-hd.png goc GD) */
    _drawDarkPanel(40, 202, 244, 28, 7, 0.45);
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'GJ_timeIcon_001.png', 46, 208, 16, 16);
    }

    for (var l = 0; l < 6; l++) {
      var lx = 70 + l * 31;
      var lOn = !!st.selLens[l];
      ctx.save();
      if (!lOn) ctx.globalAlpha = 0.45;
      _whiteText(st.lengths[l], lx + 14, 216, 4.7, 'center');
      ctx.restore();
      if (st.focusRow === 5 && st.focusCol === l) {
        ctx.strokeStyle = '#ffff00'; ctx.lineWidth = 1.2;
        ctx.strokeRect(lx, 205, 28, 22);
      }
    }
    ctx.save();
    if (!st.starOnly) ctx.globalAlpha = 0.45;
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'GJ_starsIcon_001.png', 260, 207, 17, 17);
    }
    ctx.restore();

    /* 5. Popup Advanced Options (anh 3) */
    if (st.popup === 'adv') {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(0, 0, W, H);
      if (window.Assets && Assets.draw9Slice) {
        Assets.draw9Slice(ctx, 'square01_001-hd.png', 24, 14, 272, 212, 44, 15);
      } else {
        ctx.fillStyle = '#8b4513'; ctx.fillRect(24, 14, 272, 212);
      }
      _goldTextAligned('Advanced Options', W / 2, 30, 10.5, 'center');
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_closeBtn_001.png', 16, 10, 22, 22);
        Assets.drawSprite(ctx, 'GJ_infoIcon_001.png', 274, 19, 14, 14);
      }
      for (var ai = 0; ai < st.advKeys.length; ai++) {
        var ak = st.advKeys[ai];
        var ar = Math.floor(ai / 3), ac = ai % 3;
        var ax = 40 + ac * 84, ay = 52 + ar * 34;
        var checked = !!st.adv[ak.key];
        if (window.Assets && Assets.drawSprite) {
          Assets.drawSprite(ctx, checked ? 'GJ_checkOn_001.png' : 'GJ_checkOff_001.png', ax, ay, 18, 18);
        }
        _whiteText(ak.label, ax + 22, ay + 9, 5.0, 'left');
        if (ai === st.advCursor) {
          ctx.strokeStyle = '#ffff00'; ctx.lineWidth = 1.2;
          ctx.strokeRect(ax - 2, ay - 2, 78, 22);
        }
      }
    }

    /* 6. Popup Demon Filter (anh 5) */
    if (st.popup === 'demon') {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(0, 0, W, H);
      if (window.Assets && Assets.draw9Slice) {
        Assets.draw9Slice(ctx, 'square01_001-hd.png', 18, 36, 284, 168, 44, 15);
      } else {
        ctx.fillStyle = '#8b4513'; ctx.fillRect(18, 36, 284, 168);
      }
      _whiteText('Demon Filter', W / 2, 56, 12, 'center');
      var demonSprs = ['diffIcon_06_btn_001.png', 'diffIcon_07_btn_001.png', 'diffIcon_08_btn_001.png', 'diffIcon_06_btn_001.png', 'diffIcon_09_btn_001.png', 'diffIcon_10_btn_001.png'];
      for (var di = 0; di < st.demonTypes.length; di++) {
        var ddx = 48 + di * 44;
        var isDSel = (di === st.demonFilter);
        ctx.save();
        if (!isDSel) ctx.globalAlpha = 0.55;
        if (window.Assets && Assets.drawSprite && Assets.drawSprite(ctx, demonSprs[di], ddx - 13, 88, 26, 26)) {
        } else {
          _drawDemonFace(ddx, 102, 13, di);
        }
        _whiteText(st.demonTypes[di].label.replace(' Demon', '\nDemon').split('\n')[0], ddx, 125, 4.8, 'center');
        if (di > 0) _whiteText('Demon', ddx, 133, 4.8, 'center');
        ctx.restore();
        if (di === st.demonCursor) {
          ctx.strokeStyle = '#ffff00'; ctx.lineWidth = 1.4;
          ctx.strokeRect(ddx - 19, 82, 38, 60);
        }
      }
      _drawGreenBtn('OK', W / 2 - 26, 168, 52, 22, true, 11);
    }
  }

  function _fmtNumK(n) {
    var v = n || 0;
    if (v >= 1000000) return Math.floor(v / 1000000) + 'M';
    if (v >= 1000) return Math.floor(v / 1000) + 'K';
    return String(v);
  }

  /* Ve hao quang Featured/Epic/Legendary/Mythic + 5 mat Demon chuan code C++ (GJDifficultySprite::updateFeatureState) */
  function _drawDifficultyBadge(it, faceCx, faceCy, size) {
    var diffSprs = [
      'diffIcon_00_btn_001.png', 'diffIcon_01_btn_001.png', 'diffIcon_02_btn_001.png',
      'diffIcon_03_btn_001.png', 'diffIcon_04_btn_001.png', 'diffIcon_05_btn_001.png',
      'diffIcon_06_btn_001.png', 'diffIcon_auto_btn_001.png'
    ];
    var dCode = (it.diff && it.diff.code !== undefined) ? it.diff.code : 2;
    var dSpr = diffSprs[dCode] || 'diffIcon_02_btn_001.png';
    if (it.diff && it.diff.demon) {
      var dt = it.diff.demonType || 0;
      if (dt === 3) dSpr = 'diffIcon_07_btn_001.png';       /* Easy Demon */
      else if (dt === 4) dSpr = 'diffIcon_08_btn_001.png';  /* Medium Demon */
      else if (dt === 5) dSpr = 'diffIcon_09_btn_001.png';  /* Insane Demon */
      else if (dt === 6) dSpr = 'diffIcon_10_btn_001.png';  /* Extreme Demon */
      else dSpr = 'diffIcon_06_btn_001.png';                /* Hard Demon */
    }
    var epicLvl = Number(it.epic) || 0;
    var isFeat = !!it.featured;
    var pulse = 1 + 0.04 * Math.sin((typeof frame !== 'undefined' ? frame : 0) * 0.14);
    if (window.Assets && Assets.drawSprite) {
      if (epicLvl >= 1) {
        var fireSpr = (epicLvl >= 3) ? 'GJ_epicCoin3_001.png' : ((epicLvl === 2) ? 'GJ_epicCoin2_001.png' : 'GJ_epicCoin_001.png');
        var fw = size * 1.56 * pulse;
        var fh = size * 1.62 * pulse;
        Assets.drawSprite(ctx, fireSpr, faceCx - fw / 2, faceCy - fh * 0.56, fw, fh);
      } else if (isFeat) {
        var rw = size * 1.38 * pulse;
        Assets.drawSprite(ctx, 'GJ_featuredCoin_001.png', faceCx - rw / 2, faceCy - rw / 2, rw, rw);
      }
      Assets.drawSprite(ctx, dSpr, faceCx - size / 2, faceCy - size / 2, size, size);
    }
  }

  function _fmtDailyCountdown(sec) {
    var s = Math.max(0, parseInt(sec || 0, 10));
    var days = Math.floor(s / 86400);
    var hrs = Math.floor((s % 86400) / 3600);
    var mins = Math.floor((s % 3600) / 60);
    if (days > 0) return days + 'DAYS ' + hrs + 'H';
    return hrs + 'H ' + mins + 'MIN';
  }

  function _drawDailyPage(st) {
    var dt = st.dailyType || 0; /* 0=Daily, 1=Weekly, 2=Event */
    var isWeekly = (dt === 1);
    var isEvent = (dt === 2);

    _drawGDBlueBgAndCorners(false);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.50)';
    ctx.fillRect(0, 0, W, H);

    var px = 16, py = 14, pw = 288, ph = 212;
    var bgSq = isWeekly ? 'GJ_square05-hd.png' : 'GJ_square01-hd.png';
    if (!(window.Assets && Assets.draw9Slice && Assets.draw9Slice(ctx, bgSq, px, py, pw, ph, 28, 12))) {
      ctx.fillStyle = isWeekly ? '#585858' : (isEvent ? '#6a2490' : '#965630');
      _roundRect(px, py, pw, ph, 10); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6;
      _roundRect(px, py, pw, ph, 10); ctx.stroke();
    }

    /* 4 goc trang tri (dailyLevelCorner / gauntletCorner) */
    var cSpr = isWeekly ? 'gauntletCorner_001.png' : 'dailyLevelCorner_001.png';
    if (window.Assets && Assets.drawSprite) {
      var cSz = 26;
      Assets.drawSprite(ctx, cSpr, px + 3, py + ph - cSz - 3, cSz, cSz, false);
      Assets.drawSprite(ctx, cSpr, px + pw - cSz - 3, py + ph - cSz - 3, cSz, cSz, true);
      ctx.save();
      ctx.translate(px + 3 + cSz / 2, py + 3 + cSz / 2); ctx.scale(1, -1);
      Assets.drawSprite(ctx, cSpr, -cSz / 2, -cSz / 2, cSz, cSz, false);
      ctx.restore();
      ctx.save();
      ctx.translate(px + pw - 3 - cSz / 2, py + 3 + cSz / 2); ctx.scale(-1, -1);
      Assets.drawSprite(ctx, cSpr, -cSz / 2, -cSz / 2, cSz, cSz, false);
      ctx.restore();
    }

    /* Nut X close goc tren trai + Cua Safe goc tren phai */
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'GJ_closeBtn_001.png', px - 8, py - 8, 28, 28);
      Assets.drawSprite(ctx, 'GJ_safeBtn_001.png', px + pw - 30, py + 5, 24, 24);
    }

    /* Tieu de vang pixel (DAILY LEVEL / WEEKLY DEMON / EVENT LEVEL) */
    var lblSpr = isWeekly ? 'weeklyLevelLabel_001.png' : (isEvent ? 'eventLevelLabel_001.png' : 'dailyLevelLabel_001.png');
    if (!(window.Assets && Assets.drawSprite && Assets.drawSprite(ctx, lblSpr, W / 2 - 78, py + 7, 156, 26))) {
      _goldTextAligned(isWeekly ? 'WEEKLY DEMON' : 'DAILY LEVEL', W / 2, py + 20, 12, 'center');
    }

    /* Card chinh o giua */
    var cx = 30, cy = 78, cw = 260, ch = 84;
    ctx.fillStyle = isWeekly ? '#363636' : '#2a3a8c';
    _roundRect(cx, cy, cw, ch, 8); ctx.fill();
    ctx.strokeStyle = isWeekly ? '#181818' : '#ffffff';
    ctx.lineWidth = 1.6;
    _roundRect(cx, cy, cw, ch, 8); ctx.stroke();

    /* Vuong mien Daily / Weekly chong len mep tren card */
    var crSpr = isWeekly ? 'gj_weeklyCrown_001.png' : (isEvent ? 'gj_eventCrown_001.png' : 'gj_dailyCrown_001.png');
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, crSpr, W / 2 - 24, cy - 22, 48, 30);
    }

    if (st.loading || !st.items || !st.items.length) {
      _whiteText(st.errorMsg || 'Loading...', W / 2, cy + ch / 2, 8.5, 'center');
    } else {
      var it = st.items[0];
      /* Cot trai: Lua Epic + mat do kho + ten do kho + sao + kim cuong + coins */
      var fCx = cx + 25, fCy = cy + 25;
      _drawDifficultyBadge(it, fCx, fCy, 24);
      var dTxt = (it.diff && it.diff.demon) ? 'Demon' : (it.diff ? it.diff.name : 'Normal');
      _whiteText(dTxt, fCx, cy + 43, 5.2, 'center');
      if (it.stars) {
        _whiteText(String(it.stars), fCx - 1, cy + 53, 5.8, 'right');
        if (window.Assets && Assets.drawSprite) Assets.drawSprite(ctx, 'GJ_starsIcon_001.png', fCx + 1, cy + 48.5, 9, 9);
      }
      var dmds = it.diamonds || ((it.stars || 0) > 0 ? (it.stars + 2) : 0);
      if (dmds > 0) {
        _whiteText('0/' + dmds, fCx - 1, cy + 64, 5.2, 'right');
        if (window.Assets && Assets.drawSprite) Assets.drawSprite(ctx, 'GJ_diamondsIcon_001.png', fCx + 1, cy + 60, 8, 8);
      }
      if (it.coins > 0 && window.Assets && Assets.drawSprite) {
        for (var ci = 0; ci < Math.min(3, it.coins); ci++) {
          Assets.drawSprite(ctx, 'GJ_coinsIcon2_001.png', fCx - 12 + ci * 9, cy + 70, 8, 8);
        }
      }

      /* Cot giua: Ten level + By Author + Song + Stats */
      var tx = cx + 52;
      var lvName = it.name || 'Level';
      if (lvName.length > 16) lvName = lvName.substring(0, 15) + '..';
      _whiteText(lvName, tx, cy + 22, 10.0, 'left');
      _goldTextAligned('by ' + (it.author || 'Player'), tx, cy + 37, 7.2, 'left');
      _chatText(it.songName || 'Stereo Madness', tx, cy + 50, 6.4, 'left', '#ee77ff');

      var sx = tx, sy = cy + 65;
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_timeIcon_001.png', sx, sy - 4, 9, 9);
        sx += 11;
        var lStr = it.lengthName || 'Long';
        _whiteText(lStr, sx, sy, 5.2, 'left');
        sx += ((Assets.measureBMText ? Assets.measureBMText('bigFont.png', lStr, 5.2) : lStr.length * 4) + 6);

        Assets.drawSprite(ctx, 'GJ_downloadsIcon_001.png', sx, sy - 4, 9, 9);
        sx += 11;
        var dlStr = _fmtNumK(it.downloads || 0);
        _whiteText(dlStr, sx, sy, 5.2, 'left');
        sx += ((Assets.measureBMText ? Assets.measureBMText('bigFont.png', dlStr, 5.2) : dlStr.length * 4) + 6);

        Assets.drawSprite(ctx, 'GJ_likesIcon_001.png', sx, sy - 4, 9, 9);
        sx += 11;
        var lkStr = _fmtNumK(it.likes || 0);
        _whiteText(lkStr, sx, sy, 5.2, 'left');
        sx += ((Assets.measureBMText ? Assets.measureBMText('bigFont.png', lkStr, 5.2) : lkStr.length * 4) + 6);

        Assets.drawSprite(ctx, 'currencyOrbIcon_001.png', sx, sy - 4, 9, 9);
        _whiteText('0/' + (isWeekly ? 500 : 225), sx + 11, sy, 5.2, 'left');
      }

      /* NEW! & #dailyNumber */
      if (!isWeekly) _goldTextAligned('NEW!', cx + cw - 8, cy + 12, 6.8, 'right');
      if (it.dailyNumber) {
        ctx.save(); ctx.globalAlpha = 0.55;
        _chatText('#' + it.dailyNumber, cx + cw - 8, cy + ch - 8, 5.8, 'right', '#000000');
        ctx.restore();
      }

      /* Nut Play tron xanh la ben phai */
      var pPulse = Math.sin((typeof frame !== 'undefined' ? frame : 0) * 0.12) * 1.6;
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_playBtn2_001.png', cx + cw - 48 - pPulse / 2, cy + 22 - pPulse / 2, 40 + pPulse, 40 + pPulse);
      }

      /* Bonus + Countdown o duoi */
      if (isWeekly) {
        _goldTextAligned('Bonus:', W / 2 - 14, py + ph - 40, 8.2, 'right');
        if (window.Assets && Assets.drawSprite) {
          Assets.drawSprite(ctx, 'chest_03_02_001.png', W / 2 - 6, py + ph - 52, 26, 22);
        }
        _goldTextAligned('New Weekly Demon in: ' + _fmtDailyCountdown(it.dailyTimeLeft || 370800), W / 2, py + ph - 14, 6.4, 'center');
      } else {
        _goldTextAligned('Bonus:', W / 2 - 14, py + ph - 40, 8.2, 'right');
        _whiteText('4x', W / 2 - 8, py + ph - 40, 8.5, 'left');
        if (window.Assets && Assets.drawSprite) {
          Assets.drawSprite(ctx, 'GJ_bigDiamond_001.png', W / 2 + 12, py + ph - 50, 22, 20);
        }
        _goldTextAligned('New Daily Level in: ' + _fmtDailyCountdown(it.dailyTimeLeft || 27900), W / 2, py + ph - 14, 6.4, 'center');
      }
    }
  }

  function _drawGauntletsPage(st) {
    /* Nen xam toi #2a2a2a + 4 goc da toi + tieu de THE LOST GAUNTLETS */
    ctx.fillStyle = '#2a2a2a';
    ctx.fillRect(0, 0, W, H);
    if (window.Assets && Assets.drawSprite) {
      var cSz = 34;
      Assets.drawSprite(ctx, 'gauntletCorner_001.png', 0, H - cSz, cSz, cSz, false);
      Assets.drawSprite(ctx, 'gauntletCorner_001.png', W - cSz, H - cSz, cSz, cSz, true);
      ctx.save(); ctx.translate(cSz / 2, cSz / 2); ctx.scale(1, -1);
      Assets.drawSprite(ctx, 'gauntletCorner_001.png', -cSz / 2, -cSz / 2, cSz, cSz, false); ctx.restore();
      ctx.save(); ctx.translate(W - cSz / 2, cSz / 2); ctx.scale(-1, -1);
      Assets.drawSprite(ctx, 'gauntletCorner_001.png', -cSz / 2, -cSz / 2, cSz, cSz, false); ctx.restore();

      Assets.drawSprite(ctx, 'GJ_arrow_03_001.png', 6, 4, 18, 22);
      Assets.drawSprite(ctx, 'GJ_infoIcon_001.png', 7, H - 23, 16, 16);
      Assets.drawSprite(ctx, 'GJ_replayBtn_001.png', W - 28, H - 28, 23, 23);
      if (!Assets.drawSprite(ctx, 'theLostGauntletsLabel_001.png', W / 2 - 96, 6, 192, 24)) {
        _goldTextAligned('THE LOST GAUNTLETS', W / 2, 18, 11, 'center');
      }
    }

    var totalCnt = (st.items && st.items.length) ? st.items.length : 0;
    if (st.loading) {
      _whiteText(st.errorMsg || 'Loading...', W / 2, H / 2, 8.5, 'center');
      return;
    }
    if (st.errorMsg && !totalCnt) {
      _chatText(st.errorMsg, W / 2, H / 2, 7.5, 'center', '#ffffff');
      return;
    }

    var pageIdx = Math.floor((st.selIdx || 0) / 3);
    var totalPages = Math.max(1, Math.ceil(totalCnt / 3));
    var start = pageIdx * 3;
    var pulse = Math.sin((typeof frame !== 'undefined' ? frame : 0) * 0.12) * 1.2;

    for (var i = 0; i < 3 && (start + i) < totalCnt; i++) {
      var idx = start + i;
      var it = st.items[idx];
      var isSel = (idx === st.selIdx);
      var bon = isSel ? (2.5 + pulse) : 0;
      var cw = 76 + bon, ch = 166 + bon;
      var cx = 36 + i * 86 - bon / 2;
      var cy = 42 - bon / 2;

      /* Card bo tron mau dac trung cua tung Gauntlet */
      ctx.fillStyle = it.bgColor || '#d95b00';
      _roundRect(cx, cy, cw, ch, 12); ctx.fill();
      ctx.strokeStyle = isSel ? '#ffff00' : '#000000';
      ctx.lineWidth = isSel ? 2.4 : 2.2;
      _roundRect(cx, cy, cw, ch, 12); ctx.stroke();

      /* Ten Gauntlet (FIRE / ICE / POISON...) + GAUNTLET */
      var gTitle = (it.shortName || it.name || 'Fire').toUpperCase();
      if (window.Assets && Assets.drawBMText) {
        Assets.drawBMText(ctx, 'bigFont.png', gTitle, cx + cw / 2, cy + 18, 10.0, 'center', it.titleColor || '#ffd828');
        Assets.drawBMText(ctx, 'bigFont.png', 'GAUNTLET', cx + cw / 2, cy + 32, 6.2, 'center', it.titleColor || '#ffd828');
      } else {
        _goldTextAligned(gTitle, cx + cw / 2, cy + 18, 9.5, 'center');
        _goldTextAligned('GAUNTLET', cx + cw / 2, cy + 32, 5.8, 'center');
      }

      /* Dao noi Gauntlet (island_*_001.png tu GauntletSheet.png) */
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, it.island || 'island_fire_001.png', cx + cw / 2 - 26, cy + 44, 52, 52);
      }

      /* 0/5 */
      _whiteText('0/' + ((it.levels && it.levels.length) || 5), cx + cw / 2, cy + 106, 7.6, 'center');

      /* REWARD + Ruong xanh */
      _goldTextAligned('Reward', cx + cw / 2, cy + 123, 6.2, 'center');
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'chest_01_02_001.png', cx + cw / 2 - 16, cy + 131, 32, 26);
      }
    }

    /* Mui ten trang trai/phai + Cham trang o duoi */
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(10, 120); ctx.lineTo(22, 110); ctx.lineTo(22, 130); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(W - 10, 120); ctx.lineTo(W - 22, 110); ctx.lineTo(W - 22, 130); ctx.closePath(); ctx.fill();

    var dotSp = 9;
    var maxDots = Math.min(totalPages, 15);
    var dotW = (maxDots - 1) * dotSp;
    var dotStart = W / 2 - dotW / 2;
    for (var d = 0; d < maxDots; d++) {
      ctx.fillStyle = (d === (pageIdx % maxDots)) ? '#ffffff' : 'rgba(255, 255, 255, 0.35)';
      ctx.beginPath(); ctx.arc(dotStart + d * dotSp, 224, 2.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  /* Bang 107 mau chuan GD 2.2 tu GameManager::colorForIdx(int) */
  var _GD_COLOR_TABLE = [
    '#7dff00', '#00ff00', '#00ff7d', '#00ffff', '#007dff', '#0000ff', '#7d00ff', '#ff00ff', '#ff007d', '#ff0000', '#ff7d00', '#ffff00',
    '#ffffff', '#b900ff', '#ffb900', '#000000', '#00c8ff', '#afafaf', '#5a5a5a', '#ff7d7d', '#00af4b', '#007d7d', '#004baf', '#4b00af',
    '#7d007d', '#af004b', '#af4b00', '#7d7d00', '#4baf00', '#ff4b00', '#963200', '#966400', '#649600', '#009664', '#006496', '#640096',
    '#960064', '#960000', '#009600', '#000096', '#7dffaf', '#7d7dff', '#fffa7f', '#fa7fff', '#00ffc0', '#50320e', '#cda576', '#b680ff',
    '#ff3a3a', '#4d4d8f', '#000a4c', '#fdd4ce', '#beb5ff', '#700000', '#520200', '#380106', '#804f4f', '#7a3535', '#512424', '#a36246',
    '#754936', '#563528', '#ffb972', '#ffa040', '#66311e', '#5b2700', '#472000', '#a77b4d', '#6d5339', '#513e2a', '#ffffc0', '#fde0a0',
    '#c0ffa0', '#b1ff6d', '#c0ffe0', '#94ffe4', '#43a18a', '#316d5f', '#265449', '#006000', '#004000', '#006060', '#004040', '#a0ffff',
    '#010770', '#00496d', '#00324c', '#002638', '#5080ad', '#335375', '#233c56', '#e0e0e0', '#3d068c', '#370860', '#404040', '#6f49a4',
    '#54367f', '#422a63', '#fcb5ff', '#af57af', '#824382', '#5e315e', '#808080', '#66033e', '#470134', '#d2ff32', '#76bdff'
  ];

  function _gdColorHex(idx) {
    var i = parseInt(idx, 10);
    if (i >= 0 && i < _GD_COLOR_TABLE.length) return _GD_COLOR_TABLE[i];
    return '#ffffff';
  }

  function _fmtComma(n) {
    var v = Math.floor(Number(n) || 0);
    var neg = v < 0;
    var s = String(Math.abs(v));
    var out = '';
    for (var i = 0; i < s.length; i++) {
      if (i > 0 && ((s.length - i) % 3 === 0)) out += ',';
      out += s.charAt(i);
    }
    return (neg ? '-' : '') + out;
  }

  function _measurePusab(fontPng, text, sz) {
    var s = String(text || '');
    if (window.Assets && Assets.measureBMText) {
      var mw = Assets.measureBMText(fontPng, s, sz);
      if (mw > 0) return mw;
    }
    return s.length * sz * 0.62;
  }

  function _drawRichAlertPopup(title, rawText) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(0, 0, W, H);
    var bxI = 24, byI = 36, bwI = 272, bhI = 168;
    if (window.Assets && Assets.draw9Slice) {
      Assets.draw9Slice(ctx, 'square01_001-hd.png', bxI, byI, bwI, bhI, 40, 14);
    } else {
      ctx.fillStyle = '#002858'; ctx.fillRect(bxI, byI, bwI, bhI);
    }
    _goldTextAligned(title || 'Info', W / 2, byI + 19, 10.5, 'center');

    var tagCols = {
      cr: '#ff4444', cl: '#5fa4ff', ca: '#4ce8ff', cb: '#5a8aff',
      cp: '#ff66dd', cg: '#48ff48', co: '#ff9922', cy: '#ffee44', cj: '#32c8ff'
    };
    var paras = String(rawText || '').split('\n');
    var fSzI = 6.2;
    var maxLineW = bwI - 28;
    var linesOut = [];
    var _measSeg = function (txt) {
      if (!txt) return 0;
      if (window.Assets && Assets.measureBMText) {
        var mw = Assets.measureBMText('chatFont.png', txt, fSzI);
        if (mw > 0) return mw;
      }
      ctx.font = 'bold ' + fSzI + 'px Arial, sans-serif';
      return ctx.measureText(txt).width;
    };
    for (var pi = 0; pi < paras.length; pi++) {
      var pStr = paras[pi];
      var tokens = [];
      var curCol = '#ffffff';
      var rx = /<(c[a-z])>|(<\/c>)|([^<]+)/g;
      var mm;
      while ((mm = rx.exec(pStr)) !== null) {
        if (mm[1]) curCol = tagCols[mm[1]] || '#ffffff';
        else if (mm[2]) curCol = '#ffffff';
        else if (mm[3]) {
          var words = mm[3].split(/(\s+)/);
          for (var wi = 0; wi < words.length; wi++) {
            if (words[wi]) tokens.push({ t: words[wi], c: curCol });
          }
        }
      }
      var curLine = [];
      var curW = 0;
      for (var ti = 0; ti < tokens.length; ti++) {
        var tk = tokens[ti];
        var tw = _measSeg(tk.t);
        if (curLine.length > 0 && curW + tw > maxLineW && tk.t.trim() !== '') {
          linesOut.push({ segs: curLine, w: curW });
          curLine = [];
          curW = 0;
          if (tk.t.trim() === '') continue;
        }
        if (curLine.length === 0 && tk.t.trim() === '') continue;
        curLine.push({ t: tk.t, c: tk.c, w: tw });
        curW += tw;
      }
      if (curLine.length > 0) linesOut.push({ segs: curLine, w: curW });
    }
    var lineH = 11.0;
    var bodyMidY = byI + 84;
    var startY = bodyMidY - ((linesOut.length - 1) * lineH) * 0.5;
    for (var li2 = 0; li2 < linesOut.length; li2++) {
      var ln = linesOut[li2];
      var lx = W * 0.5 - ln.w * 0.5;
      var ly = startY + li2 * lineH;
      for (var sgi = 0; sgi < ln.segs.length; sgi++) {
        var seg = ln.segs[sgi];
        _chatText(seg.t, lx, ly, fSzI, 'left', seg.c);
        lx += seg.w;
      }
    }
    _drawGreenBtn('OK', W / 2 - 26, byI + bhI - 30, 52, 22, true, 8.8);
  }

  function _getRankTrophySprite(rank) {
    if (rank === 1) return 'rankIcon_1_001.png';
    if (rank <= 10) return 'rankIcon_top10_001.png';
    if (rank <= 50) return 'rankIcon_top50_001.png';
    if (rank <= 100) return 'rankIcon_top100_001.png';
    if (rank <= 200) return 'rankIcon_top200_001.png';
    if (rank <= 500) return 'rankIcon_top500_001.png';
    if (rank <= 1000) return 'rankIcon_top1000_001.png';
    if (rank <= 2500) return 'rankIcon_top2500_001.png';
    if (rank <= 5000) return 'rankIcon_top5000_001.png';
    if (rank <= 10000) return 'rankIcon_top10000_001.png';
    return 'rankIcon_all_001.png';
  }

  /* ProfilePage chuan GD 2.2 (ProfilePage::loadPageFromUserInfo) */
  function _drawScoreProfilePopup(pp) {
    if (!pp) return;
    if (window.Assets && Assets.ensureIconAtlas) Assets.ensureIconAtlas();

    ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
    ctx.fillRect(0, 0, W, H);

    /* Khung nau lon GJ_square01-hd.png */
    var px = 14, py = 10, pw = 292, ph = 220;
    if (window.Assets && Assets.draw9Slice) {
      Assets.draw9Slice(ctx, 'GJ_square01-hd.png', px, py, pw, ph, 44, 14);
    } else {
      ctx.fillStyle = '#995533'; ctx.fillRect(px, py, pw, ph);
    }

    var sc = pp.score || {};
    var inf = pp.info || {};
    var pName = inf.userName || sc.name || 'Player';
    var rkVal = (inf.rank !== undefined && inf.rank > 0) ? inf.rank : (sc.rank || 0);
    var modBadge = inf.modBadge || 0;

    /* 1. HEADER: Global Rank Trophy (trai) + Mod Badge + Ten TRANG + (i) (giua) + Social YouTube (phai) */
    if (rkVal > 0) {
      var trSpr = _getRankTrophySprite(rkVal);
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, trSpr, px + 22, py + 8, 19, 16);
      }
      _chatText('Global Rank', px + 57, py + 12, 4.8, 'center', '#ffffff');
      _chatText(_fmtComma(rkVal), px + 57, py + 21, 5.4, 'center', '#ffffff');
    }

    /* Ten nguoi choi chu TRANG (bigFont) + Mod Badge + icon (i) */
    var nameSz = 10.6;
    var nameW = _measurePusab('bigFont.png', pName, nameSz);
    if (nameW > 106) {
      nameSz = Math.max(7.2, nameSz * (106 / nameW));
      nameW = _measurePusab('bigFont.png', pName, nameSz);
    }
    var badgeW = (modBadge > 0) ? 14 : 0;
    var nameCx = W / 2 - 4;
    if (modBadge > 0 && window.Assets && Assets.drawSprite) {
      var mbSpr = (modBadge === 3) ? 'modBadge_03_001.png' : ((modBadge === 2) ? 'modBadge_02_001.png' : 'modBadge_01_001.png');
      Assets.drawSprite(ctx, mbSpr, nameCx - nameW / 2 - badgeW - 1, py + 10.5, 13, 13);
    }
    _whiteText(pName, nameCx, py + 17, nameSz, 'center');
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'GJ_infoIcon_001.png', nameCx + nameW / 2 + 3, py + 7.5, 9, 9);
    }

    /* Nut mang xa hoi ben phai (YouTube, Twitter, Twitch, IG, TikTok) tu getGJUserInfo20 */
    var socIcons = [];
    if (inf.youtube)   socIcons.push(['yt', 'gj_ytIcon_001.png']);
    if (inf.twitter)   socIcons.push(['tw', 'gj_twIcon_001.png']);
    if (inf.twitch)    socIcons.push(['twitch', 'gj_twitchIcon_001.png']);
    if (inf.instagram) socIcons.push(['ig', 'gj_instaIcon_001.png']);
    if (inf.tiktok)    socIcons.push(['tt', 'gj_tiktokIcon_001.png']);
    if (socIcons.length && window.Assets && Assets.drawSprite) {
      if (socIcons[0][0] === 'yt') {
        Assets.drawSprite(ctx, 'GJ_youtubeTxt_001.png', px + pw - 74, py + 9, 48, 15);
      }
      var maxSoc = Math.min(3, socIcons.length);
      for (var soi = 0; soi < maxSoc; soi++) {
        Assets.drawSprite(ctx, socIcons[soi][1], px + pw - 24, py + 6 + soi * 21, 19, 19);
      }
    }

    /* 2. HANG CHI SO (Stars, Moons, Secret Coins, User Coins, Demons, CP neu > 0) */
    var stStars = (inf.stars !== undefined) ? inf.stars : (sc.stars || 0);
    var stMoons = (inf.moons !== undefined) ? inf.moons : (sc.moons || 0);
    var stSCoin = (inf.secretCoins !== undefined) ? inf.secretCoins : (sc.secretCoins || 0);
    var stUCoin = (inf.userCoins !== undefined) ? inf.userCoins : (sc.userCoins || 0);
    var stDemon = (inf.demons !== undefined) ? inf.demons : (sc.demons || 0);
    var stCP    = (inf.cp !== undefined) ? inf.cp : (sc.cp || 0);
    var stDiam  = (inf.diamonds !== undefined) ? inf.diamonds : (sc.diamonds || 0);

    var statsArr = [
      [_fmtComma(stStars), 'GJ_starsIcon_001.png'],
      [_fmtComma(stMoons), 'GJ_moonsIcon_001.png'],
      [_fmtComma(stSCoin), 'GJ_coinsIcon_001.png'],
      [_fmtComma(stUCoin), 'GJ_coinsIcon2_001.png'],
      [_fmtComma(stDemon), 'GJ_demonIcon_001.png']
    ];
    if (stCP > 0) statsArr.push([_fmtComma(stCP), 'GJ_hammerIcon_001.png']);
    var fSzP = (statsArr.length >= 6) ? 6.4 : 7.0;
    var icP = 11.5;
    var gapP = 5.5;
    var totPW = 0;
    for (var si = 0; si < statsArr.length; si++) {
      totPW += _measurePusab('bigFont.png', statsArr[si][0], fSzP) + 2.5 + icP + (si > 0 ? gapP : 0);
    }
    var maxStatW = pw - 16;
    var scP = (totPW > maxStatW) ? (maxStatW / totPW) : 1;
    var curX = W / 2 - (totPW * scP) / 2;
    var statY = py + 38;
    for (var sj = 0; sj < statsArr.length; sj++) {
      var tw = _measurePusab('bigFont.png', statsArr[sj][0], fSzP * scP);
      _whiteText(statsArr[sj][0], curX, statY, fSzP * scP, 'left');
      curX += tw + 2.5 * scP;
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, statsArr[sj][1], curX, statY - (icP * scP) * 0.5, icP * scP, icP * scP);
      }
      curX += (icP + gapP) * scP;
    }

    /* 3. KHUNG TRUNG BAY 8 ICON THAT CUA NGUOI CHOI TU getGJUserInfo20 (Cube, Ship/Jetpack, Ball, UFO, Wave, Robot, Spider, Swing) */
    var barX = 44, barY = 66, barW = 232, barH = 34;
    ctx.fillStyle = '#844321';
    _roundRect(barX, barY, barW, barH, 6); ctx.fill();
    ctx.fillStyle = '#bc7041';
    _roundRect(barX + 1.5, barY + 1.5, barW - 3, barH - 3, 5); ctx.fill();

    var col1Idx = (inf.color1 !== undefined) ? inf.color1 : (sc.color1 !== undefined ? sc.color1 : 0);
    var col2Idx = (inf.color2 !== undefined) ? inf.color2 : (sc.color2 !== undefined ? sc.color2 : 3);
    var col3Idx = (inf.color3 !== undefined && inf.color3 >= 0) ? inf.color3 : ((sc.color3 !== undefined && sc.color3 >= 0) ? sc.color3 : col2Idx);
    var hasGlow = (inf.accGlow !== undefined) ? (inf.accGlow > 0) : (sc.special === 2);
    var c1P = _gdColorHex(col1Idx);
    var c2P = _gdColorHex(col2Idx);
    var gColP = hasGlow ? _gdColorHex(col3Idx) : null;

    var iconSlots = [
      [0, inf.accIcon || (sc.iconType === 0 ? sc.iconId : 1) || 1],
      [pp.showJetpack ? 8 : 1, pp.showJetpack ? (inf.accJetpack || 1) : (inf.accShip || (sc.iconType === 1 ? sc.iconId : 1) || 1)],
      [2, inf.accBall || (sc.iconType === 2 ? sc.iconId : 1) || 1],
      [3, inf.accBird || (sc.iconType === 3 ? sc.iconId : 1) || 1],
      [4, inf.accDart || (sc.iconType === 4 ? sc.iconId : 1) || 1],
      [5, inf.accRobot || (sc.iconType === 5 ? sc.iconId : 1) || 1],
      [6, inf.accSpider || (sc.iconType === 6 ? sc.iconId : 1) || 1],
      [7, inf.accSwing || (sc.iconType === 7 ? sc.iconId : 1) || 1]
    ];
    if (pp.loading && !pp.info) {
      _drawGDLoadingCircle(W / 2, barY + barH / 2, 10);
    } else {
      for (var ii = 0; ii < 8; ii++) {
        var ix = barX + 6 + ii * 28;
        var itype = iconSlots[ii][0];
        var iid = iconSlots[ii][1];
        if (!_drawRealGDIcon(itype, iid, ix, barY + 5, 24, c1P, c2P, gColP)) {
          _drawGarageTabIcon(itype, ix, barY + 5, 24, Math.max(0, iid - 1), c1P, c2P, gColP);
        }
      }
    }

    /* 4. KHUNG BINH LUAN TAI KHOAN (CommentCell chuan GD 2.2) + nut lich su ben trai + mui ten xanh ben phai */
    var cbX = 44, cbY = 108, cbW = 232, cbH = 80;
    ctx.fillStyle = '#844321';
    _roundRect(cbX, cbY, cbW, cbH, 6); ctx.fill();
    ctx.fillStyle = '#a86036';
    _roundRect(cbX + 1.5, cbY + 1.5, cbW - 3, cbH - 3, 5); ctx.fill();

    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'btn_chatHistory_001.png', px + 6, cbY - 4, 19, 19);
    }

    var comms = pp.comments || [];
    var cIdx0 = pp.commentIdx || 0;
    if (pp.commentsLoading) {
      _drawGDLoadingCircle(cbX + cbW / 2, cbY + cbH / 2, 14);
    } else if (comms.length > 0) {
      ctx.save();
      ctx.beginPath();
      _roundRect(cbX + 2, cbY + 2, cbW - 4, cbH - 4, 4);
      ctx.clip();
      var cardH = 66;
      for (var ci = 0; ci < 2 && (cIdx0 + ci) < comms.length; ci++) {
        var cm = comms[cIdx0 + ci];
        var cy = cbY + 3 + ci * (cardH + 3);
        ctx.fillStyle = ((cIdx0 + ci) % 2 === 0) ? '#9e562d' : '#b86c3e';
        _roundRect(cbX + 3, cy, cbW - 6, cardH, 4); ctx.fill();

        /* Ten vang ben trai + Likes (icon + so trang) ben phai */
        _goldTextAligned(pName, cbX + 10, cy + 12, 8.2, 'left');
        var lkVal = cm.likes || 0;
        var lkStr = String(lkVal);
        var lkW = _measurePusab('bigFont.png', lkStr, 6.2);
        _whiteText(lkStr, cbX + cbW - 10, cy + 12, 6.2, 'right');
        if (window.Assets && Assets.drawSprite) {
          Assets.drawSprite(ctx, lkVal < 0 ? 'GJ_dislikesIcon_001.png' : 'GJ_likesIcon_001.png', cbX + cbW - 14 - lkW - 12, cy + 5.5, 12, 12);
        }

        /* Noi dung binh luan chatFont mau trang (tu dong xuong dong toi da 2 dong) */
        var rawTxt = String(cm.text || '');
        var maxCW = cbW - 22;
        var wordsC = rawTxt.split(' ');
        var cLines = [];
        var lineC = '';
        for (var wi = 0; wi < wordsC.length; wi++) {
          var cand = lineC ? (lineC + ' ' + wordsC[wi]) : wordsC[wi];
          var mwC = (window.Assets && Assets.measureBMText) ? Assets.measureBMText('chatFont.png', cand, 7.6) : (cand.length * 4.4);
          if (lineC && mwC > maxCW) {
            cLines.push(lineC);
            lineC = wordsC[wi];
            if (cLines.length >= 2) break;
          } else {
            lineC = cand;
          }
        }
        if (lineC && cLines.length < 2) cLines.push(lineC);
        var txtBaseY = (cLines.length > 1) ? (cy + 30) : (cy + 36);
        for (var liC = 0; liC < cLines.length; liC++) {
          _chatText(cLines[liC], cbX + 10, txtBaseY + liC * 12, 7.6, 'left', '#ffffff');
        }

        /* Thoi gian dang goc duoi phai */
        if (cm.age) {
          _chatText(cm.age + ' ago', cbX + cbW - 9, cy + cardH - 8, 5.2, 'right', '#4a230f');
        }
      }
      ctx.restore();
    } else {
      _chatText('No posts yet.', cbX + cbW / 2, cbY + cbH / 2, 7.0, 'center', '#ead2be');
    }

    /* Mui ten xanh chuyen trang binh luan (GJ_arrow_01_001.png mau xanh la) */
    if (window.Assets && Assets.drawSprite) {
      if (cIdx0 > 0 || (pp.commentPage || 0) > 0) {
        Assets.drawSprite(ctx, 'GJ_arrow_01_001.png', px + 7, cbY + 34, 15, 20, false);
      }
      if ((cIdx0 + 1 < comms.length) || comms.length >= 10) {
        Assets.drawSprite(ctx, 'GJ_arrow_01_001.png', px + pw - 22, cbY + 34, 15, 20, true);
      }
    }

    /* 5. THANH NUT DUOI CUNG: Follow (trai), Add Friend + Block (giua), Lists + Levels (phai) */
    if (window.Assets && Assets.drawSprite) {
      /* Heart Follow + <- Follow */
      Assets.drawSprite(ctx, pp.followed ? 'gj_heartOn_001.png' : 'gj_heartOff_001.png', 44, 198, 20, 19);
      Assets.drawSprite(ctx, 'GJ_followTxt_001.png', 66, 203, 35, 11.5);

      /* Giua: Add Friend (accountBtn_requests_001) + Block User (+ Send Message neu cho phep) */
      var canMsg = (inf.messagesState === 0);
      var midX0 = canMsg ? 116 : 131;
      Assets.drawSprite(ctx, 'accountBtn_requests_001.png', midX0, 196, 24, 24);
      Assets.drawSprite(ctx, 'accountBtn_blocked_001.png', midX0 + 30, 196, 24, 24);
      if (canMsg) {
        Assets.drawSprite(ctx, 'accountBtn_messages_001.png', midX0 + 60, 196, 24, 24);
      }

      /* Ben phai: Lists -> [book] + Levels [folder] */
      Assets.drawSprite(ctx, 'GJ_myListsTxt_001.png', 208, 202, 34, 12);
      Assets.drawSprite(ctx, 'accountBtn_myLists_001.png', 245, 196, 24, 24);
      Assets.drawSprite(ctx, 'GJ_myLevelsTxt_001.png', 274, 186, 26, 9);
      Assets.drawSprite(ctx, 'accountBtn_myLevels_001.png', 275, 196, 24, 24);

      /* 2 nut goc ngoai khung: Close X (tren-trai) & Reload (duoi-trai) */
      Assets.drawSprite(ctx, 'GJ_closeBtn_001.png', 4, 2, 26, 26);
      Assets.drawSprite(ctx, 'GJ_replayBtn_001.png', 4, 211, 26, 26);
    }

    /* 6. Popup Info (i) chi tiet chi so (ProfilePage::onInfo) */
    if (pp.infoModal) {
      var infoStr = '<cy>Stars:</c> ' + _fmtComma(stStars) +
        '\n<cb>Moons:</c> ' + _fmtComma(stMoons) +
        '\n<ca>Diamonds:</c> ' + _fmtComma(stDiam) +
        '\n<co>Secret Coins:</c> ' + _fmtComma(stSCoin) +
        '\n<cl>User Coins:</c> ' + _fmtComma(stUCoin) +
        '\n<cr>Demons:</c> ' + _fmtComma(stDemon);
      _drawRichAlertPopup(pName, infoStr);
    }
  }

  /* LeaderboardsLayer (Scores trong Tools/CreatorLayer - chuan GD 2.2) */
  function _drawScoresPage(st) {
    if (window.Assets && Assets.ensureIconAtlas) Assets.ensureIconAtlas();
    if (window.Assets && Assets.ensureGarageSheets) Assets.ensureGarageSheets();
    _drawGDBlueBgAndCorners(true);

    /* Goc duoi trai: nut (i) Info; Goc duoi phai: nut Reload */
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'GJ_infoIcon_001.png', 6, H - 24, 16, 16);
      Assets.drawSprite(ctx, 'GJ_replayBtn_001.png', W - 28, H - 28, 22, 22);
    }

    var activeTab = st.scoreTab || 0;
    var activeStat = (activeTab === 3) ? 0 : (st.scoreStat || 0);
    var tabDefs = [
      { on: 'top_tab_on_001.png',      off: 'top_tab_off_001.png' },
      { on: 'friends_tab_on_001.png',  off: 'friends_tab_off_001.png' },
      { on: 'global_tab_on_001.png',   off: 'global_tab_off_001.png' },
      { on: 'creators_tab_on_001.png', off: 'creators_tab_off_001.png' }
    ];

    /* Khung bang chinh ben trai-giua (nhuong cot phai cho 4 nut Stat Stars/Moons/Demons/Coins) */
    var bx = 26, by = 24, bw = 242, bh = 200;
    var listTop = 40, rowH = 43, listH = rowH * 4; /* 4 hang visible = 172px (40..212) */

    /* 1. Ve 3 tab KHONG duoc chon nam PHIA SAU thanh vien xanh tren cua bang (giong C toggleTabButtons z=-1) */
    if (window.Assets && Assets.drawSprite) {
      for (var tiOff = 0; tiOff < 4; tiOff++) {
        if (tiOff === activeTab) continue;
        Assets.drawSprite(ctx, tabDefs[tiOff].off, 30 + tiOff * 58, 9, 57, 20);
      }
    }

    /* 2. Nen nau cua danh sach */
    ctx.fillStyle = '#925330';
    ctx.fillRect(bx + 6, by + 12, bw - 12, bh - 22);

    /* 3. Ve 4 hang GJScoreCell */
    var items = st.items || [];
    var totalCnt = items.length;
    var scroll0 = st.scoreScroll || 0;
    var accInfo = (window.MenuHome && MenuHome.getAccountInfo) ? MenuHome.getAccountInfo() : null;
    var myAccId = (accInfo && accInfo.loggedIn && accInfo.accountId) ? accInfo.accountId : 0;

    if (!st.loading && totalCnt > 0) {
      for (var r = 0; r < 4 && (scroll0 + r) < totalCnt; r++) {
        var idx = scroll0 + r;
        var it = items[idx];
        var ry = listTop + r * rowH;
        var isSel = (idx === st.selIdx);
        var isMe = (myAccId > 0 && it.accountId === myAccId);

        /* Mau nen xen ke chuan GD (hoac cam vang #e6960a cho tai khoan hien tai) */
        ctx.fillStyle = isMe ? '#e6960a' : ((idx % 2 === 0) ? '#a1582c' : '#c2723e');
        ctx.fillRect(bx + 7, ry, bw - 14, rowH - 1);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
        ctx.fillRect(bx + 7, ry + rowH - 1, bw - 14, 1);

        if (isSel) {
          ctx.fillStyle = 'rgba(255, 255, 160, 0.09)';
          ctx.fillRect(bx + 7, ry, bw - 14, rowH - 1);
          ctx.strokeStyle = '#ffff00';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(bx + 8, ry + 0.8, bw - 16, rowH - 2.4);
        }

        /* Cot trai: Icon nhan vat GD 2.2 that (du 1,207 icon) + So hang vang ben duoi */
        var icCx = bx + 22;
        var c1 = _gdColorHex(it.color1 !== undefined ? it.color1 : 0);
        var c2 = _gdColorHex(it.color2 !== undefined ? it.color2 : 3);
        var gCol = (it.special === 2) ? _gdColorHex(it.color3 >= 0 ? it.color3 : it.color2) : null;
        if (!_drawRealGDIcon(it.iconType || 0, it.iconId || 1, icCx - 10, ry + 4, 20, c1, c2, gCol)) {
          _drawGarageTabIcon(it.iconType || 0, icCx - 10, ry + 4, 20, Math.max(0, (it.iconId || 1) - 1), c1, c2, gCol);
        }

        var rankStr = String(it.rank || (idx + 1));
        var rankSz = (rankStr.length >= 4) ? 6.2 : ((rankStr.length === 3) ? 7.0 : 8.2);
        _goldTextAligned(rankStr, icCx, ry + 34, rankSz, 'center');

        /* Hoan doi chi so theo Stat dang chon (chuan 100% C++ GJScoreCell::loadFromScore) */
        var s1Val = it.stars || 0,       s1Spr = 'GJ_starsIcon_001.png';
        var s2Val = it.moons || 0,       s2Spr = 'GJ_moonsIcon_001.png';
        var uVal  = it.userCoins || 0,   uSpr  = 'GJ_coinsIcon2_001.png';
        var dVal  = it.demons || 0,      dSpr  = 'GJ_demonIcon_001.png';
        if (activeStat === 1) {
          s1Val = it.moons || 0;     s1Spr = 'GJ_moonsIcon_001.png';
          s2Val = it.stars || 0;     s2Spr = 'GJ_starsIcon_001.png';
        } else if (activeStat === 2) {
          s1Val = it.demons || 0;    s1Spr = 'GJ_demonIcon_001.png';
          dVal  = it.stars || 0;     dSpr  = 'GJ_starsIcon_001.png';
        } else if (activeStat === 3) {
          s1Val = it.userCoins || 0; s1Spr = 'GJ_coinsIcon2_001.png';
          uVal  = it.stars || 0;     uSpr  = 'GJ_starsIcon_001.png';
        }

        /* Hang 1: Ten nguoi choi (goldFont, hoac cyan #5affff neu chua dang ky acc) + Stat 1 + Stat 2 */
        var rx0 = bx + 38;
        var maxR = bx + bw - 10;
        var pName = String(it.name || 'Player');
        var nameSz = 8.8;
        var nameW = _measurePusab('goldFont.png', pName, nameSz);
        if (nameW > 80) {
          nameSz = Math.max(6.2, nameSz * (80 / nameW));
          nameW = _measurePusab('goldFont.png', pName, nameSz);
        }
        if (it.accountId < 1 && activeTab !== 0) {
          if (window.Assets && Assets.drawBMText) {
            Assets.drawBMText(ctx, 'bigFont.png', pName, rx0, ry + 13, nameSz * 0.92, 'left', '#5affff');
          } else {
            _whiteText(pName, rx0, ry + 13, nameSz * 0.92, 'left');
          }
        } else {
          _goldTextAligned(pName, rx0, ry + 13, nameSz, 'left');
        }

        var r1StrA = _fmtComma(s1Val);
        var r1StrB = _fmtComma(s2Val);
        var r1Sz = 6.6;
        var r1Ic = 10.5;
        var r1Gap = 5;
        var r1Need = _measurePusab('bigFont.png', r1StrA, r1Sz) + 2 + r1Ic + r1Gap + _measurePusab('bigFont.png', r1StrB, r1Sz) + 2 + r1Ic;
        var r1Avail = maxR - (rx0 + nameW + 5);
        var r1Sc = (r1Need > r1Avail && r1Avail > 24) ? (r1Avail / r1Need) : 1;
        var r1X = rx0 + nameW + 5;
        var r1Y = ry + 13;
        var wA = _measurePusab('bigFont.png', r1StrA, r1Sz * r1Sc);
        _whiteText(r1StrA, r1X, r1Y, r1Sz * r1Sc, 'left');
        r1X += wA + 2 * r1Sc;
        if (window.Assets && Assets.drawSprite) {
          Assets.drawSprite(ctx, s1Spr, r1X, r1Y - (r1Ic * r1Sc) * 0.5, r1Ic * r1Sc, r1Ic * r1Sc);
        }
        r1X += (r1Ic + r1Gap) * r1Sc;
        var wB = _measurePusab('bigFont.png', r1StrB, r1Sz * r1Sc);
        _whiteText(r1StrB, r1X, r1Y, r1Sz * r1Sc, 'left');
        r1X += wB + 2 * r1Sc;
        if (window.Assets && Assets.drawSprite) {
          Assets.drawSprite(ctx, s2Spr, r1X, r1Y - (r1Ic * r1Sc) * 0.5, r1Ic * r1Sc, r1Ic * r1Sc);
        }

        /* Hang 2: Diamonds, Secret Coins, User Coins (hoac swapped), Demons (hoac swapped), Creator Points (>0) */
        var r2List = [
          [_fmtComma(it.diamonds || 0), 'GJ_diamondsIcon_001.png'],
          [_fmtComma(it.secretCoins || 0), 'GJ_coinsIcon_001.png'],
          [_fmtComma(uVal), uSpr],
          [_fmtComma(dVal), dSpr]
        ];
        if ((it.cp || 0) > 0) {
          r2List.push([_fmtComma(it.cp), 'GJ_hammerIcon_001.png']);
        }
        var r2Sz = (r2List.length >= 5) ? 5.6 : 6.1;
        var r2Ic = 9.5;
        var r2Gap = 4.5;
        var r2Need = 0;
        for (var k0 = 0; k0 < r2List.length; k0++) {
          r2Need += _measurePusab('bigFont.png', r2List[k0][0], r2Sz) + 2 + r2Ic + (k0 > 0 ? r2Gap : 0);
        }
        var r2Avail = maxR - rx0;
        var r2Sc = (r2Need > r2Avail && r2Avail > 24) ? (r2Avail / r2Need) : 1;
        var r2X = rx0;
        var r2Y = ry + 31;
        for (var k1 = 0; k1 < r2List.length; k1++) {
          var sTxt = r2List[k1][0];
          var swK = _measurePusab('bigFont.png', sTxt, r2Sz * r2Sc);
          _whiteText(sTxt, r2X, r2Y, r2Sz * r2Sc, 'left');
          r2X += swK + 2 * r2Sc;
          if (window.Assets && Assets.drawSprite) {
            Assets.drawSprite(ctx, r2List[k1][1], r2X, r2Y - (r2Ic * r2Sc) * 0.5, r2Ic * r2Sc, r2Ic * r2Sc);
          }
          r2X += (r2Ic + r2Gap) * r2Sc;
        }
      }

      /* Thanh cuon nho ben mep phai danh sach neu > 4 nguoi choi */
      if (totalCnt > 4) {
        var sbX = bx + bw - 9.5;
        var sbH = listH - 8;
        var thumbH = Math.max(14, Math.round(sbH * (4 / totalCnt)));
        var thumbY = listTop + 4 + Math.round((sbH - thumbH) * (scroll0 / Math.max(1, totalCnt - 4)));
        ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
        ctx.fillRect(sbX, listTop + 4, 2.5, sbH);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.fillRect(sbX, thumbY, 2.5, thumbH);
      }
    }

    /* 4. Khung vien xanh la / cyan cua bang (GJ_table_side / top / bottom) */
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'GJ_table_side_001.png', bx - 2, by + 12, 11, bh - 22, false);
      Assets.drawSprite(ctx, 'GJ_table_side_001.png', bx + bw - 9, by + 12, 11, bh - 22, true);
      Assets.drawSprite(ctx, 'GJ_table_top_001.png', bx - 5, by + 2, bw + 10, 18);
      Assets.drawSprite(ctx, 'GJ_table_bottom_001.png', bx - 5, by + bh - 16, bw + 10, 22);
    }

    /* 5. Ve tab DANG CHON nam PHIA TREN thanh vien xanh (giong C toggleTabButtons z=2, lien mach vao khung!) */
    if (window.Assets && Assets.drawSprite && tabDefs[activeTab]) {
      Assets.drawSprite(ctx, tabDefs[activeTab].on, 30 + activeTab * 58, 8, 57, 22);
    }

    /* 6. Loading hoac Thong bao rong / can dang nhap */
    if (st.loading) {
      _drawGDLoadingCircle(bx + bw / 2, listTop + listH / 2, 18);
    } else if (st.errorMsg && !totalCnt) {
      _chatText(st.errorMsg, bx + bw / 2, listTop + listH / 2, 7.2, 'center', '#ffffff');
    }

    /* 7. Cot phai: 4 nut chon Stat (Stars, Moons, Demons, User Coins) - AN khi o tab Creators (giong C L483991!) */
    if (activeTab !== 3 && window.Assets && Assets.drawSprite) {
      var statIcons = [
        'GJ_starsIcon_001.png',
        'GJ_moonsIcon_001.png',
        'GJ_demonIcon_001.png',
        'GJ_coinsIcon2_001.png'
      ];
      for (var sb = 0; sb < 4; sb++) {
        var sbx = 282, sby = 54 + sb * 34;
        var bgSpr = (sb === activeStat) ? 'GJ_button_02-hd.png' : 'GJ_button_01-hd.png';
        Assets.drawSprite(ctx, bgSpr, sbx, sby, 28, 28);
        Assets.drawSprite(ctx, statIcons[sb], sbx + 5.5, sby + 5.5, 17, 17);
      }
    }

    /* 8. Popup Info (i) hoac Profile nguoi choi */
    if (st.scoreInfoPopup) {
      _drawRichAlertPopup(st.scoreInfoPopup.title, st.scoreInfoPopup.text);
    } else if (st.scoreProfilePopup) {
      _drawScoreProfilePopup(st.scoreProfilePopup);
    }
  }

  function _drawBrowser() {
    var st = (window.MenuBrowser && MenuBrowser.getState) ? MenuBrowser.getState() : { title: 'Levels', items: [] };
    if (st.mode === 'daily') { _drawDailyPage(st); return; }
    if (st.mode === 'gauntlets') { _drawGauntletsPage(st); return; }
    if (st.mode === 'scores') { _drawScoresPage(st); return; }

    _drawGDBlueBgAndCorners(true);

    /* Goc tren phai: 1 TO 3 OF 36055 + o vuong trang [ 1 ] */
    var totalCnt = (st.items && st.items.length) ? st.items.length : 0;
    var pageStart = Math.floor((st.selIdx || 0) / 3) * 3;
    var pageEnd = Math.min(totalCnt, pageStart + 3);
    if (totalCnt > 0) {
      var totDisp = (st.mode === 'mappacks' && st.items[0] && st.items[0].totalPacks)
        ? st.items[0].totalPacks
        : (st.totalCount && st.totalCount > totalCnt ? st.totalCount : totalCnt);
      var dispStart = (st.page || 0) * 10 + pageStart + 1;
      var dispEnd = (st.page || 0) * 10 + pageEnd;
      _goldTextAligned(dispStart + ' to ' + dispEnd + ' of ' + totDisp, W - 7, 9, 6.8, 'right');
      if (st.mode === 'search' || st.mode === 'mappacks' || st.mode === 'lists') {
        _drawGDRoundBtn(W - 23, 18, 17, 17, '#44f4ff', '#00a4d8', false);
        _whiteText(String((st.page || 0) + 1), W - 14.5, 26.5, 7.2, 'center');
      }
    }

    /* Goc duoi trai (info) & goc duoi phai (reload) */
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'GJ_infoIcon_001.png', 7, H - 25, 16, 16);
      Assets.drawSprite(ctx, 'GJ_replayBtn_001.png', W - 29, H - 29, 24, 24);
    }

    /* Khung bang Online Levels dung sprite goc GD (fill kin khong de trong) */
    var bx = 34, by = 26, bw = 252, bh = 192;
    ctx.fillStyle = '#925330';
    ctx.fillRect(bx + 6, by + 16, bw - 12, bh - 24);

    var _drawBrowserTableFrame = function () {
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_table_side_001.png', bx - 2, by + 16, 12, bh - 28, false);
        Assets.drawSprite(ctx, 'GJ_table_side_001.png', bx + bw - 10, by + 16, 12, bh - 28, true);
        Assets.drawSprite(ctx, 'GJ_table_top_001.png', bx - 6, by - 4, bw + 12, 28);
        Assets.drawSprite(ctx, 'GJ_table_bottom_001.png', bx - 5, by + bh - 18, bw + 10, 27);
      }
      if (st.mode === 'lists' && window.Assets && Assets.drawSprite && Assets.drawSprite(ctx, 'topListsLabel_001.png', W / 2 - 58, by - 5, 116, 22)) {
        /* TOP [book] LISTS sprite goc */
      } else if (st.isFeatured && window.Assets && Assets.drawSprite && Assets.drawSprite(ctx, 'featuredLabel_001.png', W / 2 - 64, by - 12, 128, 25)) {
        /* FEATURED gold pixel sprite goc */
      } else {
        _whiteText(st.title || 'Online Levels', W / 2, by + 8, 10.5, 'center');
      }
    };

    if (st.loading) {
      _drawBrowserTableFrame();
      _whiteText(st.errorMsg || 'Loading...', W / 2, H / 2, 8.5, 'center');
      return;
    }
    if (st.errorMsg && !totalCnt) {
      _drawBrowserTableFrame();
      _chatText(st.errorMsg, W / 2, H / 2, 7.5, 'center', '#ffffff');
      return;
    }

    for (var i = 0; i < 3 && (pageStart + i) < totalCnt; i++) {
      var idx = pageStart + i;
      var it = st.items[idx];
      var ry = 44 + i * 52;
      var isSel = (idx === st.selIdx);

      ctx.fillStyle = (i % 2 === 0) ? '#9e5d38' : '#854c2b';
      ctx.fillRect(bx + 8, ry, bw - 16, 51);
      ctx.fillStyle = '#000000';
      ctx.fillRect(bx + 8, ry + 51, bw - 16, 1);

      if (isSel) {
        ctx.fillStyle = 'rgba(255, 255, 160, 0.08)';
        ctx.fillRect(bx + 8, ry, bw - 16, 51);
        ctx.strokeStyle = '#ffff00';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(bx + 9, ry + 1, bw - 18, 49);
      }

      if (st.mode === 'scores') {
        _goldTextAligned('#' + it.rank + ' ' + it.name, bx + 18, ry + 18, 9.0, 'left');
        _whiteText('Stars: ' + it.stars + '  Demons: ' + it.demons, bx + 18, ry + 36, 6.0, 'left');
        continue;
      }

      /* ---- MAP PACKS ROW (giong anh Alpha Pack / Beginner Pack) ---- */
      if (st.mode === 'mappacks') {
        var mpCx = bx + 28, mpCy = ry + 20;
        _drawDifficultyBadge(it, mpCx, mpCy, 22);
        _whiteText((it.diff && it.diff.name) ? it.diff.name : 'Easy', mpCx, ry + 38, 4.6, 'center');

        var mpName = it.name || 'Map Pack';
        if (mpName.length > 16) mpName = mpName.substring(0, 15) + '..';
        if (window.Assets && Assets.drawBMText) {
          Assets.drawBMText(ctx, 'bigFont.png', mpName, bx + 118, ry + 12, 9.2, 'center', it.textColor || '#50ff50');
        } else {
          _whiteText(mpName, bx + 118, ry + 12, 9.0, 'center');
        }
        /* Thanh tien do nau 0/3 */
        ctx.fillStyle = '#5c2d16';
        _roundRect(bx + 54, ry + 22, 128, 9, 4.5); ctx.fill();
        _whiteText('0/' + ((it.levels && it.levels.length) || 3), bx + 118, ry + 26.5, 5.2, 'center');

        /* Stars + Secret Coin */
        _whiteText(String(it.stars || 0), bx + 98, ry + 41, 7.2, 'right');
        if (window.Assets && Assets.drawSprite) {
          Assets.drawSprite(ctx, 'GJ_starsIcon_001.png', bx + 101, ry + 36, 10, 10);
          _whiteText(String(it.coins || 0), bx + 134, ry + 41, 7.2, 'right');
          Assets.drawSprite(ctx, 'GJ_coinsIcon_001.png', bx + 137, ry + 36, 10, 10);
        }

        /* Nut VIEW xanh la ben phai */
        var vBtnX = bx + bw - 56, vBtnY = ry + 13;
        _drawGDRoundBtn(vBtnX, vBtnY, 42, 24, '#b8f818', '#4fa800', isSel);
        _whiteText('View', vBtnX + 21, vBtnY + 12, 7.2, 'center');
        continue;
      }

      /* ---- TOP LISTS ROW (giong anh Fresh Coat of Paint / Spelunky) ---- */
      if (st.mode === 'lists') {
        var ltCx = bx + 26, ltCy = ry + 16;
        _drawDifficultyBadge(it, ltCx, ltCy, 20);
        _whiteText((it.diff && it.diff.demon) ? 'Demon' : (it.diff ? it.diff.name : 'Normal'), ltCx, ry + 30, 4.2, 'center');
        if (it.diamonds > 0) {
          _whiteText(String(it.diamonds), ltCx - 1, ry + 41, 5.2, 'right');
          if (window.Assets && Assets.drawSprite) {
            Assets.drawSprite(ctx, 'GJ_diamondsIcon_001.png', ltCx + 1, ry + 37, 8, 8);
          }
        }

        var ltName = it.name || 'List';
        if (ltName.length > 17) ltName = ltName.substring(0, 16) + '..';
        _whiteText(ltName, bx + 46, ry + 9, 7.6, 'left');
        _goldTextAligned('by ' + (it.author || 'Player'), bx + 46, ry + 19, 5.8, 'left');

        /* Thanh tien do nau 0/5 + Diamond */
        ctx.fillStyle = '#5c2d16';
        _roundRect(bx + 46, ry + 26, 98, 8, 4); ctx.fill();
        var reqCnt = it.countForReward || Math.min(5, (it.levels && it.levels.length) || 5);
        _whiteText('0/' + reqCnt, bx + 95, ry + 30, 4.8, 'center');
        if (window.Assets && Assets.drawSprite) {
          Assets.drawSprite(ctx, 'GJ_diamondsIcon_001.png', bx + 140, ry + 26, 8, 8);
        }

        /* Downloads + Likes + Checkmark 0/N */
        var lx = bx + 46, ly = ry + 42;
        if (window.Assets && Assets.drawSprite) {
          Assets.drawSprite(ctx, 'GJ_downloadsIcon_001.png', lx, ly - 4, 8, 8);
          lx += 10;
          var dls = _fmtNumK(it.downloads || 0);
          _whiteText(dls, lx, ly, 4.6, 'left');
          lx += ((Assets.measureBMText ? Assets.measureBMText('bigFont.png', dls, 4.6) : dls.length * 3.5) + 7);

          Assets.drawSprite(ctx, 'GJ_likesIcon_001.png', lx, ly - 4, 8, 8);
          lx += 10;
          var lks = _fmtNumK(it.likes || 0);
          _whiteText(lks, lx, ly, 4.6, 'left');
          lx += ((Assets.measureBMText ? Assets.measureBMText('bigFont.png', lks, 4.6) : lks.length * 3.5) + 7);

          Assets.drawSprite(ctx, 'GJ_completesIcon_001.png', lx, ly - 4, 8, 8);
          _whiteText('0/' + ((it.levels && it.levels.length) || 0), lx + 10, ly, 4.6, 'left');
        }

        /* Nut VIEW xanh la ben phai */
        var lvBtnX = bx + bw - 56, lvBtnY = ry + 13;
        _drawGDRoundBtn(lvBtnX, lvBtnY, 42, 24, '#b8f818', '#4fa800', isSel);
        _whiteText('View', lvBtnX + 21, lvBtnY + 12, 7.2, 'center');
        continue;
      }

      /* Cot trai: Lua Epic/Legendary/Mythic + 5 mat Demon + Sao/Trang + 3 User Coins */
      var faceCx = bx + 26, faceCy = ry + 15;
      _drawDifficultyBadge(it, faceCx, faceCy, 20);
      _whiteText((it.diff && it.diff.demon) ? 'Demon' : (it.diff ? it.diff.name : 'Normal'), faceCx, ry + 28, 4.0, 'center');
      if (it.stars) {
        var isPlat = (it.lengthIdx === 5 || it.lengthName === 'Plat.');
        _whiteText(String(it.stars), faceCx - 1, ry + 37, 5.0, 'right');
        if (window.Assets && Assets.drawSprite) {
          Assets.drawSprite(ctx, isPlat ? 'GJ_moonsIcon_001.png' : 'GJ_starsIcon_001.png', faceCx + 1, ry + 33, 8, 8);
        }
      }
      if (it.coins && it.coins > 0 && window.Assets && Assets.drawSprite) {
        var cCnt = Math.min(3, it.coins);
        var cStart = faceCx - (cCnt * 7) / 2;
        for (var uci = 0; uci < cCnt; uci++) {
          Assets.drawSprite(ctx, 'GJ_coinsIcon2_001.png', cStart + uci * 7, ry + 42, 7, 7);
        }
      }

      /* Cot giua: Ten + Tac gia (+ High Object badge) + Ten nhac + Thong so chuan GD */
      var lvTitle = it.name || 'Level';
      if (lvTitle.length > 17) lvTitle = lvTitle.substring(0, 16) + '..';
      _whiteText(lvTitle, bx + 45, ry + 10, 7.6, 'left');

      var authorTxt = 'by ' + (it.author || 'Player');
      if (authorTxt.length > 18) authorTxt = authorTxt.substring(0, 17) + '..';
      _goldTextAligned(authorTxt, bx + 45, ry + 21, 5.6, 'left');
      if ((it.objectCount && it.objectCount >= 40000) && window.Assets && Assets.drawSprite) {
        var aw = (Assets.measureBMText) ? Assets.measureBMText('goldFont.png', authorTxt, 5.6) : (authorTxt.length * 4);
        Assets.drawSprite(ctx, 'highObjectIcon_001.png', bx + 48 + aw, ry + 17, 8, 8);
      }

      var songCol = (it.customSongId > 0) ? '#ff77ff' : '#40d8ff';
      _chatText(it.songName || 'Stereo Madness', bx + 45, ry + 31, 5.6, 'left', songCol);

      var ORB_MAX = [0, 0, 50, 75, 125, 175, 225, 275, 350, 425, 500];
      var orbCap = (it.stars && it.stars >= 2 && it.stars <= 10) ? ORB_MAX[it.stars] : 0;

      var sx = bx + 45, sy = ry + 42;
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_timeIcon_001.png', sx, sy - 4, 8, 8);
        sx += 10;
        var lStr = it.lengthName || 'Medium';
        _whiteText(lStr, sx, sy, 4.4, 'left');
        sx += ((Assets.measureBMText ? Assets.measureBMText('bigFont.png', lStr, 4.4) : lStr.length * 3.5) + 6);

        if (it.downloads !== undefined) {
          Assets.drawSprite(ctx, 'GJ_downloadsIcon_001.png', sx, sy - 4, 8, 8);
          sx += 10;
          var dlStr = _fmtNumK(it.downloads);
          _whiteText(dlStr, sx, sy, 4.4, 'left');
          sx += ((Assets.measureBMText ? Assets.measureBMText('bigFont.png', dlStr, 4.4) : dlStr.length * 3.5) + 6);

          Assets.drawSprite(ctx, 'GJ_likesIcon_001.png', sx, sy - 4, 8, 8);
          sx += 10;
          var lkStr = _fmtNumK(it.likes);
          _whiteText(lkStr, sx, sy, 4.4, 'left');
          sx += ((Assets.measureBMText ? Assets.measureBMText('bigFont.png', lkStr, 4.4) : lkStr.length * 3.5) + 6);
        }
        if (orbCap > 0) {
          Assets.drawSprite(ctx, 'currencyOrbIcon_001.png', sx, sy - 4, 8, 8);
          _whiteText('0/' + orbCap, sx + 10, sy, 4.4, 'left');
        }
      }

      /* Nut GET IT mau xanh cyan ben phai (dung 9-slice GJ_button_02-hd.png) */
      var gBtnX = bx + bw - 56, gBtnY = ry + 15;
      _drawGDRoundBtn(gBtnX, gBtnY, 42, 20, '#44f4ff', '#00a4d8', isSel);
      _whiteText('Get It', gBtnX + 21, gBtnY + 10, 6.0, 'center');
    }

    _drawBrowserTableFrame();

    if (window.Assets && Assets.drawSprite) {
      if (st.page > 0) Assets.drawSprite(ctx, 'GJ_arrow_01_001.png', 8, 110, 15, 19, false);
      Assets.drawSprite(ctx, 'GJ_arrow_01_001.png', W - 23, 110, 15, 19, true);
    }
  }

  function _fmtComma(n) {
    return String(n || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function _drawLevelInfo() {
    var st = (window.MenuLevelInfo && MenuLevelInfo.getState) ? MenuLevelInfo.getState() : { meta: {} };
    var it = st.meta || {};
    _drawGDBlueBgAndCorners(true);

    /* 1. Tieu de ten level + BY AUTHOR + <- View Profile (khong de len icon dau treo ben phai) */
    _whiteText(it.name || 'Level', W / 2, 13, 10.5, 'center');
    var authLabel = 'by ' + (it.author || 'Player');
    _goldTextAligned(authLabel, W / 2, 27, 7.2, 'center');
    if (window.Assets && Assets.drawSprite) {
      var estAuthHalf = Math.min(54, Math.max(24, authLabel.length * 3.1));
      var vpX = Math.min(218, Math.round(W / 2 + estAuthHalf + 3));
      var vpW = Math.max(36, Math.min(46, 260 - vpX));
      Assets.drawSprite(ctx, 'GJ_viewProfileTxt_001.png', vpX, 21, vpW, 11);
    }

    /* Icon dau nguoi nho treo day ben phai tieu de (can le tranh de len View Profile & nut X) */
    ctx.fillStyle = '#a06028'; ctx.fillRect(272, 0, 2, 11);
    ctx.fillStyle = '#38d8ff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(273, 18, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffbe18'; ctx.fillRect(269, 14, 8, 8); ctx.strokeRect(269, 14, 8, 8);

    /* 2. Ben trai nut Play: Lua Epic / Hao quang Featured + 5 mat Demon + ten do kho + so sao */
    var faceX = 96, faceY = 64;
    _drawDifficultyBadge(it, faceX, faceY, 22);
    var dLabel = (it.diff && it.diff.name) ? it.diff.name : 'Normal';
    if (dLabel.indexOf(' ') !== -1) {
      var dp = dLabel.split(' ');
      _whiteText(dp[0], faceX, 82, 4.6, 'center');
      _whiteText(dp[1], faceX, 89, 4.6, 'center');
    } else {
      _whiteText(dLabel, faceX, 84, 4.8, 'center');
    }
    if (it.stars) {
      _whiteText(String(it.stars), faceX - 2, 99, 5.8, 'right');
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_starsIcon_001.png', faceX + 1, 94, 9, 9);
      }
    }

    /* 3. O giua: Nut Play tron xanh la to */
    var pPulse = Math.sin((typeof frame !== 'undefined' ? frame : 0) * 0.1) * 1.5;
    if (window.Assets && Assets.drawSprite && Assets.drawSprite(ctx, 'GJ_playBtn2_001.png', 134 - pPulse / 2, 48 - pPulse / 2, 52 + pPulse, 52 + pPulse)) {
    } else {
      ctx.fillStyle = '#7dff00'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(W / 2, 74, 25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffe020'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(W / 2 - 7, 62); ctx.lineTo(W / 2 + 13, 74); ctx.lineTo(W / 2 - 7, 86); ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    /* 4. Ben phai nut Play: 4 chi so (Downloads, Likes, Length, Orbs) */
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'GJ_downloadsIcon_001.png', 208, 42, 11, 11);
      _whiteText(_fmtComma(it.downloads || 0), 224, 47, 6.2, 'left');

      Assets.drawSprite(ctx, 'GJ_likesIcon_001.png', 208, 58, 11, 11);
      _whiteText(_fmtComma(it.likes || 0), 224, 63, 6.2, 'left');

      Assets.drawSprite(ctx, 'GJ_timeIcon_001.png', 208, 74, 11, 11);
      _whiteText(it.lengthName || 'Medium', 224, 79, 6.2, 'left');

      Assets.drawSprite(ctx, 'currencyOrbIcon_001.png', 208, 90, 11, 11);
      _whiteText('0/500', 224, 95, 6.2, 'left');
    }

    /* 5. Hai thanh Normal Mode & Practice Mode */
    _whiteText('Normal Mode', W / 2, 114, 5.4, 'center');
    _drawPillBar(72, 121, 176, 10, 0, '#00ff00', '#001e5a');
    _whiteText('0%', W / 2, 126, 5.4, 'center');

    _whiteText('Practice Mode', W / 2, 139, 5.4, 'center');
    _drawPillBar(72, 146, 176, 10, 0, '#00d8ff', '#001e5a');
    _whiteText('0%', W / 2, 151, 5.4, 'center');

    /* 6. Hop nhac mau nau phia duoi (CustomSongWidget dung 9-slice GJ_square01-hd.png goc GD) */
    if (!(window.Assets && Assets.draw9Slice && Assets.draw9Slice(ctx, 'GJ_square01-hd.png', 62, 166, 196, 62, 28, 10))) {
      ctx.fillStyle = '#9e5d38'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2;
      _roundRect(62, 166, 196, 62, 5); ctx.fill(); ctx.stroke();
    }
    var sTitle = it.songName || 'Stereo Madness';
    if (sTitle.length > 20) sTitle = sTitle.substring(0, 19) + '..';
    _whiteText(sTitle, 74, 179, 8.0, 'left');
    var sArt = it.songArtist || 'RobTop';
    if (sArt.length > 12) sArt = sArt.substring(0, 11) + '..';
    _goldTextAligned('By: ' + sArt, 74, 195, 6.2, 'left');
    _drawGDRoundBtn(142, 189, 32, 13, '#b8f818', '#4fa800', false);
    _whiteText('More', 158, 195.5, 4.6, 'center');

    var sidW = parseInt(it.customSongId || 0, 10) || 0;
    var songDl = st.songDl || { state: 'idle', progress: 0 };
    if (sidW > 0) {
      if (songDl.state === 'loading') {
        _drawPillBar(74, 209, 138, 9, (songDl.progress || 0) / 100, '#44ff44', '#2a1608');
        _whiteText('Downloading ' + (songDl.progress || 0) + '%', 143, 213.5, 4.8, 'center');
      } else {
        var szStr = it.songSizeMB ? (Number(it.songSizeMB).toFixed(2) + 'MB') : '';
        var infoLine = 'SongID: ' + sidW + (szStr ? ('  Size: ' + szStr) : '');
        _chatText(infoLine, 74, 214, 5.4, 'left', songDl.state === 'done' ? '#80ff80' : '#ffe8a0');
      }
      if (window.Assets && Assets.drawSprite) {
        if (songDl.state === 'loading') {
          Assets.drawSprite(ctx, 'GJ_cancelDownloadBtn_001.png', 223, 181, 28, 28);
        } else if (songDl.state === 'done') {
          Assets.drawSprite(ctx, 'GJ_deleteSongBtn_001.png', 196, 184, 22, 22);
          Assets.drawSprite(ctx, st.previewingSong ? 'GJ_stopMusicBtn_001.png' : 'GJ_playMusicBtn_001.png', 223, 181, 28, 28);
        } else {
          Assets.drawSprite(ctx, 'GJ_downloadBtn_001.png', 223, 181, 28, 28);
        }
      }
    } else {
      _chatText('Official Soundtrack', 74, 214, 5.4, 'left', '#b8e8ff');
    }

    /* 7. Cac nut phu ben phai & goc duoi trai */
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'GJ_closeBtn_001.png', 292, 10, 22, 22);
      Assets.drawSprite(ctx, 'GJ_replayBtn_001.png', 292, 38, 22, 22);
      Assets.drawSprite(ctx, 'GJ_infoIcon_001.png', 294, 67, 18, 18);
      Assets.drawSprite(ctx, 'GJ_highscoreBtn_001.png', 292, 92, 22, 22);
      Assets.drawSprite(ctx, 'GJ_likeBtn_001.png', 292, 156, 22, 22);
      Assets.drawSprite(ctx, 'diffIcon_00_btn_001.png', 292, 186, 22, 22);

      /* Goc duoi trai: Settings, Info, Heart */
      Assets.drawSprite(ctx, 'GJ_optionsBtn_001.png', 7, 180, 16, 16);
      Assets.drawSprite(ctx, 'GJ_infoIcon_001.png', 9, 202, 14, 14);
      Assets.drawSprite(ctx, st.fav ? 'GJ_sFollowedIcon_001.png' : 'GJ_sFriendsIcon_001.png', 32, 200, 16, 16);

      /* Lists + Folder ben phai hop nhac */
      Assets.drawSprite(ctx, 'GJ_viewListsBtn_001.png', 268, 158, 16, 16);
      Assets.drawSprite(ctx, 'folderIcon_001.png', 268, 180, 16, 14);
    }

    if (st.toast) {
      _whiteText(st.toast, W / 2, H - 10, 6.2, 'center');
    }
  }

  /* ================================================================ */
  /*  MY LEVELS / EDIT LEVEL / LEVEL EDITOR (Create flow)             */
  /* ================================================================ */

  function _drawMyLevels() {
    var st = (window.MenuMyLevels && MenuMyLevels.getState) ? MenuMyLevels.getState() : {
      levels: [], selIdx: 0, scroll: 0, focusArea: 'new', allChecked: false
    };

    /* 1. Nen gradient xanh duong */
    try {
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0062e8');
      g.addColorStop(1, '#003299');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    } catch (e0) {
      ctx.fillStyle = '#0048c0';
      ctx.fillRect(0, 0, W, H);
    }

    /* 2. Goc trang tri duoi trai & duoi phai */
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'GJ_sideArt_001.png', 0, H - 38, 38, 38, false);
      Assets.drawSprite(ctx, 'GJ_sideArt_001.png', W - 38, H - 38, 38, 38, true);
    }

    /* 3. Ruot bang nau + danh sach level hoac chu TAP NEW TO CREATE A LEVEL! */
    ctx.fillStyle = '#995533';
    ctx.fillRect(46, 36, 228, 172);

    var lvs = st.levels || [];
    if (lvs.length === 0) {
      var parts = [
        ['TAP ', '#ffffff'],
        ['NEW', '#40ff40'],
        [' TO CREATE A ', '#ffffff'],
        ['LEVEL', '#55aaff'],
        ['!', '#ffffff']
      ];
      var totW = 0, pi;
      for (pi = 0; pi < parts.length; pi++) {
        totW += (window.Assets && Assets.measureBMText) ? Assets.measureBMText('bigFont.png', parts[pi][0], 8.2) : parts[pi][0].length * 5.5;
      }
      var curX = W / 2 - totW / 2;
      for (pi = 0; pi < parts.length; pi++) {
        if (window.Assets && Assets.drawBMText) {
          Assets.drawBMText(ctx, 'bigFont.png', parts[pi][0], curX, 122, 8.2, 'left', parts[pi][1]);
        }
        curX += (window.Assets && Assets.measureBMText) ? Assets.measureBMText('bigFont.png', parts[pi][0], 8.2) : parts[pi][0].length * 5.5;
      }
    } else {
      try {
        ctx.save();
        ctx.beginPath();
        ctx.rect(48, 36, 224, 172);
        ctx.clip();
        ctx.fillStyle = '#995533';
        ctx.fillRect(48, 36, 224, 172);
        for (var li = 0; li < 3 && (st.scroll + li) < lvs.length; li++) {
          var idx = st.scroll + li;
          var lv = lvs[idx];
          var ry = 41 + li * 54;
          var isSel = (st.focusArea === 'list' && idx === st.selIdx);
          ctx.fillStyle = (li % 2 === 0) ? '#a85f3a' : '#92502f';
          ctx.fillRect(48, ry, 224, 54);
          ctx.fillStyle = '#6b381e';
          ctx.fillRect(48, ry + 53, 224, 1);
          if (isSel) {
            ctx.strokeStyle = '#ffff00';
            ctx.lineWidth = 1.4;
            ctx.strokeRect(49, ry + 1, 222, 51);
          }
          _whiteText(lv.name || 'Unnamed', 58, ry + 16, 9.0, 'left');
          var nObj = (lv.objects && lv.objects.length) ? lv.objects.length : 0;
          _goldTextAligned((nObj < 15 ? 'Tiny' : (nObj < 50 ? 'Short' : 'Medium')) + '  (' + nObj + ' obj)', 58, ry + 34, 6.8, 'left');
          _drawGreenBtn('View', 216, ry + 15, 46, 22, isSel, 9.2);
        }
        ctx.restore();
      } catch (eL) {
        try { ctx.restore(); } catch (eL2) {}
      }
    }

    /* 4. Khung bang goc GD (GJ_table_top / bottom / side) + tieu de MY LEVELS */
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'GJ_table_side_001.png', 40, 36, 12, 172, false);
      Assets.drawSprite(ctx, 'GJ_table_side_001.png', 268, 36, 12, 172, true);
      Assets.drawSprite(ctx, 'GJ_table_top_001.png', 37, 16, 246, 28);
      Assets.drawSprite(ctx, 'GJ_table_bottom_001.png', 38, 202, 244, 27);
    }
    _whiteText('My Levels', W / 2, 27, 13, 'center');

    /* 5. Cac nut xung quanh dung sprite goc */
    if (window.Assets && Assets.drawSprite) {
      /* Trai tren: Back xanh + Search xanh */
      Assets.drawSprite(ctx, 'GJ_arrow_01_001.png', 6, 4, 20, 24, false);
      Assets.drawSprite(ctx, 'GJ_searchBtn_001.png', 6, 34, 22, 22);
      /* Phai tren: Folder 0 */
      Assets.drawSprite(ctx, 'gj_folderBtn_001.png', 292, 40, 22, 19);
      _whiteText('0', 303, 50, 7.5, 'center');
      /* Trai duoi: My Server levels */
      Assets.drawSprite(ctx, 'GJ_myServerBtn_001.png', 4, 204, 30, 30);
      /* Thanh duoi khung: Trash + Checkbox + ALL */
      Assets.drawSprite(ctx, 'GJ_trashBtn_001.png', 62, 207, 13, 15);
      Assets.drawSprite(ctx, st.allChecked ? 'GJ_checkOn_001.png' : 'GJ_checkOff_001.png', 80, 208, 12, 12);
      _whiteText('All', 102, 214, 7.0, 'center');
      /* Phai duoi: Nut NEW hong */
      var nb = (st.focusArea === 'new') ? 3 : 0;
      Assets.drawSprite(ctx, 'GJ_newBtn_001.png', 284 - nb / 2, 200 - nb / 2, 34 + nb, 34 + nb);
    }
  }

  function _drawEditLevel() {
    var st = (window.MenuEditLevel && MenuEditLevel.getState) ? MenuEditLevel.getState() : { level: null, focusBtn: 0, toast: null };
    var lv = st.level || { name: 'Level Name', desc: '', musicIdx: 0, version: 1, verified: false, objects: [] };

    /* 1. Nen gradient xanh duong */
    try {
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0062e8');
      g.addColorStop(1, '#003299');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    } catch (e0) {
      ctx.fillStyle = '#0048c0';
      ctx.fillRect(0, 0, W, H);
    }

    /* 2. 2 goc trang tri duoi + Back xanh + Folder 0 + Gear + (i) */
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'GJ_sideArt_001.png', 0, H - 38, 38, 38, false);
      Assets.drawSprite(ctx, 'GJ_sideArt_001.png', W - 38, H - 38, 38, 38, true);
      Assets.drawSprite(ctx, 'GJ_arrow_01_001.png', 6, 4, 20, 24, false);
      Assets.drawSprite(ctx, 'gj_folderBtn_001.png', 8, 108, 22, 19);
      _whiteText('0', 19, 118, 7.5, 'center');
      Assets.drawSprite(ctx, 'GJ_optionsBtn_001.png', 8, 178, 20, 20);
      Assets.drawSprite(ctx, 'GJ_infoIcon_001.png', 10, 208, 14, 14);
    }

    /* 3. O nhap LEVEL NAME & Description [Optional] (dung 9-slice square02_001-hd.png goc GD, opacity 115/255) */
    var eBox1 = false, eBox2 = false;
    if (window.Assets && Assets.draw9Slice) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      eBox1 = Assets.draw9Slice(ctx, 'square02_001-hd.png', 48, 8, 224, 28, 28, 7);
      eBox2 = Assets.draw9Slice(ctx, 'square02_001-hd.png', 48, 44, 224, 44, 28, 9);
      ctx.restore();
    }
    if (!eBox1 || !eBox2) {
      ctx.fillStyle = 'rgba(0, 24, 96, 0.55)';
      if (!eBox1) { _roundRect(48, 8, 224, 28, 6); ctx.fill(); }
      if (!eBox2) { _roundRect(48, 44, 224, 44, 6); ctx.fill(); }
    }
    if (window.Assets && Assets.drawBMText) {
      Assets.drawBMText(ctx, 'bigFont.png', lv.name || 'Level Name', W / 2, 22, 11.5, 'center', '#77b8ff');
    } else {
      _whiteText(lv.name || 'Level Name', W / 2, 22, 11.5, 'center');
    }
    _chatText(lv.desc || 'Description [Optional]', W / 2, 66, 8.2, 'center', lv.desc ? '#ffffff' : '#80a8e0');

    /* 4. 3 nut tron to o giua: Edit (Bua+Co-le), Play, Share */
    if (window.Assets && Assets.drawSprite) {
      var b0 = (st.focusBtn === 0) ? 4 : 0;
      var b1 = (st.focusBtn === 1) ? 4 : 0;
      var b2 = (st.focusBtn === 2) ? 4 : 0;
      Assets.drawSprite(ctx, 'GJ_editBtn_001.png', 74 - b0 / 2, 108 - b0 / 2, 48 + b0, 48 + b0);
      Assets.drawSprite(ctx, 'GJ_playBtn2_001.png', 136 - b1 / 2, 108 - b1 / 2, 48 + b1, 48 + b1);
      Assets.drawSprite(ctx, 'GJ_shareBtn_001.png', 198 - b2 / 2, 108 - b2 / 2, 48 + b2, 48 + b2);

      /* Cot phai: Delete (X do), Help, Duplicate, OrderUp, Report (!) */
      Assets.drawSprite(ctx, 'GJ_deleteBtn_001.png', 286, 6, 28, 28);
      Assets.drawSprite(ctx, 'GJ_helpBtn_001.png', 286, 46, 28, 28);
      Assets.drawSprite(ctx, 'GJ_duplicateBtn_001.png', 286, 92, 28, 28);
      Assets.drawSprite(ctx, 'GJ_orderUpBtn_001.png', 286, 138, 28, 28);
      Assets.drawSprite(ctx, 'GJ_reportBtn_001.png', 288, 204, 24, 24);
    }

    /* 5. Hang thong tin: Clock + Tiny | Music + Song | (i) + Unverified */
    var nObj = (lv.objects && lv.objects.length) ? lv.objects.length : 0;
    var lenStr = (nObj < 15) ? 'Tiny' : ((nObj < 50) ? 'Short' : 'Medium');
    var offL = window.OFFICIAL_LEVELS || [];
    var songName = (offL[lv.musicIdx || 0] && offL[lv.musicIdx || 0].name) ? offL[lv.musicIdx || 0].name : 'Stereo Madness';
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'GJ_timeIcon_001.png', 52, 190, 14, 14);
      Assets.drawSprite(ctx, 'GJ_musicIcon_001.png', 118, 190, 13, 14);
      Assets.drawSprite(ctx, 'GJ_infoIcon_001.png', 210, 190, 14, 14);
    }
    _whiteText(lenStr, 70, 197, 7.6, 'left');
    _whiteText(songName, 134, 197, 6.8, 'left');
    _whiteText(lv.verified ? 'Verified' : 'Unverified', 228, 197, 7.2, 'left');

    /* 6. Chan trang: VERSION: 1   ID: NA */
    _goldTextAligned('Version: ' + (lv.version || 1), 112, 226, 8.2, 'center');
    _goldTextAligned('ID: NA', 208, 226, 8.2, 'center');

    if (st.toast) {
      _whiteText(st.toast, W / 2, 98, 7.5, 'center');
    }
  }

  function _drawEditor() {
    var st = (window.MenuEditor && MenuEditor.getState) ? MenuEditor.getState() : {
      level: null, camX: 0, zoom: 1, mode: 0, selSlot: 0, swipeOn: false, rotateOn: false, freeMoveOn: false, snapOn: true, layerNum: 0
    };
    var lv = st.level || { objects: [] };
    var objs = lv.objects || [];
    var gndScrY = 152;
    var z = st.zoom || 1;
    var cell = 24 * z;

    var bgPresets = (window.MenuEditor && MenuEditor.getBgPresets) ? MenuEditor.getBgPresets() : [{ bg: '#0032ff', gnd: '#001996' }];
    var bgP = bgPresets[(lv && lv.bgPreset) || 0] || bgPresets[0];

    /* 1. Nen mau BG tuy chon + mat dat */
    ctx.fillStyle = bgP.bg;
    ctx.fillRect(0, 0, W, gndScrY);
    var showGround = !(st.opts && st.opts[6] && !st.opts[6].on);
    var showGrid = !(st.opts && st.opts[8] && !st.opts[8].on);
    if (showGround) {
      ctx.fillStyle = bgP.gnd;
      ctx.fillRect(0, gndScrY, W, H - gndScrY);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, gndScrY, W, 1.2);
    }

    /* 2. Luoi o vuong 24px + vach cam bat dau */
    if (showGrid) {
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.lineWidth = 0.8;
      var offX = -((st.camX * z) % cell);
      for (var gx = 34 + offX; gx < 252; gx += cell) {
        if (gx < 30) continue;
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, gndScrY); ctx.stroke();
      }
      for (var gy = gndScrY; gy > 0; gy -= cell) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
      }
    }
    var startLineX = 34 + (48 - st.camX) * z;
    if (startLineX >= 0 && startLineX <= W) {
      ctx.strokeStyle = 'rgba(255, 160, 40, 0.75)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(startLineX, 0); ctx.lineTo(startLineX, gndScrY); ctx.stroke();
    }

    /* 3. Ve cac vat the da dat trong level + vien xanh la khi duoc chon */
    var pal = (window.MenuEditor && MenuEditor.getPalette) ? MenuEditor.getPalette() : [];
    var selMap = {};
    if (st.selectedIdxs) {
      for (var si0 = 0; si0 < st.selectedIdxs.length; si0++) selMap[st.selectedIdxs[si0]] = true;
    }
    for (var oi = 0; oi < objs.length; oi++) {
      var o = objs[oi];
      var ox = 34 + (o[1] - st.camX) * z;
      var ow = o[3] * z;
      var oh = o[4] * z;
      var oy = gndScrY - (GC.GROUND_Y - o[2]) * z;
      if (ox + ow < 0 || ox > W || oy + oh < 0 || oy > gndScrY + 24) continue;
      var oType = o[0];
      var sprName = 'block001_05_001.png';
      if (oType === GC.OBJ_SPIKE || oType === GC.OBJ_SPIKE_DOWN) sprName = 'spike_01_001.png';
      else if (oType === GC.OBJ_SAW) sprName = 'sawblade_02_001.png';
      else if (oType === GC.OBJ_JUMP_PAD || oType === GC.OBJ_GRAVITY_PAD) sprName = 'gravbump_01_001.png';
      else if (oType === GC.OBJ_JUMP_ORB) sprName = 'gravJumpRing_01_001.png';
      else if (oType === GC.OBJ_PORTAL || oType === GC.OBJ_SPEED_CHANGE) sprName = 'teleportRing_001.png';
      else if (oType === GC.OBJ_COIN) sprName = 'GJ_coinsIcon_001.png';
      else if (oType === GC.OBJ_THORN) sprName = 'd_spikeart_01_001.png';

      if (oType === GC.OBJ_SPIKE_DOWN) {
        _drawSpriteFlipY(sprName, ox, oy, ow, oh, false, true);
      } else if (!window.Assets || !Assets.drawSprite || !Assets.drawSprite(ctx, sprName, ox, oy, ow, oh)) {
        ctx.fillStyle = (oType === GC.OBJ_SPIKE) ? '#ff4444' : '#40c8ff';
        ctx.fillRect(ox, oy, ow, oh);
      }
      if (selMap[oi]) {
        ctx.strokeStyle = '#40ff40';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(ox - 0.5, oy - 0.5, ow + 1, oh + 1);
      }
    }

    /* 3b. Ghost preview duoi con tro chuot o che do BUILD */
    if (st.mode === 0 && st.hoverGrid && !st.pauseOpen && !st.settingsOpen) {
      var hp0 = pal[st.selSlot] || pal[0];
      if (hp0) {
        var gOy = (hp0.h < 24) ? (st.hoverGrid.gy + (24 - hp0.h)) : ((hp0.h > 24) ? (st.hoverGrid.gy - (hp0.h - 24)) : st.hoverGrid.gy);
        var hox = 34 + (st.hoverGrid.gx - st.camX) * z;
        var hoy = gndScrY - (GC.GROUND_Y - gOy) * z;
        ctx.save();
        ctx.globalAlpha = 0.45;
        if (window.Assets && Assets.drawSprite) {
          Assets.drawSprite(ctx, hp0.spr, hox, hoy, hp0.w * z, hp0.h * z);
        }
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.strokeRect(hox, hoy, hp0.w * z, hp0.h * z);
        ctx.restore();
      }
    }

    /* 4. Thanh tren: Undo, Redo, Trash, Slider, Gear, Pause */
    if (window.Assets && Assets.drawSprite) {
      ctx.globalAlpha = st.canUndo ? 1 : 0.45;
      Assets.drawSprite(ctx, 'GJ_undoBtn_001.png', 4, 4, 22, 22);
      ctx.globalAlpha = st.canRedo ? 1 : 0.45;
      Assets.drawSprite(ctx, 'GJ_redoBtn_001.png', 30, 4, 22, 22);
      ctx.globalAlpha = objs.length ? 1 : 0.45;
      Assets.drawSprite(ctx, 'GJ_trashBtn_001.png', 62, 4, 22, 22);
      ctx.globalAlpha = 1;

      /* Thanh truot vi tri ngang */
      Assets.drawSprite(ctx, 'slidergroove-hd.png', 110, 12, 130, 7);
      var slFrac = Math.min(1, Math.max(0, st.camX / 4800));
      Assets.drawSprite(ctx, 'sliderthumb-hd.png', 108 + slFrac * 116, 4, 20, 20);

      Assets.drawSprite(ctx, 'GJ_optionsBtn_001.png', 264, 4, 22, 22);
      Assets.drawSprite(ctx, 'GJ_pauseEditorBtn_001.png', 292, 4, 22, 22);

      /* 5. Cot trai: Play Music, Playtest, ZoomIn, ZoomOut */
      Assets.drawSprite(ctx, 'GJ_playMusicBtn_001.png', 4, 34, 22, 22);
      Assets.drawSprite(ctx, 'GJ_playEditorBtn_001.png', 4, 66, 22, 22);
      Assets.drawSprite(ctx, 'GJ_zoomInBtn_001.png', 5, 102, 19, 19);
      Assets.drawSprite(ctx, 'GJ_zoomOutBtn_001.png', 5, 128, 19, 19);

      /* 6. Cot phai: 12 nut cong cu Copy/Paste/Edit + Layer < 0 > */
      var rBtns = [
        ['GJ_copyBtn_001.png', 'GJ_pasteBtn_001.png', 'GJ_copyBtn2_001.png'],
        ['GJ_editObjBtn3_001.png', 'GJ_editObjBtn4_001.png', 'GJ_editObjBtn3_001.png'],
        ['GJ_copyStateBtn_001.png', 'GJ_pasteStateBtn_001.png', 'GJ_pasteColorBtn_001.png'],
        ['GJ_colorBtn_001.png', 'GJ_goToLayerBtn_001.png', 'edit_deselectBtn_001.png']
      ];
      for (var rr = 0; rr < 4; rr++) {
        for (var rc = 0; rc < 3; rc++) {
          Assets.drawSprite(ctx, rBtns[rr][rc], 254 + rc * 21, 32 + rr * 25, 19, 22);
        }
      }
      Assets.drawSprite(ctx, 'GJ_arrow_03_001.png', 268, 136, 11, 13, false);
      _whiteText(String(st.layerNum || 0), 291, 143, 8.5, 'center');
      Assets.drawSprite(ctx, 'GJ_arrow_03_001.png', 303, 136, 11, 13, true);
    }

    /* 7. Thanh Tab danh muc (Blocks / Hazards / Orbs / Portals) + Khung den phia duoi */
    var eTabs = (window.MenuEditor && MenuEditor.getTabs) ? MenuEditor.getTabs() : [];
    for (var eti = 0; eti < eTabs.length; eti++) {
      var etx = 56 + eti * 51;
      var isEt = (st.selTab === eti && st.mode === 0);
      if (window.Assets && Assets.draw9Slice) {
        Assets.draw9Slice(ctx, isEt ? 'GJ_button_01-hd.png' : 'GJ_button_04-hd.png', etx, 156, 49, 14, 12, 3);
      }
      _whiteText(eTabs[eti].name, etx + 24.5, 163, 4.6, 'center');
    }

    ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.fillRect(0, 170, W, 70);
    ctx.fillStyle = '#303030';
    ctx.fillRect(0, 170, W, 1);

    if (window.Assets && Assets.drawSprite) {
      /* 3 nut BUILD / EDIT / DELETE ben trai */
      Assets.drawSprite(ctx, (st.mode === 0) ? 'edit_buildSBtn_001.png' : 'edit_buildBtn_001.png', 4, 174, 48, 19);
      Assets.drawSprite(ctx, (st.mode === 1) ? 'edit_editSBtn_001.png' : 'edit_editBtn_001.png', 4, 196, 48, 19);
      Assets.drawSprite(ctx, (st.mode === 2) ? 'edit_deleteSBtn_001.png' : 'edit_deleteBtn_001.png', 4, 218, 48, 19);

      /* 2 mui ten trai/phai chuyen Tab */
      Assets.drawSprite(ctx, 'GJ_arrow_01_001.png', 60, 196, 12, 16, false);
      Assets.drawSprite(ctx, 'GJ_arrow_01_001.png', 244, 196, 12, 16, true);

      if (st.mode === 1) {
        /* Che do EDIT: 12 nut di chuyen/lat/nhan ban/xoa dung sprite goc */
        var editIcons = [
          'edit_leftBtn_001.png', 'edit_rightBtn_001.png', 'edit_upBtn_001.png', 'edit_downBtn_001.png', 'edit_flipXBtn_001.png', 'edit_flipYBtn_001.png',
          'edit_leftBtn2_001.png', 'edit_rightBtn2_001.png', 'edit_upBtn2_001.png', 'edit_downBtn2_001.png', 'GJ_copyBtn2_001.png', 'edit_delBtn_001.png'
        ];
        for (var ei = 0; ei < 12; ei++) {
          var ex = 78 + (ei % 6) * 26.5;
          var ey = 176 + Math.floor(ei / 6) * 28;
          if (window.Assets.draw9Slice) {
            Assets.draw9Slice(ctx, 'GJ_button_04-hd.png', ex, ey, 24, 24, 16, 4);
          }
          Assets.drawSprite(ctx, editIcons[ei], ex + 3, ey + 3, 18, 18);
        }
      } else {
        /* Che do BUILD / DELETE: 12 o vat the 6x2 theo Tab hien tai */
        for (var pi2 = 0; pi2 < pal.length && pi2 < 12; pi2++) {
          var px = 78 + (pi2 % 6) * 26.5;
          var py = 176 + Math.floor(pi2 / 6) * 28;
          var isP = (st.selSlot === pi2 && st.mode === 0);
          if (window.Assets.draw9Slice) {
            Assets.draw9Slice(ctx, isP ? 'GJ_button_01-hd.png' : 'GJ_button_04-hd.png', px, py, 24, 24, 16, 4);
          }
          if (pal[pi2].type === GC.OBJ_SPIKE_DOWN) {
            _drawSpriteFlipY(pal[pi2].spr, px + 4, py + 4, 16, 16, false, true);
          } else {
            Assets.drawSprite(ctx, pal[pi2].spr, px + 4, py + 4, 16, 16);
          }
        }
      }

      /* 4 nut SWIPE / ROTATE / FREE MOVE / SNAP ben phai */
      ctx.globalAlpha = st.swipeOn ? 1 : 0.65;
      Assets.drawSprite(ctx, 'edit_swipeBtn_001.png', 264, 175, 24, 26);
      ctx.globalAlpha = st.rotateOn ? 1 : 0.65;
      Assets.drawSprite(ctx, 'edit_enableRotateBtn_001.png', 291, 175, 24, 26);
      ctx.globalAlpha = st.freeMoveOn ? 1 : 0.65;
      Assets.drawSprite(ctx, 'edit_freeMoveBtn_001.png', 264, 205, 24, 26);
      ctx.globalAlpha = st.snapOn ? 1 : 0.65;
      Assets.drawSprite(ctx, 'edit_snapBtn_001.png', 291, 205, 24, 26);
      ctx.globalAlpha = 1;
    }

    /* 7b. Popup Level Settings (khi bam banh rang Gear) */
    if (st.settingsOpen) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.fillRect(0, 0, W, H);
      if (window.Assets && Assets.draw9Slice) {
        Assets.draw9Slice(ctx, 'GJ_square01-hd.png', 28, 22, 264, 194, 28, 10);
      }
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_closeBtn_001.png', 20, 14, 24, 24);
      }
      _goldTextAligned('Level Settings', W / 2, 42, 12.0, 'center');
      _whiteText('Background Color', W / 2, 64, 7.8, 'center');
      for (var bgI = 0; bgI < bgPresets.length; bgI++) {
        var bpx = 46 + bgI * 33;
        ctx.fillStyle = bgPresets[bgI].bg;
        ctx.fillRect(bpx, 76, 26, 26);
        ctx.strokeStyle = ((lv.bgPreset || 0) === bgI) ? '#ffff00' : '#000000';
        ctx.lineWidth = ((lv.bgPreset || 0) === bgI) ? 2 : 1.2;
        ctx.strokeRect(bpx, 76, 26, 26);
      }
      var offS = window.OFFICIAL_LEVELS || [];
      var curSName = (offS[lv.musicIdx || 0] && offS[lv.musicIdx || 0].name) ? offS[lv.musicIdx || 0].name : 'Stereo Madness';
      _whiteText('Song (Tap to change)', W / 2, 114, 7.2, 'center');
      _drawGreenBtn(curSName, 64, 124, 192, 24, false, 8.8);
      _drawGreenBtn('OK', 122, 174, 76, 24, true, 10.5);
      return;
    }

    /* 8. EditorPauseLayer overlay (khi bam Back / Pause trong Editor) */
    if (st.pauseOpen) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
      ctx.fillRect(0, 0, W, H);

      /* Goc tren trai: OBJECTS: N/40000 & LENGTH: X seconds (Tiny) */
      var maxOX = 0;
      for (var mi = 0; mi < objs.length; mi++) {
        if (objs[mi][1] > maxOX) maxOX = objs[mi][1];
      }
      var lenSec = Math.max(1, Math.round(maxOX / 250));
      var lenTag = (lenSec < 10) ? 'Tiny' : ((lenSec < 30) ? 'Short' : ((lenSec < 60) ? 'Medium' : 'Long'));
      _goldTextAligned('Objects: ' + objs.length + '/40000', 6, 10, 7.6, 'left');
      _goldTextAligned('Length: ' + lenSec + ' seconds (' + lenTag + ')', 6, 23, 7.2, 'left');

      /* Cot trai: 11 checkbox tuy chon Editor */
      var eOpts = st.opts || [];
      for (var ci = 0; ci < eOpts.length; ci++) {
        var cy = 34 + ci * 18;
        if (window.Assets && Assets.drawSprite) {
          Assets.drawSprite(ctx, eOpts[ci].on ? 'GJ_checkOn_001.png' : 'GJ_checkOff_001.png', 8, cy, 13, 13);
        }
        _whiteText(eOpts[ci].label, 24, cy + 7, 5.4, 'left');
      }

      /* Cot giua: 5 nut xanh lon (RESUME, SAVE AND PLAY, SAVE AND EXIT, SAVE, EXIT) */
      var pBtns = ['Resume', 'Save and Play', 'Save and Exit', 'Save', 'Exit'];
      for (var bi = 0; bi < pBtns.length; bi++) {
        _drawGreenBtn(pBtns[bi], 98, 46 + bi * 32, 124, 23, st.pauseIdx === bi, 10.2);
      }

      /* 2 nut tron xanh duoi cung giua: Audio + Help */
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_playMusicBtn_001.png', 134, 208, 24, 24);
        Assets.drawSprite(ctx, 'GJ_helpBtn_001.png', 164, 208, 24, 24);
        /* Nut Gear goc tren phai */
        Assets.drawSprite(ctx, 'GJ_optionsBtn_001.png', 281, 25, 22, 22);
      }

      /* 2 cot nut xam ben phai (dung 9-slice GJ_button_04-hd.png) */
      var rCol1 = ['Re-Group', 'Create Loop', 'AlignX', 'AlignY', 'Select All', 'Select Left', 'Select Right', 'New GroupX', 'New GroupY'];
      var rCol2 = ['Keys', 'Build Helper', 'Copy+ Color', 'Paste+ Color', 'Create Extras', 'Unlock Layers', 'Reset Unused', 'Uncheck Portals'];
      for (var r1 = 0; r1 < rCol1.length; r1++) {
        var r1y = 26 + r1 * 23;
        if (window.Assets && Assets.draw9Slice) {
          Assets.draw9Slice(ctx, 'GJ_button_04-hd.png', 246, r1y, 26, 20, 14, 4);
        }
        _whiteText(rCol1[r1], 259, r1y + 10, 3.6, 'center');
      }
      for (var r2 = 0; r2 < rCol2.length; r2++) {
        var r2y = 50 + r2 * 23;
        if (window.Assets && Assets.draw9Slice) {
          Assets.draw9Slice(ctx, 'GJ_button_04-hd.png', 275, r2y, 38, 20, 14, 4);
        }
        if (r2 === 0) _goldTextAligned(rCol2[r2], 294, r2y + 10, 5.4, 'center');
        else _whiteText(rCol2[r2], 294, r2y + 10, 3.8, 'center');
      }

      if (st.pauseToast) {
        _goldTextAligned(st.pauseToast, W / 2, 34, 8.5, 'center');
      }
    }
  }

  /* ================================================================ */
  /*  THE TOWER (LevelAreaLayer / LevelAreaInnerLayer / Platformer)   */
  /* ================================================================ */

  function _drawTowerFlame(cx, cy, t, scale) {
    var s = scale || 1;
    var flk = Math.sin(t * 0.25) * 1.4;
    try {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var grd = ctx.createRadialGradient(cx, cy - 4 * s, 1, cx, cy - 4 * s, 26 * s);
      grd.addColorStop(0, 'rgba(255, 220, 80, 0.72)');
      grd.addColorStop(0.5, 'rgba(255, 130, 20, 0.28)');
      grd.addColorStop(1, 'rgba(255, 80, 0, 0)');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(cx, cy - 4 * s, 26 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } catch (eF) {
      try { ctx.restore(); } catch (eF2) {}
    }
    ctx.fillStyle = '#ff9800';
    ctx.beginPath();
    ctx.moveTo(cx - 5 * s, cy);
    ctx.quadraticCurveTo(cx - 7 * s, cy - 10 * s, cx + flk, cy - 19 * s);
    ctx.quadraticCurveTo(cx + 7 * s, cy - 10 * s, cx + 5 * s, cy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffee38';
    ctx.beginPath();
    ctx.moveTo(cx - 3 * s, cy);
    ctx.quadraticCurveTo(cx - 4 * s, cy - 7 * s, cx + flk * 0.6, cy - 13 * s);
    ctx.quadraticCurveTo(cx + 4 * s, cy - 7 * s, cx + 3 * s, cy);
    ctx.closePath();
    ctx.fill();
  }

  function _drawTower() {
    var st = (window.MenuTower && MenuTower.getState) ? MenuTower.getState() : { ticks: 0, entering: false, enterTicks: 0 };
    var t = st.ticks || 0;

    /* 1. Nen rung xanh dem (gradient xanh duong + bong cay + doi) */
    try {
      var bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#0056d8');
      bg.addColorStop(0.65, '#002c9e');
      bg.addColorStop(1, '#00165e');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
    } catch (e0) {
      ctx.fillStyle = '#0032aa';
      ctx.fillRect(0, 0, W, H);
    }

    /* Bong than cay rung 2 ben */
    ctx.fillStyle = 'rgba(0, 20, 88, 0.55)';
    var trees = [12, 46, 78, 108, 212, 244, 276, 306];
    for (var ti = 0; ti < trees.length; ti++) {
      var tx = trees[ti];
      ctx.fillRect(tx - 5, 0, 10, H);
      ctx.beginPath();
      ctx.arc(tx, 34 + (ti % 3) * 18, 22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(0, 16, 72, 0.72)';
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.quadraticCurveTo(80, 178, 160, 204);
    ctx.quadraticCurveTo(240, 176, W, 202);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    /* Tia nang xien chieu xuong toa thap (godray01_001.png) */
    try {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.24 + Math.sin(t * 0.04) * 0.05;
      var rayG = ctx.createLinearGradient(30, 0, 170, 140);
      rayG.addColorStop(0, 'rgba(220, 245, 255, 0.85)');
      rayG.addColorStop(1, 'rgba(120, 200, 255, 0)');
      ctx.fillStyle = rayG;
      ctx.beginPath();
      ctx.moveTo(10, 0); ctx.lineTo(95, 0); ctx.lineTo(190, 150); ctx.lineTo(120, 165);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } catch (eR) {
      try { ctx.restore(); } catch (eR2) {}
    }

    /* Zoom vao toa thap khi bam vao */
    var zoomSc = st.entering ? (1 + (st.enterTicks / 18) * 1.4) : 1;
    var bobY = Math.sin(t * 0.045) * 3.5;

    ctx.save();
    if (zoomSc > 1) {
      ctx.translate(W / 2, 165);
      ctx.scale(zoomSc, zoomSc);
      ctx.translate(-W / 2, -165);
    }

    /* Toa thap da + dao bay (theTower_01_001.png tu TowerSheet.png) */
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'theTower_01_001.png', W / 2 - 36, 14 + bobY, 72, 206);
      Assets.drawSprite(ctx, 'towerTorch_001.png', W / 2 + 21, 176 + bobY, 6, 13);
    }
    _drawTowerFlame(W / 2 + 24, 176 + bobY, t, 0.42);
    ctx.restore();

    /* Mui ten Back hong goc tren trai */
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'GJ_arrow_03_001.png', 6, 4, 20, 24);
    }
  }

  function _drawTowerInner() {
    var st = (window.MenuTowerInner && MenuTowerInner.getState) ? MenuTowerInner.getState() : { ticks: 0, selDoor: 0, creditsOpen: false, creditSel: 0, toast: null };
    var t = st.ticks || 0;

    /* 1. Nen den ben ngoai phong da */
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);

    /* 2. 2 ngon duoc chay 2 ben tuong (towerTorchInner_001.png + lua bap bung) */
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'towerTorchInner_001.png', 28, 108, 18, 22);
      Assets.drawSprite(ctx, 'towerTorchInner_001.png', 274, 108, 18, 22);
    }
    _drawTowerFlame(37, 108, t, 1.0);
    _drawTowerFlame(283, 108, t + 11, 1.0);

    /* 3. Phong da + 2 cau thang go o giua (towerBG_01_001.png) */
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'towerBG_01_001.png', 62, 22, 196, 198);
    }

    /* 4. 4 Canh cua tang thap (towerDoor_open_001.png / towerDoor_locked_001.png) */
    var doors = (window.MenuTowerInner && MenuTowerInner.getDoors) ? MenuTowerInner.getDoors() : [];
    for (var di = 0; di < doors.length; di++) {
      var d = doors[di];
      var unl = (window.MenuTowerInner && MenuTowerInner.isDoorUnlocked) ? MenuTowerInner.isDoorUnlocked(di) : (di === 0);
      var isSel = (!st.creditsOpen && st.selDoor === di);
      var b = isSel ? 3 : 0;
      var spr = unl ? 'towerDoor_open_001.png' : 'towerDoor_locked_001.png';
      var dw = (unl ? 38 : 32) + b;
      var dh = 32 + b;
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, spr, d.x - dw / 2, d.y - dh / 2, dw, dh);
      }
      if (isSel) {
        ctx.strokeStyle = '#40ffff';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(d.x - dw / 2 - 2, d.y - dh / 2 - 2, dw + 4, dh + 4);
      }
    }

    /* 5. Back hong goc tren trai + nut (i) Music Credits goc tren phai */
    if (window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'GJ_arrow_03_001.png', 6, 4, 20, 24);
      Assets.drawSprite(ctx, 'GJ_infoIcon_001.png', 298, 6, 15, 15);
    }

    if (st.toast) {
      _goldTextAligned(st.toast, W / 2, 228, 7.6, 'center');
    }

    /* 6. Popup MUSIC CREDITS (khi bam (i)) */
    if (st.creditsOpen) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#995533';
      ctx.fillRect(48, 41, 224, 164);

      var creds = (window.MenuTowerInner && MenuTowerInner.getCredits) ? MenuTowerInner.getCredits() : [];
      for (var ci = 0; ci < creds.length; ci++) {
        var ry = 41 + ci * 24;
        ctx.fillStyle = (ci % 2 === 0) ? '#a85f3a' : '#92502f';
        ctx.fillRect(48, ry, 224, 24);
        ctx.fillStyle = '#5a2c14';
        ctx.fillRect(48, ry + 23, 224, 1);
        _whiteText(creds[ci].name, 58, ry + 12, 7.6, 'left');
        _drawGreenBtn('Open', 226, ry + 3, 38, 17, st.creditSel === ci, 7.2);
      }
      _drawDropDownFrame('Music Credits', false);
    }
  }

  var _towerTintCache = {};
  var _towerTintCount = 0;

  function _getTowerTintedCanvas(shKey, sp, img, hexCol) {
    if (!hexCol || hexCol === '#ffffff') return null;
    var key = shKey + '|' + sp[1] + ',' + sp[2] + ',' + sp[3] + ',' + sp[4] + '|' + hexCol;
    if (_towerTintCache[key]) return _towerTintCache[key];
    if (_towerTintCount > 180) {
      _towerTintCache = {};
      _towerTintCount = 0;
    }
    try {
      var ss = img._sheetScale || 1;
      var sw = Math.max(1, Math.round(sp[3] * ss));
      var sh = Math.max(1, Math.round(sp[4] * ss));
      var oc = document.createElement('canvas');
      oc.width = sw; oc.height = sh;
      var octx = oc.getContext('2d');
      if (!octx) return null;
      if (sp[5]) {
        octx.translate(sw / 2, sh / 2);
        octx.rotate(-Math.PI / 2);
        octx.drawImage(img, sp[1] * ss, sp[2] * ss, sp[4] * ss, sp[3] * ss, -sh / 2, -sw / 2, sh, sw);
        octx.setTransform(1, 0, 0, 1, 0, 0);
      } else {
        octx.drawImage(img, sp[1] * ss, sp[2] * ss, sp[3] * ss, sp[4] * ss, 0, 0, sw, sh);
      }
      octx.globalCompositeOperation = 'multiply';
      octx.fillStyle = hexCol;
      octx.fillRect(0, 0, sw, sh);
      octx.globalCompositeOperation = 'destination-in';
      if (sp[5]) {
        octx.translate(sw / 2, sh / 2);
        octx.rotate(-Math.PI / 2);
        octx.drawImage(img, sp[1] * ss, sp[2] * ss, sp[4] * ss, sp[3] * ss, -sh / 2, -sw / 2, sh, sw);
      } else {
        octx.drawImage(img, sp[1] * ss, sp[2] * ss, sp[3] * ss, sp[4] * ss, 0, 0, sw, sh);
      }
      _towerTintCache[key] = oc;
      _towerTintCount++;
      return oc;
    } catch (e) {
      return null;
    }
  }

  function _findTowerStartIdx(seg, minX) {
    var lo = 0, hi = (seg.length >> 3);
    while (lo < hi) {
      var mid = (lo + hi) >> 1;
      if (seg[mid << 3] < minX) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  function _drawPlatformer() {
    var st = (window.PlatformerGame && PlatformerGame.getState) ? PlatformerGame.getState() : null;
    if (!st) return;
    var data = st.data;
    var camX = st.camX || 0;
    var camY = st.camY || 0;
    var t = st.ticks || 0;

    /* 1. Nen mau BG that tu kS38 cua file 5001..5004.txt */
    ctx.fillStyle = (data && data.bg) ? data.bg : '#140822';
    ctx.fillRect(0, 0, W, H);
    if (st.loading || !data) {
      _whiteText('Loading ' + st.floorName + '...', W / 2, H / 2, 10, 'center');
      return;
    }

    var shImgs = [null, null, null, null];
    if (window.Assets && Assets.getSheetByName && data.sheets) {
      for (var shi = 0; shi < data.sheets.length && shi < 4; shi++) {
        var siImg = Assets.getSheetByName(data.sheets[shi]);
        if (siImg && siImg.complete && siImg.naturalWidth) shImgs[shi] = siImg;
      }
    }

    var sprites = data.sprites || [];
    var anims = data.anims || {};
    var palette = data.palette || [];
    var layers = data.layers || [];
    var minX = camX - 64;
    var maxX = camX + W + 64;
    var animTick = Math.floor(t / 4);

    function drawTowerLayer(seg) {
      if (!seg || seg.length < 8) return;
      var start = _findTowerStartIdx(seg, minX);
      for (var k = start << 3; k < seg.length; k += 8) {
        var wx = seg[k];
        if (wx > maxX) break;
        var wy = seg[k + 1];
        var sy = wy - camY;
        if (sy < -80 || sy > H + 80) continue;

        var spIdx = seg[k + 2];
        var seq = anims[spIdx];
        if (seq && seq.length > 1) {
          spIdx = seq[(animTick + (k & 7)) % seq.length];
        }
        var sp = sprites[spIdx];
        if (!sp) continue;
        var img = shImgs[sp[0]];
        if (!img) continue;

        var rot = seg[k + 3];
        var fl = seg[k + 4];
        var scX = seg[k + 5] / 100;
        var scY = seg[k + 6] / 100;
        var palIdx = seg[k + 7];
        var pal = (palIdx > 0 && palette[palIdx - 1]) ? _parsePalEntry(palette[palIdx - 1]) : null;

        var fX = 0.4 * scX;
        var fY = 0.4 * scY;
        var dw = sp[3] * fX;
        var dh = sp[4] * fY;
        var cx = wx - camX + sp[6] * fX;
        var cy = sy - sp[7] * fY;
        if (cx + dw < -32 || cx - dw > W + 32 || cy + dh < -32 || cy - dh > H + 32) continue;

        var ss = img._sheetScale || 1;
        var tcv = (pal && pal.hex && pal.hex !== '#ffffff') ? _getTowerTintedCanvas(sp[0], sp, img, pal.hex) : null;

        if (!rot && !fl && !pal && !sp[5]) {
          ctx.drawImage(img, sp[1] * ss, sp[2] * ss, sp[3] * ss, sp[4] * ss, cx - dw / 2, cy - dh / 2, dw, dh);
          continue;
        }
        try {
          ctx.save();
          if (pal) {
            if (pal.alpha < 0.99) ctx.globalAlpha = pal.alpha;
            if (!noGlowFade && pal.blend) ctx.globalCompositeOperation = 'lighter';
          }
          ctx.translate(cx, cy);
          if (rot) ctx.rotate(rot * Math.PI / 180);
          if (fl) ctx.scale((fl & 1) ? -1 : 1, (fl & 2) ? -1 : 1);
          if (tcv) {
            ctx.drawImage(tcv, -dw / 2, -dh / 2, dw, dh);
          } else if (sp[5]) {
            ctx.rotate(-Math.PI / 2);
            ctx.drawImage(img, sp[1] * ss, sp[2] * ss, sp[4] * ss, sp[3] * ss, -dh / 2, -dw / 2, dh, dw);
          } else {
            ctx.drawImage(img, sp[1] * ss, sp[2] * ss, sp[3] * ss, sp[4] * ss, -dw / 2, -dh / 2, dw, dh);
          }
          ctx.restore();
        } catch (eTD) {
          try { ctx.restore(); } catch (eTD2) {}
        }
      }
    }

    /* 2. Ve tang nen (BG) & tang giua (Mid) bang sprite PNG that + animation */
    drawTowerLayer(layers[0]);
    drawTowerLayer(layers[1]);

    /* 3. Chu trong man choi (vi du: THE TOWER tu id=914) */
    var texts = data.texts || [];
    for (var ti = 0; ti < texts.length; ti++) {
      var tx0 = texts[ti][0] - camX;
      var ty0 = texts[ti][1] - camY;
      if (tx0 < -120 || tx0 > W + 120 || ty0 < -40 || ty0 > H + 40) continue;
      var tPal = (texts[ti][3] > 0 && palette[texts[ti][3] - 1]) ? _parsePalEntry(palette[texts[ti][3] - 1]) : null;
      var tCol = (tPal && tPal.hex) ? tPal.hex : '#38ffc8';
      var tSz = Math.max(7, Math.min(18, 12 * (texts[ti][4] || 1)));
      if (window.Assets && Assets.drawBMText) {
        Assets.drawBMText(ctx, 'bigFont.png', texts[ti][2], tx0, ty0, tSz, 'center', tCol);
      } else {
        _whiteText(texts[ti][2], tx0, ty0, tSz, 'center');
      }
    }

    /* 4. Checkpoints + Xu vang + Cong dich */
    var i, sx, sy;
    var cps = data.cps || [];
    for (i = 0; i < cps.length; i++) {
      sx = cps[i][0] - camX; sy = cps[i][1] - camY;
      if (sx < -24 || sx > W + 24 || sy < -24 || sy > H + 24) continue;
      var act = (st.activeCpIdx === i);
      ctx.fillStyle = act ? '#40ff40' : '#28aa55';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 11); ctx.lineTo(sx + 6.5, sy); ctx.lineTo(sx, sy + 11); ctx.lineTo(sx - 6.5, sy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    var coins = data.coins || [];
    for (i = 0; i < coins.length; i++) {
      if (st.coinsGot && st.coinsGot[i]) continue;
      sx = coins[i][0] - camX; sy = coins[i][1] - camY;
      if (sx < -16 || sx > W + 16 || sy < -16 || sy > H + 16) continue;
      var bobC = Math.sin(t * 0.12 + i) * 2.2;
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_coinsIcon_001.png', sx - 6, sy - 6 + bobC, 12, 12);
      }
    }

    var gl = data.goal || [10572, -636];
    var gx0 = gl[0] - camX, gy0 = gl[1] - camY;
    if (gx0 > -48 && gx0 < W + 48 && gy0 > -48 && gy0 < H + 48 && window.Assets && Assets.drawSprite) {
      Assets.drawSprite(ctx, 'towerDoor_open_001.png', gx0 - 19, gy0 - 17, 38, 34);
    }

    /* 5. Nhan vat Cube (sprite that da chon trong Garage) */
    _drawGDCube(st.px - camX, st.py - camY, st.pw, st.ph, 0);

    /* 6. Tang tien canh (FG: lua bay, hieu ung truoc nhan vat) */
    drawTowerLayer(layers[2]);

    /* HUD nho: Time + Coins + Pause */
    if (!st.paused && !st.won) {
      _goldTextAligned((st.elapsedMs / 1000).toFixed(2) + 's', 8, 12, 7.6, 'left');
      if (coins.length) {
        _whiteText(st.coinCount + '/' + coins.length, 8, 24, 6.8, 'left');
      }
      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_pauseEditorBtn_001.png', 294, 6, 20, 20);
      }
    }

    /* 7. Man hinh thang tang thap */
    if (st.won) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.fillRect(0, 0, W, H);
      _goldTextAligned(st.floorName + ' Complete!', W / 2, 92, 13, 'center');
      _whiteText('Time: ' + (st.elapsedMs / 1000).toFixed(3) + 's', W / 2, 122, 10, 'center');
      _goldTextAligned('Next door unlocked!', W / 2, 148, 9, 'center');
      _drawGreenBtn('Continue', 110, 174, 100, 24, true, 9.5);
      return;
    }

    /* 8. Platformer Pause Overlay */
    if (st.paused) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
      ctx.fillRect(0, 0, W, H);
      try {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
        _roundRect(10, 10, 300, 220, 12);
        ctx.fill();
      } catch (ePp) {}

      _whiteText(st.floorName, W / 2, 28, 15, 'center');
      _goldTextAligned('Time: ' + (st.elapsedMs / 1000).toFixed(3), W / 2, 54, 10.5, 'center');

      if (window.Assets && Assets.drawSprite) {
        Assets.drawSprite(ctx, 'GJ_optionsBtn_001.png', 284, 18, 22, 22);
        var pIcons = ['GJ_replayBtn_001.png', 'GJ_practiceBtn_001.png', 'GJ_playBtn2_001.png', 'GJ_menuBtn_001.png', 'GJ_replayBtn_001.png'];
        var pXs = [62, 108, 160, 212, 258];
        var pSz = [36, 36, 48, 36, 36];
        for (var bi = 0; bi < 5; bi++) {
          var bBonus = (st.pauseCol === bi) ? 4 : 0;
          var sz = pSz[bi] + bBonus;
          Assets.drawSprite(ctx, pIcons[bi], pXs[bi] - sz / 2, 140 - sz / 2, sz, sz);
        }
      }

      var mv = (window.AudioManager && AudioManager.getMusicVolume) ? AudioManager.getMusicVolume() : 1;
      var sv = (window.AudioManager && AudioManager.getSfxVolume) ? AudioManager.getSfxVolume() : 1;
      _whiteText('Music', 99, 194, 7.5, 'center');
      _drawPauseSlider(46, 206, 106, 6, mv, false);
      _whiteText('SFX', 221, 194, 7.5, 'center');
      _drawPauseSlider(168, 206, 106, 6, sv, false);
    }
  }

  /* ================================================================ */
  /*  RETURN                                                            */
  /* ================================================================ */

  return {
    init:   init,
    fitScreen: fitScreen,
    render:  render,
    addEffect: addEffect,
    clearEffects: clearEffects,
    getCtx:  function () { return ctx; },
    getCanvas: function () { return canvas; },
    setTextureQuality: setTextureQuality,
    setQuality: setTextureQuality,
    getTextureQuality: function () { return textureQuality; },
    isLowDetail: function () { return lowDetail; },
    hasGaragePending: function () { return _garagePending; }
  };
})();