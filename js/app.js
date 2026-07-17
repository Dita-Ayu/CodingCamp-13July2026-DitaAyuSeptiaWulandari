/**
 * app.js
 * To Do List Life Dashboard
 *
 * Single JavaScript file containing all application logic.
 * No framework, no build step — plain ES6 module loaded via <script type="module">.
 *
 * Structure:
 *  1.  StorageManager       — localStorage read/write abstraction
 *  2.  AppState             — in-memory state singleton
 *  3.  GreetingController   — live clock, date, time-of-day greeting, custom name
 *  4.  TimerController      — Pomodoro 25-minute countdown state machine
 *  5.  TaskController       — task CRUD, sort/filter, and DOM rendering
 *  6.  QuickLinksController — quick-link CRUD, URL normalization, open/detect popup
 *  7.  ThemeController      — light/dark toggle, persist, and apply
 *  8.  UIHelpers            — toast notifications, inline errors, confirm dialogs
 *  9.  init()               — bootstrap; called after DOMContentLoaded
 */

'use strict';

/* ==========================================================================
   0. LS_KEYS
   localStorage key constants — single source of truth for all key strings.
   ========================================================================== */

const LS_KEYS = {
  TASKS:       'tld_tasks',
  LINKS:       'tld_links',
  USER_NAME:   'tld_userName',
  THEME:       'tld_theme',
  SORT_FILTER: 'tld_sortFilter',
};

/* ==========================================================================
   1. StorageManager
   Wraps localStorage with try/catch on every operation.
   ========================================================================== */

const StorageManager = {
  /**
   * Serialize `value` to JSON and write it to localStorage under `key`.
   * @param {string} key
   * @param {*} value
   * @returns {{ ok: true } | { ok: false, error: Error }}
   */
  save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return { ok: true };
    } catch (error) {
      return { ok: false, error };
    }
  },

  /**
   * Read `key` from localStorage, parse the JSON, and return the result.
   * Returns `fallback` if the key is missing, the value is null, or parsing fails.
   * @param {string} key
   * @param {*} fallback
   * @returns {*}
   */
  load(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (_error) {
      return fallback;
    }
  },

  /**
   * Remove `key` from localStorage.
   * @param {string} key
   * @returns {{ ok: true } | { ok: false, error: Error }}
   */
  remove(key) {
    try {
      localStorage.removeItem(key);
      return { ok: true };
    } catch (error) {
      return { ok: false, error };
    }
  },

  /**
   * Load all five persisted keys into AppState.
   * On any error, shows a toast warning and returns {ok: false, error}.
   * @returns {{ ok: true } | { ok: false, error: Error }}
   */
  loadAll() {
    try {
      AppState.tasks      = StorageManager.load(LS_KEYS.TASKS,       []);
      AppState.quickLinks = StorageManager.load(LS_KEYS.LINKS,       []);
      AppState.userName   = StorageManager.load(LS_KEYS.USER_NAME,   '');
      AppState.theme      = StorageManager.load(LS_KEYS.THEME,       'light');
      AppState.sortFilter = StorageManager.load(LS_KEYS.SORT_FILTER, 'all');
      return { ok: true };
    } catch (error) {
      UIHelpers.toast(
        'localStorage is unavailable — your data cannot be saved this session.',
        'warning',
        4000
      );
      return { ok: false, error };
    }
  },
};

/* ==========================================================================
   2. AppState
   In-memory state singleton — single source of truth for all runtime data.
   Controllers always read from AppState; they never access localStorage
   directly after initialization.
   ========================================================================== */

/**
 * Default values used to initialize AppState.
 * @type {{
 *   tasks:       Array,
 *   quickLinks:  Array,
 *   userName:    string,
 *   theme:       'light'|'dark',
 *   sortFilter:  'all'|'active'|'completed'
 * }}
 */
const DEFAULT_STATE = {
  tasks:       [],
  quickLinks:  [],
  userName:    '',
  theme:       'light',
  sortFilter:  'all',
};

/**
 * Global in-memory state — the single source of truth for all runtime data.
 * Initialized from DEFAULT_STATE so each field has a well-typed default.
 * StorageManager.loadAll() overwrites these fields with persisted values
 * at startup; after that, only controllers mutate AppState.
 *
 * @type {{
 *   tasks:       import('./app.js').Task[],
 *   quickLinks:  import('./app.js').QuickLink[],
 *   userName:    string,
 *   theme:       'light'|'dark',
 *   sortFilter:  'all'|'active'|'completed'
 * }}
 */
const AppState = Object.assign({}, DEFAULT_STATE);

/* ==========================================================================
   3. GreetingController
   Manages the live clock interval, date display, greeting text, and user name.
   Full implementation added in tasks 6.1 and 6.2.
   ========================================================================== */

