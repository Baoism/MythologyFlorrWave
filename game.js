window.Game = {
  canvas: null,
  ctx: null,
  wave: 1,
  waveCooldown: 0,
  mobs: [],
  drops: [],
  projectiles: [],
  activePetals: [],
  orbitAngle: 0,
  currentOrbitRadius: 68,
  currentBiome: 'Midgard',
  biomeColors: { bg: '#1e824c', arena: '#26a65b' },
  dynamicArenaRadius: GameConfig.ARENA_RADIUS,

  player: {
    x: 0, y: 0,
    radius: 22,
    hp: 200, maxHp: 200,
    bodyDmg: 10,
    invuln: 0
  },

  input: {
    keys: {},
    mouseX: 0, mouseY: 0,
    mouseDownLeft: false,
    mouseDownRight: false,
    useMouseMove: false
  },

  init() {
    this.canvas = document.getElementById('gameCanvas');
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    this.resize();

    InputManager.init();

    this.recalcPlayerStats();
    this.rebuildActivePetals();
    UI.renderLoadout();

    this.lastTime = performance.now();
    requestAnimationFrame(t => this.loop(t));
  },

  resize() {
    if (!this.canvas) return;
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  },

  updateArenaRadiusForMobScale(maxRarityId) {
    let multiplier = 1.0;
    if (maxRarityId >= 5) multiplier = 1.4;
    if (maxRarityId >= 7) multiplier = 1.8;
    this.dynamicArenaRadius = GameConfig.ARENA_RADIUS * multiplier;
  },

  recalcPlayerStats() {
    const baseStats = GameConfig.getPlayerBaseStats(Progression.level || 1);
    const hpMult = 1 + Progression.getHealthBonus();
    const oldMax = this.player.maxHp || 200;
    
    this.player.maxHp = Math.round(baseStats.baseHp * hpMult);
    this.player.bodyDmg = baseStats.bodyDmg;

    // Bulletproof check to never let player HP become null or NaN
    if (this.player.hp === null || this.player.hp === undefined || isNaN(this.player.hp)) {
      this.player.hp = this.player.maxHp;
    } else {
      const ratio = oldMax > 0 ? (this.player.hp / oldMax) : 1;
      this.player.hp = Math.min(this.player.maxHp, Math.max(1, Math.round(this.player.maxHp * ratio)));
    }
    UI.updateHUD();
  },

  rebuildActivePetals(forceReload = false, singleReloadSlot = -1) {
    this.activePetals = [];
    const slots = Progression.equipped.slice(0, Progression.getSlotCount());
    const dupBonus = Progression.talents.duplicator.tier;

    slots.forEach((item, slotIdx) => {
      if (!item) return;
      const stats = PetalHelper.getStats(item.petalId, item.rarityId);
      const count = (stats.cluster || 1) + (stats.cluster ? 0 : dupBonus);
      const needsReload = forceReload || slotIdx === singleReloadSlot;

      for (let c = 0; c < count; c++) {
        this.activePetals.push({
          slotIdx,
          subIdx: c,
          subTotal: count,
          stats,
          hp: needsReload ? 0 : stats.maxHp,
          reloadTimer: needsReload ? stats.reload : 0,
          dead: needsReload,
          x: this.player.x,
          y: this.player.y
        });
      }
    });
  },

  startWave(num) {
    this.wave = Math.max(1, num || 1);
    this.mobs = WaveManager.spawnWave(this.wave);
    this.mobs.forEach(m => {
      if (!m.maxHp || isNaN(m.maxHp) || m.maxHp <= 0) m.maxHp = 30;
      if (!m.hp || isNaN(m.hp) || m.hp <= 0) m.hp = m.maxHp;
    });
    UI.updateHUD();
  },

  respawn() {
    const deathModal = document.getElementById('death-modal');
    if (deathModal) deathModal.classList.remove('open');
    this.player.hp = this.player.maxHp;
    this.player.x = 0;
    this.player.y = 0;
    this.projectiles = [];
    this.mobs = [];
    this.dynamicArenaRadius = GameConfig.ARENA_RADIUS;

    const startScreen = document.getElementById('start-screen');
    if (startScreen) startScreen.classList.remove('hidden');
  },

  loop(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    this.update(dt);
    this.render();
    requestAnimationFrame(t => this.loop(t));
  },

  update(dt) {
    const startScreen = document.getElementById('start-screen');
    const isStarted = startScreen && startScreen.classList.contains('hidden');
    if (!isStarted) return;

    const modalOpen = UI.isAnyModalOpen();
    if (modalOpen) this.input.useMouseMove = false;

    if (!modalOpen) {
      let vx = 0, vy = 0;
      if (this.input.keys['KeyW'] || this.input.keys['ArrowUp'])    { vy -= 1; this.input.useMouseMove = false; }
      if (this.input.keys['KeyS'] || this.input.keys['ArrowDown'])  { vy += 1; this.input.useMouseMove = false; }
      if (this.input.keys['KeyA'] || this.input.keys['ArrowLeft'])  { vx -= 1; this.input.useMouseMove = false; }
      if (this.input.keys['KeyD'] || this.input.keys['ArrowRight']) { vx += 1; this.input.useMouseMove = false; }

      if (vx !== 0 || vy !== 0) {
        const len = Math.hypot(vx, vy);
        this.player.x += (vx / len) * GameConfig.BASE_PLAYER_SPEED * dt;
        this.player.y += (vy / len) * GameConfig.BASE_PLAYER_SPEED * dt;
      } else if (this.input.useMouseMove) {
        const dist = Math.hypot(this.input.mouseX, this.input.mouseY);
        if (dist > 12) {
          const speedFactor = Math.min(1, dist / 120);
          this.player.x += (this.input.mouseX / dist) * GameConfig.BASE_PLAYER_SPEED * speedFactor * dt;
          this.player.y += (this.input.mouseY / dist) * GameConfig.BASE_PLAYER_SPEED * speedFactor * dt;
        }
      }
    }

    const pDist = Math.hypot(this.player.x, this.player.y);
    if (pDist > this.dynamicArenaRadius - this.player.radius) {
      const ang = Math.atan2(this.player.y, this.player.x);
      this.player.x = Math.cos(ang) * (this.dynamicArenaRadius - this.player.radius);
      this.player.y = Math.sin(ang) * (this.dynamicArenaRadius - this.player.radius);
    }

    if (this.player.invuln > 0) this.player.invuln -= dt;

    const attacking = this.input.mouseDownLeft || this.input.keys['Space'];
    const defending = this.input.mouseDownRight || this.input.keys['ShiftLeft'];

    let spinBonus = 1 + Progression.talents.rotationSpeed.tier * 0.15;
    let passiveRegen = 0;
    this.activePetals.forEach(p => {
      if (!p.dead && p.stats.spinBonus) spinBonus += p.stats.spinBonus;
      if (!p.dead && p.stats.regenBonus) passiveRegen += p.stats.regenBonus;
    });

    if (passiveRegen > 0) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + passiveRegen * dt);
    }

    this.orbitAngle += GameConfig.BASE_SPIN_SPEED * spinBonus * dt;
    let targetOrbit = GameConfig.BASE_ORBIT_RADIUS;
    if (attacking) targetOrbit *= GameConfig.ATTACK_ORBIT_MULT;
    else if (defending) targetOrbit *= GameConfig.DEFEND_ORBIT_MULT;

    this.currentOrbitRadius += (targetOrbit - this.currentOrbitRadius) * Math.min(1, dt * 12);

    const totalSlots = Math.max(1, Progression.getSlotCount());
    const reloadMult = Progression.getReloadMultiplier();

    this.activePetals.forEach(p => {
      if (p.dead) {
        p.reloadTimer -= dt / reloadMult;
        if (p.reloadTimer <= 0) {
          p.dead = false;
          p.hp = p.stats.maxHp;
          if (p.stats.heal) {
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + p.stats.heal);
          }
        }
        return;
      }

      const baseAng = this.orbitAngle + (Math.PI * 2 * p.slotIdx) / totalSlots;
      const subOffset = p.subTotal > 1 ? ((p.subIdx / p.subTotal) * Math.PI * 2) : 0;
      const orbitR = p.subTotal > 1 ? this.currentOrbitRadius + Math.sin(subOffset + this.orbitAngle * 2) * 14 : this.currentOrbitRadius;
      const ang = baseAng + (p.subTotal > 1 ? Math.cos(subOffset + this.orbitAngle * 2) * 0.18 : 0);

      p.x = this.player.x + Math.cos(ang) * orbitR;
      p.y = this.player.y + Math.sin(ang) * orbitR;
    });

    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs[i];
      const dx = this.player.x - m.x;
      const dy = this.player.y - m.y;
      const dist = Math.hypot(dx, dy) || 1;
      const minDist = this.player.radius + m.radius;

      if (dist < minDist) {
        const overlap = minDist - dist;
        const pushX = (dx / dist) * overlap * 0.5;
        const pushY = (dy / dist) * overlap * 0.5;
        this.player.x += pushX;
        this.player.y += pushY;
        m.x -= pushX;
        m.y -= pushY;

        if (this.player.invuln <= 0) {
          this.player.hp -= m.dmg;
          m.hp -= Math.max(1, this.player.bodyDmg - m.armor);
          this.player.invuln = 0.45;
        }
      }

      m.aiTimer += dt;

      if (m.def.ai === 'chase' || m.def.ai === 'dash') {
        const dashMult = (m.def.ai === 'dash' && Math.sin(m.aiTimer * 4) > 0.6) ? 1.8 : 1;
        m.x += (dx / dist) * m.def.speed * dashMult * dt;
        m.y += (dy / dist) * m.def.speed * dashMult * dt;
      } else if (m.def.ai === 'ranged') {
        if (dist > 260) {
          m.x += (dx / dist) * m.def.speed * dt;
          m.y += (dy / dist) * m.def.speed * dt;
        }
        if (m.aiTimer > 2.4) {
          m.aiTimer = 0;
          this.projectiles.push({
            x: m.x, y: m.y,
            vx: (dx / dist) * 320,
            vy: (dy / dist) * 320,
            dmg: m.dmg * 0.7,
            radius: 7,
            life: 2.5
          });
        }
      } else if (m.def.ai === 'drift') {
        m.x += Math.cos(m.aiTimer * 0.5) * m.def.speed * dt;
        m.y += Math.sin(m.aiTimer * 0.5) * m.def.speed * dt;
      }

      this.activePetals.forEach(p => {
        if (p.dead || m.hp <= 0) return;
        const pDistToMob = Math.hypot(p.x - m.x, p.y - m.y);
        if (pDistToMob < p.stats.radius + m.radius) {
          const mobIncomingDmg = m.dmg * 0.35;
          const netDmg = Math.max(1, p.stats.dmg - m.armor);
          m.hp -= netDmg;

          if (p.hp > mobIncomingDmg) {
            p.hp -= mobIncomingDmg * 0.2;
          } else {
            p.hp -= mobIncomingDmg;
            m.x -= (dx / dist) * 10;
            m.y -= (dy / dist) * 10;
          }

          if (p.hp <= 0) {
            p.dead = true;
            p.reloadTimer = p.stats.reload;
          }
        }
      });

      if (m.hp <= 0) {
        Progression.unlockMob(m.type, m.rarity.id);
        this.onMobKilled(m);
        this.mobs.splice(i, 1);
      }
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;
      if (Math.hypot(pr.x - this.player.x, pr.y - this.player.y) < pr.radius + this.player.radius) {
        if (this.player.invuln <= 0) {
          this.player.hp -= pr.dmg;
          this.player.invuln = 0.3;
        }
        this.projectiles.splice(i, 1);
        continue;
      }
      if (pr.life <= 0) this.projectiles.splice(i, 1);
    }

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      const dist = Math.hypot(d.x - this.player.x, d.y - this.player.y);
      if (dist < 130) {
        d.x += ((this.player.x - d.x) / dist) * 280 * dt;
        d.y += ((this.player.y - d.y) / dist) * 280 * dt;
      }
      if (dist < this.player.radius + 14) {
        Progression.addPetal(d.petalId, d.rarityId, 1);
        UI.toast(`Picked up ${GameConfig.RARITIES[d.rarityId].name} ${PetalDB[d.petalId].name}`);
        this.drops.splice(i, 1);
      }
    }

    if (this.player.hp <= 0) {
      UI.showDeathSummary();
      this.player.hp = this.player.maxHp;
    }

    if (this.mobs.length === 0) {
      this.waveCooldown += dt;
      if (this.waveCooldown > 1.2) {
        this.waveCooldown = 0;
        this.startWave(this.wave + 1);
      }
    }

    UI.updateHUD();
  },

  onMobKilled(m) {
    Progression.addXp(m.def.xp * m.rarity.petalMult);
    if (Math.random() < 0.75) {
      let r = Math.random();
      let chosen = m.drops[0].petal;
      for (const d of m.drops) {
        r -= d.prob;
        if (r <= 0) { chosen = d.petal; break; }
      }
      this.drops.push({
        x: m.x, y: m.y,
        petalId: chosen,
        rarityId: m.rarity.id
      });
    }
  },

  renderPetalShape(ctx, x, y, r, stats) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = stats.color;
    ctx.strokeStyle = stats.rarity.color;
    ctx.lineWidth = 2.5;

    switch (stats.shape) {
      case 'shard':
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.3);
        ctx.lineTo(r * 0.8, r * 0.8);
        ctx.lineTo(0, r * 0.4);
        ctx.lineTo(-r * 0.8, r * 0.8);
        ctx.closePath();
        break;
      case 'flower':
        for (let i = 0; i < 5; i++) {
          const ang = (Math.PI * 2 / 5) * i;
          ctx.beginPath();
          ctx.arc(Math.cos(ang) * (r * 0.4), Math.sin(ang) * (r * 0.4), r * 0.6, 0, Math.PI * 2);
          ctx.fill(); ctx.stroke();
        }
        break;
      case 'polygon':
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const ang = (Math.PI / 3) * i;
          const px = Math.cos(ang) * r, py = Math.sin(ang) * r;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        break;
      case 'wing':
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.2, r * 0.6, Math.PI / 4, 0, Math.PI * 2);
        break;
      case 'leaf':
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.2);
        ctx.quadraticCurveTo(r * 1.2, 0, 0, r * 1.2);
        ctx.quadraticCurveTo(-r * 1.2, 0, 0, 0, -r * 1.2);
        break;
      case 'cluster':
        for (let i = 0; i < 3; i++) {
          const ang = (Math.PI * 2 / 3) * i;
          ctx.beginPath();
          ctx.arc(Math.cos(ang) * (r * 0.5), Math.sin(ang) * (r * 0.5), r * 0.6, 0, Math.PI * 2);
          ctx.fill(); ctx.stroke();
        }
        break;
      default:
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        break;
    }
    if (stats.shape !== 'flower' && stats.shape !== 'cluster') {
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  },

  renderMobShape(ctx, m, isMini = false) {
    const { x, y, radius: r, def, rarity } = m;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = def.color;
    ctx.strokeStyle = rarity.color;
    ctx.lineWidth = isMini ? 1.5 : 3;

    switch (def.shape) {
      case 'ladybug':
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#111';
        ctx.beginPath(); ctx.arc(0, -r * 0.4, r * 0.4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(0, r * 0.2, r * 0.3, 0, Math.PI * 2); ctx.fill();
        break;
      case 'bee':
        ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.beginPath(); ctx.ellipse(-r * 0.2, -r * 0.8, r * 0.4, r * 0.2, -0.3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(r * 0.2, -r * 0.8, r * 0.4, r * 0.2, 0.3, 0, Math.PI * 2); ctx.fill();
        break;
      case 'rock':
        ctx.beginPath();
        for (let i = 0; i < 7; i++) {
          const ang = (Math.PI * 2 / 7) * i;
          const pr = r * (0.8 + Math.sin(i * 3) * 0.2);
          const px = Math.cos(ang) * pr, py = Math.sin(ang) * pr;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
        break;
      case 'hornet':
        ctx.beginPath(); ctx.moveTo(r * 1.3, 0); ctx.lineTo(-r, -r * 0.8); ctx.lineTo(-r * 0.6, 0); ctx.lineTo(-r, r * 0.8); ctx.closePath(); ctx.fill(); ctx.stroke();
        break;
      case 'spider':
        ctx.beginPath(); ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = def.color; ctx.lineWidth = isMini ? 1 : 2.5;
        for (let i = 0; i < 8; i++) {
          const ang = (Math.PI / 4) * i;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(ang) * r * 1.5, Math.sin(ang) * r * 1.5); ctx.stroke();
        }
        break;
      case 'cactus':
        ctx.beginPath(); ctx.roundRect(-r * 0.4, -r, r * 0.8, r * 2, r * 0.4); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.roundRect(-r, -r * 0.3, r * 2, r * 0.6, r * 0.3); ctx.fill(); ctx.stroke();
        break;
      default:
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        break;
    }
    ctx.restore();
  },

  render() {
    const { ctx, canvas } = this;
    if (!ctx || !canvas) return;

    const bgCol = this.biomeColors ? this.biomeColors.bg : '#1e824c';
    const arenaCol = this.biomeColors ? this.biomeColors.arena : '#26a65b';

    ctx.fillStyle = bgCol;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.translate(canvas.width / 2 - this.player.x, canvas.height / 2 - this.player.y);

    ctx.beginPath();
    ctx.arc(0, 0, this.dynamicArenaRadius, 0, Math.PI * 2);
    ctx.fillStyle = arenaCol;
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.stroke();

    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 2;
    const step = 100;
    for (let x = -this.dynamicArenaRadius; x <= this.dynamicArenaRadius; x += step) {
      ctx.beginPath(); ctx.moveTo(x, -this.dynamicArenaRadius); ctx.lineTo(x, this.dynamicArenaRadius); ctx.stroke();
    }
    for (let y = -this.dynamicArenaRadius; y <= this.dynamicArenaRadius; y += step) {
      ctx.beginPath(); ctx.moveTo(-this.dynamicArenaRadius, y); ctx.lineTo(this.dynamicArenaRadius, y); ctx.stroke();
    }

    this.drops.forEach(d => {
      const rar = GameConfig.RARITIES[d.rarityId];
      const stats = PetalHelper.getStats(d.petalId, d.rarityId);
      ctx.fillStyle = rar.color;
      ctx.fillRect(d.x - 12, d.y - 12, 24, 24);
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 2;
      ctx.strokeRect(d.x - 12, d.y - 12, 24, 24);

      this.renderPetalShape(ctx, d.x, d.y, 8, stats);
    });

    this.mobs.forEach(m => {
      this.renderMobShape(ctx, m);

      const maxHp = m.maxHp || 30;
      const hp = m.hp !== undefined ? m.hp : maxHp;
      const healthRatio = Math.max(0, Math.min(1, hp / maxHp));

      const bw = m.radius * 1.8;
      const barY = m.y + m.radius + 6;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(m.x - bw / 2, barY, bw, 5);
      ctx.fillStyle = '#2ed573';
      ctx.fillRect(m.x - bw / 2, barY, bw * healthRatio, 5);

      ctx.font = 'bold 10px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = m.rarity.color;
      ctx.shadowColor = '#000';
      ctx.shadowBlur = 3;
      ctx.fillText(`${m.rarity.name} ${m.def.name}`, m.x, barY + 16);
      ctx.shadowBlur = 0;
    });

    this.projectiles.forEach(pr => {
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
      ctx.fillStyle = '#2f3542';
      ctx.fill();
    });

    this.activePetals.forEach(p => {
      if (p.dead) return;
      this.renderPetalShape(ctx, p.x, p.y, p.stats.radius, p.stats);
    });

    ctx.beginPath();
    ctx.arc(this.player.x, this.player.y, this.player.radius, 0, Math.PI * 2);
    ctx.fillStyle = this.player.invuln > 0 ? '#ff7675' : '#ffeaa7';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#d63031';
    ctx.stroke();

    ctx.fillStyle = '#2d3436';
    ctx.beginPath();
    ctx.arc(this.player.x - 7, this.player.y - 4, 3, 0, Math.PI * 2);
    ctx.arc(this.player.x + 7, this.player.y - 4, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
};

window.addEventListener('load', () => Game.init());
