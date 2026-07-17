# Design Document: To Do List Life Dashboard

## Overview

The To Do List Life Dashboard is a fully client-side, single-page web application (SPA) with no build step, no framework dependencies, and no backend. It is distributed as three plain files: `index.html`, `css/style.css`, and `js/app.js`.

The application is a personal productivity hub composed of five widgets:

1. **Greeting Widget** — live clock, date, time-of-day greeting, custom user name
2. **Focus Timer** — 25-minute Pomodoro countdown with Start / Stop / Reset controls
3. **To-Do List** — Add / Edit / Complete / Delete tasks, sortable by status
4. **Quick Links Panel** — Add / Open / Delete bookmarked URLs
5. **Theme Toggle** — persistent Light / Dark mode switch

All application state is persisted through the browser `localStorage` API. There is no server communication. The app must work as a standalone file opened in a browser or served from any static host.

### Key Design Decisions

- **No framework** — the constraint mandates Vanilla JS. The module pattern (IIFEs / plain ES6 modules via `<script type="module">`) keeps code organized without a bundler.
- **Single JS file** — all controller logic lives in `js/app.js`. Logical separation is achieved through named controller objects/classes rather than separate files.
- **CSS custom properties for theming** — a `data-theme` attribute on `<html>` swaps a single set of CSS variables; no class toggling per element.
- **Theme applied before render** — the theme preference is read from `localStorage` synchronously in a `<script>` tag in `<head>` before the CSS paints, eliminating flash-of-wrong-theme (FOWT).
- **Controller pattern** — each widget has a dedicated controller object. Controllers are initialized after `DOMContentLoaded`. They do not depend on each other except through a shared `StorageManager` and a global `AppState` reference.

---

## Architecture

### Component Diagram

```
┌─────────────────────────────────────────────────────────┐
│                        index.html                        │
│  ┌──────────────┐  ┌───────────────┐  ┌───────────────┐ │
│  │   <head>     │  │    <body>     │  │  <script>     │ │
│  │  theme-init  │  │  5 widget     │  │  type=module  │ │
│  │  (sync)      │  │  sections     │  │  js/app.js    │ │
│  └──────────────┘  └───────────────┘  └───────────────┘ │
└─────────────────────────────────────────────────────────┘

                    js/app.js
┌────────────────────────────────────────────────────────────┐
│  StorageManager          (localStorage abstraction)         │
│  AppState                (in-memory state singleton)        │
│                                                            │
│  GreetingController      (clock, date, greeting, name)     │
│  TimerController         (Pomodoro state machine)          │
│  TaskController          (CRUD, sort/filter, render)       │
│  QuickLinksController    (CRUD, open, popup detection)     │
│  ThemeController         (toggle, persist, apply)          │
│  UIHelpers               (toast, confirm, inline errors)   │
│                                                            │
│  init()                  (bootstrap after DOMContentLoaded)│
└────────────────────────────────────────────────────────────┘
```

### Data Flow

```
User Interaction
      │
      ▼
Controller Method
      │
      ├──▶ Mutate AppState (in-memory)
      │
      ├──▶ StorageManager.save(key, value)
      │         │
      │         └──▶ localStorage.setItem(...)
      │                   │
      │                   └─ on error ──▶ UIHelpers.toast(warning)
      │
      └──▶ Controller.render()  ──▶  DOM update
```

### Initialization Sequence

```
<head> inline script: read tld_theme → set data-theme on <html>
                               │
DOMContentLoaded fires
      │
      ▼
StorageManager.loadAll()  ──▶  AppState populated
      │
      ├── ThemeController.apply()
      ├── GreetingController.init()      ──▶  setInterval (1 s)
      ├── TimerController.init()
      ├── TaskController.init()          ──▶  render()
      ├── QuickLinksController.init()    ──▶  render()
      └── UIHelpers.init()
```

---

## File Structure

```
project-root/
├── index.html          # Single HTML file; all widget markup
├── css/
│   └── style.css       # All styles; CSS custom properties for theming
└── js/
    └── app.js          # All JavaScript; controller + utility modules
```

---

## Components and Interfaces

### StorageManager

Wraps `localStorage` with try/catch on every operation. Exposes typed read/write helpers keyed by the `LS_KEYS` constants.

