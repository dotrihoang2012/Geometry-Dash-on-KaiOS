MODE_REGISTRY[GC.MODE_SPIDER] = {
  enter: function(s){ s.w = 22; s.h = 22; },
  jump: function(s){
    if (s.onGroundX) {
      s.gravDir = -(s.gravDir || 1);
      s.vy = 1400 * s.gravDir;
      s.onGroundX = false;
    }
  },
  update: function(){},
  noGravity: false,
  needsGround: true
};
