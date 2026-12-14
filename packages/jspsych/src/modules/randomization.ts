import rw from "random-words";
import seedrandom from "seedrandom/lib/alea.js";

import {
  OrderConstraint,
  findContradiction,
  randomOrderWithConstraints,
} from "./constrained-order";
import { randomOrderWithoutConflicts } from "./no-repeats-order";

/** How many samples `sampleExGaussian()` draws in search of a positive one before giving up. */
const MAX_POSITIVE_TRIES = 100000;

/** Describes an invalid argument for an error message. */
function describe(value: unknown) {
  if (typeof value === "string") return JSON.stringify(value);
  if (Array.isArray(value)) return "an array";
  return typeof value === "object" && value !== null ? "an object" : String(value);
}

function assertArray(value: unknown, name: string, method: string): asserts value is any[] {
  if (!Array.isArray(value)) {
    throw new TypeError(`${method}(): ${name} must be an array, but got ${describe(value)}.`);
  }
}

function assertCount(value: unknown, name: string, method: string): asserts value is number {
  if (!Number.isSafeInteger(value) || (value as number) < 0) {
    throw new RangeError(
      `${method}(): ${name} must be a non-negative integer, but got ${describe(value)}.`
    );
  }
}

function assertPositive(value: unknown, name: string, method: string): asserts value is number {
  if (!Number.isSafeInteger(value) || (value as number) < 1) {
    throw new RangeError(
      `${method}(): ${name} must be a positive integer, but got ${describe(value)}.`
    );
  }
}

