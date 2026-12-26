import htmlKeyboardResponse from "@jspsych/plugin-html-keyboard-response";
import { pressKey, startTimeline } from "@jspsych/test-utils";

const trial = { type: htmlKeyboardResponse, stimulus: "foo" };

describe("The focus at the start of a trial", () => {
  test("moves to the content of each trial, for screen readers", async () => {
    const onFocus = jest.fn();
    const { displayElement } = await startTimeline([trial, trial, trial]);
    displayElement.addEventListener("focus", onFocus);

    expect(document.activeElement).toBe(displayElement);
    for (const trialsStarted of [1, 2]) {
      await pressKey("a");
      expect(document.activeElement).toBe(displayElement);
      expect(onFocus).toHaveBeenCalledTimes(trialsStarted);
    }
  });

  test("stays where the trial puts it", async () => {
    const { displayElement } = await startTimeline([
      {
        ...trial,
        stimulus: "<input />",
        on_load: () => document.querySelector("input").focus(),
      },
    ]);

    expect(document.activeElement).toBe(displayElement.querySelector("input"));
  });

  test("lets key presses reach the trial", async () => {
    const { displayElement, expectFinished } = await startTimeline([trial]);

    displayElement.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));

    await expectFinished();
  });
});
