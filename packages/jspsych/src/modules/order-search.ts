/**
 * The search for random orders that satisfy constraints, using a Markov chain over all orders (the
 * Metropolis algorithm).
 */

/** Steps the Markov chain takes per item before its state is first used. */
const BURN_IN_SWEEPS = 1000;
/** Steps per item between looks at the chain's state after that. */
const CHECK_SWEEPS = 50;
/** How many times to look for a valid order before an attempt fails. */
const MAX_CHECKS = 400;
/** Violations get more costly each time this many looks in a row have found no valid order. */
const CHECKS_PER_PENALTY = 20;

/**
 * A Markov chain over all orders of some items. For the valid orders to be equally likely, each step
 * must propose a change that is as likely to be proposed as its reverse, and must decide whether to
 * make it with `accepts()`.
 */
export interface MarkovChain {
  step(penalty: number): void;
  isValid(): boolean;
  getOrder(): number[];
}

/**
 * Runs Markov chains until one of them is in a valid state.
 *
 * @param n The number of items
 * @param maxAttempts The number of chains to try
 * @param createChain Creates a chain that starts with a new random order
 * @returns The order, or `null` if no valid one was found
 */
export function searchOrder(
  n: number,
  maxAttempts: number,
  createChain: () => MarkovChain
): number[] | null {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const chain = createChain();
    // With this penalty, the expected number of conflicts between neighbors is about the same for
    // all n
    let penalty = Math.log(n);
    const run = (steps: number) => {
      for (let step = 0; step < steps; step++) {
        chain.step(penalty);
      }
    };

    run(BURN_IN_SWEEPS * n);
    for (let check = 1; check <= MAX_CHECKS; check++) {
      if (chain.isValid()) {
        return chain.getOrder();
      }
      if (check % CHECKS_PER_PENALTY === 0) {
        penalty += 0.5;
      }
      run(CHECK_SWEEPS * n);
    }
  }
  return null;
}

/** Whether to accept a change that adds this many violations. */
export function accepts(added: number, penalty: number) {
  return added <= 0 || Math.random() < Math.exp(-penalty * added);
}

export function randomIndex(length: number) {
  return Math.floor(Math.random() * length);
}

export function shuffleInPlace(array: number[]) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [array[i], array[j]] = [array[j], array[i]];
  }
}
