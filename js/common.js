function loadStored(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    return fallback;
  }
}

function normalizeProductIds(value) {
  if (!Array.isArray(value)) return [];
  const ids = [];
  value.forEach((item) => {
    const id = typeof item === 'string' ? item : item && (item.id || item.productId);
    if (typeof id === 'string' && PRODUCTS.some((product) => product.id === id) && !ids.includes(id)) {
      ids.push(id);
    }
  });
  return ids;
}

function normalizeCartItems(value) {
  if (!Array.isArray(value)) return [];
  const items = [];

  value.forEach((item) => {
    if (!item || typeof item.productId !== 'string') return;
    const product = PRODUCTS.find((entry) => entry.id === item.productId);
    if (!product) return;

    const sku = product.skus.find((entry) => entry.vol === item.vol) || product.skus[0];
    const qty = Math.max(1, Math.min(99, Math.round(Number(item.qty) || 1)));
    const existing = items.find((entry) => entry.productId === product.id && entry.vol === sku.vol);

    if (existing) {
      existing.qty = Math.min(99, existing.qty + qty);
    } else {
      items.push({
        productId: product.id,
        brand: product.brand,
        name: product.name,
        vol: sku.vol,
        price: sku.price,
        qty
      });
    }
  });

  return items;
}

const TRANSFER_PREFIX = 'senacious:';
const STATE_PARAM = 'state';

function readTransferredState() {
  try {
    const raw = window.name || '';
    if (!raw.startsWith(TRANSFER_PREFIX)) return null;
    return JSON.parse(raw.slice(TRANSFER_PREFIX.length));
  } catch (error) {
    return null;
  }
}

function writeTransferredState() {
  try {
    window.name = TRANSFER_PREFIX + JSON.stringify({
      rev: stateRev,
      favorites: state.favorites,
      cart: state.cart,
      orders: state.orders,
      recent: state.recentlyViewed
    });
  } catch (error) {
  }
}

const state = {
  accountTab: new URLSearchParams(window.location.search).get('tab') || 'favorites',
  selectedSkus: {},
  cart: normalizeCartItems(loadStored('senacious_cart', [])),
  favorites: normalizeProductIds(loadStored('senacious_favorites', [])),
  orders: loadStored('senacious_orders', []),
  recentlyViewed: loadStored('senacious_recent', []),
  promoApplied: false,
  promoCode: '',
  deliveryCity: 'Москва и МО',
  deliveryMethod: 'cdek_pvz',
  paymentMethod: 'yukassa',
  checkoutStep: 'cart',
  lastOrderNumber: ''
};

const REV_KEY = 'senacious_rev';

function readStoredRev() {
  const value = loadStored(REV_KEY, 0);
  return Number(value) || 0;
}

let stateRev = readStoredRev();

function nextStateRev() {
  stateRev = Math.max(Date.now(), stateRev + 1);
  return stateRev;
}

function persistState() {
  try {
    localStorage.setItem('senacious_cart', JSON.stringify(state.cart));
    localStorage.setItem('senacious_favorites', JSON.stringify(state.favorites));
    localStorage.setItem('senacious_orders', JSON.stringify(state.orders));
    localStorage.setItem('senacious_recent', JSON.stringify(state.recentlyViewed));
    localStorage.setItem(REV_KEY, String(stateRev));
  } catch (error) {
  }
  writeTransferredState();
}

function saveState() {
  nextStateRev();
  persistState();
}

function mergeStateData(transferred) {
  if (!transferred || typeof transferred !== 'object') return;

  const transferredRev = Number(transferred.rev) || 0;
  if (transferredRev <= stateRev) return;
  stateRev = transferredRev;

  if (Array.isArray(transferred.favorites)) {
    state.favorites = normalizeProductIds(transferred.favorites);
  }

  if (Array.isArray(transferred.cart)) {
    state.cart = normalizeCartItems(transferred.cart);
  }

  if (Array.isArray(transferred.orders)) {
    transferred.orders.forEach((order) => {
      if (!order || !order.number) return;
      if (!state.orders.some((entry) => entry.number === order.number)) state.orders.push(order);
    });
  }

  if (Array.isArray(transferred.recent)) {
    state.recentlyViewed = transferred.recent
      .filter((id) => PRODUCTS.some((product) => product.id === id))
      .slice(0, 4);
  }
}

