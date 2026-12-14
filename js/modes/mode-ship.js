MODE_REGISTRY[GC.MODE_SHIP] = {
  enter: function(s){ s.w = 24; s.h = 16; },
  hold: function(val, s){ s.holdActive = !!val; },
  release: function(s){ s.holdActive = false; },
  update: function(dt, s){
    var gDir = s.gravDir || 1;
    var mMul = s.mini ? 1.18 : 1.0;
    /* Gia toc mem hon de lai Ship dam tay, khong bi nhay qua */
    var acc = (s.holdActive ? (-980 * gDir) : (840 * gDir)) * mMul;
    s.vy += acc * (dt / 1000);
    var maxVy = s.mini ? 310 : 265;
    if (s.vy > maxVy) s.vy = maxVy;
    if (s.vy < -maxVy) s.vy = -maxVy;
  },
  noGravity: true
};