const GreetingController = {
  /**
   * Return the time-of-day greeting for a given hour (0–23).
   * Every integer in [0, 23] maps to exactly one greeting string.
   *
   * @param {number} hour - Integer in the range [0, 23]
   * @returns {'Good Morning'|'Good Afternoon'|'Good Evening'|'Good Night'}
   *
   * Requirements: 1.3, 1.4, 1.5, 1.6
   */
  getGreeting(hour) {
    if (hour >= 5 && hour <= 11) return 'Good Morning';
    if (hour >= 12 && hour <= 17) return 'Good Afternoon';
    if (hour >= 18 && hour <= 20) return 'Good Evening';
    return 'Good Night'; // covers 21–23 and 0–4
  },

  /**
   * Format a Date object as "Weekday, Month D, YYYY"
   * e.g. "Wednesday, July 16, 2026"
   *
   * @param {Date} date
   * @returns {string}
   *
   * Requirements: 1.1
   */
  formatDate(date) {
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year:    'numeric',
      month:   'long',
      day:     'numeric',
    });
  },

  /**
   * Format a Date object as "HH:MM:SS" with leading zeros.
   * Returned string always matches /^\d{2}:\d{2}:\d{2}$/.
   *
   * @param {Date} date
   * @returns {string}
   *
   * Requirements: 1.2
   */
  formatTime(date) {
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    const ss = String(date.getSeconds()).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  },

  /**
   * Called once per second by the interval started in init().
   * Reads the current time, then updates the greeting text, date, and clock
   * DOM elements.
   *
   * On any error (e.g. the Date API is unavailable or a DOM element is missing),
   * renders the static fallback "Hello!" in #greeting-text and logs the error.
   *
   * Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9
   */
  tick() {
    try {
      const now  = new Date();
      const hour = now.getHours();

      // Build greeting text (base greeting + optional name suffix)
      const base     = GreetingController.getGreeting(hour);
      const name     = AppState.userName || '';
      const greeting = name ? `${base}, ${name}` : base;

      const greetingEl = document.getElementById('greeting-text');
      const dateEl     = document.getElementById('greeting-date');
      const timeEl     = document.getElementById('greeting-time');

      if (greetingEl) greetingEl.textContent = greeting;
      if (dateEl)     dateEl.textContent     = GreetingController.formatDate(now);
      if (timeEl)     timeEl.textContent     = GreetingController.formatTime(now);
    } catch (err) {
      // Static fallback on any failure (req 1.9)
      console.error('[GreetingController.tick] Error updating greeting:', err);
      const greetingEl = document.getElementById('greeting-text');
      if (greetingEl) greetingEl.textContent = 'Hello!';
    }
  },

  /**
   * Bootstrap the greeting widget:
   *  1. Run tick() immediately so the UI is populated before the first interval fires.
   *  2. Start a 1-second interval that calls tick() repeatedly.
   *  3. Read AppState.userName (populated by StorageManager.loadAll) and call
   *     updateNameDisplay so the greeting reflects any saved name on load.
   *  4. Bind the name form's submit event to handleNameSubmit.
   *
   * Requirements: 1.7, 1.8, 2.2, 2.4
   */
  init() {
    // 1. Immediate first render (req 2.4 — within 100 ms of load event)
    GreetingController.tick();

    // 2. 1-second live clock
    setInterval(() => GreetingController.tick(), 1000);

    // 3. Populate name from persisted state
    GreetingController.updateNameDisplay(AppState.userName);

    // 4. Bind name form submit
    const form = document.getElementById('name-form');
    if (form) {
      form.addEventListener('submit', (e) => GreetingController.handleNameSubmit(e));
    }
  },

  /**
   * Update the greeting name suffix in the DOM.
   *
   * Because tick() reconstructs the full greeting string from AppState.userName
   * on every tick, this method simply writes the current name into AppState and
   * lets the next tick (or an immediate tick call) rebuild the display. It also
   * updates the name input placeholder/value so the UI stays in sync.
   *
   * @param {string} name - The user's name, or '' to show no suffix.
   *
   * Requirements: 1.7, 1.8
   */
  updateNameDisplay(name) {
    // Keep AppState in sync (safe to call multiple times with the same value)
    AppState.userName = name || '';

    // Reflect the saved name in the input field so returning users see it
    const input = document.getElementById('name-input');
    if (input) {
      input.value = AppState.userName;
    }

    // Trigger an immediate DOM update rather than waiting up to 1 second
    GreetingController.tick();
  },

  /**
   * Handle submission of the name form.
   *
   * Validation rules:
   *  - Trim whitespace first.
   *  - Empty string → remove from localStorage; display greeting without suffix.
   *  - 1–50 characters → save to AppState + localStorage; update greeting.
   *  - > 50 characters → show inline error; do NOT save.
   *
   * @param {Event} e - The form submit event.
   *
   * Requirements: 2.1, 2.2, 2.3, 2.4, 2.5
   */
  handleNameSubmit(e) {
    e.preventDefault();

    const input = document.getElementById('name-input');
    if (!input) return;

    // Always clear a previous inline error when the user resubmits
    UIHelpers.clearInlineError(input);

    const trimmed = input.value.trim();

    // Case 1: Empty string → remove name (req 2.5)
    if (trimmed === '') {
      AppState.userName = '';
      StorageManager.remove(LS_KEYS.USER_NAME);
      GreetingController.updateNameDisplay('');
      return;
    }

    // Case 2: Name exceeds 50 characters → reject with inline error (req 2.3)
    if (trimmed.length > 50) {
      UIHelpers.showInlineError(input, 'Name must be 50 characters or fewer.');
      return;
    }

    // Case 3: Valid name (1–50 chars) → save and update (req 2.2)
    AppState.userName = trimmed;
    const result = StorageManager.save(LS_KEYS.USER_NAME, trimmed);
    if (!result.ok) {
      UIHelpers.toast(
        'Could not save your name — localStorage may be unavailable.',
        'warning',
        4000
      );
    }
    GreetingController.updateNameDisplay(trimmed);
  },
};

/* ==========================================================================
   4. TimerController
   Implements the Pomodoro countdown as an explicit finite state machine.
   States: 'idle' | 'running' | 'paused' | 'done'
   Full implementation added in task 7.1.
   ========================================================================== */

