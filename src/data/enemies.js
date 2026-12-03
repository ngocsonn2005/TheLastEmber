export const ENEMIES = {
  shadow_slime: {
    id: 'shadow_slime',
    name: 'Shadow Slime',
    row: 0,
    maxHp: 42,
    speed: 55,
    attack: 8,
    defense: 1,
    xp: 22,
    gold: [8, 16],
    detectionRange: 170,
    attackRange: 28,
    attackCooldown: 1200,
    aiType: 'melee',
    scale: 1,
    loot: [
      { itemId: 'health_potion', chance: 0.25 }
    ]
  },
  hollow_wolf: {
    id: 'hollow_wolf',
    name: 'Hollow Wolf',
    row: 1,
    maxHp: 62,
    speed: 105,
    attack: 12,
    defense: 2,
    xp: 35,
    gold: [12, 24],
    detectionRange: 220,
    attackRange: 34,
    attackCooldown: 1100,
    lungeSpeed: 210,
    aiType: 'lunge',
    scale: 1,
    loot: [
      { itemId: 'wolf_fang', chance: 0.65 },
      { itemId: 'stamina_tonic', chance: 0.2 }
    ]
  },
  fallen_knight: {
    id: 'fallen_knight',
    name: 'Fallen Knight',
    row: 2,
    maxHp: 115,
    speed: 68,
    attack: 18,
    defense: 6,
    xp: 60,
    gold: [22, 40],
    detectionRange: 195,
    attackRange: 36,
    attackCooldown: 1450,
    aiType: 'knight',
    scale: 1.1,
    loot: [
      { itemId: 'greater_potion', chance: 0.28 },
      { itemId: 'ash_relic', chance: 0.5 },
      { itemId: 'void_ring', chance: 0.14 }
    ]
  },
  cursed_archer: {
    id: 'cursed_archer',
    name: 'Cursed Archer',
    row: 3,
    maxHp: 58,
    speed: 74,
    attack: 14,
    defense: 2,
    xp: 44,
    gold: [15, 30],
    detectionRange: 250,
    attackRange: 185,
    keepDistance: 105,
    attackCooldown: 1800,
    aiType: 'ranged',
    scale: 1,
    loot: [
      { itemId: 'health_potion', chance: 0.25 }
    ]
  },
  alpha_wolf: {
    id: 'alpha_wolf',
    name: 'Alpha Stalker',
    row: 4,
    maxHp: 185,
    speed: 112,
    attack: 20,
    defense: 5,
    xp: 125,
    gold: [60, 90],
    detectionRange: 240,
    attackRange: 42,
    attackCooldown: 1050,
    lungeSpeed: 245,
    aiType: 'lunge',
    isMiniBoss: true,
    scale: 1.35,
    loot: [
      { itemId: 'ember_shard', chance: 1.0 },
      { itemId: 'wolf_fang', chance: 1.0 },
      { itemId: 'ember_blade', chance: 0.5 }
    ]
  }
};

export const BOSSES = {
  ember_guardian: {
    id: 'ember_guardian',
    name: 'Ember Guardian',
    subtitle: 'Warden of the Forgotten Shrine',
    row: 0,
    maxHp: 460,
    speed: 66,
    attack: 24,
    defense: 8,
    xp: 280,
    gold: 180,
    detectionRange: 300,
    attackRange: 54,
    loot: ['ember_shard', 'ancient_key', 'ember_plate']
  },
  hollow_king: {
    id: 'hollow_king',
    name: 'The Hollow King',
    subtitle: 'Sovereign of Shattered Flame',
    row: 1,
    maxHp: 820,
    speed: 82,
    attack: 30,
    defense: 10,
    xp: 600,
    gold: 500,
    detectionRange: 340,
    attackRange: 64,
    loot: ['hollow_core', 'hollow_greatsword']
  }
};
