import {
  introTransition,
  pageTransition,
  textTransition,
} from "@/config/transitions";
import type {
  TransitionAnimation,
  TransitionAnimationPair,
  TransitionDirectionalAnimations,
} from "astro";
import { describe, expect, it } from "vitest";

/**
 * Collapses one side of a transition pair to its single animation.
 * @param animation Animation or list of animations declared for one side.
 * @returns The first animation of the side.
 */
function firstAnimation(
  animation: TransitionAnimation | TransitionAnimation[],
): TransitionAnimation {
  return Array.isArray(animation) ? animation[0] : animation;
}

/**
 * Lists both directions of a transition with a readable name.
 * @param transition Transition to inspect.
 * @returns Its forward and backward pairs.
 */
function directions(
  transition: TransitionDirectionalAnimations,
): Array<{ name: string; pair: TransitionAnimationPair }> {
  return [
    { name: "forwards", pair: transition.forwards },
    { name: "backwards", pair: transition.backwards },
  ];
}

describe("transitions config", () => {
  it.each([
    { name: "page", transition: pageTransition },
    { name: "text", transition: textTransition },
    { name: "intro", transition: introTransition },
  ])(
    "keeps the same duration on both sides of the $name transition",
    ({ transition }) => {
      for (const { pair } of directions(transition)) {
        expect(firstAnimation(pair.new).duration).toBe(
          firstAnimation(pair.old).duration,
        );
      }
    },
  );

  it.each([
    { name: "page", transition: pageTransition },
    { name: "text", transition: textTransition },
    { name: "intro", transition: introTransition },
  ])(
    "keeps the same easing on both sides of the $name transition",
    ({ transition }) => {
      for (const { pair } of directions(transition)) {
        expect(firstAnimation(pair.new).easing).toBe(
          firstAnimation(pair.old).easing,
        );
      }
    },
  );

  it("delays the intro entry so it trails the text", () => {
    const text = firstAnimation(textTransition.forwards.new);
    const intro = firstAnimation(introTransition.forwards.new);

    expect(Number.parseFloat(String(intro.delay))).toBeGreaterThan(
      Number.parseFloat(String(text.delay ?? "0")),
    );
  });

  it("applies the same page duration in both directions", () => {
    const [forward, backward] = directions(pageTransition).map(
      ({ pair }) => firstAnimation(pair.new).duration,
    );

    expect(forward).toBe(backward);
  });
});
