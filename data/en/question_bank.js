// Nebius AI CloudOps Engineer (NCO-201) Comprehensive Scenario Question Bank
// 120 production-style English scenario questions with first-principles UK English explanations.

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
    "exp": "The correct answer is C. In a single-node 8-GPU system, if NVLink or NVSwitch is not properly enabled (for example, NCCL P2P is disabled or the driver is misconfigured), inter-GPU communication falls back to the PCIe bus through the host CPU root complex, where bandwidth typically drops to tens of GB/s (roughly 32 to 64 GB/s). Option B (HBM3e) is high-bandwidth memory local to a single GPU die rather than an inter-GPU interconnect; option A (InfiniBand) is an inter-node fabric; option D (NVSwitch) is the SXM crossbar that delivers hundreds of GB/s of bidirectional bandwidth."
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
    "exp": "The correct answer is B. GPU compute kernels execute directly against the GPU's own HBM (High Bandwidth Memory), which is a separate physical memory space from host system DRAM. Unless the framework explicitly enables CPU offloading (such as DeepSpeed ZeRO-Offload) or Unified Memory, exceeding HBM capacity with model weights, gradients, optimiser states, and KV cache immediately triggers a CUDA OOM error. Options A, C, and D misrepresent Linux and NVIDIA Container Toolkit behaviour."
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
    "exp": "The correct answer is D. BF16 (Brain Floating Point 16) preserves the same 8-bit exponent range as FP32, providing a wide dynamic range that greatly reduces gradient overflow and underflow during large language model training without requiring the delicate dynamic loss scaling needed for FP16. Option A describes FP8; option C is the opposite of reality, as BF16 is specifically accelerated by Tensor Cores; option B is unrelated to storage compression."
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
    "exp": "The correct answer is D. Exit code 137 indicates termination by SIGKILL (128 + 9), and 'Memory cgroup out of memory' in dmesg confirms that the container exceeded its Kubernetes host RAM memory limit (for instance, due to too many DataLoader workers preloading data) and was killed by the Linux kernel OOM killer. Option A (GPU HBM exhaustion) raises a PyTorch RuntimeError: CUDA out of memory rather than triggering the host cgroup OOM killer; options B and C do not produce this kernel message."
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
    "exp": "The correct answer is A. OpenSSH enables StrictModes by default to prevent other local users from tampering with public keys and planting backdoors. It requires ~/.ssh to have 0700 permissions and ~/.ssh/authorized_keys to have 0600 permissions, never group- or world-writable (such as 0666). Option B is wrong because the file should be owned by the login user; option C is unrelated to SSH public key paths; option D is wrong because 0666 grants read and write access to everyone rather than blocking reads."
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
    "exp": "The correct answer is C. Local filesystems such as ext4 and XFS assume exclusive single-kernel ownership of on-disk metadata (inodes, superblocks) and the kernel page cache. Mounting the same raw block volume read-write on two VMs simultaneously without distributed locking causes unsynchronised caches and immediate metadata corruption. Concurrent multi-node read-write access requires a POSIX shared filesystem (such as Nebius Shared Filesystem, NFS, or Lustre). Options A, B, and D are incorrect."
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
    "exp": "The correct answer is D. A /22 subnet provides 2^(32-22) = 1,024 IP addresses. After deducting cloud-reserved addresses (network, gateway, DNS, and broadcast, typically 4 to 5 addresses), over 1,015 usable addresses remain, making /22 the smallest CIDR block that satisfies the 1,000-VM requirement. Option A (/23) has only 512 addresses; option C (/24) has only 256; option B (/21) is large enough but not the smallest."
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
    "exp": "The correct answer is A. RDMA (Remote Direct Memory Access, combined with GPUDirect RDMA) allows network adapters (HCAs) to read and write remote GPU memory directly, bypassing the host OS kernel TCP/IP stack and CPU memory copies to achieve microsecond-level latency and very high throughput. Options B and C would add substantial CPU and latency overhead; option D is wrong because cluster management and control planes still rely on standard VPC IP networking."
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
    "exp": "The correct answer is C. A DaemonSet guarantees that exactly one pod runs on every matching worker node (according to nodeSelector, affinity, and tolerations), automatically deploying to newly scaled nodes and cleaning up removed nodes. This makes it ideal for the NVIDIA GPU Device Plugin, DCGM Exporter, and log collectors. StatefulSets manage stateful applications; ReplicaSets maintain a fixed total replica count rather than one per node; CronJobs run scheduled batch tasks."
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
    "exp": "The correct answer is C. Taints and Tolerations are the standard Kubernetes mechanism for repelling unwanted workloads. Applying a NoSchedule taint to GPU nodes (for example, nvidia.com/gpu=present:NoSchedule) ensures that only pods declaring a matching toleration can be scheduled there. Using nodeSelector alone does not stop untargeted CPU pods from landing on idle GPU nodes. Options A, B, and D do not control scheduling isolation."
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
    "exp": "The correct answer is A. While a pod is Pending, its containers have not started yet, so kubectl logs (B) and kubectl exec (C) will fail or return nothing. Running kubectl describe pod reveals the Events section at the bottom, showing the scheduler's exact failure reason (such as Insufficient nvidia.com/gpu, untolerated taint, or an unbound PVC). Option D (restarting the Deployment) does not fix unmet scheduling constraints."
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
    "exp": "The correct answer is A. iostat -xz 1 prints per-device extended I/O statistics every second, including read/write throughput, IOPS, average queue size (aqu-sz), average wait latency (await), and device utilisation (%util), making it the standard tool for diagnosing storage I/O bottlenecks. Option B (ibstat) inspects InfiniBand HCA state; option C (free -h) checks host memory; option D checks loaded kernel modules."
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
    "exp": "The correct answer is D. Each H200 GPU provides 141 GB of HBM3e and 4.8 TB/s of memory bandwidth, compared with 80 GB of HBM3 and 3.35 TB/s on H100. Across an 8-GPU node, total GPU memory increases from 640 GB to 1,128 GB, accommodating much larger 128K-context KV caches and higher decode-phase (memory-bandwidth-bound) throughput without incurring cross-node inference latency. Options A, B, and C are untrue."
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
    "exp": "The correct answer is B. The NVIDIA L40S (48 GB GDDR6) is designed for small-to-medium inference, vision fine-tuning, synthetic data, and 3D rendering, offering strong cost efficiency without paying for flagship SXM/InfiniBand fabrics. Options A and C (8x B200 / H200) are massively over-provisioned for this profile; option D lacks a GPU and cannot run model inference or fine-tuning effectively."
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
    "exp": "The correct answer is B. Nebius compute and GPU quotas are enforced per region (and per project/tenant scope), so a 64-GPU H100 quota approved in eu-north1 cannot be consumed in eu-west1. The team must request a separate quota allocation for the target region. Options A, C, and D do not explain the quota error."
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
    "exp": "The correct answer is D. In Nebius Compute VMs, reserved system usernames such as root and admin should not be used for custom cloud-init login accounts, as system restrictions or permission conflicts can prevent SSH login. The right approach is to configure a non-reserved username (such as ubuntu or a custom engineer username) with ssh_authorized_keys in cloud-init. Options A, B, and C are incorrect."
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
    "exp": "The correct answer is D. cloud-init relies on the #cloud-config magic header on line 1 to identify a declarative configuration file. Without that header, cloud-init ignores the YAML directives, so none of the specified users, ssh_authorized_keys, or packages are applied, leading to a common SSH lockout trap. Options A, B, and C do not occur."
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
    "exp": "The correct answer is C. The first health check on a newly provisioned GPU node is running nvidia-smi to verify that all 8 GPUs are recognised by the driver with normal temperature and power readings, and that the Volatile Uncorr. ECC column is 0 (any non-zero value indicates uncorrectable double-bit ECC memory errors and signals a hardware fault). Options A, B, and D do not verify GPU hardware or ECC health."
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
    "exp": "The correct answer is C. Nebius local NVMe disks are ephemeral, unencrypted high-speed scratch storage that do not persist across VM lifecycle events. Stopping, deleting, or host-rescheduling the VM permanently wipes all data on local NVMe. Durable data must be stored on network block disks, Shared Filesystem, or Object Storage. Options A, B, and D are false."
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
    "exp": "The correct answer is A. network-ssd-io-m3 combines high-IOPS SSD performance with 3x synchronous mirrored replication, meeting both high-throughput I/O and strict hardware fault-tolerance requirements. Option B (network-ssd-nonreplicated) offers high performance but zero redundancy, so a single underlying disk failure loses data; option C (local NVMe) is ephemeral and non-redundant; option D (Object Storage) is not block storage."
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
    "exp": "The correct answer is D. network-ssd-nonreplicated has zero underlying storage redundancy, but costs less than network-ssd-io-m3 while delivering higher throughput and IOPS than standard network-ssd. It is therefore suitable only for reproducible scratch data or workloads that already replicate data at the application layer (such as distributed databases or caches). Options A and B require high durability and redundancy; option C requires a POSIX shared filesystem rather than a block disk."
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
    "exp": "The correct answer is C. Nebius Shared Filesystem provides a standard POSIX filesystem that multiple nodes can mount and read/write concurrently, purpose-built for shared code, Python environments, datasets, and intermediate checkpoints. Option B fails because block volumes cannot be mounted read-write on multiple VMs simultaneously without filesystem corruption; option A (local NVMe) is isolated per node; option D (cloned boot disks) does not synchronise live writes across nodes."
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
    "exp": "The correct answer is A. Nebius Object Storage supports S3-compatible Lifecycle rules that automatically expire objects matching specific prefixes (such as checkpoints/intermediate/) after 30 days, eliminating manual cleanup scripts while preserving release/ models indefinitely. Options B, C, and D are ineffective or counterproductive (option C would drastically increase storage costs)."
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
    "exp": "The correct answer is D. A VM's OS boot disk must reside on network-backed block storage (such as network-ssd) so that the operating system and configuration persist across stop/start cycles and underlying host maintenance rescheduling. Local NVMe is ephemeral and cannot serve as a durable boot volume. Options A, B, and C are incorrect statements."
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
    "exp": "The correct answer is D. In Nebius VPC, VMs in private subnets without public IPs can still reach outbound internet endpoints (for package downloads or container image pulls) through the default VPC egress NAT pool, provided routing and Security Groups permit outbound traffic, without exposing the VM to inbound public internet scans. Options A, B, and C are incorrect."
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
    "exp": "The correct answer is D. A core Nebius VPC routing rule is that intra-network (local VPC) routing takes precedence and cannot be overridden by custom static routes, preserving direct internal reachability for platform and cluster traffic. Traffic inspection across boundaries must be designed across separate networks or enforced via host firewalls and Security Groups. Options A, B, and C are false."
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
    "exp": "The correct answer is A. The default VPC egress NAT pool is a shared address pool and does not guarantee a single fixed source IP. When an external partner requires IP allowlisting, you must assign a dedicated static public IP (or route through a controlled fixed-egress NAT node). Options B and D do not fix the outbound IP; option C opens an inbound rule to 0.0.0.0/0, creating a security risk."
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
    "exp": "The correct answer is A. Nebius Security Groups are stateful firewalls: once an inbound connection matches an allow rule and is established, the corresponding return traffic is permitted automatically without needing explicit outbound rules for ephemeral high ports. Option B describes a stateless ACL; options C and D are unrelated."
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
    "exp": "The correct answer is C. This is a key Nebius NCO-201 architectural constraint: InfiniBand GPU Cluster membership governs physical rack and non-blocking fabric placement, so it is a creation-time-only property for VMs and MK8s Node Groups. Existing standalone VMs cannot be attached or moved into a GPU Cluster, even after stopping them; they must be recreated inside the GPU Cluster. Options A, B, and D are not possible."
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
    "exp": "The correct answer is D. ibstat and ibv_devinfo directly display each InfiniBand HCA port's operational State (expected: Active), Physical state (expected: LinkUp), and link rate (such as 400 Gb/s NDR). Option B (nvidia-smi topo -m) shows intra-node NVLink/PCIe topology and NIC affinity rather than InfiniBand fabric link state; options A and C inspect block devices and Kubernetes PVCs."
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
    "exp": "The correct answer is A. all_reduce_perf from nccl-tests (typically launched across nodes with mpirun or srun) directly measures end-to-end GPU-to-GPU algorithmic bandwidth (algbw) and bus bandwidth (busbw) over NVLink and InfiniBand GPUDirect RDMA, making it the gold-standard acceptance benchmark for AI training clusters. Option B (fio) tests storage; option C (iperf3) tests Ethernet TCP rather than InfiniBand RDMA; option D stresses CPUs only."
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
    "exp": "The correct answer is A. When NCCL_DEBUG=INFO logs 'NET/Socket' instead of 'NET/IB', NCCL could not access InfiniBand RDMA devices (for example, /dev/infiniband was not mounted, Network Operator RDMA resources were not requested, or NCCL environment variables were misconfigured) and silently fell back to standard Ethernet TCP sockets, causing multi-node bandwidth to collapse. Options B, C, and D are incorrect."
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
    "exp": "The correct answer is C. Running 'nebius mk8s cluster get-credentials --id <cluster-id> --external' (or --internal from inside the VPC) writes the MK8s API server endpoint, CA certificate, and Nebius IAM authentication plugin into ~/.kube/config so kubectl can connect immediately. Option B is for SSH access to VMs; options A and D are invalid commands."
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
    "exp": "The correct answer is B. Applying a NoSchedule taint via --template-taints when creating an MK8s GPU Node Group ensures that CoreDNS, monitoring agents, and general CPU microservices are not scheduled onto expensive GPU nodes. This prevents resource waste and stops stray CPU pods from blocking Cluster Autoscaler scale-down of idle GPU nodes. Options A, C, and D are not functions of taints."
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
    "exp": "The correct answer is C. Kubernetes Cluster Autoscaler does not scale on CPU or GPU utilisation percentages; it watches for Pending pods marked Unschedulable due to insufficient resources and provisions nodes from a Node Group whose template capacity, labels, and taints satisfy those pods (including scaling from 0). Option B describes HPA logic; options A and D are not how Cluster Autoscaler works."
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
    "exp": "The correct answer is D. Before scaling down a node, Cluster Autoscaler checks for pods that cannot be safely evicted (such as non-DaemonSet pods using local emptyDir storage without safe-to-evict annotations, or pods constrained by a PDB). The clean, permanent fix is to enforce a GPU node taint via --template-taints so non-GPU pods land only on CPU node groups, and reschedule the stray CPU pod off the GPU node. Options A, B, and C either waste money or fail to address the root cause."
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
    "exp": "The correct answer is C. Each component has a distinct role in an MK8s AI cluster: the NVIDIA GPU Operator manages GPU drivers, Container Toolkit, Device Plugin, and DCGM telemetry; the NVIDIA Network Operator configures InfiniBand/OFED drivers and RDMA device plugins so pods can request RDMA resources; and the Nebius CSI Driver dynamically provisions and attaches Nebius block volumes and Shared Filesystems via PVCs and StorageClasses. Options A, B, and D confuse these responsibilities."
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
    "exp": "The correct answer is B. A node that is Ready with nvidia.com/gpu: 0 in Allocatable means kubelet has not received GPU resource registrations from the NVIDIA device plugin. Inspect the NVIDIA GPU Operator DaemonSet pods on that node (such as nvidia-device-plugin, nvidia-driver, and validator) for driver load failures or ImagePullBackOff errors. Options A, C, and D do not affect GPU resource registration with kubelet."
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
    "exp": "The correct answer is A. A 403 Forbidden error indicates that authentication succeeded but authorisation failed, typically because the MK8s node group's Service Account (or the pod's imagePullSecret) lacks viewer/pull Access Permits on the target Nebius Container Registry or project. Options B, C, and D are false."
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
    "exp": "The correct answer is C. ReadWriteMany (RWX) allows multiple pods across multiple nodes to mount the same PVC concurrently in read-write mode, backed by Nebius Shared Filesystem. Option A (RWO) allows read-write mounting on only a single node (block storage); option B (RWOP) restricts read-write access to a single pod; option D is not a valid Kubernetes accessMode."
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
    "exp": "The correct answer is A. NVIDIA B200 (Blackwell) improves over H100 (Hopper) with substantially larger HBM3e capacity (180+ GB per GPU) and bandwidth, higher-bandwidth next-generation NVLink, and native FP4 Transformer Engine acceleration for frontier-scale training and inference. Option B is wrong because 1,000-GPU multi-node training still depends on high-speed InfiniBand; options C and D violate fundamental hardware and OS principles."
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
    "exp": "The correct answer is C. Object Storage excels at high-throughput sequential reads and writes of large objects, but incurs high per-request latency when reading millions of tiny files randomly. The proper solution is to introduce a high-throughput caching layer (or stage/stream sharded tar, WebDataset, or Parquet archives onto local NVMe or Shared Filesystem) to absorb repeated random reads. Option B wastes compute and slows training; options A and D do not improve read latency."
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
    "exp": "The correct answer is A. With native VPC pod IP allocation, 200 nodes running up to 64 pods each require 12,800 pod IPs alone (at least a /18 range), and subnet CIDRs are difficult to resize without disruption once created. Sizing subnets and secondary CIDR ranges generously up front prevents IP exhaustion from blocking future autoscaling. Option B creates severe security and cost issues; options C and D break cluster networking or exhaust IPs immediately."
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
    "exp": "The correct answer is D. Defence in depth and least-privilege networking place inference nodes in a private subnet with no public IPs and restrict Security Group inbound rules on TCP port 8000 exclusively to the API gateway subnet (10.10.1.0/24). Option B relies on obscurity rather than security; option C leaves port 8000 open to the entire internet at the network layer; option A blocks unrelated outbound traffic."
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
    "exp": "The correct answer is C. Healthy host ibstat output confirms the underlying InfiniBand hardware and host drivers are ready, but Kubernetes containers run in isolated namespaces and cannot see host RDMA devices by default. You must deploy the NVIDIA Network Operator (providing the RDMA device plugin) and request the corresponding RDMA extended resource in the pod's resources.limits so /dev/infiniband is exposed inside the container. Options A, B, and D are unrelated."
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
    "exp": "The correct answer is B. Containers default to a 64 MB /dev/shm (POSIX shared memory) mount, which PyTorch DataLoader multiprocessing and intra-node NCCL shared-memory communication quickly exhaust, triggering SIGBUS (Bus error). Mounting a memory-backed emptyDir volume (medium: Memory) at /dev/shm with an adequate sizeLimit (for example, 64Gi) resolves this cleanly. Options A, C, and D do not increase /dev/shm."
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
    "exp": "The correct answer is B. A newly attached secondary cloud block disk is presented as an unformatted, unmounted raw block device, so it does not appear in df -h. You must identify it with lsblk, create a filesystem (mkfs.ext4 or mkfs.xfs), mount it to a directory, and add a UUID-based entry to /etc/fstab (using nofail so the VM still boots if the disk is later detached). Options A, C, and D are incorrect."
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
    "exp": "The correct answer is B. AI training and inference container images commonly exceed 10 to 20 GB. Hosting the Container Registry in the same region as the MK8s GPU cluster uses fast intra-region networking to minimise cold-start image pull times during autoscaling and avoids cross-region transfer latency and overhead. Options A, C, and D are false."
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
    "exp": "The correct answer is D. Passing --internal configures kubeconfig to target the MK8s control plane's private VPC endpoint, ensuring that CI/CD runners or bastion hosts inside the same VPC communicate with the Kubernetes API over internal networking without traversing the public internet. Option B (--external) uses the public endpoint; options A and C are invalid commands."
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
    "exp": "The correct answer is B. nvidia-smi topo -m prints the intra-node affinity matrix across all GPUs and NIC/InfiniBand HCAs, clearly showing whether GPUs communicate over NVLink/NVSwitch (such as NV18) and which NICs and CPU NUMA nodes are closest (PIX/PXB) to each GPU. Options A, C, and D do not display hardware topology."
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
    "exp": "The correct answer is A. The recommended Nebius CLI practice is to create a dedicated CLI profile per project with 'nebius profile create' and always confirm the active context with 'nebius profile current' before running mutating or destructive commands, preventing accidental production deletions. Option B increases the risk of hitting production by mistake; options C and D are unsafe practices."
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
    "exp": "The correct answer is C. terraform plan refreshes live cloud resource state and compares it against your HCL code and Terraform state in a read-only pass, displaying all configuration drift and proposed changes without modifying any resources. Option B applies changes immediately; option A destroys resources; option D removes tracking from state without fixing drift."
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
    "exp": "The correct answer is D. Storing local terraform.tfstate in Git and running concurrent laptop applies creates race conditions that corrupt state and produce duplicate resources. The proper architecture uses a shared Remote State backend (such as Nebius Object Storage S3 backend) with State Locking enabled, combined with a serialised CI/CD pipeline so only one apply runs at a time and secrets are never committed to Git. Options A, B, and C worsen operational risk."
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
    "exp": "The correct answer is B. After updating provider version constraints, you must run 'terraform init -upgrade' to download the matching provider plugin versions and update the .terraform.lock.hcl dependency lock file. Options A, C, and D cannot initialise or upgrade Terraform providers."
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
    "exp": "The correct answer is D. The Nebius Solutions Library provides officially maintained Terraform reference architectures for MK8s, Soperator, observability stacks, and AI workloads, accelerating deployment while embedding best practices for InfiniBand, IAM, and storage mounts. Options B and C are error-prone and hard to reproduce; option A (AWS CloudFormation) is incompatible with Nebius."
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
    "exp": "The correct answer is C. Using the 'nebius maintenance' CLI (or Console), operators can inspect scheduled maintenance events and reschedule them within the permitted window to occur after the 72-hour training job finishes or reaches a safe checkpoint, minimising disruption. Option B interrupts training immediately; option A cannot stop host-level hypervisor maintenance; option D cannot prevent a host reboot."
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
    "exp": "The correct answer is D. The standard graceful Kubernetes node maintenance sequence is: cordon the node to block new pods, drain existing workloads (with --ignore-daemonsets and --delete-emptydir-data as appropriate), perform maintenance, validate node and GPU health (such as nvidia-smi), and finally uncordon the node to restore scheduling. Option B loses node state and disrupts pods; option C reverses cordon and uncordon; option A is an ungraceful outage."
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
    "exp": "The correct answer is A. NVIDIA Xid 31 (GPU memory page fault / MMU Fault) and Xid 13 (Graphics Engine Exception) are predominantly caused by application or custom CUDA/Triton kernel bugs such as out-of-bounds tensor indexing or invalid pointers, rather than failed GPU hardware. Because other pods run cleanly on the same GPU, the issue should be routed to the ML team for debugging rather than hardware replacement. Option B corresponds to Xid 79; option D corresponds to Xid 48; option C is unrelated."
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
    "exp": "The correct answer is A. Xid 79 (GPU has fallen off the bus) is a severe hardware, power, or PCIe bus failure indicating that the OS has lost communication with the GPU. Immediately cordon and drain the node to stop new jobs from failing on it, capture diagnostics (dmesg and nvidia-bug-report.sh), and replace the node or escalate a hardware ticket to Nebius Support. Options B, C, and D cannot recover a lost PCIe device."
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
    "exp": "The correct answer is D. Xid 48 indicates an uncorrectable Double-Bit ECC error in GPU HBM, and Xid 64 indicates Row Remapping Failure (spare memory rows are exhausted or remapping failed). Together they signal physical HBM degradation requiring immediate node isolation (cordon and drain), replacement, and escalation to Nebius Support. Options A, B, and C are unrelated to hardware ECC faults."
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
    "exp": "The correct answer is D. Xid 13 (Graphics Engine Exception), like Xid 31, is typically a software or kernel-induced fault. Because standard PyTorch workloads run cleanly on the same GPU and the fault only appears with one researcher's custom Triton kernel, the evidence points squarely to a workload bug rather than a hardware defect. Options A, B, and C are disproportionate and misdirected."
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
    "exp": "The correct answer is A. High FB_USED (92%) shows the model weights and states remain loaded in HBM, while GPU_UTIL oscillating sharply between 5% and 95% is the classic signature of GPU starvation: GPUs finish a compute step and stall waiting for data loading (storage I/O or CPU preprocessing), synchronous checkpoints, or inter-node NCCL barriers. Option B (thermal throttling) manifests in reduced SM clocks and high temperatures rather than periodic drops to 5%; options C and D are implausible."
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
    "exp": "The correct answer is B. DCGM_FI_DEV_XID_ERRORS exports NVIDIA Xid error codes directly to Prometheus, enabling precise Alertmanager rules and automated node-isolation triggers for fatal hardware faults such as Xid 48, 63, 64, and 79. Option A tracks memory copy utilisation; option C tracks free framebuffer memory; option D tracks power draw."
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
    "exp": "The correct answer is A. The telemetry cleanly isolates the bottleneck: healthy ibstat output rules out InfiniBand congestion, whereas iostat showing 100% %util and >450 ms await on the checkpoint volume proves that synchronous checkpoint writes are saturating storage I/O and stalling all GPUs. Switching to asynchronous checkpointing (staging to host RAM before background flushing) or a higher-throughput storage tier resolves the stall. Options B, C, and D contradict the evidence."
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
    "exp": "The correct answer is C. A sound observability architecture separates the three pillars: Metrics (DCGM/Prometheus) capture low-overhead continuous time-series trends and utilisation dashboards; Centralised Logs preserve full stack traces, kernel dmesg output, and audit trails for deep root-cause debugging; and Alerts fire only on actionable, high-signal failures (such as Xid 48/79, InfiniBand link down, or node NotReady) to avoid alert fatigue. Option B causes severe alert fatigue; option A does not scale; option D causes Prometheus high-cardinality memory exhaustion."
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
    "exp": "The correct answer is B. DCGM_FI_DEV_MEM_COPY_UTIL measures HBM memory bandwidth utilisation. During autoregressive LLM decoding, generating each token requires streaming the entire model weights and KV cache from HBM for relatively little arithmetic, making it memory-bandwidth bound. High memory copy utilisation alongside modest SM compute utilisation (30%) is expected behaviour here. Options A, C, and D are misdiagnoses."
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
    "exp": "The correct answer is C. Distinguishing host RAM OOM from GPU HBM OOM is an essential CloudOps triage skill. Kubernetes OOMKilled with exit code 137 means Pod A exceeded its host RAM cgroup limit (fix by tuning DataLoader workers or raising memory limits), whereas torch.cuda.OutOfMemoryError with exit code 1 means Pod B exhausted GPU HBM (fix by lowering batch size, enabling gradient checkpointing, or adjusting parallelism). Options A, B, and D confuse the two."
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
    "exp": "The correct answer is C. An NCCL Watchdog timeout means all ranks stalled at a collective barrier waiting on one or more ranks. Inspecting NCCL_DEBUG=INFO logs shows the active transport and stalled rank, while checking ibstat and per-node DCGM GPU_UTIL/Xid metrics quickly identifies whether an InfiniBand link dropped, a node fell back to TCP, or a single straggler node hung on an Xid error or data loader stall. Option B is destructive guesswork; option A is unrelated; option D merely hides the hang."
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
    "exp": "The correct answer is A. Persistent Xid 48/79 hardware faults surviving reboot and InfiniBand switch/link-layer failures (Physical State: Polling/Disabled) sit on the provider side of the Shared Responsibility boundary. Customers cannot repair physical GPUs or switches and must isolate the node and escalate to Nebius Support. Options B, C, and D are customer application or Kubernetes configuration errors that should be fixed internally."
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
    "exp": "The correct answer is B. Providing the Tenant/Project ID, VM/Node ID, exact UTC timestamps, relevant dmesg Xid lines, and the output of nvidia-bug-report.sh allows Nebius infrastructure engineers to pinpoint the exact physical host and GPU serial number rapidly. Option C violates security policy (never share private keys or API tokens); options A and D do not assist hardware diagnostics."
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
    "exp": "The correct answer is B. A PodDisruptionBudget (PDB) protects service availability during voluntary disruptions like node drains by enforcing a minimum replica count (for example, minAvailable: 1 when only 1 replica exists). Check the affected workload and, if needed, temporarily scale up a replacement replica on another healthy node before completing the drain. Options A, C, and D are incorrect."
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
    "exp": "The correct answer is B. Adding 'lifecycle { prevent_destroy = true }' to critical stateful resources (such as dataset buckets or Shared Filesystems) causes Terraform to reject any plan that would destroy or force-replace them, and separating stateful storage into its own Terraform state/workspace isolates blast radius from ephemeral compute lifecycles. Options A, C, and D dramatically increase data-loss risk."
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
    "exp": "The correct answer is C. CI/CD pipelines must never authenticate with a human engineer's interactive browser profile: interactive tokens expire and break overnight jobs, human accounts carry overly broad privileges, pipelines fail when the employee leaves, and audit logs cannot distinguish automated runs from manual actions. Use a least-privilege Service Account, ideally via Workload Identity Federation (OIDC) or an authorised key. Options A, B, and D are false."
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
    "exp": "The correct answer is D. Brief dips below 50% GPU utilisation are normal during epoch boundaries, evaluation steps, and checkpointing. Paging on-call engineers for 30-second dips causes severe alert fatigue. Track utilisation trends on dashboards/SLOs (or alert only on sustained idleness during active jobs) and reserve paging alerts for actionable failures such as Xid 48/79, NotReady nodes, or storage exhaustion. Options A, B, and C are poor operational practices."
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
    "exp": "The correct answer is D. When emergency incident response creates configuration drift, blindly running terraform apply risks re-breaking the service, while abandoning IaC destroys governance. The right workflow is to review the manual change with the on-call engineer and, if still required, codify it in Terraform HCL through a reviewed Pull Request so code remains the single source of truth with zero unintended diff. Options A, B, and C are poor practices."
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
    "exp": "The correct answer is B. Uncordoning a node without post-maintenance validation risks creating a 'blackhole node' (missing a GPU, broken InfiniBand link, or missing mount) that repeatedly pulls in and crashes distributed training jobs. Always verify all expected GPUs and 0 Volatile Uncorr. ECC in nvidia-smi, Active/LinkUp InfiniBand ports in ibstat, healthy Shared Filesystem mounts, and running GPU/Network Operator DaemonSets before uncordoning. Option A is insufficient; options C and D are destructive."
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
    "exp": "The correct answer is D. Xid 63 records that the GPU detected an uncorrectable memory cell and scheduled a row-remap pending a GPU reset/reboot. The right operational response is to drain the node cleanly, reset or reboot so row remapping takes effect, and replace or escalate the node if Xid 64 (row remapping failure, indicating exhausted spare rows) appears or errors persist. Options A, B, and C do not describe Xid 63."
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
    "exp": "The correct answer is A. dcgmi diag (particularly Level 2 or Level 3 active diagnostics) stress-tests GPU HBM, PCIe/NVLink bandwidth, thermals, power, and compute across all nodes before a long multi-week run, proactively catching silent hardware defects ('lemons') before they abort training hours later. Options B, C, and D are not GPU hardware diagnostic utilities."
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
    "exp": "The correct answer is C. In the Nebius resource hierarchy, Tenant, Project, and Region bindings are immutable after creation. You cannot move an existing Project to another Region or Tenant; you must create a new Project in the target Region/Tenant, provision infrastructure via IaC, and migrate workloads and data. Options A, B, and D are not supported."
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
    "exp": "The correct answer is B. To prevent accidental loss of production assets, Nebius enforces that a Project must be completely empty before deletion: every child resource inside it (VMs, disks, MK8s clusters, Object Storage buckets, VPC networks, and so on) must be deleted first. Option A reverses the hierarchy and is destructive; options C and D are not deletion preconditions."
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
    "exp": "The correct answer is B. Nebius IAM best practice is to grant Access Permits to role-based IAM Groups rather than directly to individual users. Managing access via group membership keeps least-privilege permissions consistent across onboarding, role changes, and offboarding, and simplifies compliance auditing. Option A violates least privilege; option C destroys accountability and auditability; option D cannot replace identity authorisation."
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
    "exp": "The correct answer is A. The Viewer role provides strictly read-only visibility over resource inventory and configuration, matching an auditor's least-privilege requirements without allowing resource mutations or IAM changes. Editor allows creating and modifying resources; Owner/Admin grants full control including IAM and deletion; Nebius IAM does not use a Linux Root role."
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
    "exp": "The correct answer is D. Workloads and microservices should authenticate using a dedicated Service Account granted least-privilege read-only access to the specific Object Storage bucket, containing blast radius if the service is compromised. Options B and C violate basic security principles; option A exposes proprietary model weights to the public internet."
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
    "exp": "The correct answer is C. Authorised Public Keys use asymmetric cryptography: only the RSA/ECDSA public key is uploaded to the Service Account in Nebius. The private key never crosses the network; instead, the client signs a short-lived JWT locally and exchanges it with Nebius IAM for a temporary IAM token. Options A, B, and D are incorrect."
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
    "exp": "The correct answer is B. When a legacy tool requires S3 Access Key ID / Secret Access Key authentication, create a dedicated Service Account with least-privilege read access to the dataset bucket, issue Static S3 Keys for it, store them in a secret manager (such as Nebius SecretStash), and enforce periodic rotation. Option A leaks private data; option C creates a severe credential-leak and over-privilege risk; option D breaks transport encryption."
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
    "exp": "The correct answer is C. Workload Identity Federation eliminates static secrets through OIDC trust: GitHub Actions mints a short-lived OIDC JWT per workflow run, and Nebius STS validates the signature and claims (such as repository and branch) before exchanging it for a scoped, short-lived Nebius IAM token (up to 12 hours). Zero long-lived credentials are stored in GitHub. Options A, B, and D are false."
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
    "exp": "The correct answer is B. SAML 2.0 SSO federation links Nebius Tenant authentication to the enterprise IdP (such as Okta or Microsoft Entra ID), enforcing centralised MFA and password policies while ensuring that disabling a departing employee's IdP account immediately revokes their cloud sign-in access. Options A, C, and D do not provide centralised lifecycle management or instant offboarding revocation."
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
    "exp": "The correct answer is B. Envelope Encryption is the standard KMS pattern for large data: KMS APIs are built for small key payloads, so the application generates a local Data Encryption Key (DEK) to encrypt the 500 GB dataset at full local speed, and calls Nebius KMS only to encrypt (wrap) the tiny DEK with a hardware-protected Key Encryption Key (KEK), storing the wrapped DEK alongside the ciphertext. Options A, C, and D are incorrect."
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
    "exp": "The correct answer is A. Rotating a KMS symmetric key creates a new primary version (version 2) used automatically for all new encryptions, while retaining version 1 in KMS to decrypt existing ciphertexts (which include key-version metadata). This enables zero-downtime rotation without losing historical data. Options B, C, and D do not reflect how KMS rotation works."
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
    "exp": "The correct answer is D. Nebius SecretStash (formerly MysteryBox) is the native secrets management service for securely storing, versioning, auditing, and IAM-gating sensitive credentials such as API tokens and database passwords instead of hardcoding them in Git. Option B stores container images; option C is shared file storage; option A manages network routing."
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
    "exp": "The correct answer is B. In GitOps and MK8s environments, deploying External Secrets Operator (ESO) with the Nebius SecretStash provider lets Git hold only non-sensitive ExternalSecret manifests while ESO authenticates via a scoped Service Account to fetch and sync secret values into native Kubernetes Secrets automatically. Option A is not possible; option C is unsafe because Base64 is encoding, not encryption; option D cannot support dynamic secret rotation."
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
    "exp": "The correct answer is C. Encryption at rest protects against physical drive theft, improper disk disposal, and unauthorised raw-media access. However, any principal with IAM read permission receives transparently decrypted plaintext through the API. Encryption at rest and IAM access control are complementary security layers, not substitutes. Options A, B, and D are false."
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
    "exp": "The correct answer is C. Under the Shared Responsibility Model, Nebius is responsible for security OF the cloud (physical data centres, GPU hardware, hypervisor, and underlying network fabric), while the customer is responsible for security IN the cloud (guest OS patching, SSH keys, IAM policies, Security Group rules, and application data). Options A, B, and D invert or distort these boundaries."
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
    "exp": "The correct answer is B. Audit Logs in Nebius Manage record all control-plane API activity, including the caller's identity (user or Service Account), action (Delete), target resource ID, source IP, and exact timestamp, serving as the authoritative source for security forensics and change tracking. Options A, C, and D do not log cloud API deletions."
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
    "exp": "The correct answer is C. Separating Research and Production Inference into distinct Nebius Projects under the same Tenant provides the cleanest governance boundary: it delivers exact per-project cost attribution in Nebius Manage billing while also isolating IAM permissions, quotas, and blast radius. Options A, B, and D do not follow enterprise FinOps practice."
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
    "exp": "The correct answer is C. Stopping a development GPU VM is an effective FinOps lever because expensive GPU and vCPU compute billing halts immediately. However, attached persistent network block disks (boot/data) and static public IPs continue to be billed, and any data on ephemeral local NVMe scratch disks is wiped upon stop. Options A, B, and D contain factual errors."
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
    "exp": "The correct answer is A. Nebius supports exporting billing data in the open FOCUS (FinOps Open Cost and Usage Specification) format to a dedicated Object Storage bucket for multi-cloud BI ingestion. Granting the BI pipeline a dedicated read-only Service Account scoped strictly to that bucket upholds least privilege. Options B and D introduce severe security risks; option C is manual and error-prone."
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
    "exp": "The correct answer is D. Separating production inference from experimental sandboxes across distinct Nebius Projects and VPCs contains blast radius: an accidental terraform destroy, overly broad IAM change, or compromised container in the sandbox cannot directly reach production networks or resources. Options A, B, and C are untrue."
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
    "exp": "The correct answer is B. Automated scanners harvest credentials pushed to public GitHub repositories within seconds. The immediate priority is revoking/deleting the exposed Static S3 Key in Nebius IAM (deleting the Git commit alone does not invalidate a copied key), followed by inspecting Audit Logs and bucket access logs for unauthorised access, issuing a replacement credential (or migrating to short-lived tokens/WIF), and scrubbing Git history. Options A, C, and D leave the compromised key active."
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
    "exp": "The correct answer is C. Tensor Parallelism (TP) splits matrix multiplications within every transformer layer across GPUs and requires frequent, latency-sensitive all-reduce synchronisations during both forward and backward passes. Keeping TP within a single node (TP <= 8 on an 8-GPU node) keeps this traffic on intra-node NVLink/NVSwitch (~900 GB/s), whereas spanning TP across nodes over slower inter-node links severely degrades throughput; inter-node scaling should use Data Parallelism (DP/FSDP) or Pipeline Parallelism (PP). Options A, B, and D are incorrect."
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
    "exp": "The correct answer is B. Data Parallelism (DP, along with memory-optimised sharded variants FSDP and ZeRO) distributes different data batches across nodes and synchronises gradients (or all-gather/reduce-scatter parameters) over InfiniBand during backpropagation, allowing communication to overlap effectively with computation across nodes. Options A, C, and D are not inter-node distributed parallelism dimensions."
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
    "exp": "The correct answer is D. Pipeline Parallelism (PP) partitions model layers across nodes with low point-to-point activation traffic, but introduces pipeline bubbles (idle GPU time while pipeline stages fill and drain). Splitting each global batch into many micro-batches and using schedules such as 1F1B (One Forward One Backward) minimises this bubble overhead. Options A, B, and C are unrelated."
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
    "exp": "The correct answer is D. For a single researcher needing a 3-day interactive environment to experiment with a 7B model and debug custom CUDA kernels over VS Code Remote SSH, a standalone Nebius GPU VM is the fastest, simplest choice with zero Kubernetes or Slurm control-plane overhead, and can be stopped or deleted immediately afterwards. Options A and C are over-engineered; option B (Serverless Token API) cannot compile or debug custom CUDA kernels."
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
    "exp": "The correct answer is A. A production inference platform combining vLLM GPU replicas, an API gateway, Redis rate-limiting, Prometheus monitoring, rolling zero-downtime deployments, and HTTP-driven autoscaling (HPA + Cluster Autoscaler) maps directly to Nebius Managed Kubernetes (MK8s). Option B lacks automated scaling and service orchestration; option C (Slurm) targets batch HPC training rather than online microservice routing; option D cannot run GPU inference."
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
    "exp": "The correct answer is B. Nebius Soperator runs Slurm natively on Nebius MK8s, pairing familiar HPC job queues, gang scheduling, priority fair-share, and sbatch/srun workflows with Kubernetes Operator-driven automated hardware health checks and node auto-healing, making it purpose-built for multi-week 32-to-128-node pretraining. Options A, C, and D are unsuitable for large multi-node pretraining."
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
    "exp": "The correct answer is D. For bursty, low-volume traffic using standard open-weights models with no dedicated GPU infrastructure engineers, Nebius Serverless / Token API (pay-per-token managed inference) eliminates both 24/7 idle GPU costs and cluster operations overhead. Options A, B, and C incur high fixed GPU costs and unnecessary operational complexity."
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
    "exp": "The correct answer is B. Soperator follows the Kubernetes Operator pattern, representing cluster topology, worker pools, and automated GPU/InfiniBand health checks declaratively via CRDs (such as SlurmCluster, NodeSet, and ActiveCheck) that the Soperator controller continuously reconciles. Option A violates immutable infrastructure principles; options C and D do not exist in this architecture."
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
    "exp": "The correct answer is A. In Soperator, 'The Jail' is a shared POSIX root filesystem mounted across login, controller, and all worker pods. Packages, compiled environments, scripts, and home directories updated from the login node appear identically across every compute node, eliminating multi-node environment drift. Options B, C, and D do not describe The Jail."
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
    "exp": "The correct answer is A. sbatch submits a batch script containing #SBATCH resource directives asynchronously to the Slurm queue and returns a Job ID immediately, allowing the job to queue and execute after the user disconnects from SSH. Option B (sinfo -R) lists node failure reasons; option C cancels jobs; option D is not a valid squeue flag."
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
    "exp": "The correct answer is D. srun is used both to request interactive GPU shells and inside sbatch scripts to launch parallel job steps (such as torchrun or MPI/NCCL binaries) simultaneously across all allocated worker nodes, automatically injecting distributed variables like SLURM_PROCID and SLURM_NODEID. Options A, B, and C do not launch parallel Slurm job steps."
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
    "exp": "The correct answer is B. sinfo summarises partition and node states, and adding -R (--list-reasons) specifically lists every down, drained, or failed node together with its attached reason string (such as [node_problem] or [hardware_problem]), timestamp, and setter, making it the first troubleshooting command in Slurm operations. Options A, C, and D are invalid."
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
    "exp": "The correct answer is A. In squeue output, state PD (Pending) with reason (Resources) means the job's resource request is valid and it is ready to run, but the cluster currently lacks enough free nodes/GPUs and the job is waiting for running jobs to complete and release capacity (whereas (Priority) means higher-priority jobs are ahead of it). Options B, C, and D are not what (Resources) signifies."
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
    "exp": "The correct answer is A. scontrol is Slurm's primary administrative inspection and control tool (for example, 'scontrol show node <node>' to view GRES GPU counts and drain reasons, or 'scontrol update ...' to resume/drain a node), while 'scancel 4092' terminates a running or queued job by ID. Options B, C, and D are fabricated or invalid commands."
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
    "exp": "The correct answer is C. Soperator's auto-healing uses a two-stage isolation workflow: when an ActiveCheck flags an anomaly in Stage 1, Soperator marks the node with '[node_problem]', drains it from general scheduling, and places it into a suspicious reservation for isolated diagnostic verification so an unverified faulty node cannot crash other multi-node jobs. Options A, B, and D are incorrect."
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
    "exp": "The correct answer is B. Once isolated diagnostics confirm a persistent underlying GPU or InfiniBand hardware failure, Soperator transitions the node reason from '[node_problem]' to '[hardware_problem]', triggering Soperator and the underlying MK8s infrastructure to replace the faulty worker node automatically with a healthy one to maintain high availability at scale. Options A, C, and D do not match Soperator's auto-healing lifecycle."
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
    "exp": "The correct answer is D. LLM inference has two distinct phases: the Prefill phase processes the entire 32K-token input prompt in parallel to compute initial attention and build the KV cache, which is compute-bound and determines TTFT (Time To First Token). The Decode phase generates output tokens autoregressively, which is memory-bandwidth-bound and determines TPOT. Slow initial response on long prompts points directly to Prefill / TTFT. Options A, B, and C do not match this symptom."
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
    "exp": "The correct answer is B. During the Decode phase, generating every new token requires reading all model weights and the growing KV cache for all concurrent requests from GPU HBM with very low arithmetic intensity, making GPU HBM memory bandwidth the fundamental hardware bottleneck (which is why higher-bandwidth H200 GPUs or FP8 quantisation significantly improve TPOT). Options A, C, and D are not the Decode bottleneck."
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
    "exp": "The correct answer is C. Naive KV cache allocators reserve contiguous maximum-length HBM blocks per request, wasting 60% to 80% of memory through internal and external fragmentation. Inspired by OS virtual memory paging, vLLM's PagedAttention divides each request's KV cache into fixed-size non-contiguous blocks allocated on demand, nearly eliminating fragmentation and enabling prefix KV cache sharing across requests to multiply concurrent batch capacity. Options A, B, and D are incorrect."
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
    "exp": "The correct answer is A. Static batching suffers from head-of-line blocking because finished slots sit idle waiting for the longest response in the batch. vLLM's Continuous Batching (iteration-level scheduling) schedules at every token step: as soon as any sequence emits an end-of-sequence token, its slot is freed immediately and a queued request joins the active batch, maximising GPU throughput and lowering tail latency. Options B, C, and D are unreasonable."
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
    "exp": "The correct answer is A. The optimal tiered storage topology for large-scale Soperator pretraining assigns each service to its strength: Nebius Shared Filesystem hosts the active POSIX environment (The Jail, training scripts, and fast active checkpoints), while Nebius Object Storage acts as the durable, cost-effective data lake for raw datasets and long-term checkpoint/model archives (paired with Lifecycle policies). Option B loses data on stop/reschedule; option C lacks POSIX semantics; option D corrupts block filesystems."
  }
];
