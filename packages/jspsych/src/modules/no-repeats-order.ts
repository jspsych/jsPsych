/**
 * Random orders in which no two neighbors conflict. This is the algorithm behind
 * `jsPsych.randomization.shuffleNoRepeats()`.
 *
 * There are two cases:
 *
 * - If "conflicts with" sorts the items into groups (conflicting means being in the same group, as
 *   with any ordinary notion of equality), every valid order is counted and one is drawn directly,
 *   so all valid orders are equally likely.
 * - Otherwise (e.g., "shares a color OR a word"), counting valid orders is intractable in general.
 *   Instead, a Markov chain whose valid states are all equally likely is run until it has mixed, so
 *   the valid orders are approximately equally likely.
 */

/** Steps the Markov chain takes per item before its state is first used. */
const BURN_IN_SWEEPS = 1000;
/** Steps per item between looks at the chain's state after that. */
const CHECK_SWEEPS = 50;
/** How many times to look for a valid order before an attempt fails. */
const MAX_CHECKS = 400;
/** Conflicts get more costly each time this many looks in a row have found no valid order. */
const CHECKS_PER_PENALTY = 20;

/**
 * Draws a random order of the integers 0 to `n - 1` in which `conflicts(a, b)` is false for each `a`
 * that is directly followed by `b`.
 *
 * @param maxAttempts How many times to run the Markov chain, each time from a new random order, until
 * it finds a valid order. Has no effect if the conflicts form groups, where one attempt is enough.
 * @returns The order, or `null` if there is none (or, for conflicts that don't form groups, if none
 * was found).
 */
export function randomOrderWithoutConflicts(
  n: number,
  conflicts: (a: number, b: number) => boolean,
  maxAttempts: number
): number[] | null {
  const matrix = new Uint8Array(n * n);
  for (let a = 0; a < n; a++) {
    for (let b = 0; b < n; b++) {
      matrix[a * n + b] = a === b || conflicts(a, b) ? 1 : 0;
    }
  }

  const groups = findGroups(n, matrix);
  if (groups) {
    return sampleGroupedOrder(groups);
  }
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const order = sampleOrderByMarkovChain(n, matrix);
    if (order) {
      return order;
    }
  }
  return null;
}

/** The groups that the conflicts sort the items into, or `null` if they don't form groups. */
function findGroups(n: number, matrix: Uint8Array): number[][] | null {
  const groups: number[][] = [];
  const groupOf: number[] = [];
  for (let a = 0; a < n; a++) {
    // Items are their own conflict, so the search always ends at `a` or earlier
    let first = 0;
    while (!matrix[a * n + first]) {
      first++;
    }
    if (first === a) {
      groups.push([]);
    }
    groupOf[a] = first === a ? groups.length - 1 : groupOf[first];
    groups[groupOf[a]].push(a);
  }

  for (let a = 0; a < n; a++) {
    for (let b = 0; b < n; b++) {
      if ((matrix[a * n + b] === 1) !== (groupOf[a] === groupOf[b])) {
        return null;
      }
    }
  }
  return groups;
}

/**
 * Draws uniformly from the orders in which no two neighbors belong to the same group.
 *
 * An arrangement is built by inserting one group at a time. Say the arrangement has `length` items
 * and `repeats` pairs of neighbors from the same group. A new group of `size` items is split into
 * `runs` runs, which go into different gaps. `filled` of them go into the gaps between repeats,
 * which removes those repeats, while the new group adds `size - runs` repeats of its own. The number
 * of ways to do this is a product of binomial coefficients, so the arrangements that reach each
 * number of repeats can be counted going forward through the groups. Drawing the steps in proportion
 * to these counts, going backward from zero repeats, makes every valid arrangement equally likely.
 */
