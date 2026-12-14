import {
  factorial,
  latinSquare,
  randomID,
  randomInt,
  randomWords,
  repeat,
  sampleBernoulli,
  sampleExGaussian,
  sampleExponential,
  sampleNormal,
  sampleWithReplacement,
  sampleWithoutReplacement,
  setSeed,
  shuffle,
  shuffleAlternateGroups,
  shuffleNoRepeats,
  shuffleWithConstraints,
} from "../../src/modules/randomization";

const nativeRandom = Math.random;

/** The largest number that Math.random() can return */
const LARGEST_RANDOM = 1 - 2 ** -53;

afterEach(() => {
  jest.restoreAllMocks();
  Math.random = nativeRandom;
});

/** Every order of `items` in which no two neighbors conflict, with identical orders listed once. */
function allOrders(items: string[], conflict: (a: string, b: string) => boolean = () => false) {
  const orders = new Set<string>();
  const extend = (order: string[], rest: string[]) => {
    if (rest.length === 0) orders.add(order.join(" "));
    rest.forEach((item, i) => {
      if (order.length === 0 || !conflict(order[order.length - 1], item)) {
        extend([...order, item], [...rest.slice(0, i), ...rest.slice(i + 1)]);
      }
    });
  };
  extend([], items);
  return [...orders];
}

/**
 * Checks that `sample` returns only the expected outcomes, with the expected probabilities. Uses a
 * seed, so that the result is always the same, and a chi-square test with a critical value that a
 * correct implementation exceeds for about one in 10,000 seeds.
 */
function expectDistribution(
  sample: () => string,
  expected: Record<string, number> | string[],
  n = 20000
) {
  const probabilities = Array.isArray(expected)
    ? Object.fromEntries(expected.map((outcome) => [outcome, 1 / expected.length]))
    : expected;
  const outcomes = Object.keys(probabilities);
  const counts: Record<string, number> = Object.fromEntries(outcomes.map((o) => [o, 0]));

  setSeed("jspsych");
  for (let i = 0; i < n; i++) {
    counts[sample()]++;
  }
  expect(Object.keys(counts)).toEqual(outcomes);
  expect(Object.values(counts).every(Number.isFinite)).toBe(true);

  const chiSquare = outcomes
    .map((o) => (counts[o] - n * probabilities[o]) ** 2 / (n * probabilities[o]))
    .reduce((a, b) => a + b);
  const df = outcomes.length - 1;
  // Wilson-Hilferty approximation of the chi-square distribution
  const critical = df * (1 - 2 / (9 * df) + 3.72 * Math.sqrt(2 / (9 * df))) ** 3;
  expect(chiSquare).toBeLessThan(critical);
}

/** Checks a continuous distribution with a Kolmogorov-Smirnov test (p < .0001). */
function expectContinuousDistribution(sample: () => number, cdf: (x: number) => number) {
  setSeed("jspsych");
  const n = 20000;
  const samples = Array.from({ length: n }, sample).sort((a, b) => a - b);
  const distances = samples.map((x, i) =>
    Math.max(Math.abs(cdf(x) - i / n), Math.abs(cdf(x) - (i + 1) / n))
  );
  expect(Math.max(...distances) * Math.sqrt(n)).toBeLessThan(2.23);
}

/** The cumulative distribution function of the standard normal distribution */
function normalCdf(x: number) {
  // Integrates the density with the trapezoidal rule
  const steps = 100;
  const limit = Math.min(Math.abs(x), 8);
  const density = (t: number) => Math.exp((-t * t) / 2) / Math.sqrt(2 * Math.PI);
  let area = (density(0) + density(limit)) / 2;
  for (let i = 1; i < steps; i++) area += density((limit * i) / steps);
  return 0.5 + Math.sign(x) * ((area * limit) / steps);
}

describe("shuffle", () => {
  beforeEach(() => {
    jest.spyOn(Math, "random").mockReturnValue(0.5);
  });

  it("should produce fixed order with mock RNG", () => {
    const arr = [1, 2, 3, 4, 5, 6];
    expect(shuffle(arr)).toEqual([1, 6, 2, 5, 3, 4]);
  });

  it("should not modify the original array and return a new array instance", () => {
    const array = [1, 2, 3];
    const shuffledArray = shuffle(array);

    expect(array).toEqual([1, 2, 3]);
    expect(shuffledArray).not.toBe(array);
    expect(shuffledArray).toEqual([1, 3, 2]);
  });
});

describe("shuffle", () => {
  it("should make all orders equally likely", () => {
    expectDistribution(() => shuffle(["a", "b", "c", "d"]).join(" "), allOrders([..."abcd"]));
  });

  it("should throw if the argument is not an array", () => {
    expect(() => shuffle("abc" as any)).toThrow("must be an array");
  });
});

