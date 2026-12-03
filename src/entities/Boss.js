import Phaser from 'phaser';
import { BOSSES } from '../data/enemies.js';
import { dist } from '../utils/helpers.js';
import { audioSystem } from '../systems/AudioSystem.js';

export class Boss extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, bossId, flagName) {
    const def = BOSSES[bossId];
    super(scene, x, y, 'game', `boss_${def.row}_0`);
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.bossId = bossId;
    this.flagName = flagName;
    this.def = def;
    this.hp = def.maxHp;
    this.maxHp = def.maxHp;
    this.phase = 1;
    this.isDead = false;
    this.isBusy = false;
    this.engaged = false;
    this.nextActionAt = 0;
    this.hitRadius = 26;

    this.setScale(1);
    this.setDepth(21);
    this.body.setSize(48, 38);
    this.body.setOffset(24, 52);
    this.setCollideWorldBounds(true);

    this.play(`boss_idle_${def.row}`);
  }

  update(time, player) {
    if (this.isDead || !player || player.isDead) {
      if (this.body) this.setVelocity(0, 0);
      return;
    }

    const d = dist(this.x, this.y, player.x, player.y);
    if (!this.engaged) {
      if (d <= this.def.detectionRange) {
        this.engaged = true;
        audioSystem.playBGM('boss');
        this.scene.events.emit('boss:show', {
          name: this.def.name,
          subtitle: this.def.subtitle,
          hp: this.hp,
          maxHp: this.maxHp,
          phase: this.phase
        });
      } else {
        return;
      }
    }

    const hpRatio = this.hp / this.maxHp;
    if (this.bossId === 'ember_guardian') {
      if (hpRatio <= 0.5 && this.phase < 2) {
        this.phase = 2;
        this.onPhaseShift('Ember Guardian awakens its molten core!');
      }
    } else if (this.bossId === 'hollow_king') {
      if (hpRatio <= 0.66 && this.phase < 2) {
        this.phase = 2;
        this.onPhaseShift('Phase II: The Hollow King draws upon Void Magic!');
      } else if (hpRatio <= 0.33 && this.phase < 3) {
        this.phase = 3;
        this.onPhaseShift('Phase III: SOVEREIGN OF ASH UNLEASHED!');
      }
    }

    if (this.isBusy) return;

    const ang = Math.atan2(player.y - this.y, player.x - this.x);
    this.setFlipX(Math.cos(ang) < 0);

    const spd = this.def.speed * (1 + (this.phase - 1) * 0.24);
    if (d > this.def.attackRange) {
      this.setVelocity(Math.cos(ang) * spd, Math.sin(ang) * spd);
    } else {
      this.setVelocity(0, 0);
    }

    if (time > this.nextActionAt) {
      this.chooseAttack(time, player, d, ang);
    }
  }

  onPhaseShift(message) {
    this.scene.events.emit('ui:toast', message);
    this.scene.combatSystem.shake(0.01, 220);
    audioSystem.playBossSlam();
    const ring = this.scene.add.circle(this.x, this.y, 16, 0x9d4edd, 0.35).setDepth(18);
    this.scene.tweens.add({ targets: ring, radius: 95, alpha: 0, duration: 420, onComplete: () => ring.destroy() });
    this.scene.events.emit('boss:update', { hp: this.hp, maxHp: this.maxHp, phase: this.phase });
  }

  chooseAttack(time, player, d, ang) {
    this.isBusy = true;
    this.setVelocity(0, 0);

    if (this.bossId === 'ember_guardian') {
      const roll = Math.random();
      if (roll < 0.45 && d <= 90) {
        this.telegraphedSlam(72, 620, 0xff7b29, () => {
          if (this.phase >= 2) this.fireRadialOrbs(8, 165, 3, 0xff7b29);
        });
        this.nextActionAt = time + (this.phase >= 2 ? 1500 : 1950);
      } else if (this.phase >= 2 && roll < 0.78) {
        this.castCastAnimation(() => this.fireRadialOrbs(8, 175, 3, 0xff7b29));
        this.nextActionAt = time + 1650;
      } else {
        this.telegraphedDash(player, 240, 420, 0xff7b29);
        this.nextActionAt = time + 1700;
      }
      return;
    }

    const r = Math.random();
    if (this.phase === 3 && r < 0.32) {
      this.telegraphedSlam(108, 780, 0x36e2f8, () => {
        this.fireRadialOrbs(12, 195, 4, 0x9d4edd);
      });
      this.nextActionAt = time + 1450;
    } else if (this.phase >= 2 && r < 0.62) {
      this.castCastAnimation(() => {
        this.summonVoidZones(player, this.phase === 3 ? 3 : 2);
        this.fireFanOrbs(ang, 5, 190, 4, 0x9d4edd);
      });
      this.nextActionAt = time + (this.phase === 3 ? 1350 : 1700);
    } else if (d <= 85 && r < 0.85) {
      this.telegraphedSlam(76, 480, 0x9d4edd);
      this.nextActionAt = time + (this.phase === 3 ? 1100 : 1550);
    } else {
      this.telegraphedDash(player, this.phase === 3 ? 290 : 250, 380, 0x36e2f8);
      this.nextActionAt = time + (this.phase === 3 ? 1200 : 1650);
    }
  }

  telegraphedSlam(radius, windupMs, color, extraFn = null) {
    const g = this.scene.add.graphics().setDepth(12);
    g.lineStyle(2, color, 0.9);
    g.fillStyle(color, 0.18);
    g.fillCircle(this.x, this.y, radius);
    g.strokeCircle(this.x, this.y, radius);

    this.setFrame(`boss_${this.def.row}_2`);
    this.scene.tweens.add({
      targets: g,
      alpha: 0.45,
      duration: 120,
      yoyo: true,
      repeat: Math.floor(windupMs / 240)
    });

    this.scene.time.delayedCall(windupMs, () => {
      g.destroy();
      if (!this.active || this.isDead || !this.scene?.scene.isActive()) return;
      this.setFrame(`boss_${this.def.row}_3`);
      audioSystem.playBossSlam();
      this.scene.combatSystem.shake(0.012, 220);

      const wave = this.scene.add.circle(this.x, this.y, 12, color, 0.4).setDepth(24);
      wave.setStrokeStyle(3, 0xffffff, 0.85);
      this.scene.tweens.add({ targets: wave, radius, alpha: 0, duration: 280, onComplete: () => wave.destroy() });

      const p = this.scene.player;
      if (p && !p.isDead && dist(this.x, this.y, p.x, p.y) <= radius + 10) {
        p.takeDamage(this.def.attack * 1.25, this.x, this.y);
      }
      if (extraFn) extraFn();

      this.scene.time.delayedCall(300, () => {
        this.isBusy = false;
        if (this.active && !this.isDead) this.play(`boss_idle_${this.def.row}`, true);
      });
    });
  }

  telegraphedDash(player, dashSpeed, windupMs, color) {
    const ang = Math.atan2(player.y - this.y, player.x - this.x);
    const line = this.scene.add.graphics().setDepth(12);
    line.lineStyle(10, color, 0.3);
    line.lineBetween(this.x, this.y, this.x + Math.cos(ang) * 140, this.y + Math.sin(ang) * 140);
    this.setFrame(`boss_${this.def.row}_1`);

    this.scene.time.delayedCall(windupMs, () => {
      line.destroy();
      if (!this.active || this.isDead || !this.scene?.scene.isActive()) return;
      this.setVelocity(Math.cos(ang) * dashSpeed, Math.sin(ang) * dashSpeed);
      audioSystem.playSwing(2);

      const hitCheck = this.scene.time.addEvent({
        delay: 45,
        repeat: 6,
        callback: () => {
          if (!this.active || this.isDead) return;
          const p = this.scene.player;
          if (p && !p.isDead && dist(this.x, this.y, p.x, p.y) <= 40) {
            p.takeDamage(this.def.attack, this.x, this.y);
          }
        }
      });

      this.scene.time.delayedCall(330, () => {
        hitCheck.remove(false);
        this.isBusy = false;
        if (this.active && !this.isDead) {
          this.setVelocity(0, 0);
          this.play(`boss_idle_${this.def.row}`, true);
        }
      });
    });
  }

  castCastAnimation(callback) {
    this.setFrame(`boss_${this.def.row}_2`);
    this.scene.time.delayedCall(350, () => {
      if (!this.active || this.isDead) return;
      callback();
      this.scene.time.delayedCall(260, () => {
        this.isBusy = false;
        if (this.active && !this.isDead) this.play(`boss_idle_${this.def.row}`, true);
      });
    });
  }

  fireRadialOrbs(count, speed, fxFrame, tint) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count;
      this.scene.spawnEnemyProjectile(this.x, this.y, a, speed, this.def.attack * 0.85, fxFrame, tint);
    }
  }

  fireFanOrbs(centerAng, count, speed, fxFrame, tint) {
    const spread = 0.25;
    const start = centerAng - ((count - 1) * spread) / 2;
    for (let i = 0; i < count; i++) {
      this.scene.spawnEnemyProjectile(this.x, this.y, start + i * spread, speed, this.def.attack * 0.9, fxFrame, tint);
    }
  }

  summonVoidZones(player, count) {
    for (let i = 0; i < count; i++) {
      const zx = player.x + (i === 0 ? 0 : Math.random() * 90 - 45);
      const zy = player.y + (i === 0 ? 0 : Math.random() * 90 - 45);
      const zone = this.scene.add.circle(zx, zy, 34, 0x7b2cbf, 0.22).setDepth(12);
      zone.setStrokeStyle(2, 0x36e2f8, 0.85);
      this.scene.time.delayedCall(720, () => {
        zone.destroy();
        if (!this.scene || !this.scene.scene.isActive()) return;
        const burst = this.scene.add.circle(zx, zy, 34, 0x9d4edd, 0.55).setDepth(24);
        this.scene.tweens.add({ targets: burst, alpha: 0, scale: 1.2, duration: 240, onComplete: () => burst.destroy() });
        const p = this.scene.player;
        if (p && !p.isDead && dist(zx, zy, p.x, p.y) <= 38) {
          p.takeDamage(this.def.attack * 1.15, zx, zy);
        }
      });
    }
  }

  takeDamage(rawAmount, _fromX, _fromY) {
    if (this.isDead) return;
    const { dmg, isCrit } = this.scene.combatSystem.calculateDamage(rawAmount, this.def.defense, 1);
    this.hp = Math.max(0, this.hp - dmg);

    audioSystem.playHit();
    this.scene.combatSystem.spawnDamageNumber(this.x, this.y - 16, dmg, '#ffffff', isCrit);
    this.scene.combatSystem.spawnHitSpark(this.x, this.y, 2, 0x36e2f8);
    this.scene.events.emit('boss:update', { hp: this.hp, maxHp: this.maxHp, phase: this.phase });

    this.setTint(0xffffff);
    this.scene.time.delayedCall(80, () => {
      if (this.active && !this.isDead) this.clearTint();
    });

    if (this.hp <= 0) {
      this.die();
    }
  }

  die() {
    this.isDead = true;
    this.isBusy = true;
    this.setVelocity(0, 0);
    this.body.enable = false;
    this.setFrame(`boss_${this.def.row}_5`);

    audioSystem.playBossSlam();
    this.scene.combatSystem.shake(0.015, 400);
    this.scene.combatSystem.spawnDeathBurst(this.x, this.y, 0x36e2f8);
    this.scene.events.emit('boss:hide');

    this.scene.gameState.flags[this.flagName] = true;
    this.scene.gameState.player.gold += this.def.gold;
    this.scene.player.gainXP(this.def.xp);
    if (this.def.loot) {
      this.def.loot.forEach((itemId, idx) => {
        const added = this.scene.inventorySystem.addItem(itemId, 1);
        if (!added) {
          this.scene.spawnLootPickup(this.x + (idx - 1) * 18, this.y + 12, itemId);
        }
      });
    }
    this.scene.questSystem.recordAction('kill', this.bossId, 1);
    this.scene.events.emit('ui:refresh');

    this.scene.time.delayedCall(1200, () => {
      if (!this.scene?.scene?.isActive()) return;
      if (this.bossId === 'hollow_king') {
        this.scene.triggerEnding();
      } else {
        this.scene.onSubBossDefeated(this.bossId);
        this.destroy();
      }
    });
  }
}