function assertFinite(value: unknown, name: string, method: string): asserts value is number {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${method}(): ${name} must be a number, but got ${describe(value)}.`);
  }
}

function assertStandardDeviation(value: unknown, method: string) {
  assertFinite(value, "standard_deviation", method);
  if (value < 0) {
    throw new RangeError(`${method}(): standard_deviation must not be negative, but got ${value}.`);
  }
}

function assertRate(value: unknown, method: string) {
  assertFinite(value, "rate", method);
  if (value <= 0) {
    throw new RangeError(`${method}(): rate must be greater than 0, but got ${value}.`);
  }
}

/**
 * Uses the `seedrandom` package to replace Math.random() with a seedable PRNG.
 *
 * @param seed An optional seed. If none is given, a random seed will be generated.
 * @returns The seed value.
 */
export function setSeed(seed?: string) {
  // `null` is what e.g. `URLSearchParams.get()` returns for a missing parameter. Using it as a seed
  // would give every participant the same random numbers.
  seed ??= Math.random().toString();
  if (typeof seed !== "string" && !Number.isFinite(seed)) {
    throw new TypeError(`setSeed(): seed must be a string, but got ${describe(seed)}.`);
  }
  Math.random = seedrandom(seed);
  return seed;
}

/**
 * Repeats each item of an array and shuffles the result.
 *
 * @param array The items to repeat. A value that is not an array is treated as a single item.
 * @param repetitions How many times to repeat each item, or an array with a number for each item.
 * @param unpack If `true`, the items must be objects, and the result is an object that has an array
 * of values for each of their properties.
 */
export function repeat(array: any, repetitions: any, unpack = false): any {
  const items: any[] = Array.isArray(array) ? array : [array];
  const counts: any[] = Array.isArray(repetitions)
    ? repetitions
    : Array(items.length).fill(repetitions);

  if (counts.length !== items.length) {
    throw new RangeError(
      `repeat(): repetitions must have one number for each item, but there are ${items.length} ` +
        `item(s) and ${counts.length} number(s).`
    );
  }
  if (!Array.isArray(repetitions)) {
    assertCount(repetitions, "repetitions", "repeat");
  }

  const samples = [];
  for (let i = 0; i < items.length; i++) {
    assertCount(counts[i], `repetitions[${i}]`, "repeat");
    for (let j = 0; j < counts[i]; j++) {
      samples.push(shallowCopy(items[i]));
    }
  }

  const shuffled = shuffle(samples);
  return unpack ? unpackArray(shuffled) : shuffled;
}

/** Returns a new array with the items of `array` in a random order. */
export function shuffle<T>(array: Array<T>) {
  assertArray(array, "the argument", "shuffle");

  const copy_array = array.slice(0);
  let m = copy_array.length,
    t,
    i;

  // While there remain elements to shuffle…
  while (m) {
    // Pick a remaining element…
    i = Math.floor(Math.random() * m--);

    // And swap it with the current element.
    t = copy_array[m];
    copy_array[m] = copy_array[i];
    copy_array[i] = t;
  }

  return copy_array;
}

/**
 * Shuffles an array so that no two neighbors are equal. If equality sorts the items into groups, as
 * it normally does, then all orders without repeats are equally likely.
 *
 * @param arr The array to shuffle
 * @param equalityTest Called with two items, the first of which would directly precede the second.
 * Returns `true` if they must not be neighbors in this order. Defaults to `===`.
 * @param max_attempts How many times to search for an order without repeats, each time from a new
 * random order, before giving up. Only matters if equality doesn't sort the items into groups.
 * @throws If there is no order without repeats
 */
export function shuffleNoRepeats<T>(
  arr: Array<T>,
  equalityTest: (a: T, b: T) => boolean = (a, b) => a === b,
  max_attempts = 3
) {
  assertArray(arr, "the first argument", "shuffleNoRepeats");
  if (typeof equalityTest !== "function") {
    throw new TypeError(
      `shuffleNoRepeats(): the second argument must be a function, but got ${describe(
        equalityTest
      )}.`
    );
  }

  assertPositive(max_attempts, "max_attempts", "shuffleNoRepeats");

  const order = randomOrderWithoutConflicts(
    arr.length,
    (a, b) => equalityTest(arr[a], arr[b]),
    max_attempts
  );
  if (order === null) {
    throw new Error(
      "shuffleNoRepeats(): could not find an order of the array without repeating neighbors. " +
        "There may be too many equal items to keep them all apart."
    );
  }
  return order.map((i) => arr[i]);
}

/**
 * A rule for the order of items that have the same value. Each constraint sets either `max_run` or
 * `min_distance`.
 */
export interface ShuffleConstraint<T = any> {
  /**
   * The value to compare: the name of a property of the items, or a function that returns the value
   * for an item. Defaults to the item itself. The values can't be objects. The constraint doesn't apply to items for which this is
   * `null` or `undefined`.
   */
  by?: string | ((item: T) => unknown);
  /** How many items with the same value may directly follow each other. */
  max_run?: number;
  /** How many positions apart items with the same value must at least be. 2 rules out neighbors. */
  min_distance?: number;
}

/**
 * Shuffles an array so that the order satisfies all constraints. The valid orders are approximately
 * equally likely.
 *
 * @param array The array to shuffle
 * @param constraints The rules that the order must follow
 * @param max_attempts How many times to search for a valid order, each time from a new random order,
 * before giving up.
 * @throws If no valid order was found
 */
export function shuffleWithConstraints<T>(
  array: Array<T>,
  constraints: ShuffleConstraint<T>[],
  max_attempts = 3
) {
  assertArray(array, "the first argument", "shuffleWithConstraints");
  assertArray(constraints, "constraints", "shuffleWithConstraints");
  assertPositive(max_attempts, "max_attempts", "shuffleWithConstraints");

  const order_constraints = constraints.map((constraint, i) =>
    resolveConstraint(array, constraint, `constraints[${i}]`)
  );
  order_constraints.forEach((constraint, i) => {
    const contradiction = findContradiction(constraint);
    if (contradiction) {
      throw new Error(
        `shuffleWithConstraints(): there is no order that satisfies constraints[${i}]. ${contradiction}.`
      );
    }
  });

  const order = randomOrderWithConstraints(array.length, order_constraints, max_attempts);
  if (order === null) {
    throw new Error(
      "shuffleWithConstraints(): could not find an order of the array that satisfies all " +
        "constraints. They may contradict each other or be too strict."
    );
  }
  return order.map((i) => array[i]);
}

/** Checks a constraint, and replaces the values it compares with numbers. */
function resolveConstraint<T>(
  array: T[],
  constraint: ShuffleConstraint<T>,
  name: string
): OrderConstraint {
  const method = "shuffleWithConstraints";
  if (typeof constraint !== "object" || constraint === null) {
    throw new TypeError(`${method}(): ${name} must be an object, but got ${describe(constraint)}.`);
  }
  const { by, max_run, min_distance } = constraint;
  if ((max_run === undefined) === (min_distance === undefined)) {
    throw new TypeError(`${method}(): ${name} must have either max_run or min_distance.`);
  }
  if (max_run !== undefined) {
    assertPositive(max_run, `${name}.max_run`, method);
  } else {
    assertPositive(min_distance, `${name}.min_distance`, method);
  }
  if (by !== undefined && typeof by !== "string" && typeof by !== "function") {
    throw new TypeError(
      `${method}(): ${name}.by must be the name of a property or a function, but got ${describe(
        by
      )}.`
    );
  }

  const ids = new Map<unknown, number>();
  const groups = array.map((item) => {
    const value =
      by === undefined ? item : typeof by === "function" ? by(item) : (item as any)?.[by];
    if (value === undefined || value === null) {
      return -1;
    }
    // Objects with the same content are still different values, e.g. the copies that `repeat()`
    // makes, so the constraint would have no effect
    if (typeof value === "object") {
      throw new TypeError(
        `${method}(): ${name} must compare strings, numbers, or other simple values, but got ` +
          `${describe(value)}. Use \`by\` to choose what to compare.`
      );
    }
    if (!ids.has(value)) {
      ids.set(value, ids.size);
    }
    return ids.get(value);
  });
  // This is most likely a misspelled property, which would otherwise go unnoticed
  if (array.length > 0 && ids.size === 0) {
    throw new Error(
      `${method}(): ${name} doesn't apply to any item, because ` +
        (typeof by === "string"
          ? `none of them has the property ${describe(by)}.`
          : "the value to compare is null or undefined for all of them.")
    );
  }
  return { groups, maxRun: max_run ?? Infinity, minDistance: min_distance ?? 1 };
}