describe("shuffleAlternateGroups", () => {
  test("should shuffle in alternating groups", () => {
    jest.spyOn(Math, "random").mockReturnValue(0.5);
    const toShuffle = [
      ["a", "b", "c"],
      [1, 2, 3],
    ];
    expect(shuffleAlternateGroups(toShuffle)).toEqual(["a", 1, "c", 3, "b", 2]);
  });

  test("should make all alternating orders equally likely", () => {
    const orders = ["a b", "b a"].flatMap((ab) =>
      ["1 2", "2 1"].flatMap((numbers) => {
        const [a, b] = ab.split(" ");
        const [x, y] = numbers.split(" ");
        return [`${a} ${x} ${b} ${y}`, `${x} ${a} ${y} ${b}`];
      })
    );
    expectDistribution(
      () =>
        shuffleAlternateGroups(
          [
            ["a", "b"],
            ["1", "2"],
          ],
          true
        ).join(" "),
      orders
    );
  });

  test("should warn and use equally many items of each group if their lengths differ", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const order = shuffleAlternateGroups([
      ["a", "b", "c", "d"],
      [1, 2],
    ]);
    expect(order.map((x) => typeof x)).toEqual(["string", "number", "string", "number"]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("different lengths (4, 2)"));
  });

  test("should throw if the groups are not arrays or there are none", () => {
    expect(() => shuffleAlternateGroups([])).toThrow("at least one group");
    expect(() => shuffleAlternateGroups([["a"], "b"] as any)).toThrow("group 1 must be an array");
  });
});

describe("randomID", () => {
  test("should produce ID based on mock RNG", () => {
    jest
      .spyOn(Math, "random")
      .mockReturnValueOnce(0.1)
      .mockReturnValueOnce(0.2)
      .mockReturnValueOnce(0.3);
    expect(randomID(3)).toBe("37a");
  });

  test("should use all digits and lowercase letters", () => {
    expectDistribution(() => randomID(1), [..."0123456789abcdefghijklmnopqrstuvwxyz"], 50000);
  });

  test("should throw if the length is not valid", () => {
    expect(() => randomID(-1)).toThrow("length must be a non-negative integer");
  });
});

describe("repeat", () => {
  test("repeats an array 2 times", () => {
    const arr = [1, 2, 3];
    const n = 2;

    const out = repeat(arr, n);

    expect(out.filter((x) => x == 1).length).toBe(2);
    expect(out.filter((x) => x == 2).length).toBe(2);
    expect(out.filter((x) => x == 3).length).toBe(2);
  });

  test("repeats an array 5 times", () => {
    const arr = [1, 2, 3];
    const n = 5;

    const out = repeat(arr, n);

    expect(out.filter((x) => x == 1).length).toBe(5);
    expect(out.filter((x) => x == 2).length).toBe(5);
    expect(out.filter((x) => x == 3).length).toBe(5);
  });
});

describe("repeat with different kinds of items", () => {
  test("uses the number of repetitions of each item", () => {
    expect(repeat(["a", "b", "c"], [1, 0, 2]).sort()).toEqual(["a", "c", "c"]);
  });

  test("treats a value that is not an array as a single item", () => {
    expect(repeat("abc", 2)).toEqual(["abc", "abc"]);
    expect(repeat("abc", [2])).toEqual(["abc", "abc"]);
    expect(repeat({ a: 1 }, [2])).toEqual([{ a: 1 }, { a: 1 }]);
  });

  test("keeps items that are arrays, and copies them", () => {
    const item = ["f", "j"];
    const out = repeat([item], 2);
    expect(out).toEqual([
      ["f", "j"],
      ["f", "j"],
    ]);
    expect(Array.isArray(out[0])).toBe(true);
    expect(out[0]).not.toBe(item);
    expect(out[0]).not.toBe(out[1]);
  });

  test("copies plain objects, but not their contents", () => {
    const item = { nested: { a: 1 } };
    const [first, second] = repeat([item], 2);
    expect(first).toEqual(item);
    expect(first).not.toBe(item);
    expect(first).not.toBe(second);
    expect(first.nested).toBe(item.nested);
  });

  test("keeps other objects as they are", () => {
    const items = [new Date(0), new Map([[1, 2]]), document.createElement("div"), null, undefined];
    const out = repeat(items, 1);
    expect(out).toHaveLength(5);
    expect(items.every((item) => out.includes(item))).toBe(true);
  });

  test("throws if repetitions is not valid", () => {
    expect(() => repeat([1, 2, 3], [2, 3])).toThrow("there are 3 item(s) and 2 number(s)");
    expect(() => repeat([1, 2], [2, 3, 4])).toThrow("there are 2 item(s) and 3 number(s)");
    expect(() => repeat("a", [2, 3])).toThrow("there are 1 item(s) and 2 number(s)");
    expect(() => repeat([1, 2], undefined)).toThrow("must be a non-negative integer");
    expect(() => repeat([1, 2], 1.5)).toThrow("must be a non-negative integer, but got 1.5");
    expect(() => repeat([1, 2], [1, -1])).toThrow("repetitions[1] must be a non-negative integer");
  });
});

