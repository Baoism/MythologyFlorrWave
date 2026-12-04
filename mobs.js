window.MobDB = {
  ladybug: { name: 'Ladybug', baseHp: 30, baseDmg: 8, baseArmor: 0, speed: 95, xp: 12, shape: 'ladybug', ai: 'chase', color: '#e74c3c', drops: [{ petal: 'basic', prob: 0.8 }, { petal: 'leaf', prob: 0.2 }] },
  bee: { name: 'Bee', baseHp: 20, baseDmg: 12, baseArmor: 0, speed: 130, xp: 15, shape: 'bee', ai: 'dash', color: '#f1c40f', drops: [{ petal: 'stinger', prob: 0.7 }, { petal: 'honey', prob: 0.3 }] },
  baby_ant: { name: 'Baby Ant', baseHp: 15, baseDmg: 6, baseArmor: 0, speed: 110, xp: 8, shape: 'ellipse', ai: 'chase', color: '#b2bec3', drops: [{ petal: 'ant_egg', prob: 0.1 }] },
  hornet: { name: 'Hornet', baseHp: 75, baseDmg: 22, baseArmor: 2, speed: 115, xp: 45, shape: 'hornet', ai: 'chase', color: '#e67e22', drops: [{ petal: 'stinger', prob: 0.85 }, { petal: 'faster', prob: 0.15 }] },
  rock: { name: 'Rock', baseHp: 200, baseDmg: 15, baseArmor: 10, speed: 45, xp: 60, shape: 'rock', ai: 'drift', color: '#7f8c8d', drops: [{ petal: 'rock', prob: 0.9 }, { petal: 'heavy', prob: 0.1 }] },
  spider: { name: 'Spider', baseHp: 120, baseDmg: 18, baseArmor: 3, speed: 90, xp: 70, shape: 'spider', ai: 'ranged', color: '#2c3e50', drops: [{ petal: 'web', prob: 0.8 }, { petal: 'fang', prob: 0.2 }] },
  cactus: { name: 'Cactus', baseHp: 350, baseDmg: 25, baseArmor: 15, speed: 30, xp: 110, shape: 'cactus', ai: 'drift', color: '#27ae60', drops: [{ petal: 'cactus', prob: 0.85 }, { petal: 'needle', prob: 0.15 }] }
};

window.MobHelper = {
  getStats(type, rarityId) {
    const def = MobDB[type] || MobDB.ladybug;
    const rar = GameConfig.RARITIES[rarityId] || GameConfig.RARITIES[0];

    let baseRadius = 16;
    if (def.shape === 'rock' || def.shape === 'cactus') baseRadius = 24;
    
    let sizeMultiplier = 1.0;
    for (let i = 0; i < rarityId; i++) {
      if (i === 4) {
        sizeMultiplier *= 4.0;
      } else if (i > 4) {
        sizeMultiplier *= 1.5;
      } else {
        sizeMultiplier *= 1.2;
      }
    }

    if (def.isSummon || type.includes('egg')) {
      sizeMultiplier = Math.min(sizeMultiplier, 1.3);
    }

    const radius = baseRadius * sizeMultiplier;
    const hpVal = Math.round(def.baseHp * rar.mobHpMult * sizeMultiplier);
    const dmgVal = Math.round(def.baseDmg * rar.mobDmgMult);

    return {
      ...def,
      rarity: rar,
      radius: radius,
      hp: hpVal,
      maxHp: hpVal,
      dmg: dmgVal,
      armor: Math.round(def.baseArmor + rarityId * 1.5),
      normalizedDrops: def.drops.map(d => ({
        petal: d.petal,
        chanceText: `${Math.round(d.prob * 100)}%`
      }))
    };
  }
};

window.WaveManager = {
  spawnWave(waveNum) {
    const mobs = [];
    const types = Object.keys(MobDB);
    const count = Math.min(18, 3 + Math.floor(waveNum * 1.3));
    let maxRarityForWave = Math.min(GameConfig.RARITIES.length - 1, Math.floor(waveNum / 5));

    for (let i = 0; i < count; i++) {
      const type = types[Math.floor(Math.random() * types.length)];
      let rarRoll = Math.random();
      let rarityId = 0;
      if (rarRoll < 0.04 && waveNum >= 10) rarityId = Math.min(GameConfig.RARITIES.length - 1, Math.floor(Math.random() * 3) + 5);
      else if (rarRoll < 0.15 && waveNum >= 5) rarityId = Math.min(4, Math.floor(Math.random() * 3) + 2);
      else if (rarRoll < 0.40) rarityId = 1;

      const stats = MobHelper.getStats(type, rarityId);
      const angle = Math.random() * Math.PI * 2;
      const dist = 300 + Math.random() * 450;

      mobs.push({
        type,
        def: MobDB[type],
        rarity: stats.rarity,
        rarityId,
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist,
        radius: stats.radius,
        hp: stats.hp,
        maxHp: stats.maxHp,
        dmg: stats.dmg,
        armor: stats.armor,
        speed: stats.speed,
        drops: MobDB[type].drops,
        aiTimer: 0
      });
    }

    if (window.Game) {
      Game.updateArenaRadiusForMobScale(maxRarityForWave);
    }

    return mobs;
  }
};