```js
const LS_KEYS = {
  TASKS:       'tld_tasks',
  LINKS:       'tld_links',
  USER_NAME:   'tld_userName',
  THEME:       'tld_theme',
  SORT_FILTER: 'tld_sortFilter',
};

StorageManager = {
  save(key, value)      // JSON.stringify + setItem; returns {ok, error}
  load(key, fallback)   // getItem + JSON.parse; returns parsed value or fallback
  remove(key)           // removeItem; returns {ok, error}
  loadAll()             // loads all keys into AppState; returns {ok, error}
}
```

### AppState

A single plain object that holds in-memory application state. Controllers read from and write to this object, then call `StorageManager.save` to persist.

```js
AppState = {
  tasks:       Task[],        // ordered array; index 0 = most recently added
  quickLinks:  QuickLink[],   // ordered array; index 0 = oldest added
  userName:    string,        // '' when not set
  theme:       'light'|'dark',
  sortFilter:  'all'|'active'|'completed',
}
```

### GreetingController

Manages the clock interval, greeting text, and name display.

```js
GreetingController = {
  init()                      // start 1-second interval; read userName
  tick()                      // update clock/date DOM; called by interval
  getGreeting(hour)           // pure function: number → greeting string
  formatDate(date)            // pure function: Date → "Weekday, Month D, YYYY"
  formatTime(date)            // pure function: Date → "HH:MM:SS"
  updateNameDisplay(name)     // update greeting name suffix in DOM
  handleNameSubmit(e)         // validate + save userName; call updateNameDisplay
}
```

### TimerController

Implements a state machine for the Pomodoro timer.

```js
// States: 'idle' | 'running' | 'paused' | 'done'
TimerController = {
  init()                      // set initial display 25:00; bind button events
  start()                     // idle/paused → running; start interval
  stop()                      // running → paused; clear interval
  reset()                     // any → idle; clear interval; restore 25:00
  tick()                      // decrement secondsLeft; check for 00:00
  updateDisplay()             // format MM:SS; update DOM
  updateControls()            // enable/disable Start/Stop per state
  onComplete()                // state → done; show completion toast
}
```

State transitions:

```
idle ──start()──▶ running ──stop()──▶ paused
                    │                    │
                    │                  start()
                    │                    │
                    ▼                    ▼
                   done               running
                    │
                  reset()
                    │
                    ▼
                   idle
running ──reset()──▶ idle
paused  ──reset()──▶ idle
```

### TaskController

Manages CRUD operations, filtering, and rendering for the task list.

```js
TaskController = {
  init()                          // load from AppState; bind form submit; render
  addTask(description)            // validate; prepend to AppState.tasks; save; render
  editTask(id, newDescription)    // validate; update task in AppState; save; render
  deleteTask(id)                  // confirm; remove from AppState.tasks; save; render
  toggleComplete(id)              // flip completed flag; save; render; revert on error
  setSortFilter(option)           // update AppState.sortFilter; save; render
  getFilteredTasks()              // pure: returns filtered/sorted view of AppState.tasks
  render()                        // build task list DOM from getFilteredTasks()
  renderTaskItem(task)            // pure: returns <li> element for one task
}
```

### QuickLinksController

Manages Quick Link CRUD and URL opening.

```js
QuickLinksController = {
  init()                          // load from AppState; bind form; render
  addLink(label, url)             // validate; normalize URL; append; save; render
  deleteLink(id)                  // confirm; remove; save; render; restore on error
  openLink(url)                   // window.open(url, '_blank'); detect popup block
  normalizeUrl(url)               // prepend 'https://' if no protocol present
  validateUrl(url)                // check length ≤ 2048 and protocol
  render()                        // build quick-links DOM from AppState.quickLinks
}
```

### ThemeController

```js
ThemeController = {
  init()                          // read from AppState.theme; apply
  toggle()                        // flip theme; save; apply
  apply(theme)                    // set data-theme on <html>; update toggle label
}
```

### UIHelpers

```js
UIHelpers = {
  toast(message, type, duration)  // show/hide non-blocking notification bar
  confirm(message, onConfirm)     // show inline confirmation dialog; call cb on yes
  showInlineError(el, message)    // insert error span adjacent to el
  clearInlineError(el)            // remove error span adjacent to el
  init()                          // bind global dismiss handlers
}
```

---

## Data Models

