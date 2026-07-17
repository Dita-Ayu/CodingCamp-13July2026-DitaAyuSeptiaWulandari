# Implementation Plan: To Do List Life Dashboard

## Overview

Implement a fully client-side, single-page productivity dashboard using plain HTML, CSS, and Vanilla JavaScript — no framework, no build step. The implementation proceeds in layers: scaffold → CSS theming → shared state/storage → UI utilities → controllers (greeting, timer, tasks, links) → responsive/accessibility polish → integration wiring.

---

## Tasks

- [x] 1. Scaffold project structure and HTML skeleton
  - [x] 1.1 Create `index.html` with semantic HTML5 structure
    - Add `<!DOCTYPE html>`, `<html lang="en" data-theme="light">`, `<head>` with charset, viewport meta, title, and `<link>` to `css/style.css`
    - Add the FOWT-prevention inline `<script>` in `<head>` **before** the CSS link: reads `localStorage.getItem('tld_theme')`, sets `data-theme="dark"` on `<html>` if value is `'dark'`, wrapped in try/catch
    - Add `<body>` with five widget sections: `#greeting-widget`, `#focus-timer`, `#todo-list`, `#quick-links`, `#theme-toggle-bar`
    - Add all form inputs, buttons, and landmark elements needed by each controller with correct `id` attributes and ARIA labels
    - Add `<script type="module" src="js/app.js">` at the bottom of `<body>`
    - _Requirements: 13.4, 14.3, 15.3_

  - [x] 1.2 Create `css/style.css` skeleton and `js/app.js` skeleton
    - Create `css/style.css` with a file-level comment block; add a single `:root {}` rule as a placeholder
    - Create `js/app.js` with a file-level comment block; add empty stub objects: `StorageManager`, `AppState`, `GreetingController`, `TimerController`, `TaskController`, `QuickLinksController`, `ThemeController`, `UIHelpers`, and an empty `init()` function
    - _Requirements: 14.3_

- [x] 2. CSS custom properties, theming, and layout
  - [x] 2.1 Define CSS custom properties for light and dark themes
    - Implement `:root, [data-theme="light"]` with all `--color-*` variables from the design
    - Implement `[data-theme="dark"]` with all dark-mode overrides from the design
    - Verify all color pairs meet WCAG 2.1 AA contrast ratios (4.5:1 normal text, 3:1 large text)
    - _Requirements: 13.1, 13.2, 15.2_

  - [x] 2.2 Implement responsive grid layout and typography scale
    - Implement a two-column grid for the main content area (timer + task list side by side) on viewports ≥ 768 px
    - Add `@media (max-width: 767px)` breakpoint to reflow all sections to a single column
    - Define a typographic scale with at least 3 levels: heading (`--font-size-heading`), label (`--font-size-label`), body (`--font-size-body`), each at least 4 px apart
    - Ensure touch targets are at minimum 44 × 44 px; add `min-width: 0` to flex/grid children to prevent overflow
    - Add `max-width: 100%; overflow-x: hidden` to all widget containers
    - _Requirements: 15.1, 15.3, 15.5_

  - [x] 2.3 Add focus indicators, transitions, and base component styles
    - Add visible focus ring styles for all interactive elements (`:focus-visible`) using `--color-focus-ring` with ≥ 3:1 contrast
    - Add CSS for `.toast`, `.inline-error`, `.confirm-dialog`, `.task-item`, `.link-btn`, `.completed` (strikethrough), and button/input base styles
    - Add a smooth transition (`transition: background-color 0.2s, color 0.2s`) on `body` and widget containers for theme switching
    - _Requirements: 13.2, 15.2, 15.4_

