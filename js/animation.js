/* animation.js
   Responsible for rendering the visualization onto the Canvas and exposing playback controls.
   Uses the simulation object produced by simulateScheduling().
   Exposes Animator object with methods:
     init(canvasElement)
     loadSimulation(sim)
     play(), pause(), stepForward(), stepBack(), gotoStep(i), setSpeed(s)
     exportScreenshot() -> dataURL
   Also uses Animator.onStep callback to notify UI when a new step is displayed.
*/
// ---- COLOR UTILITIES FOR BEAUTIFUL GRADIENT BARS ----

// Create darker/lighter variations of a hex color
function shadeColor(hex, percent) {
  const num = parseInt(hex.replace("#", ""), 16);
  const amt = Math.round(2.55 * percent);

  const R = (num >> 16) + amt;
  const G = ((num >> 8) & 0xff) + amt;
  const B = (num & 0xff) + amt;

  return (
    "#" +
    (
      0x1000000 +
      (R < 255 ? (R < 0 ? 0 : R) : 255) * 0x10000 +
      (G < 255 ? (G < 0 ? 0 : G) : 255) * 0x100 +
      (B < 255 ? (B < 0 ? 0 : B) : 255)
    )
      .toString(16)
      .slice(1)
  );
}

// Rounded rectangle helper for smooth modern UI
function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

