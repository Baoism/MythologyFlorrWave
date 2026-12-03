window.Progression = {
  level: 1,
  xp: 0,
  xpNext: 60,
  talentPoints: 0,

  talents: {
    health: {
      name: 'Health',
      desc: 'Increases base Flower Health (+25% Common up to +1,060% Eternal)',
      tier: 0,
      maxTier: 9,
      costs: [1, 2, 4, 7, 11, 16, 22, 27, 32],
      bonuses: [0.25, 0.65, 1.25, 2.10, 3.30, 4.80, 6.60, 8.50, 10.60]
    },
    petalHealth: {
      name: 'Petal Health',
      desc: 'Scales petal durability from 115% Common up to 404.56% Eternal',
      tier: 0,
      maxTier: 9,
      costs: [1, 2, 3, 5, 8, 12, 16, 20, 23],
      mults: [1.15, 1.32, 1.52, 1.75, 2.01, 2.31, 2.66, 3.06, 4.0456]
    },
    reload: {
      name: 'Reload',
      desc: 'Decreases petal reload times up to 81.19% and removes swap delay',
      tier: 0,
      maxTier: 9,
      costs: [2, 6, 10, 12, 16, 20, 24, 28, 32],
      reductions: [0.10, 0.19, 0.271, 0.3439, 0.4751, 0.5801, 0.6641, 0.7313, 0.8119],
      swapFloors: [2.0, 1.5, 1.0, 0.5, 0.0, 0.0, 0.0, 0.0, 0.0]
    },
    loadout: {
      name: 'Loadout',
      desc: 'Unlocks +1 equipped petal slot per tier (up to 10 slots)',
      tier: 0,
      maxTier: 5,
      costs: [1, 3, 6, 10, 15]
    },
    duplicator: {
      name: 'Duplicator',
      desc: 'Adds extra orbiting petal copies to single-petal slots',
      tier: 0,
      maxTier: 3,
      costs: [5, 15, 30]
    },
    rotationSpeed: {
      name: 'Rotation Speed',
      desc: '+15% petal spin speed per tier',
      tier: 0,
      maxTier: 6,
      costs: [1, 2, 4, 6, 9, 12]
    }
  },

  inventory: {
    'basic_0': 5,
    'rose_0': 2,
    'stinger_0': 2
  },

  loadouts: {
    1: [
      { petalId: 'basic', rarityId: 0 },
      { petalId: 'basic', rarityId: 0 },
      { petalId: 'rose',  rarityId: 0 },
      { petalId: 'stinger', rarityId: 0 },
      null
    ],
    2: [
      null, null, null, null, null
    ]
  },

  get equipped() {
    return this.loadouts[1];
  },

  runCollected: {},
  unlockedMobs: JSON.parse(localStorage.getItem('florr_unlocked_mobs') || '{}'),

  getSlotCount() {
    return Math.min(GameConfig.MAX_SLOTS, GameConfig.BASE_SLOTS + this.talents.loadout.tier);
  },

  getHealthBonus() {
    const t = this.talents.health;
    return t.tier > 0 ? t.bonuses[t.tier - 1] : 0;
  },

  getPetalHpMultiplier() {
    const t = this.talents.petalHealth;
    return t.tier > 0 ? t.mults[t.tier - 1] : 1.0;
  },

  getReloadMultiplier() {
    const t = this.talents.reload;
    if (t.tier === 0) return 1.0;
    return 1.0 - t.reductions[t.tier - 1];
  },

  getMinSwapCooldown() {
    const t = this.talents.reload;
    if (t.tier === 0) return 2.5;
    return t.swapFloors[t.tier - 1];
  },

  // Calculate starting wave based on highest rarity petal in inventory
  getStartingWave() {
    let maxRarityId = 0;
    Object.keys(this.inventory).forEach(key => {
      const parts = key.split('_');
      const rarId = Number(parts[parts.length - 1]);
      if (rarId > maxRarityId) maxRarityId = rarId;
    });

    // Rarity first appears around wave (rarityId * 5), and player starts 3 waves before
    const firstAppearanceWave = maxRarityId * 5;
    return Math.max(1, firstAppearanceWave - 3);
  },

  swapLoadouts() {
    const minSwap = this.getMinSwapCooldown();
    const now = performance.now();
    for (let i = 0; i < this.getSlotCount(); i++) {
      const p1 = this.loadouts[1][i];
      if (p1 && p1.swappedAt && (now - p1.swappedAt) / 1000 < minSwap) {
        UI.toast(`Swap cooldown active! Wait ${minSwap}s.`);
        return;
      }
    }

    const temp = this.loadouts[1];
    this.loadouts[1] = this.loadouts[2];
    this.loadouts[2] = temp;

    this.loadouts[1].forEach(item => {
      if (item) item.swappedAt = now;
    });

    if (window.Game) Game.rebuildActivePetals(true);
    UI.renderLoadout();
    UI.toast('Swapped Loadouts! Reloading petals...');
  },

  equipToSlot(loadoutId, slotIndex, petalId, rarityId) {
    const key = `${petalId}_${rarityId}`;
    if (!this.inventory[key] || this.inventory[key] <= 0) return;

    const targetLoadout = this.loadouts[loadoutId];
    while (targetLoadout.length < this.getSlotCount()) {
      targetLoadout.push(null);
    }

    const existing = targetLoadout[slotIndex];
    if (existing) {
      const minSwap = this.getMinSwapCooldown();
      if (loadoutId === 1 && existing.swappedAt && (performance.now() - existing.swappedAt) / 1000 < minSwap) {
        UI.toast(`Slot on swap cooldown (${minSwap}s)!`);
        return;
      }
      this.addPetal(existing.petalId, existing.rarityId, 1);
    }

    this.inventory[key]--;
    if (this.inventory[key] <= 0) delete this.inventory[key];

    targetLoadout[slotIndex] = { petalId, rarityId, swappedAt: performance.now() };

    if (loadoutId === 1 && window.Game) {
      Game.rebuildActivePetals(false, slotIndex);
    }
    UI.renderLoadout();
    UI.renderInventory();
  },

  moveSlot(fromLoadoutId, fromIdx, toLoadoutId, toIdx) {
    if (fromLoadoutId === toLoadoutId && fromIdx === toIdx) return;

    const lFrom = this.loadouts[fromLoadoutId];
    const lTo = this.loadouts[toLoadoutId];
    const itemFrom = lFrom[fromIdx];
    const itemTo = lTo[toIdx];
    if (!itemFrom) return;

    const minSwap = this.getMinSwapCooldown();
    const now = performance.now();

    if ((fromLoadoutId === 1 && itemFrom.swappedAt && (now - itemFrom.swappedAt) / 1000 < minSwap) ||
        (toLoadoutId === 1 && itemTo && itemTo.swappedAt && (now - itemTo.swappedAt) / 1000 < minSwap)) {
      UI.toast(`Swap cooldown active! Wait ${minSwap}s.`);
      return;
    }

    lTo[toIdx] = itemFrom;
    lFrom[fromIdx] = itemTo || null;

    if (toLoadoutId === 1 && lTo[toIdx]) lTo[toIdx].swappedAt = now;
    if (fromLoadoutId === 1 && lFrom[fromIdx]) lFrom[fromIdx].swappedAt = now;

    if ((fromLoadoutId === 1 || toLoadoutId === 1) && window.Game) {
      Game.rebuildActivePetals(false, toLoadoutId === 1 ? toIdx : fromIdx);
    }
    UI.renderLoadout();
  },

  resetRunCollection() {
    this.runCollected = {};
  },

  unlockMob(type, rarityId) {
    const key = `${type}_${rarityId}`;
    if (!this.unlockedMobs[key]) {
      this.unlockedMobs[key] = true;
      localStorage.setItem('florr_unlocked_mobs', JSON.stringify(this.unlockedMobs));
    }
  },

  addXp(amount) {
    this.xp += amount;
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext;
      this.level++;
      const tpGain = this.level % 5 === 0 ? 2 : 1;
      this.talentPoints += tpGain;
      this.xpNext = Math.round(this.xpNext * 1.48);
      if (window.Game) Game.recalcPlayerStats();
      UI.toast(`Level Up! Lvl ${this.level} (+${tpGain} TP)`);
    }
    UI.updateHUD();
  },

  addPetal(petalId, rarityId, count = 1) {
    const key = `${petalId}_${rarityId}`;
    this.inventory[key] = (this.inventory[key] || 0) + count;
    this.runCollected[key] = (this.runCollected[key] || 0) + count;
  },

  equip(petalId, rarityId) {
    const key = `${petalId}_${rarityId}`;
    if (!this.inventory[key] || this.inventory[key] <= 0) return;

    while (this.loadouts[1].length < this.getSlotCount()) {
      this.loadouts[1].push(null);
    }

    const emptyIdx = this.loadouts[1].findIndex(s => s === null);
    if (emptyIdx === -1) {
      UI.toast('Active loadout full! Drag onto a slot to replace.');
      return;
    }

    this.equipToSlot(1, emptyIdx, petalId, rarityId);
  },

  unequip(slotIndex, loadoutId = 1) {
    const targetLoadout = this.loadouts[loadoutId];
    const item = targetLoadout[slotIndex];
    if (!item) return;

    const minSwap = this.getMinSwapCooldown();
    if (loadoutId === 1 && item.swappedAt && (performance.now() - item.swappedAt) / 1000 < minSwap) {
      UI.toast(`Swap cooldown active! Wait ${minSwap}s.`);
      return;
    }

    this.addPetal(item.petalId, item.rarityId, 1);
    targetLoadout[slotIndex] = null;

    if (loadoutId === 1 && window.Game) Game.rebuildActivePetals();
    UI.renderLoadout();
    UI.renderInventory();
  },

  craft(petalId, rarityId, silent = false) {
    const key = `${petalId}_${rarityId}`;
    const count = this.inventory[key] || 0;
    const rar = GameConfig.RARITIES[rarityId];
    const maxTier = GameConfig.RARITIES.length - 1;
    if (count < 5 || !rar || rarityId >= maxTier) return false;

    this.inventory[key] -= 5;
    if (this.inventory[key] <= 0) delete this.inventory[key];

    if (Math.random() < rar.craftChance) {
      this.addPetal(petalId, rarityId + 1, 1);
      if (!silent) UI.toast(`Crafted ${GameConfig.RARITIES[rarityId + 1].name} ${PetalDB[petalId].name}!`);
      return true;
    } else {
      const refunded = Math.floor(Math.random() * 4) + 1;
      this.addPetal(petalId, rarityId, refunded);
      if (!silent) UI.toast(`Craft failed! ${5 - refunded} petals destroyed.`);
      return false;
    }
  },

  craftAll() {
    let successes = 0;
    let attempts = 0;
    const maxTier = GameConfig.RARITIES.length - 1;
    for (let r = 0; r < maxTier; r++) {
      Object.keys(PetalDB).forEach(pId => {
        const key = `${pId}_${r}`;
        while ((this.inventory[key] || 0) >= 5) {
          attempts++;
          if (this.craft(pId, r, true)) successes++;
        }
      });
    }
    UI.toast(attempts > 0 ? `Craft All: ${successes}/${attempts} succeeded!` : 'Need 5 identical petals to craft.');
  },

  upgradeTalent(key) {
    const t = this.talents[key];
    if (!t || t.tier >= t.maxTier) return;
    const cost = t.costs[t.tier];
    if (this.talentPoints < cost) return;

    this.talentPoints -= cost;
    t.tier++;

    if (key === 'loadout') {
      [1, 2].forEach(id => {
        while (this.loadouts[id].length < this.getSlotCount()) this.loadouts[id].push(null);
      });
      UI.renderLoadout();
    }
    if (window.Game) {
      Game.recalcPlayerStats();
      Game.rebuildActivePetals();
    }

    UI.renderTalents();
    UI.updateHUD();
  }
};
