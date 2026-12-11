---
"@jspsych/extension-record-video": patch
"@jspsych/plugin-html-video-response": patch
"@jspsych/plugin-html-audio-response": patch
---

Fix the saved recording data when the recorder's MIME type lists more than one codec, such as `video/webm;codecs=vp9,opus` (#3445). The base64 data was taken from after the first comma of the data URL, so the data saved was the end of the codec list (e.g. `opus;base64`) instead of the recording.