- [x] 3. StorageManager and AppState
  - [x] 3.1 Implement `LS_KEYS` constants and `StorageManager`
    - Define `const LS_KEYS` with keys: `TASKS`, `LINKS`, `USER_NAME`, `THEME`, `SORT_FILTER` mapping to the string values from the design
    - Implement `StorageManager.save(key, value)`: JSON.stringify + setItem wrapped in try/catch; return `{ok: true}` or `{ok: false, error}`
    - Implement `StorageManager.load(key, fallback)`: getItem + JSON.parse wrapped in try/catch; return parsed value or `fallback` on any error
    - Implement `StorageManager.remove(key)`: removeItem wrapped in try/catch; return `{ok: true}` or `{ok: false, error}`
    - Implement `StorageManager.loadAll()`: load all five keys into `AppState`; return `{ok: true}` or `{ok: false, error}` with toast on failure
    - _Requirements: 12.1, 12.2, 12.3, 12.4_

  - [x] 3.2 Implement `AppState` singleton with `DEFAULT_STATE`
    - Define `const DEFAULT_STATE` with `tasks: []`, `quickLinks: []`, `userName: ''`, `theme: 'light'`, `sortFilter: 'all'`
    - Define `AppState` as a plain object initialized from `DEFAULT_STATE`; it holds in-memory state only — no direct localStorage reads after init
    - _Requirements: 12.1, 12.4, 12.5_

  - [ ]* 3.3 Write unit tests for StorageManager
    - Test `save` → mock `localStorage.setItem` success and `QuotaExceededError`
    - Test `load` → mock `localStorage.getItem` returning valid JSON, invalid JSON, and null (fallback)
    - Test `remove` → mock `localStorage.removeItem` success and SecurityError
    - _Requirements: 12.2, 12.3_

- [x] 4. UIHelpers
  - [x] 4.1 Implement `UIHelpers.toast(message, type, duration)`
    - Render a fixed-position notification bar at the bottom of the viewport
    - Auto-dismiss after `duration` ms (default 4000); queue multiple messages instead of stacking
    - Support `type` values: `'info'`, `'warning'`, `'error'`, `'success'`
    - `init()` method: bind global dismiss handler (click on toast closes it)
    - _Requirements: 12.3, 3.7_

  - [x] 4.2 Implement `UIHelpers.showInlineError`, `clearInlineError`, and `confirm`
    - `showInlineError(el, message)`: insert `<span role="alert" class="inline-error">` immediately after `el`; clear existing error first
    - `clearInlineError(el)`: remove the error span adjacent to `el`
    - `confirm(message, onConfirm)`: render an inline confirmation element with "Confirm" and "Cancel" buttons; call `onConfirm()` on confirm; auto-dismiss on cancel
    - _Requirements: 4.3, 7.2, 9.3, 10.3_

  - [ ]* 4.3 Write unit tests for UIHelpers
    - Test toast queue: add two messages → first auto-dismisses → second appears
    - Test inline error: `showInlineError` inserts `role="alert"` span; `clearInlineError` removes it
    - Test confirm: clicking "Confirm" calls callback; clicking "Cancel" does not
    - _Requirements: 4.3, 7.2_

- [x] 5. ThemeController and FOWT prevention
  - [x] 5.1 Implement `ThemeController`
    - `apply(theme)`: sets `document.documentElement.setAttribute('data-theme', theme)` and updates the toggle button label/icon
    - `init()`: reads `AppState.theme` (populated by `StorageManager.loadAll()`); calls `apply(AppState.theme)`
    - `toggle()`: flips `AppState.theme` between `'light'` and `'dark'`; calls `StorageManager.save(LS_KEYS.THEME, AppState.theme)`; on save failure, revert `AppState.theme` and toast warning; calls `apply()`
    - Bind the theme toggle button click to `ThemeController.toggle()`
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.6_

  - [ ]* 5.2 Write unit tests for ThemeController
    - Test `apply('dark')` sets `data-theme="dark"` on `<html>`
    - Test `toggle()` flips theme and calls `StorageManager.save`
    - Test `toggle()` reverts on save failure
    - _Requirements: 13.2, 13.3_