const TimerController = {
  // ── Internal state variables ────────────────────────────────────────────
  /** @type {'idle'|'running'|'paused'|'done'} */
  _state:       'idle',
  /** @type {number} Seconds remaining; 1500 = 25:00 */
  _secondsLeft: 1500,
  /** @type {number|null} ID returned by setInterval, or null */
  _intervalId:  null,

  // ── Public state-machine methods ────────────────────────────────────────

  /**
   * Start (or resume) the countdown.
   *
   * - 'done'            → show inline "Reset first" error; no transition
   * - 'idle' | 'paused' → transition to 'running'; start setInterval
   *
   * Requirements: 3.2, 3.8, 3.10
   */
  start() {
    if (this._state === 'done') {
      // Req 3.10: inline message on the Start button
      const startBtn = document.getElementById('timer-start');
      if (startBtn) UIHelpers.showInlineError(startBtn, 'Reset first');
      return;
    }

    if (this._state === 'idle' || this._state === 'paused') {
      this._state = 'running';
      this._intervalId = setInterval(() => TimerController.tick(), 1000);
      this.updateControls();
    }
  },

  /**
   * Pause the countdown.
   *
   * - 'running' → clear interval; transition to 'paused'
   *
   * Requirements: 3.4, 3.9
   */
  stop() {
    if (this._state === 'running') {
      clearInterval(this._intervalId);
      this._intervalId = null;
      this._state = 'paused';
      this.updateControls();
    }
  },

  /**
   * Reset the timer to the initial state from any state.
   *
   * Requirements: 3.5
   */
  reset() {
    clearInterval(this._intervalId);
    this._intervalId = null;
    this._state       = 'idle';
    this._secondsLeft = 1500;
    this.updateDisplay();
    this.updateControls();
  },

  /**
   * Called once per second while running.
   * Decrements secondsLeft, updates the display, and transitions to 'done'
   * when the countdown reaches zero.
   *
   * Requirements: 3.3, 3.6
   */
  tick() {
    this._secondsLeft -= 1;
    this.updateDisplay();

    if (this._secondsLeft <= 0) {
      clearInterval(this._intervalId);
      this._intervalId = null;
      this._state = 'done';
      this.onComplete();
    }
  },

  /**
   * Called when the countdown reaches 00:00.
   * Shows a success toast and updates button states.
   *
   * Requirements: 3.6, 3.7
   */
  onComplete() {
    UIHelpers.toast('Focus session complete! Time for a break.', 'success', 5000);
    this.updateControls();
  },

  // ── DOM helpers ─────────────────────────────────────────────────────────

  /**
   * Format _secondsLeft as MM:SS and write it to #timer-display.
   *
   * Requirements: 3.3
   */
  updateDisplay() {
    const total   = Math.max(0, this._secondsLeft);
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    const mm      = String(minutes).padStart(2, '0');
    const ss      = String(seconds).padStart(2, '0');
    const display = `${mm}:${ss}`;

    const displayEl = document.getElementById('timer-display');
    if (displayEl) displayEl.textContent = display;
  },

  /**
   * Enable / disable Start, Stop, and Reset buttons according to the
   * current state (per the design state-transition table).
   *
   * State    | Start    | Stop     | Reset
   * ---------|----------|----------|--------
   * idle     | enabled  | disabled | disabled
   * running  | disabled | enabled  | enabled
   * paused   | enabled  | disabled | enabled
   * done     | disabled | disabled | enabled
   *
   * Requirements: 3.8, 3.9
   */
  updateControls() {
    const startBtn = document.getElementById('timer-start');
    const stopBtn  = document.getElementById('timer-stop');
    const resetBtn = document.getElementById('timer-reset');

    // Clear any inline error on Start button whenever state changes away from 'done'
    if (this._state !== 'done' && startBtn) {
      UIHelpers.clearInlineError(startBtn);
    }

    switch (this._state) {
      case 'idle':
        if (startBtn) startBtn.disabled = false;
        if (stopBtn)  stopBtn.disabled  = true;
        if (resetBtn) resetBtn.disabled = true;
        break;

      case 'running':
        if (startBtn) startBtn.disabled = true;
        if (stopBtn)  stopBtn.disabled  = false;
        if (resetBtn) resetBtn.disabled = false;
        break;

      case 'paused':
        if (startBtn) startBtn.disabled = false;
        if (stopBtn)  stopBtn.disabled  = true;
        if (resetBtn) resetBtn.disabled = false;
        break;

      case 'done':
        if (startBtn) startBtn.disabled = true;
        if (stopBtn)  stopBtn.disabled  = true;
        if (resetBtn) resetBtn.disabled = false;
        break;
    }
  },

  /**
   * Bootstrap the timer widget:
   *  1. Set the initial display to 25:00.
   *  2. Apply the idle button states.
   *  3. Bind click handlers for Start, Stop, and Reset.
   *
   * Requirements: 3.1
   */
  init() {
    // 1. Initial display
    this.updateDisplay();

    // 2. Initial button states
    this.updateControls();

    // 3. Bind buttons
    const startBtn = document.getElementById('timer-start');
    const stopBtn  = document.getElementById('timer-stop');
    const resetBtn = document.getElementById('timer-reset');

    if (startBtn) startBtn.addEventListener('click', () => TimerController.start());
    if (stopBtn)  stopBtn.addEventListener('click',  () => TimerController.stop());
    if (resetBtn) resetBtn.addEventListener('click', () => TimerController.reset());
  },
};

/* ==========================================================================
   5. TaskController
   Handles task CRUD operations, sort/filter logic, and DOM rendering.
   Full implementation added in tasks 9.1, 9.3, 9.4, and 9.6.
   ========================================================================== */

