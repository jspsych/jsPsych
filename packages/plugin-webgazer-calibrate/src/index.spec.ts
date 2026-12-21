import { startTimeline } from "@jspsych/test-utils";

import WebgazerCalibratePlugin from "./index";

class WebGazerStub {
  static info = { name: "webgazer", version: "0.0.0", data: {} };
  initialize = jest.fn().mockResolvedValue(undefined);
  resume = jest.fn();
  startMouseCalibration = jest.fn();
  stopMouseCalibration = jest.fn();
  pause = jest.fn();
  hideVideo = jest.fn();
  hidePredictions = jest.fn();
}

test("calibration positions its points relative to the viewport with a progress bar", async () => {
  const { displayElement, finished } = await startTimeline(
    [{ type: WebgazerCalibratePlugin, calibration_points: [[90, 90]] }],
    { extensions: [{ type: WebGazerStub }], show_progress_bar: true }
  );
  const stage = displayElement.querySelector<HTMLElement>("#webgazer-calibrate-container");
  const point = stage.querySelector<HTMLElement>("#calibration-point");

  expect(stage.style.position).toBe("fixed");
  expect(point.style.left).toBe("90%");
  expect(point.style.top).toBe("90%");

  point.click();
  await finished;
});
