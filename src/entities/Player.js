import Phaser from 'phaser';
import { MAX_LEVEL } from '../utils/constants.js';
import { clamp, dist, xpForLevel } from '../utils/helpers.js';
import { audioSystem } from '../systems/AudioSystem.js';

export class Player extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y) {
    super(scene, x, y, 'game', 'kael_idle_down_0');
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(20);
    this.setScale(1);
    this.body.setSize(20, 16);
    this.body.setOffset(14, 28);
    this.setCollideWorldBounds(true);

    this.facingAngle = Math.PI / 2; // down
    this.facingDir = 'down'; // 'down' | 'side' | 'up'
    this.isRolling = false;
    this.isAttacking = false;
    this.isHurt = false;
    this.isDead = false;
    this.invulnUntil = 0;
    this.shieldUntil = 0;
    this.attackCooldownUntil = 0;
    this.skillCooldownUntil = 0;
    this.dashSkillCooldownUntil = 0;
    this.wardSkillCooldownUntil = 0;
    this.comboStep = 0;
    this.comboResetAt = 0;
    this.staminaRegenDelayUntil = 0;
    this.lastStepAt = 0;
    this.lastAfterimageAt = 0;
    this.virtualInput = { dx: 0, dy: 0 };

    this.play('kael_idle_down');
  }

  spawnStepDust(isRunning) {
    if (!this.scene?.add) return;
    const footX = this.x + (Math.random() * 10 - 5);
    const footY = this.y + 18;
    const dust = this.scene.add
      .circle(footX, footY, isRunning ? 3.2 : 2.4, isRunning ? 0xe2e8f0 : 0xcbd5e1, isRunning ? 0.72 : 0.55)
      .setDepth(18);
    this.scene.tweens.add({
      targets: dust,
      y: footY - (isRunning ? 8 : 5),
      alpha: 0,
      scale: isRunning ? 2.1 : 1.7,
      duration: isRunning ? 280 : 230,
      onComplete: () => dust.destroy()
    });

    if (isRunning && Math.random() < 0.85) {
      const spark = this.scene.add
        .rectangle(footX, footY - 2, 2.5, 2.5, Math.random() < 0.5 ? 0xff7b29 : 0xffd166)
        .setDepth(19);
      this.scene.tweens.add({
        targets: spark,
        y: footY - 14 - Math.random() * 6,
        x: footX + (Math.random() * 10 - 5),
        alpha: 0,
        duration: 320,
        onComplete: () => spark.destroy()
      });
    }
  }

  spawnAfterimage(tint = 0xff7b29, alpha = 0.5, duration = 200) {
    if (!this.scene?.add || !this.frame) return;
    const ghost = this.scene.add
      .sprite(this.x, this.y, 'game', this.frame.name)
      .setDepth(this.depth - 1)
      .setFlipX(this.flipX)
      .setTint(tint)
      .setAlpha(alpha);
    this.scene.tweens.add({
      targets: ghost,
      alpha: 0,
      duration,
      onComplete: () => ghost.destroy()
    });
  }

  getStats() {
    return this.scene.inventorySystem.getComputedStats();
  }

  getState() {
    return this.scene.gameState.player;
  }

  updateFacingFromVector(dx, dy) {
    this.facingAngle = Math.atan2(dy, dx);
    if (Math.abs(dy) > Math.abs(dx) * 1.15) {
      this.facingDir = dy < 0 ? 'up' : 'down';
      this.setFlipX(false);
    } else {
      this.facingDir = 'side';
      if (Math.abs(dx) > 0.05) {
        this.setFlipX(dx < 0);
      }
    }
  }

  update(time, delta, cursors, keys) {
    if (this.isDead) return;

    const p = this.getState();
    const stats = this.getStats();

    if (time > this.staminaRegenDelayUntil && !this.isRolling) {
      p.stamina = clamp(p.stamina + (24 * delta) / 1000, 0, stats.maxStamina);
    }

    if (time < this.shieldUntil) {
      this.setTint(0xffb74d);
    } else if (!this.isHurt && this.tintTopLeft !== 0xffffff) {
      this.clearTint();
    }

    if (this.isRolling || this.isHurt) {
      return;
    }

    let dx = this.virtualInput.dx;
    let dy = this.virtualInput.dy;

    if (cursors.left.isDown || keys.A.isDown) dx -= 1;
    if (cursors.right.isDown || keys.D.isDown) dx += 1;
    if (cursors.up.isDown || keys.W.isDown) dy -= 1;
    if (cursors.down.isDown || keys.S.isDown) dy += 1;

    const moving = Math.hypot(dx, dy) > 0.1;
    if (moving) {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
      this.updateFacingFromVector(dx, dy);
    }

    const wantsRun = keys.SHIFT.isDown && moving && p.stamina > 1;
    if (wantsRun) {
      p.stamina = clamp(p.stamina - (18 * delta) / 1000, 0, stats.maxStamina);
      this.staminaRegenDelayUntil = time + 500;
    }

    if (this.isAttacking) {
      this.setVelocity(dx * 35, dy * 35);
      return;
    }

    const baseSpeed = wantsRun ? 168 : 112;
    this.setVelocity(dx * baseSpeed, dy * baseSpeed);

    if (moving) {
      const animKey = `${wantsRun ? 'kael_run' : 'kael_walk'}_${this.facingDir}`;
      if (this.anims.currentAnim?.key !== animKey) {
        this.play(animKey, true);
      }
      const stepInterval = wantsRun ? 145 : 285;
      if (time - this.lastStepAt > stepInterval) {
        this.lastStepAt = time;
        this.spawnStepDust(wantsRun);
      }
      if (wantsRun && time - this.lastAfterimageAt > 110) {
        this.lastAfterimageAt = time;
        this.spawnAfterimage(0x36e2f8, 0.28, 170);
      }
    } else {
      const idleKey = `kael_idle_${this.facingDir}`;
      if (this.anims.currentAnim?.key !== idleKey) {
        this.play(idleKey, true);
      }
    }
  }

  tryAttack(time, pointerWorld = null) {
    if (this.isDead || this.isRolling || this.isAttacking || time < this.attackCooldownUntil) return false;

    if (pointerWorld) {
      this.updateFacingFromVector(pointerWorld.x - this.x, pointerWorld.y - this.y);
    }

    if (time > this.comboResetAt) {
      this.comboStep = 0;
    } else {
      this.comboStep = (this.comboStep + 1) % 3;
    }

    this.isAttacking = true;
    const isFinisher = this.comboStep === 2;
    this.attackCooldownUntil = time + (isFinisher ? 340 : 240);
    this.comboResetAt = time + 720;

    this.play(`kael_attack_${this.facingDir}`, true);
    audioSystem.playSwing(this.comboStep);

    this.setVelocity(Math.cos(this.facingAngle) * 85, Math.sin(this.facingAngle) * 85);

    const stats = this.getStats();
    const mult = isFinisher ? 1.4 : 1.0 + this.comboStep * 0.12;
    this.scene.combatSystem.spawnSlashArc(this.x, this.y, this.facingAngle, isFinisher);
    this.performMeleeHitbox(stats.attack, mult, isFinisher ? 44 : 38);

    this.scene.time.delayedCall(210, () => {
      if (this.active) this.isAttacking = false;
    });
    return true;
  }

  performMeleeHitbox(attackStat, mult, range, originX = null, originY = null) {
    const hitX = originX ?? this.x + Math.cos(this.facingAngle) * 20;
    const hitY = originY ?? this.y + Math.sin(this.facingAngle) * 20;

    const targets = [...this.scene.enemiesGroup.getChildren()];
    if (this.scene.activeBoss && !this.scene.activeBoss.isDead) {
      targets.push(this.scene.activeBoss);
    }

    for (const target of targets) {
      if (!target.active || target.isDead) continue;
      if (dist(hitX, hitY, target.x, target.y) <= range + (target.hitRadius || 12)) {
        target.takeDamage(attackStat * mult, this.x, this.y);
      }
    }
  }

  tryRoll(time, cursors, keys) {
    const p = this.getState();
    const cost = 22;
    if (this.isDead || this.isRolling || this.isHurt || p.stamina < cost) return false;

    p.stamina -= cost;
    this.staminaRegenDelayUntil = time + 550;
    this.isRolling = true;
    this.isAttacking = false;
    this.invulnUntil = time + 340;

    let dx = this.virtualInput.dx;
    let dy = this.virtualInput.dy;
    if (cursors.left.isDown || keys.A.isDown) dx -= 1;
    if (cursors.right.isDown || keys.D.isDown) dx += 1;
    if (cursors.up.isDown || keys.W.isDown) dy -= 1;
    if (cursors.down.isDown || keys.S.isDown) dy += 1;

    if (Math.hypot(dx, dy) > 0.1) {
      this.updateFacingFromVector(dx, dy);
    }

    const ang = this.facingAngle;
    this.setVelocity(Math.cos(ang) * 255, Math.sin(ang) * 255);
    this.play(`kael_roll_${this.facingDir}`, true);
    audioSystem.playRoll();

    const fx = this.scene.add.sprite(this.x, this.y + 8, 'game', 'fx_6').setDepth(10).setAlpha(0.75);
    this.scene.tweens.add({ targets: fx, alpha: 0, scale: 1.4, duration: 260, onComplete: () => fx.destroy() });

    const rollTrail = this.scene.time.addEvent({
      delay: 65,
      repeat: 3,
      callback: () => {
        if (!this.active || this.isDead) return;
        this.spawnAfterimage(0xd92638, 0.45, 190);
        this.spawnStepDust(true);
      }
    });

    this.scene.time.delayedCall(270, () => {
      rollTrail.remove(false);
      this.isRolling = false;
      if (this.active && !this.isDead) this.setVelocity(0, 0);
    });
    return true;
  }

  // Skill 1 [K]: Ember Nova (AoE Flame Burst)
  trySkill(time) {
    const p = this.getState();
    const cost = 35;
    if (this.isDead || this.isRolling || time < this.skillCooldownUntil) return false;
    if (p.stamina < cost) {
      this.scene.events.emit('ui:toast', 'Not enough Stamina!');
      return false;
    }

    p.stamina -= cost;
    this.staminaRegenDelayUntil = time + 700;
    this.skillCooldownUntil = time + 2400;
    this.isAttacking = true;
    this.play(`kael_attack_${this.facingDir}`, true);
    audioSystem.playSkill();

    const ring = this.scene.add.circle(this.x, this.y, 10, 0xff7b29, 0.35).setDepth(19);
    ring.setStrokeStyle(2, 0xffd166, 0.9);
    this.scene.tweens.add({
      targets: ring,
      radius: 68,
      alpha: 0,
      duration: 340,
      onComplete: () => ring.destroy()
    });

    const stats = this.getStats();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      const orb = this.scene.add.sprite(this.x, this.y, 'game', 'fx_3').setDepth(25);
      this.scene.tweens.add({
        targets: orb,
        x: this.x + Math.cos(a) * 76,
        y: this.y + Math.sin(a) * 76,
        alpha: 0.2,
        duration: 320,
        onComplete: () => orb.destroy()
      });
    }

    this.performMeleeHitbox(stats.attack, 1.85, 78, this.x, this.y);
    this.scene.combatSystem.shake(0.006, 140);
    this.scene.time.delayedCall(250, () => {
      if (this.active) this.isAttacking = false;
    });
    return true;
  }

  // Skill 2 [L / 2]: Flame Dash (Piercing Ember Thrust)
  tryDashSkill(time) {
    const p = this.getState();
    const cost = 28;
    if (this.isDead || this.isRolling || time < this.dashSkillCooldownUntil) return false;
    if (p.stamina < cost) {
      this.scene.events.emit('ui:toast', 'Not enough Stamina!');
      return false;
    }

    p.stamina -= cost;
    this.staminaRegenDelayUntil = time + 600;
    this.dashSkillCooldownUntil = time + 3200;
    this.isRolling = true;
    this.invulnUntil = Math.max(this.invulnUntil, time + 260);
    this.play(`kael_attack_${this.facingDir}`, true);
    audioSystem.playSkill();

    const ang = this.facingAngle;
    this.setVelocity(Math.cos(ang) * 320, Math.sin(ang) * 320);
    this.setTint(0xffb74d);

    const launchRing = this.scene.add.circle(this.x, this.y, 8, 0xff7b29, 0.35).setDepth(19);
    launchRing.setStrokeStyle(2, 0xffd166, 0.9);
    this.scene.tweens.add({
      targets: launchRing,
      radius: 36,
      alpha: 0,
      duration: 240,
      onComplete: () => launchRing.destroy()
    });

    const stats = this.getStats();
    const hitSet = new Set();
    const trailEvent = this.scene.time.addEvent({
      delay: 45,
      repeat: 4,
      callback: () => {
        if (!this.active || this.isDead) return;
        this.spawnAfterimage(0xff7b29, 0.55, 220);
        const flame = this.scene.add.sprite(this.x, this.y, 'game', 'fx_8').setDepth(24).setAlpha(0.9);
        this.scene.tweens.add({ targets: flame, alpha: 0, scale: 1.35, duration: 240, onComplete: () => flame.destroy() });

        const targets = [...this.scene.enemiesGroup.getChildren()];
        if (this.scene.activeBoss && !this.scene.activeBoss.isDead) targets.push(this.scene.activeBoss);
        for (const t of targets) {
          if (!t.active || t.isDead || hitSet.has(t)) continue;
          if (dist(this.x, this.y, t.x, t.y) <= 34 + (t.hitRadius || 12)) {
            hitSet.add(t);
            t.takeDamage(stats.attack * 1.6, this.x, this.y);
          }
        }
      }
    });

    this.scene.combatSystem.shake(0.005, 120);
    this.scene.time.delayedCall(230, () => {
      trailEvent.remove(false);
      this.isRolling = false;
      if (this.active && !this.isDead) {
        this.clearTint();
        this.setVelocity(0, 0);
        this.scene.combatSystem.spawnSlashArc(this.x, this.y, ang, true);
      }
    });
    return true;
  }

  // Skill 3 [U / 3]: Cinder Ward (Ember Shield + Minor Mend + Shockwave)
  tryWardSkill(time) {
    const p = this.getState();
    const cost = 30;
    if (this.isDead || this.isRolling || time < this.wardSkillCooldownUntil) return false;
    if (p.stamina < cost) {
      this.scene.events.emit('ui:toast', 'Not enough Stamina!');
      return false;
    }

    p.stamina -= cost;
    this.staminaRegenDelayUntil = time + 650;
    this.wardSkillCooldownUntil = time + 7500;
    this.shieldUntil = time + 3500;

    const stats = this.getStats();
    p.hp = clamp(p.hp + 18, 1, stats.maxHp);
    audioSystem.playUnlock();

    const aura = this.scene.add.sprite(this.x, this.y, 'game', 'fx_9').setDepth(24).setAlpha(0.9);
    this.scene.tweens.add({ targets: aura, scale: 1.6, alpha: 0, duration: 420, onComplete: () => aura.destroy() });

    this.performMeleeHitbox(stats.attack, 1.1, 64, this.x, this.y);
    this.scene.events.emit('ui:toast', 'Cinder Ward active! (-50% damage for 3.5s)');
    this.scene.events.emit('ui:refresh');
    return true;
  }

  takeDamage(rawAmount, fromX, fromY) {
    const time = this.scene.time.now;
    if (this.isDead || time < this.invulnUntil) return;

    const p = this.getState();
    const stats = this.getStats();
    const shieldMult = time < this.shieldUntil ? 0.5 : 1;
    const { dmg } = this.scene.combatSystem.calculateDamage(rawAmount, stats.defense, shieldMult);

    p.hp = clamp(p.hp - dmg, 0, stats.maxHp);
    this.invulnUntil = time + 700;
    this.isHurt = true;
    this.isAttacking = false;

    audioSystem.playHurt();
    this.scene.combatSystem.spawnDamageNumber(this.x, this.y, dmg, '#ff4d6d');
    this.scene.combatSystem.spawnHitSpark(this.x, this.y, 2, 0xff4d6d);
    this.scene.combatSystem.shake(0.008, 150);

    const ang = Math.atan2(this.y - fromY, this.x - fromX);
    this.setVelocity(Math.cos(ang) * 185, Math.sin(ang) * 185);
    this.play('kael_hurt', true);

    if (p.hp <= 0) {
      this.die();
      return;
    }

    this.scene.time.delayedCall(200, () => {
      if (this.active) this.isHurt = false;
    });
  }

  die() {
    this.isDead = true;
    this.setVelocity(0, 0);
    this.play('kael_death');
    this.scene.combatSystem.spawnDeathBurst(this.x, this.y, 0xff7b29);
    this.scene.time.delayedCall(900, () => {
      if (this.scene?.scene?.isActive()) {
        this.scene.handlePlayerDeath();
      }
    });
  }

  gainXP(amount) {
    const p = this.getState();
    if (p.level >= MAX_LEVEL) {
      p.xp = 0;
      return;
    }
    p.xp += amount;
    while (p.xp >= p.xpToNext && p.level < MAX_LEVEL) {
      p.xp -= p.xpToNext;
      p.level += 1;
      p.xpToNext = p.level >= MAX_LEVEL ? 0 : xpForLevel(p.level);
      p.baseMaxHp += 15;
      p.baseAttack += 3;
      p.baseDefense += 2;
      p.upgradePoints += 1;

      const stats = this.getStats();
      p.hp = stats.maxHp;
      p.stamina = stats.maxStamina;

      audioSystem.playLevelUp();
      this.scene.events.emit(
        'ui:toast',
        p.level >= MAX_LEVEL ? `MAX LEVEL ${MAX_LEVEL} REACHED!` : `LEVEL UP! Level ${p.level} (+1 Upgrade Point)`
      );
      this.scene.combatSystem.spawnHealEffect(this.x, this.y);
    }
    if (p.level >= MAX_LEVEL) p.xp = 0;
  }
}
