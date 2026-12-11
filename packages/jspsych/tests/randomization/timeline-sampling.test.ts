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

  test("rejects groups with indices that don't exist", async () => {
    await expect(
      runTimeline({ sample: { type: "alternate-groups", groups: [[0], [6]] } })
    ).rejects.toThrow("selected index 6, but there are only 6 sets of timeline variables");
  });
});
