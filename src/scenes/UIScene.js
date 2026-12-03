import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, RARITY_COLORS, ITEM_TYPES } from '../utils/constants.js';
import { drawPixelPanel, isTouchDevice } from '../utils/helpers.js';
import { ITEMS, SHOP_STOCK, BLACKSMITH_STOCK, MERCHANT_STOCK } from '../data/items.js';
import { saveSystem } from '../systems/SaveSystem.js';
import { audioSystem } from '../systems/AudioSystem.js';

const FONT = 'Consolas, "Courier New", monospace';

export default class UIScene extends Phaser.Scene {
  constructor() {
    super({ key: 'UIScene' });
    this.modalContainer = null;
    this.activeTab = null;
    this.selectedInvIndex = 0;
    this.shopMode = 'buy';
    this.shopKey = 'all';
    this.shopTitle = 'Merchant';
    this.shopSellPage = 0;
    this.toastTimer = null;
    this.hudCache = {};
  }

  create() {
    this.hudCache = {};
    this.gameScene = this.scene.get('GameScene');
    this.buildHUD();
    this.buildSkillBar();
    this.buildDialogueBox();
    this.buildBossBar();
    this.buildTouchControls();

    const gs = this.gameScene.events;
    const listeners = [
      ['hud:tick', () => this.updateHUD()],
      [
        'ui:refresh',
        () => {
          this.updateHUD();
          if (this.activeTab && this.activeTab !== 'shop' && this.activeTab !== 'ending') {
            this.renderModalTab(this.activeTab);
          }
        }
      ],
      ['zone:changed', (zoneName) => this.zoneText.setText(`◆ ${zoneName}`)],
      ['ui:toast', (msg) => this.showToast(msg)],
      ['dialogue:show', (payload) => this.showDialogue(payload)],
      ['dialogue:close', () => this.hideDialogue()],
      ['ui:open_shop', (data) => this.openShopModal(data)],
      ['ui:toggle_menu', (tab) => this.toggleMenu(tab)],
      [
        'ui:handle_esc',
        () => {
          if (this.activeTab) {
            audioSystem.playClick();
            this.closeModal();
          } else {
            this.toggleMenu('pause');
          }
        }
      ],
      ['boss:show', (data) => this.showBossBar(data)],
      ['boss:update', (data) => this.updateBossBar(data)],
      ['boss:hide', () => this.hideBossBar()],
      ['ui:show_ending', (lines) => this.openEndingModal(lines)]
    ];

    listeners.forEach(([evt, fn]) => gs.on(evt, fn));

    // Cleanly detach every GameScene listener on UIScene shutdown
    this.events.once('shutdown', () => {
      if (this.toastTimer) {
        this.toastTimer.remove(false);
        this.toastTimer = null;
      }
      if (this.gameScene?.events) {
        listeners.forEach(([evt, fn]) => this.gameScene.events.off(evt, fn));
      }
    });

    this.updateHUD();
  }

