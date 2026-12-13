# jspsych

## 8.5.0

### Minor Changes

- [#3694](https://github.com/jspsych/jsPsych/pull/3694) [`2fd137cb68057f386f26bc49ff7ab58ddda4cc52`](https://github.com/jspsych/jsPsych/commit/2fd137cb68057f386f26bc49ff7ab58ddda4cc52) Thanks [@htsukamoto5](https://github.com/htsukamoto5)! - Add real-time multiplayer support via a two-layer API/adapter architecture.

  **`jspsych`** — new top-level `jsPsych.multiplayer` module exposing shared data in which each participant writes their own data and everyone can read everyone's:

  - Sessions: `connect(adapter, options)` opens a session (cancellable with an `AbortSignal`, and given up after `connectTimeout`, 20 s by default) and `jsPsych.multiplayer` forwards every method to it. `disconnect()` closes it, or cancels a pending connect once the adapter has cleaned up. Reads keep returning the last state after the session closes.
  - Writing: `update(data)` shallow-merges into this participant's data (a key set to `undefined` is removed) and `replace(data)` replaces it. Reads reflect a write at once; the session sends one write at a time and combines writes made in the meantime. A failed write is retried with backoff until it succeeds or the connection closes. Data must be plain JSON.
  - Scopes: during a trial, reads and writes use that trial's own part of the shared data, so data from one trial never shows up in another. The scope defaults to the trial's position in the timeline, which is the same for every participant running the same timeline; the new `multiplayer_scope` trial parameter names it instead. `{ scope: "session" }` uses data that lasts the whole session, which is also the default outside trials. Later trials read an earlier trial's results from jsPsych's data.
  - Reading: `getAll()`, `get(participantId)`, `subscribe(callback)`, and `wait(condition, { timeout, signal, participants })` share one frozen snapshot per change. Subscriptions and waits made during a trial end with the trial, unless they use the session scope. Timeouts must be a positive number of milliseconds or `null` for none; anything else throws.
  - Presence: `presence()` reports each participant as `connected`, `away`, or `left` (after a configurable `dropoutTimeout`). `left` is final, and the group agrees on it: a participant who sees someone leave tells the group, and others who have also lost sight of them agree. A participant who reloads counts as having left, and sees `restarted` on their own side. Data left behind by someone who was already gone when a participant arrived isn't counted until they connect, so an earlier session on the same link can't trigger `onParticipantLeft`. `onParticipantLeft` and `onStatusChange` report dropouts and connection changes; `reconnectTimeout` gives up on a connection that stays down.
  - Groups: for backends that put arriving participants into groups, `group()` reports the group's `size`, `members`, and whether it is `sealed` (nobody new can join; the roster is final), and only members' data is shown. `waitForGroup({ timeout, signal })` resolves once the group is sealed, for a waiting room, and `sealGroup()` seals it early.
  - Shared randomness: `random(key)`, `randomInt(key, lower, upper)`, `shuffle(key, array)`, and `sample(key, array, size)` return the same values for every participant without sending anything. Each value is a pure function of the session's seed, the method, and the key, so call order, extra calls, and reloads don't matter. The seed is the adapter's session ID, or the `randomSeed` connect option.
  - Shared clock: `now()` returns the time on a clock the whole group shares, in ms since 1970, like `Date.now()`, and never goes backwards. It uses the backend's time when the adapter reports it through the optional `serverTimeOffset()` connection method (`clockSynced` is then `true`), and this computer's clock otherwise.
  - Data: by default every row of jsPsych's data recorded while connected gets the `multiplayer_participant_id` and `multiplayer_session_id` of the session it was recorded in, so a group's data can be joined; `recordIds: false` turns this off.
  - Errors: the API's own errors are `MultiplayerError`s whose `code` is `timeout`, `cancelled`, `participant_left`, `connection_lost`, `not_connected`, or `unsupported`.

  Backend adapters (e.g. JATOS, Firebase) and multiplayer plugins are distributed as separate packages in the [jspsych-multiplayer](https://github.com/jspsych/jspsych-multiplayer) ecosystem repository; this change adds only the core API and the `MultiplayerAdapter` / `MultiplayerConnection` interfaces they implement. A connection reports a `participantId` and a `sessionId` that is the same for every participant in the group, and can report the group's membership with the optional `group()` and `sealGroup()` methods; an adapter that forms groups must report a seal to every member.

## 8.4.0

### Minor Changes

- [#3741](https://github.com/jspsych/jsPsych/pull/3741) [`c0da89493d819abe2120c8a1340b1a4048b11247`](https://github.com/jspsych/jsPsych/commit/c0da89493d819abe2120c8a1340b1a4048b11247) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - Add the `jsPsych.adaptive` module with `createStaircase()` and `createInterleaved()` for adaptive staircase procedures (n-up/m-down rules, unequal and shrinking step sizes, bounds, stopping rules including discontinue and ceiling rules for span tasks, and interleaved tracks that use the seeded random number generator). Procedures share a common `AdaptiveProcedure` interface, so later procedures (such as QUEST) can be added and interleaved with staircases without changing the existing API.

### Patch Changes

- [#3730](https://github.com/jspsych/jsPsych/pull/3730) [`4a94750ace33e619f65564f0957ae3986fdca939`](https://github.com/jspsych/jsPsych/commit/4a94750ace33e619f65564f0957ae3986fdca939) Thanks [@SohamXYZDev](https://github.com/SohamXYZDev)! - Changes to `trial.data` made in `on_start` are now saved in the trial's data (#3727). This also changes when functions in a trial's `data` parameter are evaluated: they are now called right before the trial starts, like other dynamic parameters, so `on_start` sees their values. Before, they were called after the trial ended, when the data was saved. Values that depend on the response should be added in `on_finish`.

- [#3722](https://github.com/jspsych/jsPsych/pull/3722) [`f764a2b5117528d7d2b211edba48b7dd59a0e7e5`](https://github.com/jspsych/jsPsych/commit/f764a2b5117528d7d2b211edba48b7dd59a0e7e5) Thanks [@rmz-oz](https://github.com/rmz-oz)! - `save_trial_parameters` now works with the parameters that are available in all plugins, such as `css_classes` and `post_trial_gap`. Before, they were ignored with a "Non-existent parameter" warning and their values were not saved to the data.

  Functions passed to these parameters are now called when the trial starts, before `on_start`, so `on_start` and the plugin see their values. Before, they were called when the parameter was used; for example, a function passed to `post_trial_gap` was called after the trial ended.

## 8.3.1

### Patch Changes

- [#3725](https://github.com/jspsych/jsPsych/pull/3725) [`cf3ba827fe65a5aedb95f424575d463fe5eb2a64`](https://github.com/jspsych/jsPsych/commit/cf3ba827fe65a5aedb95f424575d463fe5eb2a64) Thanks [@SohamXYZDev](https://github.com/SohamXYZDev)! - Fix an issue where nested timeline and trial `data` parameters did not override parent timeline `data` parameters (#3714).

## 8.3.0

### Minor Changes

- [#3708](https://github.com/jspsych/jsPsych/pull/3708) [`a69d7ad7aca8a0b0d97c5893ab09a368bd9dda25`](https://github.com/jspsych/jsPsych/commit/a69d7ad7aca8a0b0d97c5893ab09a368bd9dda25) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - Added a CSS style to jspsych.css that renders `<kbd>` elements (or any element with class "jspsych-key") as a visual keycap. Wrapping a key name in `<kbd>` inside a trial renders it as a keycap, e.g. `Press <kbd>space</kbd> to continue.`

- [#3707](https://github.com/jspsych/jsPsych/pull/3707) [`a9f454ee58fda69173dbaa1ecfa4aa7797920031`](https://github.com/jspsych/jsPsych/commit/a9f454ee58fda69173dbaa1ecfa4aa7797920031) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - Added the ability to measure how long a response key was held down. The `getKeyboardResponse()` method of the keyboard plugin API gains an optional `wait_for_key_release` option; when true, the `callback_function` fires at key release instead of key press, and its payload includes an `rt_key_duration` field (the press-to-release duration in milliseconds) alongside the usual `key` and `rt`. The five `*-keyboard-response` plugins (html, image, audio, video, canvas) expose a matching `wait_for_key_release` trial parameter (default false) and record the new `rt_key_duration` data field. The release is matched to the press by the physical key (`KeyboardEvent.code`), so changing the shift state while holding a key (which changes `e.key`) does not prevent the release from being detected, and the `key` reported to the callback is always the value from the original keydown event. If the window loses focus while a key is held (a `blur` event), the browser stops delivering the eventual `keyup`; in that case the pending release is resolved with `rt_key_duration: null` (the hold duration cannot be measured) and the held-key state is cleared so it does not leak into the next trial.

## 8.2.3

### Patch Changes

- [#3557](https://github.com/jspsych/jsPsych/pull/3557) [`761ae3700cac5b56d26216e84d36b071ef34b2e3`](https://github.com/jspsych/jsPsych/commit/761ae3700cac5b56d26216e84d36b071ef34b2e3) Thanks [@jadeddelta](https://github.com/jadeddelta)! - parameter types will properly be checked in case of type mismatch, along with `ParameterType.SELECT` params properly using the `option` field to check if it is a valid parameter. this will only warn the developer, but in v9 we plan to make it error.

## 8.2.2

### Patch Changes

- [#3495](https://github.com/jspsych/jsPsych/pull/3495) [`1f535826a296556252d5c0c8da5cb6aaa8fec656`](https://github.com/jspsych/jsPsych/commit/1f535826a296556252d5c0c8da5cb6aaa8fec656) Thanks [@jadeddelta](https://github.com/jadeddelta)! - add a default `mimeType` of `"video/webm" to `initializeCameraRecorder()`

## 8.2.1

### Patch Changes

- [#3484](https://github.com/jspsych/jsPsych/pull/3484) [`e710cb01e8ab2f992d0be902016e3e6540197f67`](https://github.com/jspsych/jsPsych/commit/e710cb01e8ab2f992d0be902016e3e6540197f67) Thanks [@jadeddelta](https://github.com/jadeddelta)! - Patches some edge cases for `getCitations` and the build process that reads CITATION.CFF files to include citation info

## 8.2.0

### Minor Changes

- [#3385](https://github.com/jspsych/jsPsych/pull/3385) [`3948fdc0ac176584fe4b8fe0b9cca5ed6e8b3afc`](https://github.com/jspsych/jsPsych/commit/3948fdc0ac176584fe4b8fe0b9cca5ed6e8b3afc) Thanks [@cherriechang](https://github.com/cherriechang)! - Added citations property to info field of all plugins/extensions in two citation formats (apa, bibtex); added getCitations() as function in jsPsych package allowing user to generate citations by passing an array of plugins/extensions by name as first input and citation format as string as second input; changed template of plugins/extensions to contain citations field by default; citations for each plugin/extension are automatically generated from .cff file (if any) at its folder's root during build process; getCitations() prints out citations in the form of a string separating each citation with newline character, and always prints the jsPsych library citation first.

### Patch Changes

- [#3477](https://github.com/jspsych/jsPsych/pull/3477) [`d8653b076008807b382f002ae0215c887ad6db13`](https://github.com/jspsych/jsPsych/commit/d8653b076008807b382f002ae0215c887ad6db13) Thanks [@rkilpadi](https://github.com/rkilpadi)! - Add informative error message when a trial is missing the `type` parameter

- [#3479](https://github.com/jspsych/jsPsych/pull/3479) [`2f8413970e06ef23dd0dd03059e2f88da396136b`](https://github.com/jspsych/jsPsych/commit/2f8413970e06ef23dd0dd03059e2f88da396136b) Thanks [@alexrockhill](https://github.com/alexrockhill)! - Modify import of seedrandom to fix build issue with some configurations of webpack

## 8.1.0

### Minor Changes

- [#3426](https://github.com/jspsych/jsPsych/pull/3426) [`bfeeea3a`](https://github.com/jspsych/jsPsych/commit/bfeeea3ab217f9d7f2bcb1e8f2dcc3f0e59761a7) Thanks [@bjoluc](https://github.com/bjoluc)! - We added a feature that allows users to dynamically add or remove trials or nested timelines to a timeline array during runtime.

## 8.0.3

### Patch Changes

- [#3384](https://github.com/jspsych/jsPsych/pull/3384) [`860bbaf1`](https://github.com/jspsych/jsPsych/commit/860bbaf1c1995ee531f7b459749ad736099d4e57) Thanks [@joshunrau](https://github.com/joshunrau)! - Improve type definitions for randomization module

## 8.0.2

### Patch Changes

- [#3368](https://github.com/jspsych/jsPsych/pull/3368) [`115a3b3d`](https://github.com/jspsych/jsPsych/commit/115a3b3d539b44df91503c58f2eba72c98679c29) Thanks [@Max-Lovell](https://github.com/Max-Lovell)! - Remove uses of Array.from() to improve Qualtrics compatibility

## 8.0.1

### Patch Changes

- [#3352](https://github.com/jspsych/jsPsych/pull/3352) [`07835730`](https://github.com/jspsych/jsPsych/commit/078357306c20736a71bda3cf6e7755466a372edc) Thanks [@Bankminer78](https://github.com/Bankminer78)! - ExtensionManager correctly uses extension instantiation data to produce version and type, and warns users if fields are missing.

## 8.0.0

### Major Changes

- [#2858](https://github.com/jspsych/jsPsych/pull/2858) [`b8001735`](https://github.com/jspsych/jsPsych/commit/b80017351cdc9d138d55dd870b3f94e9de03016d) Thanks [@bjoluc](https://github.com/bjoluc)! - Rewrite jsPsych's core logic. The following breaking changes have been made:

  **Timeline Events**

  - `conditional_function` is no longer executed on every iteration of a looping timeline, but only once before running the first trial of the timeline. If you rely on the old behavior, move your `conditional_function` into a nested timeline instead.
  - `on_timeline_start` and `on_timeline_finish` are no longer invoked in every repetition of a timeline, but only at the beginning or at the end of the timeline, respectively. If you rely on the old behavior, move the `on_timeline_start` and `on_timeline_finish` callbacks into a nested timeline.

  **Timeline Variables**

  - The functionality of `jsPsych.timelineVariable()` has been explicitly split into two functions, `jsPsych.timelineVariable()` and `jsPsych.evaluateTimelineVariable()`. Use `jsPsych.timelineVariable()` to create a timeline variable placeholder and `jsPsych.evaluateTimelineVariable()` to retrieve a given timeline variable's current value.
  - `jsPsych.evaluateTimelineVariable()` now throws an error if a variable is not found.
  - `jsPsych.getAllTimelineVariables()` has been replaced by a trial-level `save_timeline_variables` parameter that can be used to include all or some timeline variables in a trial's result data.

  **Parameter Handling**

  - JsPsych will now throw an error when a non-array value is used for a trial parameter marked as `array: true` in the plugin's info object.
  - Parameter functions and timeline variables are no longer automatically evaluated recursively throughout the whole trial object, but only for the parameters that a plugin specifies in its `info` object. Parameter functions and timeline variables in nested objects are only evaluated if the nested object's parameters are explicitly specified using the `nested` property in the parameter description.

  **Progress Bar**

  - `jsPsych.setProgressBar(x)` has been replaced by `jsPsych.progressBar.progress = x`
  - `jsPsych.getProgressBarCompleted()` has been replaced by `jsPsych.progressBar.progress`
  - The automatic progress bar updates after every trial now, including trials in nested timelines.

  **Data Handling**

  - Timeline nodes no longer have IDs. As a consequence, the `internal_node_id` trial result property and `jsPsych.data.getDataByTimelineNode()` have been removed.
  - Unlike previously, the `save_trial_parameters` parameter can only be used to remove parameters that are specified in the plugin's info object. Other result properties will be left untouched.

  **Miscellaneous Changes**

  - `jsPsych.endExperiment()` and `jsPsych.endCurrentTimeline()` have been renamed to `jsPsych.abortExperiment()` and `jsPsych.abortCurrentTimeline()`, respectively.
  - JsPsych now internally relies on the JavaScript event loop. This means automated tests have to `await` utility functions like `pressKey()` to process the event loop.
  - The `jspsych` package no longer exports `universalPluginParameters` and the `UniversalPluginParameters` type.
  - Interaction listeners are now removed when the experiment ends.

- [#3166](https://github.com/jspsych/jsPsych/pull/3166) [`ce4333cc`](https://github.com/jspsych/jsPsych/commit/ce4333cc799e4489ed145baf84d7d6c522a61e08) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - Removed the `exclusions` option from `initJsPsych()`. The recommended replacement for this functionality is the browser-check plugin.

  Removed the `hardwareAPI` module from the pluginAPI. This was no longer being updated and the features were out of date.

- [#3031](https://github.com/jspsych/jsPsych/pull/3031) [`f9eb17c3`](https://github.com/jspsych/jsPsych/commit/f9eb17c376d07003a30cd1aca42ca55e8d2b7488) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - Changed the behavior of `DataColumn.mean()` to exclude `null` and `undefined` values from the calculation, as suggested in #2905

- [#3342](https://github.com/jspsych/jsPsych/pull/3342) [`6717e00c`](https://github.com/jspsych/jsPsych/commit/6717e00c97f602a987a7511afa3182a74d43b5fb) Thanks [@Bankminer78](https://github.com/Bankminer78)! - Changed plugins to use AudioPlayer class; added tests using AudioPlayer mock; plugins now use AudioPlayerInterface.

- [#3162](https://github.com/jspsych/jsPsych/pull/3162) [`3f359e55`](https://github.com/jspsych/jsPsych/commit/3f359e554baccd2d9e7f80d4fc5c174928611c7d) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - Removed `max-width: 95%` CSS rule on the `.jspsych-content` `<div>`. This rule existed to address an old IE bug with flex layouts.

- [#3339](https://github.com/jspsych/jsPsych/pull/3339) [`74b4adc7`](https://github.com/jspsych/jsPsych/commit/74b4adc702747a62a201575a6aa95770eeddb1bb) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - `finishTrial()` now clears the display and any timeouts set with `pluginApi.setTimeout()`

### Minor Changes

- [#3168](https://github.com/jspsych/jsPsych/pull/3168) [`7b1ae24f`](https://github.com/jspsych/jsPsych/commit/7b1ae24f4e726350e1aa4e7c6f842e4d4240c956) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - Added `jsPsych.abortTimelineByName()`. This allows for aborting a specific active timeline by its `name` property. The `name` can be set in the description of the timline.

- [#3326](https://github.com/jspsych/jsPsych/pull/3326) [`c5a0dbb1`](https://github.com/jspsych/jsPsych/commit/c5a0dbb17ead8e2b860c76fce7fea834f3b0ad09) Thanks [@vzhang03](https://github.com/vzhang03)! - Updated all plugins to implement new pluginInfo standard that contains version, data generated and new documentation style to match migration of docs to be integrated with the code and packages themselves"

- [#3167](https://github.com/jspsych/jsPsych/pull/3167) [`6f9d01b2`](https://github.com/jspsych/jsPsych/commit/6f9d01b2ae0a35f38fadf78d8311cf501121681e) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - Added `record_data` as a parameter available for any trial. Setting `record_data: false` will prevent data from being stored in the jsPsych data object for that trial.

- [#3182](https://github.com/jspsych/jsPsych/pull/3182) [`3855b5d8`](https://github.com/jspsych/jsPsych/commit/3855b5d86def9b155ae1f478cce93e4e1fd09d62) Thanks [@bjoluc](https://github.com/bjoluc)! - Allow trial `on_finish` methods to be asynchronous, i.e. return a `Promise`. Prior to this, promises returned by `on_finish` were not awaited before proceeding with the next trial.

- [#3201](https://github.com/jspsych/jsPsych/pull/3201) [`be7df303`](https://github.com/jspsych/jsPsych/commit/be7df30379c66a6786443cff2e503acbdc239901) Thanks [@Shaobin-Jiang](https://github.com/Shaobin-Jiang)! - Allow message_progress_bar to be a function

### Patch Changes

- [#3338](https://github.com/jspsych/jsPsych/pull/3338) [`7a4a4b83`](https://github.com/jspsych/jsPsych/commit/7a4a4b834e72109c31939347f53fa52026045c32) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - `getKeyboardResponse` now returns the `key` in the original case (e.g., "Enter" instead of "enter") for easier matching to standard key event documentation.

- [#3152](https://github.com/jspsych/jsPsych/pull/3152) [`2852cda6`](https://github.com/jspsych/jsPsych/commit/2852cda642c6b1cfc0427049dfc6dfb321d9e27f) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - Button plugins now support either `display: grid` or `display: flex` on the container element that hold the buttons. If the layout is `grid`, the number of rows and/or columns can be specified. The `margin_horizontal` and `margin_vertical` parameters have been removed from the button plugins. If you need control over the button CSS, you can add inline style to the button element using the `button_html` parameter.

  jspsych.css has new layout classes to support this feature.

- [#3242](https://github.com/jspsych/jsPsych/pull/3242) [`6aea52c3`](https://github.com/jspsych/jsPsych/commit/6aea52c3e211db82afae9b06bd0a345a19963216) Thanks [@Shaobin-Jiang](https://github.com/Shaobin-Jiang)! - Fix typo in randomInt error message

## 7.3.4

### Patch Changes

- [#3184](https://github.com/jspsych/jsPsych/pull/3184) [`9acfa29c`](https://github.com/jspsych/jsPsych/commit/9acfa29c8db1d7a8816c53ac49651f15493f2cf4) Thanks [@bjoluc](https://github.com/bjoluc)! - Point to source maps via canonical unpkg URLs in NPM-published browser builds. This prevents 404 errors when using redirecting CDN URLs (as described in #3043).

## 7.3.3

### Patch Changes

- [#3039](https://github.com/jspsych/jsPsych/pull/3039) [`465527a8`](https://github.com/jspsych/jsPsych/commit/465527a849847a1728c983a582a3b38d5e66de25) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - Fix error in how nested parameters were handled in simulation mode, #2911

* [#3039](https://github.com/jspsych/jsPsych/pull/3039) [`852d5745`](https://github.com/jspsych/jsPsych/commit/852d57451668aec2975b3f8a0313409bdf332bbb) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - Fixed how simulation mode handles `setTimeout` calls to ensure that timeouts are cleared at the end of a trial, even in cases where the user interacts with a simulated trial when the simulation is being run in `visual` mode.

- [#3039](https://github.com/jspsych/jsPsych/pull/3039) [`612d9e12`](https://github.com/jspsych/jsPsych/commit/612d9e125f9002c1ba383a4fafe4123bdfef0f17) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - Fixed issue where a trial's `on_load` was not called when using simulation mode but setting a trial's `simulate` option to `false`.

* [#3039](https://github.com/jspsych/jsPsych/pull/3039) [`481efec0`](https://github.com/jspsych/jsPsych/commit/481efec07558fac786167a091dc2582c17cd0c5d) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - Fix target of simulation `dispatchEvent` so that simulation mode works with custom `display_element`

## 7.3.2

### Patch Changes

- [#2974](https://github.com/jspsych/jsPsych/pull/2974) [`13243618`](https://github.com/jspsych/jsPsych/commit/1324361835de41a176757c3d9d0038b740cb4c76) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - This fixes an issue when a plugin has a COMPLEX parameter and there is a default value specified at the root level of the parameter, rather than for each individual nested parameter (#2972).

## 7.3.1

### Patch Changes

- [#2754](https://github.com/jspsych/jsPsych/pull/2754) [`6bf9ea97`](https://github.com/jspsych/jsPsych/commit/6bf9ea973e7a0309dd1f5ea06043a27ea2f991bf) Thanks [@javidalpe](https://github.com/javidalpe)! - Fix preload plugin onerror callback so that it returns proper src information when there are 404 errors.

* [#2811](https://github.com/jspsych/jsPsych/pull/2811) [`28136787`](https://github.com/jspsych/jsPsych/commit/28136787ecdefc4c4620393576b5179b734454f1) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - Fixed a bug in `randomization.shuffleNoRepeats()` where having an `equalityFunction` that used a logical OR could result in some neighboring elements still evaluating to `true` via `equalityFunction`.

## 7.3.0

### Minor Changes

- [#2649](https://github.com/jspsych/jsPsych/pull/2649) [`a446f504`](https://github.com/jspsych/jsPsych/commit/a446f504ccf0180f44fbdf25fd1ba7e10bfdfe0f) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - Allow passing `blob:` URLs as input to video plugins.

* [#2664](https://github.com/jspsych/jsPsych/pull/2664) [`57f2ae4c`](https://github.com/jspsych/jsPsych/commit/57f2ae4c697d2434fe548e7f8b376f904b87086e) Thanks [@bjoluc](https://github.com/bjoluc)! - Add support for asynchronous extension `on_finish` methods

- [#2649](https://github.com/jspsych/jsPsych/pull/2649) [`133d85f4`](https://github.com/jspsych/jsPsych/commit/133d85f498f9bacbfb40b9abd8f135f99fbe947c) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - Add features for recording from video streams to the pluginAPI

### Patch Changes

- [#2683](https://github.com/jspsych/jsPsych/pull/2683) [`0d2808f6`](https://github.com/jspsych/jsPsych/commit/0d2808f648b4eb682c8fbbbbd0637f788f93a08b) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - `jsPsych.timelineVariable()` will now produce a `console.warn()` when the timeline variable does not exist.

## 7.2.3

### Patch Changes

- [#2643](https://github.com/jspsych/jsPsych/pull/2643) [`dc005661`](https://github.com/jspsych/jsPsych/commit/dc005661420dcc5c8aec62651687fc9aeac5fb65) Thanks [@bjoluc](https://github.com/bjoluc)! - Include previously undefined `regeneratorRuntime` in the Babel build of the `jspsych` package

## 7.2.2

### Patch Changes

- [#2628](https://github.com/jspsych/jsPsych/pull/2628) [`661a64f8`](https://github.com/jspsych/jsPsych/commit/661a64f8b0a27881f40dac0a28c2db00fe055125) Thanks [@vijaymarupudi](https://github.com/vijaymarupudi)! - Use a more efficient method to access the most recent trial's data at the end of each trial.

* [#2632](https://github.com/jspsych/jsPsych/pull/2632) [`a17f423f`](https://github.com/jspsych/jsPsych/commit/a17f423f18df24c73baeb06d4079f9f2f9211386) Thanks [@bjoluc](https://github.com/bjoluc)! - Improve browser compatibility when loading via `unpkg.com`, i.e. when using the `dist/index.browser.min.js` build artifact.

## 7.2.1

### Patch Changes

- [#2540](https://github.com/jspsych/jsPsych/pull/2540) [`48b83652`](https://github.com/jspsych/jsPsych/commit/48b8365294cf76a0dcc91225da4405c583f3349f) Thanks [@bjoluc](https://github.com/bjoluc)! - Fix a ReferenceError ("`require$0` is not defined") related to the new seedable random number generator

## 7.2.0

### Minor Changes

- [#2407](https://github.com/jspsych/jsPsych/pull/2407) [`cafc6a1f`](https://github.com/jspsych/jsPsych/commit/cafc6a1f65f3f6b9f09598e3b12dfa2ad76d9451) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - Added `filterColumns()` to the DataCollection class. This function lets users select a subset of the columns in the DataCollection. It is the opposite of the `ignore()` method.

* [#2379](https://github.com/jspsych/jsPsych/pull/2379) [`9a28fb08`](https://github.com/jspsych/jsPsych/commit/9a28fb08dbe0953b9a8eea2d1da988152f370e66) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - Added `setSeed()` to `jsPsych.randomization` to allow for seeding the random number generator and generating predictable sequences of random numbers.

### Patch Changes

- [#2539](https://github.com/jspsych/jsPsych/pull/2539) [`49d69075`](https://github.com/jspsych/jsPsych/commit/49d6907505cdfcd4aa997c7501a8dbd704646162) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - Fixed an issue where the `post_trial_gap` was still run in realtime during `data-only` simulation mode. The gap is now skipped as intended.

* [#2504](https://github.com/jspsych/jsPsych/pull/2504) [`60f4d868`](https://github.com/jspsych/jsPsych/commit/60f4d868352d78593beba39c8b2bf0e88b264df8) Thanks [@bjoluc](https://github.com/bjoluc)! - Inline Open Sans web font in `jspsych.css` to be GDPR-compliant (see #2153)

## 7.1.2

### Patch Changes

- [#2380](https://github.com/jspsych/jsPsych/pull/2380) [`5159e0eb`](https://github.com/jspsych/jsPsych/commit/5159e0eb23ecf2a131bf91edbd13a4b04bf0283b) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - Fixed the case where `simulation_options` is a function that returns a string for looking up corresponding options in the simulate settings.

## 7.1.1

### Patch Changes

- [#2376](https://github.com/jspsych/jsPsych/pull/2376) [`01f8a373`](https://github.com/jspsych/jsPsych/commit/01f8a373799baf871b0f91b64e81cb108323bacd) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - Fixed the default case for `jsPsych.simulate()` when no simulation_mode is specified. Now properly runs in data-only mode.

## 7.1.0

### Minor Changes

- [#2350](https://github.com/jspsych/jsPsych/pull/2350) [`c81b5007`](https://github.com/jspsych/jsPsych/commit/c81b500771ce449ac8145925170a63a08ab0465e) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - Added microphone related features to the `pluginAPI` module: `initializeMicrophoneRecorder()` and `getMicrophoneRecorder()`. These allow sharing of the `MediaRecorder` object attached to the microphone's `MediaStream` across trials.

* [#2245](https://github.com/jspsych/jsPsych/pull/2245) [`1216ace2`](https://github.com/jspsych/jsPsych/commit/1216ace2a3cf15538dab5d522c46880e31c5be89) Thanks [@bjoluc](https://github.com/bjoluc)! - Throw errors if trial `type` parameters are strings, deprecated jsPsych functions are called, or the global `jsPsych` variable is used without assigning a JsPsych instance first (#2217)

- [#2287](https://github.com/jspsych/jsPsych/pull/2287) [`522aa2cd`](https://github.com/jspsych/jsPsych/commit/522aa2cdbf64886e95b2b50f5442cc360b631339) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - Added `randomInt(lower, upper)`, `sampleBernoulli(p)`, `sampleNormal(mean, std)`, `sampleExponential(rate)`, and `sampleExGaussian(mean, std, rate, positive=false)` to `jsPsych.randomization`.

* [#2287](https://github.com/jspsych/jsPsych/pull/2287) [`522aa2cd`](https://github.com/jspsych/jsPsych/commit/522aa2cdbf64886e95b2b50f5442cc360b631339) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - Added the ability to run the experiment in simulation mode using `jsPsych.simulate()`. See the [simulation mode](https://www.jspsych.org/latest/overview/simulation) documentation for information about how to get started.

- [#2287](https://github.com/jspsych/jsPsych/pull/2287) [`522aa2cd`](https://github.com/jspsych/jsPsych/commit/522aa2cdbf64886e95b2b50f5442cc360b631339) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - Added methods to assist with simulation (e.g., `pressKey` for dispatching a keyboard event and `clickTarget` for dispatching a click event) to the PluginAPI module.

* [#2209](https://github.com/jspsych/jsPsych/pull/2209) [`45fb3ebb`](https://github.com/jspsych/jsPsych/commit/45fb3ebb92a7effaf807c548ccd01eb2cda39110) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - `jsPsych.endExperiment()` has a new, optional second parameter for saving data. Passing in an object of key-value pairs will store the pairs in the data for the final trial of the experiment.

- [#2287](https://github.com/jspsych/jsPsych/pull/2287) [`522aa2cd`](https://github.com/jspsych/jsPsych/commit/522aa2cdbf64886e95b2b50f5442cc360b631339) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - Added several functions to the `pluginAPI` module in order to support the new simulation feature.

### Patch Changes

- [#2287](https://github.com/jspsych/jsPsych/pull/2287) [`522aa2cd`](https://github.com/jspsych/jsPsych/commit/522aa2cdbf64886e95b2b50f5442cc360b631339) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - The weights argument for `randomization.sampleWithReplacement()` is now explicitly marked as optional in TypeScript. This has no impact on usage, as the implementation was already treating this argument as optional.

## 7.0.0

### Major Changes

- [#2183](https://github.com/jspsych/jsPsych/pull/2183) [`c8760b1`](https://github.com/jspsych/jsPsych/commit/c8760b19483453b0e77dc98e464e1629b5605a15) Thanks [@jodeleeuw](https://github.com/jodeleeuw), [@becky-gilbert](https://github.com/becky-gilbert), [@bjoluc](https://github.com/bjoluc)! - **jsPsych is now fully modular, with individual NPM packages for the core library, plugins, and extensions.**

  To support this change, we've made a number of breaking changes. We've added [a guide for migrating from version 6.x to 7.x](https://www.jspsych.org/7.0/support/migration-v7/) to the documentation, and updated the [hello world tutorial](https://www.jspsych.org/7.0/tutorials/hello-world/) with instructions for configuring jsPsych in three different ways. In addition to enabling package management, some of the benefits that this change provides include an improved developer experience with IntelliSense code hints, proper encapsulation of jsPsych so that multiple instances can be run on the same page, and easier integration with modern JavaScript tools like bundlers.

* [#2130](https://github.com/jspsych/jsPsych/pull/2130) [`2802430`](https://github.com/jspsych/jsPsych/commit/28024309995fe0102b53d4dde2b98393da9ff91f) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - Added the option for plugins to return a `Promise` and delay the execution of the `on_load` event handler for the trial until the plugin manually invokes it. This allows for plugins that have asynchronous components to finish loading before triggering the `on_load` event. Added this functionality to all plugins that currently require it.

- [#2100](https://github.com/jspsych/jsPsych/pull/2100) [`b0d77e7`](https://github.com/jspsych/jsPsych/commit/b0d77e79aaa7140de4bac37a70af69467478aee2) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - Renamed all getter-type functions to have `get` prefix to make it clearer what the role of these functions are. The following were affected:
  - `currentTimelineNodeID` -> `getCurrentTimelineNodeID`
  - `progress` -> `getProgress`
  - `startTime` -> `getStartTime`
  - `totalTime` -> `getTotalTime`
  - `currentTrial` -> `getCurrentTrial`
  - `initSettings` -> `getInitSettings`
  - `allTimelineVariables` -> `getAllTimelineVariables`

### Minor Changes

- [#2142](https://github.com/jspsych/jsPsych/pull/2142) [`12d6753`](https://github.com/jspsych/jsPsych/commit/12d675320f9e2a3edaff52167320ed39461c5d79) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - When `jsPsych.endExperiment` is called it provides the option of displaying a message on the screen. If the `on_finish` event handler in `initJsPsych()` returns a `Promise` then the message will now display only after the promise has resolved.

* [#2129](https://github.com/jspsych/jsPsych/pull/2129) [`f37f64a`](https://github.com/jspsych/jsPsych/commit/f37f64ac61ca4d934bf19a4dd15c9370ac4c2a8e) Thanks [@jodeleeuw](https://github.com/jodeleeuw)! - All duration measurements, including response times, are now rounded to the nearest millisecond. We changed this because the precision that `performance.now()` generates is misleading in this context and removing the (often very long) decimal component of the measurement will save space in the data files.

- [#2121](https://github.com/jspsych/jsPsych/pull/2121) [`03517a0`](https://github.com/jspsych/jsPsych/commit/03517a09c826d935114649174f4f1dc239bf36ea) Thanks [@zimmerrol](https://github.com/zimmerrol)! - Updated `turk.submitToTurk()` to use `POST` instead of `GET` to avoid errors where too much data is transmitted.