```js
/**
 * @typedef {Object} Task
 * @property {string}  id          - UUID v4 generated at creation time
 * @property {string}  description - 1–200 characters; trimmed
 * @property {boolean} completed   - false on creation
 * @property {string}  createdAt   - ISO 8601 timestamp string (Date.toISOString())
 */

/**
 * @typedef {Object} QuickLink
 * @property {string} id    - UUID v4 generated at creation time
 * @property {string} label - 1–50 characters; trimmed
 * @property {string} url   - 1–2048 characters; starts with http:// or https://
 */

/**
 * @typedef {Object} AppState
 * @property {Task[]}                          tasks
 * @property {QuickLink[]}                     quickLinks
 * @property {string}                          userName      - '' when not set
 * @property {'light'|'dark'}                  theme
 * @property {'all'|'active'|'completed'}      sortFilter
 */
```

### Default State

```js
const DEFAULT_STATE = {
  tasks:       [],
  quickLinks:  [],
  userName:    '',
  theme:       'light',
  sortFilter:  'all',
};
```

---

## State Management Approach

AppState is the single source of truth for all in-memory data. Controllers never read directly from `localStorage` after initialization — they always read from `AppState`. The flow for any mutation is:

1. Validate input
2. Clone or mutate the relevant field in `AppState`
3. Call `StorageManager.save(key, updatedValue)`
4. If save fails, revert the `AppState` mutation and call `UIHelpers.toast(warning)`
5. Call the controller's `render()` to sync the DOM with `AppState`

This pattern ensures the DOM and `AppState` are always in sync, and that a `localStorage` failure never leaves the UI in an inconsistent state relative to `AppState`.

---

## LocalStorage Schema

| Key              | Type      | Default       | Description                                |
|------------------|-----------|---------------|--------------------------------------------|
| `tld_tasks`      | `Task[]`  | `[]`          | JSON array of all task objects             |
| `tld_links`      | `QuickLink[]` | `[]`      | JSON array of all quick link objects       |
| `tld_userName`   | `string`  | `''`          | User's display name; empty string = none   |
| `tld_theme`      | `'light'\|'dark'` | `'light'` | Active theme identifier             |
| `tld_sortFilter` | `'all'\|'active'\|'completed'` | `'all'` | Active task filter     |

All values are stored as JSON strings via `JSON.stringify` and parsed with `JSON.parse`. Any parse error falls back to the default value for that key.

---

## Timer State Machine

The Focus Timer is modeled as an explicit finite state machine with four states and five transitions.

### States

| State     | Description                                              |
|-----------|----------------------------------------------------------|
| `idle`    | Initial state; display = 25:00; no interval active      |
| `running` | Counting down; interval fires every 1000 ms             |
| `paused`  | Countdown paused; `secondsLeft` retains current value   |
| `done`    | Countdown reached 00:00; display = 00:00; no interval   |

### Transitions

| From      | Event        | To        | Side Effects                                   |
|-----------|--------------|-----------|------------------------------------------------|
| `idle`    | `start()`    | `running` | Start `setInterval`; disable Start btn         |
| `running` | `stop()`     | `paused`  | Clear interval; disable Stop btn               |
| `paused`  | `start()`    | `running` | Resume `setInterval`                           |
| `running` | `tick() → 0` | `done`    | Clear interval; show toast; disable Start btn  |
| `done`    | `start()`    | —         | No-op; show inline "Reset first" message       |
| any       | `reset()`    | `idle`    | Clear interval; set `secondsLeft = 1500`       |

### Internal Variables

```js
TimerController._state      // 'idle' | 'running' | 'paused' | 'done'
TimerController._secondsLeft // number, 0–1500
TimerController._intervalId  // return value of setInterval, or null
```

---

## UI Layout Description

### Desktop Layout (≥ 768 px)

```
┌────────────────────────────────────────────────────────────┐
│  [Theme Toggle]                                            │
├────────────────────────────────────────────────────────────┤
│            GREETING WIDGET (full width)                    │
│        "Good Morning, Dita" · "Wednesday, July 16, 2026"   │
│                    12:34:56                                │
├──────────────────────┬─────────────────────────────────────┤
│    FOCUS TIMER       │          TO-DO LIST                 │
│    25:00             │  [Add task input]  [Add]            │
│  [Start][Stop][Reset]│  [All][Active][Completed]           │
│                      │  ☐ Task description  [Edit][Delete] │
│                      │  ☑ Done task         [Edit][Delete] │
├──────────────────────┴─────────────────────────────────────┤
│                  QUICK LINKS PANEL                         │
│  [Label input] [URL input] [Add Link]                      │
│  [Link 1] [Link 2] [Link 3] …                              │
│  [Name input] [Save Name]                                  │
└────────────────────────────────────────────────────────────┘
```

