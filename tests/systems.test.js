import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_INVENTORY_SLOTS, MAX_STACK_SIZE, SAVE_VERSION, ZONES } from '../src/utils/constants.js';
import { InventorySystem } from '../src/systems/InventorySystem.js';
import { QuestSystem } from '../src/systems/QuestSystem.js';
import { createInitialGameState, validateAndSanitizeSave, saveSystem } from '../src/systems/SaveSystem.js';

test('InventorySystem enforces stack limits, slot caps, and atomic purchases', () => {
  const state = createInitialGameState();
  state.inventory = [];
  state.player.gold = 1000;
  const inv = new InventorySystem(state);

  assert.equal(inv.addItem('health_potion', 150), true);
  assert.equal(state.inventory.length, 2);
  assert.equal(state.inventory[0].qty, MAX_STACK_SIZE);
  assert.equal(state.inventory[1].qty, 150 - MAX_STACK_SIZE);

  // Fill remaining slots with non-stackable swords
  for (let i = 0; i < MAX_INVENTORY_SLOTS - 2; i++) {
    assert.equal(inv.addItem('iron_sword', 1), true);
  }
  assert.equal(state.inventory.length, MAX_INVENTORY_SLOTS);
  assert.equal(inv.addItem('iron_sword', 1), false);

  const buyFail = inv.buyItem('iron_sword');
  assert.equal(buyFail.ok, false);
  assert.equal(state.player.gold, 1000);
});

test('QuestSystem supports NPC turn-in and reports overflow items when inventory is full', () => {
  const state = createInitialGameState();
  state.inventory = [];
  const inv = new InventorySystem(state);
  const events = [];
  const qs = new QuestSystem(state, inv, (evt, payload) => events.push({ evt, payload }));

  qs.startQuest('sq_wolf_hunt');
  qs.recordAction('kill', 'hollow_wolf', 4);
  assert.ok(state.quests.ready.includes('sq_wolf_hunt'), 'sq_wolf_hunt should wait in ready state for Guard Bren');
  assert.ok(!state.quests.completed.includes('sq_wolf_hunt'));

  // Fill inventory completely before turn-in
  for (let i = 0; i < MAX_INVENTORY_SLOTS; i++) {
    inv.addItem('iron_sword', 1);
  }

  const turnedIn = qs.turnInQuestsForNpc('village_guard');
  assert.equal(turnedIn.length, 1);
  assert.ok(state.quests.completed.includes('sq_wolf_hunt'));
  const compEvt = events.find((e) => e.evt === 'quest_completed');
  assert.ok(compEvt);
  assert.deepEqual(compEvt.payload.overflowItems, ['iron_mail']);
});

test('SaveSystem migrates v1 saves, drops invalid items, and clamps out-of-bounds stats', () => {
  const dirtyV1 = {
    zone: 'non_existent_zone',
    player: {
      level: 999,
      hp: -50,
      baseMaxHp: 999999,
      gold: Number.NaN,
      x: 100,
      y: 200
    },
    inventory: [
      { itemId: 'unknown_hack_item', qty: 5 },
      { itemId: 'health_potion', qty: 500 }
    ],
    equipment: {
      weapon: 'invalid_weapon',
      armor: 'health_potion', // wrong item type for armor slot!
      ring: 'ember_ring',
      amulet: null
    },
    quests: {
      active: ['q_awakening', 'fake_quest'],
      completed: ['q_awakening'] // duplicate across active & completed
    }
  };

  const sanitized = validateAndSanitizeSave(dirtyV1);
  assert.equal(sanitized.version, SAVE_VERSION);
  assert.equal(sanitized.zone, ZONES.VILLAGE);
  assert.equal(sanitized.player.level, 20);
  assert.equal(sanitized.player.hp, 1);
  assert.equal(sanitized.player.gold, 0);
  assert.equal(sanitized.inventory.length, 1);
  assert.equal(sanitized.inventory[0].itemId, 'health_potion');
  assert.equal(sanitized.inventory[0].qty, MAX_STACK_SIZE);
  assert.equal(sanitized.equipment.weapon, 'broken_blade');
  assert.equal(sanitized.equipment.armor, 'traveler_cloak');
  assert.equal(sanitized.equipment.ring, 'ember_ring');
  assert.deepEqual(sanitized.quests.completed, ['q_awakening']);
  assert.deepEqual(sanitized.quests.active, []);
});

test('SaveSystem reports localStorage write errors instead of failing silently', () => {
  const prevStorage = globalThis.localStorage;
  let capturedErr = null;
  globalThis.localStorage = {
    setItem() {
      throw new Error('QuotaExceededError');
    },
    getItem() {
      return null;
    },
    removeItem() {}
  };
  saveSystem.setErrorHandler((msg) => {
    capturedErr = msg;
  });

  const res = saveSystem.saveGame();
  assert.equal(res.ok, false);
  assert.match(res.error, /QuotaExceededError/);
  assert.match(capturedErr, /QuotaExceededError/);

  saveSystem.setErrorHandler(null);
  globalThis.localStorage = prevStorage;
});