const TaskController = {
  /**
   * Bootstrap the task widget:
   *  1. Bind the add-task form submit to addTask.
   *  2. Bind sort/filter button clicks to setSortFilter.
   *  3. Set active class on the currently saved filter button.
   *  4. Render the initial task list.
   *
   * Requirements: 4.1, 8.3, 8.4
   */
  init() {
    const form  = document.getElementById('task-form');
    const input = document.getElementById('task-input');

    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const description = input ? input.value : '';
        TaskController.addTask(description);
      });
    }

    // Bind filter buttons (setSortFilter implemented in task 9.6; wire safely)
    const filterButtons = {
      'filter-all':       'all',
      'filter-active':    'active',
      'filter-completed': 'completed',
    };
    Object.entries(filterButtons).forEach(([btnId, option]) => {
      const btn = document.getElementById(btnId);
      if (btn) {
        btn.addEventListener('click', () => TaskController.setSortFilter(option));
      }
    });

    // Apply the active class to whichever filter is current
    TaskController._updateFilterButtons();

    TaskController.render();
  },

  /**
   * Validate `description` and, if valid, create a new Task, prepend it to
   * AppState.tasks, persist to localStorage, and re-render.
   *
   * Validation rules:
   *  - Trim the input first.
   *  - Empty after trim  → show inline error; do not add.
   *  - Length > 200      → show inline error; do not add.
   *  - Valid             → create Task; prepend; save; render; clear + refocus input.
   *
   * On localStorage save failure (Req 4.6): retain the task in AppState.tasks
   * (in-memory list stays functional) and show a non-blocking toast warning.
   *
   * @param {string} description  Raw value from the task input field.
   *
   * Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6
   */
  addTask(description) {
    const input = document.getElementById('task-input');

    // Always clear any existing inline error before validating (UX consistency)
    if (input) UIHelpers.clearInlineError(input);

    const trimmed = (typeof description === 'string') ? description.trim() : '';

    // Req 4.3: empty description → inline error, do not add
    if (trimmed === '') {
      if (input) UIHelpers.showInlineError(input, 'Task description cannot be empty.');
      return;
    }

    // Req 4.4: description > 200 chars → inline error, do not add
    if (trimmed.length > 200) {
      if (input) {
        UIHelpers.showInlineError(
          input,
          'Task description must be 200 characters or fewer.'
        );
      }
      return;
    }

    // Build the new Task object (Req 4.2)
    /** @type {Task} */
    const task = {
      id:          crypto.randomUUID(),
      description: trimmed,
      completed:   false,
      createdAt:   new Date().toISOString(),
    };

    // Prepend to in-memory state (top of the list)
    AppState.tasks.unshift(task);

    // Persist to localStorage (Req 4.2)
    const result = StorageManager.save(LS_KEYS.TASKS, AppState.tasks);
    if (!result.ok) {
      // Req 4.6: on save failure, display a non-blocking warning but RETAIN
      // the task in the in-memory list so the UI stays functional.
      UIHelpers.toast(
        'Could not save your task — localStorage may be unavailable. Your task is kept in memory.',
        'warning',
        4000
      );
    }

    // Req 4.5: clear the input and return focus (regardless of save outcome)
    if (input) {
      input.value = '';
      input.focus();
    }

    TaskController.render();
  },

  /**
   * Build and return an `<li>` DOM element representing a single task.
   *
   * The element contains:
   *  - A checkbox input (reflects task.completed state)
   *  - A <span> for the description text
   *  - An Edit button
   *  - A Delete button
   *
   * The <li> carries `data-id="${task.id}"` and receives the `.completed`
   * CSS class (with strikethrough) when `task.completed === true`.
   *
   * Event handlers for checkbox, Edit, and Delete are wired here so each
   * item is self-contained; the handlers delegate to the relevant controller
   * methods (toggleComplete, editTask, deleteTask) which are implemented in
   * later tasks — stubbed defensively here to avoid runtime errors.
   *
   * @param {Task} task
   * @returns {HTMLLIElement}
   *
   * Requirements: 4.2, 6.1, 6.2, 7.1
   */
  renderTaskItem(task) {
    const li = document.createElement('li');
    li.className  = 'task-item';
    li.setAttribute('data-id', task.id);
    li.setAttribute('role', 'listitem');

    // Apply completed styling (Req 6.2)
    if (task.completed) {
      li.classList.add('completed');
    }

    // ── Completion checkbox ──────────────────────────────────────────────
    const checkbox = document.createElement('input');
    checkbox.type    = 'checkbox';
    checkbox.checked = task.completed;
    checkbox.className = 'task-item__checkbox';
    // Accessible label derived from description (Req 15.4 / 12.3)
    checkbox.setAttribute(
      'aria-label',
      `Mark "${task.description}" as ${task.completed ? 'incomplete' : 'complete'}`
    );

    checkbox.addEventListener('change', () => {
      if (typeof TaskController.toggleComplete === 'function') {
        TaskController.toggleComplete(task.id);
      }
    });

    // ── Description span ─────────────────────────────────────────────────
    const span = document.createElement('span');
    span.className   = 'task-item__description';
    span.textContent = task.description;

    // ── Edit button ───────────────────────────────────────────────────────
    const editBtn = document.createElement('button');
    editBtn.type      = 'button';
    editBtn.className = 'btn btn--ghost task-item__edit';
    editBtn.textContent = 'Edit';
    editBtn.setAttribute('aria-label', `Edit task: ${task.description}`);

    editBtn.addEventListener('click', () => {
      // _startInlineEdit is always available; editTask wired in task 9.3
      TaskController._startInlineEdit(task.id, li, span);
    });

    // ── Delete button ─────────────────────────────────────────────────────
    const deleteBtn = document.createElement('button');
    deleteBtn.type      = 'button';
    deleteBtn.className = 'btn btn--danger task-item__delete';
    deleteBtn.textContent = 'Delete';
    deleteBtn.setAttribute('aria-label', `Delete task: ${task.description}`);

    deleteBtn.addEventListener('click', () => {
      if (typeof TaskController.deleteTask === 'function') {
        TaskController.deleteTask(task.id);
      }
    });

    // ── Assemble ──────────────────────────────────────────────────────────
    li.appendChild(checkbox);
    li.appendChild(span);
    li.appendChild(editBtn);
    li.appendChild(deleteBtn);

    return li;
  },

  /**
   * Return a filtered view of AppState.tasks based on AppState.sortFilter.
   * Does NOT mutate AppState.tasks or write to localStorage.
   *
   * 'all'       → all tasks
   * 'active'    → tasks with completed === false
   * 'completed' → tasks with completed === true
   *
   * @returns {Task[]}
   *
   * Requirements: 8.1, 8.2
   */
  getFilteredTasks() {
    const filter = AppState.sortFilter || 'all';
    switch (filter) {
      case 'active':    return AppState.tasks.filter((t) => !t.completed);
      case 'completed': return AppState.tasks.filter((t) =>  t.completed);
      default:          return AppState.tasks.slice(); // 'all' — shallow copy
    }
  },

  /**
   * Clear the task list container and rebuild it from the current filtered task list.
   *
   * Requirements: 8.1, 8.2, 8.3
   */
  render() {
    const container = document.getElementById('task-list-container');
    if (!container) return;

    // Clear existing items
    container.innerHTML = '';

    const tasks = TaskController.getFilteredTasks();

    if (tasks.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'task-item task-item--empty';
      empty.setAttribute('role', 'listitem');
      empty.textContent = 'No tasks yet. Add one above!';
      container.appendChild(empty);
      return;
    }

    tasks.forEach((task) => {
      const li = TaskController.renderTaskItem(task);
      container.appendChild(li);
    });
  },

  /**
   * Update AppState.sortFilter, persist it, and re-render.
   * Full implementation in task 9.6 — basic version wired here so the
   * filter buttons bound in init() are functional.
   *
   * @param {'all'|'active'|'completed'} option
   *
   * Requirements: 8.4, 8.5
   */
  setSortFilter(option) {
    const valid = ['all', 'active', 'completed'];
    if (!valid.includes(option)) return;

    AppState.sortFilter = option;
    StorageManager.save(LS_KEYS.SORT_FILTER, option);
    TaskController._updateFilterButtons();
    TaskController.render();
  },

  /**
   * Sync the active/pressed state of the three filter buttons with
   * the current AppState.sortFilter value.
   * @private
   */
  _updateFilterButtons() {
    const map = {
      'filter-all':       'all',
      'filter-active':    'active',
      'filter-completed': 'completed',
    };
    Object.entries(map).forEach(([btnId, option]) => {
      const btn = document.getElementById(btnId);
      if (!btn) return;
      const isActive = AppState.sortFilter === option;
      btn.classList.toggle('btn--filter-active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });
  },

  /**
   * Validate `newDescription` and, if valid, update the task in AppState,
   * persist to localStorage, and re-render.
   *
   * Validation rules (applied after trimming):
   *  - Empty string     → show inline error on the edit <input>; stay in edit mode.
   *  - Length > 200     → show inline error on the edit <input>; stay in edit mode.
   *  - Valid (1–200)    → update AppState; save; call render() (which re-enables
   *                       all Edit controls by rebuilding the DOM).
   *
   * On localStorage save failure:
   *  - Revert the in-memory description to the original value.
   *  - Show a toast warning.
   *  - Call render() so the UI reflects the reverted state.
   *
   * @param {string} id             ID of the task being edited.
   * @param {string} newDescription Raw value from the inline edit <input>.
   *
   * Requirements: 5.3, 5.4, 5.5, 5.6
   */
  editTask(id, newDescription) {
    const trimmed = (typeof newDescription === 'string') ? newDescription.trim() : '';

    // Locate the inline <input> to show errors on (may be absent if called
    // programmatically, so we guard defensively).
    const editInput = document.querySelector(
      `.task-item[data-id="${id}"] .task-item__edit-input`
    );

    // Clear any previous inline error before re-validating
    if (editInput) UIHelpers.clearInlineError(editInput);

    // Req 5.5: empty description → inline error; retain original; stay in edit mode
    if (trimmed === '') {
      if (editInput) {
        UIHelpers.showInlineError(editInput, 'Task description cannot be empty.');
      }
      return; // do NOT call render(); edit mode stays active
    }

    // Req 5.4: > 200 characters → inline error; stay in edit mode
    if (trimmed.length > 200) {
      if (editInput) {
        UIHelpers.showInlineError(
          editInput,
          'Task description must be 200 characters or fewer.'
        );
      }
      return; // do NOT call render(); edit mode stays active
    }

    // Find the task in AppState by id
    const task = AppState.tasks.find((t) => t.id === id);
    if (!task) {
      // Task not found (e.g., deleted concurrently) — just re-render to sync UI
      TaskController.render();
      return;
    }

    // Req 5.3: valid description — update in-memory state
    const originalDescription = task.description;
    task.description = trimmed;

    // Persist to localStorage
    const result = StorageManager.save(LS_KEYS.TASKS, AppState.tasks);
    if (!result.ok) {
      // Req 5.3 (failure path): revert the in-memory description
      task.description = originalDescription;
      UIHelpers.toast(
        'Could not save your edit — localStorage may be unavailable. Your change has been reverted.',
        'warning',
        4000
      );
    }

    // Re-render to exit edit mode and reflect the final state.
    // render() rebuilds the entire task list DOM, which automatically
    // re-enables all Edit controls (Req 5.2) and restores normal view (Req 5.6).
    TaskController.render();
  },

  /**
   * Prompt the user to confirm deletion of a task. On confirmation, remove
   * the task from AppState and persist. If the save fails, re-insert the
   * task at its original position and show a warning toast.
   *
   * @param {string} id  The id of the task to delete.
   *
   * Requirements: 7.1, 7.2, 7.3, 7.4
   */
  deleteTask(id) {
    UIHelpers.confirm('Delete this task?', () => {
      // Find the task and its position in the in-memory array
      const index = AppState.tasks.findIndex((t) => t.id === id);
      if (index === -1) {
        // Task already gone — just sync the UI
        TaskController.render();
        return;
      }

      // Remove the task from the in-memory array
      const [removedTask] = AppState.tasks.splice(index, 1);

      // Persist the updated list
      const result = StorageManager.save(LS_KEYS.TASKS, AppState.tasks);
      if (!result.ok) {
        // Revert: re-insert the task at its original position
        AppState.tasks.splice(index, 0, removedTask);
        UIHelpers.toast(
          'Could not delete the task — localStorage may be unavailable. Your task has been restored.',
          'warning',
          4000
        );
      }

      TaskController.render();
    });
  },

  /**
   * Toggle the `completed` flag of the task with the given id. Persists the
   * change to localStorage; reverts and shows a warning toast on save failure.
   * Always re-renders after the operation.
   *
   * @param {string} id  The id of the task to toggle.
   *
   * Requirements: 6.1, 6.2, 6.3, 6.4
   */
  toggleComplete(id) {
    // Locate the task in AppState
    const task = AppState.tasks.find((t) => t.id === id);
    if (!task) return;

    // Save the original value so we can revert on failure
    const originalCompleted = task.completed;

    // Flip the completed flag
    task.completed = !task.completed;

    // Persist the updated list
    const result = StorageManager.save(LS_KEYS.TASKS, AppState.tasks);
    if (!result.ok) {
      // Revert the in-memory change on save failure
      task.completed = originalCompleted;
      UIHelpers.toast(
        'Could not save the task update — localStorage may be unavailable. Your change has been reverted.',
        'warning',
        4000
      );
    }

    TaskController.render();
  },

  /**
   * Begin inline edit mode for a task item.
   * Replaces the description <span> with a pre-filled <input>, swaps the
   * Edit button for Save/Cancel, and disables all other Edit buttons.
   * Full edit-save/cancel logic is completed in task 9.3.
   *
   * @param {string}      id    Task ID
   * @param {HTMLElement} li    The task <li> element
   * @param {HTMLElement} span  The description <span> to replace
   * @private
   */
  _startInlineEdit(id, li, span) {
    // Disable all other Edit buttons while this edit is in progress
    const allEditBtns = document.querySelectorAll('.task-item__edit');
    allEditBtns.forEach((btn) => { btn.disabled = true; });

    const originalDescription = span.textContent;

    // Replace span with input
    const editInput = document.createElement('input');
    editInput.type      = 'text';
    editInput.value     = originalDescription;
    editInput.maxLength = 200;
    editInput.className = 'form-input task-item__edit-input';
    editInput.setAttribute('aria-label', 'Edit task description');
    li.replaceChild(editInput, span);

    // Swap the Edit button with Save + Cancel
    const editBtn = li.querySelector('.task-item__edit');
    editBtn.disabled = false; // re-enable the one inside this row
    editBtn.textContent = 'Save';
    editBtn.className   = 'btn btn--primary task-item__save';
    editBtn.setAttribute('aria-label', 'Save task edit');

    const cancelBtn = document.createElement('button');
    cancelBtn.type      = 'button';
    cancelBtn.className = 'btn btn--ghost task-item__cancel';
    cancelBtn.textContent = 'Cancel';
    cancelBtn.setAttribute('aria-label', 'Cancel task edit');

    editBtn.insertAdjacentElement('afterend', cancelBtn);

    // Focus the input so keyboard users can type immediately
    editInput.focus();

    // ── Save handler ───────────────────────────────────────────────────
    const handleSave = () => {
      if (typeof TaskController.editTask === 'function') {
        // editTask fully implemented in task 9.3
        TaskController.editTask(id, editInput.value);
      } else {
        // Fallback until task 9.3 is implemented: just re-render
        TaskController.render();
      }
    };

    // ── Cancel handler ─────────────────────────────────────────────────
    const handleCancel = () => {
      TaskController.render(); // restores original state
    };

    editBtn.addEventListener('click', handleSave);
    cancelBtn.addEventListener('click', handleCancel);

    // Allow Enter to save, Escape to cancel
    editInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter')  { e.preventDefault(); handleSave(); }
      if (e.key === 'Escape') { e.preventDefault(); handleCancel(); }
    });
  },
};

