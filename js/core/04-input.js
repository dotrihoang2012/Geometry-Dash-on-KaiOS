/* Input Manager - D-pad + numpad + soft keys for KaiOS */
window.Input = (function () {
  var BUFFER_SIZE = 16;
  var pressed = new Uint8Array(256);
  var justPressed = new Uint8Array(256);
  var justReleased = new Uint8Array(256);
  var heldStart = new Array(256);  /* performance.now() when key was first pressed */
  var heldDuration = new Array(256);
  for (var j = 0; j < 256; j++) { heldStart[j] = 0; heldDuration[j] = 0; }

  var ring = new Array(BUFFER_SIZE);
  var ringHead = 0;
  var ringTail = 0;
  var ringCount = 0;

  for (var i = 0; i < BUFFER_SIZE; i++) {
    ring[i] = { key: 0, type: 0 };
  }

  /* Logical D-Pad keycodes (kept constant; physical arrows remap by active orientation) */
  var KEY_UP    = 39;
  var KEY_DOWN  = 37;
  var KEY_LEFT  = 38;
  var KEY_RIGHT = 40;
  var KEY_ENTER = 13;
  var KEY_BACK  = 8;
  var KEY_SPACE = 32;
  var KEY_5     = 53;
  var KEY_NUM5  = 101;

  var _orientMode = 'landscape-primary';
  var _arrowMap = { 39: KEY_UP, 37: KEY_DOWN, 38: KEY_LEFT, 40: KEY_RIGHT };

  function setOrientation(mode) {
    var m = String(mode || 'landscape-primary');
    _orientMode = m;
    if (m === 'landscape-secondary') {
      _arrowMap = { 37: KEY_UP, 39: KEY_DOWN, 40: KEY_LEFT, 38: KEY_RIGHT };
    } else if (m === 'portrait-primary' || m === 'portrait') {
      _arrowMap = { 38: KEY_UP, 40: KEY_DOWN, 37: KEY_LEFT, 39: KEY_RIGHT };
    } else if (m === 'portrait-secondary') {
      _arrowMap = { 40: KEY_UP, 38: KEY_DOWN, 39: KEY_LEFT, 37: KEY_RIGHT };
    } else {
      /* landscape-primary (default) */
      _arrowMap = { 39: KEY_UP, 37: KEY_DOWN, 38: KEY_LEFT, 40: KEY_RIGHT };
    }
    /* Clear stuck arrow states when orientation flips */
    pressed[37] = pressed[38] = pressed[39] = pressed[40] = 0;
  }

  function _syncOrientationFromScreen() {
    try {
      if (typeof screen !== 'undefined' && screen && screen.orientation && screen.orientation.type) {
        setOrientation(screen.orientation.type);
      }
    } catch (e) {}
  }

  function _pushRing(key, type) {
    if (ringCount >= BUFFER_SIZE) return; /* overflow -- drop */

    ring[ringHead].key = key;
    ring[ringHead].type = type;
    ringHead = (ringHead + 1) % BUFFER_SIZE;
    ringCount++;
  }

  function _normalizeKey(e) {
    var key = e.keyCode || e.which || 0;
    if (e.key === 'Backspace' || e.key === 'SoftRight' || e.key === 'Escape' || key === 27) {
      return KEY_BACK;
    }
    if (key >= 37 && key <= 40 && _arrowMap[key]) {
      return _arrowMap[key];
    }
    return key;
  }

  function onKeyDown(e) {
    var key = _normalizeKey(e);

    /* Prevent browser scrolling & KaiOS Backspace/SoftRight auto-minimize */
    if (key === 38 || key === 40 || key === 37 || key === 39 || key === 13 || key === 32 || key === 53 || key === 101 || key === 8) {
      e.preventDefault();
      e.stopPropagation();
    }

    if (!pressed[key]) {
      _pushRing(key, 0); /* 0 = pressed */
      pressed[key] = 1;
      heldStart[key] = (typeof performance !== 'undefined') ? performance.now() : Date.now();
    }
  }

  function onKeyUp(e) {
    var key = _normalizeKey(e);

    if (key === 38 || key === 40 || key === 37 || key === 39 || key === 13 || key === 32 || key === 53 || key === 101 || key === 8) {
      e.preventDefault();
      e.stopPropagation();
    }

    /* Rather than add a second event, we track release in process().
       Add a release event to ring */
    _pushRing(key, 1); /* 1 = released */
    heldDuration[key] += ((typeof performance !== 'undefined') ? performance.now() : Date.now()) - heldStart[key];
    heldStart[key] = 0;
    pressed[key] = 0;
  }

  var _suppressJump = false;

  function suppressJumpUntilRelease() {
    _suppressJump = true;
    justPressed[KEY_ENTER] = 0;
    justPressed[KEY_SPACE] = 0;
    justPressed[KEY_5] = 0;
    justPressed[KEY_NUM5] = 0;
  }

  function process() {
    /* Clear per-frame */
    for (var i = 0; i < 256; i++) {
      justPressed[i] = 0;
      justReleased[i] = 0;
    }

    /* Drain ring */
    while (ringCount > 0) {
      ringCount--;
      var e = ring[ringTail];
      ringTail = (ringTail + 1) % BUFFER_SIZE;
      if (e.type === 0) {
        justPressed[e.key] = 1;
      } else {
        justReleased[e.key] = 1;
      }
    }

    if (_suppressJump && !pressed[KEY_ENTER] && !pressed[KEY_SPACE] && !pressed[KEY_5] && !pressed[KEY_NUM5]) {
      _suppressJump = false;
    }
  }

  function isDown(keyCode) {
    return !!pressed[keyCode];
  }

  function isPressed(keyCode) {
    return !!justPressed[keyCode];
  }

  function isReleased(keyCode) {
    return !!justReleased[keyCode];
  }

  function heldFor(keyCode) {
    if (!pressed[keyCode]) return 0;
    var now = (typeof performance !== 'undefined') ? performance.now() : Date.now();
    return now - heldStart[keyCode];
  }

  function isHeld(keyCode, thresholdMs) {
    return heldFor(keyCode) >= thresholdMs;
  }

  function isJumpPressed() {
    if (_suppressJump) return false;
    return isPressed(KEY_ENTER) || isPressed(KEY_SPACE) || isPressed(KEY_5) || isPressed(KEY_NUM5);
  }

  function isJumpDown() {
    if (_suppressJump) return false;
    return isDown(KEY_ENTER) || isDown(KEY_SPACE) || isDown(KEY_5) || isDown(KEY_NUM5);
  }

  function init() {
    try {
      if (window.Storage && Storage.getSettings) {
        var s = Storage.getSettings();
        if (s && s.orientation) setOrientation(s.orientation);
      }
    } catch (e) {}
    window.addEventListener('keydown', onKeyDown, false);
    window.addEventListener('keyup', onKeyUp, false);
    window.addEventListener('orientationchange', _syncOrientationFromScreen, false);
    try {
      if (typeof screen !== 'undefined' && screen && screen.orientation && screen.orientation.addEventListener) {
        screen.orientation.addEventListener('change', _syncOrientationFromScreen, false);
      }
    } catch (e2) {}
  }

  return {
    init: init,
    setOrientation: setOrientation,
    getOrientation: function () { return _orientMode; },
    process: process,
    suppressJumpUntilRelease: suppressJumpUntilRelease,
    isDown: isDown,
    isPressed: isPressed,
    isReleased: isReleased,
    heldFor: heldFor,
    isHeld: isHeld,
    isJumpPressed: isJumpPressed,
    isJumpDown: isJumpDown,
    KEY_UP: KEY_UP,
    KEY_DOWN: KEY_DOWN,
    KEY_LEFT: KEY_LEFT,
    KEY_RIGHT: KEY_RIGHT,
    KEY_ENTER: KEY_ENTER,
    KEY_SPACE: KEY_SPACE,
    KEY_5: KEY_5,
    KEY_BACK: KEY_BACK
  };
})();