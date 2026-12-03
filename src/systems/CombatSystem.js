import { audioSystem } from './AudioSystem.js';
import { saveSystem } from './SaveSystem.js';

export class CombatSystem {
  constructor(scene) {
    this.scene = scene;
    this.damagePool = [];
    this.fxPool = [];
    this.particlePool = [];
  }

  resetPools() {
    this.damagePool = [];
    this.fxPool = [];
    this.particlePool = [];
  }

  calculateDamage(rawAttack, defense, multiplier = 1) {
    const variance = 0.9 + Math.random() * 0.22;
    const isCrit = Math.random() < 0.14;
    const base = Math.max(2, rawAttack * multiplier - defense * 0.55);
    const dmg = Math.max(1, Math.round(base * variance * (isCrit ? 1.5 : 1)));
    return { dmg, isCrit };
  }

  _acquireDamageText() {
    const reused = this.damagePool.find((t) => !t.visible && t.scene);
    if (reused) return reused;
    const txt = this.scene.add
      .text(0, 0, '', {
        fontFamily: 'Courier New, monospace',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#070910',
        strokeThickness: 3,
        resolution: 2
      })
      .setOrigin(0.5)
      .setDepth(50)
      .setVisible(false);
    this.damagePool.push(txt);
    return txt;
  }

  _acquireFxSprite() {
    const reused = this.fxPool.find((sp) => !sp.visible && sp.scene);
    if (reused) return reused;
    const sp = this.scene.add.sprite(0, 0, 'game', 'fx_0').setDepth(45).setVisible(false);
    this.fxPool.push(sp);
    return sp;
  }

  _acquireParticleRect() {
    const reused = this.particlePool.find((p) => !p.visible && p.scene);
    if (reused) return reused;
    const p = this.scene.add.rectangle(0, 0, 4, 4, 0xffffff).setDepth(44).setVisible(false);
    this.particlePool.push(p);
    return p;
  }

  spawnDamageNumber(x, y, amount, color = '#ffffff', isCrit = false) {
    if (!this.scene?.add) return;
    const txt = this._acquireDamageText();
    txt
      .setPosition(x + (Math.random() * 10 - 5), y - 14)
      .setText(`${isCrit ? '!' : ''}${amount}`)
      .setFontSize(isCrit ? '14px' : '11px')
      .setColor(isCrit ? '#ffd166' : color)
      .setAlpha(1)
      .setVisible(true);

    this.scene.tweens.add({
      targets: txt,
      y: txt.y - 22,
      alpha: 0,
      duration: 620,
      ease: 'Cubic.Out',
      onComplete: () => {
        if (txt.scene) txt.setVisible(false);
      }
    });
  }

  spawnHitSpark(x, y, frame = 2, tint = 0xffffff) {
    if (!this.scene?.add) return;
    const fx = this._acquireFxSprite();
    fx.setFrame(`fx_${frame}`)
      .setPosition(x, y)
      .setRotation(0)
      .setDepth(45)
      .setTint(tint)
      .setScale(1)
      .setAlpha(1)
      .setVisible(true);

    this.scene.tweens.add({
      targets: fx,
      scale: 1.35,
      alpha: 0,
      duration: 210,
      onComplete: () => {
        if (fx.scene) fx.setVisible(false);
      }
    });
  }

  spawnSlashArc(x, y, angle, isComboFinisher = false) {
    if (!this.scene?.add) return;
    const fx = this._acquireFxSprite();
    fx.setFrame(isComboFinisher ? 'fx_1' : 'fx_0')
      .setPosition(x + Math.cos(angle) * 18, y + Math.sin(angle) * 18)
      .setRotation(angle)
      .setDepth(44)
      .clearTint()
      .setScale(isComboFinisher ? 1.25 : 1)
      .setAlpha(1)
      .setVisible(true);

    this.scene.tweens.add({
      targets: fx,
      scale: isComboFinisher ? 1.5 : 1.2,
      alpha: 0,
      duration: 180,
      onComplete: () => {
        if (fx.scene) fx.setVisible(false);
      }
    });
  }

  spawnDeathBurst(x, y, color = 0x9d4edd) {
    if (!this.scene?.add) return;
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8;
      const p = this._acquireParticleRect();
      p.setPosition(x, y).setFillStyle(color).setScale(1).setAlpha(1).setVisible(true);
      this.scene.tweens.add({
        targets: p,
        x: x + Math.cos(ang) * (18 + Math.random() * 14),
        y: y + Math.sin(ang) * (18 + Math.random() * 14),
        alpha: 0,
        scale: 0.2,
        duration: 380,
        onComplete: () => {
          if (p.scene) p.setVisible(false);
        }
      });
    }
  }

  spawnHealEffect(x, y) {
    if (this.scene?.add) {
      const fx = this._acquireFxSprite();
      fx.setFrame('fx_5')
        .setPosition(x, y - 4)
        .setRotation(0)
        .setDepth(46)
        .clearTint()
        .setScale(1)
        .setAlpha(1)
        .setVisible(true);
      this.scene.tweens.add({
        targets: fx,
        y: y - 24,
        alpha: 0,
        duration: 500,
        onComplete: () => {
          if (fx.scene) fx.setVisible(false);
        }
      });
    }
    audioSystem.playPotion();
  }

  shake(intensity = 0.005, duration = 110) {
    if (saveSystem.settings.screenShake && this.scene?.cameras?.main) {
      this.scene.cameras.main.shake(duration, intensity);
    }
  }
}
