export const QUESTS = {
  q_awakening: {
    id: 'q_awakening',
    title: 'Awakening',
    type: 'main',
    description: 'Speak with Elder Rowan in Ashenfall Village to learn about the Ember mark on your hand.',
    objectives: [
      { id: 'talk_rowan', text: 'Speak with Elder Rowan', type: 'talk', target: 'elder_rowan', required: 1 }
    ],
    reward: { xp: 50, gold: 40, items: ['health_potion'] },
    nextQuest: 'q_into_woods'
  },
  q_into_woods: {
    id: 'q_into_woods',
    title: 'Into the Woods',
    type: 'main',
    description: 'Enter the Whispering Woods east of the village, defeat the Alpha Stalker, and reclaim the first Ember Shard.',
    objectives: [
      { id: 'kill_alpha', text: 'Defeat Alpha Stalker', type: 'kill', target: 'alpha_wolf', required: 1 },
      { id: 'get_shard_1', text: 'Recover Ember Shard', type: 'collect', target: 'ember_shard', required: 1 }
    ],
    reward: { xp: 140, gold: 100, items: ['greater_potion'] },
    nextQuest: 'q_forgotten_shrine'
  },
  q_forgotten_shrine: {
    id: 'q_forgotten_shrine',
    title: 'The Forgotten Shrine',
    type: 'main',
    description: 'Unlock the ancient temple door in the Forgotten Ruins using the two Rune Switches and defeat the Ember Guardian.',
    objectives: [
      { id: 'solve_runes', text: 'Activate 2 Shrine Runes', type: 'flag', target: 'ruins_gate_open', required: 1 },
      { id: 'kill_guardian', text: 'Defeat the Ember Guardian', type: 'kill', target: 'ember_guardian', required: 1 }
    ],
    reward: { xp: 260, gold: 200, items: ['spirit_fang'] },
    nextQuest: 'q_lost_ember'
  },
  q_lost_ember: {
    id: 'q_lost_ember',
    title: 'The Lost Ember',
    type: 'main',
    description: 'Gather 2 Ember Shards and carry the Sanctum Seal Key into the Ember Sanctuary.',
    objectives: [
      { id: 'collect_shards', text: 'Collect Ember Shards (2)', type: 'collect', target: 'ember_shard', required: 2 },
      { id: 'enter_sanctuary', text: 'Reach Ember Sanctuary', type: 'zone', target: 'sanctuary', required: 1 }
    ],
    reward: { xp: 200, gold: 150, items: ['heart_amulet'] },
    nextQuest: 'q_hollow_king'
  },
  q_hollow_king: {
    id: 'q_hollow_king',
    title: 'The Hollow King',
    type: 'main',
    description: 'Confront the fallen Sovereign of Eldoria in the Ember Sanctuary and restore the Last Ember.',
    objectives: [
      { id: 'kill_king', text: 'Defeat The Hollow King', type: 'kill', target: 'hollow_king', required: 1 }
    ],
    reward: { xp: 600, gold: 500, items: ['sovereign_mantle'] },
    nextQuest: null
  },

  // Side Quests (Turn in to Village Quest Givers!)
  sq_wolf_hunt: {
    id: 'sq_wolf_hunt',
    title: 'Fangs of the Forest',
    type: 'side',
    turnInNpc: 'village_guard',
    turnInName: 'Guard Bren',
    description: 'The Village Guard needs the Hollow Wolf pack thinned out. Slay 4 Hollow Wolves in Whispering Woods, then report to Guard Bren.',
    objectives: [
      { id: 'kill_wolves', text: 'Slay Hollow Wolves (4)', type: 'kill', target: 'hollow_wolf', required: 4 }
    ],
    reward: { xp: 110, gold: 85, items: ['iron_mail'] }
  },
  sq_missing_scout: {
    id: 'sq_missing_scout',
    title: 'The Lost Scout',
    type: 'side',
    turnInNpc: 'village_guard',
    turnInName: 'Guard Bren',
    description: 'Find the missing scout’s journal hidden deep inside the Whispering Woods and report back to Guard Bren.',
    objectives: [
      { id: 'find_scout_note', text: 'Inspect Scout’s Journal in Woods', type: 'interact', target: 'lore_woods_scout', required: 1 }
    ],
    reward: { xp: 90, gold: 70, items: ['ember_ring'] }
  },
  sq_secret_chest: {
    id: 'sq_secret_chest',
    title: 'Relics of Eldoria',
    type: 'side',
    turnInNpc: 'mysterious_wanderer',
    turnInName: 'Vael',
    description: 'Open 3 hidden treasure chests scattered across Eldoria, then return to Vael the Wanderer.',
    objectives: [
      { id: 'open_chests', text: 'Open Treasure Chests (3)', type: 'chest', target: 'any', required: 3 }
    ],
    reward: { xp: 130, gold: 120, items: ['greater_potion', 'greater_potion'] }
  }
};