- [x] 6. GreetingController
  - [x] 6.1 Implement pure helper functions: `getGreeting`, `formatDate`, `formatTime`
    - `getGreeting(hour)`: returns `"Good Morning"` for hours 5–11, `"Good Afternoon"` for 12–17, `"Good Evening"` for 18–20, `"Good Night"` for 21–23 and 0–4; every integer in [0,23] maps to exactly one string
    - `formatDate(date)`: returns a string in the format `"Weekday, Month D, YYYY"` using `toLocaleDateString` options or manual mapping; e.g., `"Wednesday, July 16, 2026"`
    - `formatTime(date)`: returns a string matching `/^\d{2}:\d{2}:\d{2}$/`; pad hours, minutes, seconds with leading zero
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6_

  - [x] 6.2 Implement `GreetingController.tick`, `init`, `updateNameDisplay`, `handleNameSubmit`
    - `tick()`: call `new Date()`, then update the greeting text (combining `getGreeting` + name suffix), date, and clock DOM elements; wrap in try/catch — on error, display `"Hello!"` static fallback and `console.error`
    - `init()`: call `tick()` immediately; start `setInterval(tick, 1000)`; read `AppState.userName` and call `updateNameDisplay`; bind the name form submit event to `handleNameSubmit`
    - `updateNameDisplay(name)`: update the greeting name suffix in the DOM (append `, ${name}` or remove suffix if empty)
    - `handleNameSubmit(e)`: prevent default; validate name length 1–50; trim; save to `AppState.userName` and `StorageManager.save`; call `updateNameDisplay`; on empty string, remove from storage; on validation failure, call `UIHelpers.showInlineError`
    - _Requirements: 1.7, 1.8, 1.9, 2.1, 2.2, 2.3, 2.4, 2.5_

  - [ ]* 6.3 Write property tests for GreetingController pure functions
    - **Property 1: Greeting time-of-day coverage** — for any integer hour in [0, 23], `getGreeting(hour)` returns exactly one of the four greeting strings
    - **Validates: Requirements 1.3, 1.4, 1.5, 1.6**
    - **Property 11: Greeting name suffix** — for any non-empty userName of 1–50 chars, greeting text ends with `, ${userName}`
    - **Validates: Requirements 1.7**
    - **Property 12: formatTime produces valid HH:MM:SS** — for any `Date` object, `formatTime` returns a string matching `/^\d{2}:\d{2}:\d{2}$/`
    - **Validates: Requirements 1.2**
    - **Property 13: formatDate produces expected format** — for any `Date` object, `formatDate` returns a string beginning with a full weekday name followed by a comma
    - **Validates: Requirements 1.1**

  - [ ]* 6.4 Write unit tests for GreetingController
    - Test `getGreeting` at each boundary hour: 0, 4, 5, 11, 12, 17, 18, 20, 21, 23
    - Test `formatDate` with a known date and expected output string
    - Test `formatTime` with a known time and expected `HH:MM:SS` output
    - Test `handleNameSubmit` with name > 50 chars → inline error, no save
    - _Requirements: 1.1, 1.2, 2.3_

- [x] 7. TimerController
  - [x] 7.1 Implement `TimerController` state machine
    - Define internal variables: `_state` (`'idle'`), `_secondsLeft` (1500), `_intervalId` (null)
    - `start()`: if `_state === 'done'`, call `UIHelpers.showInlineError` with "Reset first" and return; if `_state === 'idle'` or `'paused'`, set `_state = 'running'`, start `setInterval(tick, 1000)`, call `updateControls()`
    - `stop()`: if `_state === 'running'`, clear interval, set `_state = 'paused'`, call `updateControls()`
    - `reset()`: clear interval, set `_state = 'idle'`, `_secondsLeft = 1500`, call `updateDisplay()`, `updateControls()`
    - `tick()`: decrement `_secondsLeft`; call `updateDisplay()`; if `_secondsLeft <= 0`, clear interval, set `_state = 'done'`, call `onComplete()`
    - `onComplete()`: call `UIHelpers.toast('Focus session complete! Time for a break.', 'success', 5000)`; call `updateControls()`
    - `updateDisplay()`: format `_secondsLeft` as `MM:SS` with leading zeros; update timer display DOM element
    - `updateControls()`: enable/disable Start, Stop, Reset buttons per current `_state` as specified in the design state-transition table
    - `init()`: set initial display `25:00`; call `updateControls()`; bind Start, Stop, Reset button click events
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 3.10_

  - [ ]* 7.2 Write unit tests for TimerController state machine
    - Test each transition: `idle → running`, `running → paused`, `paused → running`, `running → done` (tick to 0), `done → idle` (reset), `done + start()` → no-op with inline message
    - Test `updateDisplay` formats `90` seconds as `"01:30"`
    - _Requirements: 3.2, 3.4, 3.5, 3.6, 3.8, 3.9, 3.10_

