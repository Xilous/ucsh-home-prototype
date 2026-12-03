/**
 * Typewriter headline: one phrase of a heading is retyped into other words and back, as if by
 * someone at a keyboard, resting on the original between rounds. The Security hero uses it:
 * its "peace of mind" visits what clients come to the division for.
 *
 * Each round types three of the words, then returns to the resting phrase and holds it. The
 * words are picked at random, but a word one round left out is always in the next, and no
 * round opens on the word the last one opened on.
 *
 * Every change is quick: deleting and typing together take under a second (CHANGE_MAX), so
 * nobody waits on a word. Within that, the rhythm is a person's: a deliberate first backspace
 * and then a held key's repeat, a beat before typing anew, slower first letters and spaces,
 * the odd hesitation. Deleting stops where the old and new words part ("peace of mind" to
 * "products" keeps the "p"). Each change is one Motion animation over a step index, with its
 * keystrokes as keyframe times, so the frame loop keeps the timing exact, and every wait can
 * be paused: the typing holds still while the heading is out of view.
 *
 * The heading's text never changes for screen readers or search engines: the typed copy is
 * aria-hidden beside a visually hidden copy of the phrase. Every word is also laid out,
 * invisibly, in the same grid cell as the typed one, so the heading is always as tall as its
 * tallest word and nothing below it moves while it types (global.css, .typer).
 *
 * Starts once the heading's split-word entrance has settled. Without motion the heading keeps
 * its text, and turning reduced motion on mid-round puts the phrase back.
 */
import { animate, inView, scopeMotion, type AnimationPlaybackControlsWithThen } from 'motion';

/** Words typed before each return to the resting phrase. */
const PER_ROUND = 3;
/** The longest a change of word may take, in seconds, deleting and typing together. */
const CHANGE_MAX = 0.85;

const rand = (min: number, max: number) => min + Math.random() * (max - min);

function shuffle<T>(items: T[]): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Seconds before a key lands, given the character before it. */
function keyTime(prev: string, char: string) {
  let t = rand(0.045, 0.085);
  if (char === ' ') t *= 1.4;
  else if (prev === '' || prev === ' ') t *= 1.6;
  if (Math.random() < 0.05) t += rand(0.08, 0.15);
  return t;
}

/** Seconds before the nth backspace: a deliberate first press, then a held key's repeat. */
const backTime = (n: number) => (n === 0 ? 0.14 : n === 1 ? 0.07 : rand(0.028, 0.04));

/**
 * The keystrokes from one text to another, each with the moment it lands, scaled down as a
 * whole when they would take longer than CHANGE_MAX, so a long word types faster rather than
 * making anyone wait.
 */
function plan(from: string, to: string) {
  let same = 0;
  while (same < from.length && same < to.length && from[same] === to[same]) same++;
  const steps: { gap: number; text: string }[] = [];
  for (let n = 0, text = from; text.length > same; n++) {
    text = text.slice(0, -1);
    steps.push({ gap: backTime(n), text });
  }
  for (let text = to.slice(0, same); text.length < to.length;) {
    const next = to[text.length];
    // A beat between deleting and typing anew.
    const beat = text.length === same && steps.length ? rand(0.08, 0.14) : 0;
    steps.push({ gap: beat + keyTime(text.slice(-1), next), text: (text += next) });
  }
  const total = steps.reduce((sum, s) => sum + s.gap, 0);
  const scale = Math.min(1, CHANGE_MAX / total);
  let at = 0;
  return {
    duration: total * scale,
    keys: steps.map((s) => ({ at: (at += s.gap * scale), text: s.text })),
  };
}

/** The next round: a word left out last time comes first in line, and the opener changes. */
function nextRound(words: string[], last: string[]) {
  const skipped = shuffle(words.filter((w) => !last.includes(w)));
  const repeats = shuffle(words.filter((w) => last.includes(w)));
  const round = shuffle([...skipped, ...repeats].slice(0, PER_ROUND));
  if (round.length > 1 && round[0] === last[0]) round.push(round.shift()!);
  return round;
}