/**
 * Shuffles each group, and then takes an item from each group in turn. If the groups have different
 * lengths, this stops when the shortest group runs out, and the remaining items are not used.
 *
 * @param arr_groups An array of groups, each of which is an array of items
 * @param random_group_order Whether to take turns in a random order instead of the given one
 */
export function shuffleAlternateGroups<T extends any[]>(
  arr_groups: Array<T>,
  random_group_order = false
) {
  assertArray(arr_groups, "the first argument", "shuffleAlternateGroups");
  if (arr_groups.length === 0) {
    throw new RangeError("shuffleAlternateGroups(): there must be at least one group.");
  }
  arr_groups.forEach((group, i) => assertArray(group, `group ${i}`, "shuffleAlternateGroups"));

  const n_groups = arr_groups.length;
  if (n_groups == 1) {
    console.warn(
      "shuffleAlternateGroups() was called with only one group. Defaulting to simple shuffle."
    );
    return shuffle(arr_groups[0]);
  }

  const lengths = arr_groups.map((group) => group.length);
  const min_length = Math.min(...lengths);
  if (lengths.some((length) => length !== min_length)) {
    console.warn(
      `shuffleAlternateGroups() was called with groups of different lengths (${lengths.join(
        ", "
      )}). Only ${min_length} randomly chosen item(s) of each group will be used.`
    );
  }

  let group_order = arr_groups.map((_, i) => i);
  if (random_group_order) {
    group_order = shuffle(group_order);
  }

  const randomized_groups = arr_groups.map((group) => shuffle(group));

  const out = [];
  for (let i = 0; i < min_length; i++) {
    for (const group of group_order) {
      out.push(randomized_groups[group][i]);
    }
  }

  return out;
}

