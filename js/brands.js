(function initBrandsPage() {
  const letters = Array.from(document.querySelectorAll('[data-letter]')).filter(
    (element) => element.classList.contains('alphabet__letter')
  );
  const cards = Array.from(document.querySelectorAll('.brand-card[data-letter]'));
  if (letters.length === 0 || cards.length === 0) return;

  let activeLetter = 'ALL';

  function applyLetter() {
    letters.forEach((button) => {
      button.classList.toggle('alphabet__letter--active', button.dataset.letter === activeLetter);
    });
    cards.forEach((card) => {
      card.hidden = activeLetter !== 'ALL' && card.dataset.letter !== activeLetter;
    });
  }

  letters.forEach((button) => {
    button.addEventListener('click', () => {
      activeLetter = button.dataset.letter;
      applyLetter();
    });
  });

  applyLetter();
})();
