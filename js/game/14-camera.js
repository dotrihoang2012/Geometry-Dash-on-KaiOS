/* Camera - 2D scrolling camera */
window.Camera = (function () {
  var BASE_Y = -28; /* Ha thap mat dat xuong sat mep duoi giong GD goc khi zoom 0.85 */
  var x = 0;
  var y = BASE_Y;
  var speed = GC.SCROLL_SPEED_DEFAULT;

  function reset() {
    x = 0;
    y = BASE_Y;
    speed = GC.SCROLL_SPEED_DEFAULT;
  }

  function update(dt) {
    var st = (window.Player && Player.getState) ? Player.getState() : null;
    if (st && st.introDelay > 0) return;
    if (st && st.x < GC.PLAYER_X) {
      st.x += speed * (dt / 1000);
      if (st.x >= GC.PLAYER_X) {
        x += (st.x - GC.PLAYER_X);
        st.x = GC.PLAYER_X;
      }
    } else {
      x += speed * (dt / 1000);
    }

    if (st) {
      var H = GC.CANVAS_H || 240;
      var ph = st.h || GC.PLAYER_SIZE;
      var hasCeiling = (st.mode === GC.MODE_SHIP || st.mode === GC.MODE_BALL ||
        st.mode === GC.MODE_UFO || st.mode === GC.MODE_WAVE || st.mode === GC.MODE_SPIDER);
      var targetY = BASE_Y;
      if (hasCeiling) {
        /* Che do bay (Ship, UFO, Ball, Wave, Spider): can giua phong bay (Ball 8 block, Spider 9 block, Ship/UFO/Wave 10 block) */
        var rc = (st.roomCeil !== undefined) ? st.roomCeil : -66;
        var rg = (st.roomGnd !== undefined) ? st.roomGnd : GC.GROUND_Y;
        targetY = Math.round((rc + rg) * 0.5 - H * 0.5);
        y += (targetY - y) * 0.08;
      } else {
        /* Cube / Robot: giu camera thap o BASE_Y (-28) khi nhay thuong; chi bam nhanh & muot khi len/xuong dot ngot */
        var midY = (H * 0.5) - (ph / 2);
        var highThresh = H * 0.14;
        if (st.y < highThresh || (y < BASE_Y - 2 && st.y < midY)) {
          targetY = Math.min(BASE_Y, st.y - midY);
        } else {
          targetY = BASE_Y;
        }
        var dy = (targetY - y) * 0.065;
        if (dy > 5.0) dy = 5.0;
        if (dy < -5.0) dy = -5.0;
        y += dy;

        /* Chi keo muot khi nhan vat len cao/roi sau dot ngot sat mep tren/duoi */
        var minVisY = 8;
        var maxVisY = H - ph - 12;
        var screenY = st.y - y;
        if (screenY < minVisY) {
          y += ((st.y - minVisY) - y) * 0.28;
          if (st.y - y < -14) y = st.y + 14;
        } else if (screenY > maxVisY && y < BASE_Y) {
          var wantDown = Math.min(BASE_Y, st.y - maxVisY);
          y += (wantDown - y) * 0.28;
          if (st.y - y > H - ph + 10) y = Math.min(BASE_Y, st.y - (H - ph + 10));
        }
      }

      if (Math.abs(y - BASE_Y) < 0.4 && targetY === BASE_Y) y = BASE_Y;
    }
  }

  function setSpeed(s) {
    speed = s;
  }

  function setPos(nx, ny) {
    if (nx !== undefined) x = nx;
    if (ny !== undefined) y = ny;
  }

  function getSpeed() { return speed; }
  function getX() { return x; }
  function getY() { return y; }

  function getRenderX() {
    var rx = x;
    var cs = (window.LevelManager && LevelManager.getCameraState) ? LevelManager.getCameraState() : null;
    if (cs) {
      if (cs.staticOn && (cs.staticMode === 0 || cs.staticMode === 1)) {
        rx = cs.staticX - (GC.CANVAS_W || 320) * 0.5;
      }
      if (cs.offX) rx += cs.offX;
    }
    return rx;
  }

  function getRenderY() {
    var ry = y;
    var cs = (window.LevelManager && LevelManager.getCameraState) ? LevelManager.getCameraState() : null;
    if (cs) {
      if (cs.staticOn && (cs.staticMode === 0 || cs.staticMode === 2)) {
        ry = cs.staticY - (GC.CANVAS_H || 240) * 0.5;
      }
      if (cs.offY) ry += cs.offY;
    }
    return ry;
  }

  return {
    reset: reset,
    update: update,
    setSpeed: setSpeed,
    setPos: setPos,
    getSpeed: getSpeed,
    getX: getX,
    getY: getY,
    getRenderX: getRenderX,
    getRenderY: getRenderY
  };
})();
