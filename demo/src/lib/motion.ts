/**
 * Landing-page motion: Lenis smooth scrolling with GSAP ScrollTrigger reveals,
 * count-ups and a parallax hero grid. Loaded on the home page only and
 * skipped entirely when the visitor prefers reduced motion.
 *
 * Markup hooks:
 * - `data-reveal` — rises into place when scrolled to; with
 *   `data-reveal-stagger` its children rise one after another.
 * - `data-count="27"` — the number counts up from zero (decimals follow the
 *   attribute, e.g. "0.32").
 * - `data-parallax` — drifts slower than the page while the hero scrolls out.
 *
 * Anything already on screen (or scrolled past) when this starts is left as
 * the server rendered it, so nothing blinks out and back in.
 */

const REVEAL = { y: 28, duration: 0.9, stagger: 0.08, ease: 'power3.out' } as const;
/** Where a reveal or count-up starts, as a share of the viewport height. */
const TRIGGER_LINE = 0.88;
/** How long a page opened at a section is kept at it while what is above still takes its height. */
const FOLLOW_SECTION_MS = 4000;
/** How far from its section, as a share of the window's height, a page is the reader's doing. */
const READER_MOVE_SHARE = 0.5;
/** What a reader does to move the page: after one, the page is theirs to place. */
const READER_MOVES = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;
/** GSAP's default lag smoothing, restored on cleanup. */
const DEFAULT_LAG = [500, 33] as const;

/** Wheel and touch over a chart belong to the chart (zoom, pan), not the page. */
function isChartSurface(node: HTMLElement): boolean {
  return node.querySelector?.(':scope > canvas') != null;
}

/** On screen or already scrolled past: animating it now would only blink it. */
function alreadyReached(el: Element): boolean {
  return el.getBoundingClientRect().top < window.innerHeight * TRIGGER_LINE;
}

/** The id of the section an address names (`#lab-title`), or null when it names none. */
export function sectionId(hash: string): string | null {
  const raw = hash.replace(/^#/, '');
  if (raw === '') return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    // An escape cut short names no section.
    return null;
  }
}

/** Where the page is scrolled to, and where a section then is in the document, in pixels. */
export interface PagePlace {
  scroll: number;
  offset: number;
}

/**
 * Whether the page was moved by its reader since the follower left it at
 * `left`. When what is above a section changes height the browser moves the
 * page with it, or leaves the page and the section moves: either way the two
 * differ by little. A page that went further from its section than that
 * (`READER_MOVE_SHARE` of the window) was taken there, by a drag of the
 * scrollbar for one, which no pointer event tells of.
 */
export function readerMovedPage(left: PagePlace | null, now: PagePlace, windowHeight: number): boolean {
  if (left === null) return false;
  const drift = now.scroll - left.scroll - (now.offset - left.offset);
  return Math.abs(drift) > windowHeight * READER_MOVE_SHARE;
}

/** A length of a computed style in pixels, 0 when it is `auto` or not a length. */
function pixels(length: string): number {
  const value = Number.parseFloat(length);
  return Number.isNaN(value) ? 0 : value;
}

/**
 * Where the page is and where `section` is in the document. Read off the page
 * as it is now: the browser moves the page itself when what is above changes
 * height, and the smooth scroller hears of it a frame late.
 */
function placeOf(section: HTMLElement): PagePlace {
  return { scroll: window.scrollY, offset: section.getBoundingClientRect().top + window.scrollY };
}

/**
 * Where the page is scrolled to for `section` to stand below the navigation,
 * with the room the page and the section ask for above it, as the browser
 * places it.
 */
function sectionTop(section: HTMLElement, offset: number): number {
  const room = pixels(getComputedStyle(document.documentElement).scrollPaddingTop) + pixels(getComputedStyle(section).scrollMarginTop);
  return Math.max(0, offset - room);
}

/**
 * Keeps a page opened at a section (`/#lab-title`) at that section while it
 * settles: the charts above it take their heights after the page has scrolled,
 * and the section would be left off screen. It ends when the reader moves the
 * page themselves (an event of theirs, or a page found far from where it was
 * left), after `FOLLOW_SECTION_MS`, or with `signal`. Till then the
 * function it gives takes the page to the section once more, for a move of the
 * page that changed no height.
 */