- [ ] 8. Checkpoint — Ensure storage, state, UIHelpers, theme, greeting, and timer pass tests
  - Ensure all tests written so far pass. Ask the user if any questions arise before proceeding.

- [x] 9. TaskController
  - [x] 9.1 Implement `TaskController.addTask` and `renderTaskItem`
    - `addTask(description)`: trim input; if empty, call `UIHelpers.showInlineError`; if > 200 chars, call `UIHelpers.showInlineError`; otherwise, create a `Task` object with UUID v4 (`crypto.randomUUID()`), trimmed description, `completed: false`, `createdAt: new Date().toISOString()`; prepend to `AppState.tasks`; call `StorageManager.save`; on save failure, remove from `AppState.tasks`, toast warning; call `render()`; clear and refocus the input
    - `renderTaskItem(task)`: return an `<li>` element containing: completion checkbox, description span, Edit button, Delete button; apply `.completed` class and strikethrough if `task.completed === true`; use `task.id` as `data-id` attribute
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6_

  - [ ]* 9.2 Write property tests for TaskController add invariants
    - **Property 2: Task add round-trip** — for any valid description, after `addTask`, `StorageManager.load('tld_tasks')` contains a task with that description
    - **Validates: Requirements 4.2, 12.2**
    - **Property 3: Whitespace-only task descriptions are rejected** — for any whitespace-only string, `addTask` leaves `AppState.tasks` unchanged and does not write to localStorage
    - **Validates: Requirements 4.3**
    - **Property 4: Task list size invariant on add** — for any valid description, after `addTask`, `AppState.tasks.length === previousLength + 1`
    - **Validates: Requirements 4.2**

  - [x] 9.3 Implement `TaskController.editTask`
    - When Edit button clicked: replace task description span with a pre-filled `<input>` element; disable all other Edit controls; show Save/Cancel buttons
    - `editTask(id, newDescription)`: trim; if empty, `UIHelpers.showInlineError`; if > 200 chars, `UIHelpers.showInlineError`; otherwise, find task by id, update description in `AppState.tasks`, call `StorageManager.save`; on save failure, revert description, toast warning; call `render()`; re-enable all Edit controls
    - On cancel: restore original description without saving; call `render()`
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6_

  - [x] 9.4 Implement `TaskController.deleteTask` and `toggleComplete`
    - `deleteTask(id)`: call `UIHelpers.confirm`; on confirm: remove task from `AppState.tasks`, call `StorageManager.save`; on save failure, re-add task, toast warning; call `render()`
    - `toggleComplete(id)`: flip `completed` flag in `AppState.tasks`; call `StorageManager.save`; on save failure, revert flag, toast warning; call `render()`
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 7.1, 7.2, 7.3, 7.4_

  - [ ]* 9.5 Write property tests for TaskController delete and toggle invariants
    - **Property 5: Task list size invariant on delete** — for any list with ≥1 task, after `deleteTask` confirmed, `AppState.tasks.length === previousLength - 1` and no task with deleted id remains
    - **Validates: Requirements 7.3**
    - **Property 6: Toggle completion is idempotent in pairs** — toggling `completed` twice restores original state; both states are persisted
    - **Validates: Requirements 6.2, 6.3**
    - **Property 9: localStorage serialization round-trip for tasks** — for any array of valid Task objects, `JSON.parse(JSON.stringify(tasks))` preserves all fields with correct types
    - **Validates: Requirements 12.2, 12.5**

  - [x] 9.6 Implement `TaskController.setSortFilter`, `getFilteredTasks`, and `render`
    - `getFilteredTasks()`: pure function — returns a filtered view of `AppState.tasks` without mutating it; `'all'` returns all, `'active'` returns tasks with `completed === false`, `'completed'` returns tasks with `completed === true`
    - `setSortFilter(option)`: set `AppState.sortFilter = option`; call `StorageManager.save(LS_KEYS.SORT_FILTER, option)`; call `render()`
    - `render()`: call `getFilteredTasks()`; clear the task list DOM container; iterate results and append `renderTaskItem(task)` for each; bind checkbox, edit, and delete event handlers on each item
    - `init()`: bind the add-task form submit to `addTask`; bind sort/filter button clicks to `setSortFilter`; set active class on current filter button; call `render()`
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5_

  - [ ]* 9.7 Write property tests for TaskController filter invariants
    - **Property 7: Sort filter preserves underlying data** — for any task list and any filter, `getFilteredTasks()` returns a subset of `AppState.tasks` without mutating `AppState.tasks` or writing to localStorage
    - **Validates: Requirements 8.2**
    - **Property 8: Sort filter correctness** — for any task list and filter value, every task in result satisfies the filter predicate
    - **Validates: Requirements 8.1, 8.2**

