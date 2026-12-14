/* MenuHome -- Giao dien man hinh chinh Geometry Dash Landscape 320x240 cho KaiOS (ES5)
   Bo cuc chuan 100% Geometry Dash Landscape:
   - Header: Close [X] goc trai, Logo chinh giua GJ_logo_001.png
   - Center: Char Select (trai), PLAY to voi Gold Particles (giua), Level Editor (phai), Daily Chest (ria phai)
   - Bottom: RobTop logo + Socials (trai), Dock 5 nut tron (giua), More Games (phai) */
window.MenuHome = (function () {
  var curRow = 1; /* 0: Top, 1: Hero, 2: Dock */
  var curCol = 1; /* Mac dinh focus vao nut Play */
  var toast = null;
  var toastTicks = 0;
  var ticks = 0;

  /* State cho 6 Popup tren man hinh Home:
     null | 'newgrounds' | 'stats' | 'settings' | 'ach' | 'daily' | 'more' */
  var activePopup = null;
  var popupAnim = 1;
  var popupClosing = false;
  var ngCol = 1;           /* 0: CANCEL, 1: OPEN */
  var statsScroll = 0;     /* cuon bang Stats */
  var achPage = 0;         /* trang Achievements (0..54) */
  var achScroll = 0;       /* cuon trong trang Achievements */
  var settingsRow = 3;     /* 0..2: Buttons, 3: Music/MenuMusic, 4: SFX */
  var settingsCol = 0;
  var howtoPage = 0;
  var supportRow = 0; /* 0: Links/Contact/SFX, 1: Privacy/ToS */
  var supportCol = 0;
  var accRow = 0;      /* AccountLayer: 0: Log in/Save, 1: Help/Load, 2: Register/Log out */
  var accHelpCol = 1;  /* AccountHelp: 0: Cancel, 1: Yes */
  var accLoginRow = 0; /* 0: User, 1: Pass, 2: Forgot User, 3: Forgot Pass, 4: Cancel/Login */
  var accLoginCol = 1;
  var accRegRow = 0;   /* 0: User, 1: Pass, 2: Confirm, 3: Email, 4: Verify, 5: Cancel/Submit */
  var accRegCol = 1;
  var accUser = '';
  var accPass = '';
  var accPass2 = '';
  var accEmail = '';
  var accEmail2 = '';
  var accMsg = '';
  var accBusy = false;
  var accLoggedUser = (function () {
    try {
      if (window.Storage && Storage.getSettings) {
        var s = Storage.getSettings();
        if (s && s.accountUser) return String(s.accountUser);
      }
    } catch (e) {}
    return '';
  })();
  var accLoggedId = (function () {
    try {
      if (window.Storage && Storage.getSettings) {
        var s = Storage.getSettings();
        if (s && s.accountId) return parseInt(s.accountId, 10) || 0;
      }
    } catch (e) {}
    return 0;
  })();
  var accLoggedGjp2 = (function () {
    try {
      if (window.Storage && Storage.getSettings) {
        var s = Storage.getSettings();
        if (s && s.accountGjp2) return String(s.accountGjp2);
      }
    } catch (e) {}
    return '';
  })();
  var accViewedProfile = (function () {
    try {
      if (window.Storage && Storage.getSettings) {
        var s = Storage.getSettings();
        if (s && s.viewedProfile) return true;
      }
    } catch (e) {}
    return false;
  })();
  var accConfirmCol = 1;
  var accMoreRow = 0;
  var profBtnIdx = 1; /* 0:Reload, 1:Messages, 2:Friends, 3:Requests, 4:Settings, 5:Post */
  var profData = null;
  var profComments = [];
  var profListItems = [];
  var profPostText = '';
  var profPostCol = 1;
  var profSetRow = 0; /* 0:Msg, 1:FReq, 2:CommHist, 3:YT/TW, 4:Twitch/IG, 5:TikTok/Discord, 6:Custom/Cancel/Update */
  var profSetCol = 0;
  var profSetInfoIdx = -1; /* 0..6: popup (i) giai thich tung o mang xa hoi (GJAccountSettingsLayer::init) */
  var profSetMsg = '';
  var profSet = { msg: 1, freq: 0, comm: 0, yt: '', tw: '', twitch: '', ig: '', tt: '', dc: '', custom: '' };
  var PROF_SOCIAL_FIELDS = [
    {
      key: 'yt', title: 'YouTube:', ph: 'youtube.com/...', x: 42, y: 110,
      info: "For <cr>YouTube</c>, enter your @handle (your unique YouTube username found in your channel URL or account settings).\n<cl>Display names do not work.</c>\nYou can also use your old channel ID starting with 'UC'."
    },
    {
      key: 'tw', title: 'Twitter:', ph: 'twitter.com/...', x: 166, y: 110,
      info: "For <ca>Twitter</c> (X), input your username handle, seen after '@' on your profile.\n<cl>Note that the display name will not work.</c>"
    },
    {
      key: 'twitch', title: 'Twitch:', ph: 'twitch.tv/...', x: 42, y: 138,
      info: "For <cb>Twitch</c>, input your username, seen at the end of your channel's link (after 'twitch.tv/') or within your profile settings.\n<cl>Note that the display name will not work.</c>"
    },
    {
      key: 'ig', title: 'Instagram:', ph: 'instagram.com/...', x: 166, y: 138,
      info: 'For <cp>Instagram</c>, input your username, seen on posts or within your settings.\n<cl>Note that the display name (at the top of your profile) will not work.</c>'
    },
    {
      key: 'tt', title: 'TikTok:', ph: 'tiktok.com/@...', x: 42, y: 166,
      info: "For <cb>TikTok</c>, input your unique username handle, seen after '@' on your profile or at the end of your channel link (after 'tiktok.com/@').\n<cl>Note that the display name will not work.</c>"
    },
    {
      key: 'dc', title: 'Discord:', ph: 'Discord username...', x: 166, y: 166,
      info: "For <cl>Discord</c>, input your username, seen on your profile info page (button next to your display name). This is also used to tag users with by writing '@' first.\n<cl>Note that the display name will not work.</c>\nYour Discord username is used for account linking and notifications through the Discord bot <co>Rateon</c>."
    },
    {
      key: 'custom', title: 'Custom:', ph: 'custom...', x: 42, y: 194,
      info: 'This field can be used for a custom, one-time <cg>authentication token</c> generated by a third-party service (such as a mod). Once saved here, the service can link and verify your account.\n<cr>Do not share any tokens generated for you with other users.</c>'
    }
  ];

  function _saveAccountSession(user, accId, gjp2) {
    var prevId = accLoggedId;
    var prevUser = accLoggedUser;
    accLoggedUser = user || '';
    accLoggedId = accId || 0;
    accLoggedGjp2 = gjp2 || '';
    if (!accLoggedUser || accLoggedUser !== prevUser || accLoggedId !== prevId) {
      accViewedProfile = false;
    }
    try {
      if (window.Storage && Storage.getSettings && Storage.saveSettings) {
        var s = Storage.getSettings() || {};
        s.accountUser = accLoggedUser;
        s.accountId = accLoggedId;
        s.accountGjp2 = accLoggedGjp2;
        s.viewedProfile = accViewedProfile;
        if (accLoggedUser) {
          s.playerName = accLoggedUser;
          if (window.MenuGarage && MenuGarage.setPlayerName) {
            MenuGarage.setPlayerName(accLoggedUser);
          }
        }
        Storage.saveSettings(s);
      }
    } catch (e) {}
  }
  function _doAccountLogin() {
    if (accBusy) return;
    if (!accUser || !accPass) { accMsg = 'Enter username and password!'; return; }
    if (!window.GDApi || !GDApi.loginAccount) { accMsg = 'API unavailable'; return; }
    accBusy = true;
    accMsg = '';
    GDApi.loginAccount(accUser, accPass, function (err, res) {
      accBusy = false;
      if (err) { accMsg = String(err); return; }
      _saveAccountSession(res.userName || accUser, res.accountId, res.gjp2 || '');
      accMsg = '';
      activePopup = 'account';
      accRow = 0;
    });
  }
  function _fetchProfile() {
    if (!accLoggedId) return;
    accBusy = true;
    profData = profData || { userName: accLoggedUser, stars: 0, moons: 0, secretCoins: 0, userCoins: 0, demons: 0 };
    if (window.GDApi && GDApi.getUserInfo) {
      GDApi.getUserInfo(accLoggedId, function (err, info) {
        if (!err && info) {
          profData = info;
          profSet.msg = info.messagesState || 0;
          profSet.freq = info.friendReqState || 0;
          profSet.comm = info.commentHistState || 0;
          profSet.yt = info.youtube || '';
          profSet.tw = info.twitter || '';
          profSet.twitch = info.twitch || '';
          profSet.ig = info.instagram || '';
          profSet.tt = info.tiktok || '';
          profSet.dc = info.discord || '';
          profSet.custom = info.custom || '';
        }
        if (window.GDApi && GDApi.getAccountComments) {
          GDApi.getAccountComments(accLoggedId, 0, function (e2, list) {
            accBusy = false;
            profComments = list || [];
          });
        } else { accBusy = false; }
      });
    } else {
      accBusy = false;
    }
  }
  function _sanitizeSocial(s) {
    return String(s || '').trim().replace(/[^a-zA-Z0-9\-_'.@ ]/g, '').slice(0, 64);
  }
  function _editProfSocial(idx) {
    var f = PROF_SOCIAL_FIELDS[idx];
    if (!f) return;
    var cur = profSet[f.key] || '';
    var v = _promptField(f.title + ' (' + f.ph + ')', cur);
    profSet[f.key] = _sanitizeSocial(v);
    profSetMsg = '';
  }
  function _saveProfileSettings() {
    if (accBusy) return;
    profSetMsg = '';
    if (accLoggedId && accLoggedGjp2 && window.GDApi && GDApi.updateAccountSettings) {
      accBusy = true;
      GDApi.updateAccountSettings(accLoggedId, accLoggedGjp2, profSet, function (err) {
        accBusy = false;
        if (err) {
          profSetMsg = String(err);
          return;
        }
        profSetMsg = '';
        activePopup = 'profile';
        _fetchProfile();
      });
    } else {
      activePopup = 'profile';
    }
  }

  function _openProfile() {
    if (!accLoggedUser) return;
    if (!accViewedProfile) {
      accViewedProfile = true;
      try {
        if (window.Storage && Storage.getSettings && Storage.saveSettings) {
          var s = Storage.getSettings() || {};
          s.viewedProfile = true;
          Storage.saveSettings(s);
        }
      } catch (e) {}
    }
    profBtnIdx = 1;
    _openPopup('profile');
    _fetchProfile();
  }
  function _openProfileSub(kind) {
    profListItems = [];
    accBusy = true;
    activePopup = kind;
    if (!window.GDApi) { accBusy = false; return; }
    if (kind === 'profile_messages' && GDApi.getMessages) {
      GDApi.getMessages(accLoggedId, accLoggedGjp2, function (e, list) { accBusy = false; profListItems = list || []; });
    } else if (kind === 'profile_friends' && GDApi.getFriends) {
      GDApi.getFriends(accLoggedId, accLoggedGjp2, function (e, list) { accBusy = false; profListItems = list || []; });
    } else if (kind === 'profile_requests' && GDApi.getFriendRequests) {
      GDApi.getFriendRequests(accLoggedId, accLoggedGjp2, function (e, list) { accBusy = false; profListItems = list || []; });
    } else {
      accBusy = false;
    }
  }
  function _runCloudAction(isLoad) {
    if (accBusy) return;
    accBusy = true;
    accMsg = '';
    activePopup = 'account';
    setTimeout(function () {
      if (isLoad && accLoggedId && window.GDApi && GDApi.getUserInfo) {
        GDApi.getUserInfo(accLoggedId, function (err, info) {
          accBusy = false;
          if (!err && info) profData = info;
          accMsg = 'Sync complete!';
        });
      } else {
        accBusy = false;
        accMsg = isLoad ? 'Data loaded!' : 'Backup complete!';
      }
    }, 650);
  }
  function _doAccountRegister() {
    if (accBusy) return;
    if (!accUser || accUser.length < 3) { accMsg = 'Username too short (3+ chars)'; return; }
    if (!accPass || accPass.length < 6) { accMsg = 'Password too short (6+ chars)'; return; }
    if (accPass !== accPass2) { accMsg = 'Passwords do not match!'; return; }
    if (!accEmail || accEmail.indexOf('@') === -1) { accMsg = 'Invalid email address!'; return; }
    if (accEmail !== accEmail2) { accMsg = 'Emails do not match!'; return; }
    if (!window.GDApi || !GDApi.registerAccount) { accMsg = 'API unavailable'; return; }
    accBusy = true;
    accMsg = 'Registering...';
    GDApi.registerAccount(accUser, accPass, accEmail, function (err) {
      accBusy = false;
      if (err) { accMsg = String(err); return; }
      accMsg = 'Success! Check your email to activate.';
      activePopup = 'account';
      accRow = 0;
    });
  }
  function _promptField(label, curVal) {
    try {
      var res = window.prompt(label, curVal || '');
      if (res !== null) return String(res).trim();
    } catch (e) {}
    return curVal;
  }
  function _openExternalUrl(url) {
    if (!url) return;
    try {
      if (typeof MozActivity !== 'undefined') {
        new MozActivity({ name: 'view', data: { type: 'url', url: url } });
      } else {
        window.open(url, '_blank');
      }
    } catch (e1) {
      try { window.open(url, '_blank'); } catch (e2) {}
    }
  }
  var songsScroll = 0;
  var songSelIdx = 0;
  var songDetailIdx = 0;
  var TEX_QUALITIES = ['low', 'medium', 'high', 'auto'];
  var TEX_LABELS = ['Low', 'Medium', 'High', 'Auto'];
  var ORIENT_MODES = ['landscape-primary', 'landscape-secondary', 'portrait-primary', 'portrait-secondary'];
  var ORIENT_LABELS = ['Landscape 1', 'Landscape 2', 'Portrait 1', 'Portrait 2'];
  var savedGfxQualIdx = (function () {
    if (window.Storage && Storage.getSettings) {
      var s = Storage.getSettings();
      if (s && s.textureQuality) {
        var idx = TEX_QUALITIES.indexOf(String(s.textureQuality).toLowerCase());
        if (idx !== -1) return idx;
      }
    }
    return 0; /* Mac dinh: Low */
  })();
  var savedGfxOrientIdx = (function () {
    if (window.Storage && Storage.getSettings) {
      var s = Storage.getSettings();
      if (s && s.orientation) {
        var idx = ORIENT_MODES.indexOf(String(s.orientation));
        if (idx !== -1) return idx;
      }
    }
    return 0; /* Mac dinh: Landscape 1 (landscape-primary) */
  })();
  var savedGfxFullscreen = (function () {
    if (window.Storage && Storage.getSettings) {
      var s = Storage.getSettings();
      if (s && typeof s.fullscreen === 'boolean') return s.fullscreen;
    }
    return true;
  })();
  var gfxQualIdx = savedGfxQualIdx;
  var gfxOrientIdx = savedGfxOrientIdx;
  var gfxFullscreen = savedGfxFullscreen;
  var gfxRow = 0; /* 0: Texture Quality, 1: Orientation (4 lat), 2: Fullscreen checkbox, 3: Back / Apply */
  var gfxCol = 1; /* 0: Back, 1: Apply */

  function _applyOrientation(idx) {
    var mode = ORIENT_MODES[idx] || 'landscape-primary';
    if (window.Input && Input.setOrientation) {
      Input.setOrientation(mode);
    }
    try {
      if (typeof screen !== 'undefined' && screen) {
        if (screen.orientation && screen.orientation.lock) {
          var r = screen.orientation.lock(mode);
          if (r && r.catch) r.catch(function () {});
        } else if (screen.mozLockOrientation) {
          screen.mozLockOrientation(mode);
        }
      }
    } catch (e) {}
    setTimeout(function () {
      if (window.Renderer && Renderer.fitScreen) Renderer.fitScreen();
    }, 250);
  }

  function _applyFullscreen(wantFS) {
    if (!wantFS) _pendingAutoFS = false;
    try {
      var body = document.body || document.documentElement;
      if (wantFS) {
        if (body && body.classList) body.classList.add('fullscreen');
        if (body) {
          if (body.mozRequestFullScreen) body.mozRequestFullScreen();
          else if (body.requestFullscreen) {
            var p = body.requestFullscreen();
            if (p && p.catch) p.catch(function () {});
          } else if (body.webkitRequestFullscreen) body.webkitRequestFullscreen();
        }
      } else {
        if (body && body.classList) body.classList.remove('fullscreen');
        if (document.mozCancelFullScreen) {
          try { document.mozCancelFullScreen(); } catch (eM) {}
        } else if (document.exitFullscreen) {
          try {
            var p2 = document.exitFullscreen();
            if (p2 && p2.catch) p2.catch(function () {});
          } catch (eE) {}
        } else if (document.webkitExitFullscreen) {
          try { document.webkitExitFullscreen(); } catch (eW) {}
        }
      }
    } catch (e) {}
    if (window.Renderer && Renderer.fitScreen) Renderer.fitScreen();
    setTimeout(function () {
      if (window.Renderer && Renderer.fitScreen) Renderer.fitScreen();
    }, 120);
    setTimeout(function () {
      if (window.Renderer && Renderer.fitScreen) Renderer.fitScreen();
    }, 300);
  }

  function _applyAndSaveGfxQuality() {
    savedGfxQualIdx = gfxQualIdx;
    savedGfxOrientIdx = gfxOrientIdx;
    savedGfxFullscreen = !!gfxFullscreen;
    var q = TEX_QUALITIES[savedGfxQualIdx] || 'low';
    var o = ORIENT_MODES[savedGfxOrientIdx] || 'landscape-primary';
    if (window.Storage && Storage.getSettings && Storage.saveSettings) {
      try {
        var s = Storage.getSettings() || {};
        s.textureQuality = q;
        s.orientation = o;
        s.fullscreen = savedGfxFullscreen;
        Storage.saveSettings(s);
      } catch (e) {}
    }
    if (window.Renderer && Renderer.setTextureQuality) {
      Renderer.setTextureQuality(q);
    }
    _applyOrientation(savedGfxOrientIdx);
    _applyFullscreen(savedGfxFullscreen);
  }

  /* Ap dung ngay cai dat Graphics da luu (Texture Quality, Orientation, Fullscreen) khi khoi dong lai game */
  var _pendingAutoFS = !!savedGfxFullscreen;
  (function _restoreSavedGraphicsOnBoot() {
    var q = TEX_QUALITIES[savedGfxQualIdx] || 'low';
    if (window.Renderer && Renderer.setTextureQuality) {
      Renderer.setTextureQuality(q);
    }
    _applyOrientation(savedGfxOrientIdx);
    if (savedGfxFullscreen) {
      _applyFullscreen(true);
    }
    if (typeof window !== 'undefined' && window.addEventListener) {
      /* Dam bao ap dung lai sau khi DOM/Renderer init xong */
      window.addEventListener('DOMContentLoaded', function () {
        if (window.Renderer && Renderer.setTextureQuality) {
          Renderer.setTextureQuality(TEX_QUALITIES[savedGfxQualIdx] || 'low');
        }
        _applyOrientation(savedGfxOrientIdx);
        if (savedGfxFullscreen) _applyFullscreen(true);
      }, false);
      /* Neu trinh duyet chan requestFullscreen luc boot (chua co user gesture), tu dong bat ngay o lan bam dau tien */
      var _tryAutoFS = function () {
        if (!_pendingAutoFS || !savedGfxFullscreen) return;
        var inFS = !!(document.fullscreenElement || document.mozFullScreenElement || document.webkitFullscreenElement || document.mozFullScreen);
        if (inFS) { _pendingAutoFS = false; return; }
        _pendingAutoFS = false;
        _applyFullscreen(true);
      };
      window.addEventListener('keydown', _tryAutoFS, true);
      window.addEventListener('mousedown', _tryAutoFS, true);
      window.addEventListener('touchstart', _tryAutoFS, true);
    }
  })();

  if (typeof document !== 'undefined' && document.addEventListener) {
    var _syncFSState = function () {
      var inFS = !!(document.fullscreenElement || document.mozFullScreenElement || document.webkitFullscreenElement || document.mozFullScreen);
      if (inFS) _pendingAutoFS = false;
      setTimeout(function () { try { window.dispatchEvent(new Event('resize')); } catch (e) {} }, 150);
    };
    document.addEventListener('fullscreenchange', _syncFSState, false);
    document.addEventListener('mozfullscreenchange', _syncFSState, false);
    document.addEventListener('webkitfullscreenchange', _syncFSState, false);
    /* Dong bo goi Fullscreen/Orientation truc tiep trong user-gesture keydown (tranh bi trinh duyet/KaiOS chan trong rAF) */
    window.addEventListener('keydown', function (ev) {
      if (activePopup !== 'graphics') return;
      var kc = ev.keyCode || ev.which || 0;
      if (kc === 13 || kc === 32 || kc === 53 || kc === 101) {
        if (gfxRow === 2) {
          _applyFullscreen(!gfxFullscreen);
        } else if (!(gfxRow === 3 && gfxCol === 0)) {
          _applyOrientation(gfxOrientIdx);
          _applyFullscreen(!!gfxFullscreen);
        }
      }
    }, true);
  }
  var menuMusicOn = (window.Storage && Storage.getSettings && Storage.getSettings().menuMusic === false) ? false : true;
  /* MoreOptionsLayer (3 trang x 8 tuy chon = 24 tuy chon tu code C++ MoreOptionsLayer::init) */
  var MORE_OPTIONS_PAGES = [
    {
      title: 'Options - Gameplay',
      items: [
        { key: 'autoRetry',        label: 'Auto-Retry',        def: true,  info: 'Restarts level upon death automatically.' },
        { key: 'fasterReset',      label: 'Faster Reset',      def: false, info: 'Restarts in 0.4s instead of 0.7s upon death.' },
        { key: 'showProgressBar',  label: 'Progress Bar',      def: false, info: 'Shows top progress bar while playing levels.' },
        { key: 'showPercentage',   label: 'Show Percentage',   def: false, info: 'Displays completion percentage while playing.' },
        { key: 'pctDecimals',      label: 'Pct. Decimals',     def: false, info: 'Shows decimals in level progress percentage.' },
        { key: 'hideAttempts',     label: 'Hide Attempts',     def: false, info: 'Hides the attempt counter in Normal mode.' },
        { key: 'disableShake',     label: 'Disable Shake',     def: false, info: 'Disables camera shake trigger effects.' },
        { key: 'showTime',         label: 'Show Time',         def: false, info: 'Shows elapsed run timer during gameplay.' }
      ]
    },
    {
      title: 'Options - Practice',
      items: [
        { key: 'autoCheckpoints',   label: 'Auto-Checkpoints',  def: true,  info: 'Places checkpoints automatically in Practice mode.' },
        { key: 'quickCheckpoints',  label: 'Quick Checkpoints', def: false, info: 'Places checkpoints twice as often in Practice mode.' },
        { key: 'disableCheckpoints',label: 'No Checkpoints',    def: false, info: 'Disables placing checkpoints in Practice mode.' },
        { key: 'practiceMusicSync', label: 'Practice Music',    def: false, info: 'Plays normal level music instead of Practice song.' },
        { key: 'showHitboxes',      label: 'Show Hitboxes',     def: false, info: 'Shows player & obstacle hitboxes in Practice mode.' },
        { key: 'hitboxOnDeath',     label: 'Hitbox On Death',   def: false, info: 'Shows hitboxes upon death in Normal & Practice.' },
        { key: 'hidePracAttempts',  label: 'Hide Prac. Att.',   def: false, info: 'Hides the attempt counter in Practice mode.' },
        { key: 'switchWaveColor',   label: 'Wave Trail Color',  def: false, info: 'Switches Wave trail to secondary color.' }
      ]
    },
    {
      title: 'Options - Performance',
      items: [
        { key: 'lowDetail',          label: 'Low Detail Mode',  def: false, info: 'Enables low detail mode on levels automatically.' },
        { key: 'extraLDM',           label: 'Extra LDM',        def: false, info: 'Removes glow and enter effects in Low Detail.' },
        { key: 'fastMenu',           label: 'Fast Menu',        def: false, info: 'Makes transitions between menu pages 2x faster.' },
        { key: 'showInfoLabel',      label: 'Show Info Label',  def: false, info: 'Shows attempt & X position debug info in level.' },
        { key: 'audioVisualizer',    label: 'Audio Visualizer', def: false, info: 'Shows live audio equalizer bars while playing.' },
        { key: 'disableHighObjAlert',label: 'No High Obj Warn', def: false, info: 'Disables high object count alert on online levels.' },
        { key: 'disableSongAlert',   label: 'No Song Alert',    def: false, info: 'Disables missing song alert on online levels.' },
        { key: 'doNot',              label: 'Do Not...',        def: false, info: 'Does not do anything... Well, nothing useful.' }
      ]
    }
  ];
  var moreOptPage = 0;
  var moreOptRow = 0; /* 0..3 */
  var moreOptCol = 0; /* 0..1 */

  function _getMoreOptVal(item) {
    if (!item) return false;
    var s = (window.Storage && Storage.getSettings) ? (Storage.getSettings() || {}) : {};
    if (s[item.key] !== undefined) return !!s[item.key];
    return !!item.def;
  }

  function _toggleMoreOpt(item) {
    if (!item) return;
    var nextVal = !_getMoreOptVal(item);
    if (window.Storage && Storage.getSettings && Storage.saveSettings) {
      var s = Storage.getSettings() || {};
      s[item.key] = nextVal;
      Storage.saveSettings(s);
    }
    if (window.MenuPause && MenuPause.reloadOptions) MenuPause.reloadOptions();
    if ((item.key === 'lowDetail' || item.key === 'extraLDM') && window.Renderer && (Renderer.setTextureQuality || Renderer.setQuality)) {
      var setQ = Renderer.setTextureQuality || Renderer.setQuality;
      setQ(TEX_QUALITIES[savedGfxQualIdx] || 'low');
    }
    if (item.key === 'doNot' && nextVal && window.AchievementNotifier && AchievementNotifier.notify) {
      AchievementNotifier.notify({
        id: 'secret_do_not',
        title: 'Do Not...',
        desc: 'You pressed it anyway!',
        kind: 'icon',
        variant: 1,
        style: 'blue'
      });
    }
  }
  function _saveMenuMusic() {
    if (window.Storage && Storage.getSettings && Storage.saveSettings) {
      try {
        var s = Storage.getSettings() || {};
        s.menuMusic = menuMusicOn;
        Storage.saveSettings(s);
      } catch (e) {}
    }
  }
  var dailyCol = 0;        /* 0: Chest 1 (nho - 5h), 1: Chest 2 (to - 24h) */
  var chest1Open = false;
  var chest2Open = false;
  var chest1Next = 0;
  var chest2Next = 0;
  var chest1RemStr = '';
  var chest2RemStr = '';
  var rewardBox = null;    /* { chestType: 1|2, ticks: 0, opened: false, items: [...] } (RewardUnlockLayer) */

  /* GJFollowRewardPage: 6 ruong Follow RobTop Games -> mo URL & mo khoa nhan vat moi vao Garage */
  var FOLLOW_ITEMS = [
    { key: 'youtube',  label: 'YouTube',  icon: 'gj_ytIcon_001.png',      url: 'https://www.youtube.com/user/RobTopGames',              kind: 'cube', variant: 14, rewardName: 'YouTube Cube' },
    { key: 'twitter',  label: 'Twitter',  icon: 'gj_twIcon_001.png',      url: 'https://twitter.com/robtopgames',                       kind: 'ship', variant: 2,  rewardName: 'Twitter Ship' },
    { key: 'facebook', label: 'Facebook', icon: 'gj_fbIcon_001.png',      url: 'https://www.facebook.com/geometrydash',                 kind: 'cube', variant: 15, rewardName: 'Facebook Cube' },
    { key: 'twitch',   label: 'Twitch',   icon: 'gj_twitchIcon_001.png',  url: 'https://www.twitch.tv/directory/category/geometry-dash', kind: 'ball', variant: 2,  rewardName: 'Twitch Ball' },
    { key: 'discord',  label: 'Discord',  icon: 'gj_discordIcon_001.png', url: 'https://discord.com/invite/geometrydash',               kind: 'ufo',  variant: 2,  rewardName: 'Discord UFO' },
    { key: 'reddit',   label: 'Reddit',   icon: 'gj_rdIcon_001.png',      url: 'https://www.reddit.com/r/geometrydash/',                kind: 'wave', variant: 2,  rewardName: 'Reddit Wave' }
  ];
  var followRow = 0;
  var followCol = 0;
  var followClaimed = {};
  var followMsg = '';
  var followMsgTicks = 0;

  function _loadFollowClaimed() {
    if (window.Storage && Storage.getSettings) {
      try {
        var s = Storage.getSettings();
        if (s && s.followClaimed && typeof s.followClaimed === 'object') {
          for (var fk in s.followClaimed) {
            if (s.followClaimed.hasOwnProperty(fk) && s.followClaimed[fk]) followClaimed[fk] = true;
          }
        }
      } catch (e) {}
    }
  }
  _loadFollowClaimed();

  function _openFollowPage() {
    _loadFollowClaimed();
    if (window.Assets && Assets.ensureShopSheets) Assets.ensureShopSheets();
    if (window.Assets && Assets.ensureGarageSheets) Assets.ensureGarageSheets();
    followRow = 0;
    followCol = 0;
    followMsg = '';
    followMsgTicks = 0;
    activePopup = 'follow';
    popupAnim = 0.01;
    popupClosing = false;
  }

  function _claimFollowReward(idx) {
    var it = FOLLOW_ITEMS[idx];
    if (!it) return;
    /* 1. Mo trang MXH moi */
    try { window.open(it.url, '_blank'); } catch (eOp) {}
    /* 2. Mo khoa nhan vat moi vao Garage + luu Storage */
    var wasNew = !followClaimed[it.key];
    followClaimed[it.key] = true;
    if (window.Storage && Storage.getSettings && Storage.saveSettings) {
      try {
        var s = Storage.getSettings() || {};
        s.followClaimed = followClaimed;
        Storage.saveSettings(s);
      } catch (eSv) {}
    }
    if (window.MenuGarage && MenuGarage.unlockByKind) {
      MenuGarage.unlockByKind(it.kind, it.variant, !wasNew);
    }
    if (wasNew && window.AchievementNotifier && AchievementNotifier.notify) {
      AchievementNotifier.notify({
        id: 'follow_' + it.key,
        title: it.rewardName || 'Reward Unlocked!',
        desc: 'Unlocked new ' + AchievementNotifier.kindLabel(it.kind) + '!',
        kind: it.kind,
        variant: it.variant,
        style: 'brown'
      });
    } else if (window.AudioManager && AudioManager.playSFX) {
      AudioManager.playSFX('click');
    }
    followMsg = wasNew ? ('Unlocked ' + it.rewardName + ' in Garage!') : (it.rewardName + ' already unlocked!');
    followMsgTicks = 120;
  }
  var _SHARD_LIST = [
    { key: 'fireShard',   icon: 'fireShardBig_001.png',   small: 'fireShardSmall_001.png',   label: 'Fire Shard',   col: '#ff5522' },
    { key: 'iceShard',    icon: 'iceShardBig_001.png',    small: 'iceShardSmall_001.png',    label: 'Ice Shard',    col: '#38e8ff' },
    { key: 'poisonShard', icon: 'poisonShardBig_001.png', small: 'poisonShardSmall_001.png', label: 'Poison Shard', col: '#55ff38' },
    { key: 'shadowShard', icon: 'shadowShardBig_001.png', small: 'shadowShardSmall_001.png', label: 'Shadow Shard', col: '#b855ff' },
    { key: 'lavaShard',   icon: 'lavaShardBig_001.png',   small: 'lavaShardSmall_001.png',   label: 'Lava Shard',   col: '#ff2244' }
  ];

  function _loadChestTimers() {
    if (window.Storage && Storage.getProgress) {
      try {
        var p = Storage.getProgress();
        if (p) {
          chest1Next = p.chest1Next || 0;
          chest2Next = p.chest2Next || 0;
        }
      } catch (e) {}
    }
    _refreshChestStatus();
  }

  function _fmtCountdown(ms) {
    var totalSec = Math.max(0, Math.ceil(ms / 1000));
    var h = Math.floor(totalSec / 3600);
    var m = Math.floor((totalSec % 3600) / 60);
    var s = totalSec % 60;
    if (h > 0) return h + 'h ' + m + 'min';
    if (m > 0) return m + 'min ' + s + 's';
    return s + 's';
  }

  function _refreshChestStatus() {
    var now = Date.now ? Date.now() : 0;
    if (chest1Next > now) {
      chest1Open = true;
      chest1RemStr = _fmtCountdown(chest1Next - now);
    } else {
      chest1Open = false;
      chest1RemStr = '';
    }
    if (chest2Next > now) {
      chest2Open = true;
      chest2RemStr = _fmtCountdown(chest2Next - now);
    } else {
      chest2Open = false;
      chest2RemStr = '';
    }
  }

  function _tryOpenChest(col) {
    if (rewardBox) return;
    _refreshChestStatus();
    if (col === 0 && chest1Open) {
      click();
      return;
    }
    if (col === 1 && chest2Open) {
      click();
      return;
    }
    var now = Date.now ? Date.now() : 0;
    var items = [];
    var orbsAdd = 0;
    var diasAdd = 0;
    var keysAdd = 0;
    var chosenShard = null;
    if (col === 0) {
      /* Ruong nho (5h = 5 * 3600 * 1000 ms): 20..65 Orbs, 1..4 Diamonds, 70% co them 1 Shard hoac Key */
      orbsAdd = (4 + Math.floor(Math.random() * 10)) * 5;
      diasAdd = 1 + Math.floor(Math.random() * 4);
      items.push({ type: 'orbs', icon: 'currencyOrbIcon_001.png', count: orbsAdd, col: '#38e8ff' });
      items.push({ type: 'diamonds', icon: 'GJ_bigDiamond_001.png', count: diasAdd, col: '#55ffff' });
      if (Math.random() < 0.75) {
        if (Math.random() < 0.65) {
          chosenShard = _SHARD_LIST[Math.floor(Math.random() * _SHARD_LIST.length)];
          items.push({ type: 'shard', icon: chosenShard.icon, small: chosenShard.small, count: 1, col: chosenShard.col });
        } else {
          keysAdd = 1;
          items.push({ type: 'key', icon: 'GJ_bigKey_001.png', count: 1, col: '#38e8ff' });
        }
      }
      chest1Next = now + 5 * 3600 * 1000;
    } else {
      /* Ruong to (24h = 24 * 3600 * 1000 ms): 120..260 Orbs, 6..15 Diamonds, 1 Shard + 1 Demon Key */
      orbsAdd = (12 + Math.floor(Math.random() * 15)) * 10;
      diasAdd = 6 + Math.floor(Math.random() * 10);
      chosenShard = _SHARD_LIST[Math.floor(Math.random() * _SHARD_LIST.length)];
      items.push({ type: 'orbs', icon: 'currencyOrbIcon_001.png', count: orbsAdd, col: '#38e8ff' });
      items.push({ type: 'diamonds', icon: 'GJ_bigDiamond_001.png', count: diasAdd, col: '#55ffff' });
      items.push({ type: 'shard', icon: chosenShard.icon, small: chosenShard.small, count: 1, col: chosenShard.col });
      if (Math.random() < 0.5) {
        keysAdd = 1;
        items.push({ type: 'key', icon: 'GJ_bigKey_001.png', count: 1, col: '#38e8ff' });
      }
      chest2Next = now + 24 * 3600 * 1000;
    }
    _refreshChestStatus();

    /* Luu vao Storage */
    var orbsBefore = 0, diasBefore = 0, keysBefore = 0, shardBefore = 0;
    if (window.Storage && Storage.getProgress && Storage.saveProgress) {
      try {
        var prog = Storage.getProgress();
        if (prog) {
          orbsBefore = prog.orbs || 0;
          diasBefore = prog.diamonds || 0;
          keysBefore = prog.keys || 0;
          if (chosenShard) shardBefore = prog[chosenShard.key] || 0;
          prog.orbs = orbsBefore + orbsAdd;
          prog.diamonds = diasBefore + diasAdd;
          prog.keys = keysBefore + keysAdd;
          if (chosenShard) prog[chosenShard.key] = shardBefore + 1;
          prog.chest1Next = chest1Next;
          prog.chest2Next = chest2Next;
          Storage.saveProgress(prog);
        }
      } catch (eS) {}
    }
    if (window.LevelManager && LevelManager.reloadProgress) {
      LevelManager.reloadProgress();
    }

    /* Tao danh sach hat bay (Orbs, Diamonds, Shard/Key) nay ra, roi xuong roi bi keo cong len goc tren phai ngay khi mo hop */
    var flyList = [];
    var nOrbFly = isFinite(orbsAdd) ? Math.min(28, Math.max(14, Math.round(orbsAdd / 5))) : 18;
    var fi;
    for (fi = 0; fi < nOrbFly; fi++) {
      var sideO = (fi % 2 === 0) ? -1 : 1;
      var spreadO = 26 + Math.random() * 112;
      flyList.push({
        kind: 'orb',
        icon: 'currencyOrb_001.png',
        sz: 8 + (fi % 3) * 2.5,
        vx: sideO * spreadO,
        vy0: -(38 + Math.random() * 62),
        grav: 165 + Math.random() * 75,
        tx: 308,
        ty: 11,
        delay: (fi % 6) * 2,
        dur: 46 + (fi % 5) * 4
      });
    }
    var nDiaFly = Math.min(10, Math.max(4, diasAdd));
    for (fi = 0; fi < nDiaFly; fi++) {
      var sideD = (fi % 2 === 0) ? -1 : 1;
      var spreadD = 34 + Math.random() * 104;
      flyList.push({
        kind: 'diamond',
        icon: 'GJ_bigDiamond_001.png',
        sz: 15 + (fi % 2) * 3,
        rot: (Math.random() - 0.5) * 0.65,
        vx: sideD * spreadD,
        vy0: -(45 + Math.random() * 55),
        grav: 175 + Math.random() * 65,
        tx: 308,
        ty: 30,
        delay: 2 + fi * 2,
        dur: 50 + (fi % 4) * 4
      });
    }
    if (chosenShard) {
      flyList.push({
        kind: 'shard',
        icon: chosenShard.icon,
        sz: 17,
        rot: -0.2,
        vx: 72,
        vy0: -68,
        grav: 185,
        tx: 308,
        ty: 50,
        delay: 4,
        dur: 54
      });
    } else if (keysAdd > 0) {
      flyList.push({
        kind: 'key',
        icon: 'GJ_bigKey_001.png',
        sz: 18,
        rot: 0,
        vx: 72,
        vy0: -68,
        grav: 185,
        tx: 308,
        ty: 50,
        delay: 4,
        dur: 54
      });
    }

    rewardBox = {
      chestType: col === 0 ? 1 : 2,
      ticks: 0,
      opened: false,
      items: items,
      flyList: flyList,
      orbsBefore: orbsBefore,
      orbsAfter: orbsBefore + orbsAdd,
      diasBefore: diasBefore,
      diasAfter: diasBefore + diasAdd,
      extraBefore: chosenShard ? shardBefore : keysBefore,
      extraAfter: chosenShard ? (shardBefore + 1) : (keysBefore + keysAdd),
      extraSmallIcon: chosenShard ? chosenShard.small : (keysAdd > 0 ? 'GJ_bigKey_001.png' : null)
    };
    if (window.AudioManager && AudioManager.playSFX) {
      AudioManager.playSFX('play');
    }
  }

  function _closeRewardBox() {
    if (!rewardBox || rewardBox.ticks < 94 || rewardBox.closing) return;
    rewardBox.closing = true;
    rewardBox.closeTicks = 0;
    click();
  }

  /* ================================================================ */
  /*  MenuGameLayer Simulation (sao chep MenuGameLayer trong C code)   */
  /* ================================================================ */
  var GND_Y = 188;
  var scrollX = 0;

  /* 8 mau nen MenuGameLayer::getBGColor(int) */
  var BG_PALETTE = [
    [229, 165, 40],  /* 0: Gold / Orange */
    [72, 212, 36],   /* 1: Lime Green */
    [16, 196, 148],  /* 2: Emerald Teal */
    [20, 152, 232],  /* 3: Cyan Blue */
    [48, 84, 228],   /* 4: Royal Blue */
    [128, 48, 224],  /* 5: Violet Purple */
    [216, 42, 168],  /* 6: Magenta Pink */
    [224, 52, 48]    /* 7: Crimson Red */
  ];
  var ICON_COLORS = [
    '#7dff00', '#00ffff', '#ff3b30', '#ffbe18', '#ff2d95',
    '#a855f7', '#00ff88', '#ff7700', '#38bdf8', '#ffffff'
  ];
  var SPEED_MODS = [2.0, 2.5, 3.0, 3.6, 4.2];

  var colorIdx = 0;
  var colorTimer = 0;
  var fromRGB = [229, 165, 40];
  var toRGB   = [229, 165, 40];
  var curRGB  = [229, 165, 40];
  var _bgTopCol = 'rgb(229,165,40)';
  var _bgGndCol = 'rgb(57,41,10)';
  var _bgGndDimCol = 'rgba(50,36,9,0.58)';
  var _bgColKey = -1;

  var bgPlayer = {
    x: -30,
    y: 152,
    vy: 0,
    size: 20,
    scale: 1.0,
    speed: 2.8,
    mode: 0, /* 0:Cube, 1:Ship, 2:Ball, 3:UFO, 4:Wave, 5:Robot, 6:Spider */
    iconVariant: 0,
    col1: '#7dff00',
    col2: '#00ffff',
    angle: 0,
    onGround: true,
    holding: false,
    jumpTimer: 0,
    waveTrail: [],
    particles: []
  };

  var _ptPool = [];
  var _wtPool = [];
  for (var _pi0 = 0; _pi0 < 16; _pi0++) _ptPool.push({ x: 0, y: 0, vx: 0, vy: 0, sz: 2, a: 0 });
  for (var _wi0 = 0; _wi0 < 26; _wi0++) _wtPool.push({ x: 0, y: 0 });
  function _allocPt(x, y, vx, vy, sz, a) {
    var o = _ptPool.length ? _ptPool.pop() : { x: 0, y: 0, vx: 0, vy: 0, sz: 2, a: 0 };
    o.x = x; o.y = y; o.vx = vx; o.vy = vy; o.sz = sz; o.a = a;
    return o;
  }
  function _allocWt(x, y) {
    var o = _wtPool.length ? _wtPool.pop() : { x: 0, y: 0 };
    o.x = x; o.y = y;
    return o;
  }
  var bgBoom = null; /* { x, y, col, age } khi click no tung */

  /* Moi 3 giay (180 frames @60fps) moi xuat hien 1 nhan vat moi */
  var SPAWN_DELAY = 180;
  var spawnWait = 0;

  function _scheduleNextBgPlayer() {
    bgPlayer.hidden = true;
    while (bgPlayer.particles.length) _ptPool.push(bgPlayer.particles.pop());
    while (bgPlayer.waveTrail.length) _wtPool.push(bgPlayer.waveTrail.pop());
    spawnWait = SPAWN_DELAY;
  }

  function _randInt(n) {
    return Math.floor(Math.random() * n);
  }

  /* Cac icon GD 2.2 rieng cho HomeScreen (khong trung voi 26 icon Garage/Achievements/Shop) */
  var MENU_BG_ICONS = {
    0: ['35', '48', '65', '82', '98', '120', '142', '180', '210', '250'],
    1: ['12', '25', '40', '55'],
    2: ['12', '25', '40'],
    3: ['15', '30', '45'],
    4: ['12', '25', '40'],
    5: ['10', '20', '30'],
    6: ['08', '15'],
    7: ['01', '05', '12']
  };

  /* MenuGameLayer::resetPlayer() - dung ty le mode tu code C++ (libcocos2dcpp.so) */
  function resetBgPlayer() {
    var modeRoll = Math.random();
    var m = 0;
    if (modeRoll < 0.12) m = 1;      /* Ship 12% */
    else if (modeRoll < 0.24) m = 2; /* Ball 12% */
    else if (modeRoll < 0.36) m = 3; /* UFO 12% */
    else if (modeRoll < 0.48) m = 4; /* Wave 12% */
    else if (modeRoll < 0.60) m = 5; /* Robot 12% */
    else if (modeRoll < 0.70) m = 6; /* Spider 10% */
    else if (modeRoll < 0.80) m = 7; /* Swing 10% */
    else m = 0;                      /* Cube 20% */

    var sc = (Math.random() < 0.10) ? 0.68 : 1.0; /* C++ DAT_007c97c8 = 0.10 */
    var sz = Math.round(20 * sc);
    var c1 = ICON_COLORS[_randInt(ICON_COLORS.length)];
    var c2 = ICON_COLORS[_randInt(ICON_COLORS.length)];
    if (c2 === c1) {
      c2 = ICON_COLORS[(_randInt(ICON_COLORS.length) + 1) % ICON_COLORS.length];
    }

    var pool = MENU_BG_ICONS[m] || MENU_BG_ICONS[0];
    var cubePool = MENU_BG_ICONS[0];
    bgPlayer.mode = m;
    bgPlayer.hidden = false;
    bgPlayer.scale = sc;
    bgPlayer.size = sz;
    bgPlayer.speed = SPEED_MODS[_randInt(SPEED_MODS.length)];
    bgPlayer.iconId = pool[_randInt(pool.length)];
    bgPlayer.pilotId = cubePool[_randInt(cubePool.length)];
    bgPlayer.hasGlow = (Math.random() < 0.20); /* C++ DAT_007c97b4 = 0.80 -> 20% glow */
    bgPlayer.col1 = c1;
    bgPlayer.col2 = c2;
    bgPlayer.x = -26 - Math.random() * 65;
    bgPlayer.angle = 0;
    bgPlayer.vy = 0;
    bgPlayer.holding = false;
    bgPlayer.jumpTimer = 0;
    while (bgPlayer.waveTrail.length) _wtPool.push(bgPlayer.waveTrail.pop());
    while (bgPlayer.particles.length) _ptPool.push(bgPlayer.particles.pop());

    if (m === 1 || m === 3 || m === 4 || m === 7) {
      bgPlayer.y = 44 + Math.random() * 120;
      bgPlayer.onGround = false;
      if (m === 4) {
        bgPlayer.waveTrail.push(_allocWt(bgPlayer.x + sz / 2, bgPlayer.y + sz / 2));
      }
    } else {
      bgPlayer.y = GND_Y - sz;
      bgPlayer.onGround = true;
    }
  }

  /* MenuGameLayer::tryJump(float) - goi moi 0.25s (15 frames) */
  function _tryBgJump() {
    var m = bgPlayer.mode;
    var sz = bgPlayer.size;
    if (m === 0 || m === 2 || m === 5 || m === 6) {
      /* Cube / Ball / Robot / Spider: nhay ngau nhien khi cham dat */
      if (bgPlayer.onGround && Math.random() < 0.52) {
        bgPlayer.vy = (m === 5) ? -(6.6 + Math.random() * 1.4) : -(5.9 + Math.random() * 1.2);
        bgPlayer.onGround = false;
      }
    } else if (m === 1 || m === 7) {
      /* Ship / Swing: bay len xuong giua y=44 va GND_Y - sz - 8 */
      if (bgPlayer.y > GND_Y - sz - 24) {
        bgPlayer.holding = true;
      } else if (bgPlayer.y < 46) {
        bgPlayer.holding = false;
      } else {
        bgPlayer.holding = (Math.random() < 0.52);
      }
    } else if (m === 3) {
      /* UFO: nhap nhay tren khong */
      if (bgPlayer.y > GND_Y - sz - 22 || (bgPlayer.y > 68 && Math.random() < 0.58)) {
        bgPlayer.vy = -4.4;
      }
    } else if (m === 4) {
      /* Wave: zig-zag cheo 45 do */
      var oldHold = bgPlayer.holding;
      if (bgPlayer.y > GND_Y - sz - 18) {
        bgPlayer.holding = true;
      } else if (bgPlayer.y < 54) {
        bgPlayer.holding = false;
      } else if (Math.random() < 0.62) {
        bgPlayer.holding = !bgPlayer.holding;
      }
      if (bgPlayer.holding !== oldHold) {
        bgPlayer.waveTrail.push(_allocWt(bgPlayer.x + sz / 2, bgPlayer.y + sz / 2));
      }
    }
  }

  /* MenuGameLayer::destroyPlayer() khi click trung nhan vat */
  function destroyBgPlayer() {
    bgBoom = {
      x: bgPlayer.x + bgPlayer.size / 2,
      y: bgPlayer.y + bgPlayer.size / 2,
      col: bgPlayer.col1,
      age: 0
    };
    if (window.AudioManager && AudioManager.playSFX) {
      AudioManager.playSFX('death');
    }
    if (window.AchievementNotifier && AchievementNotifier.onDestroyMenuPlayer) {
      AchievementNotifier.onDestroyMenuPlayer();
    }
    _scheduleNextBgPlayer();
  }

  function _updateMenuGameLayer() {
    /* 1. Scroll & Color transition (moi 5s doi mau, fade trong 4s, cap nhat chuoi mau moi 4 ticks) */
    scrollX += bgPlayer.speed;
    colorTimer++;
    if (colorTimer >= 300) {
      colorTimer = 0;
      fromRGB[0] = curRGB[0];
      fromRGB[1] = curRGB[1];
      fromRGB[2] = curRGB[2];
      colorIdx = (colorIdx + 1) % BG_PALETTE.length;
      toRGB = BG_PALETTE[colorIdx];
    }
    if (colorTimer <= 240 && (colorTimer & 3) === 0) {
      var t = colorTimer / 240;
      var nr = Math.round(fromRGB[0] + (toRGB[0] - fromRGB[0]) * t);
      var ng = Math.round(fromRGB[1] + (toRGB[1] - fromRGB[1]) * t);
      var nb = Math.round(fromRGB[2] + (toRGB[2] - fromRGB[2]) * t);
      curRGB[0] = nr;
      curRGB[1] = ng;
      curRGB[2] = nb;
      var ck = (nr << 16) | (ng << 8) | nb;
      if (ck !== _bgColKey) {
        _bgColKey = ck;
        _bgTopCol = 'rgb(' + nr + ',' + ng + ',' + nb + ')';
        _bgGndCol = 'rgb(' + Math.round(nr * 0.25) + ',' + Math.round(ng * 0.25) + ',' + Math.round(nb * 0.25) + ')';
        _bgGndDimCol = 'rgba(' + Math.round(nr * 0.22) + ',' + Math.round(ng * 0.22) + ',' + Math.round(nb * 0.22) + ',0.58)';
      }
    }

    if (bgBoom) {
      bgBoom.age++;
      if (bgBoom.age > 28) bgBoom = null;
    }

    /* Dang cho 3 giay truoc khi xuat hien nhan vat tiep theo */
    if (bgPlayer.hidden) {
      if (spawnWait > 0) spawnWait--;
      if (spawnWait <= 0) resetBgPlayer();
      return;
    }

    /* 2. AI tryJump moi 15 frames (0.25s) */
    bgPlayer.jumpTimer++;
    if (bgPlayer.jumpTimer >= 15) {
      bgPlayer.jumpTimer = 0;
      _tryBgJump();
    }

    /* 3. Vat ly cua tung Mode */
    var m = bgPlayer.mode;
    var sz = bgPlayer.size;
    bgPlayer.x += bgPlayer.speed;

    if (m === 0 || m === 2 || m === 5 || m === 6) {
      bgPlayer.vy += 0.42;
      bgPlayer.y += bgPlayer.vy;
      if (bgPlayer.y >= GND_Y - sz) {
        bgPlayer.y = GND_Y - sz;
        bgPlayer.vy = 0;
        bgPlayer.onGround = true;
        if (m === 2) {
          bgPlayer.angle = (bgPlayer.angle + bgPlayer.speed * 5.2) % 360;
        } else if (m === 0) {
          bgPlayer.angle = Math.round(bgPlayer.angle / 90) * 90;
        } else {
          bgPlayer.angle = 0;
        }
      } else {
        bgPlayer.onGround = false;
        if (m === 0 || m === 2) {
          bgPlayer.angle = (bgPlayer.angle + 6.5) % 360;
        }
      }
    } else if (m === 1 || m === 7) {
      /* Ship / Swing */
      bgPlayer.vy += bgPlayer.holding ? -0.26 : 0.24;
      if (bgPlayer.vy < -3.2) bgPlayer.vy = -3.2;
      if (bgPlayer.vy > 3.2) bgPlayer.vy = 3.2;
      bgPlayer.y += bgPlayer.vy;
      if (bgPlayer.y > GND_Y - sz) {
        bgPlayer.y = GND_Y - sz;
        bgPlayer.vy = 0;
        bgPlayer.holding = true;
      } else if (bgPlayer.y < 42) {
        bgPlayer.y = 42;
        bgPlayer.vy = 0;
        bgPlayer.holding = false;
      }
      bgPlayer.angle = bgPlayer.vy * 7.5;
    } else if (m === 3) {
      /* UFO */
      bgPlayer.vy += 0.28;
      if (bgPlayer.vy > 3.6) bgPlayer.vy = 3.6;
      bgPlayer.y += bgPlayer.vy;
      if (bgPlayer.y >= GND_Y - sz) {
        bgPlayer.y = GND_Y - sz;
        bgPlayer.vy = -4.2;
      } else if (bgPlayer.y < 42) {
        bgPlayer.y = 42;
        bgPlayer.vy = 0;
      }
      bgPlayer.angle = bgPlayer.vy * 3.5;
    } else if (m === 4) {
      /* Wave */
      var wy = bgPlayer.holding ? -bgPlayer.speed * 0.78 : bgPlayer.speed * 0.78;
      bgPlayer.y += wy;
      if (bgPlayer.y >= GND_Y - sz - 2) {
        bgPlayer.y = GND_Y - sz - 2;
        bgPlayer.holding = true;
        bgPlayer.waveTrail.push(_allocWt(bgPlayer.x + sz / 2, bgPlayer.y + sz / 2));
      } else if (bgPlayer.y <= 46) {
        bgPlayer.y = 46;
        bgPlayer.holding = false;
        bgPlayer.waveTrail.push(_allocWt(bgPlayer.x + sz / 2, bgPlayer.y + sz / 2));
      }
      bgPlayer.angle = bgPlayer.holding ? -38 : 38;
      if (bgPlayer.waveTrail.length > 24) {
        _wtPool.push(bgPlayer.waveTrail.shift());
      }
    }

    /* 4. Hat bui / lua duoi sau nhan vat */
    if (bgPlayer.x > -20 && bgPlayer.x < 330 && m !== 4) {
      if ((bgPlayer.onGround || m === 1 || m === 3) && bgPlayer.particles.length < 16) {
        bgPlayer.particles.push(_allocPt(
          bgPlayer.x + 2,
          (m === 1 || m === 3) ? (bgPlayer.y + sz * 0.6) : (GND_Y - 2 - Math.random() * 3),
          -1.2 - Math.random() * 1.2,
          -0.15 - Math.random() * 0.45,
          2 + Math.random() * 2,
          0.9
        ));
      }
    }
    for (var pi = bgPlayer.particles.length - 1; pi >= 0; pi--) {
      var pt = bgPlayer.particles[pi];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.a -= 0.045;
      if (pt.a <= 0.05) {
        _ptPool.push(pt);
        bgPlayer.particles.splice(pi, 1);
      }
    }

    /* 5. Khi di qua mep phai man hinh -> resetPlayer() */
    if (bgPlayer.x > 356) {
      _scheduleNextBgPlayer();
    }
  }

  resetBgPlayer();

  var ROWS = [
    /* Row 0: Top Bar + Profile */
    [
      { key: 'close', sprite: 'GJ_closeBtn_001.png', label: 'Close', x: 8, y: 7, w: 20, h: 20 },
      { key: 'profile', sprite: 'GJ_profileButton_001.png', label: 'Profile', x: 11, y: 152, w: 28, h: 28 }
    ],
    /* Row 1: Center Hero Items (Landscape) */
    [
      { key: 'garage', sprite: 'GJ_garageBtn_001.png', label: 'Character Select', x: 55, y: 87, w: 50, h: 50 },
      { key: 'play', sprite: 'GJ_playBtn_001.png', label: 'Play', x: 127, y: 79, w: 66, h: 66 },
      { key: 'create', sprite: 'GJ_creatorBtn_001.png', label: 'Level Editor', x: 215, y: 87, w: 50, h: 50 },
      { key: 'daily', sprite: 'GJ_dailyRewardBtn_001.png', label: 'Daily Chest', x: 280, y: 98, w: 30, h: 27 }
    ],
    /* Row 2: Bottom Dock Buttons */
    [
      { key: 'ach', sprite: 'GJ_achBtn_001.png', label: 'Achievements', x: 84, y: 197, w: 34, h: 34 },
      { key: 'settings', sprite: 'GJ_optionsBtn_001.png', label: 'Settings', x: 124, y: 197, w: 34, h: 34 },
      { key: 'stats', sprite: 'GJ_statsBtn_001.png', label: 'Stats', x: 164, y: 197, w: 34, h: 34 },
      { key: 'music', sprite: 'GJ_ngBtn_001.png', label: 'Newgrounds', x: 204, y: 197, w: 34, h: 34 },
      { key: 'more', sprite: 'GJ_moreGamesBtn_001.png', label: 'More Games', x: 260, y: 195, w: 50, h: 38 }
    ],
    /* Row 3: Social Tags (bottom-left) */
    [
      { key: 'fb', sprite: 'gj_fbIcon_001.png', label: 'Facebook', x: 8, y: 198, w: 13, h: 13 },
      { key: 'tw', sprite: 'gj_twIcon_001.png', label: 'Twitter', x: 22.5, y: 198, w: 13, h: 13 },
      { key: 'yt', sprite: 'gj_ytIcon_001.png', label: 'YouTube', x: 37, y: 198, w: 13, h: 13 },
      { key: 'twitch', sprite: 'gj_twitchIcon_001.png', label: 'Twitch', x: 51.5, y: 198, w: 13, h: 13 },
      { key: 'robtop', sprite: 'robtoplogo_small.png', label: 'RobTop', x: 8, y: 216, w: 41, h: 12 },
      { key: 'discord', sprite: 'gj_discordIcon_001.png', label: 'Discord', x: 51.5, y: 215, w: 13, h: 13 }
    ]
  ];

  function reset() {
    curRow = 1;
    curCol = 1;
    activePopup = null;
    popupAnim = 1;
    popupClosing = false;
    toast = null;
    toastTicks = 0;
    ticks = 0;
    _loadChestTimers();
  }

  function _openPopup(name) {
    activePopup = name;
    popupAnim = 0;
    popupClosing = false;
    if (name === 'daily') {
      if (window.Assets && Assets.ensureShopSheets) Assets.ensureShopSheets();
      rewardBox = null;
      _loadChestTimers();
    }
  }

  function _closePopup() {
    if (!activePopup) return;
    if (activePopup === 'newgrounds' || activePopup === 'daily') {
      activePopup = null;
      popupAnim = 1;
      popupClosing = false;
    } else {
      popupClosing = true;
    }
  }

  function click() {
    /* Khong phat am thanh khi di chuyen D-Pad hoac mo cac popup phu */
  }

  function playQuitSound() {
    if (window.AudioManager && AudioManager.playSFX) {
      AudioManager.playSFX('quit');
    }
  }

  function say(t) {
    toast = t;
    toastTicks = 120;
  }

  function _openNewgroundsURL() {
    try {
      window.open('https://www.newgrounds.com/audio', '_blank');
    } catch (e) {
      try { window.location.href = 'https://www.newgrounds.com/audio'; } catch (e2) {}
    }
  }

  function _updatePopup() {
    if (popupClosing) return;
    if (Input.isPressed(Input.KEY_BACK)) {
      if (activePopup === 'follow') {
        activePopup = 'daily';
        popupAnim = 1;
        return;
      }
      if (activePopup === 'daily' && rewardBox) {
        if (rewardBox.ticks >= 94) {
          _closeRewardBox();
        }
        return;
      }
      click();
      if (activePopup === 'songdetail') activePopup = 'songs';
      else if (activePopup === 'graphics') {
        gfxQualIdx = savedGfxQualIdx;
        gfxOrientIdx = savedGfxOrientIdx;
        gfxFullscreen = savedGfxFullscreen;
        activePopup = 'settings';
      }
      else if (activePopup === 'account_login' || activePopup === 'account_register' || activePopup === 'account_help' || activePopup === 'account_save_confirm' || activePopup === 'account_load_confirm' || activePopup === 'account_more') activePopup = 'account';
      else if (activePopup === 'account_unlink_confirm') activePopup = 'account_more';
      else if (activePopup === 'profile_settings' && profSetInfoIdx >= 0) { profSetInfoIdx = -1; }
      else if (activePopup === 'profile_messages' || activePopup === 'profile_friends' || activePopup === 'profile_requests' || activePopup === 'profile_settings' || activePopup === 'profile_post') activePopup = 'profile';
      else if (activePopup === 'howto' || activePopup === 'songs' || activePopup === 'support' || activePopup === 'account' || activePopup === 'more_options') activePopup = 'settings';
      else _closePopup();
      return;
    }

    if (activePopup === 'newgrounds') {
      if (Input.isPressed(Input.KEY_LEFT) || Input.isPressed(Input.KEY_RIGHT)) {
        ngCol = 1 - ngCol;
        click();
      } else if (Input.isJumpPressed()) {
        click();
        if (ngCol === 1) {
          _closePopup();
          _openNewgroundsURL();
        } else {
          _closePopup();
        }
      }
      return;
    }

    if (activePopup === 'stats') {
      if (Input.isPressed(Input.KEY_UP)) {
        if (statsScroll > 0) { statsScroll--; click(); }
      } else if (Input.isPressed(Input.KEY_DOWN)) {
        if (statsScroll < 13) { statsScroll++; click(); }
      } else if (Input.isJumpPressed()) {
        click();
        _closePopup();
      }
      return;
    }

    if (activePopup === 'settings') {
      if (Input.isPressed(Input.KEY_UP)) {
        settingsRow = (settingsRow + 5) % 6;
        settingsCol = (settingsRow === 5) ? 1 : 0;
        click();
      } else if (Input.isPressed(Input.KEY_DOWN)) {
        settingsRow = (settingsRow + 1) % 6;
        settingsCol = (settingsRow === 5) ? 1 : 0;
        click();
      } else if (Input.isPressed(Input.KEY_LEFT)) {
        if (settingsRow === 5) {
          settingsRow = 3;
          settingsCol = 0;
          click();
        } else if (settingsRow === 3) {
          if (window.AudioManager && AudioManager.getMusicVolume && AudioManager.setMusicVolume) {
            AudioManager.setMusicVolume(Math.max(0, AudioManager.getMusicVolume() - 0.1));
          }
          click();
        } else if (settingsRow === 4) {
          if (window.AudioManager && AudioManager.getSfxVolume && AudioManager.setSfxVolume) {
            AudioManager.setSfxVolume(Math.max(0, AudioManager.getSfxVolume() - 0.1));
          }
          click();
        } else {
          var maxC = (settingsRow === 2) ? 3 : 2;
          settingsCol = (settingsCol + maxC - 1) % maxC;
          click();
        }
      } else if (Input.isPressed(Input.KEY_RIGHT)) {
        if (settingsRow === 5) {
          settingsRow = 3;
          settingsCol = 0;
          click();
        } else if (settingsRow === 3) {
          var curMV = (window.AudioManager && AudioManager.getMusicVolume) ? AudioManager.getMusicVolume() : 1;
          if (curMV >= 0.99) {
            settingsRow = 5;
            settingsCol = 1;
          } else if (window.AudioManager && AudioManager.setMusicVolume) {
            AudioManager.setMusicVolume(Math.min(1, curMV + 0.1));
          }
          click();
        } else if (settingsRow === 4) {
          if (window.AudioManager && AudioManager.getSfxVolume && AudioManager.setSfxVolume) {
            AudioManager.setSfxVolume(Math.min(1, AudioManager.getSfxVolume() + 0.1));
          }
          click();
        } else {
          var maxC2 = (settingsRow === 2) ? 3 : 2;
          settingsCol = (settingsCol + 1) % maxC2;
          click();
        }
      } else if (Input.isJumpPressed()) {
        click();
        if (settingsRow === 0 && settingsCol === 0) {
          accRow = 0;
          accMsg = '';
          activePopup = 'account';
        } else if (settingsRow === 0 && settingsCol === 1) {
          howtoPage = 0;
          if (window.Assets && Assets.ensureTutorialSheets) Assets.ensureTutorialSheets();
          activePopup = 'howto';
        } else if (settingsRow === 1 && settingsCol === 0) {
          moreOptPage = 0;
          moreOptRow = 0;
          moreOptCol = 0;
          activePopup = 'more_options';
        } else if (settingsRow === 1 && settingsCol === 1) {
          gfxQualIdx = savedGfxQualIdx;
          gfxOrientIdx = savedGfxOrientIdx;
          gfxFullscreen = savedGfxFullscreen;
          gfxRow = 0;
          gfxCol = 1;
          activePopup = 'graphics';
        } else if (settingsRow === 2 && settingsCol === 0) {
          var rateUrl = 'https://store.steampowered.com/recommended/recommendgame/322170';
          try {
            if (typeof MozActivity !== 'undefined') {
              new MozActivity({ name: 'view', data: { type: 'url', url: rateUrl } });
            } else {
              window.open(rateUrl, '_blank');
            }
          } catch (eRate) {
            try { window.open(rateUrl, '_blank'); } catch (eRate2) {}
          }
        } else if (settingsRow === 2 && settingsCol === 1) {
          songsScroll = 0;
          songSelIdx = 0;
          activePopup = 'songs';
        } else if (settingsRow === 2 && settingsCol === 2) {
          supportRow = 0;
          supportCol = 0;
          activePopup = 'support';
        } else if (settingsRow === 5 || (settingsRow === 3 && settingsCol === 1)) {
          menuMusicOn = !menuMusicOn;
          _saveMenuMusic();
          if (window.AudioManager) {
            if (!menuMusicOn && AudioManager.pauseMusic) AudioManager.pauseMusic();
            else if (menuMusicOn && AudioManager.resumeMusic) AudioManager.resumeMusic();
          }
        }
      }
      return;
    }

    if (activePopup === 'more_options') {
      var curPg = MORE_OPTIONS_PAGES[moreOptPage] || MORE_OPTIONS_PAGES[0];
      if (Input.isPressed(Input.KEY_UP)) {
        moreOptRow = (moreOptRow + 3) % 4;
        click();
      } else if (Input.isPressed(Input.KEY_DOWN)) {
        moreOptRow = (moreOptRow + 1) % 4;
        click();
      } else if (Input.isPressed(Input.KEY_LEFT)) {
        if (moreOptCol === 1) moreOptCol = 0;
        else {
          moreOptPage = (moreOptPage + MORE_OPTIONS_PAGES.length - 1) % MORE_OPTIONS_PAGES.length;
          moreOptCol = 1;
        }
        click();
      } else if (Input.isPressed(Input.KEY_RIGHT)) {
        if (moreOptCol === 0) moreOptCol = 1;
        else {
          moreOptPage = (moreOptPage + 1) % MORE_OPTIONS_PAGES.length;
          moreOptCol = 0;
        }
        click();
      } else if (Input.isJumpPressed()) {
        var idxM = moreOptCol * 4 + moreOptRow;
        _toggleMoreOpt(curPg.items[idxM]);
        click();
      }
      return;
    }

    if (activePopup === 'graphics') {
      if (Input.isPressed(Input.KEY_UP)) {
        gfxRow = (gfxRow + 3) % 4;
        click();
      } else if (Input.isPressed(Input.KEY_DOWN)) {
        gfxRow = (gfxRow + 1) % 4;
        click();
      } else if (Input.isPressed(Input.KEY_LEFT)) {
        if (gfxRow === 0) gfxQualIdx = (gfxQualIdx + 3) % 4;
        else if (gfxRow === 1) gfxOrientIdx = (gfxOrientIdx + 3) % 4;
        else if (gfxRow === 2) gfxFullscreen = !gfxFullscreen;
        else gfxCol = 1 - gfxCol;
        click();
      } else if (Input.isPressed(Input.KEY_RIGHT)) {
        if (gfxRow === 0) gfxQualIdx = (gfxQualIdx + 1) % 4;
        else if (gfxRow === 1) gfxOrientIdx = (gfxOrientIdx + 1) % 4;
        else if (gfxRow === 2) gfxFullscreen = !gfxFullscreen;
        else gfxCol = 1 - gfxCol;
        click();
      } else if (Input.isJumpPressed()) {
        click();
        if (gfxRow === 2) {
          gfxFullscreen = !gfxFullscreen;
        } else if (gfxRow === 3 && gfxCol === 0) {
          gfxQualIdx = savedGfxQualIdx;
          gfxOrientIdx = savedGfxOrientIdx;
          gfxFullscreen = savedGfxFullscreen;
          activePopup = 'settings';
        } else {
          _applyAndSaveGfxQuality();
          activePopup = 'settings';
        }
      }
      return;
    }

    if (activePopup === 'account') {
      if (accBusy) return;
      if (Input.isPressed(Input.KEY_UP)) { accRow = (accRow + 2) % 3; click(); }
      else if (Input.isPressed(Input.KEY_DOWN)) { accRow = (accRow + 1) % 3; click(); }
      else if (Input.isJumpPressed()) {
        click();
        if (accLoggedUser) {
          if (accRow === 0) { accConfirmCol = 1; activePopup = 'account_save_confirm'; }
          else if (accRow === 1) { accConfirmCol = 1; activePopup = 'account_load_confirm'; }
          else { accMoreRow = 0; activePopup = 'account_more'; }
        } else {
          if (accRow === 0) { accLoginRow = 0; accLoginCol = 1; accMsg = ''; activePopup = 'account_login'; }
          else if (accRow === 1) { accHelpCol = 1; activePopup = 'account_help'; }
          else { accRegRow = 0; accRegCol = 1; accMsg = ''; activePopup = 'account_register'; }
        }
      }
      return;
    }

    if (activePopup === 'account_save_confirm' || activePopup === 'account_load_confirm') {
      if (Input.isPressed(Input.KEY_LEFT) || Input.isPressed(Input.KEY_RIGHT)) { accConfirmCol = 1 - accConfirmCol; click(); }
      else if (Input.isJumpPressed()) {
        click();
        if (accConfirmCol === 0) activePopup = 'account';
        else _runCloudAction(activePopup === 'account_load_confirm');
      }
      return;
    }

    if (activePopup === 'account_more') {
      if (Input.isPressed(Input.KEY_UP)) { accMoreRow = (accMoreRow + 2) % 3; click(); }
      else if (Input.isPressed(Input.KEY_DOWN)) { accMoreRow = (accMoreRow + 1) % 3; click(); }
      else if (Input.isJumpPressed()) {
        click();
        if (accMoreRow === 0) { accLoginRow = 0; accLoginCol = 1; accMsg = ''; activePopup = 'account_login'; }
        else if (accMoreRow === 1) { _openExternalUrl('https://www.boomlings.com/database/accounts/accountManagement.php'); }
        else { accConfirmCol = 0; activePopup = 'account_unlink_confirm'; }
      }
      return;
    }

    if (activePopup === 'account_unlink_confirm') {
      if (Input.isPressed(Input.KEY_LEFT) || Input.isPressed(Input.KEY_RIGHT)) { accConfirmCol = 1 - accConfirmCol; click(); }
      else if (Input.isJumpPressed()) {
        click();
        if (accConfirmCol === 1) {
          _saveAccountSession('', 0, '');
          profData = null; profComments = [];
          accMsg = 'Account unlinked.';
          activePopup = 'account';
        } else {
          activePopup = 'account_more';
        }
      }
      return;
    }

    if (activePopup === 'profile') {
      if (accBusy) return;
      if (Input.isPressed(Input.KEY_LEFT)) { profBtnIdx = (profBtnIdx + 5) % 6; click(); }
      else if (Input.isPressed(Input.KEY_RIGHT)) { profBtnIdx = (profBtnIdx + 1) % 6; click(); }
      else if (Input.isJumpPressed()) {
        click();
        if (profBtnIdx === 0) _fetchProfile();
        else if (profBtnIdx === 1) _openProfileSub('profile_messages');
        else if (profBtnIdx === 2) _openProfileSub('profile_friends');
        else if (profBtnIdx === 3) _openProfileSub('profile_requests');
        else if (profBtnIdx === 4) { profSetRow = 0; profSetCol = 0; profSetInfoIdx = -1; profSetMsg = ''; activePopup = 'profile_settings'; }
        else { profPostText = ''; profPostCol = 1; activePopup = 'profile_post'; }
      }
      return;
    }

    if (activePopup === 'profile_messages' || activePopup === 'profile_friends' || activePopup === 'profile_requests') {
      if (Input.isJumpPressed()) { _openProfileSub(activePopup); click(); }
      return;
    }

    if (activePopup === 'profile_settings') {
      if (accBusy) return;
      if (profSetInfoIdx >= 0) {
        if (Input.isJumpPressed()) { profSetInfoIdx = -1; click(); }
        return;
      }
      if (Input.isPressed(Input.KEY_UP)) {
        profSetRow = (profSetRow + 6) % 7;
        profSetCol = Math.min(profSetCol, 3);
        click();
      } else if (Input.isPressed(Input.KEY_DOWN)) {
        profSetRow = (profSetRow + 1) % 7;
        profSetCol = Math.min(profSetCol, 3);
        click();
      } else if (Input.isPressed(Input.KEY_LEFT) || Input.isPressed(Input.KEY_RIGHT)) {
        var dirS = Input.isPressed(Input.KEY_RIGHT) ? 1 : -1;
        if (profSetRow === 0) profSet.msg = (profSet.msg + dirS + 3) % 3;
        else if (profSetRow === 1) profSet.freq = 1 - profSet.freq;
        else if (profSetRow === 2) profSet.comm = (profSet.comm + dirS + 3) % 3;
        else profSetCol = (profSetCol + dirS + 4) % 4;
        click();
      } else if (Input.isJumpPressed()) {
        click();
        if (profSetRow === 0) profSet.msg = (profSet.msg + 1) % 3;
        else if (profSetRow === 1) profSet.freq = 1 - profSet.freq;
        else if (profSetRow === 2) profSet.comm = (profSet.comm + 1) % 3;
        else if (profSetRow >= 3 && profSetRow <= 5) {
          var sIdx = (profSetRow - 3) * 2 + (profSetCol >= 2 ? 1 : 0);
          if (profSetCol === 1 || profSetCol === 3) profSetInfoIdx = sIdx;
          else _editProfSocial(sIdx);
        } else if (profSetRow === 6) {
          if (profSetCol === 0) _editProfSocial(6);
          else if (profSetCol === 1) profSetInfoIdx = 6;
          else if (profSetCol === 2) activePopup = 'profile';
          else _saveProfileSettings();
        }
      }
      return;
    }

    if (activePopup === 'profile_post') {
      if (accBusy) return;
      if (Input.isPressed(Input.KEY_LEFT) || Input.isPressed(Input.KEY_RIGHT)) { profPostCol = 1 - profPostCol; click(); }
      else if (Input.isPressed(Input.KEY_UP)) { profPostText = _promptField('Post Update (max 140 chars):', profPostText).slice(0, 140); click(); }
      else if (Input.isJumpPressed()) {
        click();
        if (profPostCol === 0) { activePopup = 'profile'; }
        else {
          if (!profPostText) profPostText = _promptField('Post Update (max 140 chars):', '').slice(0, 140);
          if (profPostText && window.GDApi && GDApi.uploadAccountComment) {
            accBusy = true;
            GDApi.uploadAccountComment(accLoggedId, accLoggedGjp2, profPostText, function (err) {
              accBusy = false;
              activePopup = 'profile';
              if (!err) _fetchProfile();
            });
          } else {
            activePopup = 'profile';
          }
        }
      }
      return;
    }

    if (activePopup === 'account_help') {
      if (Input.isPressed(Input.KEY_LEFT) || Input.isPressed(Input.KEY_RIGHT)) { accHelpCol = 1 - accHelpCol; click(); }
      else if (Input.isJumpPressed()) {
        click();
        if (accHelpCol === 1) _openExternalUrl('https://boomlings.com/database/accounts/accountManagement.php');
        activePopup = 'account';
      }
      return;
    }

    if (activePopup === 'account_login') {
      if (Input.isPressed(Input.KEY_UP)) { accLoginRow = (accLoginRow + 4) % 5; click(); }
      else if (Input.isPressed(Input.KEY_DOWN)) { accLoginRow = (accLoginRow + 1) % 5; click(); }
      else if ((Input.isPressed(Input.KEY_LEFT) || Input.isPressed(Input.KEY_RIGHT)) && accLoginRow === 4) {
        accLoginCol = 1 - accLoginCol; click();
      } else if (Input.isJumpPressed()) {
        click();
        if (accLoginRow === 0) accUser = _promptField('Username:', accUser);
        else if (accLoginRow === 1) accPass = _promptField('Password:', accPass);
        else if (accLoginRow === 2) _openExternalUrl('https://www.boomlings.com/database/accounts/lostusername.php');
        else if (accLoginRow === 3) _openExternalUrl('https://boomlings.com/database/accounts/lostpassword.php');
        else if (accLoginRow === 4 && accLoginCol === 0) activePopup = 'account';
        else _doAccountLogin();
      }
      return;
    }

    if (activePopup === 'account_register') {
      if (Input.isPressed(Input.KEY_UP)) { accRegRow = (accRegRow + 5) % 6; click(); }
      else if (Input.isPressed(Input.KEY_DOWN)) { accRegRow = (accRegRow + 1) % 6; click(); }
      else if ((Input.isPressed(Input.KEY_LEFT) || Input.isPressed(Input.KEY_RIGHT)) && accRegRow === 5) {
        accRegCol = 1 - accRegCol; click();
      } else if (Input.isJumpPressed()) {
        click();
        if (accRegRow === 0) accUser = _promptField('Username (shown to other players):', accUser);
        else if (accRegRow === 1) accPass = _promptField('Password:', accPass);
        else if (accRegRow === 2) accPass2 = _promptField('Confirm Password:', accPass2);
        else if (accRegRow === 3) accEmail = _promptField('Email:', accEmail);
        else if (accRegRow === 4) accEmail2 = _promptField('Verify Email:', accEmail2);
        else if (accRegRow === 5 && accRegCol === 0) activePopup = 'account';
        else _doAccountRegister();
      }
      return;
    }

    if (activePopup === 'support') {
      if (Input.isPressed(Input.KEY_UP) || Input.isPressed(Input.KEY_DOWN)) {
        supportRow = 1 - supportRow;
        if (supportRow === 1 && supportCol > 1) supportCol = 1;
        click();
      } else if (Input.isPressed(Input.KEY_LEFT)) {
        var scMax = (supportRow === 0) ? 3 : 2;
        supportCol = (supportCol + scMax - 1) % scMax;
        click();
      } else if (Input.isPressed(Input.KEY_RIGHT)) {
        var scMax2 = (supportRow === 0) ? 3 : 2;
        supportCol = (supportCol + 1) % scMax2;
        click();
      } else if (Input.isJumpPressed()) {
        click();
        if (supportRow === 0 && supportCol === 0) _openExternalUrl('https://www.boomlings.com/FAQ');
        else if (supportRow === 0 && supportCol === 1) _openExternalUrl('mailto:support@robtopgames.com');
        else if (supportRow === 0 && supportCol === 2) _openExternalUrl('https://epicstockmedia.com');
        else if (supportRow === 1 && supportCol === 0) _openExternalUrl('https://www.robtopgames.com/privacy');
        else if (supportRow === 1 && supportCol === 1) _openExternalUrl('https://www.robtopgames.com/tos');
      }
      return;
    }

    if (activePopup === 'howto') {
      if (Input.isPressed(Input.KEY_LEFT) && howtoPage > 0) { howtoPage--; click(); }
      else if (Input.isPressed(Input.KEY_RIGHT) && howtoPage < 4) { howtoPage++; click(); }
      else if (Input.isJumpPressed()) {
        click();
        if (howtoPage < 4) howtoPage++;
        else activePopup = 'settings';
      }
      return;
    }

    if (activePopup === 'songs') {
      var sCount = (window.OFFICIAL_LEVELS && OFFICIAL_LEVELS.length) ? OFFICIAL_LEVELS.length : 22;
      if (Input.isPressed(Input.KEY_UP)) {
        songSelIdx = (songSelIdx + sCount - 1) % sCount;
        if (songSelIdx < songsScroll) songsScroll = songSelIdx;
        if (songSelIdx >= songsScroll + 4) songsScroll = Math.max(0, songSelIdx - 3);
        click();
      } else if (Input.isPressed(Input.KEY_DOWN)) {
        songSelIdx = (songSelIdx + 1) % sCount;
        if (songSelIdx < songsScroll) songsScroll = songSelIdx;
        if (songSelIdx >= songsScroll + 4) songsScroll = songSelIdx - 3;
        click();
      } else if (Input.isJumpPressed()) {
        click();
        songDetailIdx = songSelIdx;
        activePopup = 'songdetail';
      }
      return;
    }

    if (activePopup === 'songdetail') {
      if (Input.isJumpPressed()) {
        click();
        var lvM = (window.OFFICIAL_LEVELS && OFFICIAL_LEVELS[songDetailIdx]) ? OFFICIAL_LEVELS[songDetailIdx] : null;
        if (lvM && lvM.music && window.AudioManager && AudioManager.playMusic) {
          AudioManager.playMusic(lvM.music, true);
        }
      }
      return;
    }

    if (activePopup === 'ach') {
      if (Input.isPressed(Input.KEY_LEFT) && achPage > 0) {
        achPage--;
        achScroll = 0;
        click();
      } else if (Input.isPressed(Input.KEY_RIGHT) && achPage < 5) {
        achPage++;
        achScroll = 0;
        click();
      } else if (Input.isPressed(Input.KEY_UP)) {
        if (achScroll > 0) { achScroll--; click(); }
      } else if (Input.isPressed(Input.KEY_DOWN)) {
        if (achScroll < 7) { achScroll++; click(); }
      }
      return;
    }

    if (activePopup === 'daily') {
      if ((ticks & 15) === 0) _refreshChestStatus();
      if (rewardBox) {
        if (rewardBox.closing) {
          rewardBox.closeTicks = (rewardBox.closeTicks || 0) + 1;
          if (rewardBox.closeTicks >= 10) rewardBox = null;
          return;
        }
        rewardBox.ticks++;
        if (rewardBox.ticks === 42 && !rewardBox.opened) {
          rewardBox.opened = true;
          if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('coin');
        }
        if (rewardBox.ticks >= 94 && Input.isJumpPressed()) {
          _closeRewardBox();
        }
        return;
      }
      if (Input.isPressed(Input.KEY_LEFT) || Input.isPressed(Input.KEY_RIGHT)) {
        dailyCol = 1 - dailyCol;
        click();
      } else if (Input.isPressed(Input.KEY_UP)) {
        click();
        _openFollowPage();
      } else if (Input.isJumpPressed()) {
        _tryOpenChest(dailyCol);
      }
      return;
    }

    if (activePopup === 'follow') {
      if (followMsgTicks > 0) {
        followMsgTicks--;
        if (followMsgTicks === 0) followMsg = '';
      }
      if (Input.isPressed(Input.KEY_LEFT)) {
        followCol = (followCol + 2) % 3;
        click();
      } else if (Input.isPressed(Input.KEY_RIGHT)) {
        followCol = (followCol + 1) % 3;
        click();
      } else if (Input.isPressed(Input.KEY_UP) || Input.isPressed(Input.KEY_DOWN)) {
        followRow = 1 - followRow;
        click();
      } else if (Input.isJumpPressed()) {
        _claimFollowReward(followRow * 3 + followCol);
      }
      return;
    }

    if (activePopup === 'more') {
      if (Input.isJumpPressed()) {
        click();
        _closePopup();
      }
      return;
    }
  }

  function update() {
    ticks++;
    _updateMenuGameLayer();
    if (!window.Input) return;

    if (toastTicks > 0) {
      toastTicks--;
      if (toastTicks === 0) toast = null;
    }

    if (activePopup) {
      if (popupClosing) {
        popupAnim -= 0.085;
        if (popupAnim <= 0) {
          popupAnim = 0;
          popupClosing = false;
          activePopup = null;
          return;
        }
      } else if (popupAnim < 1) {
        popupAnim = Math.min(1, popupAnim + 0.075);
      }
      _updatePopup();
      return;
    }

    /* Phim tat Numpad KaiOS */
    if (Input.isPressed(49)) { /* 1: Garage */
      curRow = 1; curCol = 0; click(); activate(); return;
    }
    if (Input.isPressed(50) || Input.isPressed(53)) { /* 2 hoac 5: Play */
      curRow = 1; curCol = 1; click(); activate(); return;
    }
    if (Input.isPressed(51)) { /* 3: Create */
      curRow = 1; curCol = 2; click(); activate(); return;
    }
    if (Input.isPressed(52)) { /* 4: Daily */
      curRow = 1; curCol = 3; click(); activate(); return;
    }
    if (Input.isPressed(48)) { /* 0: Settings */
      curRow = 2; curCol = 1; click(); activate(); return;
    }

    /* Dieu huong D-Pad theo vi tri khong gian 2D (truc quan den Profile, Socials, Dock, Hero, Close) */
    function _moveHome2D(dx, dy) {
      var curIt = ROWS[curRow] && ROWS[curRow][curCol];
      if (!curIt) return false;
      var cx = curIt.x + curIt.w * 0.5;
      var cy = curIt.y + curIt.h * 0.5;
      var bestR = -1, bestC = -1, bestScore = 1e9;
      for (var rr = 0; rr < ROWS.length; rr++) {
        var rArr = ROWS[rr];
        for (var cc = 0; cc < rArr.length; cc++) {
          if (rr === curRow && cc === curCol) continue;
          var it = rArr[cc];
          if (it.key === 'profile' && !accLoggedUser) continue;
          var tx = it.x + it.w * 0.5;
          var ty = it.y + it.h * 0.5;
          var vx = tx - cx;
          var vy = ty - cy;
          var along = vx * dx + vy * dy;
          if (along <= 4) continue;
          var perp = Math.abs(vx * dy - vy * dx);
          /* Uu tien nut thang hang theo chieu bam (tranh nhay cheo xa) */
          var score = along + perp * 2.3;
          if (score < bestScore) {
            bestScore = score;
            bestR = rr;
            bestC = cc;
          }
        }
      }
      if (bestR !== -1) {
        curRow = bestR;
        curCol = bestC;
        return true;
      }
      return false;
    }

    if (Input.isPressed(Input.KEY_LEFT)) {
      if (_moveHome2D(-1, 0)) click();
    } else if (Input.isPressed(Input.KEY_RIGHT)) {
      if (_moveHome2D(1, 0)) click();
    } else if (Input.isPressed(Input.KEY_UP)) {
      if (_moveHome2D(0, -1)) click();
    } else if (Input.isPressed(Input.KEY_DOWN)) {
      if (_moveHome2D(0, 1)) click();
    } else if (Input.isPressed(Input.KEY_BACK)) {
      _exitApp();
    } else if (Input.isJumpPressed()) {
      activate();
    }
  }

  function _exitApp() {
    playQuitSound();
    try { if (window.LevelManager && LevelManager.flushProgress) LevelManager.flushProgress(); } catch (eF) {}
    try { if (window.AudioManager && AudioManager.stopMusic) AudioManager.stopMusic(); } catch (eA) {}
    try {
      if (document.mozCancelFullScreen) document.mozCancelFullScreen();
      else if (document.exitFullscreen) document.exitFullscreen();
    } catch (eFs) {}
    setTimeout(function () {
      try { window.close(); } catch (eC) {}
    }, 120);
  }

  function activate() {
    var b = ROWS[curRow][curCol];
    if (!b) return;

    if (b.key === 'play') {
      playQuitSound();
      if (window.GameManager && GameManager.transitionTo) {
        GameManager.transitionTo(GC.SCENE_SELECT, function () {
          if (window.MenuSelect && MenuSelect.open) { MenuSelect.open(); }
        });
      } else {
        if (window.MenuSelect && MenuSelect.open) { MenuSelect.open(); }
        if (window.GameManager) { GameManager.switchTo(GC.SCENE_SELECT); }
      }
    } else if (b.key === 'garage') {
      playQuitSound();
      if (window.GameManager && GameManager.transitionTo) {
        GameManager.transitionTo(GC.SCENE_GARAGE, function () {
          if (window.MenuGarage && MenuGarage.open) { MenuGarage.open(); }
        });
      } else {
        if (window.MenuGarage && MenuGarage.open) { MenuGarage.open(); }
        if (window.GameManager) { GameManager.switchTo(GC.SCENE_GARAGE); }
      }
    } else if (b.key === 'create') {
      playQuitSound();
      if (window.GameManager && GameManager.transitionTo) {
        GameManager.transitionTo(GC.SCENE_CREATOR, function () {
          if (window.MenuCreator && MenuCreator.open) { MenuCreator.open(); }
        });
      } else {
        if (window.MenuCreator && MenuCreator.open) { MenuCreator.open(); }
        if (window.GameManager) { GameManager.switchTo(GC.SCENE_CREATOR); }
      }
    } else if (b.key === 'daily') {
      dailyCol = 0;
      _openPopup('daily');
    } else if (b.key === 'close') {
      _exitApp();
    } else if (b.key === 'ach') {
      achPage = 0;
      achScroll = 0;
      _openPopup('ach');
    } else if (b.key === 'settings') {
      settingsRow = 3;
      settingsCol = 0;
      _openPopup('settings');
    } else if (b.key === 'stats') {
      statsScroll = 0;
      _openPopup('stats');
    } else if (b.key === 'music') {
      ngCol = 1;
      _openPopup('newgrounds');
    } else if (b.key === 'fb') {
      click(); _openExternalUrl('https://www.facebook.com/geometrydash');
    } else if (b.key === 'tw') {
      click(); _openExternalUrl('https://twitter.com/robtopgames');
    } else if (b.key === 'yt') {
      click(); _openExternalUrl('https://www.youtube.com/user/RobTopGames');
    } else if (b.key === 'twitch') {
      click(); _openExternalUrl('https://www.twitch.tv/directory/category/geometry-dash');
    } else if (b.key === 'robtop') {
      click(); _openExternalUrl('https://www.robtopgames.com');
    } else if (b.key === 'discord') {
      click(); _openExternalUrl('https://discord.com/invite/geometrydash');
    } else if (b.key === 'profile') {
      if (accLoggedUser) _openProfile();
      else { accRow = 0; accMsg = ''; _openPopup('account'); }
    } else if (b.key === 'more') {
      _openPopup('more');
    }
  }

  function getRow() { return curRow; }
  function getCol() { return curCol; }
  function getRows() { return ROWS; }
  function getToast() { return toast; }
  function getPulse() { return (ticks % 60) / 60; }
  var _bgStateOut = {
    scrollX: 0, rgb: null, topCol: _bgTopCol, gndCol: _bgGndCol, gndDimCol: _bgGndDimCol,
    player: null, boom: null
  };
  function getBgState() {
    _bgStateOut.scrollX = scrollX;
    _bgStateOut.rgb = curRGB;
    _bgStateOut.topCol = _bgTopCol;
    _bgStateOut.gndCol = _bgGndCol;
    _bgStateOut.gndDimCol = _bgGndDimCol;
    _bgStateOut.player = bgPlayer;
    _bgStateOut.boom = bgBoom;
    return _bgStateOut;
  }
  var _popupStateOut = {
    type: null, anim: 1, closing: false, ngCol: 1, statsScroll: 0,
    achPage: 0, achScroll: 0, settingsRow: 3, settingsCol: 0,
    howtoPage: 0, songsScroll: 0, songSelIdx: 0, songDetailIdx: 0,
    gfxQualIdx: 0, gfxQualLabel: 'Low', gfxOrientIdx: 0, gfxOrientLabel: 'Landscape 1', gfxFullscreen: false, gfxRow: 0, gfxCol: 1,
    supportRow: 0, supportCol: 0,
    accRow: 0, accHelpCol: 1, accLoginRow: 0, accLoginCol: 1, accRegRow: 0, accRegCol: 1,
    accUser: '', accPass: '', accPass2: '', accEmail: '', accEmail2: '', accMsg: '', accLoggedUser: '', accBusy: false,
    accConfirmCol: 1, accMoreRow: 0, profBtnIdx: 1, profData: null, profComments: [], profListItems: [],
    profPostText: '', profPostCol: 1, profSetRow: 0, profSetCol: 0, profSet: null, profSetInfoIdx: -1, profSetMsg: '', profSocialFields: PROF_SOCIAL_FIELDS,
    menuMusicOn: true, dailyCol: 0, chest1Open: false, chest2Open: false,
    chest1RemStr: '', chest2RemStr: '', rewardBox: null,
    moreOptPage: 0, moreOptTotal: 3, moreOptRow: 0, moreOptCol: 0, moreOptTitle: '', moreOptItems: [],
    followRow: 0, followCol: 0, followItems: FOLLOW_ITEMS, followClaimed: followClaimed, followMsg: ''
  };
  function getPopupState() {
    if (!activePopup) return null;
    _popupStateOut.type = activePopup;
    _popupStateOut.anim = popupAnim;
    _popupStateOut.closing = popupClosing;
    _popupStateOut.ngCol = ngCol;
    _popupStateOut.statsScroll = statsScroll;
    _popupStateOut.achPage = achPage;
    _popupStateOut.achScroll = achScroll;
    _popupStateOut.settingsRow = settingsRow;
    _popupStateOut.settingsCol = settingsCol;
    _popupStateOut.howtoPage = howtoPage;
    _popupStateOut.songsScroll = songsScroll;
    _popupStateOut.songSelIdx = songSelIdx;
    _popupStateOut.songDetailIdx = songDetailIdx;
    _popupStateOut.gfxQualIdx = gfxQualIdx;
    _popupStateOut.gfxQualLabel = TEX_LABELS[gfxQualIdx] || 'Low';
    _popupStateOut.gfxOrientIdx = gfxOrientIdx;
    _popupStateOut.gfxOrientLabel = ORIENT_LABELS[gfxOrientIdx] || 'Landscape 1';
    _popupStateOut.gfxFullscreen = !!gfxFullscreen;
    _popupStateOut.gfxRow = gfxRow;
    _popupStateOut.gfxCol = gfxCol;
    _popupStateOut.supportRow = supportRow;
    _popupStateOut.supportCol = supportCol;
    _popupStateOut.accRow = accRow;
    _popupStateOut.accHelpCol = accHelpCol;
    _popupStateOut.accLoginRow = accLoginRow;
    _popupStateOut.accLoginCol = accLoginCol;
    _popupStateOut.accRegRow = accRegRow;
    _popupStateOut.accRegCol = accRegCol;
    _popupStateOut.accUser = accUser;
    _popupStateOut.accPass = accPass;
    _popupStateOut.accPass2 = accPass2;
    _popupStateOut.accEmail = accEmail;
    _popupStateOut.accEmail2 = accEmail2;
    _popupStateOut.accMsg = accMsg;
    _popupStateOut.accLoggedUser = accLoggedUser;
    _popupStateOut.accBusy = accBusy;
    _popupStateOut.accConfirmCol = accConfirmCol;
    _popupStateOut.accMoreRow = accMoreRow;
    _popupStateOut.profBtnIdx = profBtnIdx;
    _popupStateOut.profData = profData;
    _popupStateOut.profComments = profComments;
    _popupStateOut.profListItems = profListItems;
    _popupStateOut.profPostText = profPostText;
    _popupStateOut.profPostCol = profPostCol;
    _popupStateOut.profSetRow = profSetRow;
    _popupStateOut.profSetCol = profSetCol;
    _popupStateOut.profSet = profSet;
    _popupStateOut.profSetInfoIdx = profSetInfoIdx;
    _popupStateOut.profSetMsg = profSetMsg;
    _popupStateOut.profSocialFields = PROF_SOCIAL_FIELDS;
    _popupStateOut.menuMusicOn = menuMusicOn;
    _popupStateOut.dailyCol = dailyCol;
    _popupStateOut.chest1Open = chest1Open;
    _popupStateOut.chest2Open = chest2Open;
    _popupStateOut.chest1RemStr = chest1RemStr;
    _popupStateOut.chest2RemStr = chest2RemStr;
    _popupStateOut.rewardBox = rewardBox;
    var mpObj = MORE_OPTIONS_PAGES[moreOptPage] || MORE_OPTIONS_PAGES[0];
    _popupStateOut.moreOptPage = moreOptPage;
    _popupStateOut.moreOptTotal = MORE_OPTIONS_PAGES.length;
    _popupStateOut.moreOptRow = moreOptRow;
    _popupStateOut.moreOptCol = moreOptCol;
    _popupStateOut.moreOptTitle = mpObj.title;
    var mpOut = [];
    for (var moi = 0; moi < mpObj.items.length; moi++) {
      var mit = mpObj.items[moi];
      mpOut.push({ key: mit.key, label: mit.label, info: mit.info, on: _getMoreOptVal(mit) });
    }
    _popupStateOut.moreOptItems = mpOut;
    _popupStateOut.followRow = followRow;
    _popupStateOut.followCol = followCol;
    _popupStateOut.followItems = FOLLOW_ITEMS;
    _popupStateOut.followClaimed = followClaimed;
    _popupStateOut.followMsg = followMsg;
    return _popupStateOut;
  }

  /* Ho tro Click chuot / Touch tren man hinh Home + cac Popup */
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('mousedown', function (e) {
      if (!window.GameManager || !GameManager.getCurrentScene) return;
      if (GameManager.getCurrentScene() !== GC.SCENE_MENU) return;
      var cv = document.getElementById('gameCanvas') || document.getElementById('game-canvas');
      if (!cv) return;
      var rect = cv.getBoundingClientRect();
      if (!rect || !rect.width || !rect.height) return;
      var mx = (e.clientX - rect.left) * (320 / rect.width);
      var my = (e.clientY - rect.top) * (240 / rect.height);

      /* Neu dang mo Popup tren Home */
      if (activePopup) {
        if (popupClosing) return;
        if (activePopup === 'newgrounds') {
          /* Nut CANCEL (x: 96..162, y: 138..164) */
          if (mx >= 96 && mx <= 162 && my >= 138 && my <= 164) {
            click();
            _closePopup();
            return;
          }
          /* Nut OPEN (x: 172..224, y: 138..164) */
          if (mx >= 172 && mx <= 224 && my >= 138 && my <= 164) {
            click();
            _closePopup();
            _openNewgroundsURL();
            return;
          }
          return;
        }

        if (activePopup === 'daily') {
          if (rewardBox) {
            if (rewardBox.ticks >= 94) {
              _closeRewardBox();
            }
            return;
          }
          /* Nut [X] Close goc tren trai (x: 42..74, y: 26..58) */
          if (mx >= 42 && mx <= 74 && my >= 26 && my <= 58) {
            click();
            _closePopup();
            return;
          }
          /* Nut Ruong FREE goc tren phai (x: 244..278, y: 24..62) -> mo GJFollowRewardPage */
          if (mx >= 244 && mx <= 278 && my >= 24 && my <= 62) {
            click();
            _openFollowPage();
            return;
          }
          /* Ruong nho ben trai */
          if (mx >= 80 && mx <= 150 && my >= 96 && my <= 185) {
            dailyCol = 0;
            _tryOpenChest(0);
            return;
          }
          /* Ruong lon ben phai */
          if (mx >= 164 && mx <= 246 && my >= 86 && my <= 185) {
            dailyCol = 1;
            _tryOpenChest(1);
            return;
          }
          return;
        }

        if (activePopup === 'follow') {
          /* Nut [X] Close goc tren trai khung Follow (x: 20..54, y: 10..44) */
          if (mx >= 20 && mx <= 54 && my >= 10 && my <= 44) {
            click();
            activePopup = 'daily';
            popupAnim = 1;
            return;
          }
          /* 6 ruong MXH (2 hang x 3 cot: cx = 96, 160, 224; cy = 104, 166) */
          var fColsX = [96, 160, 224];
          var fRowsY = [104, 166];
          for (var fr = 0; fr < 2; fr++) {
            for (var fc = 0; fc < 3; fc++) {
              if (Math.abs(mx - fColsX[fc]) <= 28 && Math.abs(my - fRowsY[fr]) <= 26) {
                followRow = fr;
                followCol = fc;
                _claimFollowReward(fr * 3 + fc);
                return;
              }
            }
          }
          return;
        }

        /* Cac bang GJDropDownLayer (stats, settings, ach, more): Nut mui ten hong goc tren trai */
        if (mx >= 2 && mx <= 32 && my >= 2 && my <= 34) {
          click();
          _closePopup();
          return;
        }

        if (activePopup === 'ach') {
          /* Mui ten xanh ben phai / ben trai chuyen trang (6 trang x 10 = 60 thanh tuu) */
          if (mx >= 286 && mx <= 320 && my >= 92 && my <= 142 && achPage < 5) {
            achPage++;
            achScroll = 0;
            click();
            return;
          }
          if (mx >= 0 && mx <= 34 && my >= 92 && my <= 142 && achPage > 0) {
            achPage--;
            achScroll = 0;
            click();
            return;
          }
        }

        if (activePopup === 'settings') {
          /* 3 hang nut xanh la (Row 0: y 49..72, Row 1: y 79..102, Row 2: y 109..132) */
          if (my >= 49 && my <= 72) {
            if (mx >= 65 && mx <= 157) { settingsRow = 0; settingsCol = 0; accRow = 0; accMsg = ''; activePopup = 'account'; click(); return; }
            if (mx >= 163 && mx <= 255) { settingsRow = 0; settingsCol = 1; howtoPage = 0; if (window.Assets && Assets.ensureTutorialSheets) Assets.ensureTutorialSheets(); activePopup = 'howto'; click(); return; }
          }
          if (my >= 79 && my <= 102) {
            if (mx >= 65 && mx <= 157) {
              settingsRow = 1; settingsCol = 0;
              moreOptPage = 0; moreOptRow = 0; moreOptCol = 0;
              activePopup = 'more_options';
              click();
              return;
            }
            if (mx >= 163 && mx <= 255) {
              settingsRow = 1;
              settingsCol = 1;
              gfxQualIdx = savedGfxQualIdx;
              gfxOrientIdx = savedGfxOrientIdx;
              gfxFullscreen = savedGfxFullscreen;
              gfxRow = 0;
              gfxCol = 1;
              activePopup = 'graphics';
              click();
              return;
            }
          }
          if (my >= 109 && my <= 132) {
            if (mx >= 65 && mx <= 124) {
              settingsRow = 2; settingsCol = 0; click();
              var rateUrl2 = 'https://store.steampowered.com/recommended/recommendgame/322170';
              try {
                if (typeof MozActivity !== 'undefined') {
                  new MozActivity({ name: 'view', data: { type: 'url', url: rateUrl2 } });
                } else {
                  window.open(rateUrl2, '_blank');
                }
              } catch (eRateM) {
                try { window.open(rateUrl2, '_blank'); } catch (eRateM2) {}
              }
              return;
            }
            if (mx >= 130 && mx <= 190) { settingsRow = 2; settingsCol = 1; songsScroll = 0; songSelIdx = 0; activePopup = 'songs'; click(); return; }
            if (mx >= 196 && mx <= 255) { settingsRow = 2; settingsCol = 2; supportRow = 0; supportCol = 0; activePopup = 'support'; click(); return; }
          }
          /* Thanh truot Music (x: 92..230, y: 152..172) */
          if (mx >= 92 && mx <= 230 && my >= 150 && my <= 172) {
            settingsRow = 3;
            settingsCol = 0;
            var mv = Math.max(0, Math.min(1, (mx - 96) / 122));
            if (window.AudioManager && AudioManager.setMusicVolume) AudioManager.setMusicVolume(mv);
            click();
            return;
          }
          /* Thanh truot SFX (x: 92..230, y: 184..204) */
          if (mx >= 92 && mx <= 230 && my >= 182 && my <= 204) {
            settingsRow = 4;
            settingsCol = 0;
            var sv = Math.max(0, Math.min(1, (mx - 96) / 122));
            if (window.AudioManager && AudioManager.setSfxVolume) AudioManager.setSfxVolume(sv);
            click();
            return;
          }
          /* Checkbox MENU MUSIC (x: 240..264, y: 164..186) */
          if (mx >= 238 && mx <= 266 && my >= 162 && my <= 188) {
            settingsRow = 3;
            settingsCol = 1;
            menuMusicOn = !menuMusicOn;
            _saveMenuMusic();
            if (window.AudioManager) {
              if (!menuMusicOn && AudioManager.pauseMusic) AudioManager.pauseMusic();
              else if (menuMusicOn && AudioManager.resumeMusic) AudioManager.resumeMusic();
            }
            click();
            return;
          }
        }
        if (activePopup === 'more_options') {
          if (mx >= 10 && mx <= 44 && my >= 8 && my <= 40) { activePopup = 'settings'; click(); return; }
          if (mx <= 34 && my >= 95 && my <= 145) {
            moreOptPage = (moreOptPage + MORE_OPTIONS_PAGES.length - 1) % MORE_OPTIONS_PAGES.length;
            click(); return;
          }
          if (mx >= 286 && my >= 95 && my <= 145) {
            moreOptPage = (moreOptPage + 1) % MORE_OPTIONS_PAGES.length;
            click(); return;
          }
          var mPg = MORE_OPTIONS_PAGES[moreOptPage] || MORE_OPTIONS_PAGES[0];
          for (var mc = 0; mc < 2; mc++) {
            for (var mr = 0; mr < 4; mr++) {
              var cx = (mc === 0) ? 34 : 164;
              var cy = 54 + mr * 32;
              if (mx >= cx && mx <= cx + 124 && my >= cy && my <= cy + 26) {
                moreOptCol = mc; moreOptRow = mr;
                _toggleMoreOpt(mPg.items[mc * 4 + mr]);
                click(); return;
              }
            }
          }
          return;
        }

        if (activePopup === 'graphics') {
          if (mx >= 14 && mx <= 48 && my >= 8 && my <= 40) {
            gfxQualIdx = savedGfxQualIdx;
            gfxOrientIdx = savedGfxOrientIdx;
            gfxFullscreen = savedGfxFullscreen;
            activePopup = 'settings';
            click();
            return;
          }
          /* Row 0: Texture Quality (y: 66..94) */
          if (my >= 66 && my <= 94) {
            gfxRow = 0;
            if (mx >= 60 && mx <= 120) gfxQualIdx = (gfxQualIdx + 3) % 4;
            else if (mx >= 121 && mx <= 260) gfxQualIdx = (gfxQualIdx + 1) % 4;
            click();
            return;
          }
          /* Row 1: Orientation 4 lat (y: 108..136) */
          if (my >= 108 && my <= 136) {
            gfxRow = 1;
            if (mx >= 60 && mx <= 120) gfxOrientIdx = (gfxOrientIdx + 3) % 4;
            else if (mx >= 121 && mx <= 260) gfxOrientIdx = (gfxOrientIdx + 1) % 4;
            click();
            return;
          }
          /* Row 2: Fullscreen checkbox (y: 142..170) */
          if (mx >= 84 && mx <= 236 && my >= 142 && my <= 170) {
            gfxRow = 2;
            gfxFullscreen = !gfxFullscreen;
            _applyFullscreen(gfxFullscreen);
            click();
            return;
          }
          /* Row 3: Nut Back (x: 72..156, y: 178..210) */
          if (mx >= 72 && mx <= 156 && my >= 178 && my <= 210) {
            gfxRow = 3;
            gfxCol = 0;
            gfxQualIdx = savedGfxQualIdx;
            gfxOrientIdx = savedGfxOrientIdx;
            gfxFullscreen = savedGfxFullscreen;
            activePopup = 'settings';
            click();
            return;
          }
          /* Row 3: Nut Apply (x: 164..248, y: 178..210) */
          if (mx >= 164 && mx <= 248 && my >= 178 && my <= 210) {
            gfxRow = 3;
            gfxCol = 1;
            _applyAndSaveGfxQuality();
            activePopup = 'settings';
            click();
            return;
          }
          return;
        }
        if (activePopup === 'account') {
          if (accBusy) return;
          if (mx >= 2 && mx <= 34 && my >= 2 && my <= 34) { activePopup = 'settings'; click(); return; }
          if (mx >= 100 && mx <= 220) {
            if (my >= 86 && my <= 112) {
              accRow = 0; click();
              if (accLoggedUser) { accConfirmCol = 1; activePopup = 'account_save_confirm'; }
              else { accLoginRow = 0; accLoginCol = 1; accMsg = ''; activePopup = 'account_login'; }
              return;
            }
            if (my >= 118 && my <= 144) {
              accRow = 1; click();
              if (accLoggedUser) { accConfirmCol = 1; activePopup = 'account_load_confirm'; }
              else { accHelpCol = 1; activePopup = 'account_help'; }
              return;
            }
            if (my >= 150 && my <= 176) {
              accRow = 2; click();
              if (accLoggedUser) { accMoreRow = 0; activePopup = 'account_more'; }
              else { accRegRow = 0; accRegCol = 1; accMsg = ''; activePopup = 'account_register'; }
              return;
            }
          }
          return;
        }
        if (activePopup === 'account_save_confirm' || activePopup === 'account_load_confirm') {
          if (my >= 146 && my <= 176) {
            if (mx >= 76 && mx <= 152) { accConfirmCol = 0; click(); activePopup = 'account'; return; }
            if (mx >= 168 && mx <= 244) { accConfirmCol = 1; click(); _runCloudAction(activePopup === 'account_load_confirm'); return; }
          }
          return;
        }
        if (activePopup === 'account_more') {
          if (mx >= 2 && mx <= 34 && my >= 2 && my <= 34) { activePopup = 'account'; click(); return; }
          if (mx >= 88 && mx <= 232) {
            if (my >= 86 && my <= 112) { accMoreRow = 0; click(); accLoginRow = 0; accLoginCol = 1; accMsg = ''; activePopup = 'account_login'; return; }
            if (my >= 118 && my <= 144) { accMoreRow = 1; click(); _openExternalUrl('https://www.boomlings.com/database/accounts/accountManagement.php'); return; }
            if (my >= 150 && my <= 176) { accMoreRow = 2; click(); accConfirmCol = 0; activePopup = 'account_unlink_confirm'; return; }
          }
          return;
        }
        if (activePopup === 'account_unlink_confirm') {
          if (my >= 146 && my <= 176) {
            if (mx >= 76 && mx <= 152) { accConfirmCol = 0; click(); activePopup = 'account_more'; return; }
            if (mx >= 168 && mx <= 244) { accConfirmCol = 1; click(); _saveAccountSession('', 0, ''); profData = null; profComments = []; accMsg = 'Account unlinked.'; activePopup = 'account'; return; }
          }
          return;
        }
        if (activePopup === 'profile') {
          if (accBusy) return;
          if (mx >= 8 && mx <= 42 && my >= 8 && my <= 42) { _closePopup(); click(); return; }
          if (mx >= 8 && mx <= 42 && my >= 198 && my <= 234) { profBtnIdx = 0; _fetchProfile(); click(); return; }
          if (mx >= 276 && mx <= 312 && my >= 198 && my <= 234) { profBtnIdx = 5; profPostText = ''; profPostCol = 1; activePopup = 'profile_post'; click(); return; }
          if (my >= 196 && my <= 232) {
            if (mx >= 76 && mx <= 112) { profBtnIdx = 1; _openProfileSub('profile_messages'); click(); return; }
            if (mx >= 120 && mx <= 156) { profBtnIdx = 2; _openProfileSub('profile_friends'); click(); return; }
            if (mx >= 164 && mx <= 200) { profBtnIdx = 3; _openProfileSub('profile_requests'); click(); return; }
            if (mx >= 208 && mx <= 244) { profBtnIdx = 4; profSetRow = 0; profSetCol = 0; profSetInfoIdx = -1; profSetMsg = ''; activePopup = 'profile_settings'; click(); return; }
          }
          return;
        }
        if (activePopup === 'profile_messages' || activePopup === 'profile_friends' || activePopup === 'profile_requests') {
          if (mx >= 8 && mx <= 44 && my >= 8 && my <= 44) { activePopup = 'profile'; click(); return; }
          if (mx >= 274 && mx <= 312 && my >= 196 && my <= 234) { _openProfileSub(activePopup); click(); return; }
          return;
        }
        if (activePopup === 'profile_settings') {
          if (accBusy) return;
          if (profSetInfoIdx >= 0) {
            profSetInfoIdx = -1; click(); return;
          }
          if (mx >= 8 && mx <= 42 && my >= 8 && my <= 42) { activePopup = 'profile'; click(); return; }
          /* 3 hang radio: cho phep cham truc tiep tung o All / Friends / None / Me */
          if (my >= 22 && my <= 44 && mx >= 46 && mx <= 274) {
            profSetRow = 0;
            profSet.msg = Math.min(2, Math.max(0, Math.floor((mx - 48) / (224 / 3))));
            click(); return;
          }
          if (my >= 52 && my <= 74 && mx >= 46 && mx <= 274) {
            profSetRow = 1;
            profSet.freq = (mx < 160) ? 0 : 1;
            click(); return;
          }
          if (my >= 82 && my <= 104 && mx >= 46 && mx <= 274) {
            profSetRow = 2;
            profSet.comm = Math.min(2, Math.max(0, Math.floor((mx - 48) / (224 / 3))));
            click(); return;
          }
          /* 7 o mang xa hoi + nut chu (i) ben canh tieu de */
          for (var sfi = 0; sfi < PROF_SOCIAL_FIELDS.length; sfi++) {
            var sf = PROF_SOCIAL_FIELDS[sfi];
            var sfRow = 3 + Math.floor(sfi / 2);
            var isRight = (sfi % 2 === 1);
            /* Nut (i) ben phai tieu de (my trong [sf.y - 6 .. sf.y + 6]) */
            if (mx >= sf.x + 68 && mx <= sf.x + 106 && my >= sf.y - 6 && my <= sf.y + 6) {
              profSetRow = sfRow;
              profSetCol = isRight ? 3 : 1;
              profSetInfoIdx = sfi;
              click(); return;
            }
            /* O nhap lieu (sf.x .. sf.x + 110, sf.y + 6 .. sf.y + 22) */
            if (mx >= sf.x && mx <= sf.x + 110 && my >= sf.y + 5 && my <= sf.y + 23) {
              profSetRow = sfRow;
              profSetCol = isRight ? 2 : 0;
              click();
              _editProfSocial(sfi);
              return;
            }
          }
          /* Nut Cancel / Update (row 6) */
          if (my >= 194 && my <= 220) {
            if (mx >= 160 && mx <= 215) { profSetRow = 6; profSetCol = 2; activePopup = 'profile'; click(); return; }
            if (mx >= 220 && mx <= 280) { profSetRow = 6; profSetCol = 3; click(); _saveProfileSettings(); return; }
          }
          return;
        }
        if (activePopup === 'profile_post') {
          if (accBusy) return;
          if (my >= 74 && my <= 134) { profPostText = _promptField('Post Update (max 140 chars):', profPostText).slice(0, 140); click(); return; }
          if (my >= 142 && my <= 172) {
            if (mx >= 76 && mx <= 152) { activePopup = 'profile'; click(); return; }
            if (mx >= 166 && mx <= 244) {
              if (!profPostText) profPostText = _promptField('Post Update (max 140 chars):', '').slice(0, 140);
              if (profPostText && window.GDApi && GDApi.uploadAccountComment) {
                accBusy = true;
                GDApi.uploadAccountComment(accLoggedId, accLoggedGjp2, profPostText, function (err) {
                  accBusy = false; activePopup = 'profile'; if (!err) _fetchProfile();
                });
              } else { activePopup = 'profile'; }
              click(); return;
            }
          }
          return;
        }
        if (activePopup === 'account_help') {
          if (my >= 132 && my <= 162) {
            if (mx >= 78 && mx <= 154) { accHelpCol = 0; click(); activePopup = 'account'; return; }
            if (mx >= 166 && mx <= 242) { accHelpCol = 1; click(); _openExternalUrl('https://boomlings.com/database/accounts/accountManagement.php'); activePopup = 'account'; return; }
          }
          return;
        }
        if (activePopup === 'account_login') {
          if (mx >= 2 && mx <= 34 && my >= 2 && my <= 34) { activePopup = 'account'; click(); return; }
          if (mx >= 70 && mx <= 250 && my >= 48 && my <= 72) { accLoginRow = 0; click(); accUser = _promptField('Username:', accUser); return; }
          if (mx >= 70 && mx <= 250 && my >= 86 && my <= 110) { accLoginRow = 1; click(); accPass = _promptField('Password:', accPass); return; }
          if (mx >= 114 && mx <= 206 && my >= 122 && my <= 142) { accLoginRow = 2; click(); _openExternalUrl('https://www.boomlings.com/database/accounts/lostusername.php'); return; }
          if (mx >= 114 && mx <= 206 && my >= 148 && my <= 168) { accLoginRow = 3; click(); _openExternalUrl('https://boomlings.com/database/accounts/lostpassword.php'); return; }
          if (my >= 186 && my <= 214) {
            if (mx >= 88 && mx <= 156) { accLoginRow = 4; accLoginCol = 0; click(); activePopup = 'account'; return; }
            if (mx >= 164 && mx <= 232) { accLoginRow = 4; accLoginCol = 1; click(); _doAccountLogin(); return; }
          }
          return;
        }
        if (activePopup === 'account_register') {
          if (mx >= 2 && mx <= 34 && my >= 2 && my <= 34) { activePopup = 'account'; click(); return; }
          if (mx >= 70 && mx <= 250) {
            if (my >= 42 && my <= 62)  { accRegRow = 0; click(); accUser = _promptField('Username (shown to other players):', accUser); return; }
            if (my >= 72 && my <= 92)  { accRegRow = 1; click(); accPass = _promptField('Password:', accPass); return; }
            if (my >= 102 && my <= 122){ accRegRow = 2; click(); accPass2 = _promptField('Confirm Password:', accPass2); return; }
            if (my >= 132 && my <= 152){ accRegRow = 3; click(); accEmail = _promptField('Email:', accEmail); return; }
            if (my >= 162 && my <= 182){ accRegRow = 4; click(); accEmail2 = _promptField('Verify Email:', accEmail2); return; }
          }
          if (my >= 194 && my <= 220) {
            if (mx >= 88 && mx <= 156) { accRegRow = 5; accRegCol = 0; click(); activePopup = 'account'; return; }
            if (mx >= 164 && mx <= 232) { accRegRow = 5; accRegCol = 1; click(); _doAccountRegister(); return; }
          }
          return;
        }
        if (activePopup === 'support') {
          if (mx >= 2 && mx <= 34 && my >= 2 && my <= 34) { activePopup = 'settings'; click(); return; }
          /* Row 0: Links, Contact, SFX (y: 50..74) */
          if (my >= 50 && my <= 74) {
            if (mx >= 56 && mx <= 118) { supportRow = 0; supportCol = 0; click(); _openExternalUrl('https://www.boomlings.com/FAQ'); return; }
            if (mx >= 129 && mx <= 191) { supportRow = 0; supportCol = 1; click(); _openExternalUrl('mailto:support@robtopgames.com'); return; }
            if (mx >= 202 && mx <= 264) { supportRow = 0; supportCol = 2; click(); _openExternalUrl('https://epicstockmedia.com'); return; }
          }
          /* Row 1: Privacy, ToS (y: 82..106) */
          if (my >= 82 && my <= 106) {
            if (mx >= 92 && mx <= 154) { supportRow = 1; supportCol = 0; click(); _openExternalUrl('https://www.robtopgames.com/privacy'); return; }
            if (mx >= 166 && mx <= 228) { supportRow = 1; supportCol = 1; click(); _openExternalUrl('https://www.robtopgames.com/tos'); return; }
          }
          /* Logo RobTop (y: 118..146) */
          if (mx >= 150 && mx <= 236 && my >= 118 && my <= 146) { click(); _openExternalUrl('https://www.robtopgames.com'); return; }
          /* Logo Cocos2d-x (y: 150..174) */
          if (mx >= 154 && mx <= 236 && my >= 150 && my <= 174) { click(); _openExternalUrl('https://www.cocos2d-x.org'); return; }
          return;
        }
        if (activePopup === 'howto') {
          if (mx >= 12 && mx <= 40 && my >= 10 && my <= 38) { activePopup = 'settings'; click(); return; }
          if (mx >= 236 && mx <= 286 && my >= 162 && my <= 194) {
            click();
            if (howtoPage < 4) howtoPage++;
            else activePopup = 'settings';
          }
          return;
        }
        if (activePopup === 'songs') {
          if (mx <= 34 && my <= 34) { activePopup = 'settings'; click(); return; }
          for (var si = 0; si < 4; si++) {
            var sy = 44 + si * 42;
            if (mx >= 36 && mx <= 284 && my >= sy && my <= sy + 40) {
              var sIdx = songsScroll + si;
              if (sIdx < ((window.OFFICIAL_LEVELS && OFFICIAL_LEVELS.length) || 22)) {
                songSelIdx = sIdx;
                songDetailIdx = sIdx;
                activePopup = 'songdetail';
                click();
              }
              return;
            }
          }
          return;
        }
        if (activePopup === 'songdetail') {
          if (mx >= 12 && mx <= 40 && my >= 10 && my <= 38) { activePopup = 'songs'; click(); return; }
          if (mx >= 78 && mx <= 242 && my >= 88 && my <= 116) {
            var lvM2 = (window.OFFICIAL_LEVELS && OFFICIAL_LEVELS[songDetailIdx]) ? OFFICIAL_LEVELS[songDetailIdx] : null;
            if (lvM2 && lvM2.music && window.AudioManager && AudioManager.playMusic) {
              AudioManager.playMusic(lvM2.music, true);
            }
            click();
            return;
          }
          return;
        }
        return;
      }

      /* Kiem tra click cac nut UI truoc */
      for (var r = 0; r < ROWS.length; r++) {
        var rItems = ROWS[r];
        for (var c = 0; c < rItems.length; c++) {
          var it = rItems[c];
          if (it.key === 'profile' && !accLoggedUser) continue;
          if (mx >= it.x && mx <= it.x + it.w && my >= it.y && my <= it.y + it.h) {
            curRow = r;
            curCol = c;
            activate();
            return;
          }
        }
      }

      /* Kiem tra click cac nut MXH + RobTop + Discord goc duoi trai (MenuLayer::onFacebook..onDiscord) */
      if (mx >= 6 && mx <= 66 && my >= 196 && my <= 232) {
        if (my <= 212) {
          if (mx <= 21) { click(); _openExternalUrl('https://www.facebook.com/geometrydash'); return; }
          if (mx <= 36) { click(); _openExternalUrl('https://twitter.com/robtopgames'); return; }
          if (mx <= 50) { click(); _openExternalUrl('https://www.youtube.com/user/RobTopGames'); return; }
          click(); _openExternalUrl('https://www.twitch.tv/directory/category/geometry-dash'); return;
        } else {
          if (mx <= 50) { click(); _openExternalUrl('https://www.robtopgames.com'); return; }
          click(); _openExternalUrl('https://discord.com/invite/geometrydash'); return;
        }
      }

      /* Kiem tra click trung nhan vat MenuGameLayer::ccTouchBegan (dist <= 28) */
      var px = bgPlayer.x + bgPlayer.size / 2;
      var py = bgPlayer.y + bgPlayer.size / 2;
      var dx = mx - px;
      var dy = my - py;
      if (!bgPlayer.hidden && dx * dx + dy * dy <= 28 * 28) {
        destroyBgPlayer();
      }
    }, false);

    window.addEventListener('wheel', function (e) {
      if (!window.GameManager || !GameManager.getCurrentScene) return;
      if (GameManager.getCurrentScene() !== GC.SCENE_MENU) return;
      if (activePopup === 'stats') {
        if (e.deltaY > 0 && statsScroll < 13) statsScroll++;
        else if (e.deltaY < 0 && statsScroll > 0) statsScroll--;
      } else if (activePopup === 'ach') {
        if (e.deltaY > 0 && achScroll < 7) achScroll++;
        else if (e.deltaY < 0 && achScroll > 0) achScroll--;
      }
    }, false);
  }

  return {
    reset: reset,
    update: update,
    activate: activate,
    getRow: getRow,
    getCol: getCol,
    getRows: getRows,
    getToast: getToast,
    getPulse: getPulse,
    getBgState: getBgState,
    getPopupState: getPopupState,
    getLoggedUser: function () { return accLoggedUser; },
    getAccountInfo: function () {
      return { loggedIn: !!accLoggedUser, userName: accLoggedUser, accountId: accLoggedId, gjp2: accLoggedGjp2, viewedProfile: !!accViewedProfile };
    }
  };
})();

/* MenuSelect -- Man hinh LevelSelectLayer (22 Official Levels + The Tower + Coming Soon = 24 trang) */
window.MenuSelect = (function () {
  var TOTAL_PAGES = 24; /* 0..21: 22 main levels, 22: The Tower, 23: Coming Soon */
  var SLIDE_DUR = 22;   /* 0.36s @60fps truot + overshoot nhe kieu BoomScrollLayer */
  var pageIdx = 0;
  var fromPage = 0;
  var slideDir = 0;
  var slideAge = SLIDE_DUR;
  var toast = null;
  var toastTicks = 0;
  var infoFocus = false;
  var infoOpen = false;

  function open() {
    fromPage = pageIdx;
    slideDir = 0;
    slideAge = SLIDE_DUR;
    toast = null;
    toastTicks = 0;
    infoFocus = false;
    infoOpen = false;
  }

  function _goPage(dir) {
    fromPage = pageIdx;
    pageIdx = (pageIdx + dir + TOTAL_PAGES) % TOTAL_PAGES;
    slideDir = dir;
    slideAge = 0;
  }

  function click() {
    /* Khong phat am thanh khi di chuyen D-Pad hoac mo cac popup phu */
  }

  function playQuitSound() {
    if (window.AudioManager && AudioManager.playSFX) {
      AudioManager.playSFX('quit');
    }
  }

  function startSelectedLevel() {
    if (pageIdx === 22) {
      click();
      if (window.Assets && Assets.ensureTowerSheets) Assets.ensureTowerSheets();
      if (window.MenuTower && MenuTower.open) MenuTower.open();
      if (window.GameManager && GameManager.transitionTo) {
        GameManager.transitionTo(GC.SCENE_TOWER);
      } else if (window.GameManager) {
        GameManager.switchTo(GC.SCENE_TOWER);
      }
      return;
    }
    if (pageIdx > 22) {
      click();
      toast = 'Wait for next update!';
      toastTicks = 90;
      return;
    }
    if (window.AudioManager && AudioManager.playSFX) {
      AudioManager.playSFX('play');
    }
    if (window.Assets && Assets.ensureLevelSheets) Assets.ensureLevelSheets(pageIdx);
    var enterLevel = function () {
      if (window.LevelManager) {
        if (LevelManager.setPracticeMode) LevelManager.setPracticeMode(false);
        if (LevelManager.loadOfficialLevel) LevelManager.loadOfficialLevel(pageIdx);
        if (LevelManager.recordAttempt) LevelManager.recordAttempt(pageIdx);
      }
      if (window.Player && Player.reset) {
        Player.reset(true);
      }
      if (window.AudioManager && AudioManager.stopMusic) AudioManager.stopMusic();
      var meta = (window.LevelManager && LevelManager.getLevelMeta)
        ? LevelManager.getLevelMeta(pageIdx) : null;
      var pStEnt = (window.Player && Player.getState) ? Player.getState() : null;
      if (pStEnt) {
        pStEnt.pendingMusic = { track: (meta && meta.music) ? meta.music : 'StereoMadness.mp3', offset: 0 };
      } else if (window.AudioManager && AudioManager.playMusic) {
        AudioManager.playMusic((meta && meta.music) ? meta.music : 'StereoMadness.mp3', true);
      }
    };
    var goLevel = function () {
      if (window.GameManager && GameManager.transitionTo) {
        GameManager.transitionTo(GC.SCENE_LEVEL, enterLevel);
      } else {
        enterLevel();
        if (window.GameManager && GameManager.switchTo) {
          GameManager.switchTo(GC.SCENE_LEVEL);
        }
      }
    };
    if (window.LevelManager && LevelManager.loadLevelAsync) {
      LevelManager.loadLevelAsync(pageIdx, goLevel);
    } else {
      goLevel();
    }
  }

  function update() {
    if (!window.Input) return;
    if (slideAge < SLIDE_DUR) slideAge++;
    if (toastTicks > 0) {
      toastTicks--;
      if (toastTicks === 0) toast = null;
    }

    if (infoOpen) {
      if (Input.isPressed(Input.KEY_BACK) || Input.isJumpPressed()) {
        infoOpen = false;
      }
      return;
    }

    if (Input.isPressed(Input.KEY_BACK)) {
      playQuitSound();
      if (window.GameManager && GameManager.transitionTo) {
        GameManager.transitionTo(GC.SCENE_MENU);
      } else if (window.GameManager) {
        GameManager.switchTo(GC.SCENE_MENU);
      }
      return;
    }

    if (Input.isPressed(Input.KEY_UP)) {
      infoFocus = true;
    } else if (Input.isPressed(Input.KEY_DOWN)) {
      infoFocus = false;
    } else if (Input.isPressed(Input.KEY_LEFT)) {
      _goPage(-1);
      click();
    } else if (Input.isPressed(Input.KEY_RIGHT)) {
      _goPage(1);
      click();
    } else if (Input.isJumpPressed()) {
      if (infoFocus) {
        if (pageIdx < 22) infoOpen = true;
      } else {
        startSelectedLevel();
      }
    }
  }

  /* Ho tro Click chuot / Touch trong man hinh LevelSelectLayer */
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('mousedown', function (e) {
      if (!window.GameManager || !GameManager.getCurrentScene) return;
      if (GameManager.getCurrentScene() !== GC.SCENE_SELECT) return;
      var cv = document.getElementById('gameCanvas') || document.getElementById('game-canvas');
      if (!cv) return;
      var rect = cv.getBoundingClientRect();
      if (!rect || !rect.width || !rect.height) return;
      var mx = (e.clientX - rect.left) * (320 / rect.width);
      var my = (e.clientY - rect.top) * (240 / rect.height);

      if (infoOpen) {
        /* Click nut OK (x: 120..200, y: 158..190) hoac ngoai khung de dong Level Stats */
        if ((mx >= 120 && mx <= 200 && my >= 158 && my <= 190) ||
            mx < 52 || mx > 268 || my < 38 || my > 202) {
          infoOpen = false;
        }
        return;
      }

      /* Nut (i) Info goc tren phai (x: 288..320, y: 0..32) */
      if (mx >= 288 && mx <= 320 && my >= 0 && my <= 32) {
        if (pageIdx < 22) {
          infoFocus = true;
          infoOpen = true;
        }
        return;
      }

      /* Nut mui ten Back goc tren trai (x: 0..34, y: 0..34) */
      if (mx >= 0 && mx <= 34 && my >= 0 && my <= 34) {
        playQuitSound();
        if (window.GameManager && GameManager.transitionTo) {
          GameManager.transitionTo(GC.SCENE_MENU);
        } else if (window.GameManager) {
          GameManager.switchTo(GC.SCENE_MENU);
        }
        return;
      }
      /* Mui ten trai (x: 2..36, y: 96..144) */
      if (mx >= 2 && mx <= 36 && my >= 96 && my <= 144) {
        _goPage(-1);
        return;
      }
      /* Mui ten phai (x: 284..318, y: 96..144) */
      if (mx >= 284 && mx <= 318 && my >= 96 && my <= 144) {
        _goPage(1);
        return;
      }
      /* The Level o giua (x: 50..270, y: 36..116) */
      if (mx >= 50 && mx <= 270 && my >= 36 && my <= 116) {
        startSelectedLevel();
      }
    }, false);
  }

  return {
    open: open,
    update: update,
    getPage: function () { return pageIdx; },
    getTotalPages: function () { return TOTAL_PAGES; },
    getSlideState: function () {
      return {
        page: pageIdx,
        fromPage: fromPage,
        dir: slideDir,
        t: (slideAge < SLIDE_DUR) ? (slideAge / SLIDE_DUR) : 1
      };
    },
    getSlideOffset: function () { return 0; },
    isInfoFocused: function () { return infoFocus; },
    isInfoOpen: function () { return infoOpen; },
    getToast: function () { return toast; }
  };
})();

/* MenuPause -- Giao dien PauseLayer (khi nhan Back trong luc choi) */
window.MenuPause = (function () {
  var curRow = 1; /* 0: Settings Gear, 1: 4 Main Buttons, 2: Music/SFX Sliders */
  var curCol = 1; /* Mac dinh chon nut Play/Resume (GJ_playBtn2_001.png) */

  /* Pause Settings (GameOptionsLayer) */
  var settingsOpen = false;
  var optCol = 0; /* 0: cot trai, 1: cot phai */
  var optRow = 0; /* 0..5 cot trai, 0..4 cot phai, 6: nut UI duoi */
  var optToast = '';
  var optToastTick = 0;

  var GAME_OPTIONS_DEF = [
    { key: 'autoRetry',         label: 'Auto-Retry',         col: 0, row: 0, def: true },
    { key: 'showProgressBar',   label: 'Show Progress Bar',  col: 0, row: 1, def: false },
    { key: 'showTime',          label: 'Show Time',          col: 0, row: 2, def: false },
    { key: 'showInfoLabel',     label: 'Show Info Label',    col: 0, row: 3, def: false },
    { key: 'showHitboxes',      label: 'Show Hitboxes',      col: 0, row: 4, def: false, info: 'Shows hitboxes while in practice mode.' },
    { key: 'practiceMusicSync', label: 'Practice Music Sync',col: 0, row: 5, def: false },
    { key: 'autoCheckpoints',   label: 'Auto-Checkpoints',   col: 1, row: 0, def: true },
    { key: 'showPercentage',    label: 'Show Percentage',    col: 1, row: 1, def: false },
    { key: 'audioVisualizer',   label: 'Audio Visualizer',   col: 1, row: 2, def: false },
    { key: 'disableCheckpoints',label: 'Disable Checkpoints',col: 1, row: 3, def: false },
    { key: 'hitboxOnDeath',     label: 'Hitbox On Death',    col: 1, row: 4, def: false, info: 'Shows hitboxes upon death.' }
  ];

  var _optsCache = null;

  function _loadOpts() {
    if (_optsCache) return _optsCache;
    var s = (window.Storage && Storage.getSettings) ? (Storage.getSettings() || {}) : {};
    var res = {};
    for (var i = 0; i < GAME_OPTIONS_DEF.length; i++) {
      var d = GAME_OPTIONS_DEF[i];
      res[d.key] = (s[d.key] !== undefined) ? !!s[d.key] : d.def;
    }
    _optsCache = res;
    return _optsCache;
  }

  function getOption(key) {
    var o = _loadOpts();
    if (o.hasOwnProperty(key)) return !!o[key];
    var s = (window.Storage && Storage.getSettings) ? (Storage.getSettings() || {}) : {};
    return !!s[key];
  }

  function toggleOption(key) {
    var o = _loadOpts();
    o[key] = !o[key];
    if (window.Storage && Storage.getSettings && Storage.saveSettings) {
      var s = Storage.getSettings() || {};
      s[key] = o[key];
      Storage.saveSettings(s);
    }
    return o[key];
  }

  function _showOptToast(msg) {
    optToast = msg || '';
    optToastTick = 120;
  }

  function open() {
    curRow = 1;
    curCol = 1;
    settingsOpen = false;
    optCol = 0;
    optRow = 0;
    optToast = '';
    optToastTick = 0;
    _loadOpts();
  }

  function click() {
    /* Khong phat am thanh khi di chuyen D-Pad hoac mo cac popup phu */
  }

  function playQuitSound() {
    if (window.AudioManager && AudioManager.playSFX) {
      AudioManager.playSFX('quit');
    }
  }

  function resumeGame() {
    click();
    if (window.Input && Input.suppressJumpUntilRelease) Input.suppressJumpUntilRelease();
    if (window.Player && Player.hold) Player.hold(false);
    if (window.GameManager) GameManager.switchTo(GC.SCENE_LEVEL);
    if (window.AudioManager) {
      if (window.LevelManager && LevelManager.isPracticeMode && LevelManager.isPracticeMode() && LevelManager.getCurrentLevel) {
        var useSync = getOption('practiceMusicSync');
        var m = LevelManager.getCurrentLevel();
        if (useSync && m && m.music && AudioManager.playMusic) {
          AudioManager.playMusic(m.music, false);
        } else if (!useSync && AudioManager.playMusic) {
          AudioManager.playMusic('practice', false);
        }
      } else if (AudioManager.resumeMusic) {
        AudioManager.resumeMusic();
      }
    }
  }

  function restartLevel() {
    click();
    if (window.Input && Input.suppressJumpUntilRelease) Input.suppressJumpUntilRelease();
    if (window.Player && Player.hold) Player.hold(false);
    if (window.Player) Player.reset(false);
    if (window.LevelManager && LevelManager.recordAttempt) {
      LevelManager.recordAttempt();
    }
    if (window.LevelManager && LevelManager.resetTriggerStates) {
      LevelManager.resetTriggerStates();
    }
    if (window.GameManager) GameManager.switchTo(GC.SCENE_LEVEL);
    if (window.AudioManager && window.LevelManager && LevelManager.getCurrentLevel) {
      var isPrac = LevelManager.isPracticeMode && LevelManager.isPracticeMode();
      var m = LevelManager.getCurrentLevel();
      var mOff = (m && m.songOffset) || 0;
      if (isPrac) {
        var useSync = getOption('practiceMusicSync');
        if (useSync && m && m.music) AudioManager.playMusic(m.music, true, mOff);
        else AudioManager.playMusic('practice', false);
      } else {
        if (m && m.music) AudioManager.playMusic(m.music, true, mOff);
      }
    }
  }

  function togglePractice() {
    var nextPrac = false;
    if (window.LevelManager && LevelManager.setPracticeMode && LevelManager.isPracticeMode) {
      nextPrac = !LevelManager.isPracticeMode();
      LevelManager.setPracticeMode(nextPrac);
    }
    /* Khi dang choi do o Normal Mode ma bat Practice Mode -> tiep tuc chay ngay tu cho do (khong reset ve 0%) */
    var pSt = (window.Player && Player.getState) ? Player.getState() : null;
    if (nextPrac && pSt && pSt.alive && !pSt.finished) {
      var curCamX = (window.Camera && Camera.getX) ? Camera.getX() : 0;
      if (curCamX > 16 && window.LevelManager && LevelManager.markCheckpoint) {
        LevelManager.markCheckpoint();
      }
      resumeGame();
      return;
    }
    restartLevel();
  }

  function exitToSelect() {
    playQuitSound();
    var curMeta = (window.LevelManager && LevelManager.getCurrentLevel) ? LevelManager.getCurrentLevel() : null;
    var isOnline = (window.LevelManager && LevelManager.getCurrentIndex && LevelManager.getCurrentIndex() === -1);
    var targetScene = (curMeta && curMeta.returnScene) ? curMeta.returnScene : (isOnline ? GC.SCENE_LEVEL_INFO : GC.SCENE_SELECT);
    var doExit = function () {
      if (window.LevelManager && LevelManager.setPracticeMode) {
        LevelManager.setPracticeMode(false);
      }
      if (window.Player) Player.reset(true);
      if (!isOnline && window.MenuSelect && MenuSelect.open) MenuSelect.open();
      if (window.AudioManager && AudioManager.playMusic) AudioManager.playMusic('menu');
      if (window.KaiAds && KaiAds.onSession) {
        try { KaiAds.onSession(); } catch (eAdE) {}
      }
    };
    if (window.GameManager && GameManager.transitionTo) {
      GameManager.transitionTo(targetScene, doExit);
    } else {
      doExit();
      if (window.GameManager) GameManager.switchTo(targetScene);
    }
  }

  function activate() {
    if (curRow === 0) {
      settingsOpen = true;
      optCol = 0;
      optRow = 0;
      optToast = '';
      optToastTick = 0;
      click();
      return;
    }
    if (curRow === 1) {
      if (curCol === 0) togglePractice();
      else if (curCol === 1) resumeGame();
      else if (curCol === 2) exitToSelect();
      else if (curCol === 3) restartLevel();
      return;
    }
    if (curRow === 2) {
      if (window.AudioManager) {
        if (curCol === 0 && AudioManager.getMusicVolume && AudioManager.setMusicVolume) {
          var mv = AudioManager.getMusicVolume();
          var nextMv = (mv > 0.75) ? 0.5 : ((mv > 0.1) ? 0.0 : 1.0);
          AudioManager.setMusicVolume(nextMv);
          click();
        } else if (curCol === 1 && AudioManager.getSfxVolume && AudioManager.setSfxVolume) {
          var sv = AudioManager.getSfxVolume();
          var nextSv = (sv > 0.75) ? 0.5 : ((sv > 0.1) ? 0.0 : 1.0);
          AudioManager.setSfxVolume(nextSv);
          click();
        }
      }
    }
  }

  function _findOpt(col, row) {
    for (var i = 0; i < GAME_OPTIONS_DEF.length; i++) {
      if (GAME_OPTIONS_DEF[i].col === col && GAME_OPTIONS_DEF[i].row === row) return GAME_OPTIONS_DEF[i];
    }
    return null;
  }

  function _updateSettingsPopup() {
    if (optToastTick > 0) {
      optToastTick--;
      if (optToastTick <= 0) optToast = '';
    }
    if (Input.isPressed(Input.KEY_BACK)) {
      settingsOpen = false;
      click();
      return;
    }
    var maxRow = (optCol === 0) ? 6 : 6;
    if (Input.isPressed(Input.KEY_UP)) {
      if (optRow === 6) optRow = (optCol === 0) ? 5 : 4;
      else if (optRow > 0) optRow--;
      else optRow = 6;
      click();
    } else if (Input.isPressed(Input.KEY_DOWN)) {
      if (optRow === 6) optRow = 0;
      else if ((optCol === 0 && optRow >= 5) || (optCol === 1 && optRow >= 4)) optRow = 6;
      else optRow++;
      click();
    } else if (Input.isPressed(Input.KEY_LEFT) || Input.isPressed(Input.KEY_RIGHT)) {
      optCol = 1 - optCol;
      if (optCol === 1 && optRow === 5) optRow = 4;
      click();
    } else if (Input.isJumpPressed()) {
      if (optRow === 6) {
        _showOptToast(optCol === 0 ? 'Platformer UI: Classic mode active' : 'Practice UI: 4/Z Place, 6/X Remove');
      } else {
        var opt = _findOpt(optCol, optRow);
        if (opt) {
          var v = toggleOption(opt.key);
          if (opt.key === 'practiceMusicSync' && window.LevelManager && LevelManager.isPracticeMode && LevelManager.isPracticeMode()) {
            _showOptToast(v ? 'Practice Music Sync: ON' : 'Practice Music Sync: OFF');
          }
        }
      }
      click();
    }
  }

  function update() {
    if (!window.Input) return;

    if (settingsOpen) {
      _updateSettingsPopup();
      return;
    }

    if (Input.isPressed(Input.KEY_BACK)) {
      resumeGame();
      return;
    }

    if (Input.isPressed(Input.KEY_LEFT)) {
      if (curRow === 1) {
        curCol = (curCol + 3) % 4;
        click();
      } else if (curRow === 2) {
        if (window.AudioManager) {
          if (curCol === 0 && AudioManager.getMusicVolume && AudioManager.setMusicVolume) {
            AudioManager.setMusicVolume(Math.max(0, AudioManager.getMusicVolume() - 0.1));
          } else if (curCol === 1 && AudioManager.getSfxVolume && AudioManager.setSfxVolume) {
            AudioManager.setSfxVolume(Math.max(0, AudioManager.getSfxVolume() - 0.1));
          }
        }
        click();
      }
    } else if (Input.isPressed(Input.KEY_RIGHT)) {
      if (curRow === 1) {
        curCol = (curCol + 1) % 4;
        click();
      } else if (curRow === 2) {
        if (window.AudioManager) {
          if (curCol === 0 && AudioManager.getMusicVolume && AudioManager.setMusicVolume) {
            AudioManager.setMusicVolume(Math.min(1, AudioManager.getMusicVolume() + 0.1));
          } else if (curCol === 1 && AudioManager.getSfxVolume && AudioManager.setSfxVolume) {
            AudioManager.setSfxVolume(Math.min(1, AudioManager.getSfxVolume() + 0.1));
          }
        }
        click();
      }
    } else if (Input.isPressed(Input.KEY_UP)) {
      if (curRow === 2) {
        curRow = 1;
        curCol = (curCol === 0) ? 1 : 2;
        click();
      } else if (curRow === 1) {
        curRow = 0;
        curCol = 0;
        click();
      }
    } else if (Input.isPressed(Input.KEY_DOWN)) {
      if (curRow === 0) {
        curRow = 1;
        curCol = 1;
        click();
      } else if (curRow === 1) {
        curRow = 2;
        curCol = (curCol < 2) ? 0 : 1;
        click();
      }
    } else if (Input.isJumpPressed()) {
      activate();
    }
  }

  /* Click chuot / Touch trong PauseLayer */
  if (typeof window !== 'undefined' && window.addEventListener) {
    var _onPausePointer = function (clientX, clientY) {
      if (!window.GameManager || !GameManager.getCurrentScene) return;
      if (GameManager.getCurrentScene() !== GC.SCENE_PAUSE) return;
      var cv = document.getElementById('gameCanvas') || document.getElementById('game-canvas');
      if (!cv) return;
      var rect = cv.getBoundingClientRect();
      if (!rect || !rect.width || !rect.height) return;
      var mx = (clientX - rect.left) * (320 / rect.width);
      var my = (clientY - rect.top) * (240 / rect.height);

      if (settingsOpen) {
        /* Nut X dong popup Settings (goc trai tren: 10, 6, 26, 26) */
        if (mx >= 6 && mx <= 38 && my >= 2 && my <= 34) {
          settingsOpen = false;
          click();
          return;
        }
        /* Click ra ngoai khung popup -> dong */
        if (mx < 18 || mx > 302 || my < 14 || my > 226) {
          settingsOpen = false;
          click();
          return;
        }
        /* Icon (i) canh Show Hitboxes / Hitbox On Death */
        if (my >= 134 && my <= 156) {
          if (mx >= 20 && mx <= 34) {
            _showOptToast('Shows hitboxes while in practice mode.');
            return;
          }
          if (mx >= 158 && mx <= 172) {
            _showOptToast('Shows hitboxes upon death.');
            return;
          }
        }
        /* 11 checkboxes */
        for (var oi = 0; oi < GAME_OPTIONS_DEF.length; oi++) {
          var od = GAME_OPTIONS_DEF[oi];
          var ox = (od.col === 0) ? 28 : 166;
          var oy = 27 + od.row * 26;
          if (mx >= ox - 2 && mx <= ox + 126 && my >= oy - 2 && my <= oy + 22) {
            optCol = od.col;
            optRow = od.row;
            toggleOption(od.key);
            click();
            return;
          }
        }
        /* 2 nut duoi: Platformer UI & Practice UI */
        if (my >= 188 && my <= 216) {
          if (mx >= 46 && mx <= 148) {
            optCol = 0; optRow = 6;
            _showOptToast('Platformer UI: Classic mode active');
            click();
            return;
          }
          if (mx >= 172 && mx <= 274) {
            optCol = 1; optRow = 6;
            _showOptToast('Practice UI: 4/Z Place, 6/X Remove');
            click();
            return;
          }
        }
        return;
      }

      /* Nut Settings Gear goc phai tren (286..310, 12..36) */
      if (mx >= 278 && mx <= 316 && my >= 6 && my <= 40) {
        curRow = 0;
        curCol = 0;
        activate();
        return;
      }

      /* 4 nut tron giua */
      var pBtns = [
        { x: 65,  y: 122, w: 36, h: 36, col: 0 },
        { x: 113, y: 116, w: 47, h: 47, col: 1 },
        { x: 172, y: 122, w: 36, h: 36, col: 2 },
        { x: 220, y: 122, w: 36, h: 36, col: 3 }
      ];
      for (var i = 0; i < pBtns.length; i++) {
        var b = pBtns[i];
        if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
          curRow = 1;
          curCol = b.col;
          activate();
          return;
        }
      }
      /* Thanh truot Music (x: 40..155, y: 188..212) */
      if (my >= 186 && my <= 214) {
        if (mx >= 40 && mx <= 156) {
          curRow = 2;
          curCol = 0;
          var mv = Math.max(0, Math.min(1, (mx - 49) / 96));
          if (window.AudioManager && AudioManager.setMusicVolume) AudioManager.setMusicVolume(mv);
          click();
          return;
        }
        if (mx >= 166 && mx <= 282) {
          curRow = 2;
          curCol = 1;
          var sv = Math.max(0, Math.min(1, (mx - 175) / 96));
          if (window.AudioManager && AudioManager.setSfxVolume) AudioManager.setSfxVolume(sv);
          click();
          return;
        }
      }
    };
    window.addEventListener('mousedown', function (e) {
      _onPausePointer(e.clientX, e.clientY);
    }, false);
    window.addEventListener('touchstart', function (e) {
      if (!window.GameManager || !GameManager.getCurrentScene) return;
      if (GameManager.getCurrentScene() !== GC.SCENE_PAUSE) return;
      if (e.touches && e.touches.length > 0) {
        if (e.preventDefault) e.preventDefault();
        _onPausePointer(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, false);
  }

  return {
    open: open,
    update: update,
    getRow: function () { return curRow; },
    getCol: function () { return curCol; },
    isSettingsOpen: function () { return settingsOpen; },
    getSettingsState: function () {
      return {
        open: settingsOpen,
        col: optCol,
        row: optRow,
        toast: optToast,
        defs: GAME_OPTIONS_DEF,
        opts: _loadOpts()
      };
    },
    getOption: getOption,
    reloadOptions: function () { _optsCache = null; return _loadOpts(); }
  };
})();

/* ================================================================ */
/*  MenuGarage -- Man hinh Character Select (GJGarageLayer)         */
/* ================================================================ */
window.MenuGarage = (function () {
  /* Bang mau CharacterColorPage (8 nhom 4x3 + 4 xanh duong them + 7 xam/trang/den) */
  var COLOR_GROUPS = [
    /* Row 0, Col 0: Reds */
    ['#ffcccc', '#ff7d7d', '#ff4040', '#ff0000',
     '#960000', '#780000', '#5a0000', '#3c0000',
     '#b4005a', '#965a5a', '#784646', '#5a3232'],
    /* Row 0, Col 1: Oranges / Browns */
    ['#ffbe7d', '#ff9632', '#ff7d00', '#ff4600',
     '#c84b00', '#b46e46', '#965028', '#6e3c1e',
     '#a03c00', '#8c5028', '#643214', '#46230a'],
    /* Row 0, Col 2: Yellows / Golds */
    ['#ffffb4', '#ffff7d', '#ffff00', '#7d7d00',
     '#ffe696', '#ffbe00', '#b47d00', '#6e4b1e',
     '#d2a064', '#aa7d46', '#825a28', '#5a3c1e'],
    /* Row 0, Col 3: Greens */
    ['#b4ff96', '#7dff7d', '#7dff00', '#00ff00',
     '#d2ff32', '#64b400', '#5a9600', '#00c864',
     '#00ff7d', '#00b400', '#007d00', '#004b00'],
    /* Row 1, Col 0: Teals / Cyans */
    ['#b4ffe6', '#7dffbe', '#00ff96', '#00ffff',
     '#64ff96', '#32b482', '#3c8278', '#285a50',
     '#00a064', '#007864', '#005a5a', '#004646'],
    /* Row 1, Col 1: Blues (4x4 = 16 mau) */
    ['#96ffff', '#32c8ff', '#007dff', '#0000ff',
     '#0064c8', '#0000aa', '#00007d', '#000046',
     '#1e6496', '#1e4678', '#14325a', '#0a233c',
     '#64b4ff', '#6482aa', '#50648c', '#3c4b6e'],
    /* Row 1, Col 2: Purples */
    ['#c8b4ff', '#967dff', '#7d00ff', '#6400b4',
     '#be7dff', '#7d32c8', '#5a1e96', '#3c0a6e',
     '#645096', '#5a3c78', '#462864', '#2d1446'],
    /* Row 1, Col 3: Magentas / Pinks */
    ['#ffb4ff', '#ff007d', '#b40064', '#6e0046',
     '#ff00ff', '#c800ff', '#960096', '#5a005a',
     '#ff7dff', '#c850b4', '#963c8c', '#5a235a']
  ];
  var GRAY_COLORS = ['#ffffff', '#d2d2d2', '#a0a0a0', '#787878', '#505050', '#2d2d2d', '#000000'];

  /* Danh sach phang tat ca mau de dinh chi so & luu tru */
  var ALL_COLORS = [];
  (function _buildAllColors() {
    for (var gi = 0; gi < COLOR_GROUPS.length; gi++) {
      for (var ci = 0; ci < COLOR_GROUPS[gi].length; ci++) {
        ALL_COLORS.push(COLOR_GROUPS[gi][ci]);
      }
    }
    for (var gsi = 0; gsi < GRAY_COLORS.length; gsi++) {
      ALL_COLORS.push(GRAY_COLORS[gsi]);
    }
  })();

  /* Chi so mau mac dinh da mo khoa (giong Screenshot 2: 3 mau xanh la + 1 cyan) */
  var DEFAULT_UNLOCKED_HEX = {
    '#7dff00': true, '#00ff00': true, '#00ff7d': true, '#00ffff': true
  };

  function _getCompletedLevelCounts() {
    var norm = 0, prac = 0;
    if (window.LevelManager) {
      for (var i = 0; i < 22; i++) {
        if (LevelManager.getNormalPercent && LevelManager.getNormalPercent(i) >= 100) norm++;
        if (LevelManager.getPracticePercent && LevelManager.getPracticePercent(i) >= 100) prac++;
      }
    }
    return { norm: norm, prac: prac };
  }

  var KIND_TO_TAB = {
    cube: 0, ship: 1, ball: 2, ufo: 3, wave: 4, robot: 5,
    spider: 6, swing: 7, jetpack: 8, trail: 9, streak: 9, explosion: 10, death: 10
  };
  var unlockedIcons = {};  /* "tab_idx" -> true (Shop, Achievements, Chests, Rewards...) */
  var unlockedColors = {}; /* "#rrggbb" -> true */
  var lastUnlockedTab = -1;
  var lastUnlockedIdx = -1;

  function _saveUnlocks() {
    if (window.Storage && Storage.getSettings && Storage.saveSettings) {
      try {
        var s = Storage.getSettings() || {};
        s.garageUnlockedIcons = unlockedIcons;
        s.garageUnlockedColors = unlockedColors;
        Storage.saveSettings(s);
      } catch (e) {}
    }
  }

  function _reloadUnlocksFromStorage() {
    if (!window.Storage || !Storage.getSettings) return;
    try {
      var s = Storage.getSettings();
      if (!s) return;
      if (s.garageUnlockedIcons && typeof s.garageUnlockedIcons === 'object') {
        for (var uk in s.garageUnlockedIcons) {
          if (s.garageUnlockedIcons.hasOwnProperty(uk) && s.garageUnlockedIcons[uk]) unlockedIcons[uk] = true;
        }
      }
      if (s.garageUnlockedColors && typeof s.garageUnlockedColors === 'object') {
        for (var uc in s.garageUnlockedColors) {
          if (s.garageUnlockedColors.hasOwnProperty(uc) && s.garageUnlockedColors[uc]) unlockedColors[uc] = true;
        }
      }
      /* Dong bo them tu followClaimed (Rewards -> Free) */
      if (s.followClaimed && typeof s.followClaimed === 'object') {
        var fMap = {
          youtube: [0, 14], twitter: [1, 2], facebook: [0, 15],
          twitch: [2, 2], discord: [3, 2], reddit: [4, 2]
        };
        for (var fk in fMap) {
          if (s.followClaimed[fk]) unlockedIcons[fMap[fk][0] + '_' + fMap[fk][1]] = true;
        }
      }
      /* Dong bo cac vat pham da mua trong The Shop */
      if (window.MenuShop && MenuShop.syncToGarage) {
        MenuShop.syncToGarage();
      }
    } catch (e) {}
  }

  function unlockIcon(tab, idx, silent) {
    var t = parseInt(tab, 10);
    var i = parseInt(idx, 10);
    if (isNaN(t) || isNaN(i) || t < 0 || i < 0) return false;
    var key = t + '_' + i;
    var isNew = !unlockedIcons[key];
    if (isNew) {
      unlockedIcons[key] = true;
      _saveUnlocks();
      if (!silent) {
        lastUnlockedTab = t;
        lastUnlockedIdx = i;
      }
    }
    return true;
  }

  function unlockByKind(kind, variant, silent) {
    var k = String(kind || 'cube').toLowerCase();
    if (k === 'color' || k === 'col1' || k === 'col2') return unlockColor(variant);
    var tab = KIND_TO_TAB[k];
    if (tab === undefined) tab = 0;
    return unlockIcon(tab, variant, silent);
  }

  function unlockColor(hex) {
    if (!hex) return false;
    var h = String(hex).toLowerCase();
    if (!unlockedColors[h]) {
      unlockedColors[h] = true;
      _saveUnlocks();
    }
    return true;
  }

  function isIconUnlocked(tab, idx) {
    if (unlockedIcons[tab + '_' + idx]) return true;
    if (tab === 0) {
      if (idx < 4) return true;
      /* Cube 5..26 (idx 4..25) mo khoa khi hoan thanh 22 level chinh thuc o che do Normal */
      if (idx >= 4 && idx <= 25 && window.LevelManager && LevelManager.getNormalPercent) {
        if (LevelManager.getNormalPercent(idx - 4) >= 100) return true;
      }
      /* Thanh tuu cot moc (Stars / Coins / Jumps / Demons) */
      if (window.Storage && Storage.getStats) {
        var stg = Storage.getStats() || {};
        if (idx === 1 && (stg.stars || 0) >= 15) return true;
        if (idx === 2 && (stg.stars || 0) >= 50) return true;
        if (idx === 3 && (stg.stars || 0) >= 100) return true;
        if (idx === 10 && (stg.coins || 0) >= 10) return true;
        if (idx === 11 && (stg.coins || 0) >= 30) return true;
        if (idx === 12 && (stg.jumps || 0) >= 1000) return true;
        if (idx === 13 && (stg.jumps || 0) >= 5000) return true;
        if (idx === 9 && (stg.demons || 0) >= 1) return true;
        if (idx === 8 && (stg.demons || 0) >= 3) return true;
      }
      return false;
    }
    if (idx === 0) return true;
    return false;
  }

  function isColorUnlocked(hex) {
    if (!hex) return false;
    var h = String(hex).toLowerCase();
    if (DEFAULT_UNLOCKED_HEX[h] || unlockedColors[h]) return true;
    var cnt = _getCompletedLevelCounts();
    var totalUnlocks = cnt.prac * 4 + cnt.norm * 2;
    if (totalUnlocks <= 0) return false;
    var pos = ALL_COLORS.indexOf(h);
    return pos >= 0 && pos < totalUnlocks;
  }

  var TOTAL_PAGES = 14;
  var TOTAL_TABS = 11;
  var tabIdx = 0;
  var pageIdx = 0;
  var selByTab = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  var col1Hex = '#7dff00';
  var col2Hex = '#00ffff';
  var glowHex = '#00ffff';
  var glowOn = false;
  var playerName = 'Player';
  var subPopup = null; /* null | 'color' | 'shards' */
  var colorTab = 0;    /* 0: COL1, 1: COL2, 2: GLOW */
  var colorCursor = 38; /* tro vao #7dff00 mac dinh */
  var shardsPage = 0;  /* 0: Fire/Ice/Poison, 1: Shadow/Lava/Bonus */

  (function _loadGarage() {
    if (window.Storage && Storage.getSettings) {
      try {
        var s = Storage.getSettings();
        if (s) {
          if (s.garageSelByTab && s.garageSelByTab.length === 11) selByTab = s.garageSelByTab.slice(0);
          if (s.garageCol1) col1Hex = s.garageCol1;
          if (s.garageCol2) col2Hex = s.garageCol2;
          if (s.garageGlow) glowHex = s.garageGlow;
          if (typeof s.garageGlowOn === 'boolean') glowOn = s.garageGlowOn;
          if (s.playerName && String(s.playerName).trim()) playerName = String(s.playerName).trim().slice(0, 16);
          if (s.garageUnlockedIcons && typeof s.garageUnlockedIcons === 'object') {
            for (var uk in s.garageUnlockedIcons) {
              if (s.garageUnlockedIcons.hasOwnProperty(uk) && s.garageUnlockedIcons[uk]) unlockedIcons[uk] = true;
            }
          }
          if (s.garageUnlockedColors && typeof s.garageUnlockedColors === 'object') {
            for (var uc in s.garageUnlockedColors) {
              if (s.garageUnlockedColors.hasOwnProperty(uc) && s.garageUnlockedColors[uc]) unlockedColors[uc] = true;
            }
          }
        }
      } catch (e) {}
    }
  })();

  function _saveGarage() {
    if (window.Storage && Storage.getSettings && Storage.saveSettings) {
      try {
        var s = Storage.getSettings() || {};
        s.garageSelByTab = selByTab.slice(0);
        s.garageCol1 = col1Hex;
        s.garageCol2 = col2Hex;
        s.garageGlow = glowHex;
        s.garageGlowOn = glowOn;
        s.playerName = playerName;
        Storage.saveSettings(s);
      } catch (e) {}
    }
  }

  function _isAccountSignedIn() {
    return !!(window.MenuHome && MenuHome.getAccountInfo && MenuHome.getAccountInfo().loggedIn);
  }

  function _promptChangeName() {
    if (_isAccountSignedIn()) return; /* Da dang nhap tai khoan -> khoa sua ten o Garage giong GD goc */
    _playQuit();
    try {
      var res = window.prompt("What's your name?", playerName);
      if (res !== null) {
        var clean = String(res).trim().slice(0, 16);
        playerName = clean || 'Player';
        _saveGarage();
        _say('Name: ' + playerName);
      }
    } catch (e) {}
  }

  var focusArea = 'grid'; /* 'shop' | 'shards' | 'paint' | 'tabs' | 'grid' */
  var gridRow = 0;
  var gridCol = 0;
  var toast = null;
  var toastTicks = 0;

  function _syncCursorToSelected() {
    var curSel = selByTab[tabIdx] || 0;
    pageIdx = Math.min(TOTAL_PAGES - 1, Math.floor(curSel / 36));
    var localS = curSel % 36;
    gridRow = Math.floor(localS / 12);
    gridCol = localS % 12;
  }

  function open(keepTab) {
    _reloadUnlocksFromStorage();
    subPopup = null;
    focusArea = 'grid';
    if (lastUnlockedTab >= 0 && lastUnlockedIdx >= 0) {
      tabIdx = lastUnlockedTab;
      pageIdx = Math.min(TOTAL_PAGES - 1, Math.floor(lastUnlockedIdx / 36));
      var localI = lastUnlockedIdx % 36;
      gridRow = Math.floor(localI / 12);
      gridCol = localI % 12;
      toast = 'New icon unlocked!';
      toastTicks = 110;
      lastUnlockedTab = -1;
      lastUnlockedIdx = -1;
    } else {
      if (!keepTab) tabIdx = 0;
      _syncCursorToSelected();
      toast = null;
      toastTicks = 0;
    }
    if (window.Assets && Assets.ensureGarageSheets) Assets.ensureGarageSheets(tabIdx);
  }

  function _playQuit() {
    if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('quit');
  }

  function _say(msg) {
    toast = msg;
    toastTicks = 110;
  }

  function _enterShop() {
    _playQuit();
    /* GJGarageLayer::onShop -> CCTransitionMoveInT(0.5s) + CCEaseBounceOut (roi tu tren xuong va nay nhanh) */
    if (window.MenuShop && MenuShop.open) MenuShop.open();
    if (window.GameManager && GameManager.switchTo) GameManager.switchTo(GC.SCENE_SHOP);
  }

  function _exitGarage() {
    _playQuit();
    if (window.GameManager && GameManager.transitionTo) {
      GameManager.transitionTo(GC.SCENE_MENU);
    } else if (window.GameManager) {
      GameManager.switchTo(GC.SCENE_MENU);
    }
  }

  function _activateGrid(r, c) {
    var idx = pageIdx * 36 + r * 12 + c;
    if (isIconUnlocked(tabIdx, idx)) {
      selByTab[tabIdx] = idx;
      _saveGarage();
      _say('Icon ' + (idx + 1) + ' equipped!');
    } else if (tabIdx === 0 && idx >= 4 && idx <= 13) {
      var lvMeta = (window.OFFICIAL_LEVELS && OFFICIAL_LEVELS[idx - 4]) ? OFFICIAL_LEVELS[idx - 4] : null;
      _say('Complete ' + (lvMeta ? lvMeta.name : ('Level ' + (idx - 3))) + '!');
    } else {
      _say('Complete achievements to unlock!');
    }
  }

  function _pickColorHex(hex) {
    if (!isColorUnlocked(hex)) {
      _say('Complete Practice mode to unlock!');
      return;
    }
    if (colorTab === 0) col1Hex = hex;
    else if (colorTab === 1) col2Hex = hex;
    else { glowHex = hex; glowOn = true; }
    _saveGarage();
  }

  function update() {
    if (toastTicks > 0) {
      toastTicks--;
      if (toastTicks === 0) toast = null;
    }
    if (!window.Input) return;

    /* Khi dang mo popup Color Select hoac Shards of Power */
    if (subPopup === 'color') {
      if (Input.isPressed(Input.KEY_BACK)) {
        _playQuit();
        subPopup = null;
        return;
      }
      if (Input.isPressed(Input.KEY_LEFT)) {
        colorCursor = (colorCursor - 1 + ALL_COLORS.length) % ALL_COLORS.length;
      } else if (Input.isPressed(Input.KEY_RIGHT)) {
        colorCursor = (colorCursor + 1) % ALL_COLORS.length;
      } else if (Input.isPressed(Input.KEY_UP)) {
        colorTab = (colorTab + 2) % 3;
      } else if (Input.isPressed(Input.KEY_DOWN)) {
        colorTab = (colorTab + 1) % 3;
      } else if (Input.isJumpPressed()) {
        _pickColorHex(ALL_COLORS[colorCursor]);
      }
      return;
    }
    if (subPopup === 'shards') {
      if (Input.isPressed(Input.KEY_BACK)) {
        _playQuit();
        subPopup = null;
        return;
      }
      if (Input.isPressed(Input.KEY_LEFT) || Input.isPressed(Input.KEY_RIGHT)) {
        shardsPage = 1 - shardsPage;
      }
      return;
    }

    if (Input.isPressed(Input.KEY_BACK)) {
      _exitGarage();
      return;
    }

    if (focusArea === 'shop') {
      if (Input.isPressed(Input.KEY_RIGHT)) { focusArea = _isAccountSignedIn() ? 'tabs' : 'name'; }
      else if (Input.isPressed(Input.KEY_DOWN)) { focusArea = 'shards'; }
      else if (Input.isJumpPressed()) { _enterShop(); }
      return;
    }

    if (focusArea === 'name') {
      if (_isAccountSignedIn()) { focusArea = 'tabs'; return; }
      if (Input.isPressed(Input.KEY_LEFT)) { focusArea = 'shop'; }
      else if (Input.isPressed(Input.KEY_DOWN)) { focusArea = 'tabs'; }
      else if (Input.isJumpPressed()) { _promptChangeName(); }
      return;
    }

    if (focusArea === 'shards') {
      if (Input.isPressed(Input.KEY_UP)) { focusArea = 'shop'; }
      else if (Input.isPressed(Input.KEY_DOWN)) { focusArea = 'paint'; }
      else if (Input.isPressed(Input.KEY_RIGHT)) { focusArea = 'tabs'; }
      else if (Input.isJumpPressed()) {
        _playQuit();
        shardsPage = 0;
        subPopup = 'shards';
      }
      return;
    }

    if (focusArea === 'paint') {
      if (Input.isPressed(Input.KEY_UP)) { focusArea = 'shards'; }
      else if (Input.isPressed(Input.KEY_RIGHT)) { focusArea = 'tabs'; }
      else if (Input.isPressed(Input.KEY_DOWN)) { focusArea = 'grid'; }
      else if (Input.isJumpPressed()) {
        _playQuit();
        subPopup = 'color';
        if (window.Assets && Assets.ensureGarageSheets) Assets.ensureGarageSheets('color');
      }
      return;
    }

    if (focusArea === 'tabs') {
      if (Input.isPressed(Input.KEY_LEFT)) {
        if (tabIdx > 0) {
          tabIdx--;
          _syncCursorToSelected();
          if (window.Assets && Assets.ensureGarageSheets) Assets.ensureGarageSheets(tabIdx);
        } else focusArea = 'shop';
      } else if (Input.isPressed(Input.KEY_RIGHT)) {
        tabIdx = (tabIdx + 1) % TOTAL_TABS;
        _syncCursorToSelected();
        if (window.Assets && Assets.ensureGarageSheets) Assets.ensureGarageSheets(tabIdx);
      } else if (Input.isPressed(Input.KEY_DOWN)) {
        focusArea = 'grid';
      } else if (Input.isPressed(Input.KEY_UP)) {
        focusArea = _isAccountSignedIn() ? 'shop' : 'name';
      } else if (Input.isJumpPressed()) {
        _syncCursorToSelected();
        focusArea = 'grid';
      }
      return;
    }

    /* focusArea === 'grid' */
    if (Input.isPressed(Input.KEY_LEFT)) {
      if (gridCol > 0) gridCol--;
      else pageIdx = (pageIdx - 1 + TOTAL_PAGES) % TOTAL_PAGES;
    } else if (Input.isPressed(Input.KEY_RIGHT)) {
      if (gridCol < 11) gridCol++;
      else pageIdx = (pageIdx + 1) % TOTAL_PAGES;
    } else if (Input.isPressed(Input.KEY_UP)) {
      if (gridRow > 0) gridRow--;
      else focusArea = 'tabs';
    } else if (Input.isPressed(Input.KEY_DOWN)) {
      if (gridRow < 2) gridRow++;
    } else if (Input.isJumpPressed()) {
      _activateGrid(gridRow, gridCol);
    }
  }

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('mousedown', function (e) {
      if (!window.GameManager || !GameManager.getCurrentScene) return;
      if (GameManager.getCurrentScene() !== GC.SCENE_GARAGE) return;
      var cv = document.getElementById('gameCanvas') || document.getElementById('game-canvas');
      if (!cv) return;
      var rect = cv.getBoundingClientRect();
      if (!rect || !rect.width || !rect.height) return;
      var mx = (e.clientX - rect.left) * (320 / rect.width);
      var my = (e.clientY - rect.top) * (240 / rect.height);

      /* Xu ly click trong popup Color Select */
      if (subPopup === 'color') {
        if (mx >= 6 && mx <= 36 && my >= 2 && my <= 32) {
          _playQuit();
          subPopup = null;
          return;
        }
        /* 3 nut COL1 / COL2 / GLOW goc tren phai */
        if (my >= 15 && my <= 30) {
          if (mx >= 204 && mx <= 234) { colorTab = 0; return; }
          if (mx >= 237 && mx <= 267) { colorTab = 1; return; }
          if (mx >= 270 && mx <= 300) {
            if (colorTab === 2) { glowOn = !glowOn; _saveGarage(); }
            else { colorTab = 2; }
            return;
          }
        }
        /* 8 nhom mau (4 cot x 2 hang) */
        var gxs = [24, 93, 162, 231];
        var gys = [84, 146];
        var tSz = 14, tGap = 15.5;
        for (var gi = 0; gi < 8; gi++) {
          var gx0 = gxs[gi % 4];
          var gy0 = gys[Math.floor(gi / 4)];
          var grp = COLOR_GROUPS[gi];
          for (var ci = 0; ci < grp.length; ci++) {
            var tx = gx0 + (ci % 4) * tGap;
            var ty = gy0 + Math.floor(ci / 4) * tGap;
            if (mx >= tx && mx <= tx + tSz && my >= ty && my <= ty + tSz) {
              _pickColorHex(grp[ci]);
              return;
            }
          }
        }
        /* 7 o mau xam/trang/den duoi cung ben phai */
        for (var gsi = 0; gsi < GRAY_COLORS.length; gsi++) {
          var sx = 186 + gsi * 15.5;
          var sy = 197;
          if (mx >= sx && mx <= sx + tSz && my >= sy && my <= sy + tSz) {
            _pickColorHex(GRAY_COLORS[gsi]);
            return;
          }
        }
        return;
      }

      /* Xu ly click trong popup Shards of Power */
      if (subPopup === 'shards') {
        if (mx >= 6 && mx <= 38 && my >= 2 && my <= 34) {
          _playQuit();
          subPopup = null;
          return;
        }
        if (mx >= 288 && mx <= 320 && my >= 95 && my <= 145) {
          shardsPage = 1 - shardsPage;
          return;
        }
        if (mx >= 0 && mx <= 32 && my >= 95 && my <= 145) {
          shardsPage = 1 - shardsPage;
          return;
        }
        return;
      }

      /* Nut Back goc tren trai */
      if (mx >= 0 && mx <= 34 && my >= 0 && my <= 34) {
        _exitGarage();
        return;
      }
      /* Bien THE SHOP treo ben trai (x: 48..102, y: 0..64) */
      if (mx >= 48 && mx <= 102 && my >= 0 && my <= 64) {
        _enterShop();
        return;
      }
      /* Ten Player + What's your name? (x: 112..248, y: 4..38) - khoa khi da dang nhap tai khoan */
      if (mx >= 112 && mx <= 248 && my >= 4 && my <= 38) {
        if (!_isAccountSignedIn()) {
          focusArea = 'name';
          _promptChangeName();
        }
        return;
      }
      /* Nut Shards of Power ben trai (x: 4..34, y: 44..72) */
      if (mx >= 4 && mx <= 34 && my >= 44 && my <= 72) {
        focusArea = 'shards';
        _playQuit();
        shardsPage = 0;
        subPopup = 'shards';
        return;
      }
      /* Nut Paint bang mau ben trai (x: 4..34, y: 74..104) */
      if (mx >= 4 && mx <= 34 && my >= 74 && my <= 104) {
        focusArea = 'paint';
        _playQuit();
        subPopup = 'color';
        if (window.Assets && Assets.ensureGarageSheets) Assets.ensureGarageSheets('color');
        return;
      }
      /* 11 Tab chon loai icon (x: 45..276, y: 86..106) */
      if (my >= 86 && my <= 106 && mx >= 44 && mx <= 278) {
        var ti = Math.floor((mx - 44) / 21);
        if (ti >= 0 && ti < TOTAL_TABS) {
          tabIdx = ti;
          _syncCursorToSelected();
          focusArea = 'grid';
          if (window.Assets && Assets.ensureGarageSheets) Assets.ensureGarageSheets(tabIdx);
        }
        return;
      }
      /* Mui ten trai/phai chuyen trang */
      if (mx >= 6 && mx <= 34 && my >= 150 && my <= 192) {
        pageIdx = (pageIdx - 1 + TOTAL_PAGES) % TOTAL_PAGES;
        return;
      }
      if (mx >= 286 && mx <= 314 && my >= 150 && my <= 192) {
        pageIdx = (pageIdx + 1) % TOTAL_PAGES;
        return;
      }
      /* Luoi 12x3 trong khung xam (x: 43..277, y: 136..204) */
      if (mx >= 43 && mx <= 277 && my >= 136 && my <= 204) {
        var gc = Math.min(11, Math.max(0, Math.floor((mx - 43) / 19.5)));
        var gr = Math.min(2, Math.max(0, Math.floor((my - 136) / 22.5)));
        focusArea = 'grid';
        gridRow = gr;
        gridCol = gc;
        _activateGrid(gr, gc);
      }
    }, false);
  }

  return {
    open: open,
    update: update,
    isIconUnlocked: isIconUnlocked,
    isColorUnlocked: isColorUnlocked,
    unlockIcon: unlockIcon,
    unlockColor: unlockColor,
    unlockByKind: unlockByKind,
    getColorGroups: function () { return COLOR_GROUPS; },
    getGrayColors: function () { return GRAY_COLORS; },
    getState: function () {
      return {
        tabIdx: tabIdx,
        pageIdx: pageIdx,
        totalPages: TOTAL_PAGES,
        selCube: selByTab[0],
        selByTab: selByTab.slice(0),
        colors: [col1Hex, col2Hex],
        glow: glowHex,
        glowOn: glowOn,
        playerName: playerName,
        subPopup: subPopup,
        colorTab: colorTab,
        colorCursor: colorCursor,
        shardsPage: shardsPage,
        focusArea: focusArea,
        gridRow: gridRow,
        gridCol: gridCol,
        toast: toast
      };
    },
    setPlayerName: function (nm) {
      var clean = String(nm || '').trim().slice(0, 16);
      if (clean) {
        playerName = clean;
        _saveGarage();
      }
    },
    getSelectedCube: function () { return selByTab[0]; },
    getSelectedVehicle: function (tab) { return selByTab[tab] || 0; },
    getColors: function () { return [col1Hex, col2Hex]; },
    getGlow: function () { return glowOn ? glowHex : null; }
  };
})();

/* ================================================================ */
/*  MenuShop -- Man hinh The Shop (GJShopLayer)                     */
/* ================================================================ */
window.MenuShop = (function () {
  /* Day du 42 vat pham The Shop (ShopType = 0) tu GameStatsManager::addStoreItem trong libcocos2dcpp.so.c */
  var PAGES = [
    [
      { id: 'sh_34', kind: 'cube',   spriteId: '79',  price: 500 },
      { id: 'sh_1',  kind: 'cube',   spriteId: '77',  price: 1000 },
      { id: 'sh_2',  kind: 'cube',   spriteId: '86',  price: 1000 },
      { id: 'sh_3',  kind: 'cube',   spriteId: '73',  price: 1000 },
      { id: 'sh_4',  kind: 'cube',   spriteId: '102', price: 1000 },
      { id: 'sh_5',  kind: 'cube',   spriteId: '107', price: 1000 },
      { id: 'sh_6',  kind: 'ship',   spriteId: '27',  price: 2000 },
      { id: 'sh_7',  kind: 'ufo',    spriteId: '25',  price: 2000 }
    ],
    [
      { id: 'sh_8',  kind: 'ufo',    spriteId: '23',  price: 2500 },
      { id: 'sh_9',  kind: 'ball',   spriteId: '20',  price: 1000 },
      { id: 'sh_10', kind: 'ball',   spriteId: '19',  price: 1500 },
      { id: 'sh_11', kind: 'wave',   spriteId: '21',  price: 500 },
      { id: 'sh_12', kind: 'spider', spriteId: '02',  price: 2000 },
      { id: 'sh_13', kind: 'robot',  spriteId: '12',  price: 3000 },
      { id: 'sh_14', kind: 'death',  variant: 8,      price: 7000 },
      { id: 'sh_15', kind: 'death',  variant: 11,     price: 7000 }
    ],
    [
      { id: 'sh_26', kind: 'col1',   colorId: 35, hex: '#640096', price: 1000 },
      { id: 'sh_27', kind: 'col1',   colorId: 36, hex: '#960064', price: 1000 },
      { id: 'sh_30', kind: 'col2',   colorId: 39, hex: '#000096', price: 1000 },
      { id: 'sh_35', kind: 'trail',  variant: 5,  price: 4000 },
      { id: 'sh_36', kind: 'trail',  variant: 6,  price: 4000 },
      { id: 'sh_111', kind: 'cube',  spriteId: '140', price: 3000 },
      { id: 'sh_112', kind: 'cube',  spriteId: '109', price: 4000 },
      { id: 'sh_113', kind: 'cube',  spriteId: '113', price: 4000 }
    ],
    [
      { id: 'sh_114', kind: 'ball',  spriteId: '40',  price: 4000 },
      { id: 'sh_115', kind: 'wave',  spriteId: '35',  price: 4000 },
      { id: 'sh_116', kind: 'col1',  colorId: 33, hex: '#009664', price: 1000 },
      { id: 'sh_117', kind: 'col2',  colorId: 28, hex: '#4baf00', price: 1000 },
      { id: 'sh_131', kind: 'cube',  spriteId: '162', price: 3000 },
      { id: 'sh_132', kind: 'ufo',   spriteId: '40',  price: 3500 },
      { id: 'sh_133', kind: 'col1',  colorId: 84, hex: '#010770', price: 1500 },
      { id: 'sh_134', kind: 'col2',  colorId: 104, hex: '#470134', price: 2000 }
    ],
    [
      { id: 'sh_135', kind: 'swing',  spriteId: '07', price: 5000 },
      { id: 'sh_136', kind: 'col1',   colorId: 97, hex: '#422a63', price: 2500 },
      { id: 'sh_137', kind: 'robot',  spriteId: '33', price: 3500 },
      { id: 'sh_138', kind: 'spider', spriteId: '18', price: 4000 },
      { id: 'sh_139', kind: 'ball',   spriteId: '57', price: 3000 },
      { id: 'sh_140', kind: 'col2',   colorId: 49, hex: '#4d4d8f', price: 2500 },
      { id: 'sh_141', kind: 'wave',   spriteId: '38', price: 5000 },
      { id: 'sh_142', kind: 'cube',   spriteId: '191', price: 3000 }
    ],
    [
      { id: 'sh_143', kind: 'col1',   colorId: 99, hex: '#af57af', price: 1500 },
      { id: 'sh_144', kind: 'col2',   colorId: 88, hex: '#5080ad', price: 2000 }
    ]
  ];

  var pageIdx = 0;
  var row = 0;
  var col = 0;
  var purchased = {};
  var dialog = null; /* null | 'poor' | 'bought' | 'owned' | 'talk' */
  var dialogTicks = 0;
  var dialogSide = 2; /* 1=scale, 2=left, 3=right (DialogLayer::animateInRandomSide) */
  var dialogInstant = false;
  var animTicks = 0;
  var enterTicks = 0; /* 0..30: CCTransitionMoveInT + CCEaseBounceOut */
  var exitTicks = -1; /* >= 0: truot nguoc len tren khi thoat ve Garage */
  var keeperReact = null; /* null | 'react01' | 'tap' | 'happy' | 'angry' */
  var keeperReactTicks = 0;
  var keeperPokeStep = 0; /* 0 -> bam lan 1 (react01 + grunt) -> bam lan 2 (react01 + grunt) -> bam lan 3 (nha hoi thoai & reset 0) */
  var tapCount = 0;
  var talkMsg = '';
  var talkSpeaker = 'The Shopkeeper';
  var talkKickAfter = false;
  var shopkeeperStage = 0; /* 0: chua bi kick, 1: da bi Zolguroth kick ra -> vao lai nhan goi qua, 2: da nhan icon */
  var shopkeeperUnlocked = false;
  var SHOP_VISIT1_LINES = [
    { spk: 'The Shopkeeper', react: 'tap',   txt: 'Can I help you?' },
    { spk: 'The Shopkeeper', react: 'tap',   txt: 'What do you want?' },
    { spk: 'The Shopkeeper', react: 'angry', txt: 'Can you stop?' },
    { spk: 'The Shopkeeper', react: 'angry', txt: 'Stop with the poking!' },
    { spk: 'The Shopkeeper', react: 'angry', txt: 'You are getting on my nerves.' },
    { spk: 'The Shopkeeper', react: 'angry', txt: "I'm warning you!" },
    { spk: 'The Shopkeeper', react: 'angry', txt: 'Some things are better left alone.' },
    { spk: 'The Shopkeeper', react: 'angry', txt: 'Oh no... Not again.' },
    { spk: 'The Shopkeeper', react: 'angry', txt: 'Just... just STOP tapping and it will be fine!' },
    { spk: 'The Shopkeeper', react: 'angry', txt: "It's best if you stop doing that." },
    { spk: 'The Shopkeeper', react: 'angry', txt: '...' },
    { spk: 'The Shopkeeper', react: 'angry', txt: 'I feel, strange...' },
    { spk: 'Zolguroth',      react: 'angry', txt: 'You dare touch a god?' },
    { spk: 'Zolguroth',      react: 'angry', txt: 'You will regret your actions here today.' },
    { spk: 'Zolguroth',      react: 'angry', txt: 'I have big things planned for you, %NAME%.' },
    { spk: 'Zolguroth',      react: 'angry', txt: 'Now... BEGONE!', kick: true }
  ];
  var SHOP_VISIT2_LINES = [
    { spk: 'The Shopkeeper', react: 'tap',   txt: 'Hey, Welcome back!' },
    { spk: 'The Shopkeeper', react: 'tap',   txt: 'Sorry, I think I fell asleep earlier. Did I miss something?' },
    { spk: 'The Shopkeeper', react: 'happy', txt: 'Oh yea! Someone left this package here for you.', unlock: true },
    { spk: 'The Shopkeeper', react: 'tap',   txt: 'Who is Zolguroth?' },
    { spk: 'The Shopkeeper', react: 'tap',   txt: 'I really need to get that thing checked...' }
  ];

  function _unlockShopItem(it, silent) {
    if (!it || !window.MenuGarage) return;
    if (it.kind === 'col1' || it.kind === 'col2' || it.kind === 'color') {
      if (it.hex && MenuGarage.unlockColor) MenuGarage.unlockColor(it.hex);
      return;
    }
    var idx = it.spriteId ? (parseInt(it.spriteId, 10) - 1) : it.variant;
    if (MenuGarage.unlockByKind && idx !== undefined && !isNaN(idx)) {
      MenuGarage.unlockByKind(it.kind, idx, !!silent);
    }
  }

  function _syncPurchasedToGarage() {
    if (!window.MenuGarage) return;
    if (window.Storage && Storage.getSettings) {
      try {
        var s = Storage.getSettings();
        if (s && s.shopPurchased && typeof s.shopPurchased === 'object') {
          for (var pk in s.shopPurchased) {
            if (s.shopPurchased.hasOwnProperty(pk) && s.shopPurchased[pk]) purchased[pk] = true;
          }
        }
      } catch (e) {}
    }
    for (var pi = 0; pi < PAGES.length; pi++) {
      var pg = PAGES[pi];
      for (var ii = 0; ii < pg.length; ii++) {
        if (purchased[pg[ii].id]) {
          _unlockShopItem(pg[ii], true);
        }
      }
    }
  }

  function _loadShopPurchased() {
    if (window.Storage && Storage.getSettings) {
      try {
        var s = Storage.getSettings();
        if (s && s.shopPurchased && typeof s.shopPurchased === 'object') {
          for (var k in s.shopPurchased) {
            if (s.shopPurchased.hasOwnProperty(k) && s.shopPurchased[k]) purchased[k] = true;
          }
        }
        if (s && typeof s.shopkeeperStage === 'number') {
          shopkeeperStage = s.shopkeeperStage;
        }
        if (s && s.shopkeeperUnlocked) {
          shopkeeperUnlocked = true;
          if (shopkeeperStage < 2) shopkeeperStage = 2;
          if (window.MenuGarage && MenuGarage.unlockIcon) MenuGarage.unlockIcon(0, 26, true);
        }
      } catch (e) {}
    }
    _syncPurchasedToGarage();
  }

  function _saveShopPurchased() {
    if (window.Storage && Storage.getSettings && Storage.saveSettings) {
      try {
        var s = Storage.getSettings() || {};
        s.shopPurchased = purchased;
        Storage.saveSettings(s);
      } catch (e) {}
    }
  }

  _loadShopPurchased();

  function open() {
    if (window.Assets && Assets.ensureShopSheets) Assets.ensureShopSheets();
    if (window.Assets && Assets.ensureGarageSheets) Assets.ensureGarageSheets();
    _loadShopPurchased();
    row = 0;
    col = 0;
    dialog = null;
    dialogTicks = 0;
    enterTicks = 0;
    exitTicks = -1;
    talkKickAfter = false;
    tapCount = 0;
    keeperPokeStep = 0;
    keeperReact = null;
    keeperReactTicks = 0;
    if (window.AudioManager && AudioManager.playMusic) {
      AudioManager.playMusic('shop', true);
    }
  }

  function _playQuit() {
    if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('quit');
  }

  function _exitShop() {
    if (exitTicks >= 0) return;
    _playQuit();
    if (window.AudioManager && AudioManager.playMusic) {
      AudioManager.playMusic('menu');
    }
    exitTicks = 0;
  }

  function _saveShopkeeperStage() {
    if (window.Storage && Storage.getSettings && Storage.saveSettings) {
      try {
        var s = Storage.getSettings() || {};
        s.shopkeeperStage = shopkeeperStage;
        s.shopkeeperUnlocked = shopkeeperUnlocked;
        Storage.saveSettings(s);
      } catch (eSv) {}
    }
  }

  function _playShopGrunt() {
    if (window.AudioManager && AudioManager.playSFX) {
      var gIdx = 1 + Math.floor(Math.random() * 3); /* grunt01..03.ogg (AnimatedShopKeeper::playReactAnimation) */
      AudioManager.playSFX('grunt' + gIdx);
    }
  }

  function _tapShopkeeper() {
    keeperPokeStep++;
    if (keeperPokeStep < 3) {
      /* 2 lan nhan dau: chay dung hieu ung react01 (14 frame GJShopKeeper_AnimDesc.plist) + grunt01..03.ogg */
      keeperReact = 'react01';
      keeperReactTicks = 35;
      _playShopGrunt();
      return;
    }
    keeperPokeStep = 0;
    _pokeShopkeeper();
  }

  function _pokeShopkeeper() {
    var pName = (window.MenuGarage && MenuGarage.getState && MenuGarage.getState().playerName) || 'Player';
    var entry = null;
    if (shopkeeperStage === 0) {
      entry = SHOP_VISIT1_LINES[Math.min(tapCount, SHOP_VISIT1_LINES.length - 1)];
      tapCount++;
      if (entry.kick) {
        shopkeeperStage = 1;
        talkKickAfter = true;
        _saveShopkeeperStage();
      }
    } else if (shopkeeperStage === 1) {
      entry = SHOP_VISIT2_LINES[Math.min(tapCount, SHOP_VISIT2_LINES.length - 1)];
      tapCount++;
      if (entry.unlock && !shopkeeperUnlocked) {
        shopkeeperUnlocked = true;
        if (window.MenuGarage && MenuGarage.unlockIcon) {
          MenuGarage.unlockIcon(0, 26); /* Cube #27 = The Shopkeeper (player_154.png) */
        }
        if (window.AchievementNotifier && AchievementNotifier.notify) {
          AchievementNotifier.notify({
            id: 'secret_shopkeeper_zolguroth',
            title: 'Zolguroth!',
            desc: 'Unlocked new Icon!',
            kind: 'icon',
            variant: 26,
            style: 'blue'
          });
        } else if (window.AudioManager && AudioManager.playSFX) {
          AudioManager.playSFX('coin');
        }
        _saveShopkeeperStage();
      }
      if (tapCount >= SHOP_VISIT2_LINES.length) {
        shopkeeperStage = 2;
        _saveShopkeeperStage();
      }
    } else {
      var postLines = [
        { spk: 'The Shopkeeper', react: 'tap', txt: 'Who is Zolguroth?' },
        { spk: 'The Shopkeeper', react: 'tap', txt: 'I really need to get that thing checked...' },
        { spk: 'The Shopkeeper', react: 'tap', txt: 'Can I help you?' }
      ];
      entry = postLines[tapCount % postLines.length];
      tapCount++;
    }
    if (!entry.unlock) _playShopGrunt();
    talkSpeaker = entry.spk || 'The Shopkeeper';
    talkMsg = String(entry.txt || '').replace('%NAME%', pName);
    keeperReact = entry.react || 'tap';
    keeperReactTicks = entry.unlock ? 60 : 42;
    _openShopDialog('talk');
  }

  function _openShopDialog(kind) {
    dialog = kind;
    dialogTicks = 0;
    dialogInstant = false;
    var r = Math.random();
    dialogSide = (r < 0.36) ? 2 : ((r < 0.72) ? 3 : 1);
  }

  function _dialogPlainLen() {
    var raw = '';
    if (dialog === 'poor') raw = 'You cannot afford that item.';
    else if (dialog === 'bought') raw = 'Purchased! Unlocked in Garage.';
    else if (dialog === 'owned') raw = 'You already own this item.';
    else raw = talkMsg || '';
    return raw.replace(/<[^>]+>/g, '').length;
  }

  function _dismissDialog() {
    /* Neu chu van dang chay (typewriter) -> nhan lan 1 hien full ngay, lan 2 moi dong (giong DialogLayer::ccTouchBegan) */
    var totalChars = _dialogPlainLen();
    var revealed = Math.floor(Math.max(0, dialogTicks - 6) * 0.75);
    if (!dialogInstant && revealed < totalChars) {
      dialogInstant = true;
      return;
    }
    var shouldKick = talkKickAfter;
    dialog = null;
    dialogInstant = false;
    talkKickAfter = false;
    if (shouldKick) {
      _exitShop();
    }
  }

  function _tryBuy(r, c) {
    var items = PAGES[pageIdx];
    var it = items ? items[r * 4 + c] : null;
    if (!it) return;
    if (purchased[it.id]) {
      _unlockShopItem(it, true);
      keeperReact = 'tap';
      keeperReactTicks = 30;
      _openShopDialog('owned');
      return;
    }
    var orbs = (window.LevelManager && LevelManager.getTotalOrbs) ? LevelManager.getTotalOrbs() : 0;
    if (orbs < it.price) {
      keeperReact = 'angry';
      keeperReactTicks = 42;
      _openShopDialog('poor');
      return;
    }
    if (window.LevelManager && LevelManager.spendOrbs && LevelManager.spendOrbs(it.price)) {
      purchased[it.id] = true;
      _saveShopPurchased();
      _unlockShopItem(it);
      var notifVar = it.spriteId ? (parseInt(it.spriteId, 10) - 1) : it.variant;
      if (window.AchievementNotifier && AchievementNotifier.notify) {
        AchievementNotifier.notify({
          id: 'shop_' + it.id,
          title: it.name || 'Shop Item!',
          desc: 'Unlocked new ' + AchievementNotifier.kindLabel(it.kind) + '!',
          kind: it.kind,
          variant: notifVar,
          style: 'brown'
        });
      } else if (window.AudioManager && AudioManager.playSFX) {
        AudioManager.playSFX('coin');
      }
      keeperReact = 'happy';
      keeperReactTicks = 48;
      _openShopDialog('bought');
    }
  }

  function update() {
    animTicks++;
    if (enterTicks < 36) enterTicks++;
    if (exitTicks >= 0) {
      exitTicks++;
      if (exitTicks >= 18) {
        exitTicks = -1;
        if (window.MenuGarage && MenuGarage.open) MenuGarage.open(true);
        if (window.GameManager && GameManager.switchTo) GameManager.switchTo(GC.SCENE_GARAGE);
      }
      return;
    }
    if (keeperReactTicks > 0) {
      keeperReactTicks--;
      if (keeperReactTicks === 0) keeperReact = null;
    }
    if (dialog) dialogTicks++;
    if (!window.Input) return;

    if (dialog) {
      if (Input.isPressed(Input.KEY_BACK) || Input.isJumpPressed()) {
        _dismissDialog();
      }
      return;
    }

    if (Input.isPressed(Input.KEY_BACK)) {
      _exitShop();
      return;
    }

    if (Input.isPressed(Input.KEY_LEFT)) {
      if (row >= 0) {
        if (col > 0) col--;
        else pageIdx = (pageIdx - 1 + PAGES.length) % PAGES.length;
      }
    } else if (Input.isPressed(Input.KEY_RIGHT)) {
      if (row >= 0) {
        if (col < 3) col++;
        else pageIdx = (pageIdx + 1) % PAGES.length;
      }
    } else if (Input.isPressed(Input.KEY_UP)) {
      if (row > 0) row--;
      else if (row === 0) row = -1; /* Di chuyen len tu hang tren -> focus vao The Shopkeeper */
    } else if (Input.isPressed(Input.KEY_DOWN)) {
      if (row < 1) row++; /* Tu Shopkeeper (-1) xuong hang 0, tu hang 0 xuong hang 1 */
    } else if (Input.isJumpPressed()) {
      if (row === -1) _tapShopkeeper();
      else _tryBuy(row, col);
    }
  }

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('mousedown', function (e) {
      if (!window.GameManager || !GameManager.getCurrentScene) return;
      if (GameManager.getCurrentScene() !== GC.SCENE_SHOP) return;
      var cv = document.getElementById('gameCanvas') || document.getElementById('game-canvas');
      if (!cv) return;
      var rect = cv.getBoundingClientRect();
      if (!rect || !rect.width || !rect.height) return;
      var mx = (e.clientX - rect.left) * (320 / rect.width);
      var my = (e.clientY - rect.top) * (240 / rect.height);

      if (dialog) {
        _dismissDialog();
        return;
      }
      /* Nut Back goc tren trai */
      if (mx >= 0 && mx <= 34 && my >= 0 && my <= 34) {
        _exitShop();
        return;
      }
      /* Mui ten trai/phai chuyen trang */
      if (mx >= 4 && mx <= 32 && my >= 134 && my <= 178) {
        pageIdx = (pageIdx - 1 + PAGES.length) % PAGES.length;
        return;
      }
      if (mx >= 288 && mx <= 316 && my >= 134 && my <= 178) {
        pageIdx = (pageIdx + 1) % PAGES.length;
        return;
      }
      /* Cham vao The Shopkeeper sau quay (x: 196..258, y: 34..94) */
      if (mx >= 196 && mx <= 258 && my >= 34 && my <= 94) {
        row = -1;
        _tapShopkeeper();
        return;
      }
      /* 8 mon tren ke go (x: 42..278, y: 108..212) */
      if (mx >= 42 && mx <= 278 && my >= 108 && my <= 212) {
        var c = Math.min(3, Math.max(0, Math.floor((mx - 42) / 59)));
        var r = (my < 160) ? 0 : 1;
        row = r;
        col = c;
        _tryBuy(r, c);
      }
    }, false);
  }

  return {
    open: open,
    update: update,
    syncToGarage: _syncPurchasedToGarage,
    getState: function () {
      return {
        pageIdx: pageIdx,
        totalPages: PAGES.length,
        items: PAGES[pageIdx],
        row: row,
        col: col,
        purchased: purchased,
        dialog: dialog,
        dialogTicks: dialogTicks,
        dialogSide: dialogSide,
        dialogInstant: dialogInstant,
        animTicks: animTicks,
        enterTicks: enterTicks,
        exitTicks: exitTicks,
        keeperReact: keeperReact,
        keeperReactTicks: keeperReactTicks,
        keeperPokeStep: keeperPokeStep,
        talkMsg: talkMsg,
        talkSpeaker: talkSpeaker
      };
    }
  };
})();

/* ================================================================ */
/*  AchievementNotifier -- Thong bao thanh tuu & thuong (C++ port)  */
/*  AchievementNotifier::showNextAchievement + AchievementBar::show */
/*  + EndLevelLayer::getEndText (random cau chuc mung tu code C++)  */
/* ================================================================ */
window.AchievementNotifier = (function () {
  var _queue = [];
  var _active = null; /* { title, desc, kind, variant, colorHex, style, age, dur } */
  var _earned = null;

  var KIND_LABELS = {
    icon: 'Icon',
    cube: 'Icon',
    ship: 'Ship',
    ball: 'Ball',
    ufo: 'UFO',
    bird: 'UFO',
    wave: 'Wave',
    dart: 'Wave',
    robot: 'Robot',
    spider: 'Spider',
    color: 'Main Color',
    color2: 'Secondary Color',
    trail: 'Trail',
    death: 'Death Effect',
    star: 'Reward'
  };

  /* Danh sach thanh tuu tu libcocos2dcpp.so.c (AchievementManager) */
  var ACH_CATALOG = {
    special01: { title: 'So Close!', desc: 'Unlocked new Secondary Color!', kind: 'color2', colorHex: '#ff55ff', style: 'blue' },
    attempt01: { title: 'Try, Try Again', desc: '100 Attempts - New Color!', kind: 'color2', colorHex: '#ff9900', style: 'brown' },
    attempt02: { title: 'Persistent', desc: '500 Attempts - New Color!', kind: 'color2', colorHex: '#00ffaa', style: 'brown' },
    attempt03: { title: 'Never Give Up!', desc: '2,000 Attempts - New Color!', kind: 'color2', colorHex: '#aa44ff', style: 'brown' },
    attempt04: { title: 'Dedicated', desc: '10,000 Attempts - New Color!', kind: 'color2', colorHex: '#ff3366', style: 'brown' },
    attempt05: { title: 'Unstoppable!', desc: '20,000 Attempts - New Wave!', kind: 'wave', variant: 2, style: 'brown' },
    jump01:    { title: 'Jumper', desc: '1,000 Jumps - New Color!', kind: 'color2', colorHex: '#44ddff', style: 'brown' },
    jump02:    { title: 'Sky Walker', desc: '10,000 Jumps - New Color!', kind: 'color2', colorHex: '#ffee00', style: 'brown' },
    jump03:    { title: 'Gravity Defier', desc: '20,000 Jumps - New Color!', kind: 'color2', colorHex: '#ff66aa', style: 'brown' },
    jump04:    { title: 'Space Explorer', desc: '50,000 Jumps - New UFO!', kind: 'ufo', variant: 4, style: 'brown' },
    jump05:    { title: 'Master of Jumps', desc: '100,000 Jumps - New Ball!', kind: 'ball', variant: 4, style: 'brown' },
    secret01:  { title: 'Destroyer', desc: 'Unlocked new Secondary Color!', kind: 'color2', colorHex: '#ff4444', style: 'blue' },
    secret02:  { title: 'Terminator', desc: '50 Destroyed - New Icon!', kind: 'icon', variant: 14, style: 'blue' },
    secret02b: { title: 'Rampage!', desc: '100 Destroyed - New Color!', kind: 'color2', colorHex: '#00ff66', style: 'blue' },
    secret03:  { title: 'Menace', desc: '200 Destroyed - New Icon!', kind: 'icon', variant: 15, style: 'blue' },
    secret03b: { title: 'Ultimate Destroyer', desc: '500 Destroyed - New Ball!', kind: 'ball', variant: 3, style: 'blue' }
  };

  /* Cau random khi thang man tu EndLevelLayer::getEndText() trong libcocos2dcpp.so.c */
  var END_TEXTS = [
    'Good Job!', 'Well Done!', 'Impressive!', 'Amazing!', 'Incredible!',
    'Skillful!', 'Brilliant!', 'You are... The One!', 'How is this possible!?',
    'You beat me...', 'Challenge Breaker!', 'I am speechless...', 'Reflex Master!',
    'Not bad!', 'Warp Speed!', 'Y u do dis?', 'Awesome!', 'Took you long enough...',
    'Teach me oh great one', 'Haxxor?', 'Tripple spikes?', 'RubRubRubRubRubRub',
    'SO FAST', 'Hmmmmmmmmmmm', 'Ship part was cool', 'Timing could be better',
    'I cant hear the music.', 'Pump. It. Up.', 'I am Batman', 'Take a break.',
    'AFK', 'Kappa', 'lol is lol backwards', 'Dr. Click', 'Speedrun complete',
    'YEEEEEEEEEEEEEEEEEEES!', 'HOW!?', 'Task failed successfully', 'ok boomling',
    'I am not not impressed', 'You are inevitable', 'Did we win?',
    'Big brain moment', 'Nice song', 'QUACK', 'OMG Poggers', 'BASED',
    'Fluked', 'RubRub Approves', 'NOICE', 'You got the W',
    'Not 1 attempt but ok', 'Some doubted... it happened', 'Are ya winning son?',
    'LET\'S ROCK IT!', 'Never Gonna Give You Up', 'You popped off fr.',
    'u have winned', 'HOW', 'Does anyone read this?', 'Uh oh, forgot to record',
    'Time to go outside', 'F in the chat', 'Update 2.3 coming soon',
    'Well yes, but actually no.', 'Robala Topala approves', 'To be continued...',
    'Have you just... DASHED it???', 'BUT BRO, DO YOU EVEN LIFT!?', 'DROP THE BEAT'
  ];

  /* Cau random vui khi chet sat 95%-99% (So Close!) */
  var CRASH_95_QUOTES = [
    'So Close! Crash at 95%+!',
    'Ouch! Right at the end!',
    'Almost had it! New Color!',
    'Heartbreak at 95%+! New Color!'
  ];

  function _ensureEarned() {
    if (_earned) return _earned;
    _earned = {};
    if (window.Storage && Storage.getProgress) {
      try {
        var p = Storage.getProgress();
        if (p && p.earnedAchievements && typeof p.earnedAchievements === 'object') {
          for (var k in p.earnedAchievements) {
            if (p.earnedAchievements.hasOwnProperty(k) && p.earnedAchievements[k]) {
              _earned[k] = true;
            }
          }
        }
      } catch (e) {}
    }
    return _earned;
  }

  function _saveEarned() {
    if (window.Storage && Storage.loadData && Storage.save) {
      try {
        var d = Storage.loadData();
        if (!d.progress) d.progress = {};
        d.progress.earnedAchievements = _earned;
        Storage.save(d);
      } catch (e) {}
    }
  }

  function kindLabel(k) {
    return KIND_LABELS[k] || 'Icon';
  }

  function _showNext() {
    if (_active || !_queue.length) return;
    _active = _queue.shift();
    _active.age = 0;
    _active.dur = _active.dur || 192; /* ~3.2s: 14 scale-in + 156 hold + 22 fade-out */
    if (window.AudioManager && AudioManager.playSFX) {
      AudioManager.playSFX('achievement');
    }
  }

  function notify(item) {
    if (!item) return false;
    var earned = _ensureEarned();
    if (item.id && !item.force) {
      if (earned[item.id]) return false;
      earned[item.id] = true;
      _saveEarned();
    }
    _queue.push({
      id: item.id || '',
      title: item.title || 'Achievement!',
      desc: item.desc || ('Unlocked new ' + kindLabel(item.kind) + '!'),
      kind: item.kind || 'icon',
      variant: (item.variant !== undefined) ? item.variant : 0,
      colorHex: item.colorHex || null,
      style: item.style || 'brown',
      age: 0,
      dur: item.dur || 192
    });
    if (!_active) _showNext();
    return true;
  }

  function report(achId, customDesc) {
    var def = ACH_CATALOG[achId];
    if (!def) return false;
    var earned = _ensureEarned();
    if (earned[achId]) return false;
    if (def.kind && def.kind !== 'color' && def.kind !== 'color2' && def.kind !== 'star') {
      if (window.MenuGarage && MenuGarage.unlockByKind) {
        MenuGarage.unlockByKind(def.kind, def.variant || 0);
      }
    }
    return notify({
      id: achId,
      title: def.title,
      desc: customDesc || def.desc,
      kind: def.kind,
      variant: def.variant || 0,
      colorHex: def.colorHex || null,
      style: def.style || 'brown'
    });
  }

  function onCrash(pct, isPractice) {
    if (isPractice) return;
    if (pct >= 95 && pct < 100) {
      var q = CRASH_95_QUOTES[Math.floor(Math.random() * CRASH_95_QUOTES.length)];
      report('special01', q);
    }
  }

  function checkStats() {
    if (!window.Storage || !Storage.getProgress) return;
    try {
      var p = Storage.getProgress();
      if (!p) return;
      var totalAtt = 0, totalJmp = 0, k;
      if (p.attempts) {
        for (k in p.attempts) {
          if (p.attempts.hasOwnProperty(k)) totalAtt += (Number(p.attempts[k]) || 0);
        }
      }
      if (p.jumps) {
        for (k in p.jumps) {
          if (p.jumps.hasOwnProperty(k)) totalJmp += (Number(p.jumps[k]) || 0);
        }
      }
      var destroyed = Number(p.playersDestroyed) || 0;

      if (totalAtt >= 100)   report('attempt01');
      if (totalAtt >= 500)   report('attempt02');
      if (totalAtt >= 2000)  report('attempt03');
      if (totalAtt >= 10000) report('attempt04');
      if (totalAtt >= 20000) report('attempt05');

      if (totalJmp >= 1000)   report('jump01');
      if (totalJmp >= 10000)  report('jump02');
      if (totalJmp >= 20000)  report('jump03');
      if (totalJmp >= 50000)  report('jump04');
      if (totalJmp >= 100000) report('jump05');

      if (destroyed >= 1)   report('secret01');
      if (destroyed >= 50)  report('secret02');
      if (destroyed >= 100) report('secret02b');
      if (destroyed >= 200) report('secret03');
      if (destroyed >= 500) report('secret03b');
    } catch (e) {}
  }

  function onDestroyMenuPlayer() {
    if (window.Storage && Storage.loadData && Storage.save) {
      try {
        var d = Storage.loadData();
        if (!d.progress) d.progress = {};
        d.progress.playersDestroyed = (Number(d.progress.playersDestroyed) || 0) + 1;
        Storage.save(d);
      } catch (e) {}
    }
    checkStats();
  }

  function getRandomEndText(isPractice) {
    if (isPractice) {
      return 'Well done... Now try to complete it without any checkpoints!';
    }
    return END_TEXTS[Math.floor(Math.random() * END_TEXTS.length)];
  }

  function tick() {
    if (!_active) {
      if (_queue.length) _showNext();
      return null;
    }
    _active.age++;
    if (_active.age >= _active.dur) {
      _active = null;
      _showNext();
    }
    return _active;
  }

  return {
    notify: notify,
    report: report,
    onCrash: onCrash,
    checkStats: checkStats,
    onDestroyMenuPlayer: onDestroyMenuPlayer,
    getRandomEndText: getRandomEndText,
    kindLabel: kindLabel,
    tick: tick,
    getActive: function () { return _active; }
  };
})();

/* ================================================================ */
/*  MenuComplete -- Dieu khien bang LEVEL COMPLETE! (EndLevelLayer) */
/* ================================================================ */
window.MenuComplete = (function () {
  var col = 1; /* 0: Replay, 1: Menu */
  var endText = 'Good Job!';

  function open() {
    col = 1;
    var isPrac = (window.LevelManager && LevelManager.isPracticeMode && LevelManager.isPracticeMode());
    if (window.AchievementNotifier && AchievementNotifier.getRandomEndText) {
      endText = AchievementNotifier.getRandomEndText(isPrac);
    } else {
      endText = isPrac ? 'Well done... Now try to complete it without any checkpoints!' : 'Good Job!';
    }
  }

  function _replay() {
    if (window.Player) Player.reset(true);
    if (window.LevelManager && LevelManager.recordAttempt) LevelManager.recordAttempt();
    if (window.LevelManager && LevelManager.resetTriggerStates) LevelManager.resetTriggerStates();
    if (window.AudioManager && window.LevelManager && LevelManager.getCurrentLevel) {
      var isPrac = LevelManager.isPracticeMode && LevelManager.isPracticeMode();
      var m = LevelManager.getCurrentLevel();
      var mOff = (m && m.songOffset) || 0;
      if (isPrac) {
        var useSync = getOption('practiceMusicSync');
        if (useSync && m && m.music) AudioManager.playMusic(m.music, true, mOff);
        else AudioManager.playMusic('practice', false);
      } else {
        if (m && m.music) AudioManager.playMusic(m.music, true, mOff);
      }
    }
  }

  function _exitToSelect() {
    if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('quit');
    var curMeta = (window.LevelManager && LevelManager.getCurrentLevel) ? LevelManager.getCurrentLevel() : null;
    var isOnline = (window.LevelManager && LevelManager.getCurrentIndex && LevelManager.getCurrentIndex() === -1);
    var targetScene = (curMeta && curMeta.returnScene) ? curMeta.returnScene : (isOnline ? GC.SCENE_LEVEL_INFO : GC.SCENE_SELECT);
    var doExit = function () {
      if (window.LevelManager && LevelManager.setPracticeMode) LevelManager.setPracticeMode(false);
      if (window.Player) Player.reset(true);
      if (!isOnline && window.MenuSelect && MenuSelect.open) MenuSelect.open();
      if (window.AudioManager && AudioManager.playMusic) AudioManager.playMusic('menu');
      if (window.KaiAds && KaiAds.onSession) {
        try { KaiAds.onSession(); } catch (eAdE) {}
      }
    };
    if (window.GameManager && GameManager.transitionTo) {
      GameManager.transitionTo(targetScene, doExit);
    } else if (window.GameManager) {
      doExit();
      GameManager.switchTo(targetScene);
    }
  }

  function update() {
    var st = (window.Player && Player.getState) ? Player.getState() : null;
    if (!st || !st.finished || (st.winTicks || 0) < 45 || !window.Input) return;

    if (Input.isPressed(Input.KEY_BACK)) {
      _exitToSelect();
      return;
    }
    if (Input.isPressed(Input.KEY_LEFT) || Input.isPressed(Input.KEY_RIGHT)) {
      col = 1 - col;
    } else if (Input.isJumpPressed()) {
      if (col === 0) _replay();
      else _exitToSelect();
    }
  }

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('mousedown', function (e) {
      if (!window.GameManager || !GameManager.getCurrentScene) return;
      if (GameManager.getCurrentScene() !== GC.SCENE_LEVEL) return;
      var st = (window.Player && Player.getState) ? Player.getState() : null;
      if (st && !st.finished && window.LevelManager && LevelManager.isPracticeMode && LevelManager.isPracticeMode()) {
        var cv0 = document.getElementById('gameCanvas') || document.getElementById('game-canvas');
        if (cv0) {
          var rc0 = cv0.getBoundingClientRect();
          if (rc0 && rc0.width && rc0.height) {
            var px0 = (e.clientX - rc0.left) * (320 / rc0.width);
            var py0 = (e.clientY - rc0.top) * (240 / rc0.height);
            if (px0 >= 118 && px0 <= 160 && py0 >= 204 && py0 <= 234) {
              if (LevelManager.markCheckpoint) LevelManager.markCheckpoint();
              return;
            }
            if (px0 >= 164 && px0 <= 198 && py0 >= 204 && py0 <= 234) {
              if (LevelManager.removeLastCheckpoint) LevelManager.removeLastCheckpoint();
              return;
            }
          }
        }
      }
      if (!st || !st.finished || (st.winTicks || 0) < 45) return;
      var cv = document.getElementById('gameCanvas') || document.getElementById('game-canvas');
      if (!cv) return;
      var rect = cv.getBoundingClientRect();
      if (!rect || !rect.width || !rect.height) return;
      var mx = (e.clientX - rect.left) * (320 / rect.width);
      var my = (e.clientY - rect.top) * (240 / rect.height);

      /* Replay button (x: 92..130, y: 174..212) */
      if (mx >= 90 && mx <= 134 && my >= 172 && my <= 216) {
        col = 0;
        _replay();
        return;
      }
      /* Menu button (x: 190..228, y: 174..212) */
      if (mx >= 188 && mx <= 232 && my >= 172 && my <= 216) {
        col = 1;
        _exitToSelect();
      }
    }, false);
  }

  return {
    open: open,
    update: update,
    getCol: function () { return col; },
    getEndText: function () { return endText; }
  };
})();

/* ================================================================ */
/*  MenuCreator -- Man hinh CreatorLayer (15 o Online/Creator)      */
/* ================================================================ */
window.MenuCreator = (function () {
  var GRID = [
    [
      { key: 'create',    label: 'Create',    locked: false },
      { key: 'saved',     label: 'Saved',     locked: false },
      { key: 'scores',    label: 'Scores',    locked: false },
      { key: 'quests',    label: 'Quests',    locked: false },
      { key: 'versus',    label: 'Versus',    locked: true  }
    ],
    [
      { key: 'themap',    label: 'The Map',   locked: true  },
      { key: 'daily',     label: 'Daily',     locked: false },
      { key: 'weekly',    label: 'Weekly',    locked: false },
      { key: 'event',     label: 'Event',     locked: false },
      { key: 'gauntlets', label: 'Gauntlets', locked: false }
    ],
    [
      { key: 'featured',  label: 'Featured',  locked: false },
      { key: 'lists',     label: 'Lists',     locked: false },
      { key: 'paths',     label: 'Paths',     locked: false },
      { key: 'mappacks',  label: 'Map Packs', locked: false },
      { key: 'search',    label: 'Search',    locked: false }
    ]
  ];
  var row = 2;
  var col = 4; /* Mac dinh highlight Search */
  var focusCorner = 0; /* 0 = grid, 1 = Top-Right Vault (50 Diamonds), 2 = Bottom-Right Treasure Door (5 Keys) */
  var toast = null;
  var toastTicks = 0;
  var pathsOpen = false;
  var pathsSel = 0;
  var PATH_NAMES = ['Fire', 'Ice', 'Poison', 'Shadow', 'Lava', 'Earth', 'Blood', 'Metal', 'Light', 'Souls'];
  var keymasterDialog = null; /* { speaker, text, ticks, side, instant } */
  var keymasterQueue = [];
  var keymasterOnDone = null;
  /* Vault of Secrets (SecretLayer2) state */
  var vaultOpen = false;
  var vaultInput = '';
  var vaultMsg = 'I have heard about you';
  var vaultMsgCol = '#ffffff';
  var vaultBasicIdx = 0;
  var vaultErrIdx = 0;
  var vaultShake = 0;
  var vaultC3Nums = null;
  var vaultC3Ans = '';
  var vaultChallengeShown = false;
  /* Treasure Room (SecretRewardsLayer) state */
  var treasureOpen = false;
  var treasureTier = 0; /* 0=1Key, 1=5Keys, 2=10Keys, 3=25Keys */
  var treasureSel = 0;
  var treasureLockedIdx = 0;
  var treasurePopup = null; /* { chestType, ticks, closing, closeTicks, items, flyList, ... } */
  var treasureAnim = null;  /* { tier, idx, ticks } */
  var treasureSlideX = 0;   /* BoomScrollLayer horizontal slide when changing tier page */
  /* CCTransitionFade(0.5s) cho Vault of Secrets (SecretLayer2) & Treasure Room (SecretRewardsLayer) */
  var subFade = null;       /* { phase: 'out'|'in', alpha: 0..1, onMid: fn } */

  function _runSubFade(onMid) {
    if (subFade) return;
    subFade = { phase: 'out', alpha: 0, onMid: onMid || null };
  }

  function _closeVault() {
    if (!vaultOpen || subFade) return;
    _playQuit();
    _runSubFade(function () {
      vaultOpen = false;
      vaultInput = '';
    });
  }

  function _closeTreasure() {
    if (!treasureOpen || subFade) return;
    _playQuit();
    _runSubFade(function () {
      treasureOpen = false;
      treasurePopup = null;
      treasureAnim = null;
    });
  }

  function _closeTreasurePopup() {
    if (!treasurePopup || treasurePopup.ticks < 94 || treasurePopup.closing) return;
    treasurePopup.closing = true;
    treasurePopup.closeTicks = 0;
    _playQuit();
  }

  var VAULT_LOCKED_MSGS = [
    'You are not ready...',
    "I don't understand why you keep clicking...",
    'This is not the door you are looking for.',
    'RubRub told me not to let anyone in.',
    "I guess you don't like rules...",
    '.<d030>.<d030>.',
    'That is a bad idea...',
    "Don't you have something better to do?",
    "Player used knock.<d040>\nIt's not very effective.",
    "I can't let you in.",
    "Trust me,<d030> you don't want to come in here."
  ];
  var VAULT_BASIC_MSGS = [
    'I have heard about you',
    'You think you can fool me',
    'You are deeply mistaken',
    'Go away!',
    'I should have hid this room better...',
    "You're not supposed to be in here...",
    "RubRub won't like this...",
    'zzzZZZZ...',
    "Don't touch that!",
    'Why you touch my stuff?',
    'This is not the room you are looking for...',
    'Sneaky sneaky...',
    "It's my precious...",
    'You shall not pass!',
    "Don't push the button!",
    'Go collect some stars',
    'Just, stop bothering me',
    '...',
    'GAH!',
    'Fine, press the button'
  ];
  var VAULT_ERR_MSGS = [
    'No, just no',
    'Swing and a miss!',
    'I told you, it wont work...',
    "Door is now open. Oh wait, no it's not.",
    'Is that actually your guess?',
    'Nope',
    'That tickles!',
    'Try harder please',
    "Don't make me angry",
    'Give up, please',
    'Door is still locked',
    'Oh no, you just unlocked... NOTHING',
    'Only 3 attempts left!',
    'Only 2 attempts left!',
    'LAST ATTEMPT!',
    'Just kidding, unlimited attempts',
    'How about no?',
    'Error, error. Bad answers.',
    'May I suggest thinking?',
    'WRONG'
  ];
  var TREASURE_LOCKED_MSGS = [
    'The <cg>chest</c> is not ready.',
    "It's still not ready.<d030>.<d030>.",
    'Seriously, <d040><cr>stop</c>.',
    "Don't make me do it...",
    '<co>S <d020>T <d020>O <d020>P</c>',
    'El cofre esta cerrado.',
    'This is getting ridiculous.',
    "I really can't help you."
  ];
  var TREASURE_TIERS = [
    { cost: 1,  count: 8, title: '1 Key Chests',   closed: 'chest_01_02_001.png', open: 'chest_01_04_001.png', orbs: [25, 65],   dias: [2, 6],   shardChance: 0.55 },
    { cost: 5,  count: 8, title: '5 Key Chests',   closed: 'chest_02_02_001.png', open: 'chest_02_04_001.png', orbs: [120, 260], dias: [10, 20], shardChance: 0.90 },
    { cost: 10, count: 4, title: '10 Key Chests',  closed: 'chest_03_02_001.png', open: 'chest_03_04_001.png', orbs: [300, 520], dias: [25, 42], shardChance: 1.00 },
    { cost: 25, count: 4, title: '25 Key Chests',  closed: 'chest_04_02_001.png', open: 'chest_04_04_001.png', orbs: [750, 1200],dias: [50, 85], shardChance: 1.00 }
  ];
  var TREASURE_SHARDS = [
    { key: 'shardFire',   name: 'Fire Shard',   icon: 'fireShardBig_001.png',   small: 'fireShardSmall_001.png',   col: '#ff6622' },
    { key: 'shardIce',    name: 'Ice Shard',    icon: 'iceShardBig_001.png',    small: 'iceShardSmall_001.png',    col: '#55ddff' },
    { key: 'shardPoison', name: 'Poison Shard', icon: 'poisonShardBig_001.png', small: 'poisonShardSmall_001.png', col: '#55ee44' },
    { key: 'shardShadow', name: 'Shadow Shard', icon: 'shadowShardBig_001.png', small: 'shadowShardSmall_001.png', col: '#cc66ff' },
    { key: 'shardLava',   name: 'Lava Shard',   icon: 'lavaShardBig_001.png',   small: 'lavaShardSmall_001.png',   col: '#ffaa22' }
  ];
  var questsOpen = false;
  var questsLoading = false;
  var questsError = null;
  var questsInfoOpen = false;
  var questsSel = 0;
  var questsList = []; /* [{ id, type, goal, reward, name, cur, claimed }] */
  var questsTimeLeft = 0;
  var questsFetchedAt = 0;

  function _getLiveQuestTotals() {
    var orbs = (window.LevelManager && LevelManager.getTotalOrbs) ? (LevelManager.getTotalOrbs() || 0) : 0;
    var stars = 0, coins = 0;
    try {
      var pr = (window.Storage && Storage.getProgress) ? Storage.getProgress() : null;
      if (pr) {
        if (typeof pr.stars === 'number') stars = pr.stars;
        if (typeof pr.userCoins === 'number') coins = pr.userCoins;
        else if (typeof pr.coins === 'number') coins = pr.coins;
        if (!orbs && typeof pr.orbs === 'number') orbs = pr.orbs;
      }
    } catch (e) {}
    return { orbs: orbs, coins: coins, stars: stars };
  }

  function _statForQuestType(tot, type) {
    if (type === 2) return tot.coins;
    if (type === 3) return tot.stars;
    return tot.orbs;
  }

  function _syncQuestsFromServer(data) {
    var tot = _getLiveQuestTotals();
    var stg = (window.Storage && Storage.getSettings) ? (Storage.getSettings() || {}) : {};
    var qsMap = stg.questsState || {};
    var changed = false;
    var out = [];
    var raw = (data && data.quests) ? data.quests : [];
    for (var i = 0; i < raw.length; i++) {
      var q = raw[i];
      var qKey = q.id + '_' + q.type + '_' + q.goal + '_' + q.name;
      var curStat = _statForQuestType(tot, q.type);
      if (!qsMap[qKey]) {
        qsMap[qKey] = { base: curStat, claimed: false };
        changed = true;
      }
      var rec = qsMap[qKey];
      var prog = Math.max(0, Math.min(q.goal, curStat - (rec.base || 0)));
      out.push({
        key: qKey,
        id: q.id,
        type: q.type,
        goal: q.goal,
        reward: q.reward,
        name: q.name,
        cur: prog,
        claimed: !!rec.claimed
      });
    }
    if (changed && window.Storage && Storage.saveSettings) {
      stg.questsState = qsMap;
      Storage.saveSettings(stg);
    }
    questsList = out;
    questsTimeLeft = (data && typeof data.timeLeft === 'number') ? data.timeLeft : 0;
    questsFetchedAt = (data && data.fetchedAt) ? data.fetchedAt : Date.now();
  }

  function _refreshQuestProgress() {
    if (!questsList.length) return;
    var tot = _getLiveQuestTotals();
    var stg = (window.Storage && Storage.getSettings) ? (Storage.getSettings() || {}) : {};
    var qsMap = stg.questsState || {};
    for (var i = 0; i < questsList.length; i++) {
      var q = questsList[i];
      var rec = qsMap[q.key] || { base: 0, claimed: false };
      q.cur = Math.max(0, Math.min(q.goal, _statForQuestType(tot, q.type) - (rec.base || 0)));
      q.claimed = !!rec.claimed;
    }
  }

  function _claimQuest(idx) {
    var q = questsList[idx];
    if (!q) return;
    if (q.claimed) { _say('Reward already claimed!'); return; }
    if (q.cur < q.goal) { return; }
    q.claimed = true;
    try {
      if (window.Storage && Storage.getSettings && Storage.saveSettings) {
        var stg = Storage.getSettings() || {};
        if (!stg.questsState) stg.questsState = {};
        if (!stg.questsState[q.key]) stg.questsState[q.key] = { base: 0, claimed: true };
        stg.questsState[q.key].claimed = true;
        Storage.saveSettings(stg);
      }
      if (window.Storage && Storage.getProgress && Storage.saveProgress) {
        var pr = Storage.getProgress() || {};
        pr.diamonds = (pr.diamonds || 0) + (q.reward || 0);
        Storage.saveProgress(pr);
      }
    } catch (eC) {}
    if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('secret');
    _say('+' + q.reward + ' Diamonds!');
  }

  function _openQuests() {
    questsOpen = true;
    questsInfoOpen = false;
    questsSel = 0;
    questsError = null;
    if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('click');
    if (questsList.length) {
      _refreshQuestProgress();
    }
    if (window.GDApi && GDApi.getChallenges) {
      questsLoading = !questsList.length;
      GDApi.getChallenges(function (err, data) {
        questsLoading = false;
        if (!err && data && data.quests && data.quests.length) {
          questsError = null;
          _syncQuestsFromServer(data);
        } else if (!questsList.length) {
          questsError = err || 'Could not load quests';
        }
      });
    } else {
      questsLoading = false;
      if (!questsList.length) questsError = 'Online API unavailable';
    }
  }

  function _getProgressSafe() {
    try {
      if (window.Storage && Storage.getProgress) return Storage.getProgress() || {};
    } catch (eP) {}
    return {};
  }

  function _saveProgressSafe(pr) {
    try {
      if (window.Storage && Storage.saveProgress) Storage.saveProgress(pr);
      if (window.LevelManager && LevelManager.reloadProgress) LevelManager.reloadProgress();
    } catch (eS) {}
  }

  function _showKeymasterLines(lines, onDone) {
    if (!lines || !lines.length) return;
    keymasterQueue = lines.slice(1);
    keymasterOnDone = onDone || null;
    var r = Math.random();
    keymasterDialog = {
      speaker: 'The Keymaster',
      text: lines[0],
      ticks: 0,
      side: (r < 0.38) ? 2 : ((r < 0.76) ? 3 : 1),
      instant: false
    };
    if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('click');
  }

  function open() {
    if (window.Assets && Assets.ensureSecretSheets) Assets.ensureSecretSheets();
    toast = null;
    toastTicks = 0;
    focusCorner = 0;
    pathsOpen = false;
    questsOpen = false;
    questsInfoOpen = false;
    keymasterDialog = null;
    keymasterQueue = [];
    keymasterOnDone = null;
    vaultOpen = false;
    vaultInput = '';
    vaultShake = 0;
    treasureOpen = false;
    treasurePopup = null;
    treasureAnim = null;
    treasureSlideX = 0;
    subFade = null;
  }

  /* CreatorLayer::onSecretVault (libcocos2dcpp.so 0x6cae6c): 50 Diamonds to unlock Vault of Secrets */
  function _onSecretVault() {
    if (subFade) return;
    var pr = _getProgressSafe();
    var dias = Number(pr.diamonds) || 0;
    if (dias < 50) {
      var idx = Number(pr.vaultClickCount) || 0;
      var msg = VAULT_LOCKED_MSGS[idx % VAULT_LOCKED_MSGS.length];
      pr.vaultClickCount = idx + 1;
      _saveProgressSafe(pr);
      _showKeymasterLines([msg]);
      return;
    }
    /* Unlocked! CCTransitionFade(0.5s) vao SecretLayer2 (Vault of Secrets) */
    if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('click');
    _runSubFade(function () {
      var prV = _getProgressSafe();
      vaultOpen = true;
      vaultInput = '';
      vaultMsg = VAULT_BASIC_MSGS[0];
      vaultMsgCol = '#ffffff';
      vaultShake = 0;
      vaultC3Nums = null;
      vaultC3Ans = '';
      vaultChallengeShown = !!(prV.vaultCodes && prV.vaultCodes.thechallenge);
    });
  }

  /* SecretLayer2::onSubmit (libcocos2dcpp.so 0x94314c): exact GD Vault of Secrets codes */
  function _submitVaultCode() {
    var raw = String(vaultInput || '').trim();
    var code = raw.toLowerCase().replace(/\s+/g, '');
    if (!code) {
      vaultBasicIdx = (vaultBasicIdx + 1) % VAULT_BASIC_MSGS.length;
      vaultMsg = VAULT_BASIC_MSGS[vaultBasicIdx];
      vaultMsgCol = '#ffffff';
      vaultShake = 10;
      if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('click');
      return;
    }
    vaultInput = '';
    var pr = _getProgressSafe();
    if (!pr.vaultCodes) pr.vaultCodes = {};

    /* Check cod3breaker cipher answer first */
    if (vaultC3Nums && code === vaultC3Ans) {
      vaultC3Nums = null;
      vaultC3Ans = '';
      if (!pr.vaultCodes.cod3breaker) {
        pr.vaultCodes.cod3breaker = 1;
        pr.orbs = (Number(pr.orbs) || 0) + 500;
        pr.diamonds = (Number(pr.diamonds) || 0) + 15;
        _saveProgressSafe(pr);
        vaultMsg = 'Impressive... (+500 Orbs, +15 Diamonds!)';
      } else {
        vaultMsg = 'Impressive...';
      }
      vaultMsgCol = '#66ff66';
      if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('secret');
      return;
    }

    if (code === 'cod3breaker') {
      var n1 = 10 + Math.floor(Math.random() * 20);
      var n2 = n1 + 1 + Math.floor(Math.random() * 18);
      var n3 = n2 + 1 + Math.floor(Math.random() * 18);
      var n4 = n3 + 1 + Math.floor(Math.random() * 18);
      var n5 = n4 + 1 + Math.floor(Math.random() * 18);
      var n6 = n5 + 1 + Math.floor(Math.random() * 18);
      vaultC3Nums = [n1, n2, n3, n4, n5, n6];
      vaultC3Ans = String(n2 - n1) + String(n3 - n2) + String(n4 - n3) + String(n5 - n4) + String(n6 - n5);
      vaultMsg = vaultC3Nums.join('  ');
      vaultMsgCol = '#ffe040';
      if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('click');
      return;
    }

    var REWARD_CODES = {
      brainpower:         { msg: 'O-oooooooooo AAAAE-A-A-I-A-U- JO-oooooooooooo!', orbs: 500, dias: 10 },
      octocube:           { msg: 'Ugh... Slippery', orbs: 500, dias: 10 },
      seven:              { msg: 'I should have been a doctor...', orbs: 500, dias: 10 },
      thechickenisonfire: { msg: 'Indeed it is...', orbs: 500, dias: 10 },
      gimmiethecolor:     { msg: 'How many colors do you need?', orbs: 500, dias: 10 },
      thechickenisready:  { msg: 'You overcooked it again!', orbs: 500, dias: 10 },
      d4shg30me7ry:       { msg: 'Good times', orbs: 500, dias: 10 },
      glubfub:            { msg: 'NOOOO!! THIEF! THIEF!', orbs: 250, dias: 10, coin: 1, key: 1 }
    };
    if (REWARD_CODES[code]) {
      var rc = REWARD_CODES[code];
      if (!pr.vaultCodes[code]) {
        pr.vaultCodes[code] = 1;
        pr.orbs = (Number(pr.orbs) || 0) + (rc.orbs || 0);
        pr.diamonds = (Number(pr.diamonds) || 0) + (rc.dias || 0);
        if (rc.coin) pr.totalCoins = (Number(pr.totalCoins) || 0) + rc.coin;
        if (rc.key) pr.keys = (Number(pr.keys) || 0) + rc.key;
        _saveProgressSafe(pr);
        vaultMsg = rc.msg + ' (Unlocked!)';
        if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('secret');
      } else {
        vaultMsg = rc.msg;
        if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('click');
      }
      vaultMsgCol = '#66ff66';
      return;
    }

    if (code === 'thechallenge') {
      vaultChallengeShown = true;
      pr.vaultCodes.thechallenge = 1;
      _saveProgressSafe(pr);
      vaultMsg = 'My level? You want to try it!?';
      vaultMsgCol = '#ffe040';
      if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('secret');
      return;
    }

    /* Player's current star count code */
    var starCount = Number(pr.totalStars) || 0;
    if (starCount > 0 && code === String(starCount)) {
      if (!pr.vaultCodes.stars) {
        pr.vaultCodes.stars = 1;
        pr.orbs = (Number(pr.orbs) || 0) + 500;
        pr.diamonds = (Number(pr.diamonds) || 0) + 10;
        _saveProgressSafe(pr);
        vaultMsg = 'I wish I had that many shinies... (+500 Orbs!)';
        if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('secret');
      } else {
        vaultMsg = 'I wish I had that many shinies...';
      }
      vaultMsgCol = '#66ff66';
      return;
    }

    var FUN_CODES = {
      unicorn: 'Why do they have a horn?',
      battop: 'He could be watching us right now...',
      rubrubpowah123: 'Ultimate Haxxor mode enabled. Not...',
      kappa: 'There is no Kappa icon...',
      robtop: 'RUBRUBRUBRUBRUBRUB'
    };
    if (FUN_CODES[code]) {
      vaultMsg = FUN_CODES[code];
      vaultMsgCol = '#66e0ff';
      vaultShake = 8;
      if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('click');
      return;
    }

    /* Wrong code */
    vaultMsg = VAULT_ERR_MSGS[vaultErrIdx % VAULT_ERR_MSGS.length];
    vaultErrIdx++;
    vaultMsgCol = '#ff6666';
    vaultShake = 14;
    if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('quit');
  }

  function _onVaultChallengePlay() {
    var pr = _getProgressSafe();
    var dias = Number(pr.diamonds) || 0;
    if (dias < 200) {
      _showKeymasterLines(['You need <cy>200</c> <cb>Diamonds</c>,<d020>\nto play <cy>The Challenge</c>!']);
      return;
    }
    if (!pr.vaultCodes) pr.vaultCodes = {};
    if (!pr.vaultCodes.challengeCleared) {
      pr.vaultCodes.challengeCleared = 1;
      pr.orbs = (Number(pr.orbs) || 0) + 1000;
      pr.keys = (Number(pr.keys) || 0) + 2;
      _saveProgressSafe(pr);
      if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('secret');
      _showKeymasterLines(['Impressive!<d020>\nYou beat <cy>The Challenge</c>!<d020> +1000 Orbs, +2 <cg>Keys</c>!']);
    } else {
      _showKeymasterLines(['You already conquered <cy>The Challenge</c>!']);
    }
  }

  /* CreatorLayer::onTreasureRoom (libcocos2dcpp.so 0x6cb2a8): 5 Demon Keys to unlock Treasure Room */
  function _onTreasureRoom() {
    if (subFade) return;
    var pr = _getProgressSafe();
    var keys = Number(pr.keys) || 0;
    if (pr.treasureUnlocked) {
      if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('click');
      _runSubFade(function () {
        treasureOpen = true;
        treasurePopup = null;
        treasureAnim = null;
        treasureSlideX = 0;
      });
      return;
    }
    if (keys <= 0) {
      _showKeymasterLines(['Bring me <cy>5</c> <cg>keys</c>,<d020>\nand I will let you pass.']);
    } else if (keys < 5) {
      var rem = 5 - keys;
      _showKeymasterLines(['Collect <cy>' + rem + '</c> more <cg>key' + (rem === 1 ? '' : 's') + '</c>,<d020>\nand I will let you pass.']);
    } else {
      /* Exact 3-page Keymaster unlock dialog from CreatorLayer::onTreasureRoom (0x6cb498..0x6cb588) */
      _showKeymasterLines([
        'Well, well, well.<d035>\nLook who it is.',
        'I see you have the <cg>keys</c>.<d040>\nBut what comes next?',
        'The <co>door</c> is open.<d040>\nTime to find out<d010>.<d010>.<d010>.'
      ], function () {
        var pr2 = _getProgressSafe();
        pr2.treasureUnlocked = true;
        _saveProgressSafe(pr2);
        if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('secret');
        _runSubFade(function () {
          treasureOpen = true;
          treasureTier = 0;
          treasureSel = 0;
          treasurePopup = null;
          treasureAnim = null;
          treasureSlideX = 0;
        });
      });
    }
  }

  function _openTreasureChest(tierIdx, chestIdx) {
    var tier = TREASURE_TIERS[tierIdx];
    if (!tier || chestIdx < 0 || chestIdx >= tier.count) return;
    var pr = _getProgressSafe();
    if (!pr.treasureChests) pr.treasureChests = {};
    var cKey = tier.cost + '_' + chestIdx;
    if (pr.treasureChests[cKey]) {
      _say('Chest already opened!');
      return;
    }
    var keys = Number(pr.keys) || 0;
    if (keys < tier.cost) {
      var need = tier.cost - keys;
      var line = (treasureLockedIdx === 0)
        ? ('You need <cy>' + need + '</c> more <cg>key' + (need === 1 ? '' : 's') + '</c><d020>\nto open this chest!')
        : TREASURE_LOCKED_MSGS[(treasureLockedIdx - 1) % TREASURE_LOCKED_MSGS.length];
      treasureLockedIdx++;
      _showKeymasterLines([line]);
      return;
    }
    /* Spend keys & grant rewards */
    var orbsBefore = Number(pr.orbs) || 0;
    var diasBefore = Number(pr.diamonds) || 0;
    pr.keys = keys - tier.cost;
    pr.treasureChests[cKey] = 1;
    var orbsWon = tier.orbs[0] + Math.floor(Math.random() * (tier.orbs[1] - tier.orbs[0] + 1));
    orbsWon = Math.round(orbsWon / 5) * 5;
    var diasWon = tier.dias[0] + Math.floor(Math.random() * (tier.dias[1] - tier.dias[0] + 1));
    var items = [
      { type: 'orbs', icon: 'currencyOrbIcon_001.png', count: orbsWon, label: '+' + orbsWon + ' Orbs', col: '#38e8ff' },
      { type: 'diamonds', icon: 'GJ_bigDiamond_001.png', count: diasWon, label: '+' + diasWon + ' Diamonds', col: '#66ffff' }
    ];
    pr.orbs = orbsBefore + orbsWon;
    pr.diamonds = diasBefore + diasWon;
    var chosenShard = null;
    var shardBefore = 0, shQty = 0;
    if (Math.random() < tier.shardChance) {
      chosenShard = TREASURE_SHARDS[Math.floor(Math.random() * TREASURE_SHARDS.length)];
      shQty = (tier.cost >= 10) ? 2 : 1;
      shardBefore = Number(pr[chosenShard.key]) || 0;
      pr[chosenShard.key] = shardBefore + shQty;
      items.push({ type: 'shard', icon: chosenShard.icon, small: chosenShard.small, count: shQty, label: '+' + shQty + ' ' + chosenShard.name, col: chosenShard.col });
    }
    _saveProgressSafe(pr);

    /* Tao danh sach hat bay (Orbs, Diamonds, Shard) giong het hieu ung mo ruong Rewards */
    var flyList = [];
    var nOrbFly = Math.min(28, Math.max(14, Math.round(orbsWon / 10)));
    var fi;
    for (fi = 0; fi < nOrbFly; fi++) {
      var sideO = (fi % 2 === 0) ? -1 : 1;
      var spreadO = 26 + Math.random() * 112;
      flyList.push({
        kind: 'orb',
        icon: 'currencyOrb_001.png',
        sz: 8 + (fi % 3) * 2.5,
        vx: sideO * spreadO,
        vy0: -(38 + Math.random() * 62),
        grav: 165 + Math.random() * 75,
        tx: 308,
        ty: 11,
        delay: (fi % 6) * 2,
        dur: 46 + (fi % 5) * 4
      });
    }
    var nDiaFly = Math.min(12, Math.max(4, diasWon));
    for (fi = 0; fi < nDiaFly; fi++) {
      var sideD = (fi % 2 === 0) ? -1 : 1;
      var spreadD = 34 + Math.random() * 104;
      flyList.push({
        kind: 'diamond',
        icon: 'GJ_bigDiamond_001.png',
        sz: 15 + (fi % 2) * 3,
        rot: (Math.random() - 0.5) * 0.65,
        vx: sideD * spreadD,
        vy0: -(45 + Math.random() * 55),
        grav: 175 + Math.random() * 65,
        tx: 308,
        ty: 30,
        delay: 2 + fi * 2,
        dur: 50 + (fi % 4) * 4
      });
    }
    if (chosenShard) {
      for (fi = 0; fi < shQty; fi++) {
        flyList.push({
          kind: 'shard',
          icon: chosenShard.icon,
          sz: 17,
          rot: -0.2 + fi * 0.35,
          vx: (fi === 0 ? 72 : -68),
          vy0: -68,
          grav: 185,
          tx: 308,
          ty: 50,
          delay: 4 + fi * 4,
          dur: 54
        });
      }
    }

    treasureAnim = { tier: tierIdx, idx: chestIdx, ticks: 0 };
    treasurePopup = {
      chestType: tierIdx + 1,
      chestSprite: tier.open,
      title: tier.cost + '-Key Chest Opened!',
      ticks: 0,
      opened: false,
      items: items,
      flyList: flyList,
      orbsBefore: orbsBefore,
      orbsAfter: orbsBefore + orbsWon,
      diasBefore: diasBefore,
      diasAfter: diasBefore + diasWon,
      extraBefore: shardBefore,
      extraAfter: shardBefore + shQty,
      extraSmallIcon: chosenShard ? chosenShard.small : null
    };
    if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('play');
  }

  function _dismissKeymaster() {
    if (!keymasterDialog || keymasterDialog.closing) return;
    var plainLen = keymasterDialog.text.replace(/<[^>]+>/g, '').length;
    var revealed = Math.floor(Math.max(0, keymasterDialog.ticks - 6) * 0.75);
    if (!keymasterDialog.instant && revealed < plainLen) {
      keymasterDialog.instant = true;
      return;
    }
    if (keymasterQueue && keymasterQueue.length > 0) {
      var nextTxt = keymasterQueue.shift();
      keymasterDialog = {
        speaker: 'The Keymaster',
        text: nextTxt,
        ticks: 0,
        side: keymasterDialog.side,
        instant: false
      };
      if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('click');
      return;
    }
    /* Smooth slide-out / fade-out exit animation (10 ticks) */
    keymasterDialog.closing = true;
    keymasterDialog.closeTicks = 0;
  }

  function _say(msg) {
    toast = msg;
    toastTicks = 100;
  }

  function _playQuit() {
    if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('quit');
  }

  function _exit() {
    _playQuit();
    if (window.GameManager && GameManager.transitionTo) {
      GameManager.transitionTo(GC.SCENE_MENU);
    } else if (window.GameManager) {
      GameManager.switchTo(GC.SCENE_MENU);
    }
  }

  function _openScene(scene, fn) {
    _playQuit();
    if (window.GameManager && GameManager.transitionTo) {
      GameManager.transitionTo(scene, fn);
    } else {
      if (fn) fn();
      if (window.GameManager) GameManager.switchTo(scene);
    }
  }

  function _activate(r, c) {
    var item = GRID[r][c];
    if (!item) return;
    if (item.locked) {
      _say('Coming soon in GD 2.2!');
      return;
    }
    if (item.key === 'create') {
      _openScene(GC.SCENE_MY_LEVELS, function () {
        if (window.MenuMyLevels && MenuMyLevels.open) MenuMyLevels.open();
      });
    } else if (item.key === 'search') {
      _openScene(GC.SCENE_SEARCH, function () {
        if (window.MenuSearch && MenuSearch.open) MenuSearch.open();
      });
    } else if (item.key === 'saved') {
      _openScene(GC.SCENE_BROWSER, function () {
        if (window.MenuBrowser && MenuBrowser.open) MenuBrowser.open({ mode: 'saved', title: 'Saved Levels' });
      });
    } else if (item.key === 'featured') {
      _openScene(GC.SCENE_BROWSER, function () {
        if (window.MenuBrowser && MenuBrowser.open) MenuBrowser.open({ mode: 'search', title: 'Featured', query: { type: 6, featured: 1 } });
      });
    } else if (item.key === 'daily') {
      _openScene(GC.SCENE_BROWSER, function () {
        if (window.MenuBrowser && MenuBrowser.open) MenuBrowser.open({ mode: 'daily', dailyType: 0, title: 'Daily Level' });
      });
    } else if (item.key === 'weekly') {
      _openScene(GC.SCENE_BROWSER, function () {
        if (window.MenuBrowser && MenuBrowser.open) MenuBrowser.open({ mode: 'daily', dailyType: 1, title: 'Weekly Demon' });
      });
    } else if (item.key === 'event') {
      _openScene(GC.SCENE_BROWSER, function () {
        if (window.MenuBrowser && MenuBrowser.open) MenuBrowser.open({ mode: 'daily', dailyType: 2, title: 'Event Level' });
      });
    } else if (item.key === 'gauntlets') {
      _openScene(GC.SCENE_BROWSER, function () {
        if (window.MenuBrowser && MenuBrowser.open) MenuBrowser.open({ mode: 'gauntlets', title: 'Gauntlets' });
      });
    } else if (item.key === 'mappacks') {
      _openScene(GC.SCENE_BROWSER, function () {
        if (window.MenuBrowser && MenuBrowser.open) MenuBrowser.open({ mode: 'mappacks', title: 'Map Packs' });
      });
    } else if (item.key === 'scores') {
      _openScene(GC.SCENE_BROWSER, function () {
        if (window.MenuBrowser && MenuBrowser.open) MenuBrowser.open({ mode: 'scores', title: 'Top Leaderboard' });
      });
    } else if (item.key === 'lists') {
      _openScene(GC.SCENE_BROWSER, function () {
        if (window.MenuBrowser && MenuBrowser.open) MenuBrowser.open({ mode: 'lists', title: 'Top Lists' });
      });
    } else if (item.key === 'quests') {
      _openQuests();
    } else if (item.key === 'paths') {
      pathsOpen = true;
      pathsSel = 0;
      if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('click');
    } else {
      _say(item.label + ': Requires GD account');
    }
  }

  function update() {
    if (toastTicks > 0) {
      toastTicks--;
      if (toastTicks === 0) toast = null;
    }
    /* CCTransitionFade(0.5s) update: 12 ticks fade-out -> switch -> 12 ticks fade-in */
    if (subFade) {
      if (subFade.phase === 'out') {
        subFade.alpha += 1 / 12;
        if (subFade.alpha >= 1) {
          subFade.alpha = 1;
          var midFn = subFade.onMid;
          subFade.onMid = null;
          if (midFn) midFn();
          subFade.phase = 'in';
        }
      } else {
        subFade.alpha -= 1 / 12;
        if (subFade.alpha <= 0) {
          subFade = null;
        }
      }
      return;
    }
    if (keymasterDialog) {
      if (keymasterDialog.closing) {
        keymasterDialog.closeTicks = (keymasterDialog.closeTicks || 0) + 1;
        if (keymasterDialog.closeTicks >= 10) {
          keymasterDialog = null;
          var cbDone = keymasterOnDone;
          keymasterOnDone = null;
          if (cbDone) cbDone();
        }
      } else {
        keymasterDialog.ticks++;
      }
    }
    if (vaultShake > 0) vaultShake--;
    if (Math.abs(treasureSlideX) > 0.5) treasureSlideX *= 0.72;
    else treasureSlideX = 0;
    if (treasureAnim) {
      treasureAnim.ticks++;
      if (treasureAnim.ticks > 36) treasureAnim = null;
    }
    if (treasurePopup) {
      if (treasurePopup.closing) {
        treasurePopup.closeTicks = (treasurePopup.closeTicks || 0) + 1;
        if (treasurePopup.closeTicks >= 10) {
          treasurePopup = null;
        }
      } else {
        treasurePopup.ticks++;
        if (treasurePopup.ticks === 44 && !treasurePopup.opened) {
          treasurePopup.opened = true;
          if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('secret');
        }
      }
    }
    if (!window.Input) return;

    if (keymasterDialog) {
      if (!keymasterDialog.closing && (Input.isPressed(Input.KEY_BACK) || Input.isJumpPressed())) {
        _dismissKeymaster();
      }
      return;
    }
    if (vaultOpen) {
      if (Input.isPressed(Input.KEY_BACK)) {
        _closeVault();
      }
      return;
    }
    if (treasureOpen) {
      if (treasurePopup) {
        if (!treasurePopup.closing && treasurePopup.ticks >= 94 && (Input.isPressed(Input.KEY_BACK) || Input.isJumpPressed())) {
          _closeTreasurePopup();
        }
        return;
      }
      if (Input.isPressed(Input.KEY_BACK)) {
        _closeTreasure();
        return;
      }
      var curT = TREASURE_TIERS[treasureTier];
      var colsT = (curT.count > 4) ? 4 : curT.count;
      if (Input.isPressed(Input.KEY_LEFT)) {
        if (treasureSel % colsT === 0) {
          treasureTier = (treasureTier + TREASURE_TIERS.length - 1) % TREASURE_TIERS.length;
          treasureSel = 0;
          treasureSlideX = -260;
        } else {
          treasureSel--;
        }
      }
      if (Input.isPressed(Input.KEY_RIGHT)) {
        if (treasureSel % colsT === colsT - 1) {
          treasureTier = (treasureTier + 1) % TREASURE_TIERS.length;
          treasureSel = 0;
          treasureSlideX = 260;
        } else {
          treasureSel++;
        }
      }
      if (Input.isPressed(Input.KEY_UP) && curT.count > 4) {
        treasureSel = (treasureSel + 4) % curT.count;
      }
      if (Input.isPressed(Input.KEY_DOWN) && curT.count > 4) {
        treasureSel = (treasureSel + 4) % curT.count;
      }
      if (Input.isJumpPressed()) {
        _openTreasureChest(treasureTier, treasureSel);
      }
      return;
    }
    if (questsOpen) {
      if (questsInfoOpen) {
        if (Input.isPressed(Input.KEY_BACK) || Input.isJumpPressed()) {
          questsInfoOpen = false;
          _playQuit();
        }
        return;
      }
      if (Input.isPressed(Input.KEY_BACK)) {
        questsOpen = false;
        _playQuit();
        return;
      }
      if (Input.isPressed(Input.KEY_UP)) questsSel = (questsSel + 2) % 3;
      if (Input.isPressed(Input.KEY_DOWN)) questsSel = (questsSel + 1) % 3;
      if (Input.isPressed(Input.KEY_RIGHT)) {
        questsInfoOpen = true;
        if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('click');
        return;
      }
      if (Input.isJumpPressed()) {
        if (questsError && !questsList.length) _openQuests();
        else _claimQuest(questsSel);
      }
      return;
    }
    if (pathsOpen) {
      if (Input.isPressed(Input.KEY_BACK)) {
        pathsOpen = false;
        _playQuit();
        return;
      }
      if (Input.isPressed(Input.KEY_RIGHT) || Input.isPressed(Input.KEY_DOWN)) pathsSel = (pathsSel + 1) % 10;
      if (Input.isPressed(Input.KEY_LEFT) || Input.isPressed(Input.KEY_UP)) pathsSel = (pathsSel + 9) % 10;
      if (Input.isJumpPressed()) {
        _say('Path of ' + PATH_NAMES[pathsSel] + ': 25,000 Orbs to unlock');
      }
      return;
    }

    if (Input.isPressed(Input.KEY_BACK)) { _exit(); return; }
    if (focusCorner === 1) {
      if (Input.isPressed(Input.KEY_LEFT))  { focusCorner = 0; col = 4; row = 0; }
      if (Input.isPressed(Input.KEY_DOWN))  { focusCorner = 2; }
      if (Input.isPressed(Input.KEY_RIGHT)) { focusCorner = 0; col = 0; row = 0; }
      if (Input.isJumpPressed()) _onSecretVault();
      return;
    }
    if (focusCorner === 2) {
      if (Input.isPressed(Input.KEY_LEFT))  { focusCorner = 0; col = 4; row = 2; }
      if (Input.isPressed(Input.KEY_UP))    { focusCorner = 1; }
      if (Input.isPressed(Input.KEY_RIGHT)) { focusCorner = 0; col = 0; row = 2; }
      if (Input.isJumpPressed()) _onTreasureRoom();
      return;
    }
    if (Input.isPressed(Input.KEY_LEFT))  col = (col + 4) % 5;
    if (Input.isPressed(Input.KEY_RIGHT)) {
      if (row === 0 && col === 4) focusCorner = 1;
      else if (row === 2 && col === 4) focusCorner = 2;
      else col = (col + 1) % 5;
    }
    if (Input.isPressed(Input.KEY_UP)) {
      if (row === 0 && col === 4) focusCorner = 1;
      else row = (row + 2) % 3;
    }
    if (Input.isPressed(Input.KEY_DOWN)) {
      if (row === 2 && col === 4) focusCorner = 2;
      else row = (row + 1) % 3;
    }
    if (Input.isJumpPressed()) _activate(row, col);
  }

  if (typeof window !== 'undefined' && window.addEventListener) {
    /* Keyboard typing inside Vault of Secrets (SecretLayer2) */
    window.addEventListener('keydown', function (e) {
      if (!vaultOpen || keymasterDialog) return;
      if (!window.GameManager || !GameManager.getCurrentScene || GameManager.getCurrentScene() !== GC.SCENE_CREATOR) return;
      var k = e.key || '';
      if (k === 'Escape') {
        _closeVault();
        if (e.preventDefault) e.preventDefault();
        return;
      }
      if (k === 'Enter') {
        _submitVaultCode();
        if (e.preventDefault) e.preventDefault();
        return;
      }
      if (k === 'Backspace') {
        if (vaultInput.length > 0) {
          vaultInput = vaultInput.slice(0, -1);
          if (e.preventDefault) e.preventDefault();
        }
        return;
      }
      if (k.length === 1 && /[a-zA-Z0-9 _\-]/.test(k) && vaultInput.length < 24) {
        vaultInput += k;
        if (e.preventDefault) e.preventDefault();
      }
    }, false);

    window.addEventListener('mousedown', function (e) {
      if (!window.GameManager || !GameManager.getCurrentScene) return;
      if (GameManager.getCurrentScene() !== GC.SCENE_CREATOR) return;
      var cv = document.getElementById('gameCanvas') || document.getElementById('game-canvas');
      if (!cv) return;
      var rect = cv.getBoundingClientRect();
      if (!rect || !rect.width || !rect.height) return;
      var mx = (e.clientX - rect.left) * (320 / rect.width);
      var my = (e.clientY - rect.top) * (240 / rect.height);

      if (subFade) return;
      if (keymasterDialog) { _dismissKeymaster(); return; }
      if (vaultOpen) {
        /* Back arrow top-left */
        if (mx <= 38 && my <= 38) { _closeVault(); return; }
        /* Input box click -> prompt helper on touch/KaiOS */
        if (mx >= 72 && mx <= 248 && my >= 68 && my <= 98) {
          if (typeof window.prompt === 'function') {
            var typed = window.prompt('Vault of Secrets - Enter Code:', vaultInput);
            if (typed !== null) {
              vaultInput = String(typed).slice(0, 24);
              if (vaultInput.trim().length > 0) _submitVaultCode();
            }
          }
          return;
        }
        /* Center Keymaster Lock button -> submit code or talk */
        if (mx >= 122 && mx <= 198 && my >= 112 && my <= 194) {
          _submitVaultCode();
          return;
        }
        /* Revealed "The Challenge" Play button on left */
        if (vaultChallengeShown && mx >= 26 && mx <= 86 && my >= 118 && my <= 184) {
          _onVaultChallengePlay();
          return;
        }
        /* Bottom-right secret door */
        if (mx >= 274 && my >= 186) {
          _showKeymasterLines(["Don't touch that door...<d030>\nThe Chamber of Time is sealed!"]);
          return;
        }
        return;
      }
      if (treasureOpen) {
        if (treasurePopup) {
          _closeTreasurePopup();
          return;
        }
        /* Back arrow top-left */
        if (mx <= 38 && my <= 38) { _closeTreasure(); return; }
        /* Left / Right tier arrows */
        if (mx <= 32 && my >= 95 && my <= 155) {
          treasureTier = (treasureTier + TREASURE_TIERS.length - 1) % TREASURE_TIERS.length;
          treasureSel = 0;
          treasureSlideX = -260;
          if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('click');
          return;
        }
        if (mx >= 288 && my >= 95 && my <= 155) {
          treasureTier = (treasureTier + 1) % TREASURE_TIERS.length;
          treasureSel = 0;
          treasureSlideX = 260;
          if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('click');
          return;
        }
        /* Click any chest on current tier page */
        var curT2 = TREASURE_TIERS[treasureTier];
        var cols2 = (curT2.count > 4) ? 4 : curT2.count;
        var rows2 = Math.ceil(curT2.count / cols2);
        var startX2 = (320 - cols2 * 62) / 2 + 31;
        var startY2 = (rows2 === 1) ? 132 : 98;
        for (var ci2 = 0; ci2 < curT2.count; ci2++) {
          var cr2 = Math.floor(ci2 / cols2);
          var cc2 = ci2 % cols2;
          var chX = startX2 + cc2 * 62;
          var chY = startY2 + cr2 * 68;
          if (Math.abs(mx - chX) <= 26 && Math.abs(my - chY) <= 26) {
            treasureSel = ci2;
            _openTreasureChest(treasureTier, ci2);
            return;
          }
        }
        return;
      }
      if (questsOpen) {
        if (questsInfoOpen) {
          /* OK button / dismiss FLAlertLayer */
          questsInfoOpen = false;
          _playQuit();
          return;
        }
        /* Top-left Close X button */
        if (mx >= 14 && mx <= 48 && my >= 0 && my <= 34) {
          questsOpen = false;
          _playQuit();
          return;
        }
        /* Top-right Info (i) button */
        if (mx >= 274 && mx <= 306 && my >= 0 && my <= 30) {
          questsInfoOpen = true;
          if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('click');
          return;
        }
        /* 3 Quest cards: cx=60..260, y=26, 85, 144, ch=50 */
        for (var qi = 0; qi < questsList.length; qi++) {
          var qy = 26 + qi * 59;
          if (mx >= 60 && mx <= 260 && my >= qy && my <= qy + 50) {
            questsSel = qi;
            _claimQuest(qi);
            return;
          }
        }
        if (questsError && !questsList.length && mx >= 110 && mx <= 210 && my >= 115 && my <= 165) {
          _openQuests();
          return;
        }
        return;
      }
      if (pathsOpen) {
        /* Close X goc tren trai vong tron Paths */
        if (mx >= 55 && mx <= 96 && my >= 10 && my <= 48) { pathsOpen = false; _playQuit(); return; }
        /* Click vao 10 o hexagon xung quanh vong tron */
        var pcx = 160, pcy = 122, pr = 80;
        for (var pi = 0; pi < 10; pi++) {
          var ang = -Math.PI / 2 + pi * (Math.PI * 2 / 10);
          var hx = pcx + Math.cos(ang) * pr;
          var hy = pcy + Math.sin(ang) * pr;
          if (Math.abs(mx - hx) <= 18 && Math.abs(my - hy) <= 18) {
            pathsSel = pi;
            _say('Path of ' + PATH_NAMES[pi] + ': 25,000 Orbs to unlock');
            return;
          }
        }
        return;
      }

      if (mx <= 34 && my <= 34) { _exit(); return; }
      /* Click o khoa 50 Diamonds (Vault of Secrets) goc tren phai */
      if (mx >= 284 && my <= 38) {
        focusCorner = 1;
        _onSecretVault();
        return;
      }
      /* Click canh cua Keymaster (Treasure Room) goc duoi phai */
      if (mx >= 284 && my >= 200) {
        focusCorner = 2;
        _onTreasureRoom();
        return;
      }
      /* 5x3 grid: x0=35, stepX=52, y0=36, stepY=58, box=46x46 */
      for (var r = 0; r < 3; r++) {
        for (var c = 0; c < 5; c++) {
          var bx = 35 + c * 52;
          var by = 36 + r * 58;
          if (mx >= bx && mx <= bx + 46 && my >= by && my <= by + 46) {
            focusCorner = 0;
            row = r; col = c;
            _activate(r, c);
            return;
          }
        }
      }
    }, false);
  }

  return {
    open: open,
    update: update,
    onSecretVault: _onSecretVault,
    onTreasureRoom: _onTreasureRoom,
    submitVaultCode: function (txt) { if (typeof txt === 'string') vaultInput = txt; _submitVaultCode(); },
    openTreasureChest: _openTreasureChest,
    closeTreasurePopup: _closeTreasurePopup,
    closeVault: _closeVault,
    closeTreasure: _closeTreasure,
    dismissKeymaster: _dismissKeymaster,
    getState: function () {
      var pr = _getProgressSafe();
      var dias = Number(pr.diamonds) || 0;
      var keys = Number(pr.keys) || 0;
      return {
        grid: GRID,
        row: row,
        col: col,
        focusCorner: focusCorner,
        focusDoor: focusCorner === 2,
        focusVault: focusCorner === 1,
        diamonds: dias,
        keys: keys,
        vaultUnlocked: dias >= 50,
        treasureUnlocked: !!pr.treasureUnlocked,
        fadeAlpha: subFade ? Math.max(0, Math.min(1, subFade.alpha)) : 0,
        toast: toast,
        pathsOpen: pathsOpen,
        pathsSel: pathsSel,
        pathNames: PATH_NAMES,
        keymasterDialog: keymasterDialog,
        vault: vaultOpen ? {
          open: true,
          input: vaultInput,
          msg: vaultMsg,
          msgCol: vaultMsgCol,
          shake: vaultShake,
          diamonds: dias,
          challengeShown: vaultChallengeShown,
          claimedCount: pr.vaultCodes ? Object.keys(pr.vaultCodes).length : 0
        } : null,
        treasure: treasureOpen ? {
          open: true,
          tier: treasureTier,
          tiers: TREASURE_TIERS,
          sel: treasureSel,
          slideX: treasureSlideX,
          keys: keys,
          diamonds: dias,
          openedMap: pr.treasureChests || {},
          anim: treasureAnim,
          popup: treasurePopup
        } : null,
        quests: questsOpen ? {
          open: true,
          loading: questsLoading,
          error: questsError,
          infoOpen: questsInfoOpen,
          sel: questsSel,
          list: questsList,
          remSec: Math.max(0, questsTimeLeft - Math.floor((Date.now() - (questsFetchedAt || Date.now())) / 1000))
        } : null
      };
    }
  };
})();

/* ================================================================ */
/*  MenuSearch -- LevelSearchLayer + Advanced Options + Demon Filter*/
/* ================================================================ */
window.MenuSearch = (function () {
  var QUICK_BTNS = [
    { key: 'downloads', label: 'Downloads', type: 1  },
    { key: 'likes',     label: 'Likes',     type: 2  },
    { key: 'sent',      label: 'Sent',      type: 27 },
    { key: 'trending',  label: 'Trending',  type: 3  },
    { key: 'recent',    label: 'Recent',    type: 4  },
    { key: 'magic',     label: 'Magic',     type: 7  },
    { key: 'awarded',   label: 'Awarded',   type: 11 },
    { key: 'followed',  label: 'Followed',  type: 12 },
    { key: 'friends',   label: 'Friends',   type: 13 }
  ];
  var DIFFS = [
    { label: 'NA',     code: '-1' },
    { label: 'Easy',   code: '1'  },
    { label: 'Normal', code: '2'  },
    { label: 'Hard',   code: '3'  },
    { label: 'Harder', code: '4'  },
    { label: 'Insane', code: '5'  },
    { label: 'Demon',  code: '-2' },
    { label: 'Auto',   code: '-3' }
  ];
  var LENGTHS = ['Tiny', 'Short', 'Medium', 'Long', 'XL', 'Plat.'];
  var ADV_KEYS = [
    { key: 'uncompleted',   label: 'Uncompleted' },
    { key: 'onlyCompleted', label: 'Completed'   },
    { key: 'original',      label: 'Original'    },
    { key: 'coins',         label: 'Coins'       },
    { key: 'twoPlayer',     label: '2-Player'    },
    { key: 'song',          label: 'Song'        },
    { key: 'noStar',        label: 'No Star'     },
    { key: 'featured',      label: 'Featured'    },
    { key: 'epic',          label: 'Epic'        },
    { key: 'legendary',     label: 'Legendary'   },
    { key: 'mythic',        label: 'Mythic'      }
  ];
  var DEMON_TYPES = [
    { label: 'Demon',         val: 0 },
    { label: 'Easy Demon',    val: 1 },
    { label: 'Medium Demon',  val: 2 },
    { label: 'Hard Demon',    val: 3 },
    { label: 'Insane Demon',  val: 4 },
    { label: 'Extreme Demon', val: 5 }
  ];

  var queryText = '';
  var selDiffs = {};
  var selLens = {};
  var starOnly = false;
  var demonFilter = 0;
  var adv = {};
  var popup = null; /* null | 'adv' | 'demon' */
  var advCursor = 0;
  var demonCursor = 0;
  var focusRow = 0; /* 0: topbar, 1..3: quick search, 4: diffs, 5: lengths */
  var focusCol = 0;

  function open() {
    popup = null;
  }

  function _clearAll() {
    queryText = '';
    selDiffs = {};
    selLens = {};
    starOnly = false;
    demonFilter = 0;
    adv = {};
  }

  function _buildQuery(typeOverride) {
    var diffList = [];
    for (var i = 0; i < DIFFS.length; i++) {
      if (selDiffs[i]) diffList.push(DIFFS[i].code);
    }
    var lenList = [];
    for (var j = 0; j < LENGTHS.length; j++) {
      if (selLens[j]) lenList.push(String(j));
    }
    return {
      type: typeOverride !== undefined ? typeOverride : 0,
      str: queryText,
      diff: diffList.length ? diffList.join(',') : '-',
      len: lenList.length ? lenList.join(',') : '-',
      demonFilter: selDiffs[6] ? demonFilter : 0,
      uncompleted: !!adv.uncompleted,
      onlyCompleted: !!adv.onlyCompleted,
      original: !!adv.original,
      coins: !!adv.coins,
      twoPlayer: !!adv.twoPlayer,
      featured: !!adv.featured || !!starOnly,
      epic: !!adv.epic,
      legendary: !!adv.legendary,
      mythic: !!adv.mythic
    };
  }

  function _runSearch(typeOverride, title) {
    if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('quit');
    var q = _buildQuery(typeOverride);
    var t = title || (queryText ? ('Search: ' + queryText) : 'Online Levels');
    if (window.GameManager && GameManager.transitionTo) {
      GameManager.transitionTo(GC.SCENE_BROWSER, function () {
        if (window.MenuBrowser && MenuBrowser.open) MenuBrowser.open({ mode: 'search', title: t, query: q });
      });
    } else {
      if (window.MenuBrowser && MenuBrowser.open) MenuBrowser.open({ mode: 'search', title: t, query: q });
      if (window.GameManager) GameManager.switchTo(GC.SCENE_BROWSER);
    }
  }

  function _exit() {
    if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('quit');
    if (window.GameManager && GameManager.transitionTo) {
      GameManager.transitionTo(GC.SCENE_CREATOR);
    } else if (window.GameManager) {
      GameManager.switchTo(GC.SCENE_CREATOR);
    }
  }

  function _promptText() {
    if (typeof window !== 'undefined' && window.prompt) {
      var res = window.prompt('Enter a level, user or ID:', queryText);
      if (res !== null) queryText = String(res).trim();
    }
  }

  function update() {
    if (!window.Input) return;
    if (popup === 'adv') {
      if (Input.isPressed(Input.KEY_BACK)) { popup = null; return; }
      if (Input.isPressed(Input.KEY_LEFT))  advCursor = (advCursor + ADV_KEYS.length - 1) % ADV_KEYS.length;
      if (Input.isPressed(Input.KEY_RIGHT)) advCursor = (advCursor + 1) % ADV_KEYS.length;
      if (Input.isPressed(Input.KEY_UP))    advCursor = (advCursor + ADV_KEYS.length - 3) % ADV_KEYS.length;
      if (Input.isPressed(Input.KEY_DOWN))  advCursor = (advCursor + 3) % ADV_KEYS.length;
      if (Input.isJumpPressed()) {
        var k = ADV_KEYS[advCursor].key;
        adv[k] = !adv[k];
      }
      return;
    }
    if (popup === 'demon') {
      if (Input.isPressed(Input.KEY_BACK)) { popup = null; return; }
      if (Input.isPressed(Input.KEY_LEFT))  demonCursor = (demonCursor + 5) % 6;
      if (Input.isPressed(Input.KEY_RIGHT)) demonCursor = (demonCursor + 1) % 6;
      if (Input.isJumpPressed()) {
        demonFilter = demonCursor;
        popup = null;
      }
      return;
    }

    if (Input.isPressed(Input.KEY_BACK)) { _exit(); return; }
    if (Input.isPressed(Input.KEY_UP))   { focusRow = (focusRow + 5) % 6; focusCol = 0; }
    if (Input.isPressed(Input.KEY_DOWN)) { focusRow = (focusRow + 1) % 6; focusCol = 0; }
    var maxC = (focusRow === 0) ? 4 : (focusRow <= 3 ? 3 : (focusRow === 4 ? 8 : 6));
    if (Input.isPressed(Input.KEY_LEFT))  focusCol = (focusCol + maxC - 1) % maxC;
    if (Input.isPressed(Input.KEY_RIGHT)) focusCol = (focusCol + 1) % maxC;

    if (Input.isJumpPressed()) {
      if (focusRow === 0) {
        if (focusCol === 0) _promptText();
        else if (focusCol === 1) _runSearch(0);
        else if (focusCol === 2) _runSearch(5, 'User Levels');
        else if (focusCol === 3) popup = 'adv';
      } else if (focusRow >= 1 && focusRow <= 3) {
        var qb = QUICK_BTNS[(focusRow - 1) * 3 + focusCol];
        if (qb) _runSearch(qb.type, qb.label);
      } else if (focusRow === 4) {
        if (focusCol < 8) selDiffs[focusCol] = !selDiffs[focusCol];
      } else if (focusRow === 5) {
        if (focusCol < 6) selLens[focusCol] = !selLens[focusCol];
        else starOnly = !starOnly;
      }
    }
  }

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('mousedown', function (e) {
      if (!window.GameManager || !GameManager.getCurrentScene) return;
      if (GameManager.getCurrentScene() !== GC.SCENE_SEARCH) return;
      var cv = document.getElementById('gameCanvas') || document.getElementById('game-canvas');
      if (!cv) return;
      var rect = cv.getBoundingClientRect();
      if (!rect || !rect.width || !rect.height) return;
      var mx = (e.clientX - rect.left) * (320 / rect.width);
      var my = (e.clientY - rect.top) * (240 / rect.height);

      if (popup === 'adv') {
        if (mx >= 14 && mx <= 42 && my >= 10 && my <= 38) { popup = null; return; }
        for (var ai = 0; ai < ADV_KEYS.length; ai++) {
          var ar = Math.floor(ai / 3), ac = ai % 3;
          var ax = 40 + ac * 84, ay = 52 + ar * 34;
          if (mx >= ax && mx <= ax + 78 && my >= ay && my <= ay + 24) {
            adv[ADV_KEYS[ai].key] = !adv[ADV_KEYS[ai].key];
            return;
          }
        }
        return;
      }
      if (popup === 'demon') {
        if (mx >= 125 && mx <= 195 && my >= 165 && my <= 195) { popup = null; return; }
        for (var di = 0; di < 6; di++) {
          var dx = 28 + di * 44;
          if (mx >= dx && mx <= dx + 40 && my >= 85 && my <= 145) {
            demonFilter = di;
            demonCursor = di;
            return;
          }
        }
        return;
      }

      if (mx <= 30 && my <= 30) { _exit(); return; }
      /* Top input bar (x:44..184, y:10..34) */
      if (mx >= 44 && mx <= 184 && my >= 10 && my <= 34) { _promptText(); return; }
      /* Search button (x:188..214, y:10..34) */
      if (mx >= 188 && mx <= 214 && my >= 10 && my <= 34) { _runSearch(0); return; }
      /* User Search button (x:218..244, y:10..34) */
      if (mx >= 218 && mx <= 244 && my >= 10 && my <= 34) { _runSearch(5, 'User Levels'); return; }
      /* Clear text X (x:248..274, y:10..34) */
      if (mx >= 248 && mx <= 274 && my >= 10 && my <= 34) { queryText = ''; return; }
      /* Right column: Clear All X (y:8..32), Advanced + (y:40..64), Lists (y:72..96) */
      if (mx >= 290 && mx <= 316) {
        if (my >= 8 && my <= 34) { _clearAll(); return; }
        if (my >= 40 && my <= 66) { popup = 'adv'; return; }
        if (my >= 72 && my <= 98) { _runSearch(3, 'Trending Lists'); return; }
      }
      /* Quick Search 3x3 (x:46..272, y:56..134) */
      for (var q = 0; q < QUICK_BTNS.length; q++) {
        var qr = Math.floor(q / 3), qc = q % 3;
        var qx = 46 + qc * 76, qy = 56 + qr * 26;
        if (mx >= qx && mx <= qx + 72 && my >= qy && my <= qy + 22) {
          _runSearch(QUICK_BTNS[q].type, QUICK_BTNS[q].label);
          return;
        }
      }
      /* Demon Filter (+) icon when Demon selected (x:288..312, y:158..184) */
      if (selDiffs[6] && mx >= 286 && mx <= 314 && my >= 156 && my <= 186) {
        popup = 'demon';
        return;
      }
      /* Difficulty row (x:44..282, y:154..192) */
      for (var d = 0; d < 8; d++) {
        var ddx = 44 + d * 29.5;
        if (mx >= ddx && mx <= ddx + 28 && my >= 154 && my <= 192) {
          selDiffs[d] = !selDiffs[d];
          return;
        }
      }
      /* Length row (x:70..254, y:204..228) + Star (x:256..280) */
      for (var l = 0; l < 6; l++) {
        var lx = 70 + l * 31;
        if (mx >= lx && mx <= lx + 29 && my >= 204 && my <= 228) {
          selLens[l] = !selLens[l];
          return;
        }
      }
      if (mx >= 256 && mx <= 282 && my >= 204 && my <= 228) {
        starOnly = !starOnly;
      }
    }, false);
  }

  return {
    open: open,
    update: update,
    getState: function () {
      return {
        quickBtns: QUICK_BTNS,
        diffs: DIFFS,
        lengths: LENGTHS,
        advKeys: ADV_KEYS,
        demonTypes: DEMON_TYPES,
        queryText: queryText,
        selDiffs: selDiffs,
        selLens: selLens,
        starOnly: starOnly,
        demonFilter: demonFilter,
        adv: adv,
        popup: popup,
        advCursor: advCursor,
        demonCursor: demonCursor,
        focusRow: focusRow,
        focusCol: focusCol
      };
    }
  };
})();

/* ================================================================ */
/*  MenuBrowser -- Hien thi ket qua Online Levels & choi ngay       */
/* ================================================================ */
window.MenuBrowser = (function () {
  var cfg = { mode: 'search', title: 'Online Levels', query: {} };
  var items = [];
  var loading = false;
  var errorMsg = null;
  var selIdx = 0;
  var page = 0;
  var totalCount = 0;
  var backScene = GC.SCENE_CREATOR;

  /* LeaderboardsLayer state (type: 0=Top 100, 1=Friends, 2=Global, 3=Creators; stat: 0=Stars, 1=Moons, 2=Demons, 3=Coins) */
  var SCORE_TYPES = ['top', 'friends', 'relative', 'creators'];
  var SCORE_INFO_DOCS = [
    {
      title: 'Top 100',
      text: 'The <cg>Top 100</c> leaderboard shows the players with the most <cy>Stars</c> in the game. Players must be <cl>manually whitelisted</c> by a Leaderboard Moderator to appear here, ensuring legitimate rankings.'
    },
    {
      title: 'Friends',
      text: 'The <cg>Friends</c> leaderboard shows your friends in order of <cy>Stars</c>.'
    },
    {
      title: 'Global',
      text: 'The <cg>Global</c> leaderboard shows players in order of <cy>Stars</c>.\nPlayers banned by Leaderboard Moderators are excluded.'
    },
    {
      title: 'Creators',
      text: 'The <cg>Creators</c> leaderboard is sorted by amount of Creator Points. Creating a rated level rewards 1, <cy>Featured</c> rewards 2, <co>Epic</c> rewards 3, <cp>Legendary</c> rewards 4, and <cj>Mythic</c> rewards 5.'
    }
  ];
  var scoreTab = 0;
  var scoreStat = 0;
  var scoreScroll = 0;
  var scoreCache = {};
  var scoreReqSeq = 0;
  var scoreInfoPopup = null;
  var scoreProfilePopup = null;

  function _syncScoreScroll() {
    var maxSc = Math.max(0, items.length - 4);
    if (selIdx < scoreScroll) scoreScroll = selIdx;
    else if (selIdx >= scoreScroll + 4) scoreScroll = selIdx - 3;
    if (scoreScroll < 0) scoreScroll = 0;
    if (scoreScroll > maxSc) scoreScroll = maxSc;
  }

  function _selectScoreTab(tabIdx, forceRefresh) {
    if (tabIdx < 0 || tabIdx > 3) return;
    if (!forceRefresh && tabIdx === scoreTab && items.length && !loading) return;
    scoreTab = tabIdx;
    scoreInfoPopup = null;
    scoreProfilePopup = null;
    if (forceRefresh) {
      var rk = scoreTab + '_' + (scoreTab === 3 ? 0 : scoreStat);
      delete scoreCache[rk];
    }
    _fetch();
  }

  function _selectScoreStat(statIdx) {
    if (scoreTab === 3) return;
    if (statIdx < 0 || statIdx > 3) return;
    if (statIdx === scoreStat && items.length && !loading) return;
    scoreStat = statIdx;
    scoreInfoPopup = null;
    scoreProfilePopup = null;
    _fetch();
  }

  function _isUserFollowed(accId) {
    try {
      if (window.Storage && Storage.getSettings) {
        var s = Storage.getSettings();
        if (s && s.followedUsers && s.followedUsers[String(accId)]) return true;
      }
    } catch (e) {}
    return false;
  }

  function _toggleFollowUser(accId) {
    if (!accId) return false;
    var next = !_isUserFollowed(accId);
    try {
      if (window.Storage && Storage.getSettings && Storage.saveSettings) {
        var s = Storage.getSettings() || {};
        if (!s.followedUsers || typeof s.followedUsers !== 'object') s.followedUsers = {};
        if (next) s.followedUsers[String(accId)] = 1;
        else delete s.followedUsers[String(accId)];
        Storage.saveSettings(s);
      }
    } catch (e) {}
    return next;
  }

  function _fetchProfileCommentsPage(pp, pg) {
    if (!pp || !pp.score || !pp.score.accountId) return;
    pp.commentsLoading = true;
    pp.commentPage = pg;
    pp.commentIdx = 0;
    if (window.GDApi && GDApi.getAccountComments) {
      var targetId = pp.score.accountId;
      GDApi.getAccountComments(targetId, pg, function (e2, list) {
        if (!scoreProfilePopup || scoreProfilePopup !== pp) return;
        pp.comments = list || [];
        pp.commentTotal = (list && list.total !== undefined) ? list.total : pp.comments.length;
        pp.commentsLoading = false;
        pp.loading = false;
      });
    } else {
      pp.commentsLoading = false;
      pp.loading = false;
    }
  }

  function _openScoreProfile(it) {
    if (!it || !it.accountId || it.accountId < 1) return;
    var pp = {
      loading: true,
      commentsLoading: true,
      score: it,
      info: null,
      comments: [],
      commentPage: 0,
      commentTotal: 0,
      commentIdx: 0,
      showJetpack: false,
      followed: _isUserFollowed(it.accountId),
      infoModal: false,
      toast: ''
    };
    scoreProfilePopup = pp;
    if (window.GDApi && GDApi.getUserInfo) {
      var targetId = it.accountId;
      GDApi.getUserInfo(targetId, function (err, info) {
        if (!scoreProfilePopup || scoreProfilePopup !== pp) return;
        if (!err && info) pp.info = info;
        pp.loading = false;
      });
      _fetchProfileCommentsPage(pp, 0);
    } else {
      pp.loading = false;
      pp.commentsLoading = false;
    }
  }

  function _openExternalSocial(kind, val) {
    if (!val) return;
    var s = String(val).trim();
    var url = '';
    if (kind === 'yt') {
      if (s.indexOf('UC') === 0 && s.length >= 20) url = 'https://www.youtube.com/channel/' + s;
      else if (s.indexOf('@') === 0) url = 'https://www.youtube.com/' + s;
      else url = 'https://www.youtube.com/@' + s;
    } else if (kind === 'tw') {
      url = 'https://twitter.com/' + s.replace(/^@/, '');
    } else if (kind === 'twitch') {
      url = 'https://www.twitch.tv/' + s;
    } else if (kind === 'ig') {
      url = 'https://www.instagram.com/' + s.replace(/^@/, '');
    } else if (kind === 'tt') {
      url = 'https://www.tiktok.com/@' + s.replace(/^@/, '');
    }
    if (url) {
      try { window.open(url, '_blank'); } catch (e) {}
    }
  }

  function _fetch() {
    loading = true;
    errorMsg = null;
    items = [];
    selIdx = 0;
    scoreScroll = 0;
    totalCount = 0;

    if (cfg.mode === 'saved') {
      loading = false;
      items = (window.GDApi && GDApi.getSavedLevels) ? GDApi.getSavedLevels() : [];
      if (!items.length) errorMsg = 'No saved online levels yet.';
      /* Tu dong cap nhat ten tac gia that cho cac map da luu cu bi ghi 'Online' */
      if (items.length && window.GDApi && GDApi.resolveLevelAuthor) {
        var healCount = 0;
        for (var hi = 0; hi < items.length && healCount < 6; hi++) {
          (function (sv) {
            if (sv && sv.id > 0 && (!sv.author || sv.author === 'Online' || sv.author === '-')) {
              healCount++;
              GDApi.resolveLevelAuthor(sv.id, function (authName) {
                if (authName) sv.author = authName;
              });
            }
          })(items[hi]);
        }
      }
      return;
    }
    if (!window.GDApi) {
      loading = false;
      errorMsg = 'GDApi not available.';
      return;
    }
    if (cfg.mode === 'daily') {
      GDApi.getDailyLevel(cfg.dailyType || 0, function (err, res) {
        loading = false;
        if (err) { errorMsg = err; return; }
        items = [res.meta];
      });
    } else if (cfg.mode === 'mappacks') {
      GDApi.getMapPacks(page, function (err, res) {
        loading = false;
        if (err) { errorMsg = err; return; }
        items = res || [];
      });
    } else if (cfg.mode === 'gauntlets') {
      GDApi.getGauntlets(function (err, res) {
        loading = false;
        if (err) { errorMsg = err; return; }
        items = res || [];
      });
    } else if (cfg.mode === 'lists') {
      var lq = cfg.query || {};
      GDApi.getLevelLists({ type: lq.type !== undefined ? lq.type : 3, str: lq.str || '', page: page }, function (err, res) {
        loading = false;
        if (err) { errorMsg = err; return; }
        items = res || [];
        if (!items.length) errorMsg = 'No lists found.';
      });
    } else if (cfg.mode === 'scores') {
      var effStat = (scoreTab === 3) ? 0 : scoreStat;
      var cacheKey = scoreTab + '_' + effStat;
      var accInfo = (window.MenuHome && MenuHome.getAccountInfo) ? MenuHome.getAccountInfo() : null;
      var isSigned = !!(accInfo && accInfo.loggedIn && accInfo.accountId);
      var hasGjp2 = !!(isSigned && accInfo.gjp2);
      if (scoreTab === 1 && !hasGjp2) {
        loading = false;
        errorMsg = isSigned ? 'Please sign in again to view Friends!' : 'Sign in to view Friends!';
        return;
      }
      if (scoreCache[cacheKey]) {
        loading = false;
        items = scoreCache[cacheKey];
        totalCount = items.length;
        if (!items.length) errorMsg = (scoreTab === 1) ? 'No friends found.' : 'No scores found.';
        return;
      }
      var mySeq = ++scoreReqSeq;
      var sType = SCORE_TYPES[scoreTab] || 'top';
      var opts = { stat: effStat, count: (sType === 'relative' ? 50 : 100) };
      if ((scoreTab === 1 || scoreTab === 2) && hasGjp2) {
        opts.accountID = accInfo.accountId;
        opts.gjp2 = accInfo.gjp2;
      }
      GDApi.getScores(sType, opts, function (err, res) {
        if (mySeq !== scoreReqSeq) return;
        loading = false;
        if (err) {
          errorMsg = err;
          return;
        }
        items = res || [];
        totalCount = items.length;
        if (items.length) scoreCache[cacheKey] = items;
        if (!items.length) {
          errorMsg = (scoreTab === 1) ? 'No friends found.'
            : ((scoreTab === 2) ? 'No global scores found.' : 'No scores found.');
        }
      });
    } else {
      var q = cfg.query || {};
      q.page = page;
      GDApi.searchLevels(q, function (err, res) {
        loading = false;
        if (err) { errorMsg = err; return; }
        items = (res && res.levels) ? res.levels : [];
        totalCount = (res && res.total) ? res.total : items.length;
        if (!items.length) errorMsg = 'No levels found.';
      });
    }
  }

  function open(options) {
    cfg = options || { mode: 'search', title: 'Online Levels', query: {} };
    page = 0;
    scoreInfoPopup = null;
    scoreProfilePopup = null;
    if (cfg.mode === 'scores') {
      scoreScroll = 0;
      if (cfg.scoreTab !== undefined) scoreTab = cfg.scoreTab;
      if (cfg.scoreStat !== undefined) scoreStat = cfg.scoreStat;
    }
    backScene = (cfg.mode === 'search' && cfg.query && cfg.query.type !== 6 && cfg.query.type !== 3)
      ? GC.SCENE_SEARCH : GC.SCENE_CREATOR;
    _fetch();
  }

  function _exit() {
    if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('quit');
    if (window.GameManager && GameManager.transitionTo) {
      GameManager.transitionTo(backScene);
    } else if (window.GameManager) {
      GameManager.switchTo(backScene);
    }
  }

  function _playItem(idx) {
    var it = items[idx];
    if (!it || loading) return;
    if (cfg.mode === 'scores') {
      _openScoreProfile(it);
      return;
    }
    if ((cfg.mode === 'mappacks' || cfg.mode === 'gauntlets' || cfg.mode === 'lists') && it.levels && it.levels.length) {
      cfg = { mode: 'search', title: it.name, query: { type: 10, str: it.levels.join(',') } };
      page = 0;
      _fetch();
      return;
    }
    if (!it.id) return;
    if (it.rawData && window.GDApi && GDApi.parseGDLevelToGeo && window.LevelManager && LevelManager.loadOnlineLevel) {
      var openSaved = function () {
        loading = false;
        errorMsg = null;
        var parsed = GDApi.parseGDLevelToGeo(it, it.rawData);
        _openPreview(it, parsed);
      };
      if (GDApi.ensureOnlineAtlas && !window.GD_ONLINE_ATLAS) {
        loading = true;
        errorMsg = 'Loading sprites...';
        GDApi.ensureOnlineAtlas(openSaved);
      } else {
        openSaved();
      }
      return;
    }
    if (!window.GDApi || !GDApi.downloadLevel) return;
    loading = true;
    errorMsg = 'Downloading ' + it.name + '...';
    GDApi.downloadLevel(it.id, function (err, res) {
      loading = false;
      if (err) { errorMsg = err; return; }
      errorMsg = null;
      var m = res.fallback ? it : (res.meta || it);
      if (m && (!m.author || m.author === 'Online') && it.author && it.author !== 'Online') {
        m.author = it.author;
        if (GDApi.updateSavedLevelAuthor) GDApi.updateSavedLevelAuthor(m.id, it.author);
      }
      if (res.parsed && (!res.parsed.author || res.parsed.author === 'Online') && m && m.author) res.parsed.author = m.author;
      _openPreview(m, res.parsed);
    }, it);
  }

  function _openPreview(meta, parsed) {
    if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('quit');
    if (window.GameManager && GameManager.transitionTo) {
      GameManager.transitionTo(GC.SCENE_LEVEL_INFO, function () {
        if (window.MenuLevelInfo && MenuLevelInfo.open) MenuLevelInfo.open(meta, parsed);
      });
    } else {
      if (window.MenuLevelInfo && MenuLevelInfo.open) MenuLevelInfo.open(meta, parsed);
      if (window.GameManager) GameManager.switchTo(GC.SCENE_LEVEL_INFO);
    }
  }

  function update() {
    if (!window.Input) return;
    if (cfg.mode === 'scores') {
      if (scoreInfoPopup) {
        if (Input.isPressed(Input.KEY_BACK) || Input.isJumpPressed()) scoreInfoPopup = null;
        return;
      }
      if (scoreProfilePopup) {
        var ppK = scoreProfilePopup;
        if (ppK.infoModal) {
          if (Input.isPressed(Input.KEY_BACK) || Input.isJumpPressed()) ppK.infoModal = false;
          return;
        }
        if (Input.isPressed(Input.KEY_BACK)) { scoreProfilePopup = null; return; }
        if (Input.isPressed(73)) { ppK.infoModal = true; return; }
        if (Input.isPressed(82)) { _openScoreProfile(ppK.score); return; }
        if (Input.isPressed(Input.KEY_UP) && ppK.commentIdx > 0) { ppK.commentIdx--; return; }
        if (Input.isPressed(Input.KEY_DOWN) && ppK.comments && ppK.commentIdx + 1 < ppK.comments.length) { ppK.commentIdx++; return; }
        if (Input.isPressed(Input.KEY_LEFT) && ppK.commentPage > 0 && !ppK.commentsLoading) {
          _fetchProfileCommentsPage(ppK, ppK.commentPage - 1);
          return;
        }
        if (Input.isPressed(Input.KEY_RIGHT) && !ppK.commentsLoading && ppK.comments && ppK.comments.length >= 10) {
          _fetchProfileCommentsPage(ppK, ppK.commentPage + 1);
          return;
        }
        return;
      }
      if (Input.isPressed(Input.KEY_BACK)) { _exit(); return; }
      if (Input.isPressed(Input.KEY_LEFT)) { _selectScoreTab((scoreTab + 3) % 4); return; }
      if (Input.isPressed(Input.KEY_RIGHT)) { _selectScoreTab((scoreTab + 1) % 4); return; }
      /* Phim 1 / Tab / S: doi stat (Stars/Moons/Demons/Coins); Phim 3 / I: Info; R: Reload */
      if (Input.isPressed(49) || Input.isPressed(9) || Input.isPressed(83)) {
        if (scoreTab !== 3) _selectScoreStat((scoreStat + 1) % 4);
        return;
      }
      if (Input.isPressed(51) || Input.isPressed(73)) {
        scoreInfoPopup = SCORE_INFO_DOCS[scoreTab] || SCORE_INFO_DOCS[0];
        return;
      }
      if (Input.isPressed(82)) {
        _selectScoreTab(scoreTab, true);
        return;
      }
      if (items.length) {
        if (Input.isPressed(Input.KEY_UP)) {
          selIdx = (selIdx > 0) ? (selIdx - 1) : (items.length - 1);
          _syncScoreScroll();
        }
        if (Input.isPressed(Input.KEY_DOWN)) {
          selIdx = (selIdx + 1 < items.length) ? (selIdx + 1) : 0;
          _syncScoreScroll();
        }
        if (Input.isJumpPressed()) _playItem(selIdx);
      }
      return;
    }
    if (Input.isPressed(Input.KEY_BACK)) { _exit(); return; }
    if (cfg.mode === 'gauntlets') {
      if (items.length) {
        if (Input.isPressed(Input.KEY_LEFT))  selIdx = (selIdx + items.length - 1) % items.length;
        if (Input.isPressed(Input.KEY_RIGHT)) selIdx = (selIdx + 1) % items.length;
        if (Input.isPressed(Input.KEY_UP))    selIdx = Math.max(0, selIdx - 3);
        if (Input.isPressed(Input.KEY_DOWN))  selIdx = Math.min(items.length - 1, selIdx + 3);
        if (Input.isJumpPressed()) _playItem(selIdx);
      }
      return;
    }
    if (items.length) {
      if (Input.isPressed(Input.KEY_UP))   selIdx = (selIdx + items.length - 1) % items.length;
      if (Input.isPressed(Input.KEY_DOWN)) selIdx = (selIdx + 1) % items.length;
      if (Input.isJumpPressed()) _playItem(selIdx);
    }
    if (cfg.mode === 'search' || cfg.mode === 'mappacks' || cfg.mode === 'lists') {
      if (Input.isPressed(Input.KEY_LEFT) && page > 0) { page--; _fetch(); }
      if (Input.isPressed(Input.KEY_RIGHT)) { page++; _fetch(); }
    }
  }

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('mousedown', function (e) {
      if (!window.GameManager || !GameManager.getCurrentScene) return;
      if (GameManager.getCurrentScene() !== GC.SCENE_BROWSER) return;
      var cv = document.getElementById('gameCanvas') || document.getElementById('game-canvas');
      if (!cv) return;
      var rect = cv.getBoundingClientRect();
      if (!rect || !rect.width || !rect.height) return;
      var mx = (e.clientX - rect.left) * (320 / rect.width);
      var my = (e.clientY - rect.top) * (240 / rect.height);

      if (cfg.mode === 'scores') {
        if (scoreInfoPopup) {
          scoreInfoPopup = null;
          return;
        }
        if (scoreProfilePopup) {
          var ppM = scoreProfilePopup;
          if (ppM.infoModal) { ppM.infoModal = false; return; }
          /* Top-left Close X (GJ_closeBtn_001) */
          if (mx <= 34 && my <= 34) { scoreProfilePopup = null; return; }
          /* Bottom-left Reload (GJ_replayBtn_001) */
          if (mx <= 34 && my >= 204) { _openScoreProfile(ppM.score); return; }
          /* Click outside panel closes */
          if (mx < 14 || mx > 306 || my < 10 || my > 230) { scoreProfilePopup = null; return; }
          var pInf = ppM.info || {};
          var pSc = ppM.score || {};
          /* Top-right Social icons (YouTube / Twitter / Twitch / IG / TikTok) */
          if (mx >= 274 && mx <= 302 && my >= 16 && my <= 68) {
            var socs = [];
            if (pInf.youtube) socs.push(['yt', pInf.youtube]);
            if (pInf.twitter) socs.push(['tw', pInf.twitter]);
            if (pInf.twitch) socs.push(['twitch', pInf.twitch]);
            if (pInf.instagram) socs.push(['ig', pInf.instagram]);
            if (pInf.tiktok) socs.push(['tt', pInf.tiktok]);
            if (socs.length) {
              var sIdx = Math.min(socs.length - 1, Math.max(0, Math.floor((my - 17) / 22)));
              _openExternalSocial(socs[sIdx][0], socs[sIdx][1]);
            }
            return;
          }
          /* (i) info button near username header */
          if (my >= 16 && my <= 38 && mx >= 100 && mx <= 245) {
            ppM.infoModal = true;
            return;
          }
          /* Tap Ship icon (2nd icon in 8-icon strip) -> toggle Ship / Jetpack (ProfilePage::toggleShip) */
          if (my >= 68 && my <= 104 && mx >= 68 && mx <= 98) {
            ppM.showJetpack = !ppM.showJetpack;
            return;
          }
          /* Right green comment next-page arrow */
          if (mx >= 276 && mx <= 306 && my >= 130 && my <= 176 && !ppM.commentsLoading) {
            if (ppM.comments && ppM.commentIdx + 1 < ppM.comments.length) {
              ppM.commentIdx++;
            } else if (ppM.comments && ppM.comments.length >= 10) {
              _fetchProfileCommentsPage(ppM, ppM.commentPage + 1);
            }
            return;
          }
          /* Left green comment prev-page arrow */
          if (mx >= 16 && mx <= 40 && my >= 134 && my <= 176 && !ppM.commentsLoading) {
            if (ppM.commentIdx > 0) {
              ppM.commentIdx--;
            } else if (ppM.commentPage > 0) {
              _fetchProfileCommentsPage(ppM, ppM.commentPage - 1);
            }
            return;
          }
          /* Bottom-left Follow heart */
          if (mx >= 40 && mx <= 72 && my >= 196 && my <= 226) {
            ppM.followed = _toggleFollowUser(pSc.accountId || pInf.accountId);
            return;
          }
          /* Bottom-right Lists button (ProfilePage::onMyLists -> type=5, str=accountId) */
          if (mx >= 244 && mx <= 272 && my >= 194 && my <= 226) {
            var aidL = pInf.accountId || pSc.accountId;
            if (aidL) {
              scoreProfilePopup = null;
              cfg = { mode: 'lists', title: (pInf.userName || pSc.name || 'User') + ' Lists', query: { type: 5, str: String(aidL) } };
              page = 0;
              _fetch();
            }
            return;
          }
          /* Bottom-right Levels button (ProfilePage::onMyLevels -> type=5, str=playerId) */
          if (mx >= 274 && mx <= 302 && my >= 194 && my <= 226) {
            var pidL = pInf.playerId || pSc.playerId;
            if (pidL) {
              scoreProfilePopup = null;
              cfg = { mode: 'search', title: (pInf.userName || pSc.name || 'User') + ' Levels', query: { type: 5, str: String(pidL) } };
              page = 0;
              _fetch();
            }
            return;
          }
          return;
        }
        if (mx <= 28 && my <= 30) { _exit(); return; }
        /* Bottom-left Info button */
        if (mx <= 28 && my >= 210) {
          scoreInfoPopup = SCORE_INFO_DOCS[scoreTab] || SCORE_INFO_DOCS[0];
          return;
        }
        /* Bottom-right Reload button */
        if (mx >= 286 && my >= 204) {
          _selectScoreTab(scoreTab, true);
          return;
        }
        /* Top 4 tabs: x = 30 + ti * 58, w = 57, y = 4..30 */
        if (my >= 4 && my <= 30 && mx >= 28 && mx <= 264) {
          var ti = Math.floor((mx - 29) / 58);
          if (ti >= 0 && ti <= 3) {
            _selectScoreTab(ti);
            return;
          }
        }
        /* Right 4 stat buttons (hidden on Creators tab === 3): x = 282..310, y = 54 + si * 34 */
        if (scoreTab !== 3 && mx >= 278 && mx <= 314) {
          for (var si = 0; si < 4; si++) {
            var syBtn = 54 + si * 34;
            if (my >= syBtn && my <= syBtn + 28) {
              _selectScoreStat(si);
              return;
            }
          }
        }
        /* 4 visible score rows: x = 32..262, y = 40 + r * 43, h = 43 */
        if (mx >= 30 && mx <= 264 && my >= 40 && my <= 212) {
          var rIdx = Math.floor((my - 40) / 43);
          var tIdx = scoreScroll + rIdx;
          if (rIdx >= 0 && rIdx < 4 && tIdx >= 0 && tIdx < items.length) {
            selIdx = tIdx;
            _playItem(tIdx);
            return;
          }
        }
        return;
      }

      if (mx <= 34 && my <= 34) { _exit(); return; }
      if (cfg.mode === 'daily') {
        if (mx <= 42 && my <= 42) { _exit(); return; }
        if (mx >= 210 && mx <= 284 && my >= 85 && my <= 165 && items.length) {
          _playItem(0);
          return;
        }
        return;
      }
      if (mx >= 286 && my >= 204) { _fetch(); return; }
      if (cfg.mode === 'gauntlets') {
        if (mx <= 28 && my >= 95 && my <= 145 && items.length) {
          selIdx = (selIdx - 3 + items.length) % items.length;
          return;
        }
        if (mx >= 292 && my >= 95 && my <= 145 && items.length) {
          selIdx = (selIdx + 3) % items.length;
          return;
        }
        var gStart = Math.floor(selIdx / 3) * 3;
        for (var gi = 0; gi < 3 && (gStart + gi) < items.length; gi++) {
          var gx = 36 + gi * 86;
          if (mx >= gx && mx <= gx + 76 && my >= 42 && my <= 214) {
            selIdx = gStart + gi;
            _playItem(selIdx);
            return;
          }
        }
        return;
      }
      if (mx <= 24 && my >= 100 && my <= 140 && page > 0) { page--; _fetch(); return; }
      if (mx >= 296 && my >= 100 && my <= 140) { page++; _fetch(); return; }
      var pageStart = Math.floor(selIdx / 3) * 3;
      for (var i = 0; i < 3 && (pageStart + i) < items.length; i++) {
        var ry = 44 + i * 52;
        if (mx >= 40 && mx <= 280 && my >= ry && my <= ry + 51) {
          var target = pageStart + i;
          selIdx = target;
          _playItem(target);
          return;
        }
      }
    }, false);

    window.addEventListener('wheel', function (e) {
      if (!window.GameManager || !GameManager.getCurrentScene) return;
      if (GameManager.getCurrentScene() !== GC.SCENE_BROWSER) return;
      if (cfg.mode !== 'scores' || scoreInfoPopup) return;
      if (scoreProfilePopup) {
        if (scoreProfilePopup.infoModal || !scoreProfilePopup.comments || !scoreProfilePopup.comments.length) return;
        if (e.deltaY > 0 && scoreProfilePopup.commentIdx + 1 < scoreProfilePopup.comments.length) {
          scoreProfilePopup.commentIdx++;
        } else if (e.deltaY < 0 && scoreProfilePopup.commentIdx > 0) {
          scoreProfilePopup.commentIdx--;
        }
        return;
      }
      if (!items.length) return;
      var maxSc = Math.max(0, items.length - 4);
      if (e.deltaY > 0 && scoreScroll < maxSc) {
        scoreScroll++;
        if (selIdx < scoreScroll) selIdx = scoreScroll;
      } else if (e.deltaY < 0 && scoreScroll > 0) {
        scoreScroll--;
        if (selIdx >= scoreScroll + 4) selIdx = scoreScroll + 3;
      }
    }, false);
  }

  return {
    open: open,
    update: update,
    selectScoreTab: _selectScoreTab,
    selectScoreStat: _selectScoreStat,
    getState: function () {
      return {
        title: cfg.title,
        mode: cfg.mode,
        dailyType: cfg.dailyType || 0,
        items: items,
        loading: loading,
        errorMsg: errorMsg,
        selIdx: selIdx,
        page: page,
        totalCount: totalCount,
        isFeatured: (cfg.title === 'Featured' || (cfg.query && cfg.query.type === 6)),
        scoreTab: scoreTab,
        scoreStat: scoreStat,
        scoreScroll: scoreScroll,
        scoreInfoPopup: scoreInfoPopup,
        scoreProfilePopup: scoreProfilePopup
      };
    }
  };
})();

/* ================================================================ */
/*  MenuLevelInfo -- Man hinh Preview Level truoc khi vao choi      */
/* ================================================================ */
window.MenuLevelInfo = (function () {
  var meta = null;
  var parsed = null;
  var liked = false;
  var fav = false;
  var toast = null;
  var toastTicks = 0;
  var previewingSong = false;

  function _stopPreview() {
    if (previewingSong) {
      previewingSong = false;
      if (window.AudioManager && AudioManager.playMusic) AudioManager.playMusic('menu');
    }
  }

  function open(m, p) {
    meta = m || {};
    parsed = p || null;
    liked = false;
    fav = false;
    toast = null;
    toastTicks = 0;
    previewingSong = false;
    /* Tu dong lay ten tac gia that neu map luu cu bi ghi 'Online' */
    if (meta && meta.id > 0 && (!meta.author || meta.author === 'Online' || meta.author === '-') && window.GDApi && GDApi.resolveLevelAuthor) {
      var authLid = meta.id;
      GDApi.resolveLevelAuthor(authLid, function (authName) {
        if (authName && meta && meta.id === authLid) {
          meta.author = authName;
          if (parsed) parsed.author = authName;
        }
      });
    }
    /* Tu dong lay thong tin nhac custom (ten, tac gia, dung luong, URL) neu chua co */
    var sid = parseInt((meta && meta.customSongId) || 0, 10) || 0;
    if (sid > 0 && window.GDApi && GDApi.getSongInfo && (!meta.songUrl || !meta.songArtist || !meta.songSizeMB)) {
      GDApi.getSongInfo(sid, function (err, info) {
        if (!err && info && meta && parseInt(meta.customSongId, 10) === sid) {
          meta.songName = info.name || meta.songName;
          meta.songArtist = info.artist || meta.songArtist;
          meta.songSizeMB = info.sizeMB || 0;
          var blobU = (GDApi.getDownloadedSongUrl) ? GDApi.getDownloadedSongUrl(sid) : '';
          meta.songUrl = blobU || info.url || meta.songUrl;
          if (parsed && meta.songUrl) parsed.music = meta.songUrl;
        }
      });
    }
  }

  function _say(msg) {
    toast = msg;
    toastTicks = 90;
  }

  function _triggerSongAction() {
    var sid = parseInt((meta && meta.customSongId) || 0, 10) || 0;
    if (sid <= 0 || !window.GDApi || !GDApi.downloadSong) {
      _say('Official soundtrack (built-in)');
      return;
    }
    var dlSt = GDApi.getSongDownloadState ? GDApi.getSongDownloadState(sid) : { state: 'idle' };
    if (dlSt.state === 'loading') {
      if (GDApi.cancelSongDownload) GDApi.cancelSongDownload(sid);
      _say('Download cancelled');
      return;
    }
    if (dlSt.state === 'done' && dlSt.blobUrl) {
      if (previewingSong) {
        _stopPreview();
        _say('Stopped preview');
      } else {
        previewingSong = true;
        if (window.AudioManager && AudioManager.playMusic) AudioManager.playMusic(dlSt.blobUrl, true, 0);
        _say('Playing song preview...');
      }
      return;
    }
    _say('Downloading song...');
    GDApi.downloadSong(sid, null, function (err, rec) {
      if (err || !rec) {
        _say(err || 'Song download failed');
        return;
      }
      if (meta && parseInt(meta.customSongId, 10) === sid) {
        meta.songUrl = rec.blobUrl;
        if (parsed) parsed.music = rec.blobUrl;
      }
      _say('Song downloaded!');
    });
  }

  function _deleteSong() {
    var sid = parseInt((meta && meta.customSongId) || 0, 10) || 0;
    if (sid <= 0 || !window.GDApi || !GDApi.deleteDownloadedSong) return;
    _stopPreview();
    GDApi.deleteDownloadedSong(sid);
    _say('Song deleted');
  }

  function _play() {
    if (!parsed) return;
    previewingSong = false;
    var sid = parseInt((meta && meta.customSongId) || 0, 10) || 0;
    var dlUrl = (sid > 0 && window.GDApi && GDApi.getDownloadedSongUrl) ? GDApi.getDownloadedSongUrl(sid) : '';
    var trackToPlay = dlUrl || (parsed && parsed.music) || (meta && meta.songUrl) || 'StereoMadness.mp3';
    if (dlUrl && parsed) parsed.music = dlUrl;
    if (window.Assets && Assets.ensureLevelSheets) Assets.ensureLevelSheets(18);
    if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('play');
    var enterOnline = function () {
      if (window.LevelManager) {
        if (LevelManager.setPracticeMode) LevelManager.setPracticeMode(false);
        if (LevelManager.loadOnlineLevel) LevelManager.loadOnlineLevel(parsed);
        if (LevelManager.recordAttempt) LevelManager.recordAttempt(-1);
      }
      if (window.Player && Player.reset) Player.reset(true);
      if (window.AudioManager && AudioManager.stopMusic) AudioManager.stopMusic();
      var pStOnl = (window.Player && Player.getState) ? Player.getState() : null;
      if (pStOnl) {
        pStOnl.pendingMusic = { track: trackToPlay, offset: (parsed && parsed.songOffset) || 0 };
      } else if (window.AudioManager && AudioManager.playMusic) {
        AudioManager.playMusic(trackToPlay, true, (parsed && parsed.songOffset) || 0);
      }
    };
    if (window.GameManager && GameManager.transitionTo) {
      GameManager.transitionTo(GC.SCENE_LEVEL, enterOnline);
    } else {
      enterOnline();
      if (window.GameManager) GameManager.switchTo(GC.SCENE_LEVEL);
    }
  }

  function _exit() {
    _stopPreview();
    if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('quit');
    if (window.GameManager && GameManager.transitionTo) {
      GameManager.transitionTo(GC.SCENE_BROWSER);
    } else if (window.GameManager) {
      GameManager.switchTo(GC.SCENE_BROWSER);
    }
  }

  function update() {
    if (toastTicks > 0) {
      toastTicks--;
      if (toastTicks === 0) toast = null;
    }
    if (!window.Input) return;
    if (Input.isPressed(Input.KEY_BACK)) { _exit(); return; }
    if (Input.isPressed(Input.KEY_DOWN)) { _triggerSongAction(); return; }
    if (Input.isJumpPressed()) _play();
  }

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('mousedown', function (e) {
      if (!window.GameManager || !GameManager.getCurrentScene) return;
      if (GameManager.getCurrentScene() !== GC.SCENE_LEVEL_INFO) return;
      var cv = document.getElementById('gameCanvas') || document.getElementById('game-canvas');
      if (!cv) return;
      var rect = cv.getBoundingClientRect();
      if (!rect || !rect.width || !rect.height) return;
      var mx = (e.clientX - rect.left) * (320 / rect.width);
      var my = (e.clientY - rect.top) * (240 / rect.height);

      if (mx <= 34 && my <= 34) { _exit(); return; }
      /* Nut Play to o giua (x: 132..188, y: 48..104) */
      if (mx >= 130 && mx <= 190 && my >= 46 && my <= 106) { _play(); return; }
      /* Nut Download / Cancel / PlayMusic trong hop nhac CustomSongWidget (x: 220..254, y: 176..214) */
      if (mx >= 220 && mx <= 254 && my >= 176 && my <= 214) { _triggerSongAction(); return; }
      /* Nut Delete Song ben canh PlayMusic khi da tai (x: 194..219, y: 180..210) */
      if (mx >= 194 && mx <= 219 && my >= 180 && my <= 210) {
        var sidDel = parseInt((meta && meta.customSongId) || 0, 10) || 0;
        var stDel = (sidDel > 0 && window.GDApi && GDApi.getSongDownloadState) ? GDApi.getSongDownloadState(sidDel) : null;
        if (stDel && stDel.state === 'done') { _deleteSong(); return; }
      }
      /* Nut More trong hop nhac -> mo trang Newgrounds cua bai hat */
      if (mx >= 140 && mx <= 176 && my >= 188 && my <= 206) {
        var sidMore = parseInt((meta && meta.customSongId) || 0, 10) || 0;
        if (sidMore > 0) {
          try { window.open('https://www.newgrounds.com/audio/listen/' + sidMore, '_blank'); } catch (eOp) {}
        }
        return;
      }
      /* Nut Tim favorite goc duoi trai */
      if (mx >= 30 && mx <= 54 && my >= 198 && my <= 222) {
        fav = !fav;
        _say(fav ? 'Added to favorites!' : 'Removed from favorites');
        return;
      }
      /* Cot phai: Like / Reload */
      if (mx >= 288 && mx <= 316) {
        if (my >= 44 && my <= 72 && meta && meta.id && window.GDApi && GDApi.downloadLevel) {
          _say('Refreshing...');
          GDApi.downloadLevel(meta.id, function (err, res) {
            if (!err && res) { meta = res.meta; parsed = res.parsed; _say('Updated!'); }
          }, meta);
          return;
        }
        if (my >= 152 && my <= 182) {
          liked = !liked;
          _say(liked ? 'Liked!' : 'Unliked');
          return;
        }
      }
    }, false);
  }

  return {
    open: open,
    update: update,
    getState: function () {
      var sid = parseInt((meta && meta.customSongId) || 0, 10) || 0;
      var songDl = (sid > 0 && window.GDApi && GDApi.getSongDownloadState) ? GDApi.getSongDownloadState(sid) : { state: 'builtin', progress: 100 };
      return { meta: meta, parsed: parsed, liked: liked, fav: fav, toast: toast, songDl: songDl, previewingSong: previewingSong };
    }
  };
})();


/* ================================================================ */
/*  MenuMyLevels -- Man hinh MY LEVELS (LevelBrowserLayer local)    */
/* ================================================================ */
window.MenuMyLevels = (function () {
  var levels = [];
  var selIdx = 0;
  var scroll = 0;
  var focusArea = 'new'; /* 'list' | 'new' */
  var allChecked = false;

  function _refresh() {
    levels = (window.Storage && Storage.getCustomLevels) ? (Storage.getCustomLevels() || []).slice() : [];
    if (selIdx >= levels.length) selIdx = Math.max(0, levels.length - 1);
    if (levels.length === 0) focusArea = 'new';
  }

  function open() {
    _refresh();
    scroll = 0;
    focusArea = (levels.length > 0) ? 'list' : 'new';
  }

  function _playQuit() {
    if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('quit');
  }

  function _exit() {
    _playQuit();
    if (window.GameManager && GameManager.transitionTo) {
      GameManager.transitionTo(GC.SCENE_CREATOR);
    } else if (window.GameManager) {
      GameManager.switchTo(GC.SCENE_CREATOR);
    }
  }

  function _createNew() {
    _playQuit();
    var num = levels.length + 1;
    var lv = {
      id: 'local_' + Date.now() + '_' + num,
      name: 'Unnamed ' + num,
      desc: '',
      musicIdx: 0,
      version: 1,
      verified: false,
      objects: []
    };
    if (window.Storage && Storage.saveCustomLevel) {
      Storage.saveCustomLevel(lv.id, lv);
    }
    _refresh();
    if (window.MenuEditLevel && MenuEditLevel.open) MenuEditLevel.open(lv);
    if (window.GameManager && GameManager.transitionTo) {
      GameManager.transitionTo(GC.SCENE_EDIT_LEVEL);
    } else if (window.GameManager) {
      GameManager.switchTo(GC.SCENE_EDIT_LEVEL);
    }
  }

  function _openLevel(lv) {
    if (!lv) return;
    _playQuit();
    if (window.MenuEditLevel && MenuEditLevel.open) MenuEditLevel.open(lv);
    if (window.GameManager && GameManager.transitionTo) {
      GameManager.transitionTo(GC.SCENE_EDIT_LEVEL);
    } else if (window.GameManager) {
      GameManager.switchTo(GC.SCENE_EDIT_LEVEL);
    }
  }

  function update() {
    if (!window.Input) return;
    if (Input.isPressed(Input.KEY_BACK)) { _exit(); return; }
    if (levels.length > 0) {
      if (Input.isPressed(Input.KEY_UP)) {
        focusArea = 'list';
        selIdx = (selIdx - 1 + levels.length) % levels.length;
        if (selIdx < scroll) scroll = selIdx;
        if (selIdx >= scroll + 3) scroll = Math.max(0, selIdx - 2);
      } else if (Input.isPressed(Input.KEY_DOWN)) {
        focusArea = 'list';
        selIdx = (selIdx + 1) % levels.length;
        if (selIdx < scroll) scroll = selIdx;
        if (selIdx >= scroll + 3) scroll = selIdx - 2;
      } else if (Input.isPressed(Input.KEY_RIGHT)) {
        focusArea = 'new';
      } else if (Input.isPressed(Input.KEY_LEFT)) {
        focusArea = 'list';
      }
    }
    if (Input.isJumpPressed()) {
      if (focusArea === 'new' || levels.length === 0) _createNew();
      else _openLevel(levels[selIdx]);
    }
  }

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('mousedown', function (e) {
      if (!window.GameManager || !GameManager.getCurrentScene) return;
      if (GameManager.getCurrentScene() !== GC.SCENE_MY_LEVELS) return;
      var cv = document.getElementById('gameCanvas') || document.getElementById('game-canvas');
      if (!cv) return;
      var rect = cv.getBoundingClientRect();
      if (!rect || !rect.width || !rect.height) return;
      var mx = (e.clientX - rect.left) * (320 / rect.width);
      var my = (e.clientY - rect.top) * (240 / rect.height);

      if (mx <= 34 && my <= 34) { _exit(); return; }
      /* Nut NEW hong goc duoi phai (x: 278..318, y: 196..238) */
      if (mx >= 274 && mx <= 320 && my >= 192 && my <= 240) {
        _createNew();
        return;
      }
      /* Checkbox ALL o thanh duoi */
      if (mx >= 76 && mx <= 110 && my >= 202 && my <= 226) {
        allChecked = !allChecked;
        return;
      }
      /* Danh sach level trong bang (x: 48..272, y: 41..205) */
      if (mx >= 48 && mx <= 272 && my >= 41 && my <= 205 && levels.length > 0) {
        var rIdx = Math.floor((my - 41) / 54);
        var idx = scroll + rIdx;
        if (idx >= 0 && idx < levels.length) {
          selIdx = idx;
          _openLevel(levels[idx]);
        }
      }
    }, false);
  }

  return {
    open: open,
    update: update,
    refresh: _refresh,
    getState: function () {
      return {
        levels: levels,
        selIdx: selIdx,
        scroll: scroll,
        focusArea: focusArea,
        allChecked: allChecked
      };
    }
  };
})();

/* ================================================================ */
/*  MenuEditLevel -- Man hinh EditLevelLayer (khi bam NEW / View)   */
/* ================================================================ */
window.MenuEditLevel = (function () {
  var curLevel = null;
  var focusBtn = 0; /* 0: Edit (Bua+Co-le), 1: Play, 2: Share */
  var toast = null;
  var toastTicks = 0;

  function open(lv) {
    curLevel = lv || {
      id: 'local_' + Date.now(),
      name: 'Level Name',
      desc: '',
      musicIdx: 0,
      version: 1,
      verified: false,
      objects: []
    };
    focusBtn = 0;
    toast = null;
    toastTicks = 0;
  }

  function _save() {
    if (curLevel && window.Storage && Storage.saveCustomLevel) {
      Storage.saveCustomLevel(curLevel.id, curLevel);
    }
  }

  function _say(msg) {
    toast = msg;
    toastTicks = 110;
  }

  function _playQuit() {
    if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('quit');
  }

  function _exit() {
    _save();
    _playQuit();
    if (window.MenuMyLevels && MenuMyLevels.open) MenuMyLevels.open();
    if (window.GameManager && GameManager.transitionTo) {
      GameManager.transitionTo(GC.SCENE_MY_LEVELS);
    } else if (window.GameManager) {
      GameManager.switchTo(GC.SCENE_MY_LEVELS);
    }
  }

  function _openEditor() {
    _save();
    _playQuit();
    if (window.MenuEditor && MenuEditor.open) MenuEditor.open(curLevel);
    if (window.GameManager && GameManager.transitionTo) {
      GameManager.transitionTo(GC.SCENE_EDITOR);
    } else if (window.GameManager) {
      GameManager.switchTo(GC.SCENE_EDITOR);
    }
  }

  function _playLevel() {
    if (!curLevel) return;
    _save();
    _playQuit();
    var offList = window.OFFICIAL_LEVELS || [];
    var songMeta = offList[curLevel.musicIdx || 0] || { music: 'StereoMadness.mp3' };
    var objs = curLevel.objects || [];
    var maxX = objs.length ? 480 : 360;
    for (var i = 0; i < objs.length; i++) {
      if (objs[i][1] + 240 > maxX) maxX = objs[i][1] + 240;
    }
    var parsed = {
      name: curLevel.name || 'Level Name',
      music: songMeta.music || 'StereoMadness.mp3',
      bgColor: '#0032ff',
      gndColor: '#001996',
      length: maxX,
      objects: objs,
      returnScene: GC.SCENE_EDIT_LEVEL
    };
    if (window.Assets && Assets.ensureLevelSheets) Assets.ensureLevelSheets(0);
    if (window.LevelManager && LevelManager.loadOnlineLevel) {
      LevelManager.loadOnlineLevel(parsed);
    }
    if (window.Player && Player.reset) Player.reset();
    if (window.AudioManager && AudioManager.playMusic) {
      AudioManager.playMusic(parsed.music, true, parsed.songOffset || 0);
    }
    if (window.GameManager && GameManager.transitionTo) {
      GameManager.transitionTo(GC.SCENE_LEVEL);
    } else if (window.GameManager) {
      GameManager.switchTo(GC.SCENE_LEVEL);
    }
  }

  function _deleteLevel() {
    if (!curLevel) return;
    _playQuit();
    if (window.Storage && Storage.deleteCustomLevel) {
      Storage.deleteCustomLevel(curLevel.id);
    }
    curLevel = null;
    if (window.MenuMyLevels && MenuMyLevels.open) MenuMyLevels.open();
    if (window.GameManager && GameManager.transitionTo) {
      GameManager.transitionTo(GC.SCENE_MY_LEVELS);
    } else if (window.GameManager) {
      GameManager.switchTo(GC.SCENE_MY_LEVELS);
    }
  }

  function _duplicateLevel() {
    if (!curLevel) return;
    _playQuit();
    var copy = {
      id: 'local_' + Date.now() + '_copy',
      name: (curLevel.name || 'Level') + ' 2',
      desc: curLevel.desc || '',
      musicIdx: curLevel.musicIdx || 0,
      version: 1,
      verified: false,
      objects: (curLevel.objects || []).map(function (a) { return a.slice(); })
    };
    if (window.Storage && Storage.saveCustomLevel) Storage.saveCustomLevel(copy.id, copy);
    _say('Level duplicated!');
  }

  function update() {
    if (toastTicks > 0) {
      toastTicks--;
      if (toastTicks === 0) toast = null;
    }
    if (!window.Input) return;
    if (Input.isPressed(Input.KEY_BACK)) { _exit(); return; }
    if (Input.isPressed(Input.KEY_LEFT)) focusBtn = (focusBtn + 2) % 3;
    if (Input.isPressed(Input.KEY_RIGHT)) focusBtn = (focusBtn + 1) % 3;
    if (Input.isJumpPressed()) {
      if (focusBtn === 0) _openEditor();
      else if (focusBtn === 1) _playLevel();
      else _say('Verify level first to share!');
    }
  }

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('mousedown', function (e) {
      if (!window.GameManager || !GameManager.getCurrentScene) return;
      if (GameManager.getCurrentScene() !== GC.SCENE_EDIT_LEVEL) return;
      var cv = document.getElementById('gameCanvas') || document.getElementById('game-canvas');
      if (!cv) return;
      var rect = cv.getBoundingClientRect();
      if (!rect || !rect.width || !rect.height) return;
      var mx = (e.clientX - rect.left) * (320 / rect.width);
      var my = (e.clientY - rect.top) * (240 / rect.height);

      if (mx <= 34 && my <= 34) { _exit(); return; }
      /* O ten Level Name (x: 48..272, y: 8..36) */
      if (mx >= 48 && mx <= 272 && my >= 8 && my <= 36 && curLevel) {
        try {
          var res = window.prompt('Level Name:', curLevel.name || '');
          if (res !== null) {
            curLevel.name = String(res).trim().slice(0, 20) || 'Unnamed';
            _save();
          }
        } catch (eN) {}
        return;
      }
      /* O Description (x: 48..272, y: 44..88) */
      if (mx >= 48 && mx <= 272 && my >= 44 && my <= 88 && curLevel) {
        try {
          var dRes = window.prompt('Description:', curLevel.desc || '');
          if (dRes !== null) {
            curLevel.desc = String(dRes).trim().slice(0, 60);
            _save();
          }
        } catch (eD) {}
        return;
      }
      /* 3 nut tron giua: Edit (98, 134), Play (160, 134), Share (222, 134) */
      if (my >= 106 && my <= 162) {
        if (mx >= 72 && mx <= 124) { focusBtn = 0; _openEditor(); return; }
        if (mx >= 134 && mx <= 186) { focusBtn = 1; _playLevel(); return; }
        if (mx >= 196 && mx <= 248) { focusBtn = 2; _say('Verify level first to share!'); return; }
      }
      /* Cot phai: Delete (288..316, 6..34), Help (46..74), Duplicate (92..120), OrderUp (138..166) */
      if (mx >= 284 && mx <= 318) {
        if (my >= 4 && my <= 36) { _deleteLevel(); return; }
        if (my >= 44 && my <= 76) { _say('Tap Hammer to edit level!'); return; }
        if (my >= 90 && my <= 122) { _duplicateLevel(); return; }
      }
      /* Doi nhac khi click vao ten bai hat (x: 118..206, y: 184..210) */
      if (mx >= 118 && mx <= 206 && my >= 184 && my <= 210 && curLevel) {
        var cnt = (window.OFFICIAL_LEVELS && OFFICIAL_LEVELS.length) ? OFFICIAL_LEVELS.length : 1;
        curLevel.musicIdx = ((curLevel.musicIdx || 0) + 1) % cnt;
        _save();
        return;
      }
    }, false);
  }

  return {
    open: open,
    update: update,
    getState: function () {
      return {
        level: curLevel,
        focusBtn: focusBtn,
        toast: toast
      };
    },
    getLevel: function () { return curLevel; }
  };
})();

/* ================================================================ */
/*  MenuEditor -- LevelEditorLayer + EditorUI (tuong tac dat block) */
/* ================================================================ */
window.MenuEditor = (function () {
  var TABS = [
    {
      name: 'Blocks',
      items: [
        { label: 'Block',    type: GC.OBJ_BLOCK, w: 24, h: 24, extra: 0, spr: 'block001_05_001.png' },
        { label: 'GridBlk',  type: GC.OBJ_BLOCK, w: 24, h: 24, extra: 1, spr: 'block002_01_001.png' },
        { label: 'Slab',     type: GC.OBJ_BLOCK, w: 24, h: 12, extra: 0, spr: 'block005_02_001.png' },
        { label: 'Wide2',    type: GC.OBJ_BLOCK, w: 48, h: 24, extra: 0, spr: 'block001_05_001.png' },
        { label: 'Wide4',    type: GC.OBJ_BLOCK, w: 96, h: 24, extra: 0, spr: 'block001_05_001.png' },
        { label: 'Pillar2',  type: GC.OBJ_BLOCK, w: 24, h: 48, extra: 0, spr: 'block001_05_001.png' },
        { label: 'Pillar3',  type: GC.OBJ_BLOCK, w: 24, h: 72, extra: 0, spr: 'block001_05_001.png' },
        { label: 'MiniBlk',  type: GC.OBJ_BLOCK, w: 12, h: 12, extra: 0, spr: 'block003_part01_001.png' },
        { label: 'Plat3',    type: GC.OBJ_BLOCK, w: 72, h: 12, extra: 0, spr: 'block005_02_001.png' },
        { label: 'SlopeUp',  type: GC.OBJ_SLOPE, w: 24, h: 24, extra: 0, spr: 'block001_05_001.png' },
        { label: 'SlopeDn',  type: GC.OBJ_SLOPE, w: 24, h: 24, extra: 1, spr: 'block001_05_001.png' },
        { label: 'Coin',     type: GC.OBJ_COIN,  w: 20, h: 20, extra: 0, spr: 'GJ_coinsIcon_001.png' }
      ]
    },
    {
      name: 'Hazards',
      items: [
        { label: 'Spike',    type: GC.OBJ_SPIKE,      w: 24, h: 24, extra: 0, spr: 'spike_01_001.png' },
        { label: 'ShortSpk', type: GC.OBJ_SPIKE,      w: 24, h: 12, extra: 0, spr: 'spike_01_001.png' },
        { label: 'MiniSpk',  type: GC.OBJ_SPIKE,      w: 14, h: 14, extra: 0, spr: 'spike_01_001.png' },
        { label: 'CeilSpk',  type: GC.OBJ_SPIKE_DOWN, w: 24, h: 24, extra: 0, spr: 'spike_01_001.png' },
        { label: 'IceSpk',   type: GC.OBJ_SPIKE,      w: 24, h: 24, extra: 1, spr: 'iceSpike_01_001.png' },
        { label: 'ColSpk',   type: GC.OBJ_SPIKE,      w: 24, h: 24, extra: 2, spr: 'colorSpike_01_001.png' },
        { label: 'Saw',      type: GC.OBJ_SAW,        w: 28, h: 28, extra: 0, spr: 'sawblade_02_001.png' },
        { label: 'BigSaw',   type: GC.OBJ_SAW,        w: 44, h: 44, extra: 0, spr: 'sawblade_02_001.png' },
        { label: 'SmallSaw', type: GC.OBJ_SAW,        w: 18, h: 18, extra: 0, spr: 'sawblade_02_001.png' },
        { label: 'Thorn',    type: GC.OBJ_THORN,      w: 24, h: 12, extra: 0, spr: 'd_spikeart_01_001.png' },
        { label: 'DblSpk',   type: GC.OBJ_SPIKE,      w: 48, h: 24, extra: 0, spr: 'spike_01_001.png' },
        { label: 'TrplSpk',  type: GC.OBJ_SPIKE,      w: 72, h: 24, extra: 0, spr: 'spike_01_001.png' }
      ]
    },
    {
      name: 'Orbs & Pads',
      items: [
        { label: 'YelPad',   type: GC.OBJ_JUMP_PAD,    w: 24, h: 6,  extra: 0, spr: 'gravbump_01_001.png' },
        { label: 'PinkPad',  type: GC.OBJ_JUMP_PAD,    w: 24, h: 6,  extra: 1, spr: 'gravbump_01_001.png' },
        { label: 'RedPad',   type: GC.OBJ_JUMP_PAD,    w: 24, h: 6,  extra: 2, spr: 'gravbump_01_001.png' },
        { label: 'GravPad',  type: GC.OBJ_GRAVITY_PAD, w: 24, h: 6,  extra: 0, spr: 'gravbump_01_001.png' },
        { label: 'YelOrb',   type: GC.OBJ_JUMP_ORB,    w: 24, h: 24, extra: 0, spr: 'gravJumpRing_01_001.png' },
        { label: 'PinkOrb',  type: GC.OBJ_JUMP_ORB,    w: 24, h: 24, extra: 1, spr: 'gravJumpRing_01_001.png' },
        { label: 'RedOrb',   type: GC.OBJ_JUMP_ORB,    w: 24, h: 24, extra: 2, spr: 'gravJumpRing_01_001.png' },
        { label: 'BlueOrb',  type: GC.OBJ_JUMP_ORB,    w: 24, h: 24, extra: 3, spr: 'gravring_01_001.png' },
        { label: 'GrnOrb',   type: GC.OBJ_JUMP_ORB,    w: 24, h: 24, extra: 4, spr: 'gravJumpRing_01_001.png' },
        { label: 'BlkOrb',   type: GC.OBJ_JUMP_ORB,    w: 24, h: 24, extra: 5, spr: 'spiderRing_001.png' },
        { label: 'Coin',     type: GC.OBJ_COIN,        w: 20, h: 20, extra: 0, spr: 'GJ_coinsIcon_001.png' },
        { label: 'Checkpt',  type: GC.OBJ_COIN,        w: 18, h: 28, extra: 0, spr: 'checkpoint_01_001.png' }
      ]
    },
    {
      name: 'Portals',
      items: [
        { label: 'Cube',     type: GC.OBJ_PORTAL,       w: 24, h: 48, extra: 0,  spr: 'teleportRing_001.png' },
        { label: 'Ship',     type: GC.OBJ_PORTAL,       w: 24, h: 48, extra: 1,  spr: 'teleportRing_001.png' },
        { label: 'Ball',     type: GC.OBJ_PORTAL,       w: 24, h: 48, extra: 2,  spr: 'teleportRing_001.png' },
        { label: 'UFO',      type: GC.OBJ_PORTAL,       w: 24, h: 48, extra: 3,  spr: 'teleportRing_001.png' },
        { label: 'Wave',     type: GC.OBJ_PORTAL,       w: 24, h: 48, extra: 4,  spr: 'teleportRing_001.png' },
        { label: 'Robot',    type: GC.OBJ_PORTAL,       w: 24, h: 48, extra: 5,  spr: 'teleportRing_001.png' },
        { label: 'Spider',   type: GC.OBJ_PORTAL,       w: 24, h: 48, extra: 6,  spr: 'teleportRing_001.png' },
        { label: 'GravUp',   type: GC.OBJ_PORTAL,       w: 24, h: 48, extra: 11, spr: 'teleportRing_001.png' },
        { label: 'GravDn',   type: GC.OBJ_PORTAL,       w: 24, h: 48, extra: 10, spr: 'teleportRing_001.png' },
        { label: 'Spd0.5x',  type: GC.OBJ_SPEED_CHANGE, w: 20, h: 36, extra: 0,  spr: 'teleportRing_001.png' },
        { label: 'Spd1x',    type: GC.OBJ_SPEED_CHANGE, w: 20, h: 36, extra: 1,  spr: 'teleportRing_001.png' },
        { label: 'Spd2x',    type: GC.OBJ_SPEED_CHANGE, w: 20, h: 36, extra: 2,  spr: 'teleportRing_001.png' }
      ]
    }
  ];

  var BG_PRESETS = [
    { name: 'Blue',   bg: '#0032ff', gnd: '#001996' },
    { name: 'Purple', bg: '#7d00ff', gnd: '#3c008c' },
    { name: 'Red',    bg: '#c82020', gnd: '#640c0c' },
    { name: 'Green',  bg: '#00a848', gnd: '#005424' },
    { name: 'Orange', bg: '#e85800', gnd: '#782800' },
    { name: 'Dark',   bg: '#1c2040', gnd: '#0a0c1e' },
    { name: 'Cyan',   bg: '#0088cc', gnd: '#004466' }
  ];

  var curLevel = null;
  var camX = 0;
  var zoom = 1.0;
  var mode = 0; /* 0: BUILD, 1: EDIT, 2: DELETE */
  var selTab = 0;
  var selSlot = 0;
  var swipeOn = false;
  var rotateOn = false;
  var freeMoveOn = false;
  var snapOn = true;
  var layerNum = 0;
  var selectedIdxs = [];
  var clipboard = [];
  var undoStack = [];
  var redoStack = [];
  var musicPreview = false;
  var pauseOpen = false;
  var settingsOpen = false;
  var pauseIdx = 0;
  var pauseToast = null;
  var pauseToastTicks = 0;
  var hoverGrid = null; /* { gx, gy } */
  var dragging = false;
  var dragPanStartX = 0;
  var dragCamStartX = 0;
  var lastPaintKey = '';
  var opts = [
    { label: 'Show Hitboxes',      on: false },
    { label: 'Hide Invisible',     on: true  },
    { label: 'Preview Mode',       on: true  },
    { label: 'Preview Animations', on: true  },
    { label: 'Preview Particles',  on: true  },
    { label: 'Preview Shaders',    on: true  },
    { label: 'Show Ground',        on: true  },
    { label: 'Show Object Info',   on: false },
    { label: 'Show Grid',          on: true  },
    { label: 'Select Filter',      on: false },
    { label: 'Ignore Damage',      on: false }
  ];

  function open(lv) {
    curLevel = lv || { id: 'local_' + Date.now(), name: 'Level', objects: [] };
    if (!curLevel.objects) curLevel.objects = [];
    if (curLevel.bgPreset === undefined) curLevel.bgPreset = 0;
    if (window.Assets && Assets.ensureLevelSheets) Assets.ensureLevelSheets(0);
    camX = 0;
    zoom = 1.0;
    mode = 0;
    selTab = 0;
    selSlot = 0;
    selectedIdxs = [];
    undoStack = [];
    redoStack = [];
    musicPreview = false;
    pauseOpen = false;
    settingsOpen = false;
    pauseIdx = 0;
    pauseToast = null;
    pauseToastTicks = 0;
    dragging = false;
  }

  function _sayPause(msg) {
    pauseToast = msg;
    pauseToastTicks = 80;
  }

  function _getCurItems() {
    return (TABS[selTab] && TABS[selTab].items) ? TABS[selTab].items : TABS[0].items;
  }

  function _save() {
    if (curLevel && window.Storage && Storage.saveCustomLevel) {
      Storage.saveCustomLevel(curLevel.id, curLevel);
    }
  }

  function _pushUndo() {
    if (!curLevel) return;
    undoStack.push(curLevel.objects.map(function (a) { return a.slice(); }));
    if (undoStack.length > 40) undoStack.shift();
    redoStack = [];
  }

  function _undo() {
    if (!curLevel || !undoStack.length) return;
    redoStack.push(curLevel.objects.map(function (a) { return a.slice(); }));
    curLevel.objects = undoStack.pop();
    selectedIdxs = [];
    _save();
  }

  function _redo() {
    if (!curLevel || !redoStack.length) return;
    undoStack.push(curLevel.objects.map(function (a) { return a.slice(); }));
    curLevel.objects = redoStack.pop();
    selectedIdxs = [];
    _save();
  }

  function _moveSelected(dx, dy) {
    if (!curLevel || !selectedIdxs.length) return;
    _pushUndo();
    for (var i = 0; i < selectedIdxs.length; i++) {
      var o = curLevel.objects[selectedIdxs[i]];
      if (!o) continue;
      o[1] = Math.max(24, o[1] + dx);
      o[2] = Math.min(GC.GROUND_Y - o[4], o[2] + dy);
    }
    _save();
  }

  function _flipSelectedY() {
    if (!curLevel || !selectedIdxs.length) return;
    _pushUndo();
    for (var i = 0; i < selectedIdxs.length; i++) {
      var o = curLevel.objects[selectedIdxs[i]];
      if (!o) continue;
      if (o[0] === GC.OBJ_SPIKE) o[0] = GC.OBJ_SPIKE_DOWN;
      else if (o[0] === GC.OBJ_SPIKE_DOWN) o[0] = GC.OBJ_SPIKE;
      else if (o[0] === GC.OBJ_SLOPE) o[5] = ((o[5] || 0) + 2) % 4;
    }
    _save();
  }

  function _flipSelectedX() {
    if (!curLevel || !selectedIdxs.length) return;
    _pushUndo();
    for (var i = 0; i < selectedIdxs.length; i++) {
      var o = curLevel.objects[selectedIdxs[i]];
      if (!o) continue;
      if (o[0] === GC.OBJ_SLOPE) o[5] = ((o[5] || 0) ^ 1);
    }
    _save();
  }

  function _deleteSelected() {
    if (!curLevel || !selectedIdxs.length) return;
    _pushUndo();
    var map = {};
    for (var i = 0; i < selectedIdxs.length; i++) map[selectedIdxs[i]] = true;
    var next = [];
    for (var j = 0; j < curLevel.objects.length; j++) {
      if (!map[j]) next.push(curLevel.objects[j]);
    }
    curLevel.objects = next;
    selectedIdxs = [];
    _save();
  }

  function _copySelected() {
    if (!curLevel || !selectedIdxs.length) return;
    clipboard = [];
    for (var i = 0; i < selectedIdxs.length; i++) {
      var o = curLevel.objects[selectedIdxs[i]];
      if (o) clipboard.push(o.slice());
    }
    _sayPause('Copied ' + clipboard.length + ' obj!');
  }

  function _pasteClipboard(offsetX) {
    if (!curLevel || !clipboard.length) return;
    _pushUndo();
    var newSel = [];
    var dx = (offsetX !== undefined) ? offsetX : 24;
    for (var i = 0; i < clipboard.length; i++) {
      var cp = clipboard[i].slice();
      cp[1] += dx;
      curLevel.objects.push(cp);
      newSel.push(curLevel.objects.length - 1);
    }
    selectedIdxs = newSel;
    _save();
  }

  function _copyPasteSelected() {
    if (!curLevel || !selectedIdxs.length) return;
    _copySelected();
    _pasteClipboard(24);
  }

  function _placeAtGrid(mx, my, isSwipe) {
    if (!curLevel) return;
    var gndScrY = 152;
    var worldX = camX + (mx - 34) / zoom;
    var worldY = GC.GROUND_Y - (gndScrY - my) / zoom;
    var gx = snapOn ? (Math.floor(worldX / 24) * 24) : Math.round(worldX - 12);
    var gy = snapOn ? (Math.floor(worldY / 24) * 24) : Math.round(worldY - 12);
    if (gx < 48) gx = 48;
    if (gy > GC.GROUND_Y - 24) gy = GC.GROUND_Y - 24;

    if (mode === 2) {
      for (var di = curLevel.objects.length - 1; di >= 0; di--) {
        var o = curLevel.objects[di];
        if (worldX >= o[1] - 4 && worldX <= o[1] + o[3] + 4 && worldY >= o[2] - 4 && worldY <= o[2] + o[4] + 4) {
          _pushUndo();
          curLevel.objects.splice(di, 1);
          selectedIdxs = [];
          _save();
          return;
        }
      }
      return;
    }

    if (mode === 1) {
      /* EDIT: chon vat the */
      var hit = -1;
      for (var si = curLevel.objects.length - 1; si >= 0; si--) {
        var eo = curLevel.objects[si];
        if (worldX >= eo[1] - 4 && worldX <= eo[1] + eo[3] + 4 && worldY >= eo[2] - 4 && worldY <= eo[2] + eo[4] + 4) {
          hit = si;
          break;
        }
      }
      if (hit >= 0) {
        if (swipeOn) {
          if (selectedIdxs.indexOf(hit) === -1) selectedIdxs.push(hit);
        } else {
          selectedIdxs = [hit];
        }
      } else if (!swipeOn) {
        selectedIdxs = [];
      }
      return;
    }

    /* BUILD */
    var key = gx + '_' + gy + '_' + selTab + '_' + selSlot;
    if (isSwipe && key === lastPaintKey) return;
    lastPaintKey = key;

    var items = _getCurItems();
    var pal = items[selSlot] || items[0];
    var oy = (pal.h < 24) ? (gy + (24 - pal.h)) : ((pal.h > 24) ? (gy - (pal.h - 24)) : gy);
    /* Tranh dat chong trung khit o che do Swipe */
    for (var dup = 0; dup < curLevel.objects.length; dup++) {
      var d0 = curLevel.objects[dup];
      if (d0[0] === pal.type && d0[1] === gx && d0[2] === oy) return;
    }
    _pushUndo();
    curLevel.objects.push([pal.type, gx, oy, pal.w, pal.h, pal.extra]);
    selectedIdxs = [curLevel.objects.length - 1];
    _save();
  }

  function _exit(skipSave) {
    if (!skipSave) _save();
    pauseOpen = false;
    settingsOpen = false;
    if (musicPreview && window.AudioManager && AudioManager.playMusic) {
      AudioManager.playMusic('menu', false);
      musicPreview = false;
    }
    if (window.MenuEditLevel && MenuEditLevel.open) MenuEditLevel.open(curLevel);
    if (window.GameManager && GameManager.transitionTo) {
      GameManager.transitionTo(GC.SCENE_EDIT_LEVEL);
    } else if (window.GameManager) {
      GameManager.switchTo(GC.SCENE_EDIT_LEVEL);
    }
  }

  function _activatePauseBtn(idx) {
    if (idx === 0) { pauseOpen = false; }
    else if (idx === 1) { pauseOpen = false; _playtest(); }
    else if (idx === 2) { _exit(false); }
    else if (idx === 3) { _save(); _sayPause('Level Saved!'); }
    else if (idx === 4) { _exit(true); }
  }

  function _playtest() {
    _save();
    if (window.MenuEditLevel && MenuEditLevel.open) MenuEditLevel.open(curLevel);
    var offList = window.OFFICIAL_LEVELS || [];
    var songMeta = offList[(curLevel && curLevel.musicIdx) || 0] || { music: 'StereoMadness.mp3' };
    var bgP = BG_PRESETS[(curLevel && curLevel.bgPreset) || 0] || BG_PRESETS[0];
    var objs = (curLevel && curLevel.objects) ? curLevel.objects : [];
    var maxX = objs.length ? 480 : 360;
    for (var i = 0; i < objs.length; i++) {
      if (objs[i][1] + 240 > maxX) maxX = objs[i][1] + 240;
    }
    var parsed = {
      name: (curLevel && curLevel.name) || 'Custom',
      music: songMeta.music || 'StereoMadness.mp3',
      bgColor: bgP.bg,
      gndColor: bgP.gnd,
      length: maxX,
      objects: objs,
      returnScene: GC.SCENE_EDITOR
    };
    if (window.LevelManager && LevelManager.loadOnlineLevel) LevelManager.loadOnlineLevel(parsed);
    if (window.Player && Player.reset) Player.reset();
    if (window.AudioManager && AudioManager.playMusic) AudioManager.playMusic(parsed.music, true, parsed.songOffset || 0);
    if (window.GameManager && GameManager.transitionTo) GameManager.transitionTo(GC.SCENE_LEVEL);
    else if (window.GameManager) GameManager.switchTo(GC.SCENE_LEVEL);
  }

  function update() {
    if (pauseToastTicks > 0) {
      pauseToastTicks--;
      if (pauseToastTicks === 0) pauseToast = null;
    }
    if (!window.Input) return;
    if (settingsOpen) {
      if (Input.isPressed(Input.KEY_BACK)) { settingsOpen = false; }
      return;
    }
    if (pauseOpen) {
      if (Input.isPressed(Input.KEY_BACK)) { pauseOpen = false; return; }
      if (Input.isPressed(Input.KEY_UP)) pauseIdx = (pauseIdx + 4) % 5;
      if (Input.isPressed(Input.KEY_DOWN)) pauseIdx = (pauseIdx + 1) % 5;
      if (Input.isJumpPressed()) _activatePauseBtn(pauseIdx);
      return;
    }
    if (Input.isPressed(Input.KEY_BACK)) { pauseOpen = true; pauseIdx = 0; return; }
    if (mode === 1 && selectedIdxs.length) {
      if (Input.isPressed(Input.KEY_LEFT))  _moveSelected(-24, 0);
      if (Input.isPressed(Input.KEY_RIGHT)) _moveSelected(24, 0);
      if (Input.isPressed(Input.KEY_UP))    _moveSelected(0, -24);
      if (Input.isPressed(Input.KEY_DOWN))  _moveSelected(0, 24);
    } else {
      if (Input.isDown(Input.KEY_LEFT)) camX = Math.max(0, camX - 6);
      if (Input.isDown(Input.KEY_RIGHT)) camX = Math.min(4800, camX + 6);
      if (Input.isPressed(Input.KEY_UP)) selSlot = (selSlot + 11) % 12;
      if (Input.isPressed(Input.KEY_DOWN)) selSlot = (selSlot + 1) % 12;
    }
  }

  function _getMouseCanvasXY(e) {
    var cv = document.getElementById('gameCanvas') || document.getElementById('game-canvas');
    if (!cv) return null;
    var rect = cv.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return null;
    return {
      mx: (e.clientX - rect.left) * (320 / rect.width),
      my: (e.clientY - rect.top) * (240 / rect.height)
    };
  }

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('mousemove', function (e) {
      if (!window.GameManager || !GameManager.getCurrentScene) return;
      if (GameManager.getCurrentScene() !== GC.SCENE_EDITOR) return;
      if (pauseOpen || settingsOpen) { hoverGrid = null; return; }
      var pt = _getMouseCanvasXY(e);
      if (!pt) return;
      var mx = pt.mx, my = pt.my;

      if (dragging) {
        if (swipeOn && mx > 30 && mx < 252 && my > 30 && my < 155) {
          _placeAtGrid(mx, my, true);
        } else if (!swipeOn) {
          camX = Math.max(0, Math.min(4800, dragCamStartX - (mx - dragPanStartX) / zoom));
        }
      }

      if (mode === 0 && mx > 30 && mx < 252 && my > 30 && my < 155) {
        var worldX = camX + (mx - 34) / zoom;
        var worldY = GC.GROUND_Y - (152 - my) / zoom;
        var gx = snapOn ? (Math.floor(worldX / 24) * 24) : Math.round(worldX - 12);
        var gy = snapOn ? (Math.floor(worldY / 24) * 24) : Math.round(worldY - 12);
        if (gx < 48) gx = 48;
        if (gy > GC.GROUND_Y - 24) gy = GC.GROUND_Y - 24;
        hoverGrid = { gx: gx, gy: gy };
      } else {
        hoverGrid = null;
      }
    }, false);

    window.addEventListener('mouseup', function () {
      dragging = false;
      lastPaintKey = '';
    }, false);

    window.addEventListener('mousedown', function (e) {
      if (!window.GameManager || !GameManager.getCurrentScene) return;
      if (GameManager.getCurrentScene() !== GC.SCENE_EDITOR) return;
      var pt = _getMouseCanvasXY(e);
      if (!pt) return;
      var mx = pt.mx, my = pt.my;

      /* Popup Level Settings (bam banh rang) */
      if (settingsOpen) {
        if (mx <= 48 && my <= 46) { settingsOpen = false; return; }
        /* Chon mau BG (7 o: x 46 + i*33, y 78..104) */
        if (my >= 74 && my <= 108) {
          for (var bi0 = 0; bi0 < BG_PRESETS.length; bi0++) {
            var bx0 = 46 + bi0 * 33;
            if (mx >= bx0 && mx <= bx0 + 26 && curLevel) {
              curLevel.bgPreset = bi0;
              _save();
              return;
            }
          }
        }
        /* Doi nhac (x 64..256, y 124..150) */
        if (mx >= 64 && mx <= 256 && my >= 122 && my <= 152 && curLevel) {
          var cntM = (window.OFFICIAL_LEVELS && OFFICIAL_LEVELS.length) ? OFFICIAL_LEVELS.length : 1;
          curLevel.musicIdx = ((curLevel.musicIdx || 0) + 1) % cntM;
          _save();
          return;
        }
        /* Nut OK (x 120..200, y 174..200) */
        if (mx >= 116 && mx <= 204 && my >= 170 && my <= 204) {
          settingsOpen = false;
          return;
        }
        return;
      }

      /* Khi dang mo EditorPauseLayer */
      if (pauseOpen) {
        for (var bi = 0; bi < 5; bi++) {
          var by = 46 + bi * 32;
          if (mx >= 96 && mx <= 224 && my >= by && my <= by + 24) {
            pauseIdx = bi;
            _activatePauseBtn(bi);
            return;
          }
        }
        for (var ci = 0; ci < opts.length; ci++) {
          var cy = 34 + ci * 18;
          if (mx >= 4 && mx <= 92 && my >= cy && my <= cy + 16) {
            opts[ci].on = !opts[ci].on;
            return;
          }
        }
        /* Select All trong cot phai (r1 = 4 -> y = 26 + 4*23 = 118) */
        if (mx >= 244 && mx <= 274 && my >= 116 && my <= 140 && curLevel) {
          selectedIdxs = [];
          for (var sa = 0; sa < curLevel.objects.length; sa++) selectedIdxs.push(sa);
          mode = 1;
          pauseOpen = false;
          return;
        }
        /* Nut Gear goc tren phai trong Pause */
        if (mx >= 278 && mx <= 306 && my >= 22 && my <= 50) {
          pauseOpen = false;
          settingsOpen = true;
          return;
        }
        if (mx >= 162 && mx <= 190 && my >= 206 && my <= 234) {
          _sayPause('Tap grid to build, Swipe to paint!');
          return;
        }
        return;
      }

      /* Top bar: Undo (4..28), Redo (30..54), Trash (60..86), Slider (106..248), Gear (262..288), Pause (290..318) */
      if (my <= 30) {
        if (mx >= 2 && mx <= 28) { _undo(); return; }
        if (mx >= 29 && mx <= 56) { _redo(); return; }
        if (mx >= 60 && mx <= 88) {
          if (selectedIdxs.length) _deleteSelected();
          else if (curLevel && curLevel.objects.length) { _pushUndo(); curLevel.objects = []; _save(); }
          return;
        }
        if (mx >= 106 && mx <= 248) {
          camX = Math.max(0, Math.min(4800, ((mx - 114) / 128) * 4800));
          return;
        }
        if (mx >= 260 && mx <= 288) { settingsOpen = true; return; }
        if (mx >= 290 && mx <= 320) { pauseOpen = true; pauseIdx = 0; return; }
        return;
      }

      /* Left bar */
      if (mx <= 30 && my >= 32 && my <= 156) {
        if (my <= 62) {
          musicPreview = !musicPreview;
          if (window.AudioManager && AudioManager.playMusic) {
            var offL = window.OFFICIAL_LEVELS || [];
            var sm = offL[(curLevel && curLevel.musicIdx) || 0] || { music: 'StereoMadness.mp3' };
            if (musicPreview) AudioManager.playMusic(sm.music, true);
            else AudioManager.stopMusic();
          }
          return;
        }
        if (my <= 96) { _playtest(); return; }
        if (my <= 126) { zoom = Math.min(1.5, zoom + 0.25); return; }
        zoom = Math.max(0.5, zoom - 0.25);
        return;
      }

      /* Right bar tools (x: 254..318, y: 32..132) */
      if (mx >= 252 && my >= 32 && my <= 132) {
        var rCol = Math.min(2, Math.max(0, Math.floor((mx - 254) / 21)));
        var rRow = Math.min(3, Math.max(0, Math.floor((my - 32) / 25)));
        if (rRow === 0 && rCol === 0) _copySelected();
        else if (rRow === 0 && rCol === 1) _pasteClipboard(24);
        else if (rRow === 0 && rCol === 2) _copyPasteSelected();
        else if (rRow === 3 && rCol === 0) settingsOpen = true;
        else if (rRow === 3 && rCol === 2) selectedIdxs = [];
        return;
      }
      /* Right bar layer arrows */
      if (mx >= 254 && my >= 134 && my <= 156) {
        if (mx < 286) layerNum = Math.max(0, layerNum - 1);
        else layerNum = Math.min(99, layerNum + 1);
        return;
      }

      /* Category tabs bar (y: 156..170, x: 56..260) */
      if (my >= 156 && my < 170 && mx >= 56 && mx <= 260) {
        var ti = Math.floor((mx - 56) / 51);
        if (ti >= 0 && ti < TABS.length) {
          selTab = ti;
          selSlot = 0;
          mode = 0;
        }
        return;
      }

      /* Bottom panel (my >= 170) */
      if (my >= 170) {
        if (mx <= 54) {
          if (my < 193) mode = 0;
          else if (my < 216) mode = 1;
          else mode = 2;
          return;
        }
        /* Arrows left/right to switch category tab */
        if (mx >= 56 && mx <= 76) { selTab = (selTab + TABS.length - 1) % TABS.length; selSlot = 0; return; }
        if (mx >= 240 && mx <= 260) { selTab = (selTab + 1) % TABS.length; selSlot = 0; return; }

        if (mx >= 78 && mx <= 238 && my >= 176 && my <= 232) {
          var pc = Math.min(5, Math.max(0, Math.floor((mx - 78) / 26.5)));
          var pr = (my < 204) ? 0 : 1;
          var slot = pr * 6 + pc;
          if (mode === 1) {
            /* EDIT transform controls */
            if (slot === 0) _moveSelected(-24, 0);
            else if (slot === 1) _moveSelected(24, 0);
            else if (slot === 2) _moveSelected(0, -24);
            else if (slot === 3) _moveSelected(0, 24);
            else if (slot === 4) _flipSelectedX();
            else if (slot === 5) _flipSelectedY();
            else if (slot === 6) _moveSelected(-4, 0);
            else if (slot === 7) _moveSelected(4, 0);
            else if (slot === 8) _moveSelected(0, -4);
            else if (slot === 9) _moveSelected(0, 4);
            else if (slot === 10) _copyPasteSelected();
            else if (slot === 11) _deleteSelected();
          } else {
            selSlot = slot;
            mode = 0;
          }
          return;
        }
        if (mx >= 262) {
          if (mx < 289) {
            if (my < 204) swipeOn = !swipeOn;
            else freeMoveOn = !freeMoveOn;
          } else {
            if (my < 204) rotateOn = !rotateOn;
            else snapOn = !snapOn;
          }
          return;
        }
        return;
      }

      /* Grid area */
      if (curLevel && mx > 30 && mx < 252 && my > 30 && my < 156) {
        dragging = true;
        dragPanStartX = mx;
        dragCamStartX = camX;
        lastPaintKey = '';
        _placeAtGrid(mx, my, false);
      }
    }, false);
  }

  return {
    open: open,
    update: update,
    getTabs: function () { return TABS; },
    getPalette: _getCurItems,
    getBgPresets: function () { return BG_PRESETS; },
    getState: function () {
      return {
        level: curLevel,
        camX: camX,
        zoom: zoom,
        mode: mode,
        selSlot: selSlot,
        selTab: selTab,
        swipeOn: swipeOn,
        rotateOn: rotateOn,
        freeMoveOn: freeMoveOn,
        snapOn: snapOn,
        layerNum: layerNum,
        selectedIdxs: selectedIdxs,
        hoverGrid: hoverGrid,
        canUndo: undoStack.length > 0,
        canRedo: redoStack.length > 0,
        musicPreview: musicPreview,
        pauseOpen: pauseOpen,
        settingsOpen: settingsOpen,
        pauseIdx: pauseIdx,
        pauseToast: pauseToast,
        opts: opts
      };
    }
  };
})();


/* ================================================================ */
/*  MenuTower -- LevelAreaLayer (Ngoai Thap The Tower trong rung)   */
/* ================================================================ */
window.MenuTower = (function () {
  var ticks = 0;
  var entering = false;
  var enterTicks = 0;

  function open() {
    if (window.Assets && Assets.ensureTowerSheets) Assets.ensureTowerSheets();
    ticks = 0;
    entering = false;
    enterTicks = 0;
  }

  function _playQuit() {
    if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('quit');
  }

  function _exit() {
    _playQuit();
    if (window.GameManager && GameManager.transitionTo) {
      GameManager.transitionTo(GC.SCENE_SELECT);
    } else if (window.GameManager) {
      GameManager.switchTo(GC.SCENE_SELECT);
    }
  }

  function _enterTower() {
    if (entering) return;
    if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('play');
    entering = true;
    enterTicks = 0;
  }

  function update() {
    ticks++;
    if (entering) {
      enterTicks++;
      if (enterTicks >= 18) {
        entering = false;
        if (window.MenuTowerInner && MenuTowerInner.open) MenuTowerInner.open();
        if (window.GameManager && GameManager.transitionTo) {
          GameManager.transitionTo(GC.SCENE_TOWER_INNER);
        } else if (window.GameManager) {
          GameManager.switchTo(GC.SCENE_TOWER_INNER);
        }
      }
      return;
    }
    if (!window.Input) return;
    if (Input.isPressed(Input.KEY_BACK)) { _exit(); return; }
    if (Input.isJumpPressed()) { _enterTower(); return; }
  }

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('mousedown', function (e) {
      if (!window.GameManager || !GameManager.getCurrentScene) return;
      if (GameManager.getCurrentScene() !== GC.SCENE_TOWER) return;
      var cv = document.getElementById('gameCanvas') || document.getElementById('game-canvas');
      if (!cv) return;
      var rect = cv.getBoundingClientRect();
      if (!rect || !rect.width || !rect.height) return;
      var mx = (e.clientX - rect.left) * (320 / rect.width);
      var my = (e.clientY - rect.top) * (240 / rect.height);

      if (mx <= 34 && my <= 34) { _exit(); return; }
      /* Click vao toa thap o giua (x: 118..202, y: 12..226) -> buoc vao trong */
      if (mx >= 118 && mx <= 202 && my >= 12 && my <= 226) {
        _enterTower();
      }
    }, false);
  }

  return {
    open: open,
    update: update,
    getState: function () {
      return { ticks: ticks, entering: entering, enterTicks: enterTicks };
    }
  };
})();

/* ================================================================ */
/*  MenuTowerInner -- LevelAreaInnerLayer (4 cua + Music Credits)   */
/* ================================================================ */
window.MenuTowerInner = (function () {
  var DOORS = [
    { id: 0, name: 'The Tower',         x: 100, y: 186, w: 34, h: 32 },
    { id: 1, name: 'The Sewers',        x: 224, y: 146, w: 34, h: 32 },
    { id: 2, name: 'The Cellar',        x: 100, y: 104, w: 34, h: 32 },
    { id: 3, name: 'The Secret Hollow', x: 196, y: 66,  w: 34, h: 32 }
  ];
  var CREDITS = [
    { name: 'Kevin MacLeod',        url: 'https://www.youtube.com/channel/UCSZXFhRIx6b0dFX3xS8L1yQ' },
    { name: 'Sebaravila',           url: 'https://www.youtube.com/channel/UCwHQ93ecuoQne93sgY-x8Nw' },
    { name: 'Cyberwave Orchestra',  url: 'https://cyberwaveorchestra.com' },
    { name: 'Daniel Carl',          url: 'https://danielcarlcomposer.de' },
    { name: 'Boom Kitty',           url: 'https://www.youtube.com/channel/UCz8jlAFDvKO9GkdfiltHdxA' },
    { name: 'Skyth',                url: 'https://linktr.ee/Skyth' }
  ];

  var ticks = 0;
  var selDoor = 0;
  var creditsOpen = false;
  var creditSel = 0;
  var toast = null;
  var toastTicks = 0;

  function _getClearedCount() {
    if (window.Storage && Storage.getProgress) {
      try {
        var p = Storage.getProgress();
        return (p && typeof p.towerCleared === 'number') ? p.towerCleared : 0;
      } catch (e) {}
    }
    return 0;
  }

  function isDoorUnlocked(idx) {
    return idx <= _getClearedCount();
  }

  function open() {
    if (window.Assets && Assets.ensureTowerSheets) Assets.ensureTowerSheets();
    ticks = 0;
    selDoor = 0;
    creditsOpen = false;
    creditSel = 0;
    toast = null;
    toastTicks = 0;
  }

  function _say(msg) {
    toast = msg;
    toastTicks = 100;
  }

  function _playQuit() {
    if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('quit');
  }

  function _exit() {
    _playQuit();
    if (window.MenuTower && MenuTower.open) MenuTower.open();
    if (window.GameManager && GameManager.transitionTo) {
      GameManager.transitionTo(GC.SCENE_TOWER);
    } else if (window.GameManager) {
      GameManager.switchTo(GC.SCENE_TOWER);
    }
  }

  function _enterDoor(idx) {
    if (!isDoorUnlocked(idx)) {
      _playQuit();
      _say('Complete ' + DOORS[idx - 1].name + ' first!');
      return;
    }
    if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('play');
    if (window.PlatformerGame && PlatformerGame.start) PlatformerGame.start(idx);
    if (window.GameManager && GameManager.transitionTo) {
      GameManager.transitionTo(GC.SCENE_PLATFORMER);
    } else if (window.GameManager) {
      GameManager.switchTo(GC.SCENE_PLATFORMER);
    }
  }

  function update() {
    ticks++;
    if (toastTicks > 0) {
      toastTicks--;
      if (toastTicks === 0) toast = null;
    }
    if (!window.Input) return;
    if (creditsOpen) {
      if (Input.isPressed(Input.KEY_BACK)) { _playQuit(); creditsOpen = false; return; }
      if (Input.isPressed(Input.KEY_UP)) creditSel = (creditSel + CREDITS.length - 1) % CREDITS.length;
      if (Input.isPressed(Input.KEY_DOWN)) creditSel = (creditSel + 1) % CREDITS.length;
      if (Input.isJumpPressed()) {
        try { window.open(CREDITS[creditSel].url, '_blank'); } catch (e) {}
      }
      return;
    }
    if (Input.isPressed(Input.KEY_BACK)) { _exit(); return; }
    if (Input.isPressed(Input.KEY_LEFT) || Input.isPressed(Input.KEY_DOWN)) {
      selDoor = (selDoor + 3) % 4;
    } else if (Input.isPressed(Input.KEY_RIGHT) || Input.isPressed(Input.KEY_UP)) {
      selDoor = (selDoor + 1) % 4;
    } else if (Input.isJumpPressed()) {
      _enterDoor(selDoor);
    }
  }

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('mousedown', function (e) {
      if (!window.GameManager || !GameManager.getCurrentScene) return;
      if (GameManager.getCurrentScene() !== GC.SCENE_TOWER_INNER) return;
      var cv = document.getElementById('gameCanvas') || document.getElementById('game-canvas');
      if (!cv) return;
      var rect = cv.getBoundingClientRect();
      if (!rect || !rect.width || !rect.height) return;
      var mx = (e.clientX - rect.left) * (320 / rect.width);
      var my = (e.clientY - rect.top) * (240 / rect.height);

      if (creditsOpen) {
        if (mx <= 34 && my <= 34) { _playQuit(); creditsOpen = false; return; }
        /* Click nut OPEN tren 6 dong Music Credits (y: 41 + i * 24) */
        for (var ci = 0; ci < CREDITS.length; ci++) {
          var ry = 41 + ci * 24;
          if (mx >= 220 && mx <= 268 && my >= ry && my <= ry + 22) {
            creditSel = ci;
            try { window.open(CREDITS[ci].url, '_blank'); } catch (eO) {}
            return;
          }
        }
        return;
      }

      if (mx <= 34 && my <= 34) { _exit(); return; }
      /* Nut (i) goc tren phai -> mo Music Credits */
      if (mx >= 290 && mx <= 320 && my >= 0 && my <= 32) {
        _playQuit();
        creditsOpen = true;
        return;
      }
      /* Click 4 canh cua */
      for (var di = 0; di < DOORS.length; di++) {
        var d = DOORS[di];
        if (mx >= d.x - d.w / 2 - 4 && mx <= d.x + d.w / 2 + 4 && my >= d.y - d.h / 2 - 4 && my <= d.y + d.h / 2 + 4) {
          selDoor = di;
          _enterDoor(di);
          return;
        }
      }
    }, false);
  }

  return {
    open: open,
    update: update,
    isDoorUnlocked: isDoorUnlocked,
    getDoors: function () { return DOORS; },
    getCredits: function () { return CREDITS; },
    getState: function () {
      return {
        ticks: ticks,
        selDoor: selDoor,
        creditsOpen: creditsOpen,
        creditSel: creditSel,
        toast: toast
      };
    }
  };
})();

/* ================================================================ */
/*  PlatformerGame -- Man choi Platformer trong The Tower           */
/* ================================================================ */
window.PlatformerGame = (function () {
  var FLOOR_NAMES = ['The Tower', 'The Sewers', 'The Cellar', 'The Secret Hollow'];
  var _cache = {};
  var _pendingIdx = -1;
  var loading = false;
  var curData = null;
  var floorIdx = 0;
  var px = 28, py = -118, vx = 0, vy = 0;
  var pw = 18, ph = 18;
  var onGround = false;
  var camX = 0, camY = -200;
  var elapsedMs = 0;
  var ticks = 0;
  var paused = false;
  var pauseCol = 2; /* 0: FullRestart, 1: Checkpoint, 2: Play, 3: Menu, 4: Restart */
  var won = false;
  var winTicks = 0;
  var practiceOn = false;
  var cpX = 28, cpY = -118;
  var activeCpIdx = -1;
  var coinsGot = {};
  var coinCount = 0;
  var minY = -2000, maxY = 400;

  var keysHeld = { left: false, right: false, jump: false };

  function _initFromData(idx, data) {
    curData = data;
    loading = false;
    var st = (data && data.start) ? data.start : [28, -118];
    px = st[0]; py = st[1]; vx = 0; vy = 0;
    cpX = px; cpY = py;
    activeCpIdx = -1;
    coinsGot = {};
    coinCount = 0;
    onGround = false;
    camX = px - 100;
    camY = py - 140;
    elapsedMs = 0;
    ticks = 0;
    paused = false;
    pauseCol = 2;
    won = false;
    winTicks = 0;
    practiceOn = false;
    /* Tinh bien Y thap nhat de roi khoi map thi hoi sinh */
    maxY = 200;
    var bs = (data && data.blocks) ? data.blocks : [];
    for (var i = 0; i < bs.length; i++) {
      if (bs[i][1] + bs[i][3] + 180 > maxY) maxY = bs[i][1] + bs[i][3] + 180;
    }
  }

  window.__GD_LOAD_TOWER = function (idx, data) {
    _cache[idx] = data;
    if (_pendingIdx === idx) {
      _pendingIdx = -1;
      _initFromData(idx, data);
    }
  };

  function start(idx) {
    floorIdx = idx || 0;
    if (window.Assets && Assets.ensureGarageSheets) Assets.ensureGarageSheets();
    if (window.Assets && Assets.ensureLevelSheets) Assets.ensureLevelSheets(20);
    if (_cache[floorIdx]) {
      _initFromData(floorIdx, _cache[floorIdx]);
      return;
    }
    loading = true;
    curData = null;
    _pendingIdx = floorIdx;
    try {
      var sc = document.createElement('script');
      sc.src = 'assets/levels/tower_' + (floorIdx + 1) + '.js';
      sc.onerror = function () { loading = false; };
      document.body.appendChild(sc);
    } catch (e) {
      loading = false;
    }
  }

  function _respawn(fullReset) {
    if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('die');
    if (fullReset) {
      start(floorIdx);
      return;
    }
    px = cpX; py = cpY; vx = 0; vy = 0;
    onGround = false;
  }

  function _exitToTower() {
    if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('quit');
    paused = false;
    if (window.MenuTowerInner && MenuTowerInner.open) MenuTowerInner.open();
    if (window.GameManager && GameManager.transitionTo) {
      GameManager.transitionTo(GC.SCENE_TOWER_INNER);
    } else if (window.GameManager) {
      GameManager.switchTo(GC.SCENE_TOWER_INNER);
    }
  }

  function _activatePause(c) {
    if (c === 0) { start(floorIdx); }
    else if (c === 1) { practiceOn = !practiceOn; if (practiceOn) { cpX = px; cpY = py; } paused = false; }
    else if (c === 2) { paused = false; }
    else if (c === 3) { _exitToTower(); }
    else if (c === 4) { paused = false; _respawn(false); }
  }

  function update() {
    ticks++;
    if (!window.Input) return;

    if (won) {
      winTicks++;
      if (winTicks >= 45 && (Input.isJumpPressed() || Input.isPressed(Input.KEY_BACK))) {
        _exitToTower();
      }
      return;
    }

    if (paused) {
      if (Input.isPressed(Input.KEY_BACK)) { paused = false; return; }
      if (Input.isPressed(Input.KEY_LEFT)) pauseCol = (pauseCol + 4) % 5;
      if (Input.isPressed(Input.KEY_RIGHT)) pauseCol = (pauseCol + 1) % 5;
      if (Input.isJumpPressed()) _activatePause(pauseCol);
      return;
    }

    if (Input.isPressed(Input.KEY_BACK)) { paused = true; pauseCol = 2; return; }
    if (loading || !curData) return;

    elapsedMs += 16.667;

    /* Di chuyen trai/phai tu do kieu Platformer */
    var moveL = Input.isDown(Input.KEY_LEFT) || keysHeld.left;
    var moveR = Input.isDown(Input.KEY_RIGHT) || keysHeld.right;
    if (moveL && !moveR) vx = Math.max(-3.1, vx - 0.65);
    else if (moveR && !moveL) vx = Math.min(3.1, vx + 0.65);
    else vx *= 0.70;
    if (Math.abs(vx) < 0.08) vx = 0;

    var wantJump = Input.isJumpPressed() || Input.isDown(Input.KEY_UP) || keysHeld.jump;
    if (wantJump && onGround) {
      vy = -6.2;
      onGround = false;
      if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('jump');
    }

    var blocks = curData.blocks || [];
    var i, b;

    /* 1. Va cham truc X (tuong trai/phai) */
    px += vx;
    for (i = 0; i < blocks.length; i++) {
      b = blocks[i];
      if (b[0] > px + pw + 4) break;
      if (b[0] + b[2] < px - 4) continue;
      if (px + pw > b[0] && px < b[0] + b[2] && py + ph > b[1] + 2 && py < b[1] + b[3] - 2) {
        if (vx > 0) px = b[0] - pw;
        else if (vx < 0) px = b[0] + b[2];
        vx = 0;
      }
    }

    /* 2. Va cham truc Y (san & tran) */
    vy = Math.min(7.5, vy + 0.34);
    py += vy;
    onGround = false;
    for (i = 0; i < blocks.length; i++) {
      b = blocks[i];
      if (b[0] > px + pw + 4) break;
      if (b[0] + b[2] < px - 4) continue;
      if (px + pw > b[0] + 2 && px < b[0] + b[2] - 2 && py + ph > b[1] && py < b[1] + b[3]) {
        if (vy >= 0) {
          py = b[1] - ph;
          vy = 0;
          onGround = true;
        } else {
          py = b[1] + b[3];
          vy = 0;
        }
      }
    }

    /* 3. Jump Pads & Orbs */
    var pads = curData.pads || [];
    for (i = 0; i < pads.length; i++) {
      var pd = pads[i];
      if (Math.abs((px + pw / 2) - (pd[0] + 10)) < 14 && Math.abs((py + ph) - pd[1]) < 12) {
        vy = (pd[2] === 2) ? -8.6 : ((pd[2] === 1) ? -5.8 : -7.4);
        onGround = false;
      }
    }
    if (wantJump) {
      var orbs = curData.orbs || [];
      for (i = 0; i < orbs.length; i++) {
        var ob = orbs[i];
        if (Math.abs((px + pw / 2) - ob[0]) < 18 && Math.abs((py + ph / 2) - ob[1]) < 18) {
          vy = -6.6;
          onGround = false;
          break;
        }
      }
    }

    /* 4. Va cham gai / axit (hazards) hoac roi khoi map */
    var haz = curData.hazards || [];
    for (i = 0; i < haz.length; i++) {
      var h = haz[i];
      if (h[0] > px + pw + 4) break;
      if (h[0] + h[2] < px - 4) continue;
      if (px + pw - 3 > h[0] + 2 && px + 3 < h[0] + h[2] - 2 && py + ph - 2 > h[1] + 3 && py + 3 < h[1] + h[3] - 2) {
        _respawn(false);
        return;
      }
    }
    if (py > maxY) {
      _respawn(false);
      return;
    }

    /* 5. Checkpoints goc cua The Tower */
    var cps = curData.cps || [];
    for (i = 0; i < cps.length; i++) {
      var cp = cps[i];
      if (Math.abs((px + pw / 2) - cp[0]) < 24 && Math.abs((py + ph / 2) - cp[1]) < 28) {
        if (activeCpIdx !== i) {
          activeCpIdx = i;
          cpX = cp[0] - pw / 2;
          cpY = cp[1] - ph;
          if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('coin');
        }
      }
    }

    /* 6. An xu vang */
    var coins = curData.coins || [];
    for (i = 0; i < coins.length; i++) {
      if (coinsGot[i]) continue;
      var co = coins[i];
      if (Math.abs((px + pw / 2) - co[0]) < 15 && Math.abs((py + ph / 2) - co[1]) < 15) {
        coinsGot[i] = true;
        coinCount++;
        if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('coin');
      }
    }

    /* 7. Cham cong dich (End Trigger 3600) */
    var gl = curData.goal || [10572, -636];
    if (Math.abs((px + pw / 2) - gl[0]) < 30 && Math.abs((py + ph / 2) - gl[1]) < 42) {
      won = true;
      winTicks = 0;
      if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('win');
      if (window.Storage && Storage.getProgress && Storage.saveProgress) {
        try {
          var pr = Storage.getProgress();
          pr.towerCleared = Math.max(pr.towerCleared || 0, floorIdx + 1);
          Storage.saveProgress(pr);
        } catch (eP) {}
      }
    }

    /* 8. Camera 2D (X + Y) theo sat nhan vat */
    var targetCamX = px - 120;
    var targetCamY = py - 138;
    camX += (targetCamX - camX) * 0.16;
    camY += (targetCamY - camY) * 0.14;
  }

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('keydown', function (e) {
      var k = e.keyCode || e.which;
      if (k === 65) keysHeld.left = true;
      if (k === 68) keysHeld.right = true;
      if (k === 87) keysHeld.jump = true;
    }, false);
    window.addEventListener('keyup', function (e) {
      var k = e.keyCode || e.which;
      if (k === 65) keysHeld.left = false;
      if (k === 68) keysHeld.right = false;
      if (k === 87) keysHeld.jump = false;
    }, false);
    window.addEventListener('mousedown', function (e) {
      if (!window.GameManager || !GameManager.getCurrentScene) return;
      if (GameManager.getCurrentScene() !== GC.SCENE_PLATFORMER) return;
      var cv = document.getElementById('gameCanvas') || document.getElementById('game-canvas');
      if (!cv) return;
      var rect = cv.getBoundingClientRect();
      if (!rect || !rect.width || !rect.height) return;
      var mx = (e.clientX - rect.left) * (320 / rect.width);
      var my = (e.clientY - rect.top) * (240 / rect.height);

      if (won) { _exitToTower(); return; }

      if (paused) {
        if (my >= 112 && my <= 172) {
          if (mx >= 40 && mx <= 82) { _activatePause(0); return; }
          if (mx >= 88 && mx <= 130) { _activatePause(1); return; }
          if (mx >= 134 && mx <= 186) { _activatePause(2); return; }
          if (mx >= 190 && mx <= 232) { _activatePause(3); return; }
          if (mx >= 238 && mx <= 280) { _activatePause(4); return; }
        }
        if (my >= 190 && my <= 224) {
          if (mx >= 42 && mx <= 156 && window.AudioManager && AudioManager.setMusicVolume) {
            AudioManager.setMusicVolume(Math.max(0, Math.min(1, (mx - 46) / 106)));
            return;
          }
          if (mx >= 164 && mx <= 278 && window.AudioManager && AudioManager.setSfxVolume) {
            AudioManager.setSfxVolume(Math.max(0, Math.min(1, (mx - 168) / 106)));
            return;
          }
        }
        return;
      }

      if (mx >= 290 && my <= 32) { paused = true; pauseCol = 2; return; }
      if (onGround) {
        vy = -6.2;
        onGround = false;
        if (window.AudioManager && AudioManager.playSFX) AudioManager.playSFX('jump');
      }
    }, false);
  }

  return {
    start: start,
    update: update,
    getState: function () {
      return {
        loading: loading,
        data: curData,
        floorIdx: floorIdx,
        floorName: FLOOR_NAMES[floorIdx] || 'The Tower',
        px: px, py: py, pw: pw, ph: ph,
        camX: camX, camY: camY,
        elapsedMs: elapsedMs,
        ticks: ticks,
        paused: paused,
        pauseCol: pauseCol,
        won: won,
        activeCpIdx: activeCpIdx,
        coinsGot: coinsGot,
        coinCount: coinCount
      };
    }
  };
})();
