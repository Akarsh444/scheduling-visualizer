/* ui.js
   Connects DOM elements with simulation & animator.
   - Handles process list management
   - Wires buttons and sliders
   - Updates statistics and trace area
   - Prepares payload for simulateScheduling()
*/

/* Dom references */
const DOM = {
    algo: document.getElementById('algo'),
    quantumContainer: document.getElementById('quantumContainer'),
    quantum: document.getElementById('quantum'),
    pid: document.getElementById('pid'),
    arrival: document.getElementById('arrival'),
    burst: document.getElementById('burst'),
    priority: document.getElementById('priority'),
    addProcessBtn: document.getElementById('addProcessBtn'),
    clearBtn: document.getElementById('clearBtn'),
    processList: document.getElementById('processList'),
    playBtn: document.getElementById('playBtn'),
    pauseBtn: document.getElementById('pauseBtn'),
    stepBackBtn: document.getElementById('stepBackBtn'),
    stepFwdBtn: document.getElementById('stepFwdBtn'),
    speed: document.getElementById('speed'),
    exportScreenshot: document.getElementById('exportScreenshot'),
    exportTrace: document.getElementById('exportTrace'),
    animCanvas: document.getElementById('animCanvas'),
    curTime: document.getElementById('curTime'),
    cpuState: document.getElementById('cpuState'),
    completedCount: document.getElementById('completedCount'),
    avgWaiting: document.getElementById('avgWaiting'),
    avgTurnaround: document.getElementById('avgTurnaround'),
    trace: document.getElementById('trace'),
    timelineRange: document.getElementById('timelineRange'),
    timelineLabel: document.getElementById('timelineLabel'),
    legendItems: document.getElementById('legendItems')
  };
  
  /* Local model: processes array */
  let processes = [];
  
  /* Current simulation object (returned by simulateScheduling) */
  let currentSimulation = null;
  
  /* Initialize Animator (canvas) */
  Animator.init(DOM.animCanvas);
  
  /* Animator callback to update UI on each step */
  Animator.onStep = (stepIndex, total) => {
    DOM.timelineRange.max = Math.max(0, total - 1);
    DOM.timelineRange.value = stepIndex;
    DOM.timelineLabel.textContent = `Step ${stepIndex} / ${Math.max(0, total - 1)}`;
    const step = currentSimulation?.steps?.[stepIndex];
    if (step){
      DOM.curTime.textContent = step.time;
      DOM.cpuState.textContent = step.cpu === 'idle' ? 'Idle' : step.cpu;
    }
  };
  
  /* Helper: render process list in the left panel */
  function renderProcessList(){
    DOM.processList.innerHTML = '';
    processes.forEach((p, idx) => {
      const div = document.createElement('div');
      div.className = 'process-item';
      div.innerHTML = `
        <div>
          <div class="pid">${p.pid}</div>
          <small>arr:${p.arrival} • burst:${p.burst} • pr:${p.priority}</small>
        </div>
        <div>
          <button class="btn ghost edit" data-idx="${idx}">Edit</button>
          <button class="btn ghost del" data-idx="${idx}">Delete</button>
        </div>
      `;
      DOM.processList.appendChild(div);
    });
  
    // wire delete and edit buttons
    DOM.processList.querySelectorAll('.del').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const idx = Number(e.currentTarget.dataset.idx);
        processes.splice(idx, 1);
        renderProcessList();
        generateAndLoad();
      });
    });
    DOM.processList.querySelectorAll('.edit').forEach(btn=>{
      btn.addEventListener('click', (e) => {
        const idx = Number(e.currentTarget.dataset.idx);
        const p = processes[idx];
        DOM.pid.value = p.pid;
        DOM.arrival.value = p.arrival;
        DOM.burst.value = p.burst;
        DOM.priority.value = p.priority;
        processes.splice(idx, 1);
        renderProcessList();
        generateAndLoad();
      });
    });
  }
  
  /* Add process from inputs */
  DOM.addProcessBtn.addEventListener('click', () => {
    const pid = DOM.pid.value.trim() || `P${processes.length + 1}`;
    const arrival = Number(DOM.arrival.value || 0);
    const burst = Number(DOM.burst.value || 1);
    const priority = Number(DOM.priority.value || 0);
    processes.push({ pid, arrival, burst, priority });
    DOM.pid.value = ''; DOM.arrival.value = ''; DOM.burst.value = ''; DOM.priority.value = '';
    renderProcessList();
    generateAndLoad();
  });
  
  /* Clear all processes */
  DOM.clearBtn.addEventListener('click', () => {
    processes = [];
    renderProcessList();
    generateAndLoad();
  });
  
  /* Show quantum when RR selected */
  DOM.algo.addEventListener('change', () => {
    if (DOM.algo.value === 'rr') DOM.quantumContainer.classList.remove('hidden');
    else DOM.quantumContainer.classList.add('hidden');
    generateAndLoad();
  });
  DOM.quantum.addEventListener('input', generateAndLoad);
  
  /* Playback controls wiring */
  DOM.playBtn.addEventListener('click', () => Animator.play());
  DOM.pauseBtn.addEventListener('click', () => Animator.pause());
  DOM.stepFwdBtn.addEventListener('click', () => Animator.stepForward());
  DOM.stepBackBtn.addEventListener('click', () => Animator.stepBack());
  DOM.speed.addEventListener('input', () => Animator.setSpeed(Number(DOM.speed.value) || 1));
  DOM.timelineRange.addEventListener('input', (e) => Animator.gotoStep(Number(e.target.value)));
  
  /* Exports */
  DOM.exportScreenshot.addEventListener('click', () => {
    const dataUrl = Animator.exportScreenshot();
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'cpu_scheduling_snapshot.png';
    a.click();
  });
  
  DOM.exportTrace.addEventListener('click', () => {
    if (!currentSimulation) return;
    const blob = new Blob([currentSimulation.trace], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'execution_trace.txt';
    a.click();
    URL.revokeObjectURL(url);
  });
  
  /* Generate simulation from current inputs and load into Animator */
  function generateAndLoad(){
    const cfg = {
      algorithm: DOM.algo.value,
      quantum: DOM.quantum.value,
      processes: processes.map(p => ({ pid: p.pid, arrival: p.arrival, burst: p.burst, priority: p.priority }))
    };
    // run simulation
    try {
      currentSimulation = simulateScheduling(cfg);
    } catch (err){
      console.error('Simulation error', err);
      alert('Error while running simulation. Check console for details.');
      return;
    }
  
    // populate UI (stats, trace, timeline limits, legend)
    DOM.trace.value = currentSimulation.trace || '';
    DOM.completedCount.textContent = currentSimulation.totals.completedCount || 0;
    DOM.avgWaiting.textContent = currentSimulation.totals.avgWaiting.toFixed(2);
    DOM.avgTurnaround.textContent = currentSimulation.totals.avgTurnaround.toFixed(2);
    DOM.timelineRange.max = Math.max(0, currentSimulation.timelineLength - 1);
    DOM.timelineRange.value = 0;
    DOM.timelineLabel.textContent = `Step 0 / ${Math.max(0, currentSimulation.timelineLength - 1)}`;
  
    // legend
    renderLegend(currentSimulation.procs);
  
    // load into animator
    Animator.loadSimulation(currentSimulation);
  }
  
  /* Legend rendering */
  function renderLegend(procs){
    DOM.legendItems.innerHTML = '';
    if (!procs) return;
    procs.forEach(p => {
      const div = document.createElement('div');
      div.className = 'legend-item';
      const box = document.createElement('div');
      box.className = 'legend-box';
      box.style.background = (function(){ // colorForPid logic duplication (small)
        let h = 0; for (let i=0;i<p.pid.length;i++) h = (h<<5) - h + p.pid.charCodeAt(i);
        const palette = ['#60a5fa','#7c3aed','#34d399','#f97316','#fb7185','#f59e0b','#4ade80','#60a5fa'];
        return palette[Math.abs(h) % palette.length];
      })();
      const label = document.createElement('div');
      label.textContent = `${p.pid} — burst:${p.burst} arr:${p.arrival}`;
      div.appendChild(box);
      div.appendChild(label);
      DOM.legendItems.appendChild(div);
    });
  }
  
  /* Initialize with default processes (useful for demo) */
  (function initDefaults(){
    processes = [
      { pid: 'P1', arrival: 0, burst: 5, priority: 2 },
      { pid: 'P2', arrival: 2, burst: 3, priority: 1 },
      { pid: 'P3', arrival: 4, burst: 2, priority: 3 }
    ];
    renderProcessList();
    generateAndLoad();
  })();
  