describe("repeat with unpack", () => {
  test("keeps the values of each item at the same index", () => {
    const out = repeat([{ a: 1, b: "1" }, { a: 2 }, { a: 3, b: "3" }], 2, true);
    expect(out.a).toHaveLength(6);
    expect(out.b).toEqual(out.a.map((a: number) => (a === 2 ? undefined : String(a))));
  });

  test("works with properties that have the name of a built-in property", () => {
    const out = factorial({ constructor: [1, 2] as any }, 1, true);
    expect(out.constructor.sort()).toEqual([1, 2]);
  });

  test("throws if the items are not objects", () => {
    expect(() => repeat([1, 2], 1, true)).toThrow("items must be objects when unpack is true");
  });
});

describe("factorial with invalid factors", () => {
  test("throws if the levels are not an array, or there are none", () => {
    expect(() => factorial({ a: "go" })).toThrow('the factor "a" must be an array');
    expect(() => factorial({ a: [1], b: [] })).toThrow('the factor "b" has no levels');
  });
});

describe("factorial", () => {
  test("produces a factorial design with 2 factors", () => {
    const factors = {
      stimulus: ["a", "b"],
      ms_delay: [100, 200],
    };

    const full_design = factorial(factors);

    expect(full_design).toContainEqual({ stimulus: "a", ms_delay: 100 });
    expect(full_design).toContainEqual({ stimulus: "a", ms_delay: 200 });
    expect(full_design).toContainEqual({ stimulus: "b", ms_delay: 100 });
    expect(full_design).toContainEqual({ stimulus: "b", ms_delay: 200 });

    expect(full_design).toHaveLength(4);
  });

  test("produces a factorial design with 3 factors", () => {
    const factors = {
      stimulus: ["a", "b"],
      ms_delay: [100, 200],
      cond: [1, 2],
    };

    const full_design = factorial(factors);

    expect(full_design).toContainEqual({ stimulus: "a", ms_delay: 100, cond: 1 });
    expect(full_design).toContainEqual({ stimulus: "a", ms_delay: 200, cond: 1 });
    expect(full_design).toContainEqual({ stimulus: "b", ms_delay: 100, cond: 1 });
    expect(full_design).toContainEqual({ stimulus: "b", ms_delay: 200, cond: 1 });
    expect(full_design).toContainEqual({ stimulus: "a", ms_delay: 100, cond: 2 });
    expect(full_design).toContainEqual({ stimulus: "a", ms_delay: 200, cond: 2 });
    expect(full_design).toContainEqual({ stimulus: "b", ms_delay: 100, cond: 2 });
    expect(full_design).toContainEqual({ stimulus: "b", ms_delay: 200, cond: 2 });

    expect(full_design).toHaveLength(8);
  });

  test("produces a factorial design with repetition", () => {
    const factors = {
      stimulus: ["a", "b"],
      ms_delay: [100, 200],
    };

    const full_design: Array<any> = factorial(factors, 2);

    const count = full_design.filter((x) => {
      return x.stimulus == "a" && x.ms_delay == 100;
    }).length;

    expect(count).toBe(2);
  });
});

