window.COURSE_MODULES = window.COURSE_MODULES || {};
window.COURSE_MODULES.m3 = {
  id: "m3",
  title: "Module 3: Security, Compliance & Billing",
  weight: "Domain 1 · ~20%",
  summary: "從第一性原理掌握 Nebius AI Cloud 的資源階層隔離、以 Group 為核心的 IAM 授權模型、零長期金鑰的自動化身份認證、KMS 與 SecretStash 密碼學防線、責任共擔邊界，以及 GPU 時代的 FinOps 成本治理與 FOCUS 帳單管線。",
  lessons: [
    {
      id: "m3_l1",
      num: "3.1",
      title: "Tenant、Project、Region 資源階層與環境隔離",
      estMinutes: 25,
      vizId: "hier_viz",
      firstPrincipleHook: "如果一家公司的研發、測試與正式線上 AI 服務全部混在同一個扁平空間裡，任何一次誤刪磁碟或權限設定失誤都會直接癱瘓正式環境。資源階層存在的根本目的，就是在共享統一帳單與企業治理的前提下，為不同環境建立硬性的安全、配額與故障隔離邊界。",
      sections: [
        {
          heading: "1. 三層資源階層解剖：Tenant、Project 與 Resources",
          bodyHtml: `<p>在 Nebius AI Cloud 中，所有雲端資源並非散落一地，而是嚴格歸屬於一個三層樹狀結構：<strong>Tenant（租戶）</strong>、<strong>Project（專案）</strong>與底層的 <strong>Cloud Resources（雲端資源）</strong>。理解這個階層是操作 IAM 權限、CLI 指令與帳單治理的前提。</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>階層層級</th>
        <th>核心定位</th>
        <th>負責範圍與治理職能</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Tenant（租戶）</strong></td>
        <td>最高層級的組織與法律實體邊界</td>
        <td>統一管理帳單（Billing）、企業級 Identity Federation（SAML 2.0 SSO）、跨專案稽核日誌（Audit Logs）、IAM Groups 與組織層級的 Access Permits。</td>
      </tr>
      <tr>
        <td><strong>Project（專案）</strong></td>
        <td>工作負載與環境隔離的基本容器</td>
        <td>所有實際資源（Compute VM、Disk、VPC Subnet、MK8s 叢集、Object Storage Bucket、Service Account）的直接父容器（Parent Container）。每個 Project 永久鎖定於單一 Region。</td>
      </tr>
      <tr>
        <td><strong>Resources（資源）</strong></td>
        <td>實際消耗算力、儲存或網路的實體</td>
        <td>例如 <code>gpu-h200-sxm</code> 虛擬機、網路磁碟、Managed Kubernetes 叢集、KMS 金鑰等。每個資源只歸屬於單一 Project，並繼承來自 Tenant 與該 Project 的存取策略。</td>
      </tr>
    </tbody>
  </table>
</div>
<p>從第一性原理來看，這種設計將「財務與合規治理（Tenant）」與「日常工程部署（Project）」解耦。財務與資安團隊在 Tenant 層級掌握全局帳單與稽核軌跡，而 AI 工程團隊則在各自的 Project 內自由調度 GPU，互不干擾。</p>`
        },
        {
          heading: "2. Project 與 Region 的永久一對一綁定",
          bodyHtml: `<p>Nebius AI Cloud 有一項極為關鍵的架構設計：<strong>每一個 Project 在建立時都必須指定一個 Region（例如 <code>eu-north1</code> 或 <code>eu-west1</code>），且此綁定關係是永久性的，建立後絕對無法修改或遷移。</strong></p>
<p>為什麼 Nebius 要強制將 Project 鎖定在單一 Region？原因有三：</p>
<ul>
  <li><strong>資料主權與合規邊界（Data Residency）：</strong>強制單一 Region 能確保該 Project 內產生的訓練資料、模型權重與日誌不會意外跨區流動，直接滿足 GDPR 等法規對資料駐留的要求。</li>
  <li><strong>低延遲網路與故障域隔離：</strong>建立 Project 時，平台會自動在該 Region 內佈建預設的 VPC Network、Private/Public Address Pools 與路由表。GPU 叢集依賴高頻寬、低延遲的同區高速網路（含 InfiniBand），將 Project 與 Region 綁定可避免跨區誤連造成的效能災難。</li>
  <li><strong>獨立配額與容量邊界：</strong>GPU 配額（Quota）是依 Region 獨立配發的，綁定單一 Region 讓容量規劃與故障隔離更加明確。</li>
</ul>
<div class="callout">
  <strong>常見實戰情境：建立在錯誤 Region 的空 Project 如何處理？</strong><br/>
  若你不小心在 <code>eu-west1</code> 建立了一個新的空白 Project，但實際上團隊要在 <code>eu-north1</code> 部署 H200 GPU 叢集，<strong>沒有「更改 Region」或「遷移 Project」的功能</strong>。正確且唯一的做法是：直接刪除該錯誤 Region 的空 Project，然後在目標 Region（<code>eu-north1</code>）重新建立一個新的 Project。
</div>`
        },
        {
          heading: "3. Project 刪除的前置條件（Deletion Precondition）",
          bodyHtml: `<p>為了防止工程師一鍵誤刪正在執行數週的訓練任務或重要的模型資料集，Nebius 對刪除 Project 設下了嚴格的安全防線：<strong>你無法刪除一個非空的 Project。</strong></p>
<p>在執行刪除 Project 之前，必須先手動或透過 Terraform 徹底清空該 Project 內部的所有資源，包括但不限於：</p>
<ul>
  <li>所有 Compute VM 執行個體（即使處於 Stopped 狀態也算現存資源）。</li>
  <li>所有未掛載的 Block Disks、Disk Snapshots 與 Custom Images。</li>
  <li>所有 Managed Kubernetes 叢集、Node Groups 與 Soperator 元件。</li>
  <li>所有 Object Storage Buckets（必須先清空 Bucket 內的物件與版本，再刪除 Bucket 本身）。</li>
  <li>所有建立在該 Project 下的 Service Accounts、Static Keys、KMS 金鑰與自訂 VPC 資源。</li>
</ul>
<div class="callout red">
  <strong>排錯提示：</strong>若 Console 或 CLI 回報無法刪除 Project，幾乎都是因為裡頭仍殘留了容易被忽略的「隱形資源」，最常見的是<strong>未刪除的 Boot Disk、過期的 Snapshot、非空的 Object Storage Bucket 或已停用但未刪除的 Service Account</strong>。
</div>`
        },
        {
          heading: "4. 環境隔離最佳實踐與 Project ID 定位",
          bodyHtml: `<p>在企業生產環境中，標準做法是為不同生命週期建立獨立的 Project，例如 <code>ai-dev-eu-north1</code>、<code>ai-staging-eu-north1</code> 與 <code>ai-prod-eu-north1</code>。這樣不僅能透過 IAM 限制「研發人員在 Dev 擁有 Editor 權限，但在 Prod 僅擁有 Viewer 唯讀權限」，也能在帳單報表中直接依 Project 拆分各環境的 GPU 燒錢速度。</p>
<p>無論使用 Nebius CLI、Terraform Provider 還是 API，幾乎所有資源建立指令都需要明確指定目標容器的 <strong>Project ID</strong>（格式通常為 <code>project-e00...</code>）。在 Nebius Console 左上角切換目標 Project 後，進入 Project Settings 即可一鍵複製 Project ID，並寫入 CLI 設定檔作為預設父容器：</p>
<div class="terminal"><span class="t-dim"># 1. 列出目前 Tenant 下所有可存取的 Projects 及其 ID 與所屬 Region</span>
<span class="t-cyan">nebius iam project list</span>

<span class="t-dim"># 2. 將常用的 Dev Project ID 設為預設 parent-id，省去每次輸入 --parent-id</span>
<span class="t-cyan">nebius config set parent-id</span> <span class="t-gold">project-e00xxxxxxxxxxxxxxx</span>

<span class="t-dim"># 3. 驗證目前 CLI Profile 的組態內容</span>
<span class="t-cyan">nebius config list</span></div>`
        },
        {
          heading: "5. Console 身份登入機制與 SAML 2.0 企業聯邦",
          bodyHtml: `<p>人員進入 Nebius Console 與取得 CLI 存取權的方式分為兩大類：</p>
<ul>
  <li><strong>個人與小型團隊登入：</strong>直接支援透過 <strong>Google、GitHub 或 Microsoft</strong> 帳號登入，快速完成身份驗證，適合個人學習、概念驗證（PoC）或早期新創團隊。</li>
  <li><strong>企業級單一登入（SAML 2.0 SSO Federation）：</strong>中大型組織不應讓員工用私人信箱或外部帳號登入企業雲端，而應在 Tenant 層級設定 <strong>Identity Federation</strong>，串接既有的企業身份提供者（IdP，例如 Okta、Microsoft Entra ID / Azure AD、Google Workspace）。如此一來，員工入職與離職的生命週期、多因素驗證（MFA）與密碼策略完全由企業 IdP 集中管控。</li>
</ul>
<p>透過 Nebius CLI，管理員也可以直接建立或管理聯邦使用者（Federated Users），並將其納入對應的 IAM Group：</p>
<div class="terminal"><span class="t-dim"># 在指定的 Identity Federation 中建立聯邦使用者</span>
<span class="t-cyan">nebius iam federation-user create</span> \\
  --parent-id <span class="t-gold">tenant-e00xxxxxxxxxxxxxxx</span> \\
  --federation-id <span class="t-gold">federation-e00xxxxxxxxxxx</span> \\
  --email <span class="t-green">"mlops-eng@company.com"</span></div>`
        }
      ],
      examTraps: [
        "考題陷阱：題目描述工程師誤在錯誤的 Region 建立了空的 Project，問如何修正。切記「無法修改或遷移 Project 的 Region」，唯一正解是刪除該空 Project 並在正確 Region 重新建立。",
        "考題陷阱：嘗試刪除 Project 失敗時，原因不是「等待冷卻期」，而是該 Project 內仍殘留資源（如停止中的 VM、磁碟或非空 Bucket），必須先清空所有資源。",
        "考題陷阱：混淆 Tenant 與 Project 的職責。Billing（帳單）、Audit Logs 與 SAML 2.0 Identity Federation 屬於 Tenant 層級；Compute、Storage 與 MK8s 資源則建立在 Project 層級。"
      ],
      keyTakeaways: [
        "Nebius 採用 Tenant -> Project -> Resources 三層資源階層，實現財務治理與工程部署的清晰分離。",
        "每個 Project 永久綁定單一 Region，無法事後遷移；若選錯 Region 只能刪除並重建。",
        "刪除 Project 的強制前提是內部所有資源必須完全清空。",
        "生產環境應以獨立 Project 隔離 Dev / Staging / Prod，並在 CLI/Terraform 中透過 Project ID（parent-id）精準定位資源。",
        "Console 支援 Google、GitHub、Microsoft 登入，企業環境則應採用 SAML 2.0 SSO Federation 統一管控身份生命週期。"
      ]
    },
    {
      id: "m3_l2",
      num: "3.2",
      title: "Nebius IAM 完整架構：Groups、Access Permits 與最小權限",
      estMinutes: 30,
      vizId: "iam_viz",
      firstPrincipleHook: "在傳統雲端中，把權限直接貼在個別員工身上看似省事，但三個月後團隊擴編、人員調動與離職時，誰擁有什麼權限會徹底失控。Nebius 從底層架構就禁止「對人直接授權」，強迫所有權限必須經由 Group 與 Access Permit 流動，讓存取控管天生可稽核、可規模化。",
      sections: [
        {
          heading: "1. 為什麼 Nebius IAM 強制「權限只透過 Group 流動」？",
          bodyHtml: `<p>在 Nebius AI Cloud 的權限模型中，<strong>你不能直接將 Role 賦予單一位使用者（User）或單一個 Service Account</strong>。所有的身份主體（無論是人類工程師還是自動化 Service Account）都必須先加入一個或多個 <strong>IAM Group（群組）</strong>，再由 <strong>Access Permit（存取許可）</strong> 將 Role 授予該 Group。</p>
<p>這條鐵律背後的設計哲學是解決雲端運維中最常見的資安頑疾：<strong>權限漂移（Permission Drift）</strong>。</p>
<ul>
  <li><strong>職能與身份解耦：</strong>Group 代表「職能角色」（例如 <code>ml-researchers</code>、<code>prod-sre-admins</code>、<code>finops-auditors</code>），而不是特定某個人。</li>
  <li><strong>零摩擦人員異動：</strong>當新進工程師加入團隊，管理員只需將其加入對應的 Group，他立刻獲得該職能所需的全部專案權限；當他調職或離職，只需將其移出 Group，所有存取權限瞬間回收，無需逐一清查數十個資源的綁定紀錄。</li>
  <li><strong>人機一體的統一模型：</strong>Service Account 同樣透過加入 Group 取得權限，使人類與機器身份共享完全一致的稽核與治理邏輯。</li>
</ul>`
        },
        {
          heading: "2. Access Permit 三元組與核心角色深入拆解",
          bodyHtml: `<p>在 Nebius 中，授權的核心物件稱為 <strong>Access Permit</strong>。你可以將它理解為一個嚴謹的三元組公式：</p>
<div class="callout cyan">
  <strong>Access Permit = Group（誰） + Role（能做什麼） + Resource Scope（在哪個範圍內生效）</strong>
</div>
<p>Nebius 提供清晰且分層的內建角色（Built-in Roles）。在 NCO-201 考試與日常雲端運維中，最核心的三個基本層級是 <strong>Viewer</strong>、<strong>Editor</strong> 與 <strong>Owner（或 Admin 權限層級）</strong>：</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>角色層級</th>
        <th>可執行的操作範圍</th>
        <th>明確禁止的動作</th>
        <th>典型適用對象</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Viewer（檢視者）</strong></td>
        <td>唯讀檢視目標範圍內的資源清單、組態設定、狀態與監控指標（視具體服務細項而定）。</td>
        <td>不可建立、修改或刪除任何資源；不可更改 IAM 權限；通常不可讀取加密機密明文。</td>
        <td>稽核人員、FinOps 報表分析、Prod 環境的開發工程師（僅排錯觀測）。</td>
      </tr>
      <tr>
        <td><strong>Editor（編輯者）</strong></td>
        <td>包含 Viewer 所有權限，並可建立、修改、啟停與刪除該範圍內的雲端資源（例如建立 GPU VM、部署 MK8s 節點、讀寫磁碟）。</td>
        <td><strong>不可修改 IAM Access Permits、不可管理 Group 權限綁定，也不可刪除所屬 Project 或修改 Tenant 治理設定。</strong></td>
        <td>日常進行模型訓練與開發的 ML 工程師、部署基礎設施的 CI/CD Service Account。</td>
      </tr>
      <tr>
        <td><strong>Owner / Admin（擁有者／管理員）</strong></td>
        <td>最高控制權。包含 Editor 所有權限，並可管理該範圍的 IAM Access Permits、新增或移除授權、管理配額與刪除容器資源（如清空後的 Project）。</td>
        <td>應嚴格限制人數，禁止作為日常自動化工作負載的預設角色。</td>
        <td>極少數平台架構師、CloudOps 負責人與資安管理員。</td>
      </tr>
    </tbody>
  </table>
</div>
<p>除了這三個通用角色外，針對特定服務（例如 Object Storage 的 <code>storage.viewer</code> / <code>storage.uploader</code>、KMS 的加解密專用角色、Billing 唯讀角色），Nebius 也提供更細粒度的服務角色，以便徹底落實<strong>最小權限原則（Principle of Least Privilege, PoLP）</strong>。</p>`
        },
        {
          heading: "3. 權限繼承（Inheritance）與範圍邊界（Scope Boundaries）",
          bodyHtml: `<p>Access Permit 綁定在資源階層的不同節點上，會產生截然不同的影響半徑（Blast Radius）。Nebius 的權限遵循<strong>單向向下繼承（Top-Down Inheritance）</strong>原則：</p>
<ul>
  <li><strong>Tenant 層級綁定：</strong>若將 Group 賦予 Tenant 層級的 <code>editor</code>，該群組成員會自動繼承該 Tenant 底下<strong>所有現有及未來新建的 Project</strong> 的編輯權限。此範圍極廣，僅適合跨專案平台管理團隊。</li>
  <li><strong>Project 層級綁定：</strong>最常見的日常授權層級。將 <code>dev-ml-team</code> 賦予 <code>ai-dev</code> Project 的 <code>editor</code>，該權限嚴格被鎖定在 <code>ai-dev</code> 內部，對同一個 Tenant 下的 <code>ai-prod</code> Project 完全無效（預設拒絕 Default Deny）。</li>
  <li><strong>單一資源層級綁定（例如單一 Bucket）：</strong>當某個推論服務只需要讀取存放模型權重的 <code>model-weights-bucket</code> 時，應將其 Service Account 所在的 Group 僅綁定於該特定 Bucket 的唯讀角色，而不是整個 Project 的 Viewer，將潛在憑證外洩的爆炸半徑壓縮至最小。</li>
</ul>
<div class="callout">
  <strong>重要觀念：權限只會向下繼承，永遠不會向上越權，也不會橫向滲透。</strong> 一個擁有 <code>ai-dev</code> Project Owner 權限的使用者，無法查看同 Tenant 下 <code>ai-prod</code> 的任何資源，也無法修改 Tenant 層級的帳單設定。
</div>`
        },
        {
          heading: "4. CLI 與 Terraform 實戰：以程式碼管理 IAM",
          bodyHtml: `<p>在正式雲端環境中，建議將 Group 與 Access Permit 納入版本控制與 Infrastructure as Code（IaC）管理，避免人工在 Console 點選時出現設定遺漏。以下是 Nebius CLI 的完整建立流程：</p>
<div class="terminal"><span class="t-dim"># 1. 在 Tenant 下建立一個新的 IAM Group</span>
<span class="t-cyan">nebius iam group create</span> \\
  --parent-id <span class="t-gold">tenant-e00xxxxxxxxxxxxxxx</span> \\
  --name <span class="t-green">"dev-ml-engineers"</span>

<span class="t-dim"># 2. 將使用者或 Service Account 加入該 Group</span>
<span class="t-cyan">nebius iam group-membership create</span> \\
  --parent-id <span class="t-gold">group-e00xxxxxxxxxxxxxxx</span> \\
  --member-id <span class="t-gold">useraccount-e00xxxxxxxxxx</span>

<span class="t-dim"># 3. 建立 Access Permit：授予該 Group 在指定 Dev Project 的 editor 角色</span>
<span class="t-cyan">nebius iam access-permit create</span> \\
  --parent-id <span class="t-gold">group-e00xxxxxxxxxxxxxxx</span> \\
  --resource-id <span class="t-gold">project-e00devxxxxxxxxxxx</span> \\
  --role <span class="t-green">"editor"</span>

<span class="t-dim"># 4. 稽核檢視該 Group 目前擁有的所有 Access Permits</span>
<span class="t-cyan">nebius iam access-permit list</span> --parent-id <span class="t-gold">group-e00xxxxxxxxxxxxxxx</span></div>
<p>若使用 Terraform 管理基礎設施，對應的資源宣告為 <code>nebius_iam_v1_access_permit</code>，透過 Pull Request 審查任何權限變更：</p>
<div class="terminal"><span class="t-cyan">resource</span> <span class="t-green">"nebius_iam_v1_access_permit"</span> <span class="t-green">"dev_ml_editor"</span> {
  parent_id   = nebius_iam_v1_group.dev_ml_engineers.id
  resource_id = var.dev_project_id
  role        = <span class="t-green">"editor"</span>
}</div>`
        },
        {
          heading: "5. 稽核日誌（Audit Logs）：Console Manage 區塊的事實來源",
          bodyHtml: `<p>完善的權限控管必須搭配事後追溯能力。Nebius AI Cloud 會自動記錄控制平面（Control Plane）的所有關鍵操作，並集中存放於 Console 的 <strong>Manage -> Audit Logs</strong> 區塊（位於 Tenant 層級）。</p>
<p>每一筆 Audit Log 紀錄都會回答資安鑑識的四個核心問題：</p>
<ul>
  <li><strong>Who（操作主體）：</strong>是哪一位聯邦使用者或哪一個 Service Account 發起的請求？</li>
  <li><strong>When（精確時間）：</strong>API 請求發生的 UTC 時間戳記。</li>
  <li><strong>What（操作動作）：</strong>呼叫了哪個 API（例如建立 VM、修改 Access Permit、刪除 Bucket、存取 KMS 金鑰）以及執行結果（成功或權限遭拒 <code>PermissionDenied</code>）。</li>
  <li><strong>Where（目標資源）：</strong>受影響的 Project ID、Resource ID 與來源 IP 位址。</li>
</ul>
<p>當發生非預期的資源刪除或未經授權的存取嘗試時，CloudOps 工程師的第一動作就是進入 Tenant 層級的 Manage 區塊檢視 Audit Logs，快速還原事件時間軸。</p>`
        }
      ],
      examTraps: [
        "考題陷阱：選項出現「直接將 Editor 角色綁定給單一 User 或單一 Service Account」。在 Nebius 中這是錯誤的，所有權限必須透過 Group + Access Permit 授予。",
        "考題陷阱：詢問擁有 Project Editor 權限的工程師能否幫同事新增權限。答案是「不能」，Editor 無法修改 IAM Access Permits，只有 Owner/Admin 層級可以。",
        "考題陷阱：混淆 Audit Logs 的位置。Audit Logs 與 Billing 一樣位於 Console 的 Tenant 層級 Manage 區塊，而非個別 VM 的系統日誌中。"
      ],
      keyTakeaways: [
        "Nebius IAM 強制所有授權都經由 Group 流動，不存在直接對個人或單一 Service Account 綁定 Role 的設計。",
        "Access Permit 由 Group、Role 與 Resource Scope 三個要素構成，並遵循自上而下的單向繼承。",
        "Viewer 僅能唯讀檢視；Editor 可操作資源但不能改權限；Owner 具備包含 IAM 管理在內的完整控制權。",
        "遵循最小權限原則時，應盡量將 Access Permit 限縮在 Project 甚至單一 Bucket 層級，並透過 CLI 或 Terraform（nebius_iam_v1_access_permit）管理。",
        "Tenant 層級 Manage 區塊中的 Audit Logs 完整記錄控制平面操作，是合規與資安追溯的關鍵依據。"
      ]
    },
    {
      id: "m3_l3",
      num: "3.3",
      title: "自動化身份認證：Service Accounts、Keys 與 Workload Identity Federation",
      estMinutes: 30,
      vizId: null,
      firstPrincipleHook: "如果一支跑在 Kubernetes 裡的訓練腳本，靠著某位工程師的個人帳號登入抓資料，等他離職或開啟 MFA 時，整個生產管線就會瞬間崩潰；如果圖方便把 Object Storage Bucket 設成 Public，競爭對手與爬蟲幾分鐘內就能搬走價值數百萬美元的訓練資料。機器必須擁有專屬、短效、可稽核的非人身份。",
      sections: [
        {
          heading: "1. 為什麼自動化必須使用 Service Account（絕對禁止個人帳號與 Public Bucket）",
          bodyHtml: `<p>在 AI CloudOps 實務中，應用程式、CI/CD 管線、Terraform 與 Kubernetes Pod 都需要以程式化方式呼叫 Nebius API 或讀寫 Object Storage。這裡有兩條絕對不可觸碰的資安紅線：</p>
<ul>
  <li><strong>紅線一：嚴禁在自動化腳本中使用個人使用者帳號。</strong>個人帳號與員工生命週期綁定、受限於互動式 SSO/MFA 登入流程，且一旦憑證外洩，攻擊者會繼承該員工跨多個專案的廣泛權限，同時在 Audit Logs 中無法區分是「真人誤操作」還是「自動化程式異常」。</li>
  <li><strong>紅線二：嚴禁為了省去認證麻煩而將 Object Storage Bucket 設為 Public。</strong>公開 Bucket 是雲端資料外洩的頭號元兇，訓練資料集、Checkpoint 權重與客戶資料必須保持 Private，並透過受控身份存取。</li>
</ul>
<p>正確的解法是為每一項獨立的自動化服務或管線建立專屬的 <strong>Service Account（服務帳號）</strong>。建立 Service Account 後，它本身沒有任何預設權限；你必須將它加入對應的 IAM Group，再由該 Group 的 Access Permit 授予最小必要權限。</p>`
        },
        {
          heading: "2. Authorized Public Keys（授權公鑰）與定期輪換",
          bodyHtml: `<p>當自動化程式運作在 Nebius 外部環境（例如自建的 CI/CD Runner、本地排程伺服器或 Terraform 執行節點）且無法使用 OIDC 聯邦認證時，標準做法是為 Service Account 配置 <strong>Authorized Public Key（授權公鑰）</strong>。</p>
<p>其運作原理基於非對稱密碼學：私鑰保留在發起請求的受控環境中（用於簽署向 Nebius IAM 換取短效 Access Token 的 JWT），而 Nebius 雲端只儲存對應的<strong>公鑰</strong>。即使雲端資料庫遭到讀取，攻擊者也無法從公鑰反推出私鑰。</p>
<p>使用 Nebius CLI 可直接產生金鑰組，並強烈建議透過 <code>--expires-at</code> 設定明確的到期日，強制推動金鑰輪換（Key Rotation）：</p>
<div class="terminal"><span class="t-dim"># 1. 在指定 Project 中建立 Service Account</span>
<span class="t-cyan">nebius iam service-account create</span> \\
  --parent-id <span class="t-gold">project-e00devxxxxxxxxxxx</span> \\
  --name <span class="t-green">"terraform-ci-sa"</span>

<span class="t-dim"># 2. 產生 Authorized Public Key，設定 90 天有效期並將私鑰輸出至受保護檔案</span>
<span class="t-cyan">nebius iam auth-public-key generate</span> \\
  --parent-id <span class="t-gold">project-e00devxxxxxxxxxxx</span> \\
  --account-service-account-id <span class="t-gold">serviceaccount-e00xxxxxxxx</span> \\
  --expires-at <span class="t-green">"2026-06-30T00:00:00Z"</span> \\
  --output <span class="t-green">./sa-credentials.json</span></div>
<div class="callout">
  <strong>安全守則：</strong>產生的 <code>sa-credentials.json</code> 含有私鑰，絕對不可提交至 Git 儲存庫。應將其注入 CI/CD 平台的加密 Secrets 管理區，並在到期前透過「先建新鑰、切換、再撤銷舊鑰」的方式完成無停機輪換。
</div>`
        },
        {
          heading: "3. Static Keys / Access Keys：專為 S3 相容 Object Storage 設計",
          bodyHtml: `<p>許多 AI/ML 工具鏈（如 PyTorch DataLoader、Hugging Face、<code>aws s3</code> CLI、<code>rclone</code>、Ray、Spark）原生使用 AWS S3 協定（Signature Version 4）來讀寫物件儲存，並不直接支援 Nebius 原生的 IAM JWT 交換機制。</p>
<p>為了解決相容性問題，Nebius 提供 <strong>Static Keys（又稱 Access Keys，包含 Access Key ID 與 Secret Access Key）</strong>，綁定於特定的 Service Account 上：</p>
<div class="terminal"><span class="t-dim"># 為資料管線專用的 Service Account 建立 S3 相容的 Static Key</span>
<span class="t-cyan">nebius iam static-key create</span> \\
  --parent-id <span class="t-gold">project-e00devxxxxxxxxxxx</span> \\
  --account-service-account-id <span class="t-gold">serviceaccount-e00xxxxxxxx</span> \\
  --description <span class="t-green">"S3 access for dataset loader"</span></div>
<p>使用 Static Key 時必須牢記兩件事：第一，<strong>Secret Access Key 只會在建立當下顯示一次</strong>，遺失後無法查詢，只能重新建立並撤銷舊金鑰；第二，Static Key 屬於長期有效的靜態憑證，因此該 Service Account 所屬的 Group 必須嚴格限縮在「特定 Bucket 的必要讀寫角色」，並將憑證交由 SecretStash 管理，絕不硬編碼於程式碼中。</p>`
        },
        {
          heading: "4. 第一性原理深度剖析：Workload Identity Federation（Federated Credentials）",
          bodyHtml: `<p>無論 Authorized Public Key 或 Static Key 管理得多嚴謹，只要磁碟或環境變數中存在「長期有效的靜態私鑰」，就永遠存在金鑰外洩、忘記輪換與橫向移動的風險。現代雲端安全架構的黃金標準，是徹底消滅靜態金鑰：<strong>Workload Identity Federation（工作負載身份聯邦，在 Nebius 中透過 Federated Credentials 實現）</strong>。</p>
<p>以下從第一性原理拆解一個跑在 Managed Kubernetes（MK8s）上的訓練 Pod，如何在<strong>零儲存私鑰（Zero Stored Private Keys）</strong>的前提下，安全存取 Nebius 資源：</p>
<ol>
  <li><strong>建立信任關係（事前設定一次）：</strong>CloudOps 管理員在 Nebius IAM 中為目標 Service Account 建立一筆 <strong>Federated Credential</strong>，明確宣告：「我信任來自此 Kubernetes 叢集 <strong>OIDC Issuer URL</strong> 所簽發的 Token，且該 Token 的 <code>sub</code>（Subject）必須精確符合 <code>system:serviceaccount:ml-ns:trainer-sa</code>」。</li>
  <li><strong>簽發短效本地 JWT：</strong>當 Pod 啟動時，Kubernetes Kubelet 會向叢集的 OIDC Issuer 請求一個短效、經過簽章的 <strong>Projected ServiceAccount JWT</strong>，並以記憶體檔案形式掛載至 Pod 內部（預設不落盤且自動輪換）。</li>
  <li><strong>呼叫 Nebius STS 進行憑證交換（Token Exchange）：</strong>Pod 內的 SDK 或代理程式讀取該短效 JWT，連同目標 Nebius Service Account ID，發送至 Nebius 的安全權杖服務（STS / Token Exchange Endpoint）。</li>
  <li><strong>加密驗章與策略比對：</strong>Nebius IAM 透過預先信任的 OIDC Issuer 公開金鑰端點（JWKS）驗證該 JWT 的數位簽章是否真實、是否過期，並核對 <code>iss</code>、<code>sub</code>、<code>aud</code> 是否完全匹配該 Federated Credential 的規則。</li>
  <li><strong>核發短效存取權杖（12 小時上限）：</strong>驗證通過後，Nebius 核發一個<strong>最長有效期 12 小時的短效 Service Account Access Token</strong>。Pod 即可憑此短效 Token 呼叫 Nebius API 或讀取授權資源。</li>
</ol>
<div class="callout cyan">
  <strong>為什麼這是革命性的安全升級？</strong><br/>
  整個過程中，Pod 內完全沒有存放任何 Nebius 私鑰檔案或靜態密碼。就算攻擊者短暫竊取了記憶體中的 Access Token，該 Token 也會在短時間內自動失效（最長 12 小時），且無須人工介入輪換金鑰，從根本上消除了靜態金鑰外洩的長期風險。
</div>`
        },
        {
          heading: "5. 三種自動化認證機制決策矩陣",
          bodyHtml: `<p>在架構設計與 NCO-201 考題情境中，應依據工作負載的執行環境與協定需求，選擇最安全且合適的認證方式：</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>認證方式</th>
        <th>是否有靜態私鑰</th>
        <th>憑證生命週期</th>
        <th>最佳適用場景</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Workload Identity Federation (Federated Credentials)</strong></td>
        <td><strong>無（Zero Stored Keys）</strong></td>
        <td>極短效（換發之 Access Token 最長 12 小時）</td>
        <td><strong>首選方案。</strong>Managed Kubernetes（MK8s）Pod、支援 OIDC 的外部 CI/CD（如 GitHub Actions、GitLab CI）。</td>
      </tr>
      <tr>
        <td><strong>Authorized Public Keys</strong></td>
        <td>有（本地私鑰，雲端存公鑰）</td>
        <td>由 <code>--expires-at</code> 控制，需定期輪換</td>
        <td>不支援 OIDC 的外部伺服器、自建 CI Runner、需要呼叫 Nebius 原生 API / CLI / Terraform 的自動化腳本。</td>
      </tr>
      <tr>
        <td><strong>Static Keys (Access Keys)</strong></td>
        <td>有（Access Key ID + Secret）</td>
        <td>長期有效，需手動輪換與撤銷</td>
        <td>必須透過標準 S3 協定（SigV4）存取 Nebius Object Storage 的工具與 ML 框架。</td>
      </tr>
    </tbody>
  </table>
</div>`
        }
      ],
      examTraps: [
        "考題陷阱：題目問在 Managed Kubernetes Pod 中存取 Nebius 服務最安全的認證方式是什麼。即使選項有「把 Authorized Public Key 放進 Kubernetes Secret」，正確答案依然是「Workload Identity Federation / Federated Credentials」，因為它達成零靜態私鑰落地。",
        "考題陷阱：看到 S3 相容工具（如 aws s3 CLI 或 PyTorch S3 loader）存取 Nebius Object Storage，需要的是 Service Account 的 Static Key（Access Key），而非個人 Console 密碼或 SSH Key。",
        "考題陷阱：建立 Service Account 後忘記將它加入 IAM Group，導致所有 API 呼叫回傳 PermissionDenied。Service Account 預設沒有任何權限，且不能直接綁定 Role。"
      ],
      keyTakeaways: [
        "自動化任務嚴禁使用個人帳號，也嚴禁將 Object Storage Bucket 設為 Public；必須使用專屬 Service Account 並納入 Group 授權。",
        "Authorized Public Key（nebius iam auth-public-key generate）適用於外部 Nebius API/CLI 自動化，務必設定 --expires-at 到期日並定期輪換。",
        "Static Key（nebius iam static-key）專供 S3 相容工具讀寫 Object Storage，Secret 僅顯示一次且應嚴格限縮 Bucket 權限。",
        "Workload Identity Federation（Federated Credentials）透過 K8s OIDC Issuer 簽發短效 JWT 換取最長 12 小時的短效 SA Access Token，達成零靜態金鑰，是雲原生認證首選。"
      ]
    },
    {
      id: "m3_l4",
      num: "3.4",
      title: "密碼學基礎、KMS、SecretStash（原 MysteryBox）與靜態加密",
      estMinutes: 30,
      vizId: "sec_viz",
      firstPrincipleHook: "如果有人把訓練好的百億參數模型權重比喻成黃金，IAM 就是金庫門口的警衛，而加密（Encryption）則是把黃金鎖進只有授權金鑰才能打開的防爆保險箱。兩者缺一不可：沒有警衛，任何人都能走進來拿鑰匙；沒有保險箱，實體硬碟一旦外流，資料就一覽無遺。",
      sections: [
        {
          heading: "1. 密碼學第一性原理：對稱加密 vs 非對稱加密",
          bodyHtml: `<p>雲端安全與 KMS 的所有操作，本質上都建立在兩種密碼學演算法的分工之上：</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>比較維度</th>
        <th>對稱加密（Symmetric Encryption）</th>
        <th>非對稱加密（Asymmetric Encryption）</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>代表演算法</strong></td>
        <td><strong>AES-256-GCM</strong>（支援加密同時驗證資料完整性）</td>
        <td><strong>RSA-4096</strong>、<strong>ECC（橢圓曲線加密）</strong></td>
      </tr>
      <tr>
        <td><strong>金鑰結構</strong></td>
        <td>單一把共享密鑰，加密與解密使用同一把金鑰。</td>
        <td>成對的<strong>公鑰（Public Key）</strong>與<strong>私鑰（Private Key）</strong>；公鑰可公開，私鑰絕對保密。</td>
      </tr>
      <tr>
        <td><strong>運算速度</strong></td>
        <td>極快（現代 CPU 具 AES-NI 硬體加速），適合加密 GB 到 PB 級海量資料。</td>
        <td>相對慢上百至數千倍，不適合直接加密大型檔案或資料集。</td>
      </tr>
      <tr>
        <td><strong>核心用途</strong></td>
        <td>靜態資料加密（磁碟、Object Storage、資料庫、AI 模型權重）。</td>
        <td>安全交換金鑰、TLS 握手、SSH 登入、數位簽章（Digital Signatures，驗證軟體或 JWT 未遭竄改）。</td>
      </tr>
    </tbody>
  </table>
</div>
<p>理解這個速度與安全性的取捨，就能立刻明白為什麼現代雲端系統都採用「信封加密」來結合兩者優點。</p>`
        },
        {
          heading: "2. 信封加密（Envelope Encryption）：DEK 與 KEK 的協作",
          bodyHtml: `<p>假設你要加密一個 500 GB 的 LLM 模型 Checkpoint，如果你把這 500 GB 全部透過網路傳給 KMS 伺服器去加密，不僅網路頻寬會被瞬間塞爆，API 延遲也會讓人無法接受。<strong>信封加密（Envelope Encryption）</strong>完美解決了這個問題：</p>
<ol>
  <li><strong>本地產生 DEK（Data Encryption Key）：</strong>應用程式或儲存系統在本地為這批資料隨機產生一把對稱金鑰（AES-256），稱為 <strong>DEK</strong>。</li>
  <li><strong>高速本地加密資料：</strong>直接用 DEK 在本地以極高吞吐量將 500 GB 資料加密成密文（Ciphertext）。</li>
  <li><strong>呼叫 KMS 用 KEK 加密 DEK：</strong>系統只把體積僅 32 Bytes 的 DEK 送到 Nebius KMS，由儲存在 KMS 硬體安全模組中的主金鑰 <strong>KEK（Key Encryption Key）</strong> 將 DEK 加密，產生「加密後的 DEK（Encrypted DEK）」。</li>
  <li><strong>儲存與銷毀明文：</strong>系統將「資料密文」與「Encrypted DEK」存放在一起，並立即從記憶體中銷毀明文 DEK。</li>
  <li><strong>解密流程：</strong>讀取時，系統先把 Encrypted DEK 送給 KMS；KMS 檢查呼叫者的 IAM 權限通過後，用 KEK 解開還原出明文 DEK 回傳，系統再於本地高速解密 500 GB 資料。</li>
</ol>
<div class="callout cyan">
  <strong>信封加密的三大工程優勢：</strong>(1) 海量資料不需跨網路送往 KMS，極大化效能；(2) 主金鑰 KEK 永遠不離開 KMS 的受保護邊界；(3) 進行金鑰輪換（Key Rotation）時，只需用新版 KEK 重新加密極小的 DEK，無需重寫數 TB 的底層密文。
</div>`
        },
        {
          heading: "3. Nebius KMS 實戰：管理對稱與非對稱金鑰",
          bodyHtml: `<p><strong>Nebius Key Management Service（KMS）</strong>讓客戶能集中建立、輪換與稽核自己的加密主金鑰（Customer-Managed Keys, CMK）。所有對 KMS 金鑰的存取同樣受控於 Nebius IAM，且每一次加解密呼叫都會寫入 Audit Logs。</p>
<p>透過 Nebius CLI，CloudOps 工程師可以建立對稱金鑰（用於信封加密或應用程式資料保護）或非對稱金鑰（用於數位簽章與驗證）：</p>
<div class="terminal"><span class="t-dim"># 1. 建立一把 AES-256-GCM 對稱金鑰（用於 KEK 或應用程式資料加密）</span>
<span class="t-cyan">nebius kms symmetric-key create</span> \\
  --parent-id <span class="t-gold">project-e00prodxxxxxxxxxx</span> \\
  --name <span class="t-green">"model-weights-kek"</span> \\
  --algorithm <span class="t-green">"AES_256_GCM"</span>

<span class="t-dim"># 2. 使用 KMS 對稱金鑰加密一小段敏感資料（如 DEK）</span>
<span class="t-cyan">nebius kms symmetric-crypto encrypt</span> \\
  --key-id <span class="t-gold">kmskey-e00xxxxxxxxxxxxxx</span> \\
  --plaintext <span class="t-green">"base64-encoded-dek-bytes"</span>

<span class="t-dim"># 3. 建立非對稱金鑰並執行數位簽章（如驗證推論容器或模型清單）</span>
<span class="t-cyan">nebius kms asymmetric-key create</span> \\
  --parent-id <span class="t-gold">project-e00prodxxxxxxxxxx</span> \\
  --name <span class="t-green">"artifact-signing-key"</span> \\
  --algorithm <span class="t-green">"RSA_4096_PSS_SHA_256"</span></div>`
        },
        {
          heading: "4. 機密管理：SecretStash（原 MysteryBox）與執行期動態注入",
          bodyHtml: `<p>KMS 管理的是「用來加密資料的金鑰」，而應用程式日常運作還需要大量「營運機密（Secrets）」，例如資料庫密碼、Hugging Face Token、第三方 API Key、TLS 憑證與 S3 Static Keys。在 Nebius AI Cloud 中，這類機密應交由 <strong>SecretStash（原稱 MysteryBox）</strong> 集中保管。</p>
<p>SecretStash 底層與 KMS 整合加密儲存機密內容，並提供版本控制與細粒度 IAM 存取控管。在 Managed Kubernetes 環境中，標準的企業級實踐是搭配 <strong>External Secrets Operator（ESO）</strong>：</p>
<ul>
  <li>應用程式的 Deployment YAML 與程式碼中完全不含任何密碼明文。</li>
  <li>ESO 透過 Workload Identity Federation 向 Nebius SecretStash 認證，於<strong>執行期（Runtime）</strong>動態拉取機密並同步為叢集內的 Secret，安全注入至 Pod 環境變數或記憶體掛載點。</li>
  <li>當密碼在 SecretStash 中更新版本時，ESO 可自動同步新版本，大幅降低人工介入風險。</li>
</ul>
<div class="callout red">
  <strong>絕對禁止的三大機密反模式（Anti-Patterns）：</strong>
  <br/>1. <strong>將密碼或金鑰寫進 Dockerfile / Docker Image：</strong>即使後續 Layer 刪除檔案，影像層歷史紀錄仍可輕易還原明文。
  <br/>2. <strong>提交至 Git 儲存庫（即使是 Private Repo）：</strong>Git 歷史紀錄永久保留，一旦開發者筆電失竊或 Repo 權限外洩，所有憑證立刻淪陷。
  <br/>3. <strong>透過即時通訊軟體（Slack、Teams、Email）傳送明文憑證：</strong>聊天紀錄缺乏加密生命週期管理與稽核撤銷機制，屬於嚴重合規違規。
</div>`
        },
        {
          heading: "5. 靜態加密（Encryption at Rest）與 IAM 的關係，以及 Local SSD 例外",
          bodyHtml: `<p>在 NCO-201 考試中，有兩個極易混淆的核心安全觀念必須徹底釐清：</p>
<p><strong>第一，靜態加密（Encryption at Rest）是 IAM 的「互補防線」，絕對不能取代 IAM。</strong>靜態加密保護的是實體儲存媒體（例如硬碟報廢、機房實體失竊或底層儲存區塊外流）。然而，當某位攻擊者竊取了具備讀取權限的 Service Account 憑證並透過合法 API 讀取 Object Storage 時，雲端系統會<strong>自動替該合法請求解密並回傳明文資料</strong>。換句話說，如果 IAM 權限設定過寬（例如誤開 Public 或亂給 Editor），再強的 AES-256 靜態加密也擋不住資料外洩。</p>
<p><strong>第二，Local SSD（本地暫存高速 NVMe）的加密與持久性例外。</strong>Nebius 的網路持久儲存（Network Block Disks、Shared Filesystems 與 Object Storage）均預設啟用透明的靜態加密；但掛載於 GPU 節點實體機上的 <strong>Local SSD</strong> 是為了追求極致 I/O 吞吐（例如訓練暫存快取、Scratch Space）而設計的暫時性儲存（Ephemeral Storage）。<strong>Local SSD 並不具備與網路儲存相同的預設平台託管持久加密保證</strong>，且在 VM 停止或重建後資料會清空。若你的合規要求強制所有暫存於 Local SSD 上的資料都必須加密，客戶必須在作業系統層自行啟用客戶端加密（例如 Linux <code>LUKS / dm-crypt</code>）。</p>`
        }
      ],
      examTraps: [
        "考題陷阱：題目稱「我們已經對 Object Storage 啟用了靜態加密，所以不需要嚴格限制 IAM 權限」。這是完全錯誤的觀念，靜態加密無法防範具備合法 IAM 存取權的帳戶或被盜憑證讀取明文。",
        "考題陷阱：看到選項出現「將 Secret 打包進加密的私有 Docker Image 並推送到私有 Registry」或「放在私有 Git Repo 的 .env 檔」，一律判定為錯誤反模式；正解永遠是 SecretStash（原 MysteryBox）搭配執行期動態注入（如 External Secrets Operator）。",
        "考題陷阱：問哪一種儲存媒體不在預設託管靜態加密保證範圍內，或需要客戶自行在 OS 層處理加密？答案是 Local SSD（本地暫存 NVMe）。",
        "考題陷阱：在信封加密中，混淆 DEK 與 KEK 的角色。記住：DEK 加密「資料本身」，KEK（存放於 KMS）只加密「DEK」。"
      ],
      keyTakeaways: [
        "對稱加密（AES-256-GCM）速度快，適合大量資料加密；非對稱加密（RSA-4096/ECC）適合數位簽章與金鑰交換。",
        "信封加密結合兩者優點：以本地 DEK 高速加密資料，再由 Nebius KMS 中的 KEK 加密 DEK，使主金鑰永不離開 KMS。",
        "SecretStash（原 MysteryBox）搭配 External Secrets Operator 實現執行期機密注入，徹底杜絕 Docker Image、Git 與聊天軟體外洩明文憑證。",
        "靜態加密與 IAM 是互補而非替代關係；且須特別留意 Local SSD 屬於暫存高效能儲存，具靜態加密例外，必要時須由客戶端以 LUKS 加密。"
      ]
    },
    {
      id: "m3_l5",
      num: "3.5",
      title: "Shared Responsibility Model 與合規邊界實戰",
      estMinutes: 25,
      vizId: null,
      firstPrincipleHook: "許多團隊把工作負載搬上雲端後，誤以為「只要付了雲端費用，資安與合規就全是雲端廠商的事」。事實上，雲端安全是一份權責明確的合約：Nebius 負責確保底層機房、GPU 硬體與託管控制平面的安全，而你在雲端裡放了什麼資料、開了什麼 Port、給了誰 Admin 權限，責任永遠在客戶自己。",
      sections: [
        {
          heading: "1. 責任共擔模型的第一性原理：Security OF vs Security IN the Cloud",
          bodyHtml: `<p><strong>責任共擔模型（Shared Responsibility Model）</strong>是所有雲端架構師與 CloudOps 工程師的必修課。其核心劃分極為簡潔：</p>
<ul>
  <li><strong>Security OF the Cloud（雲端本身的安全）由 Nebius 負責：</strong>涵蓋資料中心實體警衛與門禁、電力與液冷散熱設施、實體伺服器與 NVIDIA GPU 硬體、InfiniBand 與底層網路交換器、虛擬化 Hypervisor 隔離，以及託管服務的控制平面（Control Plane）。</li>
  <li><strong>Security IN the Cloud（雲端內部的安全）由 Customer（客戶）負責：</strong>涵蓋客戶上傳的訓練資料與模型權重、IAM Groups 與 Access Permits 設計、Service Account 與 SecretStash 機密管理、應用程式與容器程式碼漏洞修補、防火牆與網路存取策略，以及客戶端加密設定。</li>
</ul>
<p>最關鍵的動態原則是：<strong>隨著你選用的服務抽象層級越高（從裸 Compute VM -> Managed Kubernetes / Soperator -> Object Storage），Nebius 承擔的底層運維責任越多，但「資料、身份、存取控制與應用程式安全」永遠由客戶承擔。</strong></p>`
        },
        {
          heading: "2. 跨服務責任矩陣：VM、MK8s、Soperator 與 Object Storage",
          bodyHtml: `<p>下表詳列 Nebius AI Cloud 各大核心服務的精確權責邊界，這是 NCO-201 考試的重點考區：</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>安全與運維領域</th>
        <th>Compute VM (IaaS)</th>
        <th>Managed K8s (MK8s) / Soperator</th>
        <th>Object Storage (託管服務)</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>實體資料中心、GPU 硬體、InfiniBand 交換器</strong></td>
        <td>Nebius</td>
        <td>Nebius</td>
        <td>Nebius</td>
      </tr>
      <tr>
        <td><strong>虛擬化層（Hypervisor）與底層實體網路</strong></td>
        <td>Nebius</td>
        <td>Nebius</td>
        <td>Nebius</td>
      </tr>
      <tr>
        <td><strong>控制平面（K8s API Server / etcd / Storage 引擎）</strong></td>
        <td>不適用</td>
        <td>Nebius（確保高可用與修補）</td>
        <td>Nebius</td>
      </tr>
      <tr>
        <td><strong>Guest OS、核心修補、GPU 驅動與軟體套件</strong></td>
        <td><strong>Customer（全責）</strong></td>
        <td><strong>共擔：</strong>Nebius 提供 AI/ML-Ready Node Images；Customer 負責排程節點升級與版本鎖定</td>
        <td>Nebius</td>
      </tr>
      <tr>
        <td><strong>容器映像檔（Container Image）與 AI 應用程式碼</strong></td>
        <td><strong>Customer</strong></td>
        <td><strong>Customer（含 Base Image CVE 掃描）</strong></td>
        <td>不適用</td>
      </tr>
      <tr>
        <td><strong>VPC 網路規則、Subnet、Security Groups、公開存取設定</strong></td>
        <td><strong>Customer</strong></td>
        <td><strong>Customer（含 K8s NetworkPolicy 與 Ingress）</strong></td>
        <td><strong>Customer（Bucket Policy / Private 設定）</strong></td>
      </tr>
      <tr>
        <td><strong>IAM Groups、Access Permits、Service Accounts 與 Secrets</strong></td>
        <td><strong>Customer</strong></td>
        <td><strong>Customer</strong></td>
        <td><strong>Customer</strong></td>
      </tr>
      <tr>
        <td><strong>客戶資料保護、分類、合規與備份策略</strong></td>
        <td><strong>Customer</strong></td>
        <td><strong>Customer</strong></td>
        <td><strong>Customer（含 Versioning 與 Lifecycle）</strong></td>
      </tr>
    </tbody>
  </table>
</div>`
        },
        {
          heading: "3. 作業系統、GPU 驅動與容器修補的實務細節",
          bodyHtml: `<p>在實際運維中，最容易產生認知落差的是 <strong>OS 與軟體修補（Patching）</strong>：</p>
<ul>
  <li><strong>在 Compute VM 上：</strong>即使你使用 Nebius 提供的官方 Ubuntu AI 映像檔建立 VM，從開機的那一刻起，作業系統核心安全更新（<code>apt upgrade</code>）、SSH 設定加固（禁用密碼登入、限縮來源 IP）、防火牆規則與 CUDA/PyTorch 套件漏洞修補，全部都是客戶的責任。</li>
  <li><strong>在 Managed Kubernetes（MK8s）與 Soperator 上：</strong>Nebius 負責維護 K8s Control Plane（API Server、Controller Manager、etcd）的安全與升級，並持續發布修補過 CVE 與更新驅動的 Node Images。但為了避免在客戶執行長達數週的分散式訓練時意外重啟節點，Nebius 不會未經同意就強制中斷你的訓練節點；<strong>客戶必須主動規劃維護視窗（Maintenance Window）來滾動升級 Node Group</strong>，同時對自己打包的訓練與推論 Docker Image 執行漏洞掃描與更新。</li>
</ul>`
        },
        {
          heading: "4. 為什麼 IAM 與網路設定錯誤永遠是客戶責任？",
          bodyHtml: `<p>Nebius 提供了預設拒絕（Default Deny）、Group 隔離、Workload Identity Federation、SecretStash 與 Private VPC 等完善的安全工具，但是否正確啟用與配置這些工具，決定權完全在客戶手中。</p>
<p>以下常見資安事故，在合規稽核中皆歸類為<strong>客戶端責任（Customer Misconfiguration）</strong>：</p>
<ul>
  <li>將內部管理用的 SSH Port 22 或未設密碼的 Jupyter Notebook 直接暴露於 <code>0.0.0.0/0</code> 公網。</li>
  <li>為了開發方便，把所有工程師都加進 Tenant Owner 群組，違反最小權限原則。</li>
  <li>將 Object Storage Bucket 錯誤設為公開讀取，導致內部訓練資料遭外部下載。</li>
  <li>將 Service Account 的 Static Key 提交到公開的 GitHub 儲存庫，導致攻擊者盜開數十台 H200 GPU 挖礦或訓練模型。</li>
</ul>`
        },
        {
          heading: "5. 故障與資安事件的升級邊界（Incident Escalation Boundary）",
          bodyHtml: `<p>當大規模 GPU 訓練任務突然中斷時，CloudOps 工程師必須在數分鐘內依據責任共擔邊界，判斷應該「內部自行排錯」還是「立即向 Nebius Support 升級報修（Escalate）」。</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>故障現象</th>
        <th>歸屬邊界</th>
        <th>正確處置動作</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><code>nvidia-smi</code> 報出無法恢復的 ECC Double-Bit Error、NVIDIA Xid 硬體故障碼（如 Xid 48 / 79 / 95），或實體 GPU 從 PCIe 匯流排消失。</td>
        <td><strong>Nebius 實體硬體層</strong></td>
        <td>隔離受影響節點（Cordon / Drain），收集診斷資訊並立即開立 Nebius Support Ticket 申請更換節點。</td>
      </tr>
      <tr>
        <td>同一個 GPU Cluster 內多節點間的 InfiniBand 鏈路突然斷線、Link Down，或底層實體網路出現大範圍封包遺失。</td>
        <td><strong>Nebius 實體網路層</strong></td>
        <td>確認非客戶防火牆變更後，立即升級至 Nebius Support 排查底層 IB Fabric 交換器或光模組故障。</td>
      </tr>
      <tr>
        <td>Managed Kubernetes Control Plane API Server 持續回傳 5xx 錯誤或完全無法連線，且狀態頁顯示異常。</td>
        <td><strong>Nebius 託管控制平面</strong></td>
        <td>查閱狀態通知並立即升級至 Nebius Support。</td>
      </tr>
      <tr>
        <td>訓練 Pod 因 <code>OOMKilled</code> 重啟、CUDA 版本與 PyTorch 不相容、Ingress 回傳 403、或 IAM 回報 <code>PermissionDenied</code>。</td>
        <td><strong>Customer 應用與組態層</strong></td>
        <td>由客戶團隊自行調整記憶體配額、修正容器映像檔、檢查 NetworkPolicy 或補齊 IAM Access Permit。</td>
      </tr>
    </tbody>
  </table>
</div>`
        }
      ],
      examTraps: [
        "考題陷阱：問在 Managed Kubernetes 中，誰負責修補客戶訓練容器（Docker Image）內的 Python 套件漏洞？答案永遠是 Customer，Nebius 只負責 Control Plane 與提供底層 Node Image。",
        "考題陷阱：題目描述在 Compute VM 上發生 OS 核心安全漏洞，問是否應等待 Nebius 自動登入 VM 修補。答案是否定的，Nebius 不會也無法隨意登入客戶 VM 修改 Guest OS，修補 Compute VM 作業系統是客戶的責任。",
        "考題陷阱：遇到實體 GPU 硬體 Xid 錯誤或 InfiniBand 實體鏈路故障，屬於 Nebius 基礎設施層責任，應隔離節點並向 Nebius Support 升級，而非嘗試重裝作業系統。"
      ],
      keyTakeaways: [
        "責任共擔模型劃分為 Security OF the Cloud（Nebius 負責實體機房、GPU 硬體、Hypervisor 與託管控制平面）與 Security IN the Cloud（客戶負責資料、IAM、Secrets、應用程式與網路規則）。",
        "託管程度越高（VM -> MK8s/Soperator -> Object Storage），Nebius 承擔的底層維護越多，但資料與身份安全永遠歸屬客戶。",
        "Compute VM 的 Guest OS 與驅動修補全由客戶負責；MK8s 則由 Nebius 提供新版 Node Image，客戶負責排程升級與維護容器映像檔。",
        "清楚掌握事件升級邊界：硬體 Xid 錯誤、IB 實體網路與託管控制平面異常應立即升級至 Nebius Support；應用 OOM、IAM 與防火牆誤設則由客戶自行修復。"
      ]
    },
    {
      id: "m3_l6",
      num: "3.6",
      title: "AI Cloud FinOps：GPU 成本治理、配額管理與 FOCUS 帳單匯出",
      estMinutes: 30,
      vizId: "bill_viz",
      firstPrincipleHook: "一台 8x H200 GPU 節點如果忘記關機閒置一整個週末，燒掉的費用往往比數十台普通 CPU 伺服器跑一個月還要高。在 AI 雲端時代，FinOps 不是財務部門月底對帳的例行公事，而是 CloudOps 工程師每天都必須落實的算力與儲存紀律。",
      sections: [
        {
          heading: "1. AI 雲端成本結構剖析：錢都花去哪裡了？",
          bodyHtml: `<p>相較於傳統 Web 應用程式，AI 工作負載的帳單呈現高度集中的結構特徵。理解每一項計費元件，才能把資源刀口花在真正的模型訓練與推論上：</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>成本類別</th>
        <th>計費驅動因子</th>
        <th>最常見的隱形浪費（Waste）</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>GPU 算力（最大宗）</strong></td>
        <td>依 GPU 型號（如 H100 / H200 / B200）、數量與執行時間（GPU-hours）計費。</td>
        <td>開發除錯完忘記停止 VM；分散式訓練因資料載入瓶頸導致 GPU 利用率低於 20%；過度配置 Preset（例如小模型硬開 8 卡節點）。</td>
      </tr>
      <tr>
        <td><strong>高效能區塊與共享儲存</strong></td>
        <td>依配置容量（GB/TB-month）與效能等級（IOPS/吞吐）持續計費，<strong>即使 VM 已停止仍繼續收費</strong>。</td>
        <td>刪除 VM 後遺留的孤兒磁碟（Orphaned Disks）；無限累積卻無人清理的舊版 Disk Snapshots。</td>
      </tr>
      <tr>
        <td><strong>Object Storage</strong></td>
        <td>依實際儲存資料量與請求次數計費。</td>
        <td>數百 TB 的中間 Checkpoint、舊版實驗日誌與未清理的多重版本物件永久堆積。</td>
      </tr>
      <tr>
        <td><strong>網路與靜態 IP</strong></td>
        <td>靜態保留的 Public IPv4 與對外網路傳輸流量（Egress）。</td>
        <td>VM 刪除後未釋放的閒置靜態 Public IP；不當的跨區資料傳輸。</td>
      </tr>
    </tbody>
  </table>
</div>`
        },
        {
          heading: "2. Console Manage 區塊：Tenant 層級的全局帳單視角",
          bodyHtml: `<p>在 Nebius Console 中，<strong>Billing（帳單與用量檢視）</strong>與 <strong>Audit Logs</strong> 一樣，皆集中位於最高層級的 <strong>Manage</strong> 區塊（Tenant 層級）。</p>
<p>這樣設計的原因在於：企業的財務結算與合約額度是以 Tenant 為單位，但實際的消耗則分散在數個甚至數十個不同 Region 與環境的 Project 之中。在 Tenant 層級的 Manage -> Billing 介面中，管理者可以：</p>
<ul>
  <li>檢視即時與歷史累計費用趨勢，及早發現異常飆升（Cost Spike）。</li>
  <li>依 <strong>Project</strong>、<strong>Service（Compute、Storage、MK8s 等）</strong>與 <strong>SKU</strong> 維度下鑽拆帳，清楚辨識是哪個團隊或環境產生了超額支出（Showback / Chargeback）。</li>
  <li>管理付款方式、發票紀錄與設定帳單匯出管線。</li>
</ul>`
        },
        {
          heading: "3. 五步持續成本衛生迴圈（Cost Hygiene Loop）",
          bodyHtml: `<p>成熟的 AI CloudOps 團隊不會等到月底收到驚人帳單才滅火，而是將以下五個步驟制度化為每週例行的 <strong>Cost Hygiene Loop</strong>：</p>
<ol>
  <li><strong>Review（定期檢視）：</strong>每週檢視 Tenant Billing 報表與 GPU 利用率監控儀表板，鎖定高消費 Project 與異常成長項目。</li>
  <li><strong>Stop（停止閒置開發 VM）：</strong>互動式開發、Jupyter 實驗與除錯用的 GPU VM 在下班或非工作時段務必停止（Stop）。停止 VM 可立即中止昂貴的 GPU 算力計費（僅保留極低廉的磁碟儲存費）。</li>
  <li><strong>Delete（清理孤兒資源）：</strong>定期掃描並刪除已無用的孤兒 Block Disks、過期的 Snapshots、不再需要的自訂映像檔，以及未綁定任何資源的靜態 Public IP。</li>
  <li><strong>Right-size（精準匹配 Preset）：</strong>依據實際監測到的 GPU 利用率、VRAM 峰值與 CPU/RAM 負載，將過度配置的節點降階為最合適的 Preset（例如將僅佔用 35 GB VRAM 的推論服務從 8x GPU 縮減為 1x GPU，或將資料前處理作業從 GPU 節點移至純 CPU 節點）。</li>
  <li><strong>Lifecycle Policies（Object Storage 生命週期策略）：</strong>在儲存大量訓練資料與 Checkpoint 的 Bucket 上設定自動化 Lifecycle Rules，例如自動刪除 30 天前的暫存 Checkpoint、清理中斷的 Multipart Uploads 或過期舊版本，讓儲存成本自動封頂。</li>
</ol>
<div class="callout">
  <strong>實戰關鍵提醒：</strong>停止（Stop）一台 GPU VM 會停止收取 GPU 與 vCPU 費用，但掛載在該 VM 上的 <strong>Network Disk 依然會照常計費</strong>。若確認該環境不再使用，必須徹底刪除 VM 與其關聯磁碟。
</div>`
        },
        {
          heading: "4. 配額管理（Quotas）：按 Region 獨立控管的容量與預算護欄",
          bodyHtml: `<p>在 Nebius AI Cloud 中，<strong>Quotas（配額）</strong>定義了你的帳號在特定範圍內最多能佈建多少資源（例如最多幾張 H200 GPU、多少顆 vCPU、多少 TB 網路磁碟或多少個 VPC）。</p>
<p>關於配額，有兩項 NCO-201 必考的核心特性：</p>
<ul>
  <li><strong>配額是依 Region 獨立計算的（Per-Region）：</strong>你在 <code>eu-north1</code> 獲批了 64 張 H200 GPU 的配額，並不代表你在 <code>eu-west1</code> 也能開出 64 張 GPU。每一個 Region 的配額皆獨立追蹤與配發。</li>
  <li><strong>雙重角色：安全護欄與容量規劃。</strong>預設配額並非用來刁難使用者，而是保護客戶免於因 Terraform 迴圈寫錯或憑證遭盜用，一夕之間被開啟數百張頂級 GPU 導致財務災難的「成本護欄（Cost Guardrail）」。</li>
</ul>
<p>當團隊規劃啟動大型分散式訓練，需要超出預設上限的 GPU 數量時，必須<strong>提前在 Nebius Console 的 Quotas 頁面針對目標 Region 提交 Quota Increase Request（配額提升申請）</strong>，說明所需資源類型、數量與用途，待平台確認容量並核准後再進行部署，避免在專案上線前夕才遭遇 <code>Insufficient Quota</code> 阻斷。</p>`
        },
        {
          heading: "5. 企業級 FinOps 自動化：FOCUS 帳單匯出與最小權限唯讀存取",
          bodyHtml: `<p>當企業同時運作多個 AI 專案或採用多雲架構時，單靠人工登入 Console 截圖對帳已不敷使用。Nebius 支援將詳細的帳單與用量資料，以開源標準 <strong>FOCUS（FinOps Open Cost and Usage Specification）</strong> 格式自動定期匯出至指定的 <strong>Nebius Object Storage Bucket</strong>。</p>
<p>採用 FOCUS 標準格式的最大價值，在於它統一了雲端帳單的欄位命名與語意（例如標準化的 <code>BilledCost</code>、<code>EffectiveCost</code>、<code>ChargeCategory</code>、<code>ResourceId</code> 與 <code>SubAccountId</code>）。財務與 FinOps 團隊無需為每家雲端廠商撰寫客製化的解析腳本，即可直接將 Nebius 帳單匯入既有的 BI 儀表板（如 Looker、Power BI、Grafana）或開源 FinOps 分析管線。</p>
<p>設計 FOCUS 帳單匯出架構時，必須嚴格遵守最小權限安全實踐：</p>
<ul>
  <li><strong>隔離專用 Bucket：</strong>建立獨立的 Private Bucket（例如 <code>finops-focus-billing-exports</code>）專門存放帳單報表，與模型訓練資料完全隔離。</li>
  <li><strong>專用唯讀 Service Account：</strong>為外部 BI 工具或 FinOps ETL 管線建立專屬的 Service Account，將其納入 <code>finops-readers</code> Group，並只授予該 Group 對<strong>該單一帳單 Bucket 的唯讀權限（Object Storage Viewer）</strong>，絕不授予任何計算資源或 Tenant 層級的編輯權限。</li>
</ul>
<div class="terminal"><span class="t-dim"># 概念流程：為 FinOps 分析管線設定最小權限唯讀存取</span>
<span class="t-dim"># 1. 建立專用的 Service Account 與 finops-billing-readers Group</span>
<span class="t-cyan">nebius iam service-account create</span> --parent-id <span class="t-gold">project-e00finopsxxxxxxx</span> --name <span class="t-green">"focus-bi-reader-sa"</span>
<span class="t-cyan">nebius iam group create</span> --parent-id <span class="t-gold">tenant-e00xxxxxxxxxxxxxxx</span> --name <span class="t-green">"finops-billing-readers"</span>

<span class="t-dim"># 2. 將 SA 加入 Group，並僅授予對帳單匯出範圍的唯讀 Access Permit</span>
<span class="t-cyan">nebius iam group-membership create</span> \\
  --parent-id <span class="t-gold">group-e00finopsxxxxxxxxx</span> \\
  --member-id <span class="t-gold">serviceaccount-e00finopsxxx</span>

<span class="t-cyan">nebius iam access-permit create</span> \\
  --parent-id <span class="t-gold">group-e00finopsxxxxxxxxx</span> \\
  --resource-id <span class="t-gold">project-e00finopsxxxxxxx</span> \\
  --role <span class="t-green">"viewer"</span></div>`
        }
      ],
      examTraps: [
        "考題陷阱：以為將 GPU VM 停止（Stop）後就完全零費用。事實上停止 VM 會停止 GPU/CPU 算力計費，但掛載的 Network Disk 與保留的靜態 Public IP 仍會持續計費。",
        "考題陷阱：以為配額（Quotas）是全 Tenant 跨區共享的。切記 Nebius Quotas 是 Per-Region 獨立計算的，在某 Region 申請提升配額不會影響其他 Region。",
        "考題陷阱：題目問如何將帳單資料提供給財務團隊的 BI 工具進行自動化分析。正解是啟用 FOCUS 格式帳單匯出至私有的 Object Storage Bucket，並建立僅具備該 Bucket 唯讀權限的專用 Service Account（透過 Group 授權），切勿提供 Tenant Owner 帳號或設為 Public Bucket。"
      ],
      keyTakeaways: [
        "AI 雲端成本高度集中於 GPU 算力，但孤兒磁碟、過期快照、閒置靜態 IP 與未清理的 Checkpoint 是最常見的持續性隱形浪費。",
        "Billing 與 Audit Logs 皆位於 Console 的 Tenant 層級 Manage 區塊，支援跨 Project 拆帳與異常監控。",
        "落實五步 Cost Hygiene Loop：Review -> Stop 閒置開發 VM -> Delete 孤兒資源 -> Right-size Preset -> Object Storage Lifecycle Policies。",
        "Quotas 按 Region 獨立控管，既是防止成本爆表的護欄，也是大型訓練前必須提前規劃申請的容量前置條件。",
        "透過 FOCUS 標準格式自動匯出帳單至私有 Object Storage，並搭配最小權限唯讀 Service Account，是企業級 FinOps 管線的標準架構。"
      ]
    }
  ]
};
