import { flushPromises } from "@jspsych/test-utils";

import { AudioPlayer } from "../../src/modules/plugin-api/AudioPlayer";
import { MediaAPI } from "../../src/modules/plugin-api/MediaAPI";

describe("audio loading", () => {
  let mediaAPI: MediaAPI;
  let load: jest.SpyInstance;
  let finishLoading: () => void;
  let failLoading: (error: any) => void;

  beforeEach(() => {
    mediaAPI = new MediaAPI(false);
    load = jest.spyOn(AudioPlayer.prototype, "load").mockImplementation(
      () =>
        new Promise<void>((resolve, reject) => {
          finishLoading = resolve;
          failLoading = reject;
        })
    );
  });

  afterEach(() => {
    load.mockRestore();
  });

  it("makes concurrent getAudioPlayer() calls for one file wait for the same load", async () => {
    const onResolve = jest.fn();
    const players = ["a.mp3", "a.mp3"].map((file) => mediaAPI.getAudioPlayer(file));
    players.forEach((player) => player.then(onResolve));

    await flushPromises();
    expect(onResolve).not.toHaveBeenCalled();

    finishLoading();
    const [first, second] = await Promise.all(players);
    expect(first).toBeInstanceOf(AudioPlayer);
    expect(second).toBe(first);

    // Once loaded, the file is served from the cache
    expect(await mediaAPI.getAudioPlayer("a.mp3")).toBe(first);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("does not report a file as preloaded while it is still loading", async () => {
    const onComplete = jest.fn();
    const onLoad = jest.fn();
    const player = mediaAPI.getAudioPlayer("a.mp3");
    mediaAPI.preloadAudio(["a.mp3"], onComplete, onLoad);

    await flushPromises();
    expect(onLoad).not.toHaveBeenCalled();
    expect(onComplete).not.toHaveBeenCalled();

    finishLoading();
    await player;
    await flushPromises();
    expect(onLoad).toHaveBeenCalledWith("a.mp3");
    expect(onComplete).toHaveBeenCalledTimes(1);

    // Files that have already been loaded are reported synchronously
    mediaAPI.preloadAudio(["a.mp3"], onComplete, onLoad);
    expect(onComplete).toHaveBeenCalledTimes(2);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("loads a file again after a failed attempt", async () => {
    const error = new Error("loading failed");
    const onError = jest.fn();
    mediaAPI.preloadAudio(["a.mp3"], undefined, undefined, onError);
    failLoading(error);
    await flushPromises();
    expect(onError).toHaveBeenCalledWith(error);

    const player = mediaAPI.getAudioPlayer("a.mp3");
    expect(load).toHaveBeenCalledTimes(2);
    finishLoading();
    expect(await player).toBeInstanceOf(AudioPlayer);
  });
});
