import { TILES, ZONES } from '../utils/constants.js';

function createGrid(w, h, fillTile) {
  return Array.from({ length: h }, () => Array(w).fill(fillTile));
}

function paintRect(grid, x, y, w, h, tile) {
  for (let py = y; py < y + h; py++) {
    for (let px = x; px < x + w; px++) {
      if (py >= 0 && py < grid.length && px >= 0 && px < grid[0].length) {
        grid[py][px] = tile;
      }
    }
  }
}

/**
 * Applies organic edge/shoreline transition tiles and subtle ground variety
 * so maps never look like monotonous flat squares.
 */
function applyMapTransitions(grid, zoneId) {
  const h = grid.length;
  const w = grid[0].length;
  const src = grid.map((row) => [...row]);
  const at = (x, y) => (y >= 0 && y < h && x >= 0 && x < w ? src[y][x] : null);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = src[y][x];
      const n = at(x, y - 1);
      const s = at(x, y + 1);
      const l = at(x - 1, y);
      const r = at(x + 1, y);

      if (t === TILES.WATER) {
        const isCursed = zoneId === ZONES.WOODS;
        if (n === TILES.GRASS || n === TILES.CURSED_GRASS || n === TILES.FLOWER_GRASS) {
          grid[y][x] = isCursed ? TILES.CURSED_WATER_TOP : TILES.WATER_TOP;
        } else if (s === TILES.GRASS || s === TILES.CURSED_GRASS || s === TILES.FLOWER_GRASS) {
          grid[y][x] = isCursed ? TILES.CURSED_WATER_BOTTOM : TILES.WATER_BOTTOM;
        } else if (l === TILES.GRASS || l === TILES.CURSED_GRASS || l === TILES.FLOWER_GRASS) {
          grid[y][x] = isCursed ? TILES.CURSED_WATER_LEFT : TILES.WATER_LEFT;
        } else if (r === TILES.GRASS || r === TILES.CURSED_GRASS || r === TILES.FLOWER_GRASS) {
          grid[y][x] = isCursed ? TILES.CURSED_WATER_RIGHT : TILES.WATER_RIGHT;
        }
      } else if (t === TILES.LAVA) {
        if (n === TILES.OBSIDIAN_FLOOR || n === TILES.CARPET) grid[y][x] = TILES.LAVA_TOP;
        else if (s === TILES.OBSIDIAN_FLOOR || s === TILES.CARPET) grid[y][x] = TILES.LAVA_BOTTOM;
        else if (l === TILES.OBSIDIAN_FLOOR || l === TILES.CARPET) grid[y][x] = TILES.LAVA_LEFT;
        else if (r === TILES.OBSIDIAN_FLOOR || r === TILES.CARPET) grid[y][x] = TILES.LAVA_RIGHT;
      } else if (t === TILES.DIRT) {
        const isCursed = zoneId === ZONES.WOODS;
        const grassTile = isCursed ? TILES.CURSED_GRASS : TILES.GRASS;
        if (n === grassTile) grid[y][x] = isCursed ? TILES.CURSED_DIRT_TOP : TILES.DIRT_TOP;
        else if (s === grassTile) grid[y][x] = isCursed ? TILES.CURSED_DIRT_BOTTOM : TILES.DIRT_BOTTOM;
        else if (l === grassTile) grid[y][x] = isCursed ? TILES.CURSED_DIRT_LEFT : TILES.DIRT_LEFT;
        else if (r === grassTile) grid[y][x] = isCursed ? TILES.CURSED_DIRT_RIGHT : TILES.DIRT_RIGHT;
        else if ((x * 7 + y * 13) % 5 === 0) grid[y][x] = TILES.WORN_DIRT;
      } else if (t === TILES.GRASS && (x * 11 + y * 17) % 9 === 0) {
        grid[y][x] = TILES.CLOVER_GRASS;
      } else if (t === TILES.CURSED_GRASS && (x * 13 + y * 19) % 11 === 0) {
        grid[y][x] = TILES.VIOLET_BLOOM;
      } else if (t === TILES.MOSSY_FLOOR && n === TILES.DUNGEON_FLOOR) {
        grid[y][x] = TILES.MOSS_EDGE_TOP;
      } else if (t === TILES.MOSSY_FLOOR && s === TILES.DUNGEON_FLOOR) {
        grid[y][x] = TILES.MOSS_EDGE_BOTTOM;
      } else if (t === TILES.DUNGEON_FLOOR) {
        if ((x * 5 + y * 9) % 7 === 0) grid[y][x] = TILES.CRACKED_FLOOR;
        else if ((x * 3 + y * 11) % 11 === 0) grid[y][x] = TILES.WEATHERED_FLOOR;
      } else if (t === TILES.OBSIDIAN_FLOOR && (x * 7 + y * 5) % 8 === 0) {
        grid[y][x] = TILES.DARK_CRACK;
      }
    }
  }
}