function sampleGroupedOrder(groups: number[][]): number[] | null {
  const bySize = [...groups].sort((a, b) => b.length - a.length);
  const sizes = bySize.map((group) => group.length);
  const n = sizes.reduce((sum, size) => sum + size, 0);

  // The counts are too large for floating point numbers, so their logarithms are used
  const logFactorial = [0];
  for (let i = 1; i <= n + 1; i++) {
    logFactorial.push(logFactorial[i - 1] + Math.log(i));
  }
  const logChoose = (total: number, chosen: number) =>
    chosen < 0 || chosen > total
      ? -Infinity
      : logFactorial[total] - logFactorial[chosen] - logFactorial[total - chosen];

  /** Calls `visit` for each way to get to `repeats` repeats by inserting group `i`. */
  const forEachStep = (
    i: number,
    length: number,
    repeats: number,
    visit: (step: { before: number; runs: number; filled: number }, logCount: number) => void
  ) => {
    const size = sizes[i];
    for (let before = 0; before < logCounts[i].length; before++) {
      if (logCounts[i][before] === -Infinity) {
        continue;
      }
      for (let runs = 1; runs <= size; runs++) {
        const filled = before + size - runs - repeats;
        const logCount =
          logCounts[i][before] +
          logChoose(size - 1, runs - 1) +
          logChoose(before, filled) +
          logChoose(length + 1 - before, runs - filled);
        if (logCount > -Infinity) {
          visit({ before, runs, filled }, logCount);
        }
      }
    }
  };

  // logCounts[i][r] is the log of the number of arrangements of the first i groups with r repeats
  const logCounts: number[][] = [[0]];
  const lengths = [0];
  for (let i = 0; i < sizes.length; i++) {
    lengths.push(lengths[i] + sizes[i]);
    // Each item that is still to come can remove at most one repeat
    const maxRepeats = Math.min(lengths[i + 1] - 1, n - lengths[i + 1]);
    const row: number[] = [];
    for (let repeats = 0; repeats <= maxRepeats; repeats++) {
      let max = -Infinity;
      let sum = 0; // of the counts, relative to exp(max)
      forEachStep(i, lengths[i], repeats, (_, logCount) => {
        if (logCount > max) {
          sum = sum * Math.exp(max - logCount) + 1;
          max = logCount;
        } else {
          sum += Math.exp(logCount - max);
        }
      });
      row.push(max + Math.log(sum));
    }
    logCounts.push(row);
  }

  if (n > 0 && logCounts[sizes.length][0] === -Infinity) {
    return null;
  }

  // Draw the steps, last group first
  const steps: { runs: number; filled: number }[] = [];
  let repeats = 0;
  for (let i = sizes.length - 1; i >= 0; i--) {
    const total = logCounts[i + 1][repeats];
    let remaining = Math.random();
    let chosen: { before: number; runs: number; filled: number };
    forEachStep(i, lengths[i], repeats, (step, logCount) => {
      // If rounding errors leave a remainder after the last step, the last step is used
      if (remaining >= 0) {
        chosen = step;
        remaining -= Math.exp(logCount - total);
      }
    });
    steps[i] = chosen;
    repeats = chosen.before;
  }

  // Carry out the steps
  let arrangement: number[] = [];
  for (let i = 0; i < sizes.length; i++) {
    const { runs, filled } = steps[i];
    const repeatGaps: number[] = [];
    const otherGaps: number[] = [];
    for (let gap = 0; gap <= arrangement.length; gap++) {
      const isRepeat =
        gap > 0 && gap < arrangement.length && arrangement[gap - 1] === arrangement[gap];
      (isRepeat ? repeatGaps : otherGaps).push(gap);
    }
    const gaps = new Set([
      ...randomSubset(repeatGaps, filled),
      ...randomSubset(otherGaps, runs - filled),
    ]);
    // Cutting the group's items at `runs - 1` places makes every split equally likely
    const cuts = randomSubset(
      Array.from({ length: sizes[i] - 1 }, (_, k) => k + 1),
      runs - 1
    );
    const bounds = [0, ...cuts, sizes[i]];

    const next: number[] = [];
    let run = 0;
    for (let gap = 0; gap <= arrangement.length; gap++) {
      if (gaps.has(gap)) {
        for (let k = bounds[run]; k < bounds[run + 1]; k++) {
          next.push(i);
        }
        run++;
      }
      if (gap < arrangement.length) {
        next.push(arrangement[gap]);
      }
    }
    arrangement = next;
  }

  // Fill each group's places with its items in a random order
  const items = bySize.map((group) => {
    const order = [...group];
    shuffleInPlace(order);
    return order;
  });
  return arrangement.map((group) => items[group].pop());
}

