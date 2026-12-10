(function initAccountPage() {
  const panel = document.getElementById('account-panel');
  if (!panel) return;

  const tabs = Array.from(document.querySelectorAll('[data-account-tab]'));
  const favoritesCount = document.getElementById('favorites-count');
  const ordersCount = document.getElementById('orders-count');

  function setCounts() {
    if (favoritesCount) favoritesCount.textContent = String(state.favorites.length);
    if (ordersCount) ordersCount.textContent = String(state.orders.length);
  }

  function renderFavorites() {
    const products = state.favorites
      .map((id) => PRODUCTS.find((product) => product.id === id))
      .filter(Boolean);

    if (products.length === 0) {
      panel.innerHTML =
        '<div class="empty-state">' +
          '<div class="empty-state__title">Список избранного пуст</div>' +
          '<p class="empty-state__text">Нажимайте на сердечко в карточках, чтобы сохранить понравившиеся ароматы.</p>' +
          '<a class="button button--dark" href="catalog.html">Перейти в каталог</a>' +
        '</div>';
      return;
    }

    panel.innerHTML =
      '<div class="product-grid">' +
        products.map((product) => productCardMarkup(product)).join('') +
      '</div>';
  }

  function renderOrders() {
    if (state.orders.length === 0) {
      panel.innerHTML =
        '<div class="empty-state">' +
          '<div class="empty-state__title">У вас пока нет заказов</div>' +
          '<p class="empty-state__text">После оформления заказа в корзине он появится в этом разделе.</p>' +
          '<a class="button button--dark" href="catalog.html">Перейти в каталог</a>' +
        '</div>';
      return;
    }

    panel.innerHTML =
      '<div class="orders">' +
        state.orders.map((order) => {
          const items = order.items
            .map((item) => escapeHtml(item.brand + ' ' + item.name + ' (' + item.vol + ') × ' + item.qty))
            .join(', ');
          return '<article class="order-card">' +
            '<div>' +
              '<div class="order-card__head">' +
                '<span class="order-card__number">Заказ №' + escapeHtml(order.number) + '</span>' +
                '<span class="order-card__status">Оформлен</span>' +
              '</div>' +
              '<div class="order-card__meta">' + escapeHtml(order.date) + ' • ' + escapeHtml(order.city) +
                ' • ' + escapeHtml(order.deliveryLabel) + ' • ' + escapeHtml(order.paymentLabel) + '</div>' +
              '<div class="order-card__items">' + items + '</div>' +
            '</div>' +
            '<div class="order-card__total">' + formatPrice(order.total) + '</div>' +
          '</article>';
        }).join('') +
      '</div>';
  }

  function render() {
    const allowedTabs = ['favorites', 'orders'];
    if (!allowedTabs.includes(state.accountTab)) state.accountTab = 'favorites';

    tabs.forEach((tab) => {
      tab.classList.toggle('account-tab--active', tab.dataset.accountTab === state.accountTab);
    });

    setCounts();
    if (state.accountTab === 'orders') {
      renderOrders();
    } else {
      renderFavorites();
    }
    if (typeof syncStateLinks === 'function') syncStateLinks();
  }

  window.refreshAccount = render;

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      state.accountTab = tab.dataset.accountTab;
      const url = new URL(window.location.href);
      url.searchParams.set('tab', state.accountTab);
      window.history.replaceState({}, '', url);
      render();
    });
  });

  render();
})();
