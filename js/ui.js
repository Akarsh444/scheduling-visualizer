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
  // ===== Replace the old Animator.onStep block with this block =====
Animator.onStep = (stepIndex, total) => {
  DOM.timelineRange.max = Math.max(0, total - 1);
  DOM.timelineRange.value = stepIndex;
  DOM.timelineLabel.textContent = `Step ${stepIndex} / ${Math.max(0, total - 1)}`;

  const step = currentSimulation?.steps?.[stepIndex];
  if (!step || !currentSimulation) return;

  // --- Live time and CPU state ---
  DOM.curTime.textContent = step.time;
  DOM.cpuState.textContent = step.cpu === "idle" ? "Idle" : step.cpu;

  // --- Completed count (processes with completionTime <= current time) ---
  const procs = currentSimulation.procs || [];
  const completed = procs.filter(p => p.completionTime !== null && p.completionTime <= step.time);
  const completedCount = completed.length;
  DOM.completedCount.textContent = completedCount;

  // --- Efficiency (CPU busy ratio up to current time) ---
  // Count busy steps up to current frame (cpu !== 'idle')
  const executedSteps = (currentSimulation.steps || []).slice(0, stepIndex + 1).filter(s => s.cpu && s.cpu !== "idle").length;
  const elapsed = Math.max(1, step.time + 1); // avoid divide-by-zero
  let efficiency = executedSteps / elapsed;
  if (!isFinite(efficiency) || efficiency < 0) efficiency = 0;
  if (efficiency > 1) efficiency = 1; // clamp
  // Update or create efficiency element
  let effEl = document.getElementById("efficiency");
  if (!effEl) {
    const effRow = document.createElement("div");
    effRow.className = "stat-row";
    effRow.innerHTML = `<span>Efficiency</span><strong id="efficiency">-</strong>`;
    // append right after avgTurnaround row (DOM.avgTurnaround's parent)
    const statsBlock = DOM.avgTurnaround?.parentElement;
    if (statsBlock) statsBlock.appendChild(effRow);
    effEl = document.getElementById("efficiency");
  }
  effEl.textContent = (efficiency * 100).toFixed(1) + "%";

  // --- Avg Waiting & Avg Turnaround for completed processes (live) ---
  if (completedCount > 0) {
    // compute waiting & turnaround per completed proc
    const avgWaiting = completed.reduce((s, p) => {
      const turnaround = (p.completionTime - p.arrival);
      const waiting = turnaround - p.burst;
      return s + waiting;
    }, 0) / completedCount;
    const avgTurnaround = completed.reduce((s, p) => s + (p.completionTime - p.arrival), 0) / completedCount;
    DOM.avgWaiting.textContent = avgWaiting.toFixed(2);
    DOM.avgTurnaround.textContent = avgTurnaround.toFixed(2);
  } else {
    DOM.avgWaiting.textContent = "-";
    DOM.avgTurnaround.textContent = "-";
  }

  // --- Update per-process stats table live ---
  updateProcessStatsTable(stepIndex);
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
    DOM.trace.value = '';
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
    updateProcessStatsTable(0);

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
  // ===== Add this helper function somewhere after renderLegend / renderProcessList =====
  function updateProcessStatsTable(currentStepIndex) {
    if (!currentSimulation || !currentSimulation.procs) return;
    const outerContainer = document.getElementById('procStatsWrapper');
    if (!outerContainer) return;
  
    const steps = currentSimulation.steps || [];
    const step = steps[currentStepIndex] || { time: 0 };
    const procs = currentSimulation.procs;
  
    // executed counts per PID up to current step (for % done / remaining)
    const executedCountByPid = {};
    steps.slice(0, currentStepIndex + 1).forEach(s => {
      const pid = s.executingPid || s.cpu;
      if (pid && pid !== 'idle')
        executedCountByPid[pid] = (executedCountByPid[pid] || 0) + 1;
    });
  
    const headers = [
      'PID',
      'Arrival',
      'Burst',
      'Start',
      'Completed',
      'Remaining',
      'Waiting',
      'Turnaround',
      'Response',
      'Status',
      '% Done'
    ];
  
    // ✅ accumulators for averages
    let totalWait = 0, totalTurn = 0, totalResp = 0, totalComp = 0, count = 0, compCount = 0;


  
    let html = `<div style="font-weight:600;margin-bottom:6px;font-size:14px;">Process Stats (live)</div>`;
    html += `<div style="overflow-x:auto;"><table style="width:100%;min-width:740px;border-collapse:collapse;font-size:13px;"><thead><tr>`;
    headers.forEach(h => html += `<th style="text-align:left;padding:6px 8px;border-bottom:1px solid rgba(12,18,30,0.08);white-space:nowrap;">${h}</th>`);
    html += `</tr></thead><tbody>`;
  
    procs.forEach(p => {
      const pid = p.pid;
      const arrival = Number(p.arrival);
      const burst = Number(p.burst);
      const start = (Array.isArray(p.startTimes) && p.startTimes.length > 0) ? p.startTimes[0] : null;
      const completedTime = p.completionTime ?? null;
  
      const execSoFar = executedCountByPid[pid] || 0;
      const remaining = Math.max(0, burst - execSoFar);
  
      const liveTurn = (completedTime != null && completedTime <= step.time)
        ? (completedTime - arrival)
        : Math.max(0, step.time - arrival + 1);
      const liveWait = Math.max(0, liveTurn - execSoFar);
  
      const response = (start != null && start >= 0) ? (start - arrival) : '-';
  
      let status = 'Not arrived';
      if (completedTime != null && (completedTime <= step.time || currentStepIndex === steps.length - 1)) {
        status = 'Completed';
      } else if (arrival <= step.time) {
        const cur = steps[currentStepIndex]?.executingPid || steps[currentStepIndex]?.cpu;
        status = (cur === pid) ? 'Running' : (execSoFar > 0 ? 'Waiting' : 'Ready');
      }
  
      const pct = Math.min(100, (execSoFar / Math.max(1, burst)) * 100);
  
      if (arrival <= step.time) {
        totalWait += liveWait;
        totalTurn += liveTurn;
      
        if (response !== '-') {
          totalResp += response;
        }
      
        // Count arrived processes correctly for wait/turnaround averages
        count++;
      
        // Count only COMPLETED processes for completion average
        if (completedTime != null && (completedTime <= step.time || currentStepIndex === steps.length - 1))
          {
          totalComp += completedTime;
          compCount++;
        }
      }
      
  
      html += `<tr>
        <td style="padding:6px 8px;border-bottom:1px dashed rgba(12,18,30,0.05)">${pid}</td>
        <td style="padding:6px 8px;">${arrival}</td>
        <td style="padding:6px 8px;">${burst}</td>
        <td style="padding:6px 8px;">${start ?? '-'}</td>
        <td style="padding:6px 8px;">${(completedTime != null && (completedTime <= step.time || currentStepIndex === steps.length - 1)) ? completedTime : '-'}</td>
        <td style="padding:6px 8px;">${remaining}</td>
        <td style="padding:6px 8px;">${liveWait.toFixed(2)}</td>
        <td style="padding:6px 8px;">${(completedTime != null && completedTime <= step.time) ? (completedTime - arrival).toFixed(2) : liveTurn.toFixed(2)}</td>
        <td style="padding:6px 8px;">${response}</td>
        <td style="padding:6px 8px;">${status}</td>
        <td style="padding:6px 8px;">${pct.toFixed(0)}%</td>
      </tr>`;
    });
  
    html += `</tbody></table></div>`;
  
    // ✅ Average stats summary (Completion → Waiting → Turnaround → Response)
    if (count > 0) {
      const avgWait = totalWait / count;
      const avgTurn = totalTurn / count;
      const avgResp = totalResp / count;
      const avgComp = compCount > 0 ? (totalComp / compCount) : 0;
    
      html += `
        <div style="margin-top:10px;padding:10px 14px;background:linear-gradient(90deg,#f8fafc,#eef5ff);border-radius:8px;
                    font-size:13px;display:flex;gap:24px;justify-content:flex-start;">
          <div><strong>Avg Completion:</strong> ${avgComp.toFixed(2)}</div>
          <div><strong>Avg Waiting:</strong> ${avgWait.toFixed(2)}</div>
          <div><strong>Avg Turnaround:</strong> ${avgTurn.toFixed(2)}</div>
          <div><strong>Avg Response:</strong> ${avgResp.toFixed(2)}</div>
        </div>
      `;
    }
    

  
    outerContainer.innerHTML = html;
  }
  
  
  
  // create or find container element for process stats table


  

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
  