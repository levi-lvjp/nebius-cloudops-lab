window.COURSE_MODULES = window.COURSE_MODULES || {};
window.COURSE_MODULES.m4 = {
  id: "m4",
  title: "Module 4: Running Training & Inference Workloads",
  weight: "Domain 3 · ~20%",
  summary: "深入掌握分散式訓練第一性原理（3D 平行與 All-Reduce）、Nebius 四大編排模型選型、Soperator（Slurm-on-Kubernetes）架構與自動修復、線上 Slurm 實戰維運、vLLM 推論引擎效能剖析，以及儲存整合與端到端故障排查。",
  lessons: [
    {
      id: "m4_l1",
      num: "4.1",
      title: "分散式訓練第一性原理：Forward/Backward、All-Reduce 與 3D 平行策略",
      estMinutes: 25,
      vizId: null,
      firstPrincipleHook: "如果單張 H200 擁有 141 GB HBM3e，為何訓練一個 70B 參數模型（BF16 權重僅佔 140 GB）還是會在第一步立刻觸發 CUDA Out of Memory？理解訓練記憶體的四個組成與跨卡通訊的物理瓶頸，就能看懂所有分散式訓練框架的本質。",
      sections: [
        {
          heading: "1. 單一訓練步（Training Step）的物理流程與記憶體爆炸計算",
          bodyHtml: `
            <p>大型語言模型（LLM）的訓練本質上是不斷重複的數值最佳化迴圈。每一次迭代（Iteration / Step）都包含四個依序執行的階段：</p>
            <ol>
              <li><strong>Forward Pass（前向傳播）：</strong>將輸入批次（Mini-batch）送入神經網路各層進行矩陣乘法運算，算出預測輸出。為了後續能計算導數，GPU 必須把每一層的中間輸出（<strong>Activations</strong>）暫存在 HBM 記憶體中。</li>
              <li><strong>Loss Calculation（損失計算）：</strong>比較模型預測與真實標籤（Ground Truth）的差距，得到一個標量誤差值（Loss）。</li>
              <li><strong>Backward Pass（反向傳播）：</strong>依據微積分鏈鎖律（Chain Rule），從輸出層一路倒推回輸入層，利用剛才保存的 Activations 計算每一個參數對誤差的偏導數，稱為<strong>梯度（Gradients）</strong>。</li>
              <li><strong>Optimizer Step（最佳化器更新）：</strong>最佳化器（例如 AdamW）結合目前梯度與歷史動量（First/Second Moments），更新模型參數（Weights），隨後清空梯度準備進入下一步。</li>
            </ol>
            <p>許多初學者誤以為「模型權重多大，訓練就需要多少 VRAM」，這是最常見的誤區。以標準混合精度訓練（BF16/FP16 搭配 AdamW）計算，每一個參數（Parameter）在訓練時實際消耗的靜態記憶體高達 <strong>16 至 18 Bytes</strong>：</p>
            <div class="table-wrap">
              <table class="spec-table">
                <thead>
                  <tr>
                    <th>記憶體組成</th>
                    <th>精度格式</th>
                    <th>每參數消耗</th>
                    <th>70B 模型靜態佔用</th>
                    <th>用途說明</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Model Weights（工作權重）</strong></td>
                    <td>BF16 / FP16</td>
                    <td>2 Bytes</td>
                    <td>140 GB</td>
                    <td>用於高速 Forward 與 Backward 矩陣計算</td>
                  </tr>
                  <tr>
                    <td><strong>Gradients（梯度）</strong></td>
                    <td>BF16 / FP16</td>
                    <td>2 Bytes</td>
                    <td>140 GB</td>
                    <td>Backward 階段算出的各參數偏導數</td>
                  </tr>
                  <tr>
                    <td><strong>FP32 Master Weights</strong></td>
                    <td>FP32</td>
                    <td>4 Bytes</td>
                    <td>280 GB</td>
                    <td>保留高精度副本，避免微小梯度更新在 BF16 下發生數值下溢</td>
                  </tr>
                  <tr>
                    <td><strong>AdamW Optimizer States</strong></td>
                    <td>FP32 (m + v)</td>
                    <td>8 Bytes</td>
                    <td>560 GB</td>
                    <td>儲存一階動量（Momentum）與二階變異數（Variance）</td>
                  </tr>
                  <tr>
                    <td><strong>靜態記憶體合計</strong></td>
                    <td>混合精度</td>
                    <td><strong>16 Bytes</strong></td>
                    <td><strong>1,120 GB</strong></td>
                    <td>尚未計入 Activations 與臨時緩衝區（KV/CUDA Context）</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="callout cyan">
              <strong>第一性原理結論：</strong>即便尚未計算隨 Batch Size 與序列長度（Sequence Length）線性暴增的 Activations，一個 70B 模型的靜態訓練狀態就需要超過 <strong>1.1 TB</strong> 顯存，遠超單張 H100（80 GB）或 H200（141 GB）的容量。這就是分散式訓練在物理上不可避免的原因。
            </div>
          `
        },
        {
          heading: "2. Data Parallelism（DDP）與 All-Reduce 通訊原語",
          bodyHtml: `
            <p>當模型本身放得進單張 GPU，但訓練資料量龐大（例如數兆 Tokens）時，最直覺的加速方式是 <strong>Data Parallelism（資料平行，簡稱 DDP）</strong>。每一張 GPU 都持有一份完整的模型副本，各自讀取不同切分的 Mini-batch 資料，獨立完成 Forward 與 Backward Pass。</p>
            <p>然而，各張卡算出的梯度只反映自己看到的那一小批資料。為了確保所有 GPU 上的模型權重在更新後維持完全一致，每張卡在 Optimizer Step 之前必須交換並平均彼此的梯度。這個集體通訊（Collective Communication）操作稱為 <strong>All-Reduce</strong>。</p>
            <ul>
              <li><strong>Ring All-Reduce（環狀聚合）：</strong>將所有 GPU 邏輯上串成一個環，分為 <code>Reduce-Scatter</code> 與 <code>All-Gather</code> 兩個階段。每張卡只需傳輸約 <code>2 * (N-1)/N * Model_Size</code> 的資料量，頻寬消耗幾乎與 GPU 總數 N 無關，大幅避免單一 Parameter Server 的網路瓶頸。</li>
              <li><strong>通訊與計算重疊（Overlap）：</strong>PyTorch DDP 會將梯度切成 Bucket；當最後一層的 Backward 剛算完時，背景的 NCCL 通訊執行緒立刻開始對該 Bucket 執行 All-Reduce，同時 GPU 繼續計算前一層的 Backward。</li>
              <li><strong>為何基礎設施網路決定擴展效率：</strong>一旦進入跨節點（Multi-Node）DDP，每一步都要把數十 GB 的梯度送出網路。如果叢集配備 <strong>InfiniBand + GPUDirect RDMA</strong>（每節點高達 3.2 Tbps），All-Reduce 幾乎能完全隱藏在計算時間之內；一旦退回一般乙太網路 TCP/IP，GPU 就會在每個 Step 停下來空等梯度同步，導致 <strong>MFU（Model FLOPs Utilization）</strong>崩跌。</li>
            </ul>
          `
        },
        {
          heading: "3. 突破單卡記憶體牆：ZeRO Stage 1/2/3 與 PyTorch FSDP",
          bodyHtml: `
            <p>標準 DDP 的致命缺點是「極度冗餘」：若你有 64 張 GPU，那 1,120 GB 的模型與最佳化器狀態就被完整複製了 64 次。Microsoft DeepSpeed 提出的 <strong>ZeRO（Zero Redundancy Optimizer）</strong>與 PyTorch 原生的 <strong>FSDP（Fully Sharded Data Parallel）</strong>解決了這個問題：不再複製，而是把狀態均勻切分（Shard）到所有參與的 GPU 上。</p>
            <div class="table-wrap">
              <table class="spec-table">
                <thead>
                  <tr>
                    <th>策略層級</th>
                    <th>切分（Sharded）的狀態</th>
                    <th>記憶體節省幅度（以 N 張卡計）</th>
                    <th>額外通訊成本</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>ZeRO-1</strong></td>
                    <td>僅切分 Optimizer States</td>
                    <td>約 4x（節省佔比最大的 8 Bytes）</td>
                    <td>與標準 DDP 幾乎相同</td>
                  </tr>
                  <tr>
                    <td><strong>ZeRO-2</strong></td>
                    <td>Optimizer States + Gradients</td>
                    <td>約 8x</td>
                    <td>與標準 DDP 幾乎相同（改用 Reduce-Scatter）</td>
                  </tr>
                  <tr>
                    <td><strong>ZeRO-3 / FSDP</strong></td>
                    <td>Optimizer States + Gradients + Model Weights 全切分</td>
                    <td>線性縮放至 <code>1/N</code></td>
                    <td>增加約 1.5x（Forward 與 Backward 前需動態 <code>All-Gather</code> 該層權重，算完立刻釋放）</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p>實務上，FSDP 與 ZeRO-3 讓團隊只需極少的程式碼改動，就能把原本放不進單卡的 70B 甚至 120B 模型分散到多節點 GPU 叢集上訓練。但其代價是每一層計算前都必須透過高速互連抓取權重碎片，因此對節點間的 InfiniBand 延遲與頻寬極為敏感。</p>
          `
        },
        {
          heading: "4. 3D Parallelism 完整拆解：TP、PP 與 DP 的硬體拓撲對應",
          bodyHtml: `
            <p>當模型規模推進至 70B、405B 甚至破兆參數，單靠 FSDP 的跨節點通訊開銷會開始拖垮吞吐量。大規模預訓練（如 Megatron-LM）通常同時結合三種平行維度，合稱 <strong>3D Parallelism</strong>。作為 AI CloudOps 工程師，你必須清楚每一種平行策略對應的硬體互連層級：</p>
            <div class="table-wrap">
              <table class="spec-table">
                <thead>
                  <tr>
                    <th>平行維度</th>
                    <th>切分對象</th>
                    <th>通訊頻率與模式</th>
                    <th>硬體拓撲鐵律</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Tensor Parallelism (TP)</strong></td>
                    <td>單一層內的權重矩陣（將大型 GEMM 橫切或縱切）</td>
                    <td>極高！每個 Transformer Layer 的 Forward 與 Backward 皆需兩次同步 <code>All-Reduce</code></td>
                    <td><strong>必須嚴格限制在單一節點內部（TP &lt;= 8）</strong>，全程走 <strong>NVLink / NVSwitch</strong>（900 GB/s）。絕不可跨節點走網路！</td>
                  </tr>
                  <tr>
                    <td><strong>Pipeline Parallelism (PP)</strong></td>
                    <td>將模型的不同層（Layers）切分到不同節點（例如 0-19 層在節點 1，20-39 層在節點 2）</td>
                    <td>中低，僅在相鄰 Stage 邊界傳遞 Point-to-Point（P2P）Activations 與梯度</td>
                    <td>適合跨節點部署（InfiniBand），需搭配 <strong>Micro-batching（如 1F1B 排程）</strong>縮小裝置空等的 Pipeline Bubble</td>
                  </tr>
                  <tr>
                    <td><strong>Data Parallelism (DP / FSDP)</strong></td>
                    <td>切分訓練資料批次（與選用狀態分片）</td>
                    <td>每步一次 <code>All-Reduce</code> / <code>Reduce-Scatter</code></td>
                    <td>橫跨整個叢集的最外層擴展維度，依賴 <strong>InfiniBand RDMA</strong> 實現數百至數千張 GPU 擴展</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p>此外，面對 128K 以上超長上下文訓練時，還會引入 <strong>Context Parallelism (CP)</strong>（沿著 Sequence 維度切分輸入並採用 Ring Attention），以及針對 MoE（Mixture of Experts）架構的 <strong>Expert Parallelism (EP)</strong>（利用 <code>All-to-All</code> 將 Token 路由至不同 GPU 上的專家網路）。</p>
            <div class="callout red">
              <strong>致命配置錯誤警告：</strong>若在 8 卡節點上將 <code>tensor_model_parallel_size</code> 設為 16，迫使 Tensor Parallelism 跨越兩個節點的 InfiniBand 執行每層兩次的阻塞式 All-Reduce，訓練速度會瞬間暴跌 50% 至 80%。永遠把 TP 鎖定在單機 NVLink 網域內（通常為 2、4 或 8）。
            </div>
          `
        },
        {
          heading: "5. Checkpointing 工程與多日訓練的容錯生命線",
          bodyHtml: `
            <p>假設你正在 256 張 H200 GPU（32 台節點）上進行為期 14 天的預訓練。在如此龐大的硬體規模下，硬體故障在千卡規模下硬體故障必然發生，重點在於「何時發生」：只要其中一張 GPU 出現不可修復的 ECC 記憶體錯誤（Xid 48 / 63 / 94）或某條光纖收發器斷線，整個同步式 Gang Job 就會在幾秒內中止。</p>
            <p><strong>Checkpointing（檢查點存檔）</strong>是保護昂貴算力投資的唯一保險，但實作不當反而會成為效能黑洞：</p>
            <ul>
              <li><strong>寫入內容龐大：</strong>一個完整的訓練 Checkpoint 不只包含權重，還必須包含 FP32 Master Weights、AdamW Optimizer States、LR Scheduler 狀態與 DataLoader 讀取進度，70B 模型的單次完整 Checkpoint 可達 <strong>800 GB 至 1 TB</strong>。</li>
              <li><strong>同步寫入的停頓代價：</strong>如果讓所有 GPU 暫停訓練、直接把 1 TB 資料同步寫進遠端物件儲存，整個 256-GPU 叢集會白白閒置數分鐘，嚴重拉低有效訓練時間（Goodput）。</li>
              <li><strong>業界標準兩段式非同步架構（Async Checkpointing）：</strong>
                <ol>
                  <li>訓練迴圈將 GPU 上的 Tensor 快速複製到主機 CPU RAM（Pinned Memory）或節點本地 <strong>Local NVMe</strong>，耗時僅數秒，隨即恢復下一輪 GPU 計算。</li>
                  <li>背景執行緒非同步地將分片 Checkpoint（Distributed Checkpoint，如 PyTorch DCP）持久化寫入 <strong>Nebius Shared Filesystem</strong> 或直接串流上傳至 <strong>Nebius Object Storage</strong>，確保即使該節點隨後被銷毀或替換，進度依然完整保留。</li>
                </ol>
              </li>
            </ul>
            <p>同時，搭配 <strong>Activation Checkpointing（梯度檢查點，又稱 Recomputation）</strong>技術，可在 Forward 階段刻意丟棄部分中間 Activations，待 Backward 需要時再重新計算，以約 25% 至 33% 的額外算力換取大幅降低顯存佔用，兩者名稱相似但目的完全不同，切勿混淆。</p>
          `
        }
      ],
      examTraps: [
        "混淆 Activation Checkpointing（為了省 VRAM 在 Backward 重算中間輸出）與 Model Checkpointing（為了容錯定期將權重與 Optimizer States 持久化寫入 Shared FS / Object Storage）。",
        "考題若問「將 70B 模型展開到 2 個 8x H100 節點時，應該設定 TP=16 還是 TP=8, PP=2？」，正確答案永遠是 TP=8, PP=2（或 TP=8, DP=2 搭配 FSDP），因為 Tensor Parallelism 必須留在單機 NVLink 內。",
        "低估混合精度訓練的記憶體需求：只算 BF16 權重（2 Bytes/param）而忘記 Gradients + FP32 Master Weights + AdamW States（總計至少 16 Bytes/param，未含 Activations）。",
        "以為把 Checkpoint 存在 Local NVMe 就萬無一失：Local NVMe 是 Ephemeral（暫態）儲存，一旦節點故障被 Auto-Healing 替換，本地資料會全數遺失，必須持久化至 Shared Filesystem 或 Object Storage。"
      ],
      keyTakeaways: [
        "單步訓練包含 Forward、Loss、Backward、Optimizer Step；混合精度 + AdamW 靜態記憶體約為每參數 16 Bytes。",
        "Data Parallelism 透過 Ring All-Reduce 同步梯度，跨節點擴展高度依賴 InfiniBand RDMA 網路。",
        "ZeRO-1/2/3 與 FSDP 透過切分 Optimizer States、Gradients 與 Weights 消除多卡冗餘複製，打破單卡記憶體牆。",
        "3D 平行黃金法則：TP 鎖單機（NVLink）、PP 跨節點切層（搭配 Micro-batch 減小 Bubble）、DP/FSDP 橫向擴展資料。",
        "大規模訓練必須採用週期性非同步 Checkpointing，將進度安全持久化至 Shared Filesystem 或 Object Storage。"
      ]
    },
    {
      id: "m4_l2",
      num: "4.2",
      title: "編排模型選型決策課：Compute VM vs Managed K8s vs Soperator (Slurm) vs Serverless",
      estMinutes: 25,
      vizId: "orch_viz",
      firstPrincipleHook: "同樣是向 Nebius 租用 H200 GPU，為何預訓練團隊堅持用 Soperator（Slurm）、線上推論團隊選擇 Managed Kubernetes、小型實驗室直接開單台 Compute VM，而新創產品直接呼叫 Serverless API？選錯編排層，不是燒掉數週維運人力，就是讓百萬美元 GPU 陷入死鎖空轉。",
      sections: [
        {
          heading: "1. Nebius 四大執行模型的底層本質與控制權光譜",
          bodyHtml: `
            <p>在 Nebius AI Cloud 上運行 AI 工作負載，平台提供四個不同抽象層級的執行模型。從「完全掌控作業系統」到「完全免維運基礎設施」，它們構成一條清晰的控制權與維運成本光譜：</p>
            <ol>
              <li><strong>Compute VMs（原生 GPU 虛擬機）：</strong>最底層的 IaaS 模式。你透過 CLI、Terraform 或 Console 建立單台或數台掛載 GPU 與 InfiniBand 的 Linux VM，透過 SSH 登入自行安裝驅動（或選用 Nebius GPU Image）、Docker 與訓練腳本。優點是零額外編排抽象、完全自由；缺點是排程、跨節點啟動、故障重啟與磁碟同步全部要自己寫腳本處理。</li>
              <li><strong>Managed Kubernetes（Nebius MK8s）：</strong>託管控制平面的容器編排平台，支援 GPU Node Groups（預裝 GPU Operator 與 Network Operator）。適合長期運行的微服務、線上推論 API（如 vLLM Deployment）、資料前處理管線與需要依流量自動擴縮容（HPA / Cluster Autoscaler）的雲原生工作負載。</li>
              <li><strong>Nebius Soperator（Slurm-on-Kubernetes）：</strong>以 Kubernetes Operator 自動部署與維運的雲原生 Slurm 叢集。對內享受 K8s 與 Nebius 雲端 API 的自動化生命週期、故障節點自動替換與監控堆疊；對外提供 AI 研究員最熟悉的 Slurm 佇列（<code>sbatch</code> / <code>srun</code>）與共享環境（The Jail）。它是大規模多節點同步訓練與 HPC 批次作業的首選。</li>
              <li><strong>Serverless / Ready-Made Inference Endpoints（如 Nebius AI Studio / Token Factory）：</strong>完全託管的模型推論服務。你無須管理任何 GPU 節點、CUDA 驅動或自動擴縮容策略，只需透過標準 OpenAI-Compatible REST API 呼叫開源權重模型（或微調後的 LoRA），按 Token 或實際請求用量計費。</li>
            </ol>
          `
        },
        {
          heading: "2. 排程哲學的根本分歧：Gang Scheduling vs Microservice Autoscaling",
          bodyHtml: `
            <p>許多從傳統雲端轉戰 AI CloudOps 的工程師常問：「既然我已經會 Kubernetes 了，為什麼不把所有 128-GPU 預訓練都直接跑在原生 K8s 上就好？」答案藏在兩種排程器截然不同的設計假設裡：</p>
            <ul>
              <li><strong>微服務思維（Kubernetes 預設排程器 <code>kube-scheduler</code>）：</strong>假設每個 Pod 是獨立、可個別存活的單位。如果你要求啟動 16 個 Pod（各佔 8 張 GPU），但叢集目前只剩 12 個節點空閒，原生 K8s 會先排程啟動這 12 個 Pod，讓剩下 4 個卡在 <code>Pending</code>。這對 Web 服務很合理（75% 副本先接客），但對需要 16 個節點同時握手才能進入 NCCL 初始化的分散式訓練而言是一場災難：已啟動的 12 個節點（96 張 GPU）會無限期佔著資源空等，若同時有另一個作業也在等剩餘節點，就會爆發<strong>資源死鎖（Deadlock）</strong>。</li>
              <li><strong>HPC 批次思維（Slurm 原生 Gang Scheduling + Backfill）：</strong>Slurm 實作嚴格的 <strong>Gang Scheduling（全有或全無排程）</strong>：除非 16 個同構 GPU 節點（且符合最佳 InfiniBand 拓撲親和性）同時就緒，否則一張卡都不會提前鎖住。在等待 16 個節點騰出的空檔，Slurm 的 <strong>Backfill（回填排程器）</strong>還會聰明地把小型短時作業（例如只需 1 節點、執行 30 分鐘的評估任務）塞進零碎空隙跑完，既不延誤大作業的預定啟動時間，又把叢集 GPU 使用率推到極致。</li>
            </ul>
            <div class="callout">
              <strong>補充說明：</strong>雖然 Kubernetes 可以透過安裝額外排程器插件（例如 Volcano、Kueue、Coscheduling）與 Training Operator（Kubeflow PyTorchJob）來模擬 Gang Scheduling，但這會顯著增加平台團隊的整合與維運複雜度。若團隊核心需求就是高密度多節點訓練與研究員共享佇列，直接使用 Nebius 深度整合健康檢查與自動修復的 <strong>Soperator</strong> 遠比自建 K8s 批次排程堆疊省事且穩定。
            </div>
          `
        },
        {
          heading: "3. 四大執行模型全方位架構比較表",
          bodyHtml: `
            <div class="table-wrap">
              <table class="spec-table">
                <thead>
                  <tr>
                    <th>評估維度</th>
                    <th>Compute VMs</th>
                    <th>Managed K8s (MK8s)</th>
                    <th>Soperator (Slurm-on-K8s)</th>
                    <th>Serverless / Ready-Made API</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>核心排程模型</strong></td>
                    <td>無（手動 SSH / 腳本）</td>
                    <td>容器聲明式排程 + HPA/VPA</td>
                    <td>原生 Gang Scheduling + Priority/Fairshare + Backfill</td>
                    <td>平台全託管請求路由與自動擴縮</td>
                  </tr>
                  <tr>
                    <td><strong>最適合工作負載</strong></td>
                    <td>單機除錯、早期原型、客製化 OS/Kernel 實驗</td>
                    <td>線上 LLM 推論 API、RAG 微服務、多模型混合服務、CI/CD 管線</td>
                    <td>多節點大規模預訓練、全參數微調、大規模批次推論與科學模擬</td>
                    <td>低至中流量推論、突發尖峰流量、快速產品驗證、無專職 Infra 團隊</td>
                  </tr>
                  <tr>
                    <td><strong>多節點訓練與拓撲感知</strong></td>
                    <td>需手動配置 Fabric 與 Hostfile</td>
                    <td>需額外設定 Kubeflow / Kueue / Topology Plugin</td>
                    <td><strong>極佳</strong>（原生支援 InfiniBand 拓撲感知與 NCCL 整合）</td>
                    <td>不適用（僅限推論或託管微調介面）</td>
                  </tr>
                  <tr>
                    <td><strong>故障自動修復</strong></td>
                    <td>手動偵測與重建</td>
                    <td>Pod 重啟 / 搭配 Node Problem Detector 重建節點</td>
                    <td><strong>內建完整 GPU 主被動健康檢查與自動替換狀態機</strong></td>
                    <td>完全由平台透明處理（SLA 保障）</td>
                  </tr>
                  <tr>
                    <td><strong>環境一致性</strong></td>
                    <td>低（容易產生 Configuration Drift）</td>
                    <td>高（不可變 Docker/OCI Container Images）</td>
                    <td>高（The Jail 共享根檔案系統 + Pyxis/Enroot 容器）</td>
                    <td>無須管理環境</td>
                  </tr>
                  <tr>
                    <td><strong>成本結構</strong></td>
                    <td>按 VM 運行時長計費</td>
                    <td>按節點池運行時長計費（可透過 Autoscaler 縮容至 0）</td>
                    <td>按底層 K8s GPU Worker 節點計費（閒置需手動/策略縮容）</td>
                    <td>按實際 Token / 請求計費，零閒置浪費</td>
                  </tr>
                  <tr>
                    <td><strong>維運複雜度</strong></td>
                    <td>單機低，多機極高</td>
                    <td>中（需熟練 K8s / Helm / Ingress / GPU Operator）</td>
                    <td>中低（Soperator 自動化部署，需懂 Slurm 佇列管理）</td>
                    <td>極低（開箱即用）</td>
                  </tr>
                </tbody>
              </table>
            </div>
          `
        },
        {
          heading: "4. 企業真實場景選型決策矩陣（10 大高頻考場與實務情境）",
          bodyHtml: `
            <p>NCO-201 考試非常喜歡給出一段包含約束條件（團隊技能、流量型態、延遲 SLA、GPU 規模、預算限制）的企業情境題，要求選出最適合的 Nebius 執行模型。以下 10 個標準情境請務必內化：</p>
            <div class="table-wrap">
              <table class="spec-table">
                <thead>
                  <tr>
                    <th>企業場景描述</th>
                    <th>最佳選型</th>
                    <th>關鍵決策理由</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>1. 20 名研究員共用 16 台 8x H200 節點，同時提交 2 到 8 節點的預訓練與微調實驗</td>
                    <td><strong>Soperator (Slurm)</strong></td>
                    <td>需要 Fair-share 佇列公平排程、Gang Scheduling 避免死鎖、The Jail 統一環境與自動硬體自癒</td>
                  </tr>
                  <tr>
                    <td>2. 面向全球客戶的生產級客服機器人，使用客製微調的 Llama-3-70B，需自動依 QPS 擴縮與灰度發布</td>
                    <td><strong>Managed Kubernetes + vLLM</strong></td>
                    <td>需要微服務滾動更新（Canary/Blue-Green）、Ingress 負載均衡、自訂監控與依流量自動擴縮</td>
                  </tr>
                  <tr>
                    <td>3. 新創團隊 3 天內要上線 AI 摘要功能，流量高度不穩定（半夜為零、白天暴衝），沒有 DevOps 人力</td>
                    <td><strong>Serverless Inference Endpoints</strong></td>
                    <td>零維運、按 Token 計費無閒置成本、原生 OpenAI 相容介面立即整合</td>
                  </tr>
                  <tr>
                    <td>4. 單一研究員需要快速開一台 1x H100 跑 Jupyter Notebook，測試剛寫好的自訂 CUDA Kernel</td>
                    <td><strong>Compute VM</strong></td>
                    <td>無須建立叢集控制平面，最短時間拿到完整 Root 權限與單機硬體進行互動式除錯</td>
                  </tr>
                  <tr>
                    <td>5. 每晚定時對 5,000 萬筆影片影格執行離線批次推論（Offline Batch Inference），追求每美元最高吞吐</td>
                    <td><strong>Soperator (Slurm) 或 K8s Batch Job</strong></td>
                    <td>若已有訓練叢集可利用 Soperator 離峰 Backfill 吃滿閒置 GPU；若無常駐叢集則用 MK8s 搭配 Autoscaler 跑完縮零</td>
                  </tr>
                  <tr>
                    <td>6. 多租戶企業內部 AI 平台，需同時託管 Embedding API、Vector DB、RAG 應用伺服器與 vLLM 推論</td>
                    <td><strong>Managed Kubernetes</strong></td>
                    <td>異質微服務混部（CPU 節點池 + GPU 節點池）、Namespace RBAC 隔離與統一 Service Mesh</td>
                  </tr>
                  <tr>
                    <td>7. 金融合規模型訓練，要求單次連續跑 21 天不中斷，且遇到任何壞卡必須自動隔離替換並從 Checkpoint 續跑</td>
                    <td><strong>Soperator (Slurm)</strong></td>
                    <td>Soperator 內建主動/被動 GPU 健康檢查與自動替換機制，專為長時高可用多節點訓練打造</td>
                  </tr>
                  <tr>
                    <td>8. 企業已經使用標準開源模型（如 DeepSeek / Qwen / Llama）做內部文件翻譯，無自訂推理引擎參數需求</td>
                    <td><strong>Serverless / Ready-Made API</strong></td>
                    <td>開源主流模型無須自建 GPU 叢集維護，直接消耗託管端點最具成本與時間效益</td>
                  </tr>
                  <tr>
                    <td>9. 需要將現有本地端（On-Premises）大學或企業 HPC 中心的工作流程平滑搬遷上雲</td>
                    <td><strong>Soperator (Slurm)</strong></td>
                    <td>現有 <code>#SBATCH</code> 腳本與研究員操作習慣幾乎零改動即可直接遷移</td>
                  </tr>
                  <tr>
                    <td>10. 驗證新硬體網路效能（例如單獨對兩台跨機架 H200 節點跑原生 <code>nccl-tests</code> 與 <code>ib_write_bw</code>）</td>
                    <td><strong>Compute VMs（同 GPU Cluster）</strong></td>
                    <td>排除容器與排程層干擾，直接對底層 InfiniBand Fabric 進行最純粹的基準量測</td>
                  </tr>
                </tbody>
              </table>
            </div>
          `
        },
        {
          heading: "5. 生產環境常見的混合架構模式（Training-to-Serving Pipeline）",
          bodyHtml: `
            <p>真實的 AI 企業幾乎不會「整個公司只用一種編排模型」，最健康且具成本效益的架構通常是<strong>解耦式混合部署</strong>：</p>
            <ul>
              <li><strong>訓練側（Soperator 叢集）：</strong>集中配置配備 InfiniBand 的高階 GPU 節點（如 H200 / B200），透過 Slurm 佇列最大化 GPU 算力稼動率。訓練完成並通過自動化評估的模型權重（Safetensors）會被推送至 <strong>Nebius Object Storage</strong> 作為單一真實來源（Single Source of Truth）。</li>
              <li><strong>推論側（Managed Kubernetes 或 Serverless）：</strong>不與訓練共用排程器，避免線上推論的低延遲 SLA 被大型訓練任務搶佔。推論服務在獨立的 MK8s 叢集上以 vLLM 掛載高速 Local NVMe 或從 Object Storage 拉取最新模型版本，透過 Ingress 與 HPA 獨立應對外部用戶流量。</li>
            </ul>
          `
        }
      ],
      examTraps: [
        "看到「高流量且需自動擴縮容的線上推論 API」卻選 Soperator：Slurm 是為批次作業與 Gang Scheduling 設計的，不提供 HTTP 負載均衡或依 QPS 秒級自動擴縮微服務的能力。",
        "看到「128-GPU 跨節點預訓練且多研究員共用」卻選原生 Compute VMs 或未裝插件的預設 K8s：Compute VM 無法做多人排隊與自動故障替換，預設 K8s 則會因缺乏 Gang Scheduling 導致資源死鎖。",
        "忽略 Serverless 的經濟邊界：如果推論請求呈現 24/7 穩定高滿載流量，長期按 Token 付費可能會比自管 Managed K8s + vLLM 專用 GPU 節點更貴；Serverless 最強在於突發流量、低利用率與零維運啟動。"
      ],
      keyTakeaways: [
        "Compute VM 提供最高自由度與最低抽象，適合單機開發、客製化除錯與底層基準測試，但不適合多人多節點管理。",
        "Managed Kubernetes 專精於線上微服務、推論 API、混合 CPU/GPU 管線與自動擴縮容。",
        "Soperator (Slurm-on-K8s) 是大規模多節點分散式訓練的黃金標準，提供 Gang Scheduling、Backfill、The Jail 與自動硬體自癒。",
        "Serverless Endpoints 消除了基礎設施維運與閒置計費，最適合快速上線與波峰波谷落差大的標準模型推論。"
      ]
    },
    {
      id: "m4_l3",
      num: "4.3",
      title: "Nebius Soperator (Slurm-on-Kubernetes) 完整架構深潛",
      estMinutes: 30,
      vizId: "sop_viz",
      firstPrincipleHook: "傳統企業搭建一套 Slurm 叢集往往需要數週：手動設定 Ansible、同步數百台機器的 Linux 套件、自寫腳本處理壞卡。Nebius 開源的 Soperator 如何用 Kubernetes Operator 把整套 HPC 超級電腦變成一個可聲明式管理、會自我修復的雲原生叢集？",
      sections: [
        {
          heading: "1. 為何是 Slurm-on-Kubernetes？Soperator 的核心設計哲學",
          bodyHtml: `
            <p>傳統裸機 Slurm 叢集面臨兩大維運痛點：第一，節點生命週期管理極度脆弱（升級作業系統、擴增或替換故障節點需要大量手動介入）；第二，缺乏現代雲原生的聲明式基礎設施與可觀測性整合。相反地，原生 Kubernetes 擅長管理節點池、網路、儲存卷與 Prometheus 監控，但排程模型卻不符合 AI 研究員習慣的 Slurm 批次工作流。</p>
            <p><strong>Nebius Soperator</strong> 透過在 Managed Kubernetes 之上運行一個專屬的 <strong>Kubernetes Operator</strong>，將兩者的優勢平滑結合：</p>
            <ul>
              <li><strong>對基礎設施維運團隊（CloudOps）：</strong>整個 Slurm 叢集就是一個宣告式的 <code>SlurmCluster</code> Custom Resource（CR）。擴容 Worker 節點、調整控制器規格、升級 Slurm 版本、收集 DCGM 與 Slurm 指標到 Grafana，全都在標準 Kubernetes 與 Terraform 工作流中完成。</li>
              <li><strong>對 AI 研究與訓練團隊（ML Engineers）：</strong>他們完全不需要學習 <code>kubectl</code> 或撰寫 YAML。只要透過標準 SSH 連上 <strong>Login Node</strong>，就能像操作傳統超級電腦一樣使用 <code>sbatch</code>、<code>srun</code>、<code>squeue</code> 與共享檔案系統。</li>
            </ul>
          `
        },
        {
          heading: "2. SlurmCluster Custom Resource 與核心元件拓撲",
          bodyHtml: `
            <p>當 Soperator 控制器偵測到使用者建立或更新 <code>SlurmCluster</code> CR 時，它會自動在 Kubernetes 叢集中協調（Reconcile）以下五個關鍵元件群組：</p>
            <div class="table-wrap">
              <table class="spec-table">
                <thead>
                  <tr>
                    <th>元件名稱</th>
                    <th>底層 K8s 形態</th>
                    <th>運行所在節點池</th>
                    <th>核心職責</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Controller (<code>slurmctld</code>)</strong></td>
                    <td>StatefulSet + PVC</td>
                    <td>CPU 系統節點池</td>
                    <td>Slurm 叢集的大腦：管理作業佇列、資源分配、節點狀態與排程決策，狀態持久化於獨立磁碟。</td>
                  </tr>
                  <tr>
                    <td><strong>Accounting (<code>slurmdbd</code> + MariaDB)</strong></td>
                    <td>StatefulSet + DB</td>
                    <td>CPU 系統節點池</td>
                    <td>記錄所有歷史作業耗時、GPU 使用量（供 <code>sacct</code> 查詢）、Fair-share 權重與使用者 QOS 配額。</td>
                  </tr>
                  <tr>
                    <td><strong>Login Nodes</strong></td>
                    <td>Deployment / StatefulSet + LoadBalancer Service</td>
                    <td>CPU 登入節點池</td>
                    <td>提供公網或私網 SSH 入口（預設 Port 22），讓研究員編寫腳本、執行 <code>sbatch</code> 與監看進度，絕不執行重度 GPU 計算。</td>
                  </tr>
                  <tr>
                    <td><strong>Worker Nodes (<code>slurmd</code>)</strong></td>
                    <td>StatefulSet / NodeSet（1 Pod 獨佔 1 台實體 GPU 節點）</td>
                    <td>GPU 計算節點池（如 8x H200 + IB）</td>
                    <td>真正的算力執行者。每個 Worker Pod 直接存取該節點全部 8 張 GPU、InfiniBand NIC 與 Local NVMe，並掛載 The Jail。</td>
                  </tr>
                  <tr>
                    <td><strong>Exporter &amp; Telemetry</strong></td>
                    <td>Deployment / DaemonSet</td>
                    <td>全叢集</td>
                    <td>整合 <code>slurm-exporter</code>、NVIDIA DCGM Exporter 與 Fluent Bit，將佇列延遲、GPU 溫度、Xid 錯誤與 NCCL 日誌送往 Prometheus / Grafana。</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p>以下是一個簡化但貼近真實部署的 <code>SlurmCluster</code> Custom Resource YAML 片段，展示了關鍵配置欄位：</p>
            <pre class="terminal"><span class="t-cyan">apiVersion:</span> slurm.nebius.ai/v1alpha1
<span class="t-cyan">kind:</span> SlurmCluster
<span class="t-cyan">metadata:</span>
  <span class="t-cyan">name:</span> ml-training-cluster
  <span class="t-cyan">namespace:</span> soperator
<span class="t-cyan">spec:</span>
  <span class="t-cyan">clusterType:</span> gpu                     <span class="t-dim"># 啟用 GPU 與 InfiniBand 相關 Slurm 設定</span>
  <span class="t-cyan">partitionConfiguration:</span>
    <span class="t-cyan">configType:</span> default                <span class="t-dim"># 定義 Slurm 分區（Partition）與預設參數</span>
  <span class="t-cyan">populateJail:</span>
    <span class="t-cyan">image:</span> cr.eu-north1.nebius.cloud/soperator/jail-image:latest  <span class="t-dim"># 初始化 The Jail 根檔案系統映像</span>
  <span class="t-cyan">slurmNodes:</span>
    <span class="t-cyan">controller:</span>
      <span class="t-cyan">size:</span> 1                          <span class="t-dim"># slurmctld 控制器副本數</span>
    <span class="t-cyan">login:</span>
      <span class="t-cyan">size:</span> 2                          <span class="t-dim"># 雙 Login Node 提供高可用 SSH 入口</span>
      <span class="t-cyan">sshdConfigMapRefName:</span> sshd-cfg
    <span class="t-cyan">worker:</span>
      <span class="t-cyan">size:</span> 16                         <span class="t-dim"># 16 台 8x H200 GPU Worker（共 128 張 GPU）</span>
      <span class="t-cyan">slurmNodeExtra:</span> '{"GRES":"gpu:8"}'
      <span class="t-cyan">volumes:</span>
        <span class="t-cyan">jail:</span>
          <span class="t-cyan">volumeSourceName:</span> jail-shared-fs   <span class="t-dim"># 所有節點共享的 Shared Filesystem PVC</span>
        <span class="t-cyan">jailSubMounts:</span>
          - <span class="t-cyan">name:</span> datasets
            <span class="t-cyan">mountPath:</span> /mnt/datasets         <span class="t-dim"># 額外掛載高速資料集儲存卷</span>
    <span class="t-cyan">accounting:</span>
      <span class="t-cyan">enabled:</span> true                    <span class="t-dim"># 啟用 slurmdbd 記帳與 Fair-share 排程</span></pre>
          `
        },
        {
          heading: "3. The Jail：共享根檔案系統架構如何根除環境漂移",
          bodyHtml: `
            <p>多節點分散式訓練最令人崩潰的隱形殺手之一是<strong>環境漂移（Environment Drift）</strong>：節點 1 裝了 PyTorch 2.4 與 NCCL 2.21，節點 14 因為某次自動更新變成 NCCL 2.22，結果訓練跑到一半突然發生難以重現的 Segmentation Fault 或死鎖。</p>
            <p>Soperator 引入了一個極具巧思的架構，稱為 <strong>The Jail</strong>：</p>
            <ul>
              <li><strong>單一共享根檔案系統：</strong>在叢集初始化時，<code>populateJail</code> Job 會將一個完整的 Linux 根檔案系統（含 CUDA 工具鏈、Slurm 客戶端、MPI、Python 基礎環境）解壓縮至一個高吞吐量的 <strong>Nebius Shared Filesystem</strong>（透過 CSI PVC 掛載）。</li>
              <li><strong>全節點 <code>chroot</code> 進入同一個世界：</strong>無論是 <strong>Login Node</strong> 還是所有 <strong>Ephemeral Worker Nodes</strong>，在啟動後都會將這個 Shared Filesystem 掛載並 <code>chroot</code> 進去作為使用者的執行環境根目錄。</li>
              <li><strong>零漂移與瞬時一致性：</strong>當研究員在 Login Node 上執行 <code>pip install</code>、修改 <code>/etc</code> 設定、編譯自訂 C++/CUDA 擴充套件或放入訓練程式碼時，所有 16 台 Worker 節點在毫秒內看到的都是<strong>完全一模一樣的檔案系統</strong>，無須透過 <code>rsync</code> 或手動重建映像檔。</li>
              <li><strong>為何 Worker 節點可以是 Ephemeral（可拋棄的）：</strong>因為使用者家目錄、程式碼與環境全部持久化在 The Jail（Shared Filesystem）與獨立資料卷中，底層的 Worker GPU 節點本身完全無狀態。一旦某台實體伺服器故障，Soperator 可以毫不猶豫地直接銷毀並換上新節點，新節點掛上 The Jail 後幾分鐘內就能平滑接手訓練。</li>
              <li><strong>搭配 Pyxis / Enroot 容器執行：</strong>若不同團隊需要彼此隔離的特定框架版本，Soperator 也原生內建 <strong>Pyxis + Enroot</strong>，讓使用者直接在 <code>srun --container-image=...</code> 中以非特權模式執行 OCI/Docker 容器映像，兼顧共享便利性與容器隔離性。</li>
            </ul>
          `
        },
        {
          heading: "4. Active 與 Passive GPU 健康檢查（Health Checks）機制",
          bodyHtml: `
            <p>在大規模 GPU 叢集中，「看起來還活著，但其實算力劣化或記憶體靜默出錯」的壞節點（Grey Failure / Straggler）比直接當機的節點更危險，因為它會拖慢整個 256-GPU 同步作業卻不會立刻報錯。Soperator 內建雙層防禦系統來主動攔截壞卡：</p>
            <div class="table-wrap">
              <table class="spec-table">
                <thead>
                  <tr>
                    <th>檢查類型</th>
                    <th>執行時機</th>
                    <th>典型檢測項目</th>
                    <th>核心目的</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Active Health Checks（主動侵入式檢查）</strong></td>
                    <td>節點首次加入叢集、作業啟動前（Prolog）、作業結束後（Epilog），或節點進入可疑隔離區時</td>
                    <td>
                      <ul>
                        <li><strong>NVIDIA DCGM Diagnostics</strong>（Level 2/3 硬體診斷）</li>
                        <li><strong>CUDA 測試：</strong><code>deviceQuery</code>（確認 GPU 數量與 PCIe 識別）、<code>vectorAdd</code>（驗證基本 CUDA Kernel 計算）</li>
                        <li><strong>NCCL All-Reduce 基準測試：</strong>驗證單機 NVLink 與跨機 InfiniBand 頻寬是否達標</li>
                        <li><strong>RAM / GPU 壓力與記憶體頻寬測試</strong></li>
                      </ul>
                    </td>
                    <td>在把昂貴的多節點訓練排上去之前，真槍實彈壓測 GPU 與網路，把暗傷節點擋在門外。</td>
                  </tr>
                  <tr>
                    <td><strong>Passive Health Checks（被動背景監控）</strong></td>
                    <td>作業運行期間持續低開銷監聽（由 Soperator ActiveCheck / Node Health 元件與 DCGM Exporter 執行）</td>
                    <td>
                      <ul>
                        <li><strong>NVIDIA Xid Critical Errors</strong>（如 Xid 48 Double-Bit ECC、Xid 79 GPU Fallen Off Bus、Xid 94/95 Contained/Uncontained ECC）</li>
                        <li><strong>ECC Uncorrectable Error 計數激增</strong></li>
                        <li><strong>GPU 溫度過高觸發 Thermal Throttling</strong></li>
                        <li><strong>NVLink / InfiniBand 埠口斷線（Link Down）</strong></li>
                      </ul>
                    </td>
                    <td>不中斷正常訓練的前提下，即時捕捉運行中突發的硬體異常事件。</td>
                  </tr>
                </tbody>
              </table>
            </div>
          `
        },
        {
          heading: "5. Soperator 自動修復狀態機（Auto-Healing State Machine）",
          bodyHtml: `
            <p>偵測到問題只是第一步，Soperator 最核心的生產價值在於它將 Slurm 節點狀態與底層 Nebius 雲端基礎設施 API 串連成一套全自動的<strong>狀態機（Auto-Healing State Machine）</strong>，減少值班工程師半夜被叫醒手動換機的痛苦：</p>
            <ol>
              <li><strong>階段一：正常運行（<code>idle</code> / <code>alloc</code>）：</strong>節點在 Slurm 中正常接受排程，Passive Check 持續在背景監看硬體遙測指標。</li>
              <li><strong>階段二：觸發異常標記 <code>[node_problem]</code>：</strong>當某個作業異常中止、Prolog/Epilog Active Check 失敗，或 Passive Check 偵測到可疑錯誤時，Soperator 不會貿然立刻刪機（避免軟體 Bug 誤殺正常硬體）。它會先將該 Slurm 節點標記為 <strong><code>drain</code>（或 <code>drng</code>）</strong>並附上 Reason <code>[node_problem]</code>，防止新作業再被排上來。</li>
              <li><strong>階段三：移入 <code>suspicious</code> Reservation 進行深度隔離診斷：</strong>待該節點上剩餘作業結束或清空後，Soperator 將其放入專屬的隔離保留區（<code>suspicious</code> reservation），自動執行完整的高強度 Active Health Checks（包含 DCGM 深度診斷、CUDA 與 NCCL 測試）。</li>
              <li><strong>階段四 A（假警報 / 暫時性軟體問題）：</strong>如果深度診斷全部通過，證明底層硬體健康，Soperator 會自動清除標記、移出隔離區，將節點恢復為 <code>idle</code> 重新投入生產。</li>
              <li><strong>階段四 B（確認硬體故障，升級為 <code>[hardware_problem]</code>）：</strong>如果深度診斷依然失敗（例如確認 GPU 出現不可恢復的 ECC 壞塊或 NVLink 失效），Soperator 會將節點狀態升級標記為 <strong><code>[hardware_problem]</code></strong>，徹底隔離該節點，並呼叫底層 Kubernetes / Nebius 節點控制器自動終止故障 VM 並佈建一台全新的健康 GPU 實體節點加入叢集；新節點通過入網 Active Check 後自動上線。</li>
            </ol>
            <div class="callout cyan">
              <strong>考場關鍵識別詞：</strong>在 <code>sinfo -R</code> 輸出中看到 <code>[node_problem]</code> 代表節點正在被隔離複檢（尚未定罪）；看到 <code>[hardware_problem]</code> 代表硬體故障已確診，Soperator 正準備或正在執行實體節點隔離與替換。
            </div>
          `
        }
      ],
      examTraps: [
        "誤以為每個 Worker 節點都必須手動安裝 Python 套件或同步程式碼：Soperator 透過 The Jail（掛載同一個 Shared Filesystem 並 chroot）保證 Login 與所有 Worker 的根環境完全一致。",
        "混淆 Active Check 與 Passive Check：主動檢查會佔用 GPU 執行實際測試（DCGM diag、CUDA vectorAdd、NCCL All-Reduce），只能在閒置或隔離時跑；被動檢查則是背景持續監看 Xid / ECC / 網路狀態，不干擾執行中的訓練。",
        "把 <code>[node_problem]</code> 當作已經確認硬體損壞：<code>[node_problem]</code> 是第一階段的 Drain 與可疑隔離檢查，只有複檢失敗才會升級為 <code>[hardware_problem]</code> 並觸發實體節點替換。",
        "忘記 Login Node 不應該跑重度運算：Login Node 是 CPU 節點，僅供編輯、檔案管理與提交 Slurm 作業；任何編譯重度套件或 GPU 計算都應透過 <code>srun</code> / <code>sbatch</code> 送到 Worker 執行。"
      ],
      keyTakeaways: [
        "Soperator 透過 Kubernetes Operator 管理 <code>SlurmCluster</code> CR，結合了 K8s 雲原生維運與 Slurm HPC 排程優勢。",
        "核心元件包含 Controller (<code>slurmctld</code>)、Accounting (<code>slurmdbd</code>)、Login Nodes、無狀態 GPU Worker Nodes (<code>slurmd</code>) 與監控 Exporter。",
        "The Jail 讓所有 Login 與 Worker 節點共享單一 Shared Filesystem 根目錄，徹底消滅多節點環境漂移並實現 Ephemeral Worker 快速替換。",
        "雙層健康檢查（Active + Passive）搭配兩階段自動修復狀態機（<code>[node_problem]</code> -> <code>suspicious</code> -> <code>[hardware_problem]</code> -> 節點替換），確保長時多節點訓練高可用。"
      ]
    },
    {
      id: "m4_l4",
      num: "4.4",
      title: "線上 Slurm 實戰操作：提交、追蹤與即時排錯",
      estMinutes: 25,
      vizId: null,
      firstPrincipleHook: "叢集已經建好，但當一個 16 節點、128 張 H200 的訓練作業卡在 PD 狀態三小時，或者某台節點顯示 drng 卻還有線上作業在跑時，一個錯誤的 scancel 或重啟指令就可能讓團隊損失數十小時算力。本課帶你精通線上 Slurm 的每一條實戰指令。",
      sections: [
        {
          heading: "1. 多節點分散式訓練 #SBATCH 腳本逐行解剖",
          bodyHtml: `
            <p>在 Soperator（或任何標準 Slurm 叢集）上提交多節點 PyTorch 訓練，最標準的方式是撰寫一個批次腳本（例如 <code>train_70b.sbatch</code>），結合 <code>#SBATCH</code> 資源指令、NCCL InfiniBand 調優變數與 <code>srun</code> 啟動 <code>torchrun</code>。以下範例請逐行讀懂每一個參數的工程意義：</p>
            <pre class="terminal"><span class="t-dim">#!/bin/bash</span>
<span class="t-cyan">#SBATCH --job-name=llama3-70b-pretrain</span>   <span class="t-dim"># 作業名稱，方便在 squeue 與 Grafana 追蹤</span>
<span class="t-cyan">#SBATCH --partition=main</span>                 <span class="t-dim"># 指定目標 Partition（節點分區）</span>
<span class="t-cyan">#SBATCH --nodes=4</span>                        <span class="t-dim"># 申請 4 台 GPU 實體節點（Gang Scheduling 全有或全無）</span>
<span class="t-cyan">#SBATCH --ntasks-per-node=1</span>              <span class="t-dim"># 每台節點啟動 1 個 torchrun 主行程（再由它生出 8 個 GPU worker）</span>
<span class="t-cyan">#SBATCH --gpus-per-node=8</span>                <span class="t-dim"># 每台節點申請全部 8 張 GPU（4 x 8 = 32 GPUs）</span>
<span class="t-cyan">#SBATCH --cpus-per-task=128</span>              <span class="t-dim"># 分配足夠 CPU 核心給 DataLoader 多執行緒預處理</span>
<span class="t-cyan">#SBATCH --exclusive</span>                      <span class="t-dim"># 獨佔整個節點，避免鄰居作業干擾 PCIe/記憶體/網路頻寬</span>
<span class="t-cyan">#SBATCH --time=24:00:00</span>                  <span class="t-dim"># 最大執行時間上限（超時 Slurm 會強制終止）</span>
<span class="t-cyan">#SBATCH --signal=B:SIGTERM@300</span>           <span class="t-dim"># 超時前 300 秒先送 SIGTERM，讓程式觸發優雅 Checkpoint 存檔</span>
<span class="t-cyan">#SBATCH --output=/mnt/shared/logs/%x-%j.out</span>  <span class="t-dim"># %x=作業名, %j=JobID；務必寫到共享儲存</span>
<span class="t-cyan">#SBATCH --error=/mnt/shared/logs/%x-%j.err</span>

<span class="t-dim"># 1. 決定 Rendezvous（多節點集合點）主節點 IP 與埠口</span>
<span class="t-gold">export MASTER_ADDR</span>=$(scontrol show hostnames "$SLURM_JOB_NODELIST" | head -n 1)
<span class="t-gold">export MASTER_PORT</span>=29500

<span class="t-dim"># 2. 確保 NCCL 走 InfiniBand RDMA，並開啟關鍵診斷日誌</span>
<span class="t-gold">export NCCL_IB_DISABLE</span>=0                 <span class="t-dim"># 0 = 強制啟用 InfiniBand，不可誤設為 1</span>
<span class="t-gold">export NCCL_DEBUG</span>=INFO                   <span class="t-dim"># 啟動時印出實際選用的通訊介面（確認看到 NET/IB）</span>
<span class="t-gold">export TORCH_NCCL_ASYNC_ERROR_HANDLING</span>=1 <span class="t-dim"># 任一節點掛掉時快速中止，避免全叢集死掛空燒</span>

<span class="t-dim"># 3. 透過 srun 在 4 台節點同步啟動 Enroot/Pyxis 容器與 torchrun</span>
<span class="t-green">srun</span> \
  --container-image=nvcr.io#nvidia/pytorch:24.09-py3 \
  --container-mounts=/mnt/datasets:/datasets,/mnt/checkpoints:/checkpoints \
  torchrun \
    --nnodes=$SLURM_NNODES \
    --nproc_per_node=8 \
    --rdzv_id=$SLURM_JOB_ID \
    --rdzv_backend=c10d \
    --rdzv_endpoint=$MASTER_ADDR:$MASTER_PORT \
    /workspace/train.py --checkpoint-dir /checkpoints/run01</pre>
            <p>請特別注意 <code>#SBATCH --signal=B:SIGTERM@300</code> 這一行：在長時訓練中，這能讓 Slurm 在作業達到 <code>--time</code> 上限前 5 分鐘先發送訊號給主腳本，訓練程式攔截訊號後立刻寫出最後一份 Checkpoint 並乾淨退出，完全不浪費最後幾小時的訓練進度。</p>
          `
        },
        {
          heading: "2. sbatch vs srun vs salloc：三大提交指令的精確差異",
          bodyHtml: `
            <p>初學 Slurm 最容易混淆 <code>sbatch</code> 與 <code>srun</code>，兩者在執行模式與用途上有明確分工：</p>
            <div class="table-wrap">
              <table class="spec-table">
                <thead>
                  <tr>
                    <th>指令</th>
                    <th>執行模式</th>
                    <th>SSH 斷線後果</th>
                    <th>最佳使用情境</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><code>sbatch script.sh</code></td>
                    <td><strong>非同步批次提交</strong>（立即回傳 Job ID，由排程器背景排隊執行）</td>
                    <td>安全！作業在 Worker 背景持續執行，輸出寫入日誌檔</td>
                    <td>所有正式多節點訓練、長時微調、自動化夜間批次任務</td>
                  </tr>
                  <tr>
                    <td><code>srun --gpus=1 --pty bash</code></td>
                    <td><strong>同步阻塞執行</strong>（即時申請資源並建立 Job Step，標準輸出直接回傳終端）</td>
                    <td>連線中斷通常會連帶終止該互動作業</td>
                    <td>1. 申請互動式 Shell 除錯；2. <strong>寫在 sbatch 腳本內部</strong>，用來把指令平行派發到已分配的所有 Worker 節點上</td>
                  </tr>
                  <tr>
                    <td><code>salloc --nodes=2 --gpus-per-node=8</code></td>
                    <td><strong>互動式資源預留</strong>（分配節點但不立即執行程式，拿到配額後可反覆執行多次 <code>srun</code>）</td>
                    <td>Shell 關閉即釋放整批節點配額</td>
                    <td>需要在同一批 2 台節點上反覆修改程式碼、連續執行多次 <code>srun</code> 測試 NCCL 而不必重新排隊</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="callout red">
              <strong>常見錯誤：</strong>在 <code>sbatch</code> 腳本裡直接寫 <code>python train.py</code> 而忘記前面加 <code>srun</code>。這會導致程式只在第一個被分配到的節點上執行，其他 3 台申請來的 GPU 節點完全處於 0% 閒置空燒！
            </div>
          `
        },
        {
          heading: "3. squeue 狀態與 Pending Reason Codes 完整排錯指南",
          bodyHtml: `
            <p>提交作業後，第一步就是執行 <code>squeue</code>（或格式化輸出 <code>squeue -o "%.10i %.20j %.8u %.4t %.10M %.6D %R"</code>）觀察作業狀態。常見狀態碼（ST）包含：<code>PD</code>（Pending 排隊中）、<code>R</code>（Running 執行中）、<code>CG</code>（Completing 正在清理結束）、<code>CD</code>（Completed 已完成）、<code>F</code>（Failed 失敗）。</p>
            <p>當作業長時間停在 <code>PD</code> 時，最後一欄 <code>NODELIST(REASON)</code> 會直接告訴你卡住的根因：</p>
            <div class="table-wrap">
              <table class="spec-table">
                <thead>
                  <tr>
                    <th>Pending Reason Code</th>
                    <th>底層含義</th>
                    <th>CloudOps 排查與解法</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><code>(Resources)</code></td>
                    <td>作業排在佇列最前面，但目前空閒的 GPU/節點數量還不夠滿足它的 Gang 需求</td>
                    <td>正常排隊現象。執行 <code>squeue --start -j &lt;jobid&gt;</code> 查看預估啟動時間，並用 <code>sinfo</code> 確認目前正在跑哪些大作業。</td>
                  </tr>
                  <tr>
                    <td><code>(Priority)</code></td>
                    <td>排隊隊伍前面有優先權更高（Fair-share 分數更高或更高 QOS）的作業正在等資源</td>
                    <td>檢查 <code>sprio -j &lt;jobid&gt;</code> 查看優先權分數組成，確認是否被高優先級隊伍插隊。</td>
                  </tr>
                  <tr>
                    <td><code>(ReqNodeNotAvail)</code></td>
                    <td><strong>高頻考點！</strong>作業要求的特定節點（或滿足資源條件的節點）目前不可用（處於 <code>drain</code>、<code>down</code>、<code>maint</code> 維護保留區，或 Soperator 正在隔離檢查）</td>
                    <td>立刻執行 <code>sinfo -R</code> 檢查有多少節點處於 <code>drain</code>/<code>down</code>，並用 <code>scontrol show reservation</code> 檢查是否有 <code>suspicious</code> 或維護預留佔住了節點。</td>
                  </tr>
                  <tr>
                    <td><code>(AssocGrpGRES)</code> / <code>(QOSMaxGRESPerUser)</code></td>
                    <td>使用者或所屬 Account 已達到 <code>slurmdbd</code> 設定的 GPU 配額上限</td>
                    <td>執行 <code>sacctmgr show assoc where user=&lt;user&gt;</code> 確認配額限制，等待自己的舊作業完成或請管理員調整 QOS。</td>
                  </tr>
                  <tr>
                    <td><code>(BadConstraints)</code></td>
                    <td>申請了叢集根本不存在的硬體組合（例如對 8 卡節點申請 <code>--gpus-per-node=16</code> 或拼錯 <code>--constraint</code>）</td>
                    <td>檢查 <code>scontrol show node</code> 確認實際 GRES 與 Features 名稱，修正 <code>#SBATCH</code> 腳本後重交。</td>
                  </tr>
                </tbody>
              </table>
            </div>
          `
        },
        {
          heading: "4. sinfo、sinfo -R 與 scontrol 節點診斷實戰",
          bodyHtml: `
            <p>要掌握整個叢集的健康全貌，<code>sinfo</code> 與 <code>scontrol</code> 是 CloudOps 每日必用的聽診器：</p>
            <pre class="terminal"><span class="t-dim"># 1. 查看各分區節點狀態分佈</span>
$ sinfo
PARTITION AVAIL  TIMELIMIT  NODES  STATE NODELIST
main*        up   infinite     12  alloc worker-[0-11]
main*        up   infinite      2   idle worker-[12-13]
main*        up   infinite      1   drng worker-14
main*        up   infinite      1  drain worker-15

<span class="t-dim"># 2. 最重要指令：列出所有異常節點的「下線原因 (Reason)」</span>
$ sinfo -R
REASON                                   USER      TIMESTAMP           NODELIST
[node_problem] DCGM diag failed          soperator 2026-04-10T03:12:44 worker-14
[hardware_problem] Xid 48 ECC error      soperator 2026-04-10T02:50:11 worker-15

<span class="t-dim"># 3. 檢視單一節點完整硬體拓撲、GRES 與狀態詳情</span>
$ scontrol show node worker-15

<span class="t-dim"># 4. 檢視特定作業的詳細資源配置、啟動時間與退出碼</span>
$ scontrol show job 48291</pre>
            <p>務必精確區分以下 <strong>Slurm 節點狀態碼</strong>：</p>
            <ul>
              <li><strong><code>idle</code>：</strong>完全空閒，隨時可接新作業。</li>
              <li><strong><code>alloc</code>：</strong>節點所有核心/GPU 已被完全分配給執行中的作業。</li>
              <li><strong><code>mix</code>：</strong>部分資源已分配，剩餘資源仍可供其他非獨佔作業使用。</li>
              <li><strong><code>drng</code>（DRAINING）：</strong>節點已被標記為準備下線，<strong>不再接受新作業，但正在運行的現有作業會繼續跑到自然結束</strong>。這是線上維護最安全的狀態。</li>
              <li><strong><code>drain</code>（DRAINED）：</strong>原本的作業已全部結束，節點目前完全清空且被隔離，等待診斷或維護。</li>
              <li><strong><code>down</code>：</strong>節點失聯或被強制標記為故障不可用，原本在上面的作業會被異常中止。</li>
              <li><strong><code>comp</code>（COMPLETING）：</strong>作業剛結束，<code>slurmd</code> 正在清理行程與執行 Epilog 腳本。如果某台節點卡在 <code>comp</code> 超過數分鐘，通常代表有僵屍 GPU 行程卡在核心態（Uninterruptible Sleep <code>D</code> state）或共享儲存掛載卡死。</li>
            </ul>
          `
        },
        {
          heading: "5. 線上多節點訓練運行期間的安全操作規範",
          bodyHtml: `
            <p>當一個橫跨 16 台 H200 節點的訓練正在線上跑第 40 小時，CloudOps 團隊執行任何維護或介入都必須遵守嚴格的安全準則：</p>
            <ol>
              <li><strong>永遠優先 Drain，絕不輕易 Down：</strong>需要對某台節點做維護或升級時，使用 <code>scontrol update NodeName=worker-14 State=DRAIN Reason="planned maintenance"</code>。節點會平滑進入 <code>drng</code>，讓線上訓練安穩跑到下一個 Checkpoint 或結束，絕不直接設成 <code>DOWN</code> 或在 K8s 端強制 <code>kubectl delete pod</code>。</li>
              <li><strong>需要中止作業時，先發訊號再強制取消：</strong>若必須提前釋放資源，先執行 <code>scancel --signal=SIGTERM &lt;jobid&gt;</code>（或 <code>--batch</code> 送給主腳本），給予訓練程式 2 至 5 分鐘寫出最終 Checkpoint；確認寫檔完成後若未自動退出，才執行無參數的 <code>scancel &lt;jobid&gt;</code>。</li>
              <li><strong>區分 Soperator 託管狀態與手動覆寫：</strong>在 Soperator 環境中，若看到節點被標記 <code>[hardware_problem]</code>，切勿手動執行 <code>scontrol update State=RESUME</code> 硬把壞節點拉回線上！這會繞過健康檢查，導致下一個多節點訓練立刻撞上同一張壞卡。</li>
              <li><strong>避免直接修改執行中作業依賴的 The Jail 套件：</strong>雖然 The Jail 讓環境同步非常方便，但千萬不要在大型訓練跑了一半時，在 Login Node 上直接 <code>pip install --upgrade torch</code> 覆蓋正在被 Worker 載入的共享函式庫；正式訓練應鎖定不可變的 Enroot 容器映像或獨立虛擬環境路徑。</li>
            </ol>
          `
        }
      ],
      examTraps: [
        "看到 <code>drng</code>（Draining）誤以為該節點上的作業已經被殺掉：<code>drng</code> 代表「只出不進」，現有作業仍在安全運行中，只有完全清空後才會變成 <code>drain</code>。",
        "遇到 <code>PD (ReqNodeNotAvail)</code> 時只會盲目等待：這個代碼通常意味著節點處於 <code>drain</code>/<code>down</code> 或被 <code>suspicious</code> / 維護 Reservation 鎖住，必須立刻用 <code>sinfo -R</code> 與 <code>scontrol show reservation</code> 追查。",
        "在 <code>sbatch</code> 腳本裡寫 <code>--nodes=4</code> 卻沒用 <code>srun</code> 啟動 <code>torchrun</code>，導致只有 Head Node 在算、其餘 3 台節點空轉。",
        "手動把 Soperator 標記為 <code>[hardware_problem]</code> 的節點強制 <code>RESUME</code>，導致壞卡重新汙染訓練叢集。"
      ],
      keyTakeaways: [
        "標準多節點訓練腳本由 <code>#SBATCH</code> 資源宣告、<code>MASTER_ADDR</code> 設定、NCCL InfiniBand 變數與 <code>srun</code> 啟動 <code>torchrun</code> 組成。",
        "<code>sbatch</code> 用於非同步正式批次作業；<code>srun</code> 用於互動除錯或在 <code>sbatch</code> 內跨節點啟動工作步。",
        "<code>squeue</code> 的 Pending Reason Codes（特別是 <code>Resources</code>、<code>Priority</code>、<code>ReqNodeNotAvail</code>）是排隊排錯的第一線線索。",
        "<code>sinfo -R</code> 是查看節點異常與 Soperator 自動修復原因（<code>[node_problem]</code> / <code>[hardware_problem]</code>）的最快指令。",
        "線上維運鐵律：維護用 <code>DRAIN</code>、停機先 <code>SIGTERM</code> 存檔、不覆蓋執行中的共享套件、不硬拉壞卡回線。"
      ]
    },
    {
      id: "m4_l5",
      num: "4.5",
      title: "LLM 推論引擎（vLLM）與 Ready-Made Inference Apps 深度課",
      estMinutes: 25,
      vizId: null,
      firstPrincipleHook: "為何同一張 H200 GPU 在處理 10,000 字文件摘要時「第一個字等了 3 秒，但後面吐字飛快」？而當並發用戶從 20 人增加到 80 人時，GPU 算力明明還有餘裕，延遲卻突然暴衝？解開 Prefill、Decode 與 KV Cache 的物理本質，就能徹底掌握 LLM 推論調優。",
      sections: [
        {
          heading: "1. LLM 推論的兩個物理階段：Prefill（計算受限）vs Decode（頻寬受限）",
          bodyHtml: `
            <p>自回歸（Autoregressive）大型語言模型生成回覆的過程，在硬體瓶頸上分為兩個性質完全相反的階段：</p>
            <div class="table-wrap">
              <table class="spec-table">
                <thead>
                  <tr>
                    <th>特性維度</th>
                    <th>Prefill 階段（提示詞處理）</th>
                    <th>Decode 階段（逐字生成）</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>執行內容</strong></td>
                    <td>將使用者輸入的整段 Prompt（例如 4,000 Tokens）一次性平行送入模型計算 Attention，並產出第 1 個輸出 Token 與整份 KV Cache。</td>
                    <td>每次只輸入剛生成的 1 個新 Token，從 HBM 讀取整個模型權重與累積的 KV Cache，算出下一個 Token，循環直到輸出 EOS。</td>
                  </tr>
                  <tr>
                    <td><strong>硬體物理瓶頸</strong></td>
                    <td><strong>Compute-Bound（計算受限）</strong>：大型矩陣乘矩陣（GEMM），能充分吃滿 GPU Tensor Cores 的 FLOPS 算力。</td>
                    <td><strong>Memory-Bandwidth-Bound（記憶體頻寬受限）</strong>：矩陣乘向量（GEMV），每吐出 1 個 Token 都要把 140 GB 權重從 HBM 搬進 SRAM 一次，Tensor Cores 大部分時間在等資料搬運！</td>
                  </tr>
                  <tr>
                    <td><strong>決定的核心指標</strong></td>
                    <td><strong>TTFT（Time To First Token）</strong>：使用者感受到的「開始回應速度」。</td>
                    <td><strong>TPOT（Time Per Output Token）</strong>與 <strong>Tokens/sec</strong>：使用者感受到的「打字流暢度」。</td>
                  </tr>
                  <tr>
                    <td><strong>為何 H200 推論大幅領先 H100</strong></td>
                    <td>兩者 FP8/BF16 算力相同，Prefill 速度接近。</td>
                    <td>H200 的 HBM3e 頻寬達 <strong>4.8 TB/s</strong>（H100 為 3.35 TB/s），加上 141 GB 超大容量可裝入更大 Batch Size，Decode 吞吐量顯著提升。</td>
                  </tr>
                </tbody>
              </table>
            </div>
          `
        },
        {
          heading: "2. KV Cache 記憶體數學與長上下文的顯存殺手",
          bodyHtml: `
            <p>為了避免 Decode 階段每生成一個新字就要把前面幾千個字的 Key（K）與 Value（V）向量全部重算一遍，推論引擎會把過去所有 Token 的 K 與 V 向量快取在 GPU HBM 裡，這就是 <strong>KV Cache</strong>。</p>
            <p>每個併發請求中，<strong>每 1 個 Token</strong> 消耗的 KV Cache 大小遵循精確公式：</p>
            <pre class="terminal">KV_Bytes_per_Token = 2 (K and V) × num_layers × num_kv_heads × head_dim × precision_bytes</pre>
            <p>以 <strong>Llama-3-70B（採用 GQA，80 層、8 個 KV Heads、head_dim=128、BF16 = 2 Bytes）</strong>為例：</p>
            <ul>
              <li>每個 Token 的 KV Cache 大小 = <code>2 × 80 × 8 × 128 × 2 = 327,680 Bytes ≈ 320 KB</code>。</li>
              <li>如果一個 RAG 請求的上下文長度為 <strong>32,768 Tokens（32K）</strong>，光是這「單一請求」的 KV Cache 就會吃掉 <strong>10.5 GB</strong> 顯存！</li>
              <li>假設你用 2 張 H200（共 282 GB HBM）跑 BF16 權重（佔 140 GB），剩餘約 120 GB 留給 KV Cache：這意味著系統最多只能同時容納約 <strong>11 個</strong> 32K 長上下文請求！第 12 個請求進來時，顯存已無空間，只能被迫排隊或觸發搶佔重算。</li>
            </ul>
            <p>這也是現代 LLM 廣泛採用 <strong>GQA（Grouped-Query Attention）</strong>、<strong>FP8 KV Cache 量化</strong>與 <strong>FP8 權重量化</strong>的核心工程原因：把更多寶貴的 HBM 空間釋放出來，換取更高的並發 Batch Size 與 Decode 吞吐量。</p>
          `
        },
        {
          heading: "3. vLLM 核心技術原理：PagedAttention 與 Continuous Batching",
          bodyHtml: `
            <p>在 vLLM 出現之前，傳統推論框架存在兩大嚴重浪費：第一，為每個請求預先配置一整塊「連續且按最大長度保留」的 KV Cache 顯存，導致高達 60% 至 80% 的顯存碎片浪費；第二，採用靜態批次（Static Batching），同一批裡 7 個短請求早已生成完畢，卻必須乾等第 8 個長請求吐完 2,000 個字才能釋放位置。</p>
            <p><strong>vLLM</strong> 透過兩項關鍵系統創新徹底改寫了開源 LLM 推論效率：</p>
            <ul>
              <li><strong>PagedAttention（分頁注意力機制）：</strong>借鏡作業系統的虛擬記憶體分頁（Paging）設計。vLLM 將每個請求的 KV Cache 切分成固定大小的小區塊（KV Blocks，例如每塊存 16 個 Tokens），這些區塊在實體 HBM 中不需要連續存放，由 Block Table 映射管理。這將顯存浪費壓低到 4% 以下，並順理成章開啟了 <strong>Automatic Prefix Caching（APC）</strong>：如果 100 個客服請求都共用同一段 3,000 字的 System Prompt，這段 Prompt 的 KV Blocks 在顯存裡只需計算並存放一份，所有請求直接共享指標，讓 TTFT 暴降數倍。</li>
              <li><strong>Continuous Batching（連續批次排程，又稱 Iteration-level Scheduling）：</strong>排程粒度從「整個請求」縮小到「每一個 Decode Iteration」。只要某個請求吐出結束符號（EOS），下一個微秒立刻把新進來的請求插進同一個批次接續運算，讓 GPU 頻寬與算力始終保持高水位。</li>
              <li><strong>Chunked Prefill（分塊預填充）：</strong>將超長 Prompt 切成小塊（例如每次處理 512 Tokens）與其他請求的 Decode 交錯執行，避免一個 64K 的超長 Prefill 獨佔 GPU 數秒，導致所有正在聊天的線上用戶同時感受到畫面卡頓。</li>
            </ul>
          `
        },
        {
          heading: "4. 在 Nebius 上部署推論服務：Ready-Made Apps vs Serverless Endpoints",
          bodyHtml: `
            <p>在 Nebius AI Cloud 上，你可以依控制權與流量特徵選擇兩種開箱即用的現代化推論路徑：</p>
            <ul>
              <li><strong>路徑 A：Managed Kubernetes + Ready-Made Inference Apps（vLLM / Marketplace Helm）：</strong>適合擁有專有微調權重、需要嚴格私網 VPC 隔離、或有穩定高流量需壓低單 Token 成本的團隊。以下為生產級 vLLM 啟動關鍵參數範例：
                <pre class="terminal"><span class="t-green">vllm serve</span> /models/llama-3-70b-instruct \
  --tensor-parallel-size 2 \              <span class="t-dim"># 單機 2 張 H200 透過 NVLink 切分權重</span>
  --gpu-memory-utilization 0.90 \         <span class="t-dim"># 預留 90% HBM 給權重與 PagedAttention KV Cache</span>
  --max-model-len 32768 \                 <span class="t-dim"># 限制最大上下文長度，防止單一極端請求塞爆顯存</span>
  --enable-prefix-caching \               <span class="t-dim"># 啟用 APC，大幅加速共用 System Prompt 的 RAG 請求</span>
  --enable-chunked-prefill \              <span class="t-dim"># 避免長 Prompt 阻塞線上 Decode 延遲</span>
  --quantization fp8 \                    <span class="t-dim"># 在 H100/H200 上啟用硬體 FP8，顯存減半且吞吐翻倍</span>
  --port 8000                             <span class="t-dim"># 暴露標準 OpenAI-Compatible API (/v1/chat/completions)</span></pre>
              </li>
              <li><strong>路徑 B：Nebius Serverless Inference Endpoints（AI Studio / Token Factory）：</strong>完全無須管理 Kubernetes Pod、vLLM 版本或 GPU 節點擴縮。只需取得 API Key，將既有 OpenAI SDK 的 <code>base_url</code> 指向 Nebius Endpoint 即可直接呼叫主流開源模型，平台自動承擔高可用與突發流量擴容。</li>
            </ul>
          `
        },
        {
          heading: "5. 推論可觀測性指標與延遲飆升實戰診斷",
          bodyHtml: `
            <p>部署推論服務後，只看傳統的「CPU 使用率」或「HTTP 200 狀態碼」毫無意義。AI CloudOps 必須在 Prometheus / Grafana 儀表板中重點監控 vLLM 暴露的專屬核心指標，並建立症狀到根因的反射地圖：</p>
            <div class="table-wrap">
              <table class="spec-table">
                <thead>
                  <tr>
                    <th>核心監控指標</th>
                    <th>正常健康特徵</th>
                    <th>異常飆升時的根因與修復動作</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>TTFT（首字延遲）</strong></td>
                    <td>短 Prompt &lt; 300 ms；長 Prompt 隨長度線性可控</td>
                    <td>若 <code>num_requests_waiting</code> 同時飆高，代表叢集飽和需 HPA 擴容副本；若等待佇列為 0 但 TTFT 很慢，檢查是否未開啟 <code>--enable-prefix-caching</code> 或輸入 Prompt 過長未啟用 Chunked Prefill。</td>
                  </tr>
                  <tr>
                    <td><strong>TPOT / ITL（每字生成延遲）</strong></td>
                    <td>&lt; 30–50 ms/token（超越人類閱讀速度）</td>
                    <td>若隨並發數上升而變慢，代表 Decode 階段已撞上 HBM 記憶體頻寬牆，或長請求 Prefill 搶佔了 Decode 算力（應啟用 Chunked Prefill 或調大 Tensor Parallelism 增加總頻寬）。</td>
                  </tr>
                  <tr>
                    <td><strong>KV Cache Usage (%)</strong></td>
                    <td>穩定維持在 60%–85% 之間</td>
                    <td><strong>危險訊號：一旦貼近 95%–100%！</strong>vLLM 會開始觸發 <strong>Preemption（搶佔驅逐）</strong>，把正在跑的請求 KV Cache 踢出顯存（Swap to CPU 或直接丟棄重算），導致 P99 延遲瞬間暴增 5 至 10 倍。解法：增加副本、啟用 FP8 KV Cache 或縮減 <code>max-model-len</code>。</td>
                  </tr>
                  <tr>
                    <td><strong>Prefix Cache Hit Rate</strong></td>
                    <td>RAG / Agent 系統通常應 &gt; 50%</td>
                    <td>命中率突降為 0% 代表前端應用程式在 System Prompt 開頭放了會動態變動的內容（例如時間戳記 <code>Current time: ...</code>），破壞了前綴完全匹配！應把動態資訊移至 Prompt 尾端。</td>
                  </tr>
                  <tr>
                    <td><strong>System Throughput (Tokens/s)</strong></td>
                    <td>隨並發提升呈次線性成長直至飽和</td>
                    <td>若吞吐量極低且 GPU Utilization 偏低，檢查是否並發 Batch Size 過小、網路 Ingress 限流，或 Tokenizer CPU 成為瓶頸。</td>
                  </tr>
                </tbody>
              </table>
            </div>
          `
        }
      ],
      examTraps: [
        "把 Prefill 與 Decode 的物理瓶頸記反：Prefill 是 <strong>Compute-Bound</strong>（決定 TTFT），Decode 是 <strong>Memory-Bandwidth-Bound</strong>（決定 TPOT）。",
        "以為 P99 延遲突然暴衝一定是網路問題：在 vLLM 中，最常見的 P99 延遲尖峰原因是 <strong>KV Cache Usage 衝破 95% 觸發 Preemption（請求被搶佔重算）</strong>。",
        "在 RAG 系統啟用了 Prefix Caching 卻毫無加速效果：檢查是否在 System Prompt 最開頭塞了動態變化的 Timestamp 或 User ID，導致前綴哈希每次都無法命中。",
        "在生產環境對單機 8 卡推論隨意設 <code>--tensor-parallel-size 8</code> 跑小模型（例如 8B）：過高的 TP 會增加不必要的跨卡 All-Reduce 延遲；小模型應改跑 8 個獨立的 TP=1 副本（Data Parallel Replicas）以獲得最高總吞吐。"
      ],
      keyTakeaways: [
        "LLM 推論分為 Prefill（計算受限，影響 TTFT）與 Decode（記憶體頻寬受限，影響 TPOT / Tokens/sec）兩階段。",
        "KV Cache 隨上下文長度與並發數線性成長，往往比模型權重更快塞爆 HBM 顯存。",
        "vLLM 靠 PagedAttention（消除顯存碎片 + 支援 Prefix Caching）與 Continuous Batching（Iteration 級排程）實現高吞吐推論。",
        "推論可觀測性必須緊盯 TTFT、TPOT、Waiting Queue、KV Cache Usage（防 Preemption）與 Prefix Cache Hit Rate。"
      ]
    },
    {
      id: "m4_l6",
      num: "4.6",
      title: "工作負載與儲存整合及端到端故障排查實戰",
      estMinutes: 25,
      vizId: null,
      firstPrincipleHook: "再頂級的 H200 與 3.2 Tbps InfiniBand，只要資料讀取跟不上（Data Starvation）、Checkpoint 寫入阻塞，或者 20 個推論副本同時啟動去拉 140 GB 模型，整座叢集就會瞬間癱瘓。最後一課，我們把儲存整合與 5 個真實生產事故串聯成一套端到端排查肌肉記憶。",
      sections: [
        {
          heading: "1. 四大儲存層與訓練/推論工作負載的精確整合模式",
          bodyHtml: `
            <p>Nebius AI Cloud 提供四種物理特性截然不同的儲存服務。雲端運維的核心能力之一，就是把每一份資料放在「延遲、吞吐量、共享性與成本」最匹配的儲存層，並透過正確介面掛載給工作負載：</p>
            <div class="table-wrap">
              <table class="spec-table">
                <thead>
                  <tr>
                    <th>儲存層級</th>
                    <th>核心物理特性</th>
                    <th>整合掛載方式（K8s / Soperator）</th>
                    <th>訓練與推論最佳用途</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Object Storage（S3 相容）</strong></td>
                    <td>近乎無限容量、最低單價、高聚合頻寬，但非原生 POSIX（不支援隨機就地覆寫、小檔列表慢）</td>
                    <td>應用程式內建 S3 SDK / Streaming DataLoader（如 MosaicML Streaming / WebDataset），或唯讀掛載</td>
                    <td>原始資料湖（TB–PB 級）、長期歸檔 Checkpoint、最終模型權重發布（Model Registry）</td>
                  </tr>
                  <tr>
                    <td><strong>Shared Filesystem（分散式 POSIX）</strong></td>
                    <td>多節點同時讀寫（ReadWriteMany）、標準 POSIX 語意、高吞吐量</td>
                    <td>K8s 透過 CSI Driver 建立 <code>RWX</code> PVC；Soperator 直接掛載為 <strong>The Jail</strong> 與 <code>jailSubMounts</code></td>
                    <td>The Jail 共享執行環境、多節點訓練程式碼、週期性分散式 Checkpoints、共享中型資料集與日誌</td>
                  </tr>
                  <tr>
                    <td><strong>Network SSD（區塊儲存）</strong></td>
                    <td>單節點掛載（ReadWriteOnce）、持久保存、穩定低延遲 IOPS</td>
                    <td>K8s <code>RWO</code> PVC / Compute VM 附加磁碟</td>
                    <td>VM 系統碟、<code>slurmctld</code> / <code>slurmdbd</code> 資料庫卷、單機開發環境磁碟</td>
                  </tr>
                  <tr>
                    <td><strong>Local NVMe（本地直連）</strong></td>
                    <td>極致低延遲、最高單機讀寫頻寬（數十 GB/s），但為 <strong>Ephemeral（節點銷毀即遺失）</strong></td>
                    <td>節點本地掛載（K8s HostPath / Local Volume 或 Soperator <code>/tmp</code> 暫存區）</td>
                    <td>訓練資料高速預取快取（Staging Cache）、Async Checkpoint 第一階段緩衝、vLLM 節點本地模型快取</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="callout red">
              <strong>千萬別踩的 I/O 雷區：</strong>把數百萬個幾 KB 的零碎圖片或文字小檔直接放進 Shared Filesystem 或透過 <code>s3fs</code> FUSE 掛載讓 PyTorch DataLoader 隨機讀取！這會引發嚴重的 Metadata 風暴，讓 GPU 利用率跌到 10% 以下。正確做法是先將小檔打包成大型分片（如 WebDataset <code>.tar</code>、Parquet 或 MDS 格式），再串流讀取或預拉至 Local NVMe。
            </div>
          `
        },
        {
          heading: "2. AI 工作負載五階段端到端資料流（5-Stage Data Flow）",
          bodyHtml: `
            <p>從原始資料進入雲端，到線上用戶收到 LLM 回覆，一套成熟的 Nebius 生產級資料管線依序流經五個階段：</p>
            <ol>
              <li><strong>Stage 1：資料匯入與前處理（Ingestion &amp; Tokenization）：</strong>將原始語料存入 <strong>Object Storage</strong>，透過 CPU 節點池執行去重、過濾與 Tokenize，輸出成大型連續二進位分片（如 <code>.bin</code> / Parquet）寫回 Object Storage。</li>
              <li><strong>Stage 2：高速暫存預載（Staging）：</strong>訓練作業啟動前（或背景 Prefetch），將當前 Epoch 所需分片從 Object Storage 批次拉取至各 GPU 節點的 <strong>Local NVMe</strong> 或高效能 <strong>Shared Filesystem</strong>，確保 DataLoader 永遠不讓 H200 挨餓。</li>
              <li><strong>Stage 3：分散式訓練與非同步存檔（Training &amp; Async Checkpointing）：</strong>GPU 透過 NVLink + InfiniBand 全速訓練；每 N 步將 Checkpoint 先寫進 CPU RAM / Local NVMe，再由背景執行緒持久化至 <strong>Shared Filesystem</strong>，並定期同步關鍵里程碑至 <strong>Object Storage</strong> 防止誤刪。</li>
              <li><strong>Stage 4：模型註冊與量化發布（Artifact Publishing）：</strong>訓練完成後，將最終合併好的 Safetensors 權重（含 Tokenizer 與 Config）加上版本標籤，發布至獨立的唯讀模型 Bucket（<strong>Object Storage</strong>）。</li>
              <li><strong>Stage 5：推論冷啟動最佳化（Inference Model Loading）：</strong>當 MK8s 上的 vLLM 擴容出 10 個新副本時，若 10 個 Pod 同時透過低速路徑從遠端拉取 140 GB 權重，冷啟動時間會長達數分鐘。最佳實務是利用 Nebius 高吞吐 Object Storage 多執行緒並行拉取工具（如 <code>s5cmd</code> / <code>hf_transfer</code>）配合 InitContainer 寫入節點 <strong>Local NVMe</strong>，或將常用模型直接放在只讀高速 <strong>Shared Filesystem</strong> 供多副本共享掛載。</li>
            </ol>
          `
        },
        {
          heading: "3. 生產事故實戰排查（案例 1 與 2）：訓練變慢與作業卡死排隊",
          bodyHtml: `
            <h4>案例 1：跨節點訓練吞吐量（Tokens/sec）比基準值驟降 65%</h4>
            <ul>
              <li><strong>故障症狀：</strong>同一套 4 節點（32x H200）訓練腳本，預期每秒處理 180,000 Tokens，實際上線後僅 60,000 Tokens/sec；Grafana 顯示 GPU Utilization 呈規律鋸齒狀（在 100% 與 5% 之間反覆跳動）。</li>
              <li><strong>排查步驟：</strong>
                <ol>
                  <li>區分「I/O 餓死」還是「網路通訊慢」：開啟 PyTorch Profiler 或觀察訓練日誌中的 <code>data_time</code> vs <code>step_time</code>。若 <code>data_time</code> 佔比極高，代表 DataLoader 讀取卡在儲存瓶頸（例如直接從未分片的 Object Storage 讀小檔）。</li>
                  <li>若計算本身不慢但 All-Reduce 耗時極長，立刻檢查作業日誌中的 <code>NCCL_DEBUG=INFO</code> 輸出。</li>
                  <li>結果在日誌中發現：<code>NCCL INFO NET/Socket : Using [0]eth0</code>，完全沒看到 <code>NET/IB</code>！</li>
                </ol>
              </li>
              <li><strong>根因與修復：</strong>容器啟動時遺漏了 InfiniBand RDMA 裝置掛載，或環境變數誤設了 <code>NCCL_IB_DISABLE=1</code>，導致 NCCL 靜默退回慢速 TCP/IP 乙太網。修正容器掛載與 <code>NCCL_IB_DISABLE=0</code> 並跑一次 <code>all_reduce_perf</code> 驗證頻寬恢復至 350+ GB/s 後，訓練吞吐立刻回到 180,000 Tokens/sec。</li>
            </ul>

            <h4>案例 2：16 節點訓練作業提交 2 小時仍卡在 <code>PD (ReqNodeNotAvail)</code></h4>
            <ul>
              <li><strong>故障症狀：</strong>叢集名義上有 16 台 GPU Worker，且目前沒有任何其他作業在跑，但 <code>squeue</code> 顯示作業一直卡在 <code>PD (ReqNodeNotAvail)</code>。</li>
              <li><strong>排查步驟：</strong>
                <ol>
                  <li>執行 <code>sinfo</code>：發現 14 台 <code>idle</code>，但 <code>worker-07</code> 顯示 <code>drain</code>、<code>worker-12</code> 顯示 <code>down*</code>。</li>
                  <li>執行 <code>sinfo -R</code>：顯示 <code>worker-07</code> 為 <code>[node_problem] NCCL check failed</code>（正在 <code>suspicious</code> reservation 中複檢），<code>worker-12</code> 為 <code>[hardware_problem] Xid 79 GPU fallen off bus</code>。</li>
                  <li>執行 <code>kubectl -n soperator get pods</code> 與 Nebius 節點池事件，確認 Soperator 已觸發對 <code>worker-12</code> 的實體節點替換流程。</li>
                </ol>
              </li>
              <li><strong>根因與修復：</strong>因為 Gang Scheduling 嚴格要求 16 台全部可用，少任何 1 台都無法啟動。短期緊急解法：若作業支援彈性配置，可先改以 <code>--nodes=14</code>（或 <code>--nodes=8</code>）啟動並調整 Gradient Accumulation Steps 維持相同 Global Batch Size；長期做法則是在建置叢集時預留 1 至 2 台 <strong>Spare / Buffer 節點</strong>（例如總計 18 台跑 16 節點作業），讓 Soperator 換機期間完全不影響主線訓練。</li>
            </ul>
          `
        },
        {
          heading: "4. 生產事故實戰排查（案例 3 與 4）：Checkpoint 超時崩潰與推論 P99 延遲飆升",
          bodyHtml: `
            <h4>案例 3：訓練每跑到第 1,000 步就發生 <code>NCCL Watchdog Timeout</code> 全體崩潰</h4>
            <ul>
              <li><strong>故障症狀：</strong>前 999 步完全正常，GPU 利用率穩定 95%，但每次觸發第 1,000 步 Checkpoint 存檔後約 10 分鐘，所有節點同時報 <code>ProcessGroupNCCL Watchdog caught collective operation timeout</code> 並退出。</li>
              <li><strong>排查步驟：</strong>
                <ol>
                  <li>檢查 <code>/mnt/checkpoints</code> 掛載點類型與儲存頻寬監控：發現所有 32 個 GPU Rank 都在同步寫入單一共享檔案，觸發了 Shared Filesystem 的寫入鎖競爭與 I/O 擁塞，耗時超過 12 分鐘。</li>
                  <li>檢查 PyTorch NCCL 預設逾時時間：預設 <code>TORCH_NCCL_TIMEOUT</code> 為 10 分鐘（600 秒）。Rank 0 還在慢慢寫 Checkpoint，其他已經寫完的 Rank 先進入第 1,001 步的 All-Reduce 等待，超過 10 分鐘即觸發 Watchdog 強制殺掉整個作業。</li>
                </ol>
              </li>
              <li><strong>根因與修復：</strong>改用 <strong>Distributed Asynchronous Checkpointing（PyTorch DCP）</strong>，讓各 Rank 先把分片寫入本地 CPU RAM / Local NVMe 後立即繼續訓練，背景再非同步寫入 Shared Filesystem；並視儲存吞吐量合理設定同步逾時上限。</li>
            </ul>

            <h4>案例 4：線上 vLLM 推論服務在尖峰時段 P99 TTFT 突然從 400ms 暴衝至 9 秒</h4>
            <ul>
              <li><strong>故障症狀：</strong>白天流量上升 30% 後，平均延遲（P50）看似正常，但 P99 TTFT 瞬間飆升至 9 秒，部分客戶端出現 Gateway Timeout。</li>
              <li><strong>排查步驟：</strong>
                <ol>
                  <li>打開 Grafana vLLM 面板：發現 <code>vllm:gpu_cache_usage_perc</code> 長時間釘死在 <strong>99.8%</strong>，且 <code>vllm:num_preemptions_total</code> 曲線陡峭上升！</li>
                  <li>進一步檢查請求長度分佈，發現有少數 API 呼叫方突然送入超過 24K Tokens 的超長文件，單次就吃掉大量 KV Cache Blocks。</li>
                </ol>
              </li>
              <li><strong>根因與修復：</strong>KV Cache 耗盡引發反覆 Preemption（把進行中請求踢出顯存再重新 Prefill），造成雪崩式尾延遲。立即解法：透過 HPA 水平擴充 vLLM 副本數、開啟 <code>--enable-chunked-prefill</code> 與 <code>--enable-prefix-caching</code>，並在 API Gateway 層對超長 Context 請求設定合理限流或路由至獨立的長上下文專用節點池。</li>
            </ul>
          `
        },
        {
          heading: "5. 生產事故實戰排查（案例 5）：單點硬體靜默劣化（Straggler Node）與總結檢查表",
          bodyHtml: `
            <h4>案例 5：8 節點訓練速度突然掉一半，但沒有任何節點報錯或當機</h4>
            <ul>
              <li><strong>故障症狀：</strong>作業沒有 Crash，NCCL 也確實走 InfiniBand，但 Step Time 從 1.2 秒突然拉長到 2.5 秒。觀察 Grafana 發現：7 台節點的 GPU Power 與 SM Utilization 下降且呈現同步停頓，唯有 <code>worker-03</code> 的 GPU 溫度異常高（86°C）且時脈（SM Clock）持續降頻。</li>
              <li><strong>排查步驟：</strong>
                <ol>
                  <li>在 <code>worker-03</code> 上檢查 DCGM 指標（<code>DCGM_FI_DEV_CLOCK_THROTTLE_REASONS</code>）或執行 <code>nvidia-smi -q -d PERFORMANCE,ECC</code>：確認該節點 GPU 4 因散熱異常觸發硬體 <strong>Thermal Throttling</strong>（降頻保護），或出現大量 Correctable ECC Errors 拖慢記憶體存取。</li>
                  <li>因為分散式訓練是同步的，整座 64-GPU 叢集每一步都必須等最慢的那 1 張降頻卡（<strong>Straggler</strong>）算完才能執行 All-Reduce。</li>
                </ol>
              </li>
              <li><strong>根因與修復：</strong>將 <code>worker-03</code> 設為 <code>DRAIN</code> 並觸發 Soperator Active Health Check，驗證異常後由平台隔離替換；同時確保訓練框架設定定期存檔並從最新 Checkpoint 在健康節點上恢復訓練。</li>
            </ul>
            <div class="callout cyan">
              <strong>AI CloudOps 端到端排查四層檢查清單（考場速查口訣）：</strong><br>
              1. <strong>排程層：</strong>先看作業跑起來了沒（<code>squeue</code> / <code>kubectl describe pod</code> / <code>sinfo -R</code>）。<br>
              2. <strong>硬體與網路層：</strong>再看卡與網路對不對（<code>nvidia-smi</code>、DCGM Xid/ECC/Throttling、<code>NCCL_DEBUG=INFO</code> 確認 <code>NET/IB</code>）。<br>
              3. <strong>儲存與資料層：</strong>再看 GPU 有沒有被 I/O 餓死或被 Checkpoint 卡死（DataLoader 時間、Shared FS 吞吐、Local NVMe 快取）。<br>
              4. <strong>應用與記憶體層：</strong>最後看框架瓶頸（訓練看 3D 平行拓撲與 OOM；推論看 vLLM KV Cache Usage、Preemptions 與 Prefix Cache Hit Rate）。
            </div>
          `
        }
      ],
      examTraps: [
        "看到 GPU Utilization 很低就立刻加買更多 GPU：GPU 利用率低通常是 DataLoader 讀取小檔造成 I/O 瓶頸、NCCL 退回 TCP/IP 或單一 Straggler 節點拖慢全場，盲目加卡只會浪費更多預算。",
        "直接把數百萬個小檔放在 Object Storage 透過 FUSE 掛載訓練：應打包成大型連續分片（WebDataset / Parquet）並配合串流或 Local NVMe 快取。",
        "忽略多副本推論的冷啟動風暴（Thundering Herd）：10 個 vLLM Pod 同時從遠端慢速下載 140 GB 模型會拖垮擴容速度，應善用並行拉取至 Local NVMe 或高速唯讀 Shared Filesystem。",
        "沒有為大型 Soperator 訓練叢集預留 Spare 緩衝節點：當 16 台節點跑 16 節點 Gang Job 時，任何 1 張卡進入 Soperator 自動修復都會讓整個訓練陷入 <code>PD (ReqNodeNotAvail)</code> 停擺。"
      ],
      keyTakeaways: [
        "四大儲存各有明確職責：Object Storage（長期歸檔與模型庫）、Shared Filesystem（The Jail 與多節點 Checkpoint）、Network SSD（系統與資料庫卷）、Local NVMe（高速暫存快取）。",
        "AI 完整資料流涵蓋 Ingestion -> Staging -> Async Checkpointing -> Model Registry -> Fast Inference Loading 五個階段。",
        "訓練慢必查三大主因：NCCL 退回 TCP/IP、DataLoader 小檔 I/O 餓死、單點 Straggler 節點降頻或硬體劣化。",
        "訓練週期性崩潰（Watchdog Timeout）常源於同步 Checkpoint 寫入阻塞；推論 P99 延遲飆升常源於 KV Cache 滿載觸發 Preemption。"
      ]
    }
  ]
};
