# CPU Scheduling Visualizer — One-Page Execution Guide

## Setup Instructions
1. Copy the entire project folder to your local machine.
2. Open `index.html` in a modern browser (Chrome 95+, Edge 95+, Firefox 94+, Safari 15+).
3. The app runs fully client-side — no installation or server required.

## User Interface Guide
- **Algorithm**: Select FCFS, SJF, Round Robin, or Priority from the dropdown.
- **Time Quantum**: Visible only when Round Robin is selected. Set integer >= 1.
- **Add Process**:
  - `PID`: Identifier (e.g., P1). If left blank, defaults to Pn.
  - `Arrival`: Non-negative integer.
  - `Burst`: Positive integer (CPU burst length).
  - `Priority`: Integer (lower value means higher scheduling priority).
  - Click **Add Process** to add to the list. Use **Clear All** to remove all.
- **Playback Controls**:
  - Play ▶ to start animation.
  - Pause ⏸ to stop.
  - Step buttons to go forward/backward by one simulation step.
  - Speed slider to control playback speed.
  - Timeline slider to jump to any step instantly.
- **Export**:
  - **Export Screenshot** downloads the current canvas view (PNG).
  - **Download Trace** downloads the textual execution trace of start/completion events.

## Animation Features & Color Coding
- **CPU Box**: Shows whether CPU is Idle or running a particular process (colored).
- **Ready Queue**: Lists processes that have arrived and are waiting.
- **Gantt Chart (compact)**: Bottom area shows executed time slots; each PID uses a consistent color.
- **Legend**: Maps PID to color and basic stats.

## Real-time Statistics
- **Current Time**: Simulation clock for the displayed step.
- **CPU State**: Idle or Running `PID`.
- **Completed**: Count of finished processes.
- **Avg Waiting / Avg Turnaround**: Calculated after simulation run.

## Browser Requirements & Compatibility
- Minimum desktop versions: Chrome 95+, Edge 95+, Firefox 94+, Safari 15+
- Works fully offline (client-side). No extensions or special permissions needed.
- Best experienced on desktop/laptop screens; mobile is not optimized.
- If your environment blocks local file access, serve via a simple static server (e.g., `npx serve`).

## Notes & Tips
- For best readability, keep number of processes moderate (4–8) and bursts reasonable.
- The simulator is deterministic and suitable for step-by-step grading.
- The exported trace is plain text with timestamped start/completion entries.
