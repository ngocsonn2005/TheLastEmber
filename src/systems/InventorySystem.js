import { ITEMS } from '../data/items.js';
import { ITEM_TYPES, MAX_INVENTORY_SLOTS, MAX_STACK_SIZE } from '../utils/constants.js';
import { clamp } from '../utils/helpers.js';

export class InventorySystem {
  constructor(state) {
    this.state = state;
  }

  setState(state) {
    this.state = state;
  }

  getComputedStats() {
    const p = this.state.player;
    let attack = p.baseAttack;
    let defense = p.baseDefense;
    let maxHp = p.baseMaxHp;
    let maxStamina = p.baseMaxStamina;

    Object.values(this.state.equipment).forEach((itemId) => {
      if (!itemId) return;
      const item = ITEMS[itemId];
      if (!item || !item.stats) return;
      if (item.stats.attack) attack += item.stats.attack;
      if (item.stats.defense) defense += item.stats.defense;
      if (item.stats.maxHp) maxHp += item.stats.maxHp;
      if (item.stats.stamina) maxStamina += item.stats.stamina;
    });

    return { attack, defense, maxHp, maxStamina };
  }

  getItemCount(itemId) {
    let total = 0;
    for (const slot of this.state.inventory) {
      if (slot.itemId === itemId) total += slot.qty;
    }
    return total;
  }

  canAddItem(itemId, qty = 1) {
    const def = ITEMS[itemId];
    if (!def || qty <= 0) return false;

    let remaining = qty;
    if (def.stackable) {
      for (const slot of this.state.inventory) {
        if (slot.itemId === itemId && slot.qty < MAX_STACK_SIZE) {
          remaining -= Math.min(remaining, MAX_STACK_SIZE - slot.qty);
          if (remaining <= 0) return true;
        }
      }
      const neededSlots = Math.ceil(remaining / MAX_STACK_SIZE);
      return this.state.inventory.length + neededSlots <= MAX_INVENTORY_SLOTS;
    }

    return this.state.inventory.length + remaining <= MAX_INVENTORY_SLOTS;
  }

  addItem(itemId, qty = 1) {
    const def = ITEMS[itemId];
    if (!def || !this.canAddItem(itemId, qty)) return false;

    let remaining = qty;
    if (def.stackable) {
      for (const slot of this.state.inventory) {
        if (slot.itemId === itemId && slot.qty < MAX_STACK_SIZE) {
          const add = Math.min(remaining, MAX_STACK_SIZE - slot.qty);
          slot.qty += add;
          remaining -= add;
          if (remaining <= 0) return true;
        }
      }
    }

    while (remaining > 0) {
      if (this.state.inventory.length >= MAX_INVENTORY_SLOTS) {
        return false;
      }
      const addQty = def.stackable ? Math.min(remaining, MAX_STACK_SIZE) : 1;
      this.state.inventory.push({ itemId, qty: addQty });
      remaining -= addQty;
    }
    return true;
  }

  removeItem(slotIndex, qty = 1) {
    const slot = this.state.inventory[slotIndex];
    if (!slot) return false;
    slot.qty -= qty;
    if (slot.qty <= 0) {
      this.state.inventory.splice(slotIndex, 1);
    }
    return true;
  }

  equipFromInventory(slotIndex) {
    const slot = this.state.inventory[slotIndex];
    if (!slot) return null;
    const def = ITEMS[slot.itemId];
    if (!def) return null;

    const eqSlotMap = {
      [ITEM_TYPES.WEAPON]: 'weapon',
      [ITEM_TYPES.ARMOR]: 'armor',
      [ITEM_TYPES.RING]: 'ring',
      [ITEM_TYPES.AMULET]: 'amulet'
    };
    const eqKey = eqSlotMap[def.type];
    if (!eqKey) return null;

    const prevItemId = this.state.equipment[eqKey];
    this.state.equipment[eqKey] = def.id;
    this.removeItem(slotIndex, 1);
    if (prevItemId) {
      this.addItem(prevItemId, 1);
    }
    const stats = this.getComputedStats();
    this.state.player.hp = clamp(this.state.player.hp, 1, stats.maxHp);
    this.state.player.stamina = clamp(this.state.player.stamina, 0, stats.maxStamina);
    return def;
  }

  unequipSlot(eqKey) {
    const itemId = this.state.equipment[eqKey];
    if (!itemId) return { ok: false, reason: 'Slot is empty' };
    if (!this.addItem(itemId, 1)) {
      return { ok: false, reason: 'Inventory full!' };
    }
    this.state.equipment[eqKey] = null;
    const stats = this.getComputedStats();
    this.state.player.hp = clamp(this.state.player.hp, 1, stats.maxHp);
    this.state.player.stamina = clamp(this.state.player.stamina, 0, stats.maxStamina);
    return { ok: true, item: ITEMS[itemId] };
  }

  useConsumable(slotIndex) {
    const slot = this.state.inventory[slotIndex];
    if (!slot) return null;
    const def = ITEMS[slot.itemId];
    if (!def || def.type !== ITEM_TYPES.CONSUMABLE) return null;

    const stats = this.getComputedStats();
    const eff = def.effect || {};
    if (eff.healHp) {
      this.state.player.hp = clamp(this.state.player.hp + eff.healHp, 0, stats.maxHp);
    }
    if (eff.healStamina) {
      this.state.player.stamina = clamp(this.state.player.stamina + eff.healStamina, 0, stats.maxStamina);
    }
    this.removeItem(slotIndex, 1);
    return def;
  }

  useQuickPotion() {
    const idx = this.state.inventory.findIndex(
      (s) => s.itemId === 'health_potion' || s.itemId === 'greater_potion'
    );
    if (idx === -1) return null;
    return this.useConsumable(idx);
  }

  buyItem(itemId) {
    const def = ITEMS[itemId];
    if (!def) return { ok: false, reason: 'Invalid item' };
    if (this.state.player.gold < def.value) {
      return { ok: false, reason: 'Not enough Gold!' };
    }
    if (!this.addItem(itemId, 1)) {
      return { ok: false, reason: 'Inventory full!' };
    }
    this.state.player.gold -= def.value;
    return { ok: true, item: def };
  }

  sellItem(slotIndex) {
    const slot = this.state.inventory[slotIndex];
    if (!slot) return { ok: false, reason: 'Empty slot' };
    const def = ITEMS[slot.itemId];
    if (!def || def.type === ITEM_TYPES.QUEST || def.value <= 0) {
      return { ok: false, reason: 'Cannot sell quest item!' };
    }
    const sellPrice = Math.max(1, Math.floor(def.value * 0.5));
    this.state.player.gold += sellPrice;
    this.removeItem(slotIndex, 1);
    return { ok: true, gold: sellPrice, item: def };
  }
}
