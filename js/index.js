(function initHomePage() {
  const recentSection = document.getElementById('recent-section');
  const recentGrid = document.getElementById('recent-grid');

  function refreshRecent() {
    if (!recentSection || !recentGrid) return;
    const products = state.recentlyViewed
      .map((id) => PRODUCTS.find((product) => product.id === id))
      .filter(Boolean)
      .slice(0, 4);

    recentGrid.innerHTML = products.map((product) => productCardMarkup(product)).join('');
    recentSection.hidden = products.length === 0;
  }

  window.refreshRecent = refreshRecent;
  refreshRecent();

  const subscribeForm = document.getElementById('subscribe-form');
  if (subscribeForm) {
    subscribeForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const input = document.getElementById('subscribe-email');
      if (input) input.value = '';
      copyTextToClipboard('SENACIOUS10', 'Спасибо за подписку! Промокод скопирован');
    });
  }
})();
