import { JsPsych } from "jspsych";

import RecordVideoExtension from ".";

class FakeRecorder extends EventTarget {
  constructor(public mimeType: string, private chunk: Blob) {
    super();
  }

  start() {}

  stop() {
    this.dispatchEvent(Object.assign(new Event("dataavailable"), { data: this.chunk }));
  }
}

describe("record-video extension", () => {
  test("saves the base64 data when the MIME type has a codec list", async () => {
    const mimeType = "video/webm;codecs=vp9,opus";
    const recorder = new FakeRecorder(mimeType, new Blob(["video data"], { type: mimeType }));
    const extension = new RecordVideoExtension({
      pluginAPI: { getCameraRecorder: () => recorder },
    } as unknown as JsPsych);

    extension.on_start();
    extension.on_load();
    const data = await extension.on_finish();

    expect(data.record_video_data).toBe(btoa("video data"));
  });
});
