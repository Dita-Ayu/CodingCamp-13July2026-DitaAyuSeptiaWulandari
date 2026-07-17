# Requirements Document

## Introduction

The To Do List Life Dashboard is a client-side web application built with HTML, CSS, and Vanilla JavaScript. It serves as a personal productivity hub that combines a contextual greeting, a focus timer, a task manager, and a quick-links launcher — all persisted in the browser's Local Storage. No backend, no build step, and no external framework is required. The app must work as a standalone web page or as a browser extension in modern browsers (Chrome, Firefox, Edge, Safari).

## Glossary

- **Dashboard**: The single-page web application described in this document.
- **Local_Storage**: The browser's `localStorage` API used to persist all user data client-side.
- **Focus_Timer**: The Pomodoro-style 25-minute countdown timer widget on the Dashboard.
- **Task**: A single to-do item that can be added, edited, marked complete, or deleted.
- **Task_List**: The collection of all Tasks displayed and managed on the Dashboard.
- **Quick_Link**: A user-defined button that opens a saved URL in a new browser tab.
- **Quick_Links_Panel**: The section of the Dashboard that displays and manages Quick_Links.
- **Theme**: The visual color scheme of the Dashboard — either Light or Dark.
- **User_Name**: The custom name entered by the user displayed in the greeting.
- **Greeting_Widget**: The section of the Dashboard showing the current time, date, and greeting message.

---

## Requirements

### Requirement 1: Greeting Widget

**User Story:** As a user, I want to see the current time, date, and a personalized greeting, so that I feel welcomed and oriented when I open the Dashboard.

#### Acceptance Criteria

1. THE Greeting_Widget SHALL display the current date in the format: full weekday name, full month name, day of month, and 4-digit year (e.g., "Wednesday, July 16, 2026").
2. THE Greeting_Widget SHALL display the current local time in HH:MM:SS format, updated every second.
3. WHEN the local hour is between 05:00 and 11:59, THE Greeting_Widget SHALL display the greeting "Good Morning".
4. WHEN the local hour is between 12:00 and 17:59, THE Greeting_Widget SHALL display the greeting "Good Afternoon".
5. WHEN the local hour is between 18:00 and 20:59, THE Greeting_Widget SHALL display the greeting "Good Evening".
6. WHEN the local hour is between 21:00 and 04:59, THE Greeting_Widget SHALL display the greeting "Good Night".
7. WHEN a User_Name (non-empty string, max 50 characters) has been saved, THE Greeting_Widget SHALL append the User_Name to the greeting message using a comma-space separator (e.g., "Good Morning, Dita").
8. WHEN no User_Name has been saved, THE Greeting_Widget SHALL display the greeting without a name suffix.
9. IF local time or date retrieval fails, THEN THE Greeting_Widget SHALL display a static fallback message (e.g., "Hello!") and log the error to the browser console.

---

### Requirement 2: Custom Name

**User Story:** As a user, I want to set a custom name for the greeting, so that the Dashboard feels personal.

#### Acceptance Criteria

1. THE Dashboard SHALL provide an input field for the user to enter a User_Name of 1–50 characters.
2. WHEN the user submits a non-empty User_Name of 50 characters or fewer, THE Dashboard SHALL save the User_Name to Local_Storage and update the greeting within 100 milliseconds.
3. IF the user submits a User_Name exceeding 50 characters, THEN THE Dashboard SHALL reject the input, display an inline error message adjacent to the input field, and not modify Local_Storage.
4. WHEN the page loads, THE Dashboard SHALL read the User_Name from Local_Storage and populate the greeting within 100 milliseconds of the load event.
5. IF the user submits an empty string as a User_Name, THEN THE Dashboard SHALL remove the User_Name from Local_Storage and display the greeting without a name suffix.

---

### Requirement 3: Focus Timer

**User Story:** As a user, I want a 25-minute focus timer with start, stop, and reset controls, so that I can use the Pomodoro technique to stay productive.

#### Acceptance Criteria

