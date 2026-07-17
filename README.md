# Kiro Pomodoro Timer Exploration

This repository is created for exploring and evaluating **kiro**, an autonomous AI software engineering agent. 

The goal of this project is to test kiro's capabilities in designing, planning, implementing, and validating a complete web application from a simple user prompt.

## Demo Video

Watch the demo of the application and the kiro execution in action:
[![Kiro Pomodoro Timer Demo](https://img.shields.io/badge/YouTube-Demo%20Video-red?style=for-the-badge&logo=youtube)](https://youtu.be/ICWmRwgycGM)

Alternatively, you can visit the link directly: [https://youtu.be/ICWmRwgycGM](https://youtu.be/ICWmRwgycGM)

## How kiro was used

To build this Pomodoro Timer, Kiro was given a single-line prompt:

> "I want to build a simple pomodoro timer. It should have functionality to add a task, start timer for the task, name the task, and show previous tasks. Use session storage, we don't need DB. We also don't need user account functionality."

From this initial input, Kiro autonomously initialized the project and generated all the requirements, specifications, and task lists needed to build the application. Once the specifications were locked in, Kiro was authorized to execute all tasks fully autonomously. It implemented the state management, local storage utilities, core ticker logic, UI rendering, and test suites completely from scratch. No manual code changes or corrections were made at any point in the development lifecycle. The entire workspace—from the initial index file to unit and integration tests—was structured and written by Kiro, showcasing its capability to transition from a brief requirement to a fully functional application.

## Features Built by Kiro

- **Task Management**: Add new tasks with unique names.
- **Timer Engine**: Pomodoro timer with start, pause, and automatic transitions.
- **Session Persistence**: Session storage mechanism to keep track of tasks and session logs without needing a heavy database.
- **Modern UI**: Clean user interface for managing timers and tasks.
- **Test Suite**: Automated tests verifying core application states and UI flow correctness.