  buildHUD() {
    const hudPanel = this.add.graphics().setDepth(10);
    drawPixelPanel(hudPanel, 16, 14, 344, 108, 0x0d1120, 0xc89232, 0.94);

    this.add.rectangle(66, 68, 80, 80, 0x161c30).setStrokeStyle(2, 0xd49a35).setDepth(11);
    this.add.rectangle(66, 68, 74, 74, 0x101422).setStrokeStyle(1, 0x3b4466).setDepth(11);
    this.add.sprite(66, 68, 'game', 'portraits_0').setScale(0.92).setDepth(12);

    this.add.text(118, 25, 'HP', { fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: '#fda4af', stroke: '#05070e', strokeThickness: 3 }).setDepth(12);
    this.add.rectangle(148, 34, 196, 18, 0x090b14).setOrigin(0, 0.5).setStrokeStyle(1, 0x475569).setDepth(11);
    this.hpBar = this.add.rectangle(150, 34, 192, 14, 0xd92638).setOrigin(0, 0.5).setDepth(12);
    this.hpShine = this.add.rectangle(150, 30, 192, 4, 0xfb7185, 0.45).setOrigin(0, 0.5).setDepth(12);
    this.hpText = this.add.text(246, 34, '100 / 100', { fontFamily: FONT, fontSize: '12px', fontStyle: 'bold', color: '#ffffff', stroke: '#05070e', strokeThickness: 3 }).setOrigin(0.5).setDepth(13);

    this.add.text(118, 49, 'ST', { fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: '#7dd3fc', stroke: '#05070e', strokeThickness: 3 }).setDepth(12);
    this.add.rectangle(148, 58, 196, 15, 0x090b14).setOrigin(0, 0.5).setStrokeStyle(1, 0x475569).setDepth(11);
    this.stBar = this.add.rectangle(150, 58, 192, 11, 0x2589d8).setOrigin(0, 0.5).setDepth(12);
    this.stShine = this.add.rectangle(150, 55, 192, 3, 0x7dd3fc, 0.45).setOrigin(0, 0.5).setDepth(12);

    this.add.text(118, 69, 'XP', { fontFamily: FONT, fontSize: '11px', fontStyle: 'bold', color: '#fcd34d', stroke: '#05070e', strokeThickness: 2 }).setDepth(12);
    this.add.rectangle(148, 76, 196, 8, 0x090b14).setOrigin(0, 0.5).setStrokeStyle(1, 0x3b4466).setDepth(11);
    this.xpBar = this.add.rectangle(150, 76, 4, 4, 0xf59e0b).setOrigin(0, 0.5).setDepth(12);

    this.lvText = this.add.text(118, 91, 'Lv. 1', { fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#ffd166', stroke: '#05070e', strokeThickness: 3 }).setDepth(12);
    this.add.sprite(244, 99, 'game', 'items_18').setScale(0.7).setDepth(12);
    this.goldText = this.add.text(260, 91, '0 G', { fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#fde047', stroke: '#05070e', strokeThickness: 3 }).setDepth(12);

    this.zoneText = this.add.text(18, 130, '◆ Ashenfall Village', {
      fontFamily: FONT,
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#e2e8f0',
      backgroundColor: '#0b0e1ae6',
      padding: { x: 10, y: 5 }
    }).setDepth(12);

    const qPanel = this.add.graphics().setDepth(10);
    drawPixelPanel(qPanel, GAME_WIDTH - 320, 14, 304, 108, 0x0d1120, 0x64748b, 0.92);
    this.add.sprite(GAME_WIDTH - 298, 34, 'game', 'items_15').setScale(0.7).setDepth(12);
    this.questTrackerTitle = this.add.text(GAME_WIDTH - 282, 24, 'QUEST', {
      fontFamily: FONT,
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#ffd166',
      stroke: '#05070e',
      strokeThickness: 3
    }).setDepth(12);
    this.questTrackerBody = this.add.text(GAME_WIDTH - 304, 52, '', {
      fontFamily: FONT,
      fontSize: '13px',
      color: '#e2e8f0',
      wordWrap: { width: 278 },
      lineSpacing: 5
    }).setDepth(12);

    this.makeHudButton(GAME_WIDTH - 320, 146, 126, 34, '[I] Bag', () => this.toggleMenu('inventory'));
    this.makeHudButton(GAME_WIDTH - 184, 146, 122, 34, '[Esc] Menu', () => this.toggleMenu('pause'));

    const audioBg = this.add.rectangle(GAME_WIDTH - 34, 146, 36, 34, 0x151b30, 0.96).setStrokeStyle(2, 0xc89232).setDepth(11).setInteractive({ useHandCursor: true });
    this.audioHudIcon = this.add.sprite(GAME_WIDTH - 34, 146, 'game', 'audio_icons_0').setScale(0.75).setDepth(12);
    this.audioMuteSlash = this.add.text(GAME_WIDTH - 34, 146, '✕', {
      fontFamily: FONT,
      fontSize: '16px',
      fontStyle: 'bold',
      color: '#ef4444',
      stroke: '#05070e',
      strokeThickness: 3
    }).setOrigin(0.5).setDepth(13).setVisible(saveSystem.settings.muted);
    audioBg.on('pointerdown', () => {
      const next = saveSystem.saveSettings({ muted: !saveSystem.settings.muted });
      audioSystem.setSettings(next);
      if (!next.muted) audioSystem.playClick();
      this.audioMuteSlash.setVisible(next.muted);
      this.audioHudIcon.setAlpha(next.muted ? 0.45 : 1);
      if (this.activeTab === 'pause') this.renderModalTab('pause');
    });

    this.toastText = this.add
      .text(GAME_WIDTH / 2, 108, '', {
        fontFamily: FONT,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffd166',
        backgroundColor: '#0c1020ee',
        padding: { x: 16, y: 8 },
        stroke: '#04060c',
        strokeThickness: 3
      })
      .setOrigin(0.5)
      .setDepth(45)
      .setVisible(false);
  }

  buildSkillBar() {
    this.skillBarContainer = this.add.container(0, 0).setDepth(15);
    const y = GAME_HEIGHT - 46;
    const panelBg = this.add.graphics();
    drawPixelPanel(panelBg, GAME_WIDTH / 2 - 394, y - 34, 788, 68, 0x0b0f1d, 0x4b5575, 0.9);
    this.skillBarContainer.add(panelBg);

    const slots = [
      { x: GAME_WIDTH / 2 - 315, key: 'J', label: 'Slash', color: 0xff7b29, frame: 'fx_0', evt: 'input:attack' },
      { x: GAME_WIDTH / 2 - 189, key: 'K', label: 'Nova', color: 0x36e2f8, frame: 'fx_3', evt: 'input:skill', cdSlot: 1 },
      { x: GAME_WIDTH / 2 - 63, key: 'L', label: 'Dash', color: 0xf59e0b, frame: 'fx_8', evt: 'input:skill2', cdSlot: 2 },
      { x: GAME_WIDTH / 2 + 63, key: 'U', label: 'Ward', color: 0xa855f7, frame: 'fx_9', evt: 'input:skill3', cdSlot: 3 },
      { x: GAME_WIDTH / 2 + 189, key: 'SPC', label: 'Roll', color: 0x94a3b8, frame: 'fx_6', evt: 'input:roll' },
      { x: GAME_WIDTH / 2 + 315, key: 'Q', label: 'Pot', color: 0xef4444, frame: 'items_12', evt: 'input:potion', isPot: true }
    ];

    this.cooldownWidgets = {};
    slots.forEach((s) => {
      const bg = this.add.rectangle(s.x, y, 118, 48, 0x13192e, 0.96).setStrokeStyle(2, s.color).setInteractive({ useHandCursor: true });
      const iconBox = this.add.rectangle(s.x - 36, y, 34, 34, 0x0a0d18).setStrokeStyle(1, 0x3b4466);
      const icon = this.add.sprite(s.x - 36, y, 'game', s.frame).setScale(0.85);

      const keyBg = this.add.rectangle(s.x + 14, y - 10, 38, 16, 0x1f2742).setStrokeStyle(1, 0xc89232);
      const keyBadge = this.add.text(s.x + 14, y - 10, s.key, {
        fontFamily: FONT,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#ffd166'
      }).setOrigin(0.5);

      const lbl = this.add.text(s.x + 16, y + 10, s.label, {
        fontFamily: FONT,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#f1f5f9'
      }).setOrigin(0.5);

      bg.on('pointerover', () => bg.setFillStyle(0x202a4a, 1));
      bg.on('pointerout', () => bg.setFillStyle(0x13192e, 0.96));
      bg.on('pointerdown', () => this.gameScene.events.emit(s.evt));

      this.skillBarContainer.add([bg, iconBox, icon, keyBg, keyBadge, lbl]);

      if (s.isPot) this.potionLabel = lbl;
      if (s.cdSlot) {
        const mask = this.add.rectangle(s.x - 36, y, 34, 34, 0x04060c, 0.72).setVisible(false);
        const cdTxt = this.add.text(s.x - 36, y, '', {
          fontFamily: FONT,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#38bdf8',
          stroke: '#000',
          strokeThickness: 3
        }).setOrigin(0.5).setVisible(false);
        this.skillBarContainer.add([mask, cdTxt]);
        this.cooldownWidgets[s.cdSlot] = { mask, cdTxt };
      }
    });
  }

  makeHudButton(x, y, w, h, label, onClick) {
    const bg = this.add.rectangle(x + w / 2, y, w, h, 0x151b30, 0.96).setStrokeStyle(2, 0xc89232).setDepth(11).setInteractive({ useHandCursor: true });
    const txt = this.add.text(x + w / 2, y, label, { fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: '#f8fafc', stroke: '#05070e', strokeThickness: 2 }).setOrigin(0.5).setDepth(12);
    bg.on('pointerover', () => {
      bg.setFillStyle(0x242e4f, 1);
      txt.setColor('#ffd166');
    });
    bg.on('pointerout', () => {
      bg.setFillStyle(0x151b30, 0.96);
      txt.setColor('#f8fafc');
    });
    bg.on('pointerdown', () => {
      audioSystem.playClick();
      onClick();
    });
    return { bg, txt };
  }

  updateSkillCooldownWidget(slot, remMs) {
    const w = this.cooldownWidgets[slot];
    if (!w) return;
    const key = `cd_${slot}`;
    const txtVal = remMs > 40 ? (remMs / 1000).toFixed(1) : '';
    if (this.hudCache[key] === txtVal) return;
    this.hudCache[key] = txtVal;

    if (txtVal) {
      w.mask.setVisible(true);
      w.cdTxt.setText(txtVal).setVisible(true);
    } else {
      w.mask.setVisible(false);
      w.cdTxt.setVisible(false);
    }
  }

  updateHUD() {
    if (!this.gameScene || !this.gameScene.gameState) return;
    const p = this.gameScene.gameState.player;
    const stats = this.gameScene.inventorySystem.getComputedStats();
    const c = this.hudCache;

    const hpTextVal = `${Math.ceil(p.hp)} / ${stats.maxHp}`;
    if (c.hpTextVal !== hpTextVal) {
      c.hpTextVal = hpTextVal;
      const hpW = Math.round(192 * Phaser.Math.Clamp(p.hp / stats.maxHp, 0, 1));
      this.hpBar.width = hpW;
      this.hpShine.width = hpW;
      this.hpText.setText(hpTextVal);
    }

    const stW = Math.round(192 * Phaser.Math.Clamp(p.stamina / stats.maxStamina, 0, 1));
    if (c.stW !== stW) {
      c.stW = stW;
      this.stBar.width = stW;
      this.stShine.width = stW;
    }

    const xpW = p.xpToNext > 0 ? Math.max(2, Math.round(192 * Phaser.Math.Clamp(p.xp / p.xpToNext, 0, 1))) : 192;
    if (c.xpW !== xpW) {
      c.xpW = xpW;
      this.xpBar.width = xpW;
    }

    const lvVal = `Lv. ${p.level}${p.upgradePoints > 0 ? ` (+${p.upgradePoints})` : ''}`;
    if (c.lvVal !== lvVal) {
      c.lvVal = lvVal;
      this.lvText.setText(lvVal);
    }

    const goldVal = `${p.gold} G`;
    if (c.goldVal !== goldVal) {
      c.goldVal = goldVal;
      this.goldText.setText(goldVal);
    }

    const potCount =
      this.gameScene.inventorySystem.getItemCount('health_potion') +
      this.gameScene.inventorySystem.getItemCount('greater_potion');
    if (c.potCount !== potCount && this.potionLabel) {
      c.potCount = potCount;
      this.potionLabel.setText(`Pot (${potCount})`);
    }

    if (this.gameScene.player) {
      const now = this.gameScene.time.now;
      this.updateSkillCooldownWidget(1, this.gameScene.player.skillCooldownUntil - now);
      this.updateSkillCooldownWidget(2, this.gameScene.player.dashSkillCooldownUntil - now);
      this.updateSkillCooldownWidget(3, this.gameScene.player.wardSkillCooldownUntil - now);
    }

    const active = this.gameScene.questSystem.getActiveQuests();
    let qTitle = 'QUEST LOG';
    let qBody = 'All main quests complete!';
    if (active.length > 0) {
      const q = active[0];
      qTitle = q.isReadyToTurnIn ? `${q.title} [READY]` : q.title;
      qBody = q.objectives.map((o) => `• ${o.text} (${o.current}/${o.required})`).join('\n');
    }
    const qSig = `${qTitle}|${qBody}`;
    if (c.qSig !== qSig) {
      c.qSig = qSig;
      this.questTrackerTitle.setText(qTitle);
      this.questTrackerBody.setText(qBody);
    }
  }

  showToast(msg) {
    if (this.activeTab || this.dialogueContainer.visible) return;
    this.toastText.setText(`★ ${msg}`).setVisible(true).setAlpha(1);
    if (this.toastTimer) this.toastTimer.remove(false);
    this.toastTimer = this.time.delayedCall(2500, () => {
      if (this.toastText?.scene) this.toastText.setVisible(false);
    });
  }

  // --- BOSS BAR ---
  buildBossBar() {
    this.bossContainer = this.add.container(0, 0).setDepth(20).setVisible(false);
    const frame = this.add.graphics();
    drawPixelPanel(frame, GAME_WIDTH / 2 - 275, 14, 550, 62, 0x100b1c, 0x9d4edd, 0.94);
    const bg = this.add.rectangle(GAME_WIDTH / 2, 54, 516, 16, 0x07050c).setStrokeStyle(1, 0x6b21a8);
    this.bossFill = this.add.rectangle(GAME_WIDTH / 2 - 256, 54, 512, 12, 0xc0264c).setOrigin(0, 0.5);
    this.bossNameText = this.add.text(GAME_WIDTH / 2, 31, 'BOSS', {
      fontFamily: FONT,
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#f3e8ff',
      stroke: '#070910',
      strokeThickness: 4
    }).setOrigin(0.5);
    this.bossContainer.add([frame, bg, this.bossFill, this.bossNameText]);
  }

  showBossBar(data) {
    this.bossNameText.setText(`${data.name} — ${data.subtitle} (Phase ${data.phase})`);
    this.bossFill.width = Math.round(512 * (data.hp / data.maxHp));
    this.bossContainer.setVisible(true);
  }

  updateBossBar(data) {
    this.bossFill.width = Math.max(0, Math.round(512 * (data.hp / data.maxHp)));
    if (data.phase) {
      const base = this.bossNameText.text.split(' (Phase')[0];
      this.bossNameText.setText(`${base} (Phase ${data.phase})`);
    }
  }

  hideBossBar() {
    this.bossContainer.setVisible(false);
  }

  // --- DIALOGUE BOX ---
  buildDialogueBox() {
    this.dialogueContainer = this.add.container(0, 0).setDepth(40).setVisible(false);
    const g = this.add.graphics();
    drawPixelPanel(g, 160, GAME_HEIGHT - 196, GAME_WIDTH - 320, 174, 0x0d111f, 0xd49a35, 0.97);

    const portraitBg = this.add.rectangle(232, GAME_HEIGHT - 109, 108, 108, 0x161c30).setStrokeStyle(2, 0xd49a35);
    this.dlgPortrait = this.add.sprite(232, GAME_HEIGHT - 109, 'game', 'portraits_0').setScale(1.25);

    this.dlgName = this.add.text(308, GAME_HEIGHT - 174, '', {
      fontFamily: FONT,
      fontSize: '20px',
      fontStyle: 'bold',
      color: '#ffd166',
      stroke: '#05070e',
      strokeThickness: 3
    });
    this.dlgBody = this.add.text(308, GAME_HEIGHT - 140, '', {
      fontFamily: FONT,
      fontSize: '16px',
      color: '#f1f5f9',
      wordWrap: { width: GAME_WIDTH - 510 },
      lineSpacing: 6
    });

    this.dlgNextBg = this.add.rectangle(GAME_WIDTH - 238, GAME_HEIGHT - 48, 132, 36, 0x1d253d).setStrokeStyle(2, 0xd49a35).setInteractive({ useHandCursor: true });
    this.dlgNextTxt = this.add.text(GAME_WIDTH - 238, GAME_HEIGHT - 48, 'Next [E]', {
      fontFamily: FONT,
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#ffd166'
    }).setOrigin(0.5);
    this.dlgNextBg.on('pointerover', () => this.dlgNextBg.setFillStyle(0x2a3659));
    this.dlgNextBg.on('pointerout', () => this.dlgNextBg.setFillStyle(0x1d253d));
    this.dlgNextBg.on('pointerdown', () => {
      audioSystem.playClick();
      this.gameScene.dialogueSystem.advance();
    });

    this.dlgChoicesContainer = this.add.container(0, 0);
    this.dialogueContainer.add([g, portraitBg, this.dlgPortrait, this.dlgName, this.dlgBody, this.dlgNextBg, this.dlgNextTxt, this.dlgChoicesContainer]);
  }

  showDialogue(payload) {
    this.toastText.setVisible(false);
    this.skillBarContainer.setVisible(false);
    this.dlgPortrait.setFrame(`portraits_${payload.portrait ?? 0}`);
    this.dlgName.setText(payload.name);
    this.dlgBody.setText(payload.text);

    this.dlgChoicesContainer.removeAll(true);
    const choices = payload.choices || [];
    if (choices.length > 0) {
      this.dlgNextBg.setVisible(false);
      this.dlgNextTxt.setVisible(false);
      const btnW = Math.min(240, Math.floor((GAME_WIDTH - 500) / choices.length) - 10);
      choices.forEach((ch, idx) => {
        const bx = 308 + btnW / 2 + idx * (btnW + 12);
        const by = GAME_HEIGHT - 48;
        const bg = this.add.rectangle(bx, by, btnW, 34, 0x1a2238).setStrokeStyle(2, idx === 0 ? 0xffd166 : 0x64748b).setInteractive({ useHandCursor: true });
        const txt = this.add.text(bx, by, ch.label, {
          fontFamily: FONT,
          fontSize: '13px',
          fontStyle: 'bold',
          color: idx === 0 ? '#ffd166' : '#e2e8f0'
        }).setOrigin(0.5);
        bg.on('pointerover', () => bg.setFillStyle(0x2a3659));
        bg.on('pointerout', () => bg.setFillStyle(0x1a2238));
        bg.on('pointerdown', () => {
          audioSystem.playClick();
          this.gameScene.dialogueSystem.choose(idx);
        });
        this.dlgChoicesContainer.add([bg, txt]);
      });
    } else {
      this.dlgNextBg.setVisible(true);
      this.dlgNextTxt.setVisible(true);
      this.dlgNextTxt.setText(payload.hasMore ? 'Next [E]' : payload.action === 'shop' ? 'Shop [E]' : 'Close [E]');
    }
    this.dialogueContainer.setVisible(true);
  }

  hideDialogue() {
    this.dialogueContainer.setVisible(false);
    if (!this.activeTab) this.skillBarContainer.setVisible(true);
  }

  // --- MODALS ---
  closeModal() {
    if (this.modalContainer) {
      this.modalContainer.destroy(true);
      this.modalContainer = null;
    }
    this.activeTab = null;
    this.skillBarContainer.setVisible(true);
    this.gameScene.events.emit('ui:modal_state', false);
  }

  toggleMenu(tab = 'inventory') {
    audioSystem.playClick();
    if (this.activeTab === tab || (tab === 'inventory' && ['inventory', 'equipment', 'quests'].includes(this.activeTab))) {
      this.closeModal();
      return;
    }
    this.toastText.setVisible(false);
    this.skillBarContainer.setVisible(false);
    this.activeTab = tab;
    this.gameScene.events.emit('ui:modal_state', true);
    this.renderModalTab(tab);
  }

  renderModalTab(tab) {
    if (this.modalContainer) this.modalContainer.destroy(true);
    this.activeTab = tab;
    this.modalContainer = this.add.container(0, 0).setDepth(50);

    const overlay = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x04060c, 0.8).setInteractive();
    const panel = this.add.graphics();
    drawPixelPanel(panel, 160, 68, GAME_WIDTH - 320, GAME_HEIGHT - 136, 0x0d1120, 0xd49a35, 0.98);
    this.modalContainer.add([overlay, panel]);

    const tabs = [
      { id: 'inventory', label: 'Inventory' },
      { id: 'equipment', label: 'Gear & Stats' },
      { id: 'quests', label: 'Quests' },
      { id: 'pause', label: 'System' }
    ];
    tabs.forEach((t, i) => {
      const tx = 280 + i * 204;
      const isAct = t.id === tab;
      const bg = this.add.rectangle(tx, 108, 188, 38, isAct ? 0x2a3354 : 0x14192b).setStrokeStyle(2, isAct ? 0xffd166 : 0x475569).setInteractive({ useHandCursor: true });
      const txt = this.add.text(tx, 108, t.label, {
        fontFamily: FONT,
        fontSize: '16px',
        fontStyle: 'bold',
        color: isAct ? '#ffd166' : '#cbd5e1'
      }).setOrigin(0.5);
      bg.on('pointerdown', () => {
        audioSystem.playClick();
        this.renderModalTab(t.id);
      });
      this.modalContainer.add([bg, txt]);
    });

    const closeBtn = this.add.rectangle(GAME_WIDTH - 196, 108, 38, 38, 0x45121d).setStrokeStyle(2, 0xef4444).setInteractive({ useHandCursor: true });
    const closeTxt = this.add.text(GAME_WIDTH - 196, 108, 'X', { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#fecaca' }).setOrigin(0.5);
    closeBtn.on('pointerdown', () => {
      audioSystem.playClick();
      this.closeModal();
    });
    this.modalContainer.add([closeBtn, closeTxt]);

    if (tab === 'inventory') this.renderInventoryTab();
    if (tab === 'equipment') this.renderEquipmentTab();
    if (tab === 'quests') this.renderQuestsTab();
    if (tab === 'pause') this.renderPauseTab();
  }

  renderInventoryTab() {
    const inv = this.gameScene.gameState.inventory;
    const startX = 204;
    const startY = 160;

    for (let i = 0; i < 20; i++) {
      const col = i % 5;
      const row = Math.floor(i / 5);
      const sx = startX + col * 92;
      const sy = startY + row * 92;
      const slot = inv[i];
      const selected = i === this.selectedInvIndex;

      const box = this.add.rectangle(sx + 40, sy + 40, 82, 82, selected ? 0x1d2540 : 0x121728).setStrokeStyle(2, selected ? 0xffd166 : 0x3b4466).setInteractive({ useHandCursor: true });
      box.on('pointerdown', () => {
        audioSystem.playClick();
        this.selectedInvIndex = i;
        this.renderModalTab('inventory');
      });
      this.modalContainer.add(box);

      if (slot && ITEMS[slot.itemId]) {
        const def = ITEMS[slot.itemId];
        const icon = this.add.sprite(sx + 40, sy + 36, 'game', `items_${def.iconFrame}`).setScale(2);
        this.modalContainer.add(icon);
        if (slot.qty > 1) {
          const qtyTxt = this.add.text(sx + 74, sy + 72, `x${slot.qty}`, {
            fontFamily: FONT,
            fontSize: '14px',
            fontStyle: 'bold',
            color: '#ffd166',
            stroke: '#000',
            strokeThickness: 3
          }).setOrigin(1, 1);
          this.modalContainer.add(qtyTxt);
        }
      }
    }

    const detBg = this.add.graphics();
    drawPixelPanel(detBg, 692, 162, 380, 362, 0x101526, 0x4b5575, 0.96);
    this.modalContainer.add(detBg);

    const selSlot = inv[this.selectedInvIndex];
    if (selSlot && ITEMS[selSlot.itemId]) {
      const def = ITEMS[selSlot.itemId];
      const iconPreview = this.add.sprite(738, 206, 'game', `items_${def.iconFrame}`).setScale(1.5);
      const nameTxt = this.add.text(774, 186, def.name, {
        fontFamily: FONT,
        fontSize: '19px',
        fontStyle: 'bold',
        color: RARITY_COLORS[def.rarity] || '#ffffff'
      });
      const metaTxt = this.add.text(774, 212, `${def.rarity} ${def.type.toUpperCase()}`, {
        fontFamily: FONT,
        fontSize: '13px',
        color: '#94a3b8'
      });

      const statsLines = [];
      if (def.stats) Object.entries(def.stats).forEach(([k, v]) => statsLines.push(`+${v} ${k.toUpperCase()}`));
      if (def.effect?.healHp) statsLines.push(`Restores ${def.effect.healHp} HP`);
      if (def.effect?.healStamina) statsLines.push(`Restores ${def.effect.healStamina} Stamina`);
      statsLines.push(`Sell Value: ${Math.floor(def.value * 0.5)} G`);

      const descTxt = this.add.text(714, 250, `${def.description}\n\n${statsLines.join('\n')}`, {
        fontFamily: FONT,
        fontSize: '15px',
        color: '#e2e8f0',
        wordWrap: { width: 338 },
        lineSpacing: 5
      });

      this.modalContainer.add([iconPreview, nameTxt, metaTxt, descTxt]);

      const canEquip = [ITEM_TYPES.WEAPON, ITEM_TYPES.ARMOR, ITEM_TYPES.RING, ITEM_TYPES.AMULET].includes(def.type);
      const canUse = def.type === ITEM_TYPES.CONSUMABLE;

      if (canEquip || canUse) {
        const actBg = this.add.rectangle(800, 480, 154, 40, 0x1e3a2f).setStrokeStyle(2, 0x4ade80).setInteractive({ useHandCursor: true });
        const actTxt = this.add.text(800, 480, canEquip ? 'Equip' : 'Use', { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#bbf7d0' }).setOrigin(0.5);
        actBg.on('pointerdown', () => {
          audioSystem.playClick();
          if (canEquip) {
            this.gameScene.inventorySystem.equipFromInventory(this.selectedInvIndex);
          } else {
            this.gameScene.inventorySystem.useConsumable(this.selectedInvIndex);
            this.gameScene.combatSystem.spawnHealEffect(this.gameScene.player.x, this.gameScene.player.y);
          }
          this.updateHUD();
          this.renderModalTab('inventory');
        });
        this.modalContainer.add([actBg, actTxt]);
      }

      if (def.type !== ITEM_TYPES.QUEST) {
        const dropBg = this.add.rectangle(974, 480, 146, 40, 0x3b1822).setStrokeStyle(2, 0xef4444).setInteractive({ useHandCursor: true });
        const dropTxt = this.add.text(974, 480, 'Discard', { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#fecaca' }).setOrigin(0.5);
        dropBg.on('pointerdown', () => {
          audioSystem.playClick();
          this.gameScene.inventorySystem.removeItem(this.selectedInvIndex, 1);
          this.renderModalTab('inventory');
        });
        this.modalContainer.add([dropBg, dropTxt]);
      }
    } else {
      const emptyTxt = this.add.text(882, 344, 'Select an item\nto inspect details.', {
        fontFamily: FONT,
        fontSize: '16px',
        color: '#64748b',
        align: 'center'
      }).setOrigin(0.5);
      this.modalContainer.add(emptyTxt);
    }
  }

  renderEquipmentTab() {
    const eq = this.gameScene.gameState.equipment;
    const p = this.gameScene.gameState.player;
    const stats = this.gameScene.inventorySystem.getComputedStats();

    const slots = [
      { key: 'weapon', label: 'Weapon', y: 196 },
      { key: 'armor', label: 'Armor', y: 288 },
      { key: 'ring', label: 'Ring', y: 380 },
      { key: 'amulet', label: 'Amulet', y: 472 }
    ];

    slots.forEach((s) => {
      const item = eq[s.key] ? ITEMS[eq[s.key]] : null;
      const bg = this.add.rectangle(380, s.y, 356, 74, 0x13182a).setStrokeStyle(2, item ? 0x64748b : 0x4b5575);
      const lbl = this.add.text(262, s.y - 22, s.label.toUpperCase(), { fontFamily: FONT, fontSize: '12px', color: '#94a3b8' });
      const val = this.add.text(262, s.y + 2, item ? item.name : '— Empty —', {
        fontFamily: FONT,
        fontSize: '16px',
        fontStyle: 'bold',
        color: item ? RARITY_COLORS[item.rarity] : '#475569'
      });
      this.modalContainer.add([bg, lbl, val]);
      if (item) {
        this.modalContainer.add(this.add.sprite(230, s.y, 'game', `items_${item.iconFrame}`).setScale(1.5));
        const unBg = this.add.rectangle(512, s.y, 74, 28, 0x261724).setStrokeStyle(1, 0x94a3b8).setInteractive({ useHandCursor: true });
        const unTxt = this.add.text(512, s.y, 'Remove', { fontFamily: FONT, fontSize: '11px', color: '#e2e8f0' }).setOrigin(0.5);
        unBg.on('pointerdown', () => {
          const res = this.gameScene.inventorySystem.unequipSlot(s.key);
          if (res.ok) {
            audioSystem.playClick();
            this.updateHUD();
            this.renderModalTab('equipment');
          } else {
            audioSystem.playHurt();
          }
        });
        this.modalContainer.add([unBg, unTxt]);
      }
    });

    const statPanel = this.add.graphics();
    drawPixelPanel(statPanel, 588, 158, 488, 376, 0x101526, 0x4b5575, 0.96);

    const previewBox = this.add.rectangle(676, 260, 128, 148, 0x0a0d18).setStrokeStyle(2, 0xc89232);
    const kaelSprite = this.add.sprite(676, 264, 'game', 'kael_idle_down_0').setScale(2);
    kaelSprite.play('kael_idle_down');

    const statTitle = this.add.text(764, 184, `KAEL — LEVEL ${p.level}`, {
      fontFamily: FONT,
      fontSize: '20px',
      fontStyle: 'bold',
      color: '#ffd166'
    });
    const statBody = this.add.text(
      764,
      222,
      `HP:       ${Math.ceil(p.hp)} / ${stats.maxHp}\nStamina:  ${Math.ceil(p.stamina)} / ${stats.maxStamina}\nAttack:   ${stats.attack}\nDefense:  ${stats.defense}\nXP:       ${p.xp} / ${p.xpToNext}\nGold:     ${p.gold} G`,
      { fontFamily: FONT, fontSize: '16px', color: '#e2e8f0', lineSpacing: 8 }
    );
    const upgTxt = this.add.text(626, 404, `Available Upgrade Points: ${p.upgradePoints}`, {
      fontFamily: FONT,
      fontSize: '16px',
      fontStyle: 'bold',
      color: p.upgradePoints > 0 ? '#4ade80' : '#64748b'
    });
    this.modalContainer.add([statPanel, previewBox, kaelSprite, statTitle, statBody, upgTxt]);

    if (p.upgradePoints > 0) {
      const upgrades = [
        { label: '+15 HP', x: 662, fn: () => { p.baseMaxHp += 15; p.hp += 15; } },
        { label: '+3 ATK', x: 774, fn: () => { p.baseAttack += 3; } },
        { label: '+2 DEF', x: 886, fn: () => { p.baseDefense += 2; } },
        { label: '+15 ST', x: 998, fn: () => { p.baseMaxStamina += 15; p.stamina += 15; } }
      ];
      upgrades.forEach((u) => {
        const b = this.add.rectangle(u.x, 472, 102, 40, 0x1e3a2f).setStrokeStyle(2, 0x4ade80).setInteractive({ useHandCursor: true });
        const t = this.add.text(u.x, 472, u.label, { fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: '#bbf7d0' }).setOrigin(0.5);
        b.on('pointerdown', () => {
          audioSystem.playLevelUp();
          p.upgradePoints -= 1;
          u.fn();
          this.updateHUD();
          this.renderModalTab('equipment');
        });
        this.modalContainer.add([b, t]);
      });
    }
  }

  renderQuestsTab() {
    const active = this.gameScene.questSystem.getActiveQuests();
    const completed = this.gameScene.questSystem.getCompletedQuests();

    let y = 156;
    const h1 = this.add.text(204, y, 'ACTIVE QUESTS', { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#ffd166' });
    this.modalContainer.add(h1);
    y += 32;

    active.slice(0, 4).forEach((q) => {
      const tag = q.isReadyToTurnIn ? 'READY TO TURN IN' : q.type.toUpperCase();
      const objs = q.objectives.map((o) => `  [${o.current}/${o.required}] ${o.text}`).join('\n');
      const txt = this.add.text(212, y, `• ${q.title} (${tag})\n${objs}`, {
        fontFamily: FONT,
        fontSize: '14px',
        color: q.isReadyToTurnIn ? '#fde047' : '#f1f5f9',
        wordWrap: { width: 840 },
        lineSpacing: 3
      });
      this.modalContainer.add(txt);
      y += txt.height + 10;
    });

    y = Math.max(y + 8, 450);
    const h2 = this.add.text(204, y, `COMPLETED (${completed.length})`, { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#4ade80' });
    this.modalContainer.add(h2);
    const compNames = completed.map((q) => `✓ ${q.title}`).join('    ');
    const cTxt = this.add.text(212, y + 30, compNames || 'None yet.', {
      fontFamily: FONT,
      fontSize: '15px',
      color: '#94a3b8',
      wordWrap: { width: 840 }
    });
    this.modalContainer.add(cTxt);
  }

  renderPauseTab() {
    const cx = GAME_WIDTH / 2;
    const volSteps = [0, 0.25, 0.4, 0.65, 0.85, 1.0];
    const cycleVol = (cur) => {
      const idx = volSteps.findIndex((v) => Math.abs(v - cur) < 0.06);
      return volSteps[(idx + 1) % volSteps.length];
    };

    const leftCol = cx - 210;
    const rightCol = cx + 210;
    const btns = [
      { label: 'Resume Game', x: leftCol, y: 204, w: 380, fn: () => this.closeModal() },
      {
        label: 'Save Progress Now',
        x: leftCol,
        y: 274,
        w: 380,
        fn: () => {
          const res = saveSystem.saveGame();
          this.closeModal();
          this.showToast(res.ok ? 'Game Progress Saved!' : `Save failed: ${res.error}`);
        }
      },
      {
        label: 'Save & Main Menu',
        x: leftCol,
        y: 344,
        w: 380,
        fn: () => {
          saveSystem.saveGame();
          this.closeModal();
          this.scene.stop('GameScene');
          this.scene.stop('UIScene');
          this.scene.start('MainMenuScene');
        }
      },
      {
        label: `Audio: ${saveSystem.settings.muted ? 'MUTED' : 'ON'}`,
        x: rightCol,
        y: 204,
        w: 380,
        fn: () => {
          const next = saveSystem.saveSettings({ muted: !saveSystem.settings.muted });
          audioSystem.setSettings(next);
          if (this.audioMuteSlash) this.audioMuteSlash.setVisible(next.muted);
          if (this.audioHudIcon) this.audioHudIcon.setAlpha(next.muted ? 0.45 : 1);
          this.renderModalTab('pause');
        }
      },
      {
        label: `Music Volume: ${Math.round(saveSystem.settings.bgmVolume * 100)}%`,
        x: rightCol,
        y: 274,
        w: 380,
        fn: () => {
          const next = saveSystem.saveSettings({ bgmVolume: cycleVol(saveSystem.settings.bgmVolume) });
          audioSystem.setSettings(next);
          this.renderModalTab('pause');
        }
      },
      {
        label: `SFX Volume: ${Math.round(saveSystem.settings.sfxVolume * 100)}%`,
        x: rightCol,
        y: 344,
        w: 380,
        fn: () => {
          const next = saveSystem.saveSettings({ sfxVolume: cycleVol(saveSystem.settings.sfxVolume) });
          audioSystem.setSettings(next);
          this.renderModalTab('pause');
        }
      },
      {
        label: `Screen Shake: ${saveSystem.settings.screenShake ? 'ON' : 'OFF'}`,
        x: leftCol,
        y: 414,
        w: 380,
        fn: () => {
          saveSystem.saveSettings({ screenShake: !saveSystem.settings.screenShake });
          this.renderModalTab('pause');
        }
      },
      {
        label: `Touch Controls: ${saveSystem.settings.touchControls.toUpperCase()}`,
        x: rightCol,
        y: 414,
        w: 380,
        fn: () => {
          const order = ['auto', 'on', 'off'];
          const next = order[(order.indexOf(saveSystem.settings.touchControls) + 1) % order.length];
          saveSystem.saveSettings({ touchControls: next });
          this.refreshTouchVisibility();
          this.renderModalTab('pause');
        }
      }
    ];

    btns.forEach((b) => {
      const bg = this.add.rectangle(b.x, b.y, b.w, 48, 0x161d34).setStrokeStyle(2, 0xd49a35).setInteractive({ useHandCursor: true });
      const txt = this.add.text(b.x, b.y, b.label, { fontFamily: FONT, fontSize: '17px', fontStyle: 'bold', color: '#f8fafc' }).setOrigin(0.5);
      bg.on('pointerover', () => {
        bg.setFillStyle(0x253054);
        txt.setColor('#ffd166');
      });
      bg.on('pointerout', () => {
        bg.setFillStyle(0x161d34);
        txt.setColor('#f8fafc');
      });
      bg.on('pointerdown', () => {
        audioSystem.playClick();
        b.fn();
      });
      this.modalContainer.add([bg, txt]);
    });

    const tip = this.add.text(cx, 512, 'Autosaves on zone travel, quests & chests. Rest at any Bonfire [E] to heal.', {
      fontFamily: FONT,
      fontSize: '14px',
      color: '#94a3b8'
    }).setOrigin(0.5);
    this.modalContainer.add(tip);
  }

  // --- SHOP MODAL ---
  openShopModal(shopData = 'Merchant') {
    if (typeof shopData === 'string') {
      this.shopTitle = shopData;
    } else if (shopData) {
      this.shopTitle = shopData.title || 'Merchant';
      this.shopKey = shopData.shopKey || 'all';
    }
    const shopTitle = this.shopTitle;
    const stock = this.shopKey === 'blacksmith' ? BLACKSMITH_STOCK : this.shopKey === 'merchant' ? MERCHANT_STOCK : SHOP_STOCK;

    if (this.modalContainer) this.modalContainer.destroy(true);
    this.toastText.setVisible(false);
    this.skillBarContainer.setVisible(false);
    this.activeTab = 'shop';
    this.gameScene.events.emit('ui:modal_state', true);
    this.modalContainer = this.add.container(0, 0).setDepth(50);

    const overlay = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x04060c, 0.8).setInteractive();
    const panel = this.add.graphics();
    drawPixelPanel(panel, 160, 68, GAME_WIDTH - 320, GAME_HEIGHT - 136, 0x0d1120, 0xd49a35, 0.98);
    this.modalContainer.add([overlay, panel]);

    const title = this.add.text(200, 96, `${shopTitle.toUpperCase()} — GOLD: ${this.gameScene.gameState.player.gold} G`, {
      fontFamily: FONT,
      fontSize: '19px',
      fontStyle: 'bold',
      color: '#ffd166'
    });
    const buyTab = this.add.rectangle(760, 108, 120, 34, this.shopMode === 'buy' ? 0x2b3454 : 0x161b2e).setStrokeStyle(2, 0xd49a35).setInteractive({ useHandCursor: true });
    const buyTxt = this.add.text(760, 108, 'BUY', { fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#f8fafc' }).setOrigin(0.5);
    const sellTab = this.add.rectangle(896, 108, 120, 34, this.shopMode === 'sell' ? 0x2b3454 : 0x161b2e).setStrokeStyle(2, 0xd49a35).setInteractive({ useHandCursor: true });
    const sellTxt = this.add.text(896, 108, 'SELL', { fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#f8fafc' }).setOrigin(0.5);

    buyTab.on('pointerdown', () => {
      audioSystem.playClick();
      this.shopMode = 'buy';
      this.openShopModal({ title: shopTitle, shopKey: this.shopKey });
    });
    sellTab.on('pointerdown', () => {
      audioSystem.playClick();
      this.shopMode = 'sell';
      this.shopSellPage = 0;
      this.openShopModal({ title: shopTitle, shopKey: this.shopKey });
    });

    const closeBtn = this.add.rectangle(GAME_WIDTH - 196, 108, 38, 34, 0x45121d).setStrokeStyle(2, 0xef4444).setInteractive({ useHandCursor: true });
    const closeTxt = this.add.text(GAME_WIDTH - 196, 108, 'X', { fontFamily: FONT, fontSize: '17px', fontStyle: 'bold', color: '#fecaca' }).setOrigin(0.5);
    closeBtn.on('pointerdown', () => {
      audioSystem.playClick();
      this.closeModal();
    });

    this.modalContainer.add([title, buyTab, buyTxt, sellTab, sellTxt, closeBtn, closeTxt]);

    if (this.shopMode === 'buy') {
      stock.forEach((itemId, idx) => {
        const def = ITEMS[itemId];
        if (!def) return;
        const y = 162 + idx * 52;
        const canAfford = this.gameScene.gameState.player.gold >= def.value;
        const icon = this.add.sprite(222, y, 'game', `items_${def.iconFrame}`).setScale(1.1);
        const nm = this.add.text(258, y - 14, `${def.name}`, { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: RARITY_COLORS[def.rarity] });
        const dsc = this.add.text(258, y + 6, def.description.slice(0, 56), { fontFamily: FONT, fontSize: '13px', color: '#94a3b8' });
        const bBg = this.add.rectangle(980, y, 160, 36, canAfford ? 0x1e3a2f : 0x26171d).setStrokeStyle(2, canAfford ? 0x4ade80 : 0x64748b).setInteractive({ useHandCursor: true });
        const bTxt = this.add.text(980, y, `Buy ${def.value}G`, { fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: canAfford ? '#bbf7d0' : '#fca5a5' }).setOrigin(0.5);
        bBg.on('pointerdown', () => {
          const res = this.gameScene.inventorySystem.buyItem(itemId);
          if (res.ok) {
            audioSystem.playChest();
            this.updateHUD();
            this.openShopModal({ title: shopTitle, shopKey: this.shopKey });
          } else {
            audioSystem.playHurt();
          }
        });
        this.modalContainer.add([icon, nm, dsc, bBg, bTxt]);
      });
    } else {
      const inv = this.gameScene.gameState.inventory;
      const pageSize = 7;
      const totalPages = Math.max(1, Math.ceil(inv.length / pageSize));
      this.shopSellPage = Phaser.Math.Clamp(this.shopSellPage, 0, totalPages - 1);
      const start = this.shopSellPage * pageSize;

      inv.slice(start, start + pageSize).forEach((slot, i) => {
        const idx = start + i;
        const def = ITEMS[slot.itemId];
        if (!def) return;
        const y = 166 + i * 54;
        const sellVal = Math.max(1, Math.floor(def.value * 0.5));
        const sellable = def.type !== ITEM_TYPES.QUEST && def.value > 0;
        const icon = this.add.sprite(222, y, 'game', `items_${def.iconFrame}`).setScale(1.1);
        const nm = this.add.text(258, y - 8, `${def.name} x${slot.qty}`, { fontFamily: FONT, fontSize: '16px', color: RARITY_COLORS[def.rarity] });
        const sBg = this.add.rectangle(980, y, 160, 36, sellable ? 0x3b2a14 : 0x1e2230).setStrokeStyle(2, sellable ? 0xfbbf24 : 0x475569).setInteractive({ useHandCursor: true });
        const sTxt = this.add.text(980, y, sellable ? `Sell +${sellVal}G` : 'Quest Item', { fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: sellable ? '#fde68a' : '#64748b' }).setOrigin(0.5);
        if (sellable) {
          sBg.on('pointerdown', () => {
            const res = this.gameScene.inventorySystem.sellItem(idx);
            if (res.ok) {
              audioSystem.playClick();
              this.updateHUD();
              this.openShopModal({ title: shopTitle, shopKey: this.shopKey });
            }
          });
        }
        this.modalContainer.add([icon, nm, sBg, sTxt]);
      });

      if (totalPages > 1) {
        const prevBtn = this.add.rectangle(520, 558, 110, 30, 0x161d34).setStrokeStyle(1, 0xd49a35).setInteractive({ useHandCursor: true });
        const prevTxt = this.add.text(520, 558, '< Prev', { fontFamily: FONT, fontSize: '13px', color: '#ffd166' }).setOrigin(0.5);
        const pageTxt = this.add.text(640, 558, `${this.shopSellPage + 1} / ${totalPages}`, { fontFamily: FONT, fontSize: '13px', color: '#cbd5e1' }).setOrigin(0.5);
        const nextBtn = this.add.rectangle(760, 558, 110, 30, 0x161d34).setStrokeStyle(1, 0xd49a35).setInteractive({ useHandCursor: true });
        const nextTxt = this.add.text(760, 558, 'Next >', { fontFamily: FONT, fontSize: '13px', color: '#ffd166' }).setOrigin(0.5);
        prevBtn.on('pointerdown', () => {
          if (this.shopSellPage > 0) {
            this.shopSellPage--;
            this.openShopModal({ title: shopTitle, shopKey: this.shopKey });
          }
        });
        nextBtn.on('pointerdown', () => {
          if (this.shopSellPage < totalPages - 1) {
            this.shopSellPage++;
            this.openShopModal({ title: shopTitle, shopKey: this.shopKey });
          }
        });
        this.modalContainer.add([prevBtn, prevTxt, pageTxt, nextBtn, nextTxt]);
      }
    }
  }

  // --- ENDING CUTSCENE MODAL ---
  openEndingModal(lines) {
    if (this.modalContainer) this.modalContainer.destroy(true);
    this.skillBarContainer.setVisible(false);
    this.activeTab = 'ending';
    this.modalContainer = this.add.container(0, 0).setDepth(70);

    const overlay = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x06040d, 0.92).setInteractive();
    const panel = this.add.graphics();
    drawPixelPanel(panel, 180, 96, GAME_WIDTH - 360, GAME_HEIGHT - 192, 0x120e24, 0xff8c29, 0.98);

    const title = this.add.text(GAME_WIDTH / 2, 150, 'THE EMBER REKINDLED', {
      fontFamily: FONT,
      fontSize: '30px',
      fontStyle: 'bold',
      color: '#ff8c29'
    }).setOrigin(0.5);

    const p = this.gameScene.gameState.player;
    const body = this.add.text(
      GAME_WIDTH / 2,
      340,
      `${lines.join('\n\n')}\n\nFinal Level: ${p.level}  |  Gold: ${p.gold} G`,
      {
        fontFamily: FONT,
        fontSize: '17px',
        color: '#f1f5f9',
        align: 'center',
        wordWrap: { width: GAME_WIDTH - 460 },
        lineSpacing: 8
      }
    ).setOrigin(0.5);

    const contBg = this.add.rectangle(GAME_WIDTH / 2 - 140, 540, 230, 44, 0x1e2a45).setStrokeStyle(2, 0x36e2f8).setInteractive({ useHandCursor: true });
    const contTxt = this.add.text(GAME_WIDTH / 2 - 140, 540, 'Keep Exploring', { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#e0f7ff' }).setOrigin(0.5);
    contBg.on('pointerdown', () => {
      audioSystem.playClick();
      this.closeModal();
    });

    const menuBg = this.add.rectangle(GAME_WIDTH / 2 + 140, 540, 230, 44, 0x2b182e).setStrokeStyle(2, 0xd49a35).setInteractive({ useHandCursor: true });
    const menuTxt = this.add.text(GAME_WIDTH / 2 + 140, 540, 'Main Menu', { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#ffd166' }).setOrigin(0.5);
    menuBg.on('pointerdown', () => {
      audioSystem.playClick();
      this.closeModal();
      this.scene.stop('GameScene');
      this.scene.stop('UIScene');
      this.scene.start('MainMenuScene');
    });

    this.modalContainer.add([overlay, panel, title, body, contBg, contTxt, menuBg, menuTxt]);
  }

  // --- MOBILE VIRTUAL CONTROLS ---
  buildTouchControls() {
    this.touchContainer = this.add.container(0, 0).setDepth(30);

    const cx = 132;
    const cy = GAME_HEIGHT - 130;
    const dirs = [
      { label: '▲', ox: 0, oy: -52, dx: 0, dy: -1 },
      { label: '▼', ox: 0, oy: 52, dx: 0, dy: 1 },
      { label: '◄', ox: -52, oy: 0, dx: -1, dy: 0 },
      { label: '►', ox: 52, oy: 0, dx: 1, dy: 0 }
    ];
    dirs.forEach((d) => {
      const btn = this.add.circle(cx + d.ox, cy + d.oy, 26, 0x101424, 0.58).setStrokeStyle(2, 0xc89232).setInteractive();
      const lbl = this.add.text(cx + d.ox, cy + d.oy, d.label, { fontFamily: FONT, fontSize: '18px', color: '#ffd166' }).setOrigin(0.5);
      btn.on('pointerdown', () => this.gameScene.events.emit('input:joystick', { dx: d.dx, dy: d.dy }));
      btn.on('pointerup', () => this.gameScene.events.emit('input:joystick', { dx: 0, dy: 0 }));
      btn.on('pointerout', () => this.gameScene.events.emit('input:joystick', { dx: 0, dy: 0 }));
      this.touchContainer.add([btn, lbl]);
    });

    const acts = [
      { label: 'ATK', x: GAME_WIDTH - 76, y: GAME_HEIGHT - 110, evt: 'input:attack', col: 0xff7b29 },
      { label: 'NVA', x: GAME_WIDTH - 156, y: GAME_HEIGHT - 86, evt: 'input:skill', col: 0x36e2f8 },
      { label: 'DSH', x: GAME_WIDTH - 232, y: GAME_HEIGHT - 110, evt: 'input:skill2', col: 0xf59e0b },
      { label: 'WRD', x: GAME_WIDTH - 232, y: GAME_HEIGHT - 186, evt: 'input:skill3', col: 0xa855f7 },
      { label: 'ROL', x: GAME_WIDTH - 76, y: GAME_HEIGHT - 196, evt: 'input:roll', col: 0x94a3b8 },
      { label: 'USE', x: GAME_WIDTH - 156, y: GAME_HEIGHT - 172, evt: 'input:interact', col: 0xffd166 }
    ];
    acts.forEach((a) => {
      const btn = this.add.circle(a.x, a.y, 28, 0x101424, 0.62).setStrokeStyle(2, a.col).setInteractive();
      const lbl = this.add.text(a.x, a.y, a.label, { fontFamily: FONT, fontSize: '13px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
      btn.on('pointerdown', () => this.gameScene.events.emit(a.evt));
      this.touchContainer.add([btn, lbl]);
    });

    this.refreshTouchVisibility();
  }

  refreshTouchVisibility() {
    const mode = saveSystem.settings.touchControls;
    const show = mode === 'on' || (mode === 'auto' && isTouchDevice());
    this.touchContainer.setVisible(show);
  }

  isPointerOverUI(pointer) {
    const x = pointer.x;
    const y = pointer.y;
    if (x <= 370 && y <= 170) return true;
    if (x >= GAME_WIDTH - 340 && y <= 185) return true;
    if (y >= GAME_HEIGHT - 92 && x >= GAME_WIDTH / 2 - 404 && x <= GAME_WIDTH / 2 + 404) return true;
    if (this.touchContainer.visible && (x <= 220 || x >= GAME_WIDTH - 275) && y >= GAME_HEIGHT - 250) return true;
    return false;
  }
}