export function buildVillage() {
  const w = 30;
  const h = 22;
  const g = createGrid(w, h, TILES.GRASS);

  paintRect(g, 0, 0, w, 2, TILES.TREE);
  paintRect(g, 0, h - 2, w, 2, TILES.TREE);
  paintRect(g, 0, 0, 2, h, TILES.TREE);
  paintRect(g, w - 2, 0, 2, h, TILES.TREE);

  [[4, 4], [5, 5], [10, 4], [21, 5], [22, 6], [6, 15], [7, 16], [19, 16], [23, 15]].forEach(([fx, fy]) => {
    g[fy][fx] = TILES.FLOWER_GRASS;
  });

  paintRect(g, 10, 8, 9, 6, TILES.COBBLE);
  paintRect(g, 6, 7, 2, 4, TILES.DIRT);
  paintRect(g, 13, 6, 2, 3, TILES.DIRT);
  paintRect(g, 20, 7, 2, 5, TILES.DIRT);
  paintRect(g, 18, 10, 12, 3, TILES.DIRT);
  paintRect(g, 9, 14, 3, 4, TILES.DIRT);

  paintRect(g, 21, 14, 6, 5, TILES.WATER);
  paintRect(g, 20, 16, 4, 1, TILES.BRIDGE);
  g[16][24] = TILES.GRASS;

  paintRect(g, 2, 17, 5, 3, TILES.FLOWER_GRASS);
  applyMapTransitions(g, ZONES.VILLAGE);

  const envObjects = [
    { tex: 'houses', frame: 1, x: 6.5, y: 5.4, solid: true, bodyW: 72, bodyH: 38, scale: 1 },
    { tex: 'houses', frame: 0, x: 13.5, y: 4.8, solid: true, bodyW: 78, bodyH: 42, scale: 1 },
    { tex: 'houses', frame: 2, x: 21.0, y: 5.4, solid: true, bodyW: 72, bodyH: 38, scale: 1 },
    { tex: 'houses', frame: 0, x: 6.5, y: 14.4, solid: true, bodyW: 72, bodyH: 38, scale: 1 },
    { frame: 6, x: 17.5, y: 14.5, solid: true, bodyW: 28, bodyH: 20, scale: 1 },
    { frame: 10, x: 3.5, y: 6.5, solid: false, scale: 1 },
    { frame: 10, x: 24.5, y: 6.5, solid: false, scale: 1 },
    { frame: 10, x: 4.5, y: 13.5, solid: false, scale: 1 },
    { frame: 10, x: 22.5, y: 18.5, solid: false, scale: 1 },
    { frame: 7, x: 25.0, y: 8.8, solid: true, bodyW: 28, bodyH: 16, scale: 1 },
    { frame: 7, x: 25.0, y: 13.2, solid: true, bodyW: 28, bodyH: 16, scale: 1 }
  ];

  for (let tx = 1; tx < w - 1; tx += 2) {
    envObjects.push({ frame: tx % 4 === 0 ? 3 : 1, x: tx + 0.5, y: 1.5, solid: false, scale: 1 });
    envObjects.push({ frame: tx % 4 === 0 ? 0 : 1, x: tx + 0.5, y: h - 0.5, solid: false, scale: 1 });
  }
  for (let ty = 3; ty < h - 2; ty += 2) {
    envObjects.push({ frame: 1, x: 1.2, y: ty, solid: false, scale: 1 });
    if (ty < 9 || ty > 13) {
      envObjects.push({ frame: 1, x: w - 1.2, y: ty, solid: false, scale: 1 });
    }
  }

  return {
    id: ZONES.VILLAGE,
    width: w,
    height: h,
    tiles: g,
    envObjects,
    ambientColor: 0x161224,
    ambientAlpha: 0.08,
    spawnDefault: { x: 13, y: 12 },
    portals: [
      { x: 28, y: 11, targetZone: ZONES.WOODS, targetX: 2, targetY: 11, label: 'Whispering Woods ->' }
    ],
    bonfires: [{ id: 'bf_village', x: 14, y: 11, lit: true }],
    npcs: [
      { id: 'elder_rowan', x: 14, y: 8, frameRow: 0 },
      { id: 'blacksmith', x: 7, y: 9, frameRow: 1 },
      { id: 'merchant', x: 11, y: 15, frameRow: 2 },
      { id: 'village_guard', x: 25, y: 10, frameRow: 3 },
      { id: 'mysterious_wanderer', x: 4, y: 18, frameRow: 4 }
    ],
    props: [
      { type: 'quest_board', x: 17, y: 9, dialogueId: 'quest_board' },
      { type: 'lore', x: 11, y: 9, dialogueId: 'lore_village' },
      { type: 'barrel', x: 5, y: 8 },
      { type: 'crate', x: 9, y: 7 },
      { type: 'brazier', x: 10, y: 8 },
      { type: 'brazier', x: 18, y: 8 }
    ],
    chests: [{ id: 'chest_village_1', x: 3, y: 18, gold: 35, items: ['health_potion', 'iron_sword'] }],
    enemies: [],
    boss: null
  };
}

