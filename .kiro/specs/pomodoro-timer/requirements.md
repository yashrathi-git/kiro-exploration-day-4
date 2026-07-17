# Requirements Document

## Introduction

A browser-based Pomodoro timer application that helps users manage focused work sessions using the Pomodoro Technique. Users can create named tasks, run 25-minute work sessions against them, take short and long breaks, and review completed sessions — all within a single browser session using session storage. No authentication or persistent accounts are required.

## Glossary

- **App**: The Pomodoro timer web application.
- **Task**: A named unit of work created by the user that can be associated with one or more Pomodoro sessions.
- **Pomodoro**: A single 25-minute focused work interval associated with a Task.
- **Short_Break**: A 5-minute rest interval taken after a completed Pomodoro.
- **Long_Break**: A 15-minute rest interval taken after every 4 completed Pomodoros.
- **Session**: A browser session; all data is stored in session storage and cleared when the tab or browser is closed.
- **Timer**: The countdown display that tracks the remaining time in the current interval.
- **Task_List**: The in-session list of Tasks created by the user.
- **Completed_Log**: The ordered list of completed Pomodoros and their associated Task names shown to the user.
- **Cycle**: A sequence of 4 Pomodoros separated by Short Breaks, ending with a Long Break.

---

## Requirements

### Requirement 1: Task Creation

**User Story:** As a user, I want to add tasks with custom names, so that I can organize my focused work sessions around specific goals.

#### Acceptance Criteria

1. THE App SHALL provide an input field that accepts a task name of 1 to 100 characters.
2. WHEN the user submits a task name containing at least 1 non-whitespace character, THE App SHALL add the Task to the Task_List and display it without requiring a page reload.
3. IF the user submits an empty or whitespace-only task name, THEN THE App SHALL display a validation message indicating the task name cannot be blank and SHALL NOT add the Task to the Task_List.
4. IF the user submits a task name exceeding 100 characters, THEN THE App SHALL display a validation message indicating the name is too long and SHALL NOT add the Task to the Task_List.
5. WHEN a Task is added, THE App SHALL clear the task name input field.
6. THE Task_List SHALL persist all Tasks within the current Session, up to a maximum of 100 Tasks per Session.

---

### Requirement 2: Starting a Timer for a Task

**User Story:** As a user, I want to start a Pomodoro timer for a specific task, so that I can track how much focused time I spend on it.

#### Acceptance Criteria

1. WHEN the user selects a Task from the Task_List and starts the Timer, THE App SHALL begin a 1500-second (25-minute) countdown associated with that Task.
2. WHILE a Pomodoro is running, THE App SHALL update the displayed remaining time at most once per second in MM:SS format and show the name of the active Task.
3. WHILE a Pomodoro is running, THE App SHALL disable the start Pomodoro control; the control SHALL be re-enabled only when the current interval ends or is explicitly stopped.
4. WHEN the user stops a running Pomodoro before it completes, THE App SHALL halt the Timer, discard the elapsed time, and return to an idle state without recording the Pomodoro as completed.
5. WHEN a Pomodoro countdown reaches zero, THE App SHALL mark the Pomodoro as completed, add an entry to the Completed_Log containing the Task name and completion timestamp, and notify the user that the interval has ended.
6. IF the user attempts to start a Pomodoro without a Task selected, THEN THE App SHALL display an error message and SHALL NOT start the Timer.
7. WHILE the browser tab is in the background or the window is minimized, THE App SHALL continue the countdown accurately using wall-clock time rather than relying solely on interval callbacks.

---

### Requirement 3: Break Management

**User Story:** As a user, I want the app to prompt me to take breaks at the right intervals, so that I follow the Pomodoro Technique correctly.

#### Acceptance Criteria

1. WHEN a Pomodoro completes and the completed Pomodoro count within the current Cycle is fewer than 4, THE App SHALL offer a Short_Break of 5 minutes (300 seconds).
2. WHEN a Pomodoro completes and the completed Pomodoro count within the current Cycle reaches 4, THE App SHALL offer a Long_Break of 15 minutes (900 seconds).
3. WHEN a break interval is accepted by the user, THE App SHALL start a countdown for the appropriate break duration (300s for Short_Break, 900s for Long_Break) and display it as the active interval.
4. WHEN a break countdown reaches zero, THE App SHALL notify the user that the break has ended and transition to an idle state ready for the next Pomodoro.
5. IF the user declines a Short_Break or a non-final Pomodoro break, THEN THE App SHALL return to an idle state without starting a break countdown and the Cycle count SHALL remain unchanged.
6. WHEN a Long_Break countdown reaches zero, THE App SHALL reset the Cycle count to zero.
7. WHEN the user declines a Long_Break, THE App SHALL return to an idle state without starting a break countdown and SHALL reset the Cycle count to zero.

---

### Requirement 4: Completed Tasks Display

**User Story:** As a user, I want to see a log of my completed Pomodoros, so that I can review what I have accomplished during the session.

#### Acceptance Criteria

1. THE Completed_Log SHALL display each completed Pomodoro as an entry containing the Task name and the completion time formatted as HH:MM (24-hour clock).
2. THE Completed_Log SHALL display entries in reverse-chronological order, with the most recently completed Pomodoro at the top.
3. WHEN a new Pomodoro is completed, THE App SHALL update the Completed_Log within 1 second without requiring a page reload.
4. THE App SHALL display the total count of Pomodoros completed in the current Session adjacent to or within the Completed_Log section.

---

### Requirement 5: Session Storage

**User Story:** As a user, I want my tasks and session data to persist while my browser tab is open, so that I can navigate or refresh without losing my progress.

#### Acceptance Criteria

1. THE App SHALL store the Task_List, Completed_Log, and active Timer state in browser session storage.
2. WHEN the user refreshes the page, THE App SHALL restore the Task_List and Completed_Log from session storage.
3. WHEN the browser tab or window is closed, THE App SHALL clear all session data automatically (inherent browser behavior for session storage).
4. THE App SHALL NOT use cookies, localStorage, or any server-side storage for user data.
5. IF session storage is unavailable or throws an access error, THEN THE App SHALL display an error message informing the user that session persistence is not available and SHALL continue to function in-memory for the current page load.

---

### Requirement 6: Timer Accuracy and Display

**User Story:** As a user, I want the timer to display accurately and update in real time, so that I always know exactly how much time remains.

#### Acceptance Criteria

1. WHILE a Pomodoro or break is active, THE Timer SHALL update the displayed countdown every second.
2. WHILE an interval is active, THE Timer SHALL display remaining time in MM:SS format.
3. WHEN the page is reloaded during an active interval, THE App SHALL restore the Timer state from session storage and continue the countdown from the correct remaining time.
4. THE App SHALL maintain Timer accuracy such that the displayed time deviates from wall-clock elapsed time by no more than ±1 second over a full 25-minute Pomodoro interval.
