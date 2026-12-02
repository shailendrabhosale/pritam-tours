// "Surprise me" (P17): picks a random destination card among those the mood chips show, scrolls to it,
// makes it glow, moves focus to its "Plan this trip" link and announces the pick. The button stays
// hidden without JS, so the page never shows a control that does nothing.
const button = document.querySelector<HTMLButtonElement>('[data-surprise]');
const live = document.querySelector<HTMLElement>('[data-surprise-status]');

if (button) {
  button.hidden = false;
  const smooth = matchMedia('(prefers-reduced-motion: no-preference)').matches;
  let last: Element | null = null;
  button.addEventListener('click', () => {
    const shown = [...document.querySelectorAll<HTMLElement>('#destinations [data-mood]')].filter((c) => c.offsetParent);
    const pool = shown.length > 1 ? shown.filter((c) => c !== last) : shown;
    const card = pool[Math.floor(Math.random() * pool.length)];
    if (!card) return;
    last = card;
    document.querySelectorAll('.is-picked').forEach((c) => c.classList.remove('is-picked'));
    card.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'center' });
    card.classList.add('is-picked');
    card.querySelector<HTMLElement>('[data-cta]')?.focus({ preventScroll: true });
    if (live) live.textContent = `Picked for you: ${card.querySelector('h3')?.textContent?.trim() ?? ''}`;
    setTimeout(() => card.classList.remove('is-picked'), 3200);
  });
}