function followSection(scrollTo: (top: number) => void, signal: AbortSignal): () => void {
  const id = sectionId(window.location.hash);
  const section = id === null ? null : document.getElementById(id);
  if (!section) return () => {};
  const following = new AbortController();
  const stop = () => following.abort();
  let left: PagePlace | null = null;
  const toSection = () => {
    if (following.signal.aborted) return;
    const now = placeOf(section);
    if (readerMovedPage(left, now, window.innerHeight)) {
      stop();
      return;
    }
    scrollTo(sectionTop(section, now.offset));
    left = placeOf(section);
  };
  const sizes = new ResizeObserver(toSection);
  const timer = setTimeout(stop, FOLLOW_SECTION_MS);
  following.signal.addEventListener('abort', () => {
    sizes.disconnect();
    clearTimeout(timer);
  });
  signal.addEventListener('abort', stop, { once: true });
  for (const type of READER_MOVES) window.addEventListener(type, stop, { once: true, passive: true, signal: following.signal });
  toSection();
  // The whole page, not the landing alone: what is above it changes height too.
  sizes.observe(document.body);
  return toSection;
}

export async function initLandingMotion(root: HTMLElement): Promise<() => void> {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};

  const [{ default: Lenis }, { gsap }, { ScrollTrigger }] = await Promise.all([
    import('lenis'),
    import('gsap'),
    import('gsap/ScrollTrigger'),
  ]);
  gsap.registerPlugin(ScrollTrigger);

  const lenis = new Lenis({
    autoRaf: false,
    duration: 1.1,
    anchors: true,
    // Scrollable lists inside the widget (watchlist, menus) scroll natively.
    allowNestedScroll: true,
    prevent: isChartSurface,
  });
  const tick = (time: number) => lenis.raf(time * 1000);
  /** Ends the following of the section the page was opened at. */
  const moves = new AbortController();
  const cleanup = () => {
    moves.abort();
    gsap.ticker.remove(tick);
    gsap.ticker.lagSmoothing(...DEFAULT_LAG);
    lenis.destroy();
  };

  try {
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    lenis.on('scroll', ScrollTrigger.update);

    // A page opened at a section was on its way there when the smooth scroller
    // took the page over, and stopped short: go the rest, before the reveals
    // are set up, so that what is then on screen is left as it is.
    const toSection = followSection((top) => lenis.scrollTo(top, { immediate: true, force: true }), moves.signal);

    const ctx = gsap.context(() => {
      for (const el of gsap.utils.toArray<HTMLElement>('[data-reveal]', root)) {
        if (alreadyReached(el)) continue;
        const targets = el.hasAttribute('data-reveal-stagger') ? Array.from(el.children) : [el];
        gsap.from(targets, {
          y: REVEAL.y,
          opacity: 0,
          duration: REVEAL.duration,
          ease: REVEAL.ease,
          stagger: REVEAL.stagger,
          clearProps: 'transform,opacity',
          scrollTrigger: { trigger: el, start: `top ${TRIGGER_LINE * 100}%`, once: true },
        });
      }

      for (const el of gsap.utils.toArray<HTMLElement>('[data-count]', root)) {
        if (alreadyReached(el)) continue;
        const raw = el.dataset.count ?? '0';
        const target = Number(raw);
        if (!Number.isFinite(target)) continue;
        const decimals = (raw.split('.')[1] ?? '').length;
        // Off screen, so starting at zero is never seen as a jump.
        el.textContent = (0).toFixed(decimals);
        const state = { value: 0 };
        gsap.to(state, {
          value: target,
          duration: 1.4,
          ease: 'power2.out',
          scrollTrigger: { trigger: el, start: `top ${TRIGGER_LINE * 100}%`, once: true },
          onUpdate: () => {
            el.textContent = state.value.toFixed(decimals);
          },
        });
      }

      const parallax = root.querySelector<HTMLElement>('[data-parallax]');
      if (parallax) {
        gsap.to(parallax, {
          yPercent: 22,
          ease: 'none',
          scrollTrigger: { trigger: parallax.parentElement ?? parallax, start: 'top top', end: 'bottom top', scrub: true },
        });
      }
    }, root);

    // Web fonts change heights after first layout: re-measure the triggers.
    // The measuring scrolls the page and puts it back where it had read it.
    void document.fonts?.ready.then(() => {
      ScrollTrigger.refresh();
      toSection();
    });

    return () => {
      ctx.revert();
      cleanup();
    };
  } catch (err) {
    cleanup();
    throw err;
  }
}
