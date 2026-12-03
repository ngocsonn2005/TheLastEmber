import Phaser from 'phaser';
import { audioSystem } from '../systems/AudioSystem.js';
import { saveSystem } from '../systems/SaveSystem.js';

export default class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload() {
    this.load.image('loading_bg', 'assets/ui/loading_bg.png');
  }

  create() {
    audioSystem.setSettings(saveSystem.settings);
    this.scene.start('PreloadScene');
  }
}