/* ==========================================================================
   6. QuickLinksController
   Handles quick-link CRUD, URL normalisation, opening, and popup detection.
   Full implementation added in tasks 10.1 and 10.3.
   ========================================================================== */

const QuickLinksController = {
  /**
   * Prepend 'https://' to `url` if it does not already start with 'http://'
   * or 'https://'. Returns the (possibly modified) url string.
   *
   * @param {string} url
   * @returns {string}
   *
   * Requirements: 9.5
   */
  normalizeUrl(url) {
    if (typeof url !== 'string') return url;
    if (url.startsWith('http://') || url.startsWith('https://')) {
      return url;
    }
    return 'https://' + url;
  },

  /**
   * Validate a URL after normalization.
   * Returns false if the original url is an empty string, or if the normalized
   * url exceeds 2048 characters. Returns true otherwise.
   *
   * @param {string} url  The raw (pre-normalization) url string.
   * @returns {boolean}
   *
   * Requirements: 9.1, 9.4
   */
  validateUrl(url) {
    if (typeof url !== 'string' || url === '') return false;
    const normalized = QuickLinksController.normalizeUrl(url);
    if (normalized.length > 2048) return false;
    return true;
  },

  /**
   * Validate label and url, create a QuickLink, append to AppState, persist,
   * and re-render.
   *
   * Validation rules:
   *  - label (trimmed) must be 1–50 characters; show inline error otherwise.
   *  - url must pass validateUrl (after normalizeUrl); show inline error otherwise.
   *  - Both validations run before any mutation; first error found stops the add.
   *
   * On localStorage save failure (Req 9.6):
   *  - Remove the just-added link from AppState.quickLinks.
   *  - Show a non-blocking toast warning.
   *
   * Always calls render() and clears both input fields on success.
   *
   * @param {string} label  Raw value from #link-label-input.
   * @param {string} url    Raw value from #link-url-input.
   *
   * Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6
   */
  addLink(label, url) {
    const labelInput = document.getElementById('link-label-input');
    const urlInput   = document.getElementById('link-url-input');

    // Clear previous inline errors
    if (labelInput) UIHelpers.clearInlineError(labelInput);
    if (urlInput)   UIHelpers.clearInlineError(urlInput);

    // ── Validate label ────────────────────────────────────────────────────
    const trimmedLabel = (typeof label === 'string') ? label.trim() : '';
    let hasError = false;

    if (trimmedLabel === '' || trimmedLabel.length > 50) {
      if (labelInput) {
        UIHelpers.showInlineError(
          labelInput,
          trimmedLabel === ''
            ? 'Link label cannot be empty.'
            : 'Link label must be 50 characters or fewer.'
        );
      }
      hasError = true;
    }

    // ── Validate URL ──────────────────────────────────────────────────────
    const rawUrl = (typeof url === 'string') ? url : '';
    if (!QuickLinksController.validateUrl(rawUrl)) {
      if (urlInput) {
        UIHelpers.showInlineError(
          urlInput,
          rawUrl === ''
            ? 'URL cannot be empty.'
            : 'URL must be 2048 characters or fewer.'
        );
      }
      hasError = true;
    }

    if (hasError) return;

    // ── Create and append the new QuickLink ───────────────────────────────
    const normalizedUrl = QuickLinksController.normalizeUrl(rawUrl);

    /** @type {QuickLink} */
    const link = {
      id:    crypto.randomUUID(),
      label: trimmedLabel,
      url:   normalizedUrl,
    };

    AppState.quickLinks.push(link);

    // ── Persist ───────────────────────────────────────────────────────────
    const result = StorageManager.save(LS_KEYS.LINKS, AppState.quickLinks);
    if (!result.ok) {
      // Req 9.6: remove the just-added link on save failure; show warning
      AppState.quickLinks.pop();
      UIHelpers.toast(
        'Could not save the quick link — localStorage may be unavailable.',
        'warning',
        4000
      );
    }

    // ── Re-render and clear inputs ────────────────────────────────────────
    QuickLinksController.render();

    if (labelInput) labelInput.value = '';
    if (urlInput)   urlInput.value   = '';
  },

  /**
   * Open `url` in a new browser tab.
   *
   * - If `url` is falsy/empty: call UIHelpers.showInlineError on `el` and
   *   do NOT call window.open.
   * - Otherwise: call window.open(url, '_blank'). If the return value is
   *   null (popup blocked), display an inline message near `el`.
   *
   * @param {string}      url  The URL to open.
   * @param {HTMLElement} el   The button element that triggered the open
   *                           (used as the anchor for inline error messages).
   *
   * Requirements: 10.1, 10.2, 10.3
   */
  openLink(url, el) {
    // Clear any previous inline error on this element
    if (el) UIHelpers.clearInlineError(el);

    // Req 10.2: missing/empty URL → inline error; do not open tab
    if (!url || url.trim() === '') {
      if (el) {
        UIHelpers.showInlineError(el, 'This link has no URL — please delete and re-add it.');
      }
      return;
    }

    // Req 10.1: open the URL in a new tab
    const newTab = window.open(url, '_blank');

    // Req 10.3: null return means the popup was blocked
    if (newTab === null) {
      if (el) {
        UIHelpers.showInlineError(el, 'Popup blocked — allow popups for this site');
      }
    }
  },

  /**
   * Prompt the user to confirm deletion of a quick link. On confirmation,
   * remove the link from AppState and persist. If the save fails, re-insert
   * the link at its original position and show a warning toast.
   *
   * @param {string} id  The id of the quick link to delete.
   *
   * Requirements: 11.1, 11.2, 11.3, 11.4
   */
  deleteLink(id) {
    UIHelpers.confirm('Delete this quick link?', () => {
      // Find the link and its position in the in-memory array
      const index = AppState.quickLinks.findIndex((l) => l.id === id);
      if (index === -1) {
        // Link already gone — just sync the UI
        QuickLinksController.render();
        return;
      }

      // Remove the link from the in-memory array
      const [removedLink] = AppState.quickLinks.splice(index, 1);

      // Persist the updated list
      const result = StorageManager.save(LS_KEYS.LINKS, AppState.quickLinks);
      if (!result.ok) {
        // Req 11.4: restore the link at its original position on save failure
        AppState.quickLinks.splice(index, 0, removedLink);
        UIHelpers.toast(
          'Could not delete the quick link — localStorage may be unavailable. Your link has been restored.',
          'warning',
          4000
        );
        // Do NOT call render() — the link is restored, no visual change needed
        return;
      }

      // Req 11.3: re-render to reflect the deletion
      QuickLinksController.render();
    });
  },

  /**
   * Clear the quick-links container and rebuild it from AppState.quickLinks.
   * For each link, renders a wrapper with:
   *   - A button (link label) that calls openLink on click
   *   - A delete button that calls deleteLink on click
   * Shows a placeholder when the list is empty.
   *
   * Requirements: 10.1, 11.1
   */
  render() {
    const container = document.getElementById('quick-links-container');
    if (!container) return;

    // Clear existing items
    container.innerHTML = '';

    if (AppState.quickLinks.length === 0) {
      const placeholder = document.createElement('p');
      placeholder.className = 'quick-links__empty';
      placeholder.textContent = 'No quick links yet. Add one above!';
      container.appendChild(placeholder);
      return;
    }

    AppState.quickLinks.forEach((link) => {
      // ── Wrapper ───────────────────────────────────────────────────────
      const item = document.createElement('div');
      item.className = 'quick-links__item';
      item.setAttribute('role', 'listitem');
      item.setAttribute('data-id', link.id);

      // ── Link button ───────────────────────────────────────────────────
      const linkBtn = document.createElement('button');
      linkBtn.type      = 'button';
      linkBtn.className = 'btn link-btn quick-links__link-btn';
      linkBtn.textContent = link.label;
      linkBtn.setAttribute('aria-label', `Open ${link.label}`);
      linkBtn.setAttribute('title', link.url);

      // Pass the button element so openLink can show inline errors on it
      linkBtn.addEventListener('click', () => {
        QuickLinksController.openLink(link.url, linkBtn);
      });

      // ── Delete button ─────────────────────────────────────────────────
      const deleteBtn = document.createElement('button');
      deleteBtn.type      = 'button';
      deleteBtn.className = 'btn btn--danger btn--icon quick-links__delete-btn';
      deleteBtn.textContent = '✕';
      deleteBtn.setAttribute('aria-label', `Delete ${link.label}`);

      deleteBtn.addEventListener('click', () => {
        QuickLinksController.deleteLink(link.id);
      });

      // ── Assemble ──────────────────────────────────────────────────────
      item.appendChild(linkBtn);
      item.appendChild(deleteBtn);
      container.appendChild(item);
    });
  },

  /**
   * Bootstrap the quick-links widget:
   *  1. Bind the add-link form submit to addLink.
   *  2. Render the initial quick-links list from AppState.
   *
   * Requirements: 9.1, 10.1, 11.1
   */
  init() {
    const form = document.getElementById('link-form');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const labelInput = document.getElementById('link-label-input');
        const urlInput   = document.getElementById('link-url-input');
        const label = labelInput ? labelInput.value : '';
        const url   = urlInput   ? urlInput.value   : '';
        QuickLinksController.addLink(label, url);
      });
    }

    QuickLinksController.render();
  },
};

