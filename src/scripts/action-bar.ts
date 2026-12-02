// Sticky mobile bar visibility (D9): visible once the hero has scrolled away, hidden while the form is in view.
// Pages without a hero or form show it straight away. The bar is md:hidden, so desktop never sees it.
const bar = document.querySelector<HTMLElement>('[data-action-bar]');

if (bar) {
  const watched = [document.querySelector('[data-hero]'), document.getElementById('enquiry')].filter(
    (el): el is Element => el !== null,
  );
  const inView = new Set<Element>();
  const update = () => bar.toggleAttribute('data-visible', inView.size === 0);

  if (watched.length === 0 || !('IntersectionObserver' in window)) {
    update();
  } else {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) inView.add(e.target);
        else inView.delete(e.target);
      }
      update();
    });
    watched.forEach((el) => io.observe(el));
  }
}
