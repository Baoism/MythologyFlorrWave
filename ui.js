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
    
    Progression.equipped.forEach((item) => {
      const slotDiv = document.createElement('div');
      slotDiv.className = 'equip-slot';
      if (item) {
        const stats = PetalHelper.getStats(item.petalId, item.rarityId);
        slotDiv.style.borderColor = stats.rarity.color;
        slotDiv.textContent = stats.name[0];
      } else {
        slotDiv.textContent = '+';
      }
      container.appendChild(slotDiv);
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
