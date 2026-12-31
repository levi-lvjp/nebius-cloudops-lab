window.COURSE_MODULES = window.COURSE_MODULES || {};
window.COURSE_MODULES.m4 = {
  id: "m4",
  title: "Module 4: Running Training & Inference Workloads",
  weight: "Domain 3 · ~20%",
  summary: "Master the first principles of distributed training (3D parallelism and All-Reduce), choosing between Nebius's four orchestration models, Soperator (Slurm-on-Kubernetes) architecture and auto-healing, live Slurm operations, vLLM inference engine performance profiling, and storage integration with end-to-end troubleshooting.",
  lessons: [
    {
      id: "m4_l1",
      num: "4.1",
      title: "Distributed Training First Principles: Forward/Backward, All-Reduce, and 3D Parallelism",
      estMinutes: 25,
      vizId: null,
      firstPrincipleHook: "If a single H200 has 141 GB of HBM3e, why does training a 70B-parameter model (whose BF16 weights take only 140 GB) trigger CUDA Out of Memory on the very first step? Once you understand the four components of training memory and the physical bottlenecks of cross-GPU communication, the design of every distributed training framework becomes clear.",
      sections: [
        {
          heading: "1. The Physics of a Single Training Step and Memory Explosion Maths",
          bodyHtml: `
            <p>Training a Large Language Model (LLM) is essentially a repeated numerical optimisation loop. Every iteration (step) runs through four sequential phases:</p>
            <ol>
              <li><strong>Forward Pass:</strong> A mini-batch of input data flows through each layer of the neural network via matrix multiplications to produce predicted outputs. To compute derivatives later, the GPU must keep every layer's intermediate outputs (<strong>Activations</strong>) in HBM memory.</li>
              <li><strong>Loss Calculation:</strong> The model's predictions are compared against the ground truth labels to produce a single scalar error value (Loss).</li>
              <li><strong>Backward Pass:</strong> Using the chain rule of calculus, the GPU works backwards from the output layer to the input layer, using the saved activations to compute the partial derivative of the loss with respect to every parameter. These derivatives are called <strong>Gradients</strong>.</li>
              <li><strong>Optimiser Step:</strong> An optimiser such as AdamW combines the current gradients with historical momentum statistics (first and second moments) to update the model weights, then clears the gradients to prepare for the next step.</li>
            </ol>
            <p>Many beginners assume that training VRAM equals the size of the model weights. That is the most common mistake in AI infrastructure sizing. In standard mixed-precision training (BF16/FP16 with AdamW), each parameter actually consumes <strong>16 to 18 bytes</strong> of static memory:</p>
            <div class="table-wrap">
              <table class="spec-table">
                <thead>
                  <tr>
                    <th>Memory Component</th>
                    <th>Precision Format</th>
                    <th>Bytes per Parameter</th>
                    <th>70B Model Static Footprint</th>
                    <th>Purpose</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Model Weights (Working Copy)</strong></td>
                    <td>BF16 / FP16</td>
                    <td>2 Bytes</td>
                    <td>140 GB</td>
                    <td>Used for fast forward and backward matrix multiplications</td>
                  </tr>
                  <tr>
                    <td><strong>Gradients</strong></td>
                    <td>BF16 / FP16</td>
                    <td>2 Bytes</td>
                    <td>140 GB</td>
                    <td>Partial derivatives for each parameter computed during the backward pass</td>
                  </tr>
                  <tr>
                    <td><strong>FP32 Master Weights</strong></td>
                    <td>FP32</td>
                    <td>4 Bytes</td>
                    <td>280 GB</td>
                    <td>High-precision copy that prevents tiny gradient updates from underflowing in BF16</td>
                  </tr>
                  <tr>
                    <td><strong>AdamW Optimiser States</strong></td>
                    <td>FP32 (m + v)</td>
                    <td>8 Bytes</td>
                    <td>560 GB</td>
                    <td>Stores first-order momentum and second-order variance estimates</td>
                  </tr>
                  <tr>
                    <td><strong>Total Static Memory</strong></td>
                    <td>Mixed Precision</td>
                    <td><strong>16 Bytes</strong></td>
                    <td><strong>1,120 GB</strong></td>
                    <td>Excludes activations and temporary buffers (KV / CUDA context)</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="callout cyan">
              <strong>First-Principles Takeaway:</strong> Even before counting activations, which grow linearly with batch size and sequence length, the static training state of a 70B model requires over <strong>1.1 TB</strong> of VRAM. That far exceeds a single H100 (80 GB) or H200 (141 GB). This physical memory wall is why distributed training is unavoidable.
            </div>
          `
        },
        {
          heading: "2. Data Parallelism (DDP) and the All-Reduce Communication Primitive",
          bodyHtml: `
            <p>When a model fits on a single GPU but the dataset is huge (for example, trillions of tokens), the most direct way to speed up training is <strong>Data Parallelism (DDP)</strong>. Every GPU holds a full copy of the model, reads a different shard of the mini-batch, and runs its own forward and backward passes independently.</p>
            <p>However, the gradients calculated on each GPU only reflect the small slice of data that GPU saw. To keep all model replicas identical after the optimiser step, every GPU must exchange and average its gradients with all other GPUs before updating weights. This collective communication operation is called <strong>All-Reduce</strong>.</p>
            <ul>
              <li><strong>Ring All-Reduce:</strong> All GPUs are arranged in a logical ring and run two phases: <code>Reduce-Scatter</code> and <code>All-Gather</code>. Each GPU sends roughly <code>2 * (N-1)/N * Model_Size</code> of data, so bandwidth cost stays almost independent of the total GPU count N. This avoids the single-node bottleneck of a traditional Parameter Server.</li>
              <li><strong>Communication and Compute Overlap:</strong> PyTorch DDP groups gradients into buckets. As soon as the backward pass finishes on the final layer, a background NCCL thread immediately starts All-Reduce on that bucket while the GPU continues computing gradients for earlier layers.</li>
              <li><strong>Why Network Fabric Determines Scaling Efficiency:</strong> In multi-node DDP, tens of gigabytes of gradients must cross the network on every step. On a cluster with <strong>InfiniBand + GPUDirect RDMA</strong> (up to 3.2 Tbps per node), All-Reduce can be hidden almost completely behind compute. If traffic falls back to standard Ethernet TCP/IP, GPUs stall on every step waiting for gradient synchronisation, causing <strong>MFU (Model FLOPs Utilisation)</strong> to collapse.</li>
            </ul>
          `
        },
        {
          heading: "3. Breaking the Single-GPU Memory Wall: ZeRO Stage 1/2/3 and PyTorch FSDP",
          bodyHtml: `
            <p>Standard DDP has one major weakness: extreme redundancy. Across 64 GPUs, that 1,120 GB of model and optimiser state is duplicated 64 times. <strong>ZeRO (Zero Redundancy Optimizer)</strong> from Microsoft DeepSpeed and PyTorch's native <strong>FSDP (Fully Sharded Data Parallel)</strong> fix this by sharding the training state evenly across all participating GPUs instead of replicating it.</p>
            <div class="table-wrap">
              <table class="spec-table">
                <thead>
                  <tr>
                    <th>Strategy Level</th>
                    <th>Sharded State</th>
                    <th>Memory Reduction (Across N GPUs)</th>
                    <th>Extra Communication Cost</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>ZeRO-1</strong></td>
                    <td>Optimiser states only</td>
                    <td>~4x (shards the largest 8-byte component)</td>
                    <td>Almost identical to standard DDP</td>
                  </tr>
                  <tr>
                    <td><strong>ZeRO-2</strong></td>
                    <td>Optimiser states + Gradients</td>
                    <td>~8x</td>
                    <td>Almost identical to standard DDP (uses Reduce-Scatter)</td>
                  </tr>
                  <tr>
                    <td><strong>ZeRO-3 / FSDP</strong></td>
                    <td>Optimiser states + Gradients + Model weights</td>
                    <td>Scales linearly to <code>1/N</code></td>
                    <td>~1.5x increase (dynamically runs <code>All-Gather</code> for each layer's weights before forward/backward, then frees them immediately)</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p>In practice, FSDP and ZeRO-3 let teams train 70B or even 120B models across multi-node GPU clusters with very few code changes. The trade-off is that each layer must fetch weight shards over the interconnect before computing, making throughput highly sensitive to inter-node InfiniBand latency and bandwidth.</p>
          `
        },
        {
          heading: "4. 3D Parallelism Breakdown: Mapping TP, PP, and DP to Hardware Topology",
          bodyHtml: `
            <p>When model sizes push to 70B, 405B, or over a trillion parameters, the cross-node communication overhead of pure FSDP begins to drag down throughput. Large-scale pre-training frameworks (such as Megatron-LM) combine three parallelism dimensions together, known as <strong>3D Parallelism</strong>. As an AI CloudOps engineer, you must know which hardware interconnect tier each dimension belongs to:</p>
            <div class="table-wrap">
              <table class="spec-table">
                <thead>
                  <tr>
                    <th>Parallelism Dimension</th>
                    <th>What Gets Split</th>
                    <th>Communication Frequency and Pattern</th>
                    <th>Hardware Topology Rule</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Tensor Parallelism (TP)</strong></td>
                    <td>Weight matrices inside a single layer (splitting large GEMMs by row or column)</td>
                    <td>Very high: two blocking <code>All-Reduce</code> calls per Transformer layer in both forward and backward passes</td>
                    <td><strong>Must stay strictly inside a single node (TP &lt;= 8)</strong> over <strong>NVLink / NVSwitch</strong> (900 GB/s). Never span TP across nodes over the network.</td>
                  </tr>
                  <tr>
                    <td><strong>Pipeline Parallelism (PP)</strong></td>
                    <td>Different model layers placed on different nodes (for example, layers 0 to 19 on node 1, layers 20 to 39 on node 2)</td>
                    <td>Low to moderate: point-to-point (P2P) activations and gradients passed only across adjacent stage boundaries</td>
                    <td>Well suited for cross-node InfiniBand. Pair with <strong>micro-batching (such as 1F1B scheduling)</strong> to shrink idle pipeline bubbles.</td>
                  </tr>
                  <tr>
                    <td><strong>Data Parallelism (DP / FSDP)</strong></td>
                    <td>Training data batches (plus optional state sharding)</td>
                    <td>One <code>All-Reduce</code> or <code>Reduce-Scatter</code> per step</td>
                    <td>Outermost scaling dimension across the whole cluster, relying on <strong>InfiniBand RDMA</strong> to scale to hundreds or thousands of GPUs.</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p>For ultra-long context training (128K tokens and beyond), teams also add <strong>Context Parallelism (CP)</strong>, which splits inputs along the sequence dimension using Ring Attention. For Mixture-of-Experts (MoE) models, <strong>Expert Parallelism (EP)</strong> uses <code>All-to-All</code> collectives to route tokens to expert networks hosted on different GPUs.</p>
            <div class="callout red">
              <strong>Critical Misconfiguration Warning:</strong> Setting <code>tensor_model_parallel_size</code> to 16 on 8-GPU nodes forces Tensor Parallelism to run two blocking All-Reduce operations per layer across two nodes over InfiniBand. Training speed will instantly drop by 50% to 80%. Always keep TP inside a single node's NVLink domain (typically 2, 4, or 8).
            </div>
          `
        },
        {
          heading: "5. Checkpointing Engineering: The Fault-Tolerance Lifeline for Multi-Day Runs",
          bodyHtml: `
            <p>Imagine running a 14-day pre-training job across 256 H200 GPUs (32 nodes). At that hardware scale, failure is not a question of "if", but "when". If a single GPU hits an uncorrectable ECC memory error (Xid 48, 63, or 94) or an optical transceiver drops a link, the entire synchronous gang job aborts within seconds.</p>
            <p><strong>Checkpointing</strong> is the only insurance policy protecting your compute spend, but poor checkpointing design can become a major performance bottleneck:</p>
            <ul>
              <li><strong>Huge Write Volume:</strong> A full training checkpoint must save more than weights. It also includes FP32 master weights, AdamW optimiser states, LR scheduler state, and DataLoader progress. A single full checkpoint for a 70B model can reach <strong>800 GB to 1 TB</strong>.</li>
              <li><strong>The Stall Cost of Synchronous Writes:</strong> If all GPUs pause training to write 1 TB synchronously to remote object storage, the entire 256-GPU cluster sits idle for minutes at a time, slashing effective training time (Goodput).</li>
              <li><strong>Industry-Standard Two-Stage Async Checkpointing:</strong>
                <ol>
                  <li>The training loop copies tensors from GPU HBM into host CPU RAM (pinned memory) or node-local <strong>Local NVMe</strong>. This takes only a few seconds, allowing the GPUs to resume the next training step immediately.</li>
                  <li>Background threads asynchronously persist the sharded checkpoint (using distributed checkpointing such as PyTorch DCP) to <strong>Nebius Shared Filesystem</strong> or stream it to <strong>Nebius Object Storage</strong>. Even if that node is later destroyed or replaced, training progress remains intact.</li>
                </ol>
              </li>
            </ul>
            <p>Do not confuse this with <strong>Activation Checkpointing (also called Gradient Checkpointing or Recomputation)</strong>, which deliberately discards selected intermediate activations during the forward pass and recomputes them during the backward pass. That technique trades roughly 25% to 33% extra compute for much lower VRAM usage. The names sound similar, but the goals are completely different.</p>
          `
        }
      ],
      examTraps: [
        "Confusing Activation Checkpointing (recomputing intermediate activations during the backward pass to save VRAM) with Model Checkpointing (periodically saving weights and optimiser states to Shared Filesystem or Object Storage for fault tolerance).",
        "If an exam question asks whether to set TP=16 or TP=8, PP=2 when scaling a 70B model across two 8x H100 nodes, the correct answer is always TP=8, PP=2 (or TP=8, DP=2 with FSDP), because Tensor Parallelism must stay inside a single node's NVLink domain.",
        "Underestimating mixed-precision training memory by counting only BF16 weights (2 bytes/param) while forgetting gradients, FP32 master weights, and AdamW states (at least 16 bytes/param before activations).",
        "Assuming Local NVMe is safe for durable checkpoints: Local NVMe is ephemeral storage. If a node fails and is replaced by Auto-Healing, all local data is lost. Checkpoints must be persisted to Shared Filesystem or Object Storage."
      ],
      keyTakeaways: [
        "A single training step consists of Forward, Loss, Backward, and Optimiser Step; mixed-precision training with AdamW requires around 16 bytes of static memory per parameter.",
        "Data Parallelism synchronises gradients via Ring All-Reduce, and multi-node scaling depends heavily on InfiniBand RDMA.",
        "ZeRO-1/2/3 and FSDP eliminate redundant copies across GPUs by sharding optimiser states, gradients, and weights, breaking the single-GPU memory wall.",
        "3D parallelism golden rule: keep TP inside a single node (NVLink), use PP across nodes by layer (with micro-batching to shrink bubbles), and use DP/FSDP to scale data across the cluster.",
        "Large-scale runs require periodic asynchronous checkpointing persisted safely to Shared Filesystem or Object Storage."
      ]
    },
    {
      id: "m4_l2",
      num: "4.2",
      title: "Choosing an Orchestration Model: Compute VMs vs Managed K8s vs Soperator (Slurm) vs Serverless",
      estMinutes: 25,
      vizId: "orch_viz",
      firstPrincipleHook: "Even when everyone is renting the same H200 GPUs on Nebius, why do pre-training teams insist on Soperator (Slurm), online inference teams pick Managed Kubernetes, small labs spin up a single Compute VM, and startups call Serverless APIs? Choosing the wrong orchestration layer either burns weeks of ops effort or deadlocks millions of dollars of GPUs.",
      sections: [
        {
          heading: "1. The Four Execution Models on Nebius and the Control Spectrum",
          bodyHtml: `
            <p>Nebius AI Cloud offers four execution models at different levels of abstraction. From full operating-system control to zero-infrastructure management, they form a clear spectrum of control versus operational overhead:</p>
            <ol>
              <li><strong>Compute VMs (Raw GPU Virtual Machines):</strong> The lowest-level IaaS option. You launch one or more Linux VMs with GPUs and InfiniBand via CLI, Terraform, or Console, connect over SSH, and manage drivers (or use a Nebius GPU image), Docker, and training scripts yourself. You get zero orchestration overhead and total freedom, but you must script scheduling, multi-node launches, failure recovery, and disk sync yourself.</li>
              <li><strong>Managed Kubernetes (Nebius MK8s):</strong> A managed control-plane container platform supporting GPU node groups (with GPU Operator and Network Operator pre-installed). Best suited for long-running microservices, online inference APIs (such as vLLM Deployments), data pre-processing pipelines, and cloud-native workloads that autoscale with traffic (HPA / Cluster Autoscaler).</li>
              <li><strong>Nebius Soperator (Slurm-on-Kubernetes):</strong> A cloud-native Slurm cluster deployed and operated automatically by a Kubernetes Operator. Underneath, it leverages Kubernetes and Nebius cloud APIs for automated lifecycle management, faulty node replacement, and observability. On top, it gives AI researchers the familiar Slurm queue (<code>sbatch</code> / <code>srun</code>) and shared environment (The Jail). It is the top choice for large multi-node synchronous training and HPC batch jobs.</li>
              <li><strong>Serverless / Ready-Made Inference Endpoints (such as Nebius AI Studio / Token Factory):</strong> Fully managed model inference. You manage zero GPU nodes, CUDA drivers, or scaling rules. You simply call open-weight models (or fine-tuned LoRAs) over a standard OpenAI-compatible REST API and pay per token or per request.</li>
            </ol>
          `
        },
        {
          heading: "2. The Core Scheduling Divide: Gang Scheduling vs Microservice Autoscaling",
          bodyHtml: `
            <p>Engineers moving from traditional cloud ops to AI CloudOps often ask: "If I already know Kubernetes, why not run all 128-GPU pre-training jobs directly on plain Kubernetes?" The answer lies in the opposite design assumptions of the two schedulers:</p>
            <ul>
              <li><strong>Microservice Mindset (Default Kubernetes <code>kube-scheduler</code>):</strong> Assumes every Pod is independent and useful on its own. If you request 16 Pods (8 GPUs each) while only 12 nodes are free, default Kubernetes schedules those 12 Pods and leaves the remaining 4 in <code>Pending</code>. For a web service, serving 75% of replicas is fine. For distributed training where all 16 nodes must handshake simultaneously to initialise NCCL, it is a disaster: those 12 nodes (96 GPUs) sit idle holding resources indefinitely. If a second job also grabs partial nodes, the cluster hits a <strong>resource deadlock</strong>.</li>
              <li><strong>HPC Batch Mindset (Slurm Native Gang Scheduling + Backfill):</strong> Slurm enforces strict <strong>Gang Scheduling (all-or-nothing)</strong>. Unless all 16 homogeneous GPU nodes (with optimal InfiniBand topology affinity) are ready together, not a single GPU is locked prematurely. While waiting for 16 nodes to free up, Slurm's <strong>Backfill scheduler</strong> intelligently slips smaller, shorter jobs (such as a 1-node, 30-minute evaluation run) into the temporary gaps without delaying the large job's planned start time, pushing cluster GPU utilisation to the maximum.</li>
            </ul>
            <div class="callout">
              <strong>Note:</strong> Kubernetes can simulate gang scheduling by installing extra plugins such as Volcano, Kueue, or Coscheduling alongside Kubeflow Training Operator (PyTorchJob). However, that adds significant integration and maintenance burden for the platform team. When your main workload is high-density multi-node training with shared researcher queues, <strong>Soperator</strong> gives you deep health-check and auto-healing integration out of the box with far less operational friction.
            </div>
          `
        },
        {
          heading: "3. Side-by-Side Architecture Comparison of All Four Execution Models",
          bodyHtml: `
            <div class="table-wrap">
              <table class="spec-table">
                <thead>
                  <tr>
                    <th>Evaluation Dimension</th>
                    <th>Compute VMs</th>
                    <th>Managed K8s (MK8s)</th>
                    <th>Soperator (Slurm-on-K8s)</th>
                    <th>Serverless / Ready-Made API</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Core Scheduling Model</strong></td>
                    <td>None (manual SSH / scripts)</td>
                    <td>Declarative container scheduling + HPA/VPA</td>
                    <td>Native Gang Scheduling + Priority/Fairshare + Backfill</td>
                    <td>Fully managed request routing and autoscaling</td>
                  </tr>
                  <tr>
                    <td><strong>Best-Fit Workloads</strong></td>
                    <td>Single-node debugging, early prototypes, custom OS/kernel experiments</td>
                    <td>Online LLM inference APIs, RAG microservices, multi-model serving, CI/CD pipelines</td>
                    <td>Multi-node large-scale pre-training, full fine-tuning, large batch inference, scientific simulation</td>
                    <td>Low-to-medium inference traffic, bursty spikes, rapid prototyping, teams with no dedicated infra engineers</td>
                  </tr>
                  <tr>
                    <td><strong>Multi-Node Training and Topology Awareness</strong></td>
                    <td>Manual fabric and hostfile setup</td>
                    <td>Requires extra setup (Kubeflow / Kueue / Topology plugins)</td>
                    <td><strong>Excellent</strong> (native InfiniBand topology awareness and NCCL integration)</td>
                    <td>Not applicable (inference or managed fine-tuning APIs only)</td>
                  </tr>
                  <tr>
                    <td><strong>Automated Fault Recovery</strong></td>
                    <td>Manual detection and rebuild</td>
                    <td>Pod restarts / Node Problem Detector node rebuilds</td>
                    <td><strong>Built-in active/passive GPU health checks and auto-replacement state machine</strong></td>
                    <td>Handled transparently by the platform (SLA-backed)</td>
                  </tr>
                  <tr>
                    <td><strong>Environment Consistency</strong></td>
                    <td>Low (prone to configuration drift)</td>
                    <td>High (immutable Docker/OCI container images)</td>
                    <td>High (The Jail shared root filesystem + Pyxis/Enroot containers)</td>
                    <td>No environment to manage</td>
                  </tr>
                  <tr>
                    <td><strong>Cost Structure</strong></td>
                    <td>Billed by VM uptime</td>
                    <td>Billed by node-pool uptime (can scale to zero via Autoscaler)</td>
                    <td>Billed by underlying K8s GPU worker nodes (requires manual or policy-based scale-down when idle)</td>
                    <td>Pay per token / request with zero idle waste</td>
                  </tr>
                  <tr>
                    <td><strong>Operational Complexity</strong></td>
                    <td>Low for 1 VM, very high for multi-node</td>
                    <td>Medium (requires K8s, Helm, Ingress, GPU Operator skills)</td>
                    <td>Low to medium (Soperator automates deployment; requires Slurm queue ops)</td>
                    <td>Very low (ready out of the box)</td>
                  </tr>
                </tbody>
              </table>
            </div>
          `
        },
        {
          heading: "4. Enterprise Decision Matrix: 10 High-Frequency Exam and Production Scenarios",
          bodyHtml: `
            <p>The NCO-201 exam frequently presents an enterprise scenario with specific constraints (team skills, traffic pattern, latency SLA, GPU scale, budget) and asks you to choose the right Nebius execution model. Memorise these 10 standard patterns:</p>
            <div class="table-wrap">
              <table class="spec-table">
                <thead>
                  <tr>
                    <th>Enterprise Scenario</th>
                    <th>Best Choice</th>
                    <th>Key Decision Rationale</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>1. 20 researchers share sixteen 8x H200 nodes, submitting 2-node to 8-node pre-training and fine-tuning jobs concurrently</td>
                    <td><strong>Soperator (Slurm)</strong></td>
                    <td>Requires fair-share queueing, gang scheduling to prevent deadlocks, a unified environment (The Jail), and automatic hardware self-healing</td>
                  </tr>
                  <tr>
                    <td>2. Global production customer-support bot running a custom fine-tuned Llama-3-70B, needing QPS-based autoscaling and canary rollouts</td>
                    <td><strong>Managed Kubernetes + vLLM</strong></td>
                    <td>Requires microservice rolling updates (canary/blue-green), Ingress load balancing, custom monitoring, and traffic-driven autoscaling</td>
                  </tr>
                  <tr>
                    <td>3. A startup must launch an AI summarisation feature in 3 days with highly bursty traffic (zero at night, spikes during the day) and no DevOps staff</td>
                    <td><strong>Serverless Inference Endpoints</strong></td>
                    <td>Zero ops overhead, pay-per-token pricing with no idle cost, and instant OpenAI-compatible SDK integration</td>
                  </tr>
                  <tr>
                    <td>4. A single researcher needs a quick 1x H100 machine running Jupyter Notebook to test a newly written custom CUDA kernel</td>
                    <td><strong>Compute VM</strong></td>
                    <td>No cluster control plane needed; fastest path to full root access and bare single-node hardware for interactive debugging</td>
                  </tr>
                  <tr>
                    <td>5. Nightly offline batch inference over 50 million video frames, optimising for maximum throughput per dollar</td>
                    <td><strong>Soperator (Slurm) or K8s Batch Job</strong></td>
                    <td>If a training cluster already exists, use Soperator off-peak backfill to absorb idle GPUs; otherwise use MK8s with Autoscaler to scale down to zero after completion</td>
                  </tr>
                  <tr>
                    <td>6. Multi-tenant internal AI platform hosting an Embedding API, Vector DB, RAG app servers, and vLLM inference together</td>
                    <td><strong>Managed Kubernetes</strong></td>
                    <td>Mixed CPU and GPU node pools, namespace RBAC isolation, and unified service mesh for heterogeneous microservices</td>
                  </tr>
                  <tr>
                    <td>7. Financial compliance model training that must run continuously for 21 days, automatically isolating bad GPUs and resuming from checkpoints</td>
                    <td><strong>Soperator (Slurm)</strong></td>
                    <td>Built-in active/passive GPU health checks and automated node replacement designed specifically for long-running multi-node training</td>
                  </tr>
                  <tr>
                    <td>8. Internal document translation using standard open-weight models (DeepSeek, Qwen, Llama) with no need for custom engine tuning</td>
                    <td><strong>Serverless / Ready-Made API</strong></td>
                    <td>No reason to manage GPU clusters for mainstream open models; managed endpoints deliver the best cost and time-to-value</td>
                  </tr>
                  <tr>
                    <td>9. Migrating an existing on-premises university or enterprise HPC workflow to the cloud with minimal changes</td>
                    <td><strong>Soperator (Slurm)</strong></td>
                    <td>Existing <code>#SBATCH</code> scripts and researcher habits transfer directly with almost zero refactoring</td>
                  </tr>
                  <tr>
                    <td>10. Validating raw network fabric performance by running native <code>nccl-tests</code> and <code>ib_write_bw</code> between two cross-rack H200 nodes</td>
                    <td><strong>Compute VMs (same GPU Cluster)</strong></td>
                    <td>Removes container and scheduler layers to benchmark the raw InfiniBand fabric cleanly</td>
                  </tr>
                </tbody>
              </table>
            </div>
          `
        },
        {
          heading: "5. Standard Production Hybrid Pattern: The Training-to-Serving Pipeline",
          bodyHtml: `
            <p>Real AI organisations almost never force the entire company onto a single orchestration model. The healthiest, most cost-effective architecture is a <strong>decoupled hybrid deployment</strong>:</p>
            <ul>
              <li><strong>Training Side (Soperator Cluster):</strong> Concentrates InfiniBand-connected high-end GPU nodes (H200 / B200) under Slurm queues to maximise GPU utilisation. Once a model finishes training and passes automated evaluation, its Safetensors weights are published to <strong>Nebius Object Storage</strong> as the single source of truth.</li>
              <li><strong>Serving Side (Managed Kubernetes or Serverless):</strong> Kept separate from the training scheduler so large training runs never pre-empt low-latency online inference SLAs. Inference runs on an independent MK8s cluster with vLLM pulling the latest model version from Object Storage onto Local NVMe, scaling independently via Ingress and HPA in response to live user traffic.</li>
            </ul>
          `
        }
      ],
      examTraps: [
        "Picking Soperator for a high-traffic, autoscaling online inference API: Slurm is built for batch jobs and gang scheduling, not HTTP load balancing or second-level QPS microservice autoscaling.",
        "Picking raw Compute VMs or plain Kubernetes (without gang plugins) for 128-GPU multi-node pre-training shared by a team: Compute VMs lack queueing and auto-healing, while default Kubernetes risks resource deadlocks without gang scheduling.",
        "Ignoring the economic boundary of Serverless: if inference traffic is steady and saturated 24/7, long-term per-token pricing can cost more than self-managed Managed K8s + vLLM on dedicated GPU nodes. Serverless shines for bursty traffic, low utilisation, and zero-ops launches."
      ],
      keyTakeaways: [
        "Compute VMs give maximum freedom and minimal abstraction, fitting single-node development, custom debugging, and raw benchmarks, not multi-user cluster management.",
        "Managed Kubernetes excels at online microservices, inference APIs, mixed CPU/GPU pipelines, and autoscaling.",
        "Soperator (Slurm-on-K8s) is the gold standard for large multi-node distributed training, providing gang scheduling, backfill, The Jail, and automated hardware self-healing.",
        "Serverless Endpoints eliminate infrastructure ops and idle billing, making them ideal for fast launches and spiky standard-model inference."
      ]
    },
    {
      id: "m4_l3",
      num: "4.3",
      title: "Deep Dive into Nebius Soperator (Slurm-on-Kubernetes) Architecture",
      estMinutes: 30,
      vizId: "sop_viz",
      firstPrincipleHook: "Building a traditional bare-metal Slurm cluster often takes weeks of Ansible scripting, keeping Linux packages aligned across hundreds of machines, and writing custom scripts to swap bad GPUs. How does Nebius's open-source Soperator turn an entire HPC supercomputer into a declarative, self-healing cloud-native cluster using a Kubernetes Operator?",
      sections: [
        {
          heading: "1. Why Slurm-on-Kubernetes? Soperator's Core Design Philosophy",
          bodyHtml: `
            <p>Traditional bare-metal Slurm clusters suffer from two painful operational weaknesses. First, node lifecycle management is fragile: OS upgrades, scaling out, and replacing broken hardware all demand heavy manual intervention. Second, they lack modern declarative infrastructure and cloud-native observability. Conversely, plain Kubernetes excels at managing node pools, networking, storage volumes, and Prometheus metrics, but its scheduling model does not match the Slurm batch workflow AI researchers rely on.</p>
            <p><strong>Nebius Soperator</strong> combines the best of both worlds by running a dedicated <strong>Kubernetes Operator</strong> on top of Managed Kubernetes:</p>
            <ul>
              <li><strong>For Infrastructure Operations (CloudOps):</strong> The entire Slurm cluster is a declarative <code>SlurmCluster</code> Custom Resource (CR). Scaling worker nodes, resizing controllers, upgrading Slurm versions, and shipping DCGM and Slurm metrics to Grafana all happen through standard Kubernetes and Terraform workflows.</li>
              <li><strong>For AI Research and Training Teams (ML Engineers):</strong> Researchers never need to learn <code>kubectl</code> or write YAML. They connect via standard SSH to a <strong>Login Node</strong> and use <code>sbatch</code>, <code>srun</code>, <code>squeue</code>, and a shared filesystem just like on a traditional supercomputer.</li>
            </ul>
          `
        },
        {
          heading: "2. The SlurmCluster Custom Resource and Core Component Topology",
          bodyHtml: `
            <p>When the Soperator controller detects a new or updated <code>SlurmCluster</code> CR, it automatically reconciles five core component groups inside Kubernetes:</p>
            <div class="table-wrap">
              <table class="spec-table">
                <thead>
                  <tr>
                    <th>Component</th>
                    <th>Underlying K8s Resource</th>
                    <th>Target Node Pool</th>
                    <th>Core Responsibility</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Controller (<code>slurmctld</code>)</strong></td>
                    <td>StatefulSet + PVC</td>
                    <td>CPU System Node Pool</td>
                    <td>The brain of the Slurm cluster: manages job queues, resource allocation, node states, and scheduling decisions, with state persisted on a dedicated volume.</td>
                  </tr>
                  <tr>
                    <td><strong>Accounting (<code>slurmdbd</code> + MariaDB)</strong></td>
                    <td>StatefulSet + DB</td>
                    <td>CPU System Node Pool</td>
                    <td>Records historical job runtimes and GPU usage (queried via <code>sacct</code>), fair-share weights, and user QOS quotas.</td>
                  </tr>
                  <tr>
                    <td><strong>Login Nodes</strong></td>
                    <td>Deployment / StatefulSet + LoadBalancer Service</td>
                    <td>CPU Login Node Pool</td>
                    <td>Provides public or private SSH entry (default port 22) for researchers to edit scripts, submit <code>sbatch</code> jobs, and monitor progress. Never runs heavy GPU compute.</td>
                  </tr>
                  <tr>
                    <td><strong>Worker Nodes (<code>slurmd</code>)</strong></td>
                    <td>StatefulSet / NodeSet (1 Pod owns 1 physical GPU node)</td>
                    <td>GPU Compute Node Pool (e.g. 8x H200 + IB)</td>
                    <td>The compute workhorses. Each Worker Pod gets direct access to all 8 GPUs, InfiniBand NICs, and Local NVMe on its host, and mounts The Jail.</td>
                  </tr>
                  <tr>
                    <td><strong>Exporter &amp; Telemetry</strong></td>
                    <td>Deployment / DaemonSet</td>
                    <td>Cluster-wide</td>
                    <td>Integrates <code>slurm-exporter</code>, NVIDIA DCGM Exporter, and Fluent Bit to send queue latency, GPU temperature, Xid errors, and NCCL logs to Prometheus / Grafana.</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p>Below is a simplified yet realistic <code>SlurmCluster</code> Custom Resource YAML snippet showing the key configuration fields:</p>
            <pre class="terminal"><span class="t-cyan">apiVersion:</span> slurm.nebius.ai/v1alpha1
<span class="t-cyan">kind:</span> SlurmCluster
<span class="t-cyan">metadata:</span>
  <span class="t-cyan">name:</span> ml-training-cluster
  <span class="t-cyan">namespace:</span> soperator
<span class="t-cyan">spec:</span>
  <span class="t-cyan">clusterType:</span> gpu                     <span class="t-dim"># Enables GPU and InfiniBand Slurm settings</span>
  <span class="t-cyan">partitionConfiguration:</span>
    <span class="t-cyan">configType:</span> default                <span class="t-dim"># Defines Slurm partitions and default parameters</span>
  <span class="t-cyan">populateJail:</span>
    <span class="t-cyan">image:</span> cr.eu-north1.nebius.cloud/soperator/jail-image:latest  <span class="t-dim"># Initialises The Jail root filesystem image</span>
  <span class="t-cyan">slurmNodes:</span>
    <span class="t-cyan">controller:</span>
      <span class="t-cyan">size:</span> 1                          <span class="t-dim"># Number of slurmctld controller replicas</span>
    <span class="t-cyan">login:</span>
      <span class="t-cyan">size:</span> 2                          <span class="t-dim"># Two Login Nodes for high-availability SSH access</span>
      <span class="t-cyan">sshdConfigMapRefName:</span> sshd-cfg
    <span class="t-cyan">worker:</span>
      <span class="t-cyan">size:</span> 16                         <span class="t-dim"># Sixteen 8x H200 GPU Workers (128 GPUs total)</span>
      <span class="t-cyan">slurmNodeExtra:</span> '{"GRES":"gpu:8"}'
      <span class="t-cyan">volumes:</span>
        <span class="t-cyan">jail:</span>
          <span class="t-cyan">volumeSourceName:</span> jail-shared-fs   <span class="t-dim"># Shared Filesystem PVC mounted by all nodes</span>
        <span class="t-cyan">jailSubMounts:</span>
          - <span class="t-cyan">name:</span> datasets
            <span class="t-cyan">mountPath:</span> /mnt/datasets         <span class="t-dim"># Extra high-speed dataset volume mount</span>
    <span class="t-cyan">accounting:</span>
      <span class="t-cyan">enabled:</span> true                    <span class="t-dim"># Enables slurmdbd accounting and fair-share scheduling</span></pre>
          `
        },
        {
          heading: "3. The Jail: How a Shared Root Filesystem Eliminates Environment Drift",
          bodyHtml: `
            <p>One of the most frustrating silent killers in multi-node distributed training is <strong>environment drift</strong>: node 1 has PyTorch 2.4 and NCCL 2.21, while node 14 received an update to NCCL 2.22. Halfway through a run, the job crashes with a hard-to-reproduce segmentation fault or deadlock.</p>
            <p>Soperator solves this with a clean architectural pattern called <strong>The Jail</strong>:</p>
            <ul>
              <li><strong>Single Shared Root Filesystem:</strong> During cluster bootstrap, the <code>populateJail</code> Job unpacks a complete Linux root filesystem (containing CUDA toolkits, Slurm clients, MPI, and a base Python environment) onto a high-throughput <strong>Nebius Shared Filesystem</strong> mounted via a CSI PVC.</li>
              <li><strong>Every Node <code>chroot</code>s Into the Same World:</strong> Both <strong>Login Nodes</strong> and all <strong>Ephemeral Worker Nodes</strong> mount this Shared Filesystem on startup and <code>chroot</code> into it as the user execution root.</li>
              <li><strong>Zero Drift and Instant Consistency:</strong> When a researcher runs <code>pip install</code>, edits <code>/etc</code>, compiles a custom C++/CUDA extension, or drops training code on the Login Node, all 16 Worker nodes see the <strong>exact same filesystem</strong> within milliseconds. There is no need for <code>rsync</code> or manual image rebuilds.</li>
              <li><strong>Why Worker Nodes Can Be Ephemeral:</strong> Because user home directories, code, and environments live durably in The Jail (Shared Filesystem) and separate data volumes, the GPU Worker nodes themselves are completely stateless. If a physical host fails, Soperator can destroy it without hesitation and spin up a fresh node, which mounts The Jail and rejoins training within minutes.</li>
              <li><strong>Pyxis / Enroot Container Support:</strong> When different teams need isolated framework versions, Soperator also ships with native <strong>Pyxis + Enroot</strong>, letting users run OCI/Docker images unprivileged via <code>srun --container-image=...</code>, combining shared convenience with container isolation.</li>
            </ul>
          `
        },
        {
          heading: "4. Active and Passive GPU Health Checks",
          bodyHtml: `
            <p>In a large GPU cluster, a degraded node that appears alive while quietly throttling or producing memory errors (a grey failure or straggler) is more dangerous than a dead node. It slows down an entire 256-GPU synchronous job without immediately crashing it. Soperator uses a two-layer defence to catch bad GPUs early:</p>
            <div class="table-wrap">
              <table class="spec-table">
                <thead>
                  <tr>
                    <th>Check Type</th>
                    <th>When It Runs</th>
                    <th>Typical Tests and Signals</th>
                    <th>Core Purpose</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Active Health Checks (Intrusive)</strong></td>
                    <td>When a node first joins the cluster, before a job starts (Prolog), after a job ends (Epilog), or while a node is quarantined</td>
                    <td>
                      <ul>
                        <li><strong>NVIDIA DCGM Diagnostics</strong> (Level 2/3 hardware diagnostics)</li>
                        <li><strong>CUDA Tests:</strong> <code>deviceQuery</code> (verifies GPU count and PCIe detection) and <code>vectorAdd</code> (verifies basic CUDA kernel execution)</li>
                        <li><strong>NCCL All-Reduce Benchmarks:</strong> verifies intra-node NVLink and inter-node InfiniBand bandwidth meet thresholds</li>
                        <li><strong>RAM / GPU stress and memory bandwidth checks</strong></li>
                      </ul>
                    </td>
                    <td>Actively stress-test GPUs and fabric before scheduling expensive multi-node jobs, keeping faulty nodes out of production.</td>
                  </tr>
                  <tr>
                    <td><strong>Passive Health Checks (Background Monitoring)</strong></td>
                    <td>Continuously with low overhead while jobs are running (via Soperator health components and DCGM Exporter)</td>
                    <td>
                      <ul>
                        <li><strong>NVIDIA Xid Critical Errors</strong> (e.g. Xid 48 Double-Bit ECC, Xid 79 GPU Fallen Off Bus, Xid 94/95 Contained/Uncontained ECC)</li>
                        <li><strong>Surges in Uncorrectable ECC Error counts</strong></li>
                        <li><strong>GPU overheating triggering Thermal Throttling</strong></li>
                        <li><strong>NVLink / InfiniBand port Link Down events</strong></li>
                      </ul>
                    </td>
                    <td>Detect sudden hardware faults during live runs without interrupting healthy training.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          `
        },
        {
          heading: "5. The Soperator Auto-Healing State Machine",
          bodyHtml: `
            <p>Detecting a fault is only half the battle. Soperator's biggest production value is wiring Slurm node states directly to Nebius cloud infrastructure APIs through an automated <strong>Auto-Healing State Machine</strong>, saving on-call engineers from middle-of-the-night manual node swaps:</p>
            <ol>
              <li><strong>Stage 1: Normal Operation (<code>idle</code> / <code>alloc</code>):</strong> The node accepts Slurm jobs normally while Passive Checks monitor hardware telemetry in the background.</li>
              <li><strong>Stage 2: Fault Trigger Marked <code>[node_problem]</code>:</strong> When a job aborts abnormally, a Prolog/Epilog Active Check fails, or a Passive Check spots a suspicious error, Soperator does not immediately delete the VM (which could falsely kill healthy hardware due to a software bug). Instead, it marks the Slurm node <strong><code>drain</code> (or <code>drng</code>)</strong> with reason <code>[node_problem]</code> so no new jobs land on it.</li>
              <li><strong>Stage 3: Quarantine in <code>suspicious</code> Reservation for Deep Diagnostics:</strong> Once any remaining work clears, Soperator moves the node into a dedicated <code>suspicious</code> reservation and automatically runs intensive Active Health Checks (deep DCGM diagnostics, CUDA, and NCCL tests).</li>
              <li><strong>Stage 4A (False Alarm / Transient Software Glitch):</strong> If all deep diagnostics pass, the hardware is confirmed healthy. Soperator clears the flag, removes the node from quarantine, and returns it to <code>idle</code> for production scheduling.</li>
              <li><strong>Stage 4B (Confirmed Hardware Fault Escalated to <code>[hardware_problem]</code>):</strong> If deep diagnostics fail again (for example, confirmed uncorrectable ECC errors or dead NVLink), Soperator escalates the reason to <strong><code>[hardware_problem]</code></strong>, permanently isolates the node, and triggers the Kubernetes / Nebius node controller to terminate the broken VM and provision a brand-new healthy GPU host. Once the replacement passes onboarding Active Checks, it enters production automatically.</li>
            </ol>
            <div class="callout cyan">
              <strong>Key Exam Identifiers:</strong> Seeing <code>[node_problem]</code> in <code>sinfo -R</code> means the node is quarantined for re-verification (not yet convicted). Seeing <code>[hardware_problem]</code> means a hardware fault is confirmed and Soperator is isolating and replacing the physical node.
            </div>
          `
        }
      ],
      examTraps: [
        "Thinking you must manually install Python packages or sync code to every Worker node: Soperator uses The Jail (a single Shared Filesystem mounted and chrooted across Login and all Workers) to guarantee identical environments.",
        "Confusing Active Checks with Passive Checks: Active Checks occupy the GPU to run real workloads (DCGM diag, CUDA vectorAdd, NCCL All-Reduce) and can only run when idle or quarantined; Passive Checks watch Xid, ECC, and link states continuously in the background without disturbing live training.",
        "Treating <code>[node_problem]</code> as a confirmed hardware failure: <code>[node_problem]</code> is stage-one drain and quarantine verification. Only a failed re-test escalates to <code>[hardware_problem]</code> and triggers physical node replacement.",
        "Running heavy compute on a Login Node: Login Nodes are CPU nodes meant only for editing, file management, and submitting Slurm jobs. Heavy builds or GPU workloads must be sent to Workers via <code>srun</code> or <code>sbatch</code>."
      ],
      keyTakeaways: [
        "Soperator manages a <code>SlurmCluster</code> CR via a Kubernetes Operator, combining cloud-native Kubernetes operations with Slurm HPC scheduling.",
        "Core components include Controller (<code>slurmctld</code>), Accounting (<code>slurmdbd</code>), Login Nodes, stateless GPU Worker Nodes (<code>slurmd</code>), and telemetry Exporters.",
        "The Jail gives Login and Worker nodes a single shared Shared Filesystem root, eliminating multi-node environment drift and enabling fast replacement of ephemeral Workers.",
        "Two-layer health checks (Active + Passive) paired with a two-stage auto-healing state machine (<code>[node_problem]</code> -> <code>suspicious</code> -> <code>[hardware_problem]</code> -> node replacement) keep long multi-node runs resilient."
      ]
    },
    {
      id: "m4_l4",
      num: "4.4",
      title: "Live Slurm Operations: Submitting, Tracking, and Real-Time Troubleshooting",
      estMinutes: 25,
      vizId: null,
      firstPrincipleHook: "The cluster is up, but when a 16-node, 128-H200 training run sits in PD state for three hours, or a node shows drng while a live job is still running on it, one careless scancel or restart can wipe out dozens of GPU-hours. This lesson equips you with every live Slurm command you need in production.",
      sections: [
        {
          heading: "1. Line-by-Line Anatomy of a Multi-Node #SBATCH Training Script",
          bodyHtml: `
            <p>The standard way to submit multi-node PyTorch training on Soperator (or any Slurm cluster) is a batch script (such as <code>train_70b.sbatch</code>) combining <code>#SBATCH</code> resource directives, NCCL InfiniBand tuning variables, and <code>srun</code> launching <code>torchrun</code>. Understand the engineering role of every line below:</p>
            <pre class="terminal"><span class="t-dim">#!/bin/bash</span>
<span class="t-cyan">#SBATCH --job-name=llama3-70b-pretrain</span>   <span class="t-dim"># Job name for tracking in squeue and Grafana</span>
<span class="t-cyan">#SBATCH --partition=main</span>                 <span class="t-dim"># Target Slurm partition (node group)</span>
<span class="t-cyan">#SBATCH --nodes=4</span>                        <span class="t-dim"># Request 4 physical GPU nodes (all-or-nothing Gang Scheduling)</span>
<span class="t-cyan">#SBATCH --ntasks-per-node=1</span>              <span class="t-dim"># Launch 1 torchrun launcher process per node (which spawns 8 GPU workers)</span>
<span class="t-cyan">#SBATCH --gpus-per-node=8</span>                <span class="t-dim"># Allocate all 8 GPUs per node (4 x 8 = 32 GPUs)</span>
<span class="t-cyan">#SBATCH --cpus-per-task=128</span>              <span class="t-dim"># Provide enough CPU cores for multi-threaded DataLoader pre-processing</span>
<span class="t-cyan">#SBATCH --exclusive</span>                      <span class="t-dim"># Claim the whole node so noisy neighbours cannot contend on PCIe/RAM/network</span>
<span class="t-cyan">#SBATCH --time=24:00:00</span>                  <span class="t-dim"># Maximum wall-clock limit (Slurm kills the job if exceeded)</span>
<span class="t-cyan">#SBATCH --signal=B:SIGTERM@300</span>           <span class="t-dim"># Send SIGTERM 300 seconds before timeout so code can save a graceful checkpoint</span>
<span class="t-cyan">#SBATCH --output=/mnt/shared/logs/%x-%j.out</span>  <span class="t-dim"># %x=job name, %j=JobID; always write logs to shared storage</span>
<span class="t-cyan">#SBATCH --error=/mnt/shared/logs/%x-%j.err</span>

<span class="t-dim"># 1. Determine rendezvous master IP and port</span>
<span class="t-gold">export MASTER_ADDR</span>=$(scontrol show hostnames "$SLURM_JOB_NODELIST" | head -n 1)
<span class="t-gold">export MASTER_PORT</span>=29500

<span class="t-dim"># 2. Ensure NCCL uses InfiniBand RDMA and emits key diagnostic logs</span>
<span class="t-gold">export NCCL_IB_DISABLE</span>=0                 <span class="t-dim"># 0 = enforce InfiniBand; never accidentally set to 1</span>
<span class="t-gold">export NCCL_DEBUG</span>=INFO                   <span class="t-dim"># Print selected transport at startup (verify NET/IB appears)</span>
<span class="t-gold">export TORCH_NCCL_ASYNC_ERROR_HANDLING</span>=1 <span class="t-dim"># Abort fast if any node dies instead of hanging the cluster</span>

<span class="t-dim"># 3. Launch Enroot/Pyxis container and torchrun across all 4 nodes via srun</span>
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
            <p>Pay special attention to <code>#SBATCH --signal=B:SIGTERM@300</code>. On long runs, this tells Slurm to warn the batch script 5 minutes before hitting the <code>--time</code> cap. Your training code catches the signal, flushes one final checkpoint, and exits cleanly so zero progress from the final hours is lost.</p>
          `
        },
        {
          heading: "2. sbatch vs srun vs salloc: Exact Differences Between the Three Submission Commands",
          bodyHtml: `
            <p>Slurm newcomers often mix up <code>sbatch</code> and <code>srun</code>. Each command has a distinct execution mode and purpose:</p>
            <div class="table-wrap">
              <table class="spec-table">
                <thead>
                  <tr>
                    <th>Command</th>
                    <th>Execution Mode</th>
                    <th>Effect of SSH Disconnect</th>
                    <th>Best Use Case</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><code>sbatch script.sh</code></td>
                    <td><strong>Asynchronous batch submission</strong> (returns a Job ID immediately; queued and run in the background)</td>
                    <td>Safe: job keeps running on Workers and writes output to log files</td>
                    <td>All production multi-node training, long fine-tuning runs, and automated overnight batch jobs</td>
                  </tr>
                  <tr>
                    <td><code>srun --gpus=1 --pty bash</code></td>
                    <td><strong>Synchronous blocking execution</strong> (requests resources and creates a job step; streams stdout directly to your terminal)</td>
                    <td>Usually terminates the interactive job step when the connection drops</td>
                    <td>1. Launching an interactive shell for debugging; 2. <strong>Inside an sbatch script</strong> to launch a command in parallel across every allocated Worker node</td>
                  </tr>
                  <tr>
                    <td><code>salloc --nodes=2 --gpus-per-node=8</code></td>
                    <td><strong>Interactive resource allocation</strong> (reserves nodes without immediately running a command, allowing multiple <code>srun</code> calls on the same allocation)</td>
                    <td>Closing the shell releases the entire node allocation</td>
                    <td>Iteratively editing code and running repeated <code>srun</code> NCCL tests on the same 2 nodes without re-queueing each time</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="callout red">
              <strong>Common Mistake:</strong> Writing <code>python train.py</code> directly inside an <code>sbatch</code> script without prefixing it with <code>srun</code>. The script will run only on the first allocated node while the other 3 allocated GPU nodes sit completely idle at 0% utilisation.
            </div>
          `
        },
        {
          heading: "3. squeue States and Pending Reason Codes Troubleshooting Guide",
          bodyHtml: `
            <p>Right after submitting a job, run <code>squeue</code> (or a custom format such as <code>squeue -o "%.10i %.20j %.8u %.4t %.10M %.6D %R"</code>) to inspect job status. Common state codes (ST) are <code>PD</code> (Pending), <code>R</code> (Running), <code>CG</code> (Completing), <code>CD</code> (Completed), and <code>F</code> (Failed).</p>
            <p>When a job stays stuck in <code>PD</code>, the final column <code>NODELIST(REASON)</code> tells you the root cause directly:</p>
            <div class="table-wrap">
              <table class="spec-table">
                <thead>
                  <tr>
                    <th>Pending Reason Code</th>
                    <th>Underlying Meaning</th>
                    <th>CloudOps Diagnosis and Fix</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><code>(Resources)</code></td>
                    <td>The job is at the front of the queue, but not enough free GPUs/nodes are available yet to satisfy its gang request</td>
                    <td>Normal queueing. Run <code>squeue --start -j &lt;jobid&gt;</code> for the estimated start time and <code>sinfo</code> to see what large jobs currently hold nodes.</td>
                  </tr>
                  <tr>
                    <td><code>(Priority)</code></td>
                    <td>Higher-priority jobs (higher fair-share score or higher QOS) are ahead in the queue waiting for resources</td>
                    <td>Run <code>sprio -j &lt;jobid&gt;</code> to inspect the priority breakdown and verify whether higher-priority queues are ahead.</td>
                  </tr>
                  <tr>
                    <td><code>(ReqNodeNotAvail)</code></td>
                    <td><strong>High-frequency exam topic!</strong> The requested nodes (or nodes matching the request) are unavailable because they are <code>drain</code>, <code>down</code>, in a <code>maint</code> reservation, or quarantined by Soperator</td>
                    <td>Immediately run <code>sinfo -R</code> to see which nodes are <code>drain</code>/<code>down</code>, and run <code>scontrol show reservation</code> to check for <code>suspicious</code> or maintenance reservations blocking capacity.</td>
                  </tr>
                  <tr>
                    <td><code>(AssocGrpGRES)</code> / <code>(QOSMaxGRESPerUser)</code></td>
                    <td>The user or account has hit the GPU quota cap configured in <code>slurmdbd</code></td>
                    <td>Run <code>sacctmgr show assoc where user=&lt;user&gt;</code> to inspect limits; wait for existing jobs to finish or ask an admin to adjust QOS.</td>
                  </tr>
                  <tr>
                    <td><code>(BadConstraints)</code></td>
                    <td>The job requested hardware that does not exist in the cluster (for example, <code>--gpus-per-node=16</code> on 8-GPU nodes or a misspelled <code>--constraint</code>)</td>
                    <td>Run <code>scontrol show node</code> to confirm valid GRES and feature names, fix the <code>#SBATCH</code> script, and resubmit.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          `
        },
        {
          heading: "4. Node Diagnostics in Action: sinfo, sinfo -R, and scontrol",
          bodyHtml: `
            <p>To read the pulse of the entire cluster, <code>sinfo</code> and <code>scontrol</code> are your daily CloudOps stethoscopes:</p>
            <pre class="terminal"><span class="t-dim"># 1. View node state distribution across partitions</span>
$ sinfo
PARTITION AVAIL  TIMELIMIT  NODES  STATE NODELIST
main*        up   infinite     12  alloc worker-[0-11]
main*        up   infinite      2   idle worker-[12-13]
main*        up   infinite      1   drng worker-14
main*        up   infinite      1  drain worker-15

<span class="t-dim"># 2. Most important command: list offline reasons for all abnormal nodes</span>
$ sinfo -R
REASON                                   USER      TIMESTAMP           NODELIST
[node_problem] DCGM diag failed          soperator 2026-04-10T03:12:44 worker-14
[hardware_problem] Xid 48 ECC error      soperator 2026-04-10T02:50:11 worker-15

<span class="t-dim"># 3. Inspect full hardware topology, GRES, and state details for a single node</span>
$ scontrol show node worker-15

<span class="t-dim"># 4. Inspect detailed resource allocation, start time, and exit code for a job</span>
$ scontrol show job 48291</pre>
            <p>Make sure you can distinguish these <strong>Slurm node state codes</strong> cleanly:</p>
            <ul>
              <li><strong><code>idle</code>:</strong> Completely free and ready for new jobs.</li>
              <li><strong><code>alloc</code>:</strong> All cores/GPUs on the node are fully allocated to running jobs.</li>
              <li><strong><code>mix</code>:</strong> Partially allocated; remaining capacity can still accept non-exclusive jobs.</li>
              <li><strong><code>drng</code> (DRAINING):</strong> Marked to go offline. <strong>No new jobs will be scheduled here, but currently running jobs continue until natural completion.</strong> This is the safest state for live maintenance.</li>
              <li><strong><code>drain</code> (DRAINED):</strong> All prior jobs have finished; the node is now empty and isolated for diagnostics or maintenance.</li>
              <li><strong><code>down</code>:</strong> Unreachable or forcibly marked faulty; any jobs running on it are aborted.</li>
              <li><strong><code>comp</code> (COMPLETING):</strong> A job just finished and <code>slurmd</code> is cleaning up processes and running Epilog scripts. If a node stays stuck in <code>comp</code> for several minutes, suspect a zombie GPU process stuck in uninterruptible sleep (<code>D</code> state) or a hung shared filesystem mount.</li>
            </ul>
          `
        },
        {
          heading: "5. Safety Rules While Live Multi-Node Training Is Running",
          bodyHtml: `
            <p>When a 16-node H200 training run is 40 hours in, every operational action must follow strict safety rules:</p>
            <ol>
              <li><strong>Always Drain First, Never Jump to Down:</strong> To perform maintenance or upgrades on a node, run <code>scontrol update NodeName=worker-14 State=DRAIN Reason="planned maintenance"</code>. The node moves smoothly into <code>drng</code> so live training reaches its next checkpoint or finishes safely. Never force <code>State=DOWN</code> or run <code>kubectl delete pod</code> blindly on an active worker.</li>
              <li><strong>Signal Before Hard Cancel:</strong> If you must stop a job early, send <code>scancel --signal=SIGTERM &lt;jobid&gt;</code> (or <code>--batch</code> to signal the main script) and give the training process 2 to 5 minutes to flush a final checkpoint. Only run a plain <code>scancel &lt;jobid&gt;</code> if it fails to exit after writing.</li>
              <li><strong>Respect Soperator-Managed States:</strong> Never manually run <code>scontrol update State=RESUME</code> to force a node marked <code>[hardware_problem]</code> back online. Doing so bypasses health checks and sends the next multi-node training job straight onto the same broken GPU.</li>
              <li><strong>Do Not Mutate Live Packages in The Jail:</strong> The Jail makes package updates effortless, which also makes them dangerous during active runs. Never run <code>pip install --upgrade torch</code> on the Login Node while a big job is importing from that shared environment. Production runs should pin immutable Enroot container images or versioned virtual environments.</li>
            </ol>
          `
        }
      ],
      examTraps: [
        "Thinking <code>drng</code> (Draining) means running jobs on that node have already been killed: <code>drng</code> stops only new jobs while letting current jobs finish safely. It changes to <code>drain</code> only after the node is empty.",
        "Blindly waiting when you see <code>PD (ReqNodeNotAvail)</code>: this code usually means nodes are <code>drain</code>/<code>down</code> or locked in a <code>suspicious</code> or maintenance reservation. Check <code>sinfo -R</code> and <code>scontrol show reservation</code> immediately.",
        "Setting <code>--nodes=4</code> in an <code>sbatch</code> script but forgetting <code>srun</code> before <code>torchrun</code>, causing only the head node to compute while the other 3 nodes sit idle.",
        "Manually forcing a Soperator <code>[hardware_problem]</code> node back to <code>RESUME</code>, re-introducing a faulty GPU into the training pool."
      ],
      keyTakeaways: [
        "A standard multi-node training script combines <code>#SBATCH</code> directives, <code>MASTER_ADDR</code> setup, NCCL InfiniBand variables, and <code>srun</code> launching <code>torchrun</code>.",
        "Use <code>sbatch</code> for asynchronous production batch jobs, and <code>srun</code> for interactive debugging or launching parallel steps across nodes inside <code>sbatch</code>.",
        "<code>squeue</code> Pending Reason Codes (especially <code>Resources</code>, <code>Priority</code>, and <code>ReqNodeNotAvail</code>) are your first clue for queue delays.",
        "<code>sinfo -R</code> is the fastest command to inspect node faults and Soperator auto-healing reasons (<code>[node_problem]</code> / <code>[hardware_problem]</code>).",
        "Live ops golden rules: use <code>DRAIN</code> for maintenance, send <code>SIGTERM</code> before hard-cancelling, never overwrite live shared packages, and never force broken nodes back online."
      ]
    },
    {
      id: "m4_l5",
      num: "4.5",
      title: "LLM Inference Engines (vLLM) and Ready-Made Inference Apps Deep Dive",
      estMinutes: 25,
      vizId: null,
      firstPrincipleHook: "Why does the same H200 GPU take 3 seconds to produce the first word of a 10,000-word document summary, yet stream the rest at lightning speed? And why does latency suddenly spike when concurrent users rise from 20 to 80 even though GPU compute still looks under-utilised? Understanding the physics of Prefill, Decode, and KV Cache unlocks LLM inference tuning.",
      sections: [
        {
          heading: "1. Two Physical Phases of LLM Inference: Prefill (Compute-Bound) vs Decode (Bandwidth-Bound)",
          bodyHtml: `
            <p>Autoregressive LLM text generation splits into two phases with opposite hardware bottlenecks:</p>
            <div class="table-wrap">
              <table class="spec-table">
                <thead>
                  <tr>
                    <th>Dimension</th>
                    <th>Prefill Phase (Prompt Processing)</th>
                    <th>Decode Phase (Token-by-Token Generation)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>What Happens</strong></td>
                    <td>Processes the entire user prompt (for example, 4,000 tokens) in parallel, computes attention, and produces the first output token plus the full initial KV Cache.</td>
                    <td>Feeds only the 1 newly generated token per step, reads the entire model weights and accumulated KV Cache from HBM, and predicts the next token in a loop until EOS.</td>
                  </tr>
                  <tr>
                    <td><strong>Hardware Bottleneck</strong></td>
                    <td><strong>Compute-Bound:</strong> Large matrix-matrix multiplications (GEMM) that saturate GPU Tensor Core FLOPS.</td>
                    <td><strong>Memory-Bandwidth-Bound:</strong> Matrix-vector multiplications (GEMV). Generating every single token requires streaming all 140 GB of weights from HBM into SRAM, leaving Tensor Cores waiting on memory movement most of the time.</td>
                  </tr>
                  <tr>
                    <td><strong>Key Metric Governed</strong></td>
                    <td><strong>TTFT (Time To First Token):</strong> how quickly the response begins from the user's perspective.</td>
                    <td><strong>TPOT (Time Per Output Token)</strong> and <strong>Tokens/sec</strong>: how smoothly the text streams.</td>
                  </tr>
                  <tr>
                    <td><strong>Why H200 Outperforms H100 in Inference</strong></td>
                    <td>Both share identical FP8/BF16 Tensor Core FLOPS, so Prefill speeds are similar.</td>
                    <td>H200 delivers <strong>4.8 TB/s</strong> HBM3e bandwidth (versus 3.35 TB/s on H100) plus 141 GB capacity for larger batch sizes, significantly boosting Decode throughput.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          `
        },
        {
          heading: "2. KV Cache Memory Maths and the Long-Context VRAM Killer",
          bodyHtml: `
            <p>To avoid recomputing Key (K) and Value (V) vectors for thousands of earlier tokens on every decode step, inference engines store past K and V tensors in GPU HBM. This is the <strong>KV Cache</strong>.</p>
            <p>For each concurrent request, the KV Cache size of <strong>every single token</strong> follows an exact formula:</p>
            <pre class="terminal">KV_Bytes_per_Token = 2 (K and V) × num_layers × num_kv_heads × head_dim × precision_bytes</pre>
            <p>Take <strong>Llama-3-70B (using GQA with 80 layers, 8 KV heads, head_dim=128, BF16 = 2 bytes)</strong> as an example:</p>
            <ul>
              <li>KV Cache per token = <code>2 × 80 × 8 × 128 × 2 = 327,680 bytes ≈ 320 KB</code>.</li>
              <li>For a single RAG request with a <strong>32,768-token (32K)</strong> context, that one request alone consumes <strong>10.5 GB</strong> of VRAM for its KV Cache.</li>
              <li>On two H200 GPUs (282 GB HBM total), BF16 weights take 140 GB, leaving roughly 120 GB for KV Cache. That means the server can hold at most around <strong>11 concurrent</strong> 32K-context requests. When request number 12 arrives, VRAM is full and the engine must queue or pre-empt requests.</li>
            </ul>
            <p>This is why modern LLMs rely heavily on <strong>GQA (Grouped-Query Attention)</strong>, <strong>FP8 KV Cache quantisation</strong>, and <strong>FP8 weight quantisation</strong>: freeing precious HBM directly increases concurrent batch size and Decode throughput.</p>
          `
        },
        {
          heading: "3. Core vLLM Innovations: PagedAttention and Continuous Batching",
          bodyHtml: `
            <p>Before vLLM, earlier serving engines suffered from two huge sources of waste. First, they pre-allocated one contiguous chunk of VRAM sized for each request's maximum possible sequence length, wasting 60% to 80% of memory on fragmentation and unused slots. Second, they used static batching: if 7 short requests in a batch of 8 finished early, their slots sat idle waiting for the 8th request to finish generating 2,000 tokens.</p>
            <p><strong>vLLM</strong> transformed open-source LLM serving with three key systems innovations:</p>
            <ul>
              <li><strong>PagedAttention:</strong> Borrowed from operating-system virtual memory paging. vLLM splits each request's KV Cache into fixed-size blocks (for example, 16 tokens per block) that do not need to be contiguous in physical HBM, tracked through a Block Table. This cuts memory waste below 4% and naturally enables <strong>Automatic Prefix Caching (APC)</strong>: if 100 customer-support requests share the same 3,000-token system prompt, those KV blocks are computed and stored once in HBM and shared by pointer across all requests, slashing TTFT several times over.</li>
              <li><strong>Continuous Batching (Iteration-Level Scheduling):</strong> Moves scheduling granularity from the whole request down to every single decode iteration. As soon as one request emits an EOS token, a newly arrived request slots into the running batch on the very next step, keeping GPU memory bandwidth and compute saturated.</li>
              <li><strong>Chunked Prefill:</strong> Splits very long prompts into smaller chunks (such as 512 tokens per step) interleaved with ongoing decode iterations. This stops a single 64K-token prefill from monopolising the GPU for seconds and freezing text streaming for every other live user.</li>
            </ul>
          `
        },
        {
          heading: "4. Deploying Inference on Nebius: Ready-Made Apps vs Serverless Endpoints",
          bodyHtml: `
            <p>On Nebius AI Cloud, you can pick between two modern, ready-to-use inference paths depending on your control needs and traffic profile:</p>
            <ul>
              <li><strong>Path A: Managed Kubernetes + Ready-Made Inference Apps (vLLM / Marketplace Helm):</strong> Best for teams with proprietary fine-tuned weights, strict private VPC isolation, or steady high volume where lowering per-token cost matters. Below is a production-grade vLLM launch command showing the key flags:
                <pre class="terminal"><span class="t-green">vllm serve</span> /models/llama-3-70b-instruct \
  --tensor-parallel-size 2 \              <span class="t-dim"># Split weights across 2 H200 GPUs over intra-node NVLink</span>
  --gpu-memory-utilization 0.90 \         <span class="t-dim"># Reserve 90% of HBM for weights and PagedAttention KV Cache</span>
  --max-model-len 32768 \                 <span class="t-dim"># Cap maximum context length to prevent one huge request exhausting VRAM</span>
  --enable-prefix-caching \               <span class="t-dim"># Enable APC to accelerate RAG requests sharing a system prompt</span>
  --enable-chunked-prefill \              <span class="t-dim"># Prevent long prefills from stalling live decode latency</span>
  --quantization fp8 \                    <span class="t-dim"># Enable hardware FP8 on H100/H200 to halve VRAM and boost throughput</span>
  --port 8000                             <span class="t-dim"># Expose a standard OpenAI-compatible API (/v1/chat/completions)</span></pre>
              </li>
              <li><strong>Path B: Nebius Serverless Inference Endpoints (AI Studio / Token Factory):</strong> Zero management of Kubernetes Pods, vLLM upgrades, or GPU autoscaling. Simply grab an API key, point your existing OpenAI SDK <code>base_url</code> at the Nebius Endpoint, and call mainstream open models while the platform handles high availability and traffic spikes automatically.</li>
            </ul>
          `
        },
        {
          heading: "5. Inference Observability Metrics and Latency-Spike Diagnostics",
          bodyHtml: `
            <p>For live inference, watching traditional CPU utilisation or HTTP 200 rates tells you almost nothing. AI CloudOps teams must track vLLM's dedicated Prometheus / Grafana metrics and map each symptom directly to its root cause:</p>
            <div class="table-wrap">
              <table class="spec-table">
                <thead>
                  <tr>
                    <th>Core Metric</th>
                    <th>Healthy Profile</th>
                    <th>Root Cause and Fix When Spiking</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>TTFT (Time To First Token)</strong></td>
                    <td>&lt; 300 ms for short prompts; scales predictably with longer prompts</td>
                    <td>If <code>num_requests_waiting</code> rises at the same time, the deployment is saturated and needs HPA replica scale-out. If the waiting queue is 0 yet TTFT is slow, check whether <code>--enable-prefix-caching</code> or Chunked Prefill is disabled.</td>
                  </tr>
                  <tr>
                    <td><strong>TPOT / ITL (Inter-Token Latency)</strong></td>
                    <td>&lt; 30 to 50 ms/token (faster than human reading speed)</td>
                    <td>If TPOT slows as concurrency grows, Decode has hit the HBM bandwidth ceiling or long prefills are starving decode steps. Enable Chunked Prefill or increase Tensor Parallelism to add aggregate memory bandwidth.</td>
                  </tr>
                  <tr>
                    <td><strong>KV Cache Usage (%)</strong></td>
                    <td>Steady between 60% and 85%</td>
                    <td><strong>Danger signal near 95% to 100%:</strong> vLLM triggers <strong>Preemption</strong>, evicting in-flight KV Cache (swapping to CPU or discarding and recomputing), which sends P99 latency up 5x to 10x. Fix by adding replicas, enabling FP8 KV Cache, or lowering <code>max-model-len</code>.</td>
                  </tr>
                  <tr>
                    <td><strong>Prefix Cache Hit Rate</strong></td>
                    <td>Typically &gt; 50% for RAG and agent workloads</td>
                    <td>A sudden drop to 0% means the client app placed dynamic text (such as <code>Current time: ...</code>) at the very start of the system prompt, breaking exact prefix matching. Move dynamic fields to the end of the prompt.</td>
                  </tr>
                  <tr>
                    <td><strong>System Throughput (Tokens/s)</strong></td>
                    <td>Grows sub-linearly with concurrency until saturation</td>
                    <td>If throughput and GPU utilisation are both low, check for overly small batch concurrency, Ingress rate limits, or CPU bottlenecks in tokenisation.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          `
        }
      ],
      examTraps: [
        "Swapping the physical bottlenecks of Prefill and Decode: Prefill is <strong>Compute-Bound</strong> (governs TTFT), while Decode is <strong>Memory-Bandwidth-Bound</strong> (governs TPOT).",
        "Assuming a sudden P99 latency spike must be a network issue: in vLLM, the most common cause of P99 spikes is <strong>KV Cache Usage exceeding 95% and triggering Preemption (eviction and recomputation)</strong>.",
        "Enabling Prefix Caching on a RAG system and seeing zero speed-up: check whether a dynamic timestamp or user ID was placed at the start of the system prompt, causing every prefix hash to miss.",
        "Blindly setting <code>--tensor-parallel-size 8</code> on an 8-GPU node for a small model (such as 8B): excessive TP adds unnecessary cross-GPU All-Reduce latency. Run 8 independent TP=1 replicas (Data Parallel replicas) instead for maximum aggregate throughput."
      ],
      keyTakeaways: [
        "LLM inference has two distinct phases: Prefill (compute-bound, sets TTFT) and Decode (memory-bandwidth-bound, sets TPOT and Tokens/sec).",
        "KV Cache grows linearly with context length and concurrency, often exhausting HBM faster than model weights do.",
        "vLLM delivers high throughput via PagedAttention (eliminating fragmentation and enabling Prefix Caching) and Continuous Batching (iteration-level scheduling).",
        "Inference observability must focus on TTFT, TPOT, waiting queue depth, KV Cache usage (to prevent pre-emption), and Prefix Cache hit rate."
      ]
    },
    {
      id: "m4_l6",
      num: "4.6",
      title: "Workload-to-Storage Integration and End-to-End Troubleshooting Playbook",
      estMinutes: 25,
      vizId: null,
      firstPrincipleHook: "Even top-tier H200 GPUs and 3.2 Tbps InfiniBand will grind to a halt if DataLoaders starve the GPUs, synchronous checkpoints block the cluster, or 20 inference replicas all try to pull a 140 GB model at once. This final lesson ties storage integration and five real production incidents into an end-to-end troubleshooting reflex.",
      sections: [
        {
          heading: "1. Matching the Four Storage Tiers to Training and Inference Workloads",
          bodyHtml: `
            <p>Nebius AI Cloud offers four storage services with very different physical characteristics. A core CloudOps skill is placing each dataset on the tier whose latency, throughput, sharing model, and cost fit best, mounted through the right interface:</p>
            <div class="table-wrap">
              <table class="spec-table">
                <thead>
                  <tr>
                    <th>Storage Tier</th>
                    <th>Core Physical Traits</th>
                    <th>Integration Method (K8s / Soperator)</th>
                    <th>Best Training and Inference Uses</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Object Storage (S3-Compatible)</strong></td>
                    <td>Virtually unlimited capacity, lowest cost per GB, high aggregate bandwidth, but not native POSIX (no in-place random overwrites, slow small-file listing)</td>
                    <td>In-app S3 SDK / Streaming DataLoaders (MosaicML Streaming, WebDataset) or read-only mounts</td>
                    <td>Raw data lakes (TB to PB scale), long-term checkpoint archives, final model weight registry</td>
                  </tr>
                  <tr>
                    <td><strong>Shared Filesystem (Distributed POSIX)</strong></td>
                    <td>Multi-node concurrent read/write (ReadWriteMany), standard POSIX semantics, high throughput</td>
                    <td>K8s <code>RWX</code> PVC via CSI Driver; mounted directly in Soperator as <strong>The Jail</strong> and <code>jailSubMounts</code></td>
                    <td>The Jail shared root environment, multi-node training code, periodic distributed checkpoints, shared mid-sized datasets, and logs</td>
                  </tr>
                  <tr>
                    <td><strong>Network SSD (Block Storage)</strong></td>
                    <td>Single-node attachment (ReadWriteOnce), durable, steady low-latency IOPS</td>
                    <td>K8s <code>RWO</code> PVC / Compute VM attached disk</td>
                    <td>VM OS boot disks, <code>slurmctld</code> / <code>slurmdbd</code> database volumes, single-node dev disks</td>
                  </tr>
                  <tr>
                    <td><strong>Local NVMe (Direct-Attached)</strong></td>
                    <td>Ultra-low latency and highest per-node bandwidth (tens of GB/s), but <strong>ephemeral (lost if node is destroyed)</strong></td>
                    <td>Node-local mount (K8s HostPath / Local Volume or Soperator <code>/tmp</code> scratch)</td>
                    <td>High-speed training data staging cache, stage-1 buffer for async checkpoints, node-local vLLM model cache</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="callout red">
              <strong>I/O Minefield to Avoid:</strong> Never dump millions of tiny multi-KB images or text files onto Shared Filesystem or mount them via <code>s3fs</code> FUSE for random PyTorch DataLoader reads. That triggers a metadata storm and drops GPU utilisation below 10%. Pack small files into large sequential shards (WebDataset <code>.tar</code>, Parquet, or MDS) and stream them or stage them onto Local NVMe.
            </div>
          `
        },
        {
          heading: "2. The Five-Stage End-to-End AI Data Flow",
          bodyHtml: `
            <p>From raw data landing in the cloud to live users receiving LLM answers, a mature Nebius production pipeline moves through five stages:</p>
            <ol>
              <li><strong>Stage 1: Ingestion and Tokenisation:</strong> Raw corpora land in <strong>Object Storage</strong>. CPU node pools deduplicate, filter, and tokenise the data, writing large sequential binary shards (such as <code>.bin</code> or Parquet) back to Object Storage.</li>
              <li><strong>Stage 2: High-Speed Staging:</strong> Before training starts (or via background prefetch), the current epoch's shards are pulled in bulk from Object Storage onto each GPU node's <strong>Local NVMe</strong> or a high-throughput <strong>Shared Filesystem</strong> so DataLoaders never starve the H200s.</li>
              <li><strong>Stage 3: Distributed Training and Async Checkpointing:</strong> GPUs train at full speed over NVLink and InfiniBand. Every N steps, checkpoints flush to CPU RAM or Local NVMe first, then background threads persist them to <strong>Shared Filesystem</strong>, with milestone copies synced to <strong>Object Storage</strong> for long-term protection.</li>
              <li><strong>Stage 4: Model Registry and Artifact Publishing:</strong> Once training finishes, merged Safetensors weights (with tokeniser and config) are tagged with a version and published to a dedicated read-only model bucket in <strong>Object Storage</strong>.</li>
              <li><strong>Stage 5: Fast Inference Cold-Start Loading:</strong> When MK8s scales vLLM out by 10 new replicas, having 10 Pods pull 140 GB over a slow path can stretch cold starts to several minutes. Use parallel downloaders (such as <code>s5cmd</code> or <code>hf_transfer</code>) in an InitContainer against Nebius Object Storage into node <strong>Local NVMe</strong>, or serve hot models from a high-speed read-only <strong>Shared Filesystem</strong> shared across replicas.</li>
            </ol>
          `
        },
        {
          heading: "3. Production Incident Playbook (Cases 1 and 2): Slow Training and Stuck Queue",
          bodyHtml: `
            <h4>Case 1: Multi-Node Training Throughput (Tokens/sec) Drops 65% Below Baseline</h4>
            <ul>
              <li><strong>Symptom:</strong> A 4-node (32x H200) training script expected to hit 180,000 tokens/sec runs at only 60,000 tokens/sec. Grafana shows sawtooth GPU utilisation bouncing repeatedly between 100% and 5%.</li>
              <li><strong>Diagnostic Steps:</strong>
                <ol>
                  <li>Separate I/O starvation from slow networking: check PyTorch Profiler or log timings for <code>data_time</code> vs <code>step_time</code>. High <code>data_time</code> points to a DataLoader storage bottleneck (such as reading unsharded small files from Object Storage).</li>
                  <li>If compute is fast but All-Reduce stalls, inspect <code>NCCL_DEBUG=INFO</code> output in the job logs immediately.</li>
                  <li>The logs reveal <code>NCCL INFO NET/Socket : Using [0]eth0</code> with zero mention of <code>NET/IB</code>.</li>
                </ol>
              </li>
              <li><strong>Root Cause and Fix:</strong> The container omitted InfiniBand RDMA device mounts, or <code>NCCL_IB_DISABLE=1</code> was set by mistake, silently forcing NCCL onto slow Ethernet TCP/IP. Restoring RDMA mounts and setting <code>NCCL_IB_DISABLE=0</code>, then verifying 350+ GB/s via <code>all_reduce_perf</code>, brings throughput straight back to 180,000 tokens/sec.</li>
            </ul>

            <h4>Case 2: A 16-Node Training Job Sits in <code>PD (ReqNodeNotAvail)</code> for 2 Hours</h4>
            <ul>
              <li><strong>Symptom:</strong> The cluster nominally has 16 GPU Workers and no other jobs are running, yet <code>squeue</code> shows the job stuck in <code>PD (ReqNodeNotAvail)</code>.</li>
              <li><strong>Diagnostic Steps:</strong>
                <ol>
                  <li>Run <code>sinfo</code>: 14 nodes are <code>idle</code>, but <code>worker-07</code> is <code>drain</code> and <code>worker-12</code> is <code>down*</code>.</li>
                  <li>Run <code>sinfo -R</code>: <code>worker-07</code> shows <code>[node_problem] NCCL check failed</code> (re-testing in the <code>suspicious</code> reservation), while <code>worker-12</code> shows <code>[hardware_problem] Xid 79 GPU fallen off bus</code>.</li>
                  <li>Check <code>kubectl -n soperator get pods</code> and Nebius node-pool events to confirm Soperator is actively replacing <code>worker-12</code>.</li>
                </ol>
              </li>
              <li><strong>Root Cause and Fix:</strong> Strict Gang Scheduling requires all 16 nodes to be healthy at once; even 1 missing node blocks launch. Short-term workaround: if the run supports flexible sizing, launch with <code>--nodes=14</code> (or <code>--nodes=8</code>) and increase gradient accumulation steps to preserve the global batch size. Long-term fix: provision 1 to 2 <strong>spare/buffer nodes</strong> (for example, 18 nodes for 16-node jobs) so Soperator hardware replacements never halt main-line training.</li>
            </ul>
          `
        },
        {
          heading: "4. Production Incident Playbook (Cases 3 and 4): Checkpoint Timeouts and P99 Latency Spikes",
          bodyHtml: `
            <h4>Case 3: Training Crashes Every 1,000 Steps with <code>NCCL Watchdog Timeout</code></h4>
            <ul>
              <li><strong>Symptom:</strong> Steps 1 to 999 run smoothly at 95% GPU utilisation, but roughly 10 minutes after every 1,000-step checkpoint begins, all nodes abort with <code>ProcessGroupNCCL Watchdog caught collective operation timeout</code>.</li>
              <li><strong>Diagnostic Steps:</strong>
                <ol>
                  <li>Inspect the <code>/mnt/checkpoints</code> mount and storage throughput graphs: all 32 GPU ranks are writing synchronously into a single shared file, causing lock contention and Shared Filesystem congestion lasting over 12 minutes.</li>
                  <li>Check PyTorch's default <code>TORCH_NCCL_TIMEOUT</code> (10 minutes / 600 seconds). Rank 0 is still writing the checkpoint while faster ranks enter the step-1,001 All-Reduce and wait past 10 minutes, triggering the Watchdog kill.</li>
                </ol>
              </li>
              <li><strong>Root Cause and Fix:</strong> Switch to <strong>Distributed Asynchronous Checkpointing (PyTorch DCP)</strong> so each rank dumps its shard to local CPU RAM or Local NVMe and resumes training immediately while background threads persist to Shared Filesystem, and tune timeout thresholds sensibly for your storage throughput.</li>
            </ul>

            <h4>Case 4: Live vLLM P99 TTFT Jumps from 400 ms to 9 Seconds During Peak Traffic</h4>
            <ul>
              <li><strong>Symptom:</strong> After daytime traffic rises by 30%, median latency (P50) looks normal, but P99 TTFT spikes to 9 seconds and some clients hit Gateway Timeouts.</li>
              <li><strong>Diagnostic Steps:</strong>
                <ol>
                  <li>Open the Grafana vLLM dashboard: <code>vllm:gpu_cache_usage_perc</code> is pinned at <strong>99.8%</strong> and <code>vllm:num_preemptions_total</code> is climbing steeply.</li>
                  <li>Inspect request length distribution: a handful of API callers began sending 24K+ token documents that consume huge blocks of KV Cache.</li>
                </ol>
              </li>
              <li><strong>Root Cause and Fix:</strong> KV Cache exhaustion triggered repeated pre-emptions (evicting active requests and re-running Prefill), creating cascading tail latency. Fix immediately by scaling out vLLM replicas via HPA, enabling <code>--enable-chunked-prefill</code> and <code>--enable-prefix-caching</code>, and applying API Gateway rate limits or routing ultra-long contexts to a dedicated long-context node pool.</li>
            </ul>
          `
        },
        {
          heading: "5. Production Incident Playbook (Case 5): Silent Hardware Degradation (Straggler Node) and Summary Checklist",
          bodyHtml: `
            <h4>Case 5: 8-Node Training Slows by Half with Zero Errors or Crashes</h4>
            <ul>
              <li><strong>Symptom:</strong> The job stays alive and NCCL is confirmed on InfiniBand, yet step time doubles from 1.2 seconds to 2.5 seconds. Grafana shows 7 nodes dropping in GPU power and SM utilisation with periodic pauses, while <code>worker-03</code> runs hot (86°C) with persistently reduced SM clocks.</li>
              <li><strong>Diagnostic Steps:</strong>
                <ol>
                  <li>Check DCGM telemetry (<code>DCGM_FI_DEV_CLOCK_THROTTLE_REASONS</code>) or run <code>nvidia-smi -q -d PERFORMANCE,ECC</code> on <code>worker-03</code>. GPU 4 is hitting hardware <strong>Thermal Throttling</strong> (or heavy correctable ECC errors slowing memory access).</li>
                  <li>Because distributed training is synchronous, all 64 GPUs must wait on every single step for that one throttled GPU (the <strong>straggler</strong>) to finish before All-Reduce can proceed.</li>
                </ol>
              </li>
              <li><strong>Root Cause and Fix:</strong> Set <code>worker-03</code> to <code>DRAIN</code> and trigger Soperator Active Health Checks so the platform isolates and replaces the degraded node, then resume training from the latest checkpoint on healthy nodes.</li>
            </ul>
            <div class="callout cyan">
              <strong>Four-Layer AI CloudOps End-to-End Troubleshooting Checklist (Exam Quick Reference):</strong><br>
              1. <strong>Scheduling Layer:</strong> Is the job actually running? (<code>squeue</code>, <code>kubectl describe pod</code>, <code>sinfo -R</code>).<br>
              2. <strong>Hardware and Network Layer:</strong> Are the GPUs and fabric healthy? (<code>nvidia-smi</code>, DCGM Xid/ECC/throttling, <code>NCCL_DEBUG=INFO</code> confirming <code>NET/IB</code>).<br>
              3. <strong>Storage and Data Layer:</strong> Are GPUs starved by I/O or stalled by checkpoints? (DataLoader time, Shared FS throughput, Local NVMe cache).<br>
              4. <strong>Application and Memory Layer:</strong> Where is the framework bottleneck? (3D parallelism topology and OOM for training; vLLM KV Cache usage, pre-emptions, and Prefix Cache hit rate for inference).
            </div>
          `
        }
      ],
      examTraps: [
        "Buying more GPUs immediately when GPU utilisation is low: low utilisation is usually caused by small-file DataLoader I/O bottlenecks, NCCL falling back to TCP/IP, or a single straggler node dragging down the cluster. Adding GPUs only wastes more budget.",
        "Mounting millions of tiny files from Object Storage via FUSE for training: pack small files into large sequential shards (WebDataset / Parquet) and use streaming or Local NVMe staging.",
        "Ignoring the multi-replica inference cold-start storm (thundering herd): 10 vLLM Pods pulling 140 GB simultaneously over a slow path cripples scale-out speed. Use parallel pulls into Local NVMe or a fast read-only Shared Filesystem.",
        "Leaving zero spare buffer nodes in a large Soperator cluster: running a 16-node gang job on an exact 16-node cluster means any single GPU entering Soperator auto-healing stalls the entire run in <code>PD (ReqNodeNotAvail)</code>."
      ],
      keyTakeaways: [
        "Each storage tier has a clear role: Object Storage (archives and model registry), Shared Filesystem (The Jail and multi-node checkpoints), Network SSD (OS and database volumes), and Local NVMe (high-speed scratch and staging cache).",
        "The full AI data lifecycle spans five stages: Ingestion -> Staging -> Async Checkpointing -> Model Registry -> Fast Inference Loading.",
        "Three primary causes of slow training: NCCL falling back to TCP/IP, DataLoader small-file I/O starvation, and a single throttled or degraded straggler node.",
        "Periodic training crashes (Watchdog Timeout) often stem from blocking synchronous checkpoints; sudden inference P99 spikes usually stem from KV Cache saturation triggering pre-emption."
      ]
    }
  ]
};
