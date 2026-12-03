import {
  MAX_INVENTORY_SLOTS,
  MAX_LEVEL,
  MAX_STACK_SIZE,
  SAVE_STORAGE_KEY,
  SAVE_VERSION,
  SETTINGS_STORAGE_KEY,
  ZONES,
  ITEM_TYPES
} from '../utils/constants.js';
import { clamp, xpForLevel } from '../utils/helpers.js';
import { ITEMS } from '../data/items.js';
import { QUESTS } from '../data/quests.js';

export function createInitialGameState() {
  return {
    version: SAVE_VERSION,
    zone: ZONES.VILLAGE,
    player: {
      x: 13 * 32 + 16,
      y: 12 * 32 + 16,
      level: 1,
      xp: 0,
      xpToNext: xpForLevel(1),
      hp: 100,
      baseMaxHp: 100,
      stamina: 100,
      baseMaxStamina: 100,
      baseAttack: 10,
      baseDefense: 5,
      gold: 0,
      upgradePoints: 0
    },
    inventory: [{ itemId: 'health_potion', qty: 2 }],
    equipment: {
      weapon: 'broken_blade',
      armor: 'traveler_cloak',
      ring: null,
      amulet: null
    },
    quests: {
      active: ['q_awakening'],
      ready: [],
      completed: [],
      progress: {}
    },
    flags: {},
    openedChests: [],
    activatedSwitches: [],
    litBonfires: ['bf_village'],
    unlockedZones: [ZONES.VILLAGE],
    checkpoint: {
      zone: ZONES.VILLAGE,
      x: 13 * 32 + 16,
      y: 12 * 32 + 16
    }
  };
}

const VALID_ZONES = new Set(Object.values(ZONES));
const EQ_TYPE_MAP = {
  weapon: ITEM_TYPES.WEAPON,
  armor: ITEM_TYPES.ARMOR,
  ring: ITEM_TYPES.RING,
  amulet: ITEM_TYPES.AMULET
};

