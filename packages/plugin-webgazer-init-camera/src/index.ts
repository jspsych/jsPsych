import type WebGazerExtension from "@jspsych/extension-webgazer";
import { JsPsych, JsPsychPlugin, ParameterType, TrialType } from "jspsych";

import { version } from "../package.json";

const info = <const>{
  name: "webgazer-init-camera",
  version: version,
  parameters: {
    /** Instructions for the participant to follow. */
    instructions: {
      type: ParameterType.HTML_STRING,
      default: `
            <p>Position your head so that the webcam has a good view of your eyes.</p>
            <p>Center your face in the box and look directly towards the camera.</p>
            <p>It is important that you try and keep your head reasonably still throughout the experiment, so please take a moment to adjust your setup to be comfortable.</p>
            <p>When your face is centered in the box and the box is green, you can click to continue.</p>`,
    },
    /** The text for the button that participants click to end the trial. */
    button_text: {
      type: ParameterType.STRING,
      default: "Continue",
    },
  },
  data: {
    /** The time it took for webgazer to initialize. This can be a long time in some situations, so this
     * value is recorded for troubleshooting when participants are reporting difficulty.
     */
    load_time: {
      type: ParameterType.INT,
    },
  },
  // prettier-ignore
  citations: '__CITATIONS__',
};

type Info = typeof info;

/**
 * This plugin initializes the camera and helps the participant center their face in the camera view for
 * using the the [WebGazer extension](../extensions/webgazer.md). For a narrative description of eye
 * tracking with jsPsych, see the [eye tracking overview](../overview/eye-tracking.md).
 *
 * @author Josh de Leeuw
 * @see {@link https://www.jspsych.org/latest/plugins/webgazer-init-camera/ webgazer-init-camera plugin} and
 * {@link https://www.jspsych.org/latest/overview/eye-tracking/ eye-tracking overview} documentation on jspsych.org
 */
class WebgazerInitCameraPlugin implements JsPsychPlugin<Info> {
  static info = info;

  constructor(private jsPsych: JsPsych) {}

  trial(display_element: HTMLElement, trial: TrialType<Info>, on_load: () => void) {
    const extension = this.jsPsych.extensions.webgazer as WebGazerExtension;

    let trial_complete;

    var start_time = performance.now();
    const container = document.createElement("div");
    container.id = "webgazer-init-container";
    display_element.replaceChildren(container);

    const showTrial = () => {
      if (!container.isConnected) {
        return;
      }
      on_load();
      const load_time = Math.round(performance.now() - start_time);
      container.style.cssText = "position: fixed; inset: 0; display: flex; flex-direction: column;";
      container.innerHTML = `
          <style id='webgazer-center-style'></style>
          <div class='jspsych-webgazer-preview-space' aria-hidden='true' style='flex: none;'></div>
          <div role='region' aria-label='Camera setup instructions' tabindex='0'
            style='min-height: 0; overflow: auto; width: 100%; max-width: 800px; margin-inline: auto; box-sizing: border-box; padding: 0 16px 16px; overflow-wrap: anywhere;'>
            ${trial.instructions}
            <button id='jspsych-wg-cont' class='jspsych-btn' disabled>${trial.button_text}</button>
          </div>`;
      extension.showVideo();
      extension.resume();

      const spacer = container.querySelector<HTMLElement>(".jspsych-webgazer-preview-space");
      const style = container.querySelector("#webgazer-center-style");
      const button = container.querySelector<HTMLButtonElement>("#jspsych-wg-cont");
      const progressBar = this.jsPsych
        .getDisplayContainerElement()
        .querySelector("#jspsych-progressbar-container");
      const preview = document.getElementById("webgazerVideoContainer");

      const updateLayout = () => {
        const progressBottom = Math.max(0, progressBar?.getBoundingClientRect().bottom ?? 0);
        container.style.top = `${progressBottom}px`;
        if (!preview?.offsetWidth || !preview.offsetHeight) {
          return;
        }

        // Scale the whole preview so the feedback box follows the video. Reserve space for text.
        const scale = Math.min(
          1,
          container.clientWidth / preview.offsetWidth,
          container.clientHeight / 2 / preview.offsetHeight
        );
        const margin = 20;
        spacer.style.height = `${margin + preview.offsetHeight * scale}px`;
        style.textContent = `#webgazerVideoContainer {
          top: ${progressBottom + margin}px !important;
          left: 50% !important;
          transform: translateX(-50%) scale(${scale}) !important;
          transform-origin: top center !important;
        }`;
      };
      updateLayout();
      window.addEventListener("resize", updateLayout);
      const resizeObserver =
        typeof ResizeObserver === "undefined" ? null : new ResizeObserver(updateLayout);
      if (progressBar) {
        resizeObserver?.observe(progressBar);
      }
      if (preview) {
        resizeObserver?.observe(preview);
      }

      const updateFaceFeedback = () => {
        const box = document.getElementById("webgazerFaceFeedbackBox");
        if (box?.style.borderColor === "green") {
          button.disabled = false;
        } else if (box?.style.borderColor === "red") {
          button.disabled = true;
        }
      };
      const cleanup = () => {
        observer.disconnect();
        resizeObserver?.disconnect();
        window.removeEventListener("resize", updateLayout);
        extension.pause();
        extension.hideVideo();
        style.remove();
      };
      const observer = new MutationObserver(() => {
        if (!container.isConnected) {
          cleanup();
        } else {
          updateFaceFeedback();
        }
      });
      updateFaceFeedback();
      observer.observe(document, {
        attributes: true,
        attributeFilter: ["style"],
        childList: true,
        subtree: true,
      });
      button.addEventListener("click", () => {
        cleanup();
        this.jsPsych.finishTrial({ load_time });
        trial_complete();
      });
    };

    if (!extension.isInitialized()) {
      extension
        .start()
        .then(() => {
          showTrial();
        })
        .catch((error) => {
          if (!container.isConnected) {
            return;
          }
          console.log(error);
          display_element.innerHTML = `<p>The experiment cannot continue because the eye tracker failed to start.</p>
              <p>This may be because of a technical problem or because you did not grant permission for the page to use your camera.</p>`;
        });
    } else {
      showTrial();
    }

    return new Promise((resolve) => {
      trial_complete = resolve;
    });
  }
}

export default WebgazerInitCameraPlugin;
