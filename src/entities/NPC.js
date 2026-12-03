import Phaser from 'phaser';

export class NPC extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, config) {
    super(scene, x, y, 'game', `npc_${config.frameRow}_0`);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);

    this.npcId = config.id;
    this.dialogueId = config.id;
    this.setScale(1);
    this.setDepth(18);
    this.body.setSize(22, 16);
    this.body.setOffset(12, 26);

    const animKey = `npc_idle_${config.frameRow}`;
    if (scene.anims.exists(animKey)) {
      this.play(animKey);
    }

    this.promptText = scene.add
      .text(x, y - 24, '[E] Talk', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        color: '#ffd166',
        backgroundColor: '#090b14dd',
        padding: { x: 4, y: 2 },
        resolution: 2
      })
      .setOrigin(0.5)
      .setDepth(35)
      .setVisible(false);
  }

  setPromptVisible(visible) {
    if (this.promptText) {
      this.promptText.setVisible(visible);
    }
  }
}
