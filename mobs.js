window.MobDB = {
  // --- Standard Mobs ---
  ladybug: {
    id: 'ladybug', name: 'Ladybug', baseHp: 45, baseDmg: 10, armorFactor: 0.8, speed: 95, radius: 22, xp: 15,
    color: '#ff4757', shape: 'ladybug', ai: 'chase',
    drops: [{ petal: 'rose', baseWeight: 35 }, { petal: 'clover', baseWeight: 20 }]
  },
  bee: {
    id: 'bee', name: 'Bee', baseHp: 38, baseDmg: 18, armorFactor: 0.5, speed: 175, radius: 18, xp: 22,
    color: '#ffa502', shape: 'bee', ai: 'dash',
    drops: [{ petal: 'stinger', baseWeight: 30 }, { petal: 'faster', baseWeight: 25 }]
  },
  boulder: {
    id: 'boulder', name: 'Boulder', baseHp: 210, baseDmg: 22, armorFactor: 2.2, speed: 18, radius: 36, xp: 40,
    color: '#57606f', shape: 'rock', ai: 'drift',
    drops: [{ petal: 'rock', baseWeight: 35 }, { petal: 'soil', baseWeight: 25 }]
  },

  // --- Mini-Boss Tier (1% Spawn Chance, 10x Multiplier) ---
  elite_golem: {
    id: 'elite_golem', name: 'Ancient Stone Golem (Mini-Boss)', baseHp: 2100, baseDmg: 220, armorFactor: 5.0, speed: 25, radius: 48, xp: 450,
    color: '#2f3542', shape: 'rock', ai: 'drift', isMiniBoss: true,
    drops: [{ petal: 'rock', baseWeight: 80 }, { petal: 'stone_of_cronus', baseWeight: 20 }]
  },
  elite_seraph: {
    id: 'elite_seraph', name: 'Corrupted Seraph (Mini-Boss)', baseHp: 1500, baseDmg: 300, armorFactor: 2.5, speed: 140, radius: 32, xp: 500,
    color: '#70a1ff', shape: 'bee', ai: 'dash', isMiniBoss: true,
    drops: [{ petal: 'spark_of_prometheus', baseWeight: 70 }, { petal: 'rose_of_sharon', baseWeight: 30 }]
  },

  // --- Apex Boss Tier (0.1% Spawn Chance / Combined Entity) ---
  destroyer: {
    id: 'destroyer', name: 'The Destroyer (World Boss)', baseHp: 12500, baseDmg: 650, armorFactor: 8.0, speed: 60, radius: 65, xp: 2500,
    color: '#ff3838', shape: 'spider', ai: 'chase', isBoss: true,
    drops: [{ petal: 'mjolnir', baseWeight: 50 }, { petal: 'shield_plank', baseWeight: 50 }]
  }
};

window.MobHelper = {
  getStats(mobId, rarityId) {
    const def = MobDB[mobId] || MobDB.ladybug;
    const rar = GameConfig.RARITIES[rarityId] || GameConfig.RARITIES[0];
    
    // Apply 10x mini-boss/boss multiplier if flagged
    const tierMultiplier = def.isBoss ? 15 : (def.isMiniBoss ? 10 : 1);

    const hp = Math.round(def.baseHp * rar.mobMult * tierMultiplier);
    const dmg = Math.round(def.baseDmg * rar.mobMult * tierMultiplier);
    const armor = Math.round(rar.armorBase * def.armorFactor * (def.isBoss || def.isMiniBoss ? 2 : 1));

    const normalizedDrops = def.drops.map(d => ({
      petal: d.petal,
      prob: 1.0,
      chanceText: '100%'
    }));

    return { hp, dmg, armor, normalizedDrops };
  }
};

window.WaveManager = {
  spawnWave(waveNum) {
    const mobs = [];
    const count = 6 + Math.floor(waveNum * 2.2);
    
    for (let i = 0; i < count; i++) {
      let typeKey = 'ladybug';
      const roll = Math.random();

      // Check spawn rates for rare tiers
      if (roll < 0.001) {
        typeKey = 'destroyer'; // 1/1000 chance
      } else if (roll < 0.01) {
        typeKey = Math.random() < 0.5 ? 'elite_golem' : 'elite_seraph'; // 1/100 chance
      } else {
        const standardPool = ['ladybug', 'bee', 'boulder'];
        typeKey = standardPool[Math.floor(Math.random() * standardPool.length)];
      }

      const def = MobDB[typeKey];
      const rarityId = def.isBoss ? 8 : (def.isMiniBoss ? 5 : 0);
      const rar = GameConfig.RARITIES[rarityId];
      const stats = MobHelper.getStats(typeKey, rarityId);

      const angle = (Math.PI * 2 * i) / count;
      const dist = GameConfig.ARENA_RADIUS * 0.7;

      mobs.push({
        id: Math.random().toString(36).slice(2),
        type: typeKey,
        def,
        rarity: rar,
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist,
        hp: stats.hp,
        maxHp: stats.hp,
        dmg: stats.dmg,
        armor: stats.armor,
        drops: stats.normalizedDrops,
        speed: def.speed,
        radius: def.radius,
        aiTimer: 0
      });
    }

    DebugLog.log('WAVE', `Spawned Wave ${waveNum} with special encounters checked.`);
    return mobs;
  }
};