/* ==========================================================================
   7. ThemeController
   Handles light/dark theme toggle, persistence, and applying data-theme attr.
   ========================================================================== */

const ThemeController = {
  /**
   * Apply `theme` to the document and update the toggle button's label/icon.
   * Setting the `data-theme` attribute on <html> triggers the CSS variable
   * swap — no per-element class changes are needed.
   *
   * @param {'light'|'dark'} theme
   */
  apply(theme) {
    // Normalise: fall back to 'light' for any unexpected value (req 13.5, 13.6)
    const safeTheme = (theme === 'dark') ? 'dark' : 'light';

    // Swap CSS custom properties by setting data-theme on the root element
    document.documentElement.setAttribute('data-theme', safeTheme);

    // Update the toggle button so its label always reflects the *next* action
    const btn       = document.getElementById('theme-toggle');
    const iconEl    = btn && btn.querySelector('.theme-toggle__icon');
    const labelEl   = btn && btn.querySelector('.theme-toggle__label');

    if (safeTheme === 'dark') {
      // Currently dark → button offers to switch to Light Mode
      if (iconEl)  iconEl.textContent  = '☀️';
      if (labelEl) labelEl.textContent = 'Light Mode';
      if (btn)     btn.setAttribute('aria-label',   'Switch to light mode');
      if (btn)     btn.setAttribute('aria-pressed', 'true');
    } else {
      // Currently light → button offers to switch to Dark Mode
      if (iconEl)  iconEl.textContent  = '🌙';
      if (labelEl) labelEl.textContent = 'Dark Mode';
      if (btn)     btn.setAttribute('aria-label',   'Switch to dark mode');
      if (btn)     btn.setAttribute('aria-pressed', 'false');
    }
  },

  /**
   * Read the persisted theme from AppState (already populated by
   * StorageManager.loadAll()) and apply it.
   * Binds the theme toggle button click to ThemeController.toggle().
   *
   * Called once during the bootstrap sequence, after StorageManager.loadAll().
   */
  init() {
    // AppState.theme was set by StorageManager.loadAll(); default is 'light'
    this.apply(AppState.theme);

    // Bind the toggle button
    const btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.addEventListener('click', () => ThemeController.toggle());
    }
  },

  /**
   * Flip AppState.theme between 'light' and 'dark', persist the new value,
   * and apply it.
   *
   * If the save to localStorage fails:
   *  - Revert AppState.theme to the previous value
   *  - Show a toast warning (req 13.3 — save before next user interaction;
   *    error path falls back gracefully per req 13.6)
   *  - Re-apply the reverted theme so the UI stays consistent
   */
  toggle() {
    const previous = AppState.theme;
    const next     = (previous === 'dark') ? 'light' : 'dark';

    // Optimistically apply the new theme for instant feedback (req 13.2 — < 300 ms)
    AppState.theme = next;
    this.apply(next);

    // Persist before the next user interaction (req 13.3)
    const result = StorageManager.save(LS_KEYS.THEME, next);
    if (!result.ok) {
      // Revert in-memory state and DOM on save failure (req 13.6)
      AppState.theme = previous;
      this.apply(previous);
      UIHelpers.toast(
        'Could not save theme preference — localStorage may be unavailable.',
        'warning',
        4000
      );
    }
  },
};

