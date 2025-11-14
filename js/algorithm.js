/* algorithms.js
   CPU Scheduling algorithms module.
   Exports a single function simulateScheduling(config) which returns:
   {
     steps: [ { time, cpu, executingPid, action, snapshotProcesses } ],
     trace: string, // human-readable trace log
     procs: [process objects with completion/turnaround/waiting],
     totals: { avgWaiting, avgTurnaround, completedCount },
     timelineLength: number
   }
*/

/* Utility: deep clone simple object using JSON (sufficient for our data) */
function clone(obj){ return JSON.parse(JSON.stringify(obj)); }

/* Process normalization helper
   Input: array of {pid, arrival, burst, priority}
   Output: augmented objects used by algorithms
*/
function normalizeProcesses(procArray){
  return procArray.map(p => ({
    pid: String(p.pid),
    arrival: Number(p.arrival),
    burst: Number(p.burst),
    remaining: Number(p.burst),
    priority: Number(p.priority ?? 0),
    completionTime: null,
    startTimes: [],
    waiting: 0,
    turnaround: 0
  }));
}

/* FCFS: First Come First Serve (non-preemptive)
   Produces per-time-unit steps (one step per time unit executed).
*/
function simulateFCFS(processes){
  const procs = normalizeProcesses(processes).sort((a,b)=>a.arrival - b.arrival || a.pid.localeCompare(b.pid));
  let t = 0;
  const steps = [];
  const trace = [];

  for (const p of procs){
    // If CPU is idle until this process arrives, record idle steps
    if (t < p.arrival){
      for (let idleT = t; idleT < p.arrival; idleT++){
        steps.push({time: idleT, cpu: 'idle', action: 'idle', executingPid: null, processes: clone(procs)});
      }
      t = p.arrival;
    }

    p.startTimes.push(t);
    trace.push(`Time ${t}: ${p.pid} started (burst ${p.burst})`);
    // simulate the burst per time unit
    for (let i = 0; i < p.burst; i++){
      steps.push({time: t + i, cpu: p.pid, action: `executing ${p.pid}`, executingPid: p.pid, processes: clone(procs)});
    }
    t += p.burst;
    p.completionTime = t;
    trace.push(`Time ${t}: ${p.pid} completed`);
  }

  return {steps, trace: trace.join('\n'), procs};
}

/* SJF: Shortest Job First (non-preemptive)
   At each decision point, pick the ready (arrived) process with smallest burst.
*/
function simulateSJF(processes){
  const procs = normalizeProcesses(processes);
  let time = 0;
  const steps = [];
  const trace = [];
  const completedSet = new Set();

  while (completedSet.size < procs.length){
    // collect ready processes
    const ready = procs.filter(p => p.arrival <= time && p.completionTime === null);
    if (ready.length === 0){
      steps.push({time, cpu:'idle', action:'idle', executingPid:null, processes: clone(procs)});
      time++;
      continue;
    }
    // pick shortest burst; tie-breaker by arrival then pid
    ready.sort((a,b) => a.burst - b.burst || a.arrival - b.arrival || a.pid.localeCompare(b.pid));
    const cur = ready[0];
    cur.startTimes.push(time);
    trace.push(`Time ${time}: ${cur.pid} started (burst ${cur.burst})`);
    for (let i=0;i<cur.burst;i++){
      steps.push({time: time+i, cpu: cur.pid, action:`executing ${cur.pid}`, executingPid: cur.pid, processes: clone(procs)});
    }
    time += cur.burst;
    cur.completionTime = time;
    completedSet.add(cur.pid);
    trace.push(`Time ${time}: ${cur.pid} completed`);
  }
  return {steps, trace: trace.join('\n'), procs};
}