describe("latinSquare", () => {
  const conditions = (n: number) => Array.from({ length: n }, (_, i) => i);
  const rows = (n: number, count: number, start = 0) =>
    Array.from({ length: count }, (_, i) => latinSquare(conditions(n), start + i));

  /** How often each outcome occurs, as an array without the outcomes that don't occur */
  const countEach = (outcomes: string[]) => {
    const counts = new Map<string, number>();
    outcomes.forEach((outcome) => counts.set(outcome, (counts.get(outcome) ?? 0) + 1));
    return [...counts.values()];
  };

  test.each([1, 2, 3, 4, 5, 6, 7, 8, 9])("is balanced for %i condition(s)", (n) => {
    const size = n % 2 === 0 ? n : 2 * n;
    const positions = (design: number[][]) =>
      countEach(design.flatMap((row) => row.map((item, i) => `${item} at ${i}`)));
    const neighbors = (design: number[][]) =>
      countEach(design.flatMap((row) => row.slice(1).map((b, i) => `${row[i]} ${b}`)));

    // The design must be balanced no matter which number the participants start at
    for (let start = 0; start <= size; start++) {
      const design = rows(n, size, start);
      design.forEach((row) => expect([...row].sort()).toEqual(conditions(n)));
      expect(positions(design)).toEqual(Array(n * n).fill(size / n));
      expect(neighbors(design)).toEqual(Array(n * (n - 1)).fill(size / n));
    }

    // Both halves of the design for an odd number of conditions are Latin squares
    expect(positions(rows(n, n))).toEqual(Array(n * n).fill(1));
    expect(positions(rows(n, n, n))).toEqual(Array(n * n).fill(1));
  });

  test("returns the documented orders, and then starts over", () => {
    const order = (items: string, i: number) => latinSquare([...items], i).join("");
    const orders = (items: string, count: number) =>
      Array.from({ length: count }, (_, i) => order(items, i));
    expect(orders("ABCD", 5)).toEqual(["ABDC", "BCAD", "CDBA", "DACB", "ABDC"]);
    expect(orders("ABC", 7)).toEqual(["ABC", "BCA", "CAB", "CBA", "ACB", "BAC", "ABC"]);
  });

  test("isn't random, and doesn't modify the array", () => {
    const random = jest.spyOn(Math, "random");
    const items = [{ a: 1 }, { a: 2 }, { a: 3 }];
    const copy = [...items];
    const order = latinSquare(items, 4);
    expect(order[0]).toBe(items[0]);
    expect(order[1]).toBe(items[2]);
    expect(items).toEqual(copy);
    expect(random).not.toHaveBeenCalled();
  });

  test("throws if the arguments are not valid", () => {
    expect(() => latinSquare("AB" as any, 0)).toThrow("conditions must be an array");
    expect(() => latinSquare([], 0)).toThrow("there must be at least one condition");
    for (const number of [undefined, null, NaN, -1, 1.5, "1"] as any[]) {
      expect(() => latinSquare(["A", "B"], number)).toThrow(
        "participant_number must be a non-negative integer"
      );
    }
  });
});

describe("shuffleNoRepeats", function () {
  test("should generate a random order with no repeats", function () {
    var equalityTest = (a, b) => a === b;
    var toShuffle = ["a", "b", "c", "d"];
    var repeated = repeat(toShuffle, 20);
    var randomOrder = shuffleNoRepeats(repeated, equalityTest);
    var repeats = 0;
    for (var i = 1; i < randomOrder.length; i++) {
      if (equalityTest(randomOrder[i], randomOrder[i - 1])) {
        repeats++;
      }
    }
    expect(repeats).toBe(0);
  });

  test("should generate a random order with no repeats using objects", function () {
    var equalityTest = (a, b) => a.color === b.color || a.word === b.word;
    var toShuffle = [
      { color: "red", word: "red" },
      { color: "red", word: "blue" },
      { color: "blue", word: "blue" },
      { color: "blue", word: "red" },
      { color: "green", word: "green" },
      { color: "green", word: "yellow" },
      { color: "yellow", word: "yellow" },
      { color: "yellow", word: "green" },
    ];
    var repeated = repeat(toShuffle, 20);
    var randomOrder = shuffleNoRepeats(repeated, equalityTest);
    var repeats = 0;
    for (var i = 1; i < randomOrder.length; i++) {
      if (equalityTest(randomOrder[i], randomOrder[i - 1])) {
        repeats++;
      }
    }
    expect(repeats).toBe(0);
  });
});

