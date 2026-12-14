/* Storage - localStorage + KaiOS DeviceStorage backup with defaults merge & migration */
window.Storage = (function () {
  var DATA_VERSION = 2;
  var WRITTEN_KEY = 'geo_written_files';
  var WRITTEN_MAX = 200;
  var SD_DIR = 'others/geo_save/';
  var SD_TIMEOUT = 8000;
  var _cache = null;
  var _sdSyncTimer = null;

  function _defaultData() {
    return {
      version: DATA_VERSION,
      progress: {
        completed: {},
        stars: {},
        attempts: {},
        jumps: {},
        coins: {},
        bestPercent: {},
        practicePercent: {},
        totalStars: 0,
        totalCoins: 0,
        orbs: 0,
        diamonds: 0,
        keys: 0,
        orbKeysGranted: 0,
        vaultCodes: {},
        vaultClickCount: 0,
        treasureUnlocked: false,
        treasureChests: {},
        chest1Next: 0,
        chest2Next: 0,
        playersDestroyed: 0,
        earnedAchievements: {}
      },
      settings: {
        sfxVolume: 0.7,
        musicVolume: 0.8,
        menuMusic: true,
        fpsCounter: false,
        debugHitbox: false,
        autoRetry: true,
        autoCheckpoints: true,
        showProgressBar: false,
        showPercentage: false,
        showTime: false,
        showInfoLabel: false,
        audioVisualizer: false,
        disableCheckpoints: false,
        showHitboxes: false,
        hitboxOnDeath: false,
        practiceMusicSync: false,
        textureQuality: 'low',
        orientation: 'landscape-primary',
        fullscreen: true
      },
      customLevels: []
    };
  }

  function _mergeDefaults(def, src) {
    if (!src || typeof src !== 'object') return def;
    var out = {};
    var k;
    for (k in def) {
      if (!def.hasOwnProperty(k)) continue;
      var dv = def[k];
      var sv = src[k];
      if (Array.isArray(dv)) {
        out[k] = Array.isArray(sv) ? sv : dv.slice();
      } else if (dv && typeof dv === 'object') {
        out[k] = _mergeDefaults(dv, (sv && typeof sv === 'object') ? sv : {});
      } else {
        out[k] = (sv !== undefined) ? sv : dv;
      }
    }
    for (k in src) {
      if (src.hasOwnProperty(k) && !out.hasOwnProperty(k)) {
        out[k] = src[k];
      }
    }
    return out;
  }

  function migrate(data) {
    var def = _defaultData();
    var merged = _mergeDefaults(def, data || {});
    merged.version = DATA_VERSION;
    return merged;
  }

  function loadData() {
    if (_cache) return _cache;
    try {
      var raw = localStorage.getItem(GC.STORAGE_KEY_PROGRESS);
      if (!raw) {
        var defaults = _defaultData();
        save(defaults);
        _cache = defaults;
        return _cache;
      }
      var data = JSON.parse(raw);
      if (!data.version || data.version < DATA_VERSION) {
        data = migrate(data);
        save(data);
      } else {
        data = _mergeDefaults(_defaultData(), data);
      }
      _cache = data;
      return _cache;
    } catch (e) {
      var fresh = _defaultData();
      save(fresh);
      _cache = fresh;
      return _cache;
    }
  }

  /* Write-log cho KaiOS DeviceStorage (tranh DeviceStorage.enumerate() tra ve 0 muc) */
  var Written = {
    list: function () {
      try {
        var raw = localStorage.getItem(WRITTEN_KEY);
        var a = raw ? JSON.parse(raw) : [];
        return Array.isArray(a) ? a : [];
      } catch (e) { return []; }
    },
    remember: function (path) {
      if (!path) return;
      var a = Written.list();
      if (a.indexOf(path) === -1) a.push(path);
      if (a.length > WRITTEN_MAX) a = a.slice(a.length - WRITTEN_MAX);
      try { localStorage.setItem(WRITTEN_KEY, JSON.stringify(a)); } catch (e) {}
    },
    forget: function (path) {
      var a = Written.list();
      var idx = a.indexOf(path);
      if (idx !== -1) {
        a.splice(idx, 1);
        try { localStorage.setItem(WRITTEN_KEY, JSON.stringify(a)); } catch (e) {}
      }
    },
    reset: function () {
      try { localStorage.removeItem(WRITTEN_KEY); } catch (e) {}
    }
  };

  function _getSdStorages() {
    try {
      if (typeof navigator !== 'undefined' && navigator.getDeviceStorages) {
        return navigator.getDeviceStorages('sdcard') || [];
      }
    } catch (e) {}
    return [];
  }

  function _pickSdVolume(cb) {
    var list = _getSdStorages();
    if (!list.length) { cb(null); return; }
    if (list.length === 1) { cb(list[0]); return; }
    var best = list[0];
    var bestFree = -1;
    var pending = list.length;
    var done = false;
    function finish() {
      if (done) return;
      done = true;
      cb(best);
    }
    var timer = setTimeout(finish, SD_TIMEOUT);
    for (var i = 0; i < list.length; i++) {
      (function (st) {
        try {
          var req = st.freeSpace();
          req.onsuccess = function () {
            var fb = Number(req.result) || 0;
            if (fb > bestFree) { bestFree = fb; best = st; }
            if (--pending <= 0) { clearTimeout(timer); finish(); }
          };
          req.onerror = function () {
            if (--pending <= 0) { clearTimeout(timer); finish(); }
          };
        } catch (e) {
          if (--pending <= 0) { clearTimeout(timer); finish(); }
        }
      })(list[i]);
    }
  }

  function sdWriteText(relPath, text, cb) {
    _pickSdVolume(function (st) {
      if (!st) { if (cb) cb(false, 'no-sdcard'); return; }
      var fullPath = SD_DIR + relPath;
      var blob = new Blob([text], { type: 'application/json' });
      var settled = false;
      function done(ok, err) {
        if (settled) return;
        settled = true;
        if (ok) Written.remember(fullPath);
        if (cb) cb(ok, err || null);
      }
      var timer = setTimeout(function () { done(false, 'timeout'); }, SD_TIMEOUT);
      function doAdd(retried) {
        try {
          var req = st.addNamed(blob, fullPath);
          req.onsuccess = function () { clearTimeout(timer); done(true); };
          req.onerror = function () {
            var errName = (req.error && req.error.name) ? req.error.name : 'addNamedError';
            if (!retried && errName === 'NoModificationAllowedError') {
              try {
                var del = st.delete(fullPath);
                del.onsuccess = function () { doAdd(true); };
                del.onerror = function () { clearTimeout(timer); done(false, errName); };
              } catch (eD) { clearTimeout(timer); done(false, errName); }
              return;
            }
            clearTimeout(timer);
            done(false, errName);
          };
        } catch (e) { clearTimeout(timer); done(false, String(e)); }
      }
      doAdd(false);
    });
  }

  function sdReadText(relPath, cb) {
    _pickSdVolume(function (st) {
      if (!st) { if (cb) cb(null, 'no-sdcard'); return; }
      var fullPath = SD_DIR + relPath;
      var settled = false;
      function done(txt, err) {
        if (settled) return;
        settled = true;
        if (cb) cb(txt, err || null);
      }
      var timer = setTimeout(function () { done(null, 'timeout'); }, SD_TIMEOUT);
      try {
        var req = st.get(fullPath);
        req.onsuccess = function () {
          try {
            var r = new FileReader();
            r.onload = function () { clearTimeout(timer); done(String(r.result || '')); };
            r.onerror = function () { clearTimeout(timer); done(null, 'read-error'); };
            r.readAsText(req.result);
          } catch (eR) { clearTimeout(timer); done(null, String(eR)); }
        };
        req.onerror = function () { clearTimeout(timer); done(null, 'not-found'); };
      } catch (e) { clearTimeout(timer); done(null, String(e)); }
    });
  }

  function _scheduleSdSync(data) {
    if (!_getSdStorages().length) return;
    if (_sdSyncTimer) clearTimeout(_sdSyncTimer);
    _sdSyncTimer = setTimeout(function () {
      _sdSyncTimer = null;
      try {
        sdWriteText('geo_save.json', JSON.stringify(data));
      } catch (e) {}
    }, 1500);
  }

  function save(data) {
    _cache = data;
    try {
      var json = JSON.stringify(data);
      localStorage.setItem(GC.STORAGE_KEY_PROGRESS, json);
      _scheduleSdSync(data);
      return true;
    } catch (e) {
      if (e.name === 'QuotaExceededError' || e.code === 22) {
        if (data.customLevels && data.customLevels.length > 10) {
          console.warn('Storage quota exceeded: trimming custom levels');
          data.customLevels = data.customLevels.slice(-5);
          try {
            localStorage.setItem(GC.STORAGE_KEY_PROGRESS, JSON.stringify(data));
            _scheduleSdSync(data);
            return true;
          } catch (e2) {
            console.error('Still could not save after trimming');
            return false;
          }
        }
      }
      console.error('Failed to save:', e);
      return false;
    }
  }

  /* Level progress */
  function saveLevelProgress(levelId, percent, stars, coinCount) {
    var data = loadData();
    var prog = data.progress;

    if (!prog.completed[levelId]) prog.completed[levelId] = false;
    if (!prog.stars[levelId]) prog.stars[levelId] = 0;
    if (!prog.attempts[levelId]) prog.attempts[levelId] = 0;
    if (!prog.bestPercent[levelId]) prog.bestPercent[levelId] = 0;

    prog.attempts[levelId]++;

    if (percent > prog.bestPercent[levelId]) {
      prog.bestPercent[levelId] = percent;
    }
    if (stars > prog.stars[levelId]) {
      prog.totalStars += (stars - prog.stars[levelId]);
      prog.stars[levelId] = stars;
    }
    if (coinCount !== undefined) {
      prog.coins[levelId] = coinCount;
    }
    if (percent >= 100) {
      prog.completed[levelId] = true;
    }

    save(data);
    return data;
  }

  function saveCustomLevel(id, name, levelData) {
    var data = loadData();
    if (!data.customLevels) data.customLevels = [];

    var found = false;
    var entry = {
      id: id,
      name: name,
      createdAt: Date.now(),
      lastModified: Date.now(),
      data: levelData
    };
    for (var i = 0; i < data.customLevels.length; i++) {
      if (data.customLevels[i].id === id) {
        data.customLevels[i].name = name;
        data.customLevels[i].lastModified = Date.now();
        data.customLevels[i].data = levelData;
        entry = data.customLevels[i];
        found = true;
        break;
      }
    }

    if (!found) {
      data.customLevels.push(entry);
    }

    var ok = save(data);
    if (_getSdStorages().length) {
      try { sdWriteText('levels/' + String(id).replace(/[^a-zA-Z0-9_-]/g, '_') + '.json', JSON.stringify(entry)); } catch (e) {}
    }
    return ok;
  }

  function getCustomLevels() {
    var data = loadData();
    return data.customLevels || [];
  }

  function deleteCustomLevel(id) {
    var data = loadData();
    if (!data.customLevels) return false;
    var out = [];
    for (var i = 0; i < data.customLevels.length; i++) {
      if (data.customLevels[i] && data.customLevels[i].id !== id) {
        out.push(data.customLevels[i]);
      }
    }
    data.customLevels = out;
    return save(data);
  }

  function getProgress() {
    var data = loadData();
    if (!data.progress) data.progress = _defaultData().progress;
    return data.progress;
  }

  function saveProgress(prog) {
    var data = loadData();
    var merged = _mergeDefaults(_defaultData().progress, prog || data.progress || {});
    /* GD rule: every 500 Mana Orbs collected awards +1 Demon Key automatically */
    var orbMilestones = Math.floor(Math.max(0, Number(merged.orbs) || 0) / 500);
    var prevGranted = Math.max(0, Number(merged.orbKeysGranted) || 0);
    if (orbMilestones > prevGranted) {
      merged.keys = (Number(merged.keys) || 0) + (orbMilestones - prevGranted);
      merged.orbKeysGranted = orbMilestones;
    }
    data.progress = merged;
    return save(data);
  }

  function getSettings() {
    var data = loadData();
    return data.settings || _defaultData().settings;
  }

  function saveSettings(settings) {
    var data = loadData();
    data.settings = _mergeDefaults(_defaultData().settings, settings || {});
    save(data);
  }

  function resetSettings() {
    var data = loadData();
    data.settings = _defaultData().settings;
    save(data);
    if (window.MenuPause && MenuPause.reloadOptions) MenuPause.reloadOptions();
    return data.settings;
  }

  function exportBackup(cb) {
    var json = JSON.stringify(loadData());
    if (_getSdStorages().length) {
      sdWriteText('geo_backup.json', json, function (ok, err) {
        if (cb) cb(ok, json, err);
      });
    } else if (cb) {
      cb(true, json, null);
    }
    return json;
  }

  function importBackup(jsonStr) {
    try {
      var parsed = (typeof jsonStr === 'string') ? JSON.parse(jsonStr) : jsonStr;
      if (!parsed || typeof parsed !== 'object') return false;
      var next = migrate(parsed);
      save(next);
      if (window.MenuPause && MenuPause.reloadOptions) MenuPause.reloadOptions();
      if (window.LevelManager && LevelManager.reloadProgress) LevelManager.reloadProgress();
      return true;
    } catch (e) {
      return false;
    }
  }

  function restoreFromSD(cb) {
    sdReadText('geo_save.json', function (txt, err) {
      if (!txt) { if (cb) cb(false, err); return; }
      var ok = importBackup(txt);
      if (cb) cb(ok, ok ? null : 'parse-error');
    });
  }

  function dump() {
    return loadData();
  }

  return {
    loadData: loadData,
    save: function (d) { return save(d || loadData()); },
    getProgress: getProgress,
    saveProgress: saveProgress,
    saveLevel: saveLevelProgress,
    saveCustomLevel: saveCustomLevel,
    getCustomLevels: getCustomLevels,
    deleteCustomLevel: deleteCustomLevel,
    getSettings: getSettings,
    saveSettings: saveSettings,
    resetSettings: resetSettings,
    exportBackup: exportBackup,
    importBackup: importBackup,
    restoreFromSD: restoreFromSD,
    sdWriteText: sdWriteText,
    sdReadText: sdReadText,
    Written: Written,
    dump: dump
  };
})();
