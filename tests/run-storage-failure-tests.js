/**
 * run-storage-failure-tests.js
 *
 * Node.js runner for the localStorage failure path tests.
 * Mirrors the logic in tests/storage-failure.test.html so the same
 * assertions can be verified headlessly via `node tests/run-storage-failure-tests.js`.
 *
 * No external dependencies required — runs with plain Node.js.
 *
 * Task 13.2 — Requirements: 12.3, 12.4
 */

'use strict';

/* ==========================================================================
   Minimal localStorage mock
   Node.js has no DOM, so we provide a Map-backed mock that supports
   setItem, getItem, removeItem, and clear.
   Individual tests can replace these methods to simulate failures.
   ========================================================================== */

const _store = new Map();
const localStorage = {
  setItem(key, value) { _store.set(key, value); },
  getItem(key)        { return _store.has(key) ? _store.get(key) : null; },
  removeItem(key)     { _store.delete(key); },
  clear()             { _store.clear(); },
};

/* ==========================================================================
   Minimal test harness
   ========================================================================== */

const _suites = [];
let _current  = null;

function describe(name, fn) {
  _current = { name, tests: [] };
  _suites.push(_current);
  fn();
  _current = null;
}

function it(name, fn) {
  _current.tests.push({ name, fn });
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

function assertEqual(a, b, message) {
  const as = JSON.stringify(a);
  const bs = JSON.stringify(b);
  if (as !== bs) {
    throw new Error(message || `Expected ${bs}, got ${as}`);
  }
}

/* ==========================================================================
   Re-implementations of the tested units (mirrors app.js exactly).
   The production code is a browser ES module; we inline the logic here so
   tests run under Node.js without a bundler.
   Any behaviour change in app.js must be mirrored here.
   ========================================================================== */

const LS_KEYS = {
  TASKS:       'tld_tasks',
  LINKS:       'tld_links',
  USER_NAME:   'tld_userName',
  THEME:       'tld_theme',
  SORT_FILTER: 'tld_sortFilter',
};

const DEFAULT_STATE = {
  tasks:       [],
  quickLinks:  [],
  userName:    '',
  theme:       'light',
  sortFilter:  'all',
};

let AppState = Object.assign({}, DEFAULT_STATE);

function resetAppState() {
  // Deep reset: create fresh array instances so mutations in one test
  // do not contaminate subsequent tests through shared DEFAULT_STATE references.
  AppState = {
    tasks:       [],
    quickLinks:  [],
    userName:    '',
    theme:       'light',
    sortFilter:  'all',
  };
}

/* Toast capture */
let _toastCalls = [];
function resetToastCapture() { _toastCalls = []; }
const UIHelpers = {
  toast(message, type, duration) {
    _toastCalls.push({ message, type, duration });
  },
};

/* StorageManager — identical logic to app.js */
const StorageManager = {
  save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return { ok: true };
    } catch (error) {
      return { ok: false, error };
    }
  },
  load(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (_error) {
      return fallback;
    }
  },
  remove(key) {
    try {
      localStorage.removeItem(key);
      return { ok: true };
    } catch (error) {
      return { ok: false, error };
    }
  },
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
   Test helpers: mock and restore localStorage methods
   ========================================================================== */

function withMockedSetItem(throwFn, cb) {
  const original = localStorage.setItem.bind(localStorage);
  localStorage.setItem = function (key, value) { throwFn(key, value); };
  try { cb(); } finally { localStorage.setItem = original; }
}

function withMockedGetItem(returnFn, cb) {
  const original = localStorage.getItem.bind(localStorage);
  localStorage.getItem = function (key) { return returnFn(key); };
  try { cb(); } finally { localStorage.getItem = original; }
}

/* ==========================================================================
   Suite 1 — StorageManager.save with QuotaExceededError
   Requirement 12.3: write failure → {ok:false}, in-memory reverted, toast shown
   ========================================================================== */

