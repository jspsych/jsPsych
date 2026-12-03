import { MediaAPI } from "../../src/modules/plugin-api/MediaAPI";

describe("initializeCameraRecorder()", () => {
  it("uses the mimeType provided by the user", () => {
    const mediaRecorderMock = jest.fn();

    Object.defineProperty(mediaRecorderMock, "isTypeSupported", {
      configurable: true,
      value: jest.fn().mockReturnValue(true),
    });

    Object.defineProperty(global, "MediaRecorder", {
      configurable: true,
      writable: true,
      value: mediaRecorderMock,
    });

    const mediaAPI = new MediaAPI(false);
    const stream = {} as MediaStream;

    mediaAPI.initializeCameraRecorder(stream, {
      mimeType: "video/mp4",
    });

    expect(mediaRecorderMock).toHaveBeenCalledWith(stream, {
      mimeType: "video/mp4",
    });
  });

  it("uses a compatible mimeType when none is provided", () => {
    const mediaRecorderMock = jest.fn();

    Object.defineProperty(mediaRecorderMock, "isTypeSupported", {
      configurable: true,
      value: jest.fn().mockReturnValue(true),
    });

    Object.defineProperty(global, "MediaRecorder", {
      configurable: true,
      writable: true,
      value: mediaRecorderMock,
    });

    const mediaAPI = new MediaAPI(false);
    const stream = {} as MediaStream;

    mediaAPI.initializeCameraRecorder(stream);

    expect(mediaRecorderMock).toHaveBeenCalledWith(stream, {
      mimeType: "video/webm;codecs=vp9,opus",
    });
  });
});
