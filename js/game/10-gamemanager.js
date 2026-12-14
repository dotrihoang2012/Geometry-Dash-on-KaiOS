/* Game Manager - Scene/state machine + LoadingLayer (ES5) */
window.GameManager = (function () {
  var currentScene = GC.SCENE_LOADING;
  var sceneStack = [];
  var loadProgress = 0;
  var doneWaitTicks = 0;

  /* Tat ca 94 cau quote goc tu LoadingLayer::getLoadingString() trong libcocos2dcpp.so */
  var QUOTES = [
    'Back for more are ya?',
    'Listen to the music to help time your jumps',
    'Unlock new icons and colors by completing achievements!',
    "You know what? I don't know...",
    "I'm something of a programmer myself.",
    'Dashing to victory!',
    'Loading what, exactly?',
    'What are these physics...',
    'Adding bugs, hold on.',
    'Fixing bugs, hold on.',
    'Dont Dash. Open Inside.',
    '50% of the time, you crash, everytime.',
    'You waited how many years!?',
    'At the end of the day, it is night.',
    'Gathering pixels...',
    'Loading done. Just waiting.',
    "It's about time...",
    'Stay calm, or panic. Whatever you prefer.',
    'Trying to find more FPS',
    'Breaking physics...',
    'Impossible geometry!',
    "It's you again. I can smell it.",
    "It's Rob Toppin Time!",
    'RTX OFF',
    'Get ready for big fail',
    'Loading the loading screen',
    "Why can't you just be nice",
    'Made by RobTroll',
    'Loading Shape Jumper',
    'Welcome to the friendliest place on earth',
    'Troll Headquarters',
    'Now with more colors!',
    'Most relaxing game ever made',
    'Time to crash at 96%',
    'You got something to eat?',
    'Winner of the Fastest Update award',
    'Welcome to Robert Games',
    'I am porfesional progarmer',
    'Why are you back? Just to suffer?',
    'Update 2.3 coming soon',
    "What's a Ninja Muffin?",
    'It is only game...',
    'Why u have to be mad?',
    "I don't know how this works...",
    'Hold on, reading the manual',
    "So, what's up?",
    'Warp Speed',
    'RubRub was here',
    "Spooky doesn't get out much",
    'Hiding secret vault',
    'Programming amazing AI',
    "It's Over 9000!",
    'Hiding rocket launcher',
    'So many secrets...',
    'A wild RubRub appeared!',
    'I have been expecting you.',
    "Shhhh! You're gonna wake the big one!",
    "Hope the big guy doesn't wake up...",
    "The Vault Keeper's name is 'Spooky'...",
    'This seems like a good\nplace to hide a secret...',
    'Loading will be finished... soon',
    "Why don't you go outside?",
    'Spikes... OF DOOM!',
    'Fake spikes are fake',
    "It's all in the timing",
    'Counting to 1337',
    'Loading Rage Cannon',
    'Fus Ro DASH!',
    'Such wow, very amaze.',
    'Only one button required to crash',
    'Play, Crash, Rage, Quit, Repeat',
    'RobTop is Love, RobTop is Life',
    'Programmer is sleeping, please wait',
    'Drawing pretty pictures',
    'Hiding secrets',
    'Calculating chance of success',
    'Loading the progressbar',
    'Where did I put that coin...',
    'Wandering around aimlessly',
    'Starting the flux capacitor',
    'Waiting for planets to align',
    'Collecting scrap metal',
    'Does anyone even read this?',
    'Pro tip: Jump',
    'What if the spikes are the good guys?',
    'Loading awesome soundtracks...',
    'Looking for pixels',
    'The spikes whisper to me...',
    'Hold down to keep jumping',
    "Pro tip: Don't crash",
    'Here be dragons...',
    'Can you beat them all?',
    'Go online to play other players levels!',
    'Build your own levels using the level editor',
    "Spikes are not your friends, don't forget to jump",
    'You can download all songs from the level select page!',
    "Customize your character's icon and color!",
    "If at first you don't succeed, try, try again...",
    'Use practice mode to learn the layout of a level'
  ];
  var currentQuote = QUOTES[Math.floor(Math.random() * QUOTES.length)];

  /* Hieu ung chuyen canh Fade In/Out (kieu CCTransitionFade trong GD) */
  var trans = { active: false, phase: 0, alpha: 0, target: null, cb: null };

  function transitionTo(sceneName, onSwitch) {
    if (trans.active) return;
    trans.active = true;
    trans.phase = 0;
    trans.alpha = 0;
    trans.target = sceneName;
    trans.cb = onSwitch || null;
  }

  function updateTransition() {
    if (!trans.active) return;
    var fastM = (window.MenuPause && MenuPause.getOption && MenuPause.getOption('fastMenu'));
    var stepOut = fastM ? 0.19 : 0.085;
    var stepIn  = fastM ? 0.17 : 0.075;
    if (trans.phase === 0) {
      trans.alpha += stepOut;
      if (trans.alpha >= 1) {
        trans.alpha = 1;
        switchTo(trans.target);
        if (trans.cb) {
          try { trans.cb(); } catch (e) {}
          trans.cb = null;
        }
        trans.phase = 1;
      }
    } else {
      trans.alpha -= stepIn;
      if (trans.alpha <= 0) {
        trans.alpha = 0;
        trans.active = false;
      }
    }
  }

  function isTransitioning() { return trans.active; }
  function getTransitionAlpha() { return trans.alpha; }

  var _screenWakeLock = null;
  var _webWakeLock = null;

  /* Giu man hinh sang lien tuc khi app dang mo (KaiOS navigator.requestWakeLock + Web WakeLock API) */
  function acquireScreenWakeLock() {
    try {
      if (typeof navigator !== 'undefined' && navigator.requestWakeLock && !_screenWakeLock) {
        _screenWakeLock = navigator.requestWakeLock('screen');
      }
    } catch (e) {}
    try {
      if (typeof navigator !== 'undefined' && navigator.wakeLock && navigator.wakeLock.request && !_webWakeLock) {
        navigator.wakeLock.request('screen').then(function (sentinel) {
          _webWakeLock = sentinel;
          if (sentinel && sentinel.addEventListener) {
            sentinel.addEventListener('release', function () { _webWakeLock = null; }, false);
          }
        }).catch(function () {});
      }
    } catch (e2) {}
  }

  function releaseScreenWakeLock() {
    try { if (_screenWakeLock && _screenWakeLock.unlock) _screenWakeLock.unlock(); } catch (e) {}
    _screenWakeLock = null;
    try { if (_webWakeLock && _webWakeLock.release) _webWakeLock.release(); } catch (e2) {}
    _webWakeLock = null;
  }

  function boot() {
    currentScene = GC.SCENE_LOADING;
    loadProgress = 0;
    doneWaitTicks = 0;
    currentQuote = (QUOTES && QUOTES.length) ? QUOTES[Math.floor(Math.random() * QUOTES.length)] : '';

    acquireScreenWakeLock();
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) releaseScreenWakeLock();
        else acquireScreenWakeLock();
      }, false);
    }
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('pagehide', releaseScreenWakeLock, false);
    }

    if (window.Input && Input.init) { Input.init(); }
    if (window.Storage) { Storage.loadData(); }
    if (window.Renderer && Renderer.init) { Renderer.init(); }
    if (window.Camera && Camera.reset) { Camera.reset(); }

    /* Load demo test obstacles */
    if (window.LevelManager && LevelManager.loadDemo) { LevelManager.loadDemo(); }

    /* Init player */
    if (window.Player && Player.reset) { Player.reset(); }

    /* Load assets (spritesheet + atlas) — non-blocking */
    if (window.Assets && Assets.load) {
      Assets.load(function () {
        console.log('Assets ready');
      });
    }

    /* Audio: init */
    if (window.AudioManager && AudioManager.init) { AudioManager.init(); }
    if (window.MenuHome && MenuHome.reset) { MenuHome.reset(); }

    /* KaiAds: preload at boot + pause/resume hooks when fullscreen ad covers the app */
    if (window.KaiAds) {
      var _adWasInLevel = false;
      var _adWasPlayingMusic = false;
      if (KaiAds.setPauseHooks) {
        KaiAds.setPauseHooks(
          function () {
            try {
              _adWasInLevel = (currentScene === GC.SCENE_LEVEL);
              if (_adWasInLevel) {
                currentScene = GC.SCENE_PAUSE;
                if (window.MenuPause && MenuPause.open) MenuPause.open();
              }
              _adWasPlayingMusic = !!(window.AudioManager && AudioManager.isPlaying && AudioManager.isPlaying());
              if (_adWasPlayingMusic && AudioManager.pauseMusic) AudioManager.pauseMusic();
              if (window.GameLoop && GameLoop.stop) GameLoop.stop();
            } catch (eAdP) {}
          },
          function () {
            try {
              if (window.GameLoop && GameLoop.start) GameLoop.start();
              if (_adWasPlayingMusic && window.AudioManager && AudioManager.resumeMusic) {
                AudioManager.resumeMusic();
              }
              _adWasPlayingMusic = false;
              _adWasInLevel = false;
            } catch (eAdR) {}
          }
        );
      }
      if (KaiAds.init) {
        try { KaiAds.init(); } catch (eAdI) {}
      }
    }

    /* Start game loop */
    if (window.GameLoop) { GameLoop.start(); }

    console.log('Geo Dash v1.0 booted (LoadingLayer)');
  }

  function updateLoading() {
    if (currentScene !== GC.SCENE_LOADING) return;

    var assetsDone = (!window.Assets || !Assets.isReady || Assets.isReady());
    var realProg = (window.Assets && Assets.getProgress) ? Assets.getProgress() : 1.0;

    /* Cho phep nhan Enter/Jump de bo qua hieu ung cho khi asset da nap xong */
    if (assetsDone && window.Input && Input.isJumpPressed && Input.isJumpPressed()) {
      loadProgress = 1.0;
      doneWaitTicks = 12;
    }

    /* Tang thanh tien trinh muot ma kieu LoadingLayer::loadAssets */
    var target = assetsDone ? 1.0 : Math.min(0.92, realProg);
    if (loadProgress < target) {
      loadProgress += 0.014;
      if (loadProgress > target) loadProgress = target;
    }

    if (assetsDone && loadProgress >= 1.0) {
      doneWaitTicks++;
      if (doneWaitTicks >= 12) {
        currentScene = GC.SCENE_MENU;
        if (window.MenuHome && MenuHome.reset) { MenuHome.reset(); }
        if (window.AudioManager && AudioManager.playMusic) { AudioManager.playMusic('menu'); }
        if (window.KaiAds && KaiAds.launch) {
          try { KaiAds.launch(); } catch (eAdL) {}
        }
        console.log('Scene: loading -> menu');
      }
    }
  }

  function switchTo(sceneName) {
    var prevScene = currentScene;
    sceneStack.push(prevScene);
    currentScene = sceneName;
    console.log('Scene: ' + prevScene + ' -> ' + sceneName);
  }

  function goBack() {
    if (sceneStack.length > 0) {
      currentScene = sceneStack.pop();
    }
  }

  function getCurrentScene() {
    return currentScene;
  }

  function getLoadProgress() {
    return loadProgress;
  }

  function getLoadQuote() {
    return currentQuote;
  }

  return {
    boot: boot,
    updateLoading: updateLoading,
    switchTo: switchTo,
    transitionTo: transitionTo,
    updateTransition: updateTransition,
    isTransitioning: isTransitioning,
    getTransitionAlpha: getTransitionAlpha,
    goBack: goBack,
    getCurrentScene: getCurrentScene,
    getLoadProgress: getLoadProgress,
    getLoadQuote: getLoadQuote
  };
})();
