jest.mock("../../jspsych/src/modules/plugin-api/AudioPlayer");

import {
  clickTarget,
  flushPromises,
  pressKey,
  simulateTimeline,
  startTimeline,
} from "@jspsych/test-utils";
import { initJsPsych } from "jspsych";

//@ts-expect-error mock
import { mockStop } from "../../jspsych/src/modules/plugin-api/AudioPlayer";
import audioSliderResponse from ".";

jest.useFakeTimers();

beforeEach(() => {
  jest.clearAllMocks();
});

test("shows ticks at the requested scale values", async () => {
  const { displayElement, expectFinished } = await startTimeline(
    [{ type: audioSliderResponse, stimulus: "foo.mp3", min: -10, max: 10, ticks: [-10, -5, 10] }],
    initJsPsych({ use_webaudio: false })
  );
  await flushPromises();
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

describe("audio-slider-response", () => {
  // this relies on AudioContext, which we haven't mocked yet
  it.skip("works with all defaults", async () => {
    const { expectFinished, expectRunning } = await startTimeline([
      {
        type: audioSliderResponse,
        stimulus: "foo.mp3",
      },
    ]);

    expectRunning();

    pressKey("a");

    expectFinished();

    await flushPromises();
  });

  it("works with use_webaudio:false", async () => {
    const jsPsych = initJsPsych({ use_webaudio: false });

    const { expectFinished, expectRunning, displayElement, getHTML } = await startTimeline(
      [
        {
          type: audioSliderResponse,
          stimulus: "foo.mp3",
        },
      ],
      jsPsych
    );

    await expectRunning();

    //jest.runAllTimers();

    clickTarget(displayElement.querySelector("button"));

    await expectFinished();
  });

  it("ends when trial_ends_after_audio is true and audio finishes", async () => {
    const jsPsych = initJsPsych({ use_webaudio: false });

    const { expectFinished, expectRunning } = await startTimeline(
      [
        {
          type: audioSliderResponse,
          stimulus: "foo.mp3",
          trial_ends_after_audio: true,
        },
      ],
      jsPsych
    );

    await expectRunning();

    jest.runAllTimers();

    await expectFinished();
  });

  it("prevents responses when response_allowed_while_playing is false", async () => {
    const jsPsych = initJsPsych({ use_webaudio: false });

    const { expectFinished, expectRunning, displayElement } = await startTimeline(
      [
        {
          type: audioSliderResponse,
          stimulus: "foo.mp3",
          response_allowed_while_playing: false,
        },
      ],
      jsPsych
    );

    await expectRunning();

    clickTarget(displayElement.querySelector("button"));

    await expectRunning();

    jest.runAllTimers();

    await expectRunning();

    clickTarget(displayElement.querySelector("button"));

    await expectFinished();
  });

  it("ends when trial_duration is shorter than the audio duration, stopping the audio", async () => {
    const jsPsych = initJsPsych({ use_webaudio: false });

    const { expectFinished, expectRunning } = await startTimeline(
      [
        {
          type: audioSliderResponse,
          stimulus: "foo.mp3",
          trial_duration: 500,
        },
      ],
      jsPsych
    );

    await expectRunning();

    expect(mockStop).not.toHaveBeenCalled();

    jest.advanceTimersByTime(500);

    expect(mockStop).toHaveBeenCalled();

    await expectFinished();
  });
});
describe("audio-slider-response simulation", () => {
  test("data mode works", async () => {
    const timeline = [
      {
        type: audioSliderResponse,
        stimulus: "foo.mp3",
      },
    ];

    const { expectFinished, getData } = await simulateTimeline(timeline);

    await expectFinished();

    expect(getData().values()[0].rt).toBeGreaterThan(0);
    expect(getData().values()[0].response).toBeGreaterThanOrEqual(0);
    expect(getData().values()[0].response).toBeLessThanOrEqual(100);
  });

  // can't run this until we mock Audio elements.
  test.skip("visual mode works", async () => {
    const jsPsych = initJsPsych({ use_webaudio: false });

    const timeline = [
      {
        type: audioSliderResponse,
        stimulus: "foo.mp3",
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