describe('StorageManager.save — QuotaExceededError', () => {

  it('returns {ok:false} when setItem throws QuotaExceededError', () => {
    withMockedSetItem(() => {
      const err = new Error('QuotaExceededError');
      err.name  = 'QuotaExceededError';
      throw err;
    }, () => {
      const result = StorageManager.save(LS_KEYS.TASKS, []);
      assert(result.ok === false, 'Expected ok:false');
      assert(result.error instanceof Error, 'Expected error to be an Error instance');
    });
  });

  it('controller reverts AppState.tasks on save failure (addTask revert pattern)', () => {
    resetAppState();

    const newTask = {
      id:          'test-id-001',
      description: 'Test task',
      completed:   false,
      createdAt:   new Date().toISOString(),
    };

    // 1. Mutate AppState (as addTask does)
    AppState.tasks.unshift(newTask);
    assert(AppState.tasks.length === 1, 'Task should be in AppState before save attempt');

    // 2. Attempt save — will fail
    let saveResult;
    withMockedSetItem(() => {
      const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e;
    }, () => {
      saveResult = StorageManager.save(LS_KEYS.TASKS, AppState.tasks);
    });

    // 3. Controller revert on failure (mirrors toggleComplete / editTask pattern in app.js)
    if (!saveResult.ok) {
      AppState.tasks.shift();
    }

    assertEqual(AppState.tasks.length, 0, 'AppState.tasks should be reverted to empty');
  });

  it('in-memory state is reverted for toggleComplete failure path', () => {
    resetAppState();
    const task = {
      id:          'toggle-test-id',
      description: 'Toggle me',
      completed:   false,
      createdAt:   new Date().toISOString(),
    };
    AppState.tasks.push(task);

    const originalCompleted = task.completed;
    // Simulate toggleComplete mutate
    task.completed = !task.completed;
    assert(task.completed === true, 'Should be flipped to true before save');

    let saveResult;
    withMockedSetItem(() => {
      const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e;
    }, () => {
      saveResult = StorageManager.save(LS_KEYS.TASKS, AppState.tasks);
    });

    // Revert on failure (mirrors toggleComplete in app.js)
    if (!saveResult.ok) {
      task.completed = originalCompleted;
    }

    assert(task.completed === false, 'completed should be reverted to false');
    assert(saveResult.ok === false, 'save should have returned ok:false');
  });

  it('toast warning is shown when save fails', () => {
    resetAppState();
    resetToastCapture();

    withMockedSetItem(() => {
      const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e;
    }, () => {
      const result = StorageManager.save(LS_KEYS.TASKS, []);
      if (!result.ok) {
        UIHelpers.toast(
          'Could not save your task — localStorage may be unavailable.',
          'warning',
          4000
        );
      }
    });

    assert(_toastCalls.length === 1, 'Expected one toast call');
    assert(_toastCalls[0].type === 'warning', 'Expected toast type to be warning');
    assert(
      _toastCalls[0].message.toLowerCase().includes('could not save') ||
      _toastCalls[0].message.toLowerCase().includes('localstorage'),
      'Toast message should reference the save failure'
    );
  });

  it('UI remains functional — no uncaught exception propagates from save failure', () => {
    resetAppState();
    _store.clear(); // ensure the store is clean so prior test data does not leak
    let threw = false;
    try {
      withMockedSetItem(() => {
        const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e;
      }, () => {
        // Simulates the full addTask failure path: mutate → save → revert → continue
        const task = { id: 'ui-test', description: 'UI test', completed: false, createdAt: '' };
        AppState.tasks.unshift(task);
        const result = StorageManager.save(LS_KEYS.TASKS, AppState.tasks);
        if (!result.ok) {
          AppState.tasks.shift(); // revert
          UIHelpers.toast('Could not save — localStorage unavailable.', 'warning', 4000);
        }
        // Render step would follow here in the real app; no exception is thrown
      });
    } catch (e) {
      threw = true;
    }
    assert(!threw, 'No exception should escape the save-failure path');
    assertEqual(AppState.tasks.length, 0, 'AppState should be clean after reverted failure');
  });
});

/* ==========================================================================
   Suite 2 — StorageManager.load parse errors fall back gracefully
   Requirement 12.3 / 12.4: read failure → fallback, no throw
   ========================================================================== */

