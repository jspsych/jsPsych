import { pressKey, simulateTimeline, startTimeline } from "@jspsych/test-utils";
import { initJsPsych } from "jspsych";

import videoSliderResponse from ".";

jest.useFakeTimers();

beforeAll(() => {
  window.HTMLMediaElement.prototype.pause = () => {};
});

test("shows ticks at the requested scale values", async () => {
  const { displayElement, expectFinished } = await startTimeline([
    { type: videoSliderResponse, stimulus: ["foo.mp4"], min: -10, max: 10, ticks: [-10, -5, 10] },
  ]);
  const marks = displayElement.querySelector(".jspsych-slider-ticks");
  expect(marks).not.toBeNull();
  expect(Array.from(marks.children, (tick: HTMLElement) => tick.style.insetInlineStart)).toEqual([
    "0%",
    "25%",
    "100%",
  ]);
  displayElement.querySelector<HTMLButtonElement>("button").click();
  await expectFinished();
});

describe("video-slider-response", () => {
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