/** Thrown through the loop to end it when the scope stops. */
const STOPPED = Symbol('stopped');

const make = (cls: string, text = '') => {
  const el = document.createElement('span');
  el.className = cls;
  el.textContent = text;
  return el;
};

export function initTyper(heading: HTMLElement) {
  const phrase = heading.querySelector<HTMLElement>('[data-typer-phrase]');
  const words = JSON.parse(heading.dataset.typer || '[]') as string[];
  // Read before anything changes: split words leave their spacing as plain text.
  const rest = phrase?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  if (!phrase || !rest || !words.length) return;

  scopeMotion(() => {
    if (!document.documentElement.classList.contains('motion')) return;

    let alive = true;
    let visible = false;
    let current: AnimationPlaybackControlsWithThen | null = null;
    let abort = () => {};
    const aborted = new Promise<void>((resolve) => { abort = resolve; });
    let text: HTMLElement | null = null;
    let caret: HTMLElement | null = null;
    let shown = rest;

    const setState = (state: 'idle' | 'typing') => { phrase.dataset.state = state; };

    /** Plays one step of the loop, held while the heading is out of view. */
    const run = async (controls: AnimationPlaybackControlsWithThen) => {
      current = controls;
      if (!visible) controls.pause();
      await Promise.race([controls, aborted]);
      current = null;
      if (!alive) throw STOPPED;
    };

    const hold = (seconds: number) => run(animate(0, 1, { duration: seconds, ease: 'linear' }));

    const render = (value: string) => {
      if (value === shown) return;
      shown = value;
      text!.textContent = value;
    };

    const typeTo = async (to: string) => {
      if (to === shown) return;
      const { duration, keys } = plan(shown, to);
      const from = shown;
      setState('typing');
      // The index climbs one step per keystroke, reaching step i at the moment key i lands.
      await run(animate(0, [0, ...keys.map((_, i) => i + 1)], {
        duration,
        times: [0, ...keys.map((k) => k.at / duration)],
        ease: 'linear',
        onUpdate: (v) => {
          const i = Math.floor(v + 1e-6);
          render(i > 0 ? keys[i - 1].text : from);
        },
      }));
      render(to);
      setState('idle');
    };

    const loop = async () => {
      setState('idle');
      animate(caret!, { opacity: [0, 1], transform: ['scaleY(0)', 'scaleY(1)'] }, { duration: 0.35, ease: [0.22, 1, 0.36, 1] });
      await hold(1.2);
      let round: string[] = [];
      for (;;) {
        round = nextRound(words, round);
        for (const word of round) {
          await typeTo(word);
          await hold(rand(1.4, 1.8));
        }
        await typeTo(rest);
        await hold(rand(3, 3.8));
      }
    };

    /** Swaps the split words of the phrase for the typed copy, its caret and the sizers. */
    const start = () => {
      const stack = make('typer__stack');
      const line = make('typer__line');
      text = make('typer__text', rest);
      caret = make('typer__caret');
      line.append(text, caret);
      stack.append(line, ...[rest, ...words].map((w) => make('typer__ghost', w)));
      stack.setAttribute('aria-hidden', 'true');
      phrase.replaceChildren(make('visually-hidden', rest), stack);
      loop().catch((err) => { if (err !== STOPPED) throw err; });
    };

    const settled = new MutationObserver(() => {
      if (!heading.hasAttribute('data-settled')) return;
      settled.disconnect();
      if (alive) start();
    });
    if (heading.hasAttribute('data-settled')) start();
    else settled.observe(heading, { attributes: true, attributeFilter: ['data-settled'] });

    const stopWatching = inView(heading, () => {
      visible = true;
      current?.play();
      return () => {
        visible = false;
        current?.pause();
      };
    });

    return () => {
      alive = false;
      settled.disconnect();
      stopWatching();
      current?.stop();
      abort();
      if (text) phrase.replaceChildren(rest);
      delete phrase.dataset.state;
    };
  }, { matchMedia: 'motion' });
}