/** Draws `size` items from an array, each at most once. */
export function sampleWithoutReplacement<T>(arr: Array<T>, size: number) {
  assertArray(arr, "the first argument", "sampleWithoutReplacement");
  assertCount(size, "size", "sampleWithoutReplacement");
  if (size > arr.length) {
    throw new RangeError(
      `sampleWithoutReplacement(): cannot draw ${size} items from an array of ${arr.length}.`
    );
  }
  return shuffle(arr).slice(0, size);
}

/**
 * Draws `size` items from an array, each of which can be drawn repeatedly.
 *
 * @param weights The relative probability of drawing each item. Defaults to equal probabilities.
 */
export function sampleWithReplacement<T>(arr: Array<T>, size: number, weights?: number[]) {
  assertArray(arr, "the first argument", "sampleWithReplacement");
  assertCount(size, "size", "sampleWithReplacement");
  if (arr.length === 0 && size > 0) {
    throw new RangeError("sampleWithReplacement(): cannot draw items from an empty array.");
  }

  if (weights === undefined) {
    return Array.from({ length: size }, () => arr[Math.floor(Math.random() * arr.length)]);
  }

  assertArray(weights, "weights", "sampleWithReplacement");
  if (weights.length !== arr.length) {
    throw new RangeError(
      `sampleWithReplacement(): weights must have one number for each item, but there are ` +
        `${arr.length} item(s) and ${weights.length} weight(s).`
    );
  }
  const cumulative_weights: number[] = [];
  let total = 0;
  let last_possible_index = -1;
  // Not `forEach()`, which would skip the holes of a sparse array
  for (let i = 0; i < weights.length; i++) {
    assertFinite(weights[i], `weights[${i}]`, "sampleWithReplacement");
    if (weights[i] < 0) {
      throw new RangeError(
        `sampleWithReplacement(): weights must not be negative, but weights[${i}] is ${weights[i]}.`
      );
    }
    if (weights[i] > 0) {
      last_possible_index = i;
    }
    total += weights[i];
    cumulative_weights.push(total);
  }
  if (size > 0 && !(total > 0 && Number.isFinite(total))) {
    throw new RangeError(
      "sampleWithReplacement(): weights must add up to a finite number greater than 0."
    );
  }

  return Array.from({ length: size }, () => {
    const rnd = Math.random() * total;
    // The product can be rounded up to the total, hence the limit. Comparing with `>=` means that an
    // item with a weight of 0 is never chosen.
    let index = 0;
    while (index < last_possible_index && rnd >= cumulative_weights[index]) {
      index++;
    }
    return arr[index];
  });
}

/**
 * Creates every combination of the levels of the factors, in a random order.
 *
 * @param factors An object with an array of levels for each factor
 * @param repetitions How many times to repeat each combination
 * @param unpack If `true`, the result is an object that has an array of levels for each factor
 */
export function factorial(factors: Record<string, any>, repetitions = 1, unpack = false) {
  let design = [{}];
  for (const [factorName, factor] of Object.entries(factors)) {
    assertArray(factor, `the factor ${describe(factorName)}`, "factorial");
    if (factor.length === 0) {
      throw new RangeError(`factorial(): the factor ${describe(factorName)} has no levels.`);
    }
    const new_design = [];
    for (const level of factor) {
      for (const cell of design) {
        new_design.push({ ...cell, [factorName]: level });
      }
    }
    design = new_design;
  }

  return repeat(design, repetitions, unpack);
}

