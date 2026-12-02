// Scroll-in reveal for `.reveal` elements (global.css). Opt-in: nothing is hidden unless this runs,
// IntersectionObserver exists and the visitor has not asked for reduced motion.
const els = [...document.querySelectorAll<HTMLElement>('.reveal, .reveal-title')];

if (els.length && 'IntersectionObserver' in window && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  // Anything already on screen stays visible, so there is no flash on load.
  for (const el of els) if (el.getBoundingClientRect().top < innerHeight) el.classList.add('is-in');
  document.documentElement.setAttribute('data-reveal', '');
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      }
    },
    { rootMargin: '0px 0px -8% 0px' },
  );
  for (const el of els) if (!el.classList.contains('is-in')) io.observe(el);
}
