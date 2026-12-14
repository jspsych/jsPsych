---
"jspsych": patch
---

Fix the progress bar (and `jsPsych.getProgress().percent_complete`) when a timeline is skipped by its `conditional_function` or repeated by its `loop_function` (#3351). Skipped timelines now count as completed, and trials from extra loop iterations no longer count towards the progress, so they can't take up the share of the trials and repetitions that follow. The automatic progress bar is now also updated when a trial starts and when the experiment finishes, so it reflects skipped timelines straight away.
