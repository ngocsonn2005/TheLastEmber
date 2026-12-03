import Phaser from 'phaser';
import { ENEMIES } from '../data/enemies.js';
import { dist } from '../utils/helpers.js';
import { audioSystem } from '../systems/AudioSystem.js';

export class Enemy extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, typeId) {
    const def = ENEMIES[typeId];
    super(scene, x, y, 'game', `enemy_${def.row}_0`);
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.enemyType = typeId;
    this.def = def;
    this.hp = def.maxHp;
    this.maxHp = def.maxHp;
    this.isDead = false;
    this.isHurt = false;
    this.isGuarding = false;
    this.isLunging = false;
    this.isWindingUp = false;
    this.windupTimer = null;
    this.telegraphRing = null;
    this.nextAttackAt = 0;
    this.nextSpecialAt = 0;
    this.patrolTarget = { x, y };
    this.nextPatrolAt = 0;
    this.spawnOrigin = { x, y };
    this.hitRadius = def.isMiniBoss ? 18 : 13;
    this.showHpBar = Boolean(def.isMiniBoss);

    this.setScale(1);
    this.setDepth(19);
    const bw = Math.round(this.width * 0.56);
    const bh = Math.round(this.height * 0.42);
    this.body.setSize(bw, bh);
    this.body.setOffset(Math.round((this.width - bw) / 2), this.height - bh - 3);
    this.setCollideWorldBounds(true);

    this.play(`enemy_idle_${def.row}`);

