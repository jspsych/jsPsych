import { clickTarget, simulateTimeline, startTimeline } from "@jspsych/test-utils";
import { initJsPsych } from "jspsych";

import canvasButtonResponse from ".";

function drawRect(c) {
  var ctx = c.getContext("2d");
  ctx.beginPath();
  ctx.rect(150, 225, 200, 50);
  ctx.stroke();
}

jest.useFakeTimers();

describe("canvas-button-response", () => {
  test("disables both buttons and keeps the click time until the trial ends", async () => {
    const { displayElement, expectRunning, expectFinished, getData } = await startTimeline([
      {
        type: canvasButtonResponse,
        stimulus: drawRect,
        choices: ["Left", "Right"],
        response_ends_trial: false,
        trial_duration: 1000,
      },
    ]);

    const buttons = displayElement.querySelectorAll("button");
    expect(Array.from(buttons, (button) => button.textContent)).toEqual(["Left", "Right"]);

    jest.advanceTimersByTime(250);
    await clickTarget(buttons[1]);
    await expectRunning();
    buttons.forEach((button) => expect(button.disabled).toBe(true));

    jest.advanceTimersByTime(750);
    await expectFinished();
    expect(getData().values()[0]).toMatchObject({ response: 1, rt: 250 });
  });

  test("records a null response and reaction time on timeout without a click", async () => {
    const { expectFinished, getData } = await startTimeline([
      {
        type: canvasButtonResponse,
        stimulus: drawRect,
        choices: ["Left", "Right"],
        trial_duration: 1000,
      },
    ]);

    jest.advanceTimersByTime(1000);
    await expectFinished();
    expect(getData().values()[0]).toMatchObject({ response: null, rt: null });
  });
});

describe("canvas-button-response simulation", () => {
  test("data mode works", async () => {
    const timeline = [
      {
        type: canvasButtonResponse,
        stimulus: drawRect,
        choices: ["click"],
      },
    ];

    const { expectFinished, getData } = await simulateTimeline(timeline);

    await expectFinished();

    expect(getData().values()[0].rt).toBeGreaterThan(0);
    expect(getData().values()[0].response).toBe(0);
  });

  // can't run this until we mock canvas elements.
  test("visual mode works", async () => {
    const jsPsych = initJsPsych();

    const timeline = [
      {
        type: canvasButtonResponse,
        stimulus: drawRect,
        choices: ["click"],
      },
    ];

    const { expectFinished, expectRunning, getHTML, getData } = await simulateTimeline(
      timeline,
      "visual",
      {},
      jsPsych
    );

    await expectRunning();

    expect(getHTML()).toContain("canvas");

    jest.runAllTimers();

    await expectFinished();

    expect(getData().values()[0].rt).toBeGreaterThan(0);
    expect(getData().values()[0].response).toBe(0);
  });
});
