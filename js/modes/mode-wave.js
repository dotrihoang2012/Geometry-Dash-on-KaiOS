MODE_REGISTRY[GC.MODE_WAVE] = {
  enter: function(s){ s.w = 14; s.h = 14; },
  hold: function(val, s){ s.holdActive = !!val; },
  release: function(s){ s.holdActive = false; },
  update: function(dt, s){
    var gDir = s.gravDir || 1;
    var spd = (window.Camera && Camera.getSpeed) ? Camera.getSpeed() : GC.SCROLL_SPEED_DEFAULT;
    var wSpd = s.mini ? (spd * 2) : spd;
    s.vy = (s.holdActive ? -wSpd : wSpd) * gDir;
  },
  noGravity: true
};
