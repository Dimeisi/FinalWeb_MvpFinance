// =====================================================================
// faq.js — E4 · Accordion
// Clicking a question shows its answer and hides the others.
// =====================================================================

const faqItems = document.querySelectorAll('.faq-item');

function openFaqItem(itemToOpen) {
  faqItems.forEach((item) => {
    // Open the clicked one (or close it if it was already open); close all others
    const open = item === itemToOpen && !item.classList.contains('open');
    item.classList.toggle('open', open);
    item.querySelector('.faq-question').setAttribute('aria-expanded', String(open));
  });
}

faqItems.forEach((item) => {
  item.querySelector('.faq-question').addEventListener('click', () => openFaqItem(item));
});
