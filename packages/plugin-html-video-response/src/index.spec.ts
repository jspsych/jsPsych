import { clickTarget, startTimeline } from "@jspsych/test-utils";
import { initJsPsych } from "jspsych";

import htmlVideoResponse from ".";

class FakeRecorder extends EventTarget {
  state: RecordingState = "inactive";

  constructor(public mimeType: string, private chunk: Blob) {
    super();
  }

  start() {
    this.state = "recording";
    this.dispatchEvent(new Event("start"));
  }

  stop() {
    this.state = "inactive";
    this.dispatchEvent(Object.assign(new Event("dataavailable"), { data: this.chunk }));
    this.dispatchEvent(new Event("stop"));
  }
}

beforeAll(() => {
  URL.createObjectURL = jest.fn(() => "blob:recording");
  URL.revokeObjectURL = jest.fn();
});

describe("html-video-response", () => {
  test("saves the base64 data when the MIME type has a codec list", async () => {
    const mimeType = "video/webm;codecs=vp9,opus";
    const jsPsych = initJsPsych();
    const recorder = new FakeRecorder(mimeType, new Blob(["video data"], { type: mimeType }));
    jest
      .spyOn(jsPsych.pluginAPI, "getCameraRecorder")
      .mockReturnValue(recorder as unknown as MediaRecorder);

    const { displayElement, getData, finished } = await startTimeline(
      [{ type: htmlVideoResponse, stimulus: "foo" }],
      jsPsych
    );

    await clickTarget(displayElement.querySelector("#finish-trial"));
    await finished;

    expect(getData().values()[0].response).toBe(btoa("video data"));
  });
});
