import { clickTarget, pressKey, simulateTimeline, startTimeline } from "@jspsych/test-utils";
import { initJsPsych } from "jspsych";

import videoSliderResponse from ".";

jest.useFakeTimers();

beforeAll(() => {
  window.HTMLMediaElement.prototype.pause = () => {};
});

describe("video-slider-response", () => {
  test.each([
    ["How safe did you feel?", "jspsych-video-slider-response-prompt"],
    [null, "jspsych-video-slider-response-labels"],
  ])("names the slider for screen readers (prompt: %s)", async (prompt, name_ids) => {
    const { displayElement, expectFinished } = await startTimeline([
      {
        type: videoSliderResponse,
        stimulus: ["foo.mp4"],
        labels: ["not safe", "very safe"],
        prompt,
      },
    ]);

    const slider = displayElement.querySelector("#jspsych-video-slider-response-response");
    expect(slider.getAttribute("aria-labelledby")).toBe(name_ids);
    expect(slider.getAttribute("aria-describedby")).toBe(
      prompt ? "jspsych-video-slider-response-labels" : null
    );
    expect(displayElement.querySelector("#" + name_ids).textContent).toBe(
      prompt ?? "not safevery safe"
    );

    await clickTarget(displayElement.querySelector("#jspsych-video-slider-response-next"));
    await expectFinished();
  });

  test("throws error when stimulus is not array #1537", async () => {
    const jsPsych = initJsPsych();

    const timeline = [
      {
        type: videoSliderResponse,
        stimulus: "foo.mp4",
      },
    ];

    await expect(async () => {
      await jsPsych.run(timeline);
    }).rejects.toThrow();
  });
});

describe("video-slider-response simulation", () => {
  test("data mode works", async () => {
    const timeline = [
      {
        type: videoSliderResponse,
        stimulus: ["foo.mp4"],
      },
    ];

    const { expectFinished, getData } = await simulateTimeline(timeline);

    await expectFinished();

    expect(getData().values()[0].rt).toBeGreaterThan(0);
    expect(getData().values()[0].response).toBeGreaterThanOrEqual(0);
    expect(getData().values()[0].response).toBeLessThanOrEqual(100);
  });

  // can't run this until we mock video elements.
  test("visual mode works", async () => {
    const jsPsych = initJsPsych();

    const timeline = [
      {
        type: videoSliderResponse,
        stimulus: ["foo.mp4"],
        prompt: "foo",
      },
    ];

    const { expectFinished, expectRunning, getHTML, getData } = await simulateTimeline(
      timeline,
      "visual",
      {},
      jsPsych
    );

    await expectRunning();

    expect(getHTML()).toContain("foo");

    jest.runAllTimers();

    await expectFinished();

    expect(getData().values()[0].rt).toBeGreaterThan(0);
    expect(getData().values()[0].response).toBeGreaterThanOrEqual(0);
    expect(getData().values()[0].response).toBeLessThanOrEqual(100);
  });
});