/* ==========================================================================
   8. UIHelpers
   Provides non-blocking toast notifications, inline validation errors,
   and inline confirmation dialogs.
   Full implementation added in tasks 4.1 and 4.2.
   ========================================================================== */

const UIHelpers = {
  /** @type {HTMLElement|null} The single reusable toast DOM element. */
  _toastEl: null,

  /** @type {Array<{message: string, type: string, duration: number}>} Queued messages. */
  _queue: [],

  /** @type {boolean} Whether a toast is currently visible. */
  _showing: false,

  /** @type {number|null} ID returned by setTimeout for auto-dismiss. */
  _timerId: null,

  /**
   * Create the toast DOM element, append it to <body>, and bind the
   * click-to-dismiss handler.
   * Safe to call multiple times — idempotent after first call.
   */
  init() {
    if (this._toastEl) return; // already initialised

    // Create the container if it doesn't already exist in the DOM
    let container = document.querySelector('.toast-container');
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container';
      document.body.appendChild(container);
    }

    // Create the single reusable toast element
    this._toastEl = document.createElement('div');
    this._toastEl.className = 'toast';
    this._toastEl.setAttribute('role', 'status');
    this._toastEl.setAttribute('aria-live', 'polite');
    this._toastEl.setAttribute('aria-atomic', 'true');
    container.appendChild(this._toastEl);

    // Clicking the toast dismisses it immediately
    this._toastEl.addEventListener('click', () => {
      this._dismiss();
    });
  },

  /**
   * Queue a notification message. If nothing is currently showing, show it
   * immediately.
   *
   * @param {string} message   Text to display.
   * @param {'info'|'warning'|'error'|'success'} [type='info']  Visual style.
   * @param {number} [duration=4000]  Auto-dismiss delay in milliseconds.
   */
  toast(message, type = 'info', duration = 4000) {
    // Validate type; fall back to 'info' for unknown values
    const validTypes = ['info', 'warning', 'error', 'success'];
    const safeType = validTypes.includes(type) ? type : 'info';

    this._queue.push({ message, type: safeType, duration });

    if (!this._showing) {
      this._showNext();
    }
  },

  /**
   * Dequeue the next message and display it.
   * No-op if the queue is empty.
   * @private
   */
  _showNext() {
    if (this._queue.length === 0) {
      this._showing = false;
      return;
    }

    // Guard: init() must have been called before any toast can display.
    // If the element isn't ready yet (e.g., called before DOMContentLoaded),
    // re-queue for the next animation frame.
    if (!this._toastEl) {
      requestAnimationFrame(() => this._showNext());
      return;
    }

    this._showing = true;
    const { message, type, duration } = this._queue.shift();

    // Remove all type modifier classes from a previous toast
    this._toastEl.classList.remove(
      'toast--info',
      'toast--warning',
      'toast--error',
      'toast--success'
    );

    // Apply the new type class and update the message text
    this._toastEl.classList.add(`toast--${type}`);
    this._toastEl.textContent = message;

    // Make visible (CSS transition handles the animation)
    this._toastEl.classList.add('toast--visible');

    // Schedule auto-dismiss
    this._timerId = setTimeout(() => {
      this._dismiss();
    }, duration);
  },

  /**
   * Immediately hide the current toast, clear its timer, and show the next
   * queued message (if any).
   * @private
   */
  _dismiss() {
    if (!this._toastEl) return;

    // Cancel any pending auto-dismiss timer
    if (this._timerId !== null) {
      clearTimeout(this._timerId);
      this._timerId = null;
    }

    // Hide the toast
    this._toastEl.classList.remove('toast--visible');

    // Wait for the CSS transition to finish before showing the next one.
    // The transition is 200 ms (defined in style.css).
    setTimeout(() => {
      this._showNext();
    }, 210);
  },

  /**
   * Insert an inline validation error immediately after `el`.
   * Any existing inline error adjacent to `el` is removed first.
   *
   * The inserted element is:
   *   <span role="alert" class="inline-error">message</span>
   *
   * Satisfies Requirements 4.3, 9.3, 10.3.
   *
   * @param {HTMLElement} el      The input element that has the error.
   * @param {string}      message The validation message to display.
   */
  showInlineError(el, message) {
    // Clear any existing error for this element before inserting a new one
    this.clearInlineError(el);

    const span = document.createElement('span');
    span.setAttribute('role', 'alert');
    span.className = 'inline-error';
    span.textContent = message;

    // Insert the span immediately after el in the DOM
    el.insertAdjacentElement('afterend', span);
  },

  /**
   * Remove the inline error span that immediately follows `el`, if present.
   *
   * @param {HTMLElement} el  The input element whose adjacent error should be cleared.
   */
  clearInlineError(el) {
    const next = el.nextElementSibling;
    if (next && next.classList.contains('inline-error')) {
      next.remove();
    }
  },

  /**
   * Render an inline confirmation dialog appended to <body>.
   * The dialog is styled with `.confirm-dialog` (already defined in style.css).
   *
   * - Clicking "Confirm" calls `onConfirm()` and removes the dialog.
   * - Clicking "Cancel" removes the dialog without calling `onConfirm()`.
   * - Focus is trapped within the dialog for accessibility.
   *
   * Satisfies Requirements 7.2, 9.3.
   *
   * @param {string}   message    The question/prompt text to display.
   * @param {Function} onConfirm  Callback invoked when the user confirms.
   */
  confirm(message, onConfirm) {
    // Build the dialog container
    const dialog = document.createElement('div');
    dialog.className = 'confirm-dialog';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-label', message);

    // Message paragraph
    const p = document.createElement('p');
    p.textContent = message;
    dialog.appendChild(p);

    // Button row
    const btnRow = document.createElement('div');
    btnRow.className = 'confirm-dialog__actions';

    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.className = 'btn btn--danger';
    confirmBtn.textContent = 'Confirm';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn btn--secondary';
    cancelBtn.textContent = 'Cancel';

    btnRow.appendChild(confirmBtn);
    btnRow.appendChild(cancelBtn);
    dialog.appendChild(btnRow);

    // Helper to remove the dialog and restore focus to the previously focused element
    const previouslyFocused = document.activeElement;
    const removeDialog = () => {
      if (dialog.parentNode) {
        dialog.parentNode.removeChild(dialog);
      }
      // Restore focus so keyboard users aren't lost
      if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
        previouslyFocused.focus();
      }
    };

    confirmBtn.addEventListener('click', () => {
      removeDialog();
      if (typeof onConfirm === 'function') {
        onConfirm();
      }
    });

    cancelBtn.addEventListener('click', () => {
      removeDialog();
    });

    // Trap focus inside the dialog: Tab cycles between the two buttons only
    dialog.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        removeDialog();
        return;
      }
      if (e.key !== 'Tab') return;

      const focusable = [confirmBtn, cancelBtn];
      const first = focusable[0];
      const last  = focusable[focusable.length - 1];

      if (e.shiftKey) {
        // Shift+Tab: wrap backwards
        if (document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      } else {
        // Tab: wrap forwards
        if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });

    document.body.appendChild(dialog);

    // Move focus into the dialog so keyboard/screen-reader users are aware of it
    confirmBtn.focus();
  },
};