export function buildWoods() {
  const w = 38;
  const h = 26;
  const g = createGrid(w, h, TILES.CURSED_GRASS);

  paintRect(g, 0, 0, w, 2, TILES.CURSED_TREE);
  paintRect(g, 0, h - 2, w, 2, TILES.CURSED_TREE);
  paintRect(g, 0, 0, 2, h, TILES.CURSED_TREE);
  paintRect(g, w - 2, 0, 2, h, TILES.CURSED_TREE);

  paintRect(g, 0, 10, 3, 3, TILES.DIRT);
  paintRect(g, 2, 10, 15, 3, TILES.DIRT);
  paintRect(g, 19, 11, 14, 3, TILES.DIRT);
  paintRect(g, 26, 4, 3, 18, TILES.DIRT);
  paintRect(g, 27, 3, 9, 3, TILES.DIRT);
  paintRect(g, 26, 15, 8, 5, TILES.DIRT);

  paintRect(g, 17, 2, 2, h - 4, TILES.WATER);
  paintRect(g, 16, 11, 4, 2, TILES.BRIDGE);
  paintRect(g, 16, 5, 4, 2, TILES.BRIDGE);

  const treeClusters = [
    [6, 4, 3, 3], [11, 3, 3, 3], [5, 16, 4, 3], [12, 17, 3, 3],
    [21, 7, 3, 2], [22, 17, 3, 3], [32, 9, 3, 3], [8, 21, 4, 2]
  ];
  const envObjects = [];
  treeClusters.forEach(([tx, ty, tw, th]) => {
    paintRect(g, tx, ty, tw, th, TILES.CURSED_TREE);
    for (let cy = ty; cy < ty + th; cy += 1.5) {
      for (let cx = tx; cx < tx + tw; cx += 1.5) {
        envObjects.push({ frame: Math.floor(cx + cy) % 2 === 0 ? 2 : 1, x: cx + 0.6, y: cy + 0.8, solid: false, scale: 1 });
      }
    }
  });

  for (let tx = 1; tx < w - 1; tx += 2) {
    envObjects.push({ frame: 2, x: tx + 0.5, y: 1.5, solid: false, scale: 1 });
    envObjects.push({ frame: 2, x: tx + 0.5, y: h - 0.5, solid: false, scale: 1 });
  }
  for (let ty = 3; ty < h - 2; ty += 2) {
    if (ty < 10 || ty > 12) envObjects.push({ frame: 2, x: 1.2, y: ty, solid: false, scale: 1 });
    envObjects.push({ frame: 2, x: w - 1.2, y: ty, solid: false, scale: 1 });
  }

  paintRect(g, 4, 3, 12, 4, TILES.FLOWER_GRASS);
  paintRect(g, 12, 5, 5, 2, TILES.DIRT);

  applyMapTransitions(g, ZONES.WOODS);

  [[9, 9], [14, 14], [24, 10], [29, 13], [33, 20], [7, 14]].forEach(([rx, ry]) => {
    envObjects.push({ frame: 7, x: rx + 0.5, y: ry + 0.6, solid: true, bodyW: 24, bodyH: 16, scale: 1 });
  });
  [[4, 9], [15, 8], [21, 15], [30, 8], [10, 14]].forEach(([bx, by]) => {
    envObjects.push({ frame: 10, x: bx + 0.5, y: by + 0.6, solid: false, scale: 1 });
  });
  envObjects.push({ frame: 4, x: 35.5, y: 4.3, solid: false, scale: 1 });

  return {
    id: ZONES.WOODS,
    width: w,
    height: h,
    tiles: g,
    envObjects,
    ambientColor: 0x0b1a1d,
    ambientAlpha: 0.16,
    spawnDefault: { x: 3, y: 11 },
    portals: [
      { x: 1, y: 11, targetZone: ZONES.VILLAGE, targetX: 27, targetY: 11, label: '<- Ashenfall Village' },
      { x: 35, y: 4, targetZone: ZONES.RUINS, targetX: 16, targetY: 24, label: 'Forgotten Ruins ->' }
    ],
    bonfires: [{ id: 'bf_woods', x: 21, y: 11, lit: false }],
    npcs: [],
    props: [
      { type: 'lore', x: 7, y: 4, dialogueId: 'lore_woods_scout' },
      { type: 'brazier', x: 33, y: 3 },
      { type: 'brazier', x: 33, y: 5 }
    ],
    chests: [
      { id: 'chest_woods_secret', x: 5, y: 4, gold: 65, items: ['ember_blade', 'stamina_tonic'] },
      { id: 'chest_woods_east', x: 34, y: 21, gold: 50, items: ['greater_potion', 'ember_ring'] }
    ],
    enemies: [
      { type: 'shadow_slime', x: 8, y: 11 },
      { type: 'shadow_slime', x: 12, y: 14 },
      { type: 'hollow_wolf', x: 13, y: 7 },
      { type: 'hollow_wolf', x: 24, y: 8 },
      { type: 'hollow_wolf', x: 23, y: 15 },
      { type: 'hollow_wolf', x: 28, y: 21 },
      { type: 'cursed_archer', x: 14, y: 4 },
      { type: 'cursed_archer', x: 29, y: 7 },
      { type: 'alpha_wolf', x: 31, y: 17 }
    ],
    boss: null
  };
}

