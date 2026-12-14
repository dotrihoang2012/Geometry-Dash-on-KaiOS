MODE_REGISTRY[GC.MODE_CUBE] = {
  enter: function(s){ s.w = GC.PLAYER_SIZE; s.h = GC.PLAYER_SIZE; },
  jump: function(s){
    if (s.onGroundX) {
      var gDir = s.gravDir || 1;
      s.vy = GC.JUMP_VELOCITY * (s.mini ? 0.8 : 1.0) * gDir;
      s.onGroundX = false;
    }
  },
  hold: function(val, s){
    if (val && s.onGroundX) {
      var gDir = s.gravDir || 1;
      s.vy = GC.JUMP_VELOCITY * (s.mini ? 0.8 : 1.0) * gDir;
      s.onGroundX = false;
    }
  },
  update: function(){},
  noGravity: false,
  needsGround: true
};
