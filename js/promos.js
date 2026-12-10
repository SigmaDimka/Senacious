(function initPromosPage() {
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-copy]');
    if (!button) return;
    event.preventDefault();
    copyTextToClipboard(button.dataset.copy, 'Промокод скопирован');
  });
})();