describe("shuffleNoRepeats distribution", () => {
  const equal = (a: string, b: string) => a === b;

  // `shuffleNoRepeats()` used to get stuck in an infinite loop for many of these
  test.each(["", "A", "AB", "AAB", "AABB", "AABBC", "AABBCC", "AAAABBC", "AAABBBCC"])(
    "makes all valid orders of '%s' equally likely",
    (letters) => {
      const orders = allOrders([...letters], equal);
      if (orders.length === 1) {
        expect(shuffleNoRepeats([...letters]).join(" ")).toBe(orders[0]);
      } else {
        expectDistribution(() => shuffleNoRepeats([...letters]).join(" "), orders);
      }
    }
  );

  test("uses equal items equally often in each position", () => {
    const items = [
      { type: "A", id: "1" },
      { type: "A", id: "2" },
      { type: "B", id: "3" },
    ];
    expectDistribution(
      () =>
        shuffleNoRepeats(items, (a, b) => a.type === b.type)
          .map((x) => x.id)
          .join(" "),
      ["1 3 2", "2 3 1"]
    );
  });

  const shareColorOrWord = (a: string, b: string) => a[0] === b[0] || a[1] === b[1];

  test("makes all valid orders equally likely if equality is not transitive", () => {
    const stimuli = ["rr", "rg", "rb", "gr", "gg", "gb"];
    const orders = allOrders(stimuli, shareColorOrWord);
    expect(orders).toHaveLength(12);
    expectDistribution(() => shuffleNoRepeats(stimuli, shareColorOrWord).join(" "), orders, 600);
  });

  test("makes all valid orders equally likely if the test depends on the order", () => {
    const conflict = (a: string, b: string) => a === b || (a === "A" && b === "B");
    const orders = allOrders([..."AABBCD"], conflict);
    expect(orders).toHaveLength(18);
    expectDistribution(() => shuffleNoRepeats([..."AABBCD"], conflict).join(" "), orders, 600);
  });

  test.each([
    ["two items", [..."AB"], 50, equal],
    ["four items", [..."ABCD"], 50, equal],
    ["2 x 3 Stroop stimuli", ["rr", "rg", "rb", "gr", "gg", "gb"], 20, shareColorOrWord],
    [
      "3 x 3 Stroop stimuli",
      ["rr", "rg", "rb", "gr", "gg", "gb", "br", "bg", "bb"],
      4,
      shareColorOrWord,
    ],
  ])("finds a valid order of %s with many repetitions", (_, items, repetitions, test) => {
    setSeed("jspsych");
    for (let i = 0; i < 10; i++) {
      const all = repeat(items, repetitions);
      const order = shuffleNoRepeats<string>(all, test);
      expect([...order].sort()).toEqual([...all].sort());
      expect(order.slice(1).some((item, j) => test(order[j], item))).toBe(false);
    }
  });

  test("throws if there is no valid order", () => {
    expect(() => shuffleNoRepeats(["a", "a"])).toThrow("could not find an order");
    expect(() => shuffleNoRepeats(["a", "a", "a", "b"])).toThrow("could not find an order");
    expect(() => shuffleNoRepeats(["rr", "rg", "gr", "gg"], shareColorOrWord)).toThrow(
      "could not find an order"
    );
  });

  test("searches for a valid order `max_attempts` times", () => {
    const impossible = ["rr", "rg", "gr", "gg"];
    const countRandomNumbers = (max_attempts?: number) => {
      setSeed("jspsych");
      const random = jest.spyOn(Math, "random");
      expect(() => shuffleNoRepeats(impossible, shareColorOrWord, max_attempts)).toThrow(
        "could not find an order"
      );
      return random.mock.calls.length;
    };

    const once = countRandomNumbers(1);
    expect(countRandomNumbers(5) / once).toBeCloseTo(5, 0);
    expect(countRandomNumbers() / once).toBeCloseTo(3, 0);
  });

  test("throws if the arguments are not valid", () => {
    expect(() => shuffleNoRepeats(["a", "b"], undefined, 0)).toThrow("positive integer");
    expect(() => shuffleNoRepeats(["a", "b"], undefined, 1.5)).toThrow("positive integer");
    expect(() => shuffleNoRepeats("ab" as any)).toThrow("must be an array");
    expect(() => shuffleNoRepeats(["a", "b"], "color" as any)).toThrow("must be a function");
  });
});

