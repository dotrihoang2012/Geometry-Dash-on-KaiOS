/* Object Pool for GC avoidance on KaiOS */
window.ObjectPool = {
  create: function (ctor, size) {
    var pool = [];
    var index = 0;

    for (var i = 0; i < size; i++) {
      pool[i] = ctor();
    }

    return {
      pool: pool,
      index: 0,

      acquire: function () {
        if (this.index < this.pool.length) {
          var obj = this.pool[this.index];
          this.index++;
          return obj;
        }
        /* Pool exhausted - fall back to allocation */
        return ctor();
      },

      releaseAll: function () {
        this.index = 0;
      }
    };
  }
};