---
"jspsych": patch
---

Extension `on_start`, `on_load`, and `on_finish` callbacks now receive an empty object when a trial declares the extension without `params`, matching `initialize`. This prevents destructuring errors in extensions that expect a params object.