- [x] 10. QuickLinksController
  - [x] 10.1 Implement `QuickLinksController.normalizeUrl`, `validateUrl`, and `addLink`
    - `normalizeUrl(url)`: if url does not start with `'http://'` or `'https://'`, prepend `'https://'`; return normalized url
    - `validateUrl(url)`: return false if url is empty or length > 2048 after normalization; return true otherwise
    - `addLink(label, url)`: validate label (1–50 chars, trimmed); validate url via `validateUrl` after `normalizeUrl`; show inline errors on failure; create `QuickLink` with UUID, label, normalized url; append to `AppState.quickLinks`; call `StorageManager.save`; on failure, remove link, toast warning; call `render()`; clear inputs
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6_

  - [ ]* 10.2 Write property tests for QuickLinksController URL normalization
    - **Property 10: Quick link URL normalization** — for any non-empty URL string that does not start with `"http://"` or `"https://"`, `normalizeUrl(url)` returns `"https://" + url`
    - **Validates: Requirements 9.5**

  - [x] 10.3 Implement `QuickLinksController.openLink`, `deleteLink`, and `render`
    - `openLink(url)`: if url is empty/missing, call `UIHelpers.showInlineError` on the link element; otherwise call `window.open(url, '_blank')`; if return value is null, display inline message "Popup blocked — allow popups for this site"
    - `deleteLink(id)`: call `UIHelpers.confirm`; on confirm: remove from `AppState.quickLinks`, call `StorageManager.save`; on save failure, re-add link, toast warning; call `render()`
    - `render()`: clear the quick-links DOM container; iterate `AppState.quickLinks`; for each, create a button with the label, bind click to `openLink`, and append a delete button; bind delete clicks to `deleteLink`
    - `init()`: bind the add-link form submit to `addLink`; call `render()`
    - _Requirements: 10.1, 10.2, 10.3, 11.1, 11.2, 11.3, 11.4_

  - [ ]* 10.4 Write unit tests for QuickLinksController
    - Test `normalizeUrl` with URL already having protocol (unchanged), without protocol (prepended), and empty string
    - Test `addLink` with valid inputs → `AppState.quickLinks` grows by 1
    - Test `openLink` → `window.open` called with correct URL; null return → inline message shown
    - Test `deleteLink` confirmed → link removed from `AppState.quickLinks`
    - _Requirements: 9.5, 10.1, 10.3_

- [ ] 11. Checkpoint — Ensure all tests pass
  - Ensure all tests written so far pass. Ask the user if any questions arise before proceeding.

