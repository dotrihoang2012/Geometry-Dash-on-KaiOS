MODE_REGISTRY[GC.MODE_ROBOT] = {
  enter: function(s){ s.w = 22; s.h = 22; s.holdTimer = 0; s.inJump = false; },
  jump: function(s){
    if (s.onGroundX) {
      var gDir = s.gravDir || 1;
      var mSc = s.mini ? 0.8 : 1.0;
      s.vy = -340 * mSc * gDir;
      s.holdTimer = 0;
      s.inJump = true;
      s.onGroundX = false;
    }
  },
  hold: function(val, s){
    s.holdActive = !!val;
    if (!val) s.inJump = false;
  },
  release: function(s){ s.inJump = false; s.holdActive = false; },
  update: function(dt, s){
    if (s.inJump && s.holdActive && s.holdTimer < 0.25) {
      var gDir = s.gravDir || 1;
      var mSc = s.mini ? 0.8 : 1.0;
      s.holdTimer += dt / 1000;
      s.vy = -480 * mSc * gDir;
    } else {
      s.inJump = false;
    }
  },
  noGravity: false,
  needsGround: true
};