function finiteOr(val, fallback) {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

export function migrateSave(parsed) {
  if (!parsed || typeof parsed !== 'object') return createInitialGameState();
  const version = Number(parsed.version) || 1;
  const migrated = { ...parsed };
  if (version < 2) {
    migrated.version = 2;
    if (migrated.quests && !Array.isArray(migrated.quests.ready)) {
      migrated.quests = { ...migrated.quests, ready: [] };
    }
  }
  migrated.version = SAVE_VERSION;
  return migrated;
}

export function validateAndSanitizeSave(rawParsed) {
  const base = createInitialGameState();
  const migrated = migrateSave(rawParsed);

  const zone = VALID_ZONES.has(migrated.zone) ? migrated.zone : base.zone;
  const rawP = migrated.player && typeof migrated.player === 'object' ? migrated.player : {};
  const level = clamp(Math.floor(finiteOr(rawP.level, base.player.level)), 1, MAX_LEVEL);
  const player = {
    x: finiteOr(rawP.x, base.player.x),
    y: finiteOr(rawP.y, base.player.y),
    level,
    xp: Math.max(0, Math.floor(finiteOr(rawP.xp, 0))),
    xpToNext: Math.max(10, Math.floor(finiteOr(rawP.xpToNext, xpForLevel(level)))),
    baseMaxHp: clamp(Math.floor(finiteOr(rawP.baseMaxHp, base.player.baseMaxHp)), 50, 2000),
    hp: Math.max(1, finiteOr(rawP.hp, base.player.hp)),
    baseMaxStamina: clamp(Math.floor(finiteOr(rawP.baseMaxStamina, base.player.baseMaxStamina)), 50, 1000),
    stamina: Math.max(0, finiteOr(rawP.stamina, base.player.stamina)),
    baseAttack: clamp(Math.floor(finiteOr(rawP.baseAttack, base.player.baseAttack)), 1, 500),
    baseDefense: clamp(Math.floor(finiteOr(rawP.baseDefense, base.player.baseDefense)), 0, 500),
    gold: Math.max(0, Math.floor(finiteOr(rawP.gold, 0))),
    upgradePoints: Math.max(0, Math.floor(finiteOr(rawP.upgradePoints, 0)))
  };

  // Sanitize inventory: drop unknown items, clamp stack sizes, respect slot limit
  const inventory = [];
  if (Array.isArray(migrated.inventory)) {
    for (const slot of migrated.inventory) {
      if (!slot || typeof slot.itemId !== 'string') continue;
      const def = ITEMS[slot.itemId];
      if (!def) continue;
      const qty = clamp(Math.floor(finiteOr(slot.qty, 1)), 1, def.stackable ? MAX_STACK_SIZE : 1);
      if (inventory.length < MAX_INVENTORY_SLOTS) {
        inventory.push({ itemId: slot.itemId, qty });
      }
    }
  } else {
    inventory.push(...base.inventory);
  }

  // Sanitize equipment
  const equipment = { ...base.equipment };
  if (migrated.equipment && typeof migrated.equipment === 'object') {
    for (const [slotKey, expectedType] of Object.entries(EQ_TYPE_MAP)) {
      const id = migrated.equipment[slotKey];
      if (id === null) {
        equipment[slotKey] = null;
      } else if (typeof id === 'string' && ITEMS[id]?.type === expectedType) {
        equipment[slotKey] = id;
      }
    }
  }

  // Sanitize quests
  const rawQ = migrated.quests && typeof migrated.quests === 'object' ? migrated.quests : {};
  const completedSet = new Set(
    Array.isArray(rawQ.completed) ? rawQ.completed.filter((id) => Boolean(QUESTS[id])) : []
  );
  const readySet = new Set(
    Array.isArray(rawQ.ready) ? rawQ.ready.filter((id) => Boolean(QUESTS[id]) && !completedSet.has(id)) : []
  );
  const activeSet = new Set(
    Array.isArray(rawQ.active)
      ? rawQ.active.filter((id) => Boolean(QUESTS[id]) && !completedSet.has(id) && !readySet.has(id))
      : base.quests.active
  );
  const progress = rawQ.progress && typeof rawQ.progress === 'object' ? rawQ.progress : {};

  const cpRaw = migrated.checkpoint && typeof migrated.checkpoint === 'object' ? migrated.checkpoint : {};
  const checkpoint = {
    zone: VALID_ZONES.has(cpRaw.zone) ? cpRaw.zone : base.checkpoint.zone,
    x: finiteOr(cpRaw.x, base.checkpoint.x),
    y: finiteOr(cpRaw.y, base.checkpoint.y)
  };

  return {
    version: SAVE_VERSION,
    zone,
    player,
    inventory,
    equipment,
    quests: {
      active: Array.from(activeSet),
      ready: Array.from(readySet),
      completed: Array.from(completedSet),
      progress
    },
    flags: migrated.flags && typeof migrated.flags === 'object' ? { ...migrated.flags } : {},
    openedChests: Array.isArray(migrated.openedChests) ? [...new Set(migrated.openedChests)] : [],
    activatedSwitches: Array.isArray(migrated.activatedSwitches) ? [...new Set(migrated.activatedSwitches)] : [],
    litBonfires: Array.isArray(migrated.litBonfires) ? [...new Set(migrated.litBonfires)] : [...base.litBonfires],
    unlockedZones: Array.isArray(migrated.unlockedZones)
      ? [...new Set(migrated.unlockedZones.filter((z) => VALID_ZONES.has(z)))]
      : [...base.unlockedZones],
    checkpoint
  };
}

class SaveSystem {
  constructor() {
    this.state = createInitialGameState();
    this.settings = this.loadSettings();
    this.lastError = null;
    this.onError = null;
  }

  setErrorHandler(fn) {
    this.onError = fn;
  }

  hasSave() {
    if (typeof localStorage === 'undefined') return false;
    try {
      return Boolean(localStorage.getItem(SAVE_STORAGE_KEY));
    } catch (err) {
      this.lastError = err?.message || 'Storage read error';
      return false;
    }
  }

  saveGame() {
    if (typeof localStorage === 'undefined') {
      return { ok: false, error: 'localStorage unavailable' };
    }
    try {
      const payload = {
        ...this.state,
        version: SAVE_VERSION,
        savedAt: Date.now()
      };
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
      this.lastError = null;
      return { ok: true };
    } catch (err) {
      const msg = err?.message || 'Failed to save progress to localStorage';
      this.lastError = msg;
      console.warn('[SaveSystem] saveGame failed:', err);
      if (this.onError) this.onError(msg);
      return { ok: false, error: msg };
    }
  }

  loadGame() {
    if (typeof localStorage === 'undefined') return null;
    try {
      const raw = localStorage.getItem(SAVE_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      this.state = validateAndSanitizeSave(parsed);
      this.lastError = null;
      return this.state;
    } catch (err) {
      this.lastError = err?.message || 'Failed to parse save data';
      console.warn('[SaveSystem] loadGame failed:', err);
      if (this.onError) this.onError('Save data corrupted; could not load.');
      return null;
    }
  }

  newGame() {
    this.state = createInitialGameState();
    this.lastError = null;
    return this.state;
  }

  resetSave() {
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.removeItem(SAVE_STORAGE_KEY);
        this.lastError = null;
      } catch (err) {
        this.lastError = err?.message || 'Failed to clear save';
        console.warn('[SaveSystem] resetSave failed:', err);
      }
    }
    this.state = createInitialGameState();
  }

  loadSettings() {
    const defaults = {
      muted: false,
      sfxVolume: 0.65,
      bgmVolume: 0.4,
      screenShake: true,
      touchControls: 'auto'
    };
    if (typeof localStorage === 'undefined') return defaults;
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) return defaults;
      return { ...defaults, ...JSON.parse(raw) };
    } catch (err) {
      console.warn('[SaveSystem] loadSettings failed:', err);
      return defaults;
    }
  }

  saveSettings(next) {
    this.settings = { ...this.settings, ...next };
    if (typeof localStorage === 'undefined') return this.settings;
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.settings));
    } catch (err) {
      console.warn('[SaveSystem] saveSettings failed:', err);
    }
    return this.settings;
  }
}

export const saveSystem = new SaveSystem();