/* Round Robin: preemptive with time quantum
   We simulate using a queue; steps are recorded per time unit.
*/
function simulateRR(processes, quantum=3){
  const procs = normalizeProcesses(processes).sort((a,b)=>a.arrival - b.arrival || a.pid.localeCompare(b.pid));
  let t = 0;
  const steps = [];
  const trace = [];
  const queue = [];
  let idx = 0; // index for arrivals

  // push arrivals at time 0
  while (idx < procs.length && procs[idx].arrival <= t){ queue.push(procs[idx]); idx++; }
  // if nothing at t=0, we still handle idle
  if (queue.length === 0 && idx < procs.length){
    // idle until first arrival
    for (let idleT = t; idleT < procs[idx].arrival; idleT++){
      steps.push({time: idleT, cpu:'idle', action:'idle', executingPid:null, processes: clone(procs)});
    }
    t = procs[idx].arrival;
    while (idx < procs.length && procs[idx].arrival <= t){ queue.push(procs[idx]); idx++; }
  }

  while (queue.length > 0){
    const cur = queue.shift();
    if (cur.startTimes.length === 0) cur.startTimes.push(t);
    const run = Math.min(quantum, cur.remaining);

    trace.push(`Time ${t}: ${cur.pid} running (for ${run})`);
    // execute per unit for animation clarity
    for (let i=0;i<run;i++){
      steps.push({time: t+i, cpu: cur.pid, action:`executing ${cur.pid}`, executingPid: cur.pid, processes: clone(procs)});
    }
    t += run;
    cur.remaining -= run;

    // enqueue newly arrived processes that arrived during this time slice
    while (idx < procs.length && procs[idx].arrival <= t){
      queue.push(procs[idx]);
      idx++;
    }

    if (cur.remaining > 0){
      queue.push(cur); // requeue
    } else {
      cur.completionTime = t;
      trace.push(`Time ${t}: ${cur.pid} completed`);
    }

    // if queue becomes empty but there are still future processes, move time forward and add next arrival
    if (queue.length === 0 && idx < procs.length){
      if (t < procs[idx].arrival){
        for (let idleT = t; idleT < procs[idx].arrival; idleT++){
          steps.push({time: idleT, cpu:'idle', action:'idle', executingPid:null, processes: clone(procs)});
        }
        t = procs[idx].arrival;
      }
      while (idx < procs.length && procs[idx].arrival <= t){
        queue.push(procs[idx]);
        idx++;
      }
    }
  }

  return {steps, trace: trace.join('\n'), procs};
}

/* Priority Scheduling (non-preemptive)
   Lower numeric priority => higher priority.
*/
/* Priority Scheduling (non-preemptive)
   Higher numeric priority => executed first.
*/
/* Priority Scheduling (non-preemptive)
   Lower numeric priority => executed first.
*/
function simulatePriority(processes) {
  const procs = normalizeProcesses(processes);
  let time = 0;
  const steps = [];
  const trace = [];
  const completedSet = new Set();

  while (completedSet.size < procs.length) {
    // find all arrived and incomplete processes
    const ready = procs.filter(p => p.arrival <= time && p.completionTime === null);

    if (ready.length === 0) {
      // CPU idle step
      steps.push({
        time,
        cpu: 'idle',
        action: 'idle',
        executingPid: null,
        processes: clone(procs)
      });
      time++;
      continue;
    }

    // 🔽 sort by lower priority number first, then arrival, then PID
    ready.sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      if (a.arrival !== b.arrival) return a.arrival - b.arrival;
      return a.pid.localeCompare(b.pid);
    });

    const cur = ready[0];
    cur.startTimes.push(time);
    trace.push(`Time ${time}: ${cur.pid} started (priority ${cur.priority})`);

    // run process fully (non-preemptive)
    for (let i = 0; i < cur.burst; i++) {
      steps.push({
        time: time + i,
        cpu: cur.pid,
        action: `executing ${cur.pid}`,
        executingPid: cur.pid,
        processes: clone(procs)
      });
    }

    time += cur.burst;
    cur.completionTime = time;
    completedSet.add(cur.pid);
    trace.push(`Time ${time}: ${cur.pid} completed`);
  }

  return { steps, trace: trace.join('\n'), procs };
}


/* Top-level simulator wrapper
   config = { algorithm: 'fcfs'|'sjf'|'rr'|'priority', processes: [...], quantum: number }
*/
function simulateScheduling(config){
  const algorithm = config.algorithm || 'fcfs';
  const processes = config.processes || [];
  const quantum = Number(config.quantum) || 3;

  let result;
  if (algorithm === 'fcfs') result = simulateFCFS(processes);
  else if (algorithm === 'sjf') result = simulateSJF(processes);
  else if (algorithm === 'rr') result = simulateRR(processes, quantum);
  else if (algorithm === 'priority') result = simulatePriority(processes);
  else result = simulateFCFS(processes);

  // compute per-process waiting and turnaround times
  const procs = result.procs;
  let totalWaiting = 0, totalTurnaround = 0;
  for (const p of procs){
    p.turnaround = p.completionTime - p.arrival;
    p.waiting = p.turnaround - p.burst;
    totalWaiting += p.waiting;
    totalTurnaround += p.turnaround;
  }
  const avgWaiting = procs.length ? (totalWaiting / procs.length) : 0;
  const avgTurnaround = procs.length ? (totalTurnaround / procs.length) : 0;

  return {
    steps: result.steps,
    trace: result.trace,
    procs,
    totals: {
      avgWaiting,
      avgTurnaround,
      completedCount: procs.filter(p => p.completionTime !== null).length
    },
    timelineLength: result.steps.length
  };
}
