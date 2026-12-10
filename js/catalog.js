(function initCatalogPage() {
  const grid = document.getElementById('catalog-grid');
  if (!grid) return;

  const cards = Array.from(grid.querySelectorAll('.product-card'));
  const tabs = Array.from(document.querySelectorAll('[data-category-tab]'));
  const chips = Array.from(document.querySelectorAll('.filter-chip[data-filter]'));
  const checkboxes = Array.from(document.querySelectorAll('.filter-check input[data-filter]'));
  const sortSelect = document.getElementById('catalog-sort');
  const priceRange = document.getElementById('price-range');
  const priceValue = document.getElementById('price-value');
  const emptyState = document.getElementById('catalog-empty');
  const countLabel = document.getElementById('catalog-count');
  const filtersPanel = document.getElementById('catalog-filters');
  const filtersToggle = document.querySelector('[data-filters-toggle]');

  const SMALL_VOLUMES = ['1.5 мл', '5 мл', '10 мл'];

  const filters = {
    category: 'Все',
    brands: [],
    genders: [],
    notes: [],
    families: [],
    volumes: [],
    concentrations: [],
    maxPrice: 40000,
    sort: 'popular'
  };

  const params = new URLSearchParams(window.location.search);
  if (params.get('category')) filters.category = params.get('category');
  if (params.get('brand')) filters.brands = [params.get('brand')];
  if (params.get('family')) filters.families = [params.get('family')];
  if (params.get('note')) filters.notes = [params.get('note')];

  function toggleValue(list, value) {
    const index = list.indexOf(value);
    if (index === -1) {
      list.push(value);
    } else {
      list.splice(index, 1);
    }
  }

  function matchesCategory(card) {
    const category = filters.category;
    if (category === 'Все') return true;
    if (category === 'Женская') {
      return card.dataset.gender === 'Женский' || card.dataset.category === 'Женская';
    }
    if (category === 'Мужская') {
      return card.dataset.gender === 'Мужской' || card.dataset.category === 'Мужская';
    }
    if (category === 'Отливанты') {
      return card.dataset.smallVolumes === 'true';
    }
    return card.dataset.category === category;
  }

  function matchesCard(card) {
    if (!matchesCategory(card)) return false;

    if (filters.brands.length > 0 && !filters.brands.includes(card.dataset.brand)) return false;
    if (filters.genders.length > 0 && !filters.genders.includes(card.dataset.gender)) return false;
    if (filters.families.length > 0 && !filters.families.includes(card.dataset.family)) return false;
    if (filters.concentrations.length > 0 && !filters.concentrations.includes(card.dataset.concentration)) {
      return false;
    }

    const notes = (card.dataset.notes || '').split('|');
    if (filters.notes.length > 0 && !filters.notes.some((note) => notes.includes(note))) return false;

    const volumes = (card.dataset.volumes || '').split('|');
    if (filters.volumes.length > 0 && !filters.volumes.some((volume) => volumes.includes(volume))) {
      return false;
    }

    const price = Number(card.dataset.price || 0);
    if (price > filters.maxPrice) return false;

    return true;
  }

  function sortCards(list) {
    const sorted = list.slice();
    if (filters.sort === 'price_asc') {
      sorted.sort((a, b) => Number(a.dataset.price) - Number(b.dataset.price));
    } else if (filters.sort === 'price_desc') {
      sorted.sort((a, b) => Number(b.dataset.price) - Number(a.dataset.price));
    } else if (filters.sort === 'rating') {
      sorted.sort((a, b) => Number(b.dataset.rating) - Number(a.dataset.rating));
    } else {
      sorted.sort((a, b) => Number(b.dataset.popular) - Number(a.dataset.popular));
    }
    return sorted;
  }

  function syncControls() {
    tabs.forEach((tab) => {
      tab.classList.toggle('tab--active', tab.dataset.categoryTab === filters.category);
    });

    chips.forEach((chip) => {
      const list = filters[chip.dataset.filter];
      const active = Array.isArray(list) && list.includes(chip.dataset.value);
      chip.classList.toggle('filter-chip--active', Boolean(active));
    });

    checkboxes.forEach((input) => {
      const list = filters[input.dataset.filter];
      input.checked = Array.isArray(list) && list.includes(input.value);
    });

    if (sortSelect) sortSelect.value = filters.sort;
    if (priceRange) priceRange.value = String(filters.maxPrice);
    if (priceValue) priceValue.textContent = formatPrice(filters.maxPrice);
  }

  function applyFilters() {
    const visible = [];

    cards.forEach((card) => {
      const matches = matchesCard(card);
      card.hidden = !matches;
      if (matches) visible.push(card);
    });

    sortCards(visible).forEach((card) => grid.appendChild(card));

    if (countLabel) countLabel.textContent = String(visible.length);
    if (emptyState) emptyState.hidden = visible.length > 0;
    grid.hidden = visible.length === 0;
    syncControls();
  }

  function resetFilters() {
    filters.category = 'Все';
    filters.brands = [];
    filters.genders = [];
    filters.notes = [];
    filters.families = [];
    filters.volumes = [];
    filters.concentrations = [];
    filters.maxPrice = 40000;
    filters.sort = 'popular';
    applyFilters();
  }

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      filters.category = tab.dataset.categoryTab;
      applyFilters();
    });
  });

  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      toggleValue(filters[chip.dataset.filter], chip.dataset.value);
      applyFilters();
    });
  });

  checkboxes.forEach((input) => {
    input.addEventListener('change', () => {
      toggleValue(filters[input.dataset.filter], input.value);
      applyFilters();
    });
  });

  if (sortSelect) {
    sortSelect.addEventListener('change', () => {
      filters.sort = sortSelect.value;
      applyFilters();
    });
  }

  if (priceRange) {
    priceRange.addEventListener('input', () => {
      filters.maxPrice = Number(priceRange.value);
      if (priceValue) priceValue.textContent = formatPrice(filters.maxPrice);
      applyFilters();
    });
  }

  document.querySelectorAll('[data-filters-reset]').forEach((button) => {
    button.addEventListener('click', resetFilters);
  });

  if (filtersToggle && filtersPanel) {
    filtersToggle.addEventListener('click', () => {
      filtersPanel.classList.toggle('filters--open');
    });
  }

  applyFilters();
})();
