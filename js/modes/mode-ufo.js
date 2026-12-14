MODE_REGISTRY[GC.MODE_UFO] = {
  enter: function(s){ s.w = 22; s.h = 18; },
  jump: function(s){
    var gDir = s.gravDir || 1;
    s.vy = -315 * (s.mini ? 0.82 : 1.0) * gDir;
    s.onGroundX = false;
  },
  /* UFO trong luc nhe hon Cube (~0.62x) de roi em, khong bi rot nhanh */
  update: function(dt, s){
    var gDir = s.gravDir || 1;
    s.vy += 1320 * gDir * (dt / 1000);
    if (s.vy > 380) s.vy = 380;
    if (s.vy < -380) s.vy = -380;
  },
  noGravity: true
};
