window.COURSE_MODULES = window.COURSE_MODULES || {};
window.COURSE_MODULES.m0 = {
  id: "m0",
  title: "Module 0: 物理、硬體與雲端地基",
  weight: "必讀地基",
  summary: "專為零硬體、零程式背景學習者設計的第一性原理完整教材。從電晶體與矩陣乘法出發，完整打通 GPU 平行運算、記憶體階梯與儲存物理、Linux 作業系統實戰、TCP/IP 與 InfiniBand RDMA 網路、虛擬化與容器解剖、Kubernetes 控制平面與 YAML，以及 AI CloudOps 維運與 NCO-201 考場思維。",
  lessons: [
    {
      id: "m0_l1",
      num: "0.1",
      title: "從電晶體、時脈到 GPU 平行架構",
      estMinutes: 25,
      vizId: "cpu_gpu",
      firstPrincipleHook: "一顆頂級伺服器 CPU 的價格約數千美元，而一片 NVIDIA H100 GPU 卻要價三萬美元以上，且現代大型語言模型（LLM）若沒有 GPU 幾乎無法訓練。這源於硬體結構差異，背後是矽晶片面積分配與矩陣乘法物理結構決定的必然結果。",
      sections: [
        {
          heading: "1. 電晶體、二進位與時脈：電腦到底在「算」什麼？",
          bodyHtml: `<p>要真正理解 AI 雲端基礎設施，必須先放下「電腦很聰明」的神秘感。從物理層面來看，現代電腦的核心只做一件事：以極快的速度開關數百億個微小的電子開關。這個開關叫做<strong>電晶體（Transistor）</strong>。</p>
<p>電晶體只有兩種穩定狀態：通電代表 <code>1</code>，斷電代表 <code>0</code>。這一個最小單位稱為 <strong>1 Bit（位元）</strong>。單一一個 0 或 1 能表達的資訊太少，因此工程界把 8 個 Bits 捆綁成一組，稱為 <strong>1 Byte（位元組）</strong>。1 Byte 可以表示 <code>2^8 = 256</code> 種不同狀態（從 0 到 255），剛好足夠表示一個英文字母、標點符號，或是一個低精度的 AI 權重數值。</p>
<div class="table-wrap"><table class="spec-table"><thead><tr><th>容量單位</th><th>縮寫</th><th>精確換算概念</th><th>直覺類比</th></tr></thead><tbody><tr><td>Bit（位元）</td><td>b</td><td>最小單位（0 或 1），網路頻寬常用 bps</td><td>一盞燈的開或關</td></tr><tr><td>Byte（位元組）</td><td>B</td><td>1 Byte = 8 Bits，檔案與記憶體容量用 B</td><td>一個英文字母（如 "A"）</td></tr><tr><td>Kilobyte / Megabyte</td><td>KB / MB</td><td>1 MB ≈ 1,000 KB ≈ 100 萬 Bytes</td><td>一張高畫質相片約 3 MB</td></tr><tr><td>Gigabyte</td><td>GB</td><td>1 GB ≈ 1,000 MB ≈ 10 億 Bytes</td><td>一部高畫質電影約 4 GB；單卡 H100 顯存為 80 GB</td></tr><tr><td>Terabyte</td><td>TB</td><td>1 TB ≈ 1,000 GB ≈ 1 兆 Bytes</td><td>一個大型 AI 訓練資料集常達數十至數百 TB</td></tr></tbody></table></div>
<div class="callout"><strong>新手極易混淆的單位陷阱（b vs B）：</strong>小寫 <code>b</code> 是 Bit，大寫 <code>B</code> 是 Byte，兩者相差整整 <strong>8 倍</strong>！當網路規格寫「400 Gbps（Gigabits per second）」時，換算成每秒能傳輸的檔案大小，必須除以 8，也就是 <code>400 / 8 = 50 GB/s</code>。往後計算資料傳輸與 GPU 飢餓時間時，務必先統一單位。</div>
<p>那麼，電腦怎麼知道「什麼時候」要切換開關、執行下一步計算？靠的是<strong>時脈（Clock Speed）</strong>。你可以把時脈想像成樂團的節拍器，單位是赫茲（Hz）。一顆標示 <strong>3.5 GHz</strong> 的處理器，代表這個節拍器每秒敲擊 <strong>35 億次（3.5 × 10^9 次）</strong>。每一次敲擊（一個 Clock Cycle），電晶體就同步切換一次狀態，完成一步基本運算。</p>
<p>過去二十年裡，人類把時脈從 1 GHz 推升到約 4 至 5 GHz 後，撞上了物理極限（稱為「功耗牆」）：時脈越高，晶片發熱量呈指數級暴增，超過 5 GHz 幾乎會直接燒毀矽晶片。既然單一核心沒辦法再「跑得更快」，硬體工程師唯一的出路就是<strong>把更多核心塞進同一片晶片，讓它們同時分工（平行運算）</strong>。這正是 CPU 與 GPU 走向分岔路的起點。</p>`
        },
        {
          heading: "2. CPU vs GPU：晶片面積的豪賭（延遲導向 vs 吞吐量導向）",
          bodyHtml: `<p>無論是 CPU 還是 GPU，晶片製造商手上的「土地面積（矽晶圓面積）」都是有限的。CPU 與 GPU 的根本差異，在於它們如何分配這塊昂貴土地上的建築物。一顆處理器內部主要由三種單元組成：</p>
<ul><li><strong>控制單元（Control Unit）</strong>：負責解讀複雜指令、做「如果 A 就做 B，否則做 C」的邏輯分支預測（Branch Prediction）。</li><li><strong>快取記憶體（Cache，L1/L2/L3）</strong>：距離運算核心最近、速度最快的超小倉庫，用來存放馬上要用的資料，避免核心苦等主記憶體。</li><li><strong>算術邏輯單元（ALU）</strong>：真正動手做加減乘除的計算器。</li></ul>
<p><strong>CPU（中央處理器）是「低延遲（Latency-Oriented）」設計</strong>：它把超過 70% 的晶片面積都投資在龐大的控制單元與巨量快取記憶體上，只留一小塊面積放 8 到 128 個功能極強的 ALU。這就像聘請 <strong>16 位頂尖的物理學教授</strong>：每個人都能處理極度複雜、充滿突發邏輯轉折的任務（例如管理作業系統、處理網路封包、執行資料庫交易），而且單一任務反應速度極快。</p>
<p><strong>GPU（圖形處理器）是「高吞吐量（Throughput-Oriented）」設計</strong>：它反其道而行，把控制單元與快取記憶體大幅縮小，把將近 80% 的晶片面積全部塞滿數千甚至上萬個構造簡單的運算核心。這就像在體育場裡安排 <strong>16,000 名小學生</strong>：你不能叫他們處理複雜的作業系統邏輯，但如果你發給每人一張簡單的乘法練習紙，讓他們同時計算，一秒鐘內完成的總計算量將徹底碾壓 16 位教授。</p>
<p>在 NVIDIA 的現代 GPU 架構中，這些龐大的核心並會整理成規則陣列，亦即有嚴密組織：</p>
<ul><li><strong>SM（Streaming Multiprocessor，串流多處理器）</strong>：GPU 內部的「軍團」單位。一片 H100 GPU 內建 132 個 SM，每個 SM 共享一小塊超高速記憶體（Shared Memory）與排程器。</li><li><strong>CUDA Cores（通用平行核心）</strong>：每個 SM 內含大量 CUDA Core（H100 總計 16,896 個），負責一般的單一數值平行加減乘除運算。</li><li><strong>Tensor Cores（張量核心）</strong>：現代 AI 算力的真正心臟（H100 內建 528 個第四代 Tensor Core）。普通 CUDA Core 一個時脈只能算「兩個數字相乘」，而 Tensor Core 一個時脈可以直接算完「整個小矩陣的相乘與累加」，專為深度學習量身打造。</li></ul>`
        },
        {
          heading: "3. 為什麼 AI 非 GPU 不可？矩陣乘法（GEMM）與 Tensor Cores",
          bodyHtml: `<p>許多非本科背景的學習者聽過「神經網路（Neural Network）」與「權重（Weights）」，卻不知道 GPU 在訓練或推論時到底在算什麼。揭開數學面紗，現代大型語言模型（如 Llama 3、GPT、DeepSeek）超過 90% 的計算時間，都在重複執行同一種極度單調的數學運算：<strong>通用矩陣乘法（GEMM，General Matrix Multiply）</strong>。</p>
<p>什麼是矩陣？就是一張填滿數字的二維表格。當你輸入一句話給 AI 模型，文字會被轉換成一排數字（輸入向量 / 矩陣 A）；而模型大腦裡儲存的知識，就是由數十億個數字組成的巨大表格（權重矩陣 B）。模型要產生下一個字，必須把矩陣 A 的每一「列（Row）」與矩陣 B 的每一「行（Column）」對應相乘再相加。</p>
<div class="terminal"><span class="t-dim"># 最小規模的 2x2 矩陣乘法（GEMM）直覺範例：</span>
矩陣 A (輸入資料)        矩陣 B (模型權重)        結果矩陣 C (輸出特徵)
[ 2,  3 ]        ×      [ 1,  4 ]        =      [ 2×1 + 3×5,  2×4 + 3×6 ]  =  [ 17, 26 ]
[ 4,  1 ]               [ 5,  6 ]               [ 4×1 + 1×5,  4×4 + 1×6 ]     [  9, 22 ]

<span class="t-cyan"># 關鍵洞察：</span>
結果矩陣 C 裡面的四個格子（17、26、9、22），彼此之間「完全沒有先後依賴關係」！
格子的計算不需要等上一個格子算完。
在真實 LLM 中，這規模遠大於 2x2，實際達到 8,192 × 8,192 的巨大矩陣，一次就有 6,700 萬個獨立格子要算！</div>
<p>正是因為矩陣乘法裡數千萬個格子<strong>完全獨立、沒有複雜的 if/else 邏輯判斷</strong>，它成了 GPU 平行架構的天作之合。CPU 必須把這幾千萬個格子排成少數隊伍慢慢算；GPU 則把整個矩陣切成小塊，一口氣派發給上百個 SM 與上萬個核心同時計算，再交由 Tensor Core 在單一時脈內完成一整塊 <code>D = A × B + C</code> 的乘加運算（Fused Multiply-Add）。這就是為什麼在 AI 任務上，單片 H100 的算力可以輕鬆超越數十顆頂級 CPU 的總和。</p>`
        },
        {
          heading: "4. 數值精度與 VRAM 記憶體數學：7B、70B、405B 模型怎麼算？",
          bodyHtml: `<p>在 CloudOps 實務與 NCO-201 考試中，你經常必須快速判斷：「客戶要部署一個 70B 參數的模型，需要幾張 80GB H100？如果是要做完整微調（Full Fine-Tuning）又需要幾張？」要答對這類問題，不能靠猜，必須掌握<strong>數值精度（Precision）</strong>與 <strong>VRAM（顯存）估算公式</strong>。</p>
<p>AI 模型裡的每一個參數（Parameter）都是一個帶小數點的數字（浮點數）。我們用越多位元（Bits）來記錄這個小數點，數字就越精確，但佔用的顯存空間越大、計算也越慢。以下是 AI 工程界最常見的五種精度格式：</p>
<div class="table-wrap"><table class="spec-table"><thead><tr><th>精度格式</th><th>位元數</th><th>每參數佔用空間</th><th>動態範圍與特性</th><th>主要應用場景</th></tr></thead><tbody><tr><td><strong>FP32</strong>（單精度）</td><td>32-bit</td><td>4 Bytes</td><td>極高精度、數值最穩定，但佔空間且算力吞吐低</td><td>訓練時的 Master Weights（主權重備份）與科學計算</td></tr><tr><td><strong>FP16</strong>（半精度）</td><td>16-bit</td><td>2 Bytes</td><td>空間減半、速度快，但指數範圍窄，訓練易出現數值溢位（NaN）</td><td>推論（Inference）、舊世代 GPU 混合精度訓練</td></tr><tr><td><strong>BF16</strong>（Brain Float 16）</td><td>16-bit</td><td>2 Bytes</td><td>保留與 FP32 相同的超大動態範圍，僅犧牲些微尾數精度，訓練極穩</td><td>現代 LLM（H100/H200/B200）訓練與推論的黃金標準</td></tr><tr><td><strong>FP8</strong>（8 位元浮點）</td><td>8-bit</td><td>1 Byte</td><td>H100/H200/B200 原生硬體支援，吞吐量再翻倍</td><td>大規模高效推論與前沿混合精度訓練</td></tr><tr><td><strong>INT4</strong>（4 位元整數量化）</td><td>4-bit</td><td>0.5 Bytes</td><td>極度壓縮體積，精度略有損耗</td><td>低成本推論、邊緣部署或單卡塞入大模型</td></tr></tbody></table></div>
<p>理解了每個參數佔幾 Bytes 之後，我們來一步步計算真實模型的 VRAM 需求。請務必區分<strong>推論（Inference，只讀取不更新權重）</strong>與<strong>完整訓練（Full Training，需要更新權重）</strong>的天壤之別：</p>
<p><strong>一、推論（Inference）顯存估算公式：</strong><br><code>推論 VRAM ≈ (參數量 × 每參數 Bytes) × 1.2</code>（多出的 20% 至 30% 用於存放對話上下文的 KV Cache 與系統啟動開銷；若高併發長上下文，KV Cache 甚至會吃掉更多顯存）。</p>
<ul><li><strong>7B 模型（70 億參數）使用 BF16（2 Bytes）</strong>：純權重為 <code>7 × 2 = 14 GB</code>，加上 KV Cache 與開銷約需 <strong>17 至 20 GB</strong>。一張 48GB L40S 就能輕鬆跑起來。</li><li><strong>70B 模型（700 億參數）使用 BF16（2 Bytes）</strong>：純權重為 <code>70 × 2 = 140 GB</code>，加上開銷約需 <strong>165 至 180 GB</strong>。單張 80GB H100 絕對放不下（會直接觸發 CUDA OOM 錯誤），必須使用 <strong>2 張 H100（160GB 略緊，通常開 4 張）</strong>或 <strong>2 張 141GB H200</strong>；若改用 FP8（1 Byte），純權重降至 70 GB，加上少量上下文就有機會塞進單張 H200（141GB）。</li><li><strong>405B 模型（4,050 億參數）使用 BF16（2 Bytes）</strong>：純權重高達 <code>405 × 2 = 810 GB</code>，加上 KV Cache 超過 <strong>950 GB</strong>。單台 8×H100 節點總顯存僅 <code>8 × 80 = 640 GB</code>，放不下！必須使用單台 <strong>8×H200（1,128 GB）</strong>或跨兩台 8×H100 節點做張量 / 管線平行。</li></ul>
<p><strong>二、完整訓練（Full Training，以最常見的 AdamW 混合精度為例）顯存估算公式：</strong><br>訓練時 GPU 不能只存權重，還必須同時在顯存裡維護四樣東西：</p>
<ul><li>模型權重（BF16）：<strong>2 Bytes / 參數</strong></li><li>反向傳播算出的梯度（Gradients，BF16）：<strong>2 Bytes / 參數</strong></li><li>AdamW 優化器狀態（FP32 主權重 4B + 一階動量 4B + 二階變異數 4B）：<strong>12 Bytes / 參數</strong></li></ul>
<p>合計單是「靜態模型狀態」就需要 <strong>16 Bytes / 參數</strong>（還沒算訓練批次產生的中間激活值 Activations！）。因此，完整訓練一個 <strong>70B 模型</strong>，僅模型狀態就需要 <code>70 × 16 = 1,120 GB</code> 顯存，加上 Activations 動輒超過 1.4 TB，這就是為什麼訓練大型模型必須動用多台 8-GPU 伺服器組成叢集，並搭配分散式訓練策略（如 ZeRO / FSDP）。</p>`
        },
        {
          heading: "5. NVIDIA AI 晶片家族規格與軟體堆疊（Driver → CUDA → cuDNN → PyTorch）",
          bodyHtml: `<p>在 Nebius AI Cloud 等專業 AI 雲端平台上，你會頻繁看到以下四款主力 NVIDIA 資料中心 GPU。看懂它們的顯存類型、封裝形態與定位，是雲端選型的第一步：</p>
<div class="table-wrap"><table class="spec-table"><thead><tr><th>GPU 型號</th><th>架構</th><th>顯存容量與類型</th><th>顯存頻寬</th><th>封裝與互連</th><th>典型定位</th></tr></thead><tbody><tr><td><strong>L40S</strong></td><td>Ada Lovelace</td><td>48 GB GDDR6</td><td>864 GB/s</td><td>PCIe Gen4（無 NVLink）</td><td>中小模型推論、影像生成、視覺與高性價比微調</td></tr><tr><td><strong>H100 SXM5</strong></td><td>Hopper</td><td>80 GB HBM3</td><td>3.35 TB/s</td><td>SXM5 + NVLink 900 GB/s</td><td>企業級大模型訓練與高併發推論主力</td></tr><tr><td><strong>H200 SXM5</strong></td><td>Hopper</td><td>141 GB HBM3e</td><td>4.8 TB/s</td><td>SXM5 + NVLink 900 GB/s</td><td>顯存受限型超大 LLM 推論與訓練（容量 +76%、頻寬 +43%）</td></tr><tr><td><strong>B200</strong></td><td>Blackwell</td><td>192 GB HBM3e</td><td>8.0 TB/s</td><td>SXM6 + NVLink 1.8 TB/s</td><td>新一代兆級參數模型訓練與超低延遲 FP4/FP8 推論</td></tr></tbody></table></div>
<p>表格中有兩個極重要的硬體名詞：<strong>PCIe</strong> 與 <strong>SXM</strong>。PCIe 就像桌機插顯卡的標準插槽，供電與晶片間通訊速度較受限；<strong>SXM</strong> 則是資料中心專用的高密度模組插座，直接焊在特製主機板（HGX 載板）上，允許更高功耗（700W 至 1000W+）並內建超高速的 <strong>NVLink / NVSwitch</strong> 橋接，讓同一台伺服器裡的 8 張 GPU 能以每秒數百 GB 的速度互通資料。</p>
<p>最後，硬體本身只是一塊不會說話的矽片，必須透過嚴格的四層軟體堆疊才能讓 AI 程式碼跑起來：</p>
<div class="terminal"><span class="t-gold">[ 第 4 層：AI 框架與應用層 ]</span>  PyTorch / TensorFlow / vLLM / SGLang
         ↓  (研究員寫的 Python 程式碼，呼叫底層算子)
<span class="t-cyan">[ 第 3 層：深度學習加速函式庫 ]</span>  cuDNN (神經網路算子) / cuBLAS (矩陣乘法) / NCCL (多卡通訊)
         ↓  (高度最佳化的 GPU 運算積木)
<span class="t-green">[ 第 2 層：平行運算平台 ]</span>        CUDA Toolkit (Runtime 與編譯器，通常包在容器映像內)
         ↓  (透過系統呼叫溝通作業系統核心)
<span class="t-dim">[ 第 1 層：硬體驅動程式 ]</span>        NVIDIA GPU Driver (安裝在主機 Linux Kernel 層，直接控制實體晶片)</div>
<div class="callout cyan"><strong>CloudOps 維運黃金法則（Driver vs CUDA）：</strong>NVIDIA GPU Driver 裝在「實體主機（Host / Worker Node）」的作業系統核心裡，而 CUDA Toolkit 與 PyTorch 裝在「容器（Container）」裡面。Driver 必須<strong>大於或等於</strong>容器內 CUDA 所需的最低版本（向下相容），一旦主機 Driver 版本太舊而容器要求新版 CUDA，Pod 啟動就會立刻報錯失敗。</div>`
        }
      ],
      examTraps: [
        "把位元（b）與位元組（B）混用：看到 400 Gbps 網路誤以為每秒能傳 400 GB 檔案，實際上必須除以 8，等於 50 GB/s。",
        "用推論公式去估計訓練顯存：以為 70B 模型 BF16 佔 140 GB，買 2 張 H100（160 GB）就能做完整訓練。實際上完整訓練需計入梯度與 AdamW 優化器狀態（約 16 Bytes/參數），70B 至少需 1.1 TB 以上顯存。",
        "混淆 L40S（PCIe、無 NVLink、GDDR6）與 H100/H200 SXM（HBM3/3e + NVLink）：多卡大模型訓練若誤選無 NVLink 的 PCIe 卡，卡間同步會成為嚴重瓶頸。",
        "誤以為更新容器裡的 PyTorch 就能解決主機端 NVIDIA Driver 過舊的問題：Driver 屬於主機核心層，與容器內的 CUDA Toolkit 分屬不同層級。"
      ],
      keyTakeaways: [
        "CPU 以龐大控制單元與快取換取低延遲（適合複雜邏輯）；GPU 以大量 SM、CUDA Core 與 Tensor Core 換取極高吞吐量（專攻平行矩陣乘法 GEMM）。",
        "數值精度直接決定顯存佔用與算力速度：FP32=4B、BF16/FP16=2B、FP8=1B、INT4=0.5B；BF16 因具備與 FP32 相同的動態範圍，是現代訓練標準。",
        "快速心算：推論顯存 ≈ 參數量 × 精度位元組 × 1.2（含 KV Cache）；AdamW 混合精度完整訓練 ≈ 參數量 × 16 Bytes（不含 Activations）。",
        "H200（141GB HBM3e, 4.8 TB/s）大幅緩解了記憶體頻寬與容量瓶頸，特別適合記憶體受限的超大型 LLM 推論與訓練。",
        "GPU 軟體堆疊由下而上為 Driver（主機層）→ CUDA → cuDNN/NCCL → PyTorch（容器層），主機 Driver 版本必須相容於容器 CUDA 版本。"
      ]
    },
    {
      id: "m0_l2",
      num: "0.2",
      title: "記憶體階梯、儲存三分類與 GPU 飢餓原理",
      estMinutes: 25,
      vizId: "mem_pipe",
      firstPrincipleHook: "租用一台 8×H100 伺服器每小時花費數十美元，但真實世界裡有超過一半的團隊讓昂貴的 GPU 有 70% 的時間在發呆空轉。罪魁禍首通常問題通常不在 GPU 硬體，主因是資料從硬碟送到 GPU 顯存的這條「供應鏈」嚴重塞車。",
      sections: [
        {
          heading: "1. 記憶體階梯（Memory Hierarchy）：速度、容量與價格的物理三角",
          bodyHtml: `<p>在電腦硬體物理中，存在一條無法打破的鐵律：<strong>越快、離運算核心越近的記憶體，造價就越昂貴、容量就越小；容量越大、越便宜的儲存空間，速度就越慢、延遲就越高。</strong></p>
<p>為了同時擁有「超快計算速度」與「超大資料容量」，電腦系統設計了一座由快到慢、由小到大的<strong>記憶體階梯（Memory Hierarchy）</strong>。請仔細觀察下表中的<strong>頻寬（每秒能送多少資料）</strong>與<strong>延遲（發起請求到拿到第一個位元組要等多久）</strong>，感受它們之間高達百萬倍的鴻溝：</p>
<div class="table-wrap"><table class="spec-table"><thead><tr><th>儲存層級</th><th>典型容量</th><th>典型頻寬（吞吐量）</th><th>典型延遲（Latency）</th><th>人類時間尺度類比（假設 L1 = 1 秒）</th></tr></thead><tbody><tr><td><strong>1. GPU L1 / L2 Cache</strong></td><td>數十 MB</td><td>10 至 30+ TB/s</td><td>約 1 至 30 ns（奈秒）</td><td>1 秒（就在書桌正前方）</td></tr><tr><td><strong>2. HBM3 / HBM3e VRAM</strong></td><td>80 至 192 GB / 卡</td><td>3.35 至 8.0 TB/s</td><td>約 100 至 300 ns</td><td>約 2 分鐘（伸手拿書架上的書）</td></tr><tr><td><strong>3. 系統主記憶體 DDR5 RAM</strong></td><td>512 GB 至 2 TB / 機</td><td>200 至 500 GB/s</td><td>約 100 ns（經 PCIe 送至 GPU 約數 µs）</td><td>約 5 分鐘至半小時</td></tr><tr><td><strong>4. 本機 NVMe SSD</strong></td><td>數 TB 至數十 TB</td><td>3 至 7 GB/s / 碟</td><td>約 20 至 100 µs（微秒）</td><td>約 1 天（去隔壁街區倉庫拿）</td></tr><tr><td><strong>5. 網路區塊儲存（Network Block）</strong></td><td>數十 GB 至數十 TB</td><td>0.5 至 4 GB/s</td><td>約 0.5 至 2 ms（毫秒）</td><td>約 1 至 2 週（快遞隔週送達）</td></tr><tr><td><strong>6. 高效能共享檔案系統（Shared FS）</strong></td><td>數 TB 至數 PB</td><td>聚合可達數十至數百 GB/s</td><td>約 1 至 5 ms</td><td>約數週（但有超高吞吐多線道貨櫃車）</td></tr><tr><td><strong>7. 物件儲存（Object Storage / S3）</strong></td><td>近乎無限（EB 級）</td><td>高併發聚合極高，單流較慢</td><td>約 20 至 100 ms（首字節延遲）</td><td>約數個月（跨海貨櫃輪，便宜量極大）</td></tr></tbody></table></div>
<p>理解這張表，你就掌握了整個 AI 基礎設施效能調校的鑰匙：<strong>AI 訓練的本質，就是不斷把資料從最慢、最便宜的底層（Object Storage / Shared FS），提前預載（Prefetch）到較快的層級（NVMe / RAM），最後源源不絕地灌進 HBM VRAM 給 Tensor Core 吃。</strong></p>`
        },
        {
          heading: "2. GPU 飢餓（Data Starvation）的真實數學計算",
          bodyHtml: `<p>什麼是 <strong>GPU 飢餓（Data Starvation / I/O Bottleneck）</strong>？想像一位米其林大廚（H100 GPU）每 1 秒鐘就能炒好 10 盤菜，但幫他切菜端盤的學徒（CPU DataLoader + 儲存網路）每 10 秒鐘才切好 1 盤食材送過來。大廚有 90% 的時間都在看著空鍋子發呆。這就是 GPU 飢餓。</p>
<p>我們用一道真實的數學題來驗證它有多致命：</p>
<div class="terminal"><span class="t-gold">【場景設定】</span>
一台 8×H100 訓練節點正在訓練視覺多模態模型：
- 每張 GPU 消化一個 Batch（批次）的影像只需 0.25 秒，每個 Batch 需要讀取 500 MB 影像資料。
- 單卡所需資料餵食速率 = 500 MB / 0.25 s = 2,000 MB/s (2 GB/s)。
- 整台 8 卡節點總共需要：8 × 2 GB/s = <span class="t-cyan">16 GB/s</span> 的持續讀取吞吐量！

<span class="t-red">【災難設計：直接從 S3 物件儲存讀取數百萬張 50 KB 零碎小圖】</span>
- 假設每個 HTTP GET 請求平均延遲 40 ms，單一執行緒每秒最多只能抓 25 張圖 (25 × 50 KB = 1.25 MB/s)。
- 即使開了 64 個平行執行緒，加上大量的 HTTP 連線與中繼資料開銷，總吞吐量可能只有 200 MB/s (0.2 GB/s)。
- 結果：GPU 需要 16 GB/s，實際只拿到 0.2 GB/s！
- 理論 GPU 運算利用率暴跌至：0.2 / 16 = <span class="t-red">1.25%</span>（你花 100% 的錢，浪費了 98.75% 的算力！）</div>
<p>這也是為什麼在雲端 AI 維運中，看到 <code>nvidia-smi</code> 顯示 <strong>GPU-Util 在 0% 與 100% 之間劇烈鋸齒狀跳動</strong>，或是長期低於 20%，工程師第一時間檢查的絕真正的問題在於檢查<strong>儲存吞吐量、CPU 資料解壓縮瓶頸，以及檔案大小</strong>。</p>
<p>解決 GPU 飢餓的三大標準工程手段：</p>
<ol><li><strong>打包小檔案（Sharding）</strong>：絕對不要把 1,000 萬張 50 KB 的零碎圖片直接散放在儲存系統裡。務必預先打包成每個 100 MB 至 1 GB 的大型連續檔案（例如 <code>WebDataset (.tar)</code>、<code>Parquet</code> 或 <code>TFRecord</code>），把「百萬次隨機小讀取」變成「少數幾次高速連續讀取」。</li><li><strong>熱資料分層（Tiering / Staging）</strong>：將冷資料長期存放在最便宜的 Object Storage，訓練前先同步至高效能 <strong>Shared Filesystem</strong> 或節點上的 <strong>Local NVMe SSD</strong>。</li><li><strong>非同步預取（Prefetching）</strong>：在 PyTorch DataLoader 開啟多工作行程（<code>num_workers</code>）與鎖頁記憶體（<code>pin_memory=True</code>），讓 CPU 在 GPU 算第 N 批資料的同時，提前把第 N+1 批資料搬進 RAM。</li></ol>`
        },
        {
          heading: "3. 雲端儲存三分類深度解剖：Block vs File (POSIX) vs Object (S3)",
          bodyHtml: `<p>無論是 Nebius、AWS 還是 GCP，雲端世界裡的儲存服務看似五花八門，底層其實全部只分為三大類。身為 CloudOps 工程師，必須從底層物理與協定徹底區分它們，因為選錯類別會直接導致架構無法運作或帳單爆炸：</p>
<div class="table-wrap"><table class="spec-table"><thead><tr><th>比較維度</th><th>區塊儲存（Block Storage）</th><th>檔案儲存（File / Shared FS）</th><th>物件儲存（Object Storage / S3）</th></tr></thead><tbody><tr><td><strong>物理本質與類比</strong></td><td>一塊剛出廠的空白硬碟，切成固定大小的資料區塊（Blocks）</td><td>帶有完整資料夾階層的網路硬碟（如公司共用磁碟機）</td><td>沒有資料夾結構的巨型寄存櫃（憑條碼 Key 領取整件包裹）</td></tr><tr><td><strong>存取方式與協定</strong></td><td>作業系統掛載為硬碟裝置（如 <code>/dev/vdb</code>），需自行格式化</td><td>標準 <strong>POSIX</strong> 檔案系統介面（<code>open</code>/<code>read</code>/<code>write</code>/檔案鎖）</td><td>純 <strong>HTTP / HTTPS REST API</strong>（<code>GET</code>、<code>PUT</code>、<code>DELETE</code>）</td></tr><tr><td><strong>多台機器同時讀寫</strong></td><td>通常<strong>不行</strong>（預設單機掛載，K8s 中稱為 <code>ReadWriteOnce / RWO</code>）</td><td><strong>原生支援！</strong>數十甚至數百台節點同時讀寫（K8s 中稱為 <code>ReadWriteMany / RWX</code>）</td><td><strong>原生支援</strong>極高併發 HTTP 存取，但不提供檔案鎖定</td></tr><tr><td><strong>原地修改檔案</strong></td><td>支援（可直接改寫某幾個區塊，速度極快）</td><td>支援（可直接附加日誌或修改檔案中間幾行）</td><td><strong>不支援！</strong>要改一個字，必須重新上傳覆蓋整個物件</td></tr><tr><td><strong>容量與成本</strong></td><td>容量受限於單顆磁碟上限；單價中高</td><td>可擴展至 PB 級；高效能共享系統單價較高</td><td>近乎無限擴展；每 TB 儲存單價<strong>最便宜</strong></td></tr><tr><td><strong>AI CloudOps 典型用途</strong></td><td>VM 作業系統開機碟、資料庫（PostgreSQL）、單機暫存</td><td>多節點分散式訓練資料集、共享 Checkpoints、團隊程式碼目錄</td><td>資料湖（Data Lake）、原始資料備份、歸檔 Checkpoints、模型權重分發</td></tr></tbody></table></div>
<div class="callout"><strong>破除迷思：為什麼在 S3 物件儲存介面裡看起來有「資料夾」？</strong>那只是視覺上的假象！在 Object Storage 底層，所有的檔案都平鋪在同一個儲存桶（Bucket）裡，所謂的 <code>datasets/2026/train.parquet</code> 只是一串包含斜線字元的完整名稱（稱為 <strong>Object Key</strong>）。它不是真正的 POSIX 目錄，因此你不能直接對 S3 執行傳統的檔案鎖定或原地附加寫入（Append）。</div>`
        },
        {
          heading: "4. 什麼是格式化（ext4 / XFS）與掛載（Mount）？硬碟從裸機到可用的四步驟",
          bodyHtml: `<p>當你在雲端控制台建立一顆新的 2 TB Network Block Disk 並附加（Attach）到一台 Linux 虛擬機時，如果你馬上登入伺服器，會發現你<strong>完全看不到這 2 TB 空間</strong>！這讓許多零基礎學習者非常困惑。其實，一顆全新的區塊硬碟就像一本完全空白、連頁碼和目錄都沒有的筆記本，Linux 根本不知道該把檔案寫在哪一頁。</p>
<p>要讓這塊裸硬碟真正能存放資料，必須完成標準的四大步驟：</p>
<div class="terminal"><span class="t-dim"># 步驟 1：查看系統偵測到的實體與虛擬磁碟（辨識出未掛載的新硬碟，例如 /dev/vdb）</span>
$ lsblk
NAME    MAJ:MIN RM  SIZE RO TYPE MOUNTPOINT
vda     252:0    0  100G  0 disk
└─vda1  252:1    0  100G  0 part /
<span class="t-gold">vdb     252:16   0    2T  0 disk</span>   <span class="t-dim"># ← 剛接上的 2TB 裸碟，沒有 MOUNTPOINT</span>

<span class="t-dim"># 步驟 2：格式化（Format）：在空白筆記本上畫好頁碼與目錄結構（建立檔案系統）</span>
<span class="t-dim"># 常用 ext4（通用穩定）或 xfs（對超大單一檔案與高平行 I/O 效能更佳）</span>
$ sudo mkfs.ext4 /dev/vdb
<span class="t-dim"># 警告：對已有資料的硬碟執行 mkfs 會瞬間清空所有資料！</span>

<span class="t-dim"># 步驟 3：建立掛載點（空資料夾）並掛載（Mount）：把硬碟「接」進 Linux 目錄樹</span>
$ sudo mkdir -p /mnt/training-data
$ sudo mount /dev/vdb /mnt/training-data

<span class="t-dim"># 驗證是否掛載成功</span>
$ df -h /mnt/training-data
Filesystem      Size  Used Avail Use% Mounted on
<span class="t-green">/dev/vdb        2.0T   28K  1.9T   1% /mnt/training-data</span>

<span class="t-dim"># 步驟 4：寫入 /etc/fstab 設定檔，確保伺服器重新開機後會自動重新掛載！</span>
$ sudo blkid /dev/vdb    <span class="t-dim"># 查出該硬碟獨一無二的 UUID，避免重開機後裝置代號從 vdb 變成 vdc</span>
<span class="t-cyan"># 在 /etc/fstab 加入一行（務必加上 nofail，避免日後拔除硬碟導致整台機器開機卡死）：</span>
UUID=a1b2c3d4-xxxx-xxxx  /mnt/training-data  ext4  defaults,nofail  0  2</div>
<p>這四個步驟是 Linux 儲存維運的肌肉記憶：<strong>辨識裝置（<code>lsblk</code>）→ 格式化建立檔案系統（<code>mkfs</code>）→ 掛載至目錄（<code>mount</code>）→ 寫入 <code>/etc/fstab</code> 持久化</strong>。至於已經格式化好的 Shared Filesystem（例如 NFS 或 Nebius Shared Filesystem），因為檔案系統已由雲端後端建好，你只需要直接執行掛載（Mount），千萬不要對共享檔案系統執行 <code>mkfs</code>！</p>`
        },
        {
          heading: "5. AI 工作負載的儲存選型決策樹",
          bodyHtml: `<p>在真實工作與考場情境題中，沒有「最好」的儲存，只有「最適合當前階段」的儲存。請熟記以下生命週期對應表：</p>
<ul><li><strong>原始資料收集與長期歸檔（數百 TB、不常變動）</strong>：一律放 <strong>Object Storage（S3）</strong>。成本最低、跨區域耐久度最高，適合當作唯一真實資料來源（Single Source of Truth）。</li><li><strong>多節點分散式訓練（例如 4 台 8×H100 同時讀資料並寫入 Checkpoints）</strong>：必須使用 <strong>高效能 Shared Filesystem（RWX）</strong>。因為所有節點必須看到同一份目錄結構與同步寫入檢查點，單機 Block Disk 無法跨機共享。</li><li><strong>單機極致低延遲暫存 / 影像快取（資料可遺失重建）</strong>：使用本機 <strong>Local NVMe SSD</strong>。注意：Local NVMe 通常屬於暫時性儲存（Ephemeral），若實體主機故障或 VM 停止釋放，資料可能消失，絕不可用來存放唯一一份未備份的模型權重。</li><li><strong>結構化關聯式資料庫（存放使用者帳號、推論紀錄）或 VM 開機碟</strong>：使用 <strong>Network Block Storage（RWO）</strong>，兼顧低延遲隨機讀寫與跨機持久保存。</li></ul>`
        }
      ],
      examTraps: [
        "看到 GPU 利用率低就建議升級更貴的 GPU：如果瓶頸在於小檔案 I/O 或低頻寬儲存（Data Starvation），換更快的 GPU 只會讓利用率百分比變得更難看。",
        "試圖把單機 Block Storage（RWO）同時掛載到多台訓練節點進行讀寫：標準區塊儲存不支援多節點同時寫入（會直接損毀檔案系統），多機共享必須選用 Shared Filesystem（RWX）。",
        "忘記在 /etc/fstab 加入掛載設定或漏寫 nofail：機器一重開機，資料夾就變回空目錄；或者拔除雲端硬碟後，系統在開機階段無限等待遺失的磁碟而無法啟動。",
        "誤把 Local NVMe SSD 當作永久安全儲存：本機暫存碟速度雖快，但生命週期綁定底層實體硬體，重要 Checkpoints 必須同步落盤至 Shared FS 或 Object Storage。"
      ],
      keyTakeaways: [
        "記憶體階梯從 L1 Cache（奈秒、TB/s）到 Object Storage（數十毫秒、便宜無限），速度相差數百萬倍。",
        "GPU 飢餓的三大解藥：將零碎小檔案打包成大檔（WebDataset/Parquet）、將熱資料分層至高效能儲存、開啟多執行緒非同步預取。",
        "儲存三分類鐵律：Block = 單機低延遲裸碟（RWO）；File = 多機共享 POSIX 目錄（RWX）；Object = HTTP API 無限低價物件庫（不可原地修改）。",
        "全新 Block Disk 在 Linux 必須經過 lsblk 辨識 → mkfs 格式化 → mount 掛載 → 寫入 /etc/fstab（含 UUID 與 nofail）才算真正部署完成。"
      ]
    },
    {
      id: "m0_l3",
      num: "0.3",
      title: "零基礎 Linux 實戰操作系統課",
      estMinutes: 30,
      vizId: null,
      firstPrincipleHook: "全球將近 100% 的雲端 AI 伺服器與 Kubernetes 節點都運行在沒有滑鼠、沒有桌面圖示的 Linux 終端機上。學好 Linux 不需要背誦五百個冷門指令，只需要真正看懂五個底層設計邏輯。",
      sections: [
        {
          heading: "1. 核心（Kernel）、使用者空間（Userspace）與行程（Process）",
          bodyHtml: `<p>作業系統（Operating System，如 Ubuntu Linux）的本質是一位嚴格的<strong>大飯店總管</strong>。它把整台電腦分成兩個權限截然不同的世界：</p>
<ul><li><strong>核心空間（Kernel Space）</strong>：總管專屬的機密控制室。Linux Kernel 直接掌握 CPU 排程、實體記憶體分配、硬碟讀寫、網路卡封包以及 NVIDIA GPU 驅動程式。一般應用程式絕對不可以直接碰觸硬體，否則一個寫壞的程式就會讓整台伺服器當機。</li><li><strong>使用者空間（Userspace）</strong>：房客活動的大廳。你執行的 Python 訓練腳本、Docker 容器、網頁伺服器、Bash 終端機，全部都在 Userspace 裡運行。當 Python 想讀取硬碟裡的一個檔案時，它必須發起一次<strong>系統呼叫（System Call）</strong>，請 Kernel 代為讀取再把資料遞給它。</li></ul>
<p>在 Linux 裡，任何一個正在執行的程式都叫做一個<strong>行程（Process）</strong>，每個行程都會被 Kernel 配發一個獨一無二的身分證號碼，稱為 <strong>PID（Process ID）</strong>。系統開機後啟動的第一個行程永遠是 <code>PID 1</code>（現代 Linux 中就是 <code>systemd</code>），所有其他行程都是它繁衍出來的子行程。</p>
<p>當一個程式結束時，它會向系統回報一個<strong>結束代碼（Exit Code）</strong>：<code>0</code> 代表完美成功；任何非零數字都代表出錯。在 AI 維運中，最臭名昭著的結束代碼是 <strong>Exit Code 137</strong>（計算方式為 <code>128 + 9</code>，其中 <code>SIGKILL = 9</code>）：這幾乎永遠代表該程式吃光了系統記憶體，被 Linux Kernel 的保命機制 <strong>OOM Killer（Out-Of-Memory Killer）</strong>強制處決了！</p>`
        },
        {
          heading: "2. 一切皆檔案：Linux 樹狀目錄結構完全導覽",
          bodyHtml: `<p>習慣 Windows 的人總以為檔案是分成 <code>C:\</code>、<code>D:\</code>、<code>E:\</code> 好幾棵樹。Linux 完全不同：<strong>整個系統只有一棵倒立的大樹，最頂端稱為根目錄 <code>/</code>（Root）</strong>。你接上的第二顆硬碟、隨身碟、甚至網路共享資料夾，全部都是「掛載」到這棵大樹底下的某個資料夾分支裡。</p>
<p>更特別的是，Linux 奉行「<strong>一切皆檔案（Everything is a file）</strong>」的哲學：連實體硬碟、鍵盤、GPU 晶片、甚至 Kernel 即時狀態，都被呈現成特殊檔案。以下七個目錄是 CloudOps 工程師每天必逛的地方：</p>
<div class="table-wrap"><table class="spec-table"><thead><tr><th>目錄路徑</th><th>核心用途</th><th>CloudOps 實戰範例</th></tr></thead><tbody><tr><td><code>/</code></td><td>根目錄，整棵樹的起點</td><td>如果 <code>/</code> 空間被塞爆 100%，系統連日誌都寫不進去，SSH 與容器都會故障</td></tr><tr><td><code>/etc</code></td><td>系統與服務的純文字設定檔（Etcetera）</td><td><code>/etc/fstab</code>（磁碟掛載表）、<code>/etc/ssh/sshd_config</code>（SSH 設定）</td></tr><tr><td><code>/var/log</code></td><td>系統與應用程式的運行日誌（Variable）</td><td><code>/var/log/syslog</code>、容器與網頁伺服器的錯誤紀錄</td></tr><tr><td><code>/mnt</code> 與 <code>/media</code></td><td>慣例上用來掛載額外硬碟與共享檔案系統</td><td><code>/mnt/shared-fs</code>、<code>/mnt/nvme-scratch</code></td></tr><tr><td><code>/dev</code></td><td>實體與虛擬硬體裝置的入口（Devices）</td><td><code>/dev/vda</code>（硬碟）、<code>/dev/nvidia0</code>（第一張 GPU）</td></tr><tr><td><code>/home</code></td><td>一般使用者的個人家目錄</td><td><code>/home/ubuntu/.ssh/authorized_keys</code>（簡寫為 <code>~</code>）</td></tr><tr><td><code>/proc</code> 與 <code>/sys</code></td><td>虛擬檔案系統，即時反映 Kernel 記憶體與硬體資訊</td><td><code>/proc/cpuinfo</code>、<code>/proc/meminfo</code>（不佔硬碟空間）</td></tr></tbody></table></div>`
        },
        {
          heading: "3. 權限系統（rwx、chmod、chown）與超級管理員 sudo",
          bodyHtml: `<p>伺服器通常是多人共用且連上網路的，因此 Linux 對每個檔案和資料夾都實施嚴格的權限控管。當你執行 <code>ls -l</code> 時，畫面最左邊會出現一串像密碼一樣的 10 個字元，例如 <code>-rwxr-xr--</code>。拆解它其實極其簡單：</p>
<div class="terminal"><span class="t-gold">-</span> <span class="t-cyan">rwx</span> <span class="t-green">r-x</span> <span class="t-dim">r--</span>   1  ubuntu  ai-team  4096  May 12 10:00  train.sh
│  │   │   │          │        │
│  │   │   │          │        └─ 所屬群組 (Group): ai-team
│  │   │   │          └────────── 擁有者 (Owner): ubuntu
│  │   │   └───────────────────── 其他人 (Others): 只有 r (唯讀)
│  │   └───────────────────────── 同群組 (Group): r + x (可讀、可執行，不可修改)
│  └───────────────────────────── 擁有者 (Owner): r + w + x (可讀、可寫、可執行)
└──────────────────────────────── 檔案類型: "-" 是一般檔案，"d" 是資料夾</div>
<p>這三個字母分別對應一組固定的二進位加權數字：<strong><code>r</code>（Read 讀取）= 4</strong>、<strong><code>w</code>（Write 寫入）= 2</strong>、<strong><code>x</code>（Execute 執行 / 進入資料夾）= 1</strong>，沒有權限則是 <code>0</code>。只要把每組三個字母的數字相加，就能得到工程師口中常說的三位數權限碼：</p>
<ul><li><code>chmod 755 train.sh</code>：擁有者 <code>4+2+1=7</code>（全權）、群組 <code>4+0+1=5</code>（可讀可執行）、其他人 <code>5</code>。這是腳本與目錄的標準權限。</li><li><code>chmod 644 config.yaml</code>：擁有者可讀寫（6），其餘人唯讀（4）。一般設定檔的標準權限。</li><li><code>chmod 600 ~/.ssh/id_ed25519</code>：<strong>只有擁有者本人可讀寫，其他人完全不可窺看！</strong>這條指令極度重要，因為 SSH 客戶端出於安全防護，如果你的私鑰權限太寬鬆（例如 644），SSH 會直接拒絕連線並報錯 <code>UNPROTECTED PRIVATE KEY FILE!</code>。</li></ul>
<p>若要更改檔案的擁有者與群組，則使用 <code>sudo chown ubuntu:ai-team /mnt/data</code>。最後，Linux 裡有一位無所不能的最高權限帳號叫做 <strong><code>root</code></strong>。最佳安全實踐規定：<strong>永遠不要直接以 <code>root</code> 帳號登入日常操作</strong>，應該使用一般帳號登入，只在確實需要修改系統設定或安裝軟體時，於指令前加上 <strong><code>sudo</code>（Superuser Do）</strong>，借用單次管理員權限並留下稽核紀錄。</p>`
        },
        {
          heading: "4. 系統服務管理（systemd）與日誌追蹤（journalctl）",
          bodyHtml: `<p>當你關閉終端機視窗後，為什麼 Docker 引擎、SSH 伺服器、或是 Kubernetes 的 <code>kubelet</code> 代理程式依然在背景日夜運作？因為它們是由 Linux 的總管家 <strong><code>systemd</code></strong> 託管的背景服務（稱為 <strong>Daemon</strong> 或 <strong>Service</strong>）。</p>
<p>管理服務只需要記住 <code>systemctl</code> 的六個動詞，以及對應的查錯工具 <code>journalctl</code>：</p>
<div class="terminal"><span class="t-dim"># 1. 檢查服務現在是活著 (active running) 還是崩潰 (failed)</span>
$ sudo systemctl status kubelet

<span class="t-dim"># 2. 啟動 / 停止 / 重新啟動服務（修改完設定檔後常需要 restart）</span>
$ sudo systemctl restart docker

<span class="t-dim"># 3. 設定「開機自動啟動」(enable) 與「取消開機自啟」(disable)</span>
$ sudo systemctl enable kubelet

<span class="t-dim"># 4. 服務報錯起不來？用 journalctl 查看該服務最近 50 行詳細日誌！</span>
$ sudo journalctl -u kubelet -n 50 --no-pager

<span class="t-dim"># 5. 即時追蹤新產生的日誌（類似盯著即時監控螢幕，按 Ctrl+C 離開）</span>
$ sudo journalctl -u containerd -f</div>
<p>特別留意 <code>start</code> 與 <code>enable</code> 的差別：<code>start</code> 只是「現在啟動」，機器重開機後它不會自動跑起來；<code>enable</code> 則是「註冊進開機自動啟動清單」。如果你要馬上啟動且確保重開機也自動啟動，可以合寫為 <code>sudo systemctl enable --now &lt;service&gt;</code>。</p>`
        },
        {
          heading: "5. SSH 非對稱加密金鑰：免密碼安全登入雲端伺服器",
          bodyHtml: `<p>雲端伺服器一旦擁有公網 IP，幾分鐘內就會遭到全球自動化殭屍網路每秒數百次的密碼暴力破解攻擊。因此，專業雲端平台（包含 Nebius AI Cloud）預設<strong>完全停用密碼登入</strong>，全面改用 <strong>SSH（Secure Shell）非對稱加密金鑰</strong>。</p>
<p>非對稱加密會一次生成一對數學上緊密配對的鑰匙：</p>
<ul><li><strong>公鑰（Public Key，副檔名 <code>.pub</code>）</strong>：想像成一把「打開的掛鎖」。你可以放心把這把鎖複製發給全世界的雲端伺服器，貼進雲端控制台或伺服器的 <code>~/.ssh/authorized_keys</code> 檔案裡。</li><li><strong>私鑰（Private Key，無 <code>.pub</code> 副檔名）</strong>：想像成唯一能打開這把掛鎖的「實體鑰匙」。<strong>私鑰必須永遠留在你自己的筆電裡，絕對不可上傳到伺服器、不可貼給別人、更不可放進 Git 儲存庫！</strong></li></ul>
<div class="terminal"><span class="t-dim"># 步驟 1：在自己的筆電生成一對現代高安全性的 Ed25519 金鑰</span>
$ ssh-keygen -t ed25519 -C "levi-nebius-ops"
<span class="t-dim"># 預設會產生私鑰 ~/.ssh/id_ed25519 與公鑰 ~/.ssh/id_ed25519.pub</span>

<span class="t-dim"># 步驟 2：鎖緊私鑰權限（僅本人可讀寫）</span>
$ chmod 600 ~/.ssh/id_ed25519

<span class="t-dim"># 步驟 3：檢視公鑰內容，複製貼到 Nebius VM 建立精靈的 SSH Public Key 欄位</span>
$ cat ~/.ssh/id_ed25519.pub

<span class="t-dim"># 步驟 4：指定私鑰連線至雲端伺服器（-i 代表 identity file）</span>
$ ssh -i ~/.ssh/id_ed25519 ubuntu@203.0.113.45</div>`
        },
        {
          heading: "6. CloudOps 必備 12 個救火指令實戰（含旗標拆解）",
          bodyHtml: `<p>當線上 AI 訓練任務突然中斷、推論延遲飆高或節點異常時，CloudOps 工程師登入主機後的第一分鐘，靠的就是以下這組黃金診斷指令。請仔細看懂每個旗標（Flag）的意義：</p>
<div class="table-wrap"><table class="spec-table"><thead><tr><th>指令與常用旗標</th><th>核心用途</th><th>實戰判讀重點</th></tr></thead><tbody><tr><td><code>nvidia-smi</code></td><td>查看 GPU 狀態</td><td>看顯存使用量（MiB）、<code>GPU-Util %</code>、溫度與 <code>ECC</code> 硬體記憶體錯誤；加 <code>-l 1</code> 每秒刷新</td></tr><tr><td><code>lsblk</code></td><td>列出所有區塊磁碟與分區</td><td>確認雲端附加的 Block Disk（如 <code>vdb</code>）或本機 NVMe 是否被系統偵測到</td></tr><tr><td><code>df -h</code></td><td>查看各掛載點磁碟剩餘空間（<code>-h</code> 人類可讀單位 GB/TB）</td><td>若 <code>/</code> 根目錄 <code>Use%</code> 達 100%，系統與容器會全面異常</td></tr><tr><td><code>du -sh *</code></td><td>統計當前目錄下每個子資料夾實際佔多大空間（<code>-s</code> 總計）</td><td>配合 <code>df -h</code> 抓出到底是哪個日誌或快取資料夾把硬碟塞爆了</td></tr><tr><td><code>free -h</code></td><td>查看系統 DDR5 RAM 使用與可用量</td><td>重點看 <code>available</code> 欄位而非 <code>free</code>（Linux 會把閒置記憶體當作檔案快取 <code>buff/cache</code>，需要時可立刻釋放）</td></tr><tr><td><code>top</code> / <code>htop</code></td><td>即時監控 CPU 負載與最耗資源的行程</td><td>觀察 <code>%wa</code>（I/O Wait）：若 <code>%wa</code> 很高，代表 CPU 沒在算，都在苦等硬碟讀寫！</td></tr><tr><td><code>iostat -xz 1</code></td><td>即時監控磁碟讀寫吞吐與延遲（<code>-x</code> 擴展統計、<code>-z</code> 略過閒置碟）</td><td>檢查 <code>%util</code> 是否逼近 100% 或 <code>r_await</code>（讀取等待毫秒）是否暴衝</td></tr><tr><td><code>dmesg -T | grep -iE "oom|nvrm|error"</code></td><td>讀取 Kernel 環狀緩衝區底層訊息（<code>-T</code> 顯示人類時間）</td><td>抓出硬體故障、NVIDIA 驅動崩潰（<code>NVRM: Xid</code> 錯誤碼）與 OOM Killer 處決紀錄的終極武器</td></tr><tr><td><code>grep -rn "ERROR" /var/log/</code></td><td>在檔案中搜尋關鍵字（<code>-r</code> 遞迴資料夾、<code>-n</code> 顯示行號）</td><td>大海撈針快速定位報錯來源</td></tr><tr><td><code>tail -n 100 -f app.log</code></td><td>顯示檔案最後 100 行並持續追蹤新增內容（<code>-f</code> follow）</td><td>即時觀看訓練腳本或 API 服務輸出</td></tr><tr><td><code>curl -v http://localhost:8000/health</code></td><td>從命令列發送 HTTP 請求測試服務與網路（<code>-v</code> 顯示詳細標頭）</td><td>驗證推論 API 是否正常回傳 <code>HTTP 200 OK</code>，或排查防火牆 / TLS 憑證錯誤</td></tr><tr><td><code>mount | grep mnt</code></td><td>列出目前所有已掛載的檔案系統與選項</td><td>確認共享檔案系統（NFS / virtiofs）是否成功掛載且為讀寫模式（<code>rw</code>）</td></tr></tbody></table></div>`
        }
      ],
      examTraps: [
        "看到 free -h 中的 free 欄位很小就誤以為系統記憶體不足：Linux 會主動把空閒記憶體拿去當檔案系統快取（buff/cache）加速讀取，真正還有多少可用記憶體必須看 available 欄位。",
        "誤把 SSH 私鑰（無 .pub）貼進雲端伺服器或未設定 chmod 600：私鑰外洩等於整台伺服器大門敞開，且權限非 600/400 會直接導致 SSH 客戶端拒絕連線。",
        "忘記區分 systemctl start 與 systemctl enable：只執行 start 卻沒 enable，伺服器半夜重開機後關鍵監控或容器服務就會消失。",
        "看到容器異常結束代碼 137 卻只去查程式碼語法錯誤：Exit Code 137 代表 SIGKILL（通常是 OOM Killer 因為記憶體耗盡直接殺掉行程），應立刻檢查 dmesg 與記憶體配額。"
      ],
      keyTakeaways: [
        "Linux 分為直接控管硬體的 Kernel Space 與執行應用的 Userspace；所有執行中程式皆為帶 PID 的行程，Exit Code 137 幾乎等同於記憶體耗盡被 OOM Killer 處決。",
        "Linux 只有單一根目錄 /，硬體與設定檔皆呈現為檔案（/etc 放設定、/var/log 放日誌、/dev 放裝置、/mnt 掛載外部儲存）。",
        "檔案權限用 r(4)/w(2)/x(1) 對應 Owner/Group/Others，私鑰務必 chmod 600；日常操作用一般帳號搭配 sudo，避免直接使用 root。",
        "背景服務由 systemd 管理（systemctl status/restart/enable），服務日誌一律優先用 journalctl -u <服務名> 追查。",
        "熟練運用 nvidia-smi、df -h、du -sh、free -h、iostat -xz、dmesg 與 curl，就能在五分鐘內定位 80% 以上的單機維運異常。"
      ]
    },
    {
      id: "m0_l4",
      num: "0.4",
      title: "網路底層原理：封包、TCP/IP、CIDR、NAT 與 InfiniBand RDMA",
      estMinutes: 30,
      vizId: "ib_rdma",
      firstPrincipleHook: "當一個大型 AI 模型橫跨 8 台伺服器、64 張 H100 同時訓練時，網路線就不再只是「傳檔案的工具」，它本質上變成了這台超級電腦的「主機板匯流排」。如果不懂 IP、子網路、防火牆與 RDMA，你將無法理解為什麼叢集連不上線，或者為什麼 64 張卡跑得比 8 張卡還慢。",
      sections: [
        {
          heading: "1. 封包如何旅行？簡化版 OSI L2 / L3 / L4 層與連接埠（Port）",
          bodyHtml: `<p>電腦在網路上傳輸資料時，並網路不會把整份 10 GB 檔案一口氣傳送，系統會把它切成數百萬個極小包裹，稱為<strong>封包（Packet）</strong>。每個封包在寄出前，會像俄羅斯娃娃一樣層層套上三層關鍵信封（對應 OSI 網路模型最核心的三層）：</p>
<ul><li><strong>L2 資料連結層（Data Link / Ethernet）</strong>：信封上寫的是網卡出廠燒死的全球唯一實體門牌<strong>MAC Address</strong>。它只負責把封包送到「同一個區域網路交換器（Switch）」上的下一跳設備。</li><li><strong>L3 網路層（Network / IP）</strong>：信封上寫的是邏輯郵遞地址<strong>IP Address</strong>。路由器（Router）會看這個 IP 地址，決定封包該跨越哪幾座城市與機房，最終抵達目標伺服器。</li><li><strong>L4 傳輸層（Transport / TCP 或 UDP）</strong>：決定這份包裹的「寄送保證」與「收件人分機號碼（<strong>Port，連接埠</strong>）」。
  <ul><li><strong>TCP（傳輸控制協定）</strong>：像掛號信。正式傳資料前必須先做「三次交握（3-Way Handshake：SYN → SYN-ACK → ACK）」確認對方在線，遺失封包會自動重傳、保證順序不亂。SSH、網頁、資料庫、API 幾乎全走 TCP。</li><li><strong>UDP（使用者資料報協定）</strong>：像直接往對方信箱丟明信片。不做交握、不保證重傳，延遲極低，常用於 DNS 查詢與即時影音串流。</li></ul>
</li></ul>
<p>如果把 <strong>IP 地址</strong>比喻成一棟商業大樓的街道地址，那麼 <strong>Port（0 至 65,535 的整數）</strong>就是大樓裡的<strong>室號</strong>。同一台伺服器可以同時跑多個服務，靠 Port 號區分誰收哪份封包。CloudOps 必須反射性背出以下常見 Port：</p>
<div class="table-wrap"><table class="spec-table"><thead><tr><th>Port 號</th><th>協定</th><th>對應服務</th><th>安全維運提醒</th></tr></thead><tbody><tr><td><strong>22</strong></td><td>TCP</td><td>SSH 遠端終端機管理</td><td><strong>絕對禁止</strong>對全網際網路 <code>0.0.0.0/0</code> 開放！應限制特定辦公 IP 或透過 Bastion/VPN 連線</td></tr><tr><td><strong>80 / 443</strong></td><td>TCP</td><td>HTTP（明文）/ HTTPS（TLS 加密）</td><td>對外公開的 AI 推論入口一律走 443（HTTPS），80 僅做重新導向</td></tr><tr><td><strong>6443</strong></td><td>TCP</td><td>Kubernetes API Server</td><td>叢集大腦核心入口，<code>kubectl</code> 預設連線埠</td></tr><tr><td><strong>5432</strong></td><td>TCP</td><td>PostgreSQL 資料庫</td><td>僅限內網（Private Subnet）存取，嚴禁暴露公網</td></tr><tr><td><strong>8000 / 8080</strong></td><td>TCP</td><td>常見 AI 推論引擎（vLLM）或內部 Web API</td><td>通常放在 Load Balancer 或 Ingress 後方，由 443 轉發</td></tr></tbody></table></div>`
        },
        {
          heading: "2. IPv4 三十二位元與 CIDR 子網路遮罩：從零算懂 /16、/24、/32 與 0.0.0.0/0",
          bodyHtml: `<p>你在雲端建立虛擬私有雲（VPC）與子網路（Subnet）時，一定會看到像 <code>10.0.0.0/16</code> 或 <code>10.0.1.0/24</code> 這樣的寫法。這套表示法稱為 <strong>CIDR（無類別域間路由）</strong>。別被它嚇到，只要懂一個小學生等級的減法與次方，三分鐘就能徹底算通：</p>
<p>一個標準的 IPv4 地址（例如 <code>10.0.1.25</code>）由 4 組數字組成，每組數字介於 0 到 255 之間。因為 <code>2^8 = 256</code>，每組數字剛好佔用 <strong>8 Bits</strong>，四組加起來總共就是 <strong>32 Bits</strong>。</p>
<p>斜線後面的數字（例如 <code>/24</code>），代表「<strong>前面這 24 個 Bits 是固定鎖死的網路前綴（大樓地址），剩下 <code>32 - 24 = 8</code> 個 Bits 可以自由變動，拿來分配給機器（房間號碼）</strong>」。因此，該網段包含的總 IP 數量公式極其簡單：</p>
<div class="callout cyan"><strong>CIDR IP 總數公式：</strong><code>總 IP 數 = 2 ^ (32 - 前綴長度)</code></div>
<div class="table-wrap"><table class="spec-table"><thead><tr><th>CIDR 寫法</th><th>鎖定位元 / 自由位元</th><th>總 IP 數量計算</th><th>實際範圍範例</th><th>雲端架構實戰用途</th></tr></thead><tbody><tr><td><code>10.0.0.0/16</code></td><td>前 16 位鎖死 / 後 16 位自由</td><td><code>2^16 = 65,536</code></td><td><code>10.0.0.0</code> 至 <code>10.0.255.255</code></td><td>整個雲端 VPC 虛擬網路的總地址池</td></tr><tr><td><code>10.0.1.0/24</code></td><td>前 24 位鎖死 / 後 8 位自由</td><td><code>2^8 = 256</code></td><td><code>10.0.1.0</code> 至 <code>10.0.1.255</code></td><td>單一子網路（Subnet）的常見大小（扣除系統保留位址後約 250+ 可用）</td></tr><tr><td><code>10.0.1.0/28</code></td><td>前 28 位鎖死 / 後 4 位自由</td><td><code>2^4 = 16</code></td><td><code>10.0.1.0</code> 至 <code>10.0.1.15</code></td><td>極小型隔離網段（注意：若 K8s 節點 Pod 很多，過小的子網路會瞬間耗盡 IP！）</td></tr><tr><td><code>203.0.113.5/32</code></td><td>全部 32 位鎖死 / 0 位自由</td><td><code>2^0 = 1</code></td><td>精確僅代表 <code>203.0.113.5</code> 這一台</td><td>防火牆白名單：只允許你公司辦公室這個單一固定 IP 連進 SSH</td></tr><tr><td><code>0.0.0.0/0</code></td><td>0 位鎖死 / 32 位全自由</td><td><code>2^32 ≈ 42.9 億</code></td><td>代表「整個網際網路所有 IP」</td><td>預設路由表出口，或公開網頁 443 入口（<strong>嚴禁配對 Port 22</strong>）</td></tr></tbody></table></div>
<p>國際網際網路標準（RFC 1918）專門保留了三段<strong>私有 IP（Private IP）</strong>區間供企業內網與雲端 VPC 免費使用，這些地址無法直接在全球公網路由：<strong><code>10.0.0.0/8</code></strong>、<strong><code>172.16.0.0/12</code></strong> 以及 <strong><code>192.168.0.0/16</code></strong>。只要看到 <code>10.x.x.x</code> 開頭，立刻就知道它是內網私有地址。</p>`
        },
        {
          heading: "3. Private IP vs Public IP、路由表、NAT 與狀態防火牆",
          bodyHtml: `<p>在專業 AI 雲端架構中，我們會嚴格遵守<strong>最小暴露原則</strong>：你的 64 張 H100 訓練節點與資料庫，都應該只配發 <strong>Private IP（私有 IP）</strong>，完全不配發 Public IP（公網 IP），讓外部駭客連碰都碰不到。</p>
<p>但這會立刻引出一個實際問題：<strong>如果 GPU 節點沒有公網 IP，它要怎麼連上網路下載 PyTorch 套件、拉取 NVIDIA 容器映像、或安裝系統安全更新？</strong>答案是 <strong>NAT Gateway（網路位址轉換閘道）</strong>。</p>
<ul><li><strong>NAT 的運作原理</strong>：當私有網段裡的 GPU 節點（<code>10.0.1.15</code>）主動對外請求下載套件時，封包會依據<strong>路由表（Routing Table）</strong>的預設規則（<code>0.0.0.0/0 → NAT Gateway</code>）送到 NAT 閘道。NAT 閘道把信封上的寄件人改成自己的公網 IP 寄出去，收到回應後再精準轉交回 <code>10.0.1.15</code>。關鍵在於它是<strong>單向的</strong>：內部可以主動出網，但外部網際網路無法主動發起連線穿透進來！</li><li><strong>路由表（Routing Table）的決策邏輯</strong>：路由器永遠遵守「<strong>最長前綴匹配原則（Longest Prefix Match）</strong>」。如果封包目的地是 <code>10.0.2.8</code>（同一 VPC 內另一台機器），它會匹配較精確的 <code>10.0.0.0/16 → Local</code> 直接走內網；如果目的地是 <code>github.com</code>，不匹配內網，才會落入最寬泛的 <code>0.0.0.0/0 → NAT/IGW</code> 走公網出口。</li><li><strong>狀態防火牆（Stateful Firewall / Security Group）</strong>：你可以把防火牆想像成大樓門口的警衛，手上握有兩張清單：<strong>Ingress（入站規則）</strong>控管誰能進來，<strong>Egress（出站規則）</strong>控管內部能連去哪裡。所謂「<strong>Stateful（有狀態）</strong>」是指警衛有記憶力：只要你允許了入站 Port 443 的連線請求，伺服器回傳資料給使用者的「回程封包」會自動放行，不需要手動再寫一條反向的出站放行規則。</li></ul>`
        },
        {
          heading: "4. AI 叢集的高速公路：PCIe vs NVLink vs InfiniBand RDMA",
          bodyHtml: `<p>標準的乙太網路（Ethernet）與 TCP/IP 協定非常適合上網看影片或開網頁，但在數百張 GPU 同步訓練大模型時，標準 TCP/IP 會直接成為災難。原因在於傳統網路封包必須經過漫長的「五關折磨」：<strong>GPU 顯存 → 複製到系統 RAM → 喚醒 CPU 中斷處理 → Linux Kernel 打包 TCP/IP 標頭 → 交給網卡寄出</strong>，對方收到後再反過來跑一次。這不僅吃光 CPU 資源，單趟延遲高達 50 至 100 微秒（µs）。</p>
<p>為了解決這個物理瓶頸，現代 AI 超級電腦（包含 Nebius 的 H100/H200/B200 叢集）建構了三層立體高速互連架構：</p>
<div class="table-wrap"><table class="spec-table"><thead><tr><th>互連技術</th><th>連接範圍</th><th>頻寬等級</th><th>核心物理優勢</th></tr></thead><tbody><tr><td><strong>PCIe Gen5</strong></td><td>同機內 GPU ↔ CPU / 網卡 / NVMe</td><td>約 64 GB/s（單向 x16）</td><td>通用主機板匯流排，但做多卡 GPU 同步頻寬嚴重不足</td></tr><tr><td><strong>NVLink + NVSwitch</strong></td><td><strong>同一台節點內</strong>的 8 張 GPU 彼此直連</td><td>H100/H200 達 <strong>900 GB/s</strong>；B200 達 <strong>1.8 TB/s</strong></td><td>讓機內 8 張 GPU 幾乎像共用同一塊超大顯存般高速交換張量</td></tr><tr><td><strong>InfiniBand NDR + GPUDirect RDMA</strong></td><td><strong>跨伺服器節點</strong>（Node A 的 GPU ↔ Node B 的 GPU）</td><td>單埠 400 Gbps；單台 8 卡機配 8 埠 = <strong>3.2 Tbps（400 GB/s）</strong></td><td><strong>零拷貝 + 核心旁路（Zero-Copy Kernel Bypass）</strong>，延遲驟降至 1 至 2 µs！</td></tr></tbody></table></div>
<p>請務必深刻理解 <strong>GPUDirect RDMA（Remote Direct Memory Access，遠端直接記憶體存取）</strong>的革命性意義：透過專用的 InfiniBand 網卡，伺服器 A 的 GPU 顯存資料<strong>完全繞過作業系統 Kernel、完全不打擾 CPU、完全不經過系統 DDR5 RAM 拷貝</strong>，直接由網卡讀出並透過光纖「直接寫入」伺服器 B 的 GPU 顯存裡！這就是為什麼 Nebius 等專業 AI 雲端會在每個 GPU 節點上配置 1:1 對應的專屬 InfiniBand 網卡，讓多機叢集能以近乎線性的效率擴展。</p>`
        },
        {
          heading: "5. 多機訓練的集體通訊：NCCL 與 All-Reduce 原理",
          bodyHtml: `<p>有了 NVLink 與 InfiniBand 硬體高速公路，還需要一位交通總指揮來協調數十甚至數百張 GPU 如何交換梯度（Gradients），這位指揮官就是 NVIDIA 的 <strong>NCCL（NVIDIA Collective Communications Library）</strong>。</p>
<p>在最常見的資料平行訓練（Data Parallelism）中，64 張 GPU 各自拿不同批次的資料計算出一份模型權重修正量（梯度）。在進入下一步訓練前，所有 64 張 GPU 必須執行一次 <strong>All-Reduce（全歸約）</strong>操作：把 64 份梯度加總取平均，再把這份完全一致的平均梯度分發回每一張 GPU。為了不讓某張網卡塞爆，NCCL 會聰明地把所有 GPU 排成環狀（Ring）或樹狀（Tree）拓撲，機內走 NVLink、跨機走 InfiniBand 同時傳遞。</p>
<div class="callout red"><strong>掉隊者效應（Straggler Problem）：</strong>All-Reduce 是一場「全員同步起跑」的接力賽。只要 64 張 GPU 裡有<strong>任何一條 InfiniBand 光纖降速、任何一張網卡出現封包遺失、或某個節點防火牆擋住了 NCCL 通訊埠</strong>，其他 63 張昂貴的 GPU 全都會停下來苦等這 1 張掉隊的卡，導致整個叢集訓練速度暴跌甚至逾時卡死（NCCL Timeout）。</div>`
        }
      ],
      examTraps: [
        "在 Security Group 防火牆規則中把 Port 22（SSH）來源設為 0.0.0.0/0：這是雲端安全頭號大忌，考題中只要看到管理埠對全網開放，幾乎必定是錯誤選項。",
        "算錯 CIDR 子網路大小：以為 /24 比 /16 大（實際上數字越小、鎖定位元越少、網段越大！/16 有 65,536 個 IP，/24 只有 256 個 IP）。",
        "把 NVLink 與 InfiniBand 混為一談：NVLink 負責「同一台節點內」的 GPU 互連；InfiniBand RDMA 負責「跨節點之間」的高速互連。",
        "誤以為沒有 Public IP 的私有節點就完全無法存取外部套件庫：只要透過路由表指向 NAT Gateway，私有節點即可安全地「單向出網」下載資源，同時阻擋外部入站攻擊。"
      ],
      keyTakeaways: [
        "封包封裝三核心：L2（MAC 區域交換）→ L3（IP 跨網路由）→ L4（TCP 可靠交握 / UDP 低延遲 + Port 服務分機）。",
        "CIDR 速算公式為 2^(32 - 前綴)：/16=65,536、/24=256、/32=精確單一 IP、0.0.0.0/0=全網際網路。",
        "安全架構標配：運算節點僅配 Private IP、出網靠 NAT Gateway、流量過濾靠 Stateful Security Group。",
        "AI 叢集通訊層級：機內 GPU 靠 NVLink（900 GB/s+），跨機 GPU 靠 InfiniBand + GPUDirect RDMA（零拷貝、核心旁路、微秒級延遲），由 NCCL 執行 All-Reduce 同步。"
      ]
    },
    {
      id: "m0_l5",
      num: "0.5",
      title: "虛擬化、Hypervisor、容器與 Docker 映像解剖",
      estMinutes: 25,
      vizId: null,
      firstPrincipleHook: "如果虛擬機（VM）已經能把一台大型伺服器切分給不同團隊使用，為什麼現代 AI 雲端與 Kubernetes 還要大費周章發明「容器（Container）」？看懂實體機、VM 與容器的隔離邊界，就能秒懂雲端部署與排錯的底層邏輯。",
      sections: [
        {
          heading: "1. 從實體機（Bare Metal）到虛擬機（VM）：Hypervisor 與 KVM 原理",
          bodyHtml: `<p>一台資料中心的實體伺服器（稱為 <strong>Bare Metal，裸金屬</strong>）往往擁有超過 128 顆 CPU 核心、2 TB 記憶體與 8 張 H100 GPU。如果某個開發任務只需要 8 顆 CPU 和 1 張 GPU，直接包下整台裸金屬會造成嚴重浪費；反過來，如果讓十個不認識的租戶直接共用同一個作業系統，只要一個人把系統搞當機或偷看記憶體，所有人就全完蛋。</p>
<p>於是雲端業界發明了<strong>虛擬化（Virtualization）</strong>：在實體硬體之上安裝一層薄而強大的調度軟體，稱為 <strong>Hypervisor（虛擬機器監視器，雲端 Linux 最主流的是 KVM）</strong>。Hypervisor 就像一位把獨棟豪宅改建成多戶獨立套房的建築師，它把實體 CPU、記憶體、硬碟切分成多個完全隔離的<strong>虛擬機（VM，Virtual Machine）</strong>。</p>
<p>每一台 VM 都以為自己獨佔了一整台電腦：它有自己的虛擬 BIOS、虛擬硬碟，以及一套<strong>完整獨立的客體作業系統核心（Guest OS Kernel）</strong>。在 AI 雲端中，為了不讓虛擬化層拖慢 GPU 算力，雲端商會採用 <strong>GPU 直通技術（PCIe Passthrough / VFIO）</strong>，直接把底層實體 H100 晶片綁定交給該台 VM 獨享，讓 VM 內的 GPU 效能達到接近裸金屬 99% 的水準。</p>`
        },
        {
          heading: "2. VM 的開機碟（Boot Disk）與 cloud-init 自動化初始化",
          bodyHtml: `<p>當你在 Nebius 控制台點下「建立一台 Ubuntu 24.04 GPU 虛擬機」，短短不到一分鐘後，你就能用自己的 SSH 私鑰登入，甚至連 Docker、NVIDIA 驅動與你指定掛載的共享資料夾都已經準備好了。這背後是怎麼發生的？</p>
<p>雲端商並雲端平台透過自動化流程處理，系統會複製一份預先製作好的<strong>作業系統映像（OS Image）</strong>到你的 <strong>Boot Disk（開機區塊碟）</strong>上。當這台全新的 VM 第一次通電啟動時，作業系統內建的一支標準化初始化代理程式 <strong><code>cloud-init</code></strong> 會自動醒來，向雲端平台讀取你提交的設定檔（稱為 <strong>User Data</strong>，採用 YAML 格式），依序完成建帳號、寫入 SSH 公鑰、掛載磁碟、安裝套件與啟動服務。</p>
<div class="terminal"><span class="t-dim"># 經典的 cloud-init 設定檔（User Data）範例：開機第一行必須是 #cloud-config</span>
<span class="t-gold">#cloud-config</span>
users:
  - name: ai-ops
    sudo: ALL=(ALL) NOPASSWD:ALL
    ssh_authorized_keys:
      - ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAI... levi@workstation

package_update: true
packages:
  - htop
  - nvtop
  - jq

runcmd:
  - mkdir -p /mnt/shared-data
  - echo "VM bootstrap completed at $(date)" > /var/log/bootstrap.log</div>
<p>掌握 <code>cloud-init</code> 是 CloudOps 自動化的起點：你不需要手動 SSH 進 20 台新開的機器重複敲打設定指令，只要把這份宣告式設定交給雲端平台或 Terraform，所有節點在首次開機時就會自動長成一模一樣的標準狀態。</p>`
        },
        {
          heading: "3. 容器（Container）的真相：它不是迷你虛擬機！Namespaces 與 cgroups",
          bodyHtml: `<p>這是零基礎學習者最常搞錯的概念，請務必刻在腦海裡：<strong>容器（Container）絕對不是一台迷你虛擬機！容器裡面沒有獨立的作業系統核心（OS Kernel）！</strong></p>
<p>從 Linux 核心的視角來看，一個正在運行的 Docker 容器，本質上只是一個<strong>普通的 Linux 行程（Process）</strong>，它跟同一台主機上其他容器<strong>共用同一個 Host Linux Kernel</strong>。之所以容器裡的程式會產生「我獨佔了一台全新電腦」的錯覺，全靠 Linux Kernel 內建的兩大核心技術：</p>
<ul><li><strong>Namespaces（命名空間，管「看得到什麼」）</strong>：幫這個行程戴上一副 VR 隔離眼鏡。透過 PID Namespace，容器以為自己就是 PID 1，完全看不到主機上其他程式；透過 Network Namespace，它擁有自己獨立的虛擬 IP 與 Port 空間；透過 Mount Namespace，它只能看到自己的獨立檔案目錄樹。</li><li><strong>cgroups（Control Groups，管「能用多少資源」）</strong>：幫這個行程設下嚴格的硬體配額上限。例如限制這個容器最多只能吃 4 顆 CPU 核心與 16 GB RAM。一旦它試圖吃超過 16 GB 記憶體，主機 Kernel 的 OOM Killer 就會立刻將它終止（Exit Code 137），保護同一台機器上的其他容器不受拖累。</li></ul>
<div class="table-wrap"><table class="spec-table"><thead><tr><th>比較項目</th><th>虛擬機（VM）</th><th>容器（Container）</th></tr></thead><tbody><tr><td><strong>隔離層級</strong></td><td>硬體層級隔離（經由 Hypervisor），各自擁有完整 Guest OS Kernel</td><td>行程層級隔離（Namespaces + cgroups），共用 Host OS Kernel</td></tr><tr><td><strong>啟動速度</strong></td><td>數十秒至數分鐘（必須走完整開機流程）</td><td><strong>毫秒至數秒</strong>（本質只是啟動一個行程）</td></tr><tr><td><strong>體積與資源開銷</strong></td><td>大（數 GB 至數十 GB，需額外承擔 Guest OS 記憶體開銷）</td><td>極輕量（數十 MB 至數 GB，幾乎無額外作業系統開銷）</td></tr><tr><td><strong>核心解決的問題</strong></td><td>多租戶強安全隔離、切分實體伺服器硬體</td><td>解決「在我電腦能跑、上伺服器就壞」的環境依賴一致與秒級彈性擴縮</td></tr></tbody></table></div>
<p>在真實雲端架構裡，VM 與容器並兩者各司其職，屬於<strong>上下層搭檔</strong>：雲端平台先用 Hypervisor 把裸金屬切成安全的 VM（即 Kubernetes 的 Worker Node），然後我們再在這些 VM 裡面跑成千上萬個輕量快速的容器！</p>`
        },
        {
          heading: "4. 容器映像（Image）的分層結構與 Dockerfile 逐行白話解析",
          bodyHtml: `<p>要跑起一個容器，必須先有一份打包好程式碼、Python 版本、CUDA 函式庫與系統工具的靜態藍圖，這份唯讀藍圖稱為<strong>容器映像（Container Image）</strong>。容器映像採用聰明的<strong>分層結構（Layered Union Filesystem）</strong>：每一道安裝步驟都會疊成一層唯讀的透明投影片；當你啟動容器時，系統只在最頂端加上一層極薄的「可寫層」。如果主機上同時跑 10 個相同模型的推論容器，它們在硬碟上只佔用一份唯讀映像空間，極度省空間且啟動飛快。</p>
<p>那這份映像是怎麼造出來的？靠一份叫做 <strong><code>Dockerfile</code></strong> 的純文字食譜。就算你從未寫過程式，看完下面這份真實 AI 推論服務的逐行翻譯也能完全看懂：</p>
<div class="terminal"><span class="t-dim"># 1. 選擇地基映像：直接站在 NVIDIA 官方打包好 CUDA + PyTorch 的肩膀上，不用自己從零編譯</span>
<span class="t-cyan">FROM</span> nvcr.io/nvidia/pytorch:24.08-py3

<span class="t-dim"># 2. 設定容器內的工作目錄（相當於自動執行 mkdir -p /app && cd /app）</span>
<span class="t-cyan">WORKDIR</span> /app

<span class="t-dim"># 3. 先單獨複製套件清單並安裝（利用 Docker 快取層！只要清單沒改，日後改程式碼重建只需 2 秒）</span>
<span class="t-cyan">COPY</span> requirements.txt .
<span class="t-cyan">RUN</span> pip install --no-cache-dir -r requirements.txt

<span class="t-dim"># 4. 把會經常修改的應用程式碼複製進來</span>
<span class="t-cyan">COPY</span> serve.py .

<span class="t-dim"># 5. 設定環境變數（確保 Python 的 print 日誌立刻輸出，不會卡在緩衝區看不到）</span>
<span class="t-cyan">ENV</span> PYTHONUNBUFFERED=1

<span class="t-dim"># 6. 宣告容器啟動時預設要執行的主指令（這支程式將成為容器內的 PID 1）</span>
<span class="t-cyan">ENTRYPOINT</span> ["python3", "serve.py", "--port", "8000"]</div>
<div class="callout"><strong>最佳實踐細節：</strong>為什麼要把 <code>COPY requirements.txt</code> 與 <code>RUN pip install</code> 放在 <code>COPY serve.py</code> 前面？因為 Docker 建置時會從上往下比對每一層有沒有變動。如果你先複製程式碼再裝套件，每次改動一行程式碼都會導致底下耗時十分鐘的 <code>pip install</code> 快取全部失效重跑！</div>`
        },
        {
          heading: "5. Container Registry（映像倉庫）：Pull、Push、Tag 與驗證機制",
          bodyHtml: `<p>你在筆電或建置伺服器用 <code>docker build</code> 造好映像後，要怎麼送到雲端上的 20 台 GPU 節點去跑？答案是透過 <strong>Container Registry（容器映像倉庫）</strong>，就像是專門存放容器映像的雲端倉庫（例如公開的 Docker Hub、NVIDIA NGC <code>nvcr.io</code>，或是企業私有的 Nebius Container Registry）。</p>
<p>工作流程極為直觀：開發端執行 <code>docker push</code> 把映像推上倉庫，雲端節點執行 <code>docker pull</code>（或由 Kubernetes 自動拉取）把映像抓下來啟動。一份完整的映像地址結構如下：</p>
<div class="terminal"><span class="t-gold">cr.eu-north1.nebius.cloud</span> / <span class="t-cyan">e00abc123def</span> / <span class="t-green">llm-inference</span> : <span class="t-red">v1.4.2</span>
       ↑                         ↑               ↑           ↑
  倉庫伺服器網域             專案/倉庫路徑      映像名稱     版本標籤 (Tag)</div>
<p>在生產環境維運中，關於 Registry 有兩條鐵律：</p>
<ul><li><strong>嚴禁在生產環境使用 <code>:latest</code> 標籤</strong>：<code>:latest</code> 是一個會漂移的指標，今天拉下來的是舊版，明天節點重啟自動拉取可能變成含有 Bug 的新版，導致叢集內不同節點跑著不同版本且難以回滾（Rollback）。生產環境一律使用明確語意版本（如 <code>:v1.4.2</code>）或不可變的雜湊值（<code>@sha256:...</code>）。</li><li><strong>私有倉庫驗證與 <code>ImagePullBackOff</code></strong>：私有模型與企業映像必須受權限保護。在 Kubernetes 中，若節點缺乏存取私有 Registry 的 IAM 權限或忘記掛載憑證（<code>imagePullSecrets</code>），又或者映像名稱 / Tag 拼錯，Pod 就會卡在經典的錯誤狀態 <strong><code>ImagePullBackOff</code></strong>（反覆拉取映像失敗而退避等待）。</li></ul>`
        }
      ],
      examTraps: [
        "以為容器內包含獨立的作業系統核心：容器共用主機 Linux Kernel，這也是為什麼主機 Kernel 版本或主機端 NVIDIA GPU Driver 異常時，容器內的 GPU 程式會跟著失效。",
        "在生產環境部署設定中使用 :latest 標籤：會破壞版本可重現性與穩定回滾能力，考題中若問如何確保部署一致性，應選用固定版本 Tag 或 SHA256 Digest。",
        "把 ImagePullBackOff 當成程式碼崩潰（CrashLoopBackOff）：ImagePullBackOff 代表容器根本還沒啟動，卡在「找不到映像、網路不通、或缺乏私有 Registry 拉取權限」；CrashLoopBackOff 則是映像已拉下來並啟動了，但裡面的程式馬上崩潰退出。",
        "忽略 Dockerfile 分層快取順序或漏加 --no-cache-dir：會導致 AI 映像體積膨脹數 GB、每次推拉映像浪費大量時間與頻寬。"
      ],
      keyTakeaways: [
        "Hypervisor（如 KVM）透過硬體虛擬化切分出各自擁有獨立 Guest OS 的 VM，並藉 GPU Passthrough 提供近原生算力；cloud-init 負責 VM 首次開機的自動化初始化。",
        "容器容器與迷你 VM 不同，本質屬於共用 Host Kernel 的 Linux 行程，靠 Namespaces 隔離視野、靠 cgroups 限制 CPU/RAM 上限。",
        "容器映像由多層唯讀層疊加而成，Dockerfile 應將變動頻率低的依賴安裝放在上層、常改的程式碼放在下層以最大化建置快取。",
        "Container Registry 管理映像的 Push/Pull 分發；生產環境務必鎖定不可變版本標籤，並正確設定私有倉庫拉取權限。"
      ]
    },
    {
      id: "m0_l6",
      num: "0.6",
      title: "Kubernetes 完整架構課（從零看懂 Control Plane 與 YAML）",
      estMinutes: 35,
      vizId: "layers",
      firstPrincipleHook: "在單台伺服器上用 docker run 跑一個容器非常輕鬆；但當你需要在 30 台 GPU 伺服器上同時調度 200 個訓練與推論容器，還要做到「某台主機凌晨三點故障時，系統自動把受影響的服務搬去健康節點重啟並重新掛載儲存與網路」，靠人力絕對辦不到。這就是 Kubernetes（簡稱 K8s）誕生的原因。",
      sections: [
        {
          heading: "1. 為什麼需要 Kubernetes？宣告式架構（Declarative Desired State）",
          bodyHtml: `<p>傳統維運是<strong>指令式（Imperative）</strong>的：工程師親手下達步驟指令「先開這台機器 → 啟動容器 A → 啟動容器 B」。這種做法最大的弱點是「沒有自我修復能力」，一旦容器 B 半夜崩潰，它就永遠死了，直到你被鬧鐘吵醒手動重啟。</p>
<p>Kubernetes 徹底改變了遊戲規則，採用<strong>宣告式架構（Declarative Desired State）</strong>。你不需要告訴 K8s「怎麼做」，你只需要遞交一份 YAML 規格書，向 K8s 宣告你的<strong>期望狀態（Desired State）</strong>，例如：「請確保 <code>llm-api</code> 這個推論服務隨時保持 <strong>3 個健康副本</strong>，每個副本分配 1 張 H100 GPU」。</p>
<p>從你按下送出的那一刻起，Kubernetes 內部無數個<strong>協調迴圈（Reconciliation Loop / Control Loop）</strong>就會 24 小時不間斷地執行同一件事：<strong>觀察實際狀態（Current State）→ 比對期望狀態（Desired State）→ 若有落差，立刻自動採取行動修正！</strong>某台節點硬體故障導致副本掉到 2 個？K8s 幾秒內自動在另一台有空 GPU 的節點補開第 3 個副本。這就是現代雲端系統高可用性的核心引擎。</p>`
        },
        {
          heading: "2. Kubernetes 叢集解剖：Control Plane（大腦）與 Worker Node（四肢）",
          bodyHtml: `<p>一個完整的 Kubernetes 叢集（Cluster）由兩大陣營組成：負責思考與決策的 <strong>Control Plane（控制平面）</strong>，以及真正插著 GPU 跑你工作負載的 <strong>Worker Nodes（工作節點）</strong>。在 Nebius Managed Kubernetes 等託管服務中，雲端商會幫你高可用託管整個 Control Plane，你只需要專注管理 Worker Node Group 與上面的應用。</p>
<div class="table-wrap"><table class="spec-table"><thead><tr><th>陣營</th><th>核心元件</th><th>白話職責與運作方式</th></tr></thead><tbody><tr><td><strong>Control Plane</strong></td><td><code>kube-apiserver</code></td><td><strong>唯一的大門與總機</strong>。所有 <code>kubectl</code> 指令、內部元件溝通都必須經過 API Server 驗證權限與格式，沒有任何元件可直接繞過它修改資料庫。</td></tr><tr><td><strong>Control Plane</strong></td><td><code>etcd</code></td><td><strong>叢集的記憶中樞（分散式鍵值資料庫）</strong>。整個叢集所有的 YAML 設定、節點狀態、Secret 全部存在這裡。<code>etcd</code> 壞掉等同於叢集失憶。</td></tr><tr><td><strong>Control Plane</strong></td><td><code>kube-scheduler</code></td><td><strong>資源排程調度員</strong>。看到有新 Pod 誕生（狀態為 <code>Pending</code>），立刻掃描所有 Worker Node 誰有足夠的 CPU、RAM、GPU 且符合規則，決定把它派去哪一台節點。</td></tr><tr><td><strong>Control Plane</strong></td><td><code>kube-controller-manager</code></td><td><strong>巡邏與修復大隊</strong>。內含各種控制器（Deployment、Node、Job Controller 等），持續監控實際狀態與期望狀態的落差並觸發修復。</td></tr><tr><td><strong>Worker Node</strong></td><td><code>kubelet</code></td><td><strong>駐點工頭（每台節點都有一支）</strong>。監聽 API Server 派給本機的任務，指揮容器引擎把 Pod 跑起來，並定期回報節點健康與資源使用率。</td></tr><tr><td><strong>Worker Node</strong></td><td><code>containerd</code></td><td><strong>底層容器執行引擎（Container Runtime）</strong>。真正負責從 Registry 拉取映像、呼叫 Linux Kernel 建立 Namespaces 與 cgroups 啟動容器。</td></tr><tr><td><strong>Worker Node</strong></td><td><code>kube-proxy</code></td><td><strong>本機網路流量導引員</strong>。維護 Linux 核心的網路轉發規則（iptables/IPVS），讓發往虛擬 Service IP 的流量能正確分流到後端健康的 Pod。</td></tr><tr><td><strong>Worker Node (AI 必備)</strong></td><td><strong>NVIDIA GPU Operator / Device Plugin</strong></td><td><strong>GPU 資源翻譯官</strong>。K8s 原生只認識 CPU 與 RAM；裝上它之後，節點上的實體 GPU 才會被回報為可排程的 <code>nvidia.com/gpu</code> 擴充資源。</td></tr></tbody></table></div>`
        },
        {
          heading: "3. 零基礎逐行看懂一份 GPU Pod YAML 設定檔",
          bodyHtml: `<p>YAML 是 Kubernetes 與雲端工程的共通語言，它不是程式語言，只是一種<strong>用「兩個空白鍵縮排」表達層級結構的純文字設定檔</strong>（注意：YAML 嚴禁使用 Tab 鍵縮排！）。<code>key: value</code> 代表屬性，前面加短橫線 <code>-</code> 代表清單中的一個項目。</p>
<p>以下是一份真實的 AI GPU Pod YAML，請跟著右側註解逐行看懂每一個關鍵欄位：</p>
<div class="terminal"><span class="t-cyan">apiVersion:</span> v1                  <span class="t-dim"># 使用的 K8s API 版本</span>
<span class="t-cyan">kind:</span> Pod                       <span class="t-dim"># 要建立的物件種類（Pod 是 K8s 最小排程單位）</span>
<span class="t-cyan">metadata:</span>                       <span class="t-dim"># 物件的身分證資訊</span>
  <span class="t-cyan">name:</span> vllm-llama3-pod         <span class="t-dim"># Pod 的唯一名稱</span>
  <span class="t-cyan">namespace:</span> ai-prod            <span class="t-dim"># 所屬邏輯隔離空間（用來區分 dev / staging / prod）</span>
  <span class="t-cyan">labels:</span>                       <span class="t-dim"># 貼在身上的標籤（Service 靠標籤找人！）</span>
    app: llm-serving
<span class="t-cyan">spec:</span>                           <span class="t-dim"># 期望狀態的核心規格書</span>
  <span class="t-cyan">nodeSelector:</span>                 <span class="t-dim"># 強制指定只排程到貼有這個標籤的節點</span>
    gpu-type: h100-sxm
  <span class="t-cyan">tolerations:</span>                  <span class="t-dim"># 通行證：允許進入標記了 GPU 污點（Taint）的昂貴節點</span>
    - key: "nvidia.com/gpu"
      operator: "Exists"
      effect: "NoSchedule"
  <span class="t-cyan">containers:</span>                   <span class="t-dim"># Pod 裡面要跑的容器清單（通常一個 Pod 跑一個主容器）</span>
    - <span class="t-cyan">name:</span> vllm-engine
      <span class="t-cyan">image:</span> vllm/vllm-openai:v0.6.3   <span class="t-dim"># 鎖定明確版本標籤的容器映像</span>
      <span class="t-cyan">ports:</span>
        - containerPort: 8000          <span class="t-dim"># 容器內服務監聽的 Port</span>
      <span class="t-cyan">resources:</span>                <span class="t-dim"># 硬體資源申請與上限（排程器與 cgroups 的依據！）</span>
        <span class="t-gold">requests:</span>               <span class="t-dim"># 排程器保證至少要預留給我的資源</span>
          cpu: "8"
          memory: "64Gi"
          nvidia.com/gpu: "1"   <span class="t-dim"># 申請 1 張實體 GPU</span>
        <span class="t-gold">limits:</span>                 <span class="t-dim"># cgroups 強制上限（超過記憶體直接 OOMKilled！）</span>
          cpu: "16"
          memory: "96Gi"
          nvidia.com/gpu: "1"   <span class="t-dim"># GPU 資源的 requests 與 limits 必須相等</span>
      <span class="t-cyan">volumeMounts:</span>             <span class="t-dim"># 把外部儲存掛載到容器內的哪個路徑</span>
        - name: model-weights
          mountPath: /models
          readOnly: true
  <span class="t-cyan">volumes:</span>                      <span class="t-dim"># 宣告外部儲存來源（連結到已經申請好的 PVC 領取單）</span>
    - name: model-weights
      persistentVolumeClaim:
        claimName: shared-models-pvc</div>`
        },
        {
          heading: "4. Kubernetes 核心物件全家福：工作負載、網路、設定與儲存",
          bodyHtml: `<p>在實務上，我們很少直接單獨建立一個裸 <code>Pod</code>（因為裸 Pod 一死掉就永遠消失了，不會復活）。我們會用更高層的控制器來管理 Pod，並搭配網路、設定與儲存物件組成完整系統：</p>
<div class="table-wrap"><table class="spec-table"><thead><tr><th>分類</th><th>K8s 物件名稱</th><th>核心功能與 AI 實戰用途</th></tr></thead><tbody><tr><td><strong>工作負載</strong></td><td><strong>Deployment</strong></td><td>管理<strong>無狀態（Stateless）</strong>常駐服務，支援多副本、自動修復與無停機滾動更新。<strong>AI 推論 API（如 vLLM）</strong>的標準首選。</td></tr><tr><td><strong>工作負載</strong></td><td><strong>StatefulSet</strong></td><td>管理<strong>有狀態（Stateful）</strong>服務，保證每個 Pod 擁有固定的網路名稱（如 <code>db-0</code>、<code>db-1</code>）與專屬獨立磁碟。用於資料庫、訊息佇列。</td></tr><tr><td><strong>工作負載</strong></td><td><strong>Job</strong></td><td>管理<strong>跑完就結束（Run-to-Completion）</strong>的批次任務，失敗會自動重試直到成功。用於<strong>AI 模型訓練、資料預處理、離線批次推論</strong>。</td></tr><tr><td><strong>工作負載</strong></td><td><strong>DaemonSet</strong></td><td>強制在叢集內<strong>每一台節點上剛好跑 1 個副本</strong>，新節點加入就自動補上。用於日誌收集器、監控指標採集（DCGM Exporter）、NVIDIA Device Plugin。</td></tr><tr><td><strong>網路連線</strong></td><td><strong>Service</strong></td><td>Pod 隨時會重建且 IP 會變動！Service 提供一個<strong>固定不變的虛擬 IP 與內部 DNS 名稱</strong>，自動把流量負載平衡到符合 <code>labels</code> 的健康 Pod（類型含 <code>ClusterIP</code> 內網、<code>NodePort</code>、<code>LoadBalancer</code> 對外公網）。</td></tr><tr><td><strong>網路連線</strong></td><td><strong>Ingress</strong></td><td>L7 HTTP/HTTPS 智慧入口閘道：根據網域名稱（<code>api.example.com</code>）與 URL 路徑（<code>/v1/chat</code>）將外部流量分發給不同 Service，並集中處理 HTTPS/TLS 憑證加密。</td></tr><tr><td><strong>設定機密</strong></td><td><strong>ConfigMap / Secret</strong></td><td>把設定與程式碼解耦！<code>ConfigMap</code> 存一般設定檔或環境變數；<code>Secret</code> 存資料庫密碼、API Token、TLS 金鑰與私有倉庫憑證（請留意：Secret 預設僅用 Base64 編碼，必須搭配 RBAC 權限與靜態加密保護）。</td></tr><tr><td><strong>持久儲存</strong></td><td><strong>StorageClass → PVC → PV</strong></td><td>三層解耦設計：管理者先定義儲存規格模板 <strong>StorageClass</strong>（如「高速共享檔案系統」）；開發者提交儲存領取單 <strong>PVC（PersistentVolumeClaim）</strong>註明需要 500Gi 與 RWX；K8s 透過 CSI 驅動自動向 Nebius 雲端動態建立底層磁碟物件 <strong>PV（PersistentVolume）</strong>並綁定給 Pod 使用。</td></tr></tbody></table></div>`
        },
        {
          heading: "5. 進階排程控制：NodeSelector、Taints（污點）與 Tolerations（容忍度）",
          bodyHtml: `<p>想像一個真實的雲端災難：你的 Kubernetes 叢集裡有 10 台便宜的純 CPU 節點，以及 4 台每小時數十美元的 8×H100 GPU 節點。如果某天開發者部署了一個只需要 1 顆 CPU 的小型網頁前端，卻沒有任何隔離規則，<code>kube-scheduler</code> 可能會把它排程到昂貴的 H100 節點上，不僅浪費資源，還可能霸佔記憶體導致真正的訓練任務進不去！</p>
<p>Kubernetes 用一組極其優雅的「<strong>排斥 + 通行證</strong>」機制完美解決這個問題：</p>
<ul><li><strong>Taint（污點，貼在節點上）</strong>：你在所有 GPU 節點上貼一張警示牌，例如 <code>nvidia.com/gpu=present:NoSchedule</code>。它的意思是：「<strong>這台節點有特殊污點，沒有通行證的一般 Pod 一律不准進來（NoSchedule）！</strong>」</li><li><strong>Toleration（容忍度，寫在 Pod YAML 裡）</strong>：你只在真正的 GPU 訓練或推論 Pod 裡寫上對應的 <code>tolerations</code> 通行證，允許它們踏入 GPU 節點。</li><li><strong>NodeSelector / Node Affinity（節點選擇器，寫在 Pod YAML 裡）</strong>：請注意一個極經典的考場陷阱！<strong>Toleration 只代表「允許」進入 GPU 節點，但不代表「強制」去 GPU 節點</strong>（如果某台 CPU 節點沒貼污點，帶著 Toleration 的 Pod 還是有可能誤闖 CPU 節點）。因此，標準實戰組合永遠是<strong>雙管齊下</strong>：在 GPU 節點設 <code>Taint</code> 擋住閒雜人等，同時在 GPU Pod 設定 <code>Toleration</code>（拿通行證）+ <code>NodeSelector</code> / <code>nvidia.com/gpu</code> 資源請求（精準鎖定目標 GPU 節點）。</li></ul>`
        }
      ],
      examTraps: [
        "以為在 Pod 上寫了 Toleration 就保證它一定會排程到 GPU 節點：Toleration 只是「不排斥」的通行證，要確保精準落點必須同時搭配 NodeSelector、Node Affinity 或 nvidia.com/gpu 資源請求。",
        "用 Deployment 去跑會執行結束的 AI 訓練任務：Deployment 假設容器應該永遠活著，訓練腳本正常結束（Exit 0）後，Deployment 會以為它掛了而不斷從頭重跑！有限批次訓練任務必須用 Job（或專用訓練 Operator）。",
        "把 K8s Secret 誤當作絕對加密保險箱：Secret 寫在 YAML 裡預設只是 Base64 編碼（任何人一行指令就能解碼），真正的安全依賴 etcd 靜態加密、最小權限 RBAC 與外部金鑰管理系統（KMS）。",
        "忘記在 GPU Pod 中設定 resources.limits 的記憶體上限或設太低：設太低會造成訓練中途觸發 OOMKilled（Exit 137）；而 GPU 資源（nvidia.com/gpu）不可超賣，requests 與 limits 必須填寫相同整數。"
      ],
      keyTakeaways: [
        "Kubernetes 採用宣告式期望狀態與持續協調迴圈（Control Loop），實現自動排程、自我修復與彈性擴縮。",
        "Control Plane（API Server、etcd、Scheduler、Controller Manager）是決策大腦；Worker Node（kubelet、containerd、kube-proxy、NVIDIA Device Plugin）是執行四肢。",
        "工作負載選型：常駐推論 API 用 Deployment、批次訓練用 Job、資料庫用 StatefulSet、每節點必跑監控與驅動代理用 DaemonSet。",
        "網路與儲存解耦：Service 替短命的 Pod 提供穩定虛擬 IP；StorageClass + PVC + PV 實現雲端硬碟與共享檔案系統的動態自動化掛載。",
        "保護昂貴 GPU 節點的標準動作：節點加 Taint 擋住普通任務，GPU Pod 同時加 Toleration 與 NodeSelector/GPU Request。"
      ]
    },
    {
      id: "m0_l7",
      num: "0.7",
      title: "AI CloudOps 工程師的日常思維與 NCO-201 考試心法",
      estMinutes: 20,
      vizId: null,
      firstPrincipleHook: "通過 Nebius AI CloudOps Engineer（NCO-201）認證，並在真實職場勝任 AI CloudOps 工程師，不需要你是演算法博士，也不需要你精通寫前端網頁。它考驗的是一種截然不同的核心能力：在複雜分散式系統中保持冷靜、用系統思維追根究底，並讓價值數百萬美元的 GPU 叢集安全、穩定且高效率地持續運轉。",
      sections: [
        {
          heading: "1. 角色邊界：AI CloudOps Engineer vs Cloud Architect vs ML Researcher",
          bodyHtml: `<p>許多轉職或初入雲端領域的學習者，常在準備考試時迷失方向，不知道自己該深入到哪一層。看清楚三個相鄰角色的職責邊界，能幫你精準聚焦每一分學習時間：</p>
<div class="table-wrap"><table class="spec-table"><thead><tr><th>職位角色</th><th>核心目標</th><th>日常關注重點與工具</th><th>對 GPU 叢集的視角</th></tr></thead><tbody><tr><td><strong>ML Researcher（演算法研究員）</strong></td><td>提升模型準確率、降低 Loss、發明新架構</td><td>PyTorch 模型結構、超參數、資料集配比、論文實驗</td><td>「給我 64 張能跑起來的 H100，最好永遠不要當機。」</td></tr><tr><td><strong>Cloud Architect（雲端架構師）</strong></td><td>設計高層次系統藍圖與技術選型</td><td>系統設計圖、合規規範、跨區域災難復原策略、預算評估</td><td>「這個架構在理論上是否滿足擴展性、安全與商業目標？」</td></tr><tr><td><strong>AI CloudOps Engineer（AI 雲端維運工程師，NCO-201 核心）</strong></td><td><strong>Day-2 實際落地、自動化維運、排錯與效率極大化</strong></td><td>CLI / Terraform（IaC）、Kubernetes 叢集管理、IAM 權限、儲存掛載、監控告警、Runbook 救火、GPU 利用率調校</td><td>「如何讓這 64 張 H100 以 90%+ 利用率穩定跑完 14 天不中斷，出問題時 10 分鐘內定位根因？」</td></tr></tbody></table></div>
<p>這意味著 NCO-201 絕不會考你「反向傳播的偏微分怎麼推導」，但它<strong>一定會考你</strong>：「訓練任務在 Pod 啟動時卡在 <code>Pending</code> 或 <code>ImagePullBackOff</code> 該查哪裡？」、「多機訓練 GPU 利用率只有 15% 該如何區分是儲存 I/O 瓶頸還是 InfiniBand 通訊異常？」、「如何用最小權限原則配置自動化 Service Account？」。</p>`
        },
        {
          heading: "2. 雲端維運三大鐵律：宣告式 IaC、Runbook 與可觀測性三支柱",
          bodyHtml: `<p>要從「能讓機器動起來的新手」蛻變為「值得信賴的 CloudOps 工程師」，必須內化以下三條維運鐵律：</p>
<p><strong>鐵律一：告別手點控制台（ClickOps），擁抱基礎設施即程式碼（IaC）</strong><br>在網頁控制台手動點選建立 1 台 VM 很方便，但當你需要管理 5 個環境、50 個子網路規則與 200 個權限綁定時，手動點擊必然導致「設定漂移（Configuration Drift）」：沒有人記得上個月誰偷改了一條防火牆規則。使用 <strong>Terraform</strong> 等宣告式 IaC 工具，把整個 VPC、叢集、儲存與 IAM 寫成可版本控制、可重複執行的程式碼，才能做到一鍵重建、程式碼審查（Code Review）與零人為手誤。</p>
<p><strong>鐵律二：標準作業手冊（Runbook）思維</strong><br>當線上推論服務在凌晨兩點警報大響，人的大腦在壓力下極易犯錯。成熟的 CloudOps 團隊不會依賴英雄主義，而是事先編寫清晰的 <strong>Runbook（維運排錯手冊）</strong>：遇到 GPU 節點硬體報錯（如 NVIDIA Xid 錯誤）時，標準程序永遠是「<code>cordon</code>（標記不可排程新任務）→ <code>drain</code>（安全遷移現有工作負載）→ 收集 <code>dmesg</code> / <code>nvidia-smi</code> 診斷證據 → 替換或回報雲端支援修復節點」。</p>
<p><strong>鐵律三：可觀測性三支柱（Observability）與四層排錯漏斗</strong><br>你無法修復你看不見的系統。現代監控由三大支柱構成：</p>
<ul><li><strong>Metrics（指標，如 Prometheus / Grafana）</strong>：隨時間變化的數值曲線（GPU 溫度、顯存佔用、網路吞吐、錯誤率），用來觸發告警，告訴你「<strong>哪裡出事了</strong>」。</li><li><strong>Logs（日誌，如 <code>journalctl</code> / <code>kubectl logs</code> / Loki）</strong>：帶時間戳記的離散文字事件，告訴你「<strong>具體報了什麼錯</strong>」。</li><li><strong>Traces（追蹤）</strong>：記錄單一 API 請求穿越負載平衡器、微服務與推論引擎的完整耗時路徑，告訴你「<strong>延遲到底卡在哪一段</strong>」。</li></ul>
<p>當遇到任何未知故障，請強制自己按照<strong>由下而上的四層排錯漏斗</strong>檢查，切忌無頭蒼蠅般亂改設定：<strong>第 1 層：配額與硬體（Quota / GPU 健康 / 節點資源）→ 第 2 層：網路與權限（IAM / Security Group / Routing / DNS）→ 第 3 層：儲存與資料（PVC 綁定 / 掛載點 / 磁碟空間 / I/O 吞吐）→ 第 4 層：應用與 K8s（映像拉取 / YAML 規格 / 程式 OOM 或崩潰日誌）</strong>。</p>`
        },
        {
          heading: "3. NCO-201 考題解剖：情境題結構與五大常見誘答陷阱",
          bodyHtml: `<p>NCO-201 屬於中階實戰型認證，考題幾乎不會出現「請背出某指令的定義」這種死記題，而是大量採用<strong>真實生產情境題（Scenario-Based Questions）</strong>。題幹往往藏有 2 到 3 個決定勝負的關鍵約束字眼（例如：「必須允許多節點同時讀寫」、「禁止節點暴露公網 IP」、「要求最低長期儲存成本」、「確保節點重啟後設定自動生效」）。</p>
<p>熟悉出題者最常設計的<strong>五大誘答選項（Distractors）</strong>，能幫你在考場上瞬間排除錯誤答案：</p>
<ol><li><strong>違反最小權限原則（Least Privilege）的懶人解法</strong>：例如為了省事，直接賦予服務帳號整個專案的 <code>Admin/Owner</code> 權限，或把防火牆開成 <code>0.0.0.0/0</code>。即使技術上「能動」，在雲端認證考試中一律是錯的！</li><li><strong>張冠李戴的儲存或運算選型</strong>：例如題目要求多機共享 Checkpoints 卻選 Block Storage（RWO）；或者題目要求長期冷歸檔卻選最貴的 Local NVMe / 高效能 Shared FS。</li><li><strong>治標不治本（忽略根因）</strong>：例如題目描述 GPU 利用率只有 10% 且磁碟 <code>iowait</code> 極高，誘答選項建議「把 H100 升級成 B200」或「增加更多 GPU 節點」。正確答案一定是先解開 I/O 與資料載入瓶頸。</li><li><strong>單次手動急救取代自動化 / 持久化</strong>：例如只在 SSH 裡手動跑一次 <code>mount</code> 卻沒寫入 <code>/etc/fstab</code>，或手動修改執行中的容器檔案而不是更新 Dockerfile 與重新部署。</li><li><strong>混淆責任層級</strong>：例如誤以為升級容器內的 CUDA Toolkit 可以修復主機端的 NVIDIA Driver 錯誤，或誤以為 Managed Kubernetes 的 Control Plane 需要使用者自己 SSH 進去修補 <code>etcd</code>。</li></ol>`
        },
        {
          heading: "4. 接下來如何攻克 Module 1 至 Module 6？",
          bodyHtml: `<p>恭喜你完成了最硬核、也最關鍵的 Module 0 地基工程！現在你已經具備看懂整個現代 AI 雲端基礎設施的物理語言與操作直覺。接下來的六個核心模組，全部都是把今天學到的底層原理，逐一映射到 <strong>Nebius AI Cloud 的真實服務、CLI 指令、Terraform 資源與排錯實戰</strong>上：</p>
<ul><li><strong>Module 1（平台架構、IAM 與專案階層）</strong>：把最小權限原則落地到 Nebius Tenant、Project、Service Account 與 RBAC 角色管理。</li><li><strong>Module 2（AI 運算、GPU 叢集與資源排程）</strong>：深入 Nebius GPU VMs、H100/H200/B200 節點規格、GPU 健康檢查與配額管理。</li><li><strong>Module 3（網路、VPC 與 InfiniBand 高速互連）</strong>：實戰 Nebius VPC、子網路 CIDR 規劃、Security Groups、NAT 與多機 InfiniBand RDMA 叢集拓撲。</li><li><strong>Module 4（儲存服務與資料管線）</strong>：把 Block、Shared Filesystem 與 Object Storage 三分類落地到 Nebius 儲存服務與高效能訓練資料流。</li><li><strong>Module 5（Managed Kubernetes 與 AI 工作負載調度）</strong>：實戰 Nebius Managed Kubernetes（MK8s）、Node Groups、GPU Operator、CSI 儲存掛載與分散式訓練部署。</li><li><strong>Module 6（IaC 自動化、可觀測性與終極排錯實戰）</strong>：串聯 Terraform、監控告警、Runbook 故障隔離與全真模擬考題演練。</li></ul>
<div class="callout cyan"><strong>學習檢核建議：</strong>進入 Module 1 之前，請試著不看教材，用自己的話回答三個問題：（1）70B 模型推論與訓練的顯存為什麼差了快十倍？（2）為什麼多機訓練不能只靠 Block Disk 與一般乙太網路？（3）當一個 Kubernetes GPU Pod 報錯卡住時，你的前三個排查步驟是什麼？若這三題都能流暢講出底層原因，你的地基就已經非常穩固了。</div>`
        }
      ],
      examTraps: [
        "讀題過快漏看關鍵約束詞：如「最具成本效益（most cost-effective）」、「零停機（zero downtime）」、「最小權限（least privilege）」，這些字眼往往直接淘汰三個看似可行的選項。",
        "被「技術上能動」的選項誘惑：給 Admin 權限、開 0.0.0.0/0 防火牆、手動進容器改檔在現實中雖然能暫時動起來，但全都是 NCO-201 嚴格否決的反模式。",
        "遇到效能低落就反射性加硬體：CloudOps 的核心價值在於先透過 Metrics 與 Logs 定位瓶頸（CPU、I/O、網路還是顯存），對症下藥而非盲目擴容。"
      ],
      keyTakeaways: [
        "AI CloudOps Engineer 專注於 Day-2 自動化落地、高可用維運、安全合規與 GPU 算力效率極大化，而非撰寫演算法模型。",
        "維運三大鐵律：用 IaC（Terraform）消除手動設定漂移、用 Runbook 標準化故障處理、用 Metrics/Logs/Traces 建立全面可觀測性。",
        "遇到故障堅持四層排錯漏斗：硬體與配額 → 網路與權限 → 儲存與 I/O → 應用與 K8s 層。",
        "攻克 NCO-201 情境題的秘訣：圈出題幹約束條件，優先排除違反最小權限、選錯儲存類型、治標不治本與無法自動持久化的選項。"
      ]
    }
  ]
};
