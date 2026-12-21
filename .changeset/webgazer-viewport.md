---
"@jspsych/plugin-webgazer-calibrate": patch
"@jspsych/plugin-webgazer-init-camera": patch
"@jspsych/plugin-webgazer-validate": patch
---

Position WebGazer calibration and validation points relative to the browser viewport. This prevents the jsPsych progress bar from shifting the points and adding scrollable space.

Keep the camera preview below the progress bar and let participants scroll the setup instructions on smaller screens.
