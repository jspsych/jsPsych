import { flushPromises, startTimeline } from "@jspsych/test-utils";
import type { JsPsychExtension } from "jspsych";

import WebgazerInitCameraPlugin from "./index";

class WebGazerStub implements JsPsychExtension {
  static info = { name: "webgazer", version: "0.0.0", data: {} };
  preview = document.createElement("div");
  pendingStart: Promise<void>;
  initialize = ({ pendingStart }: { pendingStart?: Promise<void> }) => {
    this.pendingStart = pendingStart;
    this.preview.id = "webgazerVideoContainer";
    this.preview.style.cssText = "position: fixed; top: 0; left: 0; display: none;";
    this.preview.innerHTML = '<div id="webgazerFaceFeedbackBox" style="border-color: red"></div>';
    Object.defineProperties(this.preview, {
      offsetWidth: { value: 320 },
      offsetHeight: { value: 240 },
    });
    document.body.append(this.preview);
    return Promise.resolve();
  };
  isInitialized = () => !this.pendingStart;
  start = () => this.pendingStart;
  showVideo = jest.fn(() => (this.preview.style.display = "block"));
  hideVideo = jest.fn(() => (this.preview.style.display = "none"));
  resume = jest.fn();
  pause = jest.fn();
  on_start = jest.fn();
  on_load = jest.fn();
  on_finish = jest.fn().mockReturnValue({});
}

async function startCameraTrial(pendingStart?: Promise<void>) {
  return startTimeline(
    [{ type: WebgazerInitCameraPlugin, instructions: "Center your face.", button_text: "Next" }],
    { extensions: [{ type: WebGazerStub, params: { pendingStart } }], show_progress_bar: true }
  );
}

test("camera setup keeps the preview in its original parent and clears its layout on Continue", async () => {
  const { jsPsych, displayElement, finished } = await startCameraTrial();
  const camera = jsPsych.extensions.webgazer as WebGazerStub;
  const button = displayElement.querySelector<HTMLButtonElement>("#jspsych-wg-cont");
  const stage = displayElement.querySelector<HTMLElement>("#webgazer-init-container");
  const feedback = camera.preview.querySelector<HTMLElement>("#webgazerFaceFeedbackBox");

  expect(stage.style.position).toBe("fixed");
  expect(stage.querySelector('[role="region"]').textContent).toContain("Center your face.");
  expect(camera.preview.parentElement).toBe(document.body);
  expect(button.textContent).toBe("Next");
  expect(button.disabled).toBe(true);

  feedback.style.borderColor = "green";
  await flushPromises();
  expect(button.disabled).toBe(false);
  feedback.style.borderColor = "red";
  await flushPromises();
  expect(button.disabled).toBe(true);
  feedback.style.borderColor = "green";
  await flushPromises();
  button.click();
  await finished;

  expect(camera.preview.parentElement).toBe(document.body);
  expect(camera.preview.style.top).toBe("0px");
  expect(camera.preview.style.display).toBe("none");
  expect(document.querySelector("#webgazer-center-style")).toBeNull();
  expect(jsPsych.data.get().values()[0].load_time).toEqual(expect.any(Number));
});

test("aborting camera setup hides the preview and clears its layout", async () => {
  const { jsPsych, finished } = await startCameraTrial();
  const camera = jsPsych.extensions.webgazer as WebGazerStub;
  expect(camera.preview.style.display).toBe("block");

  jsPsych.abortExperiment("Stopped");
  await finished;
  await flushPromises();

  expect(camera.preview.parentElement).toBe(document.body);
  expect(camera.preview.style.top).toBe("0px");
  expect(camera.preview.style.display).toBe("none");
  expect(document.querySelector("#webgazer-center-style")).toBeNull();
});

test.each(["success", "failure"])(
  "camera startup %s after abort leaves the end message",
  async (result) => {
    let resolveStart: () => void;
    let rejectStart: (error: Error) => void;
    const pending = new Promise<void>((resolve, reject) => {
      resolveStart = resolve;
      rejectStart = reject;
    });
    const { jsPsych, displayElement, finished } = await startCameraTrial(pending);
    const camera = jsPsych.extensions.webgazer as WebGazerStub;

    jsPsych.abortExperiment("Stopped");
    await finished;
    if (result === "success") {
      resolveStart();
    } else {
      rejectStart(new Error("Camera unavailable"));
    }
    await flushPromises();

    expect(displayElement.innerHTML).toBe("Stopped");
    expect(camera.showVideo).not.toHaveBeenCalled();
    expect(document.querySelector("#webgazer-center-style")).toBeNull();
  }
);
