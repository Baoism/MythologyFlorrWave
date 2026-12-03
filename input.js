window.InputManager = {
  init() {
    window.addEventListener('keydown', e => {
      if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
      Game.input.keys[e.code] = true;
      if (e.code === 'KeyZ') UI.openModal('inv-modal');
      if (e.code === 'KeyX') UI.openModal('talent-modal');
      if (e.code === 'KeyC') UI.openModal('craft-modal');
      if (e.code === 'KeyR') Progression.swapLoadouts();
      if (e.code === 'Backquote') UI.openModal('debug-modal');
      if (e.code === 'Escape') UI.closeModals();

      if (e.code.startsWith('Digit')) {
        const num = Number(e.code.replace('Digit', ''));
        const slotIdx = num === 0 ? 9 : num - 1;
        if (slotIdx < Progression.getSlotCount()) {
          Progression.moveSlot(1, slotIdx, 2, slotIdx);
        }
      }
    });

    window.addEventListener('keyup', e => Game.input.keys[e.code] = false);

    window.addEventListener('mousemove', e => {
      if (!Game.canvas) return;
      Game.input.mouseX = e.clientX - Game.canvas.width / 2;
      Game.input.mouseY = e.clientY - Game.canvas.height / 2;
      Game.input.useMouseMove = true;
    });

    window.addEventListener('mousedown', e => {
      if (e.target === Game.canvas) {
        // Clicking directly on the game canvas contracts/closes open modals
        UI.closeModals();
        Game.input.mouseDownLeft = e.button === 0;
        Game.input.mouseDownRight = e.button === 2;
      }
    });

    window.addEventListener('mouseup', e => {
      if (e.button === 0) Game.input.mouseDownLeft = false;
      if (e.button === 2) Game.input.mouseDownRight = false;
    });

    window.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('resize', () => Game.resize());
  }
};
