---
"@jspsych/plugin-audio-slider-response": minor
"@jspsych/plugin-canvas-slider-response": minor
"@jspsych/plugin-html-slider-response": minor
"@jspsych/plugin-image-slider-response": minor
"@jspsych/plugin-survey-likert": minor
"@jspsych/plugin-survey-multi-choice": minor
"@jspsych/plugin-survey-multi-select": minor
"@jspsych/plugin-survey-text": minor
"@jspsych/plugin-video-slider-response": minor
---

Screen readers now announce the question with each slider, text field and group of options. In survey-multi-select, the question's `id` changes from `survey-question`, which every question had, to `jspsych-survey-multi-select-prompt-<question index>`.