1. THE Focus_Timer SHALL initialize at 25 minutes and 00 seconds (25:00) when the Dashboard first loads.
2. WHEN the user activates the Start control, THE Focus_Timer SHALL begin counting down one second at a time.
3. WHILE the Focus_Timer is counting down, THE Focus_Timer SHALL display the remaining time in MM:SS format, updated once per second.
4. WHEN the user activates the Stop control, THE Focus_Timer SHALL pause the countdown and retain the current remaining time without resetting it.
5. WHEN the user activates the Reset control, THE Focus_Timer SHALL stop any active countdown and return the display to 25:00.
6. WHEN the Focus_Timer reaches 00:00, THE Focus_Timer SHALL stop the countdown automatically and display 00:00.
7. WHEN the Focus_Timer reaches 00:00, THE Dashboard SHALL display a visible in-page alert notifying the user that the focus session has ended, visible for at least 3 seconds.
8. WHILE the Focus_Timer is counting down, THE Focus_Timer SHALL disable the Start control to prevent duplicate intervals.
9. WHILE the Focus_Timer is paused or reset, THE Focus_Timer SHALL disable the Stop control.
10. IF the user attempts to activate the Start control when the Focus_Timer displays 00:00, THEN THE Focus_Timer SHALL display an inline message instructing the user to Reset before starting again.

---

### Requirement 4: To-Do List — Add Task

**User Story:** As a user, I want to add new tasks to my list, so that I can track things I need to do.

#### Acceptance Criteria

1. THE Task_List SHALL provide an input field, limited to 200 characters, for the user to type a new Task description.
2. WHEN the user submits a non-empty Task description of 200 characters or fewer, THE Task_List SHALL add the Task (with default status: incomplete) to the top of the list and save the updated Task_List to Local_Storage.
3. IF the user submits an empty Task description, THEN THE Task_List SHALL not add a Task and SHALL display an inline validation message adjacent to the input field.
4. IF the user submits a Task description exceeding 200 characters, THEN THE Task_List SHALL not add a Task and SHALL display an inline validation message indicating the character limit.
5. WHEN a Task is successfully added, THE Task_List SHALL clear the input field and return focus to the input field.
6. IF saving to Local_Storage fails when adding a Task, THEN THE Task_List SHALL display a non-blocking error message and retain the Task in the in-memory list.

---

### Requirement 5: To-Do List — Edit Task

**User Story:** As a user, I want to edit an existing task's description, so that I can correct or update it without deleting it.

#### Acceptance Criteria

1. THE Task_List SHALL provide an Edit control for each Task.
2. WHEN the user activates the Edit control for a Task, THE Task_List SHALL replace the Task's display text with an editable input field pre-filled with the current description, and SHALL disable all other Edit controls while the edit is in progress.
3. WHEN the user confirms the edit with a non-empty value of 200 characters or fewer, THE Task_List SHALL update the Task description and save the updated Task_List to Local_Storage.
4. IF the user confirms the edit with a value exceeding 200 characters, THEN THE Task_List SHALL reject the update and display an inline error message indicating the character limit.
5. IF the user confirms the edit with an empty value, THEN THE Task_List SHALL retain the original Task description, display an inline error message, and discard the edit.
6. WHEN the user cancels the edit, THE Task_List SHALL restore the original Task description without modifying Local_Storage.

---

### Requirement 6: To-Do List — Complete Task

**User Story:** As a user, I want to mark a task as done, so that I can track my progress.

#### Acceptance Criteria

1. THE Task_List SHALL provide a completion toggle (e.g., checkbox) for each Task that reflects the Task's current completion state (checked for complete, unchecked for incomplete).
2. WHEN the user toggles the completion control on an incomplete Task, THE Task_List SHALL mark the Task as complete, apply a strikethrough visual style, and save the updated Task_List to Local_Storage.
3. WHEN the user toggles the completion control on a complete Task, THE Task_List SHALL mark the Task as incomplete, remove the strikethrough visual style, and save the updated Task_List to Local_Storage.
4. IF saving to Local_Storage fails when toggling Task completion, THEN THE Task_List SHALL revert the toggle to its previous state and display a non-blocking error message to the user.

---

### Requirement 7: To-Do List — Delete Task

**User Story:** As a user, I want to delete a task, so that I can remove items that are no longer relevant.

#### Acceptance Criteria