function mergeTransferredState() {
  mergeStateData(readTransferredState());
}

function decodeStatePayload(value) {
  try {
    const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch (error) {
    return null;
  }
}

function readStateFromUrl() {
  const value = new URLSearchParams(window.location.search).get(STATE_PARAM);
  return value ? decodeStatePayload(value) : null;
}

mergeTransferredState();
mergeStateData(readStateFromUrl());

const cleanUrl = new URL(window.location.href);
let urlChanged = false;
if (cleanUrl.searchParams.has(STATE_PARAM)) {
  cleanUrl.searchParams.delete(STATE_PARAM);
  urlChanged = true;
}
if (urlChanged) window.history.replaceState({}, '', cleanUrl);
persistState();

function productById(id) {
  return PRODUCTS.find((product) => product.id === id);
}

function formatPrice(value) {
  return Number(value || 0).toLocaleString('ru-RU') + ' ₽';
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
}

const TOAST_CHECK =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';

function showToast(message, type = 'dark') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const element = document.createElement('div');
  element.className = 'toast' + (type === 'gold' ? ' toast--gold' : '');
  element.innerHTML = TOAST_CHECK + '<span>' + escapeHtml(message) + '</span>';
  container.appendChild(element);
  window.setTimeout(() => {
    element.classList.add('is-hiding');
    window.setTimeout(() => element.remove(), 260);
  }, 2800);
}

function copyTextToClipboard(text, label = 'Промокод скопирован') {
  const done = () => showToast(label + ': ' + text, 'gold');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    return;
  }
  fallbackCopy(text, done);
}

function fallbackCopy(text, done) {
  const area = document.createElement('textarea');
  area.value = text;
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  try {
    document.execCommand('copy');
    done();
  } catch (error) {
    showToast('Используйте код: ' + text);
  }
  area.remove();
}

function cartCount() {
  return state.cart.reduce((sum, item) => sum + item.qty, 0);
}

function updateBadges() {
  const cartBadge = document.getElementById('cart-badge');
  if (cartBadge) cartBadge.textContent = String(cartCount());

  const favBadge = document.getElementById('fav-badge');
  if (favBadge) {
    favBadge.textContent = String(state.favorites.length);
    favBadge.hidden = state.favorites.length === 0;
  }

  syncStateLinks();
}

function encodeStatePayload(payload) {
  try {
    const bytes = new TextEncoder().encode(JSON.stringify(payload));
    let binary = '';
    bytes.forEach((byte) => {
      binary += String.fromCharCode(byte);
    });
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  } catch (error) {
    return '';
  }
}

function buildStatePayload() {
  const payload = {
    rev: stateRev,
    favorites: state.favorites.slice(),
    cart: state.cart.map((item) => ({ ...item }))
  };
  if (state.orders.length > 0) payload.orders = state.orders.slice(0, 10);
  if (state.recentlyViewed.length > 0) payload.recent = state.recentlyViewed.slice();
  return payload;
}

function isInternalPageLink(url) {
  if (!/\.html$/i.test(url.pathname)) return false;
  if (url.protocol === 'file:') return window.location.protocol === 'file:';
  return url.origin === window.location.origin;
}

function syncStateLinks() {
  const payload = buildStatePayload();
  const encoded = payload ? encodeStatePayload(payload) : '';

  document.querySelectorAll('a[href]').forEach((link) => {
    const rawHref = link.getAttribute('href');
    if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:')) return;

    let url;
    try {
      url = new URL(rawHref, window.location.href);
    } catch (error) {
      return;
    }
    if (!isInternalPageLink(url)) return;

    if (encoded) {
      url.searchParams.set(STATE_PARAM, encoded);
    } else {
      url.searchParams.delete(STATE_PARAM);
    }

    const base = rawHref.split('?')[0].split('#')[0];
    link.setAttribute('href', base + url.search + url.hash);
  });
}