const Animator = (function(){
    let canvas, ctx;
    let width = 1100, height = 380;
    let sim = null;
    let currentStep = 0;
    let timerId = null;
    let playing = false;
    let speed = 1.0; // multiplier: 1 = 1 step per 500ms (configurable)
    const baseIntervalMs = 500;
  
    // layout constants (logical, scaled to canvas)
    const padding = 24;
    const cpuBox = { x: padding, y: padding, w: 220, h: 84 };
    const readyY = cpuBox.y + cpuBox.h + 24;
    const readyItem = { w: 180, h: 42, gap: 12 };
    const gantt = { x: cpuBox.x + cpuBox.w + 24, y: padding +10 , h: 120 };
  
    // color palette for processes (deterministic)
    const palette = ['#60a5fa','#7c3aed','#34d399','#f97316','#fb7185','#f59e0b','#4ade80','#60a5fa'];
  
    function init(canvasEl){
      canvas = canvasEl;
      ctx = canvas.getContext('2d');
      resize();
      window.addEventListener('resize', resize);
      // draw initial idle state
      drawIdle();
    }
  
    function resize(){
      if (!canvas) return;
      // maintain internal drawing buffer fixed, let CSS scale it
      width = canvas.clientWidth * (window.devicePixelRatio || 1);
      height = canvas.clientHeight * (window.devicePixelRatio || 1);
      canvas.width = Math.max(800, Math.floor(width));
      canvas.height = Math.max(380, Math.floor(height));
      ctx.setTransform(window.devicePixelRatio || 1,0,0,window.devicePixelRatio || 1,0,0);
      drawIdle();
    }
  
    function drawRoundedRect(x,y,w,h,r,fill=true,stroke=false,fillStyle='#ffffff'){
      ctx.beginPath();
      const rad = r || 8;
      ctx.moveTo(x+rad, y);
      ctx.arcTo(x+w, y, x+w, y+h, rad);
      ctx.arcTo(x+w, y+h, x, y+h, rad);
      ctx.arcTo(x, y+h, x, y, rad);
      ctx.arcTo(x, y, x+w, y, rad);
      ctx.closePath();
      if (fill){ ctx.fillStyle = fillStyle; ctx.fill(); }
      if (stroke){ ctx.strokeStyle = '#e6eef6'; ctx.lineWidth = 1; ctx.stroke(); }
    }
  
    function drawIdle() {

      // ✅ BEAUTIFUL GRADIENT BACKGROUND
      const bg = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      bg.addColorStop(0, "#eef6ff");
      bg.addColorStop(0.5, "#e9f2ff");
      bg.addColorStop(1, "#f7faff");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    
      // CPU box
      drawRoundedRect(cpuBox.x, cpuBox.y, cpuBox.w, cpuBox.h, 10, true, true, "#ffffff");
      ctx.fillStyle = "#0b1220";
      ctx.font = "16px Inter, sans-serif";
      ctx.fillText("CPU", cpuBox.x + 14, cpuBox.y + 28);
      ctx.font = "13px monospace";
      ctx.fillStyle = "#64748b";
      ctx.fillText("Idle", cpuBox.x + 14, cpuBox.y + 54);
    
      // Gantt chart placeholder panel
      drawRoundedRect(
        gantt.x,
        gantt.y,
        canvas.width - gantt.x - padding,
        gantt.h,
        12,
        true,
        true,
        "#ffffff"
      );
    
      ctx.fillStyle = "#475569";
      ctx.font = "13px Inter, sans-serif";
      ctx.fillText(
        "Gantt chart will appear here after running the simulation",
        gantt.x + 14,
        gantt.y + 26
      );
    }
    
    function colorForPid(pid){
      // deterministic hash to select color
      let h = 0;
      for (let i=0;i<pid.length;i++) h = (h<<5) - h + pid.charCodeAt(i);
      return palette[Math.abs(h) % palette.length];
    }
  
    /* Render a single simulation step snapshot */
  /* Render a single simulation step snapshot */
function renderStep(stepIndex){
    if (!sim || !sim.steps) return;
    // clamp
    stepIndex = Math.min(Math.max(0, stepIndex), sim.steps.length - 1);
  
    const step = sim.steps[stepIndex];
    const procs = sim.procs;
  
    // clear the canvas for this frame
    ctx.clearRect(0,0,canvas.width,canvas.height);
  
    // Header: time
    ctx.fillStyle = '#0b1220';
    ctx.font = '15px Inter, sans-serif';
    ctx.fillText(`Time: ${step.time}`, cpuBox.x, cpuBox.y - 6);
  
    // CPU box: highlight if active
    const cpuFill = (step.cpu === 'idle') ? '#f1f5f9' : colorForPid(String(step.cpu));
    drawRoundedRect(cpuBox.x, cpuBox.y, cpuBox.w, cpuBox.h, 10, true, true, cpuFill);
    ctx.fillStyle = '#061226';
    ctx.font = '14px Inter, sans-serif';
    ctx.fillText('CPU', cpuBox.x + 12, cpuBox.y + 26);
    ctx.font = '13px monospace';
    ctx.fillStyle = '#042028';
    ctx.fillText(step.cpu === 'idle' ? 'Idle' : `Running ${step.cpu}`, cpuBox.x + 12, cpuBox.y + 50);
  
    // Ready queue: show arrived but not completed (excluding currently executing pid)
    const arrived = procs.filter(p => p.arrival <= step.time && (p.completionTime === null || p.completionTime > step.time));
    const ready = arrived.filter(p => p.pid !== step.executingPid);
  
    // Draw ready items vertically (deterministic, no timeouts)
    const qx = cpuBox.x, qy = readyY;
    ctx.font = '13px monospace';
    ctx.fillStyle = '#0b1220';
    ctx.fillText('Ready Queue', qx, qy - 10);
    ready.forEach((p,i) => {
      const x = qx, y = qy + i * (readyItem.h + readyItem.gap);
      const bg = '#ffffff';
      drawRoundedRect(x, y, readyItem.w, readyItem.h, 8, true, true, bg);
      // pid badge
      ctx.fillStyle = colorForPid(p.pid);
      drawRoundedRect(x + 8, y + 8, 56, 26, 6, true, false, colorForPid(p.pid));
      ctx.fillStyle = '#fff';
      ctx.font = '13px Inter, sans-serif';
      ctx.fillText(p.pid, x + 14, y + 26);
      ctx.fillStyle = '#334155';
      ctx.font = '12px monospace';
      ctx.fillText(`burst: ${p.burst}`, x + 74, y + 20);
      ctx.fillText(`arr: ${p.arrival}`, x + 140, y + 20);
    });
  
    // Gantt Chart: show only slots up to current stepIndex so chart fills sequentially
    const total = sim.timelineLength || sim.steps.length;
    const visibleCount = Math.min(total, 420); // cap for reasonable width
    const chartX = gantt.x;
    const chartW = canvas.width - chartX - padding;
    const slotW = Math.max(3, chartW / visibleCount);
    // draw Gantt background
    drawRoundedRect(chartX, gantt.y, chartW, gantt.h, 8, true, true, '#fbfdff');
  // Add Gantt Chart Title
ctx.fillStyle = '#0b1220';
ctx.font = '16px Inter, sans-serif';
ctx.fillText('Gantt Chart', chartX + chartW / 2 - 50, gantt.y - 10);

    // decide startIndex so current step is roughly centered
    const startIndex = Math.max(0, stepIndex - Math.floor(visibleCount/2));
    for (let i = 0; i < visibleCount; i++){
      const si = startIndex + i;
      const px = chartX + i * slotW;
      // when si is beyond current stepIndex we leave it empty (unfilled)
      if (si > stepIndex || si >= sim.steps.length){
        // draw empty slot (subtle)
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(px + 1, gantt.y + 4, Math.max(1, slotW - 2), gantt.h - 8);
        continue;
      }
      const s = sim.steps[si];
      const col = (s.cpu === 'idle') ? '#e6eef6' : colorForPid(s.cpu);
      // ----- BEAUTIFUL GLOSSY GRADIENT BAR -----
const grad = ctx.createLinearGradient(px, gantt.y, px, gantt.y + gantt.h);
grad.addColorStop(0, shadeColor(col, 20));
grad.addColorStop(0.4, col);
grad.addColorStop(1, shadeColor(col, -15));

ctx.fillStyle = grad;

// Soft glow shadow
ctx.shadowColor = shadeColor(col, -40);
ctx.shadowBlur = 6;
ctx.shadowOffsetY = 2;

// Rounded bar
roundRect(ctx, px + 1, gantt.y + 4, Math.max(1, slotW - 2), gantt.h - 8, 5);
ctx.fill();

// Border
ctx.shadowBlur = 0;
ctx.strokeStyle = shadeColor(col, -25);
ctx.lineWidth = 1;
roundRect(ctx, px + 1, gantt.y + 4, Math.max(1, slotW - 2), gantt.h - 8, 5);
ctx.stroke();

// reset shadow
ctx.shadowOffsetY = 0;
ctx.shadowBlur = 0;

    }
    // Time/slot labels below the Gantt chart
ctx.fillStyle = '#334155';
ctx.font = '12px monospace';
for (let i = 0; i <= visibleCount; i += Math.ceil(visibleCount / 10)) { // 10 evenly spaced labels
  const labelTime = startIndex + i;
  const px = chartX + i * slotW;
  ctx.fillText(labelTime, px - 4, gantt.y + gantt.h + 18);
}

    // mark current step pointer (center)
    const pointerX = chartX + Math.floor(visibleCount/2) * slotW;
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(pointerX, gantt.y + gantt.h + 6, 2, 10);
  
    // Legend: show PID color mapping
    const legendX = chartX, legendY = gantt.y + gantt.h + 48;
    ctx.font = '12px Inter, sans-serif';
    ctx.fillStyle = '#334155';
    ctx.fillText('Legend:', legendX, legendY);
    let lx = legendX + 58;
    procs.forEach((p, idx) => {
      const cw = 42;
      ctx.fillStyle = colorForPid(p.pid);
      ctx.fillRect(lx, legendY - 12, cw, 10);
      ctx.fillStyle = '#0b1220';
      ctx.font = '12px monospace';
      ctx.fillText(p.pid, lx, legendY + 18);
      lx += cw + 34;
    });
  
    // ----- Execution trace: build from steps up to current stepIndex and update textarea -----
    try {
      // avoid depending on UI internals too heavily, but updating trace textarea here is acceptable
      const traceEl = document.getElementById('trace');
      if (traceEl){
        // create a compact time-ordered trace: one line per step
        const lines = sim.steps.slice(0, stepIndex + 1).map(s => `Time ${s.time}: ${s.action}`);
        traceEl.value = lines.join('\n');
        // keep the trace scrolled to bottom so latest step is visible
        traceEl.scrollTop = traceEl.scrollHeight;
      }
    } catch (ex) {
      // silent fail if UI isn't present
    }
  
    // Notify UI about step rendered
    if (typeof Animator.onStep === 'function') Animator.onStep(stepIndex, sim.timelineLength);
  }
  
    /* Playback controls */
    function loadSimulation(simulation){
      sim = simulation;
      currentStep = -1;
      stopTimer();
      playing = false;
      // precompute timeline length
      drawIdle();
      
    }
  
    function play(){
      if (!sim || !sim.steps || sim.steps.length === 0) return;
      if (playing) return;
      playing = true;
      const interval = Math.max(80, baseIntervalMs / speed);
      timerId = setInterval(()=>{
        if (currentStep < sim.steps.length - 1){
          currentStep++;
          renderStep(currentStep);
        } else {
          stopTimer();
        }
      }, interval);
    }
  
    function stopTimer(){
      playing = false;
      if (timerId) { clearInterval(timerId); timerId = null; }
    }
  
    function pause(){
      stopTimer();
    }
  
    function stepForward(){
      if (!sim || !sim.steps) return;
      if (currentStep < sim.steps.length - 1) currentStep++;
      renderStep(currentStep);
    }
  
    function stepBack() {
      if (currentStep > -1) {
          currentStep--;
  
          if (currentStep === -1) {
              drawIdle();     // ✅ Show empty gantt
              return;
          }
  
          renderStep(currentStep);
      }
  }
    
  
    function gotoStep(i){
      if (!sim || !sim.steps) return;
      currentStep = Math.min(Math.max(0, i), sim.steps.length - 1);
      renderStep(currentStep);
    }
  
    function setSpeed(s){
      speed = Number(s) || 1;
      if (playing){ pause(); play(); }
    }
  
    function exportScreenshot(){
      // return data URL for download
      return canvas.toDataURL('image/png');
    }
  
    return {
      init, loadSimulation, play, pause, stepForward, stepBack, gotoStep, setSpeed, exportScreenshot,
      onStep: null
    };
  })();
  