describe("shuffleWithConstraints", () => {
  /** Whether the same letter occurs more than `max` times in a row */
  const hasRun = (order: string, max: number) => new RegExp(`(\\w)( \\1){${max}}`).test(order);
  /** Whether the same letter occurs twice within fewer than `distance` positions */
  const isTooClose = (order: string, distance: number) =>
    order.split(" ").some((x, i, all) => all.slice(i + 1, i + distance).includes(x));

  test.each([
    ["AAABBB", 1],
    ["AAAABB", 2],
    ["AAABBC", 2],
    ["AAAAABC", 3],
  ])("makes all orders of '%s' with runs of at most %i equally likely", (letters, max_run) => {
    const orders = allOrders([...letters]).filter((order) => !hasRun(order, max_run));
    expect(orders.length).toBeGreaterThan(1);
    expectDistribution(
      () => shuffleWithConstraints([...letters], [{ max_run }]).join(" "),
      orders,
      orders.length * 12
    );
  });

  test.each([
    ["AABBC", 2],
    ["AABBCD", 3],
    ["AABBCC", 3],
    ["AABCD", 4],
  ])("makes all orders of '%s' with a distance of %i equally likely", (letters, min_distance) => {
    const orders = allOrders([...letters]).filter((order) => !isTooClose(order, min_distance));
    expect(orders.length).toBeGreaterThan(1);
    expectDistribution(
      () => shuffleWithConstraints([...letters], [{ min_distance }]).join(" "),
      orders,
      orders.length * 12
    );
  });

  test("makes all orders that satisfy several constraints equally likely", () => {
    const items = ["Ax", "Ay", "Az", "Bx", "By", "Bz"];
    const orders = allOrders(items).filter(
      (order) =>
        !hasRun(order.replace(/[xyz]/g, ""), 2) && !isTooClose(order.replace(/[AB]/g, ""), 3)
    );
    expect(orders.length).toBeGreaterThan(1);
    expectDistribution(
      () =>
        shuffleWithConstraints(items, [
          { by: (item) => item[0], max_run: 2 },
          { by: (item) => item[1], min_distance: 3 },
        ]).join(" "),
      orders,
      orders.length * 12
    );
  });

  test("compares a property, and ignores items that don't have it", () => {
    setSeed("jspsych");
    const trials: { check?: boolean; id: number }[] = Array.from({ length: 60 }, (_, id) =>
      id < 4 ? { id, check: true } : { id }
    );
    const order = shuffleWithConstraints(trials, [{ by: "check", min_distance: 12 }]);

    expect([...order].sort((a, b) => a.id - b.id)).toEqual(trials);
    const positions = order.flatMap((trial, i) => (trial.check ? [i] : []));
    expect(positions).toHaveLength(4);
    expect(positions.slice(1).every((position, i) => position - positions[i] >= 12)).toBe(true);
  });

  test("doesn't modify the array, and works without constraints", () => {
    const items = ["a", "b", "c"];
    expect(shuffleWithConstraints(items, []).sort()).toEqual(items);
    expect(items).toEqual(["a", "b", "c"]);
    expect(shuffleWithConstraints([], [{ max_run: 2 }])).toEqual([]);
    expect(shuffleWithConstraints([], [{ min_distance: 3 }])).toEqual([]);
    expect(shuffleWithConstraints(["a"], [{ min_distance: 3 }])).toEqual(["a"]);
  });

  test("throws if a constraint can't be satisfied", () => {
    expect(() => shuffleWithConstraints([..."AAAAAAB"], [{ max_run: 2 }])).toThrow(
      "no order that satisfies constraints[0]. 6 of 7 items have the same value"
    );
    expect(() => shuffleWithConstraints([..."AAABBC"], [{ min_distance: 3 }])).toThrow(
      "at least 7 items are needed to keep them 3 positions apart, but there are only 6"
    );
  });

  test("throws if the constraints contradict each other", () => {
    expect(() =>
      shuffleWithConstraints(
        ["Ax", "Ay", "Bx", "By"],
        [
          { by: (item) => item[0], max_run: 1 },
          { by: (item) => item[1], max_run: 1 },
        ]
      )
    ).toThrow("could not find an order of the array that satisfies all constraints");
  });

  test("throws if the arguments are not valid", () => {
    const shuffleWith = (constraint: any) => () =>
      shuffleWithConstraints([{ a: 1 }, { a: 2 }], [constraint]);
    expect(shuffleWith({ by: "a" })).toThrow("must have either max_run or min_distance");
    expect(shuffleWith({ max_run: 1, min_distance: 1 })).toThrow("must have either max_run or");
    expect(shuffleWith({ by: "a", max_run: 0 })).toThrow("max_run must be a positive integer");
    expect(shuffleWith({ by: "a", min_distance: 1.5 })).toThrow("min_distance must be a positive");
    expect(shuffleWith({ by: "b", max_run: 1 })).toThrow('none of them has the property "b"');
    expect(shuffleWith({ by: 1, max_run: 1 })).toThrow("by must be the name of a property or");
    expect(shuffleWith(null)).toThrow("constraints[0] must be an object");
    expect(shuffleWith({ max_run: 1 })).toThrow("but got an object. Use `by` to choose");
    expect(shuffleWith({ by: () => [1], max_run: 1 })).toThrow("but got an array. Use `by`");
    expect(() => shuffleWithConstraints([1], { max_run: 1 } as any)).toThrow("must be an array");
    expect(() => shuffleWithConstraints([1], [], 0)).toThrow("max_attempts must be a positive");
  });
});

describe("sampleWithoutReplacement", () => {
  test("makes all samples equally likely", () => {
    const samples = allOrders([..."abcd"]).map((order) => order.slice(0, 3));
    expectDistribution(
      () => sampleWithoutReplacement([..."abcd"], 2).join(" "),
      [...new Set(samples)]
    );
  });

  test("throws if the size is not valid", () => {
    expect(() => sampleWithoutReplacement([1, 2], 3)).toThrow("cannot draw 3 items from an array");
    expect(() => sampleWithoutReplacement([1, 2], -1)).toThrow("size must be a non-negative");
    expect(() => sampleWithoutReplacement([1, 2], undefined)).toThrow("size must be a non-neg");
  });
});

