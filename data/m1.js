window.COURSE_MODULES = window.COURSE_MODULES || {};
window.COURSE_MODULES.m1 = {
  id: "m1",
  title: "Module 1: Setting up & Operating GPU Clusters",
  weight: "Domain 2 · ~35%",
  summary: "深入掌握 Nebius AI Cloud 最核心的基礎設施與 GPU 叢集維運：從 Compute Instance 生命週期、Block Storage / Local NVMe / Shared Filesystem / S3 儲存選型、VPC 與 Egress NAT 網路架構、InfiniBand 高速 Fabric 建立限制，到 Managed Kubernetes (MK8s)、GPU / Network Operator 以及 Day-1 叢集健康驗收 Runbook。",
  lessons: [
    {
      id: "m1_l1",
      num: "1.1",
      title: "GPU Compute Instances 完整生命週期、cloud-init 與配額管理",
      estMinutes: 25,
      vizId: "vm_sim",
      firstPrincipleHook: "GPU 雲端虛擬機不是「放大版的普通電腦」：它是受限於實體機架拓撲、區域配額與嚴格計費狀態機的高密度算力租賃單元。理解 Platform/Preset、cloud-init 與狀態轉換，就能避開 80% 的開機失敗與帳單意外。",
      sections: [
        {
          heading: "1. Platforms 與 Presets：為什麼不能任意混搭 GPU 與 CPU？",
          bodyHtml: `<p>在傳統通用雲端環境中，工程師習慣自由調整 vCPU 與 RAM 比例；但在 Nebius AI Cloud 中，GPU 節點採用 <strong>Platform（硬體平台）+ Preset（固定資源規格）</strong> 的雙層架構。原因來自實體硬體拓撲：每張 SXM 形態的 GPU（如 H100、H200、B200）皆透過固定數量的 PCIe 通道與 NUMA 節點綁定到特定 CPU 插槽與系統記憶體。若任意切割比例，會導致跨 NUMA 記憶體存取延遲飆升，拖慢資料載入管線（DataLoader）。</p>
<div class="table-wrap"><table class="spec-table">
<thead><tr><th>Platform 代號</th><th>GPU 型號與互連</th><th>典型 Presets</th><th>適用場景</th></tr></thead>
<tbody>
<tr><td><code>gpu-h100-sxm</code></td><td>NVIDIA H100 80GB SXM5 (NVLink)</td><td><code>1gpu-16vcpu-200gb</code>、<code>8gpu-128vcpu-1600gb</code></td><td>中大型模型微調、分散式訓練、高吞吐推論</td></tr>
<tr><td><code>gpu-h200-sxm</code></td><td>NVIDIA H200 141GB HBM3e (NVLink)</td><td><code>1gpu-16vcpu-200gb</code>、<code>8gpu-128vcpu-1600gb</code></td><td>超大參數 LLM 訓練與高記憶體頻寬推論（減少張量並行切分）</td></tr>
<tr><td><code>gpu-b200-sxm</code></td><td>NVIDIA B200 180GB HBM3e (NVLink)</td><td><code>8gpu-160vcpu-1792gb</code>（全節點規格）</td><td>前沿大規模基礎模型預訓練與 FP4/FP8 極致吞吐推論</td></tr>
<tr><td><code>gpu-l40s-a</code> / <code>d</code></td><td>NVIDIA L40S 48GB PCIe</td><td><code>1gpu-8vcpu-32gb</code>、<code>4gpu-32vcpu-128gb</code></td><td>推論服務、視覺/影像生成、輕量微調與開發測試</td></tr>
<tr><td><code>cpu-d3</code> / <code>cpu-e2</code></td><td>純 CPU (Intel / AMD)</td><td><code>4vcpu-16gb</code>、<code>16vcpu-64gb</code> 等</td><td>K8s System Node Group、跳板機、NAT Gateway、資料前處理</td></tr>
</tbody></table></div>
<p><strong>核心原則：</strong>單卡開發測試可選 <code>1gpu</code> preset；一旦需要多節點 InfiniBand 訓練，則必須選擇完整的 <code>8gpu</code> 全節點 preset，因為實體 InfiniBand 網卡（HCA）與 NVSwitch 拓撲僅在整機分配時完整開放。</p>`
        },
        {
          heading: "2. 區域硬體可用性與配額管理（Per-Region Availability & Quotas）",
          bodyHtml: `<p>新手最常遇到的第一個阻礙原因多半與指令無關，通常是建立 GPU Instance 時收到 <code>ResourceExhausted</code> 或 <code>Quota exceeded</code> 錯誤。Nebius 的 GPU 供應受限於兩個層級：</p>
<ul>
  <li><strong>Region 硬體可用性：</strong>不同區域（例如 <code>eu-north1</code>、<code>eu-west1</code>、<code>us-central1</code>）部署的資料中心硬體世代不同。某些最新平台（如 B200 或特定 H200 規格）可能僅在特定 Region 開放，若在未部署該硬體的 Region 查詢，清單中將看不到對應 Platform。</li>
  <li><strong>配額（Quotas）：</strong>配額按 <strong>Tenant / Project 與 Region</strong> 獨立計算，涵蓋 GPU 總卡數、vCPU、RAM、Disk 容量與 Public IP 數量。新帳號的預設高階 GPU 配額通常為 0 或極低值，以防止誤開高價機器或帳號遭盜用造成巨額帳單。</li>
</ul>
<div class="callout cyan"><strong>標準作業流程：</strong>在規劃叢集前，務必先用 CLI 查詢目標 Region 實際支援的 Platform 與 Preset，再前往 Console 的 <strong>Quotas</strong> 頁面確認可用額度，不足時提前提交配額提升申請（Quota Increase Request）。</div>`
        },
        {
          heading: "3. 開機磁碟規範與 cloud-init SSH 金鑰注入",
          bodyHtml: `<p>建立 Nebius Compute Instance 時，有兩項不可違反的基礎設計：</p>
<ol>
  <li><strong>Boot Disk 永遠是 Network Block Storage：</strong>作業系統開機碟必定建立在持久化網路磁碟（如 <code>network-ssd</code>）上，絕不會放在本機 Local NVMe。Nebius 提供預先安裝 NVIDIA 驅動程式與 CUDA 的 Ubuntu AI/ML 映像檔家族（Image Family），可大幅減少手動編譯驅動的風險。</li>
  <li><strong>cloud-init 負責首次開機組態與 SSH 驗證：</strong>Nebius 預設不啟用 SSH 密碼登入，必須在建立 VM 時透過 <code>cloud-init</code> 的 <code>user-data</code> 注入本機產生的 SSH <strong>Public Key</strong>（<code>id_ed25519.pub</code> 或 <code>id_rsa.pub</code>）。</li>
</ol>
<div class="callout red"><strong>高頻考場陷阱（Reserved Usernames）：</strong>在 <code>cloud-init</code> 的 <code>users</code> 區塊中，<strong>嚴格禁止使用 <code>root</code> 或 <code>admin</code> 作為自訂使用者名稱</strong>，系統會直接拒絕或導致登入組態失效。請使用一般名稱（如 <code>ubuntu</code>、<code>mlops</code> 或個人代號）並搭配 <code>sudo: ALL=(ALL) NOPASSWD:ALL</code>。此外，若建立 VM 時遺漏 SSH Public Key，VM 仍會正常開機並持續計費，但你將無法直接 SSH 連線。</div>
<div class="terminal"><span class="t-dim"># cloud-init user-data 範例 (cloud-init.yaml)</span>
#cloud-config
users:
  - name: mlops
    sudo: ALL=(ALL) NOPASSWD:ALL
    shell: /bin/bash
    ssh_authorized_keys:
      - ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIExamplePublicKeyHere... mlops@workstation</div>`
        },
        {
          heading: "4. VM 生命週期狀態機：計費、磁碟與 Local NVMe 影響矩陣",
          bodyHtml: `<p>許多工程師誤以為「在 Linux 裡執行 <code>sudo shutdown -h now</code>」或「Stop VM」的結果一樣，這在 GPU 雲端會造成嚴重的計費或資料遺失事故。請精準區分四種操作：</p>
<div class="table-wrap"><table class="spec-table">
<thead><tr><th>操作 / 狀態</th><th>GPU / vCPU / RAM 計費</th><th>Network Disk (含 Boot Disk)</th><th>Local NVMe 資料</th><th>Private IP / Public IP</th></tr></thead>
<tbody>
<tr><td><strong>Running（執行中）</strong></td><td>持續計費（按秒/按時計）</td><td>持續計費，資料保留</td><td>正常讀寫</td><td>保留</td></tr>
<tr><td><strong>OS Reboot (<code>sudo reboot</code>)</strong></td><td><strong>持續計費</strong>（實體機未釋放）</td><td>保留</td><td><strong>保留</strong>（未離開原宿主機）</td><td>保留</td></tr>
<tr><td><strong>Stop (<code>instance stop</code>)</strong></td><td><strong>停止計費</strong>（釋放實體 GPU）</td><td><strong>持續計費</strong>，資料保留</td><td><strong>永久清空（WIPED）</strong></td><td>Private IP 保留；動態 Public IP 可能釋放，靜態 Allocation 保留</td></tr>
<tr><td><strong>Delete (<code>instance delete</code>)</strong></td><td>停止計費</td><td>視 <code>auto-delete</code> 設定決定保留或一併刪除</td><td><strong>永久清空（WIPED）</strong></td><td>釋放（獨立 Allocation 除外）</td></tr>
</tbody></table></div>
<p><strong>第一性原理解釋：</strong>當你執行 <strong>Stop</strong> 時，Nebius 排程器會將你原本獨佔的實體 H100/H200 GPU 回收並分配給其他客戶，下次 Start 時你的 VM 會被調度到另一台實體主機。因此，綁定在舊實體主機上的 Local NVMe 必然被徹底抹除，而獨立於主機之外的 Network Block Storage 則會重新掛載到新主機上。</p>`
        },
        {
          heading: "5. Nebius CLI 實戰與登入後第一分鐘驗證",
          bodyHtml: `<p>使用 <code>nebius</code> CLI 查詢平台規格、建立與管理 GPU VM，以及登入後的第一步健康檢查：</p>
<div class="terminal"><span class="t-dim"># 1. 查詢當前 Project 所在 Region 可用的 GPU 平台與 Presets</span>
<span class="t-cyan">$</span> nebius compute platform list --parent-id &lt;project-id&gt;
<span class="t-cyan">$</span> nebius compute platform get-by-name --parent-id &lt;project-id&gt; --name gpu-h100-sxm

<span class="t-dim"># 2. 建立 Boot Disk (使用含 CUDA 的 Ubuntu 映像檔家族)</span>
<span class="t-cyan">$</span> nebius compute disk create \
  --parent-id &lt;project-id&gt; \
  --name gpu-vm-boot \
  --type network_ssd \
  --size-gibibytes 100 \
  --source-image-family-image-family ubuntu22.04-cuda12

<span class="t-dim"># 3. 建立 GPU Compute Instance 並注入 cloud-init</span>
<span class="t-cyan">$</span> nebius compute instance create \
  --parent-id &lt;project-id&gt; \
  --name train-dev-01 \
  --resources-platform gpu-h100-sxm \
  --resources-preset 1gpu-16vcpu-200gb \
  --boot-disk-attach-mode read_write \
  --boot-disk-existing-disk-id &lt;boot-disk-id&gt; \
  --cloud-init-user-data "$(cat cloud-init.yaml)"

<span class="t-dim"># 4. 非工作時段停止開發用 GPU VM 節省費用，隔日再啟動</span>
<span class="t-cyan">$</span> nebius compute instance stop --id &lt;instance-id&gt;
<span class="t-cyan">$</span> nebius compute instance start --id &lt;instance-id&gt;

<span class="t-dim"># 5. SSH 登入後第一個必做指令：驗證 GPU 與驅動狀態</span>
<span class="t-cyan">$</span> ssh mlops@&lt;public-ip&gt;
<span class="t-cyan">$</span> nvidia-smi
<span class="t-green">+-----------------------------------------------------------------------------------------+
| NVIDIA-SMI 550.90.07              Driver Version: 550.90.07      CUDA Version: 12.4     |
| GPU  Name                 Persistence-M | Bus-Id          Disp.A | Volatile Uncorr. ECC |
|   0  NVIDIA H100 80GB HBM3          On  | 00000000:8B:00.0 Off   |                    0 |
+-----------------------------------------------------------------------------------------+</span></div>`
        }
      ],
      examTraps: [
        "在 cloud-init 使用 root 或 admin 作為使用者名稱：這兩者為 Nebius 保留帳號，會導致建立失敗或 SSH 無法驗證。",
        "誤以為 Stop VM 會保留 Local NVMe 資料：只有 OS Reboot 會保留 Local NVMe；Stop、Delete 或 Host Reschedule 都會徹底清空 Local NVMe。",
        "忘記 Stop 狀態下 Network Disk 仍持續計費：Stop 只停止計算資源（GPU/vCPU/RAM）計費，持久化磁碟與靜態 Public IP 仍會產生費用。",
        "建立高階 GPU 失敗卻先懷疑語法錯誤：遇到 Quota exceeded 或找不到特定 GPU Preset，應優先檢查目標 Region 的硬體可用性與 Project 配額。"
      ],
      keyTakeaways: [
        "GPU Compute 採用固定比例的 Platform + Preset 設計，以符合實體 PCIe/NUMA/NVLink 拓撲。",
        "開機碟（Boot Disk）永遠是持久化網路區塊儲存（Network Block Storage），不可使用 Local NVMe。",
        "SSH 存取依賴 cloud-init 注入 Public Key，禁止使用 root/admin，且登入新 GPU VM 後的第一步一律執行 nvidia-smi。",
        "開發測試型 GPU VM 在非工作時段應執行 Stop 以釋放算力計費，且切勿將重要資料存放在 Local NVMe。"
      ]
    },
    {
      id: "m1_l2",
      num: "1.2",
      title: "Block Storage (Disks) 與 Local NVMe 全規格深潛",
      estMinutes: 25,
      vizId: "storage_viz",
      firstPrincipleHook: "儲存選型的本質是在「持久性（Durability）」、「吞吐/IOPS 效能」與「成本」三者之間做物理權衡。把 checkpoint 寫進錯的磁碟類型，輕則拖慢 8 張 H100 空等 I/O，重則一次硬體重啟讓數天訓練成果化為烏有。",
      sections: [
        {
          heading: "1. 四大區塊儲存類型全規格對比",
          bodyHtml: `<p>在 Nebius AI Cloud 中，掛載給單一 VM 的區塊裝置（Block Device）分為三大網路磁碟類型與一種實體本機磁碟。每種磁碟背後的底層副本機制截然不同：</p>
<div class="table-wrap"><table class="spec-table">
<thead><tr><th>磁碟類型</th><th>底層架構與冗餘機制</th><th>IOPS / 吞吐表現</th><th>持久性與加密</th><th>最佳使用場景</th></tr></thead>
<tbody>
<tr><td><code>network-ssd</code></td><td>分散式網路 SSD，具備標準多重副本冗餘</td><td>均衡且穩定</td><td>高持久性；支援獨立存活於 VM 之外；雲端預設加密</td><td>OS Boot Disk、一般應用資料、開發環境磁碟</td></tr>
<tr><td><code>network-ssd-nonreplicated</code></td><td>網路 SSD，<strong>零冗餘（Zero Redundancy）</strong>，不跨節點複製</td><td>高吞吐、低寫入延遲、單價較低</td><td><strong>單點硬體故障即永久遺失資料</strong>；獨立於 VM 生命週期</td><td>可從 Object Storage 重建的暫存資料集、分散式系統自帶副本層（如自建分散式快取）</td></tr>
<tr><td><code>network-ssd-io-m3</code></td><td>網路 SSD，<strong>3 倍同步鏡像副本（3x Mirrored）</strong></td><td>極高 IOPS 與極低延遲</td><td>極高持久性與容錯能力；雲端預設加密</td><td>關鍵生產資料庫、高併發中繼資料、不可遺失的高頻檢查點寫入</td></tr>
<tr><td><code>local</code> (Local NVMe)</td><td>直接插在實體主機 PCIe 槽上的本機 NVMe SSD</td><td>最高本地吞吐與最低微秒級延遲（多顆可組 RAID 0）</td><td><strong>非持久化（Ephemeral）</strong>：OS Reboot 保留，但 <strong>Stop / Delete / Host Reschedule 立即清空</strong>；Nebius 預設<strong>不加密</strong></td><td>訓練過程暫存快取（Scratch）、資料前處理暫存區、可隨時重算的中間檔</td></tr>
</tbody></table></div>
<div class="callout red"><strong>關鍵安全與容錯提醒：</strong>
1) <code>network-ssd-nonreplicated</code> 雖然是網路磁碟（VM 停止後不會主動清空），但它<strong>完全沒有底層副本冗餘</strong>，一旦底層儲存硬體損壞，資料無法復原。<br>
2) <strong>Local NVMe</strong> 容量由 GPU Preset 固定決定（無法單獨擴容），且 Nebius 平台預設不對其進行靜態加密；若合規要求加密，必須在客體作業系統內自行使用 LUKS 加密。</div>`
        },
        {
          heading: "2. 網路磁碟的分離與跨 VM 遷移（VM-A 到 VM-B）",
          bodyHtml: `<p>網路磁碟（Network Disks）作為獨立於 VM 的一等雲端資源，最大優勢在於可以直接從故障或舊規格的 VM-A 分離（Detach），再掛載（Attach）到新的 VM-B 上，完全無需透過網路重新複製數 TB 資料。</p>
<p><strong>安全遷移標準 5 步驟（缺一不可）：</strong></p>
<ol>
  <li><strong>在 VM-A 作業系統內強制同步並卸載：</strong>先停止存取該磁碟的程式，執行 <code>sync</code> 與 <code>sudo umount /mnt/data</code>。若未卸載就從控制平面強制分離，極易造成檔案系統中繼資料（Journal）損毀。</li>
  <li><strong>從 VM-A 分離磁碟：</strong>透過 Console 或 CLI 執行 <code>nebius compute instance update</code> 移除該次要磁碟掛載。</li>
  <li><strong>掛載到 VM-B：</strong>將同一個 Disk ID 以 <code>read_write</code>（或 <code>read_only</code>）模式掛載至 VM-B（兩台 VM 需位於同一個 Project/Region）。</li>
  <li><strong>在 VM-B 確認裝置名稱：</strong>執行 <code>lsblk</code> 查看新出現的裝置（例如 <code>/dev/vdb</code>）。</li>
  <li><strong>直接掛載，切勿重新格式化：</strong>執行 <code>sudo mount /dev/vdb /mnt/data</code>。<strong>絕對不可在已有資料的磁碟上執行 <code>mkfs</code>！</strong></li>
</ol>`
        },
        {
          heading: "3. Linux 格式化、掛載與 /etc/fstab 防踩坑設定",
          bodyHtml: `<p>全新建立的 Network Disk 或剛開機的 Local NVMe 屬於裸區塊裝置（Raw Block Device），在 Linux 中必須先檢查是否已有檔案系統，再格式化與掛載：</p>
<div class="terminal"><span class="t-dim"># 1. 檢視所有區塊裝置與目前掛載狀態</span>
<span class="t-cyan">$</span> lsblk -f
NAME    FSTYPE  FSVER LABEL UUID                                 MOUNTPOINTS
vda
└─vda1  ext4    1.0         a1b2c3d4-...                         /
vdb                                                              <span class="t-gold"># 全新未格式化的網路磁碟</span>
nvme0n1                                                          <span class="t-gold"># 本機 Local NVMe</span>

<span class="t-dim"># 2. 確認 /dev/vdb 確實沒有檔案系統（回傳 data 表示空白）</span>
<span class="t-cyan">$</span> sudo file -s /dev/vdb
/dev/vdb: data

<span class="t-dim"># 3. 格式化為 ext4（或針對大檔案高吞吐使用 mkfs.xfs）並掛載</span>
<span class="t-cyan">$</span> sudo mkfs.ext4 -m 0 -E lazy_itable_init=0 /dev/vdb
<span class="t-cyan">$</span> sudo mkdir -p /mnt/data
<span class="t-cyan">$</span> sudo mount -o discard,defaults /dev/vdb /mnt/data

<span class="t-dim"># 4. 取得 UUID 並寫入 /etc/fstab（務必加上 nofail 防止磁碟卸除後開機卡死）</span>
<span class="t-cyan">$</span> sudo blkid /dev/vdb
/dev/vdb: UUID="9f8e7d6c-5b4a-3210-fedc-ba9876543210" TYPE="ext4"
<span class="t-cyan">$</span> echo 'UUID=9f8e7d6c-5b4a-3210-fedc-ba9876543210 /mnt/data ext4 discard,defaults,nofail 0 2' | sudo tee -a /etc/fstab
<span class="t-cyan">$</span> sudo mount -a</div>
<div class="callout cyan"><strong>為什麼必須用 UUID 與 <code>nofail</code>？</strong>Linux 的裝置路徑（<code>/dev/vdb</code>、<code>/dev/vdc</code>）在重開機或調整磁碟順序後可能改變，使用 UUID 才能精準對應；加上 <code>nofail</code> 則能確保萬一未來磁碟被分離，VM 開機時不會進入 Emergency Mode 而導致 SSH 無法連線。</div>`
        },
        {
          heading: "4. 多顆 Local NVMe 組建 RAID 0 榨乾本機吞吐",
          bodyHtml: `<p>在 8x H100 / H200 的全節點 Preset 上，實體機通常配有數顆高速 Local NVMe 磁碟（例如多顆 3.84TB NVMe）。若單獨掛載，工作負載只能吃到單顆 SSD 的頻寬；AI 訓練工程師通常會使用 Linux <code>mdadm</code> 將所有 Local NVMe 串接成 <strong>RAID 0（條帶化，Striping）</strong>，將總容量與循序讀寫吞吐量線性疊加至數十 GB/s：</p>
<div class="terminal"><span class="t-dim"># 將 4 顆 Local NVMe 建立為 RAID 0 陣列 /dev/md0</span>
<span class="t-cyan">$</span> sudo mdadm --create --verbose /dev/md0 --level=0 --raid-devices=4 \
  /dev/nvme0n1 /dev/nvme1n1 /dev/nvme2n1 /dev/nvme3n1
<span class="t-cyan">$</span> sudo mkfs.xfs /dev/md0
<span class="t-cyan">$</span> sudo mkdir -p /mnt/local-scratch
<span class="t-cyan">$</span> sudo mount /dev/md0 /mnt/local-scratch</div>
<p><strong>注意：</strong>RAID 0 沒有任何容錯能力，且 Local NVMe 本身會在 VM Stop 或 Host Reschedule 時清空。因此 RAID 0 的組建指令應寫入啟動腳本（或 Kubernetes DaemonSet / InitContainer），且僅用於存放可重建的暫存快取（Scratch Space）。</p>`
        },
        {
          heading: "5. CLI 管理磁碟、線上擴容與 Snapshot 備份",
          bodyHtml: `<p>在進行系統升級或重要實驗前，應利用 Snapshot 建立時間點備份，或透過 CLI 建立/擴容 Network Disk：</p>
<div class="terminal"><span class="t-dim"># 建立 2TB 的高 IOPS 三副本磁碟 (network_ssd_io_m3)</span>
<span class="t-cyan">$</span> nebius compute disk create \
  --parent-id &lt;project-id&gt; \
  --name prod-db-disk \
  --type network_ssd_io_m3 \
  --size-gibibytes 2048

<span class="t-dim"># 查詢 Project 內所有磁碟與掛載狀態</span>
<span class="t-cyan">$</span> nebius compute disk list --parent-id &lt;project-id&gt;

<span class="t-dim"># 線上擴大磁碟容量（擴容後需進 Linux 執行 resize2fs 或 xfs_growfs）</span>
<span class="t-cyan">$</span> nebius compute disk update --id &lt;disk-id&gt; --size-gibibytes 4096

<span class="t-dim"># 建立磁碟快照（Snapshot）供備份或複製新磁碟</span>
<span class="t-cyan">$</span> nebius compute disk-snapshot create \
  --parent-id &lt;project-id&gt; \
  --name pre-upgrade-snap \
  --source-disk-id &lt;disk-id&gt;</div>`
        }
      ],
      examTraps: [
        "將 network-ssd-nonreplicated 誤認為具備冗餘：它只是「網路磁碟」而非「多副本磁碟」，底層零冗餘，硬體故障會直接造成永久資料遺失。",
        "將重要模型權重或資料庫放在 Local NVMe：一旦發生 VM Stop、Delete 或底層硬體異常觸發 Host Reschedule，Local NVMe 會立即被清空。",
        "未在 Linux 執行 umount 就從控制平面強制分離網路磁碟，或在遷移到 VM-B 後誤執行 mkfs 導致原有資料被覆蓋。",
        "以為擴大雲端 Disk 容量後 Linux 就會自動變大：必須在作業系統內補做 growpart（若有分區）與 resize2fs / xfs_growfs 才能使用新增空間。"
      ],
      keyTakeaways: [
        "一般持久磁碟用 network-ssd；可重建的高吞吐低成本網路暫存用 network-ssd-nonreplicated；關鍵高 IOPS 用 3 倍鏡像的 network-ssd-io-m3。",
        "Local NVMe 效能最高但屬於非持久化且預設未加密，適合做單節點 Scratch 快取，可搭配 RAID 0 發揮極致頻寬。",
        "Network Disk 獨立於 VM 存在，可透過 umount -> Detach -> Attach -> mount 安全在不同 VM 間遷移。",
        "寫入 /etc/fstab 時務必使用 UUID 並加上 nofail 選項，避免開機卡死。"
      ]
    },
    {
      id: "m1_l3",
      num: "1.3",
      title: "Shared Filesystems 與 Object Storage (S3) 深度實戰",
      estMinutes: 25,
      vizId: null,
      firstPrincipleHook: "單機 Block Storage 無法讓多台 GPU 節點同時讀寫同一份資料夾（否則會立刻破壞檔案系統結構）。分散式 AI 訓練需要兩個互補的共享層：負責 POSIX 即時並發讀寫的 Shared Filesystem，以及負責 PB 級低成本持久化儲存的 Object Storage (S3)。",
      sections: [
        {
          heading: "1. Shared Filesystem（Filestore）：多節點 POSIX 並發存取",
          bodyHtml: `<p>為什麼不能把同一顆 <code>network-ssd</code> 同時以 Read-Write 模式掛載給 8 台 GPU VM？因為標準本機檔案系統（如 ext4、XFS）假設只有單一作業系統核心控制快取與 inode 鎖定，多機同時寫入會瞬間導致檔案系統崩潰。為了解決多機共享問題，Nebius 提供託管式 <strong>Shared Filesystem（Compute Filesystem）</strong>：</p>
<ul>
  <li><strong>標準 POSIX 語意：</strong>支援目錄樹、檔案鎖定、權限管理與隨機讀寫（Random R/W），對 PyTorch、Slurm 或現有訓練腳本完全透明，無需改寫程式碼。</li>
  <li><strong>多機並發（ReadWriteMany, RWX）：</strong>可同時掛載至數十甚至數百台 Compute VMs 與 Kubernetes Pods，讓所有 Worker 節點即時讀取同一份訓練程式碼、設定檔、資料集，並集中寫入分散式 Checkpoints。</li>
  <li><strong>彈性容量與效能：</strong>提供 SSD 與 HDD 選項，吞吐量與容量可依專案需求擴展，且獨立於個別 VM 生命週期存在。</li>
</ul>`
        },
        {
          heading: "2. 在 Compute VM 上建立與掛載 Shared Filesystem（virtiofs / NFS）",
          bodyHtml: `<p>在 Nebius Compute VM 中，Shared Filesystem 透過高效率的半虛擬化檔案系統協定 <strong><code>virtiofs</code></strong> 直接映射至客體機（相較傳統網路 NFS 少了多層 TCP 封裝開銷，延遲更低）；而在跨網路或特定外部掛載場景下則可搭配 NFS 模式。</p>
<div class="terminal"><span class="t-dim"># 1. 使用 Nebius CLI 建立一個 10TB SSD Shared Filesystem</span>
<span class="t-cyan">$</span> nebius compute filesystem create \
  --parent-id &lt;project-id&gt; \
  --name shared-training-fs \
  --type network_ssd \
  --size-gibibytes 10240

<span class="t-dim"># 2. 建立或更新 VM 時將 Filesystem 掛載上去並指定 device-name (mount tag，例如 shared-fs)</span>
<span class="t-cyan">$</span> nebius compute filesystem list --parent-id &lt;project-id&gt;

<span class="t-dim"># 3. 登入每台 GPU VM，使用 virtiofs 掛載至 /mnt/shared</span>
<span class="t-cyan">$</span> sudo mkdir -p /mnt/shared
<span class="t-cyan">$</span> sudo mount -t virtiofs shared-fs /mnt/shared

<span class="t-dim"># 4. 寫入 /etc/fstab 確保重開機自動掛載</span>
<span class="t-cyan">$</span> echo 'shared-fs /mnt/shared virtiofs defaults,nofail 0 0' | sudo tee -a /etc/fstab</div>`
        },
        {
          heading: "3. Kubernetes 整合：CSI Driver、PVC 與 Solutions Library",
          bodyHtml: `<p>在 Managed Kubernetes (MK8s) 中，你不需要手動在每個 Worker Node 上執行 <code>mount -t virtiofs</code>。Nebius 提供專用的 <strong>Shared Filesystem CSI Driver</strong>，讓容器工作負載能透過標準 Kubernetes <code>PersistentVolumeClaim (PVC)</code> 宣告多 Pod 並發儲存：</p>
<ul>
  <li><strong>存取模式（Access Mode）：</strong>宣告 <code>ReadWriteMany (RWX)</code>，允許分散在不同 GPU 節點上的多個 Training Pod 同時讀寫同一份 Checkpoint 目錄。</li>
  <li><strong>Nebius Solutions Library 自動化部署：</strong>使用官方 Terraform 藍圖部署 ML 叢集（例如 Slurm-on-K8s 或 MK8s AI 堆疊）時，只需在 <code>terraform.tfvars</code> 中設定 <strong><code>enable_filestore = true</code></strong>，Terraform 就會自動建立底層 Shared Filesystem、安裝 CSI Driver 並佈建對應的 StorageClass 與 PVC。</li>
</ul>
<div class="terminal"><span class="t-dim"># Kubernetes ReadWriteMany (RWX) PVC 範例</span>
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: llm-checkpoints-pvc
spec:
  accessModes:
    - ReadWriteMany
  storageClassName: csi-mounted-fs-path
  resources:
    requests:
      storage: 2Ti</div>`
        },
        {
          heading: "4. Object Storage (S3 相容)：Multipart、Lifecycle 與進階工具",
          bodyHtml: `<p>當資料量達到數十 TB 甚至 PB 級別（例如原始預訓練語料庫、歷史模型權重歸檔、推論日誌），使用 Block Storage 或 Shared Filesystem 成本過高。<strong>Nebius Object Storage</strong> 提供完全相容 Amazon S3 API 的物件儲存，具備極高持久性、扁平命名空間（Bucket + Object Key Prefix）與極低單位儲存成本。</p>
<ul>
  <li><strong>Multipart Upload（分段上傳）：</strong>上傳超過 100 MB 的大型 Checkpoint 或資料分片時，必須啟用 Multipart Upload 以並行切塊上傳、支援斷點續傳並突破單次請求上限。<strong>成本陷阱：</strong>若分段上傳中途失敗未清理，殘留的 Incomplete Multipart Parts 仍會持續計費！</li>
  <li><strong>Storage Classes 與 Lifecycle Policies：</strong>透過生命週期規則自動將超過 30 天的舊模型權重轉移至低成本冷儲存層（Cold Storage），或在 90 天後自動刪除過期實驗產物，並設定規則自動中止（Abort）超過 7 天未完成的 Multipart Uploads。</li>
  <li><strong>Nebius 專屬儲存生態工具：</strong>
    <ul>
      <li><code>nebius storage bucket</code>：建立與管理 Bucket、存取控制、版本控制與生命週期規則。</li>
      <li><code>nebius storage inventory</code>：定期產生大型 Bucket 的物件清冊報告，無需執行昂貴且緩慢的 <code>ListObjects</code> 全表掃描。</li>
      <li><code>nebius storage smart-cache</code>：在 GPU 叢集近端建立智慧快取層，加速重複讀取 Object Storage 訓練資料的效能並降低延遲。</li>
      <li><code>nebius storage transfer</code>：以全託管高速管線將資料從 AWS S3、GCS 或其他 S3 端點遷移至 Nebius Object Storage。</li>
    </ul>
  </li>
</ul>
<div class="terminal"><span class="t-dim"># 使用 Nebius CLI 建立 Bucket 與管理遷移任務</span>
<span class="t-cyan">$</span> nebius storage bucket create --parent-id &lt;project-id&gt; --name ml-datasets-prod
<span class="t-cyan">$</span> nebius storage bucket list --parent-id &lt;project-id&gt;
<span class="t-cyan">$</span> nebius storage transfer list --parent-id &lt;project-id&gt;

<span class="t-dim"># 使用標準 AWS CLI (指定 Nebius S3 Endpoint) 上傳大型資料集</span>
<span class="t-cyan">$</span> aws s3 cp ./checkpoint.safetensors s3://ml-datasets-prod/runs/v1/ \
  --endpoint-url https://storage.eu-north1.nebius.cloud</div>`
        },
        {
          heading: "5. 全景儲存選型決策矩陣（NCO-201 必考核心）",
          bodyHtml: `<p>考試中經常給出具體的 AI 工作負載情境，要求選出「最適合且最具成本效益」的儲存方案。請熟記以下決策矩陣：</p>
<div class="table-wrap"><table class="spec-table">
<thead><tr><th>工作負載需求</th><th>最佳儲存選型</th><th>核心原因</th></tr></thead>
<tbody>
<tr><td>VM 作業系統開機碟（Boot Disk）</td><td><code>network-ssd</code></td><td>強制為持久化網路磁碟，確保系統狀態不隨 VM 重啟/停止遺失</td></tr>
<tr><td>單節點極速暫存、資料預處理快取（可遺失）</td><td><code>local</code> (Local NVMe)</td><td>本機 PCIe 最低延遲與最高 IOPS，成本已含在 GPU Preset 內</td></tr>
<tr><td>單節點大量可重建資料、追求高吞吐低價</td><td><code>network-ssd-nonreplicated</code></td><td>單價低於標準 SSD 且無多副本寫入開銷（但需接受零冗餘風險）</td></tr>
<tr><td>生產級資料庫、極高 IOPS 且不可遺失</td><td><code>network-ssd-io-m3</code></td><td>3 倍同步鏡像副本提供最高可靠性與 IOPS 保障</td></tr>
<tr><td>多台 GPU 節點 / 多 Pod 並發讀寫共享目錄</td><td><strong>Shared Filesystem</strong> (virtiofs / CSI RWX)</td><td>唯一提供標準 POSIX 多機同時讀寫（ReadWriteMany）的託管儲存</td></tr>
<tr><td>PB 級原始資料湖、長期 Checkpoint 歸檔、跨區分發</td><td><strong>Object Storage (S3)</strong></td><td>容量無上限、最低每 GB 成本、支援 Lifecycle Policy 與 S3 生態工具</td></tr>
</tbody></table></div>`
        }
      ],
      examTraps: [
        "試圖將同一顆 Network Block Disk 同時以 Read-Write 模式掛載給多台 GPU VM 共享程式碼或 Checkpoint：多機並發 POSIX 讀寫必須使用 Shared Filesystem。",
        "忽略 Object Storage 中未完成的分段上傳（Incomplete Multipart Uploads）：失敗的上傳碎片會悄悄累積帳單，必須設定 Lifecycle Policy 自動清理。",
        "在 Solutions Library 部署 MK8s/Slurm 叢集時找不到共享儲存：務必確認 Terraform 變數中已開啟 enable_filestore = true。",
        "把海量冷資料集長期放在 Shared Filesystem 或 Network SSD：長期歸檔與大型靜態資料集應放在 Object Storage (S3)，訓練時再拉取或搭配 Smart Cache 讀取。"
      ],
      keyTakeaways: [
        "Shared Filesystem 提供多節點 POSIX ReadWriteMany (RWX) 並發存取；VM 端透過 virtiofs 掛載，MK8s 端透過 CSI Driver 與 PVC 掛載。",
        "Object Storage 完全相容 S3 API，適合 PB 級資料湖與模型歸檔，並應搭配 Multipart Upload、Storage Classes 與 Lifecycle Policies 控制成本。",
        "善用 nebius storage inventory、smart-cache 與 transfer 處理大規模資料清點、熱資料加速與跨雲遷移。",
        "最佳 AI 儲存架構往往是分層組合：Object Storage 存全量資料湖 -> Shared Filesystem 存熱資料與 Checkpoints -> Local NVMe 做本機極速快取。"
      ]
    },
    {
      id: "m1_l4",
      num: "1.4",
      title: "Nebius VPC 網路架構：Subnets、Pools、Egress NAT 與 Security Groups",
      estMinutes: 25,
      vizId: "vpc_ib",
      firstPrincipleHook: "VPC 決定了你的 GPU 節點「能不能連出去抓模型權重」以及「會不會被外部駭客掃描」。理解預設 Egress NAT 與 Custom Route Table 的邊界限制，能讓你在設計封閉式生產叢集時不出錯。",
      sections: [
        {
          heading: "1. Default VPC 與 IP 位址階層（Networks、Subnets、Pools、Allocations）",
          bodyHtml: `<p>在 Nebius AI Cloud 中建立新 Project 時，平台會自動為該 Project 佈建一整套開箱即用的 <strong>Default VPC</strong> 資源，讓你無需手動拉線即可啟動第一台 VM。其核心物件階層如下：</p>
<div class="table-wrap"><table class="spec-table">
<thead><tr><th>VPC 物件</th><th>功能與角色</th><th>關鍵細節</th></tr></thead>
<tbody>
<tr><td><strong>Network（網路）</strong></td><td>Project 內部的最高層級虛擬私人網路邊界</td><td>同一 Network 內的所有 Subnet 預設互通</td></tr>
<tr><td><strong>Pool（位址池）</strong></td><td>管理 CIDR IP 網段的資源池，分為 Private Pool 與 Public Pool</td><td>系統預設提供 Private Pool 與 <code>default-public-pool</code>（用於分配公網 IPv4）</td></tr>
<tr><td><strong>Subnet（子網路）</strong></td><td>從 Private Pool 劃分出來的具體網段，VM 與 MK8s 節點介面直接連入 Subnet</td><td>綁定特定的 Route Table，決定該子網路的外部流量去向</td></tr>
<tr><td><strong>Allocation（IP 配置）</strong></td><td>從 Pool 預約保留的單一靜態 Private IP 或 Public IPv4 位址</td><td>將 Public IP 建立為獨立 Allocation 後，即使 VM Stop 或重建，公網 IP 仍固定不變</td></tr>
</tbody></table></div>`
        },
        {
          heading: "2. Default Egress Gateway (0.0.0.0/0)：有無 Public IP 的出網行為差異",
          bodyHtml: `<p>這是 NCO-201 考試極高頻的實務觀念：<strong>「一台沒有綁定 Public IP 的私有 GPU 節點，能不能執行 <code>apt update</code> 或從 Hugging Face 下載模型？」</strong></p>
<p>答案是<strong>可以</strong>（前提是該 Subnet 使用預設路由且 Security Group 允許出站流量）。Nebius VPC 的 <strong>Default Egress Gateway</strong> 針對預設路由 <code>0.0.0.0/0</code> 區分兩種行為：</p>
<ul>
  <li><strong>情境 A：VM 擁有 Public IP：</strong>出網流量透過 1:1 NAT 直接以該 VM 自己的 Public IP 作為來源位址存取網際網路；同時，外部主機也可主動發起連線存取此 Public IP（受 Security Group 入站規則管控）。</li>
  <li><strong>情境 B：VM 沒有 Public IP（純私有節點）：</strong>出網流量會自動導向 Nebius 區域層級的 <strong>Shared Regional NAT Pool（共用區域 NAT 池）</strong> 進行動態 SNAT 轉換，讓私有節點能安全下載套件與模型，但外部網路<strong>無法</strong>直接發起連線進入該 VM。</li>
</ul>
<div class="callout cyan"><strong>安全性最佳實踐：</strong>生產環境的 GPU Worker Nodes 與 Kubernetes 節點不應配置 Public IP。依賴 Default Egress Gateway（或自建 NAT Gateway）完成出網下載，並透過 Bastion（跳板機）或 VPN 進入內網管理，可徹底消除公網暴力破解風險。</div>`
        },
        {
          heading: "3. Custom Route Tables 與「VPC 內網流量不可覆寫」鐵律",
          bodyHtml: `<p>當企業有進階網路需求（例如將所有出網流量強制導向特定防火牆設備，或需要固定不變的出網 IP 以符合合作夥伴 API 的 IP 白名單要求）時，可以在 Subnet 層級掛載 <strong>Custom Route Table（自訂路由表）</strong>。</p>
<div class="callout red"><strong>必考架構鐵律（Intra-Network Traffic Override Restriction）：</strong><br>
在 Nebius VPC 中，<strong>同一 VPC Network 內部的私網互通流量（Intra-Network Traffic）永遠由平台底層直接路由，無法被 Custom Route Table 覆寫或攔截！</strong>自訂路由表僅能控制離開本 VPC 網段的外部流量（例如 <code>0.0.0.0/0</code> 導向自建 NAT Gateway VM，或特定遠端網段導向 VPN Gateway）。</div>
<p><strong>自建 Custom NAT Gateway VM 步驟摘要（當需要固定出網 IP 白名單時）：</strong></p>
<ol>
  <li>建立一台小型 CPU VM（如 <code>cpu-d3</code>）並綁定靜態 Public IP <strong>Allocation</strong>。</li>
  <li>在該 NAT VM 內啟用 Linux 核心封包轉發：<code>sudo sysctl -w net.ipv4.ip_forward=1</code>。</li>
  <li>設定 <code>iptables</code> SNAT / MASQUERADE 規則，將來自私網 Subnet 的封包來源位址轉譯為 NAT VM 的公網介面。</li>
  <li>建立 Custom Route Table，將 <code>0.0.0.0/0</code> 的下一跳（Next Hop）指向該 NAT VM 的 Private IP Allocation，並綁定至私有 GPU Subnet。</li>
</ol>`
        },
        {
          heading: "4. Security Groups 狀態防火牆與 CLI 管理",
          bodyHtml: `<p><strong>Security Groups</strong> 是作用於網路介面的<strong>有狀態（Stateful）</strong>虛擬防火牆。所謂「有狀態」，是指只要你允許了一條入站連線（例如 TCP 22 SSH），對應的回程出站封包會自動放行，無需手動建立反向規則。</p>
<ul>
  <li><strong>Inbound（入站規則）：</strong>採用最小權限原則。切勿長期對 <code>0.0.0.0/0</code> 開放 SSH (TCP 22) 或資料庫連接埠，應限縮至辦公室固定 IP（如 <code>203.0.113.10/32</code>）或跳板機所屬的 Security Group。</li>
  <li><strong>Outbound（出站規則）：</strong>通常允許 HTTPS (TCP 443) 存取容器映像檔庫、Object Storage 與套件庫，以及 DNS (UDP/TCP 53)。</li>
</ul>
<div class="terminal"><span class="t-dim"># 查詢 Project 內的 VPC Networks、Subnets、Pools 與 Allocations</span>
<span class="t-cyan">$</span> nebius vpc network list --parent-id &lt;project-id&gt;
<span class="t-cyan">$</span> nebius vpc subnet list --parent-id &lt;project-id&gt;
<span class="t-cyan">$</span> nebius vpc pool list --parent-id &lt;project-id&gt;
<span class="t-cyan">$</span> nebius vpc allocation list --parent-id &lt;project-id&gt;

<span class="t-dim"># 預約一個靜態 Public IPv4 Allocation（來自 default-public-pool）</span>
<span class="t-cyan">$</span> nebius vpc allocation create \
  --parent-id &lt;project-id&gt; \
  --name bastion-static-ip \
  --ipv4-public-pool-id &lt;default-public-pool-id&gt;</div>`
        },
        {
          heading: "5. SSH 連線失敗排錯決策樹（由底層到應用層）",
          bodyHtml: `<p>當無法 SSH 連線到新建立的 GPU VM 時，根據錯誤訊息即可在 30 秒內精準定位根因：</p>
<div class="table-wrap"><table class="spec-table">
<thead><tr><th>SSH 錯誤症狀</th><th>代表網路層級</th><th>最可能根因與修正方式</th></tr></thead>
<tbody>
<tr><td><code>Connection timed out</code>（無回應卡死）</td><td>L3/L4 網路路由或防火牆丟棄封包</td><td>1) VM 未分配 Public IP 卻嘗試從公網直連。<br>2) Security Group 未放行來源 IP 的 TCP 22 入站規則。<br>3) Custom Route Table 錯誤覆寫了 <code>0.0.0.0/0</code> 導致回程路由中斷。</td></tr>
<tr><td><code>Connection refused</code>（立刻被拒）</td><td>封包已抵達 VM，但目標 Port 無服務監聽</td><td>1) VM 剛開機，<code>sshd</code> 尚未啟動完成。<br>2) 系統內部防火牆（如 <code>ufw</code>）阻擋或 <code>sshd</code> 服務異常停止。</td></tr>
<tr><td><code>Permission denied (publickey)</code></td><td>已連上 <code>sshd</code>，但身份驗證失敗</td><td>1) 本機使用了錯誤的 Private Key（請用 <code>ssh -i ~/.ssh/key user@ip</code>）。<br>2) 建立 VM 時忘記透過 <code>cloud-init</code> 注入 Public Key。<br>3) 登入使用者名稱錯誤，或誤用了保留帳號 <code>root</code> / <code>admin</code>。</td></tr>
</tbody></table></div>`
        }
      ],
      examTraps: [
        "以為沒有 Public IP 的 VM 就完全無法連上網際網路下載套件：Nebius Default Egress Gateway 會透過共用區域 NAT 池自動提供出網連線。",
        "試圖用 Custom Route Table 攔截或重新導向同一個 VPC Network 內部兩個 Subnet 之間的流量：VPC 內網流量不可被 Custom Route Table 覆寫。",
        "遇到 SSH Connection timed out 卻反覆檢查 SSH Key：Timeout 是網路或 Security Group 丟包問題，Permission denied 才是金鑰或帳號問題。",
        "需要固定不變的出網來源 IP 加入外部白名單時仍使用預設共用 NAT 池：預設共用 NAT 池 IP 不保證固定，必須使用靜態 Public IP Allocation 或自建 Custom NAT Gateway VM。"
      ],
      keyTakeaways: [
        "每個 Project 預設自動建立 Default VPC、Private Pool、default-public-pool 與 Subnet。",
        "無 Public IP 的 VM 預設可透過共用區域 NAT 池（Default Egress Gateway）存取外網，且不受公網入站掃描威脅。",
        "Custom Route Table 無法覆寫同一 VPC 內部的私網流量，僅適用於外部目標網段（如 0.0.0.0/0 導向 Custom NAT VM）。",
        "排查 SSH 故障時，先區分 Timed out（路由/Public IP/SG）、Refused（sshd 未啟）與 Permission denied（cloud-init 金鑰/帳號）。"
      ]
    },
    {
      id: "m1_l5",
      num: "1.5",
      title: "InfiniBand GPU Clusters 與高速 Fabric 實戰",
      estMinutes: 30,
      vizId: null,
      firstPrincipleHook: "多節點大型模型訓練的瓶頸往往不在 GPU 算力，而在節點間梯度同步（All-Reduce）的網路延遲。InfiniBand 加上 GPUDirect RDMA 讓一張 GPU 的顯存能直接跨機櫃寫入另一張 GPU 的顯存，完全繞過 CPU 與作業系統 TCP/IP 堆疊。",
      sections: [
        {
          heading: "1. 為什麼多節點訓練必須使用 InfiniBand 而非一般 VPC Ethernet？",
          bodyHtml: `<p>在單機 8x H100/H200 節點內部，GPU 之間透過 <strong>NVLink / NVSwitch</strong> 進行高達 900 GB/s（雙向）的超高頻寬通訊。但當模型規模超過單機顯存（例如訓練 70B 以上 LLM），必須橫跨 4 台、16 台甚至 128 台節點進行資料並行（DDP/FSDP）或張量/管線並行時，跨節點通訊會瞬間成為瓶頸：</p>
<ul>
  <li><strong>一般 VPC Ethernet（TCP/IP）：</strong>封包必須經過作業系統核心、TCP 協定堆疊與 CPU 記憶體複製，延遲高達數十至上百微秒，且頻寬通常僅為數十 Gbps，會讓昂貴的 GPU 在每個訓練步驟中大量閒置等待同步。</li>
  <li><strong>Nebius InfiniBand NDR Fabric + GPUDirect RDMA：</strong>每台 8-GPU 全節點配備 <strong>8 張獨立的 400 Gbps NDR InfiniBand 網卡（HCA）</strong>（每張 GPU 對應一張專屬網卡，形成 Rail-Optimized 拓撲），單節點總計提供高達 <strong>3.2 Tbps</strong> 的無阻塞（Non-blocking）聚合頻寬與微秒級延遲。透過 <strong>GPUDirect RDMA</strong>，資料直接從來源 GPU HBM 經 PCIe/InfiniBand 寫入遠端 GPU HBM，零 CPU 介入。</li>
</ul>`
        },
        {
          heading: "2. 絕對鐵律：GPU Cluster 建立時機與 8-GPU Preset 硬性限制",
          bodyHtml: `<p>InfiniBand 不是純軟體虛擬網路，它對應實體資料中心內特定交換機拓撲（InfiniBand Fabric）中的鄰近機櫃。這項物理現實決定了 Nebius 平台最嚴格、也是 NCO-201 考試<strong>必考的操作限制</strong>：</p>
<div class="callout red"><strong>最高頻考場陷阱（Creation-Time-Only Constraint）：</strong><br>
1. <strong>必須先建立 GPU Cluster 資源：</strong>建立時須指定該 Region 對應的 <code>infiniband-fabric</code>（實體織網代號）。<br>
2. <strong>只能在建立當下加入（Join ONLY at Creation Time）：</strong>Compute VMs 或 MK8s GPU Node Groups <strong>只能在建立瞬間</strong>透過參數指定加入某個 GPU Cluster。<br>
3. <strong>不可事後掛接或遷移：</strong>已經建立好的獨立 GPU VM（Standalone VM）<strong>絕對無法</strong>事後加入 GPU Cluster，也無法從一個 GPU Cluster 移動到另一個。若忘記指定，唯一解法是刪除並重新建立節點。</div>
<p><strong>硬體規格限制（8-GPU Full-Node Requirement）：</strong>只有完整的 <strong>8-GPU SXM 全節點 Preset</strong>（例如 <code>gpu-h100-sxm</code>、<code>gpu-h200-sxm</code>、<code>gpu-b200-sxm</code> 的 8-GPU 規格）支援加入 InfiniBand GPU Cluster。單卡（<code>1gpu</code>）或 PCIe L40S 規格無法加入 InfiniBand Fabric。</p>`
        },
        {
          heading: "3. 雙平面網路隔離：VPC 平面 vs InfiniBand 平面",
          bodyHtml: `<p>加入 GPU Cluster 的每台節點同時擁有兩張完全獨立的網路平面，各自承擔不同職責：</p>
<div class="table-wrap"><table class="spec-table">
<thead><tr><th>網路平面</th><th>介面與協定</th><th>承載流量類型</th></tr></thead>
<tbody>
<tr><td><strong>VPC Ethernet 平面</strong></td><td>標準虛擬乙太網卡 (<code>eth0</code>)，TCP/IP</td><td>SSH 管理連線、Kubernetes Control Plane/API 通訊、從 S3/Shared FS 讀取資料集、Prometheus 監控指標與日誌上報</td></tr>
<tr><td><strong>InfiniBand RDMA 平面</strong></td><td>8 張實體 InfiniBand HCA (<code>mlx5_0</code> 至 <code>mlx5_7</code>)，RDMA / RoCE / IB</td><td>純粹承載分散式訓練與推論的集體通訊（NCCL AllReduce、AllGather、ReduceScatter、AllToAll）與高速 KV-Cache 傳輸</td></tr>
</tbody></table></div>
<p>這種雙平面架構確保管理流量、資料下載或日誌傳輸絕不會干擾對延遲極度敏感的 GPU 梯度同步流量。</p>`
        },
        {
          heading: "4. Nebius CLI：管理 gpu-cluster 與 nvl-instance-group",
          bodyHtml: `<p>透過 CLI 建立 GPU Cluster 並將新 VM 加入叢集；針對最新的多節點 NVLink Domain（如 GB200 NVL72 等超節點架構），Nebius 亦提供 <code>nvl-instance-group</code> 資源進行統一生命週期管理：</p>
<div class="terminal"><span class="t-dim"># 1. 先建立 InfiniBand GPU Cluster（指定目標 Region 的 fabric 名稱）</span>
<span class="t-cyan">$</span> nebius compute gpu-cluster create \
  --parent-id &lt;project-id&gt; \
  --name llm-ib-cluster-01 \
  --infiniband-fabric fabric-2

<span class="t-dim"># 2. 查詢已建立的 GPU Cluster ID</span>
<span class="t-cyan">$</span> nebius compute gpu-cluster list --parent-id &lt;project-id&gt;

<span class="t-dim"># 3. 建立 8x H200 VM 並在「建立當下」綁定 --gpu-cluster-id</span>
<span class="t-cyan">$</span> nebius compute instance create \
  --parent-id &lt;project-id&gt; \
  --name train-node-01 \
  --resources-platform gpu-h200-sxm \
  --resources-preset 8gpu-128vcpu-1600gb \
  --gpu-cluster-id &lt;gpu-cluster-id&gt; \
  --boot-disk-existing-disk-id &lt;boot-disk-id&gt;

<span class="t-dim"># 4. 針對 NVLink 多節點域（如 NVL72 機櫃級互連）查詢與管理</span>
<span class="t-cyan">$</span> nebius compute nvl-instance-group list --parent-id &lt;project-id&gt;</div>`
        },
        {
          heading: "5. 驗證 InfiniBand 鏈路與 NCCL RDMA 效能基準測試",
          bodyHtml: `<p>節點開機後，切勿假設 InfiniBand 已經自動生效。若驅動（MLNX_OFED）未就緒或 NCCL 找不到 RDMA 裝置，PyTorch 訓練程式<strong>不會報錯崩潰，而是會悄悄退回（Fallback）到慢速 VPC TCP/IP</strong>，導致訓練速度暴跌 10 倍以上！務必依序執行三階段驗證：</p>
<div class="terminal"><span class="t-dim"># 驗證 1：檢查 8 張 InfiniBand HCA 的實體鏈路狀態與速率</span>
<span class="t-cyan">$</span> ibstat | grep -E "CA '|State:|Physical state:|Rate:"
CA 'mlx5_0'
    <span class="t-green">State: Active</span>
    <span class="t-green">Physical state: LinkUp</span>
    <span class="t-green">Rate: 400</span>          <span class="t-dim"># 400 Gbps NDR！若顯示 Down 或 Initializing 代表異常</span>

<span class="t-dim"># 驗證 2：檢視詳細 RDMA Verbs 裝置資訊與 GID</span>
<span class="t-cyan">$</span> ibv_devinfo -v | grep -E "hca_id:|state:|active_width:|active_speed:"

<span class="t-dim"># 驗證 3：跨節點執行 NCCL all_reduce_perf 並開啟除錯日誌確認走 NET/IB</span>
<span class="t-cyan">$</span> NCCL_DEBUG=INFO mpirun -np 16 -N 8 -H node1,node2 \
  /opt/nccl-tests/build/all_reduce_perf -b 8M -e 4G -f 2 -g 1

<span class="t-dim"># 關鍵日誌判讀：</span>
<span class="t-green">NCCL INFO NET/IB : Using [0]mlx5_0:1/IB [1]mlx5_1:1/IB ... [7]mlx5_7:1/IB</span>  <span class="t-dim"># 正常！走 RDMA</span>
<span class="t-red">NCCL INFO NET/Socket : Using [0]eth0:10.0.1.12&lt;0&gt;</span>                         <span class="t-dim"># 警報！已退回慢速 TCP！</span></div>
<div class="callout"><strong>效能驗收基準：</strong>在 8x H100/H200 NDR InfiniBand 叢集上執行大訊息（如 2GB–4GB）<code>all_reduce_perf</code>，健康的 Bus Bandwidth（<code>busbw</code>）應達數百 GB/s；若僅測得個位數 GB/s，幾乎 100% 是發生了 TCP Fallback 或部分 HCA 斷線。</div>`
        }
      ],
      examTraps: [
        "先建立 standalone GPU VMs，事後才想把它們加進 InfiniBand GPU Cluster：絕對不支援！GPU Cluster 必須先建立，且 VM / Node Group 只能在建立當下加入。",
        "嘗試將 1-GPU 或 L40S 節點加入 InfiniBand GPU Cluster：InfiniBand 僅支援完整的 8-GPU SXM 全節點 Preset。",
        "看到分散式訓練正常跑起來就以為有吃到 InfiniBand：NCCL 找不到 RDMA 時會靜默退回 TCP/IP（NET/Socket），必須檢查 ibstat 與 NCCL_DEBUG=INFO 確認出現 NET/IB。",
        "誤以為 VPC Security Group 規則會控制 InfiniBand 流量：InfiniBand 位於獨立的實體 RDMA Fabric 平面，與 VPC Ethernet 平面分離。"
      ],
      keyTakeaways: [
        "InfiniBand NDR（8x 400Gbps = 3.2 Tbps/node）搭配 GPUDirect RDMA 是多節點 LLM 訓練消除通訊瓶頸的核心。",
        "操作順序不可顛倒：1) 建立 gpu-cluster 指定 fabric -> 2) 建立 8-GPU VM 或 MK8s Node Group 並傳入 gpu-cluster-id。",
        "雙平面隔離：VPC 處理管理、儲存下載與 API；InfiniBand 專責 NCCL 集體通訊。",
        "上線前必跑 ibstat（確認 Active / LinkUp / Rate 400）與 all_reduce_perf（確認 NCCL_DEBUG=INFO 顯示 NET/IB 且 busbw 達標）。"
      ]
    },
    {
      id: "m1_l6",
      num: "1.6",
      title: "Managed Service for Kubernetes (MK8s) 與 GPU / Network Operator",
      estMinutes: 30,
      vizId: "k8s_fault",
      firstPrincipleHook: "Kubernetes 原生並不認識 GPU，也不認識 InfiniBand。MK8s 幫你託管了高可用 Control Plane 與節點佈建，但要讓 Pod 真正調度到 nvidia.com/gpu 與 RDMA 網卡，靠的是 AI/ML Node Image 與 NVIDIA Operators 搭建起硬體與排程器之間的橋樑。",
      sections: [
        {
          heading: "1. MK8s 架構、存取憑證與 Node Groups 設計",
          bodyHtml: `<p><strong>Managed Service for Kubernetes (MK8s)</strong> 將叢集分為兩層：</p>
<ul>
  <li><strong>Managed Control Plane：</strong>由 Nebius 全託管高可用 API Server、etcd、Controller Manager 與 Scheduler，工程師無需維護主控節點底層作業系統。</li>
  <li><strong>Worker Node Groups（節點群組）：</strong>由 <strong>Node Template</strong> 定義硬體規格（Platform、Preset、Boot Disk、Subnet、GPU Cluster ID、Taints 與 Labels）。生產環境最佳實踐是<strong>將 CPU System Node Group 與 GPU Worker Node Group 分離</strong>，讓 CoreDNS、Ingress、監控元件與控制迴圈跑在便宜的 CPU 節點上，將昂貴的 GPU 節點 100% 保留給 AI 工作負載。</li>
</ul>
<div class="terminal"><span class="t-dim"># 取得 MK8s kubeconfig（外部公網連線加 --external，內網跳板機用 --internal）</span>
<span class="t-cyan">$</span> nebius mk8s cluster get-credentials --id &lt;cluster-id&gt; --external

<span class="t-dim"># 了解底層驗證機制：kubeconfig 透過 exec plugin 呼叫 get-token 動態換取短期 IAM Token</span>
<span class="t-cyan">$</span> nebius mk8s cluster get-token --id &lt;cluster-id&gt;

<span class="t-dim"># 驗證連線並檢視節點與系統 Pod</span>
<span class="t-cyan">$</span> kubectl get nodes -o wide
<span class="t-cyan">$</span> kubectl get pods -A</div>`
        },
        {
          heading: "2. AI/ML-Ready Node Images 與 Driver Preset 鎖定",
          bodyHtml: `<p>在 GPU Kubernetes 叢集中，最常見的維護災難是「節點擴容或重建時，底層自動升級了 Linux Kernel 或 NVIDIA Driver，導致與容器內的 CUDA / NCCL 版本不相容」。</p>
<p>Nebius MK8s 針對 GPU Node Group 提供 <strong>AI/ML-Ready Node Images</strong> 與 <strong>Driver Presets（驅動程式預設集）</strong>：</p>
<ul>
  <li><strong>預先驗證的軟體堆疊：</strong>映像檔已預裝並驗證好匹配版本的 NVIDIA GPU 驅動、CUDA 相容層、Container Runtime 與 InfiniBand 驅動，大幅縮短節點冷啟動就緒時間（從數十分鐘縮短至數分鐘）。</li>
  <li><strong>版本鎖定（Pinning）：</strong>你可以在 Node Group Template 中鎖定特定 OS Image 與 Driver Preset 版本，確保自動擴展（Autoscaling）出來的新節點與既有節點擁有完全一致的驅動環境。</li>
</ul>`
        },
        {
          heading: "3. NVIDIA GPU Operator vs NVIDIA Network Operator 職責拆解",
          bodyHtml: `<p>在 MK8s 中要讓排程器感知 GPU 與 InfiniBand 資源，需要兩個分工明確的 NVIDIA Operator：</p>
<div class="table-wrap"><table class="spec-table">
<thead><tr><th>Operator</th><th>核心 DaemonSet 元件</th><th>暴露給 K8s 的能力 / 資源</th><th>故障時典型症狀</th></tr></thead>
<tbody>
<tr><td><strong>NVIDIA GPU Operator</strong></td><td>1) NVIDIA Driver（若映像檔未預裝）<br>2) Container Toolkit (<code>nvidia-container-runtime</code>)<br>3) <strong>Device Plugin</strong><br>4) GFD / NFD（硬體標籤探索）<br>5) DCGM Exporter（GPU 遙測指標）</td><td>在 Node <code>status.allocatable</code> 註冊 <code>nvidia.com/gpu</code>；自動打上 GPU 型號、顯存大小等 Node Labels；提供 Prometheus GPU 指標</td><td>Pod 卡在 <code>Pending</code>，事件顯示 <code>Insufficient nvidia.com/gpu</code>；或 <code>kubectl describe node</code> 中看不到 <code>nvidia.com/gpu</code></td></tr>
<tr><td><strong>NVIDIA Network Operator</strong></td><td>1) MLNX_OFED 驅動（若未預裝）<br>2) <strong>RDMA Shared Device Plugin</strong> / SR-IOV Device Plugin<br>3) Multus / Secondary Network 整合</td><td>向 K8s 註冊 RDMA 擴展資源（如 <code>rdma/rdma_shared_device_a</code> 或 InfiniBand 裝置），讓 Pod 容器內可直接存取 <code>/dev/infiniband</code></td><td>Pod 無法分配 RDMA 裝置而 <code>Pending</code>，或分散式訓練默默退回慢速 TCP/IP</td></tr>
</tbody></table></div>`
        },
        {
          heading: "4. 保護昂貴 GPU 節點：Node Taints 與 Pod Tolerations",
          bodyHtml: `<p>如果沒有對 GPU Node Group 設定防護，Kubernetes 預設排程器很可能會把無需 GPU 的一般系統 Pod（如 Metrics Server、日誌收集器或 CI Runner）排到一台每小時數十美元的 8x H200 節點上，甚至佔滿 CPU/RAM 導致真正的訓練任務無法排程。</p>
<p><strong>標準解法：在 GPU Node Group 建立時加上 <code>--template-taints</code>（污點），並僅在 AI 訓練/推論 Pod 加上對應的 <code>tolerations</code>（容忍度）：</strong></p>
<div class="terminal"><span class="t-dim"># 建立 GPU Node Group 時套用 Taint、Autoscaling 與 GPU Cluster 綁定</span>
<span class="t-cyan">$</span> nebius mk8s node-group create \
  --parent-id &lt;cluster-id&gt; \
  --name gpu-h200-pool \
  --template-resources-platform gpu-h200-sxm \
  --template-resources-preset 8gpu-128vcpu-1600gb \
  --template-gpu-cluster-id &lt;gpu-cluster-id&gt; \
  --template-taints "key=nvidia.com/gpu,value=present,effect=NO_SCHEDULE" \
  --autoscaling-min-node-count 0 \
  --autoscaling-max-node-count 8

<span class="t-dim"># Pod YAML 必須同時宣告 tolerations 與 resources.limits["nvidia.com/gpu"]</span>
spec:
  tolerations:
    - key: "nvidia.com/gpu"
      operator: "Equal"
      value: "present"
      effect: "NoSchedule"
  containers:
    - name: trainer
      image: cr.eu-north1.nebius.cloud/&lt;registry-id&gt;/llm-trainer:v1.2
      resources:
        limits:
          nvidia.com/gpu: 8</div>`
        },
        {
          heading: "5. Cluster Autoscaler、獨立升級機制與 Nebius Container Registry",
          bodyHtml: `<p>維運生產級 MK8s 叢集還必須掌握三項日常營運機制：</p>
<ul>
  <li><strong>Cluster Autoscaler：</strong>透過 <code>--autoscaling-min-node-count</code> 與 <code>--autoscaling-max-node-count</code> 自動彈性伸縮。當有新訓練 Pod 因資源不足處於 <code>Pending</code> 狀態時自動擴出 GPU 節點；當節點長時間閒置（且高於 min 數量）時自動縮容歸零以大幅節省算力成本。</li>
  <li><strong>Control Plane 與 Node Group 獨立升級：</strong>MK8s 允許先升級 Control Plane 至新的 Kubernetes 次版本（例如 1.30 -> 1.31），再依排程分批滾動升級（Rolling Upgrade）各個 Node Group。升級 GPU Node Group 前應避開大型長時訓練任務，或確保任務具備自動 Checkpoint 斷點續訓能力。</li>
  <li><strong>Nebius Container Registry（私有容器映像檔庫）：</strong>AI 訓練映像檔動輒 10–25 GB（包含 PyTorch、CUDA、cuDNN、FlashAttention）。將映像檔推送至同 Region 的 Nebius Container Registry（<code>cr.&lt;region&gt;.nebius.cloud</code>），可透過內網高速拉取並避免 Docker Hub 限流（Rate Limit）。使用 <code>nebius registry</code> 管理倉庫，並透過 Service Account IAM 權限或 ImagePullSecret 授權 MK8s 節點拉取。</li>
</ul>`
        }
      ],
      examTraps: [
        "忘記在 GPU Node Group 設定 --template-taints：導致無需 GPU 的普通 Pod 漂移佔用昂貴的 GPU 節點。",
        "有設定 GPU Taint，但 AI 工作負載 Pod 忘記寫 tolerations：Pod 會卡在 Pending 並回報 node(s) had untolerated taint。",
        "混淆 GPU Operator 與 Network Operator：GPU Operator 負責 nvidia.com/gpu 與 DCGM 指標；Network Operator 負責 MLNX_OFED 與 InfiniBand RDMA 裝置外掛。",
        "升級順序錯誤：Kubernetes 要求先升級 Control Plane，之後才升級 Worker Node Groups（Node 版本不可高於 Control Plane）。"
      ],
      keyTakeaways: [
        "使用 nebius mk8s cluster get-credentials 取得 kubeconfig，其底層透過 get-token 動態取得短期 IAM 權杖。",
        "善用 AI/ML-Ready Node Images 與 Driver Presets 鎖定版本，避免擴容時發生驅動漂移。",
        "GPU Operator 暴露 nvidia.com/gpu，Network Operator 暴露 InfiniBand RDMA，兩者缺一不可。",
        "生產叢集必做分離：CPU System Node Group 跑基礎服務，GPU Node Group 加上 Taints 與 Cluster Autoscaler，並搭配同 Region 的 Nebius Container Registry 加速映像檔拉取。"
      ]
    },
    {
      id: "m1_l7",
      num: "1.7",
      title: "叢集健康驗證與 GPU 就緒排查完整 Runbook",
      estMinutes: 30,
      vizId: "health_rb",
      firstPrincipleHook: "千萬不要在「節點狀態變成 Ready」的瞬間就把叢集交給 ML 團隊。一顆未就緒的 Device Plugin、一條靜默降級的 InfiniBand 鏈路，或一個未清零的 Uncorrectable ECC 記憶體錯誤，都足以讓 64 卡訓練在開跑 3 小時後全軍覆沒。",
      sections: [
        {
          heading: "1. 逐欄精讀 nvidia-smi：一眼看出硬體隱患",
          bodyHtml: `<p><code>nvidia-smi</code> 是 GPU 維運工程師的聽診器。登入任何 GPU 節點（或進入 GPU Pod）後，必須能精準解讀輸出中的每一個關鍵欄位：</p>
<div class="terminal"><span class="t-cyan">$</span> nvidia-smi
+-----------------------------------------------------------------------------------------+
| NVIDIA-SMI 550.90.07              Driver Version: 550.90.07      CUDA Version: 12.4     |
|-----------------------------------------+------------------------+----------------------+
| GPU  Name                 Persistence-M | Bus-Id          Disp.A | Volatile Uncorr. ECC |
| Fan  Temp   Perf          Pwr:Usage/Cap |           Memory-Usage | GPU-Util  Compute M. |
|                                         |                        |               MIG M. |
|=========================================+========================+======================|
|   0  NVIDIA H100 80GB HBM3          On  | 00000000:8B:00.0 Off   |                    <span class="t-green">0</span> |
| N/A   34C    P0            115W / 700W  |   72410MiB / 81559MiB  |     98%      Default |
|                                         |                        |             Disabled |
+-----------------------------------------+------------------------+----------------------+</div>
<div class="table-wrap"><table class="spec-table">
<thead><tr><th>欄位名稱</th><th>正常健康標準</th><th>異常警訊與意義</th></tr></thead>
<tbody>
<tr><td><strong>Driver / CUDA Version</strong></td><td>與訓練容器支援的最高 CUDA 版本相容</td><td>Driver 過舊會導致 PyTorch 報 <code>CUDA driver version is insufficient</code></td></tr>
<tr><td><strong>Persistence-M</strong></td><td>建議為 <code>On</code></td><td>開啟持久模式可避免驅動閒置卸載造成的初始化延遲</td></tr>
<tr><td><strong>Bus-Id</strong></td><td>應顯示預期張數（如 0–7 共 8 張）</td><td>若少了一張 GPU（俗稱掉卡 / GPU fell off the bus），需查 <code>dmesg</code> 中的 Xid 錯誤並更換/報修節點</td></tr>
<tr><td><strong>Volatile Uncorr. ECC</strong></td><td><strong>必須為 <code>0</code></strong></td><td><strong>嚴重硬體故障警訊！</strong>只要大於 0 代表 GPU HBM 出現無法自動修復的雙位元記憶體錯誤（DBE，常見伴隨 Xid 48/63/64/95）。單純重啟 Pod 無效，必須立刻 Cordon/Drain 該節點並觸發節點更換或回報修復</td></tr>
<tr><td><strong>Temp / Pwr:Usage/Cap</strong></td><td>溫度穩定（一般 &lt;80°C），滿載功耗接近 Cap（如 650–700W）</td><td>高溫降頻（Thermal Throttling）會拖慢整批同步訓練（Straggler 效應）</td></tr>
<tr><td><strong>Memory-Usage / GPU-Util</strong></td><td>訓練中 GPU-Util 穩定維持高檔（&gt;85–95%）</td><td>若 Memory-Usage 高但 GPU-Util 長期在 0%–20% 震盪，通常代表 I/O 資料載入瓶頸或跨節點網路通訊卡死</td></tr>
</tbody></table></div>`
        },
        {
          heading: "2. 驗證 Kubernetes 節點 GPU Allocatable 資源",
          bodyHtml: `<p>即使實體機上 <code>nvidia-smi</code> 正常，也不代表 Kubernetes 已經能排程 GPU。必須從 Control Plane 確認節點是否正確宣告了 <code>nvidia.com/gpu</code>：</p>
<div class="terminal"><span class="t-dim"># 快速一覽所有節點的 Ready 狀態與可分配 GPU 張數</span>
<span class="t-cyan">$</span> kubectl get nodes -o custom-columns=\
NAME:.metadata.name,\
STATUS:.status.conditions[-1].type,\
GPU_CAP:.status.capacity."nvidia\.com/gpu",\
GPU_ALLOC:.status.allocatable."nvidia\.com/gpu"

NAME               STATUS   GPU_CAP   GPU_ALLOC
cpu-sys-node-01    Ready    &lt;none&gt;    &lt;none&gt;
gpu-h200-node-01   Ready    8         <span class="t-green">8</span>
gpu-h200-node-02   Ready    8         <span class="t-red">&lt;none&gt;</span>   <span class="t-dim"># 異常！GPU Device Plugin 未就緒</span>

<span class="t-dim"># 進一步檢查異常節點的 Conditions、Taints 與已分配資源</span>
<span class="t-cyan">$</span> kubectl describe node gpu-h200-node-02 | grep -A 15 "Allocatable:"
<span class="t-cyan">$</span> kubectl get pods -n gpu-operator -o wide</div>`
        },
        {
          heading: "3. Pod 排程與執行期故障排查對照表（kubectl describe pod）",
          bodyHtml: `<p>當 ML 工程師回報「訓練任務跑不起來」時，<strong>永遠第一步執行 <code>kubectl describe pod &lt;pod-name&gt;</code> 查看最底部的 <code>Events</code> 區塊</strong>：</p>
<div class="table-wrap"><table class="spec-table">
<thead><tr><th>Pod 狀態 / Event 錯誤訊息</th><th>根本原因</th><th>排查指令與修復步驟</th></tr></thead>
<tbody>
<tr><td><code>Pending</code>: <code>Insufficient nvidia.com/gpu</code></td><td>GPU 已被其他任務佔滿、Cluster Autoscaler 已達上限，或 GPU Device Plugin 異常未註冊 GPU</td><td>查 <code>kubectl describe nodes</code> 確認剩餘 GPU 數；查 <code>gpu-operator</code> Pod 狀態；檢查 Autoscaler <code>max-node-count</code> 與 Project 配額</td></tr>
<tr><td><code>Pending</code>: <code>node(s) had untolerated taint</code></td><td>Pod 缺少對應 GPU Node Group 的 Toleration</td><td>核對 <code>kubectl describe node</code> 的 Taints 欄位，並在 Pod Spec 補上完全匹配的 <code>tolerations</code></td></tr>
<tr><td><code>Pending</code>: <code>unbound immediate PersistentVolumeClaims</code></td><td>PVC 無法綁定 PV（StorageClass 名稱錯誤、CSI Driver 故障或 Filesystem 配額不足）</td><td>執行 <code>kubectl describe pvc &lt;pvc-name&gt;</code> 檢視 CSI Provisioner 錯誤事件</td></tr>
<tr><td><code>ImagePullBackOff</code> / <code>ErrImagePull</code></td><td>映像檔標籤拼錯、權限不足（缺少 Registry Pull Secret）或網路無法連出</td><td>檢查映像檔路徑與 Nebius Container Registry IAM / Pull Secret 設定</td></tr>
<tr><td><code>OOMKilled</code> (Exit Code 137)</td><td>容器超過 <strong>Host RAM</strong> Limit（注意：非 GPU 顯存 OOM！CUDA OOM 通常表現為 Python RuntimeError 導致 CrashLoopBackOff）</td><td>調高容器 <code>resources.limits.memory</code> 或減少 DataLoader <code>num_workers</code> 記憶體消耗</td></tr>
</tbody></table></div>`
        },
        {
          heading: "4. 驗證 CSI PVC 掛載與跨節點 InfiniBand RDMA 實測",
          bodyHtml: `<p>在開放叢集前，應部署一組雙節點測試 Pod，同時驗證共享儲存（Shared Filesystem PVC）與 InfiniBand RDMA 通訊：</p>
<div class="terminal"><span class="t-dim"># 1. 驗證 PVC 已進入 Bound 狀態</span>
<span class="t-cyan">$</span> kubectl get pvc
NAME                  STATUS   VOLUME          CAPACITY   ACCESS MODES   STORAGECLASS
llm-checkpoints-pvc   <span class="t-green">Bound</span>    pvc-9a8b7c...   2Ti        RWX            csi-mounted-fs-path

<span class="t-dim"># 2. 進入測試 Pod A 寫入檔案，再到不同節點的 Pod B 驗證即時可見</span>
<span class="t-cyan">$</span> kubectl exec -it test-pod-a -- sh -c "df -h /mnt/checkpoints && date > /mnt/checkpoints/smoke.txt"
<span class="t-cyan">$</span> kubectl exec -it test-pod-b -- cat /mnt/checkpoints/smoke.txt

<span class="t-dim"># 3. 驗證容器內是否看得到 8 張 InfiniBand 裝置且 NCCL 走 NET/IB（非 NET/Socket）</span>
<span class="t-cyan">$</span> kubectl exec -it test-pod-a -- ibv_devinfo -l
8 HCAs found:
    mlx5_0 ... mlx5_7
<span class="t-cyan">$</span> kubectl logs test-nccl-job | grep "NCCL INFO NET/"
<span class="t-green">NCCL INFO NET/IB : Using [0]mlx5_0:1/IB ... [7]mlx5_7:1/IB</span></div>`
        },
        {
          heading: "5. Day-1 叢集驗收清單（交付給 ML 團隊前的最後關卡）",
          bodyHtml: `<p>完成所有佈建後，逐項打勾以下 10 點 Day-1 Acceptance Checklist，確認無虞再交付團隊啟動昂貴的長時訓練：</p>
<ol>
  <li><strong>配額與硬體核對：</strong>所有 GPU 節點皆為預期 Platform/Preset（如 8x H200），且 <code>nvidia-smi</code> 顯示完整 8 張 GPU。</li>
  <li><strong>硬體零錯誤驗證：</strong>所有節點 <code>Volatile Uncorr. ECC</code> 均為 <code>0</code>，<code>dmesg</code> 無 NVIDIA Xid 嚴重錯誤。</li>
  <li><strong>網路與安全邊界：</strong>GPU Worker Nodes 無暴露非必要 Public IP，出網下載透過 Egress NAT 正常，Security Group 僅開放最小權限。</li>
  <li><strong>儲存分層就緒：</strong>Shared Filesystem PVC 為 <code>Bound</code> 且通過跨節點 RWX 寫入測試；Local NVMe Scratch 空間已掛載；Object Storage (S3) 存取憑證與 Lifecycle Policy 已驗證。</li>
  <li><strong>MK8s Operators 健康：</strong><code>gpu-operator</code> 與 <code>network-operator</code> 所有 DaemonSet Pods 皆為 <code>Running</code>，每個 GPU 節點 <code>allocatable["nvidia.com/gpu"]</code> 等於 8。</li>
  <li><strong>隔離與彈性保護：</strong>GPU Node Group 已套用 <code>NoSchedule</code> Taint 阻擋非 GPU 雜務，Cluster Autoscaler 上下限已設妥。</li>
  <li><strong>InfiniBand Fabric 驗證：</strong>所有 8 張 HCA 在 <code>ibstat</code> 皆為 <code>Active / LinkUp / Rate 400</code>。</li>
  <li><strong>NCCL 跨節點壓測通過：</strong>執行 <code>all_reduce_perf</code> 確認 <code>NCCL_DEBUG=INFO</code> 顯示 <code>NET/IB</code>（零 TCP Fallback）且 <code>busbw</code> 符合預期基準。</li>
  <li><strong>映像檔拉取測試：</strong>能順利從同 Region 的 Nebius Container Registry 拉取大型 AI 訓練映像檔。</li>
  <li><strong>可觀測性上線：</strong>DCGM GPU 指標、節點系統指標與集中化日誌已成功寫入監控平台，告警規則（Xid / ECC / 節點離線）已啟用。</li>
</ol>`
        }
      ],
      examTraps: [
        "看到 Volatile Uncorr. ECC > 0 或重複 NVIDIA Xid 48/63/64 錯誤時只嘗試重啟 Pod：這是底層 GPU 硬體/記憶體故障，必須 Cordon、Drain 並更換或報修節點。",
        "將 OOMKilled (Exit Code 137) 與 CUDA Out of Memory 混為一談：Exit Code 137 是容器超出主機 RAM 限制被 Linux Kernel 殺掉；CUDA OOM 是 GPU 顯存不足，通常由 PyTorch 拋出例外。",
        "排查 Pod Pending 問題時直接盲猜重啟節點：永遠先執行 kubectl describe pod 檢視 Events 區段，精準區分是 GPU 資源不足、Taint 未容忍還是 PVC 未綁定。",
        "只看 kubectl get nodes 顯示 Ready 就交付叢集：Ready 只代表 kubelet 存活，不保證 GPU Device Plugin、CSI PVC 或 InfiniBand RDMA 正常運作。"
      ],
      keyTakeaways: [
        "nvidia-smi 必看重點：GPU 張數、驅動/CUDA 版本、Volatile Uncorr. ECC（必須為 0）、溫度/功耗與 GPU-Util。",
        "kubectl get nodes 的 allocatable nvidia.com/gpu 與 kubectl describe pod 的 Events 是排錯最快入口。",
        "跨節點驗證必須同時確認 Shared Filesystem RWX 讀寫一致，以及 NCCL_DEBUG=INFO 確實走 NET/IB 而非 NET/Socket。",
        "嚴格執行 10 項 Day-1 Acceptance Checklist，能將大規模訓練開跑後的基礎設施故障率降至最低。"
      ]
    }
  ]
};
