window.COURSE_MODULES = window.COURSE_MODULES || {};
window.COURSE_MODULES.m1 = {
  id: "m1",
  title: "Module 1: Setting up & Operating GPU Clusters",
  weight: "Domain 2 · ~35%",
  summary: "Master the core infrastructure and GPU cluster operations of Nebius AI Cloud: from Compute Instance lifecycles, storage selection (Block Storage, Local NVMe, Shared Filesystem, S3), VPC and Egress NAT networking, and InfiniBand high-speed fabric constraints, to Managed Kubernetes (MK8s), GPU and Network Operators, and the Day-1 cluster health acceptance runbook.",
  lessons: [
    {
      id: "m1_l1",
      num: "1.1",
      title: "GPU Compute Instances: Full Lifecycle, cloud-init & Quotas",
      estMinutes: 25,
      vizId: "vm_sim",
      firstPrincipleHook: "A cloud GPU VM is beyond an oversized standard computer. It is a high-density compute unit bound by physical rack topology, regional quotas, and a strict billing state machine. Understanding Platforms, Presets, cloud-init, and state transitions helps you avoid 80% of boot failures and billing surprises.",
      sections: [
        {
          heading: "1. Platforms & Presets: Why You Cannot Mix GPUs and CPUs Freely",
          bodyHtml: `<p>In traditional general-purpose clouds, engineers are used to adjusting vCPU and RAM ratios freely. In Nebius AI Cloud, however, GPU nodes use a two-tier model of <strong>Platform (hardware platform) + Preset (fixed resource specification)</strong>. This comes from physical hardware topology: each SXM GPU (such as H100, H200, or B200) is tied to specific CPU sockets and system memory through a fixed number of PCIe lanes and NUMA nodes. Splitting resources in arbitrary ratios causes cross-NUMA memory access latency to spike, which slows down data loading pipelines (DataLoaders).</p>
<div class="table-wrap"><table class="spec-table">
<thead><tr><th>Platform ID</th><th>GPU Model &amp; Interconnect</th><th>Typical Presets</th><th>Best Use Cases</th></tr></thead>
<tbody>
<tr><td><code>gpu-h100-sxm</code></td><td>NVIDIA H100 80GB SXM5 (NVLink)</td><td><code>1gpu-16vcpu-200gb</code>, <code>8gpu-128vcpu-1600gb</code></td><td>Medium-to-large model fine-tuning, distributed training, high-throughput inference</td></tr>
<tr><td><code>gpu-h200-sxm</code></td><td>NVIDIA H200 141GB HBM3e (NVLink)</td><td><code>1gpu-16vcpu-200gb</code>, <code>8gpu-128vcpu-1600gb</code></td><td>Very large LLM training and high-memory-bandwidth inference (fewer tensor-parallel splits)</td></tr>
<tr><td><code>gpu-b200-sxm</code></td><td>NVIDIA B200 180GB HBM3e (NVLink)</td><td><code>8gpu-160vcpu-1792gb</code> (full-node preset)</td><td>Frontier foundation model pre-training and maximum-throughput FP4/FP8 inference</td></tr>
<tr><td><code>gpu-l40s-a</code> / <code>d</code></td><td>NVIDIA L40S 48GB PCIe</td><td><code>1gpu-8vcpu-32gb</code>, <code>4gpu-32vcpu-128gb</code></td><td>Inference serving, vision and image generation, lightweight fine-tuning, dev/test</td></tr>
<tr><td><code>cpu-d3</code> / <code>cpu-e2</code></td><td>CPU-only (Intel / AMD)</td><td><code>4vcpu-16gb</code>, <code>16vcpu-64gb</code>, etc.</td><td>K8s System Node Groups, bastion hosts, NAT Gateways, data pre-processing</td></tr>
</tbody></table></div>
<p><strong>Core principle:</strong> Choose a <code>1gpu</code> preset for single-card development and testing. Once you need multi-node InfiniBand training, you must select a full <code>8gpu</code> whole-node preset, because physical InfiniBand host channel adapters (HCAs) and the full NVSwitch topology are only exposed on whole-node allocations.</p>`
        },
        {
          heading: "2. Per-Region Hardware Availability & Quotas",
          bodyHtml: `<p>The first obstacle beginners hit is usually not a syntax error, but a <code>ResourceExhausted</code> or <code>Quota exceeded</code> error when creating a GPU instance. GPU supply in Nebius is constrained at two levels:</p>
<ul>
  <li><strong>Regional hardware availability:</strong> Different regions (such as <code>eu-north1</code>, <code>eu-west1</code>, and <code>us-central1</code>) house different hardware generations. The newest platforms (such as B200 or certain H200 configurations) may only be available in specific regions. If you query a region where that hardware is not deployed, the platform will not appear in the list.</li>
  <li><strong>Quotas:</strong> Quotas are tracked independently per <strong>Tenant / Project and Region</strong>, covering total GPU count, vCPU, RAM, disk capacity, and Public IPs. New accounts typically start with a default quota of 0 or a very low limit for high-end GPUs to prevent accidental overspending or abuse from compromised credentials.</li>
</ul>
<div class="callout cyan"><strong>Standard operating procedure:</strong> Before planning a cluster, always use the CLI to check which Platforms and Presets are actually available in your target region. Then check the <strong>Quotas</strong> page in the Console and submit a Quota Increase Request early if your allowance is too low.</div>`
        },
        {
          heading: "3. Boot Disk Rules & cloud-init SSH Key Injection",
          bodyHtml: `<p>When creating a Nebius Compute Instance, two foundational rules always apply:</p>
<ol>
  <li><strong>The Boot Disk is always Network Block Storage:</strong> The operating system boot disk is always created on persistent network storage (such as <code>network-ssd</code>), never on Local NVMe. Nebius provides Ubuntu AI/ML image families with pre-installed NVIDIA drivers and CUDA, which greatly reduces the risk of broken manual driver builds.</li>
  <li><strong>cloud-init handles first-boot configuration and SSH authentication:</strong> Nebius disables SSH password login by default. You must inject your locally generated SSH <strong>Public Key</strong> (<code>id_ed25519.pub</code> or <code>id_rsa.pub</code>) via <code>cloud-init</code> <code>user-data</code> at VM creation time.</li>
</ol>
<div class="callout red"><strong>High-frequency exam trap (Reserved Usernames):</strong> In the <code>cloud-init</code> <code>users</code> block, <strong>using <code>root</code> or <code>admin</code> as a custom username is strictly forbidden</strong>. The system will reject it or leave login configuration broken. Use a standard name (such as <code>ubuntu</code>, <code>mlops</code>, or a personal handle) with <code>sudo: ALL=(ALL) NOPASSWD:ALL</code>. Also, if you forget to include an SSH Public Key when creating a VM, the VM will still boot and incur charges, but you will not be able to SSH into it directly.</div>
<div class="terminal"><span class="t-dim"># Example cloud-init user-data (cloud-init.yaml)</span>
#cloud-config
users:
  - name: mlops
    sudo: ALL=(ALL) NOPASSWD:ALL
    shell: /bin/bash
    ssh_authorized_keys:
      - ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIExamplePublicKeyHere... mlops@workstation</div>`
        },
        {
          heading: "4. VM Lifecycle State Machine: Billing, Disk & Local NVMe Impact Matrix",
          bodyHtml: `<p>Many engineers assume that running <code>sudo shutdown -h now</code> inside Linux and stopping a VM from the cloud control plane do the same thing. In a GPU cloud, that assumption leads to costly billing surprises or data loss. Know the exact difference between these four states and actions:</p>
<div class="table-wrap"><table class="spec-table">
<thead><tr><th>Action / State</th><th>GPU / vCPU / RAM Billing</th><th>Network Disk (incl. Boot Disk)</th><th>Local NVMe Data</th><th>Private IP / Public IP</th></tr></thead>
<tbody>
<tr><td><strong>Running</strong></td><td>Billed continuously (per second / hour)</td><td>Billed continuously; data preserved</td><td>Normal read/write</td><td>Preserved</td></tr>
<tr><td><strong>OS Reboot (<code>sudo reboot</code>)</strong></td><td><strong>Still billed</strong> (physical host not released)</td><td>Preserved</td><td><strong>Preserved</strong> (VM stays on the same host)</td><td>Preserved</td></tr>
<tr><td><strong>Stop (<code>instance stop</code>)</strong></td><td><strong>Billing stops</strong> (physical GPU released)</td><td><strong>Still billed</strong>; data preserved</td><td><strong>Permanently WIPED</strong></td><td>Private IP preserved; dynamic Public IP may be released, static Allocation preserved</td></tr>
<tr><td><strong>Delete (<code>instance delete</code>)</strong></td><td>Billing stops</td><td>Preserved or deleted depending on <code>auto-delete</code> setting</td><td><strong>Permanently WIPED</strong></td><td>Released (except standalone Allocations)</td></tr>
</tbody></table></div>
<p><strong>First-principles explanation:</strong> When you <strong>Stop</strong> a VM, the Nebius scheduler reclaims your dedicated physical H100/H200 GPUs and allocates them to other customers. On the next Start, your VM is placed on a different physical host. Because Local NVMe is physically attached to the old host, its data is wiped completely, whereas Network Block Storage is independent of the host and reattaches to the new machine.</p>`
        },
        {
          heading: "5. Nebius CLI Practice & First-Minute Verification After Login",
          bodyHtml: `<p>Use the <code>nebius</code> CLI to inspect available platforms, create and manage a GPU VM, and run the first mandatory health check after logging in:</p>
<div class="terminal"><span class="t-dim"># 1. List available GPU platforms and presets in your project's region</span>
<span class="t-cyan">$</span> nebius compute platform list --parent-id &lt;project-id&gt;
<span class="t-cyan">$</span> nebius compute platform get-by-name --parent-id &lt;project-id&gt; --name gpu-h100-sxm

<span class="t-dim"># 2. Create a Boot Disk using a CUDA-enabled Ubuntu image family</span>
<span class="t-cyan">$</span> nebius compute disk create \
  --parent-id &lt;project-id&gt; \
  --name gpu-vm-boot \
  --type network_ssd \
  --size-gibibytes 100 \
  --source-image-family-image-family ubuntu22.04-cuda12

<span class="t-dim"># 3. Create a GPU Compute Instance and inject cloud-init</span>
<span class="t-cyan">$</span> nebius compute instance create \
  --parent-id &lt;project-id&gt; \
  --name train-dev-01 \
  --resources-platform gpu-h100-sxm \
  --resources-preset 1gpu-16vcpu-200gb \
  --boot-disk-attach-mode read_write \
  --boot-disk-existing-disk-id &lt;boot-disk-id&gt; \
  --cloud-init-user-data "$(cat cloud-init.yaml)"

<span class="t-dim"># 4. Stop dev GPU VMs outside working hours to save cost, then start again next day</span>
<span class="t-cyan">$</span> nebius compute instance stop --id &lt;instance-id&gt;
<span class="t-cyan">$</span> nebius compute instance start --id &lt;instance-id&gt;

<span class="t-dim"># 5. First mandatory command after SSH login: verify GPU and driver health</span>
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
        "Using root or admin as the username in cloud-init: both are reserved names in Nebius and cause creation failure or broken SSH authentication.",
        "Assuming Stop preserves Local NVMe data: only an OS Reboot keeps Local NVMe intact; Stop, Delete, or a Host Reschedule wipes Local NVMe completely.",
        "Forgetting that Network Disks continue to incur charges while a VM is Stopped: Stop only halts compute billing (GPU, vCPU, RAM), while persistent disks and static Public IPs are still billed.",
        "Blaming CLI syntax first when high-end GPU creation fails: on Quota exceeded or missing presets, check regional hardware availability and Project quotas first."
      ],
      keyTakeaways: [
        "GPU Compute uses fixed-ratio Platform + Preset bundles to match physical PCIe, NUMA, and NVLink topology.",
        "The Boot Disk is always persistent Network Block Storage and can never be placed on Local NVMe.",
        "SSH access relies on injecting a Public Key via cloud-init (never root or admin), and the first command on a new GPU VM is always nvidia-smi.",
        "Stop development GPU VMs outside working hours to stop compute billing, and never store important data on Local NVMe."
      ]
    },
    {
      id: "m1_l2",
      num: "1.2",
      title: "Block Storage (Disks) & Local NVMe Deep Dive",
      estMinutes: 25,
      vizId: "storage_viz",
      firstPrincipleHook: "Storage selection is a physical trade-off between durability, throughput/IOPS performance, and cost. Writing checkpoints to the wrong disk type can leave 8 H100 GPUs idling on I/O, or wipe out days of training after a single host restart.",
      sections: [
        {
          heading: "1. Full Comparison of the Four Block Storage Types",
          bodyHtml: `<p>In Nebius AI Cloud, block devices attached to a single VM fall into three network disk types and one physical local disk type. Their underlying replication mechanisms are completely different:</p>
<div class="table-wrap"><table class="spec-table">
<thead><tr><th>Disk Type</th><th>Underlying Architecture &amp; Redundancy</th><th>IOPS / Throughput</th><th>Durability &amp; Encryption</th><th>Best Use Cases</th></tr></thead>
<tbody>
<tr><td><code>network-ssd</code></td><td>Distributed network SSD with standard multi-replica redundancy</td><td>Balanced and consistent</td><td>High durability; survives independently of the VM; encrypted at rest by default</td><td>OS Boot Disks, general application data, development volumes</td></tr>
<tr><td><code>network-ssd-nonreplicated</code></td><td>Network SSD with <strong>zero redundancy</strong> (no cross-node replication)</td><td>High throughput, low write latency, lower unit cost</td><td><strong>A single hardware failure causes permanent data loss</strong>; independent of VM lifecycle</td><td>Scratch datasets rebuildable from Object Storage, distributed systems with their own replication layer (e.g., distributed caches)</td></tr>
<tr><td><code>network-ssd-io-m3</code></td><td>Network SSD with <strong>3x synchronous mirrored replicas</strong></td><td>Very high IOPS and very low latency</td><td>Very high durability and fault tolerance; encrypted at rest by default</td><td>Critical production databases, high-concurrency metadata, high-frequency checkpoints that cannot be lost</td></tr>
<tr><td><code>local</code> (Local NVMe)</td><td>Physical NVMe SSDs plugged directly into the host's PCIe slots</td><td>Highest local throughput and lowest microsecond latency (can be striped with RAID 0)</td><td><strong>Ephemeral</strong>: survives OS Reboot, but <strong>wiped immediately on Stop, Delete, or Host Reschedule</strong>; <strong>unencrypted</strong> by default in Nebius</td><td>Training scratch cache, data pre-processing staging, intermediate files that can be recomputed at any time</td></tr>
</tbody></table></div>
<div class="callout red"><strong>Critical security and fault-tolerance reminders:</strong>
1) Although <code>network-ssd-nonreplicated</code> is a network disk (so stopping a VM does not automatically wipe it), it has <strong>zero underlying replica redundancy</strong>. If the underlying storage hardware fails, the data cannot be recovered.<br>
2) <strong>Local NVMe</strong> capacity is fixed by the GPU Preset (it cannot be resized independently), and Nebius does not encrypt it at rest by default. If compliance requires encryption, you must configure LUKS inside the guest OS.</div>`
        },
        {
          heading: "2. Detaching & Migrating a Network Disk Across VMs (VM-A to VM-B)",
          bodyHtml: `<p>Because Network Disks are first-class cloud resources independent of any VM, you can detach a disk from a faulty or older VM-A and attach it to a new VM-B without copying terabytes of data over the network.</p>
<p><strong>Standard 5-step safe migration procedure (do not skip any step):</strong></p>
<ol>
  <li><strong>Flush and unmount inside VM-A:</strong> Stop processes using the disk, then run <code>sync</code> and <code>sudo umount /mnt/data</code>. Force-detaching from the control plane while mounted risks corrupting filesystem metadata (the journal).</li>
  <li><strong>Detach the disk from VM-A:</strong> Use the Console or <code>nebius compute instance update</code> to remove the secondary disk attachment.</li>
  <li><strong>Attach to VM-B:</strong> Attach the same Disk ID to VM-B in <code>read_write</code> (or <code>read_only</code>) mode. Both VMs must be in the same Project and Region.</li>
  <li><strong>Confirm the device name on VM-B:</strong> Run <code>lsblk</code> to identify the newly attached device (for example, <code>/dev/vdb</code>).</li>
  <li><strong>Mount directly without reformatting:</strong> Run <code>sudo mount /dev/vdb /mnt/data</code>. <strong>Never run <code>mkfs</code> on a disk that already contains data!</strong></li>
</ol>`
        },
        {
          heading: "3. Linux Formatting, Mounting & Safe /etc/fstab Configuration",
          bodyHtml: `<p>A brand-new Network Disk or freshly booted Local NVMe starts as a raw block device. In Linux, always verify whether a filesystem already exists before formatting and mounting:</p>
<div class="terminal"><span class="t-dim"># 1. Inspect all block devices and current mount points</span>
<span class="t-cyan">$</span> lsblk -f
NAME    FSTYPE  FSVER LABEL UUID                                 MOUNTPOINTS
vda
└─vda1  ext4    1.0         a1b2c3d4-...                         /
vdb                                                              <span class="t-gold"># Brand-new unformatted network disk</span>
nvme0n1                                                          <span class="t-gold"># Local NVMe drive</span>

<span class="t-dim"># 2. Confirm /dev/vdb has no existing filesystem ("data" means empty)</span>
<span class="t-cyan">$</span> sudo file -s /dev/vdb
/dev/vdb: data

<span class="t-dim"># 3. Format as ext4 (or mkfs.xfs for large-file high throughput) and mount</span>
<span class="t-cyan">$</span> sudo mkfs.ext4 -m 0 -E lazy_itable_init=0 /dev/vdb
<span class="t-cyan">$</span> sudo mkdir -p /mnt/data
<span class="t-cyan">$</span> sudo mount -o discard,defaults /dev/vdb /mnt/data

<span class="t-dim"># 4. Get the UUID and add to /etc/fstab (always include nofail to prevent boot hangs if detached)</span>
<span class="t-cyan">$</span> sudo blkid /dev/vdb
/dev/vdb: UUID="9f8e7d6c-5b4a-3210-fedc-ba9876543210" TYPE="ext4"
<span class="t-cyan">$</span> echo 'UUID=9f8e7d6c-5b4a-3210-fedc-ba9876543210 /mnt/data ext4 discard,defaults,nofail 0 2' | sudo tee -a /etc/fstab
<span class="t-cyan">$</span> sudo mount -a</div>
<div class="callout cyan"><strong>Why use UUID and <code>nofail</code>?</strong> Linux device paths (<code>/dev/vdb</code>, <code>/dev/vdc</code>) can change across reboots or when disks are reordered, whereas a UUID always identifies the exact volume. Adding <code>nofail</code> ensures that if the disk is later detached, the VM will not drop into Emergency Mode on boot and lock you out of SSH.</div>`
        },
        {
          heading: "4. Striping Multiple Local NVMe Drives with RAID 0",
          bodyHtml: `<p>On full-node 8x H100 or H200 presets, the physical host typically includes several high-speed Local NVMe drives (such as multiple 3.84TB NVMe SSDs). Mounting them individually limits a workload to a single drive's bandwidth. AI training engineers commonly use Linux <code>mdadm</code> to combine all Local NVMe drives into a <strong>RAID 0 (striped)</strong> array, scaling total capacity and sequential throughput linearly to tens of GB/s:</p>
<div class="terminal"><span class="t-dim"># Combine 4 Local NVMe drives into a RAID 0 array /dev/md0</span>
<span class="t-cyan">$</span> sudo mdadm --create --verbose /dev/md0 --level=0 --raid-devices=4 \
  /dev/nvme0n1 /dev/nvme1n1 /dev/nvme2n1 /dev/nvme3n1
<span class="t-cyan">$</span> sudo mkfs.xfs /dev/md0
<span class="t-cyan">$</span> sudo mkdir -p /mnt/local-scratch
<span class="t-cyan">$</span> sudo mount /dev/md0 /mnt/local-scratch</div>
<p><strong>Note:</strong> RAID 0 provides zero fault tolerance, and Local NVMe itself is wiped on VM Stop or Host Reschedule. Therefore, RAID 0 setup commands belong in a startup script (or a Kubernetes DaemonSet / InitContainer) and should only be used for rebuildable scratch space.</p>`
        },
        {
          heading: "5. CLI Disk Management, Online Resizing & Snapshots",
          bodyHtml: `<p>Before system upgrades or major experiments, create point-in-time backups with Snapshots, and use the CLI to provision or expand Network Disks:</p>
<div class="terminal"><span class="t-dim"># Create a 2TB high-IOPS 3x mirrored disk (network_ssd_io_m3)</span>
<span class="t-cyan">$</span> nebius compute disk create \
  --parent-id &lt;project-id&gt; \
  --name prod-db-disk \
  --type network_ssd_io_m3 \
  --size-gibibytes 2048

<span class="t-dim"># List all disks and attachment states in the project</span>
<span class="t-cyan">$</span> nebius compute disk list --parent-id &lt;project-id&gt;

<span class="t-dim"># Expand a disk online (must then run resize2fs or xfs_growfs inside Linux)</span>
<span class="t-cyan">$</span> nebius compute disk update --id &lt;disk-id&gt; --size-gibibytes 4096

<span class="t-dim"># Create a disk snapshot for backup or cloning a new disk</span>
<span class="t-cyan">$</span> nebius compute disk-snapshot create \
  --parent-id &lt;project-id&gt; \
  --name pre-upgrade-snap \
  --source-disk-id &lt;disk-id&gt;</div>`
        }
      ],
      examTraps: [
        "Assuming network-ssd-nonreplicated has redundancy: it is a network disk, not a replicated disk. It has zero underlying redundancy, and hardware failure causes permanent data loss.",
        "Storing valuable model weights or databases on Local NVMe: any VM Stop, Delete, or Host Reschedule immediately wipes Local NVMe.",
        "Force-detaching a network disk from the control plane without running umount in Linux first, or accidentally running mkfs after attaching it to VM-B and overwriting existing data.",
        "Assuming expanding a cloud disk automatically enlarges the Linux filesystem: you must run growpart (if partitioned) and resize2fs or xfs_growfs inside the OS to use the new space."
      ],
      keyTakeaways: [
        "Use network-ssd for standard persistent disks, network-ssd-nonreplicated for rebuildable high-throughput low-cost scratch storage, and 3x mirrored network-ssd-io-m3 for critical high-IOPS workloads.",
        "Local NVMe delivers the highest performance but is ephemeral and unencrypted by default, making it ideal for single-node scratch caches (especially in RAID 0).",
        "Network Disks exist independently of VMs and can be migrated safely across VMs using umount -> Detach -> Attach -> mount.",
        "Always use UUID and the nofail option in /etc/fstab so a detached disk never blocks VM boot."
      ]
    },
    {
      id: "m1_l3",
      num: "1.3",
      title: "Shared Filesystems & Object Storage (S3) in Practice",
      estMinutes: 25,
      vizId: null,
      firstPrincipleHook: "Single-host Block Storage cannot let multiple GPU nodes read and write the same folder at once without corrupting the filesystem immediately. Distributed AI training needs two complementary shared layers: a Shared Filesystem for concurrent POSIX access, and Object Storage (S3) for petabyte-scale, low-cost durable storage.",
      sections: [
        {
          heading: "1. Shared Filesystem (Filestore): Multi-Node Concurrent POSIX Access",
          bodyHtml: `<p>Why can you not mount the same <code>network-ssd</code> in Read-Write mode on 8 GPU VMs at the same time? Standard local filesystems (such as ext4 and XFS) assume a single OS kernel manages page cache and inode locking; concurrent writes from multiple hosts corrupt the filesystem immediately. To solve multi-node sharing, Nebius provides a managed <strong>Shared Filesystem (Compute Filesystem)</strong>:</p>
<ul>
  <li><strong>Standard POSIX semantics:</strong> Supports directory trees, file locking, permissions, and random read/write access. It works transparently with PyTorch, Slurm, and existing training scripts without code changes.</li>
  <li><strong>Multi-host concurrency (ReadWriteMany, RWX):</strong> Can be mounted simultaneously on dozens or hundreds of Compute VMs and Kubernetes Pods, allowing every worker node to read the same code, configs, and datasets while writing distributed checkpoints to a shared location.</li>
  <li><strong>Elastic capacity and performance:</strong> Available in SSD and HDD tiers, scaling capacity and throughput to project needs while remaining independent of individual VM lifecycles.</li>
</ul>`
        },
        {
          heading: "2. Creating & Mounting a Shared Filesystem on Compute VMs (virtiofs / NFS)",
          bodyHtml: `<p>On Nebius Compute VMs, Shared Filesystems are mapped directly into guest instances via the paravirtualised <strong><code>virtiofs</code></strong> protocol, which avoids multiple layers of TCP encapsulation overhead compared with traditional network NFS and delivers lower latency. NFS mode remains available for cross-network or external mount scenarios.</p>
<div class="terminal"><span class="t-dim"># 1. Create a 10TB SSD Shared Filesystem using the Nebius CLI</span>
<span class="t-cyan">$</span> nebius compute filesystem create \
  --parent-id &lt;project-id&gt; \
  --name shared-training-fs \
  --type network_ssd \
  --size-gibibytes 10240

<span class="t-dim"># 2. Attach the filesystem when creating/updating a VM with a device-name (mount tag, e.g. shared-fs)</span>
<span class="t-cyan">$</span> nebius compute filesystem list --parent-id &lt;project-id&gt;

<span class="t-dim"># 3. Log in to each GPU VM and mount via virtiofs at /mnt/shared</span>
<span class="t-cyan">$</span> sudo mkdir -p /mnt/shared
<span class="t-cyan">$</span> sudo mount -t virtiofs shared-fs /mnt/shared

<span class="t-dim"># 4. Add to /etc/fstab so it remounts automatically on reboot</span>
<span class="t-cyan">$</span> echo 'shared-fs /mnt/shared virtiofs defaults,nofail 0 0' | sudo tee -a /etc/fstab</div>`
        },
        {
          heading: "3. Kubernetes Integration: CSI Driver, PVCs & Solutions Library",
          bodyHtml: `<p>In Managed Kubernetes (MK8s), you do not need to run <code>mount -t virtiofs</code> manually on every worker node. Nebius provides a dedicated <strong>Shared Filesystem CSI Driver</strong> so containerised workloads can request multi-Pod shared storage through a standard Kubernetes <code>PersistentVolumeClaim (PVC)</code>:</p>
<ul>
  <li><strong>Access mode:</strong> Declare <code>ReadWriteMany (RWX)</code> so multiple training Pods spread across different GPU nodes can read and write the same checkpoint directory simultaneously.</li>
  <li><strong>Nebius Solutions Library automation:</strong> When deploying ML clusters using official Terraform blueprints (such as Slurm-on-K8s or the MK8s AI stack), simply set <strong><code>enable_filestore = true</code></strong> in <code>terraform.tfvars</code>. Terraform automatically provisions the underlying Shared Filesystem, installs the CSI Driver, and creates the matching StorageClass and PVC.</li>
</ul>
<div class="terminal"><span class="t-dim"># Example Kubernetes ReadWriteMany (RWX) PVC</span>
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
          heading: "4. Object Storage (S3-Compatible): Multipart, Lifecycle & Advanced Tools",
          bodyHtml: `<p>Once datasets reach tens of terabytes or petabytes (such as raw pre-training corpora, historical model archives, or inference logs), storing them on Block Storage or a Shared Filesystem becomes too expensive. <strong>Nebius Object Storage</strong> provides fully Amazon S3-compatible object storage with very high durability, a flat namespace (Bucket + Object Key Prefix), and the lowest per-GB cost.</p>
<ul>
  <li><strong>Multipart Upload:</strong> For large checkpoints or dataset shards over 100 MB, always use Multipart Upload to upload chunks in parallel, support resumable transfers, and exceed single-request size limits. <strong>Cost trap:</strong> If a multipart upload fails partway through and is never cleaned up, the leftover Incomplete Multipart Parts continue to incur storage charges!</li>
  <li><strong>Storage Classes &amp; Lifecycle Policies:</strong> Use lifecycle rules to automatically transition older model weights (e.g., after 30 days) to lower-cost Cold Storage, delete expired experimental artefacts after 90 days, and automatically abort incomplete Multipart Uploads after 7 days.</li>
  <li><strong>Nebius storage ecosystem tools:</strong>
    <ul>
      <li><code>nebius storage bucket</code>: Create and manage buckets, access controls, versioning, and lifecycle rules.</li>
      <li><code>nebius storage inventory</code>: Generate scheduled object inventory reports for huge buckets without running slow, expensive full <code>ListObjects</code> scans.</li>
      <li><code>nebius storage smart-cache</code>: Deploy a smart caching layer close to the GPU cluster to speed up repeated reads of Object Storage training data and reduce latency.</li>
      <li><code>nebius storage transfer</code>: Run managed high-speed pipelines to migrate data from AWS S3, GCS, or other S3 endpoints into Nebius Object Storage.</li>
    </ul>
  </li>
</ul>
<div class="terminal"><span class="t-dim"># Create a bucket and inspect transfer jobs with the Nebius CLI</span>
<span class="t-cyan">$</span> nebius storage bucket create --parent-id &lt;project-id&gt; --name ml-datasets-prod
<span class="t-cyan">$</span> nebius storage bucket list --parent-id &lt;project-id&gt;
<span class="t-cyan">$</span> nebius storage transfer list --parent-id &lt;project-id&gt;

<span class="t-dim"># Upload a large checkpoint using standard AWS CLI against the Nebius S3 endpoint</span>
<span class="t-cyan">$</span> aws s3 cp ./checkpoint.safetensors s3://ml-datasets-prod/runs/v1/ \
  --endpoint-url https://storage.eu-north1.nebius.cloud</div>`
        },
        {
          heading: "5. Complete Storage Selection Decision Matrix (Core NCO-201 Exam Topic)",
          bodyHtml: `<p>Exam questions frequently describe a specific AI workload and ask for the most suitable and cost-effective storage option. Memorise this decision matrix:</p>
<div class="table-wrap"><table class="spec-table">
<thead><tr><th>Workload Requirement</th><th>Best Storage Choice</th><th>Core Reason</th></tr></thead>
<tbody>
<tr><td>VM operating system Boot Disk</td><td><code>network-ssd</code></td><td>Must be persistent network block storage so OS state survives VM restarts and stops</td></tr>
<tr><td>Single-node ultra-fast scratch or pre-processing cache (ephemeral)</td><td><code>local</code> (Local NVMe)</td><td>Lowest PCIe latency and highest IOPS; cost is already included in the GPU Preset</td></tr>
<tr><td>Single-node large rebuildable data needing high throughput at lower cost</td><td><code>network-ssd-nonreplicated</code></td><td>Cheaper than standard SSD with no multi-replica write overhead (accepting zero redundancy)</td></tr>
<tr><td>Production database or critical high-IOPS writes that cannot be lost</td><td><code>network-ssd-io-m3</code></td><td>3x synchronous mirrored replicas deliver maximum durability and IOPS guarantees</td></tr>
<tr><td>Concurrent read/write shared directory across multiple GPU nodes or Pods</td><td><strong>Shared Filesystem</strong> (virtiofs / CSI RWX)</td><td>The only managed storage offering standard POSIX ReadWriteMany across multiple hosts</td></tr>
<tr><td>Petabyte-scale raw data lake, long-term checkpoint archives, cross-region distribution</td><td><strong>Object Storage (S3)</strong></td><td>Virtually unlimited scale, lowest per-GB cost, Lifecycle Policies, and S3 ecosystem tooling</td></tr>
</tbody></table></div>`
        }
      ],
      examTraps: [
        "Trying to attach the same Network Block Disk in Read-Write mode to multiple GPU VMs to share code or checkpoints: concurrent multi-node POSIX access requires a Shared Filesystem.",
        "Ignoring Incomplete Multipart Uploads in Object Storage: failed upload fragments silently accumulate storage costs unless cleaned up by a Lifecycle Policy.",
        "Missing shared storage after deploying an MK8s or Slurm cluster via Solutions Library: verify that enable_filestore = true is set in the Terraform variables.",
        "Keeping massive cold datasets permanently on a Shared Filesystem or Network SSD: long-term archives and large static datasets belong in Object Storage (S3), pulled at training time or accelerated with Smart Cache."
      ],
      keyTakeaways: [
        "Shared Filesystem provides multi-node POSIX ReadWriteMany (RWX) access, mounted via virtiofs on VMs and via CSI Driver + PVC on MK8s.",
        "Object Storage is fully S3-compatible and ideal for petabyte-scale data lakes and model archives; pair it with Multipart Upload, Storage Classes, and Lifecycle Policies to control costs.",
        "Use nebius storage inventory, smart-cache, and transfer for large-scale bucket auditing, hot-data caching, and cross-cloud migration.",
        "Optimal AI storage is layered: Object Storage for the full data lake -> Shared Filesystem for active datasets and checkpoints -> Local NVMe for ultra-fast node-local scratch."
      ]
    },
    {
      id: "m1_l4",
      num: "1.4",
      title: "Nebius VPC Networking: Subnets, Pools, Egress NAT & Security Groups",
      estMinutes: 25,
      vizId: "vpc_ib",
      firstPrincipleHook: "Your VPC determines whether GPU nodes can reach the internet to download model weights and whether external scanners can reach them. Understanding Default Egress NAT and Custom Route Table boundaries prevents mistakes when designing locked-down production clusters.",
      sections: [
        {
          heading: "1. Default VPC & IP Address Hierarchy (Networks, Subnets, Pools, Allocations)",
          bodyHtml: `<p>When you create a new Project in Nebius AI Cloud, the platform automatically provisions a ready-to-use <strong>Default VPC</strong> so you can launch your first VM without manual wiring. Its core object hierarchy is:</p>
<div class="table-wrap"><table class="spec-table">
<thead><tr><th>VPC Object</th><th>Role &amp; Function</th><th>Key Details</th></tr></thead>
<tbody>
<tr><td><strong>Network</strong></td><td>Top-level virtual private network boundary inside a Project</td><td>All Subnets within the same Network can communicate with each other by default</td></tr>
<tr><td><strong>Pool</strong></td><td>Resource pool managing CIDR IP ranges, split into Private Pools and Public Pools</td><td>Includes a default Private Pool and <code>default-public-pool</code> (for assigning public IPv4 addresses)</td></tr>
<tr><td><strong>Subnet</strong></td><td>A specific IP range carved from a Private Pool; VM and MK8s node interfaces attach directly to a Subnet</td><td>Bound to a Route Table that controls where outbound external traffic is sent</td></tr>
<tr><td><strong>Allocation</strong></td><td>A single static Private IP or Public IPv4 address reserved from a Pool</td><td>Creating a Public IP as a standalone Allocation keeps the public IP fixed even if the VM is stopped or recreated</td></tr>
</tbody></table></div>`
        },
        {
          heading: "2. Default Egress Gateway (0.0.0.0/0): Outbound Behaviour With vs Without a Public IP",
          bodyHtml: `<p>This is a high-frequency NCO-201 exam concept: <strong>"Can a private GPU node with no Public IP run <code>apt update</code> or download models from Hugging Face?"</strong></p>
<p>The answer is <strong>yes</strong> (provided the Subnet uses the default route and the Security Group permits outbound traffic). The Nebius VPC <strong>Default Egress Gateway</strong> handles the default route <code>0.0.0.0/0</code> in two ways:</p>
<ul>
  <li><strong>Case A: VM has a Public IP:</strong> Outbound traffic uses 1:1 NAT with the VM's own Public IP as the source address. External hosts can also initiate inbound connections to that Public IP (subject to Security Group inbound rules).</li>
  <li><strong>Case B: VM has no Public IP (private-only node):</strong> Outbound traffic is automatically routed through the Nebius <strong>Shared Regional NAT Pool</strong> using dynamic SNAT. Private nodes can safely download packages and model weights, while the internet <strong>cannot</strong> initiate inbound connections to the VM.</li>
</ul>
<div class="callout cyan"><strong>Security best practice:</strong> Production GPU Worker Nodes and Kubernetes nodes should not have Public IPs. Rely on the Default Egress Gateway (or a custom NAT Gateway) for outbound downloads, and manage nodes privately through a Bastion host or VPN to eliminate public brute-force exposure.</div>`
        },
        {
          heading: "3. Custom Route Tables & the Intra-Network Traffic Rule",
          bodyHtml: `<p>When an organisation needs advanced routing (such as sending all egress traffic through a security appliance, or requiring a fixed outbound source IP for partner API allowlists), you can attach a <strong>Custom Route Table</strong> to a Subnet.</p>
<div class="callout red"><strong>Must-know architectural rule (Intra-Network Traffic Override Restriction):</strong><br>
In Nebius VPC, <strong>private traffic between subnets inside the same VPC Network (Intra-Network Traffic) is always routed directly by the platform and CANNOT be overridden or intercepted by a Custom Route Table!</strong> Custom Route Tables only control traffic leaving the VPC CIDR (for example, sending <code>0.0.0.0/0</code> to a custom NAT Gateway VM, or a remote CIDR to a VPN Gateway).</div>
<p><strong>Summary of building a Custom NAT Gateway VM (when a static allowlisted egress IP is required):</strong></p>
<ol>
  <li>Launch a small CPU VM (such as <code>cpu-d3</code>) with a static Public IP <strong>Allocation</strong>.</li>
  <li>Enable Linux kernel IP forwarding on the NAT VM: <code>sudo sysctl -w net.ipv4.ip_forward=1</code>.</li>
  <li>Configure <code>iptables</code> SNAT / MASQUERADE rules to translate source addresses from the private Subnet to the NAT VM's public interface.</li>
  <li>Create a Custom Route Table pointing <code>0.0.0.0/0</code> with the NAT VM's Private IP Allocation as the Next Hop, and attach it to the private GPU Subnet.</li>
</ol>`
        },
        {
          heading: "4. Stateful Security Groups & CLI Management",
          bodyHtml: `<p><strong>Security Groups</strong> act as <strong>stateful</strong> virtual firewalls on network interfaces. "Stateful" means that if you allow an inbound connection (such as TCP 22 for SSH), the return outbound packets are allowed automatically without adding a reverse rule.</p>
<ul>
  <li><strong>Inbound rules:</strong> Follow least privilege. Never leave SSH (TCP 22) or database ports open to <code>0.0.0.0/0</code> permanently. Restrict access to a fixed office IP (such as <code>203.0.113.10/32</code>) or a bastion host's Security Group.</li>
  <li><strong>Outbound rules:</strong> Typically allow HTTPS (TCP 443) for container registries, Object Storage, and package repositories, plus DNS (UDP/TCP 53).</li>
</ul>
<div class="terminal"><span class="t-dim"># List VPC Networks, Subnets, Pools, and Allocations in a Project</span>
<span class="t-cyan">$</span> nebius vpc network list --parent-id &lt;project-id&gt;
<span class="t-cyan">$</span> nebius vpc subnet list --parent-id &lt;project-id&gt;
<span class="t-cyan">$</span> nebius vpc pool list --parent-id &lt;project-id&gt;
<span class="t-cyan">$</span> nebius vpc allocation list --parent-id &lt;project-id&gt;

<span class="t-dim"># Reserve a static Public IPv4 Allocation from default-public-pool</span>
<span class="t-cyan">$</span> nebius vpc allocation create \
  --parent-id &lt;project-id&gt; \
  --name bastion-static-ip \
  --ipv4-public-pool-id &lt;default-public-pool-id&gt;</div>`
        },
        {
          heading: "5. SSH Connection Failure Troubleshooting Matrix (Bottom-Up)",
          bodyHtml: `<p>When you cannot SSH into a newly created GPU VM, the exact error message lets you pinpoint the root cause within 30 seconds:</p>
<div class="table-wrap"><table class="spec-table">
<thead><tr><th>SSH Error Symptom</th><th>Network Layer</th><th>Most Likely Causes &amp; Fixes</th></tr></thead>
<tbody>
<tr><td><code>Connection timed out</code> (hangs with no response)</td><td>L3/L4 routing or firewall dropping packets</td><td>1) VM has no Public IP, yet you tried to connect directly from the internet.<br>2) Security Group does not allow inbound TCP 22 from your source IP.<br>3) Custom Route Table misconfigured <code>0.0.0.0/0</code> and broke return routing.</td></tr>
<tr><td><code>Connection refused</code> (rejected immediately)</td><td>Packets reached the VM, but nothing is listening on the port</td><td>1) VM is still booting and <code>sshd</code> has not started yet.<br>2) Guest OS firewall (e.g., <code>ufw</code>) is blocking TCP 22, or <code>sshd</code> has crashed/stopped.</td></tr>
<tr><td><code>Permission denied (publickey)</code></td><td>Connected to <code>sshd</code>, but authentication failed</td><td>1) Wrong local Private Key used (specify <code>ssh -i ~/.ssh/key user@ip</code>).<br>2) Forgot to inject the Public Key via <code>cloud-init</code> at VM creation.<br>3) Wrong username, or accidentally used a reserved username (<code>root</code> / <code>admin</code>).</td></tr>
</tbody></table></div>`
        }
      ],
      examTraps: [
        "Assuming a VM without a Public IP cannot reach the internet to install packages: Nebius Default Egress Gateway automatically provides outbound internet access via the Shared Regional NAT Pool.",
        "Trying to use a Custom Route Table to intercept or redirect traffic between two Subnets inside the same VPC Network: intra-VPC traffic cannot be overridden by Custom Route Tables.",
        "Repeatedly checking SSH keys when seeing Connection timed out: timeout indicates a routing, Public IP, or Security Group drop; Permission denied is the key or username error.",
        "Using the default Shared Regional NAT Pool when a fixed outbound IP is required for external allowlists: the shared pool IP is not guaranteed to stay fixed, so use a static Public IP Allocation or a Custom NAT Gateway VM."
      ],
      keyTakeaways: [
        "Every Project automatically gets a Default VPC, Private Pool, default-public-pool, and Subnet.",
        "VMs without Public IPs can still access the internet by default through the Shared Regional NAT Pool (Default Egress Gateway) while staying protected from inbound internet scans.",
        "Custom Route Tables cannot override intra-VPC traffic; they only apply to external destinations (such as routing 0.0.0.0/0 to a Custom NAT VM).",
        "Troubleshoot SSH by distinguishing Timed out (routing/Public IP/SG), Refused (sshd not running), and Permission denied (cloud-init key or username)."
      ]
    },
    {
      id: "m1_l5",
      num: "1.5",
      title: "InfiniBand GPU Clusters & High-Speed Fabric Operations",
      estMinutes: 30,
      vizId: null,
      firstPrincipleHook: "The bottleneck in multi-node large-model training is rarely GPU compute itself; it is inter-node gradient synchronisation (All-Reduce) latency. InfiniBand with GPUDirect RDMA lets one GPU's memory write directly into another GPU's memory across racks, completely bypassing the CPU and OS TCP/IP stack.",
      sections: [
        {
          heading: "1. Why Multi-Node Training Requires InfiniBand Instead of Standard VPC Ethernet",
          bodyHtml: `<p>Inside a single 8x H100 or H200 node, GPUs communicate over <strong>NVLink / NVSwitch</strong> at up to 900 GB/s bidirectional bandwidth. However, once a model exceeds single-node memory (for example, training a 70B+ parameter LLM) and scales across 4, 16, or 128 nodes using DDP, FSDP, tensor parallelism, or pipeline parallelism, inter-node networking becomes the bottleneck:</p>
<ul>
  <li><strong>Standard VPC Ethernet (TCP/IP):</strong> Packets pass through the OS kernel, TCP stack, and CPU memory copies. Latency reaches tens to hundreds of microseconds and bandwidth is typically limited to tens of Gbps, leaving expensive GPUs idle while waiting for synchronisation at every training step.</li>
  <li><strong>Nebius InfiniBand NDR Fabric + GPUDirect RDMA:</strong> Each full 8-GPU node is equipped with <strong>8 dedicated 400 Gbps NDR InfiniBand adapters (HCAs)</strong> (one dedicated adapter per GPU in a rail-optimised topology), providing <strong>3.2 Tbps</strong> of non-blocking aggregate bandwidth per node with microsecond-level latency. With <strong>GPUDirect RDMA</strong>, data moves directly from source GPU HBM across PCIe/InfiniBand to remote GPU HBM with zero CPU involvement.</li>
</ul>`
        },
        {
          heading: "2. Hard Rules: GPU Cluster Creation Timing & 8-GPU Preset Requirement",
          bodyHtml: `<p>InfiniBand is not a purely software-defined overlay network; it maps to physical racks wired into a specific high-speed switch topology (InfiniBand Fabric) inside the data centre. This physical reality creates Nebius's strictest operational constraint and a <strong>guaranteed NCO-201 exam topic</strong>:</p>
<div class="callout red"><strong>Top exam trap (Creation-Time-Only Constraint):</strong><br>
1. <strong>Create the GPU Cluster resource first:</strong> Specify the target region's <code>infiniband-fabric</code> identifier when creating it.<br>
2. <strong>Join ONLY at creation time:</strong> Compute VMs or MK8s GPU Node Groups can <strong>only</strong> join a GPU Cluster at the exact moment they are created.<br>
3. <strong>No post-creation attach or migration:</strong> An existing standalone GPU VM <strong>cannot</strong> be added to a GPU Cluster afterwards, nor moved from one GPU Cluster to another. If you forgot the parameter, the only fix is to delete and recreate the nodes.</div>
<p><strong>Hardware preset requirement (8-GPU Full-Node Only):</strong> Only full <strong>8-GPU SXM whole-node presets</strong> (such as 8-GPU presets on <code>gpu-h100-sxm</code>, <code>gpu-h200-sxm</code>, or <code>gpu-b200-sxm</code>) can join an InfiniBand GPU Cluster. Single-GPU (<code>1gpu</code>) and PCIe L40S presets cannot join an InfiniBand Fabric.</p>`
        },
        {
          heading: "3. Dual-Plane Network Isolation: VPC Plane vs InfiniBand Plane",
          bodyHtml: `<p>Every node inside a GPU Cluster operates on two completely separate network planes, each handling distinct traffic:</p>
<div class="table-wrap"><table class="spec-table">
<thead><tr><th>Network Plane</th><th>Interface &amp; Protocol</th><th>Traffic Carried</th></tr></thead>
<tbody>
<tr><td><strong>VPC Ethernet Plane</strong></td><td>Standard virtual Ethernet NIC (<code>eth0</code>), TCP/IP</td><td>SSH management, Kubernetes Control Plane/API traffic, dataset downloads from S3 or Shared Filesystems, Prometheus metrics and log shipping</td></tr>
<tr><td><strong>InfiniBand RDMA Plane</strong></td><td>8 physical InfiniBand HCAs (<code>mlx5_0</code> to <code>mlx5_7</code>), RDMA / RoCE / IB</td><td>Dedicated to distributed training and inference collectives (NCCL AllReduce, AllGather, ReduceScatter, AllToAll) and high-speed KV-Cache transfers</td></tr>
</tbody></table></div>
<p>This dual-plane isolation ensures that management traffic, dataset downloads, or logging never interfere with latency-sensitive GPU gradient synchronisation.</p>`
        },
        {
          heading: "4. Nebius CLI: Managing gpu-cluster & nvl-instance-group",
          bodyHtml: `<p>Use the CLI to create a GPU Cluster and bind new VMs to it at creation time. For newer multi-node NVLink Domains (such as rack-scale GB200 NVL72 architectures), Nebius also provides the <code>nvl-instance-group</code> resource for unified lifecycle management:</p>
<div class="terminal"><span class="t-dim"># 1. Create the InfiniBand GPU Cluster first (specifying the region's fabric name)</span>
<span class="t-cyan">$</span> nebius compute gpu-cluster create \
  --parent-id &lt;project-id&gt; \
  --name llm-ib-cluster-01 \
  --infiniband-fabric fabric-2

<span class="t-dim"># 2. Retrieve the created GPU Cluster ID</span>
<span class="t-cyan">$</span> nebius compute gpu-cluster list --parent-id &lt;project-id&gt;

<span class="t-dim"># 3. Create an 8x H200 VM and bind --gpu-cluster-id AT CREATION TIME</span>
<span class="t-cyan">$</span> nebius compute instance create \
  --parent-id &lt;project-id&gt; \
  --name train-node-01 \
  --resources-platform gpu-h200-sxm \
  --resources-preset 8gpu-128vcpu-1600gb \
  --gpu-cluster-id &lt;gpu-cluster-id&gt; \
  --boot-disk-existing-disk-id &lt;boot-disk-id&gt;

<span class="t-dim"># 4. List and manage multi-node NVLink domain groups (e.g., NVL72)</span>
<span class="t-cyan">$</span> nebius compute nvl-instance-group list --parent-id &lt;project-id&gt;</div>`
        },
        {
          heading: "5. Verifying InfiniBand Links & Running NCCL RDMA Benchmarks",
          bodyHtml: `<p>Once nodes boot, never assume InfiniBand is active automatically. If drivers (MLNX_OFED) are not ready or NCCL cannot detect RDMA devices, PyTorch training jobs <strong>will not crash with an error; instead, they will silently fall back to slow VPC TCP/IP</strong>, cutting training speed by 10x or more! Always run this three-stage verification:</p>
<div class="terminal"><span class="t-dim"># Check 1: Verify link state and speed on all 8 InfiniBand HCAs</span>
<span class="t-cyan">$</span> ibstat | grep -E "CA '|State:|Physical state:|Rate:"
CA 'mlx5_0'
    <span class="t-green">State: Active</span>
    <span class="t-green">Physical state: LinkUp</span>
    <span class="t-green">Rate: 400</span>          <span class="t-dim"># 400 Gbps NDR! Down or Initializing indicates a fault</span>

<span class="t-dim"># Check 2: Inspect detailed RDMA Verbs device info and GIDs</span>
<span class="t-cyan">$</span> ibv_devinfo -v | grep -E "hca_id:|state:|active_width:|active_speed:"

<span class="t-dim"># Check 3: Run cross-node NCCL all_reduce_perf with debug logs to confirm NET/IB</span>
<span class="t-cyan">$</span> NCCL_DEBUG=INFO mpirun -np 16 -N 8 -H node1,node2 \
  /opt/nccl-tests/build/all_reduce_perf -b 8M -e 4G -f 2 -g 1

<span class="t-dim"># Key log lines to inspect:</span>
<span class="t-green">NCCL INFO NET/IB : Using [0]mlx5_0:1/IB [1]mlx5_1:1/IB ... [7]mlx5_7:1/IB</span>  <span class="t-dim"># Healthy! Using RDMA</span>
<span class="t-red">NCCL INFO NET/Socket : Using [0]eth0:10.0.1.12&lt;0&gt;</span>                         <span class="t-dim"># ALERT! Fell back to slow TCP!</span></div>
<div class="callout"><strong>Performance acceptance baseline:</strong> On a healthy 8x H100/H200 NDR InfiniBand cluster running large messages (2GB to 4GB) in <code>all_reduce_perf</code>, bus bandwidth (<code>busbw</code>) should reach hundreds of GB/s. If you only measure single-digit GB/s, it is almost certainly TCP fallback or dropped HCAs.</div>`
        }
      ],
      examTraps: [
        "Creating standalone GPU VMs first and trying to add them to an InfiniBand GPU Cluster later: strictly unsupported! Create the GPU Cluster first and join at VM or Node Group creation time only.",
        "Trying to add 1-GPU or L40S nodes to an InfiniBand GPU Cluster: InfiniBand only supports full 8-GPU SXM whole-node presets.",
        "Assuming distributed training is using InfiniBand just because the job runs without errors: NCCL silently falls back to TCP/IP (NET/Socket) when RDMA is unavailable, so always verify ibstat and NCCL_DEBUG=INFO for NET/IB.",
        "Assuming VPC Security Groups filter InfiniBand traffic: InfiniBand runs on an isolated physical RDMA fabric plane, completely separate from the VPC Ethernet plane."
      ],
      keyTakeaways: [
        "InfiniBand NDR (8x 400Gbps = 3.2 Tbps per node) with GPUDirect RDMA is essential for eliminating communication bottlenecks in multi-node LLM training.",
        "Strict creation order: 1) create gpu-cluster with a fabric -> 2) create 8-GPU VMs or an MK8s Node Group passing --gpu-cluster-id.",
        "Dual-plane separation: VPC handles management, storage downloads, and APIs; InfiniBand is dedicated to NCCL collective communications.",
        "Before production launch, always verify ibstat (Active / LinkUp / Rate 400) and all_reduce_perf (NCCL_DEBUG=INFO showing NET/IB with expected busbw)."
      ]
    },
    {
      id: "m1_l6",
      num: "1.6",
      title: "Managed Service for Kubernetes (MK8s) & GPU / Network Operators",
      estMinutes: 30,
      vizId: "k8s_fault",
      firstPrincipleHook: "Kubernetes does not natively understand GPUs or InfiniBand. MK8s manages the highly available Control Plane and node provisioning for you, while AI/ML Node Images and NVIDIA Operators build the bridge that lets the scheduler allocate nvidia.com/gpu and RDMA adapters to Pods.",
      sections: [
        {
          heading: "1. MK8s Architecture, Credentials & Node Group Design",
          bodyHtml: `<p><strong>Managed Service for Kubernetes (MK8s)</strong> divides a cluster into two layers:</p>
<ul>
  <li><strong>Managed Control Plane:</strong> Nebius fully manages the highly available API Server, etcd, Controller Manager, and Scheduler, removing the burden of maintaining master node operating systems.</li>
  <li><strong>Worker Node Groups:</strong> A <strong>Node Template</strong> defines hardware settings (Platform, Preset, Boot Disk, Subnet, GPU Cluster ID, Taints, and Labels). Production best practice is to <strong>separate CPU System Node Groups from GPU Worker Node Groups</strong> so CoreDNS, Ingress, monitoring agents, and controllers run on inexpensive CPU nodes, keeping expensive GPU nodes 100% dedicated to AI workloads.</li>
</ul>
<div class="terminal"><span class="t-dim"># Fetch MK8s kubeconfig (--external for public endpoint, --internal from a VPC bastion)</span>
<span class="t-cyan">$</span> nebius mk8s cluster get-credentials --id &lt;cluster-id&gt; --external

<span class="t-dim"># Underlying auth mechanism: kubeconfig uses an exec plugin calling get-token for short-lived IAM tokens</span>
<span class="t-cyan">$</span> nebius mk8s cluster get-token --id &lt;cluster-id&gt;

<span class="t-dim"># Verify connectivity and inspect nodes and system Pods</span>
<span class="t-cyan">$</span> kubectl get nodes -o wide
<span class="t-cyan">$</span> kubectl get pods -A</div>`
        },
        {
          heading: "2. AI/ML-Ready Node Images & Driver Preset Pinning",
          bodyHtml: `<p>One of the most common operational disasters in GPU Kubernetes clusters happens when a scale-out or node replacement pulls a newer Linux kernel or NVIDIA driver automatically, breaking compatibility with CUDA or NCCL inside training containers.</p>
<p>Nebius MK8s solves this for GPU Node Groups with <strong>AI/ML-Ready Node Images</strong> and <strong>Driver Presets</strong>:</p>
<ul>
  <li><strong>Pre-validated software stack:</strong> Images come pre-loaded with matched, tested versions of NVIDIA GPU drivers, CUDA compatibility layers, the container runtime, and InfiniBand drivers, cutting node cold-start time from tens of minutes to a few minutes.</li>
  <li><strong>Version pinning:</strong> You can pin a specific OS image and Driver Preset in the Node Group Template so newly autoscaled nodes match existing nodes exactly.</li>
</ul>`
        },
        {
          heading: "3. NVIDIA GPU Operator vs NVIDIA Network Operator Responsibilities",
          bodyHtml: `<p>To make the Kubernetes scheduler aware of both GPU compute and InfiniBand RDMA hardware, two distinct NVIDIA Operators work side by side:</p>
<div class="table-wrap"><table class="spec-table">
<thead><tr><th>Operator</th><th>Core DaemonSet Components</th><th>Capabilities / Resources Exposed to K8s</th><th>Typical Failure Symptoms</th></tr></thead>
<tbody>
<tr><td><strong>NVIDIA GPU Operator</strong></td><td>1) NVIDIA Driver (if not pre-installed in image)<br>2) Container Toolkit (<code>nvidia-container-runtime</code>)<br>3) <strong>Device Plugin</strong><br>4) GFD / NFD (hardware feature discovery labels)<br>5) DCGM Exporter (GPU telemetry metrics)</td><td>Registers <code>nvidia.com/gpu</code> in Node <code>status.allocatable</code>; applies GPU model and memory Node Labels; exports Prometheus GPU metrics</td><td>Pods stuck in <code>Pending</code> with <code>Insufficient nvidia.com/gpu</code>; or <code>nvidia.com/gpu</code> missing from <code>kubectl describe node</code></td></tr>
<tr><td><strong>NVIDIA Network Operator</strong></td><td>1) MLNX_OFED driver (if not pre-installed)<br>2) <strong>RDMA Shared Device Plugin</strong> / SR-IOV Device Plugin<br>3) Multus / secondary network integration</td><td>Registers RDMA extended resources (such as <code>rdma/rdma_shared_device_a</code> or InfiniBand devices) so containers can access <code>/dev/infiniband</code> directly</td><td>Pods stuck in <code>Pending</code> unable to allocate RDMA devices, or distributed training silently falling back to slow TCP/IP</td></tr>
</tbody></table></div>`
        },
        {
          heading: "4. Protecting Expensive GPU Nodes: Node Taints & Pod Tolerations",
          bodyHtml: `<p>Without protection on a GPU Node Group, the default Kubernetes scheduler may place ordinary non-GPU Pods (such as Metrics Server, log collectors, or CI runners) onto an expensive 8x H200 node, consuming CPU/RAM and blocking real training jobs from scheduling.</p>
<p><strong>Standard solution: apply <code>--template-taints</code> when creating the GPU Node Group, and add matching <code>tolerations</code> only to AI training and inference Pods:</strong></p>
<div class="terminal"><span class="t-dim"># Create a GPU Node Group with a taint, autoscaling, and GPU Cluster binding</span>
<span class="t-cyan">$</span> nebius mk8s node-group create \
  --parent-id &lt;cluster-id&gt; \
  --name gpu-h200-pool \
  --template-resources-platform gpu-h200-sxm \
  --template-resources-preset 8gpu-128vcpu-1600gb \
  --template-gpu-cluster-id &lt;gpu-cluster-id&gt; \
  --template-taints "key=nvidia.com/gpu,value=present,effect=NO_SCHEDULE" \
  --autoscaling-min-node-count 0 \
  --autoscaling-max-node-count 8

<span class="t-dim"># Pod YAML must declare both tolerations and resources.limits["nvidia.com/gpu"]</span>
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
          heading: "5. Cluster Autoscaler, Independent Upgrades & Nebius Container Registry",
          bodyHtml: `<p>Operating a production MK8s cluster also requires mastering three day-to-day operational mechanisms:</p>
<ul>
  <li><strong>Cluster Autoscaler:</strong> Configured via <code>--autoscaling-min-node-count</code> and <code>--autoscaling-max-node-count</code>. When new training Pods sit in <code>Pending</code> due to insufficient capacity, it automatically provisions GPU nodes; when nodes stay idle above the minimum count, it scales them back down (even to 0) to save compute spend.</li>
  <li><strong>Independent Control Plane &amp; Node Group upgrades:</strong> MK8s lets you upgrade the Control Plane to a new Kubernetes minor version first (for example, 1.30 to 1.31), and then rolling-upgrade each Node Group on your own schedule. Always avoid upgrading GPU Node Groups during long-running training jobs, or ensure jobs support automatic checkpoint resumption.</li>
  <li><strong>Nebius Container Registry (private registry):</strong> AI training images often weigh 10 to 25 GB (PyTorch, CUDA, cuDNN, FlashAttention). Pushing images to a same-region Nebius Container Registry (<code>cr.&lt;region&gt;.nebius.cloud</code>) enables fast internal pulls and avoids Docker Hub rate limits. Manage registries with <code>nebius registry</code> and authorise MK8s nodes via Service Account IAM permissions or an ImagePullSecret.</li>
</ul>`
        }
      ],
      examTraps: [
        "Forgetting --template-taints on a GPU Node Group: ordinary non-GPU Pods drift onto expensive GPU nodes and waste capacity.",
        "Setting a GPU Taint on the Node Group but forgetting tolerations in the AI Pod spec: Pods stay Pending with node(s) had untolerated taint.",
        "Confusing GPU Operator and Network Operator: GPU Operator handles nvidia.com/gpu and DCGM metrics; Network Operator handles MLNX_OFED and InfiniBand RDMA device plugins.",
        "Upgrading in the wrong order: Kubernetes requires upgrading the Control Plane first, followed by Worker Node Groups (worker nodes cannot run a newer version than the Control Plane)."
      ],
      keyTakeaways: [
        "Use nebius mk8s cluster get-credentials to fetch kubeconfig, which calls get-token dynamically for short-lived IAM tokens.",
        "Use AI/ML-Ready Node Images and pinned Driver Presets to prevent driver drift during scale-out.",
        "GPU Operator exposes nvidia.com/gpu and Network Operator exposes InfiniBand RDMA; both are essential for multi-node AI on MK8s.",
        "Separate CPU System Node Groups from tainted, autoscaled GPU Node Groups, and pull large AI images from a same-region Nebius Container Registry."
      ]
    },
    {
      id: "m1_l7",
      num: "1.7",
      title: "Cluster Health Verification & GPU Readiness Troubleshooting Runbook",
      estMinutes: 30,
      vizId: "health_rb",
      firstPrincipleHook: "Never hand a cluster to an ML team the moment nodes report Ready. One broken Device Plugin, one silently degraded InfiniBand link, or a single Uncorrectable ECC memory error can crash a 64-GPU training run three hours in.",
      sections: [
        {
          heading: "1. Reading nvidia-smi Field by Field: Spotting Hardware Faults Early",
          bodyHtml: `<p><code>nvidia-smi</code> is the GPU operations engineer's stethoscope. After logging into any GPU node (or exec-ing into a GPU Pod), you must be able to read every critical field accurately:</p>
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
<thead><tr><th>Field</th><th>Healthy Baseline</th><th>Warning Signs &amp; Meaning</th></tr></thead>
<tbody>
<tr><td><strong>Driver / CUDA Version</strong></td><td>Compatible with the highest CUDA version required by your training container</td><td>An outdated driver causes PyTorch to fail with <code>CUDA driver version is insufficient</code></td></tr>
<tr><td><strong>Persistence-M</strong></td><td>Recommended <code>On</code></td><td>Keeping Persistence Mode enabled avoids driver initialisation delays after idle periods</td></tr>
<tr><td><strong>Bus-Id</strong></td><td>Shows the full expected count (e.g., indices 0 to 7 for 8 GPUs)</td><td>A missing GPU ("GPU fell off the bus") requires checking <code>dmesg</code> for NVIDIA Xid errors and replacing/reporting the node</td></tr>
<tr><td><strong>Volatile Uncorr. ECC</strong></td><td><strong>Must be <code>0</code></strong></td><td><strong>Critical hardware fault!</strong> Any value above 0 means uncorrectable double-bit memory errors (DBE) in GPU HBM, often alongside Xid 48/63/64/95. Restarting the Pod will not fix it; immediately Cordon and Drain the node and trigger node replacement or repair</td></tr>
<tr><td><strong>Temp / Pwr:Usage/Cap</strong></td><td>Stable temperature (typically &lt;80°C); full-load power near Cap (e.g., 650 to 700W)</td><td>Thermal throttling slows down a single node and drags down the entire synchronous training job (the straggler effect)</td></tr>
<tr><td><strong>Memory-Usage / GPU-Util</strong></td><td>GPU-Util stays consistently high during training (&gt;85% to 95%)</td><td>High Memory-Usage paired with GPU-Util stuck at 0% to 20% usually points to an I/O data-loading bottleneck or stalled inter-node communication</td></tr>
</tbody></table></div>`
        },
        {
          heading: "2. Verifying Kubernetes Node GPU Allocatable Capacity",
          bodyHtml: `<p>Even if <code>nvidia-smi</code> looks healthy on the host, Kubernetes cannot schedule GPU Pods until the node advertises <code>nvidia.com/gpu</code> cleanly to the Control Plane:</p>
<div class="terminal"><span class="t-dim"># Check Ready status alongside GPU capacity and allocatable counts on all nodes</span>
<span class="t-cyan">$</span> kubectl get nodes -o custom-columns=\
NAME:.metadata.name,\
STATUS:.status.conditions[-1].type,\
GPU_CAP:.status.capacity."nvidia\.com/gpu",\
GPU_ALLOC:.status.allocatable."nvidia\.com/gpu"

NAME               STATUS   GPU_CAP   GPU_ALLOC
cpu-sys-node-01    Ready    &lt;none&gt;    &lt;none&gt;
gpu-h200-node-01   Ready    8         <span class="t-green">8</span>
gpu-h200-node-02   Ready    8         <span class="t-red">&lt;none&gt;</span>   <span class="t-dim"># Fault! GPU Device Plugin not ready</span>

<span class="t-dim"># Inspect Conditions, Taints, and Allocatable resources on the unhealthy node</span>
<span class="t-cyan">$</span> kubectl describe node gpu-h200-node-02 | grep -A 15 "Allocatable:"
<span class="t-cyan">$</span> kubectl get pods -n gpu-operator -o wide</div>`
        },
        {
          heading: "3. Pod Scheduling & Runtime Troubleshooting Table (kubectl describe pod)",
          bodyHtml: `<p>When an ML engineer reports that a training job will not start, <strong>your first step is always <code>kubectl describe pod &lt;pod-name&gt;</code> to inspect the <code>Events</code> section at the bottom</strong>:</p>
<div class="table-wrap"><table class="spec-table">
<thead><tr><th>Pod State / Event Message</th><th>Root Cause</th><th>Diagnostic Commands &amp; Fix</th></tr></thead>
<tbody>
<tr><td><code>Pending</code>: <code>Insufficient nvidia.com/gpu</code></td><td>GPUs are fully occupied by other jobs, Cluster Autoscaler hit its max limit, or GPU Device Plugin failed to register GPUs</td><td>Check remaining GPUs via <code>kubectl describe nodes</code>; inspect <code>gpu-operator</code> Pods; verify Autoscaler <code>max-node-count</code> and Project quotas</td></tr>
<tr><td><code>Pending</code>: <code>node(s) had untolerated taint</code></td><td>Pod is missing a Toleration matching the GPU Node Group's Taint</td><td>Check the node's Taints with <code>kubectl describe node</code> and add the exact matching <code>tolerations</code> block to the Pod spec</td></tr>
<tr><td><code>Pending</code>: <code>unbound immediate PersistentVolumeClaims</code></td><td>PVC cannot bind to a PV (wrong StorageClass name, CSI Driver fault, or Filesystem quota exhausted)</td><td>Run <code>kubectl describe pvc &lt;pvc-name&gt;</code> to inspect CSI Provisioner error events</td></tr>
<tr><td><code>ImagePullBackOff</code> / <code>ErrImagePull</code></td><td>Typo in image tag, missing Registry Pull Secret / IAM permissions, or broken outbound network</td><td>Verify image URI and Nebius Container Registry IAM permissions or ImagePullSecret</td></tr>
<tr><td><code>OOMKilled</code> (Exit Code 137)</td><td>Container exceeded its <strong>Host RAM</strong> limit (note: NOT GPU VRAM OOM! CUDA OOM surfaces as a Python RuntimeError causing CrashLoopBackOff)</td><td>Increase container <code>resources.limits.memory</code> or reduce DataLoader <code>num_workers</code> host memory usage</td></tr>
</tbody></table></div>`
        },
        {
          heading: "4. Verifying CSI PVC Mounts & Cross-Node InfiniBand RDMA",
          bodyHtml: `<p>Before opening the cluster to users, deploy a pair of test Pods on two different GPU nodes to verify both Shared Filesystem PVC access and InfiniBand RDMA connectivity:</p>
<div class="terminal"><span class="t-dim"># 1. Confirm the PVC is Bound</span>
<span class="t-cyan">$</span> kubectl get pvc
NAME                  STATUS   VOLUME          CAPACITY   ACCESS MODES   STORAGECLASS
llm-checkpoints-pvc   <span class="t-green">Bound</span>    pvc-9a8b7c...   2Ti        RWX            csi-mounted-fs-path

<span class="t-dim"># 2. Write a test file from Pod A and verify immediate visibility from Pod B on another node</span>
<span class="t-cyan">$</span> kubectl exec -it test-pod-a -- sh -c "df -h /mnt/checkpoints && date > /mnt/checkpoints/smoke.txt"
<span class="t-cyan">$</span> kubectl exec -it test-pod-b -- cat /mnt/checkpoints/smoke.txt

<span class="t-dim"># 3. Confirm all 8 InfiniBand devices are visible inside the container and NCCL uses NET/IB (not NET/Socket)</span>
<span class="t-cyan">$</span> kubectl exec -it test-pod-a -- ibv_devinfo -l
8 HCAs found:
    mlx5_0 ... mlx5_7
<span class="t-cyan">$</span> kubectl logs test-nccl-job | grep "NCCL INFO NET/"
<span class="t-green">NCCL INFO NET/IB : Using [0]mlx5_0:1/IB ... [7]mlx5_7:1/IB</span></div>`
        },
        {
          heading: "5. Day-1 Cluster Acceptance Checklist (Final Gate Before Handover)",
          bodyHtml: `<p>After provisioning finishes, tick off all 10 items in this Day-1 Acceptance Checklist before handing the cluster to the ML team for expensive long-running training:</p>
<ol>
  <li><strong>Quota &amp; hardware check:</strong> All GPU nodes match the expected Platform and Preset (e.g., 8x H200), and <code>nvidia-smi</code> reports all 8 GPUs.</li>
  <li><strong>Zero hardware errors:</strong> Every node shows <code>Volatile Uncorr. ECC = 0</code>, with no critical NVIDIA Xid errors in <code>dmesg</code>.</li>
  <li><strong>Network &amp; security boundary:</strong> GPU Worker Nodes have no unnecessary Public IPs, outbound downloads work via Egress NAT, and Security Groups enforce least privilege.</li>
  <li><strong>Storage tiers ready:</strong> Shared Filesystem PVC is <code>Bound</code> and passes cross-node RWX read/write tests; Local NVMe scratch is mounted; Object Storage (S3) credentials and Lifecycle Policies are verified.</li>
  <li><strong>MK8s Operators healthy:</strong> All <code>gpu-operator</code> and <code>network-operator</code> DaemonSet Pods are <code>Running</code>, and every GPU node reports <code>allocatable["nvidia.com/gpu"] = 8</code>.</li>
  <li><strong>Isolation &amp; elasticity:</strong> GPU Node Groups carry a <code>NoSchedule</code> taint to block non-GPU workloads, and Cluster Autoscaler min/max bounds are configured.</li>
  <li><strong>InfiniBand fabric verified:</strong> All 8 HCAs report <code>Active / LinkUp / Rate 400</code> in <code>ibstat</code>.</li>
  <li><strong>Cross-node NCCL benchmark passed:</strong> <code>all_reduce_perf</code> runs with <code>NCCL_DEBUG=INFO</code> confirming <code>NET/IB</code> (zero TCP fallback) and expected <code>busbw</code>.</li>
  <li><strong>Registry pull test passed:</strong> Large AI training images pull cleanly from the same-region Nebius Container Registry.</li>
  <li><strong>Observability live:</strong> DCGM GPU metrics, node system metrics, and centralised logs are flowing into monitoring, with alerts enabled for Xid, ECC errors, and node downtime.</li>
</ol>`
        }
      ],
      examTraps: [
        "Only restarting a Pod when Volatile Uncorr. ECC > 0 or repeated NVIDIA Xid 48/63/64 errors appear: this is an underlying GPU hardware/memory fault requiring Cordon, Drain, and node replacement or repair.",
        "Confusing OOMKilled (Exit Code 137) with CUDA Out of Memory: Exit Code 137 means the Linux kernel killed the container for exceeding Host RAM limits; CUDA OOM means GPU VRAM ran out and normally raises a Python exception in PyTorch.",
        "Rebooting nodes blindly to debug Pending Pods: always run kubectl describe pod first and inspect Events to distinguish insufficient GPUs, untolerated taints, and unbound PVCs.",
        "Handing over a cluster just because kubectl get nodes shows Ready: Ready only means kubelet is alive, not that the GPU Device Plugin, CSI PVC, or InfiniBand RDMA are working."
      ],
      keyTakeaways: [
        "Key nvidia-smi checks: GPU count, Driver/CUDA version, Volatile Uncorr. ECC (must be 0), temperature/power, and GPU-Util.",
        "kubectl get nodes (for allocatable nvidia.com/gpu) and kubectl describe pod (for Events) are the fastest diagnostic entry points.",
        "Cross-node validation must verify both Shared Filesystem RWX consistency and NCCL_DEBUG=INFO using NET/IB rather than NET/Socket.",
        "Following the 10-point Day-1 Acceptance Checklist minimises infrastructure failures once large-scale training starts."
      ]
    }
  ]
};
