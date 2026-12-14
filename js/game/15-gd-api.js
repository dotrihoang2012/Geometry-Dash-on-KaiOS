/* GDApi -- Geometry Dash Boomlings Database Client & Level Parser (ES5, KaiOS mozSystem) */
window.GDApi = (function () {
  var BASE_URL = 'https://www.boomlings.com/database/';
  var SECRET = 'Wmfd2893gb7';
  var ACC_SECRET = 'Wmfv3899gc9';
  var SAVED_KEY = 'gd_saved_online_levels';

  function _basePost() {
    return 'gameVersion=22&binaryVersion=48&udid=S1520000000000000000000000000000001&uuid=100000&dvs=2';
  }

  function _createXHR() {
    if (typeof XMLHttpRequest === 'undefined') return null;
    try {
      return new XMLHttpRequest({ mozSystem: true });
    } catch (e) {
      return new XMLHttpRequest();
    }
  }

  /* Pure ES5 SHA-1 for GD 2.2 gjp2 = sha1(password + "mI29fmAnxgTs") */
  function _sha1(str) {
    var msg = unescape(encodeURIComponent(String(str || '')));
    var ml = msg.length;
    var words = [];
    var i;
    for (i = 0; i < ml - 3; i += 4) {
      words.push((msg.charCodeAt(i) << 24) | (msg.charCodeAt(i + 1) << 16) | (msg.charCodeAt(i + 2) << 8) | msg.charCodeAt(i + 3));
    }
    var rem = ml % 4;
    if (rem === 0) words.push(0x80000000);
    else if (rem === 1) words.push((msg.charCodeAt(ml - 1) << 24) | 0x00800000);
    else if (rem === 2) words.push((msg.charCodeAt(ml - 2) << 24) | (msg.charCodeAt(ml - 1) << 16) | 0x00008000);
    else words.push((msg.charCodeAt(ml - 3) << 24) | (msg.charCodeAt(ml - 2) << 16) | (msg.charCodeAt(ml - 1) << 8) | 0x80);
    while ((words.length % 16) !== 14) words.push(0);
    words.push(ml >>> 29);
    words.push((ml << 3) & 0xffffffff);
    var h0 = 0x67452301, h1 = 0xefcdab89, h2 = 0x98badcfe, h3 = 0x10325476, h4 = 0xc3d2e1f0;
    var w = new Array(80);
    function rol(n, s) { return (n << s) | (n >>> (32 - s)); }
    for (var b = 0; b < words.length; b += 16) {
      for (i = 0; i < 16; i++) w[i] = words[b + i];
      for (i = 16; i < 80; i++) w[i] = rol(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
      var a = h0, bb = h1, c = h2, d = h3, e = h4, f, k, tmp;
      for (i = 0; i < 80; i++) {
        if (i < 20) { f = (bb & c) | ((~bb) & d); k = 0x5a827999; }
        else if (i < 40) { f = bb ^ c ^ d; k = 0x6ed9eba1; }
        else if (i < 60) { f = (bb & c) | (bb & d) | (c & d); k = 0x8f1bbcdc; }
        else { f = bb ^ c ^ d; k = 0xca62c1d6; }
        tmp = (rol(a, 5) + f + e + k + w[i]) & 0xffffffff;
        e = d; d = c; c = rol(bb, 30); bb = a; a = tmp;
      }
      h0 = (h0 + a) & 0xffffffff; h1 = (h1 + bb) & 0xffffffff;
      h2 = (h2 + c) & 0xffffffff; h3 = (h3 + d) & 0xffffffff; h4 = (h4 + e) & 0xffffffff;
    }
    function hex(v) { var s = ''; for (var j = 7; j >= 0; j--) s += ((v >>> (j * 4)) & 0xf).toString(16); return s; }
    return hex(h0) + hex(h1) + hex(h2) + hex(h3) + hex(h4);
  }

  function _sendXHR(url, body, cb, allowRaw) {
    var xhr = _createXHR();
    if (!xhr) {
      if (cb) cb('XMLHttpRequest not supported', null, true);
      return;
    }
    var done = false;
    var timer = setTimeout(function () {
      if (done) return;
      done = true;
      try { xhr.abort(); } catch (e) {}
      if (cb) cb('Request timeout', null, false);
    }, 9000);

    try {
      xhr.open('POST', url, true);
      xhr.setRequestHeader('Content-Type', 'application/x-www-form-urlencoded');
      try { xhr.setRequestHeader('User-Agent', ''); } catch (eUA) {}
      xhr.onreadystatechange = function () {
        if (xhr.readyState !== 4 || done) return;
        done = true;
        clearTimeout(timer);
        if (xhr.status >= 200 && xhr.status < 300) {
          var txt = xhr.responseText || '';
          if (!allowRaw && (txt === '-1' || txt === '-2' || txt === '')) {
            if (cb) cb('Empty or server error (' + txt + ')', null, false);
          } else {
            if (cb) cb(null, txt, false);
          }
        } else {
          if (cb) cb('HTTP ' + (xhr.status || 0), null, xhr.status === 0);
        }
      };
      xhr.onerror = function () {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (cb) cb('Network/CORS error', null, true);
      };
      xhr.send(body);
    } catch (e) {
      if (!done) {
        done = true;
        clearTimeout(timer);
        if (cb) cb('XHR error', null, true);
      }
    }
  }

  function _postWithSecret(endpoint, params, secret, cb, allowRaw) {
    var body = _basePost();
    if (params) {
      for (var k in params) {
        if (params.hasOwnProperty(k) && params[k] !== undefined && params[k] !== null && params[k] !== '') {
          body += '&' + encodeURIComponent(k) + '=' + encodeURIComponent(String(params[k]));
        }
      }
    }
    body += '&secret=' + (secret || SECRET);

    var isLocalDev = (typeof location !== 'undefined' && location.protocol && location.protocol.indexOf('http') === 0 && (location.hostname === 'localhost' || location.hostname === '127.0.0.1'));
    if (isLocalDev) {
      _sendXHR('/gd-api/' + endpoint, body, function (err0, txt0) {
        if (!err0) { if (cb) cb(null, txt0); return; }
        if (cb) cb(err0, null);
      }, allowRaw);
      return;
    }

    var isFilePC = (typeof location !== 'undefined' && location.protocol === 'file:' && !(typeof navigator !== 'undefined' && navigator.mozApps));
    if (isFilePC) {
      _sendXHR('http://127.0.0.1:8080/gd-api/' + endpoint, body, function (errF, txtF, isNetErr) {
        if (!errF) { if (cb) cb(null, txtF); return; }
        if (cb) cb(isNetErr ? 'Offline/file:// mode (run tools/dev_server.py)' : errF, null);
      }, allowRaw);
      return;
    }

    var directUrl = BASE_URL + endpoint;
    _sendXHR(directUrl, body, function (err, txt) {
      if (!err) { if (cb) cb(null, txt); return; }
      if (cb) cb(err, null);
    }, allowRaw);
  }

  function _post(endpoint, params, cb) {
    _postWithSecret(endpoint, params, SECRET, cb, false);
  }

  function loginAccount(userName, password, cb) {
    var gjp2 = _sha1(String(password || '') + 'mI29fmAnxgTs');
    _postWithSecret('accounts/loginGJAccount.php', { userName: userName, gjp2: gjp2 }, ACC_SECRET, function (err, txt) {
      if (err) { if (cb) cb(err, null); return; }
      var s = String(txt || '').trim();
      if (s.indexOf(',') !== -1) {
        var p = s.split(',');
        if (cb) cb(null, { accountId: parseInt(p[0], 10) || 0, playerId: parseInt(p[1], 10) || 0, userName: userName, gjp2: gjp2 });
      } else {
        var msg = (s === '-11' || s === '-1') ? 'Invalid username or password'
          : ((s === '-12') ? 'Account disabled'
          : ((s === '-13') ? 'Already linked to another device'
          : ('Login failed (' + s + ')')));
        if (cb) cb(msg, null);
      }
    }, true);
  }

  function registerAccount(userName, password, email, cb) {
    _postWithSecret('accounts/registerGJAccount.php', { userName: userName, password: password, email: email }, ACC_SECRET, function (err, txt) {
      if (err) { if (cb) cb(err, null); return; }
      var s = String(txt || '').trim();
      if (s === '1') {
        if (cb) cb(null, { ok: true });
      } else {
        var errs = { '-2': 'Username already in use', '-3': 'Email already in use', '-4': 'Invalid username', '-5': 'Invalid password', '-6': 'Invalid email', '-8': 'Password too short (6+)', '-9': 'Username too short (3+)' };
        if (cb) cb(errs[s] || ('Register failed (' + s + ')'), null);
      }
    }, true);
  }

  function _parseKV(str) {
    var parts = String(str).split(':');
    var obj = {};
    for (var i = 0; i + 1 < parts.length; i += 2) {
      obj[parts[i]] = parts[i + 1];
    }
    return obj;
  }

  function _mapDifficulty(kv) {
    if (kv['25'] === '1') return { name: 'Auto', code: 7, demon: false };
    if (kv['17'] === '1') {
      var dd = parseInt(kv['43'] || '0', 10);
      var dName = 'Hard Demon';
      if (dd === 3) dName = 'Easy Demon';
      else if (dd === 4) dName = 'Medium Demon';
      else if (dd === 0) dName = 'Hard Demon';
      else if (dd === 5) dName = 'Insane Demon';
      else if (dd === 6) dName = 'Extreme Demon';
      return { name: dName, code: 6, demon: true, demonType: dd };
    }
    var den = parseInt(kv['8'] || '0', 10);
    var num = parseInt(kv['9'] || '0', 10);
    if (!den || !num) return { name: 'NA', code: 0, demon: false };
    var val = Math.round(num / den);
    if (val <= 1) return { name: 'Easy', code: 1, demon: false };
    if (val === 2) return { name: 'Normal', code: 2, demon: false };
    if (val === 3) return { name: 'Hard', code: 3, demon: false };
    if (val === 4) return { name: 'Harder', code: 4, demon: false };
    return { name: 'Insane', code: 5, demon: false };
  }

  var LENGTH_NAMES = ['Tiny', 'Short', 'Medium', 'Long', 'XL', 'Plat.'];

  var _creatorNameCache = {};

  function _parseCreators(creatorSection) {
    var map = {};
    if (!creatorSection) return map;
    var items = creatorSection.split('|');
    for (var i = 0; i < items.length; i++) {
      var p = items[i].split(':');
      if (p.length >= 2 && p[0] && p[1]) {
        map[p[0]] = p[1];
        _creatorNameCache[String(p[0])] = { name: p[1], accountId: parseInt(p[2] || '0', 10) || 0 };
      }
    }
    return map;
  }

  var OFFICIAL_SONG_NAMES = [
    'Stereo Madness', 'Back On Track', 'Polargeist', 'Dry Out',
    'Base After Base', "Can't Let Go", 'Jumper', 'Time Machine',
    'Cycles', 'xStep', 'Clutterfunk', 'Theory of Everything',
    'Electroman Adventures', 'Clubstep', 'Electrodynamix', 'Hexagon Force',
    'Blast Processing', 'Theory of Everything 2', 'Geometrical Dominator',
    'Deadlocked', 'Fingerdash', 'Dash'
  ];

  function _parseSongsSection(songSection) {
    var map = {};
    if (!songSection) return map;
    var items = songSection.split('~:~');
    for (var i = 0; i < items.length; i++) {
      if (!items[i]) continue;
      var kv = _parseTildeKV(items[i]);
      var sid = parseInt(kv['1'] || '0', 10);
      if (!sid) continue;
      var url = kv['10'] || '';
      try { if (url) url = decodeURIComponent(url); } catch (e) {}
      var info = {
        id: sid,
        name: kv['2'] || ('Song #' + sid),
        artist: kv['4'] || 'Newgrounds',
        sizeMB: parseFloat(kv['5'] || '0') || 0,
        url: url
      };
      map[sid] = info;
      if (_songCache && !_songCache[sid]) _songCache[sid] = info;
    }
    return map;
  }

  function parseLevelsResponse(raw) {
    var sections = String(raw).split('#');
    var levelStrs = sections[0] ? sections[0].split('|') : [];
    var creators = _parseCreators(sections[1] || '');
    var songs = _parseSongsSection(sections[2] || '');
    var pageInfo = (sections[3] || '0:0:10').split(':');
    var out = [];
    for (var i = 0; i < levelStrs.length; i++) {
      if (!levelStrs[i]) continue;
      var kv = _parseKV(levelStrs[i]);
      var diff = _mapDifficulty(kv);
      var lenIdx = parseInt(kv['15'] || '0', 10);
      var audioTrack = parseInt(kv['12'] || '0', 10);
      var customSongId = parseInt(kv['35'] || '0', 10);
      var sObj = (customSongId > 0 && songs[customSongId]) ? songs[customSongId] : null;
      var sName = sObj ? sObj.name : (customSongId > 0 ? ('Song #' + customSongId) : (OFFICIAL_SONG_NAMES[audioTrack] || 'Stereo Madness'));
      out.push({
        id: parseInt(kv['1'] || '0', 10),
        name: kv['2'] || 'Unknown',
        desc: kv['3'] || '',
        version: parseInt(kv['5'] || '1', 10),
        creatorId: kv['6'] || '0',
        author: creators[kv['6']] || 'Player',
        diff: diff,
        downloads: parseInt(kv['10'] || '0', 10),
        likes: parseInt(kv['14'] || '0', 10),
        lengthIdx: lenIdx,
        lengthName: LENGTH_NAMES[lenIdx] || 'Short',
        stars: parseInt(kv['18'] || '0', 10),
        featured: parseInt(kv['19'] || '0', 10) > 0,
        epic: parseInt(kv['42'] || '0', 10),
        coins: parseInt(kv['37'] || '0', 10),
        verifiedCoins: kv['38'] === '1',
        objectCount: parseInt(kv['45'] || '0', 10),
        audioTrack: audioTrack,
        customSongId: customSongId,
        songId: parseInt(kv['35'] || kv['12'] || '0', 10),
        songName: sName,
        songArtist: sObj ? sObj.artist : 'RobTop Games',
        songSizeMB: sObj ? sObj.sizeMB : 0,
        songUrl: sObj ? sObj.url : '',
        twoPlayer: kv['31'] === '1',
        rawData: kv['4'] || ''
      });
    }
    return {
      levels: out,
      total: parseInt(pageInfo[0] || out.length, 10),
      offset: parseInt(pageInfo[1] || '0', 10),
      perPage: parseInt(pageInfo[2] || '10', 10)
    };
  }

  /* ---- Base64 URL-safe + Pure ES5 Inflate (for zlib/gzip GD level data) ---- */
  function _b64ToBytes(b64) {
    var s = String(b64).replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4 !== 0) s += '=';
    var bin = '';
    try {
      bin = atob(s);
    } catch (e) {
      return null;
    }
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }

  /* Minimal RFC 1951 Inflate (stored + fixed + dynamic Huffman) */
  function _inflateRaw(src, startOffset) {
    var pos = startOffset || 0;
    var bitBuf = 0, bitCnt = 0;
    var out = [];

    function need(n) {
      while (bitCnt < n) {
        if (pos >= src.length) return false;
        bitBuf |= src[pos++] << bitCnt;
        bitCnt += 8;
      }
      return true;
    }
    function bits(n) {
      if (!need(n)) return 0;
      var v = bitBuf & ((1 << n) - 1);
      bitBuf >>= n;
      bitCnt -= n;
      return v;
    }
    function buildTree(lengths, num) {
      var counts = [];
      var i, len;
      for (i = 0; i <= 15; i++) counts[i] = 0;
      for (i = 0; i < num; i++) counts[lengths[i]]++;
      counts[0] = 0;
      var offs = [];
      var left = 1;
      for (len = 1; len <= 15; len++) {
        left = (left << 1) - counts[len];
        if (left < 0) return null;
      }
      offs[1] = 0;
      for (len = 1; len < 15; len++) offs[len + 1] = offs[len] + counts[len];
      var syms = [];
      for (i = 0; i < num; i++) {
        if (lengths[i] !== 0) syms[offs[lengths[i]]++] = i;
      }
      return { counts: counts, syms: syms };
    }
    function decodeSym(tree) {
      var code = 0, first = 0, index = 0;
      for (var len = 1; len <= 15; len++) {
        code |= bits(1);
        var count = tree.counts[len];
        if (code - count < first) return tree.syms[index + (code - first)];
        index += count;
        first = (first + count) << 1;
        code <<= 1;
      }
      return -1;
    }

    var fixedLit = null, fixedDist = null;
    function getFixed() {
      if (fixedLit) return;
      var ll = [], dl = [], i;
      for (i = 0; i <= 143; i++) ll[i] = 8;
      for (i = 144; i <= 255; i++) ll[i] = 9;
      for (i = 256; i <= 279; i++) ll[i] = 7;
      for (i = 280; i <= 287; i++) ll[i] = 8;
      for (i = 0; i < 30; i++) dl[i] = 5;
      fixedLit = buildTree(ll, 288);
      fixedDist = buildTree(dl, 30);
    }

    var lenBase = [3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258];
    var lenExt  = [0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
    var distBase= [1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577];
    var distExt = [0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
    var clOrder = [16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];

    var bfinal = 0;
    while (!bfinal) {
      bfinal = bits(1);
      var btype = bits(2);
      if (btype === 0) {
        bitBuf = 0; bitCnt = 0;
        if (pos + 4 > src.length) break;
        var blen = src[pos] | (src[pos + 1] << 8);
        pos += 4;
        for (var k = 0; k < blen && pos < src.length; k++) out.push(src[pos++]);
      } else if (btype === 1 || btype === 2) {
        var litTree, distTree;
        if (btype === 1) {
          getFixed();
          litTree = fixedLit;
          distTree = fixedDist;
        } else {
          var hlit = bits(5) + 257;
          var hdist = bits(5) + 1;
          var hclen = bits(4) + 4;
          var clLens = [];
          var j;
          for (j = 0; j < 19; j++) clLens[j] = 0;
          for (j = 0; j < hclen; j++) clLens[clOrder[j]] = bits(3);
          var clTree = buildTree(clLens, 19);
          if (!clTree) break;
          var allLens = [];
          while (allLens.length < hlit + hdist) {
            var s = decodeSym(clTree);
            if (s < 0) break;
            if (s < 16) {
              allLens.push(s);
            } else {
              var rep = 0, val = 0;
              if (s === 16) { rep = bits(2) + 3; val = allLens[allLens.length - 1] || 0; }
              else if (s === 17) { rep = bits(3) + 3; val = 0; }
              else { rep = bits(7) + 11; val = 0; }
              while (rep-- > 0) allLens.push(val);
            }
          }
          litTree = buildTree(allLens.slice(0, hlit), hlit);
          distTree = buildTree(allLens.slice(hlit, hlit + hdist), hdist);
          if (!litTree || !distTree) break;
        }
        while (true) {
          var sym = decodeSym(litTree);
          if (sym < 0 || sym === 256) break;
          if (sym < 256) {
            out.push(sym);
          } else {
            var li = sym - 257;
            var length = lenBase[li] + (lenExt[li] ? bits(lenExt[li]) : 0);
            var di = decodeSym(distTree);
            if (di < 0) break;
            var dist = distBase[di] + (distExt[di] ? bits(distExt[di]) : 0);
            for (var m = 0; m < length; m++) {
              out.push(out[out.length - dist] || 0);
            }
          }
        }
      } else {
        break;
      }
    }
    var chunks = [];
    for (var idx = 0; idx < out.length; idx += 4096) {
      chunks.push(String.fromCharCode.apply(null, out.slice(idx, idx + 4096)));
    }
    return chunks.join('');
  }

  function decodeLevelData(raw4) {
    if (!raw4) return '';
    if (raw4.indexOf('kS') === 0 || raw4.indexOf(';') !== -1) return raw4;
    var bytes = _b64ToBytes(raw4);
    if (!bytes || bytes.length < 4) return '';
    /* Gzip header: 1f 8b */
    if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
      var flg = bytes[3];
      var p = 10;
      if (flg & 4) { p += 2 + (bytes[p] | (bytes[p + 1] << 8)); }
      if (flg & 8) { while (p < bytes.length && bytes[p] !== 0) p++; p++; }
      if (flg & 16) { while (p < bytes.length && bytes[p] !== 0) p++; p++; }
      if (flg & 2) p += 2;
      return _inflateRaw(bytes, p);
    }
    /* Zlib header: 78 9c / 78 da / 78 01 */
    if (bytes[0] === 0x78) {
      return _inflateRaw(bytes, 2);
    }
    var plain = '';
    for (var i = 0; i < bytes.length; i++) plain += String.fromCharCode(bytes[i]);
    return plain;
  }

  /* Official song list matching GD audioTrack (key 12: 0..21) */
  var OFFICIAL_SONGS = [
    'StereoMadness.mp3', 'BackOnTrack.mp3', 'Polargeist.mp3', 'DryOut.mp3',
    'BaseAfterBase.mp3', 'CantLetGo.mp3', 'Jumper.mp3', 'TimeMachine.mp3',
    'Cycles.mp3', 'xStep.mp3', 'Clutterfunk.mp3', 'TheoryOfEverything.mp3',
    'Electroman.mp3', 'Clubstep.mp3', 'Electrodynamix.mp3', 'HexagonForce.mp3',
    'BlastProcessing.mp3', 'TheoryOfEverything2.mp3', 'GeometricalDominator.mp3',
    'Deadlocked.mp3', 'Fingerdash.mp3', 'Dash.mp3'
  ];

  var _songCache = {};
  function _parseTildeKV(str) {
    var parts = String(str).split('~|~');
    var obj = {};
    for (var i = 0; i + 1 < parts.length; i += 2) {
      obj[parts[i]] = parts[i + 1];
    }
    return obj;
  }

  function _resolveSongPlaybackUrl(rawUrl) {
    if (!rawUrl) return '';
    var u = String(rawUrl);
    if (u.indexOf('http://') !== 0 && u.indexOf('https://') !== 0) return '';
    var isLocalDev = (typeof location !== 'undefined' && location.protocol && location.protocol.indexOf('http') === 0 && (location.hostname === 'localhost' || location.hostname === '127.0.0.1'));
    var isFilePC = (typeof location !== 'undefined' && location.protocol === 'file:' && !(typeof navigator !== 'undefined' && navigator.mozApps));
    if (isLocalDev) {
      return '/gd-song/?url=' + encodeURIComponent(u);
    }
    if (isFilePC) {
      return 'http://127.0.0.1:8080/gd-song/?url=' + encodeURIComponent(u);
    }
    return u;
  }

  /* MusicDownloadManager::getSongInfo -> POST getGJSongInfo.php */
  function getSongInfo(songId, cb) {
    var sid = parseInt(songId, 10) || 0;
    if (sid <= 0) { if (cb) cb('Invalid songID', null); return; }
    if (_songCache[sid]) { if (cb) cb(null, _songCache[sid]); return; }
    _post('getGJSongInfo.php', { songID: sid }, function (err, txt) {
      if (err || !txt || txt === '-1' || txt === '-2') {
        if (cb) cb(err || 'Song unavailable', null);
        return;
      }
      var kv = _parseTildeKV(txt);
      var rawUrl = kv['10'] ? decodeURIComponent(kv['10']) : '';
      var info = {
        id: parseInt(kv['1'] || sid, 10),
        name: kv['2'] || ('Song #' + sid),
        artist: kv['4'] || 'Unknown',
        sizeMB: parseFloat(kv['5'] || '0') || 0,
        rawUrl: rawUrl,
        url: _resolveSongPlaybackUrl(rawUrl)
      };
      _songCache[sid] = info;
      if (cb) cb(null, info);
    });
  }

  /* ---- Real MP3 Song Downloader + IndexedDB Persistent Storage ---- */
  var _songBlobs = {}; /* sid -> { blobUrl, sizeBytes, name, artist } */
  var _songDlState = {}; /* sid -> { state: 'idle'|'loading'|'done'|'error', progress: 0..100, xhr, err } */
  var _songDb = null;

  function _openSongDB(cb) {
    if (_songDb) { if (cb) cb(_songDb); return; }
    var idb = (typeof window !== 'undefined') && (window.indexedDB || window.mozIndexedDB || window.webkitIndexedDB);
    if (!idb) { if (cb) cb(null); return; }
    try {
      var req = idb.open('gd_geodash_songs', 1);
      req.onupgradeneeded = function (e) {
        try {
          var db = e.target.result;
          if (!db.objectStoreNames.contains('songs')) {
            db.createObjectStore('songs', { keyPath: 'id' });
          }
        } catch (eU) {}
      };
      req.onsuccess = function (e) {
        _songDb = e.target.result;
        if (cb) cb(_songDb);
      };
      req.onerror = function () { if (cb) cb(null); };
    } catch (eO) {
      if (cb) cb(null);
    }
  }

  function _idbPutSong(sid, blob, name, artist) {
    _openSongDB(function (db) {
      if (!db || !blob) return;
      try {
        var tx = db.transaction(['songs'], 'readwrite');
        tx.objectStore('songs').put({
          id: sid,
          blob: blob,
          sizeBytes: blob.size || 0,
          name: name || ('Song #' + sid),
          artist: artist || '',
          savedAt: Date.now()
        });
      } catch (eP) {}
    });
  }

  function _idbGetSong(sid, cb) {
    _openSongDB(function (db) {
      if (!db) { if (cb) cb(null); return; }
      try {
        var tx = db.transaction(['songs'], 'readonly');
        var req = tx.objectStore('songs').get(sid);
        req.onsuccess = function () { if (cb) cb(req.result || null); };
        req.onerror = function () { if (cb) cb(null); };
      } catch (eG) {
        if (cb) cb(null);
      }
    });
  }

  function _idbDelSong(sid) {
    _openSongDB(function (db) {
      if (!db) return;
      try {
        var tx = db.transaction(['songs'], 'readwrite');
        tx.objectStore('songs').delete(sid);
      } catch (eD) {}
    });
  }

  function _hydrateSavedSongs() {
    _openSongDB(function (db) {
      if (!db) return;
      try {
        var tx = db.transaction(['songs'], 'readonly');
        var store = tx.objectStore('songs');
        var req = store.openCursor ? store.openCursor() : null;
        if (!req) return;
        req.onsuccess = function (e) {
          var cur = e.target.result;
          if (!cur) return;
          var val = cur.value;
          if (val && val.id && val.blob && !_songBlobs[val.id]) {
            try {
              var bUrl = (typeof URL !== 'undefined' && URL.createObjectURL) ? URL.createObjectURL(val.blob) : '';
              if (bUrl) {
                _songBlobs[val.id] = {
                  id: val.id,
                  blobUrl: bUrl,
                  sizeBytes: val.sizeBytes || val.blob.size || 0,
                  name: val.name || ('Song #' + val.id),
                  artist: val.artist || ''
                };
                _songDlState[val.id] = { state: 'done', progress: 100, blobUrl: bUrl };
              }
            } catch (eB) {}
          }
          cur.continue();
        };
      } catch (eH) {}
    });
  }
  _hydrateSavedSongs();

  function getDownloadedSongUrl(songId) {
    var sid = parseInt(songId, 10) || 0;
    return (_songBlobs[sid] && _songBlobs[sid].blobUrl) ? _songBlobs[sid].blobUrl : '';
  }

  function getSongDownloadState(songId) {
    var sid = parseInt(songId, 10) || 0;
    if (_songBlobs[sid] && _songBlobs[sid].blobUrl) {
      return { state: 'done', progress: 100, blobUrl: _songBlobs[sid].blobUrl };
    }
    return _songDlState[sid] || { state: 'idle', progress: 0 };
  }

  function cancelSongDownload(songId) {
    var sid = parseInt(songId, 10) || 0;
    var st = _songDlState[sid];
    if (st && st.xhr) {
      try { st.xhr.abort(); } catch (e) {}
    }
    _songDlState[sid] = { state: 'idle', progress: 0 };
  }

  function deleteDownloadedSong(songId) {
    var sid = parseInt(songId, 10) || 0;
    if (_songBlobs[sid]) {
      try {
        if (typeof URL !== 'undefined' && URL.revokeObjectURL && _songBlobs[sid].blobUrl) {
          URL.revokeObjectURL(_songBlobs[sid].blobUrl);
        }
      } catch (e) {}
      delete _songBlobs[sid];
    }
    _idbDelSong(sid);
    _songDlState[sid] = { state: 'idle', progress: 0 };
  }

  function downloadSong(songId, onProgress, cb) {
    var sid = parseInt(songId, 10) || 0;
    if (sid <= 0) { if (cb) cb('Invalid songID', null); return; }
    if (_songBlobs[sid] && _songBlobs[sid].blobUrl) {
      if (onProgress) onProgress(100);
      if (cb) cb(null, _songBlobs[sid]);
      return;
    }
    if (_songDlState[sid] && _songDlState[sid].state === 'loading') return;
    _songDlState[sid] = { state: 'loading', progress: 0, xhr: null };
    if (onProgress) onProgress(0);

    /* Kiem tra trong IndexedDB Storage truoc khi tai tu mang */
    _idbGetSong(sid, function (saved) {
      if (saved && saved.blob && saved.blob.size > 1000) {
        var bUrl0 = '';
        try {
          if (typeof URL !== 'undefined' && URL.createObjectURL) bUrl0 = URL.createObjectURL(saved.blob);
        } catch (eU0) {}
        if (bUrl0) {
          var rec0 = {
            id: sid,
            blobUrl: bUrl0,
            sizeBytes: saved.sizeBytes || saved.blob.size,
            name: saved.name || ('Song #' + sid),
            artist: saved.artist || ''
          };
          _songBlobs[sid] = rec0;
          _songDlState[sid] = { state: 'done', progress: 100, blobUrl: bUrl0 };
          if (onProgress) onProgress(100);
          if (cb) cb(null, rec0);
          return;
        }
      }

      getSongInfo(sid, function (err, info) {
        if (err || !info || !info.url) {
          _songDlState[sid] = { state: 'error', progress: 0, err: err || 'No download URL' };
          if (cb) cb(err || 'Song unavailable', null);
          return;
        }
        var xhr = _createXHR();
        if (!xhr) {
          _songDlState[sid] = { state: 'error', progress: 0, err: 'No XHR' };
          if (cb) cb('No XHR', null);
          return;
        }
        _songDlState[sid].xhr = xhr;
        var done = false;
        try {
          xhr.open('GET', info.url, true);
          xhr.responseType = 'blob';
          xhr.onprogress = function (ev) {
            var tot = (ev && ev.lengthComputable && ev.total > 0) ? ev.total : ((info.sizeMB || 4) * 1048576);
            var pct = Math.min(99, Math.max(1, Math.round(((ev && ev.loaded) || 0) * 100 / tot)));
            if (_songDlState[sid]) _songDlState[sid].progress = pct;
            if (onProgress) onProgress(pct);
          };
          xhr.onload = function () {
            if (done) return;
            done = true;
            if (xhr.status >= 200 && xhr.status < 300 && xhr.response && xhr.response.size > 1000) {
              var blobUrl = '';
              try {
                if (typeof URL !== 'undefined' && URL.createObjectURL) {
                  blobUrl = URL.createObjectURL(xhr.response);
                }
              } catch (eU) {}
              /* Luu vinh vien file nhac MP3 vao IndexedDB Storage */
              _idbPutSong(sid, xhr.response, info.name, info.artist);
              var rec = {
                id: sid,
                blobUrl: blobUrl || info.url,
                sizeBytes: xhr.response.size,
                name: info.name,
                artist: info.artist
              };
              _songBlobs[sid] = rec;
              _songDlState[sid] = { state: 'done', progress: 100, blobUrl: rec.blobUrl };
              if (onProgress) onProgress(100);
              if (cb) cb(null, rec);
            } else {
              _songDlState[sid] = { state: 'error', progress: 0, err: 'HTTP ' + xhr.status };
              if (cb) cb('Download failed (' + xhr.status + ')', null);
            }
          };
          xhr.onerror = function () {
            if (done) return;
            done = true;
            _songDlState[sid] = { state: 'error', progress: 0, err: 'Network error' };
            if (cb) cb('Network error', null);
          };
          xhr.onabort = function () {
            done = true;
            _songDlState[sid] = { state: 'idle', progress: 0 };
          };
          xhr.send();
        } catch (eSend) {
          if (!done) {
            done = true;
            _songDlState[sid] = { state: 'error', progress: 0, err: 'XHR error' };
            if (cb) cb('XHR error', null);
          }
        }
      });
    });
  }

  /* Map GD Object IDs -> Geo Engine physics + full deco sprites (verified against libcocos2dcpp.so GameObject::customSetup) */
  var SPIKE_IDS = { 8:1, 9:1, 39:1, 61:1, 103:1, 135:1, 144:1, 145:1, 177:1, 178:1, 179:1, 205:1, 216:1, 217:1, 218:1, 243:1, 244:1, 392:1, 421:1, 422:1, 446:1, 447:1, 458:1, 459:1, 667:1, 720:1, 919:1, 989:1, 991:1, 1711:1, 1712:1, 1713:1, 1714:1, 1715:1, 1716:1, 1719:1, 1720:1, 1721:1, 1722:1, 1726:1, 1727:1, 1728:1, 3034:1, 3035:1, 3036:1, 3037:1 };
  var SAW_IDS = { 88:1, 89:1, 98:1, 183:1, 184:1, 185:1, 186:1, 187:1, 188:1, 397:1, 398:1, 399:1, 678:1, 679:1, 680:1, 740:1, 741:1, 742:1, 1619:1, 1620:1, 1701:1, 1702:1, 1703:1, 1705:1, 1706:1, 1707:1, 1708:1, 1709:1, 1710:1, 1734:1, 1735:1, 1736:1 };
  var BLOCK_IDS = { 1:1, 2:1, 3:1, 4:1, 6:1, 7:1, 40:1, 62:1, 63:1, 64:1, 65:1, 66:1, 68:1, 69:1, 70:1, 71:1, 72:1, 73:1, 74:1, 75:1, 76:1, 77:1, 78:1, 79:1, 80:1, 81:1, 82:1, 83:1, 90:1, 91:1, 92:1, 93:1, 94:1, 95:1, 96:1, 146:1, 160:1, 161:1, 162:1, 163:1, 164:1, 165:1, 166:1, 167:1, 168:1, 169:1, 195:1, 206:1, 207:1, 208:1, 209:1, 210:1, 212:1, 213:1, 220:1, 467:1, 468:1, 469:1, 470:1, 471:1, 475:1, 1154:1, 1155:1, 1156:1, 1157:1 };
  var SMALL_BLOCK_IDS = { 195:1, 206:1, 220:1, 1154:1, 1155:1, 1156:1, 1157:1 };
  var INVIS_IDS = { 144:1, 145:1, 146:1, 147:1, 204:1, 205:1, 206:1, 459:1, 673:1, 674:1 };
  var SLOPE_1X1 = { 289:1, 291:1, 299:1, 301:1, 305:1, 309:1, 326:1, 331:1, 333:1, 337:1, 339:1, 343:1, 345:1, 349:1, 363:1, 366:1, 371:1, 372:1, 483:1, 484:1, 492:1, 493:1, 522:1, 523:1, 651:1, 652:1, 664:1, 665:1, 673:1, 681:1, 682:1, 683:1, 684:1, 703:1, 707:1, 713:1, 715:1, 726:1, 727:1, 728:1, 729:1, 730:1, 732:1, 762:1, 826:1, 827:1, 877:1, 886:1, 887:1, 1014:1, 1033:1, 1037:1, 1041:1, 1043:1, 1187:1, 1338:1, 1341:1, 1342:1, 1344:1, 1345:1, 1717:1, 1723:1, 1743:1, 1745:1, 1747:1, 1749:1, 1906:1, 1907:1 };
  var SLOPE_2X1 = { 294:1, 295:1, 307:1, 311:1, 315:1, 317:1, 321:1, 323:1, 327:1, 351:1, 353:1, 355:1, 364:1, 367:1, 666:1, 674:1, 704:1, 706:1, 708:1, 709:1, 710:1, 711:1, 712:1, 714:1, 716:1, 731:1, 733:1, 763:1, 878:1, 1015:1, 1034:1, 1038:1, 1042:1, 1044:1, 1188:1, 1339:1, 1718:1, 1724:1, 1744:1, 1746:1, 1748:1, 1750:1 };
  var PORTAL_MAP = {
    12: GC.MODE_CUBE, 13: GC.MODE_SHIP, 47: GC.MODE_BALL,
    111: GC.MODE_UFO, 660: GC.MODE_WAVE, 745: GC.MODE_ROBOT, 1331: GC.MODE_SPIDER,
    1933: GC.MODE_SHIP,
    45: 45, 46: 46, 99: 99, 101: 101
  };
  var PAD_IDS = { 35: 0, 140: 1, 1332: 2 };
  var ORB_IDS = { 36: 0, 141: 1, 1333: 2, 84: 3, 1022: 4, 1330: 5, 1704: 0, 1751: 3, 1594: 3, 3004: 6 };
  var SPEED_IDS = { 200: 0, 201: 1, 202: 2, 203: 3, 1334: 4 };
  var ENTER_IDS = { 22:1, 23:1, 24:1, 25:1, 26:1, 27:1, 28:1, 55:1, 56:1, 57:1, 58:1, 59:1 };

  function _hexRGB(r, g, b) {
    function h2(v) {
      var n = Math.max(0, Math.min(255, Math.round(parseFloat(v) || 0)));
      var s = n.toString(16);
      return s.length < 2 ? ('0' + s) : s;
    }
    return '#' + h2(r) + h2(g) + h2(b);
  }

  /* GD per-object HSV modifier (keys 43/44: "h_a_s_a_v_a_sAdd_a_vAdd") */
  function _applyHSV(hex, hsvStr) {
    if (!hsvStr || !hex || hex.length !== 7) return hex;
    var p = String(hsvStr).split('a');
    if (p.length < 3) return hex;
    var dh = parseFloat(p[0]) || 0;
    var ds = parseFloat(p[1]);
    var dv = parseFloat(p[2]);
    var sAdd = (p[3] === '1');
    var vAdd = (p[4] === '1');
    if (isNaN(ds)) ds = sAdd ? 0 : 1;
    if (isNaN(dv)) dv = vAdd ? 0 : 1;
    if (Math.abs(dh) < 0.5 && Math.abs(ds - (sAdd ? 0 : 1)) < 0.01 && Math.abs(dv - (vAdd ? 0 : 1)) < 0.01) {
      return hex;
    }
    var r = parseInt(hex.slice(1, 3), 16) / 255;
    var g = parseInt(hex.slice(3, 5), 16) / 255;
    var b = parseInt(hex.slice(5, 7), 16) / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    var h = 0, s = mx > 0 ? (d / mx) : 0, v = mx;
    if (d > 1e-5) {
      if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
      else if (mx === g) h = ((b - r) / d + 2) * 60;
      else h = ((r - g) / d + 4) * 60;
    }
    h = ((h + dh) % 360 + 360) % 360;
    s = Math.max(0, Math.min(1, sAdd ? (s + ds) : (s * ds)));
    v = Math.max(0, Math.min(1, vAdd ? (v + dv) : (v * dv)));
    var c = v * s;
    var x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    var m = v - c;
    var r1 = 0, g1 = 0, b1 = 0;
    if (h < 60) { r1 = c; g1 = x; }
    else if (h < 120) { r1 = x; g1 = c; }
    else if (h < 180) { g1 = c; b1 = x; }
    else if (h < 240) { g1 = x; b1 = c; }
    else if (h < 300) { r1 = x; b1 = c; }
    else { r1 = c; b1 = x; }
    return _hexRGB((r1 + m) * 255, (g1 + m) * 255, (b1 + m) * 255);
  }

  function _pad2(n) {
    var i = parseInt(n, 10) || 1;
    return i < 10 ? ('0' + i) : String(i);
  }

  function _parseColKV(s) {
    var p = String(s).split('_');
    var d = {};
    for (var i = 0; i + 1 < p.length; i += 2) d[p[i]] = p[i + 1];
    return d;
  }

  function _isBlackDefaultName(nm) {
    if (!nm) return false;
    return (nm.indexOf('pit_') === 0 || nm.indexOf('d_spikes_') === 0 ||
            nm.indexOf('d_ball_') === 0 || nm.indexOf('d_cloud_') === 0 ||
            nm.indexOf('d_spikeWave') === 0 || nm.indexOf('d_thorn') === 0 ||
            nm.indexOf('d_spikewheel') === 0 || nm.indexOf('d_wave_') === 0);
  }

  function _defaultLayerForName(nm) {
    if (!nm) return 3;
    if (nm.indexOf('d_') === 0 || nm.indexOf('chain_') === 0 || nm.indexOf('rod_') === 0) return -1;
    if (nm.indexOf('portal_') === 0 || nm.indexOf('ring_') === 0 || nm.indexOf('gravring') === 0 ||
        nm.indexOf('bump_') === 0 || nm.indexOf('gravbump') === 0 || nm.indexOf('boost_') === 0) return 5;
    return 3;
  }

  var _onlineAtlasLoading = false;
  var _onlineAtlasCbs = [];
  function ensureOnlineAtlas(cb) {
    if (window.GD_ONLINE_ATLAS) {
      if (cb) cb(window.GD_ONLINE_ATLAS);
      return;
    }
    if (cb) _onlineAtlasCbs.push(cb);
    if (_onlineAtlasLoading) return;
    _onlineAtlasLoading = true;
    var flush = function () {
      _onlineAtlasLoading = false;
      var q = _onlineAtlasCbs.slice();
      _onlineAtlasCbs = [];
      for (var i = 0; i < q.length; i++) {
        try { q[i](window.GD_ONLINE_ATLAS || null); } catch (e) {}
      }
    };
    try {
      if (typeof document !== 'undefined') {
        var sc = document.createElement('script');
        sc.src = 'assets/levels/gd-online-atlas.js';
        sc.onload = function () {
          try { if (sc.parentNode) sc.parentNode.removeChild(sc); } catch (e) {}
          flush();
        };
        sc.onerror = function () {
          try { if (sc.parentNode) sc.parentNode.removeChild(sc); } catch (e) {}
          flush();
        };
        (document.head || document.body || document.documentElement).appendChild(sc);
      } else {
        flush();
      }
    } catch (e2) {
      flush();
    }
  }

  function parseGDLevelToGeo(meta, raw4) {
    var decoded = decodeLevelData(raw4);
    var parts = decoded.split(';');
    var objects = [];
    var maxX = 4800;
    var scale = 0.8; /* 1 GD block = 30 units -> 24px */
    var xPad = ((window.GC && GC.PLAYER_X) ? GC.PLAYER_X : 104) + 24; /* Dat mep trai block gx=15 ngay truoc mat player (104+24=128) de len doc muot tu frame 0 */

    /* 1. Parse LevelSettings header (parts[0]) matching LevelSettingsObject::objectFromDict + setupLevelStart */
    var bg0 = '#287dff', gnd0 = '#0066ff';
    var bgId = 1, gndId = 1;
    var songOffset = 0;
    var startMode = 0, startSpeed = 0, spawnGroup = 0;
    var startMini = false, startDual = false, startGravity = 1;
    var initCols = {};
    var copyCols = {};
    if (parts[0]) {
      var hkvs = parts[0].split(',');
      var hmap = {};
      for (var hi = 0; hi + 1 < hkvs.length; hi += 2) hmap[hkvs[hi]] = hkvs[hi + 1];
      if (hmap.kA2) {
        var smRaw = parseInt(hmap.kA2, 10) || 0;
        startMode = (smRaw >= 0 && smRaw <= 6) ? smRaw : ((smRaw === 7) ? GC.MODE_BALL : 0);
      }
      if (hmap.kA3 === '1') startMini = true;
      if (hmap.kA4) startSpeed = parseInt(hmap.kA4, 10) || 0;
      if (hmap.kA8 === '1') startDual = true;
      if (hmap.kA11 === '1') startGravity = -1;
      if (hmap.kA36) spawnGroup = parseInt(hmap.kA36, 10) || 0;
      if (hmap.kA6 && parseInt(hmap.kA6, 10) > 0) bgId = parseInt(hmap.kA6, 10);
      if (hmap.kA7 && parseInt(hmap.kA7, 10) > 0) gndId = parseInt(hmap.kA7, 10);
      if (hmap.kA13) songOffset = parseFloat(hmap.kA13) || 0;
      if (hmap.kS29) {
        var c29 = _parseColKV(hmap.kS29);
        if (c29['1'] !== undefined) bg0 = _hexRGB(c29['1'], c29['2'], c29['3']);
      }
      if (hmap.kS30) {
        var c30 = _parseColKV(hmap.kS30);
        if (c30['1'] !== undefined) gnd0 = _hexRGB(c30['1'], c30['2'], c30['3']);
      }
      if (hmap.kS38) {
        var ents = hmap.kS38.split('|');
        var copyLinks = [];
        var pCols0 = (window.MenuGarage && MenuGarage.getColors) ? MenuGarage.getColors() : ['#7dff00', '#00ffff'];
        initCols[1005] = [pCols0[0] || '#7dff00', 1, 0];
        initCols[1006] = [pCols0[1] || '#00ffff', 1, 0];
        initCols[1010] = ['#000000', 1, 0];
        initCols[1011] = ['#ffffff', 1, 0];
        for (var ei = 0; ei < ents.length; ei++) {
          if (!ents[ei]) continue;
          var cd = _parseColKV(ents[ei]);
          var chId = parseInt(cd['6'], 10);
          if (isNaN(chId)) continue;
          if (chId === 1010 || chId === 1011) continue; /* GD built-in Black(1010) & White(1011) luon co dinh */
          var chOp = (cd['7'] !== undefined && cd['7'] !== '') ? parseFloat(cd['7']) : 1;
          var chBl = cd['5'] === '1' ? 1 : 0;
          if (cd['4'] === '1') {
            initCols[chId] = [pCols0[0] || '#7dff00', chOp, chBl];
          } else if (cd['4'] === '2') {
            initCols[chId] = [pCols0[1] || '#00ffff', chOp, chBl];
          } else if (cd['9'] && parseInt(cd['9'], 10) > 0) {
            var srcId = parseInt(cd['9'], 10);
            var cpHsv = cd['10'] || null;
            copyLinks.push([chId, srcId, chOp, chBl, cpHsv]);
            copyCols[chId] = [srcId, chOp, chBl, cpHsv];
            if (cd['1'] !== undefined && cd['2'] !== undefined && cd['3'] !== undefined) {
              initCols[chId] = [_hexRGB(cd['1'], cd['2'], cd['3']), chOp, chBl];
            }
          } else if (cd['1'] !== undefined && cd['2'] !== undefined && cd['3'] !== undefined) {
            var chHex = _hexRGB(cd['1'], cd['2'], cd['3']);
            initCols[chId] = [chHex, chOp, chBl];
            if (chId === 1000) bg0 = chHex;
            else if (chId === 1001) gnd0 = chHex;
          }
        }
        /* Giai ma Copy-Color channel (cd['9'] + HSV cd['10']) qua 2 luot */
        for (var cPass = 0; cPass < 2; cPass++) {
          for (var cli = 0; cli < copyLinks.length; cli++) {
            var cl = copyLinks[cli];
            var srcC = initCols[cl[1]];
            if (srcC) {
              var resolvedHex = cl[4] ? _applyHSV(srcC[0], cl[4]) : srcC[0];
              initCols[cl[0]] = [resolvedHex, cl[2], cl[3]];
              if (cl[0] === 1000) bg0 = resolvedHex;
              else if (cl[0] === 1001) gnd0 = resolvedHex;
            }
          }
        }
      }
    }

    /* 2. Prefer full GD_ONLINE_ATLAS (3000+ sprites + 1900+ detail sprites); fallback to GD_ID_MAP */
    var oa = window.GD_ONLINE_ATLAS || null;
    var idMap = oa ? oa.idMap : (window.GD_ID_MAP || null);
    var detailMap = oa ? oa.detailMap : null;
    var portalBack = oa ? oa.portalBack : (window.GD_PORTAL_BACK || null);
    var blackSet = oa ? oa.blackSet : null;
    var decoSet = oa ? oa.decoSet : null;
    var frontSet = oa ? oa.frontSet : null;
    var spinSet = oa ? oa.spinSet : null;
    var pulseSet = oa ? oa.pulseSet : null;
    var glowSet = oa ? oa.glowSet : null;
    var symSet = oa ? oa.symSet : null;
    var spNames = (!oa && window.LEVEL_DECO && window.LEVEL_DECO.names) ? window.LEVEL_DECO.names : null;

    var colors = [];
    var enters = [];
    var moves = [];
    var alphas = [];
    var toggles = [];
    var rotates = [];
    var follows = [];
    var shakes = [];
    var spawns = [];
    var lockGids = {};
    var groupPosSum = {};
    var groupSampleGids = {};
    var pulses = [];
    var chPulses = [];
    var chTriggers = [];
    var hiddenGroups = {};
    var shownGroups = {};
    var playerVis = [];
    var camZooms = [];
    var camStatics = [];
    var camOffsets = [];
    var tpTrigs = [];
    var gradients = [];
    var scales = [];
    var shaders = [];
    var tpPortalGids = {};
    var rawTexts = [];
    var rawDeco = [];
    var noFadeCnt = 0;
    var isKaiOS = (typeof navigator !== 'undefined' && /kaios/i.test(navigator.userAgent || ''));
    var maxDeco = isKaiOS ? 16000 : 80000;

    function _decodeText31(b64) {
      if (!b64) return '';
      try {
        var s = String(b64).replace(/-/g, '+').replace(/_/g, '/');
        while (s.length % 4 !== 0) s += '=';
        var bin = atob(s);
        try { return decodeURIComponent(escape(bin)); } catch (eU) { return bin; }
      } catch (e) {
        return '';
      }
    }

    for (var i = 1; i < parts.length; i++) {
      var seg = parts[i];
      if (!seg) continue;
      var kvs = seg.split(',');
      var id = 0, gx = NaN, gy = NaN;
      var f4 = 0, f5 = 0, rot = 0, rotX = NaN, rotY = NaN, sc = 1, scX = NaN, scY = NaN, isHiddenObj = false, isNoTouch = false, isHighDet = 0, noFade = 0, noEnter = 0, chS = null, ch2S = null, hsv1 = null, hsv2 = null, layS = null, zOrd = 0, hasZOrd = false, gStr = '', txt31 = '';
      var k7 = 255, k8 = 255, k9 = 255, k10 = 0, k11 = 0, k17 = 0, k23 = 0, k28 = 0, k29 = 0, k30 = 0, k35 = 1, k45 = 0, k46 = 0, k47 = 0.25, k51 = 0, k52 = 0, k54 = 0, k56 = 0, k58 = 0, k59 = 0, k62 = 0, k63 = 0, k68 = 0, k69 = 0, k71 = 0, k72 = 1, k73 = 1, k75 = 1, k100 = 0, k101 = 0, k110 = 0, k141 = 0, k142 = 0, k143 = NaN, k144 = NaN, k150 = NaN, k151 = NaN, k153 = 0, k154 = 0, k174 = 0, k175 = NaN, k176 = NaN, k179 = NaN, k180 = NaN, k189 = NaN, k191 = NaN, k202 = 1, k203 = 0, k204 = 0, k205 = 0, k206 = 0, k207 = 0, k208 = 0, k209 = 0, k212 = 0, k371 = 1;
      for (var j = 0; j + 1 < kvs.length; j += 2) {
        var key = kvs[j];
        var val = kvs[j + 1];
        if (key === '1') id = parseInt(val, 10);
        else if (key === '2') gx = parseFloat(val);
        else if (key === '3') gy = parseFloat(val);
        else if (key === '4') f4 = (val === '1') ? 1 : 0;
        else if (key === '5') f5 = (val === '1') ? 1 : 0;
        else if (key === '6') rot = parseFloat(val) || 0;
        else if (key === '7') k7 = parseFloat(val);
        else if (key === '8') k8 = parseFloat(val);
        else if (key === '9') k9 = parseFloat(val);
        else if (key === '10') k10 = parseFloat(val) || 0;
        else if (key === '11') k11 = (val === '1') ? 1 : 0;
        else if (key === '17') k17 = (val === '1') ? 1 : 0;
        else if (key === '21') chS = val;
        else if (key === '22') ch2S = val;
        else if (key === '23') k23 = parseInt(val, 10) || 0;
        else if (key === '24') layS = val;
        else if (key === '25') { zOrd = parseInt(val, 10) || 0; hasZOrd = true; }
        else if (key === '28') k28 = parseFloat(val) || 0;
        else if (key === '29') k29 = parseFloat(val) || 0;
        else if (key === '30') k30 = parseInt(val, 10) || 0;
        else if (key === '31') txt31 = val;
        else if (key === '32') sc = parseFloat(val) || 1;
        else if (key === '35') k35 = parseFloat(val);
        else if (key === '43') hsv1 = val;
        else if (key === '44') hsv2 = val;
        else if (key === '45') k45 = parseFloat(val) || 0;
        else if (key === '46') k46 = parseFloat(val) || 0;
        else if (key === '47') k47 = parseFloat(val) || 0;
        else if (key === '51') k51 = parseInt(val, 10) || 0;
        else if (key === '52') k52 = (val === '1') ? 1 : 0;
        else if (key === '54') k54 = parseFloat(val) || 0;
        else if (key === '56') k56 = (val === '1') ? 1 : 0;
        else if (key === '57') gStr = val;
        else if (key === '58') k58 = (val === '1') ? 1 : 0;
        else if (key === '59') k59 = (val === '1') ? 1 : 0;
        else if (key === '62') k62 = (val === '1') ? 1 : 0;
        else if (key === '63') k63 = parseFloat(val) || 0;
        else if (key === '64') noFade = (val === '1') ? 1 : 0;
        else if (key === '67') noEnter = (val === '1') ? 1 : 0;
        else if (key === '68') k68 = parseFloat(val) || 0;
        else if (key === '69') k69 = parseInt(val, 10) || 0;
        else if (key === '71') k71 = parseInt(val, 10) || 0;
        else if (key === '72') k72 = parseFloat(val);
        else if (key === '73') k73 = parseFloat(val);
        else if (key === '75') k75 = parseFloat(val) || 1;
        else if (key === '100') k100 = (val === '1') ? 1 : 0;
        else if (key === '101') k101 = parseInt(val, 10) || 0;
        else if (key === '103') isHighDet = (val === '1') ? 1 : 0;
        else if (key === '110') k110 = (val === '1') ? 1 : 0;
        else if (key === '121') isNoTouch = (val === '1');
        else if (key === '128') scX = parseFloat(val);
        else if (key === '129') scY = parseFloat(val);
        else if (key === '131') rotX = parseFloat(val);
        else if (key === '132') rotY = parseFloat(val);
        else if (key === '135') isHiddenObj = (val === '1');
        else if (key === '141') k141 = (val === '1') ? 1 : 0;
        else if (key === '142') k142 = (val === '1') ? 1 : 0;
        else if (key === '143') k143 = parseFloat(val);
        else if (key === '144') k144 = parseFloat(val);
        else if (key === '150') k150 = parseFloat(val);
        else if (key === '151') k151 = parseFloat(val);
        else if (key === '153') k153 = (val === '1') ? 1 : 0;
        else if (key === '154') k154 = (val === '1') ? 1 : 0;
        else if (key === '174') k174 = (val === '1') ? 1 : 0;
        else if (key === '175') k175 = parseFloat(val);
        else if (key === '176') k176 = parseFloat(val);
        else if (key === '179') k179 = parseFloat(val);
        else if (key === '180') k180 = parseFloat(val);
        else if (key === '189') k189 = parseFloat(val);
        else if (key === '191') k191 = parseFloat(val);
        else if (key === '202') k202 = parseInt(val, 10) || 1;
        else if (key === '203') k203 = parseInt(val, 10) || 0;
        else if (key === '204') k204 = parseInt(val, 10) || 0;
        else if (key === '205') k205 = parseInt(val, 10) || 0;
        else if (key === '206') k206 = parseInt(val, 10) || 0;
        else if (key === '207') k207 = (val === '1') ? 1 : 0;
        else if (key === '208') k208 = (val === '1') ? 1 : 0;
        else if (key === '209') k209 = parseInt(val, 10) || 0;
        else if (key === '212') k212 = (val === '1') ? 1 : 0;
        else if (key === '371') k371 = parseFloat(val) || 1;
      }
      if (!id || isNaN(gx) || isNaN(gy)) continue;
      var trigWX = Math.round(gx * scale + xPad);

      if (id === 914 && txt31) {
        if (!isHiddenObj) {
          var decTxt = _decodeText31(txt31);
          if (decTxt) {
            var tGids = null;
            if (gStr) {
              var tgp = gStr.split('.');
              for (var tgpi = 0; tgpi < tgp.length; tgpi++) {
                var tgn = parseInt(tgp[tgpi], 10);
                if (tgn > 0) { if (!tGids) tGids = []; tGids.push(tgn); }
              }
            }
            rawTexts.push([gx, Math.round((gx * scale + xPad) * 10) / 10, Math.round((GC.GROUND_Y - gy * scale) * 10) / 10, decTxt, ((Math.round(rot) % 360) + 360) % 360, Math.round(sc * 100), chS, layS, tGids]);
          }
        }
        continue;
      }
      if (id === 1006) {
        /* Pulse Trigger: chi ap dung khi k52===0 (Target Type = Channel; khi k52===1 thi k51 la Group ID) */
        if (!k52) {
          var pHex = _hexRGB(k7, k8, k9);
          var spGp = (k62 && gStr) ? parseInt(gStr.split('.')[0], 10) || 0 : 0;
          if (!spGp && (k51 === 0 || k51 === 1000 || k51 === 1001)) {
            var pTgt = (k51 === 1001) ? 1 : 0;
            pulses.push([trigWX, pTgt, pHex, Math.round(k45 * 100) / 100, Math.round(k46 * 100) / 100, Math.round((k47 || 0.25) * 100) / 100]);
          } else if ((k51 > 0 && k51 < 1000) || k51 === 1002) {
            chPulses.push([trigWX, k51, pHex, Math.round(k45 * 100) / 100, Math.round(k46 * 100) / 100, Math.round((k47 || 0.25) * 100) / 100, spGp]);
          }
        }
        continue;
      }

      if (id === 1612 || id === 1613) {
        playerVis.push([trigWX, id === 1612 ? 1 : 0]);
        continue;
      }
      if (id === 31 || id === 32 || id === 33 || id === 1755 || (id >= 1811 && id <= 1819) || id === 1829 || id === 1830 || id === 1859) {
        continue;
      }

      if (ENTER_IDS[id]) {
        enters.push([trigWX, id]);
        continue;
      }
      if (id === 901) {
        if (k51 > 0 && (!k11 || k62)) {
          var mvDur = (k10 < 0) ? 99999 : (Math.round(k10 * 1000) / 1000);
          var lkX = k58 ? 1 : (k141 ? (isNaN(k143) ? 1 : k143) : 0);
          var lkY = k59 ? 1 : (k142 ? (isNaN(k144) ? 1 : k144) : 0);
          var lkFlags = (k58 ? 1 : 0) | (k59 ? 2 : 0);
          if (lkX || lkY) lockGids[k51] = 1;
          var spG = (k62 && gStr) ? (gStr.indexOf('.') !== -1 ? gStr : (parseInt(gStr, 10) || 0)) : 0;
          moves.push([trigWX, k51, Math.round(k28 * scale * 10) / 10, Math.round(-k29 * scale * 10) / 10, mvDur, k30, lkX, lkY, k100 ? k71 : 0, spG, lkFlags]);
        }
        continue;
      }
      if (id === 3613) {
        /* 2.2 UI Trigger: neo nhom k51 theo tam tham chieu k71 vao giua man hinh & khoa theo Camera X/Y */
        if (k51 > 0 && (!k11 || k62)) {
          lockGids[k51] = 1;
          var spGui = (k62 && gStr) ? (gStr.indexOf('.') !== -1 ? gStr : (parseInt(gStr, 10) || 0)) : 0;
          moves.push([trigWX, k51, 0, 0, 99999, 0, 1, 1, k71 || k51, spGui, 4]);
        }
        continue;
      }
      if (id === 2067) {
        /* 2.2 Scale Trigger: k51=targetGid, k71=centerGid, k150=scaleX, k151=scaleY, k153=divByX, k154=divByY, k10=dur
           GD 2.2 clamp gia tri scale toi thieu 0.01 (vd 0.001 -> 0.01) nen cap 0.001 roi DivByY 0.01 mo mat ve dung 1.0! */
        if (k51 > 0 && (!k11 || k62)) {
          var spGsc = (k62 && gStr) ? (gStr.indexOf('.') !== -1 ? gStr : (parseInt(gStr, 10) || 0)) : 0;
          var scDur = (k10 < 0) ? 0 : (Math.round(k10 * 1000) / 1000);
          var sxVal = isNaN(k150) ? 1 : k150;
          var syVal = isNaN(k151) ? 1 : k151;
          if (Math.abs(sxVal) < 0.01) sxVal = (sxVal < 0) ? -0.01 : 0.01;
          if (Math.abs(syVal) < 0.01) syVal = (syVal < 0) ? -0.01 : 0.01;
          if (k153) sxVal = 1 / sxVal;
          if (k154) syVal = 1 / syVal;
          scales.push([trigWX, k51, k71 || k51, sxVal, syVal, scDur, spGsc]);
        }
        continue;
      }
      if (id === 2903) {
        /* 2.2 Gradient Trigger: fullscreen sky or vertex-mode polygon (k203..k206) */
        if (!k11 || k62) {
          var spGgr = (k62 && gStr) ? (gStr.indexOf('.') !== -1 ? gStr : (parseInt(gStr, 10) || 0)) : 0;
          var gCh1 = parseInt(chS || '0', 10) || 0;
          var gCh2 = parseInt(ch2S || '0', 10) || gCh1;
          gradients.push([trigWX, k209 || 0, k202 || 1, k207 ? 1 : 0, k208 ? 1 : 0, gCh1, gCh2, k203, k204, k205, k206, ((Math.round(rot) % 360) + 360) % 360, k174 ? 1 : 0, spGgr]);
        }
        continue;
      }
      if (id === 2904 || id === 2909 || id === 2910 || id === 2911 || id === 2912 || id === 2915 || id === 2919 || id === 2920 || id === 2921 || id === 2923) {
        /* 2.2 Shader Triggers (VHS Chromatic Glitch 2911, Edit Color 2923, Glitch 2909, Chromatic 2910, Grayscale 2919, Sepia 2920, Invert 2921, Blur 2915) */
        if (id !== 2904 && (!k11 || k62)) {
          var spGsh = (k62 && gStr) ? (gStr.indexOf('.') !== -1 ? gStr : (parseInt(gStr, 10) || 0)) : 0;
          var shDur = Math.max(0, Math.round(k10 * 1000) / 1000);
          if (id === 2911) {
            shaders.push([trigWX, 2911, shDur, isNaN(k175) ? 1 : k175, isNaN(k176) ? 0 : k176, isNaN(k180) ? 0 : k180, isNaN(k189) ? 0 : k189, spGsh]);
          } else if (id === 2923) {
            shaders.push([trigWX, 2923, shDur, isNaN(k175) ? 1 : k175, isNaN(k176) ? 1 : k176, isNaN(k191) ? 1 : k191, 0, spGsh]);
          } else if (id === 2910 || id === 2909 || id === 2912) {
            shaders.push([trigWX, id, shDur, isNaN(k175) ? 0 : k175, isNaN(k176) ? 0 : k176, 0, 0, spGsh]);
          } else if (id === 2915) {
            shaders.push([trigWX, 2915, shDur, isNaN(k180) ? 0 : k180, isNaN(k189) ? 0 : k189, 0, 0, spGsh]);
          } else {
            shaders.push([trigWX, id, shDur, isNaN(k175) ? 0 : k175, 0, 0, 0, spGsh]);
          }
        }
        continue;
      }
      if (id === 1007) {
        /* Alpha trigger: track groups hidden before start (gx <= 0) vs revealed later + dynamic alpha timeline */
        if (k51 > 0 && !isNaN(k35) && (!k11 || k62)) {
          if (!k62 && gx <= 0 && k35 <= 0.02) hiddenGroups[k51] = 1;
          else if (k35 > 0.02) shownGroups[k51] = 1;
          var spGa = (k62 && gStr) ? (gStr.indexOf('.') !== -1 ? gStr : (parseInt(gStr, 10) || 0)) : 0;
          alphas.push([trigWX, k51, Math.round(Math.max(0, Math.min(1, k35)) * 100) / 100, Math.round(k10 * 1000) / 1000, spGa]);
        }
        continue;
      }
      if (id === 1049) {
        /* Toggle trigger: show/hide target group visuals AND disable/enable physics collisions */
        if (k51 > 0 && (!k11 || k62)) {
          if (!k62 && gx <= 0 && !k56) hiddenGroups[k51] = 1;
          else if (k56) shownGroups[k51] = 1;
          var spGt = (k62 && gStr) ? (gStr.indexOf('.') !== -1 ? gStr : (parseInt(gStr, 10) || 0)) : 0;
          alphas.push([trigWX, k51, k56 ? 1 : 0, 0, spGt]);
          toggles.push([trigWX, k51, k56 ? 1 : 0, spGt]);
        }
        continue;
      }
      if (id === 1346) {
        /* Rotate trigger: rotate target group smoothly (including orbiting around center group k71) */
        if (k51 > 0 && (!k11 || k62)) {
          var totDeg = k68 + (k69 * 360);
          var spGr = (k62 && gStr) ? (gStr.indexOf('.') !== -1 ? gStr : (parseInt(gStr, 10) || 0)) : 0;
          rotates.push([trigWX, k51, Math.round(totDeg * 10) / 10, Math.round(k10 * 1000) / 1000, k30, spGr, k71]);
        }
        continue;
      }
      if (id === 1347) {
        /* Follow trigger: target group follows k71 with xMod/yMod */
        if (k51 > 0 && k71 > 0 && (!k11 || k62)) {
          var spGf = (k62 && gStr) ? (gStr.indexOf('.') !== -1 ? gStr : (parseInt(gStr, 10) || 0)) : 0;
          follows.push([trigWX, k51, k71, isNaN(k72) ? 1 : k72, isNaN(k73) ? 1 : k73, Math.round(k10 * 1000) / 1000, spGf]);
        }
        continue;
      }
      if (id === 1520) {
        /* Shake trigger: screen shake */
        if (!k11 || k62) {
          var spGs = (k62 && gStr) ? (gStr.indexOf('.') !== -1 ? gStr : (parseInt(gStr, 10) || 0)) : 0;
          shakes.push([trigWX, Math.round(k75 * 100) / 100, Math.round((k10 || 0.4) * 1000) / 1000, spGs]);
        }
        continue;
      }
      if (id === 1268) {
        /* Spawn trigger: fire spawn-triggered actions in group k51 after delay k63 */
        if (k51 > 0 && (!k11 || k62)) {
          var spGsp = (k62 && gStr) ? (gStr.indexOf('.') !== -1 ? gStr : (parseInt(gStr, 10) || 0)) : 0;
          spawns.push([trigWX, k51, Math.round(k63 * 1000) / 1000, spGsp]);
        }
        continue;
      }
      if (id === 1913) {
        /* 2.2 Camera Zoom Trigger (k371 = target zoom, k10 = duration) */
        if (!k11 || k62) {
          var spGcz = (k62 && gStr) ? (gStr.indexOf('.') !== -1 ? gStr : (parseInt(gStr, 10) || 0)) : 0;
          camZooms.push([trigWX, Math.max(0.25, Math.min(2.4, k371 || 1)), Math.round(k10 * 1000) / 1000, spGcz]);
        }
        continue;
      }
      if (id === 1914) {
        /* 2.2 Static Camera Trigger (k71 = target group, k110 = exitStatic, k101 = mode 0:both/1:X/2:Y, k212 = follow) */
        if (!k11 || k62) {
          var spGcs = (k62 && gStr) ? (gStr.indexOf('.') !== -1 ? gStr : (parseInt(gStr, 10) || 0)) : 0;
          camStatics.push([trigWX, k71, k110, k101, k212, Math.round(k10 * 1000) / 1000, spGcs]);
        }
        continue;
      }
      if (id === 1916) {
        /* 2.2 Camera Offset Trigger (k28/k29 = offset in GD units, k101 = axis mode, k10 = dur) */
        if (!k11 || k62) {
          var spGco = (k62 && gStr) ? (gStr.indexOf('.') !== -1 ? gStr : (parseInt(gStr, 10) || 0)) : 0;
          camOffsets.push([trigWX, Math.round(k28 * scale * 10) / 10, Math.round(-k29 * scale * 10) / 10, k101, Math.round(k10 * 1000) / 1000, spGco]);
        }
        continue;
      }
      if (id === 3022) {
        /* 2.2 Teleport Trigger (k51 = target group ID) */
        if (k51 > 0 && (!k11 || k62)) {
          var spGtp = (k62 && gStr) ? (gStr.indexOf('.') !== -1 ? gStr : (parseInt(gStr, 10) || 0)) : 0;
          tpTrigs.push([trigWX, k51, spGtp]);
        }
        continue;
      }
      /* Bo qua toan bo Trigger / Particle Emitter / Keyframe / Counter chi hien trong Editor (KHONG bo qua vat trang tri that 3621..3639, 2926, 3027!) */
      if (id === 1585 || id === 1595 || id === 1611 || id === 1615 || id === 1616 ||
          id === 1912 || id === 1915 || id === 1917 || id === 1931 || id === 1932 || id === 1934 || id === 1935 ||
          id === 2015 || id === 2062 || id === 2065 || id === 2068 ||
          (id >= 2899 && id <= 2901) || (id >= 2905 && id <= 2925) || id === 2999 ||
          (id >= 3006 && id <= 3033 && id !== 3027) || (id >= 3600 && id <= 3620) || (id >= 3640 && id <= 3662)) {
        continue;
      }
      /* Color Triggers: BG(29), GND(30), Line(104), Obj(105), 3DL(744), Legacy Col1-4(221,717,718,743), Universal(899) */
      var targetCh = null;
      if (id === 29) targetCh = 1000;
      else if (id === 30) targetCh = 1001;
      else if (id === 104) targetCh = 1002;
      else if (id === 915) targetCh = k23 || 1002;
      else if (id === 105) targetCh = 1004;
      else if (id === 744) targetCh = 1003;
      else if (id === 221) targetCh = 1;
      else if (id === 717) targetCh = 2;
      else if (id === 718) targetCh = 3;
      else if (id === 743) targetCh = 4;
      else if (id === 899) targetCh = k23 || 1;
      if (targetCh !== null) {
        var tHex = _hexRGB(k7, k8, k9);
        var tDur = Math.round(k10 * 100) / 100;
        var tOp = isNaN(k35) ? 1 : k35;
        if (targetCh === 1000 || targetCh === 1001) {
          colors.push([trigWX, targetCh === 1000 ? 0 : 1, tHex, tDur]);
        } else {
          chTriggers.push([gx, targetCh, [tHex, tOp, k17, tDur]]);
        }
        continue;
      }

      var cx = gx * scale + xPad;
      var cy = GC.GROUND_Y - gy * scale;
      var wx = Math.round(cx - 12);
      var wy = Math.round(cy - 12);
      if (wx + 240 > maxX) maxX = wx + 240;

      var gids = null;
      if (gStr) {
        var gp = gStr.split('.');
        for (var gpi = 0; gpi < gp.length; gpi++) {
          var gn = parseInt(gp[gpi], 10);
          if (gn > 0) {
            if (!gids) gids = [];
            gids.push(gn);
            if (!groupPosSum[gn]) groupPosSum[gn] = [0, 0, 0];
            groupPosSum[gn][0] += cx;
            groupPosSum[gn][1] += cy;
            groupPosSum[gn][2]++;
          }
        }
        if (gids && gids.length > 1) {
          for (var gsi = 0; gsi < gids.length; gsi++) {
            var sgn = gids[gsi];
            if (groupPosSum[sgn] && groupPosSum[sgn][2] === 1) {
              groupSampleGids[sgn] = gids;
            }
          }
        }
      }

      /* GD 2.2 separate scaleX (k128) & scaleY (k129) ap dung cho CA vat ly (tranh thung san/lech hitbox gai) lan do hoa */
      var effX = isNaN(scX) ? sc : (sc * Math.abs(scX));
      var effY = isNaN(scY) ? sc : (sc * Math.abs(scY));
      var effMax = Math.max(effX, effY);
      var rObj90 = ((Math.round(rot) % 360) + 360) % 360;
      var swapWH = (rObj90 === 90 || rObj90 === 270);

      var physObj = null;
      if (!isNoTouch) {
        if (SPIKE_IDS[id]) {
          var baseSH = (id === 39 || id === 103 || id === 135 || id === 392 || id === 919 || id === 1716 || id === 1722) ? 12 : 24;
          var spW0 = Math.max(8, Math.round(24 * effX));
          var spH0 = Math.max(6, Math.round(baseSH * effY));
          if (swapWH) { var tSp = spW0; spW0 = spH0; spH0 = tSp; }
          physObj = [GC.OBJ_SPIKE, Math.round(cx - spW0 / 2), Math.round(cy - spH0 / 2), spW0, spH0, 0];
        } else if (SAW_IDS[id]) {
          var sawW0 = Math.max(16, Math.round(38 * effX));
          var sawH0 = Math.max(16, Math.round(38 * effY));
          physObj = [GC.OBJ_SAW, Math.round(cx - sawW0 / 2), Math.round(cy - sawH0 / 2), sawW0, sawH0, 0];
        } else if (PORTAL_MAP[id] !== undefined) {
          var pwP = Math.round(24 * effX), phP = Math.round(48 * effY);
          if (swapWH) { var tPm = pwP; pwP = phP; phP = tPm; }
          physObj = [GC.OBJ_PORTAL, Math.round(cx - pwP / 2), Math.round(cy - phP / 2), pwP, phP, PORTAL_MAP[id]];
        } else if (id === 10 || id === 11 || id === 99 || id === 101 || id === 286 || id === 287) {
          var gwP = Math.round(24 * effX), ghP = Math.round(48 * effY);
          if (swapWH) { var tG = gwP; gwP = ghP; ghP = tG; }
          physObj = [GC.OBJ_PORTAL, Math.round(cx - gwP / 2), Math.round(cy - ghP / 2), gwP, ghP, id];
        } else if (id === 747) {
          /* Blue Teleport Portal (key 54 = Y offset in GD units; portal tai gx<0 neo dung vach gx=0 = xPad; ho tro xoay 90/270) */
          var twP = Math.round(24 * effX), thP = Math.round(48 * effY);
          if (swapWH) { var tTp = twP; twP = thP; thP = tTp; }
          var tpX747 = (gx < 0 && gx >= -35) ? Math.max(xPad + 10, Math.round(cx - twP / 2)) : Math.round(cx - twP / 2);
          physObj = [GC.OBJ_PORTAL, tpX747, Math.round(cy - thP / 2), twP, thP, 20000 + Math.round(k54 * scale)];
        } else if (id === 2902 && k51 > 0) {
          /* 2.2 Group-Targeted Teleport Portal (key 51 = target group ID) */
          var twP2 = Math.round(24 * effX), thP2 = Math.round(48 * effY);
          if (swapWH) { var tTp2 = twP2; twP2 = thP2; thP2 = tTp2; }
          tpPortalGids[k51] = 1;
          physObj = [GC.OBJ_PORTAL, Math.round(cx - twP2 / 2), Math.round(cy - thP2 / 2), twP2, thP2, 40000 + k51];
        } else if (PAD_IDS[id] !== undefined) {
          var padW = Math.round(28 * effX), padH = Math.round(14 * effY);
          if (swapWH) {
            physObj = [GC.OBJ_JUMP_PAD, Math.round(cx - padH / 2), Math.round(cy - padW / 2), padH, padW, PAD_IDS[id]];
          } else if (rObj90 === 180) {
            physObj = [GC.OBJ_JUMP_PAD, Math.round(cx - padW / 2), Math.round(cy - padH * 0.5), padW, padH, PAD_IDS[id]];
          } else {
            var padY = Math.min(Math.round(cy + 2 * effY), GC.GROUND_Y - Math.max(8, Math.round(padH * 0.6)));
            physObj = [GC.OBJ_JUMP_PAD, Math.round(cx - padW / 2), padY, padW, padH, PAD_IDS[id]];
          }
        } else if (id === 67 || id === 3005) {
          var gpW = Math.round(24 * effX), gpH = Math.round(10 * effY);
          var gpEx = (id === 3005) ? 1 : 0; /* 1 = Spider Pad (dich chuyen tuc thi), 0 = Blue Gravity Pad */
          if (swapWH) {
            physObj = [GC.OBJ_GRAVITY_PAD, Math.round(cx - gpH / 2), Math.round(cy - gpW / 2), gpH, gpW, gpEx];
          } else if (rObj90 === 180) {
            physObj = [GC.OBJ_GRAVITY_PAD, Math.round(cx - gpW / 2), Math.round(cy - gpH * 0.5), gpW, gpH, gpEx];
          } else {
            var gpY = Math.min(Math.round(cy + 2 * effY), GC.GROUND_Y - Math.max(6, Math.round(gpH * 0.6)));
            physObj = [GC.OBJ_GRAVITY_PAD, Math.round(cx - gpW / 2), gpY, gpW, gpH, gpEx];
          }
        } else if (ORB_IDS[id] !== undefined) {
          var orbSz = Math.round(22 * effMax);
          physObj = [GC.OBJ_JUMP_ORB, Math.round(cx - orbSz / 2), Math.round(cy - orbSz / 2), orbSz, orbSz, ORB_IDS[id]];
        } else if (SPEED_IDS[id] !== undefined) {
          var spW = Math.round(20 * effX), spH = Math.round(40 * effY);
          physObj = [GC.OBJ_SPEED_CHANGE, Math.round(cx - spW / 2), Math.round(cy - spH / 2), spW, spH, SPEED_IDS[id]];
        } else if (id === 1329) {
          physObj = [GC.OBJ_COIN, wx, wy, 22, 22, 0];
        } else if (SLOPE_1X1[id] || SLOPE_2X1[id]) {
          if (rObj90 % 90 === 0) {
            var sw0 = (SLOPE_2X1[id] ? 48 : 24) * effX;
            var sh0 = 24 * effY;
            var sw = swapWH ? sh0 : sw0;
            var shs = swapWH ? sw0 : sh0;
            var lx = f4 ? -1 : 1, ly = f5 ? -1 : 1;
            var rx = lx, ry = ly;
            if (rObj90 === 90) { rx = -ly; ry = lx; }
            else if (rObj90 === 180) { rx = -lx; ry = -ly; }
            else if (rObj90 === 270) { rx = ly; ry = -lx; }
            var orient = (rx > 0 ? 0 : 1) + (ry > 0 ? 0 : 2);
            physObj = [GC.OBJ_SLOPE || 9, Math.round(cx - sw * 0.5), Math.round(cy - shs * 0.5), Math.round(sw), Math.round(shs), orient];
          }
        } else if (id === 1903 || id === 1911 || id === 40 || id === 147 || id === 196 || id === 204 || id === 215 || id === 219) {
          var isSmallPlank = (id === 1911 || id === 196 || id === 204 || id === 219);
          var plW = Math.round((isSmallPlank ? 12 : 24) * effX);
          var plH = Math.round((isSmallPlank ? 6 : 12) * effY);
          if (swapWH) { var tPl = plW; plW = plH; plH = tPl; }
          physObj = [GC.OBJ_BLOCK, Math.round(cx - plW / 2), Math.round(cy - plH / 2), plW, plH, 0];
        } else if (BLOCK_IDS[id] || (id >= 263 && id <= 278 && id !== 266 && id !== 273 && id !== 277 && id !== 278) || id === 502) {
          var baseB = SMALL_BLOCK_IDS[id] ? 12 : 24;
          var bw = Math.max(6, Math.round(baseB * effX)), bh = Math.max(6, Math.round(baseB * effY));
          if (swapWH) { var tB = bw; bw = bh; bh = tB; }
          physObj = [GC.OBJ_BLOCK, Math.round(cx - bw / 2), Math.round(cy - bh / 2), bw, bh, 0];
        }
      }
      if (physObj) {
        /* Khong tao vat can tinh nam phia sau vach xuat phat (giu rieng Blue Teleport Portal 747 o gx>=-35 va block/slope di dong) */
        if (gx >= -8 || (id === 747 && gx >= -35) || (gids && (physObj[0] === GC.OBJ_BLOCK || physObj[0] === GC.OBJ_SLOPE))) {
          if (gids) physObj.push(gids);
          objects.push(physObj);
        }
      }

      if (!isHiddenObj && !INVIS_IDS[id] && idMap && (rawDeco.length < maxDeco || physObj)) {
        if (isKaiOS && !physObj && rawDeco.length > 9000 && sc < 0.22) continue;
        var spIdx = idMap[String(id)];
        if (spIdx === undefined && physObj) {
          if (physObj[0] === GC.OBJ_BLOCK) spIdx = idMap['1'];
          else if (physObj[0] === GC.OBJ_SPIKE) spIdx = idMap['8'];
          else if (physObj[0] === GC.OBJ_SAW) spIdx = idMap['88'];
          else if (physObj[0] === GC.OBJ_JUMP_PAD) spIdx = idMap['35'];
          else if (physObj[0] === GC.OBJ_GRAVITY_PAD) spIdx = idMap['67'];
          else if (physObj[0] === GC.OBJ_JUMP_ORB) spIdx = idMap['36'];
        }
        if (spIdx !== undefined) {
          /* Pack GD 2.2 separate scaleX (key 128) & scaleY (key 129): negative = packed (scX<<12)|scY */
          var flObj = f4 | (f5 << 1);
          if (!isNaN(scX) && scX < 0) flObj ^= 1;
          if (!isNaN(scY) && scY < 0) flObj ^= 2;
          if (noFade) { flObj |= 8192; noFadeCnt++; }
          if (noEnter) flObj |= 16384;
          if (isHighDet) flObj |= 32768;
          if (physObj) flObj |= 65536;
          var scXi = Math.max(1, Math.min(4095, Math.round(effX * 100)));
          var scYi = Math.max(1, Math.min(4095, Math.round(effY * 100)));
          var scPacked = (scXi === scYi) ? scXi : -((scXi << 12) | scYi);
          var hasWarp = (!isNaN(rotX) || !isNaN(rotY));
          var warpPair = hasWarp ? [Math.round((isNaN(rotX) ? rot : rotX) * 10) / 10, Math.round((isNaN(rotY) ? rot : rotY) * 10) / 10] : null;
          /* GD 2.2 ParticleSheet objects (3801..4013) co m_defaultZOrder = 9 trong GameObject::customSetup (libcocos2dcpp.so) */
          var effZOrd = (!hasZOrd && id >= 3801 && id <= 4013) ? 9 : zOrd;
          /* 3DL default color channel for 3D outline lines (506..514) & 3D perspective filled blocks (515..640, 902, 943..1560) */
          var isPerspFill = ((id >= 515 && id <= 640) || id === 902 || (id >= 943 && id <= 951) || (id >= 980 && id <= 988) || (id >= 1024 && id <= 1032) || (id >= 1063 && id <= 1071) || (id >= 1552 && id <= 1560));
          var effChS = (chS === null && id >= 506 && id <= 514) ? '1003' : chS;
          var effCh2S = (ch2S === null && isPerspFill) ? '1003' : ch2S;
          /* Wide 60px 3D filled blocks (piece 0/1: persp_outline_01/02) tile 30px fill 2x horizontally while keeping 1x outline */
          var perspWide = 0;
          if (isPerspFill && id !== 902) {
            var pRem = (id <= 640) ? ((id - 515) % 9) : (id <= 951 ? (id - 943) : (id <= 988 ? (id - 980) : (id <= 1032 ? (id - 1024) : (id <= 1071 ? (id - 1063) : (id - 1552)))));
            if (pRem === 0 || pRem === 1) perspWide = 1;
          }
          rawDeco.push([gx, cx, cy, spIdx, ((Math.round(rot) % 360) + 360) % 360, flObj, scPacked, effChS, effCh2S, layS, gids, effZOrd, hsv1, hsv2, warpPair, perspWide]);
        }
      }
    }

    /* 3. Build LEVEL_DECO-compatible deco structure (per-level sprites, 2-color base+detail, alpha hide, triggers) */
    var deco = null;
    if (rawDeco.length > 0 && (oa || spNames)) {
      chTriggers.sort(function (a, b) { return a[0] - b[0]; });
      rawDeco.sort(function (a, b) { return a[0] - b[0]; });
      var curCols = {};
      for (var ck in initCols) { if (initCols.hasOwnProperty(ck)) curCols[ck] = initCols[ck]; }
      var trigI = 0;
      var palette = [], palMap = {};
      var layerMap = {};

      /* When using GD_ONLINE_ATLAS, pack only sprites used by this level into localSprites */
      var localSprites = oa ? [] : null;
      var localSpMap = oa ? {} : null;
      var spinSp = oa ? {} : null;
      var pulseSp = oa ? {} : null;
      var symSp = oa ? {} : null;
      var glowSp = oa ? {} : null;
      function mapSp(globalIdx) {
        if (!oa) return globalIdx;
        var k = String(globalIdx);
        if (localSpMap[k] !== undefined) return localSpMap[k];
        var li2 = localSprites.length;
        localSprites.push(oa.sprites[globalIdx]);
        localSpMap[k] = li2;
        if (spinSet && spinSet[k]) spinSp[li2] = 1;
        if (pulseSet && pulseSet[k]) pulseSp[li2] = 1;
        if (symSet && symSet[k]) symSp[li2] = symSet[k];
        if (glowSet && glowSet[k]) glowSp[li2] = 1;
        return li2;
      }
      /* Precompute liveChSet BEFORE encoding deco so channels that start at opacity 0 (e.g. ReTraY ch 23)
         and fade in later via Color/Pulse triggers are NEVER dropped at parse time! */
      var liveChSet = {};
      for (var cti0 = 0; cti0 < chTriggers.length; cti0++) liveChSet[chTriggers[cti0][1]] = 1;
      for (var cpi0 = 0; cpi0 < chPulses.length; cpi0++) liveChSet[chPulses[cpi0][1]] = 1;
      for (var cpL = 0; cpL < 2; cpL++) {
        for (var ccK in copyCols) {
          if (!copyCols.hasOwnProperty(ccK)) continue;
          var srcCC = copyCols[ccK][0];
          if (liveChSet[srcCC] || srcCC === 1000 || srcCC === 1001) liveChSet[parseInt(ccK, 10)] = 1;
        }
      }

      function encodeColorFl(baseFl, chStr, isBlackDef, isGlowSp, hsvStr) {
        var flOut = baseFl;
        var chI = chStr !== null ? parseInt(chStr, 10) : 0;
        if (!isGlowSp && !hsvStr && ((chStr === null && isBlackDef) || chI === 1010)) {
          return flOut | 4;
        }
        var cInfo = (chI > 0 && curCols[chI]) ? curCols[chI] : (chStr === null && curCols[1004] ? curCols[1004] : null);
        var cHex = cInfo ? cInfo[0] : '#ffffff';
        var cOp = cInfo ? cInfo[1] : 1;
        var cBl = cInfo ? cInfo[2] : 0;
        if (hsvStr) {
          cHex = _applyHSV(cHex, hsvStr);
        }
        if (isGlowSp) {
          cOp = Math.min(cOp, 0.62);
          cBl = 1;
        }
        var effLiveCh = chI > 0 ? chI : (chStr === null ? 1004 : 0);
        if (cOp <= 0.02) {
          if (effLiveCh > 0 && liveChSet[effLiveCh]) {
            cOp = 0;
          } else {
            return -1;
          }
        }
        if (cHex === '#000000' && cOp >= 0.99 && cBl === 0) {
          flOut |= 4;
        } else if (cHex !== '#ffffff' || cOp < 0.99 || cBl === 1) {
          var pStr = (cOp >= 0.99 && cBl === 0) ? cHex : (cHex + '|' + cOp.toFixed(2) + '|' + cBl);
          if (!palMap[pStr]) {
            palette.push(pStr);
            palMap[pStr] = palette.length;
          }
          flOut |= (palMap[pStr] << 3);
        }
        return flOut;
      }

      for (var di = 0; di < rawDeco.length; di++) {
        var o = rawDeco[di];
        var ogx = o[0], ocx = o[1], ocy = o[2], oSp = o[3], oRot = o[4], oFl = o[5], oSc = o[6], oChS = o[7], oCh2S = o[8], oLayS = o[9], oGids = o[10], oZOrd = o[11] || 0, oHsv1 = o[12] || null, oHsv2 = o[13] || null, oWarp = o[14] || null, oPerspWide = o[15] || 0;
        while (trigI < chTriggers.length && chTriggers[trigI][0] <= ogx) {
          curCols[chTriggers[trigI][1]] = chTriggers[trigI][2];
          trigI++;
        }
        /* Skip objects belonging to a group permanently hidden at level start (never revealed later) */
        if (oGids) {
          var isHid = false;
          for (var hi2 = 0; hi2 < oGids.length; hi2++) {
            if (hiddenGroups[oGids[hi2]] && !shownGroups[oGids[hi2]]) { isHid = true; break; }
          }
          if (isHid) continue;
        }

        var spKey = String(oSp);
        var isGlowSp = !!(glowSet && glowSet[spKey]);
        var isBlkDef = oa ? !!blackSet[spKey] : _isBlackDefaultName(spNames[oSp] || '');
        var mainFl = encodeColorFl(oFl, oChS, isBlkDef, isGlowSp, oHsv1);

        var baseLay;
        if (oLayS !== null && !isNaN(parseInt(oLayS, 10))) {
          baseLay = parseInt(oLayS, 10);
        } else if (oa) {
          baseLay = decoSet[spKey] ? -1 : (frontSet[spKey] ? 5 : 3);
        } else {
          baseLay = _defaultLayerForName(spNames[oSp] || '');
        }
        /* Giu chinh xac thu tu truoc-sau theo Z-Order (key 25) trong cung Z-Layer (khong gom nhom lam lon lop) */
        var zKey = baseLay * 1000 + Math.max(-400, Math.min(400, oZOrd));
        var ox = Math.round(ocx * 10) / 10;
        var oy = Math.round(ocy * 10) / 10;

        var mainChNum = oChS !== null ? (parseInt(oChS, 10) || 0) : (!isBlkDef ? 1004 : 0);
        if (portalBack && portalBack[spKey] !== undefined && mainFl !== -1) {
          var bkSp = mapSp(portalBack[spKey]);
          var bkKey = -1000;
          if (!layerMap[bkKey]) layerMap[bkKey] = [];
          layerMap[bkKey].push([ox, oy, bkSp, oRot, mainFl, oSc, oGids, mainChNum, oHsv1]);
        }
        if (mainFl !== -1) {
          if (!layerMap[zKey]) layerMap[zKey] = [];
          var mainSc = oSc;
          if (oPerspWide) {
            var pwX = oSc < 0 ? ((-oSc) >> 12) : oSc;
            var pwY = oSc < 0 ? ((-oSc) & 4095) : oSc;
            pwX = Math.min(4095, pwX * 2);
            mainSc = (pwX === pwY) ? pwX : -((pwX << 12) | pwY);
          }
          layerMap[zKey].push([ox, oy, mapSp(oSp), oRot, mainFl, mainSc, oGids, mainChNum, oHsv1, oWarp]);
        }
        /* Secondary / detail sprite (key 22 color channel -> Nine Circles, Bloodbath, 2.0+ blocks) */
        if (detailMap && detailMap[spKey] !== undefined) {
          var detChStr = oCh2S !== null ? oCh2S : oChS;
          var detChNum = detChStr !== null ? (parseInt(detChStr, 10) || 0) : 1004;
          var detHsv = oHsv2 || oHsv1;
          var detFl = encodeColorFl(oFl, detChStr, false, false, detHsv);
          if (detFl !== -1) {
            if (!layerMap[zKey]) layerMap[zKey] = [];
            layerMap[zKey].push([ox, oy, mapSp(detailMap[spKey]), oRot, detFl | 131072, oSc, oGids, detChNum, detHsv, oWarp]);
          }
        }
      }

      /* Resolve text object colors at their X position */
      var texts = [];
      if (rawTexts.length) {
        rawTexts.sort(function (a, b) { return a[0] - b[0]; });
        var tCols = {};
        for (var tck in initCols) { if (initCols.hasOwnProperty(tck)) tCols[tck] = initCols[tck]; }
        var tTrigI = 0;
        for (var rti = 0; rti < rawTexts.length; rti++) {
          var rt = rawTexts[rti];
          if (rt[8]) {
            var tHid = false;
            for (var thi = 0; thi < rt[8].length; thi++) {
              if (hiddenGroups[rt[8][thi]] && !shownGroups[rt[8][thi]]) { tHid = true; break; }
            }
            if (tHid) continue;
          }
          while (tTrigI < chTriggers.length && chTriggers[tTrigI][0] <= rt[0]) {
            tCols[chTriggers[tTrigI][1]] = chTriggers[tTrigI][2];
            tTrigI++;
          }
          var tChI = rt[6] !== null ? parseInt(rt[6], 10) : 0;
          var tCi = (tChI > 0 && tCols[tChI]) ? tCols[tChI] : null;
          var tHex = tCi ? tCi[0] : '#ffffff';
          var tOp = tCi ? tCi[1] : 1;
          var tLay = (rt[7] !== null && rt[7] !== undefined && !isNaN(parseInt(rt[7], 10))) ? parseInt(rt[7], 10) : 3;
          if (tOp > 0.02) {
            texts.push([rt[1], rt[2], rt[3], rt[4], rt[5], tHex, tOp, tLay, rt[8] || null]);
          }
        }
      }

      /* Resolve Move targetMode (k100 -> k71) using group average centers */
      for (var mti = 0; mti < moves.length; mti++) {
        var mt = moves[mti];
        if (mt[8] > 0) {
          var sPos = groupPosSum[mt[1]];
          var tPos = groupPosSum[mt[8]];
          if (sPos && tPos && sPos[2] > 0 && tPos[2] > 0) {
            mt[2] = Math.round(((tPos[0] / tPos[2]) - (sPos[0] / sPos[2])) * 10) / 10;
            mt[3] = Math.round(((tPos[1] / tPos[2]) - (sPos[1] / sPos[2])) * 10) / 10;
          }
        }
      }

      var dynGids = {}, movedGids = {};
      for (var mgi = 0; mgi < moves.length; mgi++) { dynGids[moves[mgi][1]] = 1; movedGids[moves[mgi][1]] = 1; }
      for (var agi = 0; agi < alphas.length; agi++) dynGids[alphas[agi][1]] = 1;
      for (var tggi = 0; tggi < toggles.length; tggi++) dynGids[toggles[tggi][1]] = 1;
      for (var rgi = 0; rgi < rotates.length; rgi++) dynGids[rotates[rgi][1]] = 1;
      for (var scgi = 0; scgi < scales.length; scgi++) dynGids[scales[scgi][1]] = 1;
      for (var fgi = 0; fgi < follows.length; fgi++) { dynGids[follows[fgi][1]] = 1; dynGids[follows[fgi][2]] = 1; movedGids[follows[fgi][1]] = 1; }
      var layKeys = Object.keys(layerMap).map(function (k) { return parseInt(k, 10); }).sort(function (a, b) { return a - b; });
      var segs = [], gMap = [], lockCh = {}, hsvCh = {}, warps = {}, hasWarps = false;
      for (var li = 0; li < layKeys.length; li++) {
        var items = layerMap[layKeys[li]];
        items.sort(function (a, b) { return a[0] - b[0]; });
        var flat = [];
        for (var ii = 0; ii < items.length; ii++) {
          var it = items[ii];
          flat.push(it[0], it[1], it[2], it[3], it[4], it[5]);
          var hasDynG = false;
          var hasLkG = false;
          if (it[6]) {
            for (var gi2 = 0; gi2 < it[6].length; gi2++) {
              if (dynGids[it[6][gi2]]) hasDynG = true;
              if (lockGids[it[6][gi2]]) hasLkG = true;
            }
            if (hasDynG) gMap.push([li, ii].concat(it[6]));
          }
          if (it[7] > 0 && (hasLkG || liveChSet[it[7]])) {
            var lkKey = li + '_' + ii;
            lockCh[lkKey] = it[7];
            if (it[8]) hsvCh[lkKey] = it[8];
          }
          if (it[9]) {
            warps[li + '_' + ii] = it[9];
            hasWarps = true;
          }
        }
        segs.push(flat);
      }
      var liveChTrigs = [];
      for (var cti = 0; cti < chTriggers.length; cti++) {
        var ct = chTriggers[cti];
        liveChTrigs.push([Math.round(ct[0] * scale + xPad), ct[1], ct[2][0], ct[2][1], ct[2][2], ct[2][3] || 0]);
      }
      var groupCenters = {};
      function _regGroupCenter(cGid) {
        if (cGid > 0 && !groupCenters[cGid] && groupPosSum[cGid] && groupPosSum[cGid][2] > 0) {
          groupCenters[cGid] = [
            Math.round((groupPosSum[cGid][0] / groupPosSum[cGid][2]) * 10) / 10,
            Math.round((groupPosSum[cGid][1] / groupPosSum[cGid][2]) * 10) / 10,
            groupSampleGids[cGid] || null
          ];
        }
      }
      for (var rci = 0; rci < rotates.length; rci++) _regGroupCenter(rotates[rci][6]);
      for (var sci = 0; sci < scales.length; sci++) _regGroupCenter(scales[sci][2]);
      for (var csi = 0; csi < camStatics.length; csi++) _regGroupCenter(camStatics[csi][1]);
      for (var tpi = 0; tpi < tpTrigs.length; tpi++) _regGroupCenter(tpTrigs[tpi][1]);
      for (var gri = 0; gri < gradients.length; gri++) {
        var gr = gradients[gri];
        if (gr[3]) { _regGroupCenter(gr[7]); _regGroupCenter(gr[8]); _regGroupCenter(gr[9]); _regGroupCenter(gr[10]); }
      }
      for (var tpk in tpPortalGids) { if (tpPortalGids.hasOwnProperty(tpk)) _regGroupCenter(parseInt(tpk, 10)); }
      colors.sort(function (a, b) { return a[0] - b[0]; });
      enters.sort(function (a, b) { return a[0] - b[0]; });
      moves.sort(function (a, b) { return a[0] - b[0]; });
      alphas.sort(function (a, b) { return a[0] - b[0]; });
      toggles.sort(function (a, b) { return a[0] - b[0]; });
      rotates.sort(function (a, b) { return a[0] - b[0]; });
      follows.sort(function (a, b) { return a[0] - b[0]; });
      shakes.sort(function (a, b) { return a[0] - b[0]; });
      spawns.sort(function (a, b) { return a[0] - b[0]; });
      camZooms.sort(function (a, b) { return a[0] - b[0]; });
      camStatics.sort(function (a, b) { return a[0] - b[0]; });
      camOffsets.sort(function (a, b) { return a[0] - b[0]; });
      tpTrigs.sort(function (a, b) { return a[0] - b[0]; });
      gradients.sort(function (a, b) { return a[0] - b[0]; });
      scales.sort(function (a, b) { return a[0] - b[0]; });
      shaders.sort(function (a, b) { return a[0] - b[0]; });
      pulses.sort(function (a, b) { return a[0] - b[0]; });
      chPulses.sort(function (a, b) { return a[0] - b[0]; });
      playerVis.sort(function (a, b) { return a[0] - b[0]; });
      deco = {
        bg: bg0,
        gnd: gnd0,
        bgTex: 'game_bg_' + _pad2(bgId) + '_001.png',
        gndTex: 'groundSquare_' + _pad2(gndId) + '_001.png',
        sprites: localSprites,
        spinSp: spinSp,
        pulseSp: pulseSp,
        symSp: symSp,
        glowSp: glowSp,
        noFadeAll: (rawDeco.length > 50 && noFadeCnt > rawDeco.length * 0.7),
        totalDeco: rawDeco.length,
        playerVis: playerVis,
        camZooms: camZooms,
        camStatics: camStatics,
        camOffsets: camOffsets,
        tpTrigs: tpTrigs,
        gradients: gradients,
        scales: scales,
        shaders: shaders,
        texts: texts,
        pulses: pulses,
        chPulses: chPulses,
        palette: palette,
        colors: colors,
        enters: enters,
        moves: moves,
        alphas: alphas,
        toggles: toggles,
        rotates: rotates,
        groupCenters: groupCenters,
        follows: follows,
        shakes: shakes,
        spawns: spawns,
        chTrigs: liveChTrigs,
        initCols: initCols,
        copyCols: copyCols,
        lockCh: lockCh,
        hsvCh: hsvCh,
        warps: hasWarps ? warps : null,
        lockGids: lockGids,
        movedGids: movedGids,
        gMap: gMap,
        layerZs: layKeys,
        layers: segs
      };
    }

    /* GD 2.2 LevelSettingsObject m_spawnGroup (kA36 -> GJBaseGameLayer::resetPlayer) */
    var startY = null;
    if (spawnGroup > 0 && groupPosSum[spawnGroup] && groupPosSum[spawnGroup][2] > 0) {
      startY = Math.round((groupPosSum[spawnGroup][1] / groupPosSum[spawnGroup][2]) * 10) / 10;
    }

    var trackIdx = (meta && typeof meta.audioTrack === 'number') ? meta.audioTrack : 0;
    var officialTrack = OFFICIAL_SONGS[trackIdx] || 'StereoMadness.mp3';
    var musicSrc = (meta && meta.songUrl) ? meta.songUrl : officialTrack;

    return {
      id: (meta && meta.id) || 999999,
      name: (meta && meta.name) || 'Online Level',
      author: (meta && meta.author) || 'Player',
      songName: (meta && meta.songName) || officialTrack.replace('.mp3', ''),
      songArtist: (meta && meta.songArtist) || '',
      diff: (meta && meta.diff && meta.diff.code) || 2,
      stars: (meta && meta.stars) || 0,
      orbs: 50,
      music: musicSrc,
      songOffset: songOffset,
      startMode: startMode,
      startMini: startMini,
      startSpeed: startSpeed,
      startDual: startDual,
      startGravity: startGravity,
      startY: startY,
      bgColor: bg0,
      gndColor: gnd0,
      length: maxX,
      objects: objects,
      deco: deco
    };
  }

  /* ---- Local Saved Online Levels ---- */
  function getSavedLevels() {
    try {
      var raw = localStorage.getItem(SAVED_KEY);
      if (!raw) return [];
      var arr = JSON.parse(raw);
      return (arr && arr.length) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function saveOnlineLevel(meta, raw4) {
    try {
      var list = getSavedLevels();
      var prevAuth = '';
      for (var pi = 0; pi < list.length; pi++) {
        if (list[pi] && list[pi].id === meta.id && list[pi].author && list[pi].author !== 'Online' && list[pi].author !== '-') {
          prevAuth = list[pi].author;
          break;
        }
      }
      var effAuth = (meta.author && meta.author !== 'Online' && meta.author !== '-') ? meta.author : (prevAuth || meta.author || 'Online');
      if (effAuth && effAuth !== 'Online') meta.author = effAuth;
      var entry = {
        id: meta.id,
        name: meta.name,
        author: effAuth,
        diff: meta.diff,
        stars: meta.stars,
        downloads: meta.downloads,
        likes: meta.likes,
        lengthName: meta.lengthName,
        audioTrack: meta.audioTrack || 0,
        customSongId: meta.customSongId || 0,
        songName: meta.songName || '',
        songArtist: meta.songArtist || '',
        songUrl: meta.songUrl || '',
        rawData: raw4 || meta.rawData || ''
      };
      var filtered = [entry];
      for (var i = 0; i < list.length && filtered.length < 25; i++) {
        if (list[i].id !== entry.id) filtered.push(list[i]);
      }
      localStorage.setItem(SAVED_KEY, JSON.stringify(filtered));
    } catch (e) {}
  }

  function updateSavedLevelAuthor(levelId, authorName) {
    if (!levelId || !authorName || authorName === 'Online' || authorName === '-') return;
    try {
      var list = getSavedLevels();
      var changed = false;
      for (var i = 0; i < list.length; i++) {
        if (list[i] && String(list[i].id) === String(levelId) && list[i].author !== authorName) {
          list[i].author = authorName;
          changed = true;
        }
      }
      if (changed) localStorage.setItem(SAVED_KEY, JSON.stringify(list));
    } catch (e) {}
  }

  /* ---- Fallback demo online levels when offline / CORS blocked on file:// ---- */
  function _getOfflineDemoLevels() {
    return [
      { id: 10565740, name: 'Bloodbath', author: 'Riot', songName: 'At the Speed of Light', diff: { name: 'Extreme Demon', code: 6, demon: true, demonType: 5 }, stars: 10, featured: true, epic: 1, coins: 0, twoPlayer: false, downloads: 45210000, likes: 2810000, lengthIdx: 3, lengthName: 'Long', rawData: 'kS1,0;1,1,2,420,3,15;1,8,2,570,3,15;1,8,2,600,3,15;1,13,2,900,3,45;1,8,2,1200,3,15;1,12,2,1650,3,45;1,35,2,1950,3,15;1,8,2,2100,3,15;' },
      { id: 4284013,  name: 'Nine Circles', author: 'Zobros', songName: 'Nine Circles', diff: { name: 'Hard Demon', code: 6, demon: true, demonType: 3 }, stars: 10, featured: true, epic: 0, coins: 3, twoPlayer: false, downloads: 38120000, likes: 2150000, lengthIdx: 3, lengthName: 'Long', rawData: 'kS1,0;1,8,2,450,3,15;1,660,2,840,3,45;1,8,2,1140,3,15;1,8,2,1350,3,105;1,12,2,1800,3,45;' },
      { id: 128,      name: 'Sonar', author: 'JerkRat', songName: 'Stereo Madness', diff: { name: 'Easy', code: 1, demon: false }, stars: 2, featured: true, epic: 0, coins: 3, twoPlayer: false, downloads: 52300000, likes: 3420000, lengthIdx: 2, lengthName: 'Medium', rawData: 'kS1,0;1,1,2,450,3,15;1,8,2,660,3,15;1,1,2,900,3,15;1,13,2,1200,3,45;1,8,2,1500,3,15;1,12,2,1950,3,45;' },
      { id: 3979721,  name: 'The Nightmare', author: 'Jax', songName: 'Polargeist', diff: { name: 'Easy Demon', code: 6, demon: true, demonType: 1 }, stars: 10, featured: true, epic: 0, coins: 0, twoPlayer: false, downloads: 61400000, likes: 3910000, lengthIdx: 2, lengthName: 'Medium', rawData: 'kS1,0;1,8,2,480,3,15;1,35,2,720,3,15;1,13,2,1020,3,45;1,8,2,1350,3,15;1,12,2,1740,3,45;' },
      { id: 7771234,  name: 'Riot', author: 'BlazeJcy', songName: 'Clutterfunk', diff: { name: 'Medium Demon', code: 6, demon: true, demonType: 2 }, stars: 10, featured: true, epic: 0, coins: 0, twoPlayer: false, downloads: 648000, likes: 23000, lengthIdx: 3, lengthName: 'Long', rawData: 'kS1,0;1,8,2,420,3,15;1,13,2,780,3,45;1,8,2,1140,3,15;1,12,2,1620,3,45;' },
      { id: 8812345,  name: 'Riot', author: '100foxes', songName: 'Australind', diff: { name: 'Medium Demon', code: 6, demon: true, demonType: 2 }, stars: 10, featured: true, epic: 0, coins: 3, twoPlayer: false, downloads: 402000, likes: 11000, lengthIdx: 2, lengthName: 'Medium', rawData: 'kS1,0;1,1,2,420,3,15;1,8,2,660,3,15;1,13,2,960,3,45;1,12,2,1500,3,45;' },
      { id: 6508283,  name: 'Retray', author: 'DiMaViKuLov26', songName: 'Base After Base', diff: { name: 'Easy', code: 1, demon: false }, stars: 2, featured: true, epic: 1, coins: 3, twoPlayer: false, downloads: 48900000, likes: 3100000, lengthIdx: 1, lengthName: 'Short', rawData: 'kS1,0;1,1,2,420,3,15;1,35,2,660,3,15;1,8,2,960,3,15;' },
      { id: 27732941, name: 'ISpyWithMyLittleEye', author: 'Voxicat', songName: 'Bike', diff: { name: 'Easy Demon', code: 6, demon: true, demonType: 1 }, stars: 10, featured: true, epic: 1, coins: 0, twoPlayer: false, downloads: 29500000, likes: 2400000, lengthIdx: 2, lengthName: 'Medium', rawData: 'kS1,0;1,8,2,450,3,15;1,47,2,840,3,45;1,8,2,1200,3,15;1,12,2,1650,3,45;' },
      { id: 13519,    name: 'Auto Play Area', author: 'Darnoc', songName: 'Stereo Madness', diff: { name: 'Auto', code: 7, demon: false }, stars: 1, featured: true, epic: 0, coins: 0, twoPlayer: false, downloads: 22000000, likes: 1450000, lengthIdx: 1, lengthName: 'Short', rawData: 'kS1,0;1,35,2,420,3,15;1,35,2,720,3,15;1,35,2,1020,3,15;' },
      { id: 341613,   name: 'The Lightning Road', author: 'Timeless Real', songName: 'Dry Out', diff: { name: 'Easy Demon', code: 6, demon: true, demonType: 1 }, stars: 10, featured: true, epic: 0, coins: 0, twoPlayer: false, downloads: 55100000, likes: 3200000, lengthIdx: 2, lengthName: 'Medium', rawData: 'kS1,0;1,8,2,480,3,15;1,111,2,840,3,45;1,8,2,1200,3,15;1,12,2,1650,3,45;' },
      { id: 561998,   name: 'Cataclysm', author: 'Ggb0y', songName: 'At the Speed of Light', diff: { name: 'Extreme Demon', code: 6, demon: true, demonType: 5 }, stars: 10, featured: true, epic: 0, coins: 0, twoPlayer: false, downloads: 19400000, likes: 1350000, lengthIdx: 3, lengthName: 'Long', rawData: 'kS1,0;1,660,2,480,3,45;1,8,2,840,3,15;1,13,2,1140,3,45;1,12,2,1650,3,45;' },
      { id: 4454123,  name: 'Supersonic', author: 'ZenthicAlpha', songName: 'Ludicrous Speed', diff: { name: 'Insane Demon', code: 6, demon: true, demonType: 4 }, stars: 10, featured: true, epic: 0, coins: 0, twoPlayer: true, downloads: 16200000, likes: 1120000, lengthIdx: 4, lengthName: 'XL', rawData: 'kS1,0;1,8,2,450,3,15;1,47,2,840,3,45;1,13,2,1200,3,45;1,12,2,1750,3,45;' },
      { id: 9123456,  name: 'Normal Dash', author: 'RobTopFan', songName: 'Jumper', diff: { name: 'Normal', code: 2, demon: false }, stars: 3, featured: false, epic: 0, coins: 2, twoPlayer: false, downloads: 850000, likes: 45000, lengthIdx: 0, lengthName: 'Tiny', rawData: 'kS1,0;1,1,2,420,3,15;1,8,2,660,3,15;' },
      { id: 9234567,  name: 'Hardcore Jump', author: 'Viprin', songName: 'Time Machine', diff: { name: 'Hard', code: 3, demon: false }, stars: 5, featured: true, epic: 0, coins: 3, twoPlayer: false, downloads: 1200000, likes: 89000, lengthIdx: 2, lengthName: 'Medium', rawData: 'kS1,0;1,8,2,450,3,15;1,1,2,690,3,15;1,8,2,930,3,15;' },
      { id: 9345678,  name: 'Harder Beat', author: 'Michigun', songName: 'Cycles', diff: { name: 'Harder', code: 4, demon: false }, stars: 7, featured: true, epic: 0, coins: 3, twoPlayer: false, downloads: 2400000, likes: 190000, lengthIdx: 3, lengthName: 'Long', rawData: 'kS1,0;1,8,2,420,3,15;1,8,2,450,3,15;1,8,2,480,3,15;' },
      { id: 9456789,  name: 'Insane Pulse', author: 'Serponge', songName: 'xStep', diff: { name: 'Insane', code: 5, demon: false }, stars: 9, featured: true, epic: 1, coins: 3, twoPlayer: false, downloads: 3500000, likes: 270000, lengthIdx: 5, lengthName: 'Plat.', rawData: 'kS1,0;1,8,2,420,3,15;1,13,2,720,3,45;1,12,2,1200,3,45;' }
    ];
  }

  function _filterOfflineLevels(demos, o) {
    var out = [];
    var q = o.str ? String(o.str).toLowerCase() : '';
    var diffCodes = (o.diff && o.diff !== '-') ? String(o.diff).split(',') : null;
    var lenCodes = (o.len && o.len !== '-') ? String(o.len).split(',') : null;

    for (var i = 0; i < demos.length; i++) {
      var lv = demos[i];
      if (q) {
        var matchStr = lv.name.toLowerCase().indexOf(q) !== -1 ||
                       lv.author.toLowerCase().indexOf(q) !== -1 ||
                       String(lv.id) === q;
        if (!matchStr) continue;
      }
      if (diffCodes) {
        var lvDiff = lv.diff.demon ? '-2' : (lv.diff.code === 7 ? '-3' : (lv.diff.code === 0 ? '-1' : String(lv.diff.code)));
        if (diffCodes.indexOf(lvDiff) === -1) continue;
        if (lvDiff === '-2' && o.demonFilter && o.demonFilter > 0) {
          if ((lv.diff.demonType || 0) !== o.demonFilter) continue;
        }
      }
      if (lenCodes && lenCodes.indexOf(String(lv.lengthIdx)) === -1) continue;
      if (o.featured && !lv.featured) continue;
      if (o.epic && !lv.epic) continue;
      if (o.coins && (!lv.coins || lv.coins <= 0)) continue;
      if (o.twoPlayer && !lv.twoPlayer) continue;
      out.push(lv);
    }

    if (o.type === 1) out.sort(function (a, b) { return b.downloads - a.downloads; });
    else if (o.type === 2) out.sort(function (a, b) { return b.likes - a.likes; });
    else if (o.type === 4) out.sort(function (a, b) { return b.id - a.id; });
    else if (o.type === 11) out = out.filter(function (x) { return x.stars > 0; });
    return out;
  }

  /* ---- GDBrowser CORS-enabled fallback search (works even on file://!) ---- */
  function _searchGDBrowser(o, cb) {
    var xhr = _createXHR();
    if (!xhr) { cb('No XHR', null); return; }
    var qStr = (o.str && String(o.str).trim()) ? encodeURIComponent(String(o.str).trim()) : '*';
    var url = 'https://gdbrowser.com/api/search/' + qStr + '?page=' + (o.page || 0) + '&count=10';
    if (o.type === 1) url += '&type=mostdownloaded';
    else if (o.type === 2) url += '&type=mostliked';
    else if (o.type === 3) url += '&type=trending';
    else if (o.type === 4) url += '&type=recent';
    else if (o.type === 6) url += '&type=featured';
    else if (o.type === 7) url += '&type=magic';
    else if (o.type === 11) url += '&type=awarded';
    if (o.diff && o.diff !== '-') url += '&diff=' + encodeURIComponent(o.diff);
    if (o.len && o.len !== '-') url += '&len=' + encodeURIComponent(o.len);
    if (o.featured) url += '&featured=1';
    if (o.epic) url += '&epic=1';
    if (o.coins) url += '&coins=1';
    if (o.twoPlayer) url += '&twoPlayer=1';
    if (o.demonFilter && o.diff === '-2') url += '&demonFilter=' + o.demonFilter;

    var done = false;
    var timer = setTimeout(function () { if (!done) { done = true; try { xhr.abort(); } catch (e) {} cb('Timeout', null); } }, 8000);
    try {
      xhr.open('GET', url, true);
      xhr.onreadystatechange = function () {
        if (xhr.readyState !== 4 || done) return;
        done = true;
        clearTimeout(timer);
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            var arr = JSON.parse(xhr.responseText);
            if (!arr || !arr.length) { cb(null, { levels: [], total: 0, offset: 0, perPage: 10 }); return; }
            var out = [];
            for (var i = 0; i < arr.length; i++) {
              var it = arr[i];
              var dName = it.difficulty || 'Normal';
              var isDemon = !!it.demon || dName.toLowerCase().indexOf('demon') !== -1;
              var dCode = isDemon ? 6 : (dName === 'Auto' ? 7 : (dName === 'Easy' ? 1 : (dName === 'Normal' ? 2 : (dName === 'Hard' ? 3 : (dName === 'Harder' ? 4 : (dName === 'Insane' ? 5 : 0))))));
              var dt = 0;
              if (dName.indexOf('Easy') !== -1) dt = 1;
              else if (dName.indexOf('Medium') !== -1) dt = 2;
              else if (dName.indexOf('Insane') !== -1) dt = 4;
              else if (dName.indexOf('Extreme') !== -1) dt = 5;
              else if (isDemon) dt = 3;
              out.push({
                id: parseInt(it.id || '0', 10),
                name: it.name || 'Level',
                author: it.author || 'Player',
                songName: it.songName || 'Stereo Madness',
                diff: { name: dName, code: dCode, demon: isDemon, demonType: dt },
                stars: parseInt(it.stars || '0', 10),
                featured: !!it.featured,
                epic: it.epic ? 1 : 0,
                coins: parseInt(it.coins || '0', 10),
                downloads: parseInt(it.downloads || '0', 10),
                likes: parseInt(it.likes || '0', 10),
                lengthName: it.length || 'Medium',
                rawData: ''
              });
            }
            cb(null, { levels: out, total: out.length, offset: 0, perPage: 10 });
          } catch (e) { cb('Parse error', null); }
        } else {
          cb('HTTP ' + xhr.status, null);
        }
      };
      xhr.onerror = function () { if (!done) { done = true; clearTimeout(timer); cb('Network error', null); } };
      xhr.send();
    } catch (e2) { if (!done) { done = true; clearTimeout(timer); cb('XHR err', null); } }
  }

  /* ---- Public API calls ---- */
  function searchLevels(opts, cb) {
    var o = opts || {};
    var params = {
      type: o.type !== undefined ? o.type : 0,
      str: o.str || '',
      diff: o.diff !== undefined ? o.diff : '-',
      len: o.len !== undefined ? o.len : '-',
      page: o.page || 0,
      total: 0,
      uncompleted: o.uncompleted ? 1 : 0,
      onlyCompleted: o.onlyCompleted ? 1 : 0,
      featured: o.featured ? 1 : 0,
      original: o.original ? 1 : 0,
      twoPlayer: o.twoPlayer ? 1 : 0,
      coins: o.coins ? 1 : 0,
      epic: o.epic ? 1 : 0,
      legendary: o.legendary ? 1 : 0,
      mythic: o.mythic ? 1 : 0
    };
    if (o.demonFilter && o.diff === '-2') {
      params.demonFilter = o.demonFilter;
    }
    _post('getGJLevels21.php', params, function (err, txt) {
      if (err) {
        _searchGDBrowser(o, function (err2, res2) {
          if (!err2 && res2) { cb(null, res2); return; }
          var filtered = _filterOfflineLevels(_getOfflineDemoLevels(), o);
          cb(null, { levels: filtered, total: filtered.length, offset: 0, perPage: 10, offline: true });
        });
        return;
      }
      cb(null, parseLevelsResponse(txt));
    });
  }

  function _genPlayableFallbackData(levelId) {
    var seed = (parseInt(levelId, 10) || 128) % 997;
    var parts = ['kS1,0'];
    for (var x = 420; x <= 3600; x += 180 + (seed % 90)) {
      var kind = ((x / 30) + seed) % 5;
      if (kind === 0) parts.push('1,8,2,' + x + ',3,15');
      else if (kind === 1) parts.push('1,1,2,' + x + ',3,15;1,8,2,' + x + ',3,45');
      else if (kind === 2) parts.push('1,35,2,' + x + ',3,15');
      else if (kind === 3 && x === 960) parts.push('1,13,2,' + x + ',3,45');
      else parts.push('1,8,2,' + x + ',3,15;1,8,2,' + (x + 30) + ',3,15');
    }
    parts.push('1,12,2,2100,3,45');
    return parts.join(';') + ';';
  }

  function resolveLevelAuthor(levelId, cb) {
    var lid = parseInt(levelId, 10);
    if (!lid || lid <= 0) { if (cb) cb(null); return; }
    _post('getGJLevels21.php', { type: 0, str: String(lid), page: 0 }, function (err, txt) {
      if (err || !txt) { if (cb) cb(null); return; }
      try {
        var res = parseLevelsResponse(txt);
        var list = (res && res.levels) ? res.levels : [];
        for (var i = 0; i < list.length; i++) {
          if (list[i] && list[i].id === lid && list[i].author && list[i].author !== '-' && list[i].author !== 'Online') {
            updateSavedLevelAuthor(lid, list[i].author);
            if (cb) cb(list[i].author);
            return;
          }
        }
        if (list.length > 0 && list[0].author && list[0].author !== '-' && list[0].author !== 'Online') {
          updateSavedLevelAuthor(lid, list[0].author);
          if (cb) cb(list[0].author);
          return;
        }
      } catch (e) {}
      if (cb) cb(null);
    });
  }

  function downloadLevel(levelId, cb, hintMeta) {
    ensureOnlineAtlas();
    var hintAuthor = (hintMeta && hintMeta.author && hintMeta.author !== 'Online' && hintMeta.author !== '-') ? String(hintMeta.author) : '';
    _post('downloadGJLevel22.php', { levelID: levelId, inc: 1, extras: 0 }, function (err, txt) {
      if (err) {
        var demos = _getOfflineDemoLevels();
        var found = null;
        for (var i = 0; i < demos.length; i++) {
          if (demos[i].id === levelId) { found = demos[i]; break; }
        }
        var raw = (found && found.rawData) ? found.rawData : _genPlayableFallbackData(levelId);
        var meta = found || {
          id: levelId,
          name: (hintMeta && hintMeta.name) ? hintMeta.name : ('Level #' + levelId),
          author: hintAuthor || 'Online',
          diff: (hintMeta && hintMeta.diff) ? hintMeta.diff : { name: 'Normal', code: 2, demon: false },
          stars: (hintMeta && hintMeta.stars) || 0,
          downloads: (hintMeta && hintMeta.downloads) || 0,
          likes: (hintMeta && hintMeta.likes) || 0,
          lengthName: (hintMeta && hintMeta.lengthName) || 'Medium',
          rawData: raw
        };
        ensureOnlineAtlas(function () {
          cb(null, { meta: meta, parsed: parseGDLevelToGeo(meta, raw), fallback: true });
        });
        return;
      }
      var partsHash = String(txt).split('#');
      var main = partsHash[0];
      var kv = _parseKV(main);
      var diff = _mapDifficulty(kv);
      var audioTrack = parseInt(kv['12'] || '0', 10);
      var customSongId = parseInt(kv['35'] || '0', 10);
      var creatorId = kv['6'] ? String(kv['6']) : '';
      var realId = parseInt(kv['1'] || levelId, 10);
      var dlAuthor = '';
      if (partsHash[3]) {
        var cp3 = String(partsHash[3]).split(':');
        if (cp3.length >= 2 && cp3[1]) {
          dlAuthor = cp3[1];
          if (cp3[0]) _creatorNameCache[String(cp3[0])] = dlAuthor;
          if (creatorId) _creatorNameCache[creatorId] = dlAuthor;
        }
      }
      if (!dlAuthor && hintAuthor) {
        dlAuthor = hintAuthor;
        if (creatorId) _creatorNameCache[creatorId] = dlAuthor;
      }
      if (!dlAuthor && creatorId && _creatorNameCache[creatorId]) {
        dlAuthor = _creatorNameCache[creatorId];
      }
      if (!dlAuthor) {
        var savedList = getSavedLevels();
        for (var si = 0; si < savedList.length; si++) {
          if (savedList[si] && savedList[si].id === realId && savedList[si].author && savedList[si].author !== 'Online' && savedList[si].author !== '-') {
            dlAuthor = savedList[si].author;
            if (creatorId) _creatorNameCache[creatorId] = dlAuthor;
            break;
          }
        }
      }
      var needAuthorLookup = !dlAuthor && realId > 0;
      var meta = {
        id: realId,
        name: kv['2'] || ('Level ' + levelId),
        author: dlAuthor || 'Online',
        creatorId: creatorId,
        diff: diff,
        stars: parseInt(kv['18'] || '0', 10),
        featured: parseInt(kv['19'] || '0', 10) > 0,
        epic: parseInt(kv['42'] || '0', 10),
        coins: parseInt(kv['37'] || '0', 10),
        verifiedCoins: kv['38'] === '1',
        downloads: parseInt(kv['10'] || '0', 10),
        likes: parseInt(kv['14'] || '0', 10),
        lengthName: LENGTH_NAMES[parseInt(kv['15'] || '0', 10)] || 'Short',
        audioTrack: audioTrack,
        customSongId: customSongId,
        songName: customSongId > 0 ? ('Song #' + customSongId) : (OFFICIAL_SONG_NAMES[audioTrack] || 'Stereo Madness'),
        songArtist: 'RobTop Games',
        rawData: kv['4'] || ''
      };
      var pending = 1;
      var finish = function () {
        pending--;
        if (pending > 0) return;
        ensureOnlineAtlas(function () {
          saveOnlineLevel(meta, meta.rawData);
          cb(null, { meta: meta, parsed: parseGDLevelToGeo(meta, meta.rawData) });
        });
      };
      if (needAuthorLookup) {
        pending++;
        resolveLevelAuthor(realId, function (authName) {
          if (authName) {
            meta.author = authName;
            if (creatorId) _creatorNameCache[creatorId] = authName;
          }
          finish();
        });
      }
      if (meta.customSongId > 0) {
        pending++;
        getSongInfo(meta.customSongId, function (sErr, sInfo) {
          if (!sErr && sInfo) {
            meta.songName = sInfo.name;
            meta.songArtist = sInfo.artist;
            meta.songSizeMB = sInfo.sizeMB || 0;
            var cachedBlob = getDownloadedSongUrl(meta.customSongId);
            if (cachedBlob) {
              meta.songUrl = cachedBlob;
            } else if (sInfo.url) {
              meta.songUrl = sInfo.url;
              /* Tu dong tai ngam file nhac MP3 & luu vinh vien vao IndexedDB Storage khi tai map */
              downloadSong(meta.customSongId, null, function (dErr, rec) {
                if (!dErr && rec && rec.blobUrl) {
                  meta.songUrl = rec.blobUrl;
                }
              });
            }
          }
          finish();
        });
      }
      finish();
    });
  }

  function getDailyLevel(dailyType, cb) {
    var dt = dailyType || 0;
    _post('getGJDailyLevel.php', { type: dt }, function (err, txt) {
      if (err) { cb(err, null); return; }
      var parts = String(txt).split('|');
      var rawDailyIdx = parseInt(parts[0] || '0', 10);
      var timeLeft = parseInt(parts[1] || '0', 10);
      if (!rawDailyIdx) { cb('Invalid daily ID', null); return; }
      var reqLevelId = (dt === 1) ? -2 : ((dt === 2) ? -3 : -1);
      downloadLevel(reqLevelId, function (err2, res) {
        if (err2) {
          /* Fallback: thu tai truc tiep bang rawDailyIdx neu server khong tra -1/-2 */
          downloadLevel(rawDailyIdx, function (err3, res3) {
            if (err3) { cb(err3, null); return; }
            res3.timeLeft = timeLeft;
            if (res3.meta) {
              res3.meta.dailyTimeLeft = timeLeft;
              res3.meta.dailyNumber = (dt === 1 && rawDailyIdx > 100000) ? (rawDailyIdx - 100000) : rawDailyIdx;
              res3.meta.dailyType = dt;
              res3.meta.diamonds = (res3.meta.stars > 0) ? (res3.meta.stars + 2) : 0;
            }
            cb(null, res3);
          });
          return;
        }
        res.timeLeft = timeLeft;
        if (res.meta) {
          res.meta.dailyTimeLeft = timeLeft;
          res.meta.dailyNumber = (dt === 1 && rawDailyIdx > 100000) ? (rawDailyIdx - 100000) : rawDailyIdx;
          res.meta.dailyType = dt;
          res.meta.diamonds = (res.meta.stars > 0) ? (res.meta.stars + 2) : 0;
        }
        cb(null, res);
      });
    });
  }

  function _parseRgbStr(str, fallback) {
    if (!str) return fallback;
    var p = String(str).split(',');
    if (p.length >= 3) {
      var r = parseInt(p[0], 10) || 0, g = parseInt(p[1], 10) || 0, b = parseInt(p[2], 10) || 0;
      return 'rgb(' + r + ',' + g + ',' + b + ')';
    }
    return fallback;
  }

  function getMapPacks(page, cb) {
    _post('getGJMapPacks21.php', { page: page || 0 }, function (err, txt) {
      if (err) { cb(err, null); return; }
      var sections = String(txt).split('#');
      var rows = sections[0] ? sections[0].split('|') : [];
      var pageInfo = sections[1] ? sections[1].split(':') : [];
      var mpDiffMap = {
        0: { name: 'Auto', code: 0, demon: false },
        1: { name: 'Easy', code: 1, demon: false },
        2: { name: 'Normal', code: 2, demon: false },
        3: { name: 'Hard', code: 3, demon: false },
        4: { name: 'Harder', code: 4, demon: false },
        5: { name: 'Insane', code: 5, demon: false },
        6: { name: 'Demon', code: 6, demon: true, demonType: 0 },
        7: { name: 'Hard Demon', code: 6, demon: true, demonType: 0 },
        8: { name: 'Insane Demon', code: 6, demon: true, demonType: 5 },
        9: { name: 'Extreme Demon', code: 6, demon: true, demonType: 6 }
      };
      var out = [];
      for (var i = 0; i < rows.length; i++) {
        if (!rows[i]) continue;
        var kv = _parseKV(rows[i]);
        var dIdx = parseInt(kv['6'] || '1', 10);
        out.push({
          id: parseInt(kv['1'] || '0', 10),
          name: kv['2'] || 'Map Pack',
          levels: kv['3'] ? kv['3'].split(',') : [],
          stars: parseInt(kv['4'] || '0', 10),
          coins: parseInt(kv['5'] || '0', 10),
          diff: mpDiffMap[dIdx] || mpDiffMap[2],
          textColor: _parseRgbStr(kv['7'], '#50ff50'),
          barColor: _parseRgbStr(kv['8'], '#50ff50'),
          totalPacks: parseInt(pageInfo[0] || '65', 10)
        });
      }
      cb(null, out);
    });
  }

  var GAUNTLET_META = {
    1:  { name: 'Fire',      island: 'island_fire_001.png',    bg: '#d95b00', title: '#ffd828' },
    2:  { name: 'Ice',       island: 'island_ice_001.png',     bg: '#0066e6', title: '#80ecff' },
    3:  { name: 'Poison',    island: 'island_poison_001.png',  bg: '#008a00', title: '#88ff58' },
    4:  { name: 'Shadow',    island: 'island_shadow_001.png',  bg: '#4e1d7a', title: '#d088ff' },
    5:  { name: 'Lava',      island: 'island_lava_001.png',    bg: '#b01810', title: '#ff9030' },
    6:  { name: 'Bonus',     island: 'island_bonus_001.png',   bg: '#107878', title: '#60ffff' },
    7:  { name: 'Chaos',     island: 'island_chaos_001.png',   bg: '#8a1448', title: '#ff70a8' },
    8:  { name: 'Demon',     island: 'island_demon_001.png',   bg: '#800808', title: '#ff5050' },
    9:  { name: 'Time',      island: 'island_time_001.png',    bg: '#385898', title: '#a0d0ff' },
    10: { name: 'Crystal',   island: 'island_crystal_001.png', bg: '#1888b8', title: '#88f8ff' },
    11: { name: 'Magic',     island: 'island_magic_001.png',   bg: '#6820a8', title: '#e080ff' },
    12: { name: 'Spike',     island: 'island_spike_001.png',   bg: '#585860', title: '#e0e0e0' },
    13: { name: 'Monster',   island: 'island_monster_001.png', bg: '#2e6e24', title: '#98ff60' },
    14: { name: 'Doom',      island: 'island_doom_001.png',    bg: '#4a1c3c', title: '#ff6890' },
    15: { name: 'Death',     island: 'island_death_001.png',   bg: '#2c2c34', title: '#ff6060' },
    16: { name: 'Forest',    island: 'island_new01_001.png',   bg: '#287830', title: '#a0ff78' },
    17: { name: 'Rune',      island: 'island_new02_001.png',   bg: '#304888', title: '#88c8ff' },
    18: { name: 'Force',     island: 'island_new03_001.png',   bg: '#782828', title: '#ff9060' },
    19: { name: 'Spooky',    island: 'island_new04_001.png',   bg: '#5a2870', title: '#ffb040' },
    20: { name: 'Dragon',    island: 'island_new05_001.png',   bg: '#982018', title: '#ffd040' },
    21: { name: 'Water',     island: 'island_new06_001.png',   bg: '#0868b8', title: '#70e8ff' },
    22: { name: 'Haunted',   island: 'island_new07_001.png',   bg: '#382858', title: '#a890ff' },
    23: { name: 'Acid',      island: 'island_new08_001.png',   bg: '#488808', title: '#c8ff30' },
    24: { name: 'Witch',     island: 'island_new09_001.png',   bg: '#681878', title: '#e880ff' },
    25: { name: 'Power',     island: 'island_new10_001.png',   bg: '#b86808', title: '#ffe848' },
    26: { name: 'Potion',    island: 'island_new11_001.png',   bg: '#207868', title: '#70ffd8' },
    27: { name: 'Snake',     island: 'island_new12_001.png',   bg: '#387820', title: '#b8ff58' },
    28: { name: 'Toxic',     island: 'island_new13_001.png',   bg: '#287818', title: '#90ff48' },
    29: { name: 'Halloween', island: 'island_new14_001.png',   bg: '#a84808', title: '#ffd038' },
    30: { name: 'Treasure',  island: 'island_new15_001.png',   bg: '#b07808', title: '#fff060' },
    31: { name: 'Ghost',     island: 'island_new16_001.png',   bg: '#385868', title: '#b8f0ff' },
    32: { name: 'Spider',    island: 'island_new17_001.png',   bg: '#581838', title: '#ff7098' },
    33: { name: 'Gem',       island: 'island_new18_001.png',   bg: '#1878a8', title: '#80f0ff' },
    34: { name: 'Inferno',   island: 'island_new19_001.png',   bg: '#b82808', title: '#ffb838' },
    35: { name: 'Portal',    island: 'island_new20_001.png',   bg: '#3828a8', title: '#98a0ff' },
    36: { name: 'Strange',   island: 'island_new21_001.png',   bg: '#683888', title: '#e098ff' },
    37: { name: 'Fantasy',   island: 'island_new22_001.png',   bg: '#882878', title: '#ff98e8' },
    38: { name: 'Christmas', island: 'island_new23_001.png',   bg: '#981828', title: '#90ff90' },
    39: { name: 'Surprise',  island: 'island_new24_001.png',   bg: '#b85818', title: '#ffe860' },
    40: { name: 'Mystery',   island: 'island_new25_001.png',   bg: '#383878', title: '#a8b8ff' },
    41: { name: 'Cursed',    island: 'island_new26_001.png',   bg: '#481848', title: '#d870d8' },
    42: { name: 'Cyborg',    island: 'island_new27_001.png',   bg: '#285878', title: '#78e8ff' },
    43: { name: 'Castle',    island: 'island_new28_001.png',   bg: '#584838', title: '#ffd080' },
    44: { name: 'Grave',     island: 'island_new29_001.png',   bg: '#384048', title: '#b8c8d8' },
    45: { name: 'Temple',    island: 'island_new30_001.png',   bg: '#886820', title: '#ffe878' },
    46: { name: 'World',     island: 'island_new31_001.png',   bg: '#187858', title: '#80ffb8' },
    47: { name: 'Galaxy',    island: 'island_new32_001.png',   bg: '#281868', title: '#b098ff' },
    48: { name: 'Universe',  island: 'island_new33_001.png',   bg: '#182868', title: '#88b8ff' },
    49: { name: 'Discord',   island: 'island_new34_001.png',   bg: '#4854c8', title: '#c0c8ff' },
    50: { name: 'Split',     island: 'island_new35_001.png',   bg: '#783858', title: '#ffa0c8' },
    51: { name: 'NCS I',     island: 'island_ncs01_001.png',   bg: '#184898', title: '#70d8ff' },
    52: { name: 'NCS II',    island: 'island_ncs02_001.png',   bg: '#681898', title: '#e088ff' },
    53: { name: 'Space',     island: 'island_space_001.png',   bg: '#182858', title: '#80c0ff' },
    54: { name: 'Cosmos',    island: 'island_cosmos_001.png',  bg: '#301870', title: '#c890ff' },
    55: { name: 'Random',    island: 'island_random_001.png',  bg: '#884818', title: '#ffd068' },
    56: { name: 'Chance',    island: 'island_chance_001.png',  bg: '#187848', title: '#88ffa8' },
    57: { name: 'Future',    island: 'island_future_001.png',  bg: '#086888', title: '#68f8ff' },
    58: { name: 'Utopia',    island: 'island_utopia_001.png',  bg: '#388858', title: '#b8ffd0' },
    59: { name: 'Cinema',    island: 'island_cinema_001.png',  bg: '#881828', title: '#ffd868' },
    60: { name: 'Love',      island: 'island_love_001.png',    bg: '#b82868', title: '#ffa8d8' }
  };

  function getGauntlets(cb) {
    _post('getGJGauntlets21.php', { special: 1 }, function (err, txt) {
      if (err) { cb(err, null); return; }
      var rows = String(txt).split('#')[0].split('|');
      var out = [];
      for (var i = 0; i < rows.length; i++) {
        if (!rows[i]) continue;
        var kv = _parseKV(rows[i]);
        var gid = parseInt(kv['1'] || '0', 10);
        var gm = GAUNTLET_META[gid] || { name: 'Gauntlet ' + gid, island: 'island_fire_001.png', bg: '#584030', title: '#ffd828' };
        out.push({
          id: gid,
          shortName: gm.name,
          name: gm.name + ' Gauntlet',
          island: gm.island,
          bgColor: gm.bg,
          titleColor: gm.title,
          levels: kv['3'] ? kv['3'].split(',') : []
        });
      }
      cb(null, out);
    });
  }

  function getLevelLists(opts, cb) {
    var o = opts || {};
    _post('getGJLevelLists.php', {
      type: o.type !== undefined ? o.type : 3,
      str: o.str || '',
      diff: o.diff || '-',
      page: o.page || 0
    }, function (err, txt) {
      if (err) { cb(err, null); return; }
      var sections = String(txt).split('#');
      var rows = sections[0] ? sections[0].split('|') : [];
      var creators = _parseCreators(sections[1] || '');
      var listDiffMap = {
        '-1': { name: 'N/A', code: -1, demon: false },
        '0':  { name: 'Auto', code: 0, demon: false },
        '1':  { name: 'Easy', code: 1, demon: false },
        '2':  { name: 'Normal', code: 2, demon: false },
        '3':  { name: 'Hard', code: 3, demon: false },
        '4':  { name: 'Harder', code: 4, demon: false },
        '5':  { name: 'Insane', code: 5, demon: false },
        '6':  { name: 'Easy Demon', code: 6, demon: true, demonType: 3 },
        '7':  { name: 'Medium Demon', code: 6, demon: true, demonType: 4 },
        '8':  { name: 'Hard Demon', code: 6, demon: true, demonType: 0 },
        '9':  { name: 'Insane Demon', code: 6, demon: true, demonType: 5 },
        '10': { name: 'Extreme Demon', code: 6, demon: true, demonType: 6 }
      };
      var out = [];
      for (var i = 0; i < rows.length; i++) {
        if (!rows[i]) continue;
        var kv = _parseKV(rows[i]);
        var lvlIds = (kv['51'] && kv['51'].indexOf(',') !== -1) ? kv['51'].split(',') : (kv['51'] ? [kv['51']] : []);
        var dKey = String(kv['7'] !== undefined ? kv['7'] : '2');
        out.push({
          id: parseInt(kv['1'] || '0', 10),
          name: kv['2'] || 'Level List',
          author: (kv['50'] && kv['50'].indexOf(',') === -1) ? kv['50'] : (creators[kv['49']] || creators[kv['50']] || 'Player'),
          downloads: parseInt(kv['10'] || '0', 10),
          likes: parseInt(kv['14'] || '0', 10),
          levels: lvlIds,
          diamonds: parseInt(kv['55'] || '0', 10),
          countForReward: parseInt(kv['56'] || '0', 10),
          songName: lvlIds.length + ' Levels',
          diff: listDiffMap[dKey] || { name: 'Normal', code: 2, demon: false },
          lengthName: 'List'
        });
      }
      cb(null, out);
    });
  }

  /* GameLevelManager::getLeaderboardScores(LeaderboardType, LeaderboardStat) -> getGJScores20.php */
  function getScores(type, opts, cb) {
    if (typeof opts === 'function') { cb = opts; opts = {}; }
    var o = opts || {};
    var t = type || 'top';
    var cnt = o.count || (t === 'relative' ? 50 : 100);
    var stat = (t === 'creators') ? 0 : (parseInt(o.stat || 0, 10) || 0);
    var needAuth = (t === 'friends' || t === 'relative');
    var hasAuth = !!(needAuth && o.accountID && o.gjp2);

    function _parseScoreRows(raw) {
      var rows = raw.split('|');
      var out = [];
      for (var i = 0; i < rows.length; i++) {
        if (!rows[i]) continue;
        var kv = _parseKV(rows[i]);
        if (!kv['1'] && !kv['2']) continue;
        out.push({
          rank: parseInt(kv['6'] || (i + 1), 10) || (i + 1),
          name: kv['1'] || 'Player',
          playerId: parseInt(kv['2'] || '0', 10) || 0,
          stars: parseInt(kv['3'] || '0', 10) || 0,
          demons: parseInt(kv['4'] || '0', 10) || 0,
          cp: parseInt(kv['8'] || '0', 10) || 0,
          iconId: parseInt(kv['9'] || '1', 10) || 1,
          color1: parseInt(kv['10'] || '0', 10) || 0,
          color2: parseInt(kv['11'] || '3', 10) || 0,
          secretCoins: parseInt(kv['13'] || '0', 10) || 0,
          iconType: parseInt(kv['14'] || '0', 10) || 0,
          special: parseInt(kv['15'] || '0', 10) || 0,
          accountId: parseInt(kv['16'] || '0', 10) || 0,
          userCoins: parseInt(kv['17'] || '0', 10) || 0,
          diamonds: parseInt(kv['46'] || '0', 10) || 0,
          color3: (kv['51'] !== undefined && kv['51'] !== '') ? (parseInt(kv['51'], 10) || 0) : -1,
          moons: parseInt(kv['52'] || '0', 10) || 0,
          stat: stat
        });
      }
      return out;
    }

    function _runReq(useAuth) {
      var params = { type: t, count: cnt, stat: stat };
      if (useAuth) {
        params.accountID = o.accountID;
        params.gjp2 = o.gjp2;
      }
      _postWithSecret('getGJScores20.php', params, SECRET, function (err, txt) {
        if (err) { if (cb) cb(err, null); return; }
        var raw = String(txt || '').trim();
        if (!raw || raw === '-1' || raw === '-2') {
          /* Neu Global (relative) gui kem accountID/gjp2 bi -1 (chua co hang hoac session cu), tu dong thu lai khong kem auth */
          if (useAuth && t === 'relative') {
            _runReq(false);
            return;
          }
          if (cb) cb(null, []);
          return;
        }
        if (cb) cb(null, _parseScoreRows(raw));
      }, true);
    }

    _runReq(hasAuth);
  }

  function _b64DecodeStr(b64) {
    try {
      var s = String(b64 || '').replace(/-/g, '+').replace(/_/g, '/');
      while (s.length % 4 !== 0) s += '=';
      return decodeURIComponent(escape(atob(s)));
    } catch (e) {
      try { return atob(String(b64 || '')); } catch (e2) { return String(b64 || ''); }
    }
  }

  function _b64EncodeStr(str) {
    try {
      return btoa(unescape(encodeURIComponent(String(str || '')))).replace(/\+/g, '-').replace(/\//g, '_');
    } catch (e) {
      return btoa(String(str || ''));
    }
  }

  function getUserInfo(accountId, cb) {
    _post('getGJUserInfo20.php', { targetAccountID: accountId }, function (err, txt) {
      if (err) { if (cb) cb(err, null); return; }
      var kv = _parseKV(String(txt || '').split('#')[0]);
      if (!kv['1'] && !kv['16']) { if (cb) cb('Profile not found', null); return; }
      if (cb) cb(null, {
        userName: kv['1'] || 'Player',
        playerId: parseInt(kv['2'] || '0', 10) || 0,
        stars: parseInt(kv['3'] || '0', 10) || 0,
        demons: parseInt(kv['4'] || '0', 10) || 0,
        cp: parseInt(kv['8'] || '0', 10) || 0,
        color1: parseInt(kv['10'] || '0', 10) || 0,
        color2: parseInt(kv['11'] || '3', 10) || 0,
        secretCoins: parseInt(kv['13'] || '0', 10) || 0,
        accountId: parseInt(kv['16'] || accountId, 10) || 0,
        userCoins: parseInt(kv['17'] || '0', 10) || 0,
        messagesState: parseInt(kv['18'] || '0', 10) || 0,
        friendReqState: parseInt(kv['19'] || '0', 10) || 0,
        youtube: kv['20'] || '',
        accIcon: parseInt(kv['21'] || '1', 10) || 1,
        accShip: parseInt(kv['22'] || '1', 10) || 1,
        accBall: parseInt(kv['23'] || '1', 10) || 1,
        accBird: parseInt(kv['24'] || '1', 10) || 1,
        accDart: parseInt(kv['25'] || '1', 10) || 1,
        accRobot: parseInt(kv['26'] || '1', 10) || 1,
        accGlow: parseInt(kv['28'] || '0', 10) || 0,
        rank: parseInt(kv['30'] || '0', 10) || 0,
        accSpider: parseInt(kv['43'] || '1', 10) || 1,
        twitter: kv['44'] || '',
        twitch: kv['45'] || '',
        diamonds: parseInt(kv['46'] || '0', 10) || 0,
        modBadge: parseInt(kv['49'] || '0', 10) || 0,
        commentHistState: parseInt(kv['50'] || '0', 10) || 0,
        color3: (kv['51'] !== undefined && kv['51'] !== '') ? (parseInt(kv['51'], 10) || 0) : -1,
        moons: parseInt(kv['52'] || '0', 10) || 0,
        accSwing: parseInt(kv['53'] || '1', 10) || 1,
        accJetpack: parseInt(kv['54'] || '1', 10) || 1,
        discord: kv['58'] || '',
        instagram: kv['59'] || '',
        tiktok: kv['60'] || '',
        custom: kv['61'] || ''
      });
    });
  }

  /* GJAccountManager::updateAccountSettings -> updateGJAccSettings20.php (ACC_SECRET = Wmfv3899gc9) */
  function updateAccountSettings(accountId, gjp2, opts, cb) {
    var o = opts || {};
    _postWithSecret('updateGJAccSettings20.php', {
      accountID: accountId,
      gjp2: gjp2,
      mS: parseInt(o.msg || 0, 10) || 0,
      frS: parseInt(o.freq || 0, 10) || 0,
      cS: parseInt(o.comm || 0, 10) || 0,
      yt: String(o.yt || ''),
      twitter: String(o.tw || ''),
      twitch: String(o.twitch || ''),
      instagram: String(o.ig || ''),
      tiktok: String(o.tt || ''),
      discord: String(o.dc || ''),
      custom: String(o.custom || '')
    }, ACC_SECRET, function (err, txt) {
      if (err) { if (cb) cb(err, null); return; }
      var s = String(txt || '').trim();
      if (s === '1') { if (cb) cb(null, { ok: true }); }
      else { if (cb) cb('Update failed (' + (s || '-1') + ')', null); }
    }, true);
  }

  function getAccountComments(accountId, page, cb) {
    _postWithSecret('getGJAccountComments20.php', { accountID: accountId, page: page || 0 }, SECRET, function (err, txt) {
      if (err) { if (cb) cb(null, []); return; }
      var parts = String(txt || '').split('#');
      var raw = parts[0] || '';
      if (!raw || raw === '-1') { if (cb) cb(null, []); return; }
      var rows = raw.split('|');
      var out = [];
      for (var i = 0; i < rows.length; i++) {
        if (!rows[i]) continue;
        var sep = (rows[i].indexOf('~|~') !== -1) ? '~|~' : '~';
        var cp = rows[i].split(sep);
        var kv = {};
        for (var j = 0; j + 1 < cp.length; j += 2) kv[cp[j]] = cp[j + 1];
        out.push({
          text: _b64DecodeStr(kv['2'] || ''),
          likes: parseInt(kv['4'] || '0', 10) || 0,
          age: kv['9'] || ''
        });
      }
      if (parts[1]) {
        var pgInf = parts[1].split(':');
        out.total = parseInt(pgInf[0] || String(out.length), 10) || out.length;
      } else {
        out.total = out.length;
      }
      if (cb) cb(null, out);
    }, true);
  }

  function uploadAccountComment(accountId, gjp2, comment, cb) {
    _postWithSecret('uploadGJAccComment20.php', {
      accountID: accountId,
      gjp2: gjp2,
      comment: _b64EncodeStr(comment)
    }, SECRET, function (err, txt) {
      if (err) { if (cb) cb(err, null); return; }
      var s = String(txt || '').trim();
      if (s !== '-1' && s !== '') { if (cb) cb(null, { ok: true, id: s }); }
      else { if (cb) cb('Failed to post comment', null); }
    }, true);
  }

  function getMessages(accountId, gjp2, cb) {
    _postWithSecret('getGJMessages20.php', { accountID: accountId, gjp2: gjp2, page: 0 }, SECRET, function (err, txt) {
      if (err) { if (cb) cb(null, []); return; }
      var raw = String(txt || '').split('#')[0];
      if (!raw || raw === '-1' || raw === '-2') { if (cb) cb(null, []); return; }
      var rows = raw.split('|');
      var out = [];
      for (var i = 0; i < rows.length; i++) {
        if (!rows[i]) continue;
        var kv = _parseKV(rows[i]);
        out.push({
          id: kv['1'] || '',
          userName: kv['6'] || 'Player',
          subject: _b64DecodeStr(kv['4'] || ''),
          age: kv['7'] || ''
        });
      }
      if (cb) cb(null, out);
    }, true);
  }

  function getFriends(accountId, gjp2, cb) {
    _postWithSecret('getGJUserList20.php', { accountID: accountId, gjp2: gjp2, type: 0 }, SECRET, function (err, txt) {
      if (err) { if (cb) cb(null, []); return; }
      var raw = String(txt || '').split('#')[0];
      if (!raw || raw === '-1' || raw === '-2') { if (cb) cb(null, []); return; }
      var rows = raw.split('|');
      var out = [];
      for (var i = 0; i < rows.length; i++) {
        if (!rows[i]) continue;
        var kv = _parseKV(rows[i]);
        out.push({ userName: kv['1'] || 'Player', accountId: parseInt(kv['16'] || '0', 10) });
      }
      if (cb) cb(null, out);
    }, true);
  }

  function getFriendRequests(accountId, gjp2, cb) {
    _postWithSecret('getGJFriendRequests20.php', { accountID: accountId, gjp2: gjp2, page: 0 }, SECRET, function (err, txt) {
      if (err) { if (cb) cb(null, []); return; }
      var raw = String(txt || '').split('#')[0];
      if (!raw || raw === '-1' || raw === '-2') { if (cb) cb(null, []); return; }
      var rows = raw.split('|');
      var out = [];
      for (var i = 0; i < rows.length; i++) {
        if (!rows[i]) continue;
        var kv = _parseKV(rows[i]);
        out.push({
          userName: kv['1'] || 'Player',
          accountId: parseInt(kv['16'] || '0', 10),
          comment: _b64DecodeStr(kv['35'] || ''),
          age: kv['37'] || ''
        });
      }
      if (cb) cb(null, out);
    }, true);
  }

  function _xorCyclic(str, key) {
    var out = '';
    var kl = key.length;
    for (var i = 0; i < str.length; i++) {
      out += String.fromCharCode(str.charCodeAt(i) ^ key.charCodeAt(i % kl));
    }
    return out;
  }

  function _b64UrlEncRaw(str) {
    return btoa(str).replace(/\+/g, '-').replace(/\//g, '_');
  }

  function _b64UrlDecRaw(b64) {
    var s = String(b64 || '').replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4 !== 0) s += '=';
    return atob(s);
  }

  /* Quests (GameLevelManager::getGJChallenges -> getGJChallenges.php, XOR key '19847') */
  function getChallenges(cb) {
    var alpha = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    var r5 = '';
    for (var ri = 0; ri < 5; ri++) r5 += alpha.charAt(Math.floor(Math.random() * alpha.length));
    var chkNum = 10000 + Math.floor(Math.random() * 89999);
    var chk = r5 + _b64UrlEncRaw(_xorCyclic(String(chkNum), '19847'));
    _postWithSecret('getGJChallenges.php', {
      world: 0,
      gdl: 0,
      chk: chk
    }, SECRET, function (err, txt) {
      if (err || !txt) { if (cb) cb(err || 'Server error', null); return; }
      try {
        var raw = String(txt).trim().split('|')[0];
        if (!raw || raw === '-1' || raw.length <= 5) {
          if (cb) cb('Invalid quests response', null);
          return;
        }
        var dec = _xorCyclic(_b64UrlDecRaw(raw.slice(5)), '19847');
        var fields = dec.split(':');
        if (fields.length < 7) {
          if (cb) cb('Malformed quests payload', null);
          return;
        }
        var timeLeft = parseInt(fields[5] || '0', 10) || 0;
        var quests = [];
        for (var qi = 6; qi < fields.length && quests.length < 3; qi++) {
          var qp = String(fields[qi] || '').split(',');
          if (qp.length >= 5) {
            quests.push({
              id: parseInt(qp[0], 10) || (quests.length + 1),
              type: parseInt(qp[1], 10) || 1,
              goal: parseInt(qp[2], 10) || 100,
              reward: parseInt(qp[3], 10) || 5,
              name: qp.slice(4).join(',') || 'Quest'
            });
          }
        }
        if (cb) cb(null, { timeLeft: timeLeft, fetchedAt: Date.now(), quests: quests });
      } catch (eQ) {
        if (cb) cb('Failed to decode quests', null);
      }
    }, true);
  }

  return {
    searchLevels: searchLevels,
    downloadLevel: downloadLevel,
    resolveLevelAuthor: resolveLevelAuthor,
    updateSavedLevelAuthor: updateSavedLevelAuthor,
    getChallenges: getChallenges,
    getDailyLevel: getDailyLevel,
    getMapPacks: getMapPacks,
    getGauntlets: getGauntlets,
    getLevelLists: getLevelLists,
    getScores: getScores,
    getSavedLevels: getSavedLevels,
    getSongInfo: getSongInfo,
    downloadSong: downloadSong,
    cancelSongDownload: cancelSongDownload,
    deleteDownloadedSong: deleteDownloadedSong,
    getDownloadedSongUrl: getDownloadedSongUrl,
    getSongDownloadState: getSongDownloadState,
    ensureOnlineAtlas: ensureOnlineAtlas,
    loginAccount: loginAccount,
    registerAccount: registerAccount,
    getUserInfo: getUserInfo,
    updateAccountSettings: updateAccountSettings,
    getAccountComments: getAccountComments,
    uploadAccountComment: uploadAccountComment,
    getMessages: getMessages,
    getFriends: getFriends,
    getFriendRequests: getFriendRequests,
    applyHSV: _applyHSV,
    parseGDLevelToGeo: parseGDLevelToGeo
  };
})();
