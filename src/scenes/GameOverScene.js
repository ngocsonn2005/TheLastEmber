import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from '../utils/constants.js';
import { drawPixelPanel } from '../utils/helpers.js';
import { saveSystem } from '../systems/SaveSystem.js';
import { audioSystem } from '../systems/AudioSystem.js';
import { InventorySystem } from '../systems/InventorySystem.js';

export default class GameOverScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameOverScene' });
  }

  create() {
    audioSystem.stopBGM();
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x09050a);

    const panel = this.add.graphics();
    drawPixelPanel(panel, GAME_WIDTH / 2 - 270, 160, 540, 390, 0x160b14, 0xb8253d);

    this.add
      .text(GAME_WIDTH / 2, 232, 'YOU HAVE FALLEN', {
        fontFamily: 'Courier New, monospace',
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#ef4444'
      })
      .setOrigin(0.5);

    this.add
      .text(GAME_WIDTH / 2, 290, 'Yet the Ember within refuses to die...', {
        fontFamily: 'Courier New, monospace',
        fontSize: '17px',
        color: '#cbd5e1'
      })
      .setOrigin(0.5);

    this.makeBtn(GAME_WIDTH / 2, 385, 'Respawn at Bonfire', () => {
      audioSystem.playBonfire();
      const state = saveSystem.state;
      const inv = new InventorySystem(state);
      const stats = inv.getComputedStats();
      state.zone = state.checkpoint.zone;
      state.player.x = state.checkpoint.x;
      state.player.y = state.checkpoint.y;
      state.player.hp = stats.maxHp;
      state.player.stamina = stats.maxStamina;
      this.scene.start('GameScene', { isNewGame: false });
    });

    this.makeBtn(GAME_WIDTH / 2, 460, 'Return to Main Menu', () => {
      audioSystem.playClick();
      this.scene.start('MainMenuScene');
    });
  }

  makeBtn(x, y, label, onClick) {
    const bg = this.add.rectangle(x, y, 340, 48, 0x241320).setStrokeStyle(2, 0xd49a35).setInteractive({ useHandCursor: true });
    this.add.text(x, y, label, {
      fontFamily: 'Courier New, monospace',
      fontSize: '19px',
      fontStyle: 'bold',
      color: '#f8fafc'
    }).setOrigin(0.5);
    bg.on('pointerover', () => bg.setFillStyle(0x3a1c32));
    bg.on('pointerout', () => bg.setFillStyle(0x241320));
    bg.on('pointerdown', onClick);
  }
}