1. THE Task_List SHALL provide a Delete control for each Task.
2. WHEN the user activates the Delete control for a Task, THE Task_List SHALL display a confirmation prompt before removing the Task.
3. WHEN the user confirms deletion, THE Task_List SHALL remove the Task from the list and save the updated Task_List to Local_Storage.
4. IF saving the updated Task_List to Local_Storage fails, THEN THE Task_List SHALL display an error message indicating the save failure and retain the Task in the list.

---

### Requirement 8: To-Do List — Sort Tasks

**User Story:** As a user, I want to sort my tasks, so that I can view them in a meaningful order.

#### Acceptance Criteria

1. THE Task_List SHALL provide a sort/filter control with the following options: "All" (all tasks), "Active" (tasks where completed = false), and "Completed" (tasks where completed = true).
2. WHEN the user selects a sort/filter option, THE Task_List SHALL re-render the displayed Tasks matching the selected option within 300 milliseconds, without modifying or reordering the underlying saved data in Local_Storage.
3. IF a saved sort/filter option exists in Local_Storage when the page loads, THE Task_List SHALL apply that option on load.
4. IF no saved sort/filter option exists in Local_Storage when the page loads, THE Task_List SHALL default to "All".
5. WHEN the user selects a sort/filter option, THE Task_List SHALL save the selected option to Local_Storage.

---

### Requirement 9: Quick Links — Add Link

**User Story:** As a user, I want to add quick-link buttons for my favorite websites, so that I can open them with a single click.

#### Acceptance Criteria

1. THE Quick_Links_Panel SHALL provide an input field for a link label (1–50 characters) and an input field for a URL (1–2048 characters).
2. WHEN the user submits a non-empty label (≤50 chars) and a non-empty URL starting with "http://" or "https://", THE Quick_Links_Panel SHALL append the Quick_Link button to the list and save the updated Quick_Links list to Local_Storage.
3. IF the user submits an empty label or a label exceeding 50 characters, THEN THE Quick_Links_Panel SHALL not add the Quick_Link and SHALL display an inline validation message adjacent to the label field.
4. IF the user submits an empty URL or a URL exceeding 2048 characters, THEN THE Quick_Links_Panel SHALL not add the Quick_Link and SHALL display an inline validation message adjacent to the URL field.
5. IF the user submits a non-empty URL that does not begin with "http://" or "https://", THEN THE Quick_Links_Panel SHALL prepend "https://" to the URL, add the Quick_Link, and save to Local_Storage.
6. IF saving to Local_Storage fails when adding a Quick_Link, THEN THE Quick_Links_Panel SHALL display a non-blocking error message and retain the Quick_Link in the in-memory list.

---

### Requirement 10: Quick Links — Open Link

**User Story:** As a user, I want to click a quick-link button to open a website, so that I can navigate quickly without typing URLs.

#### Acceptance Criteria

1. WHEN the user clicks a Quick_Link button, THE Quick_Links_Panel SHALL open the saved URL in a new browser tab without navigating away from the current page.
2. IF the saved URL is empty or missing, THEN THE Quick_Links_Panel SHALL display an inline error message and not attempt to open a new tab.
3. IF a popup blocker prevents the new tab from opening, THEN THE Quick_Links_Panel SHALL display an inline message informing the user that the popup was blocked and suggesting they allow popups for this site.

---

### Requirement 11: Quick Links — Delete Link

**User Story:** As a user, I want to delete a quick link I no longer need.

#### Acceptance Criteria

1. THE Quick_Links_Panel SHALL provide a Delete control for each Quick_Link entry displayed in the panel.
2. WHEN the user activates the Delete control for a Quick_Link, THE Quick_Links_Panel SHALL display a confirmation prompt before removing the Quick_Link.
3. WHEN the user confirms deletion of a Quick_Link, THE Quick_Links_Panel SHALL remove the Quick_Link from the panel and save the updated Quick_Links list to Local_Storage within 500 milliseconds.
4. IF saving to Local_Storage fails after deletion, THEN THE Quick_Links_Panel SHALL display an error message and restore the deleted Quick_Link to the panel.

---

### Requirement 12: Data Persistence