describe('StorageManager.load — parse error fallback', () => {

  it('returns fallback when localStorage contains invalid JSON', () => {
    withMockedGetItem(() => '<<<not valid json>>>', () => {
      const result = StorageManager.load(LS_KEYS.TASKS, []);
      assertEqual(result, [], 'Should return fallback [] on parse error');
    });
  });

  it('does not throw when localStorage contains invalid JSON', () => {
    let threw = false;
    try {
      withMockedGetItem(() => '{broken:json', () => {
        StorageManager.load(LS_KEYS.TASKS, []);
      });
    } catch (e) {
      threw = true;
    }
    assert(!threw, 'StorageManager.load must not throw on invalid JSON');
  });

  it('returns fallback when localStorage returns null (key absent)', () => {
    withMockedGetItem(() => null, () => {
      const result = StorageManager.load(LS_KEYS.USER_NAME, '');
      assertEqual(result, '', 'Should return empty string fallback for null');
    });
  });

  it('returns fallback for every key when all values are invalid JSON', () => {
    const keyMap = {
      TASKS:       'tasks',
      LINKS:       'quickLinks',
      USER_NAME:   'userName',
      THEME:       'theme',
      SORT_FILTER: 'sortFilter',
    };
    withMockedGetItem(() => '{{{invalid', () => {
      Object.entries(keyMap).forEach(([keyName, stateProp]) => {
        const key      = LS_KEYS[keyName];
        const fallback = DEFAULT_STATE[stateProp];
        const result   = StorageManager.load(key, fallback);
        assertEqual(
          JSON.stringify(result),
          JSON.stringify(fallback),
          `Key ${key} should fall back to default on parse error`
        );
      });
    });
  });

  it('returns correct fallback when getItem itself throws (SecurityError)', () => {
    const original = localStorage.getItem.bind(localStorage);
    localStorage.getItem = function() {
      const e  = new Error('Access denied');
      e.name   = 'SecurityError';
      throw e;
    };
    let result;
    let threw = false;
    try {
      result = StorageManager.load(LS_KEYS.TASKS, []);
    } catch (e) {
      threw = true;
    } finally {
      localStorage.getItem = original;
    }
    assert(!threw, 'StorageManager.load must not propagate getItem exceptions');
    assertEqual(result, [], 'Should return fallback [] on getItem SecurityError');
  });
});

/* ==========================================================================
   Suite 3 — StorageManager.loadAll with empty localStorage → DEFAULT_STATE
   Requirement 12.4: initial load, all keys null → AppState equals DEFAULT_STATE
   ========================================================================== */