/**
 * Returns the order of conditions for one participant, so that the order is counterbalanced across
 * participants. This isn't random: the same arguments always give the same order.
 *
 * The orders are the rows of a Williams design, which has `n` rows for an even number of conditions
 * `n`, and `2n` rows for an odd one. Among as many consecutive participants as there are rows, every
 * condition is in every position equally often, and directly follows every other one equally often.
 *
 * @param conditions The conditions, listed in the same order for every participant
 * @param participant_number A non-negative integer. Participants should have consecutive numbers.
 */
export function latinSquare<T>(conditions: Array<T>, participant_number: number) {
  assertArray(conditions, "conditions", "latinSquare");
  assertCount(participant_number, "participant_number", "latinSquare");
  const n = conditions.length;
  if (n === 0) {
    throw new RangeError("latinSquare(): there must be at least one condition.");
  }

  // The first row is 0, 1, n-1, 2, n-2, ... Its neighbors differ by a different amount (modulo n) at
  // each position if n is even. Adding the row number to it gives the other rows.
  const row = participant_number % n;
  const order = conditions.map((_, position) => {
    const offset = position % 2 === 1 ? (position + 1) / 2 : n - position / 2;
    return conditions[(offset + row) % n];
  });

  // If n is odd, each amount occurs either twice or never, so that the same rows are needed in reverse
  const is_reversed = n % 2 === 1 && participant_number % (2 * n) >= n;
  return is_reversed ? order.reverse() : order;
}

