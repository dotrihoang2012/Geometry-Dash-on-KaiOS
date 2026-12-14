/* Physics -- collision detection + physics tick dispatcher (ES5) */
window.Physics = (function () {
  /* Bang toc do chuan tu PlayerObject::updateTimeMod trong libcocos2dcpp.so (x 0.8 = 24px/block) */
  var SPEED_TABLE = [201, 250, 310, 375, 461];
  var _pBox = { x: 0, y: 0, w: 0, h: 0 };
  var _oBox = { x: 0, y: 0, w: 0, h: 0 };
  var _hazBox = { x: 0, y: 0, w: 0, h: 0 };

  /* AABB collision test */
  function AABB(a, b) {
    return !(a.x + a.w <= b.x ||
             a.x >= b.x + b.w ||
             a.y + a.h <= b.y ||
             a.y >= b.y + b.h);
  }

  function _onDieAudio() {
    if (!window.AudioManager) return;
    var isPrac = (window.LevelManager && LevelManager.isPracticeMode && LevelManager.isPracticeMode());
    if (!isPrac) {
      if (AudioManager.stopMusic) AudioManager.stopMusic();
      else if (AudioManager.pauseMusic) AudioManager.pauseMusic();
    }
    if (AudioManager.playSFX) AudioManager.playSFX('die');
  }

  function tick(dt) {
    if (!window.Player) return;

    var st = Player.getState();
    if (!st) return;

    /* 1 giay cho khi moi vao man (Attempt 1): chua hien nhan vat, dung yen cho 1s roi moi chay nhac & di ra */
    if (st.alive && st.introDelay > 0) {
      st.introDelay--;
      if (st.introDelay === 0 && st.pendingMusic && window.AudioManager && AudioManager.playMusic) {
        AudioManager.playMusic(st.pendingMusic.track, true, st.pendingMusic.offset || 0);
        st.pendingMusic = null;
      }
      return;
    }

    /* Auto-restart sau khi chet (~0.7s kieu GD goc, hoac respawn ve Checkpoint trong Practice Mode) */
    if (!st.alive) {
      if (st.finished) {
        st.winTicks = (st.winTicks || 0) + 1;
        /* PlayLayer::showCompleteEffect() tai wt === 44 (dung luc nhan vat lao nhanh dap vao End Wall): phat endStart_02.ogg */
        if (st.winTicks === 44 && window.AudioManager && AudioManager.playSFX) {
          AudioManager.playSFX('win');
        }
        return;
      }
      if (!st.finished) {
        st.deadTicks = (st.deadTicks || 0) + 1;
        var autoRetry = (window.MenuPause && MenuPause.getOption) ? MenuPause.getOption('autoRetry') : true;
        if (!autoRetry) return;
        var hasNB = (window.LevelManager && LevelManager.getNewBestState && LevelManager.getNewBestState());
        var fastRst = (window.MenuPause && MenuPause.getOption && MenuPause.getOption('fasterReset'));
        var waitTicks = hasNB ? (fastRst ? 80 : 120) : (fastRst ? 22 : 42);
        if (st.deadTicks >= waitTicks) {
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
          if (window.AudioManager && AudioManager.playMusic && window.LevelManager && LevelManager.getCurrentLevel) {
            var isPrac = LevelManager.isPracticeMode && LevelManager.isPracticeMode();
            var curMeta = LevelManager.getCurrentLevel();
            var trackName = (curMeta && curMeta.music) ? curMeta.music : 'StereoMadness.mp3';
            var songOff = (curMeta && curMeta.songOffset) || 0;
            if (isPrac) {
              var useSync = (window.MenuPause && MenuPause.getOption && MenuPause.getOption('practiceMusicSync'));
              if (useSync) {
                AudioManager.playMusic(trackName, !didCp, songOff);
              } else {
                AudioManager.playMusic('practice', false);
              }
            } else {
              AudioManager.playMusic(trackName, true, songOff);
            }
          }
        }
      }
      return;
    }

    var gDir = st.gravDir || 1;
    st.runTimeTicks = (st.runTimeTicks || 0) + 1;
    if (st.respawnRingTicks > 0) st.respawnRingTicks--;
    /* Mirror Portal (id 45/46): lat ngang man hinh muot nhu GJBaseGameLayer::toggleFlipped */
    var targetFlip = st.flipped ? -1 : 1;
    if (st.flipScale === undefined) st.flipScale = 1;
    if (st.flipScale !== targetFlip) {
      var fStep = 0.072;
      if (st.flipScale < targetFlip) st.flipScale = Math.min(targetFlip, st.flipScale + fStep);
      else st.flipScale = Math.max(targetFlip, st.flipScale - fStep);
    }
    if (window.LevelManager && LevelManager.isPracticeMode && LevelManager.isPracticeMode()
        && window.MenuPause && MenuPause.getOption && MenuPause.getOption('autoCheckpoints')
        && !MenuPause.getOption('disableCheckpoints')) {
      st._autoCpTicks = (st._autoCpTicks || 0) + 1;
      var quickCp = (window.MenuPause && MenuPause.getOption && MenuPause.getOption('quickCheckpoints'));
      var cpMin = quickCp ? 80 : 180;
      var cpMax = quickCp ? 120 : 240;
      if (st._autoCpTicks >= cpMin && (st.onGroundX || st._autoCpTicks >= cpMax)) {
        st._autoCpTicks = 0;
        if (LevelManager.markCheckpoint) LevelManager.markCheckpoint();
      }
    }

    /* 1. Mode-specific movement */
    var ctrl = window.MODE_REGISTRY ? MODE_REGISTRY[st.mode] : null;
    if (ctrl && ctrl.update) { ctrl.update(dt, st); }

    /* 2. Universal gravity (unless mode says otherwise) */
    var curCamX0 = window.Camera ? Camera.getX() : 0;
    if (st._spawnHold) {
      if (curCamX0 + st.x >= (GC.PLAYER_X || 104) + 12) {
        st._spawnHold = false;
      }
    }
    var preWalkUp = (gDir < 0 && st.x < GC.PLAYER_X &&
      st.mode !== GC.MODE_SHIP && st.mode !== GC.MODE_BALL &&
      st.mode !== GC.MODE_UFO && st.mode !== GC.MODE_WAVE && st.mode !== GC.MODE_SPIDER);
    if ((!ctrl || !ctrl.noGravity) && !preWalkUp && !st._spawnHold) {
      st.vy += GC.GRAVITY * gDir * (dt / 1000);
      if (st.vy > 750) st.vy = 750;
      if (st.vy < -950) st.vy = -950;
    }
    var prevY = st.y;
    var wasOnGround = !!st.onGroundX;
    st.y += st.vy * (dt / 1000);
    st.onGroundX = false;
    st.touchBottom = false;
    st.touchTop = false;

    /* 3. Floor & Ceiling clamp */
    var SIZE = st.h || GC.PLAYER_SIZE;
    var hasCeiling = (st.mode === GC.MODE_SHIP || st.mode === GC.MODE_BALL ||
      st.mode === GC.MODE_UFO || st.mode === GC.MODE_WAVE || st.mode === GC.MODE_SPIDER);
    var GND = (hasCeiling && st.roomGnd !== undefined) ? st.roomGnd : GC.GROUND_Y;
    var CEIL = (hasCeiling && st.roomCeil !== undefined) ? st.roomCeil : (GND - 240);

    if (st.y + SIZE >= GC.GROUND_Y) {
      /* Roi tu map tren cao (vd startY < -180 hoac sau teleport len cao) xuong vuc day GROUND_Y -> chet nhu GD goc */
      var curLvlG = (window.LevelManager && LevelManager.getCurrentLevel) ? LevelManager.getCurrentLevel() : null;
      var isHighMapVoid = !st._spawnHold && st.vy >= 340 && (
        (curLvlG && curLvlG.startY !== null && curLvlG.startY !== undefined && curLvlG.startY < -180) ||
        (st._lastGroundY !== undefined && st._lastGroundY < -240)
      );
      if (isHighMapVoid) {
        Player.kill();
        _onDieAudio();
        return;
      }
      if (st.vy >= 0 || hasCeiling) {
        st.y = GC.GROUND_Y - SIZE;
        if (st.vy > 0) st.vy = 0;
        st.touchBottom = true;
        if (gDir > 0) st.onGroundX = true;
      }
    } else if (hasCeiling && st.y + SIZE >= GND) {
      if (st.vy >= 0) {
        st.y = GND - SIZE;
        st.vy = 0;
        st.touchBottom = true;
        if (gDir > 0) st.onGroundX = true;
      }
    }
    if (hasCeiling) {
      if (st.y <= CEIL) {
        st.y = CEIL;
        if (st.vy < 0) st.vy = 0;
        st.touchTop = true;
        if (gDir < 0) st.onGroundX = true;
      }
    }

    /* 4. Update Move Triggers & Collision check against active obstacles */
    var camX = window.Camera ? Camera.getX() : 0;
    if (window.LevelManager && LevelManager.updateMoves) {
      LevelManager.updateMoves(camX, dt);
    }
    if (window.LevelManager) {
      var curLvl = LevelManager.getCurrentLevel ? LevelManager.getCurrentLevel() : null;
      var lvlLen = (curLvl && curLvl.length) ? curLvl.length : 21336;
      st.percentage = Math.min(100, Math.max(0, (camX / lvlLen) * 100));
      if (LevelManager.updateProgress) {
        LevelManager.updateProgress(st.percentage);
      }
      /* Tu 98.5% -> 100%: giu nhan vat troi nhe ve tam Y, de sang 100% hut tu tu roi nhanh dan (CCEaseIn) vao buc tuong */
      if (st.percentage >= 98.5 && st.percentage < 100 && !st.finished) {
        var cYNow = (window.Camera && Camera.getY) ? Camera.getY() : 0;
        var suckTargetY = cYNow + ((GC.CANVAS_H || 240) * 0.48) - (st.h || GC.PLAYER_SIZE) * 0.5;
        st.vy *= 0.88;
        st.y += (suckTargetY - st.y) * 0.05;
        st.angle = (st.angle || 0) + 5;
      }
      if (st.percentage >= 100 && !st.finished) {
        if (LevelManager.recordWin) st.winReward = LevelManager.recordWin();
        if (LevelManager.updateProgress) LevelManager.updateProgress(100);
        Player.win();
        /* De nhac man choi chay het tu nhien (khong cat giua chung), sfx level complete se phat dung luc dap vao tuong */
        if (window.AudioManager && AudioManager.letMusicFinish) {
          AudioManager.letMusicFinish();
        }
        if (window.MenuComplete && MenuComplete.open) MenuComplete.open();
        return;
      }
    }

    if (window.LevelManager && LevelManager.getActiveObstacles) {
      var objs = LevelManager.getActiveObstacles();
      if (objs && objs.length) {
        var pHit = Player.getHitbox();
        var pBox = _pBox;
        pBox.x = pHit.x + camX;
        pBox.y = st.y;
        pBox.w = pHit.w;
        pBox.h = pHit.h;

        var startIdx = (LevelManager.findFirstObstacleIdx) ? LevelManager.findFirstObstacleIdx(pBox.x) : 0;
        var movObjs = (LevelManager.getMovingObstacles) ? LevelManager.getMovingObstacles() : null;
        for (var pass = 0; pass < 2; pass++) {
          var arr = (pass === 0) ? objs : movObjs;
          if (!arr || !arr.length) continue;
          var i0 = (pass === 0) ? startIdx : 0;
          for (var i = i0; i < arr.length; i++) {
            var o = arr[i];
            if (!o) continue;
            if (pass === 0 && o._isMoving) continue;
            if (o.gids && LevelManager.isObstacleDisabled && LevelManager.isObstacleDisabled(o)) continue;
            var ow = o.w || 24;
            var oh = o.h || 24;
            if (o.x + ow < pBox.x - 32) continue;
            if (o.x > pBox.x + pBox.w + 36) {
              if (pass === 0) break;
              continue;
            }

          if (o.type === GC.OBJ_BLOCK) {
            var bBox = _oBox;
            bBox.x = o.x; bBox.y = o.y; bBox.w = ow; bBox.h = oh;
            if (!AABB(pBox, bBox)) continue;

            var overlapTop = (pBox.y + pBox.h) - bBox.y;
            var overlapBot = (bBox.y + bBox.h) - pBox.y;
            /* GD goc: 2 hitbox cho Cube/Robot:
               - Outer hitbox (pBox): dap/truot tren mat block (cho rong co hitbox).
               - Inner core hitbox (~32% o tam): chi khi nhan nho cham vao block moi chet;
                 neu chi quet mep ngoai (vd Stereo Madness Coin #1, khe 1-block) thi khong chet & khong mat luc nhay. */
            var inW = Math.max(4, Math.round(pBox.w * 0.32));
            var inH = Math.max(4, Math.round(pBox.h * 0.32));
            var inBox = _hazBox;
            inBox.x = pBox.x + (pBox.w - inW) * 0.5;
            inBox.y = pBox.y + (pBox.h - inH) * 0.5;
            inBox.w = inW;
            inBox.h = inH;

            if (gDir > 0) {
              var prevBottom = prevY + pBox.h;
              if (st.vy >= 0 && (prevBottom <= bBox.y + 14 || overlapTop <= 14)) {
                st.y = bBox.y - pBox.h;
                if (st.vy > 0) st.vy = 0;
                st.onGroundX = true;
                st.touchBottom = true;
                pBox.y = st.y;
                continue;
              }
              /* Ship / UFO / Ball / Wave / Spider: cham tran/san block truot em, khong chet */
              if (hasCeiling && ((st.vy <= 0 && (prevY >= bBox.y + bBox.h - 10 || overlapBot <= 10)) ||
                  (overlapBot <= 9 && overlapBot < overlapTop))) {
                st.y = bBox.y + bBox.h;
                if (st.vy < 0) st.vy = 0;
                st.touchTop = true;
                pBox.y = st.y;
                continue;
              }
              if (hasCeiling && overlapTop <= 9 && overlapTop <= overlapBot) {
                st.y = bBox.y - pBox.h;
                if (st.vy > 0) st.vy = 0;
                st.onGroundX = true;
                st.touchBottom = true;
                pBox.y = st.y;
                continue;
              }
            } else {
              var prevTop = prevY;
              if (st.vy <= 0 && (prevTop >= bBox.y + bBox.h - 14 || overlapBot <= 14)) {
                st.y = bBox.y + bBox.h;
                if (st.vy < 0) st.vy = 0;
                st.onGroundX = true;
                st.touchTop = true;
                pBox.y = st.y;
                continue;
              }
              /* Khi trong luc dao nguoc, cham mat tren/duoi block trong mode bay truot em */
              if (hasCeiling && ((st.vy >= 0 && (prevY + pBox.h <= bBox.y + 10 || overlapTop <= 10)) ||
                  (overlapTop <= 9 && overlapTop < overlapBot))) {
                st.y = bBox.y - pBox.h;
                if (st.vy > 0) st.vy = 0;
                st.touchBottom = true;
                pBox.y = st.y;
                continue;
              }
              if (hasCeiling && overlapBot <= 9 && overlapBot <= overlapTop) {
                st.y = bBox.y + bBox.h;
                if (st.vy < 0) st.vy = 0;
                st.onGroundX = true;
                st.touchTop = true;
                pBox.y = st.y;
                continue;
              }
            }
            /* Chi chet khi nhan nho (inner core hitbox ~32%) thuc su dam vao block */
            if (!AABB(inBox, bBox)) continue;
            Player.kill();
            _onDieAudio();
            return;
          } else if (o.type === GC.OBJ_SLOPE) {
            var sBox = _oBox;
            sBox.x = o.x; sBox.y = o.y; sBox.w = ow; sBox.h = oh;
            if (!AABB(pBox, sBox)) continue;
            var ori = o.extra || 0; /* 0: br(/), 1: bl(\), 2: tr(\ ceil), 3: tl(/ ceil) */
            var isFloorSlope = (ori === 0 || ori === 1);
            var isUpRight = (ori === 0 || ori === 3);
            var xRef = (ori === 0 || ori === 2) ? (pBox.x + pBox.w) : pBox.x;
            var t = (xRef - o.x) / ow;
            if (t < 0) t = 0; else if (t > 1) t = 1;
            var surfY = isUpRight ? (o.y + oh * (1 - t)) : (o.y + oh * t);
            var slopeMargin = Math.max(14, Math.round(oh * 0.45));
            var curSpdS = (window.Camera && Camera.getSpeed) ? (Camera.getSpeed() || 250) : 250;

            if (isFloorSlope) {
              if (pBox.y + pBox.h <= surfY) continue;
              if (ori === 1 && pBox.x < o.x && prevY + pBox.h > o.y + 6 && (pBox.y + pBox.h - o.y) > 6) {
                Player.kill();
                _onDieAudio();
                return;
              }
              if ((gDir > 0 || hasCeiling) && (prevY + pBox.h <= surfY + slopeMargin || (pBox.y + pBox.h - surfY) <= slopeMargin)) {
                st.y = surfY - pBox.h;
                if (ori === 0 && gDir > 0 && st.mode !== GC.MODE_WAVE && t > 0.35) {
                  var launchVy = -Math.min(340, curSpdS * (oh / ow) * 0.62);
                  if (st.vy > launchVy) st.vy = launchVy;
                } else if (st.vy > 0) {
                  st.vy = 0;
                }
                st.touchBottom = true;
                if (gDir > 0) st.onGroundX = true;
                pBox.y = st.y;
                continue;
              }
              if ((gDir < 0 || hasCeiling) && (prevY >= o.y + oh - 10 || (o.y + oh - pBox.y) <= 6)) {
                st.y = o.y + oh;
                if (st.vy < 0) st.vy = 0;
                st.touchTop = true;
                if (gDir < 0) st.onGroundX = true;
                pBox.y = st.y;
                continue;
              }
              Player.kill();
              _onDieAudio();
              return;
            } else {
              if (pBox.y >= surfY) continue;
              if (ori === 3 && pBox.x < o.x && prevY < o.y + oh - 6 && (o.y + oh - pBox.y) > 6) {
                Player.kill();
                _onDieAudio();
                return;
              }
              if ((gDir < 0 || hasCeiling) && (prevY >= surfY - slopeMargin || (surfY - pBox.y) <= slopeMargin)) {
                st.y = surfY;
                if (ori === 2 && gDir < 0 && st.mode !== GC.MODE_WAVE && t > 0.35) {
                  var launchVyC = Math.min(340, curSpdS * (oh / ow) * 0.62);
                  if (st.vy < launchVyC) st.vy = launchVyC;
                } else if (st.vy < 0) {
                  st.vy = 0;
                }
                st.touchTop = true;
                if (gDir < 0) st.onGroundX = true;
                pBox.y = st.y;
                continue;
              }
              if ((gDir > 0 || hasCeiling) && (prevY + pBox.h <= o.y + 10 || (pBox.y + pBox.h - o.y) <= 6)) {
                st.y = o.y - pBox.h;
                if (st.vy > 0) st.vy = 0;
                st.touchBottom = true;
                if (gDir > 0) st.onGroundX = true;
                pBox.y = st.y;
                continue;
              }
              Player.kill();
              _onDieAudio();
              return;
            }
          } else if (o.type === GC.OBJ_SPIKE || o.type === GC.OBJ_SAW) {
            /* Hitbox spike & player hurtbox nho o tam kieu GD goc (forgiving khi nhay sat) */
            var padX = Math.min(8, Math.floor(ow * 0.34));
            var padY = Math.min(8, Math.floor(oh * 0.34));
            var sBox = _oBox;
            sBox.x = o.x + padX;
            sBox.y = o.y + padY;
            sBox.w = Math.max(4, ow - padX * 2);
            sBox.h = Math.max(4, oh - padY * 2);
            var pHazBox = _hazBox;
            pHazBox.x = pBox.x + 3;
            pHazBox.y = pBox.y + 3;
            pHazBox.w = Math.max(6, pBox.w - 6);
            pHazBox.h = Math.max(6, pBox.h - 6);
            if (AABB(pHazBox, sBox)) {
              Player.kill();
              _onDieAudio();
              return;
            }
          } else {
            var tBox = _oBox;
            /* Chi mo rong vung kich hoat cho cong SHIP nam ngang an tren tran (vd xu #3 90% Stereo Madness);
               cong trong luc nam ngang (ex 10/11) giu hitbox gon vua khit de khong bi nhay qua */
            var isHorizShipPortal = (o.type === GC.OBJ_PORTAL && ow > oh && o.extra === GC.MODE_SHIP);
            var isGravPortal = (o.type === GC.OBJ_PORTAL && (o.extra === 10 || o.extra === 11));
            var tPadX = isHorizShipPortal ? 28 : (isGravPortal ? -2 : 2);
            var tPadY = isHorizShipPortal ? 20 : (isGravPortal ? -2 : 2);
            tBox.x = o.x - tPadX; tBox.y = o.y - tPadY;
            tBox.w = Math.max(6, ow + tPadX * 2);
            tBox.h = Math.max(6, oh + tPadY * 2);
            if (AABB(pBox, tBox)) {
              onSpecialCollision(o, st);
            }
          }
          }
        }
      }
    }

    /* 4.5. Kiem tra chet khi bay len troi qua gioi han (trong luc nguoc khong co tran) hoac roi/bay ra khoi Static Camera */
    var gDirPost = st.gravDir || 1;
    var hasCeilPost = (st.mode === GC.MODE_SHIP || st.mode === GC.MODE_BALL ||
      st.mode === GC.MODE_UFO || st.mode === GC.MODE_WAVE || st.mode === GC.MODE_SPIDER);
    if (st.onGroundX) {
      st._lastGroundY = st.y;
      st._upTakeoffY = st.y;
    } else if (gDirPost > 0 || hasCeilPost || st._upTakeoffY === undefined) {
      st._upTakeoffY = st.y;
    }
    if (!st._spawnHold && !hasCeilPost && gDirPost < 0 && st.vy < -80 && (st._upTakeoffY - st.y) > 310) {
      Player.kill();
      _onDieAudio();
      return;
    }
    if (!st._spawnHold && window.LevelManager && LevelManager.getCameraState) {
      var csB = LevelManager.getCameraState();
      if (csB && csB.staticOn && (csB.staticMode === 0 || csB.staticMode === 2)) {
        if (st._lastStaticGid !== csB.staticGid) {
          st._lastStaticGid = csB.staticGid;
          st._inStaticView = false;
        }
        var camRY = (window.Camera && Camera.getRenderY) ? Camera.getRenderY() : 0;
        var zB = Math.max(0.35, Math.min(2.2, 0.85 * (csB.zoom || 1)));
        var halfHB = ((GC.CANVAS_H || 240) * 0.5) / zB;
        var camCYB = camRY + (GC.CANVAS_H || 240) * 0.5;
        var visTop = camCYB - halfHB;
        var visBot = camCYB + halfHB;
        if (st.y + SIZE >= visTop - 24 && st.y <= visBot + 24) {
          st._inStaticView = true;
        }
        if (st._inStaticView) {
          if (st.y > visBot + 112 || st.y + SIZE < visTop - 112 || (!hasCeilPost && gDirPost < 0 && st.y + SIZE < visTop - 96)) {
            Player.kill();
            _onDieAudio();
            return;
          }
        }
      } else {
        st._inStaticView = false;
        st._lastStaticGid = 0;
      }
    }

    /* 5. Hieu ung dap dat + Goc xoay Cube kieu GD goc */
    if (!wasOnGround && st.onGroundX && window.Renderer && Renderer.addEffect) {
      Renderer.addEffect('land', ((st.x !== undefined ? st.x : GC.PLAYER_X) + camX) + (st.w || GC.PLAYER_SIZE) / 2,
        st.y + (gDir > 0 ? (st.h || GC.PLAYER_SIZE) : 0), '#7dff00', gDir);
    }
    if (st.mode === GC.MODE_CUBE) {
      if (st.onGroundX) {
        var snap = Math.round((st.angle || 0) / 90) * 90;
        st.angle = snap % 360;
      } else {
        st.angle = ((st.angle || 0) + 380 * gDir * (dt / 1000)) % 360;
      }
    } else if (st.mode === GC.MODE_SHIP) {
      st.angle = Math.max(-35, Math.min(35, st.vy * 0.12));
    } else {
      st.angle = 0;
    }

    /* 6. GD jump buffer */
    if (st.jumpBuffer > 0) {
      if (window.Player && Player.consumeBuffer) { Player.consumeBuffer(); }
      if (st.jumpBuffer > 0) { st.jumpBuffer--; }
    }
  }

  /* GD 2.2 Spider Pad (id 3005) & Spider Orb (id 3004): dao trong luc va dich chuyen tuc thi toi be mat gan nhat */
  function _spiderSnap(st) {
    var camX = (window.Camera && Camera.getX) ? Camera.getX() : 0;
    var pw = st.w || GC.PLAYER_SIZE;
    var ph = st.h || GC.PLAYER_SIZE;
    var pxL = camX + (st.x !== undefined ? st.x : GC.PLAYER_X) + 2;
    var pxR = pxL + pw - 4;
    var newDir = -(st.gravDir || 1);
    var found = false;
    var bestY = (newDir < 0) ? -1e9 : 1e9;
    if (window.LevelManager && LevelManager.getActiveObstacles) {
      var obs = LevelManager.getActiveObstacles();
      for (var i = 0; i < obs.length; i++) {
        var o = obs[i];
        if (o.type !== GC.OBJ_BLOCK && o.type !== GC.OBJ_SLOPE) continue;
        if (o.gids && LevelManager.isObstacleDisabled && LevelManager.isObstacleDisabled(o)) continue;
        var ox = o.x, oy = o.y, ow = o.w || 24, oh = o.h || 24;
        if (o.gids && LevelManager.getObstacleOffset) {
          var off = LevelManager.getObstacleOffset(o);
          if (off) { ox += off.dx; oy += off.dy; }
        }
        if (ox >= pxR || ox + ow <= pxL) continue;
        if (newDir < 0) {
          var bot = oy + oh;
          if (bot <= st.y + 4 && (st.y - bot) <= 640 && bot > bestY) {
            bestY = bot;
            found = true;
          }
        } else {
          var topY = oy - ph;
          if (oy >= st.y + ph - 4 && (oy - (st.y + ph)) <= 640 && topY < bestY) {
            bestY = topY;
            found = true;
          }
        }
      }
    }
    st.gravDir = newDir;
    if (found) {
      st.y = Math.round(bestY);
      st.vy = 0;
      st.onGroundX = true;
      st._upTakeoffY = st.y;
      st._lastGroundY = st.y;
    } else if (newDir > 0 && (GC.GROUND_Y - ph) >= st.y && (GC.GROUND_Y - st.y) <= 640) {
      st.y = GC.GROUND_Y - ph;
      st.vy = 0;
      st.onGroundX = true;
      st._upTakeoffY = st.y;
      st._lastGroundY = st.y;
    } else {
      st.vy = 980 * newDir;
      st.onGroundX = false;
      st._upTakeoffY = st.y;
    }
  }

  function onSpecialCollision(ob, st) {
    var type = ob.type;
    var gDir = st.gravDir || 1;
    var ox = ob.x + (ob.w || 24) / 2;
    var oy = ob.y + (ob.h || 24) / 2;
    if (type === GC.OBJ_JUMP_PAD) {
      if (ob.triggered) return;
      ob.triggered = true;
      var miniScale = st.mini ? 0.78 : 1.0;
      /* GD goc: Yellow Pad ~1.42x jump (-695), Pink Pad ~1.0x (-490), Red Pad ~1.70x (-830);
         rieng Ball trong luc 0.60x => nhan 0.655x de giam do cao nhung bay XA hon */
      var padModeScale = (st.mode === GC.MODE_BALL) ? 0.655 : 1.0;
      st.vy = ((ob.extra === 1) ? (-490 * gDir) : ((ob.extra === 2) ? (-830 * gDir) : (-695 * gDir))) * miniScale * padModeScale;
      st.onGroundX = false;
      if (window.Renderer && Renderer.addEffect) {
        var pCol = (ob.extra === 1) ? '#ff55dd' : ((ob.extra === 2) ? '#ff3333' : '#ffee00');
        Renderer.addEffect('pad', ox, ob.y + (ob.h || 24), pCol, gDir);
      }
    } else if (type === GC.OBJ_GRAVITY_PAD) {
      if (ob.triggered) return;
      ob.triggered = true;
      if (ob.extra === 1) {
        /* Spider Pad (id 3005): dao trong luc + dich chuyen tuc thi toi tran/san */
        _spiderSnap(st);
        if (window.Renderer && Renderer.addEffect) {
          Renderer.addEffect('pad', ox, ob.y + (ob.h || 24), '#dd44ff', gDir);
        }
      } else {
        st.gravDir = -gDir;
        st.vy = 240 * st.gravDir;
        st.onGroundX = false;
        st._upTakeoffY = st.y;
        if (window.Renderer && Renderer.addEffect) {
          Renderer.addEffect('pad', ox, ob.y + (ob.h || 24), '#00e5ff', gDir);
        }
      }
    } else if (type === GC.OBJ_JUMP_ORB) {
      if (ob.triggered || !st.orbReady) return;
      ob.triggered = true;
      st.orbReady = false;
      st.jumpBuffer = 0;
      if (ob.extra === 6) {
        /* Spider Orb (id 3004) */
        _spiderSnap(st);
      } else if (ob.extra === 3) {
        /* Blue gravity orb */
        st.gravDir = -gDir;
        st.vy = 200 * st.gravDir;
        st._upTakeoffY = st.y;
      } else if (ob.extra === 4) {
        /* Green orb */
        var gMiniOrb = st.mini ? 0.8 : 1.0;
        st.gravDir = -gDir;
        st.vy = GC.JUMP_VELOCITY * ((st.mode === GC.MODE_BALL) ? 0.65 : 1.0) * gMiniOrb * st.gravDir;
        st._upTakeoffY = st.y;
      } else if (ob.extra === 5) {
        /* Black drop orb */
        st.vy = 500 * gDir;
      } else {
        var oMult = (ob.extra === 1) ? 0.78 : ((ob.extra === 2) ? 1.35 : 1.0);
        var oMiniOrb = st.mini ? 0.8 : 1.0;
        /* Rieng mode Ball (trong luc 0.60x): dung 0.65x de nhay Orb thap gon va tam bay xa vua phai (~5.1 o) */
        var modeOrbScale = (st.mode === GC.MODE_BALL) ? 0.65 : 1.0;
        st.vy = GC.JUMP_VELOCITY * oMult * modeOrbScale * oMiniOrb * gDir;
      }
      if (ob.extra !== 6) st.onGroundX = false;
      if (window.Renderer && Renderer.addEffect) {
        var orbCols = ['#ffee00', '#ff55dd', '#ff2222', '#00e5ff', '#22ff44', '#ffffff', '#dd44ff'];
        Renderer.addEffect('orb', ox, oy, orbCols[ob.extra] || '#ffee00', 0);
      }
    } else if (type === GC.OBJ_PORTAL) {
      var ex = ob.extra !== undefined ? ob.extra : (ob.toMode || 0);
      if (ex >= 40000) {
        /* 2.2 Group-Targeted Teleport Portal (id 2902): ex = 40000 + targetGid */
        if (!ob.triggered) {
          ob.triggered = true;
          var tpGid = ex - 40000;
          var tpPos = (window.LevelManager && LevelManager.getGroupCenterPos) ? LevelManager.getGroupCenterPos(tpGid) : null;
          if (tpPos) {
            st.y = Math.round(tpPos.y - (st.h || GC.PLAYER_SIZE) / 2);
            st.onGroundX = false;
            st._upTakeoffY = st.y;
            st._lastGroundY = st.y;
            st._inStaticView = false;
            if (window.Camera && Camera.setPos) {
              var curCamX = Camera.getX ? Camera.getX() : 0;
              var curWX = curCamX + (st.x || GC.PLAYER_X);
              var nextCamX = (Math.abs(tpPos.x - curWX) > 48) ? (tpPos.x - (st.x || GC.PLAYER_X)) : undefined;
              Camera.setPos(nextCamX, Math.min(-28, st.y - 108));
            }
          }
          if (window.Renderer && Renderer.addEffect) {
            Renderer.addEffect('portal', ox, oy, '#00ccff', 0);
          }
        }
        return;
      } else if (ex >= 10000) {
        /* Blue Teleport Portal (id 747): ex = 20000 + offsetY (dat tam player dung tai portalCenterY - offsetY nhu GD goc) */
        if (!ob.triggered) {
          ob.triggered = true;
          var dyTp = -(ex - 20000);
          st.y = Math.round(oy + dyTp - (st.h || GC.PLAYER_SIZE) * 0.5);
          st.vy = Math.max(-420, Math.min(420, st.vy || 0));
          st.onGroundX = false;
          st._upTakeoffY = st.y;
          st._lastGroundY = st.y;
          st._inStaticView = false;
          if (window.Camera && Camera.setPos) {
            Camera.setPos(undefined, Math.min(-28, st.y - 108));
          }
          if (window.Renderer && Renderer.addEffect) {
            Renderer.addEffect('portal', ox, oy, '#00ccff', 0);
          }
        }
        return;
      } else if (ex === 10) {
        if (st.gravDir !== 1) {
          st.gravDir = 1;
          st.vy *= 0.5;
          st.onGroundX = false;
        }
      } else if (ex === 11) {
        if (st.gravDir !== -1) {
          st.gravDir = -1;
          st.vy *= 0.5;
          st.onGroundX = false;
          st._upTakeoffY = st.y;
        }
      } else if (ex === 45 || ex === 46) {
        /* Mirror Portal (id 45: cam - lat nguoc man hinh; id 46: xanh - lat lai binh thuong) */
        st.flipped = (ex === 45);
      } else if (ex === 286 || ex === 287) {
        /* Dual / Single Portal (id 286: bat Dual; id 287: ve 1 nhan vat) */
        st.dual = (ex === 286);
      } else if (ex === 101) {
        /* Mini Portal (PlayerObject::togglePlayerScale -> m_vehicleSize = 0.6f) */
        if (!st.mini) {
          st.mini = true;
          if (window.Player && Player.setMode) {
            Player.setMode(st.mode);
          } else {
            var oldH = st.h || GC.PLAYER_SIZE;
            st.w = Math.max(8, Math.round((st.w || GC.PLAYER_SIZE) * 0.6));
            st.h = Math.max(8, Math.round(oldH * 0.6));
            st.y += Math.round((oldH - st.h) / 2);
          }
        }
      } else if (ex === 99) {
        /* Normal Size Portal (PlayerObject::togglePlayerScale -> m_vehicleSize = 1.0f) */
        if (st.mini) {
          st.mini = false;
          if (window.Player && Player.setMode) {
            Player.setMode(st.mode);
          } else {
            var oldH2 = st.h || 14;
            st.w = GC.PLAYER_SIZE;
            st.h = GC.PLAYER_SIZE;
            st.y -= Math.round((GC.PLAYER_SIZE - oldH2) / 2);
          }
        }
      } else {
        var isCeilMode = (ex === GC.MODE_SHIP || ex === GC.MODE_BALL ||
          ex === GC.MODE_UFO || ex === GC.MODE_WAVE || ex === GC.MODE_SPIDER);
        if (isCeilMode) {
          /* Chieu cao phong bay chuan GD goc: Ball = 8 block (192px), Spider = 9 block (216px), Ship/UFO/Wave = 10 block (240px) */
          var roomH = (ex === GC.MODE_BALL) ? 192 : ((ex === GC.MODE_SPIDER) ? 216 : 240);
          var prevCeil = (st.roomCeil !== undefined) ? st.roomCeil : (GC.GROUND_Y - roomH);
          if (st.mode !== ex || oy < prevCeil || oy > (st.roomGnd || GC.GROUND_Y)) {
            var rg = Math.min(GC.GROUND_Y, Math.ceil((oy + roomH * 0.5 - GC.GROUND_Y) / 24) * 24 + GC.GROUND_Y);
            st.roomGnd = rg;
            st.roomCeil = rg - roomH;
            /* Khi vua mo tran len phong an (vd 90% Stereo Madness) ma nguoi choi dang giu bay len, giup tau nhich len ngay */
            if (ex === GC.MODE_SHIP && st.roomCeil < prevCeil && st.holdActive && st.vy > -140) {
              st.vy = -140;
            }
          }
        } else {
          st.roomGnd = GC.GROUND_Y;
          st.roomCeil = GC.GROUND_Y - 240;
        }
        if (window.Player) Player.setMode(ex);
      }
      if (!ob.triggered) {
        ob.triggered = true;
        if (window.Renderer && Renderer.addEffect) {
          var ptCols = ['#00ff66', '#ff44cc', '#ff6600', '#ffee00', '#00ddff', '#ffffff', '#aa44ff'];
          var ptCol = (ex === 10) ? '#0099ff' : ((ex === 11) ? '#ffee00' : ((ex === 286) ? '#ffaa00' : ((ex === 287) ? '#00ccff' : (ptCols[ex] || '#00ff66'))));
          Renderer.addEffect('portal', ox, oy, ptCol, 0);
        }
      }
    } else if (type === GC.OBJ_SPEED_CHANGE) {
      if (ob.triggered) return;
      ob.triggered = true;
      var sp = SPEED_TABLE[ob.extra || 0] || GC.SCROLL_SPEED_DEFAULT;
      if (window.Camera && Camera.setSpeed) Camera.setSpeed(sp);
      if (window.Renderer && Renderer.addEffect) {
        Renderer.addEffect('portal', ox, oy, '#ffaa00', 0);
      }
    } else if (type === GC.OBJ_COIN) {
      if (!ob.collected) {
        ob.collected = true;
        ob.pickupTicks = 1;
        st.coinsCollected = (st.coinsCollected || 0) + 1;
        if (window.Renderer && Renderer.addEffect) {
          Renderer.addEffect('coin', ox, oy, '#ffd700', 0);
        }
      }
    }
  }

  return {
    tick: tick,
    AABB: AABB
  };
})();
