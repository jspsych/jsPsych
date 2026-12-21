/** Build-time shared markup: slider plugins need no newer jsPsych runtime for this option. */
export function sliderTicks(values: readonly number[], min: number, max: number): string {
  if (max <= min || !values.length) {
    return "";
  }

  const ticks = [...new Set(values)].filter(
    (value) => Number.isFinite(value) && value >= min && value <= max
  );
  if (!ticks.length) {
    return "";
  }

  // The thumb is 15px wide in jspsych.css. The first and last values are at its center,
  // not at the edges of the track. Logical coordinates work for right-to-left scales too.
  const marks = ticks.map((value) => {
    const position = ((value - min) / (max - min)) * 100;
    return `<span style="position:absolute; inset-inline-start:${position}%; height:100%; border-inline-start:1px solid currentColor"></span>`;
  });
  return `<div class="jspsych-slider-ticks" aria-hidden="true" style="position:relative; height:0.4em; margin-block-start:0.45em; margin-inline:7.5px; pointer-events:none">${marks.join(
    ""
  )}</div>`;
}