/** Generates a string of random digits and lowercase letters. */
export function randomID(length = 32) {
  assertCount(length, "length", "randomID");
  let result = "";
  const chars = "0123456789abcdefghijklmnopqrstuvwxyz";
  for (let i = 0; i < length; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

/**
 * Generate a random integer from `lower` to `upper`, inclusive of both end points.
 * @param lower The lowest value it is possible to generate
 * @param upper The highest value it is possible to generate
 * @returns A random integer
 */
export function randomInt(lower: number, upper: number) {
  for (const bound of [lower, upper]) {
    if (!Number.isSafeInteger(bound)) {
      throw new RangeError(`randomInt(): boundaries must be integers, but got ${describe(bound)}.`);
    }
  }
  if (upper < lower) {
    throw new Error("Upper boundary must be greater than or equal to lower boundary");
  }
  return lower + Math.floor(Math.random() * (upper - lower + 1));
}

/**
 * Generates a random sample from a Bernoulli distribution.
 * @param p The probability of sampling 1.
 * @returns 0, with probability 1-p, or 1, with probability p.
 */
export function sampleBernoulli(p: number) {
  assertFinite(p, "p", "sampleBernoulli");
  if (p < 0 || p > 1) {
    throw new RangeError(`sampleBernoulli(): p must be from 0 to 1, but got ${p}.`);
  }
  return Math.random() < p ? 1 : 0;
}

/** Generates a random sample from a normal distribution. */
export function sampleNormal(mean: number, standard_deviation: number) {
  assertFinite(mean, "mean", "sampleNormal");
  assertStandardDeviation(standard_deviation, "sampleNormal");
  return randn_bm() * standard_deviation + mean;
}

/** Generates a random sample from an exponential distribution. */
export function sampleExponential(rate: number) {
  assertRate(rate, "sampleExponential");
  return -Math.log(randomNonZero()) / rate;
}

/**
 * Generates a random sample from an exponentially modified Gaussian distribution.
 *
 * @param positive If `true`, only samples greater than 0 are returned.
 * @throws If `positive` is `true` and the parameters make positive samples next to impossible
 */
export function sampleExGaussian(
  mean: number,
  standard_deviation: number,
  rate: number,
  positive = false
) {
  assertFinite(mean, "mean", "sampleExGaussian");
  assertStandardDeviation(standard_deviation, "sampleExGaussian");
  assertRate(rate, "sampleExGaussian");

  for (let i = 0; i < MAX_POSITIVE_TRIES; i++) {
    const s = sampleNormal(mean, standard_deviation) + sampleExponential(rate);
    if (!positive || s > 0) {
      return s;
    }
  }
  throw new RangeError(
    `sampleExGaussian(): samples with mean ${mean}, standard_deviation ${standard_deviation}, and ` +
      `rate ${rate} are almost never positive.`
  );
}

type RandomWordsOptions = {
  min?: number;
  max?: number;
  exactly?: number;
  maxLength?: number;
  wordsPerString?: number;
  separator?: string;
  formatter?: (word: string, index: number) => string;
  join?: string;
};

type RandomWordsResult<T extends RandomWordsOptions> = T extends { join: string }
  ? string
  : string[];

/**
 * Generate one or more random words.
 *
 * This is a wrapper function for the {@link https://www.npmjs.com/package/random-words `random-words` npm package}.
 *
 * @param opts An object with optional properties `min`, `max`, `exactly`,
 * `join`, `maxLength`, `wordsPerString`, `separator`, and `formatter`.
 *
 * @returns An array of words or a single string, depending on parameter choices.
 */
export function randomWords<T extends RandomWordsOptions>(opts?: T) {
  if (typeof opts === "object" && opts !== null) {
    const { exactly, min, max, maxLength } = opts;
    // `random-words` silently returns no words at all for these
    if (exactly === undefined && (min === undefined || max === undefined)) {
      throw new TypeError("randomWords(): either `exactly` or both `min` and `max` must be given.");
    }
    const counts = exactly === undefined ? { min, max } : { exactly };
    for (const [name, count] of Object.entries(counts)) {
      assertFinite(count, name, "randomWords");
      if (count < 0) {
        throw new RangeError(`randomWords(): ${name} must not be negative, but got ${count}.`);
      }
    }
    if (exactly === undefined && max < min) {
      throw new RangeError("randomWords(): max must be greater than or equal to min.");
    }
    // The shortest words have two letters. `random-words` ignores smaller limits.
    if (maxLength !== undefined && !(maxLength >= 2)) {
      throw new RangeError(
        `randomWords(): maxLength must be at least 2, but got ${describe(maxLength)}.`
      );
    }
    if (exactly === 0) {
      // `random-words` treats this as if `exactly` was not given
      return (typeof opts.join === "string" ? "" : []) as RandomWordsResult<T>;
    }
    // `random-words` modifies the object that is passed to it
    opts = { ...opts };
  }
  // there is a type incompatibility here because `random-words` uses overloads rather than generics
  return rw(opts) as RandomWordsResult<T>;
}

/** A random number from the open interval (0, 1), whose logarithm is finite. */
function randomNonZero() {
  let u = 0;
  while (u === 0) u = Math.random();
  return u;
}

// Box-Muller transformation for a random sample from normal distribution with mean = 0, std = 1
// https://stackoverflow.com/a/36481059/3726673
function randn_bm() {
  const u = randomNonZero();
  const v = randomNonZero();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

/**
 * Copies arrays and plain objects. Anything else (dates, DOM elements, class instances, ...) can't
 * be copied by copying its properties, so it is returned as is.
 */
function shallowCopy(value: any) {
  if (Array.isArray(value)) {
    return value.slice();
  }
  if (typeof value === "object" && value !== null) {
    const prototype = Object.getPrototypeOf(value);
    // The second condition holds for plain objects, including those that come from another frame
    if (prototype === null || Object.getPrototypeOf(prototype) === null) {
      return { ...value };
    }
  }
  return value;
}

/**
 * Turns an array of objects into an object with an array for each property. All of the arrays are as
 * long as `array`, with `undefined` for objects that don't have the property, so that values at the
 * same index always belong to the same object.
 */
function unpackArray(array: object[]) {
  for (const x of array) {
    if (typeof x !== "object" || x === null || Array.isArray(x)) {
      throw new TypeError(
        `repeat(): items must be objects when unpack is true, but got ${describe(x)}.`
      );
    }
  }
  const keys = new Set(array.flatMap((x) => Object.keys(x)));
  return Object.fromEntries([...keys].map((key) => [key, array.map((x) => x[key])]));
}
