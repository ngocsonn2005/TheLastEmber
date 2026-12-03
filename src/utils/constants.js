export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;
export const TILE_SIZE = 32;

export const ZONES = {
  VILLAGE: 'village',
  WOODS: 'woods',
  RUINS: 'ruins',
  SANCTUARY: 'sanctuary'
};

export const ZONE_NAMES = {
  [ZONES.VILLAGE]: 'Ashenfall Village',
  [ZONES.WOODS]: 'Whispering Woods',
  [ZONES.RUINS]: 'Forgotten Ruins',
  [ZONES.SANCTUARY]: 'Ember Sanctuary'
};

export const RARITY = {
  COMMON: 'Common',
  RARE: 'Rare',
  EPIC: 'Epic',
  LEGENDARY: 'Legendary'
};

export const RARITY_COLORS = {
  [RARITY.COMMON]: '#cbd5e1',
  [RARITY.RARE]: '#36e2f8',
  [RARITY.EPIC]: '#c084fc',
  [RARITY.LEGENDARY]: '#ff8c29'
};

export const ITEM_TYPES = {
  WEAPON: 'weapon',
  ARMOR: 'armor',
  RING: 'ring',
  AMULET: 'amulet',
  CONSUMABLE: 'consumable',
  MATERIAL: 'material',
  QUEST: 'quest'
};

export const PALETTE = {
  BG_DARK: 0x0b0d17,
  PANEL_BG: 0x121626,
  PANEL_BORDER: 0xd49a35,
  CRIMSON: 0xb8253d,
  EMBER: 0xff7b29,
  CYAN: 0x36e2f8,
  VOID_PURPLE: 0x8b46e6,
  HP_RED: 0xd92638,
  STAMINA_BLUE: 0x2b95d6,
  XP_GOLD: 0xe8a838
};

// Tile indices matching public/assets/tilesets/world_tileset.png (0..51)
export const TILES = {
  GRASS: 0,
  FLOWER_GRASS: 1,
  DIRT: 2,
  COBBLE: 3,
  WATER: 4,
  BRIDGE: 5,
  CURSED_GRASS: 6,
  TREE: 7,
  CURSED_TREE: 8,
  FENCE: 9,
  HOUSE_WALL: 10,
  HOUSE_ROOF: 11,
  DUNGEON_FLOOR: 12,
  MOSSY_FLOOR: 13,
  DUNGEON_WALL: 14,
  PILLAR: 15,
  LAVA: 16,
  OBSIDIAN_FLOOR: 17,
  RUNE_FLOOR: 18,
  SANCTUARY_WALL: 19,
  BUSH: 20,
  ROCK: 21,
  HOUSE_DOOR: 22,
  CARPET: 23,

  // Transition & variety tiles (24..51)
  DIRT_TOP: 24,
  DIRT_BOTTOM: 25,
  DIRT_LEFT: 26,
  DIRT_RIGHT: 27,
  CURSED_DIRT_TOP: 28,
  CURSED_DIRT_BOTTOM: 29,
  CURSED_DIRT_LEFT: 30,
  CURSED_DIRT_RIGHT: 31,
  WATER_TOP: 32,
  WATER_BOTTOM: 33,
  WATER_LEFT: 34,
  WATER_RIGHT: 35,
  CURSED_WATER_TOP: 36,
  CURSED_WATER_BOTTOM: 37,
  CURSED_WATER_LEFT: 38,
  CURSED_WATER_RIGHT: 39,
  MOSS_EDGE_TOP: 40,
  MOSS_EDGE_BOTTOM: 41,
  CRACKED_FLOOR: 42,
  WEATHERED_FLOOR: 43,
  LAVA_TOP: 44,
  LAVA_BOTTOM: 45,
  LAVA_LEFT: 46,
  LAVA_RIGHT: 47,
  CLOVER_GRASS: 48,
  VIOLET_BLOOM: 49,
  DARK_CRACK: 50,
  WORN_DIRT: 51
};

export const SOLID_TILES = new Set([
  TILES.WATER,
  TILES.WATER_TOP,
  TILES.WATER_BOTTOM,
  TILES.WATER_LEFT,
  TILES.WATER_RIGHT,
  TILES.CURSED_WATER_TOP,
  TILES.CURSED_WATER_BOTTOM,
  TILES.CURSED_WATER_LEFT,
  TILES.CURSED_WATER_RIGHT,
  TILES.TREE,
  TILES.CURSED_TREE,
  TILES.FENCE,
  TILES.HOUSE_WALL,
  TILES.HOUSE_ROOF,
  TILES.DUNGEON_WALL,
  TILES.PILLAR,
  TILES.LAVA,
  TILES.LAVA_TOP,
  TILES.LAVA_BOTTOM,
  TILES.LAVA_LEFT,
  TILES.LAVA_RIGHT,
  TILES.SANCTUARY_WALL,
  TILES.ROCK,
  TILES.HOUSE_DOOR
]);

export const MAX_INVENTORY_SLOTS = 20;
export const MAX_STACK_SIZE = 99;
export const MAX_LEVEL = 20;
export const SAVE_VERSION = 2;
export const SAVE_STORAGE_KEY = 'the_last_ember_save_v1';
export const SETTINGS_STORAGE_KEY = 'the_last_ember_settings_v1';
