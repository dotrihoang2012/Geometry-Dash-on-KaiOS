/* DebugOverlay -- chi hien FPS khi bat trong Settings (mac dinh tat) */
window.DebugOverlay = (function () {
  var cache = null;
  var cacheT = 0;

  function settings() {
    var now = 0;
    try { now = Date.now(); } catch (e) {}
    if (!cache || (now - cacheT) > 2000) {
      try {
        cache = (window.Storage && Storage.getSettings) ? Storage.getSettings() : {};
      } catch (e2) { cache = {}; }
      cacheT = now;
    }
    return cache || {};
  }

  function draw(ctx, p) {
    if (!window.GameLoop) return;
    if (!settings().fpsCounter) return;
    try {
      ctx.fillStyle = '#fff';
      ctx.font = '8px arial';
      ctx.fillText('FPS: ' + GameLoop.getFPS(), 5, 10);
    } catch (e) {}
  }

  function isHitboxOn() {
    return !!settings().debugHitbox;
  }

  return { draw: draw, isHitboxOn: isHitboxOn };
})();