describe("sampleWithReplacement", () => {
  test("makes all samples equally likely without weights", () => {
    const pairs = [..."abc"].flatMap((x) => [..."abc"].map((y) => `${x} ${y}`));
    expectDistribution(() => sampleWithReplacement([..."abc"], 2).join(" "), pairs);
  });

  test("follows the weights", () => {
    expectDistribution(() => sampleWithReplacement([..."abc"], 1, [6, 1, 3])[0], {
      a: 0.6,
      b: 0.1,
      c: 0.3,
    });
  });

  test("always returns items that can be chosen, even for the most extreme random numbers", () => {
    for (let n = 1; n <= 100; n++) {
      const items = Array.from({ length: n }, (_, i) => i);
      for (const weights of [undefined, items.map(() => 1), items.map(() => 0.1)]) {
        jest.spyOn(Math, "random").mockReturnValue(LARGEST_RANDOM);
        expect(sampleWithReplacement(items, 1, weights)).toEqual([n - 1]);
        jest.spyOn(Math, "random").mockReturnValue(0);
        expect(sampleWithReplacement(items, 1, weights)).toEqual([0]);
      }
    }

    jest.spyOn(Math, "random").mockReturnValue(0);
    expect(sampleWithReplacement(["never", "a", "never"], 1, [0, 1, 0])).toEqual(["a"]);
    jest.spyOn(Math, "random").mockReturnValue(LARGEST_RANDOM);
    expect(sampleWithReplacement(["never", "a", "never"], 1, [0, 1, 0])).toEqual(["a"]);
  });

  test("throws if the weights are not valid", () => {
    const sample = (weights: any) => () => sampleWithReplacement(["a", "b"], 1, weights);
    expect(sample([1, undefined])).toThrow("weights[1] must be a number, but got undefined");
    expect(sample([1, NaN])).toThrow("weights[1] must be a number");
    expect(sample(["1", "1"])).toThrow('weights[0] must be a number, but got "1"');
    expect(sample([2, -1])).toThrow("weights must not be negative");
    expect(sample([0, 0])).toThrow("must add up to a finite number greater than 0");
    expect(sample([1])).toThrow("there are 2 item(s) and 1 weight(s)");
    expect(sample([1, 1, 1])).toThrow("there are 2 item(s) and 3 weight(s)");
    expect(sample(null)).toThrow("weights must be an array");
  });

  test("throws if the size is not valid or there are no items", () => {
    expect(() => sampleWithReplacement([1, 2], undefined)).toThrow("size must be a non-negative");
    expect(() => sampleWithReplacement([], 1)).toThrow("empty array");
    expect(sampleWithReplacement([], 0)).toEqual([]);
  });
});

describe("sampleBernoulli", () => {
  test("returns 1 with probability p", () => {
    expectDistribution(() => String(sampleBernoulli(0.3)), { 0: 0.7, 1: 0.3 });
  });

  test("never returns 1 if p is 0, and always if p is 1", () => {
    jest.spyOn(Math, "random").mockReturnValue(0);
    expect(sampleBernoulli(0)).toBe(0);
    jest.spyOn(Math, "random").mockReturnValue(LARGEST_RANDOM);
    expect(sampleBernoulli(1)).toBe(1);
  });

  test("throws if p is not a probability", () => {
    expect(() => sampleBernoulli(1.1)).toThrow("p must be from 0 to 1");
    expect(() => sampleBernoulli(undefined)).toThrow("p must be a number");
  });
});

