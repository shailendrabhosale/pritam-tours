// Real-time pointer motion (global.css "Motion system"): hero parallax (--px/--py), 3D card tilt
// (--tx/--ty on [data-tilt]) and magnetic buttons (--mx/--my on [data-magnetic]).
// Mouse/trackpad only, and never under reduced motion. Sets CSS custom properties through the CSSOM,
// which the CSP allows (no style attributes in markup). One rAF per frame at most.
if (matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) {
  const track = (el: HTMLElement, onMove: (x: number, y: number, r: DOMRect) => [string, string][]) => {
    let frame = 0;
    let last: PointerEvent | null = null;
    const apply = (pairs: [string, string][]) => pairs.forEach(([k, v]) => el.style.setProperty(k, v));
    el.addEventListener('pointermove', (e) => {
      last = e;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!last) return;
        const r = el.getBoundingClientRect();
        apply(onMove(((last.clientX - r.left) / r.width) * 2 - 1, ((last.clientY - r.top) / r.height) * 2 - 1, r));
      });
    });
    el.addEventListener('pointerleave', () => {
      last = null;
      apply(onMove(0, 0, el.getBoundingClientRect()).map(([k]) => [k, '0']));
    });
  };
  const f = (n: number) => n.toFixed(3);

  const hero = document.querySelector<HTMLElement>('[data-hero]');
  if (hero) track(hero, (x, y) => [['--px', f(x)], ['--py', f(y)]]);
  document.querySelectorAll<HTMLElement>('[data-tilt]').forEach((el) => track(el, (x, y) => [['--tx', f(x)], ['--ty', f(y)]]));
  document
    .querySelectorAll<HTMLElement>('[data-magnetic]')
    .forEach((el) => track(el, (x, y, r) => [['--mx', f(x * r.width * 0.12)], ['--my', f(y * r.height * 0.25)]]));
}
