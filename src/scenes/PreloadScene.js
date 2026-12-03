import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, ZONES } from '../utils/constants.js';

export default class PreloadScene extends Phaser.Scene {
  constructor() {
    super({ key: 'PreloadScene' });
  }

  preload() {
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;

    this.add.rectangle(cx, cy, GAME_WIDTH, GAME_HEIGHT, 0x070910);
    if (this.textures.exists('loading_bg')) {
      // Integer 5x nearest-upscaled image (695x350) rendered at native 1:1 size
      this.add.image(cx, cy - 30, 'loading_bg').setScale(1).setAlpha(0.6);
      this.add.rectangle(cx, cy - 30, 699, 354).setStrokeStyle(2, 0xd49a35, 0.75);
    }
    this.add
      .text(cx, cy - 110, 'THE LAST EMBER', {
        fontFamily: 'Courier New, monospace',
        fontSize: '44px',
        fontStyle: 'bold',
        color: '#ff8c29',
        stroke: '#16070d',
        strokeThickness: 7
      })
      .setOrigin(0.5);

    const flame = this.add.circle(cx, cy - 22, 14, 0xff6a1a).setAlpha(0.9);
    this.tweens.add({
      targets: flame,
      scale: 1.35,
      alpha: 0.5,
      duration: 500,
      yoyo: true,
      repeat: -1
    });

    const barW = 420;
    const barH = 18;
    this.add.rectangle(cx, cy + 36, barW + 6, barH + 6, 0x1e2438).setStrokeStyle(2, 0xd49a35);
    const fill = this.add.rectangle(cx - barW / 2, cy + 36, 4, barH, 0xff7b29).setOrigin(0, 0.5);

    const statusTxt = this.add
      .text(cx, cy + 74, 'Awakening the Ember...', {
        fontFamily: 'Courier New, monospace',
        fontSize: '16px',
        color: '#94a3b8'
      })
      .setOrigin(0.5);

    this.load.on('progress', (val) => {
      fill.width = Math.max(4, Math.floor(barW * val));
    });

    this.load.on('loaderror', (file) => {
      statusTxt.setText(`Asset warning: ${file.key}`);
    });

    // Packed Texture Atlas + Tilemap Tileset + Map JSONs
    this.load.atlas('game', 'assets/atlas.png', 'assets/atlas.json');
    this.load.image('world_tileset', 'assets/tilesets/world_tileset.png');

    Object.values(ZONES).forEach((z) => {
      this.load.json(`map_${z}`, `assets/maps/${z}.json`);
    });
  }

  create() {
    this.createAnimations();
    this.scene.start('MainMenuScene');
  }

  createAnimations() {
    const makeAtlasAnim = (key, frameNames, frameRate, repeat = -1) => {
      if (this.anims.exists(key)) return;
      this.anims.create({
        key,
        frames: frameNames.map((frame) => ({ key: 'game', frame })),
        frameRate,
        repeat
      });
    };

    const seq = (prefix, count) => Array.from({ length: count }, (_, i) => `${prefix}_${i}`);

    // Kael 3-directional animations
    for (const dir of ['down', 'side', 'up']) {
      makeAtlasAnim(`kael_idle_${dir}`, seq(`kael_idle_${dir}`, 4), 6, -1);
      makeAtlasAnim(`kael_walk_${dir}`, seq(`kael_walk_${dir}`, 6), 12, -1);
      makeAtlasAnim(`kael_run_${dir}`, seq(`kael_run_${dir}`, 6), 16, -1);
      makeAtlasAnim(`kael_attack_${dir}`, seq(`kael_attack_${dir}`, 6), 22, 0);
      makeAtlasAnim(`kael_roll_${dir}`, seq(`kael_roll_${dir}`, 4), 16, 0);
    }
    makeAtlasAnim('kael_hurt', seq('kael_hurt', 3), 14, 0);
    makeAtlasAnim('kael_death', seq('kael_death', 4), 6, 0);
    makeAtlasAnim('kael_interact', seq('kael_interact', 3), 8, 0);

    // Enemies + dedicated death animations
    for (let row = 0; row < 5; row++) {
      makeAtlasAnim(`enemy_idle_${row}`, [`enemy_${row}_0`, `enemy_${row}_1`], 5, -1);
      makeAtlasAnim(`enemy_attack_${row}`, [`enemy_${row}_2`, `enemy_${row}_3`, `enemy_${row}_0`], 10, 0);
      makeAtlasAnim(`enemy_death_${row}`, seq(`enemy_${row}_death`, 4), 10, 0);
    }

    // Bosses
    makeAtlasAnim('boss_idle_0', ['boss_0_0', 'boss_0_1'], 4, -1);
    makeAtlasAnim('boss_idle_1', ['boss_1_0', 'boss_1_1'], 5, -1);

    // NPCs
    for (let row = 0; row < 5; row++) {
      makeAtlasAnim(`npc_idle_${row}`, [`npc_${row}_0`, `npc_${row}_1`], 3, -1);
    }

    // Props
    makeAtlasAnim('bonfire_lit', ['props_1', 'props_2'], 6, -1);
  }
}
