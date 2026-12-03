import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from '../utils/constants.js';
import { drawPixelPanel } from '../utils/helpers.js';
import { audioSystem } from '../systems/AudioSystem.js';

const INTRO_SLIDES = [
  {
    frame: 'intro_bg_3',
    title: 'THE SHATTERED FLAME',
    text: 'A thousand years ago, Eldoria shone under the First Ember—the sacred flame sustaining life and spirit.\n\nSeeking immortality, a secret Conclave tried to bind it. Their ritual tore the Ember apart, unleashing eternal ash and shadow.'
  },
  {
    frame: 'intro_bg_1',
    title: 'CURSE OF THE WILD',
    text: 'From the Whispering Woods to the Forgotten Ruins, corrupted beasts and Fallen Knights now guard the lost Ember Shards.\n\nAt the heart of the Obsidian Sanctuary waits The Hollow King—once Eldoria’s protector, now consumed by the void.'
  },
  {
    frame: 'intro_bg_0',
    title: 'ASHENFALL VILLAGE',
    text: 'You awaken as Kael in Ashenfall Village, memories turned to ash, gripping a chipped blade and a faint Ember mark burning upon your hand.\n\nSpeak with Elder Rowan, reclaim the lost shards, and rekindle the Last Ember.'
  }
];

export default class IntroScene extends Phaser.Scene {
  constructor() {
    super({ key: 'IntroScene' });
    this.slideIdx = 0;
  }

  create() {
    this.slideIdx = 0;
    audioSystem.playBGM('menu');

    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x070910);

    const frame = this.add.graphics();
    drawPixelPanel(frame, 140, 68, GAME_WIDTH - 280, GAME_HEIGHT - 136, 0x0d1020, 0xd49a35, 0.96);

    // Art frame on left
    this.add.rectangle(335, GAME_HEIGHT / 2 - 12, 278, 312, 0x080a14).setStrokeStyle(2, 0xd49a35);
    this.artImg = this.add.image(335, GAME_HEIGHT / 2 - 12, 'game', INTRO_SLIDES[0].frame).setScale(1);

    this.titleText = this.add.text(515, 142, '', {
      fontFamily: 'Courier New, monospace',
      fontSize: '26px',
      fontStyle: 'bold',
      color: '#ff8c29'
    });

    this.bodyText = this.add.text(515, 206, '', {
      fontFamily: 'Courier New, monospace',
      fontSize: '18px',
      color: '#f1f5f9',
      wordWrap: { width: 575 },
      lineSpacing: 10
    });

    this.stepText = this.add.text(515, 535, '', {
      fontFamily: 'Courier New, monospace',
      fontSize: '14px',
      color: '#94a3b8'
    });

    const nextBg = this.add.rectangle(975, 540, 180, 42, 0x1e2a45).setStrokeStyle(2, 0xffd166).setInteractive({ useHandCursor: true });
    this.nextTxt = this.add.text(975, 540, 'Next [E]', {
      fontFamily: 'Courier New, monospace',
      fontSize: '16px',
      fontStyle: 'bold',
      color: '#ffd166'
    }).setOrigin(0.5);
    nextBg.on('pointerdown', () => {
      audioSystem.playClick();
      this.advance();
    });

    const skipBg = this.add.rectangle(1040, 108, 120, 32, 0x261724).setStrokeStyle(1, 0x94a3b8).setInteractive({ useHandCursor: true });
    this.add.text(1040, 108, 'Skip [Esc]', {
      fontFamily: 'Courier New, monospace',
      fontSize: '13px',
      color: '#cbd5e1'
    }).setOrigin(0.5);
    skipBg.on('pointerdown', () => {
      audioSystem.playClick();
      this.finishIntro();
    });

    const onKey = (ev) => {
      if (ev.code === 'Escape') {
        audioSystem.playClick();
        this.finishIntro();
      } else if (ev.code === 'Space' || ev.code === 'Enter' || ev.code === 'KeyE') {
        audioSystem.playClick();
        this.advance();
      }
    };
    this.input.keyboard.on('keydown', onKey);
    this.events.once('shutdown', () => {
      this.input.keyboard.off('keydown', onKey);
    });

    this.renderSlide();
  }

  renderSlide() {
    const s = INTRO_SLIDES[this.slideIdx];
    this.artImg.setFrame(s.frame);
    this.titleText.setText(s.title);
    this.bodyText.setText(s.text);
    this.stepText.setText(`Chapter ${this.slideIdx + 1} / ${INTRO_SLIDES.length}`);
    this.nextTxt.setText(this.slideIdx === INTRO_SLIDES.length - 1 ? 'Begin Journey' : 'Next [E]');
  }

  advance() {
    this.slideIdx++;
    if (this.slideIdx >= INTRO_SLIDES.length) {
      this.finishIntro();
    } else {
      this.renderSlide();
    }
  }

  finishIntro() {
    this.scene.start('GameScene', { isNewGame: true });
  }
}