function syncFavoriteButtons() {
  document.querySelectorAll('[data-fav]').forEach((button) => {
    const active = state.favorites.includes(button.dataset.fav);
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}

function toggleFavorite(productId) {
  const index = state.favorites.indexOf(productId);
  if (index === -1) {
    state.favorites.push(productId);
    showToast('Добавлено в избранное');
  } else {
    state.favorites.splice(index, 1);
    showToast('Удалено из избранного');
  }
  saveState();
  updateBadges();
  syncFavoriteButtons();
  if (typeof window.refreshAccount === 'function') window.refreshAccount();
}

function productCardMarkup(product) {
  const skuIndex = state.selectedSkus[product.id] || 0;
  const activeSku = product.skus[skuIndex] || product.skus[0];
  const isFav = state.favorites.includes(product.id);
  const badge = product.badge
    ? '<span class="product-card__badge' +
      (product.badge === 'AROMA BOX' ? ' product-card__badge--box' : '') + '">' +
      escapeHtml(product.badge) + '</span>'
    : '<span class="product-card__concentration">' + escapeHtml(product.concentration) + '</span>';

  const skus = product.skus.map((sku, index) => {
    const active = index === skuIndex ? ' sku--active' : '';
    return '<button class="sku' + active + '" type="button" data-card-sku data-sku-index="' + index +
      '" data-price="' + sku.price + '" data-vol="' + escapeHtml(sku.vol) + '">' +
      escapeHtml(sku.vol) + '</button>';
  }).join('');

  return '<article class="product-card" data-product-id="' + escapeHtml(product.id) + '">' +
    '<div class="product-card__top">' + badge +
      '<button class="product-card__fav' + (isFav ? ' is-active' : '') + '" type="button" data-fav="' +
      escapeHtml(product.id) + '" aria-label="Добавить в избранное" aria-pressed="' + isFav + '">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>' +
      '</button></div>' +
    '<button class="product-card__photo" type="button" data-product-open="' + escapeHtml(product.id) + '" aria-label="Открыть ' + escapeHtml(product.brand + ' ' + product.name) + '">' +
      '<img src="' + escapeHtml(product.image) + '" alt="' + escapeHtml(product.brand + ' ' + product.name) + '" loading="lazy"/>' +
    '</button>' +
    '<div class="product-card__info">' +
      '<div class="product-card__brand">' + escapeHtml(product.brand) + '</div>' +
      '<h3 class="product-card__name"><button type="button" data-product-open="' + escapeHtml(product.id) + '">' + escapeHtml(product.name) + '</button></h3>' +
      '<p class="product-card__notes">' + escapeHtml(product.notes.slice(0, 3).join(' • ')) + '</p>' +
    '</div>' +
    '<div class="product-card__skus" role="group" aria-label="Выберите объём">' + skus + '</div>' +
    '<div class="product-card__bottom">' +
      '<div><div class="product-card__price" data-price-label>' + formatPrice(activeSku.price) + '</div>' +
      '<div class="product-card__meta" data-meta-label>' + escapeHtml(activeSku.vol) + ' • ' + product.rating + ' ★</div></div>' +
      '<button class="button button--dark button--sm" type="button" data-add-to-cart="' + escapeHtml(product.id) +
      '" data-sku-index="' + skuIndex + '">В корзину</button>' +
    '</div></article>';
}

function selectCardSku(button) {
  const card = button.closest('.product-card');
  if (!card) return;
  const index = Number(button.dataset.skuIndex || 0);
  card.querySelectorAll('[data-card-sku]').forEach((sku) => {
    sku.classList.toggle('sku--active', sku === button);
  });
  const price = button.dataset.price;
  const volume = button.dataset.vol;
  const priceLabel = card.querySelector('[data-price-label]');
  const metaLabel = card.querySelector('[data-meta-label]');
  const addButton = card.querySelector('[data-add-to-cart]');
  if (priceLabel) priceLabel.textContent = formatPrice(price);
  if (metaLabel) {
    const product = productById(card.dataset.productId);
    metaLabel.textContent = volume + ' • ' + (product ? product.rating : '') + ' ★';
  }
  if (addButton) addButton.dataset.skuIndex = String(index);
}

function openProductModal(productId, trackRecent = true) {
  const product = productById(productId);
  if (!product) return;

  if (trackRecent) {
    state.recentlyViewed = [productId].concat(
      state.recentlyViewed.filter((id) => id !== productId)
    ).slice(0, 4);
    saveState();
    if (typeof window.refreshRecent === 'function') window.refreshRecent();
  }

  const skuIndex = state.selectedSkus[product.id] || 0;
  const activeSku = product.skus[skuIndex] || product.skus[0];
  const isFav = state.favorites.includes(product.id);

  const skuButtons = product.skus.map((sku, index) => {
    const active = index === skuIndex ? ' sku--active' : '';
    return '<button class="sku' + active + '" type="button" data-modal-sku="' + index + '">' +
      escapeHtml(sku.vol) + '</button>';
  }).join('');

  const modal = document.getElementById('product-modal');
  const content = document.getElementById('product-modal-content');
  if (!modal || !content) return;

  content.innerHTML =
    '<div class="product-modal">' +
      '<div class="product-modal__media">' +
        '<div class="product-modal__meta-row">' +
          '<span class="product-modal__chip">' + escapeHtml(product.concentration) + '</span>' +
          '<span class="product-modal__trust">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>' +
            'Честный ЗНАК</span>' +
        '</div>' +
        '<div class="product-modal__photo"><img src="' + escapeHtml(product.image) + '" alt="' +
          escapeHtml(product.brand + ' ' + product.name) + '"/></div>' +
        '<div class="product-modal__caption">' + escapeHtml(product.gender) + ' • Семейство: ' +
          escapeHtml(product.family) + ' • ★ ' + product.rating + ' (' + product.reviews + ' отз.)</div>' +
      '</div>' +
      '<div class="product-modal__details">' +
        '<button class="product-modal__close" type="button" data-close-product aria-label="Закрыть">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>' +
        '</button>' +
        '<div class="product-modal__brand">' + escapeHtml(product.brand) + '</div>' +
        '<h2 class="product-modal__name">' + escapeHtml(product.name) + '</h2>' +
        '<p class="product-modal__desc">' + escapeHtml(product.description) + '</p>' +
        '<div class="product-modal__group">' +
          '<div class="product-modal__label">Выберите объем</div>' +
          '<div class="product-modal__skus">' + skuButtons + '</div>' +
          '<div class="product-modal__type">' + escapeHtml(activeSku.type) + '</div>' +
        '</div>' +
        '<div class="pyramid">' +
          '<div class="pyramid__title">Ольфакторная пирамида</div>' +
          '<div class="pyramid__row"><span class="pyramid__key">Верхние:</span><span class="pyramid__value">' + escapeHtml(product.pyramid.top) + '</span></div>' +
          '<div class="pyramid__row"><span class="pyramid__key">Сердце:</span><span class="pyramid__value">' + escapeHtml(product.pyramid.heart) + '</span></div>' +
          '<div class="pyramid__row"><span class="pyramid__key">Базовые:</span><span class="pyramid__value">' + escapeHtml(product.pyramid.base) + '</span></div>' +
        '</div>' +
        '<div class="product-modal__footer">' +
          '<div><div class="product-modal__price-label">Стоимость за ' + escapeHtml(activeSku.vol) + '</div>' +
          '<div class="product-modal__price">' + formatPrice(activeSku.price) + '</div></div>' +
          '<div class="product-modal__actions">' +
            '<button class="icon-button' + (isFav ? ' is-active' : '') + '" type="button" data-fav="' +
              escapeHtml(product.id) + '" aria-label="В избранное" aria-pressed="' + isFav + '">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>' +
            '</button>' +
            '<button class="button button--dark" type="button" data-add-to-cart="' + escapeHtml(product.id) +
              '" data-sku-index="' + skuIndex + '" data-open-cart-after>Добавить в корзину</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>';

  modal.dataset.productId = product.id;
  modal.hidden = false;
  document.body.classList.add('no-scroll');
  syncFavoriteButtons();
}

function closeProductModal() {
  const modal = document.getElementById('product-modal');
  if (!modal) return;
  modal.hidden = true;
  const drawer = document.getElementById('cart-drawer');
  if (!drawer || !drawer.classList.contains('is-open')) {
    document.body.classList.remove('no-scroll');
  }
}

function addToCart(productId, skuIndex) {
  const product = productById(productId);
  if (!product) return;
  const sku = product.skus[skuIndex] || product.skus[0];
  const existing = state.cart.find((item) => item.productId === productId && item.vol === sku.vol);
  if (existing) {
    existing.qty += 1;
  } else {
    state.cart.push({
      productId,
      brand: product.brand,
      name: product.name,
      vol: sku.vol,
      price: sku.price,
      qty: 1
    });
  }
  state.checkoutStep = 'cart';
  saveState();
  updateBadges();
  showToast(product.brand + ' ' + product.name + ' (' + sku.vol + ') добавлен в корзину');
}

function updateCartQty(index, delta) {
  const item = state.cart[index];
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) state.cart.splice(index, 1);
  saveState();
  updateBadges();
  renderCartDrawer();
}

function openCart() {
  renderCartDrawer();
  const overlay = document.getElementById('cart-overlay');
  const drawer = document.getElementById('cart-drawer');
  if (!overlay || !drawer) return;
  overlay.hidden = false;
  drawer.classList.add('is-open');
  drawer.setAttribute('aria-hidden', 'false');
  document.body.classList.add('no-scroll');
}

function closeCart() {
  const overlay = document.getElementById('cart-overlay');
  const drawer = document.getElementById('cart-drawer');
  if (overlay) overlay.hidden = true;
  if (drawer) {
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
  }
  if (state.checkoutStep === 'success') state.checkoutStep = 'cart';
  const productModal = document.getElementById('product-modal');
  if (!productModal || productModal.hidden) {
    document.body.classList.remove('no-scroll');
  }
}

function applyPromo() {
  const input = document.getElementById('cart-promo-input');
  const code = (input ? input.value : '').trim().toUpperCase();
  if (code === 'SENACIOUS10') {
    state.promoApplied = true;
    state.promoCode = code;
    showToast('Промокод SENACIOUS10 применен (-10%)', 'gold');
  } else {
    state.promoApplied = false;
    showToast('Неверный промокод. Попробуйте SENACIOUS10');
  }
  renderCartDrawer();
}

function getDeliveryCost(subtotalAfterDiscount) {
  if (subtotalAfterDiscount >= 5000 || subtotalAfterDiscount === 0) return 0;
  const base = state.deliveryMethod === 'cdek_pvz' ? 290
    : state.deliveryMethod === 'cdek_courier' ? 490
    : 350;
  const regionExtra = ['Москва и МО', 'Санкт-Петербург', 'Владимир'].includes(state.deliveryCity)
    ? 0
    : 120;
  return base + regionExtra;
}

function renderCartDrawer() {
  const body = document.getElementById('cart-body');
  if (!body) return;

  if (state.checkoutStep === 'success') {
    body.innerHTML =
      '<div class="cart-success">' +
        '<div class="cart-success__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg></div>' +
        '<h3 class="cart-success__title">Заказ №' + escapeHtml(state.lastOrderNumber) + ' оформлен</h3>' +
        '<p class="cart-success__text">Спасибо за покупку в Senacious! Мы уже собираем ваш заказ и отправим трек-номер доставки в SMS и на почту.</p>' +
        '<div class="cart-success__actions">' +
          '<a class="button button--dark button--full" href="account.html?tab=orders" data-reset-checkout>Посмотреть в личном кабинете</a>' +
          '<button class="button button--outline button--full" type="button" data-close-cart data-reset-checkout>Продолжить покупки</button>' +
        '</div>' +
      '</div>';
    syncStateLinks();
    return;
  }

  if (state.cart.length === 0) {
    body.innerHTML =
      '<div class="cart-empty">' +
        '<div class="cart-empty__title">Корзина пока пуста</div>' +
        '<p class="cart-empty__text">Выберите оригинальный флакон или отливант от 1.5 мл в каталоге.</p>' +
        '<a class="button button--dark" href="catalog.html">Перейти в каталог</a>' +
      '</div>';
    syncStateLinks();
    return;
  }

  const subtotal = state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const discount = state.promoApplied ? Math.round(subtotal * 0.1) : 0;
  const afterDiscount = subtotal - discount;
  const delivery = getDeliveryCost(afterDiscount);
  const total = afterDiscount + delivery;
  const leftForFree = Math.max(0, 5000 - afterDiscount);

  const items = state.cart.map((item, index) => {
    const product = productById(item.productId);
    const alt = product ? product.brand + ' ' + product.name : item.name;
    return '<div class="cart-item">' +
      '<div class="cart-item__main">' +
        (product
          ? '<div class="cart-item__photo"><img src="' + escapeHtml(product.image) + '" alt="' + escapeHtml(alt) + '"/></div>'
          : '') +
        '<div class="cart-item__info">' +
          '<div class="cart-item__brand">' + escapeHtml(item.brand) + '</div>' +
          '<div class="cart-item__name">' + escapeHtml(item.name) + '</div>' +
          '<div class="cart-item__meta">' + escapeHtml(item.vol) + ' • ' + formatPrice(item.price) + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="cart-item__qty">' +
        '<button class="qty-btn" type="button" data-cart-qty="-1" data-index="' + index + '" aria-label="Уменьшить количество">−</button>' +
        '<span>' + item.qty + '</span>' +
        '<button class="qty-btn" type="button" data-cart-qty="1" data-index="' + index + '" aria-label="Увеличить количество">+</button>' +
      '</div>' +
    '</div>';
  }).join('');

  const cities = ['Москва и МО', 'Санкт-Петербург', 'Владимир', 'Казань', 'Екатеринбург', 'Новосибирск', 'Краснодар'];
  const cityOptions = cities.map((city) =>
    '<option value="' + escapeHtml(city) + '"' + (state.deliveryCity === city ? ' selected' : '') + '>' +
    escapeHtml(city) + '</option>'
  ).join('');

  const deliveryMethods = [
    { id: 'cdek_pvz', label: 'СДЭК ПВЗ' },
    { id: 'cdek_courier', label: 'СДЭК Курьер' },
    { id: 'pochta', label: 'Почта РФ' }
  ].map((method) =>
    '<button class="choice' + (state.deliveryMethod === method.id ? ' choice--active' : '') +
    '" type="button" data-delivery-method="' + method.id + '">' + method.label + '</button>'
  ).join('');

  const paymentMethods = [
    { id: 'yukassa', label: 'ЮKassa (Карта)' },
    { id: 'sbp', label: 'СБП (QR-код)' }
  ].map((method) =>
    '<button class="choice' + (state.paymentMethod === method.id ? ' choice--active' : '') +
    '" type="button" data-payment-method="' + method.id + '">' + method.label + '</button>'
  ).join('');

  body.innerHTML =
    '<div class="cart-progress">' +
      (leftForFree > 0
        ? 'До бесплатной доставки и подарка-пробника не хватает <strong>' + formatPrice(leftForFree) + '</strong>'
        : '<span class="cart-progress__ok">✓ Бесплатная доставка + подарок-пробник 1.5 мл активированы!</span>') +
    '</div>' +
    '<div class="cart-items">' + items + '</div>' +
    '<form class="cart-block" data-cart-promo>' +
      '<div class="cart-label">Промокод (SENACIOUS10)</div>' +
      '<div class="cart-promo__row">' +
        '<input class="input" id="cart-promo-input" type="text" value="' + escapeHtml(state.promoCode) + '" placeholder="Введите промокод"/>' +
        '<button class="button button--dark button--sm" type="submit">Применить</button>' +
      '</div>' +
    '</form>' +
    '<div class="cart-block">' +
      '<div class="cart-label">Доставка по РФ</div>' +
      '<select class="select" id="cart-city" aria-label="Город доставки">' + cityOptions + '</select>' +
      '<div class="delivery-methods">' + deliveryMethods + '</div>' +
    '</div>' +
    '<div class="cart-block">' +
      '<div class="cart-label">Способ оплаты</div>' +
      '<div class="payment-methods">' + paymentMethods + '</div>' +
    '</div>' +
    '<div class="cart-summary">' +
      '<div class="cart-summary__row"><span>Товары</span><span>' + formatPrice(subtotal) + '</span></div>' +
      (discount > 0
        ? '<div class="cart-summary__row cart-summary__row--discount"><span>Скидка (-10%)</span><span>−' + formatPrice(discount) + '</span></div>'
        : '') +
      '<div class="cart-summary__row"><span>Доставка</span><span>' + (delivery === 0 ? 'Бесплатно' : formatPrice(delivery)) + '</span></div>' +
      '<div class="cart-summary__total"><span>Итого</span><span>' + formatPrice(total) + '</span></div>' +
      '<button class="button button--gold button--full" type="button" data-complete-order data-total="' + total + '">Оформить заказ • ' + formatPrice(total) + '</button>' +
    '</div>';
  syncStateLinks();
}

function completeOrder(total) {
  const orderNumber = 'SN-' + Math.floor(100000 + Math.random() * 900000);
  const deliveryLabels = { cdek_pvz: 'СДЭК ПВЗ', cdek_courier: 'СДЭК Курьер', pochta: 'Почта России' };
  const paymentLabels = { yukassa: 'ЮKassa (карта)', sbp: 'СБП (QR-код)' };

  state.orders.unshift({
    number: orderNumber,
    date: new Date().toLocaleDateString('ru-RU'),
    city: state.deliveryCity,
    deliveryLabel: deliveryLabels[state.deliveryMethod],
    paymentLabel: paymentLabels[state.paymentMethod],
    items: state.cart.map((item) => ({ ...item })),
    total
  });

  state.cart = [];
  state.promoApplied = false;
  state.promoCode = '';
  state.lastOrderNumber = orderNumber;
  state.checkoutStep = 'success';
  saveState();
  updateBadges();
  renderCartDrawer();
  showToast('Заказ №' + orderNumber + ' успешно оформлен!', 'gold');
}

function closeSearchResults() {
  document.querySelectorAll('.search__results').forEach((results) => {
    results.hidden = true;
  });
}

function setupSearch(inputId, resultsId) {
  const input = document.getElementById(inputId);
  const results = document.getElementById(resultsId);
  if (!input || !results) return;

  input.addEventListener('input', () => {
    const query = input.value.trim().toLowerCase();
    if (query.length < 2) {
      results.hidden = true;
      return;
    }
    const matches = PRODUCTS.filter((product) =>
      product.brand.toLowerCase().includes(query) ||
      product.name.toLowerCase().includes(query) ||
      product.notes.some((note) => note.toLowerCase().includes(query))
    ).slice(0, 6);

    if (matches.length === 0) {
      results.innerHTML =
        '<div class="search-empty">Ничего не найдено по запросу «' + escapeHtml(input.value) + '»</div>';
    } else {
      results.innerHTML = matches.map((product) =>
        '<button class="search-result" type="button" data-product-open="' + escapeHtml(product.id) + '">' +
          '<span><span class="search-result__brand">' + escapeHtml(product.brand) + '</span>' +
          '<span class="search-result__name">' + escapeHtml(product.name) + '</span>' +
          '<span class="search-result__notes">' + escapeHtml(product.notes.slice(0, 3).join(' • ')) + '</span></span>' +
          '<span class="search-result__price">от ' + formatPrice(product.skus[0].price) + '</span>' +
        '</button>'
      ).join('');
    }
    results.hidden = false;
  });

  document.addEventListener('click', (event) => {
    if (!input.contains(event.target) && !results.contains(event.target)) {
      results.hidden = true;
    }
  });
}

function toggleMobileMenu(force) {
  const menu = document.getElementById('mobile-menu');
  const burger = document.querySelector('[data-menu-toggle]');
  if (!menu) return;
  const shouldOpen = typeof force === 'boolean' ? force : menu.hidden;
  menu.hidden = !shouldOpen;
  if (burger) burger.setAttribute('aria-expanded', String(shouldOpen));
}

function acceptCookies() {
  const banner = document.getElementById('cookie-banner');
  if (banner) banner.hidden = true;
  try {
    localStorage.setItem('senacious_cookies', '1');
  } catch (error) {
  }
}

document.addEventListener('click', (event) => {
  const productOpen = event.target.closest('[data-product-open]');
  if (productOpen) {
    event.preventDefault();
    closeSearchResults();
    toggleMobileMenu(false);
    openProductModal(productOpen.dataset.productOpen);
    return;
  }

  const favorite = event.target.closest('[data-fav]');
  if (favorite) {
    event.preventDefault();
    toggleFavorite(favorite.dataset.fav);
    return;
  }

  const cardSku = event.target.closest('[data-card-sku]');
  if (cardSku) {
    event.preventDefault();
    selectCardSku(cardSku);
    return;
  }

  const addButton = event.target.closest('[data-add-to-cart]');
  if (addButton) {
    event.preventDefault();
    addToCart(addButton.dataset.addToCart, Number(addButton.dataset.skuIndex || 0));
    if (addButton.hasAttribute('data-open-cart-after')) openCart();
    return;
  }

  const modalSku = event.target.closest('[data-modal-sku]');
  if (modalSku) {
    event.preventDefault();
    const modal = document.getElementById('product-modal');
    if (modal && modal.dataset.productId) {
      state.selectedSkus[modal.dataset.productId] = Number(modalSku.dataset.modalSku);
      openProductModal(modal.dataset.productId, false);
    }
    return;
  }

  if (event.target.closest('[data-close-product]')) {
    event.preventDefault();
    closeProductModal();
    return;
  }

  if (event.target.closest('[data-open-cart]')) {
    event.preventDefault();
    openCart();
    return;
  }

  if (event.target.closest('[data-close-cart]')) {
    closeCart();
    return;
  }

  if (event.target.closest('[data-reset-checkout]')) {
    state.checkoutStep = 'cart';
    return;
  }

  if (event.target.closest('[data-cookie-accept]')) {
    event.preventDefault();
    acceptCookies();
    return;
  }

  const qtyButton = event.target.closest('[data-cart-qty]');
  if (qtyButton) {
    event.preventDefault();
    updateCartQty(Number(qtyButton.dataset.index), Number(qtyButton.dataset.cartQty));
    return;
  }

  const deliveryButton = event.target.closest('[data-delivery-method]');
  if (deliveryButton) {
    event.preventDefault();
    state.deliveryMethod = deliveryButton.dataset.deliveryMethod;
    renderCartDrawer();
    return;
  }

  const paymentButton = event.target.closest('[data-payment-method]');
  if (paymentButton) {
    event.preventDefault();
    state.paymentMethod = paymentButton.dataset.paymentMethod;
    renderCartDrawer();
    return;
  }

  const completeButton = event.target.closest('[data-complete-order]');
  if (completeButton) {
    event.preventDefault();
    completeOrder(Number(completeButton.dataset.total || 0));
    return;
  }

  if (event.target.closest('[data-menu-toggle]')) {
    event.preventDefault();
    toggleMobileMenu();
  }
});

document.addEventListener('submit', (event) => {
  if (event.target.matches('[data-cart-promo]')) {
    event.preventDefault();
    applyPromo();
  }
});

document.addEventListener('change', (event) => {
  if (event.target.id === 'cart-city') {
    state.deliveryCity = event.target.value;
    renderCartDrawer();
  }
});

function refreshStateFromStorage() {
  state.cart = normalizeCartItems(loadStored('senacious_cart', state.cart));
  state.favorites = normalizeProductIds(loadStored('senacious_favorites', state.favorites));
  state.orders = loadStored('senacious_orders', state.orders);
  state.recentlyViewed = loadStored('senacious_recent', state.recentlyViewed);
  stateRev = Math.max(stateRev, readStoredRev());
  writeTransferredState();
  updateBadges();
  syncFavoriteButtons();
  if (typeof window.refreshAccount === 'function') window.refreshAccount();
  if (typeof window.refreshRecent === 'function') window.refreshRecent();
}

window.addEventListener('storage', (event) => {
  if (!event.key || !event.key.startsWith('senacious_')) return;
  refreshStateFromStorage();
});

window.addEventListener('pageshow', (event) => {
  if (event.persisted) refreshStateFromStorage();
});

document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href]');
  if (!link) return;
  const href = link.getAttribute('href');
  if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:') || link.target === '_blank') return;
  if (link.hasAttribute('download')) return;
  const url = new URL(link.href, window.location.href);
  if (url.origin === window.location.origin || (url.protocol === 'file:' && window.location.protocol === 'file:')) {
    if (!/\.html$/i.test(url.pathname)) return;
    url.searchParams.delete(STATE_PARAM);
    url.searchParams.set(STATE_PARAM, encodeStatePayload(buildStatePayload()));
    link.setAttribute('href', url.href);
    writeTransferredState();
  }
}, true);

window.addEventListener('DOMContentLoaded', () => {
  setupSearch('live-search-input', 'live-search-results');
  setupSearch('mobile-search-input', 'mobile-search-results');
  updateBadges();
  syncFavoriteButtons();

  const productModal = document.getElementById('product-modal');
  if (productModal) {
    productModal.addEventListener('click', (event) => {
      if (event.target === productModal) closeProductModal();
    });
  }

  const cartOverlay = document.getElementById('cart-overlay');
  if (cartOverlay) {
    cartOverlay.addEventListener('click', closeCart);
  }

  document.querySelectorAll('#mobile-menu a').forEach((link) => {
    link.addEventListener('click', () => toggleMobileMenu(false));
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    closeProductModal();
    closeCart();
    toggleMobileMenu(false);
  });

  try {
    if (localStorage.getItem('senacious_cookies') === '1') {
      const banner = document.getElementById('cookie-banner');
      if (banner) banner.hidden = true;
    }
  } catch (error) {
  }
});