### Mobile Layout (< 768 px)

All sections stack vertically in a single column:
1. Theme Toggle
2. Greeting Widget
3. Focus Timer
4. To-Do List
5. Quick Links Panel
6. Name Input

### Responsive Behavior

- Grid/flex layout with `grid-template-columns: 1fr` below 768 px
- Touch targets minimum 44 × 44 px (WCAG 2.5.5)
- No horizontal overflow: `max-width: 100%; overflow-x: hidden` on all containers
- Timer and task panels use `min-width: 0` to prevent flex overflow

---

## Theme Implementation

### CSS Custom Properties

All color values are defined as CSS variables on the `:root` (light) and `[data-theme="dark"]` selector. No per-element class changes are needed — switching the `data-theme` attribute on `<html>` triggers a global re-paint.

```css
:root, [data-theme="light"] {
  --color-bg:           #ffffff;
  --color-surface:      #f5f5f5;
  --color-primary:      #3b82f6;
  --color-text:         #1a1a1a;
  --color-text-muted:   #6b7280;
  --color-border:       #e5e7eb;
  --color-error:        #dc2626;
  --color-success:      #16a34a;
  --color-focus-ring:   #3b82f6;
}

[data-theme="dark"] {
  --color-bg:           #121212;
  --color-surface:      #1e1e1e;
  --color-primary:      #60a5fa;
  --color-text:         #f3f4f6;
  --color-text-muted:   #9ca3af;
  --color-border:       #374151;
  --color-error:        #f87171;
  --color-success:      #4ade80;
  --color-focus-ring:   #60a5fa;
}
```

### FOWT Prevention

```html
<head>
  <!-- Must be the first script; runs synchronously before CSS paint -->
  <script>
    (function() {
      try {
        var t = localStorage.getItem('tld_theme');
        if (t === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
      } catch (e) {}
    })();
  </script>
  <link rel="stylesheet" href="css/style.css">
</head>
```

### Contrast Compliance

All color pairs must meet WCAG 2.1 AA minimums:
- Normal text (< 18 px / not bold): 4.5 : 1
- Large text (≥ 18 px or ≥ 14 px bold): 3 : 1
- Focus indicator vs. background: 3 : 1

Colors are validated against these ratios before implementation. The chosen palette above meets these ratios for both themes.

---

## Error Handling

### Categories

| Category                | Handling                                                            |
|-------------------------|---------------------------------------------------------------------|
| `localStorage` write fail | Revert in-memory state; `UIHelpers.toast('warning', ...)`         |
| `localStorage` read fail  | Use default value; toast warning on initial load                  |
| Clock/date API fail       | Catch in `tick()`; render static fallback "Hello!"; log to console |
| Invalid user input        | Inline error adjacent to field; block operation; do not save       |
| Popup blocked             | Detect null return from `window.open`; inline message             |
| Empty/missing URL         | Inline error; do not call `window.open`                           |
| `localStorage` full (QuotaExceededError) | Treat as write fail (toast + retain in-memory)  |

### Non-Blocking Toast

The `UIHelpers.toast(message, type, duration)` function renders a fixed-position notification bar at the bottom of the viewport. It:
- Appears immediately on error
- Auto-dismisses after `duration` ms (default 4000)
- Does not block user interaction
- Queues multiple messages rather than stacking

### Inline Validation

Inline errors appear as `<span role="alert" class="inline-error">` elements inserted immediately after the invalid input. They are cleared on the next user keystroke or successful submission. This approach is accessible (ARIA live region) and non-disruptive.

### Confirmation Prompt

Delete operations trigger a custom inline confirmation (not `window.confirm`) that:
- Renders within the task/link row
- Presents "Confirm" and "Cancel" buttons
- Auto-dismisses on cancel or confirm

---

## Testing Strategy

### Unit Tests

Write example-based unit tests for:
- `GreetingController.getGreeting(hour)` — one example per hour boundary (0, 5, 11, 12, 17, 18, 20, 21, 23)
- `GreetingController.formatDate(date)` / `formatTime(date)` — representative dates/times
- `StorageManager.save` / `load` — mock `localStorage`; test parse errors and `QuotaExceededError`
- `QuickLinksController.normalizeUrl` / `validateUrl` — valid, missing protocol, too long
- `TaskController.getFilteredTasks` — all three filter modes
- `TimerController` state machine transitions — one example per transition
- `UIHelpers` — toast queuing, inline error insertion/removal