- [x] 12. Responsive layout, accessibility, and visual polish
  - [x] 12.1 Audit and fix responsive layout at 320 px, 768 px, and 1920 px viewports
    - Verify no horizontal scrollbar appears at any supported viewport width (320–1920 px)
    - Verify single-column reflow below 768 px: all five widget sections stack vertically
    - Verify all interactive elements (buttons, inputs, checkboxes) have touch targets ≥ 44 × 44 px
    - Fix any `min-width` or overflow issues on flex/grid children
    - _Requirements: 15.3, 15.5_

  - [x] 12.2 Audit and fix focus indicators and ARIA attributes
    - Verify all interactive elements have visible `:focus-visible` rings using `--color-focus-ring`
    - Add `aria-label` or `aria-labelledby` to icon-only buttons (Edit, Delete, theme toggle)
    - Add `role="status"` or `aria-live="polite"` to the timer display so screen readers announce changes
    - Add `role="list"` and `role="listitem"` to task list and quick-links list where semantically appropriate
    - Verify `<span role="alert">` is present on inline error elements (already required in UIHelpers)
    - _Requirements: 15.4_

  - [ ]* 12.3 Write accessibility spot-check tests
    - Test that completion checkbox has an accessible label derived from task description
    - Test that Delete buttons have an aria-label that includes the item label/description
    - Test that the timer display has `role="status"` or equivalent
    - _Requirements: 15.4_

- [x] 13. Integration, error handling, and `init()` wiring
  - [x] 13.1 Implement `init()` bootstrap and wire all controllers
    - Call `StorageManager.loadAll()`; if it returns `{ok: false}`, call `UIHelpers.toast` with a warning about localStorage unavailability and proceed with default state
    - Call in order: `ThemeController.init()`, `UIHelpers.init()`, `GreetingController.init()`, `TimerController.init()`, `TaskController.init()`, `QuickLinksController.init()`
    - Wrap `init()` call in a `DOMContentLoaded` event listener
    - _Requirements: 12.1, 12.4, 12.5, 14.1_

  - [x] 13.2 Implement and verify all localStorage failure paths
    - Manually trigger `QuotaExceededError` in `StorageManager.save` (by mocking) and verify: in-memory state is reverted, toast warning appears, UI remains functional
    - Verify that `StorageManager.load` parse errors fall back to default values without throwing
    - Verify initial load with empty localStorage sets all `AppState` fields to `DEFAULT_STATE` values
    - _Requirements: 12.3, 12.4_

  - [ ]* 13.3 Write integration tests for the full init sequence
    - Test: load with mocked localStorage data → all widgets render from persisted state
    - Test: task add → `StorageManager.save` called with correct key and serialized data
    - Test: theme toggle → `data-theme` attribute changes on `<html>`
    - Test: sort filter change → correct subset of tasks rendered in DOM
    - Test: quick link open → `window.open` called with normalized URL
    - _Requirements: 12.1, 12.5, 13.4_

- [ ] 14. Final checkpoint — Ensure all tests pass and dashboard is fully functional
  - Ensure all tests pass. Manually verify the FOWT prevention script applies the saved theme before CSS paints. Ask the user if any questions arise.

---

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP delivery
- All UUID generation uses `crypto.randomUUID()` (available in all target browsers without a library)
- The FOWT-prevention inline `<script>` in `<head>` is a plain script tag (not `type="module"`) so it runs synchronously before CSS
- Property tests require a PBT library such as [fast-check](https://github.com/dubzzz/fast-check); tag each test with `// Feature: todo-list-life-dashboard, Property N: <text>`
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation after each major controller group

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3"] },
    { "id": 2, "tasks": ["3.1", "3.2"] },
    { "id": 3, "tasks": ["3.3", "4.1", "4.2"] },
    { "id": 4, "tasks": ["4.3", "5.1"] },
    { "id": 5, "tasks": ["5.2", "6.1"] },
    { "id": 6, "tasks": ["6.2"] },
    { "id": 7, "tasks": ["6.3", "6.4", "7.1"] },
    { "id": 8, "tasks": ["7.2", "9.1"] },
    { "id": 9, "tasks": ["9.2", "9.3"] },
    { "id": 10, "tasks": ["9.4"] },
    { "id": 11, "tasks": ["9.5", "9.6"] },
    { "id": 12, "tasks": ["9.7", "10.1"] },
    { "id": 13, "tasks": ["10.2", "10.3"] },
    { "id": 14, "tasks": ["10.4", "12.1", "12.2"] },
    { "id": 15, "tasks": ["12.3", "13.1"] },
    { "id": 16, "tasks": ["13.2"] },
    { "id": 17, "tasks": ["13.3"] }
  ]
}
```
