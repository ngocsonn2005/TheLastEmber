import Phaser from 'phaser';
import { gameConfig } from './config/gameConfig.js';

window.addEventListener('DOMContentLoaded', () => {
  try {
    const game = new Phaser.Game(gameConfig);
    window.__THE_LAST_EMBER__ = game;
  } catch (err) {
    console.error('Failed to launch THE LAST EMBER:', err);
  }
});
