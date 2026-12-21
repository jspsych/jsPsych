import { startTimeline } from "@jspsych/test-utils";

import WebgazerValidatePlugin from "./index";

class WebGazerStub {
  static info = { name: "webgazer", version: "0.0.0", data: {} };
  initialize = jest.fn().mockResolvedValue(undefined);
  startSampleInterval = jest.fn();
  stopSampleInterval = jest.fn();
  onGazeUpdate = jest.fn().mockReturnValue(jest.fn());
  pause = jest.fn();
}

test("validation positions its points relative to the viewport with a progress bar", async () => {
  const animationFrame = jest.spyOn(window, "requestAnimationFrame").mockReturnValue(1);
  try {
    const { displayElement, finished, jsPsych } = await startTimeline(
      [
        {
          type: WebgazerValidatePlugin,
          validation_point_coordinates: "center-offset-pixels",
          validation_points: [[-80, 35]],
          validation_duration: 0,
          time_to_saccade: 0,
        },
      ],
      { extensions: [{ type: WebGazerStub }], show_progress_bar: true }
    );
    const stage = displayElement.querySelector<HTMLElement>("#webgazer-validate-container");
    const point = stage.querySelector<HTMLElement>(".validation-point");

    expect(stage.style.position).toBe("fixed");
    expect(point.style.left).toContain("50%");
    expect(point.style.top).toContain("50%");

    jsPsych.abortExperiment();
    await finished;
  } finally {
    animationFrame.mockRestore();
  }
});
