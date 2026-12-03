import Phaser from 'phaser';
import { SOLID_TILES, TILE_SIZE, ZONES, ZONE_NAMES } from '../utils/constants.js';
import { WORLD_MAPS } from '../data/maps.js';
import { ITEMS } from '../data/items.js';
import { ENDING_LINES } from '../data/dialogue.js';
import { dist } from '../utils/helpers.js';
import { saveSystem } from '../systems/SaveSystem.js';
import { InventorySystem } from '../systems/InventorySystem.js';
import { QuestSystem } from '../systems/QuestSystem.js';
import { DialogueSystem } from '../systems/DialogueSystem.js';
import { CombatSystem } from '../systems/CombatSystem.js';
import { audioSystem } from '../systems/AudioSystem.js';
import { Player } from '../entities/Player.js';
import { Enemy } from '../entities/Enemy.js';
import { Boss } from '../entities/Boss.js';
import { NPC } from '../entities/NPC.js';

export default class GameScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameScene' });
    this.zoneColliders = [];
    this.bonfireSparkPool = [];
  }

  init(data) {
    this.isNewGame = Boolean(data?.isNewGame);
  }

  create() {
    this.gameState = saveSystem.state;
    this.inventorySystem = new InventorySystem(this.gameState);
    this.questSystem = new QuestSystem(this.gameState, this.inventorySystem, (evt, payload) => {
      this.handleQuestEvent(evt, payload);
    });
    this.dialogueSystem = new DialogueSystem(this);
    this.combatSystem = new CombatSystem(this);

    this.isModalPaused = false;
    this.isTransitioning = false;
    this.lastTrapHitAt = 0;
    this.lastBonfireSparkAt = 0;

    saveSystem.setErrorHandler((msg) => {
      this.events.emit('ui:toast', `Save Warning: ${msg}`);
    });

    // Input setup
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys('W,A,S,D,SHIFT,SPACE,E,J,K,L,U,I,Q,ONE,TWO,THREE,ESC');

    // Launch HUD/UI scene cleanly
    if (this.scene.isActive('UIScene')) {
      this.scene.stop('UIScene');
    }
    this.scene.launch('UIScene');

    this.loadZone(this.gameState.zone, this.gameState.player.x, this.gameState.player.y);

    // Input handlers
    const onPointerDown = (pointer) => {
      audioSystem.ensureContext();
      if (this.isModalPaused || this.dialogueSystem.isOpen || this.isTransitioning) return;
      const ui = this.scene.get('UIScene');
      if (ui && ui.isPointerOverUI && ui.isPointerOverUI(pointer)) return;
      const worldPt = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      this.player.tryAttack(this.time.now, worldPt);
    };
    this.input.on('pointerdown', onPointerDown);

    this.keys.J.on('down', () => {
      if (this.canAct()) this.player.tryAttack(this.time.now);
    });
    this.keys.K.on('down', () => {
      if (this.canAct()) this.player.trySkill(this.time.now);
    });
    this.keys.L.on('down', () => {
      if (this.canAct()) this.player.tryDashSkill(this.time.now);
    });
    this.keys.TWO.on('down', () => {
      if (this.canAct()) this.player.tryDashSkill(this.time.now);
    });
    this.keys.U.on('down', () => {
      if (this.canAct()) this.player.tryWardSkill(this.time.now);
    });
    this.keys.THREE.on('down', () => {
      if (this.canAct()) this.player.tryWardSkill(this.time.now);
    });
    this.keys.SPACE.on('down', () => {
      if (this.canAct()) this.player.tryRoll(this.time.now, this.cursors, this.keys);
    });
    this.keys.E.on('down', () => {
      if (this.isTransitioning) return;
      if (this.dialogueSystem.isOpen) {
        audioSystem.playClick();
        this.dialogueSystem.advance();
      } else if (!this.isModalPaused) {
        this.tryInteract();
      }
    });
    this.keys.Q.on('down', () => {
      if (this.canAct()) this.useQuickPotion();
    });
    this.keys.ONE.on('down', () => {
      if (this.canAct()) this.useQuickPotion();
    });
    this.keys.I.on('down', () => {
      if (!this.dialogueSystem.isOpen && !this.isTransitioning) {
        this.events.emit('ui:toggle_menu', 'inventory');
      }
    });
    this.keys.ESC.on('down', () => {
      if (this.dialogueSystem.isOpen) {
        this.dialogueSystem.close(false);
      } else if (!this.isTransitioning) {
        this.events.emit('ui:handle_esc');
      }
    });

    // External UI / Touch listeners
    const onModalState = (paused) => {
      this.isModalPaused = paused;
      if (paused && this.player) this.player.setVelocity(0, 0);
    };
    const onInputAttack = () => {
      if (this.canAct()) this.player.tryAttack(this.time.now);
    };
    const onInputSkill = () => {
      if (this.canAct()) this.player.trySkill(this.time.now);
    };
    const onInputSkill2 = () => {
      if (this.canAct()) this.player.tryDashSkill(this.time.now);
    };
    const onInputSkill3 = () => {
      if (this.canAct()) this.player.tryWardSkill(this.time.now);
    };
    const onInputRoll = () => {
      if (this.canAct()) this.player.tryRoll(this.time.now, this.cursors, this.keys);
    };
    const onInputInteract = () => {
      if (this.dialogueSystem.isOpen) {
        this.dialogueSystem.advance();
      } else if (this.canAct()) {
        this.tryInteract();
      }
    };
    const onInputPotion = () => {
      if (this.canAct()) this.useQuickPotion();
    };
    const onInputJoystick = ({ dx, dy }) => {
      if (this.player) this.player.virtualInput = { dx, dy };
    };

    this.events.on('ui:modal_state', onModalState);
    this.events.on('input:attack', onInputAttack);
    this.events.on('input:skill', onInputSkill);
    this.events.on('input:skill2', onInputSkill2);
    this.events.on('input:skill3', onInputSkill3);
    this.events.on('input:roll', onInputRoll);
    this.events.on('input:interact', onInputInteract);
    this.events.on('input:potion', onInputPotion);
    this.events.on('input:joystick', onInputJoystick);

    // Prevent listener leaks across scene restarts
    this.events.once('shutdown', () => {
      this.input.off('pointerdown', onPointerDown);
      Object.values(this.keys || {}).forEach((k) => k.removeAllListeners());
      this.events.off('ui:modal_state', onModalState);
      this.events.off('input:attack', onInputAttack);
      this.events.off('input:skill', onInputSkill);
      this.events.off('input:skill2', onInputSkill2);
      this.events.off('input:skill3', onInputSkill3);
      this.events.off('input:roll', onInputRoll);
      this.events.off('input:interact', onInputInteract);
      this.events.off('input:potion', onInputPotion);
      this.events.off('input:joystick', onInputJoystick);
      saveSystem.setErrorHandler(null);
      this.clearZoneObjects();
    });

    if (this.isNewGame) {
      saveSystem.saveGame();
      this.time.delayedCall(450, () => {
        this.events.emit('ui:toast', 'You awaken in Ashenfall Village. Speak with Elder Rowan [E].');
      });
    }
  }

  getMapData(zoneId) {
    return this.cache.json.get(`map_${zoneId}`) || WORLD_MAPS[zoneId];
  }

  canAct() {
    return !this.isModalPaused && !this.dialogueSystem.isOpen && !this.isTransitioning && this.player && !this.player.isDead;
  }

  handleQuestEvent(evt, payload) {
    if (evt === 'quest_started') {
      this.events.emit('ui:toast', `New Quest: ${payload.title}`);
    } else if (evt === 'quest_ready') {
      this.events.emit('ui:toast', `Quest Ready! Return to ${payload.turnInName || payload.turnInNpc}.`);
    } else if (evt === 'quest_completed') {
      if (payload.reward?.xp && this.player) {
        this.player.gainXP(payload.reward.xp);
      }
      if (payload.overflowItems && payload.overflowItems.length > 0 && this.player) {
        payload.overflowItems.forEach((itemId, idx) => {
          this.spawnLootPickup(this.player.x + (idx - 0.5) * 16, this.player.y + 14, itemId);
        });
        this.events.emit('ui:toast', `Quest Complete: ${payload.title}! (Bag full: reward dropped nearby)`);
      } else {
        this.events.emit('ui:toast', `Quest Complete: ${payload.title}!`);
      }
      audioSystem.playLevelUp();
      saveSystem.saveGame();
    }
    this.events.emit('ui:refresh');
  }

  useQuickPotion() {
    const used = this.inventorySystem.useQuickPotion();
    if (used) {
      this.combatSystem.spawnHealEffect(this.player.x, this.player.y);
      this.events.emit('ui:toast', `Used ${used.name}`);
      this.events.emit('ui:refresh');
    } else {
      this.events.emit('ui:toast', 'No healing potions left!');
    }
  }

  addZoneCollider(objA, objB, collideCallback = null, isOverlap = false) {
    const col = isOverlap
      ? this.physics.add.overlap(objA, objB, collideCallback)
      : this.physics.add.collider(objA, objB, collideCallback);
    this.zoneColliders.push(col);
    return col;
  }

  loadZone(zoneId, spawnX, spawnY) {
    this.clearZoneObjects();

    const mapDef = this.getMapData(zoneId);
    this.gameState.zone = zoneId;
    if (!this.gameState.unlockedZones.includes(zoneId)) {
      this.gameState.unlockedZones.push(zoneId);
    }

    audioSystem.playBGM(zoneId);
    audioSystem.playAmbient(zoneId);

    const map = this.make.tilemap({
      data: mapDef.tiles,
      tileWidth: TILE_SIZE,
      tileHeight: TILE_SIZE
    });
    const tileset = map.addTilesetImage('world_tileset', 'world_tileset', TILE_SIZE, TILE_SIZE, 0, 0);
    this.groundLayer = map.createLayer(0, tileset, 0, 0);
    this.groundLayer.setDepth(1);
    this.groundLayer.setCollision(Array.from(SOLID_TILES));

    const worldW = mapDef.width * TILE_SIZE;
    const worldH = mapDef.height * TILE_SIZE;
    this.physics.world.setBounds(0, 0, worldW, worldH);
    this.cameras.main.setZoom(2);
    this.cameras.main.setBounds(0, 0, worldW, worldH);

    // Groups
    this.interactables = [];
    this.traps = [];
    this.pickups = [];
    this.npcsGroup = this.physics.add.staticGroup();
    this.envSolidGroup = this.physics.add.staticGroup();
    this.gateGroup = this.physics.add.staticGroup();
    this.enemiesGroup = this.physics.add.group();
    this.enemyProjectiles = this.physics.add.group();
    this.enemyHpGraphics = this.add.graphics().setDepth(31);

    // Player
    const px = spawnX ?? mapDef.spawnDefault.x * TILE_SIZE + 16;
    const py = spawnY ?? mapDef.spawnDefault.y * TILE_SIZE + 16;
    this.gameState.player.x = px;
    this.gameState.player.y = py;

    this.player = new Player(this, px, py);
    this.addZoneCollider(this.player, this.groundLayer);
    this.addZoneCollider(this.player, this.npcsGroup);
    this.addZoneCollider(this.player, this.envSolidGroup);
    this.addZoneCollider(this.player, this.gateGroup);

    this.cameras.main.startFollow(this.player, true, 0.14, 0.14);

    // Environment structures (integer scale = 1)
    if (mapDef.envObjects) {
      mapDef.envObjects.forEach((obj) => {
        const ox = obj.x * TILE_SIZE;
        const oy = obj.y * TILE_SIZE;
        const prefix = obj.tex || 'env_props';
        const frameKey = `${prefix}_${obj.frame}`;
        if (obj.solid) {
          const sp = this.envSolidGroup.create(ox, oy, 'game', frameKey);
          sp.setScale(1);
          sp.setDepth(Math.min(26, 12 + Math.floor(oy / 64)));
          const bw = obj.bodyW || 32;
          const bh = obj.bodyH || 24;
          sp.refreshBody();
          sp.body.setSize(bw, bh);
          sp.body.setOffset(
            Math.round((sp.displayWidth - bw) / 2),
            Math.round(sp.displayHeight - bh - 4)
          );
        } else {
          const sp = this.add.sprite(ox, oy, 'game', frameKey);
          sp.setScale(1);
          sp.setDepth(obj.frame === 10 ? 11 : 22);
        }
      });
    }

    // Bonfires
    mapDef.bonfires.forEach((bf) => {
      const isLit = this.gameState.litBonfires.includes(bf.id) || bf.lit;
      const bx = bf.x * TILE_SIZE + 16;
      const by = bf.y * TILE_SIZE + 16;
      const sprite = this.add.sprite(bx, by, 'game', isLit ? 'props_1' : 'props_0').setDepth(15).setScale(1);
      if (isLit) sprite.play('bonfire_lit');
      const glow = this.add.circle(bx, by, 34, 0xff7b29, isLit ? 0.14 : 0).setDepth(3);
      const prompt = this.makePrompt(bx, by - 22, '[E] Rest & Save');
      this.interactables.push({ kind: 'bonfire', id: bf.id, x: bx, y: by, sprite, glow, prompt });
    });

    // Props
    mapDef.props.forEach((pr) => {
      const x = pr.x * TILE_SIZE + 16;
      const y = pr.y * TILE_SIZE + 16;
      const frameMap = { quest_board: 5, lore: 6, barrel: 12, crate: 13, brazier: 14 };
      const sprite = this.add.sprite(x, y, 'game', `props_${frameMap[pr.type] ?? 12}`).setDepth(15).setScale(1);
      if (pr.type === 'brazier') {
        this.add.circle(x, y, 26, 0xff7b29, 0.12).setDepth(3);
      }
      if (pr.type === 'quest_board' || pr.type === 'lore') {
        const prompt = this.makePrompt(x, y - 22, pr.type === 'quest_board' ? '[E] Board' : '[E] Read');
        this.interactables.push({ kind: 'lore', dialogueId: pr.dialogueId, x, y, sprite, prompt });
      }
    });

    // Chests
    mapDef.chests.forEach((ch) => {
      const opened = this.gameState.openedChests.includes(ch.id);
      const x = ch.x * TILE_SIZE + 16;
      const y = ch.y * TILE_SIZE + 16;
      const sprite = this.add.sprite(x, y, 'game', opened ? 'props_4' : 'props_3').setDepth(15).setScale(1);
      const prompt = this.makePrompt(x, y - 20, '[E] Open Chest');
      this.interactables.push({ kind: 'chest', data: ch, opened, x, y, sprite, prompt });
    });

    // Rune Switches & Locked Gate
    if (mapDef.switches) {
      mapDef.switches.forEach((sw) => {
        const active = this.gameState.activatedSwitches.includes(sw.id);
        const x = sw.x * TILE_SIZE + 16;
        const y = sw.y * TILE_SIZE + 16;
        const sprite = this.add.sprite(x, y, 'game', active ? 'props_8' : 'props_7').setDepth(12).setScale(1);
        const prompt = this.makePrompt(x, y - 20, '[E] Activate Rune');
        this.interactables.push({ kind: 'switch', id: sw.id, active, x, y, sprite, prompt });
      });
    }

    if (mapDef.lockedGate && !this.gameState.flags[mapDef.lockedGate.flag]) {
      mapDef.lockedGate.tiles.forEach((gt) => {
        const gSprite = this.gateGroup.create(gt.x * TILE_SIZE + 16, gt.y * TILE_SIZE + 16, 'game', 'props_9').setDepth(16).setScale(1);
        gSprite.refreshBody();
      });
    }

    // Spike Traps
    if (mapDef.traps) {
      mapDef.traps.forEach((tr) => {
        const x = tr.x * TILE_SIZE + 16;
        const y = tr.y * TILE_SIZE + 16;
        this.add.sprite(x, y, 'game', 'props_15').setDepth(10).setScale(1);
        this.traps.push({ x, y });
      });
    }

    // Portals
    mapDef.portals.forEach((pt) => {
      const x = pt.x * TILE_SIZE + 16;
      const y = pt.y * TILE_SIZE + 16;
      const sprite = this.add.sprite(x, y, 'game', 'props_11').setDepth(14).setScale(1);
      this.tweens.add({ targets: sprite, alpha: 0.55, duration: 750, yoyo: true, repeat: -1 });
      const prompt = this.makePrompt(x, y - 22, `[E] ${pt.label}`);
      this.interactables.push({ kind: 'portal', data: pt, x, y, sprite, prompt });
    });

    // NPCs
    mapDef.npcs.forEach((n) => {
      const npc = new NPC(this, n.x * TILE_SIZE + 16, n.y * TILE_SIZE + 16, n);
      this.npcsGroup.add(npc);
      npc.refreshBody();
      this.interactables.push({ kind: 'npc', npc, x: npc.x, y: npc.y, prompt: npc.promptText });
    });

    // Enemies
    mapDef.enemies.forEach((en) => {
      const enemy = new Enemy(this, en.x * TILE_SIZE + 16, en.y * TILE_SIZE + 16, en.type);
      this.enemiesGroup.add(enemy);
    });
    this.addZoneCollider(this.enemiesGroup, this.groundLayer);
    this.addZoneCollider(this.enemiesGroup, this.envSolidGroup);
    this.addZoneCollider(this.enemiesGroup, this.gateGroup);
    this.addZoneCollider(this.enemiesGroup, this.enemiesGroup);

    // Boss
    this.activeBoss = null;
    if (mapDef.boss && !this.gameState.flags[mapDef.boss.flag]) {
      this.activeBoss = new Boss(
        this,
        mapDef.boss.x * TILE_SIZE + 16,
        mapDef.boss.y * TILE_SIZE + 16,
        mapDef.boss.type,
        mapDef.boss.flag
      );
      this.addZoneCollider(this.activeBoss, this.groundLayer);
      this.addZoneCollider(this.activeBoss, this.envSolidGroup);
      this.addZoneCollider(this.activeBoss, this.gateGroup);
    }

    // Enemy Projectiles
    this.addZoneCollider(this.enemyProjectiles, this.groundLayer, (proj) => proj.destroy());
    this.addZoneCollider(
      this.player,
      this.enemyProjectiles,
      (_player, proj) => {
        if (!proj.active) return;
        const dmg = proj.damage || 12;
        this.player.takeDamage(dmg, proj.x, proj.y);
        proj.destroy();
      },
      true
    );

    // Ambient overlay & particles
    this.ambientOverlay = this.add
      .rectangle(worldW / 2, worldH / 2, worldW, worldH, mapDef.ambientColor, mapDef.ambientAlpha)
      .setDepth(28);

    this.zoneParticles = [];
    for (let i = 0; i < 18; i++) {
      const col = zoneId === ZONES.WOODS ? 0x86efac : zoneId === ZONES.SANCTUARY ? 0x9d4edd : 0xff7b29;
      const p = this.add.circle(Math.random() * worldW, Math.random() * worldH, 1.5, col, 0.5).setDepth(29);
      p.vy = 10 + Math.random() * 16;
      p.vx = (Math.random() - 0.5) * 12;
      p.worldW = worldW;
      p.worldH = worldH;
      this.zoneParticles.push(p);
    }

    // Notify quest & UI
    this.questSystem.recordAction('zone', zoneId, 1);
    this.events.emit('boss:hide');
    this.events.emit('zone:changed', ZONE_NAMES[zoneId]);
    this.events.emit('ui:refresh');
    this.cameras.main.fadeIn(350, 7, 9, 16);
  }

  clearZoneObjects() {
    if (this.zoneColliders.length) {
      const world = this.physics?.world;
      if (world) {
        this.zoneColliders.forEach((c) => {
          if (c && c.world) world.removeCollider(c);
        });
      }
      this.zoneColliders = [];
    }
    this.time?.removeAllEvents();
    this.tweens?.killAll();
    this.combatSystem?.resetPools();
    this.bonfireSparkPool = [];
    this.children?.removeAll(true);
    this.interactables = [];
    this.pickups = [];
    this.zoneParticles = [];
    this.enemyHpGraphics = null;
  }

  makePrompt(x, y, text) {
    return this.add
      .text(x, y, text, {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        color: '#ffd166',
        backgroundColor: '#090b14dd',
        padding: { x: 4, y: 2 },
        resolution: 2
      })
      .setOrigin(0.5)
      .setDepth(36)
      .setVisible(false);
  }

  spawnEnemyProjectile(x, y, angle, speed, damage, fxFrame = 4, tint = 0xffffff) {
    const proj = this.enemyProjectiles.create(x, y, 'game', `fx_${fxFrame}`);
    proj.setDepth(25);
    proj.setScale(1);
    proj.setRotation(angle);
    proj.setTint(tint);
    proj.damage = damage;
    proj.body.setSize(16, 16);
    proj.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
    this.time.delayedCall(2200, () => {
      if (proj.active) proj.destroy();
    });
  }

  spawnLootPickup(x, y, itemId) {
    const def = ITEMS[itemId];
    if (!def) return;
    const sprite = this.add.sprite(x, y, 'game', `items_${def.iconFrame}`).setDepth(16).setScale(1);
    sprite.setDisplaySize(20, 20);
    this.tweens.add({ targets: sprite, y: y - 4, duration: 550, yoyo: true, repeat: -1 });
    this.pickups.push({ sprite, itemId, x, y });
  }

  tryInteract() {
    let best = null;
    let bestD = 44;
    for (const item of this.interactables) {
      const d = dist(this.player.x, this.player.y, item.x, item.y);
      if (d < bestD) {
        bestD = d;
        best = item;
      }
    }
    if (!best) return;

    this.player.play('kael_interact', true);
    audioSystem.playClick();

    if (best.kind === 'npc') {
      this.questSystem.recordAction('talk', best.npc.npcId, 1);
      this.dialogueSystem.start(best.npc.dialogueId);
    } else if (best.kind === 'lore') {
      this.questSystem.recordAction('interact', best.dialogueId, 1);
      this.dialogueSystem.start(best.dialogueId);
    } else if (best.kind === 'chest') {
      if (best.opened) {
        this.events.emit('ui:toast', 'This chest is empty.');
        return;
      }
      best.opened = true;
      best.sprite.setFrame('props_4');
      this.gameState.openedChests.push(best.data.id);
      this.gameState.player.gold += best.data.gold || 0;
      const names = [];
      const dropped = [];
      (best.data.items || []).forEach((itemId, idx) => {
        if (this.inventorySystem.addItem(itemId, 1)) {
          if (ITEMS[itemId]) names.push(ITEMS[itemId].name);
        } else {
          this.spawnLootPickup(best.x + (idx - 0.5) * 14, best.y + 14, itemId);
          dropped.push(ITEMS[itemId]?.name || itemId);
        }
      });
      audioSystem.playChest();
      this.questSystem.recordAction('chest', 'any', 1);
      saveSystem.saveGame();
      const extra = dropped.length ? ` (Bag full: dropped ${dropped.join(', ')})` : '';
      this.events.emit('ui:toast', `Found +${best.data.gold}G ${names.length ? '& ' + names.join(', ') : ''}${extra}`);
      this.events.emit('ui:refresh');
    } else if (best.kind === 'bonfire') {
      if (!this.gameState.litBonfires.includes(best.id)) {
        this.gameState.litBonfires.push(best.id);
      }
      best.sprite.play('bonfire_lit');
      best.glow.setAlpha(0.16);
      const stats = this.inventorySystem.getComputedStats();
      this.gameState.player.hp = stats.maxHp;
      this.gameState.player.stamina = stats.maxStamina;
      this.gameState.player.x = best.x;
      this.gameState.player.y = best.y + 22;
      this.gameState.checkpoint = { zone: this.gameState.zone, x: best.x, y: best.y + 22 };
      const res = saveSystem.saveGame();
      audioSystem.playBonfire();
      this.combatSystem.spawnHealEffect(this.player.x, this.player.y);
      this.events.emit('ui:toast', res.ok ? 'Bonfire Restored! HP Full & Progress Saved.' : 'Bonfire Restored! (Save error)');
      this.events.emit('ui:refresh');
    } else if (best.kind === 'switch') {
      if (best.active) return;
      best.active = true;
      best.sprite.setFrame('props_8');
      if (!this.gameState.activatedSwitches.includes(best.id)) {
        this.gameState.activatedSwitches.push(best.id);
      }
      const mapDef = this.getMapData(this.gameState.zone);
      const allActive = mapDef.switches.every((s) => this.gameState.activatedSwitches.includes(s.id));
      if (allActive) {
        this.gameState.flags[mapDef.lockedGate.flag] = true;
        this.gateGroup.clear(true, true);
        audioSystem.playLevelUp();
        this.combatSystem.shake(0.008, 220);
        this.questSystem.syncDynamicObjectives();
        saveSystem.saveGame();
        this.events.emit('ui:toast', 'Ancient Seal Broken! The North Sanctum Gate is open!');
      } else {
        this.events.emit('ui:toast', 'Rune Activated (1/2). Find the twin rune!');
      }
    } else if (best.kind === 'portal') {
      this.enterPortal(best.data);
    }
  }

  enterPortal(portal) {
    if (this.isTransitioning) return;
    if (portal.requiresFlag && !this.gameState.flags[portal.requiresFlag]) {
      this.events.emit('ui:toast', 'Sealed! Defeat the Ember Guardian first.');
      return;
    }
    this.isTransitioning = true;
    this.player.setVelocity(0, 0);
    this.cameras.main.fadeOut(280, 7, 9, 16);
    this.time.delayedCall(290, () => {
      this.isTransitioning = false;
      const nx = portal.targetX * TILE_SIZE + 16;
      const ny = portal.targetY * TILE_SIZE + 16;
      this.loadZone(portal.targetZone, nx, ny);
      saveSystem.saveGame();
    });
  }

  onSubBossDefeated(bossId) {
    if (bossId === 'ember_guardian') {
      saveSystem.saveGame();
      this.events.emit('ui:toast', 'Ember Guardian defeated! North Portal to Ember Sanctuary unlocked!');
      this.events.emit('ui:refresh');
      audioSystem.playBGM(this.gameState.zone);
    }
  }

  handlePlayerDeath() {
    this.scene.stop('UIScene');
    this.scene.start('GameOverScene');
  }

  triggerEnding() {
    this.isModalPaused = true;
    saveSystem.saveGame();
    this.events.emit('ui:show_ending', ENDING_LINES);
  }

  drawEnemyHpBars() {
    if (!this.enemyHpGraphics) return;
    const g = this.enemyHpGraphics;
    g.clear();
    const enemies = this.enemiesGroup.getChildren();
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.active || e.isDead || !e.showHpBar) continue;
      const bx = Math.round(e.x - 13);
      const by = Math.round(e.y - 24);
      const fillW = Math.max(0, Math.round(24 * (e.hp / e.maxHp)));
      g.fillStyle(0x0b0d17, 0.9);
      g.fillRect(bx, by, 26, 4);
      g.fillStyle(e.def.isMiniBoss ? 0xa855f7 : 0xd92638, 1);
      g.fillRect(bx + 1, by + 1, fillW, 2);
    }
  }

  spawnPooledBonfireSpark(x, y) {
    let sp = this.bonfireSparkPool.find((r) => !r.visible && r.scene);
    if (!sp) {
      sp = this.add.rectangle(0, 0, 2, 2, 0xff7b29).setDepth(16).setVisible(false);
      this.bonfireSparkPool.push(sp);
    }
    sp.setPosition(x + (Math.random() * 12 - 6), y - 4)
      .setFillStyle(Math.random() < 0.5 ? 0xff7b29 : 0xffd166)
      .setAlpha(1)
      .setVisible(true);
    this.tweens.add({
      targets: sp,
      y: sp.y - 16 - Math.random() * 8,
      x: sp.x + (Math.random() * 10 - 5),
      alpha: 0,
      duration: 520,
      onComplete: () => {
        if (sp.scene) sp.setVisible(false);
      }
    });
  }

  update(time, delta) {
    if (!this.player) return;

    const dt = delta / 1000;
    for (const p of this.zoneParticles) {
      p.y -= p.vy * dt;
      p.x += p.vx * dt;
      if (p.y < 0) {
        p.y = p.worldH;
        p.x = Math.random() * p.worldW;
      }
    }

    if (time - this.lastBonfireSparkAt > 260) {
      this.lastBonfireSparkAt = time;
      for (const item of this.interactables) {
        if (item.kind === 'bonfire' && (this.gameState.litBonfires.includes(item.id) || item.glow?.alpha > 0)) {
          this.spawnPooledBonfireSpark(item.x, item.y);
        }
      }
    }

    if (this.isModalPaused || this.dialogueSystem.isOpen || this.isTransitioning) {
      this.player.setVelocity(0, 0);
      return;
    }

    this.player.update(time, delta, this.cursors, this.keys);
    this.gameState.player.x = this.player.x;
    this.gameState.player.y = this.player.y;

    this.enemiesGroup.getChildren().forEach((enemy) => {
      if (enemy.active) enemy.update(time, this.player);
    });
    this.drawEnemyHpBars();

    if (this.activeBoss && this.activeBoss.active && !this.activeBoss.isDead) {
      this.activeBoss.update(time, this.player);
    }

    for (const item of this.interactables) {
      const d = dist(this.player.x, this.player.y, item.x, item.y);
      const show = d < 42 && !(item.kind === 'chest' && item.opened) && !(item.kind === 'switch' && item.active);
      if (item.prompt) item.prompt.setVisible(show);
    }

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      if (dist(this.player.x, this.player.y, pk.x, pk.y) < 22) {
        const added = this.inventorySystem.addItem(pk.itemId, 1);
        if (added) {
          audioSystem.playClick();
          this.questSystem.syncDynamicObjectives();
          if (ITEMS[pk.itemId]?.type === 'quest') {
            saveSystem.saveGame();
          }
          this.events.emit('ui:toast', `Picked up ${ITEMS[pk.itemId]?.name || pk.itemId}`);
          this.events.emit('ui:refresh');
          pk.sprite.destroy();
          this.pickups.splice(i, 1);
        }
      }
    }

    if (time - this.lastTrapHitAt > 900) {
      for (const tr of this.traps) {
        if (dist(this.player.x, this.player.y, tr.x, tr.y) < 15 && !this.player.isRolling) {
          this.lastTrapHitAt = time;
          this.player.takeDamage(12, tr.x, tr.y);
          break;
        }
      }
    }

    this.events.emit('hud:tick');
  }
}