describe("continuous distributions", () => {
  test("sampleNormal", () => {
    expectContinuousDistribution(
      () => sampleNormal(10, 3),
      (x) => normalCdf((x - 10) / 3)
    );
  });

  test("sampleExponential", () => {
    expectContinuousDistribution(
      () => sampleExponential(0.2),
      (x) => 1 - Math.exp(-0.2 * x)
    );
  });

  test("sampleExGaussian", () => {
    const [mean, sd, rate] = [500, 50, 1 / 150];
    expectContinuousDistribution(
      () => sampleExGaussian(mean, sd, rate),
      (x) => {
        const z = (x - mean) / sd;
        const v = rate * sd;
        return normalCdf(z) - Math.exp((v * v) / 2 - rate * (x - mean)) * normalCdf(z - v);
      }
    );
  });

  test("sampleExGaussian with positive", () => {
    setSeed("jspsych");
    const samples = Array.from({ length: 1000 }, () => sampleExGaussian(0, 1, 1, true));
    expect(samples.every((x) => x > 0)).toBe(true);
  });

  test("are finite even if Math.random() returns 0", () => {
    const random = jest.spyOn(Math, "random");
    random.mockReturnValueOnce(0).mockReturnValueOnce(0.5);
    expect(sampleExponential(1)).toBeCloseTo(Math.log(2));
  });

  test("throw if the parameters are not valid", () => {
    expect(() => sampleNormal(0, undefined)).toThrow("standard_deviation must be a number");
    expect(() => sampleNormal(0, -1)).toThrow("standard_deviation must not be negative");
    expect(() => sampleExponential(0)).toThrow("rate must be greater than 0");
    expect(() => sampleExGaussian(0, 1, -1)).toThrow("rate must be greater than 0");
    expect(() => sampleExGaussian(-1000, 1, 1, true)).toThrow("almost never positive");
  });
});

describe("randomWords", () => {
  test("returns the given number of words", () => {
    expect(typeof randomWords()).toBe("string");
    expect(randomWords({ exactly: 3 })).toHaveLength(3);
    expect(randomWords({ exactly: 0 })).toEqual([]);
    expect(randomWords({ min: 2, max: 2 })).toHaveLength(2);
    expect(randomWords({ exactly: 3, join: " " }).split(" ")).toHaveLength(3);
    expect(randomWords({ exactly: 0, join: " " })).toBe("");
  });

  test("passes on `separator`", () => {
    expect(randomWords({ exactly: 1, wordsPerString: 2, separator: "-" })[0]).toMatch(
      /^[a-z]+-[a-z]+$/
    );
  });

  test("doesn't modify the options", () => {
    const options = { exactly: 2 };
    randomWords(options);
    expect(options).toEqual({ exactly: 2 });
  });

  test("throws if the options are not valid", () => {
    expect(() => randomWords({})).toThrow("either `exactly` or both `min` and `max`");
    expect(() => randomWords({ min: 2 })).toThrow("either `exactly` or both `min` and `max`");
    expect(() => randomWords({ min: 2, max: 1 })).toThrow("max must be greater than or equal");
    expect(() => randomWords({ exactly: -1 })).toThrow("exactly must not be negative");
    expect(() => randomWords({ exactly: 1, maxLength: 1 })).toThrow("maxLength must be at least 2");
  });
});

describe("randomInt", () => {
  test("makes all integers equally likely", () => {
    expectDistribution(() => String(randomInt(-2, 3)), ["-2", "-1", "0", "1", "2", "3"]);
  });
  test("throws if the boundaries are not integers", () => {
    expect(() => randomInt(0, 1.5)).toThrow("boundaries must be integers, but got 1.5");
    expect(() => randomInt("1" as any, 6)).toThrow('boundaries must be integers, but got "1"');
    expect(() => randomInt(5, undefined)).toThrow("boundaries must be integers");
  });
  test("generates random int between positive boundaries", () => {
    var samples = [];
    for (var i = 0; i < 1000; i++) {
      samples.push(randomInt(3, 10));
    }
    expect(
      samples.every((x) => {
        return x >= 3 && x <= 10;
      })
    ).toBe(true);
  });
  test("generates random int between negative boundaries", () => {
    var samples = [];
    for (var i = 0; i < 1000; i++) {
      samples.push(randomInt(-5, -1));
    }
    expect(
      samples.every((x) => {
        return x >= -5 && x <= -1;
      })
    ).toBe(true);
  });
  test("setting upper < lower throws an error", () => {
    expect(() => {
      randomInt(1, 0);
    }).toThrow();
  });
});

describe("setSeed", () => {
  test("Replaces Math.random() with seedable RNG", () => {
    setSeed("jspsych");

    const r1_1 = Math.random();
    const r1_2 = Math.random();

    setSeed("jspsych");

    const r2_1 = Math.random();
    const r2_2 = Math.random();

    expect(r1_1).toEqual(r2_1);
    expect(r1_2).toEqual(r2_2);
  });

  test("generates a random seed if none is given", () => {
    const seeds = [setSeed(), setSeed(), setSeed(null), setSeed(null)];
    expect(new Set(seeds).size).toBe(4);
    expect(seeds.every((seed) => typeof seed === "string")).toBe(true);

    setSeed(seeds[0]);
    const value = Math.random();
    setSeed(seeds[0]);
    expect(Math.random()).toBe(value);
  });

  test("throws if the seed is an object", () => {
    expect(() => setSeed({} as any)).toThrow("seed must be a string, but got an object");
  });
});