    if (def.isMiniBoss) {
      this.nameTag = scene.add
        .text(x, y - 34, def.name, {
          fontFamily: 'Courier New, monospace',
          fontSize: '8px',
          color: '#e9d5ff',
          stroke: '#070910',
          strokeThickness: 2
        })
        .setOrigin(0.5)
        .setDepth(31);
    }
  }

  cancelWindup() {
    this.isWindingUp = false;
    if (this.windupTimer) {
      this.windupTimer.remove(false);
      this.windupTimer = null;
    }
    if (this.telegraphRing) {
      this.telegraphRing.destroy();
      this.telegraphRing = null;
    }
  }

  update(time, player) {
    if (this.isDead || !player || player.isDead) {
      if (this.body) this.setVelocity(0, 0);
      return;
    }

    if (this.nameTag) {
      this.nameTag.setPosition(this.x, this.y - 34);
    }
    if (this.telegraphRing) {
      this.telegraphRing.setPosition(this.x, this.y + 6);
    }

    if (this.isHurt || this.isLunging || this.isWindingUp) return;

    const d = dist(this.x, this.y, player.x, player.y);
    const ang = Math.atan2(player.y - this.y, player.x - this.x);

    if (d > this.def.detectionRange) {
      if (time > this.nextPatrolAt) {
        this.nextPatrolAt = time + 2000 + Math.random() * 1800;
        const pa = Math.random() * Math.PI * 2;
        const pr = 20 + Math.random() * 40;
        this.patrolTarget = {
          x: this.spawnOrigin.x + Math.cos(pa) * pr,
          y: this.spawnOrigin.y + Math.sin(pa) * pr
        };
      }
      const pd = dist(this.x, this.y, this.patrolTarget.x, this.patrolTarget.y);
      if (pd > 8) {
        const pAng = Math.atan2(this.patrolTarget.y - this.y, this.patrolTarget.x - this.x);
        this.setVelocity(Math.cos(pAng) * this.def.speed * 0.45, Math.sin(pAng) * this.def.speed * 0.45);
        this.setFlipX(Math.cos(pAng) < 0);
      } else {
        this.setVelocity(0, 0);
      }
      return;
    }

    this.setFlipX(Math.cos(ang) < 0);

    // Ranged AI
    if (this.def.aiType === 'ranged') {
      if (d < this.def.keepDistance) {
        this.setVelocity(-Math.cos(ang) * this.def.speed, -Math.sin(ang) * this.def.speed);
      } else if (d > this.def.attackRange) {
        this.setVelocity(Math.cos(ang) * this.def.speed, Math.sin(ang) * this.def.speed);
      } else {
        this.setVelocity(0, 0);
      }
      if (d <= this.def.attackRange + 16 && time > this.nextAttackAt) {
        this.startRangedWindup(time, player);
      }
      return;
    }

    // Knight Guard stance
    if (this.def.aiType === 'knight' && time > this.nextSpecialAt && d < 120) {
      this.nextSpecialAt = time + 4500;
      this.isGuarding = true;
      this.setTint(0x93c5fd);
      this.setVelocity(0, 0);
      this.scene.time.delayedCall(1200, () => {
        if (!this.active || this.isDead) return;
        this.isGuarding = false;
        this.clearTint();
      });
      return;
    }

    // Wolf / Alpha Lunge
    if (this.def.aiType === 'lunge' && d < 130 && d > 42 && time > this.nextSpecialAt) {
      this.nextSpecialAt = time + 2900;
      this.isLunging = true;
      this.setTint(0xfda4af);
      this.setVelocity(0, 0);
      this.scene.time.delayedCall(280, () => {
        if (!this.active || this.isDead) return;
        this.clearTint();
        const lAng = Math.atan2(player.y - this.y, player.x - this.x);
        this.setVelocity(Math.cos(lAng) * (this.def.lungeSpeed || 210), Math.sin(lAng) * (this.def.lungeSpeed || 210));
        this.scene.time.delayedCall(280, () => {
          this.isLunging = false;
        });
      });
      return;
    }

    // Standard Melee Chase & Telegraphed Wind-Up Strike
    if (d > this.def.attackRange) {
      const spd = this.isGuarding ? this.def.speed * 0.4 : this.def.speed;
      this.setVelocity(Math.cos(ang) * spd, Math.sin(ang) * spd);
    } else {
      this.setVelocity(0, 0);
      if (time > this.nextAttackAt) {
        this.startMeleeWindup(time, player);
      }
    }
  }

  startMeleeWindup(time, player) {
    const windupMs = this.def.aiType === 'knight' ? 380 : this.def.aiType === 'lunge' ? 270 : 310;
    this.isWindingUp = true;
    this.nextAttackAt = time + this.def.attackCooldown + windupMs;
    this.setVelocity(0, 0);
    this.setFrame(`enemy_${this.def.row}_2`);

    this.telegraphRing = this.scene.add
      .circle(this.x, this.y + 6, this.def.attackRange * 0.68, 0xff4d6d, 0.22)
      .setDepth(12)
      .setStrokeStyle(1.5, 0xffd166, 0.9);

    this.windupTimer = this.scene.time.delayedCall(windupMs, () => {
      this.windupTimer = null;
      if (this.telegraphRing) {
        this.telegraphRing.destroy();
        this.telegraphRing = null;
      }
      if (!this.active || this.isDead || this.isHurt) {
        this.isWindingUp = false;
        return;
      }

      this.play(`enemy_attack_${this.def.row}`, true);
      if (player && !player.isDead && dist(this.x, this.y, player.x, player.y) <= this.def.attackRange + 14) {
        player.takeDamage(this.def.attack, this.x, this.y);
      }

      this.scene.time.delayedCall(220, () => {
        this.isWindingUp = false;
        if (this.active && !this.isDead) this.play(`enemy_idle_${this.def.row}`, true);
      });
    });
  }

  startRangedWindup(time, player) {
    const windupMs = 280;
    this.isWindingUp = true;
    this.nextAttackAt = time + this.def.attackCooldown + windupMs;
    this.setVelocity(0, 0);
    this.setFrame(`enemy_${this.def.row}_2`);

    this.telegraphRing = this.scene.add
      .circle(this.x, this.y + 6, 14, 0x4ade80, 0.2)
      .setDepth(12)
      .setStrokeStyle(1.5, 0x86efac, 0.9);

    this.windupTimer = this.scene.time.delayedCall(windupMs, () => {
      this.windupTimer = null;
      if (this.telegraphRing) {
        this.telegraphRing.destroy();
        this.telegraphRing = null;
      }
      if (!this.active || this.isDead || this.isHurt) {
        this.isWindingUp = false;
        return;
      }

      const ang = player ? Math.atan2(player.y - this.y, player.x - this.x) : 0;
      this.setFlipX(Math.cos(ang) < 0);
      this.play(`enemy_attack_${this.def.row}`, true);
      this.scene.spawnEnemyProjectile(this.x, this.y, ang, 185, this.def.attack, 7, 0x8aff66);

      this.scene.time.delayedCall(220, () => {
        this.isWindingUp = false;
        if (this.active && !this.isDead) this.play(`enemy_idle_${this.def.row}`, true);
      });
    });
  }

  takeDamage(rawAmount, fromX, fromY) {
    if (this.isDead) return;
    const mult = this.isGuarding ? 0.45 : 1;
    const { dmg, isCrit } = this.scene.combatSystem.calculateDamage(rawAmount, this.def.defense, mult);
    this.hp = Math.max(0, this.hp - dmg);
    this.showHpBar = true;

    audioSystem.playHit();
    this.scene.combatSystem.spawnDamageNumber(
      this.x,
      this.y,
      dmg,
      this.isGuarding ? '#93c5fd' : '#ffffff',
      isCrit
    );
    this.scene.combatSystem.spawnHitSpark(this.x, this.y, 2, this.isGuarding ? 0x36e2f8 : 0xff7b29);

    if (this.hp <= 0) {
      this.die();
      return;
    }

    this.cancelWindup();
    this.isHurt = true;
    this.isLunging = false;
    this.setFrame(`enemy_${this.def.row}_4`);
    const kbAng = Math.atan2(this.y - fromY, this.x - fromX);
    this.setVelocity(Math.cos(kbAng) * 150, Math.sin(kbAng) * 150);
    this.scene.time.delayedCall(150, () => {
      if (this.active && !this.isDead) {
        this.isHurt = false;
        this.play(`enemy_idle_${this.def.row}`, true);
      }
    });
  }

  die() {
    this.isDead = true;
    this.showHpBar = false;
    this.cancelWindup();
    this.setVelocity(0, 0);
    this.body.enable = false;
    this.clearTint();

    this.scene.combatSystem.spawnDeathBurst(this.x, this.y, this.def.isMiniBoss ? 0xa855f7 : 0x7b4ce2);

    const [minG, maxG] = this.def.gold;
    const goldGain = minG + Math.floor(Math.random() * (maxG - minG + 1));
    this.scene.gameState.player.gold += goldGain;
    this.scene.player.gainXP(this.def.xp);
    this.scene.questSystem.recordAction('kill', this.enemyType, 1);

    if (this.def.loot) {
      for (const drop of this.def.loot) {
        if (Math.random() <= drop.chance) {
          this.scene.spawnLootPickup(this.x + (Math.random() * 14 - 7), this.y + (Math.random() * 14 - 7), drop.itemId);
        }
      }
    }

    if (this.nameTag) {
      this.nameTag.destroy();
      this.nameTag = null;
    }

    this.play(`enemy_death_${this.def.row}`);
    this.once('animationcomplete', () => {
      if (!this.active) return;
      this.scene.tweens.add({
        targets: this,
        alpha: 0,
        duration: 180,
        onComplete: () => {
          if (this.active) this.destroy();
        }
      });
    });
  }
}