export function buildRuins() {
  const w = 34;
  const h = 28;
  const g = createGrid(w, h, TILES.DUNGEON_FLOOR);

  paintRect(g, 0, 0, w, 2, TILES.DUNGEON_WALL);
  paintRect(g, 0, h - 2, w, 2, TILES.DUNGEON_WALL);
  paintRect(g, 0, 0, 2, h, TILES.DUNGEON_WALL);
  paintRect(g, w - 2, 0, 2, h, TILES.DUNGEON_WALL);

  // Sanctum divider wall + gated archway
  paintRect(g, 2, 9, 13, 2, TILES.DUNGEON_WALL);
  paintRect(g, 19, 9, 13, 2, TILES.DUNGEON_WALL);
  paintRect(g, 15, 9, 4, 2, TILES.MOSSY_FLOOR);

  // Side temple wings with door openings
  paintRect(g, 9, 12, 2, 10, TILES.DUNGEON_WALL);
  paintRect(g, 9, 16, 2, 3, TILES.MOSSY_FLOOR);
  paintRect(g, 23, 12, 2, 10, TILES.DUNGEON_WALL);
  paintRect(g, 23, 16, 2, 3, TILES.MOSSY_FLOOR);

  paintRect(g, 14, 11, 6, 15, TILES.MOSSY_FLOOR);
  paintRect(g, 15, 3, 4, 6, TILES.CARPET);
  paintRect(g, 4, 13, 4, 8, TILES.MOSSY_FLOOR);
  paintRect(g, 26, 13, 4, 8, TILES.MOSSY_FLOOR);
  paintRect(g, 3, 22, 5, 3, TILES.MOSSY_FLOOR);
  paintRect(g, 26, 22, 5, 3, TILES.MOSSY_FLOOR);

  applyMapTransitions(g, ZONES.RUINS);

  const envObjects = [];
  // Temple pillars along main nave, boss hall & side chambers
  [[13, 14], [20, 14], [13, 20], [20, 20], [11, 5], [22, 5], [3, 12], [7, 12], [26, 12], [30, 12]].forEach(([px, py]) => {
    envObjects.push({ frame: 5, x: px + 0.5, y: py + 0.7, solid: true, bodyW: 22, bodyH: 18, scale: 1 });
  });
  // Ancient shrines at twin rune chambers & boss altar
  [[5, 13], [28, 13], [16.5, 2.6]].forEach(([sx, sy]) => {
    envObjects.push({ frame: 8, x: sx + 0.5, y: sy + 0.6, solid: true, bodyW: 28, bodyH: 18, scale: 1 });
  });
  // Ruined Stone Archways
  envObjects.push({ frame: 4, x: 16.5, y: 10.6, solid: false, scale: 1 });
  envObjects.push({ frame: 4, x: 16.5, y: 24.4, solid: false, scale: 1 });
  // Crimson Banners flanking sanctum entrance and guardian hall
  [[13.5, 11.2], [19.5, 11.2], [10.5, 3.2], [22.5, 3.2]].forEach(([bx, by]) => {
    envObjects.push({ frame: 9, x: bx, y: by, solid: false, scale: 1 });
  });
  // Mossy Ruin Rocks & Boulders for architectural depth
  [[3, 21], [8, 23], [25, 23], [30, 21], [12, 23], [21, 23], [4, 4], [29, 4]].forEach(([rx, ry]) => {
    envObjects.push({ frame: 11, x: rx + 0.5, y: ry + 0.6, solid: true, bodyW: 24, bodyH: 16, scale: 1 });
  });

  return {
    id: ZONES.RUINS,
    width: w,
    height: h,
    tiles: g,
    envObjects,
    ambientColor: 0x0d0f1e,
    ambientAlpha: 0.2,
    spawnDefault: { x: 16, y: 24 },
    portals: [
      { x: 16, y: 25, targetZone: ZONES.WOODS, targetX: 34, targetY: 5, label: '<- Whispering Woods' },
      {
        x: 16,
        y: 2,
        targetZone: ZONES.SANCTUARY,
        targetX: 15,
        targetY: 25,
        label: 'Ember Sanctuary ->',
        requiresFlag: 'boss_ember_guardian_defeated'
      }
    ],
    bonfires: [{ id: 'bf_ruins', x: 16, y: 22, lit: false }],
    npcs: [],
    props: [
      { type: 'lore', x: 14, y: 21, dialogueId: 'lore_ruins' },
      { type: 'brazier', x: 14, y: 11 },
      { type: 'brazier', x: 19, y: 11 },
      { type: 'brazier', x: 12, y: 3 },
      { type: 'brazier', x: 21, y: 3 },
      { type: 'barrel', x: 3, y: 24 },
      { type: 'crate', x: 30, y: 24 }
    ],
    switches: [
      { id: 'ruins_rune_west', x: 5, y: 15 },
      { id: 'ruins_rune_east', x: 28, y: 15 }
    ],
    lockedGate: {
      flag: 'ruins_gate_open',
      tiles: [
        { x: 15, y: 10 },
        { x: 16, y: 10 },
        { x: 17, y: 10 },
        { x: 18, y: 10 }
      ]
    },
    traps: [
      { x: 11, y: 17 },
      { x: 12, y: 17 },
      { x: 21, y: 17 },
      { x: 22, y: 17 },
      { x: 5, y: 18 },
      { x: 28, y: 18 }
    ],
    chests: [
      { id: 'chest_ruins_sw', x: 4, y: 23, gold: 90, items: ['cyan_amulet', 'greater_potion'] },
      { id: 'chest_ruins_east', x: 29, y: 19, gold: 80, items: ['ember_shard', 'stamina_tonic'] },
      { id: 'chest_ruins_se', x: 28, y: 23, gold: 75, items: ['amber_charm', 'greater_potion'] }
    ],
    enemies: [
      { type: 'shadow_slime', x: 16, y: 16 },
      { type: 'shadow_slime', x: 15, y: 19 },
      { type: 'fallen_knight', x: 6, y: 16 },
      { type: 'cursed_archer', x: 4, y: 15 },
      { type: 'fallen_knight', x: 27, y: 16 },
      { type: 'cursed_archer', x: 29, y: 15 },
      { type: 'fallen_knight', x: 16, y: 12 },
      { type: 'fallen_knight', x: 28, y: 22 }
    ],
    boss: { type: 'ember_guardian', x: 16, y: 5, flag: 'boss_ember_guardian_defeated' }
  };
}