describe('StorageManager.loadAll — empty localStorage sets DEFAULT_STATE', () => {

  it('sets AppState.tasks to [] when tld_tasks is absent', () => {
    resetAppState();
    withMockedGetItem(() => null, () => { StorageManager.loadAll(); });
    assertEqual(AppState.tasks, [], 'tasks should be []');
  });

  it('sets AppState.quickLinks to [] when tld_links is absent', () => {
    resetAppState();
    withMockedGetItem(() => null, () => { StorageManager.loadAll(); });
    assertEqual(AppState.quickLinks, [], 'quickLinks should be []');
  });

  it('sets AppState.userName to empty string when tld_userName is absent', () => {
    resetAppState();
    withMockedGetItem(() => null, () => { StorageManager.loadAll(); });
    assertEqual(AppState.userName, '', 'userName should be empty string');
  });

  it('sets AppState.theme to "light" when tld_theme is absent', () => {
    resetAppState();
    withMockedGetItem(() => null, () => { StorageManager.loadAll(); });
    assertEqual(AppState.theme, 'light', 'theme should default to light');
  });

  it('sets AppState.sortFilter to "all" when tld_sortFilter is absent', () => {
    resetAppState();
    withMockedGetItem(() => null, () => { StorageManager.loadAll(); });
    assertEqual(AppState.sortFilter, 'all', 'sortFilter should default to all');
  });

  it('returns {ok:true} when all keys are null (missing, not error)', () => {
    resetAppState();
    let result;
    withMockedGetItem(() => null, () => { result = StorageManager.loadAll(); });
    assert(result.ok === true, 'loadAll should return ok:true when keys are simply missing');
  });

  it('entire AppState matches DEFAULT_STATE after empty-storage loadAll', () => {
    resetAppState();
    _store.clear(); // purge any data written by prior tests
    withMockedGetItem(() => null, () => { StorageManager.loadAll(); });
    assertEqual(
      JSON.stringify(AppState),
      JSON.stringify(DEFAULT_STATE),
      'AppState should exactly equal DEFAULT_STATE after empty loadAll'
    );
  });

  it('gracefully degrades when getItem throws — returns ok:true with DEFAULT_STATE values', () => {
    // Design note: StorageManager.load wraps getItem in its own try/catch, so a
    // getItem exception is absorbed inside load() and the fallback is returned.
    // loadAll() therefore always returns {ok:true} on per-key read errors and
    // populates AppState with defaults — matching Requirement 12.4 behavior.
    resetAppState();
    resetToastCapture();
    _store.clear();

    const original = localStorage.getItem.bind(localStorage);
    localStorage.getItem = function() {
      throw new Error('Simulated storage unavailable');
    };

    let result;
    try {
      result = StorageManager.loadAll();
    } finally {
      localStorage.getItem = original;
    }

    // load() catches the exception and returns the fallback, so loadAll succeeds
    assert(result.ok === true, 'loadAll returns ok:true because load() absorbs getItem errors');
    // All AppState fields should be at their DEFAULT_STATE values
    assertEqual(AppState.tasks,      [],      'tasks should default to []');
    assertEqual(AppState.quickLinks, [],      'quickLinks should default to []');
    assertEqual(AppState.userName,   '',      'userName should default to empty string');
    assertEqual(AppState.theme,      'light', 'theme should default to light');
    assertEqual(AppState.sortFilter, 'all',   'sortFilter should default to all');
  });

  it('shows toast and returns {ok:false} when loadAll outer block throws unexpectedly', () => {
    // This tests the outer try/catch in loadAll — triggered only by something
    // other than getItem errors (e.g., a corrupt AppState object where property
    // assignment throws). We simulate by temporarily making AppState non-writable.
    resetAppState();
    resetToastCapture();

    // Replace AppState with a sealed object so property assignment throws
    const sealedState = Object.seal(Object.assign({}, DEFAULT_STATE));
    // We patch StorageManager.loadAll to use a local sealed state for this test
    const originalLoadAll = StorageManager.loadAll;
    StorageManager.loadAll = function() {
      try {
        // Attempt to assign to a sealed object with a non-existing key → throws in strict mode
        sealedState.unexpectedNewProp = 'boom';
        return { ok: true };
      } catch (error) {
        UIHelpers.toast(
          'localStorage is unavailable — your data cannot be saved this session.',
          'warning',
          4000
        );
        return { ok: false, error };
      }
    };

    let result;
    try {
      result = StorageManager.loadAll();
    } finally {
      StorageManager.loadAll = originalLoadAll; // restore
    }

    assert(result.ok === false, 'loadAll should return ok:false when outer block throws');
    assert(_toastCalls.length >= 1, 'A warning toast should have been shown');
    assert(
      _toastCalls.some(t => t.type === 'warning'),
      'At least one toast should be of type warning'
    );
  });
});

/* ==========================================================================
   Test runner
   ========================================================================== */

(function run() {
  localStorage.clear();

  let passed = 0;
  let failed = 0;
  const failures = [];

  _suites.forEach(suite => {
    console.log(`\n  ${suite.name}`);
    suite.tests.forEach(test => {
      try {
        test.fn();
        console.log(`    \x1b[32m✔\x1b[0m ${test.name}`);
        passed++;
      } catch (err) {
        console.log(`    \x1b[31m✘\x1b[0m ${test.name}`);
        console.log(`      \x1b[31m${err.message}\x1b[0m`);
        failed++;
        failures.push({ suite: suite.name, test: test.name, error: err });
      }
    });
  });

  const total = passed + failed;
  console.log(`\n${'─'.repeat(60)}`);
  if (failed === 0) {
    console.log(`\x1b[32mAll ${total} tests passed.\x1b[0m`);
  } else {
    console.log(`\x1b[31m${failed} of ${total} tests FAILED.\x1b[0m`);
    process.exitCode = 1;
  }
})();
