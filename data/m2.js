window.COURSE_MODULES = window.COURSE_MODULES || {};
window.COURSE_MODULES.m2 = {
  id: "m2",
  title: "Module 2: Platform Automation & Maintenance",
  weight: "Domain 4 · ~25%",
  summary: "深入掌握 Nebius AI Cloud 的自動化控制平面與全生命週期維運：從 Nebius CLI 專案 Profile 治理、Terraform 宣告式 IaC 與 Remote State、零停機維護與 Kubernetes 節點排空，到 NVIDIA Xid 與 DCGM 硬體故障分診、三層效能瓶頸取證，以及統一可觀測性與事件升級實務。",
  lessons: [
    {
      id: "m2_l1",
      num: "2.1",
      title: "Nebius CLI 深度實戰與專案 Profile 治理",
      estMinutes: 25,
      vizId: null,
      firstPrincipleHook: "Web Console 適合探索與一次性觀察，但無法構成可重複、可稽核的雲端維運。從第一性原理看，Nebius CLI 是直接對接 Control Plane API 的確定性介面：每一條指令都能寫入腳本、納入版本控制，並透過明確的 Profile 隔離，徹底杜絕「在錯誤專案誤刪生產環境 GPU 叢集」的人為災難。",
      sections: [
        {
          heading: "1. Nebius CLI 的控制平面架構與認證模型",
          bodyHtml: `
<p>Nebius AI Cloud 的所有操作，無論是透過 Web Console、Terraform Provider 或是 Nebius CLI，底層都指向同一套 Control Plane API（預設端點為 <code>api.nebius.cloud</code>）。CLI 的價值在於將高階的維運意圖直接轉換為結構化的 API 請求，同時支援互動式排查與 CI/CD 管線自動化。</p>
<p>在認證（Authentication）層面，CloudOps 必須嚴格區分兩種身分憑證模型：</p>
<ul>
  <li><strong>人類工程師互動登入（Federated User / OIDC）：</strong>透過 <code>auth.nebius.com</code> 進行瀏覽器單一登入（SSO），CLI 會在本地取得具時效性的 Access Token。這適合日常排錯與臨時操作，具備完整的人員稽核軌跡。</li>
  <li><strong>自動化系統與 CI/CD（Service Account + Authorized Key）：</strong>透過預先建立的 Service Account 與非對稱金鑰對（Private/Public Key）簽發短期 JWT 換取 Token，不依賴瀏覽器互動，適合 Terraform 管線、排程備份與自動擴縮腳本。</li>
</ul>
<div class="callout cyan">
  <strong>第一性原理核心：</strong>Nebius 資源階層為 <code>Tenant（租戶） → Project（專案） → Resource（資源）</code>。絕大多數 API 呼叫都需要明確的 <code>parent_id</code>（通常是 <code>project-e00...</code>）。如果未妥善綁定環境脈絡，跨專案操作極易發生權限錯誤或資源建錯位置。
</div>
`
        },
        {
          heading: "2. Profile 治理與「一個 Project 對應一個 Profile」黃金法則",
          bodyHtml: `
<p>在多環境架構（例如 <code>dev</code>、<code>staging</code>、<code>prod-training</code>、<code>prod-inference</code>）中，最常見的維運事故是工程師昨天剛在 <code>dev</code> 執行清理腳本，今天忘記切換上下文，直接對 <code>prod</code> 執行了刪除指令。Nebius CLI 透過 <strong>Profile</strong> 機制解決此問題，將端點、認證來源與預設的 <code>parent-id</code> 封裝為獨立設定檔。</p>
<p>業界與 NCO-201 考試強烈建議遵循<strong>「一個 Project 對應一個 Profile」</strong>的治理原則。以下為建立生產專案 Profile 的標準指令與逐參數拆解：</p>
<pre class="terminal"><span class="t-dim"># 建立專屬生產訓練專案的 CLI Profile</span>
<span class="t-green">nebius profile create</span> <span class="t-cyan">--profile</span> prod-ml-train \
  <span class="t-cyan">--endpoint</span> api.nebius.cloud \
  <span class="t-cyan">--federation-endpoint</span> auth.nebius.com \
  <span class="t-cyan">--parent-id</span> project-e00a1b2c3d4e5f6g7h</pre>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>參數（Flag）</th>
        <th>設定值範例</th>
        <th>底層作用與治理意義</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><code>--profile</code></td>
        <td><code>prod-ml-train</code></td>
        <td>指定本地 Profile 名稱。建議採用 <code>&lt;環境&gt;-&lt;用途&gt;</code> 命名規則，一眼辨識風險等級。</td>
      </tr>
      <tr>
        <td><code>--endpoint</code></td>
        <td><code>api.nebius.cloud</code></td>
        <td>指定 Nebius Control Plane API 閘道位址，所有資源操作皆發往此端點。</td>
      </tr>
      <tr>
        <td><code>--federation-endpoint</code></td>
        <td><code>auth.nebius.com</code></td>
        <td>指定身分聯邦（Identity Federation）認證伺服器，用於 OIDC 登入與 Token 換發。</td>
      </tr>
      <tr>
        <td><code>--parent-id</code></td>
        <td><code>project-e00...</code></td>
        <td>將此 Profile 預設綁定至特定 Project ID，後續建立或列舉資源時無須重複手動輸入專案 ID。</td>
      </tr>
    </tbody>
  </table>
</div>
<p>日常切換與驗證目前上下文（Context）的必備指令如下：</p>
<pre class="terminal"><span class="t-dim"># 1. 檢視目前啟用的 Profile（執行任何破壞性指令前務必確認）</span>
<span class="t-green">nebius profile current</span>

<span class="t-dim"># 2. 列出本機所有已設定的 Profile</span>
<span class="t-green">nebius profile list</span>

<span class="t-dim"># 3. 永久切換預設 Profile</span>
<span class="t-green">nebius profile activate</span> dev-sandbox

<span class="t-dim"># 4. 驗證目前登入身分與所屬租戶權限</span>
<span class="t-green">nebius iam whoami</span></pre>
`
        },
        {
          heading: "3. 全域旗標（Global Flags）與自動化管線輸出控制",
          bodyHtml: `
<p>Nebius CLI 提供一組適用於所有子指令的全域旗標（Global Flags），是撰寫穩健維運腳本與快速除錯的關鍵：</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>全域旗標</th>
        <th>可選值 / 用法</th>
        <th>實務場景與最佳實踐</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><code>-p</code> / <code>--profile</code></td>
        <td><code>-p prod-ml-train</code></td>
        <td>單次指令覆寫 Profile，<strong>不影響全域預設狀態</strong>。撰寫自動化腳本時，強烈建議每條指令顯式加上 <code>-p</code>，避免受執行環境的預設 Profile 污染。</td>
      </tr>
      <tr>
        <td><code>--format</code></td>
        <td><code>yaml</code> | <code>json</code> | <code>jsonpath</code> | <code>table</code></td>
        <td>控制輸出格式。人類檢視用 <code>table</code> 或 <code>yaml</code>；搭配 <code>jq</code> 進行程式解析用 <code>json</code>；直接擷取單一欄位用 <code>jsonpath</code>。</td>
      </tr>
      <tr>
        <td><code>--debug</code></td>
        <td>布林開關（無須參數值）</td>
        <td>輸出完整 API 請求標頭、Payload、gRPC 狀態碼與 <strong>Request ID / Trace ID</strong>。排查權限拒絕或向 Nebius Support 提報工單時必備。</td>
      </tr>
    </tbody>
  </table>
</div>
<p>以下示範如何在日常維運中結合 <code>-p</code>、<code>--format</code> 與管線工具精準擷取資源資訊：</p>
<pre class="terminal"><span class="t-dim"># 以表格形式快速盤點特定專案內的運算執行個體</span>
<span class="t-green">nebius</span> <span class="t-cyan">-p</span> prod-ml-train compute instance list <span class="t-cyan">--format</span> table

<span class="t-dim"># 以 JSON 輸出並透過 jq 篩選所有處於 RUNNING 狀態的 GPU 節點 ID</span>
<span class="t-green">nebius</span> <span class="t-cyan">-p</span> prod-ml-train compute instance list <span class="t-cyan">--format</span> json | \
  jq -r '.items[] | select(.status.state=="RUNNING") | .metadata.id'

<span class="t-dim"># 直接使用 jsonpath 擷取單一執行個體的內部 IP 位址</span>
<span class="t-green">nebius</span> <span class="t-cyan">-p</span> prod-ml-train compute instance get <span class="t-cyan">--id</span> computeinstance-e00xyz \
  <span class="t-cyan">--format</span> jsonpath='{.status.network_interfaces[0].ip_address.address}'</pre>
`
        },
        {
          heading: "4. Nebius CLI 六大核心命名空間（Namespaces）全圖",
          bodyHtml: `
<p>Nebius CLI 採用嚴格的階層式動詞設計：<code>nebius &lt;namespace&gt; &lt;resource&gt; &lt;action&gt;</code>。理解六大核心命名空間的職責邊界，能讓你在壓力極大的故障現場迅速定位指令：</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>命名空間（Namespace）</th>
        <th>管理資源範疇</th>
        <th>高頻 CloudOps 指令範例</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><code>nebius compute</code></td>
        <td>GPU/CPU 虛擬機（Instance）、網路磁碟（Disk）、共享檔案系統（Filesystem）、GPU Cluster（InfiniBand Fabric）。</td>
        <td><code>nebius compute instance list</code><br><code>nebius compute disk create</code><br><code>nebius compute gpu-cluster list</code></td>
      </tr>
      <tr>
        <td><code>nebius storage</code></td>
        <td>S3 相容 Object Storage Buckets、生命週期規則、Bucket 存取策略與配額檢視。</td>
        <td><code>nebius storage bucket list</code><br><code>nebius storage bucket get --name ml-checkpoints</code></td>
      </tr>
      <tr>
        <td><code>nebius mk8s</code></td>
        <td>Managed Kubernetes 叢集控制平面（Cluster）與 GPU/CPU 節點群組（Node Group），以及 kubeconfig 憑證取得。</td>
        <td><code>nebius mk8s cluster list</code><br><code>nebius mk8s node-group update</code><br><code>nebius mk8s cluster get-credentials --id &lt;ID&gt;</code></td>
      </tr>
      <tr>
        <td><code>nebius iam</code></td>
        <td>租戶與專案管理、群組（Group）、Service Account、授權金鑰（Auth Public Key）與 Access Permit（RBAC）。</td>
        <td><code>nebius iam whoami</code><br><code>nebius iam service-account list</code><br><code>nebius iam access-permit create</code></td>
      </tr>
      <tr>
        <td><code>nebius maintenance</code></td>
        <td>雲端底層主機的計畫性與非計畫性維護事件（Maintenance Event）查詢、影響資源盤點與維護視窗重新排程。</td>
        <td><code>nebius maintenance v1alpha1 event list</code><br><code>nebius maintenance v1alpha1 event update</code></td>
      </tr>
      <tr>
        <td><code>nebius kms</code></td>
        <td>金鑰管理服務（Key Management Service）：客戶自管金鑰（CMEK）、金鑰輪替與磁碟/Bucket 靜態加密綁定。</td>
        <td><code>nebius kms symmetric-key list</code><br><code>nebius kms symmetric-key rotate</code></td>
      </tr>
    </tbody>
  </table>
</div>
`
        },
        {
          heading: "5. 實戰排錯演練：使用 --debug 追查權限與上下文異常",
          bodyHtml: `
<p><strong>情境：</strong>你在執行 <code>nebius mk8s cluster list</code> 時收到 <code>rpc error: code = PermissionDenied</code> 或回傳空清單，但你在 Web Console 明明看得到叢集。請按照以下步驟進行第一性原理排錯：</p>
<ol>
  <li><strong>確認目前 Profile 與 <code>parent-id</code>：</strong>執行 <code>nebius profile current</code> 與 <code>nebius config list</code>，檢查是否不小心切到了 <code>dev</code> 專案，導致查詢的是錯誤的 <code>parent-id</code>。</li>
  <li><strong>驗證身分與 Token 狀態：</strong>執行 <code>nebius iam whoami</code>。若顯示 Token 過期或帳號為個人測試帳號而非具備 <code>admin</code>/<code>editor</code> 角色的帳號，重新執行 <code>nebius iam get-access-token</code> 或重新認證。</li>
  <li><strong>開啟 <code>--debug</code> 擷取底層請求：</strong></li>
</ol>
<pre class="terminal"><span class="t-green">nebius</span> <span class="t-cyan">-p</span> prod-ml-train mk8s cluster list <span class="t-cyan">--debug</span>
<span class="t-dim"># 關鍵輸出片段：</span>
<span class="t-gold">DEBUG</span> gRPC method=/nebius.mk8s.v1.ClusterService/List
<span class="t-gold">DEBUG</span> request={"parent_id":"project-e00wrongid999"}
<span class="t-red">ERROR</span> code=PermissionDenied desc="subject lacks mk8s.cluster.list on project-e00wrongid999" request_id=req-9f8e7d6c5b</pre>
<p>透過 <code>--debug</code>，你立即能分辨兩類截然不同的根因：是本地 Profile 填錯了 <code>parent_id</code>，還是你的帳號在 IAM 層級確實缺少 <code>mk8s.cluster.list</code> 權限。若權限設定正確卻依然報錯，記錄輸出中的 <code>request_id=req-9f8e7d6c5b</code> 即可直接交給 Nebius Support 進行後端追蹤。</p>
`
        }
      ],
      examTraps: [
        "不要在多個專案共用同一個 CLI Profile 並頻繁手動覆寫 --parent-id；考試與最佳實踐都強調「一個 Project 對應一個 Profile」，搭配 -p 顯式指定。",
        "忘記區分 --format jsonpath 與 --format json：前者無須外部工具即可直接抽取單一欄位，後者適合交給 jq 做複雜條件過濾。",
        "遇到 API 異常時只截圖模糊的錯誤文字而未附帶 --debug 產生的 Request ID，這會導致 Support 無法在後端日誌精準定位請求。"
      ],
      keyTakeaways: [
        "建立 Profile 時必須明確指定 --profile、--endpoint（api.nebius.cloud）、--federation-endpoint（auth.nebius.com）與 --parent-id。",
        "執行破壞性操作前養成先跑 nebius profile current 的習慣，並在腳本中強制使用 -p/--profile。",
        "熟記 compute、storage、mk8s、iam、maintenance、kms 六大命名空間的職責分工，並善用 --debug 進行 gRPC 層級排錯。"
      ]
    },
    {
      id: "m2_l2",
      num: "2.2",
      title: "Terraform 基礎設施即程式碼（IaC）從零到實戰",
      estMinutes: 30,
      vizId: "iac_viz",
      firstPrincipleHook: "手動在網頁上點擊建立一台 H100 虛擬機只需要 3 分鐘，但當你需要管理 16 個節點群組、對應的 InfiniBand Fabric、網路磁碟、VPC 子網與數十條 IAM 規則，並確保 staging 與 prod 環境完全一致時，人腦與指令式腳本必然崩潰。Terraform 的本質是「宣告最終狀態（Desired State）」，讓引擎自動計算最小差異並安全收斂。",
      sections: [
        {
          heading: "1. 宣告式（Declarative）vs 指令式（Imperative）的本質差異",
          bodyHtml: `
<p>許多初學者會問：「我已經會寫 Bash 腳本呼叫 <code>nebius compute instance create</code> 了，為什麼還需要 Terraform？」答案在於<strong>冪等性（Idempotency）</strong>與<strong>狀態追蹤（State Tracking）</strong>。</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>比較維度</th>
        <th>指令式（Imperative，如 Bash + CLI）</th>
        <th>宣告式（Declarative，如 Terraform HCL）</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>核心邏輯</strong></td>
        <td>描述「怎麼做（How）」：步驟 1 建 VPC、步驟 2 建磁碟、步驟 3 建 VM。</td>
        <td>描述「最終要長什麼樣（What）」：我需要 1 張 500GB SSD 掛載在 1 台 8x H100 VM 上。</td>
      </tr>
      <tr>
        <td><strong>重複執行結果</strong></td>
        <td>缺乏冪等性：重跑一次腳本通常會報錯「資源已存在」，或意外建立重複的昂貴 GPU 資源。</td>
        <td>原生具備冪等性：若實際基礎設施與程式碼一致，執行 <code>terraform apply</code> 不會做任何變更（0 to add, 0 to change, 0 to destroy）。</td>
      </tr>
      <tr>
        <td><strong>變更與刪除管理</strong></td>
        <td>若要修改磁碟大小或縮減節點，必須另外撰寫複雜的 <code>if/else</code> 判斷與清理腳本。</td>
        <td>只需修改 <code>.tf</code> 中的數字，引擎自動對比 <code>tfstate</code> 與雲端現況，計算出精準的差異執行計畫（Execution Plan）。</td>
      </tr>
      <tr>
        <td><strong>相依性排序</strong></td>
        <td>工程師必須手動排列執行順序並撰寫輪詢等待（wait loop）。</td>
        <td>Terraform 自動建立有向無環圖（DAG），能平行建立無相依資源，並自動等待前置資源就緒。</td>
      </tr>
    </tbody>
  </table>
</div>
`
        },
        {
          heading: "2. 逐行拆解真實的 Nebius Terraform 設定檔（.tf）",
          bodyHtml: `
<p>一個標準的 Nebius Terraform 專案由四種核心區塊組成：<code>terraform / provider</code>（外掛與認證設定）、<code>variable</code>（外部輸入參數）、<code>resource</code>（實際管理的雲端資源）以及 <code>output</code>（對外輸出的關鍵值）。以下為一份可直接對應 Nebius Provider 概念的完整範例：</p>
<pre class="terminal"><span class="t-dim"># 1. 宣告所需 Provider 與版本鎖定（確保團隊使用相同版本）</span>
<span class="t-cyan">terraform</span> {
  required_version = ">= 1.6.0"
  required_providers {
    nebius = {
      source  = "terraform-provider.storage.eu-north1.nebius.cloud/nebius/nebius"
      version = "~> 0.5"
    }
  }
}

<span class="t-dim"># 2. 初始化 Nebius Provider（認證通常透過環境變數 NEBIUS_IAM_TOKEN 或 Service Account Key 注入）</span>
<span class="t-cyan">provider</span> <span class="t-gold">"nebius"</span> {}

<span class="t-dim"># 3. 參數化設計：避免將 Project ID 或規格寫死（Hardcode）</span>
<span class="t-cyan">variable</span> <span class="t-gold">"project_id"</span> {
  type        = string
  description = "Nebius Project ID (parent_id)"
}

<span class="t-cyan">variable</span> <span class="t-gold">"subnet_id"</span> {
  type        = string
  description = "Target VPC Subnet ID"
}

<span class="t-dim"># 4. 定義持久化開機磁碟（Network SSD）</span>
<span class="t-cyan">resource</span> <span class="t-gold">"nebius_compute_v1_disk"</span> <span class="t-green">"gpu_boot_disk"</span> {
  parent_id       = var.project_id
  name            = "h100-worker-01-boot"
  block_size_bytes = 4096
  size_gibibytes  = 200
  type            = "NETWORK_SSD"
  source_image_family = {
    image_family = "ubuntu22.04-cuda12"
  }
}

<span class="t-dim"># 5. 定義 GPU 虛擬機執行個體（隱式相依於上方磁碟）</span>
<span class="t-cyan">resource</span> <span class="t-gold">"nebius_compute_v1_instance"</span> <span class="t-green">"gpu_worker"</span> {
  parent_id = var.project_id
  name      = "h100-worker-01"
  resources = {
    platform = "gpu-h100-sxm"
    preset   = "8gpu-128vcpu-1600gb"
  }
  boot_disk = {
    attach_mode   = "READ_WRITE"
    existing_disk = {
      id = nebius_compute_v1_disk.gpu_boot_disk.id  <span class="t-dim"># 引用磁碟 ID，Terraform 自動先建磁碟再建 VM</span>
    }
  }
  network_interfaces = [{
    name       = "eth0"
    subnet_id  = var.subnet_id
    ip_address = {}
  }]
}

<span class="t-dim"># 6. 輸出建立完成後的關鍵資訊供後續腳本或 Ansible 使用</span>
<span class="t-cyan">output</span> <span class="t-gold">"worker_instance_id"</span> {
  value = nebius_compute_v1_instance.gpu_worker.id
}</pre>
<p><strong>關鍵機制解析：</strong>注意 <code>boot_disk.existing_disk.id</code> 引用了 <code>nebius_compute_v1_disk.gpu_boot_disk.id</code>。這種語法建立了<strong>隱式相依（Implicit Dependency）</strong>，Terraform 會在 DAG 圖中自動排程：建立時「先建磁碟，再建 VM」；銷毀時則自動反序「先刪 VM，再刪磁碟」。</p>
`
        },
        {
          heading: "3. Terraform 五大核心生命週期指令深度解析",
          bodyHtml: `
<p>在生產環境操作 Terraform 時，必須嚴格遵守標準工作流，切忌跳過計畫預覽直接套用：</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>指令</th>
        <th>底層行為</th>
        <th>CloudOps 必看重點</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><code>terraform init</code></td>
        <td>下載 Nebius Provider 外掛、初始化模組（Modules）並連接 Remote State Backend。</td>
        <td>變更 Provider 版本或 Backend 設定時，需執行 <code>terraform init -reconfigure</code> 或 <code>-upgrade</code>。</td>
      </tr>
      <tr>
        <td><code>terraform validate</code></td>
        <td>離線檢查 HCL 語法、資源屬性名稱與型別是否合法。</td>
        <td>不存取雲端 API，速度極快，適合放在 Git Pre-commit Hook 或 CI 第一關。</td>
      </tr>
      <tr>
        <td><code>terraform plan</code></td>
        <td>向 Nebius API 刷新現況，比對程式碼與 <code>tfstate</code>，輸出預計執行計畫（Dry-run）。</td>
        <td><strong>高度警戒 <code>-/+</code>（destroy and then create replacement）！</strong>某些屬性變更（如更改開機磁碟來源映像或 VM 平台型號）會強制重建資源，可能導致停機與 Local NVMe 資料遺失。</td>
      </tr>
      <tr>
        <td><code>terraform apply</code></td>
        <td>依照計畫向 Nebius Control Plane 發送 API 呼叫，並更新 <code>tfstate</code>。</td>
        <td>生產環境建議先執行 <code>terraform plan -out=tfplan</code>，經團隊 Review 後再執行 <code>terraform apply tfplan</code>，確保套用的與審查的完全一致。</td>
      </tr>
      <tr>
        <td><code>terraform destroy</code></td>
        <td>依相依性反序刪除目前 State 管理的所有雲端資源。</td>
        <td>極高風險指令。對生產資料庫或重要儲存 Bucket 應加上 <code>lifecycle { prevent_destroy = true }</code> 作為防呆護欄。</td>
      </tr>
    </tbody>
  </table>
</div>
`
        },
        {
          heading: "4. terraform.tfstate 內部機制、Remote State 與 State Locking",
          bodyHtml: `
<p>Terraform 之所以知道「雲端上哪一台 ID 為 <code>computeinstance-e00...</code> 的機器對應程式碼裡的 <code>gpu_worker</code>」，全靠狀態檔 <code>terraform.tfstate</code>。它是一份 JSON 檔案，記錄了每個資源的雲端真實 ID、屬性快照與相依關係。</p>
<div class="callout red">
  <strong>絕對禁止的團隊反模式（Anti-pattern）：</strong>將 <code>terraform.tfstate</code> 留在個人筆電上，或將它直接 commit 進 Git 儲存庫。原因有二：第一，<code>tfstate</code> 經常包含明文敏感資訊（如憑證、初期密碼、私有端點）；第二，兩人同時修改本地 State 會造成不可逆的狀態分叉與資源孤兒化。
</div>
<p>在 Nebius 團隊協作環境中，標準架構是啟用 <strong>Remote State + State Locking</strong>：</p>
<ul>
  <li><strong>Remote State（遠端狀態儲存）：</strong>利用 Nebius Object Storage（完全相容 S3 協定）的專用加密 Bucket 集中存放 <code>tfstate</code>，並開啟 Bucket Versioning（版本控制）以便誤操作時回溯歷史狀態。</li>
  <li><strong>State Locking（狀態鎖定）：</strong>當工程師 A 正在執行 <code>terraform apply</code> 時，後端會自動建立鎖定記錄（Lock）。若工程師 B 同時執行 <code>apply</code>，Terraform 會立即阻擋並提示鎖定持有者，徹底防止並發寫入導致的 State 損毀（Race Condition）。</li>
</ul>
<pre class="terminal"><span class="t-dim"># 在 backend 區塊設定 Nebius Object Storage 作為 Remote State</span>
<span class="t-cyan">terraform</span> {
  backend <span class="t-gold">"s3"</span> {
    bucket                      = "nebius-prod-tfstate-bucket"
    key                         = "ml-cluster/prod/terraform.tfstate"
    region                      = "eu-north1"
    endpoints                   = { s3 = "https://storage.eu-north1.nebius.cloud" }
    skip_credentials_validation = true
    skip_region_validation      = true
    skip_requesting_account_id  = true
    use_lockfile                = true  <span class="t-dim"># 啟用 S3 原生鎖定機制（Terraform 1.10+）</span>
  }
}</pre>
`
        },
        {
          heading: "5. Configuration Drift（組態漂移）偵測與 Nebius Solutions Library",
          bodyHtml: `
<p><strong>什麼是組態漂移（Configuration Drift）？</strong>當某位工程師在凌晨三點為了緊急救火，直接登入 Nebius Web Console 手動加大了一台 VM 的磁碟，或透過 CLI 手動新增了一條防火牆規則，此時「雲端實際狀態」與「Git 裡的 <code>.tf</code> 程式碼」之間便出現了不一致，這就是 Drift。</p>
<p><strong>偵測與安全收斂標準流程：</strong></p>
<ol>
  <li><strong>唯讀偵測（不改動雲端資源）：</strong>執行 <code>terraform plan -refresh-only</code>。Terraform 會向 Nebius API 查詢現況並清楚列出「在 Terraform 外部被修改的屬性」。</li>
  <li><strong>決定收斂方向：</strong>
    <ul>
      <li>若該手動變更屬於違規操作（應還原）：直接執行標準 <code>terraform plan</code> 並 <code>apply</code>，將雲端環境強制拉回程式碼定義的標準狀態。</li>
      <li>若該緊急變更需要保留：<strong>先修改 <code>.tf</code> 程式碼使其符合現況</strong>，再跑 <code>terraform plan</code> 確認顯示 <code>No changes</code>，將程式碼合併回 Git。</li>
      <li>若某些資源已在外部手動建立但想納入 Terraform 納管：使用 <code>terraform import</code>（或 HCL <code>import {}</code> 區塊）將既有的雲端資源 ID 匯入 State。</li>
    </ul>
  </li>
</ol>
<p><strong>善用 Nebius Solutions Library：</strong>建置完整的生產級 AI 基礎設施（例如 Managed Kubernetes + GPU Node Groups + Shared Filesystem + Slurm + Observability Stack）時，不應從空白檔案從頭手寫。Nebius 官方提供開源的 <strong>Nebius Solutions Library</strong>，內含經過驗證的預建 Terraform 模板與模組。CloudOps 工程師應以此為起點，透過變數檔（<code>terraform.tfvars</code>）客製化叢集規模、區域與網路拓撲，大幅縮短部署時間並降低架構配置錯誤。</p>
`
        }
      ],
      examTraps: [
        "在 terraform plan 輸出中看到 ~（update in-place）與 -/+（destroy and replace）必須高度區分：後者會先刪除舊資源再重建，對運行中的 GPU VM 會造成立即停機與 Local NVMe 資料清空。",
        "永遠不要把 terraform.tfstate 提交至 Git 儲存庫，也不要在團隊環境依賴本地 State；正確答案一定是 Remote State（Nebius Object Storage）加上 State Locking。",
        "手動在 Console 修改資源後發生 Drift，若想保留該變更，正確做法是更新 .tf 程式碼與之對齊，而不是直接執行 terraform apply 把緊急修復覆蓋掉。"
      ],
      keyTakeaways: [
        "Terraform 透過宣告式 HCL 與 DAG 相依圖實現冪等性部署，徹底取代脆弱的指令式建置腳本。",
        "生產環境標準工作流為 init → validate → plan -out=tfplan → Review → apply tfplan。",
        "使用 Nebius Object Storage 託管加密且啟用版本控制的 Remote State，並搭配 State Locking 避免團隊並發覆寫。",
        "優先採用 Nebius Solutions Library 的官方 Terraform 模板建置複雜的 MK8s、Slurm 與 GPU 叢集堆疊。"
      ]
    },
    {
      id: "m2_l3",
      num: "2.3",
      title: "計畫性與非計畫性維護：Zero-Downtime 節點排空流程",
      estMinutes: 25,
      vizId: "maint_viz",
      firstPrincipleHook: "雲端不是抽象的魔法，底層依然是會發熱、需要更新韌體與更換零件的實體伺服器與光模組。高可用 AI 平台的目標不是「祈禱硬體永遠不維護」，而是將維護事件轉化為可預期、無資料遺失、無服務中斷的標準自動化排空作業。",
      sections: [
        {
          heading: "1. 計畫性維護 vs 非計畫性維護：為什麼 GPU 節點無法 Live Migration？",
          bodyHtml: `
<p>在傳統 CPU 雲端環境中，底層實體主機（Hypervisor）更新時常使用「線上遷移（Live Migration）」，將記憶體頁即時搬移至另一台主機，使用者幾乎無感。然而，在 AI GPU 雲端環境中，這個假設<strong>並不成立</strong>：</p>
<ul>
  <li><strong>物理直通限制（PCIe Passthrough & NVLink）：</strong>GPU 節點直接獨佔實體 H100/H200/B200 GPU、NVSwitch 拓撲與 InfiniBand HCA 網卡。這些硬體的 VRAM 狀態（動輒 640GB 至 1.4TB）與 RDMA 佇列無法透過網路透明遷移至另一台實體機。</li>
  <li><strong>因此，GPU 主機維護通常伴隨「停止並於健康主機重啟（Stop / Start 或節點替換）」。</strong></li>
</ul>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>維護類型</th>
        <th>觸發原因</th>
        <th>通知視窗與 CloudOps 應對策略</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>計畫性維護（Planned Maintenance）</strong></td>
        <td>底層韌體升級、安全性修補、Hypervisor 更新、資料中心電力或網路設備例行檢修。</td>
        <td>Nebius 會提前發出維護通知並提供可調整的維護視窗（Scheduled Window）。CloudOps 應主動<strong>重新排程</strong>至離峰或 Checkpoint 完成後，並提前執行 Graceful Drain。</td>
      </tr>
      <tr>
        <td><strong>非計畫性維護（Unplanned Maintenance）</strong></td>
        <td>突發硬體故障（例如 HBM 嚴重 ECC 錯誤、電源模組失效、InfiniBand 交換器埠損壞）或緊急零日漏洞修補。</td>
        <td>通知時間極短甚至直接發生節點失聯。必須依賴事前的架構韌性：定期 Checkpointing、自動化節點健康檢查（Node Problem Detector）與 Kubernetes 自動重新排程。</td>
      </tr>
    </tbody>
  </table>
</div>
`
        },
        {
          heading: "2. 使用 Nebius CLI 盤點、檢視與重新排程維護事件",
          bodyHtml: `
<p>CloudOps 不應等到告警響起才發現維護事件。應將 <code>nebius maintenance</code> 整合至每日巡檢或自動化告警中，主動掌握即將受影響的節點與最後期限（Deadline）：</p>
<pre class="terminal"><span class="t-dim"># 1. 列出專案中所有即將進行或進行中的維護事件</span>
<span class="t-green">nebius</span> <span class="t-cyan">-p</span> prod-ml-train maintenance v1alpha1 event list <span class="t-cyan">--format</span> table

<span class="t-dim"># 2. 檢視單一維護事件的詳細影響（受影響的 Instance ID、維護類型、最晚可延後期限）</span>
<span class="t-green">nebius</span> <span class="t-cyan">-p</span> prod-ml-train maintenance v1alpha1 event get \
  <span class="t-cyan">--id</span> maintenanceevent-e00abc123 <span class="t-cyan">--format</span> yaml

<span class="t-dim"># 3. 將計畫性維護重新排程至團隊指定的離峰維護視窗（例如週末 UTC 02:00）</span>
<span class="t-green">nebius</span> <span class="t-cyan">-p</span> prod-ml-train maintenance v1alpha1 event update \
  <span class="t-cyan">--id</span> maintenanceevent-e00abc123 \
  <span class="t-cyan">--scheduled-at</span> "2026-05-10T02:00:00Z"</pre>
<p><strong>關鍵檢查點：</strong>在檢視維護事件詳情時，務必核對兩個欄位：<code>affected_resources</code>（確認受影響的是推論節點、單機訓練節點，還是大型分散式訓練叢集中的其中一員）以及 <code>reschedulable_until</code>（允許重新排程的最晚截止時間；超過此期限系統將強制執行維護）。</p>
`
        },
        {
          heading: "3. Kubernetes 零停機排空標準作業程序（Cordon → Drain → Uncordon）",
          bodyHtml: `
<p>在 Nebius Managed Kubernetes（MK8s）中，當某台 GPU 節點即將進入維護時，絕對不能直接重啟或刪除 VM，否則該節點上的推論請求會直接斷線（502/504），訓練程序也無法執行優雅退出。正確流程包含四個嚴謹步驟：</p>
<pre class="terminal"><span class="t-dim"># Step 1: 封鎖節點（Cordon）：標記為 SchedulingDisabled，阻止新 Pod 排入，現有 Pod 維持運行</span>
<span class="t-green">kubectl cordon</span> gpu-node-h100-04

<span class="t-dim"># Step 2: 優雅排空（Drain）：逐一發送 Eviction API 驅逐工作負載，使其安全遷移至其他健康節點</span>
<span class="t-green">kubectl drain</span> gpu-node-h100-04 \
  <span class="t-cyan">--ignore-daemonsets</span> \
  <span class="t-cyan">--delete-emptydir-data</span> \
  <span class="t-cyan">--grace-period=120</span>

<span class="t-dim"># Step 3: 執行主機維護、重啟或節點替換，完成後驗證 GPU 與 InfiniBand 健康度</span>
<span class="t-dim"># （確認 nvidia-smi、dcgmi diag -r 1 與節點狀態 Ready）</span>
<span class="t-green">kubectl get node</span> gpu-node-h100-04

<span class="t-dim"># Step 4: 解除封鎖（Uncordon）：讓排程器重新將工作負載分配至此健康節點</span>
<span class="t-green">kubectl uncordon</span> gpu-node-h100-04</pre>
<p><strong>為什麼這兩個旗標在實戰與考試中總是成對出現？</strong></p>
<ul>
  <li><code>--ignore-daemonsets</code>：每個節點上都運行著系統級 DaemonSet（例如 <code>dcgm-exporter</code>、<code>nvidia-device-plugin</code>、CNI 網路外掛、日誌收集器）。DaemonSet 的設計本質就是「每台節點都要跑一個」，無法被驅逐到別台機器；不加此旗標，<code>kubectl drain</code> 會直接報錯中止。</li>
  <li><code>--delete-emptydir-data</code>：許多 AI 容器會使用 <code>emptyDir</code>（例如掛載於記憶體的 <code>/dev/shm</code> 供 PyTorch 共享張量，或本機暫存快取）。由於驅逐 Pod 會永久銷毀 <code>emptyDir</code> 資料，Kubernetes 預設會拒絕驅逐，必須加上此旗標明確確認「這些本機暫存資料可以安全捨棄」。</li>
</ul>
`
        },
        {
          heading: "4. PodDisruptionBudgets（PDB）與分散式訓練 Checkpoint 保護",
          bodyHtml: `
<p>執行 <code>kubectl drain</code> 時，Kubernetes 並不是粗暴地執行 <code>kubectl delete pod</code>，而是呼叫 <strong>Eviction API</strong>。Eviction API 會嚴格遵守叢集內定義的 <strong>PodDisruptionBudget（PDB）</strong>。</p>
<ul>
  <li><strong>推論服務保護：</strong>假設你的 vLLM 推論服務有 4 個副本（Replicas），並設定了 PDB <code>minAvailable: 3</code>（或 <code>maxUnavailable: 1</code>）。當維護同時嘗試排空 2 台節點時，Kubernetes 只會允許驅逐第 1 個副本，直到它在健康節點上啟動並通過 Readiness Probe 後，才會放行第 2 個副本的驅逐，從而實現真正的 Zero-Downtime。</li>
  <li><strong>常見陷阱（PDB 死鎖）：</strong>若某團隊錯誤地將單副本服務（<code>replicas: 1</code>）設為 <code>minAvailable: 1</code>，或將所有副本設為 <code>maxUnavailable: 0</code>，<code>kubectl drain</code> 將會無限期卡住（Blocked），導致維護視窗超時而被底層強制斷電！</li>
</ul>
<p><strong>分散式訓練（Multi-Node Training）的特別考量：</strong>大型同步訓練（如 PyTorch FSDP / Megatron-LM）只要少了一台節點，整個 NCCL 通訊群組就會中斷。因此，在對訓練節點執行 Drain 前，必須確保：</p>
<ol>
  <li>訓練框架已設定合理的定期 <strong>Checkpointing</strong> 頻率（例如每 15 至 30 分鐘寫入一次共享儲存）。</li>
  <li>容器的 <code>terminationGracePeriodSeconds</code> 足夠長（例如 120 至 300 秒），讓程式收到 <code>SIGTERM</code> 訊號後有充裕時間將最後一個緊急 Checkpoint 完整寫入 Shared Filesystem 或 Object Storage，再優雅結束行程。</li>
</ol>
`
        },
        {
          heading: "5. 維護與節點替換對三種儲存層的衝擊矩陣",
          bodyHtml: `
<p>規劃維護前，CloudOps 必須清楚不同儲存層在「主機停止、重啟或替換」時的資料存留特性，避免不可逆的資料遺失：</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>儲存層級</th>
        <th>底層架構特性</th>
        <th>主機維護 / 節點替換時的影響</th>
        <th>適用資料類型</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Local NVMe（本地暫存碟）</strong></td>
        <td>直接焊接/插在實體伺服器主板上的高速 NVMe SSD（超高 IOPS、超低延遲）。</td>
        <td><strong class="t-red">高風險：非持久化（Ephemeral）！</strong>一旦 VM 停止遷移至新實體主機或節點被替換，Local NVMe 上的所有資料將<strong>完全清空</strong>。</td>
        <td>唯讀訓練資料集快取（Scratch / Cache）、可隨時重新下載的中間暫存檔。<strong>嚴禁單獨存放 Checkpoint！</strong></td>
      </tr>
      <tr>
        <td><strong>Network SSD（網路區塊磁碟）</strong></td>
        <td>透過網路掛載的持久化區塊儲存（如 <code>NETWORK_SSD</code> / <code>NETWORK_SSD_IO_M3</code>）。</td>
        <td><strong class="t-gold">安全持久化：</strong>磁碟生命週期獨立於實體主機。維護時自動卸載（Detach），待新節點啟動後重新掛載（Attach），資料完整保留（但僅限單節點讀寫 RWO）。</td>
        <td>作業系統開機碟、單節點資料庫、單機開發環境的工作目錄。</td>
      </tr>
      <tr>
        <td><strong>Shared Filesystem & Object Storage</strong></td>
        <td>多節點同時讀寫的共享檔案系統（RWX）與高耐久度物件儲存（S3 相容）。</td>
        <td><strong class="t-green">完全解耦、零影響：</strong>獨立於任何運算節點的生命週期。即使整批 GPU 節點同時替換，資料依然立即可供新節點讀取。</td>
        <td>模型 Checkpoints、共享訓練資料集、最終模型權重（Artifacts）、集中式日誌與實驗記錄。</td>
      </tr>
    </tbody>
  </table>
</div>
`
        }
      ],
      examTraps: [
        "不要誤以為 GPU VM 可以像傳統 CPU VM 一樣進行無感 Live Migration；由於 PCIe 直通 GPU 與 InfiniBand 硬體綁定，維護幾乎都會涉及重啟或節點替換。",
        "考題常問 kubectl cordon 與 kubectl drain 的差異：cordon 只阻止新 Pod 排入、不驅逐現有 Pod；drain 會同時執行 cordon 並透過 Eviction API 優雅驅逐現有 Pod。",
        "將模型 Checkpoint 僅存放在 Local NVMe 是致命架構錯誤：一旦發生非計畫性維護或節點替換，數天的訓練算力將瞬間歸零。"
      ],
      keyTakeaways: [
        "主動透過 nebius maintenance 檢視即將到來的維護事件，並在截止期限前重新排程至離峰或 Checkpoint 視窗。",
        "MK8s 節點維護標準四步曲：kubectl cordon → kubectl drain --ignore-daemonsets --delete-emptydir-data → 維護與健康驗證 → kubectl uncordon。",
        "正確配置 PodDisruptionBudget（避免 minAvailable=100% 造成排空死鎖）與足夠的 terminationGracePeriodSeconds。",
        "牢記儲存持久性邊界：Local NVMe 為暫存（會清空），Network SSD 隨節點重新掛載，Shared FS 與 Object Storage 才是 Checkpoint 的安全歸宿。"
      ]
    },
    {
      id: "m2_l4",
      num: "2.4",
      title: "GPU 與互連硬體健康事件：NVIDIA Xid 字典與 DCGM 診斷",
      estMinutes: 30,
      vizId: "m2_faults",
      firstPrincipleHook: "在 512 顆 GPU 同步訓練大型語言模型時，單一顆 GPU 的 HBM 發生不可修正位元翻轉，或是一條 InfiniBand 光纖出現間歇性斷線（Link Flap），就足以拖垮整座叢集的訓練進度。優秀的 CloudOps 必須在五分鐘內看穿表象，精準區分「使用者的 PyTorch 程式碼 Bug」與「必須隔離替換的實體硬體故障」。",
      sections: [
        {
          heading: "1. HBM 記憶體 ECC 機制深度解析：SBE vs DBE 與 Row Remapping",
          bodyHtml: `
<p>資料中心級 GPU（如 NVIDIA H100/H200/B200）配備高頻寬記憶體（HBM3/HBM3e），在高溫與高密度電子運作下，偶發的位元翻轉（Bit Flip）是無法避免的物理現象。為防止錯誤數值污染神經網路權重，GPU 硬體內建 <strong>ECC（Error-Correcting Code）</strong>機制：</p>
<ul>
  <li><strong>SBE（Single-Bit Error，單一位元錯誤）：</strong>記憶體字組中發生 1 個位元翻轉。ECC 硬體會<strong>自動偵測並即時修正</strong>，不會中斷運算、也不會損壞資料。偶發的少量 SBE 屬於正常物理現象，但若單一 GPU 的 SBE 計數在短時間內暴增，代表該記憶體顆粒正在老化退化，需列入預警觀察。</li>
  <li><strong>DBE（Double-Bit Error，雙位元錯誤）：</strong>同一字組中同時發生 2 個位元翻轉。ECC 硬體能<strong>偵測到錯誤，但無法自動修正</strong>！此時資料已不可信，驅動程式必須立即介入終止受影響的運算上下文，防止產生錯誤的梯度（NaN）或損壞模型。</li>
  <li><strong>Dynamic Page Retirement 與 Row Remapping：</strong>現代 NVIDIA GPU（Ampere / Hopper / Blackwell）採用硬體級 <strong>Row Remapping</strong>。當某個記憶體列（Row）出現 DBE 或過多 SBE 時，GPU 會記錄該壞列，並在下次 GPU Reset（或主機重啟）時將其永久映射至備用健康記憶體列（Spare Rows）。然而，備用列數量有限：一旦備用銀行耗盡（Remapping Failure），該 GPU 即視為硬體壽命終結，必須汰換。</li>
</ul>
`
        },
        {
          heading: "2. NVIDIA Xid 錯誤碼完整分診字典（Triage Matrix）",
          bodyHtml: `
<p>當 GPU 驅動程式（NVRM）偵測到異常時，會向 Linux 核心日誌（<code>dmesg</code>）寫入一組稱為 <strong>Xid</strong> 的錯誤代碼。<strong>背熟以下 NCO-201 核心 Xid 分診字典，是區分「軟體除錯」與「硬體隔離」的最高效武器：</strong></p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>Xid 代碼</th>
        <th>官方名稱</th>
        <th>根因歸屬（軟體 vs 硬體）</th>
        <th>雲端維運處置（Action）</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Xid 13</strong></td>
        <td>Graphics Engine Exception</td>
        <td><strong class="t-cyan">多為使用者軟體 Bug</strong>（非法 CUDA 指令、Kernel 撰寫錯誤、框架版本不相容）。</td>
        <td><strong>不要立即報修硬體！</strong>通知 ML 工程師檢查 CUDA Kernel、PyTorch/Triton 版本與輸入張量維度。</td>
      </tr>
      <tr>
        <td><strong>Xid 31</strong></td>
        <td>GPU Memory Page Fault</td>
        <td><strong class="t-cyan">多為使用者軟體 Bug</strong>（記憶體越界存取 Out-of-bounds、空指標解參考、非法記憶體位址）。</td>
        <td><strong>不要立即報修硬體！</strong>請開發者使用 <code>compute-sanitizer</code> 或開啟 <code>CUDA_LAUNCH_BLOCKING=1</code> 追查應用程式程式碼。</td>
      </tr>
      <tr>
        <td><strong>Xid 48</strong></td>
        <td>Double Bit ECC Error (DBE)</td>
        <td><strong class="t-red">硬體 HBM 記憶體故障</strong>（不可修正的雙位元錯誤）。</td>
        <td>立即 Cordon 節點、收集日誌，執行 GPU Reset 或重啟以觸發 Row Remapping，隨後跑 <code>dcgmi diag -r 3</code> 驗證；若重現則替換節點。</td>
      </tr>
      <tr>
        <td><strong>Xid 63</strong></td>
        <td>ECC Page Retirement / Row Remapping Recording Event</td>
        <td><strong class="t-gold">硬體自我修復通知</strong>（GPU 已成功標記壞列，待重啟生效）。</td>
        <td>安排計畫性 Drain 與重啟以完成 Row Remapping。重啟後檢查 <code>nvidia-smi -q -d ROW_REMAPPER</code> 確認狀態正常。</td>
      </tr>
      <tr>
        <td><strong>Xid 64</strong></td>
        <td>ECC Page Retirement / Row Remapping Recording Failure</td>
        <td><strong class="t-red">致命硬體故障</strong>（備用記憶體列已耗盡或寫入 InfoROM 失敗）。</td>
        <td><strong>無法透過重啟修復！</strong>立即 Cordon + Drain 隔離節點，附上診斷證據提交 Nebius Support 更換主機。</td>
      </tr>
      <tr>
        <td><strong>Xid 79</strong></td>
        <td>GPU Has Fallen Off the Bus</td>
        <td><strong class="t-red">嚴重實體硬體 / PCIe / 供電故障</strong>（作業系統完全失去與 GPU 的 PCIe 通訊）。</td>
        <td><strong>立即隔離並淘汰節點！</strong>先保存 <code>dmesg</code> 與錯誤證據，切勿僅靠重啟後就盲目放回生產叢集，直接開立 Support 工單替換。</td>
      </tr>
      <tr>
        <td><strong>Xid 94</strong></td>
        <td>Contained ECC Error</td>
        <td><strong class="t-gold">硬體 DBE（已隔離）</strong>：錯誤被控制在單一應用程式上下文內，未波及其他進程或系統核心。</td>
        <td>僅受影響的容器/行程會被終止，同機其他健康 GPU 仍可運作。建議排程 Drain 並重啟以完成 Row Remapping。</td>
      </tr>
      <tr>
        <td><strong>Xid 95</strong></td>
        <td>Uncontained ECC Error</td>
        <td><strong class="t-red">硬體 DBE（未隔離）</strong>：錯誤可能已波及 GPU 全域狀態或跨進程記憶體。</td>
        <td><strong>整張 GPU 不可信！</strong>必須立即隔離節點並執行完整的 GPU Reset / 主機重啟，並執行 DCGM 壓力測試確認無持續故障。</td>
      </tr>
    </tbody>
  </table>
</div>
`
        },
        {
          heading: "3. 互連故障診斷：NVLink 與 InfiniBand Link Flaps",
          bodyHtml: `
<p>在大型分散式訓練中，即使 8 顆 GPU 運算核心皆正常，只要機內 <strong>NVLink</strong> 或機間 <strong>InfiniBand</strong> 互連出現封包錯誤或間歇性斷線（Link Flaps），AllReduce 同步就會大幅降速甚至引發 NCCL Timeout（Watchdog 強制中止）。</p>
<pre class="terminal"><span class="t-dim"># 1. 檢查機內 NVLink 狀態與傳輸錯誤計數（CRC / Replay Errors）</span>
<span class="t-green">nvidia-smi nvlink --status</span>
<span class="t-green">nvidia-smi nvlink -e</span>   <span class="t-dim"># 若 Replay / Recovery Errors 持續飆升，代表 NVLink 橋接或 NVSwitch 異常</span>

<span class="t-dim"># 2. 檢查 InfiniBand HCA 實體埠狀態與協商速率</span>
<span class="t-green">ibstat</span>
<span class="t-dim"># 健康輸出應顯示：State: Active | Physical state: LinkUp | Rate: 400 (NDR InfiniBand)</span>
<span class="t-dim"># 異常警訊：State: Down / Initializing，或 Rate 降速至 200/100</span>

<span class="t-dim"># 3. 檢查 InfiniBand 埠口硬體錯誤計數器（偵測光模組髒污或線路劣化）</span>
<span class="t-green">perfquery -x</span>
<span class="t-dim"># 重點關注：SymbolErrorCounter、LinkDownedCounter（判斷是否發生 Link Flap）、PortRcvErrors</span></pre>
<div class="callout">
  <strong>維運洞見：</strong>單一節點的 <code>LinkDownedCounter</code> 只要大於 0 且持續增加，即代表發生 <strong>Link Flap（鏈路抖動）</strong>。這類「沒完全斷線但時好時壞」的灰色故障（Gray Failure）最容易被忽略，卻會讓整個 128 節點訓練任務反覆在 NCCL 通訊階段卡死。
</div>
`
        },
        {
          heading: "4. 使用 NVIDIA DCGM 執行分級主動硬體診斷（dcgmi diag -r 1/2/3）",
          bodyHtml: `
<p><code>nvidia-smi</code> 只能呈現當下靜態快照，無法驗證 GPU 在滿載張量運算與高溫下是否穩定。NVIDIA <strong>DCGM（Data Center GPU Manager）</strong>提供三級主動診斷測試，是將節點放回生產叢集前的黃金檢核標準：</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>診斷等級</th>
        <th>執行指令</th>
        <th>預估耗時</th>
        <th>測試涵蓋內容與適用時機</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Level 1（Quick）</strong></td>
        <td><code>dcgmi diag -r 1</code></td>
        <td>數秒鐘</td>
        <td>快速部署檢查：驗證驅動版本、NVML 連線、Persistence Mode、基本軟硬體組態。適合新節點開機啟動腳本（Startup Probe）。</td>
      </tr>
      <tr>
        <td><strong>Level 2（Medium）</strong></td>
        <td><code>dcgmi diag -r 2</code></td>
        <td>約 2 分鐘</td>
        <td>包含 Level 1，加上 <strong>PCIe 頻寬測試</strong>、基本記憶體測試與簡單運算驗證。適合故障初篩或日常輕量巡檢。</td>
      </tr>
      <tr>
        <td><strong>Level 3（Long）</strong></td>
        <td><code>dcgmi diag -r 3</code></td>
        <td>約 15 至 30 分鐘</td>
        <td>完整破壞級壓力測試：<strong>FP16/FP64 矩陣滿載壓力（Targeted Stress / Power）</strong>、完整 HBM 記憶體掃描、NVLink 頻寬壓測與溫控驗證。<strong>節點必須完全空閒（已 Drain）</strong>，適合 Xid 故障修復後的「出院體檢」。</td>
      </tr>
    </tbody>
  </table>
</div>
<p>此外，可使用以下指令快速檢視硬體健康摘要與 Row Remapping 餘量：</p>
<pre class="terminal"><span class="t-dim"># 查詢所有 GPU 的 ECC 錯誤與 Row Remapper 狀態</span>
<span class="t-green">nvidia-smi -q -d ECC,ROW_REMAPPER</span>

<span class="t-dim"># 啟用並查詢 DCGM 背景健康監控（含 PCIe、NVLink、Thermal、Memory）</span>
<span class="t-green">dcgmi health -s a</span>
<span class="t-green">dcgmi health -c</span></pre>
`
        },
        {
          heading: "5. 標準 CloudOps GPU 故障應變手冊（Isolate → Collect → Reboot/Replace → Escalate）",
          bodyHtml: `
<p>當監控系統觸發嚴重 Xid 或硬體故障告警時，切忌慌亂重啟（重啟會清空揮發性 <code>dmesg</code> 記錄，導致事後無法舉證！）。請嚴格遵循以下四階段標準作業手冊（Runbook）：</p>
<ol>
  <li><strong>Stage 1: Isolate（立即隔離）：</strong>執行 <code>kubectl cordon &lt;node&gt;</code> 防止新任務排入（避免「黑洞節點」反覆吞噬並弄掛其他人的訓練工作），接著評估影響執行 <code>kubectl drain</code>。</li>
  <li><strong>Stage 2: Collect Evidence（完整取證）：</strong>在重啟或銷毀節點<strong>之前</strong>，收集關鍵證據：
    <pre class="terminal"><span class="t-dim"># 擷取核心日誌中的 NVRM / Xid 錯誤與時間戳</span>
<span class="t-green">dmesg -T | grep -iE "NVRM|Xid|mlx5|oom" > /tmp/kernel_faults.log</span>

<span class="t-dim"># 產生 NVIDIA 官方完整硬體診斷壓縮包（Support 工單必附）</span>
<span class="t-green">sudo nvidia-bug-report.sh</span>   <span class="t-dim"># 輸出 nvidia-bug-report.log.gz</span></pre>
  </li>
  <li><strong>Stage 3: Reboot / Diagnostic / Replace（處置與驗證）：</strong>
    <ul>
      <li>若是單次 Xid 48 / 63 / 94 / 95：重啟節點完成 Row Remapping，接著於空閒狀態執行 <code>dcgmi diag -r 3</code>。全數 Pass 才可 <code>kubectl uncordon</code> 放回叢集。</li>
      <li>若是 Xid 64、Xid 79、<code>dcgmi diag -r 3</code> 失敗，或短時間內反覆出現 DBE：<strong>直接淘汰替換該節點</strong>，切勿讓帶病硬體重返生產線。</li>
    </ul>
  </li>
  <li><strong>Stage 4: Escalate to Nebius Support（升級提報）：</strong>將 Tenant/Project ID、Instance ID、UTC 發生時間、<code>nvidia-bug-report.log.gz</code> 與 <code>dcgmi diag</code> 結果一併附上提交工單，協助雲端底層團隊下架實體瑕疵硬體。</li>
</ol>
`
        }
      ],
      examTraps: [
        "看到 Xid 13 或 Xid 31 就急著隔離節點並向 Nebius Support 報修硬體是典型誤判：這兩個代碼絕大多數是使用者 CUDA 程式碼或框架 Bug。",
        "看到 Xid 79（GPU fallen off the bus）或 Xid 64（Row Remapping Failure）卻想靠單純重啟解決並放回生產線：這兩者屬於嚴重硬體故障，必須隔離並替換節點。",
        "未先執行 dmesg 取證與 nvidia-bug-report.sh 就直接重啟或刪除故障 VM，會導致關鍵硬體錯誤證據永久消失。"
      ],
      keyTakeaways: [
        "SBE（單一位元錯誤）由 ECC 自動修正；DBE（雙位元錯誤）無法修正並會中斷運算，需透過 Row Remapping 隔離壞列。",
        "牢記核心 Xid 分診：13/31（軟體 Bug）、48/94/95（DBE ECC，區分 Contained vs Uncontained）、63（觸發重映射）、64（重映射失敗須換機）、79（GPU 脫落須換機）。",
        "使用 dcgmi diag -r 1/2/3 分級診斷，任何發生硬體錯誤的節點在重返生產前必須通過 Level 3 壓力測試。",
        "永遠遵守「先隔離（Isolate）→ 先取證（Collect）→ 再重啟或替換（Reboot/Replace）→ 升級回報（Escalate）」的鐵律。"
      ]
    },
    {
      id: "m2_l5",
      num: "2.5",
      title: "網路與儲存效能瓶頸取證（Performance Diagnostics）",
      estMinutes: 25,
      vizId: null,
      firstPrincipleHook: "當 64 顆 H100 的平均 GPU 利用率只有 20% 時，問題幾乎從來不是「GPU 算得太慢」，而是「GPU 正在挨餓（Starvation）」。AI 訓練是一條極高速的資料輸送帶：儲存餵料太慢、CPU 預處理卡住，或是 InfiniBand 梯度同步塞車，都會讓昂貴的 GPU 閒置等待。系統化診斷的本質，是用客觀指標逐層排除，在五分鐘內鎖定真正的瓶頸層。",
      sections: [
        {
          heading: "1. 三層瓶頸隔離法（Compute vs Storage vs Network）",
          bodyHtml: `
<p>面對「訓練變慢、吞吐量（Tokens/sec）下降」的工單，盲目猜測只會浪費數小時的 GPU 租金。請依據以下三層症狀對照表，從宏觀圖形特徵直接切入正確的取證層級：</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>監控特徵（Symptom）</th>
        <th>最可能的瓶頸層</th>
        <th>第一時間執行的取證工具</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>GPU 利用率呈<strong>劇烈鋸齒狀（0% ↔ 95% 週期震盪）</strong>，且每個 Epoch 開頭特別慢。</td>
        <td><strong>Storage I/O 飢餓</strong> 或 <strong>Host CPU DataLoader 瓶頸</strong>（GPU 算完一個 Batch 就停下來等下一批資料）。</td>
        <td><code>iostat -xz 1</code>、<code>fio</code>、<code>mpstat -P ALL 1</code>、檢查是否誤將大量小檔放在低 IOPS 網路碟。</td>
      </tr>
      <tr>
        <td>單機 8 GPU 訓練極快，但擴展至多機（例如 4 節點 32 GPU）時吞吐量斷崖式下跌，GPU 長時間卡在低利用率或 100% 空轉等待。</td>
        <td><strong>Network / InfiniBand / NCCL 集合通訊瓶頸</strong>（例如 RDMA 未啟用而退回 TCP Socket、跨交換器擁塞或單一埠降速）。</td>
        <td><code>ibstat</code>、<code>ib_write_bw</code>、<code>all_reduce_perf</code>、開啟 <code>NCCL_DEBUG=INFO</code> 檢視實際傳輸協定。</td>
      </tr>
      <tr>
        <td>容器頻繁重啟並出現 <code>Exit Code 137 (OOMKilled)</code>，或訓練程式拋出 <code>CUDA out of memory</code>。</td>
        <td><strong>Host RAM / <code>/dev/shm</code> 耗盡</strong> 或 <strong>GPU VRAM 配置超限</strong>。</td>
        <td><code>dmesg -T | grep -i oom</code>、<code>df -h /dev/shm</code>、<code>kubectl describe pod</code>、檢視 <code>DCGM_FI_DEV_FB_USED</code>。</td>
      </tr>
    </tbody>
  </table>
</div>
`
        },
        {
          heading: "2. 儲存 I/O 飢餓取證（iostat、fio 與 Disk Latency）",
          bodyHtml: `
<p>AI 資料讀取具有兩種極端模式：讀取大型 WebDataset/Parquet 分片屬於<strong>循序大檔吞吐量（Sequential Throughput, MB/s）</strong>；讀取數百萬張零散圖片屬於<strong>隨機小檔 IOPS（4K Random Read）</strong>。若選錯儲存層（例如在未快取的情況下直接從一般網路儲存隨機讀取數百萬張小圖），磁碟延遲會瞬間飆高。</p>
<p><strong>第一步：使用 <code>iostat -xz 1</code> 即時觀測磁碟排隊與延遲：</strong></p>
<pre class="terminal"><span class="t-green">iostat -xz 1</span>
<span class="t-dim"># 關鍵欄位解讀：</span>
<span class="t-dim"># Device   r/s     rMB/s   r_await  w_await  aqu-sz  %util</span>
<span class="t-gold">vda</span>      1250.0   18.5     <span class="t-red">48.20</span>    12.40    <span class="t-red">64.5</span>   <span class="t-red">99.8</span>  <span class="t-dim"># 嚴重瓶頸：等待延遲 48ms、排隊深度 64、飽和度 99.8%！</span>
<span class="t-green">nvme0n1</span>  45000.0  3200.0   0.18     0.12     4.2    35.0  <span class="t-dim"># 健康高速 Local NVMe：延遲低於 0.2ms</span></pre>
<ul>
  <li><strong><code>r_await</code> / <code>w_await</code>（毫秒）：</strong>I/O 請求從發出到完成的平均延遲（包含佇列等待時間）。對高效能 SSD 而言，若持續超過 10 至 20ms，即代表 I/O 嚴重塞車。</li>
  <li><strong><code>aqu-sz</code>（Average Queue Size）：</strong>平均排隊中的 I/O 請求數。數值持續居高不下代表後端儲存吞吐或 IOPS 已觸及上限。</li>
  <li><strong><code>%util</code>：</strong>裝置忙碌百分比。接近 100% 且伴隨 <code>await</code> 飆升，證實儲存層已飽和。</li>
</ul>
<p><strong>第二步：使用 <code>fio</code> 進行基準壓測，驗證磁碟是否達到官方標稱規格：</strong></p>
<pre class="terminal"><span class="t-dim"># 測試隨機 4K 讀取 IOPS 與延遲（驗證小檔訓練資料讀取能力）</span>
<span class="t-green">fio</span> --name=randread-4k --filename=/mnt/local-nvme/testfile --size=10G \
  --rw=randread --bs=4k --direct=1 --ioengine=libaio --iodepth=64 --numjobs=4 --runtime=30 --group_reporting

<span class="t-dim"># 測試循序 1M 寫入吞吐量（驗證大型模型 Checkpoint 寫入頻寬）</span>
<span class="t-green">fio</span> --name=seqwrite-1m --filename=/mnt/shared-fs/ckpt_test --size=20G \
  --rw=write --bs=1M --direct=1 --ioengine=libaio --iodepth=16 --numjobs=4 --runtime=30 --group_reporting</pre>
<p><strong>注意 <code>--direct=1</code>（O_DIRECT）：</strong>此參數繞過 Linux Page Cache，確保你測到的是真實底層磁碟效能，而不是主機 RAM 的快取假象。</p>
`
        },
        {
          heading: "3. InfiniBand 與 NCCL 通訊效能退化取證",
          bodyHtml: `
<p>多節點 GPU 訓練的擴展效率（Scaling Efficiency）高度仰賴 <strong>InfiniBand RDMA（GPUDirect RDMA）</strong>。若組態稍有疏漏，NCCL 可能會靜默退化（Fallback）至一般乙太網 TCP Socket，導致通訊頻寬從 400 Gbps × 8 驟降至 10 Gbps，效能雪崩 95% 以上卻沒有任何錯誤彈出！</p>
<p><strong>三步精準驗證 RDMA 與 NCCL 效能：</strong></p>
<pre class="terminal"><span class="t-dim"># 1. 確認本機所有 InfiniBand 介面處於 Active / LinkUp 與正確速率（如 NDR 400Gbps）</span>
<span class="t-green">ibstat | grep -E "CA '|State:|Physical state:|Rate:"</span>

<span class="t-dim"># 2. 兩台節點間進行點對點 RDMA 頻寬基準測試（Server 端與 Client 端各跑一條）</span>
<span class="t-dim"># [Node A - Server]</span>
<span class="t-green">ib_write_bw -d mlx5_0 --report_gbits</span>
<span class="t-dim"># [Node B - Client]</span>
<span class="t-green">ib_write_bw -d mlx5_0 --report_gbits &lt;Node_A_IP&gt;</span>

<span class="t-dim"># 3. 使用 nccl-tests 執行跨節點 AllReduce 集合通訊壓測，並開啟 NCCL_DEBUG=INFO</span>
<span class="t-cyan">NCCL_DEBUG=INFO</span> mpirun -np 16 -N 8 -H nodeA:8,nodeB:8 \
  /opt/nccl-tests/build/all_reduce_perf -b 8M -e 4G -f 2 -g 1</pre>
<p><strong>如何閱讀 <code>NCCL_DEBUG=INFO</code> 與 <code>all_reduce_perf</code> 輸出？</strong></p>
<ul>
  <li><strong>致命警訊（檢查傳輸層）：</strong>在日誌中搜尋 <code>Using network</code>。健康狀態應顯示 <code>NCCL INFO NET/IB : Using [0]mlx5_0:1/IB ... [RO]</code> 且搭配 <code>GDRDMA</code>（GPUDirect RDMA）。若看到 <code>NCCL INFO NET/Socket : Using [0]eth0</code>，代表 InfiniBand 完全沒被使用，必須立即檢查容器是否掛載 <code>/dev/infiniband</code>、是否設定 <code>IPC_LOCK</code> 權限（<code>ulimit -l unlimited</code>）以及 <code>NCCL_IB_HCA</code> 環境變數。</li>
  <li><strong>讀懂 <code>busbw</code>（匯流排頻寬）：</strong>在 <code>all_reduce_perf</code> 輸出表格中，<code>algbw</code>（演算法頻寬）會隨節點數變化，真正用來衡量硬體利用率的是 <strong><code>busbw</code>（Bus Bandwidth）</strong>。對 8× 400Gbps NDR InfiniBand 節點而言，大訊息（1GB 至 4GB）的跨機 AllReduce <code>busbw</code> 應穩定逼近理論頻寬的 75% 至 90%（數百 GB/s 級別）。</li>
</ul>
`
        },
        {
          heading: "4. Host CPU、記憶體瓶頸與 OOMKilled 取證",
          bodyHtml: `
<p>許多 CloudOps 只盯著 GPU 指標，卻忽略了宿主機的 CPU 與記憶體正是餵養 GPU 的引擎：</p>
<ul>
  <li><strong>DataLoader CPU 瓶頸：</strong>影像解碼、資料增強（Augmentation）與分詞（Tokenization）通常在 CPU 執行。若 <code>mpstat -P ALL 1</code> 顯示 CPU <code>%usr</code> 持續 95% 以上，而 GPU 利用率偏低，表示 CPU 核心數不足或 <code>num_workers</code> 設定不當；若 <code>%iowait</code> 偏高，則回到儲存層排查。</li>
  <li><strong>區分兩種截然不同的 OOM（Out Of Memory）：</strong>
    <ul>
      <li><strong>Host RAM OOM（Kubernetes <code>OOMKilled</code> / <code>Exit Code 137</code>）：</strong>容器使用的系統記憶體超過了 Pod Spec 中的 <code>resources.limits.memory</code> 或實體機 RAM，遭 Linux Kernel OOM Killer 強制發送 <code>SIGKILL</code> 終止。驗證指令：<code>kubectl describe pod &lt;pod&gt;</code>（檢視 <code>Last State: Terminated, Reason: OOMKilled</code>）與 <code>dmesg -T | grep -i "Killed process"</code>。</li>
      <li><strong>GPU VRAM OOM（<code>torch.cuda.OutOfMemoryError</code>）：</strong>應用程式正常退出並印出 Python Stack Trace，這與 Kubernetes Memory Limit 無關，需調降 Batch Size、啟用 Gradient Checkpointing 或改用更細粒度的張量平行（Tensor Parallelism）。</li>
    </ul>
  </li>
  <li><strong>隱藏殺手 <code>/dev/shm</code> 容量不足：</strong>Docker 與 Kubernetes 預設只分配 <strong>64MB</strong> 給容器的 <code>/dev/shm</code>（共享記憶體）。PyTorch 多進程 DataLoader 與 NCCL 機內共享通訊會大量寫入 <code>/dev/shm</code>，一旦滿載便會觸發 <code>Bus error (core dumped)</code>。解法是在 Pod Spec 中掛載記憶體型 <code>emptyDir</code>（<code>medium: Memory</code>，給予數十 GB 上限）至 <code>/dev/shm</code>。</li>
</ul>
`
        },
        {
          heading: "5. 端到端實戰案例：從 22% GPU 利用率追查到根本原因",
          bodyHtml: `
<p><strong>案例背景：</strong>某團隊在 Nebius MK8s 上啟動 4 節點（共 32 顆 H100）的 LLM 預訓練任務，但 Grafana 顯示 <code>DCGM_FI_DEV_GPU_UTIL</code> 僅停留在 22%，訓練速度比單機測試還慢 3 倍。</p>
<ol>
  <li><strong>第一層檢查（計算與 Host 資源）：</strong>執行 <code>kubectl top pod</code> 與 <code>mpstat 1</code>，CPU 使用率僅 15%，記憶體充裕，無 OOM 記錄。排除 CPU/RAM 瓶頸。</li>
  <li><strong>第二層檢查（儲存 I/O）：</strong>在節點上執行 <code>iostat -xz 1</code>，Shared Filesystem 讀取速率平穩且 <code>await &lt; 2ms</code>，GPU 利用率並非鋸齒狀，而是長時間平緩偏低。排除儲存飢餓。</li>
  <li><strong>第三層檢查（網路與 NCCL）：</strong>查看訓練 Pod 日誌並開啟 <code>NCCL_DEBUG=INFO</code>，立即發現致命線索：
    <pre class="terminal"><span class="t-gold">NCCL WARN</span> Call to ibv_reg_mr failed with error Cannot allocate memory
<span class="t-red">NCCL INFO</span> NET/IB : No device found. Falling back to <span class="t-red">NET/Socket (eth0)</span></pre>
  </li>
  <li><strong>根因鎖定與修復：</strong>容器未設定 <code>IPC_LOCK</code>（鎖定記憶體配額不足，導致 RDMA 無法註冊記憶體頁面 <code>ibv_reg_mr</code>），使 NCCL 靜默降級為一般 TCP 網路。在 Kubernetes Pod 補上 <code>securityContext.capabilities.add: ["IPC_LOCK"]</code> 並確認 <code>rdma/infiniband</code> 資源請求後重啟訓練，<code>all_reduce_perf</code> 恢復全速 NDR 頻寬，GPU 利用率瞬間拉升至 94%。</li>
</ol>
`
        }
      ],
      examTraps: [
        "執行 fio 測試磁碟效能時忘記加 --direct=1，測出來的只是 Linux Page Cache 的記憶體速度，完全無法反映真實儲存瓶頸。",
        "將 Kubernetes 的 OOMKilled（Exit Code 137，Host RAM 超限）與 PyTorch 的 CUDA OutOfMemoryError（GPU VRAM 不足）混為一談；加大 Pod memory limit 無法解決 VRAM 不足。",
        "忘記為 PyTorch DDP 容器掛載足夠大的 /dev/shm（medium: Memory），導致多行程訓練一啟動就發生神秘的 SIGBUS / Bus Error。"
      ],
      keyTakeaways: [
        "依循「Compute/Host → Storage I/O → Network/NCCL」三層隔離法，根據 GPU 利用率曲線形態精準切入取證。",
        "使用 iostat -xz 1 觀察 await 與 %util，並用 fio --direct=1 驗證隨機 4K IOPS 與循序大檔吞吐。",
        "透過 ibstat、ib_write_bw、all_reduce_perf 與 NCCL_DEBUG=INFO 確認 GPUDirect RDMA 正常啟用，杜絕靜默退化至 TCP Socket。",
        "清晰區分 Host OOMKilled（Exit 137）、GPU VRAM OOM 與 /dev/shm 預設 64MB 爆滿三類記憶體問題。"
      ]
    },
    {
      id: "m2_l6",
      num: "2.6",
      title: "Nebius Observability 完整監控堆疊：Metrics、Logs、Alerts 與 Tracing",
      estMinutes: 25,
      vizId: "obs_viz",
      firstPrincipleHook: "無法觀測的系統就無法維運。當數百顆 GPU 同時以每小時數百美元的成本燃燒算力時，靠人工 SSH 進節點敲 nvidia-smi 是完全不可擴展的。Observability 的第一性原理，是將零散的硬體計數器、容器日誌與跨服務追蹤匯聚為統一的時間軸，讓異常在釀成重大停機前就自動浮現。",
      sections: [
        {
          heading: "1. Nebius 統一可觀測性架構與 Prometheus / Grafana 整合",
          bodyHtml: `
<p>現代雲端可觀測性建立在三大支柱上：<strong>Metrics（數值型時間序列指標，回答「哪裡不對勁與趨勢如何」）</strong>、<strong>Logs（離散事件記錄，回答「發生了什麼具體錯誤」）</strong>，以及 <strong>Traces（跨微服務請求鏈路，回答「推論請求延遲卡在哪一段」）</strong>。</p>
<p>在 Nebius AI Cloud（特別是搭配 MK8s 與 Nebius Solutions Library 部署的標準堆疊）中，監控管線由以下元件協同運作：</p>
<ul>
  <li><strong>指標採集層（Exporters）：</strong>每個 GPU 節點上以 DaemonSet 運行 <code>dcgm-exporter</code>（暴露硬體 GPU/NVLink/ECC 指標）與 <code>node-exporter</code>（暴露 CPU/RAM/Disk/InfiniBand 指標），搭配叢集級的 <code>kube-state-metrics</code>（暴露 Pod/Node 狀態與排程資訊）。</li>
  <li><strong>儲存與查詢層（Prometheus / Nebius Managed Observability）：</strong>定期 Scrape（抓取）或透過 Remote Write 接收指標，提供標準 <strong>PromQL</strong> 查詢介面與長期歷史留存。</li>
  <li><strong>視覺化與告警層（Grafana & Alertmanager）：</strong>提供預建的 GPU 叢集儀表板（視覺化叢集利用率、溫度分布、Xid 突波與 InfiniBand 吞吐），並透過 Alertmanager 將告警路由至 Slack、PagerDuty 或 Webhook。</li>
  <li><strong>日誌管線層（Fluent Bit / Vector → Centralized Logging）：</strong>在節點端即時收集容器 <code>stdout/stderr</code> 與系統日誌（<code>kubelet</code>、<code>dmesg</code>），統一集中索引保存。</li>
</ul>
`
        },
        {
          heading: "2. 六大核心 DCGM GPU 指標深度解析",
          bodyHtml: `
<p>NCO-201 考試與實戰維運高度聚焦於 <code>dcgm-exporter</code> 暴露的關鍵指標。請徹底掌握以下六大核心指標的真實物理意義與 PromQL 應用：</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>DCGM 指標名稱</th>
        <th>物理意義與數值解讀</th>
        <th>CloudOps 關鍵洞見與 PromQL 範例</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><code>DCGM_FI_DEV_GPU_UTIL</code></td>
        <td>過去取樣視窗內，<strong>至少有一個 CUDA Kernel 正在執行</strong>的時間百分比（0% 至 100%）。</td>
        <td><strong>常見誤區：</strong>100% <strong>不代表</strong>算力已飽和！哪怕只有一個極小的 Kernel 佔用 5% 的 SM 核心，此值也會顯示 100%。需搭配 Tensor Core / SM Active 指標與吞吐量交叉驗證。</td>
      </tr>
      <tr>
        <td><code>DCGM_FI_DEV_MEM_COPY_UTIL</code></td>
        <td>HBM 記憶體控制器進行讀寫傳輸的時間百分比（0% 至 100%）。</td>
        <td>判斷工作負載屬於 <strong>Memory-bound（記憶體頻寬受限，如 LLM Decode 推論階段）</strong>還是 Compute-bound。若此值偏高而算力未滿，需優化 KV Cache 或量化精度。</td>
      </tr>
      <tr>
        <td><code>DCGM_FI_DEV_FB_USED</code></td>
        <td>GPU Frame Buffer（即 HBM VRAM）已使用容量（單位：MiB）。</td>
        <td>搭配 <code>DCGM_FI_DEV_FB_FREE</code> 計算 VRAM 使用率，監控記憶體洩漏（Memory Leak）或預測是否即將觸發 CUDA OOM。</td>
      </tr>
      <tr>
        <td><code>DCGM_FI_DEV_GPU_TEMP</code></td>
        <td>GPU 晶片核心當前溫度（攝氏度 °C）。</td>
        <td>H100/H200 在正常資料中心散熱下通常維持在 50°C 至 75°C。若逼近或超過 83°C 至 85°C，GPU 會觸發 <strong>Thermal Throttling（過熱降頻）</strong>導致算力莫名下滑。</td>
      </tr>
      <tr>
        <td><code>DCGM_FI_DEV_XID_ERRORS</code></td>
        <td>該 GPU 最近一次觸發的 NVIDIA Xid 錯誤代碼（正常值為 0）。</td>
        <td><strong>最高優先級硬體告警來源！</strong>使用 <code>changes(DCGM_FI_DEV_XID_ERRORS[5m]) &gt; 0</code> 偵測任何新發生的 Xid 事件，並依代碼分流（過濾 13/31 軟體錯誤，立即升級 48/64/79/95）。</td>
      </tr>
      <tr>
        <td><code>DCGM_FI_DEV_ECC_DBE_VOL_TOTAL</code></td>
        <td>自上次 GPU 重啟以來累計的<strong>不可修正雙位元 ECC 錯誤（Volatile DBE）</strong>總數。</td>
        <td><strong>零容忍指標：</strong>只要數值 <code>&gt; 0</code>，代表該 GPU 發生了無法修正的 HBM 資料損壞，必須立即觸發告警並排程隔離診斷。</td>
      </tr>
    </tbody>
  </table>
</div>
<pre class="terminal"><span class="t-dim"># 實戰 PromQL 1：找出整個叢集中發生不可修正 ECC DBE 的 GPU 與所屬節點</span>
<span class="t-cyan">DCGM_FI_DEV_ECC_DBE_VOL_TOTAL</span> &gt; 0

<span class="t-dim"># 實戰 PromQL 2：偵測過去 15 分鐘內處於「已分配但 GPU 利用率低於 10%」的閒置浪費節點</span>
avg_over_time(<span class="t-cyan">DCGM_FI_DEV_GPU_UTIL</span>[15m]) &lt; 10 and <span class="t-cyan">DCGM_FI_DEV_FB_USED</span> &gt; 1000</pre>
`
        },
        {
          heading: "3. 集中式日誌管理與故障容器取證（kubectl logs --previous）",
          bodyHtml: `
<p>在 Kubernetes 環境中，Pod 是短暫的（Ephemeral）。一旦容器崩潰並被重新排程到另一台節點，原本節點上的本機容器日誌很快就會被輪替清除。這就是為什麼生產環境必須將所有容器日誌送往 <strong>Centralized Logging（集中式日誌系統）</strong>保存與全文檢索。</p>
<p>在緊急排查 <code>CrashLoopBackOff</code> 或異常重啟的訓練 Pod 時，CloudOps 必須熟練結合以下三道指令進行日誌取證：</p>
<pre class="terminal"><span class="t-dim"># 1. 檢視「上一次崩潰前」的容器日誌（排查 CrashLoopBackOff 最關鍵的旗標！）</span>
<span class="t-green">kubectl logs</span> train-worker-0 <span class="t-cyan">-c</span> trainer <span class="t-cyan">--previous</span> --tail=200

<span class="t-dim"># 2. 檢視 Pod 生命週期事件與終止原因（例如 OOMKilled、ImagePullBackOff、Evicted）</span>
<span class="t-green">kubectl describe pod</span> train-worker-0

<span class="t-dim"># 3. 若 Pod 連啟動都無法完成，SSH 登入節點檢查 kubelet 與容器執行環境日誌</span>
<span class="t-green">journalctl -u kubelet --since "30 minutes ago" --no-pager</span></pre>
<p><strong>為什麼 <code>--previous</code> 不可或缺？</strong>當 Pod 處於 <code>CrashLoopBackOff</code> 時，執行一般的 <code>kubectl logs</code> 只會顯示「剛剛重新啟動、還沒跑出錯誤」的新容器輸出，往往一片空白或只有啟動橫幅；加上 <code>--previous</code> 才能看到真正導致上一個實例死亡的堆疊追蹤（Stack Trace）。</p>
`
        },
        {
          heading: "4. 告警閾值設計與避免告警疲勞（Alert Fatigue）",
          bodyHtml: `
<p>糟糕的告警系統會讓值班工程師每天收到 300 封無意義通知，最終選擇「全部靜音」，導致真正發生 Xid 79 或儲存爆滿時無人理會。這就是 <strong>Alert Fatigue（告警疲勞）</strong>。高品質的告警設計必須遵守四項原則：</p>
<ul>
  <li><strong>每一條 Critical（Pager）告警都必須「可行動（Actionable）」：</strong>如果收到通知後工程師不需要立刻起床處理，它就不該設為 Critical，而應降級為 Warning 或僅記錄於 Dashboard。</li>
  <li><strong>善用 <code>for:</code> 持續時間窗口過濾瞬時抖動：</strong>例如單次 Checkpoint 寫入可能導致 GPU 利用率瞬間掉到 0% 持續 45 秒。設定 <code>for: 10m</code> 才觸發告警，即可濾除正常業務波動。</li>
  <li><strong>區分症狀型（Symptom-based）與致命硬體型告警：</strong>推論服務優先針對「P99 延遲超標、5xx 錯誤率上升」告警；GPU 基礎設施則針對「Xid 64/79/95、DBE &gt; 0、InfiniBand Link Down、PVC 磁碟使用率 &gt; 85%」立即告警。</li>
  <li><strong>維護期間自動靜音（Silencing）與分組（Grouping）：</strong>對節點執行計畫性維護時，應透過 Alertmanager 建立對應時間窗的 Silence 規則；若整台 8-GPU 主機關機，應透過分組將 8 張卡與主機告警合併為 1 則通知，而非同時轟炸 15 條告警。</li>
</ul>
`
        },
        {
          heading: "5. 事件升級檢查清單（Incident Escalation Checklist for Nebius Support）",
          bodyHtml: `
<p>當你已透過取證確認問題超出租戶應用層，屬於底層硬體故障、InfiniBand Fabric 異常或 Control Plane API 錯誤時，向 Nebius Support 開立高品質工單能將平均修復時間（MTTR）縮短數倍。提交工單前請務必備齊以下 <strong>7 項標準升級檢查清單</strong>：</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>序號</th>
        <th>必附證據項目</th>
        <th>取得方式與價值</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>1</strong></td>
        <td><strong>身分與資源識別碼</strong></td>
        <td>明確提供 <code>Tenant ID</code>、<code>Project ID</code> 與受影響的精準 <code>Resource ID</code>（如 <code>computeinstance-e00...</code>、<code>mk8scluster-e00...</code>），而非只寫自訂的 Hostname。</td>
      </tr>
      <tr>
        <td><strong>2</strong></td>
        <td><strong>精確 UTC 時間戳記</strong></td>
        <td>標明故障開始、持續與重現的 <strong>UTC 時間</strong>（切勿只寫「大約半小時前」或未標時區的本地時間），方便後端精準對齊遙測日誌。</td>
      </tr>
      <tr>
        <td><strong>3</strong></td>
        <td><strong>API Request ID（若為控制平面異常）</strong></td>
        <td>透過 <code>nebius ... --debug</code> 擷取的完整錯誤輸出與 <code>request_id</code>。</td>
      </tr>
      <tr>
        <td><strong>4</strong></td>
        <td><strong>核心與硬體診斷包</strong></td>
        <td>節點上的 <code>dmesg -T</code>（含 Xid/NVRM/mlx5 片段）以及完整的 <code>nvidia-bug-report.log.gz</code>。</td>
      </tr>
      <tr>
        <td><strong>5</strong></td>
        <td><strong>主動壓測與網路取證結果</strong></td>
        <td><code>dcgmi diag -r 3</code> 失敗報告，或 <code>ibstat</code> / <code>ib_write_bw</code> / <code>all_reduce_perf</code> 的基準異常輸出。</td>
      </tr>
      <tr>
        <td><strong>6</strong></td>
        <td><strong>已執行的緩解與隔離步驟</strong></td>
        <td>說明是否已完成 Cordon/Drain、是否已嘗試重啟，以及重啟後問題是否持續復現。</td>
      </tr>
      <tr>
        <td><strong>7</strong></td>
        <td><strong>業務影響範圍與嚴重等級</strong></td>
        <td>清楚量化影響（例如「影響 64 節點生產訓練叢集，完全停擺」vs「單一開發測試節點異常」），讓 Support 正確評估 SLA 優先級。</td>
      </tr>
    </tbody>
  </table>
</div>
`
        }
      ],
      examTraps: [
        "看到 DCGM_FI_DEV_GPU_UTIL 顯示 100% 就斷定 GPU 算力已完全榨乾是經典陷阱：該指標僅代表「有 Kernel 在跑的時間比例」，不代表 Tensor Core 或記憶體頻寬已滿載。",
        "排查 CrashLoopBackOff 容器時只執行 kubectl logs 而不加 --previous，會錯過真正導致前一次容器崩潰的錯誤堆疊。",
        "開立 Nebius Support 工單時只貼出主觀描述（「機器很慢 / 壞掉了」），缺少 Resource ID、UTC 時間、Request ID 或 nvidia-bug-report.log.gz，會大幅拖延處理時效。"
      ],
      keyTakeaways: [
        "Nebius Observability 整合 dcgm-exporter、node-exporter、Prometheus/Grafana 與集中式日誌，提供 Metrics、Logs、Traces 全景可視性。",
        "熟記六大 DCGM 核心指標：GPU_UTIL、MEM_COPY_UTIL、FB_USED、GPU_TEMP、XID_ERRORS 與 ECC_DBE_VOL_TOTAL。",
        "使用 kubectl logs --previous 搭配 kubectl describe pod 快速定位崩潰容器根因。",
        "透過 Actionable 分級、for: 時間窗、分組與維護靜音消除告警疲勞，並以標準 7 項證據清單加速 Support 升級處理。"
      ]
    }
  ]
};
