import { clickTarget, startTimeline } from "@jspsych/test-utils";
import { initJsPsych } from "jspsych";

import htmlAudioResponse from ".";

class FakeRecorder extends EventTarget {
  state: RecordingState = "inactive";

  constructor(private chunk: Blob) {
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
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

describe("html-audio-response", () => {
  test("saves the base64 data when the MIME type has a codec list", async () => {
    const jsPsych = initJsPsych();
    const recorder = new FakeRecorder(
      new Blob(["audio data"], { type: "audio/webm;codecs=opus,pcm" })
    );
    jest
      .spyOn(jsPsych.pluginAPI, "getMicrophoneRecorder")
      .mockReturnValue(recorder as unknown as MediaRecorder);

    const { displayElement, getData, finished } = await startTimeline(
      [{ type: htmlAudioResponse, stimulus: "foo", recording_duration: null }],
      jsPsych
    );

    await clickTarget(displayElement.querySelector("#finish-trial"));
    await finished;

    expect(getData().values()[0].response).toBe(btoa("audio data"));
  });
});
