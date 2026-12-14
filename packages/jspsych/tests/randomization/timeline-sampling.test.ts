// Tests the sampling of timeline variables with the actual randomization module, which is mocked in
// Timeline.spec.ts

import { initJsPsych } from "../../src";

class TestPlugin {
  static info = {
    name: "test",
    version: "1.0.0",
    parameters: { value: { default: undefined } },
    data: {},
  };

  constructor(private jsPsych: any) {}

  trial(_: HTMLElement, trial: any) {
    this.jsPsych.finishTrial({ value: trial.value });
  }
}

/** Runs a timeline with six sets of timeline variables and returns the indices of those it used. */
async function runTimeline(options: any): Promise<number[]> {
  const jsPsych = initJsPsych();
  await jsPsych.run([
    {
      timeline: [{ type: TestPlugin as any, value: jsPsych.timelineVariable("i") }],
      timeline_variables: [0, 1, 2, 3, 4, 5].map((i) => ({ i })),
      ...options,
    },
  ]);
  return jsPsych.data.get().select("value").values;
}

let warn: jest.SpyInstance;

beforeEach(() => {
  warn = jest.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("sampling of timeline variables", () => {
  test("uses the requested number of trials", async () => {
    const sorted = async (sample: any) => (await runTimeline({ sample })).sort();

    expect(await sorted({ type: "with-replacement", size: 10 })).toHaveLength(10);
    expect(new Set(await sorted({ type: "without-replacement", size: 4 })).size).toBe(4);
    expect(await sorted({ type: "fixed-repetitions", size: 2 })).toEqual([
      0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5,
    ]);
  });

  test.each(["with-replacement", "without-replacement", "fixed-repetitions"])(
    "rejects `%s` sampling without a size",
    async (type) => {
      await expect(runTimeline({ sample: { type } })).rejects.toThrow(
        `Invalid \`sample\` parameter of type "${type}" in a timeline: `
      );
    }
  );

  test("rejects samples that are larger than the number of timeline variables", async () => {
    await expect(runTimeline({ sample: { type: "without-replacement", size: 7 } })).rejects.toThrow(
      "cannot draw 7 items from an array of 6"
    );
  });

  test.each([
    ["a missing weight", [1, 1, undefined, 1, 1, 1]],
    ["strings", ["1", "1", "1", "1", "1", "1"]],
    ["too many weights", [1, 1, 1, 1, 1, 1, 1]],
    ["only zeros", [0, 0, 0, 0, 0, 0]],
  ])("rejects weights with %s", async (_, weights) => {
    await expect(
      runTimeline({ sample: { type: "with-replacement", size: 12, weights } })
    ).rejects.toThrow("weight");
  });

  test("alternates between groups even if `randomize_order` is used", async () => {
    for (let i = 0; i < 20; i++) {
      const order = await runTimeline({
        sample: { type: "alternate-groups", groups: [[0, 1, 2], [3, 4, 5]] }, // prettier-ignore
        randomize_order: true,
      });
      expect(order.map((index) => index < 3)).toEqual([true, false, true, false, true, false]);
    }
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("`randomize_order` is ignored"));
  });

  test("alternates until the smallest group runs out, with a warning", async () => {
    const order = await runTimeline({
      sample: { type: "alternate-groups", groups: [[0, 1, 2, 3], [4, 5]] }, // prettier-ignore
    });
    expect(order.map((index) => index < 4)).toEqual([true, false, true, false]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("different lengths (4, 2)"));
  });

  test.each([
    ["the name of a timeline variable", "parity"],
    ["a function", (variables: any) => variables.i % 2],
  ])("satisfies constraints that use %s", async (_, by) => {
    const order = await runTimeline({
      timeline_variables: [0, 1, 2, 3, 4, 5].map((i) => ({ i, parity: i % 2 })),
      sample: {
        type: "shuffle-with-constraints",
        repetitions: 3,
        constraints: [{ by, max_run: 2 }],
      },
      randomize_order: true,
    });
    expect([...order].sort()).toEqual([0, 1, 2, 3, 4, 5].flatMap((i) => [i, i, i]));
    expect(order.map((i) => i % 2).join("")).not.toMatch(/000|111/);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("`randomize_order` is ignored"));
  });

  test("compares the sets of timeline variables if a constraint has no `by`", async () => {
    const order = await runTimeline({
      sample: {
        type: "shuffle-with-constraints",
        repetitions: 4,
        constraints: [{ min_distance: 4 }],
      },
    });
    expect(order).toHaveLength(24);
    expect(order.some((x, i) => order.slice(i + 1, i + 4).includes(x))).toBe(false);
  });

  test("rejects constraints that are not valid", async () => {
    await expect(runTimeline({ sample: { type: "shuffle-with-constraints" } })).rejects.toThrow(
      'Invalid `sample` parameter of type "shuffle-with-constraints" in a timeline: '
    );
    await expect(
      runTimeline({
        sample: { type: "shuffle-with-constraints", constraints: [{ by: "typo", max_run: 1 }] },
      })
    ).rejects.toThrow('none of them has the property "typo"');
    await expect(
      runTimeline({ sample: { type: "shuffle-with-constraints", size: 2, constraints: [] } })
    ).rejects.toThrow("use `repetitions` instead of `size`");
  });

  test("rejects groups with indices that don't exist", async () => {
    await expect(
      runTimeline({ sample: { type: "alternate-groups", groups: [[0], [6]] } })
    ).rejects.toThrow("selected index 6, but there are only 6 sets of timeline variables");
  });
});