**User Story:** As a user, I want my tasks, links, name, and preferences to be saved automatically, so that my data is still there when I reopen the Dashboard.

#### Acceptance Criteria

1. WHEN the Dashboard loads, THE Dashboard SHALL read all persisted data (Tasks, Quick_Links, User_Name, Theme preference, sort option) from Local_Storage and restore the Dashboard to its previous state.
2. WHEN any data changes (Task added/edited/deleted/toggled, Quick_Link added/deleted, User_Name set, Theme changed, sort option changed), THE Dashboard SHALL write the updated data to Local_Storage before the triggering operation completes.
3. IF Local_Storage is unavailable or throws an error during a write, THEN THE Dashboard SHALL display a non-blocking warning message to the user and continue operating with in-memory state without retrying.
4. IF Local_Storage is unavailable or throws an error during the initial load, THEN THE Dashboard SHALL initialize with a fully defined default empty state (empty Task_List, empty Quick_Links, no User_Name, Light Theme, "All" sort option) and display a non-blocking warning message.
5. WHEN the Dashboard loads after a previous session, THE Dashboard SHALL restore the visual state (task list, quick links, theme, sort selection, user name in greeting) to match the end-of-previous-session state.

---

### Requirement 13: Light / Dark Mode

**User Story:** As a user, I want to toggle between light and dark themes, so that I can use the Dashboard comfortably in different lighting conditions.

#### Acceptance Criteria

1. THE Dashboard SHALL provide a Theme toggle control that is visible and accessible on every Dashboard page.
2. WHEN the user activates the Theme toggle, THE Dashboard SHALL switch between the Light Theme and the Dark Theme within 300 milliseconds.
3. WHEN the Theme changes, THE Dashboard SHALL save the selected Theme preference to Local_Storage before the next user interaction.
4. WHEN the Dashboard loads, THE Dashboard SHALL apply the Theme stored in Local_Storage before any content is rendered to the user.
5. IF no Theme preference is stored, THEN THE Dashboard SHALL apply the Light Theme as the default.
6. IF Local_Storage is unavailable or reading the theme preference fails, THEN THE Dashboard SHALL fall back to the Light Theme and continue operating normally.

---

### Requirement 14: Performance and Compatibility

**User Story:** As a user, I want the Dashboard to load fast and respond without lag, so that it does not interrupt my workflow.

#### Acceptance Criteria

1. THE Dashboard SHALL load and become interactive in the latest stable versions of Chrome, Firefox, Edge, and Safari within 3 seconds on a broadband connection of ≥10 Mbps, without requiring any installation or build step.
2. WHEN the user performs an interaction (click, input, toggle), THE Dashboard SHALL update the UI within one animation frame (approximately 16 milliseconds).
3. THE Dashboard SHALL consist of exactly one HTML file, one CSS file located in a `css/` directory, and one JavaScript file located in a `js/` directory.
4. WHILE the Focus_Timer is counting down, THE Dashboard SHALL process other widget interactions within 16 milliseconds without pausing or delaying the countdown.
5. IF the Dashboard fails to load within 10 seconds, THEN THE Dashboard SHALL display a visible error message and prompt the user to refresh the page.

---

### Requirement 15: Visual Design and Accessibility

**User Story:** As a user, I want a clean, readable interface with a clear visual hierarchy, so that I can find and use features quickly.

#### Acceptance Criteria

1. THE Dashboard SHALL use a consistent typographic scale with at least 3 distinct levels (e.g., heading, label, body), where adjacent levels differ by a minimum of 4px in font size.
2. THE Dashboard SHALL maintain a minimum text contrast ratio of 4.5:1 for normal text and 3:1 for large text (18px or 14px bold) against its background in both Light and Dark themes, in compliance with WCAG 2.1 AA.
3. THE Dashboard SHALL be responsive and remain usable at viewport widths from 320px to 1920px, with no horizontal scrollbar and all interactive elements reachable and visible across that range.
4. THE Dashboard SHALL provide visible focus indicators for all interactive elements with a minimum 3:1 contrast ratio between the focused and unfocused states to support keyboard navigation.
5. WHEN the viewport width is below 768px, THE Dashboard SHALL reflow to a single-column layout with no content clipping or horizontal scrolling.