/**
 * Runs a Markov chain over all orders (the Metropolis algorithm). Each step proposes a change that is
 * as likely to be proposed as its reverse, and changes that add conflicts are accepted less often.
 * Orders with the same number of conflicts are equally likely in the long run, so a conflict-free
 * state is an equally likely pick among all valid orders. Allowing conflicts along the way lets the
 * chain get from any valid order to any other.
 */
function sampleOrderByMarkovChain(n: number, matrix: Uint8Array): number[] | null {
  let order = Array.from({ length: n }, (_, i) => i);
  shuffleInPlace(order);

  let isSymmetric = true;
  for (let a = 0; a < n; a++) {
    for (let b = 0; b < a; b++) {
      isSymmetric &&= matrix[a * n + b] === matrix[b * n + a];
    }
  }

  /** Whether the item at position `i` conflicts with the item at `j` when directly preceding it. */
  const conflict = (i: number, j: number) =>
    i >= 0 && j < n ? matrix[order[i] * n + order[j]] : 0;

  // With this penalty, the expected number of conflicts is about the same for all n
  let penalty = Math.log(n);
  const accept = (added: number) => added <= 0 || Math.random() < Math.exp(-penalty * added);

  /** Proposes to swap two items. */
  const swapItems = () => {
    const i = randomIndex(n);
    const j = randomIndex(n);
    const conflictsAround = () =>
      conflict(i - 1, i) +
      conflict(i, i + 1) +
      // Don't count the pair twice if the items are neighbors
      (j - 1 === i ? 0 : conflict(j - 1, j)) +
      (j + 1 === i ? 0 : conflict(j, j + 1));
    const before = conflictsAround();
    [order[i], order[j]] = [order[j], order[i]];
    if (!accept(conflictsAround() - before)) {
      [order[i], order[j]] = [order[j], order[i]];
    }
  };

  /**
   * Proposes to reverse a segment. This only changes which items are neighbors at the segment's two
   * ends, so it often works when every swap would add conflicts.
   */
  const reverseSegment = () => {
    const a = randomIndex(n);
    const b = randomIndex(n);
    let i = Math.min(a, b);
    let j = Math.max(a, b);
    const before = conflict(i - 1, i) + conflict(j, j + 1);
    if (accept(conflict(i - 1, j) + conflict(i, j + 1) - before)) {
      for (; i < j; i++, j--) {
        [order[i], order[j]] = [order[j], order[i]];
      }
    }
  };

  /**
   * Proposes to swap two adjacent segments. This is the counterpart of `reverseSegment()` for
   * conflicts that depend on which item comes first, where reversing could add conflicts anywhere in
   * the segment.
   */
  const swapSegments = () => {
    const [i, j, k] = [randomIndex(n + 1), randomIndex(n + 1), randomIndex(n + 1)].sort(
      (a, b) => a - b
    );
    if (i === j || j === k) {
      return;
    }
    const before = conflict(i - 1, i) + conflict(j - 1, j) + conflict(k - 1, k);
    if (accept(conflict(i - 1, j) + conflict(k - 1, i) + conflict(j - 1, k) - before)) {
      order = [...order.slice(0, i), ...order.slice(j, k), ...order.slice(i, j), ...order.slice(k)];
    }
  };

  const run = (steps: number) => {
    for (let step = 0; step < steps; step++) {
      if (Math.random() < 0.5) {
        swapItems();
      } else if (isSymmetric) {
        reverseSegment();
      } else {
        swapSegments();
      }
    }
  };

  run(BURN_IN_SWEEPS * n);
  for (let check = 1; check <= MAX_CHECKS; check++) {
    if (order.every((_, i) => conflict(i, i + 1) === 0)) {
      return order;
    }
    if (check % CHECKS_PER_PENALTY === 0) {
      penalty += 0.5;
    }
    run(CHECK_SWEEPS * n);
  }
  return null;
}

function randomIndex(length: number) {
  return Math.floor(Math.random() * length);
}

/** Draws `size` of the items, keeping them in their original order. */
function randomSubset(items: number[], size: number) {
  const subset: number[] = [];
  items.forEach((item, i) => {
    if (Math.random() * (items.length - i) < size - subset.length) {
      subset.push(item);
    }
  });
  return subset;
}

function shuffleInPlace(array: number[]) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [array[i], array[j]] = [array[j], array[i]];
  }
}
