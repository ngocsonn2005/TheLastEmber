export const DIALOGUES = {
  elder_rowan: {
    name: 'Elder Rowan',
    portrait: 1,
    lines: [
      'Ah, Kael... the mark on your hand still burns. A fragment of the First Ember chose you.',
      'A thousand years ago, the Conclave tried to seize the Ember for immortality. Their ritual shattered the Flame and plunged Eldoria into shadow.',
      'Head east into the Whispering Woods. Find the missing Ember Shards, cleanse the Forgotten Ruins, and confront the source in the Sanctuary.'
    ],
    afterQuestLines: [
      'May the Bonfire light your path, Kael. Remember: you can rest at any Bonfire to heal and save your journey.'
    ],
    choices: [
      {
        label: 'About the Ember',
        reply: 'Each Ember Shard you reclaim resonates with your mark. Gather them before facing the Hollow King.'
      },
      {
        label: 'Where to next?',
        reply: 'Travel east to Whispering Woods, open the twin Shrine Runes in Forgotten Ruins, then enter the Ember Sanctuary.'
      },
      { label: 'Farewell' }
    ]
  },
  blacksmith: {
    name: 'Garrick the Smith',
    portrait: 2,
    lines: [
      'A broken blade will not fell a Fallen Knight. Keep your steel sharp and your armor sturdy!',
      'Browse my forged blades and armor anytime. Defeat wolves and bring back their spoils for coin.'
    ],
    choices: [
      { label: 'Open Forge Shop', shopKey: 'blacksmith' },
      {
        label: 'Combat Tips',
        reply: 'Use [Space] to dodge telegraphed blows, [K] for Ember Nova, [L] for Flame Dash, and [U] for Cinder Ward!'
      },
      { label: 'Leave' }
    ]
  },
  merchant: {
    name: 'Lyra the Merchant',
    portrait: 3,
    lines: [
      'Potions, charms, and salvaged relics from across Eldoria! Take a look before heading into the woods.'
    ],
    choices: [
      { label: 'Browse Wares', shopKey: 'merchant' },
      { label: 'Leave' }
    ]
  },
  village_guard: {
    name: 'Guard Bren',
    portrait: 4,
    lines: [
      'Be careful east of the gate, traveler. Hollow Wolves have been prowling closer to Ashenfall every night.',
      'If you slay 4 Hollow Wolves and check on our missing scout in the woods, I’ll reward you with proper guard armor.'
    ],
    choices: [
      {
        label: 'Accept Bounties',
        requiresUnacceptedQuest: 'sq_wolf_hunt',
        givesQuests: ['sq_wolf_hunt', 'sq_missing_scout'],
        reply: 'Thank you, Kael! Slay 4 Hollow Wolves and find our scout’s journal in the northwest glade.'
      },
      {
        label: 'Woods Warning',
        reply: 'Watch out for the Alpha Stalker in the southeast clearing—and keep potions ready with [Q].'
      },
      { label: 'Stay safe' }
    ]
  },
  mysterious_wanderer: {
    name: 'Vael, the Wanderer',
    portrait: 5,
    lines: [
      'Your memories are ash, yet the Flame remembers you, Kael...',
      'The Hollow King was once the protector of Eldoria—until he absorbed the fractured darkness. Only the Last Ember inside you can end his vigil.'
    ],
    choices: [
      {
        label: 'Seek Hidden Relics',
        requiresUnacceptedQuest: 'sq_secret_chest',
        givesQuests: ['sq_secret_chest'],
        reply: 'Search off the beaten trails across Eldoria. Open 3 treasure chests to claim my reward.'
      },
      {
        label: 'Who are you?',
        reply: 'Just a watcher of dying embers. Walk the path through the Ruins, and the Sanctuary shall reveal your origin.'
      },
      { label: 'Farewell' }
    ]
  },
  quest_board: {
    name: 'Ashenfall Notice Board',
    portrait: 0,
    lines: [
      'BOUNTY: Hollow Wolves infest the Whispering Woods. Seek Guard Bren for bounty details.',
      'RUMOR: Hidden chests containing ancient relics lie off the main trails. Press [E] to open chests and read stone pedestals.'
    ]
  },
  lore_village: {
    name: 'Ashenfall Chronicle',
    portrait: 0,
    lines: [
      '"When the Ember broke, Ash fell for forty days. Only those bound to a Bonfire kept their minds intact."'
    ]
  },
  lore_woods_scout: {
    name: 'Missing Scout’s Journal',
    portrait: 4,
    lines: [
      '"Day 4: The Alpha Stalker cornered me near the sunken pond. I hid the Ember Shard clues beyond the bridge. Tell Guard Bren... I escaped south before dusk."'
    ]
  },
  lore_ruins: {
    name: 'Shrine Inscription',
    portrait: 5,
    lines: [
      '"Two Twin Runes seal the inner sanctum. Awaken both cyan sigils to face the Ember Guardian."'
    ]
  },
  lore_sanctuary: {
    name: 'Truth of Kael',
    portrait: 6,
    lines: [
      '"When the Conclave fell, the dying Keeper forged one final living vessel from pure Ember—Kael, the Last Ember—to one day free the Hollow King from his curse."'
    ]
  }
};

export const ENDING_LINES = [
  'As The Hollow King kneels, the corrupted violet flame fades into quiet golden embers.',
  'The Last Ember Core merges with the mark upon Kael’s hand, igniting the Sanctuary sky with warm dawn.',
  'Across Eldoria, the mist lifts from Whispering Woods, and the ancient bells of Ashenfall ring once more.',
  'Your forgotten past is now legend. Thank you for playing THE LAST EMBER.'
];
