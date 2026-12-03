import { ITEM_TYPES, RARITY } from '../utils/constants.js';

export const ITEMS = {
  // Weapons (iconFrame 0..3, 20)
  broken_blade: {
    id: 'broken_blade',
    name: 'Broken Blade',
    type: ITEM_TYPES.WEAPON,
    rarity: RARITY.COMMON,
    iconFrame: 0,
    value: 15,
    stats: { attack: 3 },
    description: 'A chipped steel sword found beside Kael upon awakening.'
  },
  iron_sword: {
    id: 'iron_sword',
    name: 'Ashen Iron Sword',
    type: ITEM_TYPES.WEAPON,
    rarity: RARITY.COMMON,
    iconFrame: 0,
    value: 60,
    stats: { attack: 7 },
    description: 'Forged by Ashenfall smiths. Balanced and reliable.'
  },
  hunter_blade: {
    id: 'hunter_blade',
    name: 'Ranger Sabre',
    type: ITEM_TYPES.WEAPON,
    rarity: RARITY.RARE,
    iconFrame: 20,
    value: 115,
    stats: { attack: 11, stamina: 10 },
    description: 'Light curved steel favored by Eldoria woods scouts.'
  },
  ember_blade: {
    id: 'ember_blade',
    name: 'Emberfire Blade',
    type: ITEM_TYPES.WEAPON,
    rarity: RARITY.RARE,
    iconFrame: 1,
    value: 180,
    stats: { attack: 14, maxHp: 15 },
    description: 'Tempered with living Ember sparks. Burns shadow-kin.'
  },
  spirit_fang: {
    id: 'spirit_fang',
    name: 'Guardian Edge',
    type: ITEM_TYPES.WEAPON,
    rarity: RARITY.EPIC,
    iconFrame: 2,
    value: 340,
    stats: { attack: 22, stamina: 15 },
    description: 'Radiates ancient cyan ward energy from the Forgotten Ruins.'
  },
  hollow_greatsword: {
    id: 'hollow_greatsword',
    name: 'Hollow Sovereign',
    type: ITEM_TYPES.WEAPON,
    rarity: RARITY.LEGENDARY,
    iconFrame: 3,
    value: 650,
    stats: { attack: 34, maxHp: 30, defense: 4 },
    description: 'A shard-forged greatsword crackling with twilight Ember.'
  },

  // Armors (iconFrame 4..7)
  traveler_cloak: {
    id: 'traveler_cloak',
    name: 'Crimson Cloak',
    type: ITEM_TYPES.ARMOR,
    rarity: RARITY.COMMON,
    iconFrame: 4,
    value: 25,
    stats: { defense: 2 },
    description: 'Worn crimson mantle that still carries faint Ember warmth.'
  },
  iron_mail: {
    id: 'iron_mail',
    name: 'Iron Vanguard Mail',
    type: ITEM_TYPES.ARMOR,
    rarity: RARITY.COMMON,
    iconFrame: 5,
    value: 80,
    stats: { defense: 6, maxHp: 15 },
    description: 'Riveted guard armor worn by defenders of Eldoria.'
  },
  ember_plate: {
    id: 'ember_plate',
    name: 'Emberplate Armor',
    type: ITEM_TYPES.ARMOR,
    rarity: RARITY.EPIC,
    iconFrame: 6,
    value: 280,
    stats: { defense: 12, maxHp: 35 },
    description: 'Sacred forged plate glowing with resilient embers.'
  },
  sovereign_mantle: {
    id: 'sovereign_mantle',
    name: 'Sanctuary Vestment',
    type: ITEM_TYPES.ARMOR,
    rarity: RARITY.LEGENDARY,
    iconFrame: 7,
    value: 520,
    stats: { defense: 18, maxHp: 50, stamina: 20 },
    description: 'Ancient vestment of the First Flame keepers.'
  },

  // Rings (iconFrame 8..9, 21)
  moss_ring: {
    id: 'moss_ring',
    name: 'Mossbound Band',
    type: ITEM_TYPES.RING,
    rarity: RARITY.COMMON,
    iconFrame: 21,
    value: 70,
    stats: { attack: 3, defense: 2 },
    description: 'A humble iron band etched with forest ward runes.'
  },
  ember_ring: {
    id: 'ember_ring',
    name: 'Ring of Sparks',
    type: ITEM_TYPES.RING,
    rarity: RARITY.RARE,
    iconFrame: 8,
    value: 140,
    stats: { attack: 5, stamina: 15 },
    description: 'Channels Ember stamina into swift strikes.'
  },
  void_ring: {
    id: 'void_ring',
    name: 'Hollow Signet',
    type: ITEM_TYPES.RING,
    rarity: RARITY.EPIC,
    iconFrame: 9,
    value: 260,
    stats: { attack: 9, defense: 4 },
    description: 'Recovered from cursed knights. Sharpens fatal blows.'
  },

  // Amulets (iconFrame 10..11, 23)
  amber_charm: {
    id: 'amber_charm',
    name: 'Amber Hearth Charm',
    type: ITEM_TYPES.AMULET,
    rarity: RARITY.RARE,
    iconFrame: 23,
    value: 125,
    stats: { maxHp: 20, stamina: 12 },
    description: 'Warm amber pendant that steadies breath in dark ruins.'
  },
  cyan_amulet: {
    id: 'cyan_amulet',
    name: 'Spirit Ward Amulet',
    type: ITEM_TYPES.AMULET,
    rarity: RARITY.RARE,
    iconFrame: 10,
    value: 160,
    stats: { defense: 5, maxHp: 25 },
    description: 'Calms the soul and shields against dark magic.'
  },
  heart_amulet: {
    id: 'heart_amulet',
    name: 'Heart of Ash',
    type: ITEM_TYPES.AMULET,
    rarity: RARITY.EPIC,
    iconFrame: 11,
    value: 420,
    stats: { maxHp: 60, attack: 6, defense: 6 },
    description: 'Pulses in rhythm with Kael’s true Ember heritage.'
  },

  // Consumables (iconFrame 12..14)
  health_potion: {
    id: 'health_potion',
    name: 'Crimson Flask',
    type: ITEM_TYPES.CONSUMABLE,
    rarity: RARITY.COMMON,
    iconFrame: 12,
    value: 25,
    effect: { healHp: 45 },
    stackable: true,
    description: 'Restores 45 HP immediately.'
  },
  greater_potion: {
    id: 'greater_potion',
    name: 'Ember Elixir',
    type: ITEM_TYPES.CONSUMABLE,
    rarity: RARITY.RARE,
    iconFrame: 13,
    value: 65,
    effect: { healHp: 110 },
    stackable: true,
    description: 'Restores 110 HP with distilled Ember essence.'
  },
  stamina_tonic: {
    id: 'stamina_tonic',
    name: 'Windstep Tonic',
    type: ITEM_TYPES.CONSUMABLE,
    rarity: RARITY.COMMON,
    iconFrame: 14,
    value: 30,
    effect: { healStamina: 75, healHp: 15 },
    stackable: true,
    description: 'Restores 75 Stamina and 15 HP.'
  },

  // Materials & Quest Items (iconFrame 15..19, 22)
  ember_shard: {
    id: 'ember_shard',
    name: 'Ember Shard',
    type: ITEM_TYPES.QUEST,
    rarity: RARITY.EPIC,
    iconFrame: 15,
    value: 0,
    stackable: true,
    description: 'A luminous fragment of the shattered ancient Ember.'
  },
  wolf_fang: {
    id: 'wolf_fang',
    name: 'Hollow Fang',
    type: ITEM_TYPES.MATERIAL,
    rarity: RARITY.COMMON,
    iconFrame: 16,
    value: 20,
    stackable: true,
    description: 'Dropped by corrupted wolves. Merchants pay well for these.'
  },
  ash_relic: {
    id: 'ash_relic',
    name: 'Ashen Sigil Fragment',
    type: ITEM_TYPES.MATERIAL,
    rarity: RARITY.RARE,
    iconFrame: 22,
    value: 45,
    stackable: true,
    description: 'Ancient seal shard dropped by Fallen Knights in the ruins.'
  },
  ancient_key: {
    id: 'ancient_key',
    name: 'Sanctum Seal Key',
    type: ITEM_TYPES.QUEST,
    rarity: RARITY.EPIC,
    iconFrame: 17,
    value: 0,
    stackable: false,
    description: 'Unlocks the path from the Forgotten Ruins to the Ember Sanctuary.'
  },
  hollow_core: {
    id: 'hollow_core',
    name: 'The Last Ember Core',
    type: ITEM_TYPES.QUEST,
    rarity: RARITY.LEGENDARY,
    iconFrame: 19,
    value: 0,
    stackable: false,
    description: 'Reclaimed from The Hollow King. Can rekindle Eldoria.'
  }
};

export const BLACKSMITH_STOCK = [
  'iron_sword',
  'hunter_blade',
  'ember_blade',
  'iron_mail',
  'ember_plate',
  'health_potion'
];

export const MERCHANT_STOCK = [
  'health_potion',
  'greater_potion',
  'stamina_tonic',
  'moss_ring',
  'ember_ring',
  'amber_charm',
  'cyan_amulet'
];

export const SHOP_STOCK = [
  'health_potion',
  'greater_potion',
  'stamina_tonic',
  'iron_sword',
  'hunter_blade',
  'ember_blade',
  'iron_mail',
  'ember_ring',
  'cyan_amulet'
];
