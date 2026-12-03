window.UI = {
  toastTimer: null,
  dragData: null,

  toast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.style.opacity = '1';
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.style.opacity = '0', 2200);
  },

  openModal(id) {
    this.closeModals();
    const modal = document.getElementById(id);
    if (modal) modal.classList.add('open');
    if (id === 'inv-modal' || id === 'craft-modal') this.renderInventory();
    if (id === 'talent-modal') this.renderTalents();
    if (id === 'gallery-modal') this.renderGallery();
    if (id === 'debug-modal') {
      const dbg = document.getElementById('debug-output');
      if (dbg && window.DebugLog) dbg.value = DebugLog.generateReport();
    }
  },

  closeModals() {
    document.querySelectorAll('.modal').forEach(m => {
      if (m.id !== 'death-modal') m.classList.remove('open');
    });
    this.hideTooltip();
  },

  isAnyModalOpen() {
    return document.querySelectorAll('.modal.open').length > 0;
  },

  showTooltip(e, type, data1, data2) {
    const tip = document.getElementById('tooltip');
    if (!tip) return;
    tip.style.display = 'block';
    
    let left = e.clientX + 14;
    let top = e.clientY + 14;
    const tipWidth = 235;
    const tipHeight = 190;

    if (left + tipWidth > window.innerWidth) left = e.clientX - tipWidth - 14;
    if (top + tipHeight > window.innerHeight) top = e.clientY - tipHeight - 14;

    tip.style.left = left + 'px';
    tip.style.top = top + 'px';

    if (type === 'petal') {
      const stats = PetalHelper.getStats(data1, data2);
      tip.innerHTML = `
        <div style="font-weight:700; color:${stats.rarity.color}; margin-bottom:3px;">${stats.rarity.name} ${stats.name}</div>
        <div style="font-size:11px; color:#ddd; margin-bottom:6px;">${stats.desc}</div>
        <div style="font-size:11px; display:flex; flex-direction:column; gap:2px;">
          <span>Damage: <strong>${GameConfig.formatNum(stats.dmg)}</strong></span>
          <span>Health: <strong>${GameConfig.formatNum(stats.maxHp)}</strong></span>
          <span>Reload: <strong>${stats.reload}s</strong></span>
        </div>
      `;
    } else if (type === 'mob') {
      const mobDef = MobDB[data1];
      const rar = GameConfig.RARITIES[data2];
      const mStats = MobHelper.getStats(data1, data2);
      
      const dropsHtml = mStats.normalizedDrops.map(d =>
        `<span style="color:${rar.color}">${d.chanceText} ${PetalDB[d.petal].name}</span>`
      ).join('<br/>');

      tip.innerHTML = `
        <div style="font-weight:700; color:${rar.color}; margin-bottom:3px;">${rar.name} ${mobDef.name}</div>
        <div style="font-size:11px; display:flex; flex-direction:column; gap:2px; margin-bottom:6px;">
          <span>Size Radius: <strong>${Math.round(mStats.radius)}px</strong></span>
          <span>Health: <strong>${GameConfig.formatNum(mStats.hp)}</strong></span>
          <span>Damage: <strong>${GameConfig.formatNum(mStats.dmg)}</strong></span>
          <span>Armor: <strong>${GameConfig.formatNum(mStats.armor)}</strong></span>
        </div>
        <div style="font-size:11px; border-top:1px solid #444; padding-top:4px;">
          <strong style="color:#f1c40f">Drop Rates:</strong><br/>
          ${dropsHtml}
        </div>
      `;
    }
  },

  hideTooltip() {
    const tip = document.getElementById('tooltip');
    if (tip) tip.style.display = 'none';
  },

  updateHUD() {
    if (!window.Game) return;
    const waveEl = document.getElementById('wave-label');
    const mobsEl = document.getElementById('mobs-label');
    const lvlEl = document.getElementById('lvl-label');
    const xpFill = document.getElementById('xp-bar-fill');
    const hpEl = document.getElementById('hp-label');

    if (waveEl) waveEl.textContent = `Wave ${Game.wave}`;
    if (mobsEl) mobsEl.innerHTML = `<span class="mob-counter-sprite"></span> Mobs: ${Game.mobs.length}`;
    if (lvlEl) lvlEl.textContent = `Lvl ${Progression.level}`;
    if (xpFill) xpFill.style.width = `${Math.min(100, (Progression.xp / Progression.xpNext) * 100)}%`;
    if (hpEl) hpEl.textContent = `HP: ${GameConfig.formatNum(Game.player.hp)}/${GameConfig.formatNum(Game.player.maxHp)}`;

    const badge = document.getElementById('tp-badge');
    if (badge) {
      badge.style.display = Progression.talentPoints > 0 ? 'inline-block' : 'none';
      badge.textContent = Progression.talentPoints;
    }
  },

  renderLoadout() {
    ['loadout-bar-1', 'loadout-bar-2'].forEach((barId, idx) => {
      const lId = idx + 1;
      const bar = document.getElementById(barId);
      if (!bar) return;
      bar.innerHTML = '';

      const count = Progression.getSlotCount();
      const loadoutItems = Progression.loadouts[lId];

      for (let i = 0; i < count; i++) {
        const item = loadoutItems[i];
        const div = document.createElement('div');
        div.className = 'slot';

        div.ondragover = (e) => {
          e.preventDefault();
          div.classList.add('drag-over');
        };
        div.ondragleave = () => {
          div.classList.remove('drag-over');
        };
        div.ondrop = (e) => {
          e.preventDefault();
          div.classList.remove('drag-over');
          if (!this.dragData) return;

          if (this.dragData.source === 'inv') {
            Progression.equipToSlot(lId, i, this.dragData.petalId, this.dragData.rarityId);
          } else if (this.dragData.source === 'slot') {
            Progression.moveSlot(this.dragData.loadoutId, this.dragData.slotIdx, lId, i);
          }
          this.dragData = null;
        };

        div.onclick = (e) => {
          e.stopPropagation();
          Progression.unequip(i, lId);
        };

        if (item) {
          const stats = PetalHelper.getStats(item.petalId, item.rarityId);
          div.style.borderColor = stats.rarity.color;
          div.draggable = true;
          div.ondragstart = () => {
            this.dragData = { source: 'slot', loadoutId: lId, slotIdx: i };
            this.hideTooltip();
          };
          div.ondragend = () => {
            this.dragData = null;
          };
          div.onmouseenter = (e) => this.showTooltip(e, 'petal', item.petalId, item.rarityId);
          div.onmouseleave = () => this.hideTooltip();

          const keyLabel = lId === 1 ? `<span class="slot-key">${(i + 1) % 10}</span>` : '';
          div.innerHTML = `${keyLabel}<div class="slot-dot" style="background:${stats.color}"></div><span>${stats.name}</span>`;
        } else {
          const keyLabel = lId === 1 ? `<span class="slot-key">${(i + 1) % 10}</span>` : '';
          div.innerHTML = `${keyLabel}<span style="color:#666">Empty</span>`;
        }
        bar.appendChild(div);
      }
    });
  },

  renderInventory() {
    const invGrid = document.getElementById('inv-grid');
    const craftGrid = document.getElementById('craft-grid');
    const keys = Object.keys(Progression.inventory).sort((a, b) => {
      const [pA, rA] = a.split('_');
      const [pB, rB] = b.split('_');
      return Number(rB) - Number(rA) || pA.localeCompare(pB);
    });

    if (invGrid) {
      invGrid.innerHTML = '';
      if (keys.length === 0) {
        invGrid.innerHTML = '<p style="color:#ddd; grid-column:1/-1;">No petals in inventory.</p>';
      } else {
        keys.forEach(key => {
          const count = Progression.inventory[key];
          const [petalId, rarityStr] = key.split('_');
          const rarityId = Number(rarityStr);
          const stats = PetalHelper.getStats(petalId, rarityId);

          const card = document.createElement('div');
          card.className = 'inv-card';
          card.style.borderColor = stats.rarity.color;
          card.draggable = true;

          card.ondragstart = () => {
            this.dragData = { source: 'inv', petalId, rarityId };
            this.hideTooltip();
          };
          card.ondragend = () => {
            this.dragData = null;
          };

          card.onclick = (e) => {
            if (e.shiftKey) {
              Progression.equip(petalId, rarityId);
            } else {
              UI.toast('Drag onto a loadout slot, or Shift+Click to quick-equip.');
            }
          };

          card.onmouseenter = (e) => this.showTooltip(e, 'petal', petalId, rarityId);
          card.onmouseleave = () => this.hideTooltip();

          card.innerHTML = `
            <div class="slot-dot" style="background:${stats.color}"></div>
            <strong style="color:${stats.rarity.color}; font-size:11px;">${stats.name} x${count}</strong>
            <span style="font-size:9px; color:#ddd">${stats.rarity.name}</span>
          `;
          invGrid.appendChild(card);
        });
      }
    }

    if (craftGrid) {
      craftGrid.innerHTML = '';
      const maxTier = GameConfig.RARITIES.length - 1;
      if (keys.length === 0) {
        craftGrid.innerHTML = '<p style="color:#ddd; grid-column:1/-1;">No petals available to craft.</p>';
      } else {
        keys.forEach(key => {
          const count = Progression.inventory[key];
          const [petalId, rarityStr] = key.split('_');
          const rarityId = Number(rarityStr);
          const stats = PetalHelper.getStats(petalId, rarityId);

          const card = document.createElement('div');
          card.className = 'inv-card';
          card.style.borderColor = stats.rarity.color;
          card.onmouseenter = (e) => this.showTooltip(e, 'petal', petalId, rarityId);
          card.onmouseleave = () => this.hideTooltip();

          card.innerHTML = `
            <div class="slot-dot" style="background:${stats.color}"></div>
            <strong style="color:${stats.rarity.color}; font-size:11px;">${stats.name} x${count}</strong>
            <span style="font-size:9px; color:#ddd">${stats.rarity.name}</span>
            <button class="btn-craft" ${count < 5 || rarityId >= maxTier ? 'disabled' : ''} onclick="Progression.craft('${petalId}', ${rarityId}); UI.renderInventory();">
              ${rarityId >= maxTier ? 'Max' : `${(stats.rarity.craftChance * 100).toFixed(0)}%`}
            </button>
          `;
          craftGrid.appendChild(card);
        });
      }
    }
  },

  renderTalents() {
    const tpCount = document.getElementById('tp-count');
    if (tpCount) tpCount.textContent = Progression.talentPoints;
    const list = document.getElementById('talent-list');
    if (!list) return;
    list.innerHTML = '';
    
    Object.entries(Progression.talents).forEach(([key, t]) => {
      const isMax = t.tier >= t.maxTier;
      const nextCost = isMax ? 0 : t.costs[t.tier];
      const curRar = t.tier > 0 ? GameConfig.RARITIES[t.tier - 1] : null;
      let statPreview = `Tier: ${curRar ? curRar.name : 'Unranked'} (${t.tier}/${t.maxTier})`;

      const row = document.createElement('div');
      row.className = 'talent-row';
      row.innerHTML = `
        <div>
          <strong style="font-size:13px;">${t.name}</strong> <span style="font-size:11px; color:${curRar ? curRar.color : '#555'}">[${curRar ? curRar.name : 'Locked'}]</span>
          <div style="font-size:11px; color:#333">${t.desc}</div>
          <div style="font-size:10px; font-weight:700; color:#0c2461; margin-top:2px;">${statPreview}</div>
        </div>
        <button class="talent-btn" ${Progression.talentPoints < nextCost || isMax ? 'disabled' : ''} onclick="Progression.upgradeTalent('${key}')">
          ${isMax ? 'MAX' : `${nextCost} TP`}
        </button>
      `;
      list.appendChild(row);
    });
  },

  renderGallery() {
    const grid = document.getElementById('gallery-grid');
    if (!grid) return;
    grid.innerHTML = '';
    
    Object.keys(MobDB).forEach(mKey => {
      const mobDef = MobDB[mKey];
      GameConfig.RARITIES.forEach(rar => {
        const key = `${mKey}_${rar.id}`;
        const unlocked = Progression.unlockedMobs[key];

        const card = document.createElement('div');
        card.className = `gallery-card ${unlocked ? '' : 'locked'}`;
        card.style.borderColor = rar.color;

        if (unlocked) {
          card.onmouseenter = (e) => this.showTooltip(e, 'mob', mKey, rar.id);
          card.onmouseleave = () => this.hideTooltip();
        }

        const canvas = document.createElement('canvas');
        canvas.width = 24;
        canvas.height = 24;
        const ctx = canvas.getContext('2d');
        if (unlocked) {
          Game.renderMobShape(ctx, { x: 12, y: 12, radius: 9, def: mobDef, rarity: rar }, true);
        } else {
          ctx.fillStyle = '#444';
          ctx.beginPath(); ctx.arc(12, 12, 8, 0, Math.PI * 2); ctx.fill();
        }

        card.appendChild(canvas);

        const label = document.createElement('span');
        label.style.fontSize = '7px';
        label.style.fontWeight = '700';
        label.style.color = unlocked ? '#111' : '#666';
        label.style.overflow = 'hidden';
        label.style.textOverflow = 'ellipsis';
        label.style.whiteSpace = 'nowrap';
        label.style.width = '100%';
        label.textContent = mobDef.name;
        card.appendChild(label);

        grid.appendChild(card);
      });
    });
  },

  showDeathSummary() {
    const grid = document.getElementById('collected-run-grid');
    if (grid) {
      grid.innerHTML = '';
      const keys = Object.keys(Progression.runCollected);

      if (keys.length === 0) {
        grid.innerHTML = '<p style="color:#888; grid-column:1/-1; text-align:center;">No petals collected this run.</p>';
      } else {
        keys.forEach(key => {
          const count = Progression.runCollected[key];
          const [petalId, rarityStr] = key.split('_');
          const stats = PetalHelper.getStats(petalId, Number(rarityStr));
          const card = document.createElement('div');
          card.className = 'inv-card';
          card.style.borderColor = stats.rarity.color;
          card.innerHTML = `
            <div class="slot-dot" style="background:${stats.color}"></div>
            <strong style="color:${stats.rarity.color}; font-size:11px;">${stats.name}</strong>
            <span style="font-size:10px; color:#fff;">x${count}</span>
            <span style="font-size:9px; color:#bbb">${stats.rarity.name}</span>
          `;
          grid.appendChild(card);
        });
      }
    }
    const deathModal = document.getElementById('death-modal');
    if (deathModal) deathModal.classList.add('open');
  }
};
