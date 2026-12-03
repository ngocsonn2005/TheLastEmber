import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from '../utils/constants.js';
import { drawPixelPanel } from '../utils/helpers.js';
import { saveSystem } from '../systems/SaveSystem.js';
import { audioSystem } from '../systems/AudioSystem.js';

export default class MainMenuScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MainMenuScene' });
    this.modalGroup = null;
  }

  create() {
    audioSystem.playBGM('menu');

    // Dark atmospheric backdrop (native 1280x720)
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x080a14);
    this.add.rectangle(GAME_WIDTH / 2, 180, GAME_WIDTH, 360, 0x161129, 0.55);
    this.add.rectangle(GAME_WIDTH / 2, 460, GAME_WIDTH, 240, 0x261224, 0.35);

    // Silhouette horizon
    const sky = this.add.graphics();
    sky.fillStyle(0x0d0f1c, 1);
    sky.fillRect(0, 470, GAME_WIDTH, 250);
    sky.fillRect(95, 330, 74, 140);
    sky.fillRect(205, 380, 52, 90);
    sky.fillRect(990, 310, 86, 160);
    sky.fillRect(1105, 365, 62, 105);
    sky.fillTriangle(95, 330, 132, 274, 169, 330);
    sky.fillTriangle(990, 310, 1033, 246, 1076, 310);

    this.embers = [];
    for (let i = 0; i < 36; i++) {
      const e = this.add.circle(
        Math.random() * GAME_WIDTH,
        Math.random() * GAME_HEIGHT,
        Math.random() < 0.3 ? 3 : 2,
        Math.random() < 0.7 ? 0xff7b29 : 0xffd166,
        0.75
      );
      e.vy = 24 + Math.random() * 40;
      e.vx = (Math.random() - 0.5) * 24;
      this.embers.push(e);
    }

    // Kael hero preview sprite (integer 3x scale of 48x48)
    const kaelPreview = this.add.sprite(1040, 505, 'game', 'kael_idle_down_0').setScale(3);
    kaelPreview.play('kael_idle_down');

    // Official Logo Banner (native high resolution)
    if (this.textures.exists('game')) {
      this.add.image(GAME_WIDTH / 2, 135, 'game', 'logo').setScale(1).setOrigin(0.5);
    } else {
      this.add
        .text(GAME_WIDTH / 2, 110, 'THE LAST EMBER', {
          fontFamily: 'Courier New, monospace',
          fontSize: '52px',
          fontStyle: 'bold',
          color: '#ff8c29',
          stroke: '#1d0914',
          strokeThickness: 8
        })
        .setOrigin(0.5);
    }

    // Menu Panel
    const panel = this.add.graphics();
    drawPixelPanel(panel, GAME_WIDTH / 2 - 200, 268, 400, 320);

    const hasSave = saveSystem.hasSave();
    const buttons = [
      {
        label: 'New Game',
        enabled: true,
        onClick: () => {
          audioSystem.ensureContext();
          audioSystem.playClick();
          saveSystem.newGame();
          this.scene.start('IntroScene');
        }
      },
      {
        label: 'Continue',
        enabled: hasSave,
        onClick: () => {
          audioSystem.ensureContext();
          audioSystem.playClick();
          saveSystem.loadGame();
          this.scene.start('GameScene', { isNewGame: false });
        }
      },
      {
        label: 'Settings',
        enabled: true,
        onClick: () => {
          audioSystem.ensureContext();
          audioSystem.playClick();
          this.openSettingsModal();
        }
      },
      {
        label: 'Credits',
        enabled: true,
        onClick: () => {
          audioSystem.ensureContext();
          audioSystem.playClick();
          this.openCreditsModal();
        }
      }
    ];

    buttons.forEach((btn, idx) => {
      this.createMenuButton(GAME_WIDTH / 2, 326 + idx * 64, 310, 48, btn.label, btn.enabled, btn.onClick);
    });

    this.add
      .text(
        GAME_WIDTH / 2,
        668,
        'WASD / Arrows: Move  |  J / Click: Attack  |  K/L/U: Skills  |  Space: Roll  |  E: Interact  |  I: Bag',
        {
          fontFamily: 'Courier New, monospace',
          fontSize: '15px',
          color: '#cbd5e1'
        }
      )
      .setOrigin(0.5);
  }

  createMenuButton(x, y, w, h, label, enabled, onClick) {
    const bg = this.add
      .rectangle(x, y, w, h, enabled ? 0x1c2238 : 0x121521)
      .setStrokeStyle(2, enabled ? 0xd49a35 : 0x334155);

    const txt = this.add
      .text(x, y, label, {
        fontFamily: 'Courier New, monospace',
        fontSize: '22px',
        fontStyle: 'bold',
        color: enabled ? '#f8fafc' : '#475569'
      })
      .setOrigin(0.5);

    if (enabled) {
      bg.setInteractive({ useHandCursor: true });
      bg.on('pointerover', () => {
        bg.setFillStyle(0x2b3354);
        txt.setColor('#ffd166');
      });
      bg.on('pointerout', () => {
        bg.setFillStyle(0x1c2238);
        txt.setColor('#f8fafc');
      });
      bg.on('pointerdown', onClick);
    }
    return { bg, txt };
  }

  closeModal() {
    if (this.modalGroup) {
      this.modalGroup.destroy(true);
      this.modalGroup = null;
    }
  }

  openSettingsModal() {
    this.closeModal();
    this.modalGroup = this.add.container(0, 0).setDepth(50);

    const overlay = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x05070e, 0.8).setInteractive();
    const panel = this.add.graphics();
    drawPixelPanel(panel, GAME_WIDTH / 2 - 270, 120, 540, 460);

    const title = this.add
      .text(GAME_WIDTH / 2, 162, 'SETTINGS', {
        fontFamily: 'Courier New, monospace',
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#ffd166'
      })
      .setOrigin(0.5);

    this.modalGroup.add([overlay, panel, title]);

    const addToggleRow = (rowY, label, getVal, onToggle) => {
      const lbl = this.add.text(GAME_WIDTH / 2 - 220, rowY, label, {
        fontFamily: 'Courier New, monospace',
        fontSize: '18px',
        color: '#e2e8f0'
      }).setOrigin(0, 0.5);

      const btnBg = this.add.rectangle(GAME_WIDTH / 2 + 145, rowY, 140, 38, 0x1e253b).setStrokeStyle(2, 0xd49a35).setInteractive({ useHandCursor: true });
      const btnTxt = this.add.text(GAME_WIDTH / 2 + 145, rowY, getVal(), {
        fontFamily: 'Courier New, monospace',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#36e2f8'
      }).setOrigin(0.5);

      btnBg.on('pointerdown', () => {
        audioSystem.playClick();
        onToggle();
        btnTxt.setText(getVal());
      });
      this.modalGroup.add([lbl, btnBg, btnTxt]);
    };

    addToggleRow(
      218,
      'Sound / Audio',
      () => (saveSystem.settings.muted ? 'MUTED' : 'ON'),
      () => {
        const next = saveSystem.saveSettings({ muted: !saveSystem.settings.muted });
        audioSystem.setSettings(next);
      }
    );

    const volSteps = [0, 0.25, 0.4, 0.65, 0.85, 1.0];
    const cycleVol = (cur) => {
      const idx = volSteps.findIndex((v) => Math.abs(v - cur) < 0.06);
      return volSteps[(idx + 1) % volSteps.length];
    };

    addToggleRow(
      268,
      'Music Volume',
      () => `${Math.round(saveSystem.settings.bgmVolume * 100)}%`,
      () => {
        const next = saveSystem.saveSettings({ bgmVolume: cycleVol(saveSystem.settings.bgmVolume) });
        audioSystem.setSettings(next);
      }
    );

    addToggleRow(
      318,
      'SFX Volume',
      () => `${Math.round(saveSystem.settings.sfxVolume * 100)}%`,
      () => {
        const next = saveSystem.saveSettings({ sfxVolume: cycleVol(saveSystem.settings.sfxVolume) });
        audioSystem.setSettings(next);
      }
    );

    addToggleRow(
      368,
      'Screen Shake',
      () => (saveSystem.settings.screenShake ? 'ON' : 'OFF'),
      () => saveSystem.saveSettings({ screenShake: !saveSystem.settings.screenShake })
    );

    addToggleRow(
      418,
      'Touch Controls',
      () => saveSystem.settings.touchControls.toUpperCase(),
      () => {
        const order = ['auto', 'on', 'off'];
        const next = order[(order.indexOf(saveSystem.settings.touchControls) + 1) % order.length];
        saveSystem.saveSettings({ touchControls: next });
      }
    );

    const resetBg = this.add.rectangle(GAME_WIDTH / 2 - 115, 480, 200, 42, 0x45121d).setStrokeStyle(2, 0xef4444).setInteractive({ useHandCursor: true });
    const resetTxt = this.add.text(GAME_WIDTH / 2 - 115, 480, 'Reset Save', {
      fontFamily: 'Courier New, monospace',
      fontSize: '16px',
      fontStyle: 'bold',
      color: '#fecaca'
    }).setOrigin(0.5);
    resetBg.on('pointerdown', () => {
      audioSystem.playClick();
      saveSystem.resetSave();
      this.closeModal();
      this.scene.restart();
    });

    const closeBg = this.add.rectangle(GAME_WIDTH / 2 + 125, 480, 180, 42, 0x1e253b).setStrokeStyle(2, 0xd49a35).setInteractive({ useHandCursor: true });
    const closeTxt = this.add.text(GAME_WIDTH / 2 + 125, 480, 'Close', {
      fontFamily: 'Courier New, monospace',
      fontSize: '16px',
      fontStyle: 'bold',
      color: '#ffd166'
    }).setOrigin(0.5);
    closeBg.on('pointerdown', () => {
      audioSystem.playClick();
      this.closeModal();
    });

    this.modalGroup.add([resetBg, resetTxt, closeBg, closeTxt]);
  }

  openCreditsModal() {
    this.closeModal();
    this.modalGroup = this.add.container(0, 0).setDepth(50);

    const overlay = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x05070e, 0.8).setInteractive();
    const panel = this.add.graphics();
    drawPixelPanel(panel, GAME_WIDTH / 2 - 270, 140, 540, 420);

    const title = this.add.text(GAME_WIDTH / 2, 182, 'CREDITS', {
      fontFamily: 'Courier New, monospace',
      fontSize: '26px',
      fontStyle: 'bold',
      color: '#ffd166'
    }).setOrigin(0.5);

    const body = this.add.text(
      GAME_WIDTH / 2,
      332,
      'THE LAST EMBER\n\nBuilt with Phaser 3 & Vite\n16-Bit Dark Fantasy Pixel Art\nWeb Audio Synthesizer\n\nDefeat The Hollow King\nand restore the Flame of Eldoria.',
      {
        fontFamily: 'Courier New, monospace',
        fontSize: '17px',
        color: '#e2e8f0',
        align: 'center',
        lineSpacing: 8
      }
    ).setOrigin(0.5);

    const closeBg = this.add.rectangle(GAME_WIDTH / 2, 495, 180, 42, 0x1e253b).setStrokeStyle(2, 0xd49a35).setInteractive({ useHandCursor: true });
    const closeTxt = this.add.text(GAME_WIDTH / 2, 495, 'Back', {
      fontFamily: 'Courier New, monospace',
      fontSize: '16px',
      fontStyle: 'bold',
      color: '#ffd166'
    }).setOrigin(0.5);
    closeBg.on('pointerdown', () => {
      audioSystem.playClick();
      this.closeModal();
    });

    this.modalGroup.add([overlay, panel, title, body, closeBg, closeTxt]);
  }

  update(_time, delta) {
    const dt = delta / 1000;
    for (const e of this.embers) {
      e.y -= e.vy * dt;
      e.x += e.vx * dt;
      if (e.y < -8) {
        e.y = GAME_HEIGHT + 8;
        e.x = Math.random() * GAME_WIDTH;
      }
    }
  }
}
