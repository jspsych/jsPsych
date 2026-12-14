/**
 * Random orders that satisfy constraints on runs and distances. This is the algorithm behind
 * `jsPsych.randomization.shuffleWithConstraints()`.
 */

import { randomOrderWithoutConflicts } from "./no-repeats-order";
import { MarkovChain, accepts, randomIndex, searchOrder, shuffleInPlace } from "./order-search";

export interface OrderConstraint {
  /** The group that each item belongs to, or -1 for items that the constraint doesn't apply to */
  groups: number[];
  /** How many items of the same group may directly follow each other */
  maxRun: number;
  /** How far apart items of the same group must be, where 1 means that they may be neighbors */
  minDistance: number;
}

/**
 * Draws a random order of the integers 0 to `n - 1` that satisfies all constraints.
 *
 * @returns The order, or `null` if none was found
 */
export function randomOrderWithConstraints(
  n: number,
  constraints: OrderConstraint[],
  maxAttempts: number
): number[] | null {
  // A constraint either limits runs or, if neighbors are ruled out anyway, distances
  const limits = constraints
    .map(({ groups, maxRun, minDistance }) =>
      maxRun === 1 || minDistance > 1
        ? { groups, minDistance: Math.max(2, minDistance), maxRun: Infinity }
        : { groups, minDistance: 1, maxRun }
    )
    .filter(({ minDistance, maxRun }) => minDistance > 1 || maxRun < n);

  if (limits.every(({ minDistance }) => minDistance === 2)) {
    return randomOrderWithoutConflicts(
      n,
      (a, b) => limits.some(({ groups }) => groups[a] !== -1 && groups[a] === groups[b]),
      maxAttempts
    );
  }
  return searchOrder(n, maxAttempts, () => createMarkovChain(n, limits));
}

/**
 * Returns a reason why no order can satisfy the constraint, or `null` if there is no obvious one. An
 * order may still not exist, in particular if there are several constraints.
 */
export function findContradiction({ groups, maxRun, minDistance }: OrderConstraint): string | null {
  const n = groups.length;
  const sizes = new Map<number, number>();
  for (const group of groups) {
    if (group !== -1) sizes.set(group, (sizes.get(group) ?? 0) + 1);
  }
  const largest = Math.max(0, ...sizes.values());
  if (largest === 0) {
    return null;
  }

  // The items of the largest group are separated by the others, with up to `maxRun` in each gap
  if (largest > maxRun * (n - largest + 1)) {
    return `${largest} of ${n} items have the same value, so they can't be kept in runs of at most ${maxRun}`;
  }
  // Each item of the largest groups but the last must be followed by `minDistance - 1` other items
  const nLargest = [...sizes.values()].filter((size) => size === largest).length;
  const needed = (largest - 1) * minDistance + Math.min(nLargest, minDistance);
  if (largest > 1 && needed > n) {
    return `${largest} items have the same value, so at least ${needed} items are needed to keep them ${minDistance} positions apart, but there are only ${n}`;
  }
  return null;
}

/**
 * Creates a Markov chain whose valid states are all equally likely. A state has one violation for
 * each pair of items that are too close to each other, and one for each item by which a run is too
 * long.
 */
function createMarkovChain(n: number, limits: OrderConstraint[]): MarkovChain {
  const order = Array.from({ length: n }, (_, i) => i);
  shuffleInPlace(order);

  // A violation involves at most this many positions after its first one
  const reach = Math.max(
    ...limits.map(({ maxRun, minDistance }) => (maxRun < n ? maxRun : minDistance - 1))
  );

  // The segment that is reversed while a change is being considered
  let reversedFrom = 0;
  let reversedTo = -1;
  const itemAt = (position: number) =>
    order[
      position >= reversedFrom && position <= reversedTo
        ? reversedFrom + reversedTo - position
        : position
    ];

  /** The number of violations that end at position `end` and start from `from` to `to`. */
  const violationsEndingAt = (end: number, from: number, to: number) => {
    let count = 0;
    for (const { groups, maxRun, minDistance } of limits) {
      const group = groups[itemAt(end)];
      if (group === -1) {
        continue;
      }
      if (maxRun < n) {
        // A run that is too long has one violation for each of its parts of length `maxRun + 1`
        const start = end - maxRun;
        if (start < from || start > to) {
          continue;
        }
        let position = end - 1;
        while (position >= start && groups[itemAt(position)] === group) {
          position--;
        }
        if (position < start) count++;
      } else {
        for (let i = Math.max(from, end - minDistance + 1); i <= to && i < end; i++) {
          if (groups[itemAt(i)] === group) count++;
        }
      }
    }
    return count;
  };

  /** The number of violations that include position `i` or `j`, where `i < j`. */
  const violationsIncluding = (i: number, j: number) => {
    let count = 0;
    for (let end = i; end <= i + reach && end < n; end++) {
      count += violationsEndingAt(end, 0, i);
    }
    for (let end = j; end <= j + reach && end < n; end++) {
      // Don't count violations that include both positions twice
      count += violationsEndingAt(end, i + 1, j);
    }
    return count;
  };

  /** The number of violations that include positions on both sides of position `i`'s or `j`'s start. */
  const violationsAcross = (i: number, j: number) => {
    let count = 0;
    for (let end = i; end < i + reach && end < n; end++) {
      count += violationsEndingAt(end, 0, i - 1);
    }
    for (let end = j; end < j + reach && end < n; end++) {
      count += violationsEndingAt(end, i, j - 1);
    }
    return count;
  };

  const swapItems = (penalty: number) => {
    const a = randomIndex(n);
    const b = randomIndex(n);
    if (a === b) {
      return;
    }
    const i = Math.min(a, b);
    const j = Math.max(a, b);
    const before = violationsIncluding(i, j);
    [order[i], order[j]] = [order[j], order[i]];
    if (!accepts(violationsIncluding(i, j) - before, penalty)) {
      [order[i], order[j]] = [order[j], order[i]];
    }
  };

  /** Reversing a segment only changes the violations that extend across one of its ends. */
  const reverseSegment = (penalty: number) => {
    const a = randomIndex(n);
    const b = randomIndex(n);
    let i = Math.min(a, b);
    let j = Math.max(a, b);
    const before = violationsAcross(i, j + 1);
    reversedFrom = i;
    reversedTo = j;
    const after = violationsAcross(i, j + 1);
    reversedTo = -1;
    if (accepts(after - before, penalty)) {
      for (; i < j; i++, j--) {
        [order[i], order[j]] = [order[j], order[i]];
      }
    }
  };

  return {
    step: (penalty) => (Math.random() < 0.5 ? swapItems(penalty) : reverseSegment(penalty)),
    isValid: () => order.every((_, end) => violationsEndingAt(end, 0, n - 1) === 0),
    getOrder: () => order,
  };
}
