(function initQuizPage() {
  const quiz = document.getElementById('quiz');
  if (!quiz) return;

  const questions = Array.from(quiz.querySelectorAll('[data-quiz-question]'));
  const questionsWrap = document.getElementById('quiz-questions');
  const nav = document.getElementById('quiz-nav');
  const resultBox = document.getElementById('quiz-result');
  const backButton = document.getElementById('quiz-back');
  const nextButton = document.getElementById('quiz-next');
  const stepLabel = document.getElementById('quiz-step-label');
  const percentLabel = document.getElementById('quiz-percent');
  const progressBar = document.getElementById('quiz-progress-bar');
  const progressTrack = quiz.querySelector('.quiz__progress');

  if (questions.length === 0) return;

  const PRODUCT_TAGS = {
    'kilian-gggb': ['floral', 'jasmine', 'tuberose', 'soft', 'day', 'evening', 'special', 'feminine', 'sweet'],
    'tomford-cherry': ['sweet', 'cherry', 'almond', 'vanilla', 'loud', 'evening', 'special', 'unisex', 'woody'],
    'roja-scandal': ['floral', 'jasmine', 'musk', 'bergamot', 'medium', 'day', 'office', 'feminine'],
    'xerjoff-ether': ['oriental', 'oud', 'vanilla', 'amber', 'spicy', 'loud', 'evening', 'special', 'unisex', 'woody'],
    'jhag-lustforsun': ['floral', 'jasmine', 'vanilla', 'musk', 'bergamot', 'soft', 'day', 'office', 'feminine', 'sweet'],
    'ojar-halwakiss': ['sweet', 'vanilla', 'saffron', 'amber', 'loud', 'evening', 'special', 'unisex'],
    'byredo-baldafrique': ['woody', 'cedar', 'bergamot', 'musk', 'soft', 'day', 'office', 'unisex', 'fresh'],
    'mfk-baccarat540': ['oriental', 'saffron', 'amber', 'jasmine', 'loud', 'evening', 'special', 'unisex', 'sweet'],
    'lelabo-santal33': ['woody', 'sandal', 'cedar', 'musk', 'medium', 'day', 'office', 'evening', 'unisex'],
    'exnihilo-fleur': ['floral', 'jasmine', 'musk', 'bergamot', 'soft', 'day', 'office', 'evening', 'unisex'],
    'jomalone-woodsage': ['fresh', 'marine', 'musk', 'bergamot', 'soft', 'day', 'office', 'unisex'],
    'creed-aventus': ['woody', 'bergamot', 'musk', 'vanilla', 'medium', 'day', 'office', 'special', 'masculine', 'fresh'],
    'aromabox-niche2026': ['box', 'evening', 'special', 'sweet', 'oud', 'amber'],
    'aromabox-gourmand': ['box', 'sweet', 'vanilla', 'cherry', 'evening', 'special']
  };

  const answers = new Array(questions.length).fill(null);
  let current = 0;

  function answeredCount() {
    return answers.filter(Boolean).length;
  }

  function weightOf(index) {
    return Number(questions[index].dataset.weight) || 1;
  }

  function updateProgress() {
    const percent = Math.round((answeredCount() / questions.length) * 100);
    if (progressBar) progressBar.style.width = percent + '%';
    if (percentLabel) percentLabel.textContent = percent + '%';
    if (stepLabel) stepLabel.textContent = 'Вопрос ' + (current + 1) + ' из ' + questions.length;
    if (progressTrack) progressTrack.setAttribute('aria-valuenow', String(percent));
  }

  function updateNextButton() {
    if (!nextButton) return;
    nextButton.disabled = answers[current] === null;
    nextButton.textContent = current === questions.length - 1 ? 'Показать результат' : 'Далее';
    if (backButton) backButton.hidden = current === 0;
  }

  function showQuestion(index) {
    current = index;
    questions.forEach((question, i) => {
      question.hidden = i !== index;
    });
    updateNextButton();
    updateProgress();
  }

  function selectOption(questionIndex, button) {
    const question = questions[questionIndex];
    question.querySelectorAll('[data-quiz-option]').forEach((option) => {
      const selected = option === button;
      option.classList.toggle('is-selected', selected);
      option.setAttribute('aria-pressed', String(selected));
    });

    const tags = (button.dataset.tags || '')
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);
    answers[questionIndex] = tags.length > 0 ? tags : null;
    updateNextButton();
    updateProgress();
  }

  function pickResult() {
    const wantsBox = (answers[questions.length - 1] || []).includes('box');
    const pool = PRODUCTS.filter((product) =>
      wantsBox ? product.id.indexOf('aromabox-') === 0 : product.id.indexOf('aromabox-') !== 0
    );

    let maxPossible = 0;
    answers.forEach((tags, index) => {
      if (!tags || index === questions.length - 1) return;
      maxPossible += weightOf(index) * tags.length;
    });

    const scored = pool.map((product) => {
      const productTags = PRODUCT_TAGS[product.id] || [];
      let score = 0;
      answers.forEach((tags, index) => {
        if (!tags || index === questions.length - 1) return;
        tags.forEach((tag) => {
          if (productTags.includes(tag)) score += weightOf(index);
        });
      });
      return { product, score };
    });

    scored.sort((a, b) =>
      b.score - a.score ||
      b.product.rating - a.product.rating ||
      b.product.popularScore - a.product.popularScore
    );

    const best = scored[0];
    const ratio = maxPossible > 0 ? best.score / maxPossible : 0;
    const match = Math.max(58, Math.min(99, Math.round(58 + 41 * ratio)));
    return { product: best.product, match };
  }

  function renderResult() {
    const { product, match } = pickResult();
    const notes = product.notes.slice(0, 4).join(' • ');
    const firstSku = product.skus[0];

    resultBox.innerHTML =
      '<div class="quiz-result__card">' +
        '<div class="quiz-result__media">' +
          '<span class="quiz-result__match">Совпадение ' + match + '%</span>' +
          '<img src="' + escapeHtml(product.image) + '" alt="' +
            escapeHtml(product.brand + ' ' + product.name) + '"/>' +
        '</div>' +
        '<div class="quiz-result__body">' +
          '<div class="quiz-result__eyebrow">Ваш аромат</div>' +
          '<div class="quiz-result__brand">' + escapeHtml(product.brand) + '</div>' +
          '<h2 class="quiz-result__name">' + escapeHtml(product.name) + '</h2>' +
          '<p class="quiz-result__notes">' + escapeHtml(notes) + '</p>' +
          '<p class="quiz-result__desc">' + escapeHtml(product.description) + '</p>' +
          '<div class="quiz-result__row">' +
            '<div>' +
              '<div class="quiz-result__price">от ' + formatPrice(firstSku.price) + '</div>' +
              '<div class="quiz-result__hint">' + escapeHtml(firstSku.vol) + '</div>' +
            '</div>' +
            '<button class="quiz-result__fav" type="button" data-fav="' + escapeHtml(product.id) +
              '" aria-label="Добавить в избранное" aria-pressed="false">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>' +
            '</button>' +
          '</div>' +
          '<div class="quiz-result__actions">' +
            '<button class="button button--dark" type="button" data-product-open="' +
              escapeHtml(product.id) + '">Открыть карточку</button>' +
            '<a class="button button--outline" href="catalog.html">Смотреть каталог</a>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="quiz-result__footer">' +
        '<button class="button button--ghost" type="button" data-quiz-restart>Пройти тест заново</button>' +
      '</div>';

    questionsWrap.hidden = true;
    nav.hidden = true;
    resultBox.hidden = false;

    if (stepLabel) stepLabel.textContent = 'Результат подбора';
    if (percentLabel) percentLabel.textContent = '100%';
    if (progressBar) progressBar.style.width = '100%';
    if (progressTrack) progressTrack.setAttribute('aria-valuenow', '100');

    if (typeof syncFavoriteButtons === 'function') syncFavoriteButtons();
    if (typeof syncStateLinks === 'function') syncStateLinks();

    const top = resultBox.getBoundingClientRect().top + window.pageYOffset - 90;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }

  function restart() {
    answers.fill(null);
    questions.forEach((question) => {
      question.querySelectorAll('[data-quiz-option]').forEach((option) => {
        option.classList.remove('is-selected');
        option.setAttribute('aria-pressed', 'false');
      });
    });
    resultBox.hidden = true;
    resultBox.innerHTML = '';
    questionsWrap.hidden = false;
    nav.hidden = false;
    showQuestion(0);
  }

  questions.forEach((question, questionIndex) => {
    question.querySelectorAll('[data-quiz-option]').forEach((button) => {
      button.addEventListener('click', () => selectOption(questionIndex, button));
    });
  });

  if (backButton) {
    backButton.addEventListener('click', () => {
      if (current > 0) showQuestion(current - 1);
    });
  }

  if (nextButton) {
    nextButton.addEventListener('click', () => {
      if (answers[current] === null) return;
      if (current === questions.length - 1) {
        renderResult();
      } else {
        showQuestion(current + 1);
      }
    });
  }

  resultBox.addEventListener('click', (event) => {
    if (event.target.closest('[data-quiz-restart]')) restart();
  });

  showQuestion(0);
})();
