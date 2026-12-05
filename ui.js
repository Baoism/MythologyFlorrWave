window.UI = {
  toastTimeout: null,

  init() {
    const startScreen = document.getElementById('start-screen');
    if (startScreen) {
      document.querySelectorAll('.biome-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const biomeName = e.target.dataset.biome || 'Midgard';
          Game.currentBiome = biomeName;
          
          if (biomeName === 'Desert') {
            Game.biomeColors = { bg: '#d35400', arena: '#e67e22' };
          } else if (biomeName === 'Ocean') {
            Game.biomeColors = { bg: '#2980b9', arena: '#3498db' };
          } else {
            Game.biomeColors = { bg: '#1e824c', arena: '#26a65b' };
          }

          startScreen.classList.add('hidden');
          Game.startWave(1);
        });
      });
    }

    const loadoutBtn = document.getElementById('loadout-btn');
    if (loadoutBtn) {
      loadoutBtn.addEventListener('click', () => {
        this.openModal('loadout-modal');
      });
    }

    const talentsBtn = document.getElementById('talents-btn');
    if (talentsBtn) {
      talentsBtn.addEventListener('click', () => {
        this.openModal('talents-modal');
      });
    }

    document.querySelectorAll('.modal-close').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const modal = e.target.closest('.modal');
        if (modal) modal.classList.remove('open');
      });
    });

    const deathModal = document.getElementById('death-modal');
    if (deathModal) {
      const respawnBtn = document.getElementById('respawn-btn');
      if (respawnBtn) {
        respawnBtn.addEventListener('click', () => {
          Game.respawn();
        });
      }
    }
  },

  openModal(modalId) {
    this.closeModals();
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.add('open');
      if (modalId === 'loadout-modal') {
        this.renderLoadoutModal();
      } else if (modalId === 'talents-modal') {
        this.renderTalentsModal();
      }
    }
  },

  closeModals() {
    const modals = document.querySelectorAll('.modal');
    modals.forEach(m => m.classList.remove('open'));
  },

  isAnyModalOpen() {
    const deathModal = document.getElementById('death-modal');
    if (deathModal && deathModal.classList.contains('open')) return true;
    const talentsModal = document.getElementById('talents-modal');
    if (talentsModal && talentsModal.classList.contains('open')) return true;
    const loadoutModal = document.getElementById('loadout-modal');
    if (loadoutModal && loadoutModal.classList.contains('open')) return true;
    return false;
  },

  updateHUD() {
    const waveEl = document.getElementById('hud-wave');
    if (waveEl) waveEl.textContent = `Wave: ${Game.wave}`;

    const mobsEl = document.getElementById('hud-mobs');
    if (mobsEl) mobsEl.textContent = `Mobs: ${Game.mobs.length}`;

    const hpEl = document.getElementById('hud-hp');
    if (hpEl) {
      const curHp = Math.max(0, Math.round(Game.player.hp));
      const maxHp = Game.player.maxHp || 200;
      hpEl.textContent = `HP: ${curHp} / ${maxHp}`;
    }

    const hpBar = document.getElementById('hud-hp-bar');
    if (hpBar) {
      const maxHp = Game.player.maxHp || 200;
      const curHp = Game.player.hp !== null && Game.player.hp !== undefined ? Game.player.hp : maxHp;
      const pct = Math.max(0, Math.min(100, (curHp / maxHp) * 100));
      hpBar.style.width = `${pct}%`;
    }
  },

  renderLoadout() {
    const container = document.getElementById('equipped-slots');
    if (!container) return;
    container.innerHTML = '';
    
    const slotCount = Progression.getSlotCount ? Progression.getSlotCount() : Progression.equipped.length;
    
    for (let i = 0; i < slotCount; i++) {
      const item = Progression.equipped[i];
      const slotDiv = document.createElement('div');
      slotDiv.className = 'equip-slot';
      if (item) {
        const stats = PetalHelper.getStats(item.petalId, item.rarityId);
        slotDiv.style.borderColor = stats.rarity.color;
        slotDiv.textContent = stats.name ? stats.name[0] : item.petalId[0].toUpperCase();
      } else {
        slotDiv.textContent = '+';
      }
      container.appendChild(slotDiv);
    }
  },

  renderLoadoutModal() {
    const invContainer = document.getElementById('inventory-list');
    if (!invContainer) return;
    invContainer.innerHTML = '';

    if (!Progression.inventory || Progression.inventory.length === 0) {
      invContainer.innerHTML = '<p class="empty-inv">Your inventory is empty. Defeat mobs to collect petals!</p>';
      return;
    }

    Progression.inventory.forEach((invItem) => {
      const stats = PetalHelper.getStats(invItem.petalId, invItem.rarityId);
      const itemDiv = document.createElement('div');
      itemDiv.className = 'inventory-item';
      itemDiv.style.borderColor = stats.rarity.color;
      itemDiv.innerHTML = `<span>${stats.rarity.name} ${stats.name} (x${invItem.count})</span>`;
      
      const equipBtn = document.createElement('button');
      equipBtn.textContent = 'Equip';
      equipBtn.onclick = () => {
        const slotCount = Progression.getSlotCount();
        for (let s = 0; s < slotCount; s++) {
          if (!Progression.equipped[s]) {
            Progression.equipped[s] = { petalId: invItem.petalId, rarityId: invItem.rarityId };
            Game.rebuildActivePetals(true);
            this.renderLoadout();
            this.renderLoadoutModal();
            break;
          }
        }
      };
      
      itemDiv.appendChild(equipBtn);
      invContainer.appendChild(itemDiv);
    });
  },

  renderTalentsModal() {
    const talentsContainer = document.querySelector('#talents-modal .modal-content, #talents-modal');
    if (!talentsContainer) return;
    
    let contentBox = talentsContainer.querySelector('.talents-list');
    if (!contentBox) {
      contentBox = document.createElement('div');
      contentBox.className = 'talents-list';
      talentsContainer.appendChild(contentBox);
    }
    contentBox.innerHTML = '';

    if (!Progression.talents) return;

    Object.keys(Progression.talents).forEach(key => {
      const talent = Progression.talents[key];
      const itemDiv = document.createElement('div');
      itemDiv.className = 'talent-row';
      itemDiv.style.marginBottom = '12px';
      itemDiv.style.padding = '8px';
      itemDiv.style.background = 'rgba(0,0,0,0.1)';
      itemDiv.style.borderRadius = '6px';

      const cost = talent.tier < talent.maxTier ? talent.costs[talent.tier] : 'MAX';

      itemDiv.innerHTML = `
        <div style="font-weight:bold;">${talent.name} (Tier ${talent.tier}/${talent.maxTier})</div>
        <div style="font-size:11px; opacity:0.8; margin: 4px 0;">${talent.desc}</div>
      `;

      if (talent.tier < talent.maxTier) {
        const btn = document.createElement('button');
        btn.textContent = `Upgrade (Cost: ${cost} TP)`;
        btn.style.marginTop = '4px';
        btn.onclick = () => {
          if (Progression.tp >= cost) {
            Progression.tp -= cost;
            talent.tier++;
            Game.recalcPlayerStats();
            this.renderTalentsModal();
            UI.updateHUD();
          } else {
            UI.toast('Not enough Talent Points (TP)!');
          }
        };
        itemDiv.appendChild(btn);
      }

      contentBox.appendChild(itemDiv);
    });
  },

  showDeathSummary() {
    const deathModal = document.getElementById('death-modal');
    if (deathModal) deathModal.classList.add('open');
  },

  toast(msg) {
    let toastContainer = document.getElementById('toast-container');
    if (!toastContainer) {
      toastContainer = document.createElement('div');
      toastContainer.id = 'toast-container';
      document.body.appendChild(toastContainer);
    }
    const t = document.createElement('div');
    t.className = 'toast-msg';
    t.textContent = msg;
    toastContainer.appendChild(t);
    setTimeout(() => {
      t.remove();
    }, 3000);
  }
};

window.addEventListener('load', () => {
  UI.init();
});
