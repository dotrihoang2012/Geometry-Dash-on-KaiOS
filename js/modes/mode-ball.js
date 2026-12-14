MODE_REGISTRY[GC.MODE_BALL] = {
  enter: function(s){ s.w = 22; s.h = 22; },
  jump: function(s){
    if (s.onGroundX) {
      s.gravDir = -(s.gravDir || 1);
      s.vy = 165 * s.gravDir;
      s.onGroundX = false;
    }
  },
  /* Ball chi lon 1 lan moi lan bam */
  hold: function(){},
  /* GD goc: trong luc Ball nhe (~0.60x Cube = 1300) de nhay Orb & Pad THAP hon nhung XA hon */
  update: function(dt, s){
    var gDir = s.gravDir || 1;
    s.vy += 1300 * gDir * (dt / 1000);
    if (s.vy > 520) s.vy = 520;
    if (s.vy < -520) s.vy = -520;
  },
  noGravity: true,
  needsGround: true
};
