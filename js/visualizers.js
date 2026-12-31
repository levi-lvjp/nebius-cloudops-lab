/* =========================================================
   3B1B INTERACTIVE VISUALIZERS & SIMULATORS REGISTRY
   ========================================================= */
window.VIZ_REGISTRY = {};
let _vizAnimId = null;

window.stopVizAnim = function() {
  if (_vizAnimId) {
    cancelAnimationFrame(_vizAnimId);
    _vizAnimId = null;
  }
};

function vizSetupCanvas(id, height = 340) {
  const canvas = document.getElementById(id);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = 880;
  canvas.style.aspectRatio = `${w} / ${height}`;
  canvas.width = w * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  return { canvas, ctx, w, h: height };
}

function vizGrid(ctx, w, h) {
  ctx.strokeStyle = "rgba(88, 196, 221, 0.055)";
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  for (let y = 0; y < h; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
}

function vizRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* 1. CPU vs GPU */
window.VIZ_REGISTRY.cpu_gpu = function(mount) {
  mount.innerHTML = `
    <div class="canvas-card">
      <div class="canvas-toolbar">
        <div class="control-group">
          <button class="ctrl-btn primary" id="vRunRace">▶ 執行矩陣運算比賽</button>
          <button class="ctrl-btn" id="vResetRace">重置</button>
        </div>
        <div class="slider-wrap">
          <span>矩陣任務量:</span>
          <input type="range" id="vOpsSlider" min="32" max="192" step="32" value="128" />
          <span class="mono-badge" id="vOpsVal">128 ops</span>
        </div>
      </div>
      <canvas class="viz" id="cvCpuGpu"></canvas>
      <div class="canvas-caption">
        <span id="vRaceStatus">點擊「執行矩陣運算比賽」，觀察 CPU 串行排隊與 GPU 平行波浪的物理差異。</span>
        <span class="mono-badge" id="vRaceRatio">待啟動</span>
      </div>
    </div>`;
  const { ctx, w, h } = vizSetupCanvas("cvCpuGpu", 340);
  let totalOps = 128, running = false, cpuDone = 0, gpuDone = 0, cpuTime = 0, gpuTime = 0, tick = 0;
  const reset = () => { running = false; cpuDone = gpuDone = cpuTime = gpuTime = tick = 0; document.getElementById("vRaceRatio").textContent = "待啟動"; };
  document.getElementById("vOpsSlider").oninput = e => { totalOps = +e.target.value; document.getElementById("vOpsVal").textContent = `${totalOps} ops`; reset(); };
  document.getElementById("vRunRace").onclick = () => { reset(); running = true; document.getElementById("vRaceStatus").textContent = "運行中：左側 CPU 排隊阻塞，右側 GPU 整排平行吞吐。"; };
  document.getElementById("vResetRace").onclick = reset;
  (function frame() {
    ctx.clearRect(0, 0, w, h); vizGrid(ctx, w, h); tick++;
    if (running) {
      if (cpuDone < totalOps) { cpuTime++; if (tick % 4 === 0) cpuDone = Math.min(totalOps, cpuDone + 4); }
      if (gpuDone < totalOps) { gpuTime++; if (tick % 10 === 0) gpuDone = Math.min(totalOps, gpuDone + 32); }
      if (cpuDone >= totalOps && gpuDone >= totalOps) {
        running = false;
        const sp = (cpuTime / Math.max(1, gpuTime)).toFixed(1);
        document.getElementById("vRaceStatus").textContent = `完成！GPU 靠平行度以 ${sp}x 速度完勝矩陣運算。`;
        document.getElementById("vRaceRatio").textContent = `GPU ${sp}x`;
      }
    }
    const mid = w / 2;
    ctx.strokeStyle = "rgba(148,179,214,0.18)"; ctx.beginPath(); ctx.moveTo(mid, 22); ctx.lineTo(mid, h - 22); ctx.stroke();
    ctx.fillStyle = "#f0c05a"; ctx.font = "600 14px sans-serif"; ctx.fillText("CPU (4 高頻核心 · 串行)", 28, 34);
    ctx.fillStyle = "#93a4bd"; ctx.font = "12px Consolas, monospace"; ctx.fillText(`Done: ${cpuDone} / ${totalOps}`, 28, 54);
    for (let i = 0; i < 4; i++) {
      const cx = 28 + (i % 2) * 86, cy = 74 + Math.floor(i / 2) * 54;
      const busy = running && cpuDone < totalOps;
      ctx.fillStyle = busy ? "rgba(240,192,90,0.28)" : "rgba(240,192,90,0.08)";
      ctx.strokeStyle = busy ? "#f0c05a" : "rgba(240,192,90,0.4)";
      vizRoundRect(ctx, cx, cy, 72, 42, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#f0c05a"; ctx.fillText(`Core ${i+1}`, cx + 14, cy + 25);
    }
    const cols = 16;
    for (let i = 0; i < totalOps; i++) {
      const gy = 198 + Math.floor(i / cols) * 13; if (gy > h - 16) break;
      ctx.fillStyle = i < cpuDone ? "#f0c05a" : "rgba(255,255,255,0.08)";
      ctx.fillRect(28 + (i % cols) * 13, gy, 10, 10);
    }
    const rx = mid + 28;
    ctx.fillStyle = "#58c4dd"; ctx.font = "600 14px sans-serif"; ctx.fillText("GPU (數千平行核心 · 波浪推進)", rx, 34);
    ctx.fillStyle = "#93a4bd"; ctx.font = "12px Consolas, monospace"; ctx.fillText(`Done: ${gpuDone} / ${totalOps}`, rx, 54);
    for (let i = 0; i < 32; i++) {
      const gx = rx + (i % 8) * 24, gy = 72 + Math.floor(i / 8) * 24;
      const busy = running && gpuDone < totalOps;
      ctx.fillStyle = busy ? "rgba(88,196,221,0.45)" : "rgba(88,196,221,0.12)";
      ctx.strokeStyle = busy ? "#58c4dd" : "rgba(88,196,221,0.35)";
      vizRoundRect(ctx, gx, gy, 18, 18, 4); ctx.fill(); ctx.stroke();
    }
    for (let i = 0; i < totalOps; i++) {
      const gy = 198 + Math.floor(i / cols) * 13; if (gy > h - 16) break;
      ctx.fillStyle = i < gpuDone ? "#58c4dd" : "rgba(255,255,255,0.08)";
      ctx.fillRect(rx + (i % cols) * 13, gy, 10, 10);
    }
    _vizAnimId = requestAnimationFrame(frame);
  })();
};

/* 2. Memory Hierarchy & Data Starvation */
window.VIZ_REGISTRY.mem_pipe = function(mount) {
  mount.innerHTML = `
    <div class="canvas-card">
      <div class="canvas-toolbar">
        <div class="control-group">
          <button class="ctrl-btn danger active" id="vMemSlow">慢速儲存 / 頻寬受限</button>
          <button class="ctrl-btn" id="vMemFast">高速 Local NVMe / Shared FS</button>
        </div>
        <span class="mono-badge" id="vMemBadge" style="color:#ef6b6b">GPU Util: 22% (飢餓)</span>
      </div>
      <canvas class="viz" id="cvMem"></canvas>
      <div class="canvas-caption"><span id="vMemCap">資料管線過窄，右側昂貴的 GPU 核心大多時間閒置燒錢。</span></div>
    </div>`;
  const { ctx, w, h } = vizSetupCanvas("cvMem", 320);
  let fast = false, t = 0; const pts = [];
  document.getElementById("vMemSlow").onclick = e => { fast = false; e.target.classList.add("active"); document.getElementById("vMemFast").classList.remove("active"); document.getElementById("vMemBadge").textContent = "GPU Util: 22% (飢餓)"; document.getElementById("vMemBadge").style.color = "#ef6b6b"; document.getElementById("vMemCap").textContent = "資料管線過窄，GPU 核心長期空等資料送進 VRAM。"; };
  document.getElementById("vMemFast").onclick = e => { fast = true; e.target.classList.add("active"); document.getElementById("vMemSlow").classList.remove("active"); document.getElementById("vMemBadge").textContent = "GPU Util: 96% (滿載)"; document.getElementById("vMemBadge").style.color = "#73d997"; document.getElementById("vMemCap").textContent = "高速儲存持續餵料進入 VRAM，GPU 核心滿載運轉。"; };
  (function frame() {
    ctx.clearRect(0, 0, w, h); vizGrid(ctx, w, h); t++;
    const st = [
      { l: "Storage\n(Disk / S3)", x: 40, w: 135, c: "#93a4bd" },
      { l: "System RAM\n(Host CPU)", x: 255, w: 135, c: "#f0c05a" },
      { l: "GPU VRAM\n(HBM 高速記憶體)", x: 470, w: 145, c: "#58c4dd" },
      { l: "GPU Cores\n(矩陣算力)", x: 695, w: 140, c: fast ? "#73d997" : "#ef6b6b" }
    ];
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = i === 0 && !fast ? "rgba(239,107,107,0.5)" : "rgba(88,196,221,0.3)";
      ctx.lineWidth = i === 0 && !fast ? 4 : 14;
      ctx.beginPath(); ctx.moveTo(st[i].x + st[i].w, 155); ctx.lineTo(st[i+1].x, 155); ctx.stroke();
    }
    if (t % (fast ? 7 : 34) === 0) pts.push({ x: 175, y: 155 + (Math.random() - 0.5) * (fast ? 8 : 2), v: fast ? 4.4 : 1.6 });
    let hit = false;
    for (let i = pts.length - 1; i >= 0; i--) {
      const p = pts[i]; p.x += p.x < 255 ? p.v : (fast ? 5.2 : 3.4);
      ctx.fillStyle = p.x > 470 ? "#73d997" : "#58c4dd";
      ctx.beginPath(); ctx.arc(p.x, p.y, fast ? 5 : 4, 0, Math.PI * 2); ctx.fill();
      if (p.x >= 695) { hit = true; pts.splice(i, 1); }
    }
    st.forEach((s, i) => {
      const glow = i === 3 && (fast || hit);
      ctx.fillStyle = glow ? "rgba(115,217,151,0.22)" : "rgba(19,26,41,0.92)";
      ctx.strokeStyle = glow ? "#73d997" : s.c; ctx.lineWidth = glow ? 2.4 : 1.5;
      vizRoundRect(ctx, s.x, 96, s.w, 118, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#e8eef7"; ctx.font = "600 13px sans-serif";
      s.l.split("\n").forEach((ln, li) => ctx.fillText(ln, s.x + 14, 145 + li * 20));
    });
    _vizAnimId = requestAnimationFrame(frame);
  })();
};

/* 3. Ethernet vs InfiniBand RDMA */
window.VIZ_REGISTRY.ib_rdma = function(mount) {
  mount.innerHTML = `
    <div class="canvas-card">
      <div class="canvas-toolbar">
        <div class="control-group">
          <button class="ctrl-btn danger active" id="vEth">Standard Ethernet (TCP/IP 經由 CPU)</button>
          <button class="ctrl-btn" id="vIb">InfiniBand + RDMA (GPU 直連 GPU)</button>
        </div>
        <span class="mono-badge" id="vIbLat" style="color:#ef6b6b">延遲：高 (CPU 拷貝排隊)</span>
      </div>
      <canvas class="viz" id="cvIb"></canvas>
      <div class="canvas-caption"><span id="vIbCap">普通 Ethernet 封包必須經過 CPU/OS Kernel 層層拷貝；切換至 InfiniBand 觀察 RDMA 零拷貝直連。</span></div>
    </div>`;
  const { ctx, w, h } = vizSetupCanvas("cvIb", 330);
  let ib = false, pr = 0;
  document.getElementById("vEth").onclick = e => { ib = false; e.target.classList.add("active"); document.getElementById("vIb").classList.remove("active"); document.getElementById("vIbLat").textContent = "延遲：高 (CPU 拷貝排隊)"; document.getElementById("vIbLat").style.color = "#ef6b6b"; };
  document.getElementById("vIb").onclick = e => { ib = true; e.target.classList.add("active"); document.getElementById("vEth").classList.remove("active"); document.getElementById("vIbLat").textContent = "延遲：微秒級 (RDMA 直達)"; document.getElementById("vIbLat").style.color = "#73d997"; };
  (function frame() {
    ctx.clearRect(0, 0, w, h); vizGrid(ctx, w, h); pr = (pr + (ib ? 0.022 : 0.007)) % 1;
    const nodes = [{ x: 55, y: 38, w: 250, h: 250 }, { x: w - 305, y: 38, w: 250, h: 250 }];
    nodes.forEach((n, idx) => {
      ctx.fillStyle = "rgba(19,26,41,0.9)"; ctx.strokeStyle = "rgba(148,179,214,0.28)";
      vizRoundRect(ctx, n.x, n.y, n.w, n.h, 14); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#e8eef7"; ctx.font = "600 13px sans-serif"; ctx.fillText(`GPU Node ${idx+1}`, n.x + 16, n.y + 26);
      ctx.fillStyle = ib ? "rgba(255,255,255,0.03)" : "rgba(240,192,90,0.16)"; ctx.strokeStyle = ib ? "rgba(255,255,255,0.12)" : "#f0c05a";
      vizRoundRect(ctx, n.x + 20, n.y + 44, n.w - 40, 60, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = ib ? "#64758f" : "#f0c05a"; ctx.font = "12px Consolas, monospace"; ctx.fillText("CPU + OS Kernel (TCP/IP)", n.x + 34, n.y + 78);
      ctx.fillStyle = "rgba(88,196,221,0.16)"; ctx.strokeStyle = "#58c4dd";
      vizRoundRect(ctx, n.x + 20, n.y + 154, n.w - 40, 74, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#58c4dd"; ctx.font = "600 12.5px Consolas, monospace"; ctx.fillText("8x NVIDIA GPU VRAM", n.x + 36, n.y + 196);
    });
    const sx = w / 2 - 58, sy = ib ? 196 : 84;
    ctx.fillStyle = ib ? "rgba(115,217,151,0.18)" : "rgba(239,107,107,0.15)"; ctx.strokeStyle = ib ? "#73d997" : "#ef6b6b";
    vizRoundRect(ctx, sx, sy, 116, 46, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = ib ? "#73d997" : "#ef6b6b"; ctx.font = "600 11.5px Consolas, monospace";
    ctx.fillText(ib ? "InfiniBand" : "Ethernet", sx + 22, sy + 20); ctx.fillText(ib ? "Fabric" : "Switch", sx + 32, sy + 36);
    const pts = ib ? [{ x: 285, y: 230 }, { x: w/2, y: 219 }, { x: w-285, y: 230 }] : [{ x: 180, y: 230 }, { x: 180, y: 112 }, { x: w/2, y: 107 }, { x: w-180, y: 112 }, { x: w-180, y: 230 }];
    ctx.strokeStyle = ib ? "rgba(115,217,151,0.55)" : "rgba(239,107,107,0.55)"; ctx.lineWidth = ib ? 4 : 2.5;
    ctx.setLineDash(ib ? [] : [6, 5]); ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke(); ctx.setLineDash([]);
    const seg = Math.min(pts.length - 2, Math.floor(pr * (pts.length - 1)));
    const lt = pr * (pts.length - 1) - seg;
    ctx.fillStyle = ib ? "#73d997" : "#f0c05a";
    ctx.beginPath(); ctx.arc(pts[seg].x + (pts[seg+1].x - pts[seg].x) * lt, pts[seg].y + (pts[seg+1].y - pts[seg].y) * lt, ib ? 8 : 6, 0, Math.PI * 2); ctx.fill();
    _vizAnimId = requestAnimationFrame(frame);
  })();
};

/* 4. Cloud Layers (Bare Metal -> VM -> Container -> K8s) */
window.VIZ_REGISTRY.layers = function(mount) {
  mount.innerHTML = `
    <div class="canvas-card">
      <div class="canvas-toolbar">
        <div class="control-group" id="vLayerBtns">
          <button class="ctrl-btn active" data-l="1">1. Bare Metal</button>
          <button class="ctrl-btn" data-l="2">2. Virtual Machine</button>
          <button class="ctrl-btn" data-l="3">3. Container / Pod</button>
          <button class="ctrl-btn" data-l="4">4. Kubernetes</button>
        </div>
      </div>
      <canvas class="viz" id="cvLayers"></canvas>
      <div class="canvas-caption"><span id="vLayerCap">點選上方按鈕逐層疊加，看懂四層雲端抽象架構。</span></div>
    </div>`;
  const { ctx, w, h } = vizSetupCanvas("cvLayers", 320);
  let lvl = 4, t = 0;
  document.querySelectorAll("#vLayerBtns .ctrl-btn").forEach(b => {
    if (b.dataset.l === "4") b.classList.add("active"); else b.classList.remove("active");
    b.onclick = () => { lvl = +b.dataset.l; document.querySelectorAll("#vLayerBtns .ctrl-btn").forEach(x => x.classList.remove("active")); b.classList.add("active"); };
  });
  (function frame() {
    ctx.clearRect(0, 0, w, h); vizGrid(ctx, w, h); t += 0.03;
    const bx = 70, bw = w - 140;
    ctx.fillStyle = "rgba(148,179,214,0.12)"; ctx.strokeStyle = "#93a4bd"; vizRoundRect(ctx, bx, 252, bw, 46, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#e8eef7"; ctx.font = "600 12.5px Consolas, monospace"; ctx.fillText("L1 · BARE METAL HARDWARE (Physical CPU / 8x GPU / InfiniBand NIC)", bx + 16, 280);
    if (lvl >= 2) {
      const vw = (bw - 20) / 2;
      for (let i = 0; i < 2; i++) {
        ctx.fillStyle = "rgba(240,192,90,0.14)"; ctx.strokeStyle = "#f0c05a"; vizRoundRect(ctx, bx + i * (vw + 20), 182, vw, 56, 10); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#f0c05a"; ctx.fillText(`L2 · GPU VM ${i+1} (Linux OS + Boot Disk)`, bx + i * (vw + 20) + 14, 215);
      }
    }
    if (lvl >= 3) {
      const cw = (bw - 45) / 4;
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = "rgba(88,196,221,0.16)"; ctx.strokeStyle = "#58c4dd"; vizRoundRect(ctx, bx + i * (cw + 15), 110, cw, 56, 9); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#58c4dd"; ctx.fillText(`L3 · Pod ${i+1}`, bx + i * (cw + 15) + 14, 136);
        ctx.fillStyle = "#93a4bd"; ctx.font = "11px Consolas, monospace"; ctx.fillText("PyTorch + CUDA", bx + i * (cw + 15) + 14, 154); ctx.font = "600 12.5px Consolas, monospace";
      }
    }
    if (lvl >= 4) {
      ctx.fillStyle = `rgba(115,217,151,${0.14 + 0.06 * Math.sin(t*2)})`; ctx.strokeStyle = "#73d997";
      vizRoundRect(ctx, bx, 30, bw, 56, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#73d997"; ctx.fillText("L4 · KUBERNETES CONTROL PLANE (API Server · Scheduler · GPU Operator)", bx + 16, 62);
    }
    _vizAnimId = requestAnimationFrame(frame);
  })();
};

/* 5. VM Provisioning & SSH Simulator */
window.VIZ_REGISTRY.vm_sim = function(mount) {
  mount.innerHTML = `
    <div class="sim-grid">
      <div class="panel">
        <h3>Nebius Compute VM 建立模擬器</h3>
        <div class="field"><label>1. Project / Region</label><select id="sVmReg"><option value="eu-north1">eu-north1 (已配額 8x H200)</option><option value="us-central1">us-central1 (Quota = 0)</option></select></div>
        <div class="field"><label>2. cloud-init SSH Username</label><input type="text" id="sVmUsr" value="cloudops" /></div>
        <div class="toggle-row"><span>3. 填入 SSH Public Key</span><input type="checkbox" id="sVmKey" checked /></div>
        <div class="control-group" style="margin-top:10px">
          <button class="ctrl-btn primary" id="sVmRun">建立並執行 nvidia-smi</button>
          <button class="ctrl-btn" id="sVmRoot">測 root 陷阱</button>
          <button class="ctrl-btn" id="sVmNoKey">測忘記 Key</button>
        </div>
      </div>
      <div class="panel">
        <h3>平台反應與終端機輸出</h3>
        <div id="sVmStatus" class="callout cyan" style="margin-bottom:10px">點擊「建立並執行 nvidia-smi」測試 Nebius 真實反應。</div>
        <div class="terminal" id="sVmTerm"><span class="t-dim"># 等待操作...</span></div>
      </div>
    </div>`;
  const run = () => {
    const reg = document.getElementById("sVmReg").value, usr = document.getElementById("sVmUsr").value.trim().toLowerCase(), key = document.getElementById("sVmKey").checked;
    const st = document.getElementById("sVmStatus"), tm = document.getElementById("sVmTerm");
    if (reg === "us-central1") { st.className = "callout red"; st.innerHTML = "<strong>配額失敗：</strong>Quotas 與機型按 Region 計算，請切換 Project/Region 或申請 Quota Increase。"; tm.innerHTML = `<span class="t-red">ERROR: ResourceExhausted: Insufficient GPU quota in us-central1.</span>`; return; }
    if (usr === "root" || usr === "admin" || !usr) { st.className = "callout red"; st.innerHTML = `<strong>保留帳號被拒：</strong><code>${usr||"(empty)"}</code> 不可用於 cloud-init SSH 帳號。`; tm.innerHTML = `<span class="t-red">ERROR: Reserved username '${usr}'.</span>`; return; }
    if (!key) { st.className = "callout"; st.innerHTML = "<strong>陷阱！VM 照常開機計費但無法 SSH：</strong>忘記填寫 Public Key。"; tm.innerHTML = `<span class="t-gold">VM RUNNING</span>\n$ ssh ${usr}@203.0.113.42\n<span class="t-red">Permission denied (publickey).</span>`; return; }
    st.className = "callout cyan"; st.innerHTML = "<strong>成功！</strong>登入新 GPU VM 後第一步執行 <code>nvidia-smi</code>。";
    tm.innerHTML = `<span class="t-green">$ ssh ${usr}@203.0.113.42</span>\n<span class="t-cyan">${usr}@gpu-01:~$ nvidia-smi</span>\n| NVIDIA-SMI 550.90.07  Driver: 550.90.07  CUDA: 12.4 |\n| 0  NVIDIA H200 | 0MiB / 143771MiB | Util: 0% | Uncorr. ECC: 0 |`;
  };
  document.getElementById("sVmRun").onclick = run;
  document.getElementById("sVmRoot").onclick = () => { document.getElementById("sVmReg").value = "eu-north1"; document.getElementById("sVmUsr").value = "root"; document.getElementById("sVmKey").checked = true; run(); };
  document.getElementById("sVmNoKey").onclick = () => { document.getElementById("sVmReg").value = "eu-north1"; document.getElementById("sVmUsr").value = "cloudops"; document.getElementById("sVmKey").checked = false; run(); };
};

/* 6. Storage 4-Type Visualizer */
window.VIZ_REGISTRY.storage_viz = function(mount) {
  mount.innerHTML = `
    <div class="canvas-card">
      <div class="canvas-toolbar">
        <div class="control-group" id="vStBtns">
          <button class="ctrl-btn active" data-s="nvme">Local NVMe</button>
          <button class="ctrl-btn" data-s="ssd">Network SSD / IO-M3</button>
          <button class="ctrl-btn" data-s="shared">Shared Filesystem</button>
          <button class="ctrl-btn" data-s="obj">Object Storage (S3)</button>
        </div>
        <button class="ctrl-btn danger" id="vStKill">模擬：Stop / Delete VM-A</button>
      </div>
      <canvas class="viz" id="cvSt"></canvas>
      <div class="canvas-caption"><span id="vStCap">切換儲存類型並點擊「Stop / Delete VM-A」，觀察資料存活與跨機移動能力。</span></div>
    </div>`;
  const { ctx, w, h } = vizSetupCanvas("cvSt", 320);
  let mode = "nvme", dead = false;
  document.querySelectorAll("#vStBtns .ctrl-btn").forEach(b => b.onclick = () => {
    mode = b.dataset.s; dead = false; document.getElementById("vStKill").classList.remove("active");
    document.querySelectorAll("#vStBtns .ctrl-btn").forEach(x => x.classList.remove("active")); b.classList.add("active");
  });
  document.getElementById("vStKill").onclick = e => { dead = !dead; e.target.classList.toggle("active", dead); };
  (function frame() {
    ctx.clearRect(0, 0, w, h); vizGrid(ctx, w, h);
    const a = { x: 70, y: 36, w: 220, h: 100 }, b = { x: w - 290, y: 36, w: 220, h: 100 };
    ctx.fillStyle = dead ? "rgba(239,107,107,0.12)" : "rgba(19,26,41,0.9)"; ctx.strokeStyle = dead ? "#ef6b6b" : "#58c4dd";
    vizRoundRect(ctx, a.x, a.y, a.w, a.h, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = dead ? "#ef6b6b" : "#e8eef7"; ctx.font = "600 13px Consolas, monospace"; ctx.fillText(dead ? "VM-A [STOPPED/DEL]" : "VM-A (GPU Node 1)", a.x + 16, a.y + 32);
    ctx.fillStyle = "rgba(19,26,41,0.9)"; ctx.strokeStyle = "#58c4dd";
    vizRoundRect(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#e8eef7"; ctx.fillText("VM-B (GPU Node 2)", b.x + 16, b.y + 32);
    if (mode === "nvme") {
      ctx.fillStyle = dead ? "rgba(239,107,107,0.22)" : "rgba(240,192,90,0.2)"; ctx.strokeStyle = dead ? "#ef6b6b" : "#f0c05a";
      vizRoundRect(ctx, a.x + 14, a.y + 48, a.w - 28, 38, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = dead ? "#ef6b6b" : "#f0c05a"; ctx.font = "600 11.5px Consolas, monospace";
      ctx.fillText(dead ? "Local NVMe (已清空銷毀!)" : "Local NVMe (未加密·綁單機)", a.x + 22, a.y + 72);
    } else if (mode === "ssd") {
      const tx = dead ? b.x + 20 : a.x + 20;
      ctx.fillStyle = "rgba(88,196,221,0.2)"; ctx.strokeStyle = "#58c4dd"; vizRoundRect(ctx, tx, 200, 180, 62, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#58c4dd"; ctx.fillText("Network SSD / IO-M3", tx + 16, 226);
      ctx.fillStyle = "#73d997"; ctx.fillText(dead ? "✓ 可卸載並掛載給 VM-B" : "✓ 掛載於 VM-A", tx + 16, 248);
      ctx.strokeStyle = "#73d997"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(tx + 90, 200); ctx.lineTo(tx + 90, 136); ctx.stroke();
    } else if (mode === "shared") {
      const sx = w / 2 - 125;
      ctx.fillStyle = "rgba(115,217,151,0.18)"; ctx.strokeStyle = "#73d997"; vizRoundRect(ctx, sx, 200, 250, 64, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#73d997"; ctx.fillText("Shared Filesystem (POSIX)", sx + 22, 228);
      ctx.fillStyle = "#e8eef7"; ctx.fillText("多機同時讀寫 · 資料獨立存活", sx + 30, 250);
      ctx.strokeStyle = dead ? "rgba(239,107,107,0.3)" : "#73d997"; ctx.beginPath(); ctx.moveTo(a.x + 110, 136); ctx.lineTo(sx + 60, 200); ctx.stroke();
      ctx.strokeStyle = "#73d997"; ctx.beginPath(); ctx.moveTo(b.x + 110, 136); ctx.lineTo(sx + 190, 200); ctx.stroke();
    } else {
      const ox = w / 2 - 135;
      ctx.fillStyle = "rgba(177,140,255,0.18)"; ctx.strokeStyle = "#b18cff"; vizRoundRect(ctx, ox, 198, 270, 72, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#b18cff"; ctx.fillText("Object Storage (S3 Bucket)", ox + 30, 224);
      ctx.fillStyle = "#73d997"; ctx.fillText("✓ Lifecycle Policies · 永久保存", ox + 24, 252);
    }
    _vizAnimId = requestAnimationFrame(frame);
  })();
};

/* 7. VPC & InfiniBand Dual-Plane */
window.VIZ_REGISTRY.vpc_ib = function(mount) {
  mount.innerHTML = `
    <div class="canvas-card">
      <div class="canvas-toolbar">
        <div class="control-group">
          <button class="ctrl-btn active" id="vNetBoth">雙平面同時顯示</button>
          <button class="ctrl-btn" id="vNetVpc">VPC 平面</button>
          <button class="ctrl-btn" id="vNetIb">InfiniBand 平面</button>
        </div>
        <button class="ctrl-btn danger" id="vNetTrap">測試：事後加入 GPU Cluster</button>
      </div>
      <canvas class="viz" id="cvNet"></canvas>
      <div class="canvas-caption"><span id="vNetCap">VPC 負責控制與出口 NAT；InfiniBand Fabric 負責 8-GPU 節點間高速 RDMA。</span></div>
    </div>
    <div class="callout red" id="vNetAlert" style="display:none"><strong>建立時機鐵律：</strong>既有獨立 VM 無法事後加入 InfiniBand GPU Cluster！必須先建立 GPU Cluster，再於建立 VM/Node Group 當下指定加入。</div>`;
  const { ctx, w, h } = vizSetupCanvas("cvNet", 315);
  let plane = "both", t = 0;
  const setP = (p, btn) => { plane = p; ["vNetBoth","vNetVpc","vNetIb"].forEach(i => document.getElementById(i).classList.remove("active")); btn.classList.add("active"); };
  document.getElementById("vNetBoth").onclick = e => setP("both", e.target);
  document.getElementById("vNetVpc").onclick = e => setP("vpc", e.target);
  document.getElementById("vNetIb").onclick = e => setP("ib", e.target);
  document.getElementById("vNetTrap").onclick = () => { const a = document.getElementById("vNetAlert"); a.style.display = a.style.display === "none" ? "block" : "none"; };
  (function frame() {
    ctx.clearRect(0, 0, w, h); vizGrid(ctx, w, h); t += 0.035;
    ctx.globalAlpha = plane === "ib" ? 0.15 : 1;
    ctx.fillStyle = "rgba(88,196,221,0.12)"; ctx.strokeStyle = "#58c4dd"; vizRoundRect(ctx, 50, 22, w - 100, 52, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#58c4dd"; ctx.font = "600 12.5px Consolas, monospace"; ctx.fillText("PLANE 1 · VPC ETHERNET (Subnet · Private IPv4 · Default Egress NAT / Public IP)", 68, 52);
    ctx.globalAlpha = 1;
    for (let i = 0; i < 3; i++) {
      const nx = 50 + i * 300;
      ctx.fillStyle = "rgba(19,26,41,0.92)"; ctx.strokeStyle = "rgba(148,179,214,0.35)"; vizRoundRect(ctx, nx, 114, 180, 82, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#e8eef7"; ctx.fillText(`8x GPU Node ${i+1}`, nx + 24, 144);
      ctx.fillStyle = "#93a4bd"; ctx.font = "11px Consolas, monospace"; ctx.fillText(`10.0.1.${10+i}`, nx + 24, 164);
      ctx.fillStyle = "#73d997"; ctx.fillText("IB NIC: Active", nx + 24, 182); ctx.font = "600 12.5px Consolas, monospace";
      ctx.globalAlpha = plane === "ib" ? 0.15 : 1; ctx.strokeStyle = "#58c4dd"; ctx.beginPath(); ctx.moveTo(nx + 90, 114); ctx.lineTo(nx + 90, 74); ctx.stroke();
      ctx.globalAlpha = plane === "vpc" ? 0.15 : 1; ctx.strokeStyle = "#73d997"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(nx + 90, 196); ctx.lineTo(nx + 90, 238); ctx.stroke(); ctx.lineWidth = 1.5;
      ctx.globalAlpha = 1;
    }
    ctx.globalAlpha = plane === "vpc" ? 0.15 : 1;
    ctx.fillStyle = "rgba(115,217,151,0.14)"; ctx.strokeStyle = "#73d997"; vizRoundRect(ctx, 50, 238, w - 100, 52, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#73d997"; ctx.fillText("PLANE 2 · INFINIBAND FABRIC (RDMA · Ultra-Low Latency All-Reduce)", 68, 268);
    if (plane !== "vpc") { ctx.beginPath(); ctx.arc(70 + ((t * 140) % (w - 160)), 246, 5, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
    _vizAnimId = requestAnimationFrame(frame);
  })();
};

/* 8. Managed K8s Fault Injector */
window.VIZ_REGISTRY.k8s_fault = function(mount) {
  mount.innerHTML = `
    <div class="sim-grid">
      <div class="panel">
        <h3>K8s GPU 元件故障注入實驗室</h3>
        <div class="toggle-row"><span><strong>NVIDIA GPU Operator</strong></span><input type="checkbox" id="vkGpu" checked /></div>
        <div class="toggle-row"><span><strong>NVIDIA Network Operator</strong></span><input type="checkbox" id="vkNet" checked /></div>
        <div class="toggle-row"><span><strong>Nebius CSI Driver</strong></span><input type="checkbox" id="vkCsi" checked /></div>
      </div>
      <div class="panel">
        <h3>即時 kubectl 診斷輸出</h3>
        <div id="vkSt" class="callout cyan" style="margin-bottom:10px"></div>
        <div class="terminal" id="vkTm"></div>
      </div>
    </div>`;
  const upd = () => {
    const g = document.getElementById("vkGpu").checked, n = document.getElementById("vkNet").checked, c = document.getElementById("vkCsi").checked;
    const st = document.getElementById("vkSt"), tm = document.getElementById("vkTm");
    if (!g) { st.className = "callout red"; st.innerHTML = "<strong>Pod 卡在 Pending：</strong>缺少 GPU Operator / Device Plugin。"; tm.innerHTML = `<span class="t-red">FailedScheduling: 0/4 nodes available: Insufficient nvidia.com/gpu</span>`; }
    else if (!c) { st.className = "callout red"; st.innerHTML = "<strong>Pod 卡在 ContainerCreating：</strong>缺少 Nebius CSI Driver 無法掛載 Shared FS PVC。"; tm.innerHTML = `<span class="t-red">FailedMount: Unable to attach or mount volumes: CSI driver not found</span>`; }
    else if (!n) { st.className = "callout"; st.innerHTML = "<strong>多機訓練變慢 10 倍：</strong>缺少 Network Operator，NCCL 退回 TCP/IP。"; tm.innerHTML = `<span class="t-gold">NCCL WARN No InfiniBand/RDMA devices found. Falling back to TCP socket!</span>`; }
    else { st.className = "callout cyan"; st.innerHTML = "<strong>全部健康：</strong>GPU 資源、Shared PVC 與 RDMA 全速運作。"; tm.innerHTML = `<span class="t-green">train-worker-0  1/1  Running  |  8 GPU · RDMA Active · PVC Mounted</span>`; }
  };
  ["vkGpu","vkNet","vkCsi"].forEach(i => document.getElementById(i).onchange = upd);
  upd();
};

/* 9. Health Runbook */
window.VIZ_REGISTRY.health_rb = function(mount) {
  mount.innerHTML = `
    <div class="panel" style="margin-bottom:16px">
      <h3>考場「第一步查什麼」互動決策樹</h3>
      <div class="control-group" style="margin:10px 0 14px" id="vRbBtns">
        <button class="ctrl-btn active" data-k="boot">新 GPU VM 剛開機</button>
        <button class="ctrl-btn" data-k="ib">多機訓練變慢</button>
        <button class="ctrl-btn" data-k="k8s">K8s Pod Pending</button>
        <button class="ctrl-btn" data-k="hw">GPU ECC/Xid 硬體錯誤</button>
      </div>
      <div id="vRbOut" class="callout cyan" style="margin-bottom:0"></div>
    </div>`;
  const m = {
    boot: "<strong>第一步：</strong>SSH 登入後執行 <code>nvidia-smi</code> 確認 GPU 可見、Driver 正常且 <code>Volatile Uncorr. ECC = 0</code>。",
    ib: "<strong>第一步：</strong>確認節點皆於建立時加入同一 InfiniBand GPU Cluster，執行 <code>ibstat</code> 與 <code>all_reduce_perf</code> 並檢查 NCCL 日誌是否退回 TCP。",
    k8s: "<strong>第一步：</strong>執行 <code>kubectl describe pod &lt;name&gt;</code> 看 Events（區分 <code>Insufficient nvidia.com/gpu</code>、Taint 未匹配或 CSI PVC 掛載失敗）。",
    hw: "<strong>第一步：</strong>立刻 <code>kubectl cordon</code> + <code>kubectl drain</code> 隔離壞節點、收集 <code>dmesg</code>/DCGM 日誌，依 Runbook 替換並 Escalate 給 Nebius Support。"
  };
  const show = k => document.getElementById("vRbOut").innerHTML = m[k];
  document.querySelectorAll("#vRbBtns .ctrl-btn").forEach(b => b.onclick = () => { document.querySelectorAll("#vRbBtns .ctrl-btn").forEach(x => x.classList.remove("active")); b.classList.add("active"); show(b.dataset.k); });
  show("boot");
};

/* 10. Terraform IaC & Drift */
window.VIZ_REGISTRY.iac_viz = function(mount) {
  mount.innerHTML = `
    <div class="canvas-card">
      <div class="canvas-toolbar">
        <div class="control-group">
          <button class="ctrl-btn" id="vIacDrift">1. 模擬 Console 手動亂改</button>
          <button class="ctrl-btn gold" id="vIacPlan">2. terraform plan (只讀比對)</button>
          <button class="ctrl-btn primary" id="vIacApply">3. terraform apply (修復同步)</button>
        </div>
        <span class="mono-badge" id="vIacSt" style="color:#73d997">In Sync</span>
      </div>
      <canvas class="viz" id="cvIaC"></canvas>
    </div>`;
  const { ctx, w, h } = vizSetupCanvas("cvIaC", 290);
  let st = "sync", t = 0;
  document.getElementById("vIacDrift").onclick = () => { st = "drifted"; document.getElementById("vIacSt").textContent = "DRIFTED!"; document.getElementById("vIacSt").style.color = "#ef6b6b"; };
  document.getElementById("vIacPlan").onclick = () => { st = st === "drifted" ? "planned" : "sync"; document.getElementById("vIacSt").textContent = st === "planned" ? "PLAN: +2 nodes" : "PLAN: 0 changes"; document.getElementById("vIacSt").style.color = "#f0c05a"; };
  document.getElementById("vIacApply").onclick = () => { st = "sync"; document.getElementById("vIacSt").textContent = "APPLIED & IN SYNC"; document.getElementById("vIacSt").style.color = "#73d997"; };
  (function frame() {
    ctx.clearRect(0, 0, w, h); vizGrid(ctx, w, h); t += 0.04;
    const boxes = [
      { title: "1. Desired (.tf)", sub: "gpu_nodes = 4\ninfiniband = true", x: 45, c: "#58c4dd" },
      { title: "2. Remote State", sub: "Object Storage\n+ State Lock", x: 335, c: st === "planned" ? "#f0c05a" : "#b18cff" },
      { title: "3. Actual Nebius", sub: st === "sync" ? "Actual: 4 nodes\n✓ 完全一致" : "Actual: 2 nodes!\n⚠ Drift 漂移", x: 625, c: st === "sync" ? "#73d997" : "#ef6b6b" }
    ];
    ctx.strokeStyle = st === "planned" ? "#f0c05a" : "rgba(148,179,214,0.35)"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(265, 145); ctx.lineTo(335, 145); ctx.moveTo(555, 145); ctx.lineTo(625, 145); ctx.stroke();
    if (st === "planned") { ctx.fillStyle = "#f0c05a"; ctx.beginPath(); ctx.arc(265 + ((t * 140) % 360), 145, 6, 0, Math.PI * 2); ctx.fill(); }
    boxes.forEach(b => {
      ctx.fillStyle = "rgba(19,26,41,0.92)"; ctx.strokeStyle = b.c; vizRoundRect(ctx, b.x, 76, 220, 138, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = b.c; ctx.font = "600 13px Consolas, monospace"; ctx.fillText(b.title, b.x + 16, 108);
      ctx.fillStyle = "#e8eef7"; ctx.font = "12.5px Consolas, monospace"; b.sub.split("\n").forEach((l, i) => ctx.fillText(l, b.x + 16, 142 + i * 24));
    });
    _vizAnimId = requestAnimationFrame(frame);
  })();
};

/* 11. Maintenance Cordon & Drain */
window.VIZ_REGISTRY.maint_viz = function(mount) {
  mount.innerHTML = `
    <div class="canvas-card">
      <div class="canvas-toolbar">
        <div class="control-group" id="vMtBtns">
          <button class="ctrl-btn active" data-p="normal">正常運行</button>
          <button class="ctrl-btn gold" data-p="cordon">Step 1: cordon</button>
          <button class="ctrl-btn primary" data-p="drain">Step 2: drain</button>
          <button class="ctrl-btn danger" data-p="crash">對照：直接硬斷電</button>
        </div>
      </div>
      <canvas class="viz" id="cvMaint"></canvas>
    </div>`;
  const { ctx, w, h } = vizSetupCanvas("cvMaint", 300);
  let phase = "normal";
  document.querySelectorAll("#vMtBtns .ctrl-btn").forEach(b => b.onclick = () => { phase = b.dataset.p; document.querySelectorAll("#vMtBtns .ctrl-btn").forEach(x => x.classList.remove("active")); b.classList.add("active"); });
  (function frame() {
    ctx.clearRect(0, 0, w, h); vizGrid(ctx, w, h);
    const nodes = [
      { n: "GPU Node 1", x: 55, p: phase === "drain" ? ["Pod A","Pod B","Pod C (遷移)"] : ["Pod A","Pod B"] },
      { n: "GPU Node 2 (維護)", x: 335, p: phase === "drain" ? [] : phase === "crash" ? ["Pod C [LOST!]","Pod D [LOST!]"] : ["Pod C","Pod D"] },
      { n: "GPU Node 3", x: 615, p: phase === "drain" ? ["Pod E","Pod F","Pod D (遷移)"] : ["Pod E","Pod F"] }
    ];
    nodes.forEach((nd, i) => {
      const c = i === 1 ? (phase === "cordon" ? "#f0c05a" : phase === "drain" ? "#73d997" : phase === "crash" ? "#ef6b6b" : "#58c4dd") : "#58c4dd";
      ctx.fillStyle = "rgba(19,26,41,0.92)"; ctx.strokeStyle = c; vizRoundRect(ctx, nd.x, 34, 220, 230, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#e8eef7"; ctx.font = "600 13px Consolas, monospace"; ctx.fillText(nd.n, nd.x + 14, 62);
      nd.p.forEach((p, pi) => {
        const lost = p.includes("LOST"), mv = p.includes("遷移");
        ctx.fillStyle = lost ? "rgba(239,107,107,0.22)" : mv ? "rgba(115,217,151,0.2)" : "rgba(88,196,221,0.16)";
        ctx.strokeStyle = lost ? "#ef6b6b" : mv ? "#73d997" : "#58c4dd";
        vizRoundRect(ctx, nd.x + 14, 86 + pi * 48, 192, 38, 8); ctx.fill(); ctx.stroke();
        ctx.fillStyle = lost ? "#ef6b6b" : mv ? "#73d997" : "#e8eef7"; ctx.fillText(p, nd.x + 24, 110 + pi * 48);
      });
    });
    _vizAnimId = requestAnimationFrame(frame);
  })();
};

/* 12. Observability Multi-Metric Telemetry */
window.VIZ_REGISTRY.obs_viz = function(mount) {
  mount.innerHTML = `
    <div class="canvas-card">
      <div class="canvas-toolbar">
        <div class="control-group" id="vObsBtns">
          <button class="ctrl-btn active" data-o="healthy">健康滿載</button>
          <button class="ctrl-btn gold" data-o="io">儲存 I/O 瓶頸</button>
          <button class="ctrl-btn danger" data-o="ib">InfiniBand 退回 TCP</button>
          <button class="ctrl-btn danger" data-o="crash">Pod OOM 反覆重啟</button>
        </div>
      </div>
      <canvas class="viz" id="cvObs"></canvas>
    </div>`;
  const { ctx, w, h } = vizSetupCanvas("cvObs", 310);
  let mode = "healthy", off = 0;
  document.querySelectorAll("#vObsBtns .ctrl-btn").forEach(b => b.onclick = () => { mode = b.dataset.o; document.querySelectorAll("#vObsBtns .ctrl-btn").forEach(x => x.classList.remove("active")); b.classList.add("active"); });
  (function frame() {
    ctx.clearRect(0, 0, w, h); vizGrid(ctx, w, h); off += 0.08;
    const pL = 60, cW = w - 90, topY = 36, cH = 210;
    ctx.strokeStyle = "rgba(148,179,214,0.3)"; ctx.beginPath(); ctx.moveTo(pL, topY); ctx.lineTo(pL, topY + cH); ctx.lineTo(pL + cW, topY + cH); ctx.stroke();
    const series = (col, fn) => {
      ctx.strokeStyle = col; ctx.lineWidth = 2.4; ctx.beginPath();
      for (let i = 0; i <= 100; i++) {
        const x = pL + (i / 100) * cW, y = topY + cH - Math.max(0.02, Math.min(0.98, fn(i * 0.18 + off))) * cH;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    };
    if (mode === "healthy") { series("#58c4dd", x => 0.92 + Math.sin(x*1.5)*0.03); series("#73d997", x => 0.78 + Math.sin(x*3)*0.08); series("#f0c05a", x => 0.14); }
    else if (mode === "io") { series("#58c4dd", x => 0.2 + Math.abs(Math.sin(x))*0.18); series("#f0c05a", x => 0.88 + Math.sin(x*2)*0.07); }
    else if (mode === "ib") { series("#58c4dd", x => 0.18); series("#73d997", x => 0.03); series("#ef6b6b", x => 0.85 + Math.sin(x*4)*0.06); }
    else { series("#58c4dd", x => (x % 5) < 2.2 ? (x % 5) * 0.42 : 0.02); series("#ef6b6b", x => ((x % 5) > 2.1 && (x % 5) < 2.6) ? 0.95 : 0.04); }
    [{c:"#58c4dd",t:"GPU Util"},{c:"#73d997",t:"InfiniBand RDMA"},{c:"#f0c05a",t:"Disk Latency"},{c:"#ef6b6b",t:"TCP / OOM"}].forEach((l, i) => {
      ctx.fillStyle = l.c; ctx.fillRect(pL + i * 190, 274, 14, 4); ctx.fillStyle = "#e8eef7"; ctx.font = "11.5px Consolas, monospace"; ctx.fillText(l.t, pL + i * 190 + 20, 280);
    });
    _vizAnimId = requestAnimationFrame(frame);
  })();
};

/* 13. Soperator Live Auto-Healing */
window.VIZ_REGISTRY.sop_viz = function(mount) {
  mount.innerHTML = `
    <div class="canvas-card">
      <div class="canvas-toolbar">
        <div class="control-group" id="vSopBtns">
          <button class="ctrl-btn active" data-s="ok">叢集健康</button>
          <button class="ctrl-btn gold" data-s="warn">Step 1: [node_problem] 隔離</button>
          <button class="ctrl-btn danger" data-s="replace">Step 2: [hardware_problem] 替換</button>
        </div>
      </div>
      <canvas class="viz" id="cvSop"></canvas>
    </div>`;
  const { ctx, w, h } = vizSetupCanvas("cvSop", 300);
  let st = "ok";
  document.querySelectorAll("#vSopBtns .ctrl-btn").forEach(b => b.onclick = () => { st = b.dataset.s; document.querySelectorAll("#vSopBtns .ctrl-btn").forEach(x => x.classList.remove("active")); b.classList.add("active"); });
  (function frame() {
    ctx.clearRect(0, 0, w, h); vizGrid(ctx, w, h);
    ctx.fillStyle = "rgba(88,196,221,0.14)"; ctx.strokeStyle = "#58c4dd"; vizRoundRect(ctx, 50, 22, 360, 52, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#58c4dd"; ctx.font = "600 12.5px Consolas, monospace"; ctx.fillText("Login Node (sbatch · sinfo · squeue)", 74, 52);
    ctx.fillStyle = "rgba(177,140,255,0.14)"; ctx.strokeStyle = "#b18cff"; vizRoundRect(ctx, 470, 22, 360, 52, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#b18cff"; ctx.fillText("Soperator Controller (DCGM/NCCL Checks)", 494, 52);
    const wks = [
      { n: "Worker 1 (8x GPU)", s: "alloc (Running)", c: "#73d997" },
      { n: "Worker 2 (8x GPU)", s: "alloc (Running)", c: "#73d997" },
      { n: st === "replace" ? "Worker 3 (New Node)" : "Worker 3 (8x GPU)", s: st === "ok" ? "alloc (Running)" : st === "warn" ? "drain [node_problem]" : "replaced [hw_problem]", c: st === "ok" ? "#73d997" : st === "warn" ? "#f0c05a" : "#ef6b6b" }
    ];
    wks.forEach((wk, i) => {
      const wx = 50 + i * 270;
      ctx.fillStyle = "rgba(19,26,41,0.92)"; ctx.strokeStyle = wk.c; vizRoundRect(ctx, wx, 108, 240, 96, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#e8eef7"; ctx.fillText(wk.n, wx + 18, 140); ctx.fillStyle = wk.c; ctx.fillText(wk.s, wx + 18, 170);
    });
    ctx.fillStyle = "rgba(240,192,90,0.12)"; ctx.strokeStyle = "#f0c05a"; vizRoundRect(ctx, 50, 232, 780, 44, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#f0c05a"; ctx.fillText("SHARED ROOT FILESYSTEM ('THE JAIL'): 所有節點一致的 OS、Python 與 CUDA 環境", 95, 258);
    _vizAnimId = requestAnimationFrame(frame);
  })();
};

/* 14. Hierarchy / IAM / Billing / Orchestration compact interactive widgets */
window.VIZ_REGISTRY.hier_viz = function(mount) {
  mount.innerHTML = `<div class="panel" style="margin-bottom:16px"><h3>Tenant → Project → Region 邊界測試器</h3><div class="control-group" style="margin:10px 0"><button class="ctrl-btn" id="vh1">嘗試修改 Project Region</button><button class="ctrl-btn" id="vh2">嘗試刪除仍有資源的 Project</button><button class="ctrl-btn primary" id="vh3">清空資源後刪除空 Project</button></div><div id="vhOut" class="callout cyan" style="margin-bottom:0">Tenant 管理帳單與 SSO；每個 Project 永久鎖定單一 Region，用來隔離 Dev / Prod。</div></div>`;
  document.getElementById("vh1").onclick = () => { const o = document.getElementById("vhOut"); o.className = "callout red"; o.innerHTML = "<strong>被拒：</strong>Project Region 建立後不可更改！若為空專案，請刪除並於目標 Region 重建。"; };
  document.getElementById("vh2").onclick = () => { const o = document.getElementById("vhOut"); o.className = "callout red"; o.innerHTML = "<strong>被拒：</strong>Project 內尚有殘留資源（VM/Disk/Bucket），必須全部清除才允許刪除。"; };
  document.getElementById("vh3").onclick = () => { const o = document.getElementById("vhOut"); o.className = "callout cyan"; o.innerHTML = "<strong>成功：</strong>所有資源已清空，空 Project 安全刪除。"; };
};
window.VIZ_REGISTRY.iam_viz = function(mount) {
  mount.innerHTML = `<div class="panel" style="margin-bottom:16px"><h3>IAM 群組角色權限矩陣（權限永遠透過 Group + Access Permit 流動）</h3><div class="control-group" style="margin:10px 0" id="viB"><button class="ctrl-btn active" data-r="v">Viewer</button><button class="ctrl-btn" data-r="e">Editor</button><button class="ctrl-btn" data-r="o">Owner</button></div><div id="viO" class="callout cyan" style="margin-bottom:0"></div></div>`;
  const r = { v: "<strong>Viewer：</strong>可讀監控、資源列表與日誌；<strong>不可</strong>建立/修改資源，<strong>不可</strong>管理他人權限。", e: "<strong>Editor：</strong>可建立與管理 GPU VM / K8s / 儲存；<strong>不可</strong>授予或修改他人 IAM 權限。", o: "<strong>Owner：</strong>完全控制權，包含建立 Group 與授予他人 Access Permit。" };
  const s = k => document.getElementById("viO").innerHTML = r[k];
  document.querySelectorAll("#viB .ctrl-btn").forEach(b => b.onclick = () => { document.querySelectorAll("#viB .ctrl-btn").forEach(x => x.classList.remove("active")); b.classList.add("active"); s(b.dataset.r); }); s("v");
};
window.VIZ_REGISTRY.bill_viz = function(mount) {
  mount.innerHTML = `<div class="panel" style="margin-bottom:16px"><h3>GPU FinOps 成本治理模擬器</h3><div class="toggle-row"><span>下班後 Stop 開發用 GPU VM</span><input type="checkbox" id="vb1"/></div><div class="toggle-row"><span>刪除孤兒硬碟與舊 Snapshot</span><input type="checkbox" id="vb2"/></div><div class="toggle-row"><span>Right-size 機型 + Object Storage Lifecycle</span><input type="checkbox" id="vb3"/></div><div id="vbNum" style="font-size:28px;font-family:var(--font-mono);color:var(--red);margin-top:8px">$18,400 / mo</div></div>`;
  const u = () => { let c = 18400; if (document.getElementById("vb1").checked) c -= 11500; if (document.getElementById("vb2").checked) c -= 1200; if (document.getElementById("vb3").checked) c -= 3200; const el = document.getElementById("vbNum"); el.textContent = `$${c.toLocaleString()} / mo`; el.style.color = c < 6000 ? "var(--green)" : "var(--gold)"; };
  ["vb1","vb2","vb3"].forEach(i => document.getElementById(i).onchange = u);
};
window.VIZ_REGISTRY.orch_viz = function(mount) {
  mount.innerHTML = `<div class="panel" style="margin-bottom:16px"><h3>Nebius 編排服務選型器</h3><div class="control-group" style="margin:10px 0" id="voB"><button class="ctrl-btn active" data-w="p">百卡 LLM 預訓練 (sbatch)</button><button class="ctrl-btn" data-w="i">24/7 自動擴縮推論 API</button><button class="ctrl-btn" data-w="s">低維運現成推論端點</button><button class="ctrl-btn" data-w="d">單人快速原型開發</button></div><div id="voO" class="callout cyan" style="margin-bottom:0"></div></div>`;
  const m = { p: "<strong>推薦：Managed Service for Soperator (Slurm-on-Kubernetes)</strong>：支援 Gang Scheduling、標準 sbatch/sinfo 與自動 GPU 健康自癒。", i: "<strong>推薦：Managed Service for Kubernetes</strong>：支援 HTTP 負載平衡、滾動更新與依流量自動水平擴縮。", s: "<strong>推薦：Serverless Jobs / Ready-made Inference Endpoints</strong>：免維護叢集、快速上線 vLLM 推論端點。", d: "<strong>推薦：Compute GPU VM</strong>：單機直接開發除錯，下班 Stop 控管成本。" };
  const s = k => document.getElementById("voO").innerHTML = m[k];
  document.querySelectorAll("#voB .ctrl-btn").forEach(b => b.onclick = () => { document.querySelectorAll("#voB .ctrl-btn").forEach(x => x.classList.remove("active")); b.classList.add("active"); s(b.dataset.w); }); s("p");
};
window.VIZ_REGISTRY.m2_faults = window.VIZ_REGISTRY.health_rb;
window.VIZ_REGISTRY.sec_viz = window.VIZ_REGISTRY.iam_viz;
