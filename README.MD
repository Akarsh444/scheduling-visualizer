# CPU Scheduling Visualizer

Interactive, standalone client‑side web application that animates classic CPU scheduling algorithms for learning, demos, and grading.

## Feature Overview
- Algorithms: FCFS, SJF (non‑preemptive), Round Robin (preemptive), Priority (non‑preemptive)
- Process management: add/edit with `PID`, `Arrival`, `Burst`, `Priority`
- Playback controls: Play, Pause, Step forward/back, timeline seek, speed slider
- Visualization: canvas Gantt view, CPU state, ready queue, and legend
- Live metrics: current time, CPU state, completed count, average waiting, average turnaround
- Exports: screenshot (PNG) and execution trace (TXT)

## Project Structure
Cpu-scheduler-visualizer/
├── index.html
├── css/style.css
├── js/algorithm.js
├── js/animation.js
├── js/ui.js
├── js/main.js
├── README.MD
└── guide.md


## How to run locally
1. Place the project folder on your machine.
2. Open `index.html` in a modern browser (Chrome, Edge, Firefox, Safari).
   - No server required.
   - If using strict file policy, open via a simple static server (e.g., `npx serve`).

## Notes for Graders
- Algorithm logic is isolated from animation and UI modules for clarity.
- The simulation produces a stepwise timeline used for frame‑by‑frame playback.
- Inline comments in JS files explain core decisions and edge cases.

## License
MIT. Use for academic projects.
