/* Polyfills for KaiOS 2.5.x (Gecko ~Firefox 48) */

/* Object.assign */
if (typeof Object.assign !== 'function') {
  Object.assign = function (target) {
    if (target === undefined || target === null) {
      throw new TypeError('Cannot convert undefined or null to object');
    }
    var output = Object(target);
    for (var index = 1; index < arguments.length; index++) {
      var source = arguments[index];
      if (source !== undefined && source !== null) {
        for (var nextKey in source) {
          if (Object.prototype.hasOwnProperty.call(source, nextKey)) {
            output[nextKey] = source[nextKey];
          }
        }
      }
    }
    return output;
  };
}

/* Array.prototype.includes */
if (!Array.prototype.includes) {
  Array.prototype.includes = function (searchElement) {
    var O = Object(this);
    var len = parseInt(O.length, 10) || 0;
    if (len === 0) { return false; }
    var n = parseInt(arguments[1], 10) || 0;
    var k;
    if (n >= 0) { k = n; } else {
      k = len + n;
      if (k < 0) { k = 0; }
    }
    while (k < len) {
      var currentElement = O[k];
      if (searchElement === currentElement ||
          (searchElement !== searchElement && currentElement !== currentElement)) {
        return true;
      }
      k++;
    }
    return false;
  };
}

/* String.prototype.includes */
if (!String.prototype.includes) {
  String.prototype.includes = function (search, start) {
    if (typeof start !== 'number') { start = 0; }
    if (start + search.length > this.length) { return false; }
    return this.indexOf(search, start) !== -1;
  };
}

/* Array.prototype.find */
if (!Array.prototype.find) {
  Array.prototype.find = function (predicate) {
    if (this === null) { throw new TypeError('Array.prototype.find called on null or undefined'); }
    if (typeof predicate !== 'function') { throw new TypeError('predicate must be a function'); }
    var list = Object(this);
    var length = parseInt(list.length, 10) || 0;
    var thisArg = arguments[1];
    for (var i = 0; i < length; i++) {
      if (predicate.call(thisArg, list[i], i, list)) { return list[i]; }
    }
    return undefined;
  };
}

/* Array.prototype.findIndex */
if (!Array.prototype.findIndex) {
  Array.prototype.findIndex = function (predicate) {
    if (this === null) { throw new TypeError('Array.prototype.findIndex called on null or undefined'); }
    if (typeof predicate !== 'function') { throw new TypeError('predicate must be a function'); }
    var list = Object(this);
    var length = this.length || 0;
    var thisArg = arguments[1];
    for (var i = 0; i < length; i++) {
      if (predicate.call(thisArg, list[i], i, list)) { return i; }
    }
    return -1;
  };
}

/* Simple Promise polyfill (minimal implementation for asset loading) */
if (typeof Promise === 'undefined') {
  window.Promise = function (executor) {
    var self = this;
    self.state = 'pending';
    self.value = undefined;
    self.deferred = [];

    function resolve(value) {
      if (self.state !== 'pending') { return; }
      self.state = 'resolved';
      self.value = value;
      for (var i = 0; i < self.deferred.length; i++) {
        self.deferred[i].thenResolved(value);
      }
    }

    function reject(reason) {
      if (self.state !== 'pending') { return; }
      self.state = 'rejected';
      self.value = reason;
      for (var i = 0; i < self.deferred.length; i++) {
        self.deferred[i].thenRejected(reason);
      }
    }

    try {
      executor(resolve, reject);
    } catch (e) {
      reject(e);
    }
  };

  Promise.prototype.then = function (onResolved, onRejected) {
    var self = this;
    var promise = new Promise(function () {});
    var deferred = {
      thenResolved: function (value) {
        if (typeof onResolved === 'function') {
          try {
            var result = onResolved(value);
            if (result && typeof result.then === 'function') {
              result.then(function (v) { promise._resolve(v); }, function (e) { promise._reject(e); });
            } else {
              promise._resolve(result);
            }
          } catch (e) {
            promise._reject(e);
          }
        } else {
          promise._resolve(value);
        }
      },
      thenRejected: function (reason) {
        if (typeof onRejected === 'function') {
          try {
            var result = onRejected(reason);
            if (result && typeof result.then === 'function') {
              result.then(function (v) { promise._resolve(v); }, function (e) { promise._reject(e); });
            } else {
              promise._resolve(result);
            }
          } catch (e) {
            promise._reject(e);
          }
        } else {
          promise._reject(reason);
        }
      }
    };

    if (self.state === 'pending') {
      self.deferred.push(deferred);
    } else if (self.state === 'resolved') {
      deferred.thenResolved(self.value);
    } else {
      deferred.thenRejected(self.value);
    }
    return promise;
  };

  Promise.prototype.resolve = function (value) {
    var self = this;
    if (self.state !== 'pending') { return; }
    self.state = 'resolved';
    self.value = value;
    for (var i = 0; i < self.deferred.length; i++) {
      self.deferred[i].thenResolved(value);
    }
  };

  Promise.prototype._reject = function (reason) {
    var self = this;
    if (self.state !== 'pending') { return; }
    self.state = 'rejected';
    self.value = reason;
    for (var i = 0; i < self.deferred.length; i++) {
      self.deferred[i].thenRejected(reason);
    }
  };
}
