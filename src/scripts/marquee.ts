/**
 * Brand marquee speed. The loop itself is a CSS animation, so it runs without this script;
 * this drives the loop's playback rate through a spring. Scrolling quickens it in proportion
 * to scroll velocity, and the pointer slows it to a crawl rather than freezing it, so a logo
 * is easy to click and nothing stops dead.
 */
import { hover, motionValue, scroll, springValue } from 'motion';

const CRAWL = 0.08;
/** Scroll velocity (px/s) that doubles the speed. */
const VELOCITY_PER_STEP = 450;
const MAX_RATE = 6;

export function initMarquee(root: HTMLElement) {
  const track = root.querySelector<HTMLElement>('.marquee__track');
  // Under reduced motion the CSS animation is removed, so there is nothing to drive.
  const loop = track?.getAnimations().find((a) => a instanceof CSSAnimation);
  if (!loop) return;
  root.dataset.enhanced = '';

  const target = motionValue(1);
  const rate = springValue(target, { stiffness: 80, damping: 20 });
  rate.on('change', (v) => loop.updatePlaybackRate(Math.max(v, 0.02)));

  let boost = 1;
  let hovering = false;
  let settle = 0;
  const update = () => target.set(hovering ? CRAWL : boost);

  scroll((_progress: number, info: { y: { velocity: number } }) => {
    boost = Math.min(1 + Math.abs(info.y.velocity) / VELOCITY_PER_STEP, MAX_RATE);
    update();
    // Scroll events stop when scrolling does; ease back once they have.
    window.clearTimeout(settle);
    settle = window.setTimeout(() => { boost = 1; update(); }, 160);
  });

  hover(root, () => {
    hovering = true;
    update();
    return () => { hovering = false; update(); };
  });
}
