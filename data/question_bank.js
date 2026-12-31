// Nebius AI CloudOps Engineer (NCO-201) Comprehensive Scenario Question Bank
// 120 production-style English scenario questions with first-principles Traditional Chinese explanations.

window.QUESTION_BANK = [
  {
    "id": "qb_001",
    "mod": "m0",
    "domain": "M0",
    "domainName": "Foundations",
    "tag": "FOUNDATIONS · GPU ARCHITECTURE",
    "q": "An ML engineer notices that an 8-GPU single-node training job stalls during all-reduce collective operations. Profiling shows inter-GPU transfers are capped at around 50 GB/s instead of several hundred GB/s. Which hardware interconnect is most likely being used as a fallback instead of NVLink?",
    "opts": [
      "InfiniBand NDR fabric connecting compute racks",
      "HBM3e memory channels attached to each GPU die",
      "PCIe bus between GPU sockets and the host CPU root complex",
      "NVSwitch crossbar inside the SXM baseboard"
    ],
    "ans": 2,
    "exp": "正確答案是 C。在單節點 8-GPU 系統中，若 NVLink 或 NVSwitch 未正確啟用（例如 NCCL P2P 被停用或驅動異常），GPU 間通訊會退回經由 PCIe 匯流排與 CPU Root Complex 傳輸，頻寬通常會掉到數十 GB/s（約 32 至 64 GB/s）。B 選項 HBM3e 是單張 GPU 內部的高頻寬顯存，並非跨 GPU 互連；A 選項 InfiniBand 是跨節點網路；D 選項 NVSwitch 正是提供數百 GB/s 雙向頻寬的 SXM 高速互連元件。"
  },
  {
    "id": "qb_002",
    "mod": "m0",
    "domain": "M0",
    "domainName": "Foundations",
    "tag": "FOUNDATIONS · GPU MEMORY",
    "q": "During LLM fine-tuning on an H100 GPU, the workload crashes with a CUDA out-of-memory error even though the host VM still has 800 GB of free system RAM. Why does the available host RAM not prevent this crash?",
    "opts": [
      "Linux prevents GPU processes from allocating memory above 64 GB by default",
      "CUDA kernels execute directly against GPU HBM and cannot transparently overflow into host DRAM without explicit offloading",
      "Host DRAM is only accessible to Kubernetes control-plane components",
      "The NVIDIA Container Toolkit disables host RAM allocation for GPU pods"
    ],
    "ans": 1,
    "exp": "正確答案是 B。GPU 運算核心直接存取的是 GPU 本身的 HBM（High Bandwidth Memory），與主機的系統記憶體（Host DRAM）位於不同的實體記憶體空間。除非框架明確啟用 CPU Offload（如 DeepSpeed ZeRO-Offload）或 Unified Memory，否則當模型權重、梯度、最佳化器狀態與 KV Cache 超過 HBM 容量時，便會直接觸發 CUDA OOM。A、C、D 均為對 Linux 與 NVIDIA Container Toolkit 機制的錯誤描述。"
  },
  {
    "id": "qb_003",
    "mod": "m0",
    "domain": "M0",
    "domainName": "Foundations",
    "tag": "FOUNDATIONS · PRECISION",
    "q": "A team migrates their transformer pretraining workload from FP32 to BF16 on NVIDIA Hopper GPUs. What is the primary operational advantage of BF16 over FP16 for large-scale training stability?",
    "opts": [
      "BF16 uses 8 bits per parameter, cutting memory footprint by 75%",
      "BF16 automatically compresses checkpoints when written to Object Storage",
      "BF16 bypasses Tensor Cores so that CUDA cores can run at higher clock speeds",
      "BF16 retains the same dynamic exponent range as FP32, reducing gradient overflow and underflow without complex loss scaling"
    ],
    "ans": 3,
    "exp": "正確答案是 D。BF16（Brain Floating Point 16）保留了與 FP32 相同的 8-bit 指數（Exponent）範圍，因此具備極寬的動態範圍，在大型語言模型訓練中大幅降低梯度溢位（Overflow）或下溢（Underflow）風險，不需要像 FP16 那樣依賴精細的動態 Loss Scaling。A 選項描述的是 FP8；C 選項相反，BF16 正是透過 Tensor Cores 加速；B 選項與儲存壓縮無關。"
  },
  {
    "id": "qb_004",
    "mod": "m0",
    "domain": "M0",
    "domainName": "Foundations",
    "tag": "FOUNDATIONS · LINUX",
    "q": "A training container running on a GPU node terminates suddenly with exit code 137. Running 'dmesg -T | grep -i oom' on the host reveals 'Memory cgroup out of memory: Killed process'. What is the root cause?",
    "opts": [
      "The GPU HBM was exhausted during a PyTorch forward pass",
      "The InfiniBand HCA dropped packets due to an MTU mismatch",
      "The node's root filesystem reached 100% inode utilisation",
      "The container exceeded its Linux cgroup host RAM limit and was terminated with SIGKILL by the kernel OOM killer"
    ],
    "ans": 3,
    "exp": "正確答案是 D。Exit Code 137 代表行程收到 SIGKILL（128 + 9），搭配 dmesg 出現 Memory cgroup out of memory，明確指出是容器消耗的主機記憶體（Host RAM，例如過多的 DataLoader workers 預載資料）超過了 Kubernetes 定義的 memory limit，因而被 Linux 核心 OOM Killer 強制終止。A 選項 GPU HBM 耗盡會在 PyTorch 拋出 RuntimeError: CUDA out of memory，不會觸發主機 cgroup OOM Killer；B 與 C 皆不會產生此核心訊息。"
  },
  {
    "id": "qb_005",
    "mod": "m0",
    "domain": "M0",
    "domainName": "Foundations",
    "tag": "FOUNDATIONS · LINUX",
    "q": "An engineer tries to SSH into a newly provisioned Linux VM using a private key, but the server immediately rejects the connection with 'Permission denied (publickey)'. On the VM, the ~/.ssh/authorized_keys file has permissions 0666. Why does sshd reject the key?",
    "opts": [
      "OpenSSH StrictModes refuses key-based authentication if authorized_keys or ~/.ssh is writable by group or others",
      "OpenSSH requires authorized_keys to be owned by root",
      "SSH public keys must be stored inside /etc/ssl/certs on Ubuntu images",
      "Permission 0666 prevents sshd from reading the file without sudo"
    ],
    "ans": 0,
    "exp": "正確答案是 A。OpenSSH 預設啟用 StrictModes，為防止同主機其他使用者竄改公鑰並植入後門，要求 ~/.ssh 目錄權限為 0700、authorized_keys 權限為 0600，絕不可對 group 或 others 開放寫入（如 0666）。B 選項錯誤，該檔案應屬於登入使用者本人；C 選項與 SSH 公鑰路徑無關；D 選項 0666 反而開放了所有人的讀寫權限，並非無法讀取。"
  },
  {
    "id": "qb_006",
    "mod": "m0",
    "domain": "M0",
    "domainName": "Foundations",
    "tag": "FOUNDATIONS · STORAGE",
    "q": "Two engineers attach the same raw block storage volume simultaneously to two different Linux VMs and mount it as ext4 in read-write mode. Within minutes, the filesystem becomes corrupted. Why did this happen?",
    "opts": [
      "ext4 does not support block devices larger than 2 TB",
      "Block storage volumes cannot be mounted in read-write mode on cloud VMs",
      "Standard local filesystems like ext4 assume exclusive ownership of metadata and page caches, lacking distributed locking across hosts",
      "Linux kernel page cache is disabled on NVMe block devices"
    ],
    "ans": 2,
    "exp": "正確答案是 C。像 ext4 或 XFS 這類本地檔案系統假設只有單一作業系統核心管理磁碟上的 inode、superblock 與記憶體快取（Page Cache）。若兩台 VM 同時以讀寫模式掛載同一個區塊裝置，雙方快取不同步且無分散式鎖（Distributed Locking），會立即造成中繼資料毀損。跨節點同時讀寫必須使用 POSIX 共享檔案系統（如 Shared Filesystem / NFS / Lustre）。A、B、D 皆不正確。"
  },
  {
    "id": "qb_007",
    "mod": "m0",
    "domain": "M0",
    "domainName": "Foundations",
    "tag": "FOUNDATIONS · NETWORKING",
    "q": "You need to provision a private VPC subnet that must accommodate at least 1,000 VM IP addresses, accounting for cloud-reserved addresses in the subnet. Which is the smallest CIDR block that satisfies this requirement?",
    "opts": [
      "/23 (512 total addresses)",
      "/21 (2,048 total addresses)",
      "/24 (256 total addresses)",
      "/22 (1,024 total addresses)"
    ],
    "ans": 3,
    "exp": "正確答案是 D。/22 提供 2^(32-22) = 1,024 個 IP 位址，扣除雲端環境保留的網路位址、閘道、DNS 與廣播位址（通常 4 至 5 個）後，仍有超過 1,015 個可用位址，是滿足 1,000 台 VM 需求的最小 CIDR。A 選項 /23 僅 512 個；C 選項 /24 僅 256 個；B 選項 /21 雖足夠但並非最小。"
  },
  {
    "id": "qb_008",
    "mod": "m0",
    "domain": "M0",
    "domainName": "Foundations",
    "tag": "FOUNDATIONS · NETWORKING",
    "q": "Why does InfiniBand with RDMA outperform standard TCP/IP over Ethernet for distributed multi-node GPU training?",
    "opts": [
      "RDMA bypasses the host OS kernel and CPU network stack, allowing direct memory-to-memory transfers between remote GPUs with ultra-low latency",
      "InfiniBand encrypts every packet in the Linux kernel using IPsec before transmission",
      "RDMA converts all collective operations into HTTP/3 streams to avoid congestion",
      "InfiniBand eliminates the need for IP addresses anywhere in the VPC"
    ],
    "ans": 0,
    "exp": "正確答案是 A。RDMA（Remote Direct Memory Access，搭配 GPUDirect RDMA）讓網路卡（HCA）直接讀寫遠端節點的 GPU 顯存，繞過作業系統核心的 TCP/IP 協定堆疊與 CPU 記憶體複製，從而達到極低延遲（微秒級）與極高吞吐量。B 選項與 C 選項皆會增加 CPU 與延遲開銷；D 選項錯誤，叢集管理與控制平面仍需標準 VPC IP 網路。"
  },
  {
    "id": "qb_009",
    "mod": "m0",
    "domain": "M0",
    "domainName": "Foundations",
    "tag": "FOUNDATIONS · KUBERNETES",
    "q": "In a Kubernetes cluster with mixed CPU and GPU node groups, which Kubernetes controller type ensures that a monitoring agent or NVIDIA device plugin runs exactly one pod on every matching worker node automatically as nodes scale up?",
    "opts": [
      "StatefulSet",
      "ReplicaSet",
      "DaemonSet",
      "CronJob"
    ],
    "ans": 2,
    "exp": "正確答案是 C。DaemonSet 的核心職責就是確保每個符合條件（nodeSelector / affinity / tolerations）的節點上都自動執行一個 Pod 副本；當新節點加入叢集時會自動部署，節點移除時會自動清理，非常適合 GPU Device Plugin、DCGM Exporter 或日誌收集代理。StatefulSet 用於有狀態應用；ReplicaSet 僅維持固定總數而非每節點一個；CronJob 用於排程批次任務。"
  },
  {
    "id": "qb_010",
    "mod": "m0",
    "domain": "M0",
    "domainName": "Foundations",
    "tag": "FOUNDATIONS · KUBERNETES",
    "q": "A platform team wants to prevent general-purpose CPU workloads (such as ingress controllers and web APIs) from being scheduled onto expensive 8x H100 nodes in Kubernetes, while still allowing GPU training pods to run there. Which mechanism enforces this isolation?",
    "opts": [
      "Creating a ClusterIP Service exclusively for the GPU node group",
      "Setting imagePullPolicy: Always on all CPU deployments",
      "Applying a NoSchedule taint to the GPU nodes and adding a matching toleration to GPU training pods",
      "Reducing the CPU requests of the GPU training pods to zero"
    ],
    "ans": 2,
    "exp": "正確答案是 C。Taints 與 Tolerations 是 Kubernetes 排斥非目標工作負載的標準機制：在 GPU 節點加上 NoSchedule Taint（例如 nvidia.com/gpu=present:NoSchedule）後，除非 Pod 明確宣告對應的 Toleration，否則排程器不會將其放上 GPU 節點。僅使用 nodeSelector 無法阻止其他未設定 selector 的 CPU Pod 被排程到空閒的 GPU 節點。A、B、D 皆無法控制排程隔離。"
  },
  {
    "id": "qb_011",
    "mod": "m0",
    "domain": "M0",
    "domainName": "Foundations",
    "tag": "FOUNDATIONS · KUBERNETES",
    "q": "A newly submitted GPU training pod remains stuck in the Pending state in Kubernetes. Which command should an operator run first to inspect the scheduler's exact reason for failing to place the pod?",
    "opts": [
      "kubectl describe pod <pod-name>",
      "kubectl logs <pod-name>",
      "kubectl exec -it <pod-name> -- nvidia-smi",
      "kubectl rollout restart deployment/<name>"
    ],
    "ans": 0,
    "exp": "正確答案是 A。當 Pod 處於 Pending 狀態時，容器尚未啟動，因此 kubectl logs（B）與 kubectl exec（C）都會失敗或無輸出。執行 kubectl describe pod 可直接查看底部的 Events 區塊，確認排程失敗的精確原因（例如 Insufficient nvidia.com/gpu、untolerated taint 或 PVC 未綁定）。D 選項重啟 Deployment 無法解決排程條件不符的問題。"
  },
  {
    "id": "qb_012",
    "mod": "m0",
    "domain": "M0",
    "domainName": "Foundations",
    "tag": "FOUNDATIONS · LINUX",
    "q": "An operator suspects that a Linux GPU node is experiencing severe disk I/O contention during checkpoint writes. Which command provides per-device extended I/O statistics including average wait time (await) and device utilisation (%util)?",
    "opts": [
      "iostat -xz 1",
      "ibstat",
      "free -h",
      "lsmod | grep nvidia"
    ],
    "ans": 0,
    "exp": "正確答案是 A。iostat -xz 1 會每秒輸出每個區塊裝置的延伸統計資料，包括讀寫吞吐量、IOPS、佇列深度（aqu-sz）、平均等待延遲（await）以及裝置忙碌百分比（%util），是診斷儲存 I/O 瓶頸的標準工具。B 選項 ibstat 用於檢查 InfiniBand HCA 狀態；C 選項 free -h 查看主機記憶體；D 選項檢查已載入的核心模組。"
  },
  {
    "id": "qb_013",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · GPU COMPUTE",
    "q": "An AI team plans to serve a 70B-parameter model in FP16/BF16 with very long context windows (128K tokens) on a single 8-GPU node, where KV cache capacity is the primary bottleneck. Comparing Nebius GPU VM presets, why would 8x H200 SXM be preferred over 8x H100 SXM for this workload?",
    "opts": [
      "H200 presets include free unlimited Object Storage egress",
      "H200 is the only GPU preset on Nebius that supports CUDA 12",
      "H100 SXM presets do not support NVLink between GPUs",
      "H200 provides 141 GB of HBM3e per GPU (vs 80 GB on H100) and higher memory bandwidth, allowing much larger KV caches and batch sizes without crossing nodes"
    ],
    "ans": 3,
    "exp": "正確答案是 D。單張 H200 具備 141 GB HBM3e 與 4.8 TB/s 頻寬，相較 H100 的 80 GB HBM3 與 3.35 TB/s，在 8-GPU 單節點上總顯存從 640 GB 提升至 1,128 GB，能容納更長的 128K Context KV Cache 並提升解碼階段（Memory-bandwidth bound）吞吐量，避免跨節點推論的網路延遲。A、B、C 皆不屬實。"
  },
  {
    "id": "qb_014",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · GPU COMPUTE",
    "q": "A customer needs to run lightweight visual fine-tuning, 3D rendering, and small-model inference (7B parameters) cost-effectively without needing NVLink or InfiniBand. Which Nebius GPU preset is best suited for this profile?",
    "opts": [
      "8x B200 SXM with InfiniBand fabric",
      "NVIDIA L40S preset",
      "8x H200 SXM GPU Cluster",
      "CPU-only compute instance with local NVMe"
    ],
    "ans": 1,
    "exp": "正確答案是 B。NVIDIA L40S（48 GB GDDR6）專為中小型推論、視覺模型微調、合成資料與圖形運算設計，具備極佳性價比且無需為高階 SXM/InfiniBand 叢集付費。A 與 C 的 8x B200 / H200 屬於大規模分散式訓練旗艦規格，嚴重過度配置；D 選項無 GPU 無法有效執行模型推論與微調。"
  },
  {
    "id": "qb_015",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · QUOTAS",
    "q": "When launching a new 8x H100 VM in eu-west1 via Terraform, the API returns a quota exceeded error, even though the same tenant recently received a quota increase for 64 H100 GPUs in eu-north1. Why did provisioning fail?",
    "opts": [
      "Terraform cannot read quota allocations unless state locking is enabled",
      "Nebius compute and GPU quotas are enforced per region (and per project/tenant scope), so quota granted in eu-north1 does not apply to eu-west1",
      "GPU quotas only apply to Managed Kubernetes and not standalone VMs",
      "Quotas take 72 hours to propagate after a VM is created"
    ],
    "ans": 1,
    "exp": "正確答案是 B。Nebius 的 GPU 與運算配額（Quotas）是依 Region 獨立控管的（per-region），在 eu-north1 核准的 64 張 H100 配額無法跨區挪用到 eu-west1。團隊必須針對目標 Region 提出配額申請。A、C、D 皆非配額失敗的原因。"
  },
  {
    "id": "qb_016",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · CLOUD-INIT",
    "q": "An engineer creates a Nebius GPU VM with a cloud-init user-data script attempting to configure SSH access for a user named 'admin'. After boot, the engineer cannot SSH in as 'admin' and notices cloud-init ignored the user creation. What caused this?",
    "opts": [
      "Cloud-init is disabled on all Nebius GPU images",
      "SSH keys must be Base64-encoded twice in cloud-init YAML",
      "Nebius VMs only accept password authentication over port 2222",
      "Reserved system usernames such as 'root' and 'admin' are restricted in Nebius VM cloud-init configurations and should be replaced with a custom non-reserved username"
    ],
    "ans": 3,
    "exp": "正確答案是 D。在 Nebius Compute VM 中，root 與 admin 等保留使用者名稱（Reserved Usernames）不應用於 cloud-init 自訂登入帳號設定，否則容易觸發系統限制或權限衝突導致 SSH 無法登入。正確做法是在 cloud-init 中指定非保留名稱（如 ubuntu 或自訂工程師名稱）並正確填入 ssh_authorized_keys。A、B、C 皆錯誤。"
  },
  {
    "id": "qb_017",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · CLOUD-INIT",
    "q": "An engineer passes a cloud-init YAML file when provisioning a Nebius VM, but forgets the '#cloud-config' header on the very first line. What is the result?",
    "opts": [
      "The VM fails to boot and enters kernel panic",
      "The VM boots in read-only recovery mode",
      "Nebius automatically prepends '#cloud-config' at the API gateway",
      "Cloud-init does not parse the file as a cloud-config directive, so the specified SSH keys and packages are never applied"
    ],
    "ans": 3,
    "exp": "正確答案是 D。cloud-init 依賴檔案第一行的魔術標頭（Magic Header）#cloud-config 來辨識該文件為宣告式設定檔。若遺漏此標頭，cloud-init 不會將其作為 cloud-config 解析，導致其中的 users、ssh_authorized_keys 或 packages 全部被忽略，造成無法 SSH 登入的常見陷阱。A、B、C 皆不會發生。"
  },
  {
    "id": "qb_018",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · GPU VERIFICATION",
    "q": "Immediately after provisioning a new 8x H100 VM on Nebius, you SSH in to verify GPU health before adding it to a training pool. Which command should you run first, and which field directly indicates uncorrectable hardware memory errors?",
    "opts": [
      "Run 'ip addr show' and check for eth0 packet drops",
      "Run 'df -h' and check the '/dev/shm' mount size",
      "Run 'nvidia-smi' and check the 'Volatile Uncorr. ECC' column for any non-zero value",
      "Run 'top' and verify CPU load average is below 1.0"
    ],
    "ans": 2,
    "exp": "正確答案是 C。新開機 GPU 節點的第一步健康檢查一定是執行 nvidia-smi，確認所有 8 張 GPU 皆被驅動正常辨識、溫度與功耗合理，並檢查 Volatile Uncorr. ECC 欄位是否為 0（若為非零值代表發生不可修正的雙位元 ECC 記憶體錯誤，屬於硬體故障警訊）。A、B、D 無法驗證 GPU 硬體與 ECC 狀態。"
  },
  {
    "id": "qb_019",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · STORAGE",
    "q": "A researcher stores 4 TB of preprocessed training shards on a Nebius GPU VM's attached 'local' NVMe scratch disk to maximise data-loading throughput. Over the weekend, to save compute costs, the team stops the VM from the console. On Monday, they start the VM again. What happened to the 4 TB of data?",
    "opts": [
      "The data was automatically snapshotted to Object Storage before shutdown",
      "The data remains intact for 7 days in a stopped state before garbage collection",
      "The local NVMe disk is ephemeral and unencrypted; all data on it is permanently wiped upon Stop, Delete, or host Reschedule",
      "The data is migrated to the VM's network-ssd boot disk"
    ],
    "ans": 2,
    "exp": "正確答案是 C。Nebius 的本地 NVMe（local）磁碟屬於暫時性高速暫存空間（Ephemeral Scratch），不提供跨生命週期的持久性且不具備雲端靜態加密，只要 VM 執行 Stop、Delete 或因維護發生 Reschedule，本地 NVMe 上的所有資料都會永久遺失。持久資料必須存放在網路區塊磁碟、Shared Filesystem 或 Object Storage。A、B、D 皆不正確。"
  },
  {
    "id": "qb_020",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · STORAGE",
    "q": "An operations team needs a single-VM block volume for a high-throughput database and staging cache that requires high IOPS AND strict fault tolerance against underlying disk hardware failures. Which Nebius block disk type should they select?",
    "opts": [
      "network-ssd-io-m3",
      "network-ssd-nonreplicated",
      "local NVMe",
      "Object Storage Standard bucket"
    ],
    "ans": 0,
    "exp": "正確答案是 A。network-ssd-io-m3 結合了非複製高效能 SSD 的高 IOPS 與 3 倍同步鏡像（3x mirrored replication），同時滿足極致 I/O 效能與硬體容錯需求。B 選項 network-ssd-nonreplicated 雖然效能高但零冗餘（Zero Redundancy），單一底層硬碟故障即遺失資料；C 選項 local NVMe 為暫存碟且無冗餘；D 選項 Object Storage 並非區塊儲存（Block Storage）。"
  },
  {
    "id": "qb_021",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · STORAGE",
    "q": "When is 'network-ssd-nonreplicated' an appropriate choice over 'network-ssd' or 'network-ssd-io-m3'?",
    "opts": [
      "For storing the only copy of compliance audit logs and production model weights",
      "For VM boot disks that must survive underlying storage node failures without interruption",
      "For concurrent POSIX read-write sharing across 32 GPU VMs simultaneously",
      "For high-throughput single-VM workloads where data is easily reproducible or already replicated at the application layer, and zero storage redundancy is acceptable"
    ],
    "ans": 3,
    "exp": "正確答案是 D。network-ssd-nonreplicated 沒有底層儲存冗餘（Zero Redundancy），但成本低於 io-m3 且吞吐與 IOPS 優於標準 network-ssd，因此僅適合存放可重建的暫存資料，或是已在應用層（如分散式快取/資料庫叢集）自行處理多副本容錯的場景。A 與 B 需要高持久性與容錯；C 需要 POSIX 共享檔案系統而非區塊磁碟。"
  },
  {
    "id": "qb_022",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · STORAGE",
    "q": "A 16-node distributed training cluster needs all worker nodes to concurrently read a shared Python virtual environment, training scripts, and read/write intermediate POSIX checkpoints to the exact same directory tree. Which Nebius storage service fits this requirement?",
    "opts": [
      "Local NVMe disks mounted at /mnt/nvme on each node",
      "Attaching a single network-ssd-io-m3 block disk to all 16 VMs",
      "Shared Filesystem (Nebius POSIX shared storage)",
      "A single network-ssd boot disk cloned 16 times"
    ],
    "ans": 2,
    "exp": "正確答案是 C。Nebius Shared Filesystem 提供多節點同時掛載與讀寫的標準 POSIX 檔案系統介面，專為跨節點共享程式碼、環境、訓練資料與 Checkpoint 設計。B 選項區塊磁碟不可同時多節點讀寫掛載（會損毀檔案系統）；A 選項本地 NVMe 各節點獨立且不共享；D 選項複製開機碟無法實現跨節點即時同步寫入。"
  },
  {
    "id": "qb_023",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · STORAGE",
    "q": "An AI platform accumulates 200 TB of historical training checkpoints in Nebius Object Storage. Most checkpoints are only needed for 30 days, after which only final release models must be retained. How should you automate cost control without manual cleanup scripts?",
    "opts": [
      "Configure Object Storage Lifecycle rules to expire non-release checkpoint prefixes after 30 days",
      "Shrink the underlying VPC subnet CIDR to limit uploads",
      "Move the checkpoints to network-ssd-io-m3 block volumes",
      "Disable HTTPS on the Object Storage bucket to save metadata overhead"
    ],
    "ans": 0,
    "exp": "正確答案是 A。Nebius Object Storage 支援 S3 相容的 Lifecycle 生命週期規則，可依據物件前綴（Prefix，例如 checkpoints/intermediate/）自動在 30 天後過期刪除，既無需維護排程腳本，也能精準保留 release/ 前綴下的正式模型。B、C、D 皆不合理（C 反而大幅增加儲存成本）。"
  },
  {
    "id": "qb_024",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · STORAGE",
    "q": "Why should a Nebius GPU VM always use a network-backed block disk (such as network-ssd) for its OS boot disk rather than relying on local NVMe?",
    "opts": [
      "Local NVMe cannot be formatted with Linux filesystems",
      "Cloud-init only runs if the boot disk is larger than 10 TB",
      "Network-ssd provides higher sequential read bandwidth than PCIe Gen5 local NVMe",
      "Network block boot disks persist across VM stop/start and host maintenance rescheduling, whereas local NVMe is ephemeral and cannot serve as a durable boot volume"
    ],
    "ans": 3,
    "exp": "正確答案是 D。VM 開機碟必須採用網路區塊儲存（如 network-ssd），才能在 VM 關機再開機、或底層實體機維護遷移（Reschedule）時完整保留作業系統與設定；本地 NVMe 屬於暫時性空間，無法作為持久開機碟。A、B、C 皆為錯誤敘述。"
  },
  {
    "id": "qb_025",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · VPC NETWORKING",
    "q": "A GPU VM in a private Nebius VPC subnet has no public IP address assigned to its network interface, yet 'curl https://pypi.org' succeeds from inside the VM. How is outbound internet traffic reaching PyPI?",
    "opts": [
      "Nebius automatically assigns a hidden public IP to every VM's eth0 interface",
      "DNS queries bypass VPC routing and open a direct tunnel to PyPI",
      "Outbound HTTPS traffic is automatically proxied through the InfiniBand fabric",
      "Nebius VPC provides a default egress NAT pool for outbound internet access from private subnets without requiring a public IP on the VM"
    ],
    "ans": 3,
    "exp": "正確答案是 D。在 Nebius VPC 中，即使 VM 沒有配置 Public IP，只要路由與安全群組允許出站連線，私有子網的出站網際網路流量仍可透過 Nebius 預設的 Egress NAT Pool 連外（例如下載套件或拉取容器映像），同時避免將 VM 暴露在公網入站掃描之下。A、B、C 皆錯誤。"
  },
  {
    "id": "qb_026",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · VPC NETWORKING",
    "q": "A network engineer attempts to create a custom static route in a Nebius VPC route table to redirect traffic destined for another subnet within the same VPC through a third-party firewall appliance. The configuration is rejected. Why?",
    "opts": [
      "Nebius VPC does not support any custom route tables",
      "Custom routes only apply to IPv6 traffic",
      "Firewalls are only supported in eu-north1",
      "Intra-network (local VPC) routing takes precedence and cannot be overridden by custom routes in Nebius VPC"
    ],
    "ans": 3,
    "exp": "正確答案是 D。Nebius VPC 的核心路由限制之一是「同網路內部路由（Intra-network routing）無法被自訂路由覆寫」，系統保留 VPC CIDR 內部的直接連通性以確保平台與叢集通訊穩定。若需要跨網路邊界檢查流量，必須透過跨網路架構或主機端/Security Group 規則控制。A、B、C 皆錯誤。"
  },
  {
    "id": "qb_027",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · VPC NETWORKING",
    "q": "An external partner needs to whitelist a single stable source IP address for webhook callbacks sent from your Nebius inference service. Your service currently relies on the default VPC egress NAT pool. What should you change?",
    "opts": [
      "Attach a dedicated static public IP (or controlled NAT egress IP) so outbound traffic originates from a predictable, fixed address",
      "Increase the subnet mask from /24 to /16",
      "Add an inbound Security Group rule allowing 0.0.0.0/0 on port 443",
      "Enable InfiniBand on the inference VM"
    ],
    "ans": 0,
    "exp": "正確答案是 A。預設的 Egress NAT Pool 屬於共享位址池，出站來源 IP 不保證固定單一；若外部合作夥伴需要白名單（IP Allowlist），必須配置固定的靜態 Public IP（或受控的固定出口節點）。B 與 D 無法固定出站 IP；C 選項設定的是入站規則，且開放 0.0.0.0/0 會帶來安全風險。"
  },
  {
    "id": "qb_028",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · SECURITY GROUPS",
    "q": "You configure a Nebius Security Group on a GPU bastion host to allow inbound TCP port 22 exclusively from your corporate VPN CIDR (203.0.113.10/32). You do NOT add a matching outbound rule for ephemeral return ports (32768-60999) back to that IP. Will SSH connections succeed?",
    "opts": [
      "Yes, because Nebius Security Groups are stateful and automatically allow return traffic for established inbound connections",
      "No, because Security Groups are stateless and require explicit return rules",
      "Only if the VM also has an InfiniBand interface",
      "Only if ICMP echo-reply is enabled globally"
    ],
    "ans": 0,
    "exp": "正確答案是 A。Nebius Security Groups 屬於有狀態防火牆（Stateful Firewall），一旦入站連線符合允許規則並建立連線狀態，對應的回程封包（Return Traffic）會自動放行，不需要額外手動開放高埠號（Ephemeral Ports）的出站規則。B 描述的是無狀態 ACL；C 與 D 皆無關。"
  },
  {
    "id": "qb_029",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · INFINIBAND CLUSTER",
    "q": "A team provisioned 8 standalone 8x H100 VMs last week without attaching them to a Nebius GPU Cluster. Now they want to run a multi-node 64-GPU training job over InfiniBand and ask you to attach those existing VMs to a newly created GPU Cluster. What must you tell them?",
    "opts": [
      "You can attach them live using 'nebius compute instance update --gpu-cluster-id'",
      "You only need to stop the VMs, attach the GPU Cluster, and start them again",
      "GPU Cluster (InfiniBand fabric) membership is a creation-time-only property; existing standalone VMs cannot be moved into a GPU Cluster and must be recreated inside the GPU Cluster",
      "Installing the NVIDIA Network Operator inside the VMs automatically links them via InfiniBand"
    ],
    "ans": 2,
    "exp": "正確答案是 C。這是 Nebius NCO-201 的關鍵架構限制：InfiniBand GPU Cluster 決定了實體機架與非阻塞 InfiniBand Fabric 的拓撲擺放（Placement），因此只能在建立 VM 或 MK8s Node Group 時指定（Creation-time only）。既有的獨立 VM 無法事後附加或搬移至 GPU Cluster，即使關機也不行，必須在 GPU Cluster 內重新建立。A、B、D 皆不可行。"
  },
  {
    "id": "qb_030",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · INFINIBAND VERIFICATION",
    "q": "After provisioning an InfiniBand-enabled GPU Cluster, you want to confirm that all 8 InfiniBand HCA ports on a node are physically linked up and active before running NCCL benchmarks. Which command checks the port State and Physical State directly?",
    "opts": [
      "lsblk -f",
      "nvidia-smi topo -m",
      "kubectl get pvc",
      "ibstat (or ibv_devinfo)"
    ],
    "ans": 3,
    "exp": "正確答案是 D。ibstat 與 ibv_devinfo 會直接列出每個 InfiniBand HCA 介面卡的埠口狀態（應為 State: Active、Physical state: LinkUp）與連線速率（如 400 Gb/s NDR）。B 選項 nvidia-smi topo -m 主要顯示節點內的 NVLink/PCIe 拓撲與 NIC 親和性，無法確認 IB Fabric 埠口是否 LinkUp；A 與 C 分別檢查儲存卷與磁碟分割。"
  },
  {
    "id": "qb_031",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · INFINIBAND BENCHMARK",
    "q": "An operator wants to validate real end-to-end multi-node GPU collective communication bandwidth across a new 4-node (32x H100) InfiniBand GPU Cluster before handing it over to ML researchers. Which standard benchmark tool measures multi-node NCCL bus bandwidth?",
    "opts": [
      "all_reduce_perf from nccl-tests",
      "fio --rw=randread",
      "iperf3 over TCP port 5201 on eth0",
      "stress-ng --cpu 64"
    ],
    "ans": 0,
    "exp": "正確答案是 A。nccl-tests 中的 all_reduce_perf（通常透過 mpirun 或 srun 跨節點執行）會直接測試 GPU-to-GPU 透過 NVLink 與 InfiniBand GPUDirect RDMA 的實際演算法頻寬（algbw）與匯流排頻寬（busbw），是驗收 AI 訓練叢集網路效能的黃金標準。B 選項 fio 測儲存；C 選項 iperf3 只測乙太網 TCP，測不到 InfiniBand RDMA；D 選項只測 CPU 壓力。"
  },
  {
    "id": "qb_032",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · INFINIBAND CLUSTER",
    "q": "While benchmarking a 2-node H100 GPU Cluster with all_reduce_perf, bus bandwidth peaks at 18 GB/s instead of the expected >300 GB/s. Checking NCCL debug logs shows 'NET/Socket' instead of 'NET/IB'. What is the most likely cause?",
    "opts": [
      "The InfiniBand fabric or RDMA devices were not exposed to the container/process, causing NCCL to silently fall back to Ethernet TCP sockets",
      "H100 GPUs only support 18 GB/s on multi-node all-reduce",
      "Object Storage rate-limited the benchmark packets",
      "BF16 precision was enabled in all_reduce_perf"
    ],
    "ans": 0,
    "exp": "正確答案是 A。當 NCCL_DEBUG=INFO 顯示使用 NET/Socket 而非 NET/IB 時，代表 NCCL 無法透過 InfiniBand RDMA 通訊（例如容器未掛載 /dev/infiniband、缺少 Network Operator RDMA 資源請求、或環境變數設定錯誤），因而靜默降級回一般乙太網 TCP Socket，造成跨節點頻寬暴跌。B、C、D 皆不正確。"
  },
  {
    "id": "qb_033",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · MK8S ACCESS",
    "q": "You just created a new Nebius Managed Kubernetes (MK8s) cluster. Which Nebius CLI command configures your local ~/.kube/config so that kubectl can authenticate and talk to the new cluster's API server?",
    "opts": [
      "kubectl init --nebius-cluster <cluster-id>",
      "nebius compute instance ssh --id <cluster-id>",
      "nebius mk8s cluster get-credentials --id <cluster-id> --external",
      "nebius iam token export > ~/.kube/config"
    ],
    "ans": 2,
    "exp": "正確答案是 C。nebius mk8s cluster get-credentials --id <cluster-id> --external（若從 VPC 內部連線則用 --internal）會自動將該 MK8s 叢集的 API Server 端點、CA 憑證與 Nebius IAM 認證外掛寫入 ~/.kube/config，讓 kubectl 立即連線。B 用於 SSH 連 VM；A 與 D 皆為不存在或無效的指令用法。"
  },
  {
    "id": "qb_034",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · MK8S NODE GROUPS",
    "q": "When creating a dedicated GPU Node Group in Nebius MK8s, you pass '--template-taints' with 'nvidia.com/gpu=present:NoSchedule'. What operational problem does this prevent?",
    "opts": [
      "It prevents GPU pods from requesting more than one GPU per container",
      "It prevents system add-ons and CPU-only application pods without GPU tolerations from consuming slots or blocking scale-down on expensive GPU nodes",
      "It automatically encrypts all local NVMe volumes on the node group",
      "It disables kubelet health checks on the GPU nodes"
    ],
    "ans": 1,
    "exp": "正確答案是 B。在 MK8s 建立 GPU Node Group 時透過 --template-taints 加上 NoSchedule 污點，能確保 CoreDNS、監控元件或一般 CPU 微服務不會被排程到昂貴的 GPU 節點上，不僅避免資源浪費，也能防止 CPU Pod 卡住 GPU 節點導致 Cluster Autoscaler 無法將閒置 GPU 節點縮容（Scale-down）。A、C、D 皆非 Taint 的功能。"
  },
  {
    "id": "qb_035",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · MK8S AUTOSCALER",
    "q": "An MK8s GPU node group is configured with Cluster Autoscaler (min=0, max=8). A user submits a Pod requesting 8x H100 GPUs, and the Pod enters Pending. What specifically triggers the Cluster Autoscaler to provision a new GPU node?",
    "opts": [
      "The user manually executes 'kubectl scale nodegroup'",
      "Average CPU utilisation across the control plane exceeds 80%",
      "The Kubernetes scheduler marks the Pod as Unschedulable due to insufficient resources, which Cluster Autoscaler detects and matches against the node group's template capacity",
      "NVIDIA DCGM reports GPU temperature above 70 degrees Celsius"
    ],
    "ans": 2,
    "exp": "正確答案是 C。Kubernetes Cluster Autoscaler 擴容觸發條件不看 CPU/GPU 使用率百分比，實際依據是監控處於 Pending（Unschedulable）狀態的 Pod；當發現某個 Node Group 的範本規格與 Taint/Label 條件能滿足該 Pod 的資源請求時，才會向 Nebius API 請求新增節點（支援從 0 擴容）。B 是 HPA 的觸發邏輯；A 與 D 皆非 Cluster Autoscaler 機制。"
  },
  {
    "id": "qb_036",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · MK8S AUTOSCALER",
    "q": "An MK8s GPU node group has zero GPU training pods running, yet Cluster Autoscaler refuses to scale an idle 8x H100 node down to zero. Checking the node reveals a single non-DaemonSet CPU pod with local emptyDir storage running on it, and no PodDisruptionBudget allowing eviction. What is the cleanest fix to prevent this recurrence?",
    "opts": [
      "Set min=1 on the GPU node group so it never attempts to scale down",
      "Delete the Cluster Autoscaler deployment and scale nodes manually via SSH",
      "Disable emptyDir globally on the Kubernetes API server",
      "Enforce a GPU node taint via --template-taints so non-GPU pods never land on GPU nodes, and evict/reschedule the stray CPU pod onto the CPU node group"
    ],
    "ans": 3,
    "exp": "正確答案是 D。Cluster Autoscaler 在縮容前會檢查節點上是否有無法安全驅逐的 Pod（例如使用 local storage / emptyDir 且未設定 safe-to-evict、或受限於 PDB 的非系統 Pod）。根本解決方案是透過 --template-taints 隔離 GPU 節點，讓一般 CPU Pod 只會排程至 CPU Node Group，並將目前的殘留 CPU Pod 遷移走。A、B、C 皆未解決根因或徒增成本。"
  },
  {
    "id": "qb_037",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · MK8S OPERATORS",
    "q": "In Nebius MK8s, what is the distinct division of responsibility between the NVIDIA GPU Operator, the NVIDIA Network Operator, and the Nebius CSI Driver?",
    "opts": [
      "All three components perform identical functions and only one should be installed per cluster",
      "GPU Operator manages VPC Security Groups; Network Operator manages Object Storage buckets; CSI Driver installs CUDA drivers",
      "GPU Operator manages GPU drivers/device plugin/DCGM; Network Operator configures InfiniBand/RDMA NIC drivers and RDMA device plugins; CSI Driver provisions and attaches Nebius block and shared storage volumes",
      "CSI Driver schedules Slurm jobs; GPU Operator manages IAM tokens; Network Operator runs vLLM"
    ],
    "ans": 2,
    "exp": "正確答案是 C。在 MK8s AI 叢集中三大元件職責明確：NVIDIA GPU Operator 負責 GPU 驅動、Container Toolkit、Device Plugin 與 DCGM 監控；NVIDIA Network Operator 負責 InfiniBand/OFED 驅動與 RDMA Device Plugin（讓 Pod 能請求 RDMA 資源）；Nebius CSI Driver 則負責透過 Kubernetes PVC/StorageClass 動態建立並掛載 Nebius 區塊磁碟與 Shared Filesystem。A、B、D 皆混淆了各元件職責。"
  },
  {
    "id": "qb_038",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · MK8S GPU OPERATOR",
    "q": "A newly added GPU node in MK8s shows 'Status: Ready' in 'kubectl get nodes', but 'kubectl describe node <name>' shows 'nvidia.com/gpu: 0' in Allocatable resources. Which component should you inspect first?",
    "opts": [
      "The CoreDNS ConfigMap in kube-system",
      "The NVIDIA GPU Operator DaemonSet pods (driver, toolkit, and nvidia-device-plugin) scheduled on that node",
      "The Object Storage bucket lifecycle policy",
      "The VPC default egress NAT gateway"
    ],
    "ans": 1,
    "exp": "正確答案是 B。節點已 Ready 但 Allocatable 顯示 nvidia.com/gpu: 0，代表 kubelet 並未收到 GPU Device Plugin 註冊的擴充資源。應優先檢查該節點上的 GPU Operator 相關 Pod（如 nvidia-device-plugin-daemonset、nvidia-driver-daemonset 或 validator），查看其狀態與日誌是否因驅動載入失敗或 ImagePullBackOff 而未就緒。A、C、D 皆不會影響 GPU 資源向 kubelet 註冊。"
  },
  {
    "id": "qb_039",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · CONTAINER REGISTRY",
    "q": "Pods in your MK8s cluster fail to start with 'ErrImagePull: 403 Forbidden' when pulling a custom PyTorch training image from Nebius Container Registry. The image tag exists and works on your laptop. What is the most likely cause?",
    "opts": [
      "The MK8s node group's Service Account (or imagePullSecret) lacks pull/viewer permissions on the target Nebius Container Registry or project",
      "Nebius Container Registry does not support images larger than 500 MB",
      "Kubernetes requires all container images to be hosted on Docker Hub",
      "The GPU Operator blocks private container registries by default"
    ],
    "ans": 0,
    "exp": "正確答案是 A。403 Forbidden 代表認證已通過但授權不足，通常是 MK8s Node Group 綁定的 Service Account（或 Pod 使用的 imagePullSecret）缺少對目標 Container Registry 所屬專案或倉庫的讀取（viewer / pull）Access Permit。B、C、D 皆為錯誤說法。"
  },
  {
    "id": "qb_040",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · MK8S STORAGE",
    "q": "An ML team runs distributed PyTorch training pods across 4 MK8s GPU nodes and needs all pods to mount the same Nebius Shared Filesystem volume concurrently in read-write mode. Which Kubernetes PersistentVolumeClaim accessMode is required?",
    "opts": [
      "ReadWriteOnce (RWO)",
      "ReadWriteOncePod (RWOP)",
      "ReadWriteMany (RWX)",
      "ReadOnlyOnce"
    ],
    "ans": 2,
    "exp": "正確答案是 C。ReadWriteMany（RWX）允許來自多個不同節點的多個 Pod 同時以讀寫模式掛載同一個 PVC，對應底層的 Nebius Shared Filesystem。A 選項 RWO 僅允許單一節點讀寫掛載（對應區塊磁碟）；B 選項 RWOP 嚴格限制僅單一 Pod 讀寫；D 選項並非標準 Kubernetes accessMode。"
  },
  {
    "id": "qb_041",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · GPU COMPUTE",
    "q": "A customer is comparing NVIDIA B200 SXM vs H100 SXM presets on Nebius for next-generation frontier LLM pretraining with FP4/FP8 precision. What is the key architectural advantage of B200 (Blackwell) over H100 (Hopper)?",
    "opts": [
      "Higher HBM3e capacity (180+ GB per GPU), significantly higher memory bandwidth, next-gen NVLink bandwidth, and native FP4 Transformer Engine acceleration",
      "B200 eliminates the need for InfiniBand in 1,000-GPU multi-node training",
      "B200 runs without any NVIDIA Linux kernel driver",
      "B200 stores checkpoints directly inside GPU L2 cache permanently across reboots"
    ],
    "ans": 0,
    "exp": "正確答案是 A。NVIDIA B200（Blackwell 架構）相較 H100 提供大幅提升的 HBM3e 容量與頻寬、更高頻寬的新一代 NVLink，並加入原生 FP4 Transformer Engine 運算支援，顯著加速超大規模模型訓練與推論。B 選項跨節點千卡訓練仍需高速 InfiniBand；C 與 D 皆違背硬體與作業系統基本原理。"
  },
  {
    "id": "qb_042",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · STORAGE",
    "q": "A distributed training job reads millions of small image files directly from Nebius Object Storage every epoch, causing high API request latency and GPU starvation. Which architecture pattern best solves this without rewriting the dataset format from scratch?",
    "opts": [
      "Switch the VPC subnet from /22 to /28",
      "Reduce the number of GPUs from 8 to 1 so Object Storage can keep up",
      "Use Nebius Object Storage with a high-throughput caching layer (or stage/stream sharded tar/WebDataset files onto local NVMe or Shared Filesystem) to absorb repeated random reads",
      "Enable Object Storage Versioning on the training bucket"
    ],
    "ans": 2,
    "exp": "正確答案是 C。Object Storage 適合高吞吐的大物件循序讀寫，但對數百萬個微小檔案的頻繁隨機讀取延遲較高。正確解方是搭配快取層（如智慧快取或本地 NVMe / Shared Filesystem 預載暫存），或將小檔打包成較大的分片（如 WebDataset / Parquet）以大幅減少 API 請求次數。B 浪費算力與延長訓練；A 與 D 皆無法改善讀取延遲。"
  },
  {
    "id": "qb_043",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · VPC NETWORKING",
    "q": "You are designing a Nebius VPC for an MK8s cluster that will scale to 200 worker nodes, each running up to 64 pods with native VPC pod IP allocation. What is the most critical planning step before creating the cluster?",
    "opts": [
      "Size the VPC subnets and secondary CIDR ranges generously up front so pod and node IP exhaustion does not block future autoscaling",
      "Assign a public IP to every single Kubernetes pod",
      "Disable DNS resolution inside the VPC to save IP addresses",
      "Use a /26 subnet so routing tables stay small"
    ],
    "ans": 0,
    "exp": "正確答案是 A。在原生 VPC IP 分配模式下，200 個節點乘以每節點 64 個 Pod 光是 Pod 就需要 12,800 個 IP（至少 /18 以上的位址空間），且子網 CIDR 建立後往往難以無中斷調整。若初期規劃過小（如 /26），叢集在擴容時會因 IP 耗盡而無法新增節點或啟動 Pod。B 帶來嚴重安全與成本問題；C 會導致叢集失靈。"
  },
  {
    "id": "qb_044",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · SECURITY GROUPS",
    "q": "An inference API running on port 8000 inside an MK8s GPU cluster must be reachable only from an internal API gateway in subnet 10.10.1.0/24, and must never be directly reachable from the public internet. How should you enforce this at the network layer?",
    "opts": [
      "Block all outbound traffic on port 443 from the API gateway",
      "Expose the inference pod via a NodePort on public IPs and rely solely on obfuscating the URL path",
      "Allow 0.0.0.0/0 on port 8000 in the Security Group and filter requests inside Python code",
      "Keep the GPU nodes in a private subnet without public IPs and configure Security Group inbound rules allowing TCP port 8000 exclusively from 10.10.1.0/24"
    ],
    "ans": 3,
    "exp": "正確答案是 D。縱深防禦與最小權限網路設計應將推論節點置於無 Public IP 的私有子網，並透過 Security Group 嚴格限制僅允許來自 API Gateway 所在子網（10.10.1.0/24）的 TCP 8000 入站流量。B 選項透過隱藏路徑並非安全控制；C 選項在網路層完全敞開；A 選項阻擋無關的出站埠號。"
  },
  {
    "id": "qb_045",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · MK8S NETWORK OPERATOR",
    "q": "You are deploying an 8-node InfiniBand-enabled GPU Node Group in MK8s. Even though the nodes belong to a Nebius GPU Cluster and 'ibstat' shows Active ports on the host, training pods cannot see any InfiniBand HCA devices inside the container. What is missing?",
    "opts": [
      "The Shared Filesystem must be mounted at /dev/infiniband",
      "The pods must be assigned public IPv4 addresses",
      "The NVIDIA Network Operator (with RDMA device plugin) must be installed and the Pod spec must request the RDMA extended resource (e.g., rdma/shared_device or hostdev)",
      "The Container Registry must be switched to public access"
    ],
    "ans": 2,
    "exp": "正確答案是 C。主機端 ibstat 正常代表底層 InfiniBand 硬體與驅動就緒，但 Kubernetes 容器預設處於隔離命名空間，看不到主機的 RDMA 裝置。必須部署 NVIDIA Network Operator（提供 RDMA Device Plugin / SR-IOV 或 Shared Device Plugin），並在訓練 Pod 的 resources.limits 中明確請求對應的 RDMA 資源，容器內才會掛載 /dev/infiniband 裝置。A、B、D 皆不相關。"
  },
  {
    "id": "qb_046",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · GPU COMPUTE",
    "q": "When configuring an 8x H100 GPU pod in Kubernetes for PyTorch DistributedDataParallel (DDP) training, the job crashes with 'Bus error (core dumped)' during DataLoader multiprocessing. Checking 'df -h /dev/shm' inside the pod shows only 64 MB. How do you fix this?",
    "opts": [
      "Increase the VM's network-ssd boot disk size by 500 GB",
      "Mount an in-memory emptyDir volume (medium: Memory) at /dev/shm with sufficient sizeLimit in the Pod spec",
      "Disable ECC on all H100 GPUs",
      "Switch the pod from BF16 to FP32"
    ],
    "ans": 1,
    "exp": "正確答案是 B。容器預設的 /dev/shm（POSIX 共享記憶體）僅有 64 MB，而 PyTorch DataLoader 多行程與 NCCL 節點內共享記憶體通訊會大量使用 /dev/shm，耗盡時會直接觸發 SIGBUS（Bus error）。在 Kubernetes Pod 中掛載 medium: Memory 的 emptyDir 至 /dev/shm 並設定足夠的 sizeLimit（例如 64Gi）即可徹底解決。A、C、D 皆無助於擴大 /dev/shm。"
  },
  {
    "id": "qb_047",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · STORAGE",
    "q": "An engineer attaches a new 2 TB 'network-ssd' secondary block disk to an existing Nebius Linux VM. After SSHing into the VM, 'df -h' does not show the new 2 TB volume. What must the engineer do next?",
    "opts": [
      "Reboot the VM three times until Ubuntu automatically formats the disk",
      "Identify the raw block device with 'lsblk', create a filesystem (e.g., mkfs.ext4 or mkfs.xfs), mount it to a directory, and add an entry to /etc/fstab (using UUID and nofail)",
      "Run 'nvidia-smi --attach-disk'",
      "Recreate the VM inside an InfiniBand GPU Cluster"
    ],
    "ans": 1,
    "exp": "正確答案是 B。雲端新附加的次要區塊磁碟（Secondary Block Disk）預設是未格式化、未掛載的原始區塊裝置（Raw Block Device），因此 df -h 看不到。必須先用 lsblk 確認裝置名稱，再格式化（mkfs）、掛載（mount）並以 UUID 寫入 /etc/fstab（建議加 nofail 避免磁碟分離時開機卡住）。A、C、D 皆錯誤。"
  },
  {
    "id": "qb_048",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · CONTAINER REGISTRY",
    "q": "A CI pipeline builds a 15 GB PyTorch + CUDA container image and pushes it to Nebius Container Registry in eu-north1. Why is keeping the Container Registry in the same region as the MK8s GPU cluster strongly recommended?",
    "opts": [
      "Nebius MK8s cannot pull images from registries in other regions under any circumstances",
      "It minimises cold-start image pull times for large multi-GB AI images during autoscaling and avoids cross-region transfer overhead",
      "Same-region registries automatically convert Dockerfiles into Terraform modules",
      "It doubles the HBM capacity of the GPUs pulling the image"
    ],
    "ans": 1,
    "exp": "正確答案是 B。AI 訓練與推論容器映像往往高達 10 至 20 GB 以上。將 Container Registry 放在與 MK8s GPU 叢集相同的 Region，可透過區域內高速網路大幅縮短 Cluster Autoscaler 新開節點拉取映像的冷啟動時間，同時避免跨區傳輸延遲與額外流量成本。A、C、D 皆不正確。"
  },
  {
    "id": "qb_049",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · MK8S OPERATIONS",
    "q": "An MK8s cluster has both a public (external) and a private (internal) API server endpoint. A security policy requires that CI/CD runners located inside the same Nebius VPC communicate with the Kubernetes API without traversing the public internet. Which credential flag should the runner use?",
    "opts": [
      "nebius compute instance get-credentials --internal",
      "nebius mk8s cluster get-credentials --id <cluster-id> --external",
      "nebius mk8s cluster get-credentials --id <cluster-id> --public-only",
      "nebius mk8s cluster get-credentials --id <cluster-id> --internal"
    ],
    "ans": 3,
    "exp": "正確答案是 D。使用 --internal 參數會將 kubeconfig 指向 MK8s 控制平面的 VPC 內部私有端點，讓同 VPC 內的 CI/CD Runner 或 Bastion 主機完全走內網與 Kubernetes API 通訊，不經過公網。B 選項 --external 會走公網端點；A 與 C 皆為無效指令。"
  },
  {
    "id": "qb_050",
    "mod": "m1",
    "domain": "D2",
    "domainName": "Domain 2: Setting up & Operating GPU Clusters",
    "tag": "D2 · INFINIBAND TOPOLOGY",
    "q": "An operator wants to verify on an 8x H100 node that each GPU is paired with its closest NUMA-aligned InfiniBand HCA and that GPUs are interconnected via NVSwitch rather than PCIe. Which command displays this intra-node hardware affinity matrix?",
    "opts": [
      "kubectl top nodes",
      "nvidia-smi topo -m",
      "nebius profile list",
      "ping -c 4 127.0.0.1"
    ],
    "ans": 1,
    "exp": "正確答案是 B。nvidia-smi topo -m 會輸出節點內所有 GPU 與 NIC/InfiniBand HCA 之間的拓撲親和性矩陣，清楚標示 GPU 間是否為 NV18（NVLink/NVSwitch）以及每張 GPU 對應最接近（PIX / PXB）的 NIC 與 CPU NUMA 節點，對效能調優極為關鍵。A、C、D 皆無法顯示硬體拓撲。"
  },
  {
    "id": "qb_051",
    "mod": "m2",
    "domain": "D4",
    "domainName": "Domain 4: Platform Automation & Maintenance",
    "tag": "D4 · NEBIUS CLI",
    "q": "A CloudOps engineer manages two separate Nebius Projects: 'prod-training' and 'dev-sandbox'. What is the recommended Nebius CLI practice to prevent accidentally deleting production GPU clusters while working in development?",
    "opts": [
      "Create a separate CLI profile per project using 'nebius profile create' and always verify the active context with 'nebius profile current' before running destructive commands",
      "Hardcode the production project ID into ~/.bashrc so every command defaults to production",
      "Share a single CLI profile and manually edit the JWT token file before each command",
      "Run all CLI commands as Linux root user"
    ],
    "ans": 0,
    "exp": "正確答案是 A。Nebius CLI 的最佳實踐是為每個 Project 建立獨立的 Profile（nebius profile create），並於執行任何變更或刪除指令前透過 nebius profile current 確認目前作用中的專案與租戶環境，防止誤操作波及正式環境。B 反而提高誤刪正式環境的風險；C 與 D 皆為不良做法。"
  },
  {
    "id": "qb_052",
    "mod": "m2",
    "domain": "D4",
    "domainName": "Domain 4: Platform Automation & Maintenance",
    "tag": "D4 · TERRAFORM WORKFLOW",
    "q": "An engineer suspects someone manually modified a Nebius Security Group rule in the web console, creating configuration drift against the Terraform repository. What is the safest first command to detect and inspect this drift without changing any cloud resources?",
    "opts": [
      "terraform destroy",
      "terraform apply -auto-approve",
      "terraform plan",
      "terraform state rm"
    ],
    "ans": 2,
    "exp": "正確答案是 C。terraform plan 會讀取遠端雲端資源的實際狀態（Refresh），並與本地程式碼及 Terraform State 進行比對，唯讀地列出所有飄移（Drift）與即將產生的變更差異，不會修改任何雲端基礎設施。B 會直接套用變更；A 會摧毀資源；D 會將資源從狀態檔移除，反而破壞管理追蹤。"
  },
  {
    "id": "qb_053",
    "mod": "m2",
    "domain": "D4",
    "domainName": "Domain 4: Platform Automation & Maintenance",
    "tag": "D4 · TERRAFORM STATE",
    "q": "Two engineers on a platform team run 'terraform apply' against the same Nebius MK8s cluster repository from their laptops at the same time, using a local terraform.tfstate file committed to Git. Within minutes, duplicate resources and state corruption occur. What architectural change fixes this?",
    "opts": [
      "Disable Terraform providers and use bash scripts with curl",
      "Tell engineers to run 'terraform init -upgrade' every 5 minutes",
      "Delete terraform.tfstate after every apply",
      "Configure a shared Remote State backend (such as Nebius Object Storage S3 backend) with State Locking enabled, and run applies through a serialised CI/CD pipeline"
    ],
    "ans": 3,
    "exp": "正確答案是 D。多人協作使用本地狀態檔（或放進 Git）極易發生競爭條件（Race Condition）導致狀態檔損毀與重複建立資源。正確架構是使用集中式的 Remote State Backend（例如 Nebius Object Storage）並啟用 State Locking 互斥鎖，確保同一時間只有一個 apply 流程能寫入狀態，同時避免敏感資訊外洩至 Git。A、B、C 皆會導致更嚴重的營運災難。"
  },
  {
    "id": "qb_054",
    "mod": "m2",
    "domain": "D4",
    "domainName": "Domain 4: Platform Automation & Maintenance",
    "tag": "D4 · TERRAFORM LIFECYCLE",
    "q": "After adding a new Nebius Terraform provider version constraint to versions.tf in an existing repository, 'terraform plan' fails with an inconsistent dependency lock file error. Which command downloads the required provider plugins and updates the working directory?",
    "opts": [
      "terraform destroy -target=provider",
      "terraform init -upgrade",
      "terraform validate --fix",
      "nebius profile activate"
    ],
    "ans": 1,
    "exp": "正確答案是 B。修改 Provider 版本約束後，必須執行 terraform init（搭配 -upgrade 以更新 .terraform.lock.hcl 並下載符合新版本條件的 Provider 插件）來重新初始化工作目錄。A、C、D 皆無法初始化或升級 Terraform Provider。"
  },
  {
    "id": "qb_055",
    "mod": "m2",
    "domain": "D4",
    "domainName": "Domain 4: Platform Automation & Maintenance",
    "tag": "D4 · SOLUTIONS LIBRARY",
    "q": "Your team needs to deploy a production-ready Soperator (Slurm on Kubernetes) cluster with InfiniBand, Shared Filesystem, and observability stack on Nebius quickly using vetted infrastructure-as-code patterns. Where should you start?",
    "opts": [
      "Cloning an AWS EKS CloudFormation template and renaming resource prefixes",
      "Writing raw HTTP REST calls to the Nebius API from scratch in Python",
      "Manually clicking through the web console for every VM and disk",
      "Nebius Solutions Library Terraform templates, which provide maintained, reference IaC architectures for MK8s, Soperator, and AI workloads"
    ],
    "ans": 3,
    "exp": "正確答案是 D。Nebius Solutions Library 提供官方維護的 Terraform 參考範本（涵蓋 MK8s、Soperator、監控堆疊與常見 AI 架構），能大幅縮短部署時間並確保符合 InfiniBand、IAM 與儲存掛載的最佳實踐。B 與 C 容易出錯且難以重現；A 選項 AWS CloudFormation 與 Nebius 完全不相容。"
  },
  {
    "id": "qb_056",
    "mod": "m2",
    "domain": "D4",
    "domainName": "Domain 4: Platform Automation & Maintenance",
    "tag": "D4 · MAINTENANCE",
    "q": "You receive a notification about an upcoming scheduled Nebius host maintenance event affecting a node running a critical 72-hour LLM pretraining job that finishes in 18 hours. How can you avoid an unexpected mid-training interruption?",
    "opts": [
      "Block outbound port 443 in the Security Group so the hypervisor cannot reach the VM",
      "Stop the VM immediately and never start it again",
      "Use 'nebius maintenance' CLI (or Console) to inspect the maintenance event and reschedule it within the allowed window after the training job completes",
      "Run 'kubectl uncordon' repeatedly during the maintenance window"
    ],
    "ans": 2,
    "exp": "正確答案是 C。透過 nebius maintenance 指令或控制台，運維人員可查看排定維護事件的影響範圍與可調整時間窗，將維護重新排程（Reschedule）至長時訓練任務結束或下一個安全 Checkpoint 之後執行，將業務中斷降至最低。B 會直接中斷訓練；A 無法阻止底層實體機維護；D 無法阻止主機重啟。"
  },
  {
    "id": "qb_057",
    "mod": "m2",
    "domain": "D4",
    "domainName": "Domain 4: Platform Automation & Maintenance",
    "tag": "D4 · K8S NODE MAINTENANCE",
    "q": "Before performing planned maintenance on an MK8s GPU worker node, what is the correct sequence of kubectl operations to safely take the node out of service and return it afterwards?",
    "opts": [
      "1. Kill kubelet via SSH  2. Wait 10 minutes  3. Restart containerd",
      "1. kubectl delete node <node>  2. Reboot host  3. kubectl create node <node>",
      "1. kubectl uncordon <node>  2. Perform maintenance  3. kubectl cordon <node>",
      "1. kubectl cordon <node>  2. kubectl drain <node> --ignore-daemonsets --delete-emptydir-data  3. Perform maintenance  4. Verify node health & nvidia-smi  5. kubectl uncordon <node>"
    ],
    "ans": 3,
    "exp": "正確答案是 D。標準的 Kubernetes 節點優雅維護流程為：先 cordon 禁止新 Pod 排程 -> 再 drain 優雅驅逐現有 Pod（加上 --ignore-daemonsets 略過系統 DaemonSet）-> 執行維護 -> 驗證節點與 GPU 健康（如 nvidia-smi）-> 最後 uncordon 恢復排程。B 會遺失節點狀態與中斷工作；C 順序完全顛倒；A 屬於粗暴停機。"
  },
  {
    "id": "qb_058",
    "mod": "m2",
    "domain": "D4",
    "domainName": "Domain 4: Platform Automation & Maintenance",
    "tag": "D4 · XID TRIAGE",
    "q": "A PyTorch training pod crashes on an H100 node, and 'dmesg' shows 'NVRM: Xid (PCI:0000:18:00): 31, pid=41202, MMU Fault: ENGINE GRAPHICS'. Other pods on the same GPU subsequently pass CUDA health checks without error. How should you classify Xid 31?",
    "opts": [
      "Primarily an application-level or CUDA kernel bug (illegal memory access / out-of-bounds pointer), not an immediate indication of failed GPU hardware",
      "A permanent physical PCIe slot failure requiring immediate motherboard replacement",
      "An expired Nebius IAM Service Account token",
      "An uncorrectable Double-Bit ECC failure in HBM"
    ],
    "ans": 0,
    "exp": "正確答案是 A。NVIDIA Xid 31（GPU memory page fault / MMU Fault）與 Xid 13（Graphics Engine Exception）絕大多數源自應用程式或自訂 CUDA/Triton Kernel 的非法記憶體存取（例如張量索引越界、未初始化指標），應先交由開發團隊排查程式碼或重啟任務，而非直接報修硬體。B 對應 Xid 79；D 對應 Xid 48；C 與 Xid 無關。"
  },
  {
    "id": "qb_059",
    "mod": "m2",
    "domain": "D4",
    "domainName": "Domain 4: Platform Automation & Maintenance",
    "tag": "D4 · XID TRIAGE",
    "q": "A GPU node suddenly loses GPU #4 from 'nvidia-smi', and 'dmesg' records 'NVRM: Xid (PCI:0000:8a:00): 79, GPU has fallen off the bus'. What is the appropriate immediate operational action?",
    "opts": [
      "Cordon and drain the node to isolate it from scheduling, collect diagnostics (dmesg/nvidia-bug-report), and trigger node replacement or escalate to Nebius Support as a hardware fault",
      "Tell the ML engineer to lower the PyTorch learning rate and retry on the same node",
      "Increase the Kubernetes Pod CPU limit",
      "Run 'terraform refresh' to reattach the GPU to the PCIe bus"
    ],
    "ans": 0,
    "exp": "正確答案是 A。Xid 79（GPU has fallen off the bus）屬於嚴重硬體/供電/PCIe 連結異常，代表作業系統已完全失去與該 GPU 的匯流排通訊。正確處置是立即 cordon 並 drain 該節點以防止新任務不斷失敗，收集診斷日誌，接著進行節點汰換或向 Nebius Support 回報硬體故障。B、C、D 皆無法修復實體匯流排掉卡問題。"
  },
  {
    "id": "qb_060",
    "mod": "m2",
    "domain": "D4",
    "domainName": "Domain 4: Platform Automation & Maintenance",
    "tag": "D4 · XID TRIAGE",
    "q": "Monitoring alerts fire for 'Xid 48 (Double Bit ECC Error)' followed by 'Xid 64 (Row Remapping Failure)' on GPU #2 of a production training node. What do these Xid codes indicate?",
    "opts": [
      "A Docker image layer checksum mismatch",
      "A transient network packet drop on the VPC NAT gateway",
      "Normal garbage collection inside PyTorch's caching allocator",
      "Uncorrectable HBM hardware memory corruption and exhausted spare memory rows; the node must be cordoned, drained, and replaced"
    ],
    "ans": 3,
    "exp": "正確答案是 D。Xid 48 代表 GPU HBM 發生不可修正的雙位元 ECC 錯誤（Double-Bit Error），而 Xid 63/64 則與壞塊頁面退役/列重映射（Row Remapping）失敗相關。這代表該 GPU 顯存已達實體損壞臨界點，必須立即隔離（cordon/drain）並安排節點更換與回報 Nebius Support。A、B、C 皆非硬體 ECC 錯誤。"
  },
  {
    "id": "qb_061",
    "mod": "m2",
    "domain": "D4",
    "domainName": "Domain 4: Platform Automation & Maintenance",
    "tag": "D4 · XID TRIAGE",
    "q": "An operator sees 'Xid 13 (Graphics Engine Exception)' repeatedly triggered only when a specific researcher runs a custom Triton kernel, while standard PyTorch jobs run cleanly on the same GPU. What is the correct triage decision?",
    "opts": [
      "Delete the Nebius Project and recreate it in another region",
      "Immediately request a full InfiniBand switch replacement from Nebius Support",
      "Format the VM boot disk and reinstall Ubuntu",
      "Treat it as a workload/kernel bug and work with the researcher to debug the custom Triton kernel rather than escalating a hardware ticket to Nebius Support"
    ],
    "ans": 3,
    "exp": "正確答案是 D。Xid 13（Graphics Engine Exception）與 Xid 31 同屬常見的軟體/Kernel 觸發異常；既然標準 PyTorch 任務在同一張 GPU 上運作正常，且僅在特定自訂 Triton Kernel 出現，證據已明確指向程式碼錯誤，不應浪費時間報修硬體或重建專案。A、B、C 皆屬過度反應與誤判。"
  },
  {
    "id": "qb_062",
    "mod": "m2",
    "domain": "D4",
    "domainName": "Domain 4: Platform Automation & Maintenance",
    "tag": "D4 · DCGM METRICS",
    "q": "During a large-scale training run, your DCGM dashboard shows 'DCGM_FI_DEV_FB_USED' at 92% (HBM nearly full), but 'DCGM_FI_DEV_GPU_UTIL' oscillates sharply between 5% and 95% every few seconds. What does this telemetry signature typically indicate?",
    "opts": [
      "GPU starvation caused by a data-loading, storage I/O, or network synchronisation bottleneck where GPUs repeatedly sit idle waiting for the next batch or collective barrier",
      "The GPUs are physically overheating and permanently throttled",
      "The model fits completely inside CPU L1 cache",
      "DCGM Exporter is reporting metrics in the wrong timezone"
    ],
    "ans": 0,
    "exp": "正確答案是 A。FB_USED 維持 92% 代表模型權重與狀態已常駐顯存，但 GPU_UTIL 呈現劇烈鋸齒狀（5% 與 95% 間震盪），是典型的「GPU 飢餓（Starvation）」特徵：GPU 算完一個 step 後被迫停下來等待資料載入（儲存 I/O 或 CPU 預處理瓶頸）、Checkpoint 同步寫入或跨節點 NCCL 通訊障礙。B 選項過熱降頻會反映在時脈（SM_CLOCK）與溫度，而非週期性掉到 5%；C 與 D 皆不合理。"
  },
  {
    "id": "qb_063",
    "mod": "m2",
    "domain": "D4",
    "domainName": "Domain 4: Platform Automation & Maintenance",
    "tag": "D4 · DCGM METRICS",
    "q": "Which DCGM metric specifically tracks whether any NVIDIA hardware or kernel Xid faults have occurred on a GPU, making it ideal for an automated Prometheus alert rule?",
    "opts": [
      "DCGM_FI_DEV_MEM_COPY_UTIL",
      "DCGM_FI_DEV_XID_ERRORS",
      "DCGM_FI_DEV_FB_FREE",
      "DCGM_FI_DEV_POWER_USAGE"
    ],
    "ans": 1,
    "exp": "正確答案是 B。DCGM_FI_DEV_XID_ERRORS 會即時匯出 GPU 發生的最新 Xid 錯誤代碼，搭配 Prometheus/Alertmanager 即可針對致命硬體錯誤（如 Xid 48、63、64、79）建立精準的自動化告警與節點隔離觸發器。A 監控記憶體複製利用率；C 監控剩餘顯存；D 監控功耗。"
  },
  {
    "id": "qb_064",
    "mod": "m2",
    "domain": "D4",
    "domainName": "Domain 4: Platform Automation & Maintenance",
    "tag": "D4 · SYMPTOM TRIAGE",
    "q": "A multi-node training job slows down by 6x right when checkpointing starts. 'nvidia-smi' shows GPU utilisation dropping to 0%, 'ibstat' shows all InfiniBand links Active with zero errors, and 'iostat -xz 1' shows %util at 100% with await > 450 ms on the checkpoint volume. Where is the bottleneck?",
    "opts": [
      "Storage I/O saturation during synchronous checkpoint writes; switch to asynchronous checkpointing or a higher-throughput storage tier",
      "InfiniBand fabric congestion",
      "GPU thermal throttling due to Xid 79",
      "Kubernetes DNS resolution failure"
    ],
    "ans": 0,
    "exp": "正確答案是 A。透過排除法與數據佐證：ibstat 正常排除了 InfiniBand 網路問題；iostat 顯示儲存裝置 %util 達 100% 且 await 超過 450 ms，明確指出瓶頸在於同步寫入 Checkpoint 時把儲存 I/O 打滿，導致所有 GPU 停擺等待。解方是改採非同步 Checkpoint（Async Checkpointing，先拷貝至 Host RAM 再背景寫入）或升級高吞吐儲存。B、C、D 皆與證據矛盾。"
  },
  {
    "id": "qb_065",
    "mod": "m2",
    "domain": "D4",
    "domainName": "Domain 4: Platform Automation & Maintenance",
    "tag": "D4 · OBSERVABILITY",
    "q": "An operations team is designing an observability stack for a 128-GPU Nebius MK8s cluster. How should they separate the roles of Metrics, Centralized Logs, and Alerts?",
    "opts": [
      "Disable metrics collection and rely exclusively on SSHing into nodes to run 'top'",
      "Send every container stdout line as a PagerDuty alert so nothing is missed",
      "Use Metrics (e.g., DCGM/Prometheus) for continuous time-series trends and utilisation dashboards; Centralized Logs for deep post-mortem root-cause debugging (stack traces, dmesg, audit trails); Alerts only for actionable, high-signal failures (e.g., Xid 48/79, IB link down, node NotReady)",
      "Store all logs inside Prometheus time-series labels"
    ],
    "ans": 2,
    "exp": "正確答案是 C。現代可觀測性三支柱各有專精：Metrics 負責低開銷的連續時序數值與趨勢監控（如 GPU_UTIL、顯存、溫度）；Centralized Logs 負責保存完整錯誤堆疊、核心 dmesg 與稽核記錄供根因排查；Alerts 則必須嚴格聚焦於「需要人工或自動化立即介入的高訊噪比異常」（避免告警疲勞 Alert Fatigue）。B 會導致嚴重告警疲勞；A 無法規模化；D 會造成 Prometheus 記憶體爆炸（High Cardinality）。"
  },
  {
    "id": "qb_066",
    "mod": "m2",
    "domain": "D4",
    "domainName": "Domain 4: Platform Automation & Maintenance",
    "tag": "D4 · DCGM METRICS",
    "q": "A profiling dashboard shows an inference GPU running with 'DCGM_FI_DEV_MEM_COPY_UTIL' near 90% while 'DCGM_FI_DEV_GPU_UTIL' (SM compute) stays around 30% during token generation. How should an engineer interpret this?",
    "opts": [
      "The GPU has a faulty PCIe controller and must be replaced immediately",
      "The workload is memory-bandwidth bound (typical of autoregressive LLM decoding), where moving weights and KV cache from HBM dominates over raw tensor math",
      "The Kubernetes scheduler failed to allocate CUDA cores",
      "The host VM has run out of /dev/shm space"
    ],
    "ans": 1,
    "exp": "正確答案是 B。DCGM_FI_DEV_MEM_COPY_UTIL 反映 HBM 記憶體讀寫頻寬的佔用比例。在 LLM 自回歸解碼（Decode）階段，每生成一個 token 都必須把完整模型權重與 KV Cache 從 HBM 讀入運算單元，屬於典型的 Memory-Bandwidth Bound 工作負載，因此會出現記憶體頻寬接近滿載而 SM 算力利用率偏低的正常現象。A、C、D 皆為誤判。"
  },
  {
    "id": "qb_067",
    "mod": "m2",
    "domain": "D4",
    "domainName": "Domain 4: Platform Automation & Maintenance",
    "tag": "D4 · SYMPTOM TRIAGE",
    "q": "Two training pods fail simultaneously on different nodes. Pod A exits with code 137 and Kubernetes reports 'Reason: OOMKilled'. Pod B exits with code 1 and its logs print 'torch.cuda.OutOfMemoryError: Tried to allocate 2.00 GiB'. How do the root causes differ?",
    "opts": [
      "Both pods exceeded GPU HBM and require H200 GPUs",
      "Pod A failed due to an InfiniBand link flap; Pod B failed due to disk exhaustion",
      "Pod A exceeded its host RAM cgroup limit; Pod B exceeded its GPU HBM capacity",
      "Pod A exceeded GPU HBM; Pod B exceeded its host RAM cgroup limit"
    ],
    "ans": 2,
    "exp": "正確答案是 C。精準區分兩者是 CloudOps 排障基本功：Kubernetes 狀態顯示 OOMKilled（Exit Code 137）代表容器超過了 Pod 定義的主機系統記憶體（Host RAM cgroup limit），需檢查 DataLoader workers 或調高 memory limit；而 torch.cuda.OutOfMemoryError（Exit Code 1）則是 GPU 顯存（HBM）不足，需縮小 batch size、啟用 gradient checkpointing 或調整並行策略。A、B、D 皆混淆兩者。"
  },
  {
    "id": "qb_068",
    "mod": "m2",
    "domain": "D4",
    "domainName": "Domain 4: Platform Automation & Maintenance",
    "tag": "D4 · SYMPTOM TRIAGE",
    "q": "A 16-node distributed training job hangs indefinitely and eventually aborts with 'NCCL Watchdog timeout'. What is the most effective first diagnostic step to isolate whether a network fabric issue or a single straggler node caused the hang?",
    "opts": [
      "Increase the Object Storage bucket quota",
      "Immediately delete all 16 VMs and recreate the VPC",
      "Re-run or inspect logs with 'NCCL_DEBUG=INFO' and check 'ibstat' plus per-node DCGM GPU_UTIL/Xid metrics to spot which rank stalled or fell back to TCP",
      "Disable the NCCL watchdog timeout so the job hangs forever without error"
    ],
    "ans": 2,
    "exp": "正確答案是 C。NCCL Watchdog Timeout 代表所有節點在集體通訊同步點（Barrier）等待某個 Rank 回應超時。實務上應檢查 NCCL_DEBUG=INFO 日誌確認通訊路徑與卡住的 Rank，並搭配 ibstat 檢查是否有節點 IB 埠口掉線、以及 DCGM 指標找出哪一台節點發生 Xid 異常或資料載入卡死（Straggler）。B 過於盲目；A 無關；D 只是掩蓋問題。"
  },
  {
    "id": "qb_069",
    "mod": "m2",
    "domain": "D4",
    "domainName": "Domain 4: Platform Automation & Maintenance",
    "tag": "D4 · ESCALATION BOUNDARY",
    "q": "Which of the following four incidents clearly crosses the customer/provider boundary and requires escalating a support ticket to Nebius Support rather than resolving solely inside your own team?",
    "opts": [
      "An InfiniBand GPU Cluster node repeatedly logs Xid 48 (Double Bit ECC) and Xid 79 (fallen off the bus) after reboot, or an InfiniBand switch port remains Physical State: Polling/Disabled",
      "A PyTorch script throws Xid 31 due to an out-of-bounds tensor index",
      "A Kubernetes Deployment fails because of a typo in a container image tag",
      "A developer forgot to add a GPU toleration to their Pod YAML"
    ],
    "ans": 0,
    "exp": "正確答案是 A。Xid 48/79（重啟後仍持續的硬體顯存或匯流排故障）以及 InfiniBand 實體交換器/鏈路層異常屬於底層實體基礎設施範疇，客戶無法自行修復，必須先隔離節點並提交工單給 Nebius Support 處理硬體更換或 Fabric 檢修。B、C、D 皆屬於客戶端應用設定或程式碼問題，應由內部團隊自行修正。"
  },
  {
    "id": "qb_070",
    "mod": "m2",
    "domain": "D4",
    "domainName": "Domain 4: Platform Automation & Maintenance",
    "tag": "D4 · ESCALATION BOUNDARY",
    "q": "You have isolated a suspected faulty H100 GPU node showing persistent Xid 48 errors and are opening an escalation ticket with Nebius Support. Which diagnostic package speeds up root-cause resolution the most?",
    "opts": [
      "A screenshot of the PyTorch loss curve and the developer's laptop IP address",
      "Tenant/Project ID, VM/Node ID, exact UTC timestamps, relevant dmesg Xid lines, and the output of 'nvidia-bug-report.sh'",
      "The customer's private SSH key and plaintext API tokens",
      "A copy of the 70B-parameter model weights"
    ],
    "ans": 1,
    "exp": "正確答案是 B。提交硬體故障工單時，提供精確的資源識別碼（Tenant/Project ID、VM/Node ID）、事件發生的 UTC 時間戳、dmesg 錯誤日誌以及標準的 nvidia-bug-report.sh 診斷包，能讓 Nebius 基礎設施團隊迅速定位實體機架與 GPU 序號。C 嚴重違反資安原則（絕不可交付私鑰或憑證）；A 與 D 皆無助於硬體除錯。"
  },
  {
    "id": "qb_071",
    "mod": "m2",
    "domain": "D4",
    "domainName": "Domain 4: Platform Automation & Maintenance",
    "tag": "D4 · K8S MAINTENANCE",
    "q": "While running 'kubectl drain <gpu-node> --ignore-daemonsets' before a planned kernel upgrade, the command stalls with: 'Cannot evict pod as it would violate the pod's disruption budget'. Why did this happen and what should you check?",
    "opts": [
      "The node's InfiniBand cable is unplugged",
      "A PodDisruptionBudget (PDB) requires a minimum number of available replicas (e.g., minAvailable: 1 with only 1 replica running); verify whether you should temporarily scale up a replacement replica on another node before draining",
      "Kubernetes does not allow draining GPU nodes",
      "The --ignore-daemonsets flag always blocks Pod eviction"
    ],
    "ans": 1,
    "exp": "正確答案是 B。PodDisruptionBudget（PDB）用於保護高可用服務在自願性中斷（如 drain 維護）時不低於最低可用副本數。若某服務只有 1 個副本且 PDB 設為 minAvailable: 1（或 maxUnavailable: 0），drain 就會被安全機制擋下。正確做法是先檢查該服務並視情況擴容至其他節點，確保服務不中斷後再完成驅逐。A、C、D 皆不正確。"
  },
  {
    "id": "qb_072",
    "mod": "m2",
    "domain": "D4",
    "domainName": "Domain 4: Platform Automation & Maintenance",
    "tag": "D4 · TERRAFORM SAFETY",
    "q": "Your Terraform configuration manages both ephemeral GPU training nodes and a production Nebius Object Storage bucket holding 100 TB of curated datasets. How can you add a Terraform guardrail to prevent an accidental 'terraform destroy' or force-replacement from wiping the dataset bucket?",
    "opts": [
      "Run 'terraform apply' without ever running 'terraform plan'",
      "Add a 'lifecycle { prevent_destroy = true }' block to the Object Storage bucket resource and separate stateful storage into its own Terraform state/workspace",
      "Store the Terraform state file on a local NVMe scratch disk",
      "Remove the Object Storage bucket from IAM permissions"
    ],
    "ans": 1,
    "exp": "正確答案是 B。在 Terraform 中為關鍵有狀態資源（如資料湖 Bucket、Shared Filesystem）加上 lifecycle { prevent_destroy = true }，能在任何計畫嘗試刪除或重建該資源時立即報錯中止；同時將有狀態儲存與無狀態運算拆分為獨立的 Terraform State，可徹底隔離爆炸半徑（Blast Radius）。A、C、D 皆會大幅增加資料遺失風險。"
  },
  {
    "id": "qb_073",
    "mod": "m2",
    "domain": "D4",
    "domainName": "Domain 4: Platform Automation & Maintenance",
    "tag": "D4 · AUTOMATION AUTH",
    "q": "A CI/CD pipeline runs 'nebius' CLI and Terraform commands overnight to spin up benchmark GPU clusters and tear them down. Why should this pipeline NOT authenticate using a human engineer's interactive browser login profile?",
    "opts": [
      "Nebius CLI cannot run inside Linux containers",
      "Human accounts are charged double for GPU compute",
      "Interactive human tokens expire, tie automation to an individual's broad permissions, break when the employee leaves, and violate auditability; CI/CD should use a scoped Service Account (ideally via Workload Identity Federation or authorized key)",
      "Terraform only supports root SSH passwords for authentication"
    ],
    "ans": 2,
    "exp": "正確答案是 C。自動化管線絕不應借用人類工程師的互動式登入憑證：不僅 Token 過期會導致夜間排程失敗、員工離職時管線中斷，更會讓自動化擁有過大權限且稽核日誌無法區分人為操作與系統自動執行。正確做法是建立最小權限的 Service Account，並優先透過 Workload Identity Federation（OIDC）或授權金鑰進行非互動式驗證。A、B、D 皆錯誤。"
  },
  {
    "id": "qb_074",
    "mod": "m2",
    "domain": "D4",
    "domainName": "Domain 4: Platform Automation & Maintenance",
    "tag": "D4 · OBSERVABILITY",
    "q": "An on-call CloudOps engineer is woken up 15 times a night by alerts firing whenever any single GPU's utilisation briefly drops below 50% for 30 seconds between training epochs. What is the best way to improve this alerting design?",
    "opts": [
      "Silence all monitoring alerts permanently, including Xid hardware faults",
      "Uninstall DCGM Exporter from all GPU nodes",
      "Lower the alert threshold to 99% utilisation so it fires continuously",
      "Convert low-utilisation dips into dashboard/SLO reporting metrics (or require sustained duration like >30 minutes with an active job) and reserve high-priority paging alerts for actionable failures like Xid 48/79, node NotReady, or storage exhaustion"
    ],
    "ans": 3,
    "exp": "正確答案是 D。訓練任務在 Epoch 切換、評估（Evaluation）或寫入 Checkpoint 期間，GPU 利用率短暫低於 50% 屬於正常現象，將其設為夜間急呼告警（Paging Alert）會造成嚴重的告警疲勞（Alert Fatigue）。最佳實踐是將利用率波動歸類為儀表板分析指標（或設定長時間持續異常條件），而將夜間告警嚴格保留給需要立即處置的硬體故障、節點離線或磁碟將滿等事件。A、B、C 皆為錯誤做法。"
  },
  {
    "id": "qb_075",
    "mod": "m2",
    "domain": "D4",
    "domainName": "Domain 4: Platform Automation & Maintenance",
    "tag": "D4 · DRIFT REMEDIATION",
    "q": "During a midnight incident, an on-call engineer manually added an emergency Security Group rule in the Nebius Console to allow a backup monitoring server to scrape metrics. The next morning, 'terraform plan' flags that this rule will be deleted. What is the proper IaC drift-remediation workflow?",
    "opts": [
      "Immediately run 'terraform apply' to silently delete the emergency rule without telling anyone",
      "Manually delete the Security Group from terraform.tfstate",
      "Stop using Terraform for the entire project permanently",
      "Review the rule with the on-call engineer; if it is legitimately needed, codify it in Terraform HCL via a Pull Request so 'terraform plan' shows zero unintended changes"
    ],
    "ans": 3,
    "exp": "正確答案是 D。面對緊急事件產生的組態飄移（Drift），不可盲目執行 terraform apply 覆蓋（可能導致事故重演），也不該放棄 IaC。正確流程是先透過 plan 識別差異、與值班工程師確認該規則是否仍需保留，若需要則補回 Terraform HCL 並經 Code Review 合併，使程式碼重新成為唯一真相來源（Single Source of Truth）。A、B、C 皆不妥。"
  },
  {
    "id": "qb_076",
    "mod": "m2",
    "domain": "D4",
    "domainName": "Domain 4: Platform Automation & Maintenance",
    "tag": "D4 · NODE VALIDATION",
    "q": "After a GPU worker node returns from a host maintenance reboot, what should an operator verify BEFORE running 'kubectl uncordon <node>' to allow production training jobs back onto it?",
    "opts": [
      "Only verify that ping responds to the node's IP address",
      "Confirm all expected GPUs appear in 'nvidia-smi' with 0 Volatile Uncorr. ECC, 'ibstat' shows all InfiniBand ports Active/LinkUp (if in a GPU Cluster), Shared Filesystem mounts are healthy, and GPU/Network Operator DaemonSets are Running",
      "Delete all existing PersistentVolumes in the cluster",
      "Restart the Kubernetes API server"
    ],
    "ans": 1,
    "exp": "正確答案是 B。若在未完成健康檢查前就貿然 uncordon，一台掉卡、IB 斷線或掛載遺失的節點會成為「黑洞節點（Blackhole Node）」，不斷吸入新排程的任務並導致整個分散式訓練集體失敗。必須完整確認 GPU 數量與 ECC、InfiniBand 鏈路、共享儲存掛載以及核心 DaemonSet 全部就緒後才恢復排程。A 不足；C 與 D 具破壞性。"
  },
  {
    "id": "qb_077",
    "mod": "m2",
    "domain": "D4",
    "domainName": "Domain 4: Platform Automation & Maintenance",
    "tag": "D4 · XID TRIAGE",
    "q": "A GPU node logs 'Xid 63 (ECC page retirement or row remapping recording event)' during a long training run. What does Xid 63 signify, and how should CloudOps handle the node?",
    "opts": [
      "The InfiniBand subnet manager reassigned a LID",
      "The GPU finished compiling a TensorRT engine successfully",
      "The node's TLS certificate for MK8s expired",
      "The GPU detected an uncorrectable memory cell and recorded a row-remap pending reset; drain the node cleanly, reset/reboot to allow row remapping to take effect, and replace/escalate if Xid 64 (remapping failure) occurs or errors persist"
    ],
    "ans": 3,
    "exp": "正確答案是 D。Xid 63 代表 GPU 偵測到顯存壞塊並記錄了列重映射（Row Remapping）請求，通常需要隔離並重啟 GPU/節點讓重映射生效以屏蔽故障記憶體列；若進一步出現 Xid 64（Row Remapping Failure，代表備用列已耗盡或重映射失敗）或重啟後錯誤持續，則必須立即報修更換硬體。A、B、C 皆非 Xid 63 的意義。"
  },
  {
    "id": "qb_078",
    "mod": "m2",
    "domain": "D4",
    "domainName": "Domain 4: Platform Automation & Maintenance",
    "tag": "D4 · GPU DIAGNOSTICS",
    "q": "Before launching a 14-day, 256-GPU LLM pretraining run on a freshly provisioned cluster, which NVIDIA diagnostic utility can you run across all nodes to proactively catch silent hardware, PCIe, NVLink, or thermal defects?",
    "opts": [
      "dcgmi diag (e.g., level 2 or level 3 active GPU diagnostics)",
      "nebius iam access-permit list",
      "kubectl config view",
      "apt-get autoremove"
    ],
    "ans": 0,
    "exp": "正確答案是 A。NVIDIA DCGM 內建的主動診斷工具 dcgmi diag（特別是 Level 2/3 測試）會在正式投入長週期訓練前，對每張 GPU 的 HBM 記憶體、PCIe/NVLink 頻寬、功耗、散熱與算力進行壓力健檢，提前揪出潛在的「靜默壞卡（Silent Failure / Lemons）」，避免開跑數小時後才中斷。B、C、D 皆非 GPU 硬體診斷工具。"
  },
  {
    "id": "qb_079",
    "mod": "m3",
    "domain": "D1",
    "domainName": "Domain 1: Security, Compliance & Billing",
    "tag": "D1 · RESOURCE HIERARCHY",
    "q": "A company created a Nebius Project in eu-north1 for their R&D team. Six months later, due to data residency requirements, they ask you to move that existing Project (along with its resources) into eu-west1 under a different Tenant. What is the platform constraint?",
    "opts": [
      "You can move a Project between Regions and Tenants live via 'nebius iam project move'",
      "You only need to stop all VMs before changing the Project's Region in the console",
      "Tenant, Project, and Region bindings are immutable after creation; you must create a new Project in the target Region/Tenant and migrate workloads and data to it",
      "Nebius automatically moves Projects whenever a VPC subnet is recreated"
    ],
    "ans": 2,
    "exp": "正確答案是 C。在 Nebius 資源階層中，Tenant、Project 與 Region 的歸屬關係建立後即不可變更（Immutable）。無法將既有的 Project 搬移至另一個 Region 或另一個 Tenant，必須在目標 Region/Tenant 建立新的 Project，再透過 IaC 重建基礎設施並遷移資料。A、B、D 皆不可行。"
  },
  {
    "id": "qb_080",
    "mod": "m3",
    "domain": "D1",
    "domainName": "Domain 1: Security, Compliance & Billing",
    "tag": "D1 · RESOURCE HIERARCHY",
    "q": "An administrator tries to delete a decommissioned Nebius sandbox Project, but the deletion request is rejected by the API. What precondition must be satisfied before a Nebius Project can be deleted?",
    "opts": [
      "The administrator must first delete the parent Tenant",
      "The Project must be completely empty: all child resources inside it (VMs, disks, MK8s clusters, Object Storage buckets, VPC networks, etc.) must be deleted first",
      "The Project must remain idle for 90 days before deletion is unlocked",
      "All billing invoices must be exported in CSV format first"
    ],
    "ans": 1,
    "exp": "正確答案是 B。Nebius 為了防止誤刪重要生產資產，強制要求刪除 Project 前必須先清空該 Project 內的所有資源（包括運算執行個體、磁碟、MK8s 叢集、Object Storage Bucket、網路與安全群組等）。A 順序顛倒且具毀滅性；C 與 D 皆非刪除前置條件。"
  },
  {
    "id": "qb_081",
    "mod": "m3",
    "domain": "D1",
    "domainName": "Domain 1: Security, Compliance & Billing",
    "tag": "D1 · IAM BEST PRACTICES",
    "q": "A growing AI startup has 25 ML engineers who need identical read/write access to a staging Project, plus 5 finance analysts who need read-only billing visibility. What is the Nebius IAM best practice for structuring these permissions?",
    "opts": [
      "Grant the Owner role directly to all 30 individual user accounts",
      "Create role-based IAM Groups (e.g., 'ml-staging-editors', 'finance-viewers'), assign Access Permits to the Groups on the appropriate scopes, and manage access via group membership",
      "Share a single Service Account private key across all 25 ML engineers' laptops",
      "Disable IAM and rely solely on VPC Security Groups"
    ],
    "ans": 1,
    "exp": "正確答案是 B。Nebius IAM 的核心最佳實踐是「將 Access Permits 授予 IAM Groups，而非直接授予個別使用者」。透過群組管理權限，人員入職、轉調或離職時只需調整群組成員，即可保持一致的最小權限（Least Privilege）並簡化合規稽核。A 違反最小權限原則；C 破壞不可否認性與稽核追蹤；D 網路層無法取代身份授權。"
  },
  {
    "id": "qb_082",
    "mod": "m3",
    "domain": "D1",
    "domainName": "Domain 1: Security, Compliance & Billing",
    "tag": "D1 · IAM ROLES",
    "q": "An external security auditor needs to inspect your Nebius Project's resource inventory, VM configurations, and network topology, but must be strictly prevented from creating, modifying, deleting resources, or changing IAM permissions. Which built-in role level aligns with least privilege?",
    "opts": [
      "Viewer",
      "Editor",
      "Owner / Admin",
      "Root"
    ],
    "ans": 0,
    "exp": "正確答案是 A。Viewer 角色僅提供唯讀檢視權限，符合稽核人員檢視資源配置但不得異動任何設定的最小權限要求。Editor 允許建立與修改資源；Owner/Admin 甚至允許修改 IAM 權限與刪除專案，權限過大；Nebius IAM 不使用 Linux Root 作為雲端角色。"
  },
  {
    "id": "qb_083",
    "mod": "m3",
    "domain": "D1",
    "domainName": "Domain 1: Security, Compliance & Billing",
    "tag": "D1 · SERVICE ACCOUNTS",
    "q": "An automated inference microservice running inside MK8s needs to download model weights from a private Nebius Object Storage bucket at startup. Which identity type should be used to authenticate the microservice?",
    "opts": [
      "An anonymous public bucket policy open to the entire internet",
      "The CTO's personal SAML SSO login credentials",
      "A Tenant-wide Owner account shared by all microservices",
      "A dedicated Nebius Service Account scoped with read-only access to that specific Object Storage bucket"
    ],
    "ans": 3,
    "exp": "正確答案是 D。工作負載與微服務必須使用專用的 Service Account，並僅授予針對該特定 Bucket 的唯讀權限（最小權限原則），確保單一服務遭入侵時無法橫向存取其他專案或修改資料。B 與 C 皆嚴重違反資安原則；A 會導致私有模型權重外洩至公網。"
  },
  {
    "id": "qb_084",
    "mod": "m3",
    "domain": "D1",
    "domainName": "Domain 1: Security, Compliance & Billing",
    "tag": "D1 · AUTHENTICATION",
    "q": "How do Authorized Public Keys work for authenticating a Nebius Service Account without transmitting static passwords over the wire?",
    "opts": [
      "Authorized Public Keys grant direct root SSH access to Nebius hypervisors",
      "Nebius stores your private key in plaintext inside an Object Storage bucket",
      "You upload only the RSA/ECDSA public key to the Service Account in Nebius; the client signs a short-lived JWT locally with its private key and exchanges it with Nebius IAM for a temporary IAM token",
      "They permanently disable TLS encryption for faster API calls"
    ],
    "ans": 2,
    "exp": "正確答案是 C。Authorized Public Keys 採用非對稱加密機制：Nebius 雲端僅保存公鑰（Public Key），用戶端永遠不需透過網路傳輸私鑰，而是在本地以私鑰簽署短時效 JWT，再向 Nebius IAM 換取臨時的 IAM Token 存取 API，大幅降低憑證在傳輸過程外洩的風險。A、B、D 皆不正確。"
  },
  {
    "id": "qb_085",
    "mod": "m3",
    "domain": "D1",
    "domainName": "Domain 1: Security, Compliance & Billing",
    "tag": "D1 · STATIC S3 KEYS",
    "q": "A legacy third-party ML tool only supports standard AWS S3 Access Key ID and Secret Access Key authentication to read datasets from Nebius Object Storage. What is the secure way to support this tool on Nebius?",
    "opts": [
      "Make the Object Storage bucket publicly readable so no keys are needed",
      "Create a dedicated Service Account with least-privilege read access to the dataset bucket, issue Static S3 Keys for that Service Account, store them in a secret manager, and enforce periodic key rotation",
      "Generate Static S3 Keys under a Tenant Owner account and commit them to the Git repository",
      "Disable HTTPS on the S3 endpoint"
    ],
    "ans": 1,
    "exp": "正確答案是 B。當第三方工具僅支援標準 S3 Signature V4 靜態金鑰時，應為其建立獨立且僅具備該 Bucket 唯讀權限的 Service Account，再簽發 Static S3 Keys，並將金鑰安全存放在 SecretStash 等秘密管理工具中定期輪替（Rotation）。A 會洩露私有資料；C 會造成致命憑證外洩與過大權限；D 違反傳輸加密原則。"
  },
  {
    "id": "qb_086",
    "mod": "m3",
    "domain": "D1",
    "domainName": "Domain 1: Security, Compliance & Billing",
    "tag": "D1 · WORKLOAD IDENTITY FEDERATION",
    "q": "Your security team mandates eliminating all long-lived static Service Account keys from GitHub Actions CI/CD workflows that deploy Terraform to Nebius. How does Nebius Workload Identity Federation achieve keyless authentication?",
    "opts": [
      "Nebius trusts any unauthenticated IP address originating from GitHub's ASN",
      "GitHub Actions emails a one-time password to the Nebius Tenant Owner for every build",
      "GitHub Actions mints a short-lived OIDC JWT for the workflow run, which is exchanged via Nebius STS (Security Token Service) for a scoped, short-lived Nebius IAM token (up to 12 hours) with zero static secrets stored in GitHub",
      "GitHub Actions stores the private RSA key inside a public GitHub Gist"
    ],
    "ans": 2,
    "exp": "正確答案是 C。Workload Identity Federation（工作負載身份聯合）透過標準 OIDC 信任機制運作：GitHub Actions 在每次執行時動態簽發短時效 OIDC JWT，送往 Nebius STS 驗證簽章與主體條件（如特定 Repo 與 Branch）後，換取最長 12 小時的臨時 IAM Token，徹底消除在 CI/CD 中存放長期靜態私鑰的外洩風險。A、B、D 皆不正確。"
  },
  {
    "id": "qb_087",
    "mod": "m3",
    "domain": "D1",
    "domainName": "Domain 1: Security, Compliance & Billing",
    "tag": "D1 · ENTERPRISE SSO",
    "q": "An enterprise uses Okta as its central Identity Provider (IdP) and requires that when an engineer leaves the company, disabling their Okta account immediately revokes their ability to sign in to Nebius Cloud without manual cleanup in every cloud tenant. Which Nebius feature solves this?",
    "opts": [
      "Issuing static S3 keys to every employee",
      "SAML 2.0 Single Sign-On (SSO) federation linking Nebius Tenant authentication to Okta",
      "Creating local Linux users inside every GPU VM via cloud-init",
      "Sharing a single team username and password stored in a wiki"
    ],
    "ans": 1,
    "exp": "正確答案是 B。SAML 2.0 SSO 讓企業將 Nebius 人員登入驗證集中聯邦至既有的企業 IdP（如 Okta、Microsoft Entra ID），不僅統一強制 MFA 與密碼政策，更能在員工離職停用 IdP 帳號時立即阻斷其所有雲端登入存取。A、C、D 皆無法實現集中式人員生命週期與離職即時撤權。"
  },
  {
    "id": "qb_088",
    "mod": "m3",
    "domain": "D1",
    "domainName": "Domain 1: Security, Compliance & Billing",
    "tag": "D1 · KMS & ENVELOPE ENCRYPTION",
    "q": "An application needs to encrypt 500 GB of proprietary training datasets using Nebius KMS (which supports AES-256-GCM and RSA-4096). Why should the application use Envelope Encryption instead of sending all 500 GB directly to the KMS API?",
    "opts": [
      "Nebius KMS cannot encrypt any payload larger than 1 byte",
      "KMS APIs are designed for small key payloads; Envelope Encryption generates a local Data Encryption Key (DEK) to encrypt the 500 GB data at high speed, and uses KMS solely to encrypt (wrap) the tiny DEK with a Key Encryption Key (KEK)",
      "Envelope Encryption removes the need for AES-256-GCM entirely",
      "KMS charges per GPU hour when encrypting files over 1 GB"
    ],
    "ans": 1,
    "exp": "正確答案是 B。信封加密（Envelope Encryption）是雲端 KMS 的核心原理：KMS 主金鑰（KEK）受硬體安全保護但 API 僅適合加解密小體積資料（數 KB）；因此系統在本地產生資料加密金鑰（DEK）高速加解密 500 GB 資料，再將僅數十位元組的 DEK 送交 KMS 用 KEK 加密封裝後與密文一同保存，兼顧極致效能與金鑰集中管控。A、C、D 皆錯誤。"
  },
  {
    "id": "qb_089",
    "mod": "m3",
    "domain": "D1",
    "domainName": "Domain 1: Security, Compliance & Billing",
    "tag": "D1 · KMS KEY ROTATION",
    "q": "A compliance policy requires rotating your Nebius KMS symmetric encryption key (AES-256-GCM) every 90 days. What happens to historical datasets encrypted with version 1 of the key after you rotate to version 2?",
    "opts": [
      "New encryptions automatically use version 2 (the primary version), while version 1 remains available in KMS to decrypt previously encrypted ciphertexts without immediate downtime",
      "All historical datasets are permanently lost unless re-encrypted before rotation",
      "KMS automatically downloads and re-encrypts every file in all Object Storage buckets synchronously",
      "Rotation disables IAM access checks for 24 hours"
    ],
    "ans": 0,
    "exp": "正確答案是 A。KMS 金鑰輪替（Key Rotation）會建立新的主版本（Version 2）供後續所有新資料加密使用，同時保留舊版本（Version 1）專門用於解密歷史密文（密文中包含所使用的金鑰版本中繼資料），因此輪替過程零停機且不會遺失舊資料。B、C、D 皆不符合 KMS 運作原理。"
  },
  {
    "id": "qb_090",
    "mod": "m3",
    "domain": "D1",
    "domainName": "Domain 1: Security, Compliance & Billing",
    "tag": "D1 · SECRETSTASH",
    "q": "A developer accidentally committed a Hugging Face API token and database password inside a Kubernetes Deployment YAML file in Git. Which Nebius-native service is specifically designed to store, version, and control access to such sensitive application secrets?",
    "opts": [
      "Nebius VPC Route Table",
      "Nebius Container Registry",
      "Nebius Shared Filesystem",
      "Nebius SecretStash (formerly MysteryBox)"
    ],
    "ans": 3,
    "exp": "正確答案是 D。Nebius SecretStash（原名 MysteryBox）是 Nebius 原生的機密管理服務（Secrets Manager），提供加密存放、版本控制、IAM 細粒度存取授權與稽核記錄，專用於取代將 API 金鑰與密碼寫死在 Git 程式碼或設定檔中的危險做法。B 存容器映像；C 為共享檔案儲存；A 為網路路由。"
  },
  {
    "id": "qb_091",
    "mod": "m3",
    "domain": "D1",
    "domainName": "Domain 1: Security, Compliance & Billing",
    "tag": "D1 · SECRETSTASH + ESO",
    "q": "How should an MK8s platform team automatically inject secrets stored in Nebius SecretStash into Kubernetes Pods without manually running 'kubectl create secret' or storing plaintext secrets in GitOps repositories?",
    "opts": [
      "Mount the entire SecretStash database over NFS into every pod",
      "Deploy External Secrets Operator (ESO) in MK8s configured with a Nebius SecretStash provider, so ESO securely fetches and syncs secrets into native Kubernetes Secrets automatically",
      "Encode the secrets in Base64 and commit them to a public GitHub repository",
      "Pass the secrets via VM cloud-init comments"
    ],
    "ans": 1,
    "exp": "正確答案是 B。在 GitOps 與 MK8s 架構下，標準做法是部署 External Secrets Operator（ESO）並對接 Nebius SecretStash：Git 倉庫中只存放不包含明文密碼的 ExternalSecret 宣告檔，由 ESO 使用受控的 Service Account 定期從 SecretStash 拉取最新版本並同步為叢集內的 Kubernetes Secret。A 不可行；C 的 Base64 並非加密；D 無法用於動態秘密更新與輪替。"
  },
  {
    "id": "qb_092",
    "mod": "m3",
    "domain": "D1",
    "domainName": "Domain 1: Security, Compliance & Billing",
    "tag": "D1 · ENCRYPTION VS IAM",
    "q": "A junior engineer argues that because Nebius Object Storage encrypts all objects at rest by default, there is no need to restrict IAM permissions on the bucket containing customer PII. Why is this reasoning fundamentally flawed?",
    "opts": [
      "Object Storage automatically turns off encryption if IAM is enabled",
      "Encryption at rest only applies to files smaller than 10 MB",
      "Encryption at rest only protects against physical media theft or raw disk disposal; any identity granted IAM read permission receives transparently decrypted plaintext data over the API",
      "Encryption at rest blocks even the bucket owner from reading data"
    ],
    "ans": 2,
    "exp": "正確答案是 C。靜態加密（Encryption at Rest）防範的是底層實體硬碟遭竊、報廢外流或未經授權直接讀取底層儲存媒體；但只要呼叫端擁有合法的 IAM 讀取權限，儲存服務在回傳 API 回應時會自動完成解密並交付明文。因此靜態加密與 IAM 存取控制是互補而非互相取代的安全層。A、B、D 皆不正確。"
  },
  {
    "id": "qb_093",
    "mod": "m3",
    "domain": "D1",
    "domainName": "Domain 1: Security, Compliance & Billing",
    "tag": "D1 · SHARED RESPONSIBILITY",
    "q": "Under the Nebius Shared Responsibility Model for a standalone Ubuntu GPU VM, which pair correctly separates Nebius's responsibility from the customer's responsibility?",
    "opts": [
      "Nebius is solely responsible for all security including leaked customer API keys",
      "Nebius patches the customer's Python packages and writes their Kubernetes RBAC policies; the customer replaces failed physical GPUs in the data centre",
      "Nebius secures physical data centres, GPU hardware, hypervisor, and underlying network fabric; the customer secures guest OS patching, SSH keys, IAM policies, Security Group rules, and application data",
      "The customer is responsible for physical data centre badge access and hypervisor firmware"
    ],
    "ans": 2,
    "exp": "正確答案是 C。共同責任模型（Shared Responsibility Model）的核心界線是「Security OF the Cloud（雲端本身的安全）」由 Nebius 負責，涵蓋實體機房、GPU 硬體、Hypervisor 與底層網路；而「Security IN the Cloud（雲端內部的安全）」由客戶負責，涵蓋 VM 內部的作業系統修補、SSH 金鑰、IAM 權限、Security Group 規則與應用程式資料。A、B、D 皆顛倒或曲解責任歸屬。"
  },
  {
    "id": "qb_094",
    "mod": "m3",
    "domain": "D1",
    "domainName": "Domain 1: Security, Compliance & Billing",
    "tag": "D1 · AUDIT LOGS",
    "q": "At 03:14 UTC, a critical production GPU Cluster was unexpectedly deleted. Where in Nebius should the security and CloudOps team look first to determine exactly which user or Service Account invoked the Delete API call and from which source IP?",
    "opts": [
      "The Linux /var/log/syslog file on a surviving worker VM",
      "Audit Logs in Nebius Manage (control-plane API activity logs)",
      "NVIDIA DCGM GPU utilisation graphs",
      "The Object Storage lifecycle configuration"
    ],
    "ans": 1,
    "exp": "正確答案是 B。Nebius Manage 中的 Audit Logs（稽核日誌）會完整記錄所有控制平面（Control Plane）API 呼叫，包含操作者身份（使用者或 Service Account）、執行動作（Delete）、目標資源 ID、來源 IP 與精確時間戳，是資安取證與變更追蹤的唯一權威來源。A、C、D 皆無法記錄雲端 API 刪除操作。"
  },
  {
    "id": "qb_095",
    "mod": "m3",
    "domain": "D1",
    "domainName": "Domain 1: Security, Compliance & Billing",
    "tag": "D1 · BILLING & FINOPS",
    "q": "A finance lead asks for a clear monthly cost breakdown separating the Research team's experimental runs from the Production Inference team's spend in Nebius Manage. What is the cleanest structural way to isolate billing, quotas, and IAM boundaries between these two teams?",
    "opts": [
      "Create a separate physical credit card per GPU VM",
      "Put all VMs in one Project and guess the cost split based on SSH usernames",
      "Place Research and Production Inference into separate Nebius Projects under the same Tenant",
      "Disable Billing metrics in Nebius Manage"
    ],
    "ans": 2,
    "exp": "正確答案是 C。在同一個 Tenant 下依團隊或環境（例如 Research vs Production Inference）劃分獨立的 Nebius Projects，是最乾淨的治理邊界：不僅可在 Nebius Manage 帳單中精準按 Project 歸屬成本，還能同時隔離 IAM 權限、資源爆炸半徑與配額管理。A、B、D 皆不符合企業 FinOps 實踐。"
  },
  {
    "id": "qb_096",
    "mod": "m3",
    "domain": "D1",
    "domainName": "Domain 1: Security, Compliance & Billing",
    "tag": "D1 · COST OPTIMISATION",
    "q": "To save money, an ML engineer stops their development 8x H100 VM every Friday evening and starts it again Monday morning. Which statement accurately describes the billing and data impact while the VM is in the Stopped state?",
    "opts": [
      "GPU compute continues to be billed at 100% until the VM is permanently deleted",
      "All charges including network-ssd disks drop to zero and local NVMe data is preserved",
      "GPU and vCPU compute charges stop, while attached persistent network block disks (boot/data) continue to incur storage charges and any local NVMe scratch data is wiped",
      "The VM's network-ssd boot disk is automatically deleted upon stopping"
    ],
    "ans": 2,
    "exp": "正確答案是 C。將開發用 GPU VM 關機（Stop）是極有效的 FinOps 省錢手段，因為最昂貴的 GPU 與 vCPU 運算計費會立即停止；但必須注意兩件事：第一，附加的持久化網路區塊磁碟（如 network-ssd 開機碟）與靜態公網 IP 仍會持續計費；第二，本地 NVMe 暫存碟資料會在關機時被清空，重要成果必須存放在持久化磁碟或 Object Storage。A、B、D 皆有錯誤。"
  },
  {
    "id": "qb_097",
    "mod": "m3",
    "domain": "D1",
    "domainName": "Domain 1: Security, Compliance & Billing",
    "tag": "D1 · FOCUS BILLING EXPORT",
    "q": "Your FinOps team uses an external multi-cloud BI platform to analyse Nebius spend alongside AWS and GCP using the open FOCUS (FinOps Open Cost and Usage Specification) schema. How should you configure automated billing data access securely?",
    "opts": [
      "Export Nebius billing reports in FOCUS format to a dedicated Nebius Object Storage bucket and grant the BI ingestion pipeline a scoped read-only Service Account limited to that bucket",
      "Give the external BI platform Tenant Owner credentials to scrape the Nebius Console UI",
      "Manually copy-paste console numbers into a shared spreadsheet every Friday",
      "Publish the billing Object Storage bucket as public-read so the BI tool needs no credentials"
    ],
    "ans": 0,
    "exp": "正確答案是 A。Nebius 支援以標準化的 FOCUS（FinOps Open Cost and Usage Specification）格式將帳單明細匯出至 Object Storage，方便多雲成本分析工具統一匯入；授權方面應建立僅具備該帳單 Bucket 唯讀權限的專用 Service Account，完全落實最小權限原則。B 與 D 帶來嚴重資安風險；C 無法自動化且易出錯。"
  },
  {
    "id": "qb_098",
    "mod": "m3",
    "domain": "D1",
    "domainName": "Domain 1: Security, Compliance & Billing",
    "tag": "D1 · BLAST RADIUS",
    "q": "A platform architect insists that production inference clusters and experimental training sandboxes must never share the same Nebius Project or VPC. Beyond billing clarity, what is the primary security and reliability benefit?",
    "opts": [
      "Separate Projects automatically eliminate the need for TLS certificates",
      "Experimental GPUs run 2x faster when isolated in a separate Project",
      "Nebius blocks more than two VMs from existing in the same Project",
      "Containment of blast radius: a misconfigured Terraform destroy, over-permissive IAM change, or compromised sandbox container cannot directly impact production network paths or production resources"
    ],
    "ans": 3,
    "exp": "正確答案是 D。將正式環境與實驗沙盒隔離在不同的 Project 與 VPC，核心價值在於「控制爆炸半徑（Blast Radius）」：即使實驗環境發生 IAM 誤設、Terraform 誤刪或容器遭入侵，攻擊面與破壞範圍都會被嚴格限制在沙盒專案邊界內，無法橫向波及正式推論服務。A、B、C 皆不屬實。"
  },
  {
    "id": "qb_099",
    "mod": "m3",
    "domain": "D1",
    "domainName": "Domain 1: Security, Compliance & Billing",
    "tag": "D1 · INCIDENT RESPONSE",
    "q": "An automated secret scanner alerts you that a Service Account's Static S3 Key was accidentally pushed to a public GitHub repository 10 minutes ago. What is the correct immediate response sequence?",
    "opts": [
      "1. Wait 24 hours to see if anyone uses it  2. Delete the Git commit without revoking the key",
      "1. Immediately revoke/delete the exposed Static S3 Key in Nebius IAM  2. Inspect Audit Logs and bucket access logs for unauthorised reads/writes  3. Issue a new key (or migrate to short-lived tokens/WIF) and scrub Git history",
      "1. Rename the Object Storage bucket while keeping the exposed key active",
      "1. Stop all GPU VMs in the tenant without touching the exposed key"
    ],
    "ans": 1,
    "exp": "正確答案是 B。一旦金鑰暴露在公開倉庫，自動化掃描機器人通常在數秒內就會擷取並嘗試濫用。因此第一要務是「立即在 IAM 撤銷/刪除該暴露金鑰」（光刪除 Git Commit 完全無效，因為金鑰已被複製）；接著查閱 Audit Logs 確認有無未授權存取與資料外洩，最後重新簽發新憑證（或改用短時效 Token / WIF）並清理 Git 歷史。A、C、D 皆會讓暴露金鑰持續處於危險狀態。"
  },
  {
    "id": "qb_100",
    "mod": "m4",
    "domain": "D3",
    "domainName": "Domain 3: Running Training & Inference Workloads",
    "tag": "D3 · 3D PARALLELISM",
    "q": "An ML engineer is configuring 3D parallelism for a 70B LLM across 16 nodes (8x H100 SXM per node, 128 GPUs total). Why should Tensor Parallelism (TP) generally be kept within a single node (TP <= 8) rather than spanning across multiple nodes?",
    "opts": [
      "PyTorch does not support TP values larger than 4",
      "InfiniBand cannot carry FP16 or BF16 tensors",
      "Tensor Parallelism requires frequent, latency-sensitive all-reduce synchronisations inside every transformer layer, which rely on intra-node NVLink/NVSwitch bandwidth (~900 GB/s) and degrade severely if forced across inter-node network links",
      "Tensor Parallelism only works on CPU cores"
    ],
    "ans": 2,
    "exp": "正確答案是 C。張量並行（Tensor Parallelism, TP）會將每一層 Transformer 的矩陣切分到多張 GPU 上，在每個正向與反向傳播層中都需要極高頻率、低延遲的 All-Reduce 同步。單節點內的 NVLink/NVSwitch 頻寬遠高於跨節點網路，因此工程黃金法則通常是將 TP 限制在單節點內（例如 8x H100 時 TP <= 8），跨節點則優先交給 Data Parallelism（DP/FSDP）或 Pipeline Parallelism（PP）。A、B、D 皆不正確。"
  },
  {
    "id": "qb_101",
    "mod": "m4",
    "domain": "D3",
    "domainName": "Domain 3: Running Training & Inference Workloads",
    "tag": "D3 · 3D PARALLELISM",
    "q": "In a 64-GPU multi-node pretraining run across 8 InfiniBand-connected nodes, which parallelism dimension scales horizontally across nodes to synchronise gradients (or sharded parameters in FSDP/ZeRO) over the InfiniBand fabric?",
    "opts": [
      "Local NVMe RAID-0 striping",
      "Data Parallelism (DP / FSDP / ZeRO)",
      "Kubernetes Ingress path-based routing",
      "Single-GPU Gradient Accumulation"
    ],
    "ans": 1,
    "exp": "正確答案是 B。資料並行（Data Parallelism, DP，以及其記憶體最佳化變體 FSDP / ZeRO）將不同批次的訓練資料分派給跨節點的多組模型副本，僅在反向傳播期間透過 InfiniBand 執行梯度 All-Reduce（或參數 All-Gather / Reduce-Scatter），通訊可與運算高度重疊，最適合跨節點水平擴展。A、C、D 皆非跨節點分散式並行維度。"
  },
  {
    "id": "qb_102",
    "mod": "m4",
    "domain": "D3",
    "domainName": "Domain 3: Running Training & Inference Workloads",
    "tag": "D3 · 3D PARALLELISM",
    "q": "When scaling a 405B-parameter model across 32 nodes using Pipeline Parallelism (PP) in addition to TP and DP, what is the primary efficiency overhead introduced by Pipeline Parallelism, and how is it mitigated?",
    "opts": [
      "Inability to save checkpoints to Shared Filesystem",
      "Excessive Object Storage bucket creation fees",
      "Permanent loss of NVLink connectivity between GPUs",
      "Pipeline bubbles (idle GPU time while stages wait for activations/gradients to fill and drain the pipeline), mitigated by splitting each global batch into many micro-batches (e.g., 1F1B schedule)"
    ],
    "ans": 3,
    "exp": "正確答案是 D。管線並行（Pipeline Parallelism, PP）將模型的不同層切分至不同節點，雖然跨節點只需點對點（Point-to-Point）傳遞啟動值（Activations）而通訊量低，但會產生「管線氣泡（Pipeline Bubble）」導致部分 GPU 在管線填滿與排空階段閒置。實務上透過將 Batch 切分為多個 Micro-batch 並採用 1F1B（One Forward One Backward）排程來壓低氣泡比例。A、B、C 皆無關。"
  },
  {
    "id": "qb_103",
    "mod": "m4",
    "domain": "D3",
    "domainName": "Domain 3: Running Training & Inference Workloads",
    "tag": "D3 · ORCHESTRATION SELECTION",
    "q": "A single ML researcher wants an interactive environment for 3 days to experiment with a 7B model, debug custom CUDA kernels via VS Code Remote SSH, and iterate rapidly without maintaining Kubernetes YAML or Slurm scripts. Which Nebius compute option is the best fit?",
    "opts": [
      "A 64-node Soperator (Slurm on Kubernetes) cluster",
      "A Serverless Token API endpoint",
      "A multi-region MK8s cluster with External Secrets Operator",
      "A standalone Nebius GPU VM"
    ],
    "ans": 3,
    "exp": "正確答案是 D。對於單人短期實驗、互動式開發與自訂 CUDA Kernel 除錯，單台獨立的 Nebius GPU VM 最輕量、啟動最快且無需額外維運 Kubernetes 或 Slurm 控制平面；用完即可關機或刪除以節省成本。A 與 C 屬於過度設計；B 的 Serverless API 無法用來編譯與除錯自訂 CUDA Kernel。"
  },
  {
    "id": "qb_104",
    "mod": "m4",
    "domain": "D3",
    "domainName": "Domain 3: Running Training & Inference Workloads",
    "tag": "D3 · ORCHESTRATION SELECTION",
    "q": "A SaaS company needs to deploy a production LLM inference platform consisting of vLLM GPU replicas, an API gateway, Redis rate-limiting, Prometheus monitoring, rolling zero-downtime deployments, and automatic scaling based on HTTP traffic. Which Nebius orchestration platform fits best?",
    "opts": [
      "Nebius Managed Kubernetes (MK8s)",
      "Standalone GPU VMs managed manually via SSH",
      "A single Slurm batch queue without ingress",
      "Static Object Storage website hosting"
    ],
    "ans": 0,
    "exp": "正確答案是 A。線上推論服務結合了無狀態微服務（API Gateway、快取、監控）、零停機滾動更新（Rolling Update）、服務探索（Service/Ingress）與依流量彈性擴縮容（HPA + Cluster Autoscaler），這正是 Nebius Managed Kubernetes（MK8s）的強項。B 缺乏自動化擴縮與服務編排；C 的 Slurm 專長於批次 HPC 訓練而非線上微服務流量路由；D 無法執行 GPU 推論。"
  },
  {
    "id": "qb_105",
    "mod": "m4",
    "domain": "D3",
    "domainName": "Domain 3: Running Training & Inference Workloads",
    "tag": "D3 · ORCHESTRATION SELECTION",
    "q": "A foundation model lab is running multi-week pretraining jobs across 32 to 128 InfiniBand-connected GPU nodes. Researchers expect familiar HPC job queues, gang scheduling, priority fair-share, and automated hardware health checks with node replacement. Which Nebius platform is built specifically for this?",
    "opts": [
      "Serverless Token API",
      "Nebius Soperator (Slurm on Kubernetes)",
      "A single L40S standalone VM",
      "Nebius SecretStash"
    ],
    "ans": 1,
    "exp": "正確答案是 B。Nebius Soperator 將傳統 HPC 最受研究團隊青睞的 Slurm 排程器（支援 Gang Scheduling、佇列公平排程、sbatch/srun）原生地運行於 Nebius MK8s 之上，同時結合 Kubernetes Operator 的自動健康檢查、故障節點隔離與自動替換（Auto-healing）能力，是大規模多節點 LLM 預訓練的首選平台。A、C、D 皆不適用於大型多節點預訓練。"
  },
  {
    "id": "qb_106",
    "mod": "m4",
    "domain": "D3",
    "domainName": "Domain 3: Running Training & Inference Workloads",
    "tag": "D3 · ORCHESTRATION SELECTION",
    "q": "A startup is building a customer-support copilot using an open-weights model (e.g., Llama 3.3 70B). Traffic is highly bursty and averages only a few thousand requests per day, and the team has zero dedicated GPU infrastructure engineers. Which Nebius inference option minimises both operational overhead and idle GPU cost?",
    "opts": [
      "Provisioning a dedicated 8x H200 GPU Cluster running 24/7",
      "Deploying a 16-node Soperator Slurm cluster",
      "Buying a dedicated InfiniBand fabric for single-request inference",
      "Using Nebius Serverless / Token API (pay-per-token managed inference endpoints)"
    ],
    "ans": 3,
    "exp": "正確答案是 D。對於流量低且具突發性（Bursty）、使用標準開源模型且缺乏專職 GPU 維運團隊的場景，採用按 Token 計費的 Serverless / Token API 可完全消除閒置 GPU 固定成本與叢集維運負擔。A、B、C 都會造成極高的 24/7 閒置 GPU 費用與不必要的運維複雜度。"
  },
  {
    "id": "qb_107",
    "mod": "m4",
    "domain": "D3",
    "domainName": "Domain 3: Running Training & Inference Workloads",
    "tag": "D3 · SOPERATOR ARCHITECTURE",
    "q": "In Nebius Soperator (Slurm on Kubernetes), how are Slurm cluster topology, worker node pools, and automated GPU/InfiniBand health checks defined and reconciled?",
    "opts": [
      "By manually editing /etc/slurm/slurm.conf via SSH on every worker VM after each reboot",
      "Through Kubernetes Custom Resource Definitions (CRDs) such as SlurmCluster, NodeSet, and ActiveCheck managed declaratively by the Soperator controller",
      "Through Windows Group Policy Objects",
      "By writing SQL triggers inside Object Storage"
    ],
    "ans": 1,
    "exp": "正確答案是 B。Soperator 採用 Kubernetes Operator 模式，將整個 Slurm 叢集抽象為宣告式的 Custom Resource Definitions（如 SlurmCluster、NodeSet、ActiveCheck），由控制器持續比對期望狀態與實際狀態（Reconciliation Loop），自動完成設定同步、節點擴縮與健康檢查排程。A 違反不可變基礎設施原則；C 與 D 皆不存在於此架構。"
  },
  {
    "id": "qb_108",
    "mod": "m4",
    "domain": "D3",
    "domainName": "Domain 3: Running Training & Inference Workloads",
    "tag": "D3 · SOPERATOR JAIL",
    "q": "In Nebius Soperator, what is 'The Jail' and why is it critical for multi-node Slurm training jobs?",
    "opts": [
      "A shared POSIX root filesystem (mounted across login, controller, and all worker pods) providing a single, uniform OS environment, libraries, and home directories so jobs see identical paths and packages on every node",
      "A firewall rule that blocks SSH login to the cluster",
      "A quarantine bucket in Object Storage for corrupted checkpoints",
      "A billing cap that shuts down the cluster at the end of the month"
    ],
    "ans": 0,
    "exp": "正確答案是 A。在 Soperator 架構中，The Jail 是掛載在所有 Login、Controller 與 Worker Pod 內的共用 POSIX 根檔案系統（Rootfs）。當研究人員在 Login 節點安裝套件、編譯環境或修改程式碼時，所有運算節點會立即看到完全一致的檔案系統與路徑，徹底避免多節點環境版本不一致（Environment Drift）的問題。B、C、D 皆非 The Jail 的定義。"
  },
  {
    "id": "qb_109",
    "mod": "m4",
    "domain": "D3",
    "domainName": "Domain 3: Running Training & Inference Workloads",
    "tag": "D3 · SLURM COMMANDS",
    "q": "An ML engineer has written a multi-node training script 'train_70b.sh' with '#SBATCH' resource directives and wants to submit it asynchronously to the Slurm queue so it continues running even after they disconnect from SSH. Which command should they use?",
    "opts": [
      "sbatch train_70b.sh",
      "sinfo -R",
      "scancel train_70b.sh",
      "squeue --submit"
    ],
    "ans": 0,
    "exp": "正確答案是 A。sbatch 用於將包含 #SBATCH 資源宣告的批次腳本非同步提交至 Slurm 排程佇列，提交後會立即回傳 Job ID，即使使用者登出 SSH 任務仍會在背景自動排隊與執行。B 查看異常節點原因；C 用於取消任務；D 並無 --submit 參數。"
  },
  {
    "id": "qb_110",
    "mod": "m4",
    "domain": "D3",
    "domainName": "Domain 3: Running Training & Inference Workloads",
    "tag": "D3 · SLURM COMMANDS",
    "q": "Inside an 'sbatch' training script on a 4-node Soperator cluster, which Slurm command launches the parallel job steps (e.g., torchrun or an MPI/NCCL binary) simultaneously across all allocated worker nodes?",
    "opts": [
      "kubectl apply",
      "sinfo",
      "scancel",
      "srun"
    ],
    "ans": 3,
    "exp": "正確答案是 D。srun 既可用於申請互動式 GPU Shell（如 srun --gpus=8 --pty bash），也是在 sbatch 批次腳本內部用來跨所有已分配節點同步啟動並行任務步驟（Job Steps）的標準指令，Slurm 會自動注入 SLURM_PROCID、SLURM_NODEID 等分散式環境變數。A、B、C 皆非啟動並行步驟的指令。"
  },
  {
    "id": "qb_111",
    "mod": "m4",
    "domain": "D3",
    "domainName": "Domain 3: Running Training & Inference Workloads",
    "tag": "D3 · SLURM TROUBLESHOOTING",
    "q": "Researchers report that only 14 out of 16 GPU nodes in a Soperator Slurm cluster are accepting jobs. Which Slurm command immediately shows which nodes are drained or down along with the exact reason string attached to each node?",
    "opts": [
      "sbatch --reasons",
      "sinfo -R",
      "scancel --list",
      "squeue --hardware"
    ],
    "ans": 1,
    "exp": "正確答案是 B。sinfo 用於檢視分區與節點總覽，加上 -R（--list-reasons）參數後會專門列出所有處於 down、drain 或 fail 狀態的節點及其精確的故障原因字串（例如 [node_problem] 或 [hardware_problem]）、時間與設定者，是 Slurm 運維排障的第一個指令。A、C、D 皆為無效用法。"
  },
  {
    "id": "qb_112",
    "mod": "m4",
    "domain": "D3",
    "domainName": "Domain 3: Running Training & Inference Workloads",
    "tag": "D3 · SLURM TROUBLESHOOTING",
    "q": "A newly submitted 8-node Slurm job stays in state 'PD' (Pending) for 20 minutes. Running 'squeue -j <job_id>' shows 'NODELIST(REASON)' as '(Resources)'. What does '(Resources)' mean?",
    "opts": [
      "The job's requested nodes/GPUs are valid, and it is simply waiting in the queue for currently running jobs to finish and free up enough capacity",
      "The job script contains a Python syntax error",
      "The Shared Filesystem is corrupted",
      "The user's SSH key has expired"
    ],
    "ans": 0,
    "exp": "正確答案是 A。在 squeue 輸出中，狀態 PD 搭配原因 (Resources) 表示該任務排在佇列首位（或資源請求合法），但叢集目前沒有足夠的閒置節點/GPU，正在等待執行中的任務釋放資源（相較之下，(Priority) 表示前面還有更高優先級的任務在排隊）。B、C、D 皆非 Slurm (Resources) 原因的含義。"
  },
  {
    "id": "qb_113",
    "mod": "m4",
    "domain": "D3",
    "domainName": "Domain 3: Running Training & Inference Workloads",
    "tag": "D3 · SLURM OPERATIONS",
    "q": "An operator needs to inspect detailed metadata of a specific Slurm node (including GRES GPU count, Drain reason, and state flags) or manually resume a repaired node, and also terminate a runaway job ID 4092. Which pair of Slurm commands performs these actions?",
    "opts": [
      "'scontrol show node <node>' / 'scontrol update ...' and 'scancel 4092'",
      "'sinfo delete 4092' and 'srun resume <node>'",
      "'sbatch --kill 4092' and 'squeue --repair <node>'",
      "'nvidia-smi --kill-job 4092' and 'ibstat --resume'"
    ],
    "ans": 0,
    "exp": "正確答案是 A。scontrol 是 Slurm 的核心管理與查詢指令（可用 scontrol show node/job 查看完整屬性，或用 scontrol update 更新節點狀態如 RESUME/DRAIN）；而 scancel <job_id> 則用於終止執行中或排隊中的指定任務。B、C、D 皆為虛構或錯誤指令。"
  },
  {
    "id": "qb_114",
    "mod": "m4",
    "domain": "D3",
    "domainName": "Domain 3: Running Training & Inference Workloads",
    "tag": "D3 · SOPERATOR AUTO-HEALING",
    "q": "During Soperator automated health monitoring, an ActiveCheck detects a suspected anomaly on worker-node-07. In Stage 1 of Soperator's auto-healing workflow, how does Soperator immediately protect production training jobs from landing on this node before replacing it?",
    "opts": [
      "It silently ignores the error until three researchers complain",
      "It immediately deletes the entire SlurmCluster CRD",
      "It marks the node with a '[node_problem]' reason, drains it from general scheduling, and places it in a suspicious reservation for isolated diagnostic verification",
      "It formats the Shared Filesystem jail"
    ],
    "ans": 2,
    "exp": "正確答案是 C。Soperator 的自動修復機制（Auto-healing）採用謹慎的兩階段隔離設計：當主動健康檢查（ActiveCheck）偵測到異常時，第一階段會先將節點標記為 [node_problem]、執行 drain 移出一般排程池，並放入可疑隔離保留區（Suspicious Reservation）進行進一步診斷，避免尚未確認的異常節點繼續破壞其他多節點訓練任務。A、B、D 皆錯誤。"
  },
  {
    "id": "qb_115",
    "mod": "m4",
    "domain": "D3",
    "domainName": "Domain 3: Running Training & Inference Workloads",
    "tag": "D3 · SOPERATOR AUTO-HEALING",
    "q": "Continuing Soperator's auto-healing lifecycle: after worker-node-07 is isolated with '[node_problem]', deeper diagnostic checks confirm a persistent GPU/InfiniBand hardware failure. What happens next?",
    "opts": [
      "Soperator permanently shrinks the cluster size by 1 without ever replacing the node",
      "The node's reason transitions to '[hardware_problem]', triggering Soperator and the underlying MK8s infrastructure to automatically replace the faulty worker node with a healthy one",
      "Soperator automatically lowers the node's GPU count to 0 and returns it to the GPU partition",
      "The Slurm controller shuts down until an admin manually SSHes into the hypervisor"
    ],
    "ans": 1,
    "exp": "正確答案是 B。當隔離診斷確認屬於底層硬體故障時，節點標記會從 [node_problem] 升級為 [hardware_problem]，Soperator 隨即觸發底層 MK8s / 雲端自動化流程將該故障節點汰換並補上全新健康節點，確保百卡/千卡訓練叢集在無人值守下維持高可用性。A、C、D 皆不符合 Soperator 自癒流程。"
  },
  {
    "id": "qb_116",
    "mod": "m4",
    "domain": "D3",
    "domainName": "Domain 3: Running Training & Inference Workloads",
    "tag": "D3 · VLLM INFERENCE",
    "q": "Users of your vLLM-backed LLM API complain that sending long 32K-token documents results in a slow initial wait before the very first word streams back, even though subsequent tokens stream smoothly. Which inference phase and latency metric correspond to this bottleneck?",
    "opts": [
      "The Kubernetes ImagePull phase",
      "The Decode phase (memory-bandwidth-bound token generation), measured by TPOT (Time Per Output Token)",
      "The Object Storage lifecycle expiration phase",
      "The Prefill phase (compute-bound parallel processing of the input prompt), measured by TTFT (Time To First Token)"
    ],
    "ans": 3,
    "exp": "正確答案是 D。LLM 推論分為兩大階段：第一階段 Prefill 會將整段 32K 輸入 Prompt 一次性並行計算注意力並建立初始 KV Cache，屬於高度算力密集（Compute-bound），直接決定 TTFT（Time To First Token，首字延遲）。第二階段 Decode 則是逐字自回歸生成，屬於記憶體頻寬密集（Memory-bandwidth-bound），決定 TPOT（Time Per Output Token）。題目症狀正是長 Prompt 造成的 Prefill / TTFT 瓶頸。"
  },
  {
    "id": "qb_117",
    "mod": "m4",
    "domain": "D3",
    "domainName": "Domain 3: Running Training & Inference Workloads",
    "tag": "D3 · VLLM INFERENCE",
    "q": "In a vLLM serving deployment, users experience fast Time To First Token (TTFT), but the streaming speed of each subsequent generated token (TPOT, Time Per Output Token) is sluggish under high concurrency. What is the fundamental hardware bottleneck during the Decode phase?",
    "opts": [
      "VM boot disk sequential write speed",
      "GPU HBM memory bandwidth (reading model weights and growing KV cache from HBM on every generated token step)",
      "DNS query latency",
      "CPU L1 instruction cache misses"
    ],
    "ans": 1,
    "exp": "正確答案是 B。在 Decode（解碼）階段，每生成一個新 Token 都必須從 HBM 完整讀取一次模型權重與所有並發請求的 KV Cache，運算強度（Arithmetic Intensity）極低，因此根本瓶頸在於 GPU HBM 記憶體頻寬（這也是為什麼高頻寬的 H200 或量化至 FP8 能顯著加速 TPOT）。A、C、D 皆非 Decode 階段的核心瓶頸。"
  },
  {
    "id": "qb_118",
    "mod": "m4",
    "domain": "D3",
    "domainName": "Domain 3: Running Training & Inference Workloads",
    "tag": "D3 · VLLM PAGEDATTENTION",
    "q": "Why does vLLM's PagedAttention allow significantly higher concurrent request throughput on the same GPU HBM compared to naive KV cache allocation?",
    "opts": [
      "It discards the KV cache after every 10 tokens so the model forgets the prompt",
      "It moves all model weights permanently onto Object Storage during inference",
      "It partitions each request's KV cache into fixed-size non-contiguous memory blocks (like OS virtual memory paging), eliminating internal and external memory fragmentation and enabling KV cache sharing for common prefixes",
      "It forces all requests to run on CPU RAM instead of GPU HBM"
    ],
    "ans": 2,
    "exp": "正確答案是 C。傳統推論框架必須為每個請求預先配置一整塊連續的最大長度 KV Cache 顯存，導致高達 60% 至 80% 的顯存因內部/外部碎片化而浪費。vLLM 的 PagedAttention 借鏡作業系統虛擬記憶體分頁（Paging）原理，將 KV Cache 切分為固定大小的非連續區塊按需分配，幾乎消除碎片化並支援 Prefix Caching 共享，讓相同 HBM 能承載數倍的並發批次。A、B、D 皆錯誤。"
  },
  {
    "id": "qb_119",
    "mod": "m4",
    "domain": "D3",
    "domainName": "Domain 3: Running Training & Inference Workloads",
    "tag": "D3 · VLLM CONTINUOUS BATCHING",
    "q": "With static batching, a batch of 16 inference requests must wait until the single longest 4,000-token response finishes before any of the other 15 finished slots can accept new requests. How does vLLM's Continuous Batching eliminate this waste?",
    "opts": [
      "It schedules requests at the iteration (token-step) level: the moment any sequence emits an end-of-sequence token, its slot is immediately freed and a new waiting request is inserted into the active batch",
      "It truncates every user's response at 50 tokens regardless of completion",
      "It processes only 1 request at a time sequentially",
      "It restarts the vLLM pod after every completed request"
    ],
    "ans": 0,
    "exp": "正確答案是 A。靜態批次（Static Batching）會受限於隊頭阻塞（Head-of-Line Blocking），短請求完成後 GPU 槽位被迫空轉等待最長請求結束。vLLM 的連續批次（Continuous Batching / Iteration-level Scheduling）在每個生成步（Iteration）動態調度：只要某個請求輸出 EOS 完成，立即釋放槽位並補進佇列中的新請求，大幅提升 GPU 吞吐量與整體延遲表現。B、C、D 皆不合理。"
  },
  {
    "id": "qb_120",
    "mod": "m4",
    "domain": "D3",
    "domainName": "Domain 3: Running Training & Inference Workloads",
    "tag": "D3 · DATA PIPELINE STORAGE",
    "q": "You are designing the storage topology for a 64-GPU Soperator LLM pretraining pipeline on Nebius. Which combination best pairs Nebius Shared Filesystem and Nebius Object Storage?",
    "opts": [
      "Use Shared Filesystem for the active POSIX environment (The Jail, training scripts, fast active checkpoints) and Object Storage as the durable, cost-effective data lake for raw datasets and long-term checkpoint/model archives",
      "Store 500 TB of raw web-crawl archives exclusively on local NVMe disks and delete Object Storage",
      "Run The Jail directly over HTTP GET requests against Object Storage without POSIX",
      "Attach a single network-ssd boot disk read-write to all 64 worker nodes"
    ],
    "ans": 0,
    "exp": "正確答案是 A。大規模 AI 訓練的黃金分層儲存架構是各司其職：Shared Filesystem 提供低延遲、高並發的 POSIX 共享空間，承載 The Jail 執行環境、訓練程式碼與熱 Checkpoint；Object Storage 則作為海量、高持久且低成本的資料湖，存放原始語料庫與長期歸檔的歷史 Checkpoint/正式模型權重（搭配 Lifecycle 自動清理）。B 會遺失資料；C 缺乏 POSIX 語意；D 會造成區塊磁碟檔案系統損毀。"
  }
];