export function buildSanctuary() {
  const w = 30;
  const h = 28;
  const g = createGrid(w, h, TILES.OBSIDIAN_FLOOR);

  paintRect(g, 0, 0, w, 2, TILES.SANCTUARY_WALL);
  paintRect(g, 0, h - 2, w, 2, TILES.SANCTUARY_WALL);
  paintRect(g, 0, 0, 2, h, TILES.SANCTUARY_WALL);
  paintRect(g, w - 2, 0, 2, h, TILES.SANCTUARY_WALL);

  // Carve walkable entrance floor up to y=26 (portal at 15,26 is on OBSIDIAN_FLOOR, wall at y=27!)
  paintRect(g, 13, 25, 4, 2, TILES.OBSIDIAN_FLOOR);

  // Lava moats in outer courtyard
  paintRect(g, 2, 18, 8, 7, TILES.LAVA);
  paintRect(g, 20, 18, 8, 7, TILES.LAVA);
  // Bridges to outer side alcoves
  paintRect(g, 9, 20, 4, 2, TILES.BRIDGE);
  paintRect(g, 17, 20, 4, 2, TILES.BRIDGE);
  paintRect(g, 3, 19, 6, 4, TILES.OBSIDIAN_FLOOR);
  paintRect(g, 21, 19, 6, 4, TILES.OBSIDIAN_FLOOR);

  // Central grand approach & crimson altar carpet
  paintRect(g, 13, 15, 4, 10, TILES.OBSIDIAN_FLOOR);
  paintRect(g, 14, 4, 2, 22, TILES.CARPET);

  // Circular arcane rune arena for The Hollow King
  for (let y = 3; y <= 13; y++) {
    for (let x = 8; x <= 21; x++) {
      const d = Math.hypot(x - 14.5, y - 8.5);
      if (d <= 5.2 && d >= 3.2) {
        g[y][x] = TILES.RUNE_FLOOR;
      }
    }
  }

  paintRect(g, 2, 2, 4, 4, TILES.LAVA);
  paintRect(g, 24, 2, 4, 4, TILES.LAVA);

  applyMapTransitions(g, ZONES.SANCTUARY);

  const envObjects = [];
  // Obsidian Pillars around the Boss Arena & Approach
  [[7, 4], [22, 4], [7, 13], [22, 13], [11, 16], [18, 16], [11, 23], [18, 23]].forEach(([px, py]) => {
    envObjects.push({ frame: 5, x: px + 0.5, y: py + 0.7, solid: true, bodyW: 22, bodyH: 18, scale: 1 });
  });
  // Ancient Shrines & Archway
  envObjects.push({ frame: 4, x: 15.0, y: 15.5, solid: false, scale: 1 });
  envObjects.push({ frame: 8, x: 15.0, y: 2.8, solid: true, bodyW: 28, bodyH: 18, scale: 1 });
  // Crimson Banners
  [[12.5, 16.2], [17.5, 16.2], [8.5, 3.2], [21.5, 3.2], [4.5, 18.8], [24.5, 18.8]].forEach(([bx, by]) => {
    envObjects.push({ frame: 9, x: bx, y: by, solid: false, scale: 1 });
  });
  // Obsidian Boulders & Ruin Rocks
  [[3, 10], [26, 10], [3, 14], [26, 14], [6, 22], [23, 22]].forEach(([rx, ry]) => {
    envObjects.push({ frame: 11, x: rx + 0.5, y: ry + 0.6, solid: true, bodyW: 24, bodyH: 16, scale: 1 });
  });

  return {
    id: ZONES.SANCTUARY,
    width: w,
    height: h,
    tiles: g,
    envObjects,
    ambientColor: 0x180929,
    ambientAlpha: 0.16,
    spawnDefault: { x: 15, y: 24 },
    portals: [
      { x: 15, y: 26, targetZone: ZONES.RUINS, targetX: 16, targetY: 4, label: '<- Forgotten Ruins' }
    ],
    bonfires: [{ id: 'bf_sanctuary', x: 15, y: 17, lit: false }],
    npcs: [],
    props: [
      { type: 'lore', x: 13, y: 19, dialogueId: 'lore_sanctuary' },
      { type: 'brazier', x: 12, y: 15 },
      { type: 'brazier', x: 17, y: 15 },
      { type: 'brazier', x: 9, y: 6 },
      { type: 'brazier', x: 20, y: 6 },
      { type: 'brazier', x: 13, y: 25 },
      { type: 'brazier', x: 17, y: 25 }
    ],
    traps: [
      { x: 14, y: 22 },
      { x: 16, y: 22 }
    ],
    chests: [
      { id: 'chest_sanctuary', x: 5, y: 20, gold: 150, items: ['greater_potion', 'greater_potion', 'void_ring'] },
      { id: 'chest_sanctuary_east', x: 24, y: 20, gold: 120, items: ['stamina_tonic', 'ember_plate'] }
    ],
    enemies: [
      { type: 'fallen_knight', x: 15, y: 21 },
      { type: 'cursed_archer', x: 5, y: 21 },
      { type: 'cursed_archer', x: 24, y: 21 },
      { type: 'fallen_knight', x: 7, y: 20 },
      { type: 'shadow_slime', x: 22, y: 20 }
    ],
    boss: { type: 'hollow_king', x: 15, y: 7, flag: 'boss_hollow_king_defeated' }
  };
}

export const WORLD_MAPS = {
  [ZONES.VILLAGE]: buildVillage(),
  [ZONES.WOODS]: buildWoods(),
  [ZONES.RUINS]: buildRuins(),
  [ZONES.SANCTUARY]: buildSanctuary()
};
