import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ZONES, SOLID_TILES, RARITY } from '../src/utils/constants.js';
import { WORLD_MAPS } from '../src/data/maps.js';
import { ITEMS } from '../src/data/items.js';
import { ENEMIES, BOSSES } from '../src/data/enemies.js';
import { QUESTS } from '../src/data/quests.js';
import { DIALOGUES } from '../src/data/dialogue.js';

const ROOT = process.cwd();

test('atlas.json contains all required sprite, UI, prop, and intro frames', () => {
  const atlasPath = path.join(ROOT, 'public/assets/atlas.json');
  assert.ok(fs.existsSync(atlasPath), 'public/assets/atlas.json must exist');
  const atlas = JSON.parse(fs.readFileSync(atlasPath, 'utf8'));
  const frames = atlas.frames;

  for (const dir of ['down', 'side', 'up']) {
    for (let i = 0; i < 4; i++) assert.ok(frames[`kael_idle_${dir}_${i}`], `missing kael_idle_${dir}_${i}`);
    for (let i = 0; i < 6; i++) assert.ok(frames[`kael_walk_${dir}_${i}`], `missing kael_walk_${dir}_${i}`);
    for (let i = 0; i < 6; i++) assert.ok(frames[`kael_run_${dir}_${i}`], `missing kael_run_${dir}_${i}`);
    for (let i = 0; i < 6; i++) assert.ok(frames[`kael_attack_${dir}_${i}`], `missing kael_attack_${dir}_${i}`);
    for (let i = 0; i < 4; i++) assert.ok(frames[`kael_roll_${dir}_${i}`], `missing kael_roll_${dir}_${i}`);
  }
  for (let i = 0; i < 4; i++) assert.ok(frames[`kael_death_${i}`], `missing kael_death_${i}`);
  for (let r = 0; r < 5; r++) {
    for (let i = 0; i < 5; i++) assert.ok(frames[`enemy_${r}_${i}`], `missing enemy_${r}_${i}`);
    for (let i = 0; i < 4; i++) assert.ok(frames[`enemy_${r}_death_${i}`], `missing enemy_${r}_death_${i}`);
  }
  for (let i = 0; i < 4; i++) assert.ok(frames[`intro_bg_${i}`], `missing intro_bg_${i}`);
  assert.ok(frames.logo, 'missing logo');
});

test('all 4 zone JSON maps exist, match WORLD_MAPS, and have walkable spawns/portals/entities', () => {
  for (const zoneId of Object.values(ZONES)) {
    const jsonPath = path.join(ROOT, `public/assets/maps/${zoneId}.json`);
    assert.ok(fs.existsSync(jsonPath), `missing map json for ${zoneId}`);
    const mapJson = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    assert.deepEqual(mapJson, WORLD_MAPS[zoneId], `JSON map ${zoneId} drifted from maps.js`);

    assert.equal(mapJson.tiles.length, mapJson.height);
    mapJson.tiles.forEach((row) => assert.equal(row.length, mapJson.width));

    const tileAt = (x, y) => mapJson.tiles[y]?.[x];
    assert.ok(!SOLID_TILES.has(tileAt(mapJson.spawnDefault.x, mapJson.spawnDefault.y)), `${zoneId} spawn is solid!`);

    for (const pt of mapJson.portals) {
      const t = tileAt(pt.x, pt.y);
      assert.ok(!SOLID_TILES.has(t), `${zoneId} portal at (${pt.x},${pt.y}) is on solid tile ${t}`);
      const targetMap = WORLD_MAPS[pt.targetZone];
      assert.ok(targetMap, `portal targetZone ${pt.targetZone} invalid`);
      const tt = targetMap.tiles[pt.targetY]?.[pt.targetX];
      assert.ok(!SOLID_TILES.has(tt), `portal destination (${pt.targetX},${pt.targetY}) in ${pt.targetZone} is solid tile ${tt}`);
    }

    for (const en of mapJson.enemies) {
      assert.ok(ENEMIES[en.type], `invalid enemy type ${en.type}`);
      assert.ok(!SOLID_TILES.has(tileAt(en.x, en.y)), `${zoneId} enemy ${en.type} at (${en.x},${en.y}) is on solid tile`);
    }

    for (const ch of mapJson.chests) {
      assert.ok(!SOLID_TILES.has(tileAt(ch.x, ch.y)), `${zoneId} chest ${ch.id} is on solid tile`);
      ch.items.forEach((id) => assert.ok(ITEMS[id], `invalid chest item ${id}`));
    }

    if (zoneId === ZONES.SANCTUARY) {
      assert.ok(mapJson.enemies.length >= 4, 'Sanctuary should have guardian enemies before the boss');
      assert.ok(mapJson.envObjects.length >= 15, 'Sanctuary should have rich architectural props');
    }
    if (zoneId === ZONES.RUINS) {
      assert.ok(mapJson.envObjects.length >= 20, 'Ruins should have rich architectural props');
    }
  }
});

test('items, quests, and dialogues have valid references and balanced rarities', () => {
  const atlas = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/assets/atlas.json'), 'utf8'));
  const allItems = Object.values(ITEMS);
  const legendaries = allItems.filter((i) => i.rarity === RARITY.LEGENDARY);
  assert.ok(legendaries.length / allItems.length <= 0.15, `Too many Legendaries: ${legendaries.length}/${allItems.length}`);

  for (const item of allItems) {
    assert.ok(atlas.frames[`items_${item.iconFrame}`], `missing icon items_${item.iconFrame} for ${item.id}`);
  }

  for (const q of Object.values(QUESTS)) {
    if (q.nextQuest) assert.ok(QUESTS[q.nextQuest], `invalid nextQuest ${q.nextQuest}`);
    if (q.turnInNpc) assert.ok(DIALOGOGUES_HAS(q.turnInNpc), `invalid turnInNpc ${q.turnInNpc}`);
    for (const itemId of q.reward?.items || []) {
      assert.ok(ITEMS[itemId], `invalid quest reward item ${itemId}`);
    }
    for (const obj of q.objectives) {
      if (obj.type === 'collect') assert.ok(ITEMS[obj.target], `invalid quest collect item ${obj.target}`);
      if (obj.type === 'kill') assert.ok(ENEMIES[obj.target] || BOSSES[obj.target], `invalid quest kill target ${obj.target}`);
      if (obj.type === 'talk' || obj.type === 'interact') assert.ok(DIALOGUES[obj.target], `invalid quest dialogue ${obj.target}`);
    }
  }
});

function DIALOGOGUES_HAS(id) {
  return Boolean(DIALOGUES[id]);
}