/* ==========================================================================
   9. init()
   Bootstrap function — initialises all controllers in the correct order
   after the DOM is ready.
   Full implementation added in task 13.1.
   ========================================================================== */

function init() {
  // 1. Hydrate AppState from localStorage (or keep DEFAULT_STATE on failure).
  //    UIHelpers.init() is called first so the toast element exists before any
  //    controller (including StorageManager.loadAll) tries to show a message.
  UIHelpers.init();

  // 2. Load all persisted keys into AppState (req 12.1).
  //    If localStorage is unavailable, AppState retains DEFAULT_STATE values
  //    and a warning toast is shown (req 12.4).
  const loadResult = StorageManager.loadAll();
  if (!loadResult.ok) {
    UIHelpers.toast(
      'localStorage is unavailable — your data cannot be saved this session.',
      'warning',
      4000
    );
  }

  // 3. Initialise controllers in the order specified by the task (req 12.5, 14.1).
  ThemeController.init();        // apply persisted or default theme (req 13.4, 13.5)
  GreetingController.init();     // start 1-second clock interval (req 1.1, 1.2)
  TimerController.init();        // set 25:00 display and bind timer buttons (req 3.1)
  TaskController.init();         // render task list from AppState (req 4.1, 8.3)
  QuickLinksController.init();   // render quick links from AppState (req 9.1, 10.1)
}

document.addEventListener('DOMContentLoaded', init);
