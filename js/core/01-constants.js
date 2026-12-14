window.GC = {
  CANVAS_W: 320, CANVAS_H: 240,

  FIXED_DT: 1000/60, MAX_FRAME_TIME: 250, MAX_TICKS_PER_FRAME: 12,

  PLAYER_X: 104, PLAYER_START_Y: 152, GROUND_Y: 174,
  JUMP_VELOCITY: -490, PLAYER_SIZE: 22,
  GRAVITY: 2160,

  SCROLL_SPEED_DEFAULT: 250,

  MODE_CUBE: 0, MODE_SHIP: 1, MODE_BALL: 2, MODE_UFO: 3,
  MODE_WAVE: 4, MODE_ROBOT: 5, MODE_SPIDER: 6,

  OBJ_BLOCK: 0, OBJ_SPIKE: 1, OBJ_PORTAL: 2,
  OBJ_JUMP_PAD: 3, OBJ_JUMP_ORB: 4, OBJ_GRAVITY_PAD: 5,
  OBJ_SPEED_CHANGE: 6, OBJ_MONSTER: 7, OBJ_COIN: 7, OBJ_SAW: 8, OBJ_SLOPE: 9,

  SCENE_LOADING: 'loading', SCENE_LEVEL: 'level', SCENE_MENU: 'menu', SCENE_SELECT: 'select', SCENE_TOWER: 'tower', SCENE_TOWER_INNER: 'towerinner', SCENE_PLATFORMER: 'platformer', SCENE_GARAGE: 'garage', SCENE_SHOP: 'shop', SCENE_CREATOR: 'creator', SCENE_MY_LEVELS: 'mylevels', SCENE_EDIT_LEVEL: 'editlevel', SCENE_EDITOR: 'editor', SCENE_SEARCH: 'search', SCENE_BROWSER: 'browser', SCENE_LEVEL_INFO: 'levelinfo', SCENE_PAUSE: 'pause', SCENE_DEAD: 'dead',

  /* Sprite atlas mapping — object type → sprite name in GJ_GameSheet */
  SP_BLOCK:     'block001_05_001.png',
  SP_SPIKE:     'spike_01_001.png',
  SP_SPIKE_ART: 'd_spikeart_01_001.png',
  SP_PORTAL:    'teleportRing_001.png',
  SP_JUMP_PAD:  'gravbump_01_001.png',
  SP_JUMP_ORB:  'gravJumpRing_01_001.png',
  SP_JUMP_ORB_GRAV: 'gravring_01_001.png',
  SP_SAW:       'sawblade_02_001.png',
  SP_FLOOR_LINE: 'floorLine_001.png',
  SP_SPIDER_RING: 'spiderRing_001.png',
  SP_SPIDER_BUMP: 'spiderBump_001.png',
  SP_CHAIN:     'chain_01_001.png',
  SP_BLOCK_COLOR: 'block001_05_color_001.png',
  SP_ORB_RING: 'gravJumpRing_01_extra_001.png',
  SP_BLOCK002:  'block002_01_001.png',
  SP_BLOCK003:  'block003_part01_001.png',
  SP_BLOCK005:  'block005_02_001.png',
  SP_ICE_SPIKE: 'iceSpike_01_001.png',
  SP_COLOR_SPIKE: 'colorSpike_01_001.png',
  SP_COLOR_SPIKE_C: 'colorSpike_01_color_001.png',
  SP_D_SMALL_BALL: 'd_small_ball_01_001.png',

  STORAGE_KEY_PROGRESS: 'gd_geodash',

  /* Colors */
  COLORS: {
    BG: [0, 18, 50], GROUND: [30, 30, 80],
    GROUND_LINE: [80, 80, 180],
    PLAYER_DEFAULT: [40, 255, 100], SPIKE: [255, 60, 60],
    BLOCK: [200, 200, 200], PORTAL: [80, 80, 255],
    JUMP_PAD: [255, 220, 40], JUMP_ORB: [40, 255, 200],
    HUD: [255, 255, 255]
  }
};