### Integration Tests

- Full `init()` sequence with mocked `localStorage` data
- Task add → localStorage updated
- Theme toggle → `data-theme` attribute changes → correct CSS variables active
- Sort filter change → correct subset of tasks rendered
- Quick link open → `window.open` called with correct URL

### Property Tests

Property-based tests are written using a PBT library (e.g., [fast-check](https://github.com/dubzzz/fast-check) for JavaScript). Each property test runs a minimum of **100 iterations**. Tests are tagged with comments in the format:

```
// Feature: todo-list-life-dashboard, Property N: <property_text>
```

See the Correctness Properties section for the complete list of properties.

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Greeting time-of-day coverage

*For any* integer hour in [0, 23], `GreetingController.getGreeting(hour)` SHALL return exactly one of the four strings: "Good Morning", "Good Afternoon", "Good Evening", or "Good Night" — no hour is unhandled and no hour maps to more than one greeting.

**Validates: Requirements 1.3, 1.4, 1.5, 1.6**

---

### Property 2: Task add round-trip

*For any* valid task description (non-empty string, ≤ 200 non-whitespace characters), after `TaskController.addTask(description)` is called, `StorageManager.load('tld_tasks')` SHALL return an array that contains a task whose `description` equals the input description — the task is both in memory and persisted.

**Validates: Requirements 4.2, 12.2**

---

### Property 3: Whitespace-only task descriptions are rejected

*For any* string composed entirely of whitespace characters (spaces, tabs, newlines), `TaskController.addTask(description)` SHALL leave `AppState.tasks` unchanged and SHALL NOT write to `localStorage`.

**Validates: Requirements 4.3**

---

### Property 4: Task list size invariant on add

*For any* task list of arbitrary length and any valid task description, after `TaskController.addTask(description)` the length of `AppState.tasks` SHALL be exactly `previousLength + 1`.

**Validates: Requirements 4.2**

---

### Property 5: Task list size invariant on delete

*For any* task list with at least one task, after `TaskController.deleteTask(id)` is confirmed, the length of `AppState.tasks` SHALL be exactly `previousLength - 1` and no task with the deleted `id` SHALL remain in `AppState.tasks`.

**Validates: Requirements 7.3**

---

### Property 6: Toggle completion is idempotent in pairs (round-trip)

*For any* task in `AppState.tasks`, toggling `completed` twice (toggle → toggle) SHALL restore the task to its original `completed` state, and both intermediate and final states SHALL be persisted to `localStorage`.

**Validates: Requirements 6.2, 6.3**

---

### Property 7: Sort filter preserves underlying data

*For any* task list and any sort filter option ('all', 'active', 'completed'), `TaskController.getFilteredTasks()` SHALL return a subset of `AppState.tasks` without mutating `AppState.tasks` or writing to `localStorage`.

**Validates: Requirements 8.2**

---

### Property 8: Sort filter correctness

*For any* task list and any filter value f, every task returned by `getFilteredTasks()` under filter f SHALL satisfy the filter predicate: 'active' → `completed === false`; 'completed' → `completed === true`; 'all' → no predicate (all tasks).

**Validates: Requirements 8.1, 8.2**

---

### Property 9: LocalStorage serialization round-trip for tasks

*For any* array of valid `Task` objects, `JSON.parse(JSON.stringify(tasks))` SHALL produce an array whose entries are structurally equal to the originals (all fields preserved with correct types).

**Validates: Requirements 12.2, 12.5**

---

### Property 10: Quick link URL normalization

*For any* non-empty URL string that does not start with "http://" or "https://", `QuickLinksController.normalizeUrl(url)` SHALL return a string equal to `"https://" + url`.

**Validates: Requirements 9.5**

---

### Property 11: Greeting name suffix

*For any* non-empty `userName` string of 1–50 characters, `GreetingController.getGreetingText(hour, userName)` SHALL return a string that ends with `, ${userName}`.

**Validates: Requirements 1.7**

---

### Property 12: formatTime produces valid HH:MM:SS

*For any* `Date` object, `GreetingController.formatTime(date)` SHALL return a string matching the regex `/^\d{2}:\d{2}:\d{2}$/`.

**Validates: Requirements 1.2**

---

### Property 13: formatDate produces expected format

*For any* `Date` object, `GreetingController.formatDate(date)` SHALL return a string that begins with a full weekday name from the set {Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, Sunday} followed by a comma.

**Validates: Requirements 1.1**

