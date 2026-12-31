window.COURSE_MODULES = window.COURSE_MODULES || {};
window.COURSE_MODULES.m2 = {
  id: "m2",
  title: "Module 2: Platform Automation & Maintenance",
  weight: "Domain 4 · ~25%",
  summary: "Master the automated control plane and full-lifecycle operations of Nebius AI Cloud: from Nebius CLI project profile governance, declarative Terraform IaC and Remote State, zero-downtime maintenance and Kubernetes node draining, to NVIDIA Xid and DCGM hardware fault triage, three-layer performance bottleneck forensics, and unified observability and incident escalation.",
  lessons: [
    {
      id: "m2_l1",
      num: "2.1",
      title: "Nebius CLI Deep Dive & Project Profile Governance",
      estMinutes: 25,
      vizId: null,
      firstPrincipleHook: "The Web Console is useful for exploration and one-off inspection, but it cannot deliver repeatable, auditable cloud operations. From first principles, the Nebius CLI is a deterministic interface directly to the Control Plane API: every command can be scripted, version-controlled, and isolated with explicit profiles to eliminate human disasters such as deleting a production GPU cluster in the wrong project.",
      sections: [
        {
          heading: "1. Nebius CLI Control Plane Architecture & Authentication Model",
          bodyHtml: `
<p>Every action in Nebius AI Cloud, whether performed through the Web Console, the Terraform Provider, or the Nebius CLI, targets the same Control Plane API (default endpoint: <code>api.nebius.cloud</code>). The value of the CLI is that it translates high-level operational intent directly into structured API requests, supporting both interactive troubleshooting and CI/CD pipeline automation.</p>
<p>At the authentication layer, CloudOps engineers must strictly separate two identity credential models:</p>
<ul>
  <li><strong>Interactive Human Login (Federated User / OIDC):</strong> Browser-based Single Sign-On (SSO) via <code>auth.nebius.com</code>, where the CLI obtains a short-lived local Access Token. This is designed for daily troubleshooting and ad hoc tasks, providing a complete per-user audit trail.</li>
  <li><strong>Automation Systems &amp; CI/CD (Service Account + Authorized Key):</strong> Uses a pre-created Service Account and an asymmetric key pair (Private/Public Key) to sign short-lived JWTs and exchange them for tokens. It requires no browser interaction, making it suitable for Terraform pipelines, scheduled backups, and autoscaling scripts.</li>
</ul>
<div class="callout cyan">
  <strong>First-Principles Core:</strong> The Nebius resource hierarchy is <code>Tenant → Project → Resource</code>. Almost all API calls require an explicit <code>parent_id</code> (usually <code>project-e00...</code>). If you do not bind your environment context properly, cross-project operations will easily hit permission errors or create resources in the wrong project.
</div>
`
        },
        {
          heading: "2. Profile Governance & the 'One Project, One Profile' Golden Rule",
          bodyHtml: `
<p>In multi-environment setups (such as <code>dev</code>, <code>staging</code>, <code>prod-training</code>, and <code>prod-inference</code>), one of the most common operational incidents happens when an engineer runs a cleanup script in <code>dev</code> yesterday, forgets to switch context today, and runs a delete command against <code>prod</code>. The Nebius CLI solves this with <strong>Profiles</strong>, which bundle the API endpoint, authentication source, and default <code>parent-id</code> into an isolated configuration.</p>
<p>Industry practice and the NCO-201 exam strongly recommend the <strong>'One Project, One Profile'</strong> governance rule. Below is the standard command to create a production project profile, along with a parameter-by-parameter breakdown:</p>
<pre class="terminal"><span class="t-dim"># Create a dedicated CLI profile for the production training project</span>
<span class="t-green">nebius profile create</span> <span class="t-cyan">--profile</span> prod-ml-train \\
  <span class="t-cyan">--endpoint</span> api.nebius.cloud \\
  <span class="t-cyan">--federation-endpoint</span> auth.nebius.com \\
  <span class="t-cyan">--parent-id</span> project-e00a1b2c3d4e5f6g7h</pre>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>Flag</th>
        <th>Example Value</th>
        <th>Underlying Function &amp; Governance Purpose</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><code>--profile</code></td>
        <td><code>prod-ml-train</code></td>
        <td>Sets the local profile name. Use a <code>&lt;env&gt;-&lt;purpose&gt;</code> naming convention so the risk level is immediately clear.</td>
      </tr>
      <tr>
        <td><code>--endpoint</code></td>
        <td><code>api.nebius.cloud</code></td>
        <td>Specifies the Nebius Control Plane API gateway address where all resource operations are sent.</td>
      </tr>
      <tr>
        <td><code>--federation-endpoint</code></td>
        <td><code>auth.nebius.com</code></td>
        <td>Specifies the Identity Federation authentication server used for OIDC login and token exchange.</td>
      </tr>
      <tr>
        <td><code>--parent-id</code></td>
        <td><code>project-e00...</code></td>
        <td>Binds this profile to a specific Project ID by default, so you do not have to pass the project ID manually on every create or list command.</td>
      </tr>
    </tbody>
  </table>
</div>
<p>Essential commands for switching and verifying your active context day to day:</p>
<pre class="terminal"><span class="t-dim"># 1. Check the currently active profile (always run before any destructive command)</span>
<span class="t-green">nebius profile current</span>

<span class="t-dim"># 2. List all configured profiles on this machine</span>
<span class="t-green">nebius profile list</span>

<span class="t-dim"># 3. Permanently switch the default active profile</span>
<span class="t-green">nebius profile activate</span> dev-sandbox

<span class="t-dim"># 4. Verify current logged-in identity and tenant permissions</span>
<span class="t-green">nebius iam whoami</span></pre>
`
        },
        {
          heading: "3. Global Flags & Automated Pipeline Output Control",
          bodyHtml: `
<p>The Nebius CLI provides a set of Global Flags that work across all subcommands. Mastering them is essential for writing reliable operational scripts and debugging quickly:</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>Global Flag</th>
        <th>Options / Usage</th>
        <th>Practical Use Cases &amp; Best Practices</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><code>-p</code> / <code>--profile</code></td>
        <td><code>-p prod-ml-train</code></td>
        <td>Overrides the profile for a single command <strong>without changing the global default</strong>. In automation scripts, always pass <code>-p</code> explicitly on every command to avoid being affected by the shell's default profile.</td>
      </tr>
      <tr>
        <td><code>--format</code></td>
        <td><code>yaml</code> | <code>json</code> | <code>jsonpath</code> | <code>table</code></td>
        <td>Controls output format. Use <code>table</code> or <code>yaml</code> for human reading, <code>json</code> for programmatic parsing with <code>jq</code>, and <code>jsonpath</code> to extract a single field directly.</td>
      </tr>
      <tr>
        <td><code>--debug</code></td>
        <td>Boolean flag (no value needed)</td>
        <td>Prints full API request headers, payloads, gRPC status codes, and the <strong>Request ID / Trace ID</strong>. Essential when diagnosing permission denials or opening a Nebius Support ticket.</td>
      </tr>
    </tbody>
  </table>
</div>
<p>Below are examples of combining <code>-p</code>, <code>--format</code>, and shell pipelines to extract exact resource data during daily operations:</p>
<pre class="terminal"><span class="t-dim"># Quickly inspect compute instances in a specific project as a table</span>
<span class="t-green">nebius</span> <span class="t-cyan">-p</span> prod-ml-train compute instance list <span class="t-cyan">--format</span> table

<span class="t-dim"># Output JSON and filter with jq for all GPU node IDs in the RUNNING state</span>
<span class="t-green">nebius</span> <span class="t-cyan">-p</span> prod-ml-train compute instance list <span class="t-cyan">--format</span> json | \\
  jq -r '.items[] | select(.status.state=="RUNNING") | .metadata.id'

<span class="t-dim"># Extract the internal IP address of a single instance directly with jsonpath</span>
<span class="t-green">nebius</span> <span class="t-cyan">-p</span> prod-ml-train compute instance get <span class="t-cyan">--id</span> computeinstance-e00xyz \\
  <span class="t-cyan">--format</span> jsonpath='{.status.network_interfaces[0].ip_address.address}'</pre>
`
        },
        {
          heading: "4. Complete Map of the Six Core Nebius CLI Namespaces",
          bodyHtml: `
<p>The Nebius CLI follows a strict hierarchical grammar: <code>nebius &lt;namespace&gt; &lt;resource&gt; &lt;action&gt;</code>. Knowing the exact boundaries of the six core namespaces lets you find the right command quickly during high-pressure incidents:</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>Namespace</th>
        <th>Managed Resources</th>
        <th>High-Frequency CloudOps Command Examples</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><code>nebius compute</code></td>
        <td>GPU/CPU virtual machines (Instances), network disks (Disks), shared filesystems (Filesystems), and GPU Clusters (InfiniBand Fabric).</td>
        <td><code>nebius compute instance list</code><br><code>nebius compute disk create</code><br><code>nebius compute gpu-cluster list</code></td>
      </tr>
      <tr>
        <td><code>nebius storage</code></td>
        <td>S3-compatible Object Storage buckets, lifecycle rules, bucket access policies, and quota inspection.</td>
        <td><code>nebius storage bucket list</code><br><code>nebius storage bucket get --name ml-checkpoints</code></td>
      </tr>
      <tr>
        <td><code>nebius mk8s</code></td>
        <td>Managed Kubernetes cluster control planes (Clusters), GPU/CPU node groups (Node Groups), and kubeconfig credential retrieval.</td>
        <td><code>nebius mk8s cluster list</code><br><code>nebius mk8s node-group update</code><br><code>nebius mk8s cluster get-credentials --id &lt;ID&gt;</code></td>
      </tr>
      <tr>
        <td><code>nebius iam</code></td>
        <td>Tenants and projects, groups, Service Accounts, authorised keys (Auth Public Keys), and Access Permits (RBAC).</td>
        <td><code>nebius iam whoami</code><br><code>nebius iam service-account list</code><br><code>nebius iam access-permit create</code></td>
      </tr>
      <tr>
        <td><code>nebius maintenance</code></td>
        <td>Planned and unplanned underlying host maintenance events, affected resource inventories, and maintenance window rescheduling.</td>
        <td><code>nebius maintenance v1alpha1 event list</code><br><code>nebius maintenance v1alpha1 event update</code></td>
      </tr>
      <tr>
        <td><code>nebius kms</code></td>
        <td>Key Management Service: Customer-Managed Encryption Keys (CMEK), key rotation, and disk/bucket encryption-at-rest bindings.</td>
        <td><code>nebius kms symmetric-key list</code><br><code>nebius kms symmetric-key rotate</code></td>
      </tr>
    </tbody>
  </table>
</div>
`
        },
        {
          heading: "5. Hands-On Troubleshooting: Using --debug to Trace Permission & Context Errors",
          bodyHtml: `
<p><strong>Scenario:</strong> You run <code>nebius mk8s cluster list</code> and receive <code>rpc error: code = PermissionDenied</code> or an empty list, even though you can clearly see the cluster in the Web Console. Follow these first-principles troubleshooting steps:</p>
<ol>
  <li><strong>Verify the active profile and <code>parent-id</code>:</strong> Run <code>nebius profile current</code> and <code>nebius config list</code> to check whether you accidentally switched to the <code>dev</code> project and are querying the wrong <code>parent-id</code>.</li>
  <li><strong>Check identity and token status:</strong> Run <code>nebius iam whoami</code>. If the token has expired, or if you are logged in as a personal test account rather than an account with the <code>admin</code> or <code>editor</code> role, run <code>nebius iam get-access-token</code> or re-authenticate.</li>
  <li><strong>Enable <code>--debug</code> to inspect the raw API request:</strong></li>
</ol>
<pre class="terminal"><span class="t-green">nebius</span> <span class="t-cyan">-p</span> prod-ml-train mk8s cluster list <span class="t-cyan">--debug</span>
<span class="t-dim"># Key output excerpt:</span>
<span class="t-gold">DEBUG</span> gRPC method=/nebius.mk8s.v1.ClusterService/List
<span class="t-gold">DEBUG</span> request={"parent_id":"project-e00wrongid999"}
<span class="t-red">ERROR</span> code=PermissionDenied desc="subject lacks mk8s.cluster.list on project-e00wrongid999" request_id=req-9f8e7d6c5b</pre>
<p>With <code>--debug</code>, you can immediately distinguish between two very different root causes: either the local profile has the wrong <code>parent_id</code>, or your account genuinely lacks the <code>mk8s.cluster.list</code> IAM permission. If permissions are configured correctly yet the error persists, record <code>request_id=req-9f8e7d6c5b</code> from the output and pass it directly to Nebius Support for backend log tracing.</p>
`
        }
      ],
      examTraps: [
        "Do not share a single CLI profile across multiple projects and manually override --parent-id each time; both the exam and best practice require 'One Project, One Profile', paired with explicit -p flags.",
        "Do not confuse --format jsonpath with --format json: jsonpath extracts a single field directly without external tools, whereas json is intended for complex filtering with jq.",
        "When reporting an API error to Support, never send only a vague screenshot of the error text without the Request ID captured via --debug; Support needs the Request ID to locate the exact backend trace."
      ],
      keyTakeaways: [
        "When creating a profile, explicitly specify --profile, --endpoint (api.nebius.cloud), --federation-endpoint (auth.nebius.com), and --parent-id.",
        "Make it a habit to run nebius profile current before any destructive action, and always pass -p/--profile inside scripts.",
        "Memorise the responsibilities of the six core namespaces (compute, storage, mk8s, iam, maintenance, kms) and use --debug for gRPC-level troubleshooting."
      ]
    },
    {
      id: "m2_l2",
      num: "2.2",
      title: "Terraform Infrastructure as Code (IaC): From Zero to Production",
      estMinutes: 30,
      vizId: "iac_viz",
      firstPrincipleHook: "Clicking through the web console to launch a single H100 VM takes three minutes. However, when you need to manage 16 node groups, their InfiniBand Fabric, network disks, VPC subnets, and dozens of IAM rules while keeping staging and production identical, manual work and imperative scripts break down. Terraform works by declaring the Desired State, letting the engine calculate the minimal diff and converge safely.",
      sections: [
        {
          heading: "1. Declarative vs Imperative: The Fundamental Difference",
          bodyHtml: `
<p>Many beginners ask: 'I can already write Bash scripts that call <code>nebius compute instance create</code>, so why do I need Terraform?' The answer comes down to <strong>Idempotency</strong> and <strong>State Tracking</strong>.</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>Dimension</th>
        <th>Imperative (e.g. Bash + CLI)</th>
        <th>Declarative (e.g. Terraform HCL)</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Core Logic</strong></td>
        <td>Describes 'How' to do it: Step 1 create VPC, Step 2 create disk, Step 3 create VM.</td>
        <td>Describes 'What' the final state should be: I want one 500GB SSD attached to one 8x H100 VM.</td>
      </tr>
      <tr>
        <td><strong>Re-running the Code</strong></td>
        <td>Not idempotent: running the script a second time usually fails with 'resource already exists', or accidentally creates duplicate expensive GPU resources.</td>
        <td>Natively idempotent: if the live infrastructure matches the code, running <code>terraform apply</code> makes no changes (0 to add, 0 to change, 0 to destroy).</td>
      </tr>
      <tr>
        <td><strong>Updates &amp; Deletions</strong></td>
        <td>Resizing a disk or scaling down nodes requires writing complex <code>if/else</code> logic and separate cleanup scripts.</td>
        <td>Simply change a number in your <code>.tf</code> file; the engine compares <code>tfstate</code> with live cloud resources and generates an exact Execution Plan.</td>
      </tr>
      <tr>
        <td><strong>Dependency Ordering</strong></td>
        <td>Engineers must manually order commands and write polling wait loops.</td>
        <td>Terraform automatically builds a Directed Acyclic Graph (DAG), creating independent resources in parallel and waiting for prerequisites automatically.</td>
      </tr>
    </tbody>
  </table>
</div>
`
        },
        {
          heading: "2. Line-by-Line Breakdown of a Real Nebius Terraform Configuration (.tf)",
          bodyHtml: `
<p>A standard Nebius Terraform project consists of four core block types: <code>terraform / provider</code> (plugin and authentication setup), <code>variable</code> (external input parameters), <code>resource</code> (managed cloud resources), and <code>output</code> (key values exported after creation). Below is a complete example illustrating Nebius Provider patterns:</p>
<pre class="terminal"><span class="t-dim"># 1. Declare required provider and version constraints (keeps the team on the same version)</span>
<span class="t-cyan">terraform</span> {
  required_version = "&gt;= 1.6.0"
  required_providers {
    nebius = {
      source  = "terraform-provider.storage.eu-north1.nebius.cloud/nebius/nebius"
      version = "~&gt; 0.5"
    }
  }
}

<span class="t-dim"># 2. Initialise the Nebius Provider (auth is usually injected via NEBIUS_IAM_TOKEN or a Service Account Key)</span>
<span class="t-cyan">provider</span> <span class="t-gold">"nebius"</span> {}

<span class="t-dim"># 3. Parameterised inputs: avoid hardcoding Project IDs or specs</span>
<span class="t-cyan">variable</span> <span class="t-gold">"project_id"</span> {
  type        = string
  description = "Nebius Project ID (parent_id)"
}

<span class="t-cyan">variable</span> <span class="t-gold">"subnet_id"</span> {
  type        = string
  description = "Target VPC Subnet ID"
}

<span class="t-dim"># 4. Define a persistent boot disk (Network SSD)</span>
<span class="t-cyan">resource</span> <span class="t-gold">"nebius_compute_v1_disk"</span> <span class="t-green">"gpu_boot_disk"</span> {
  parent_id        = var.project_id
  name             = "h100-worker-01-boot"
  block_size_bytes = 4096
  size_gibibytes   = 200
  type             = "NETWORK_SSD"
  source_image_family = {
    image_family = "ubuntu22.04-cuda12"
  }
}

<span class="t-dim"># 5. Define a GPU VM instance (implicitly depends on the disk above)</span>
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
      id = nebius_compute_v1_disk.gpu_boot_disk.id  <span class="t-dim"># Referencing the disk ID ensures Terraform creates the disk before the VM</span>
    }
  }
  network_interfaces = [{
    name       = "eth0"
    subnet_id  = var.subnet_id
    ip_address = {}
  }]
}

<span class="t-dim"># 6. Output key values after creation for downstream scripts or Ansible</span>
<span class="t-cyan">output</span> <span class="t-gold">"worker_instance_id"</span> {
  value = nebius_compute_v1_instance.gpu_worker.id
}</pre>
<p><strong>Key Mechanism:</strong> Notice how <code>boot_disk.existing_disk.id</code> references <code>nebius_compute_v1_disk.gpu_boot_disk.id</code>. This creates an <strong>Implicit Dependency</strong>. Terraform schedules the DAG automatically: on creation it creates the disk first and then the VM; on destruction it reverses the order, deleting the VM first and then the disk.</p>
`
        },
        {
          heading: "3. Deep Dive into the Five Core Terraform Lifecycle Commands",
          bodyHtml: `
<p>In production environments, always follow the standard Terraform workflow and never apply changes without reviewing the plan first:</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>Command</th>
        <th>Underlying Behaviour</th>
        <th>Critical CloudOps Checkpoints</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><code>terraform init</code></td>
        <td>Downloads the Nebius Provider plugin, initialises modules, and connects to the Remote State Backend.</td>
        <td>When changing provider versions or backend configuration, run <code>terraform init -reconfigure</code> or <code>-upgrade</code>.</td>
      </tr>
      <tr>
        <td><code>terraform validate</code></td>
        <td>Checks HCL syntax, resource attribute names, and data types offline.</td>
        <td>Makes no cloud API calls and runs very fast, making it ideal for Git pre-commit hooks or the first CI stage.</td>
      </tr>
      <tr>
        <td><code>terraform plan</code></td>
        <td>Refreshes current state from the Nebius API, compares code against <code>tfstate</code>, and prints the execution plan (dry run).</td>
        <td><strong>Watch closely for <code>-/+</code> (destroy and then create replacement)!</strong> Certain attribute changes (such as changing a boot disk source image or VM platform type) force resource replacement, causing downtime and wiping Local NVMe data.</td>
      </tr>
      <tr>
        <td><code>terraform apply</code></td>
        <td>Sends API calls to the Nebius Control Plane according to the plan and updates <code>tfstate</code>.</td>
        <td>In production, run <code>terraform plan -out=tfplan</code>, have the team review it, and then run <code>terraform apply tfplan</code> so the applied changes match what was reviewed.</td>
      </tr>
      <tr>
        <td><code>terraform destroy</code></td>
        <td>Deletes all cloud resources managed by the current state in reverse dependency order.</td>
        <td>Very high risk. Protect production databases and critical storage buckets with <code>lifecycle { prevent_destroy = true }</code> as a guardrail.</td>
      </tr>
    </tbody>
  </table>
</div>
`
        },
        {
          heading: "4. Inside terraform.tfstate, Remote State & State Locking",
          bodyHtml: `
<p>Terraform knows that cloud instance <code>computeinstance-e00...</code> corresponds to <code>gpu_worker</code> in your code because of the state file, <code>terraform.tfstate</code>. It is a JSON file storing each resource's real cloud ID, attribute snapshot, and dependency graph.</p>
<div class="callout red">
  <strong>Strictly Forbidden Team Anti-Pattern:</strong> Leaving <code>terraform.tfstate</code> on a personal laptop or committing it directly into a Git repository. There are two reasons: first, <code>tfstate</code> often contains plaintext secrets (such as credentials, initial passwords, and private endpoints); second, two engineers modifying local state at the same time will cause irreversible state divergence and orphaned resources.
</div>
<p>In a Nebius team environment, the standard architecture is <strong>Remote State + State Locking</strong>:</p>
<ul>
  <li><strong>Remote State:</strong> Store <code>tfstate</code> centrally in a dedicated, encrypted Nebius Object Storage bucket (fully S3-compatible), with Bucket Versioning enabled so you can roll back to previous state snapshots after a mistake.</li>
  <li><strong>State Locking:</strong> While Engineer A runs <code>terraform apply</code>, the backend creates a lock record. If Engineer B runs <code>apply</code> at the same time, Terraform blocks the second run and displays the lock holder, preventing concurrent writes from corrupting the state (a race condition).</li>
</ul>
<pre class="terminal"><span class="t-dim"># Configure Nebius Object Storage as the Remote State backend</span>
<span class="t-cyan">terraform</span> {
  backend <span class="t-gold">"s3"</span> {
    bucket                      = "nebius-prod-tfstate-bucket"
    key                         = "ml-cluster/prod/terraform.tfstate"
    region                      = "eu-north1"
    endpoints                   = { s3 = "https://storage.eu-north1.nebius.cloud" }
    skip_credentials_validation = true
    skip_region_validation      = true
    skip_requesting_account_id  = true
    use_lockfile                = true  <span class="t-dim"># Enables S3 native state locking (Terraform 1.10+)</span>
  }
}</pre>
`
        },
        {
          heading: "5. Configuration Drift Detection & the Nebius Solutions Library",
          bodyHtml: `
<p><strong>What is Configuration Drift?</strong> Suppose an engineer logs into the Nebius Web Console at 3 a.m. during an outage and manually expands a VM disk, or uses the CLI to add a firewall rule. The live cloud state now differs from the <code>.tf</code> code in Git. That mismatch is Configuration Drift.</p>
<p><strong>Standard Procedure for Detection and Safe Convergence:</strong></p>
<ol>
  <li><strong>Read-only detection (no cloud changes):</strong> Run <code>terraform plan -refresh-only</code>. Terraform queries the Nebius API and reports every attribute modified outside Terraform.</li>
  <li><strong>Choose the convergence direction:</strong>
    <ul>
      <li>If the manual change was unauthorised and should be reverted: run standard <code>terraform plan</code> and <code>terraform apply</code> to bring the cloud environment back in line with code.</li>
      <li>If the emergency fix must be kept: <strong>update the <code>.tf</code> code first to match live state</strong>, then run <code>terraform plan</code> to confirm <code>No changes</code>, and merge the code into Git.</li>
      <li>If resources were created manually outside Terraform and need to be brought under IaC management: use <code>terraform import</code> (or an HCL <code>import {}</code> block) to import the existing cloud resource ID into state.</li>
    </ul>
  </li>
</ol>
<p><strong>Use the Nebius Solutions Library:</strong> When building full production AI stacks (such as Managed Kubernetes + GPU Node Groups + Shared Filesystem + Slurm + Observability Stack), do not write everything from scratch. Nebius maintains the open-source <strong>Nebius Solutions Library</strong>, which provides validated, pre-built Terraform templates and modules. CloudOps engineers should start from these templates and customise cluster size, region, and network topology via variable files (<code>terraform.tfvars</code>), cutting deployment time and reducing configuration mistakes.</p>
`
        }
      ],
      examTraps: [
        "Always distinguish between ~ (update in-place) and -/+ (destroy and replace) in terraform plan output: -/+ deletes the old resource before creating a new one, causing immediate downtime and wiping Local NVMe data on a running GPU VM.",
        "Never commit terraform.tfstate to Git or rely on local state in a team environment; the right architecture is always Remote State (Nebius Object Storage) with State Locking.",
        "When Configuration Drift occurs after an emergency manual fix in the Console, and you want to keep that fix, update the .tf code to match first rather than running terraform apply and overwriting the emergency change."
      ],
      keyTakeaways: [
        "Terraform uses declarative HCL and a dependency DAG to deliver idempotent deployments, replacing fragile imperative build scripts.",
        "The standard production workflow is init → validate → plan -out=tfplan → Review → apply tfplan.",
        "Host Remote State in an encrypted, versioned Nebius Object Storage bucket with State Locking enabled to prevent concurrent overwrites.",
        "Start from the official Nebius Solutions Library Terraform templates when deploying complex MK8s, Slurm, and GPU cluster stacks."
      ]
    },
    {
      id: "m2_l3",
      num: "2.3",
      title: "Planned & Unplanned Maintenance: Zero-Downtime Node Draining",
      estMinutes: 25,
      vizId: "maint_viz",
      firstPrincipleHook: "The cloud is not abstract magic; underneath it runs on physical servers and optical transceivers that generate heat, need firmware updates, and occasionally fail. The goal of a highly available AI platform is not to hope hardware never needs maintenance, but to turn maintenance events into predictable, zero-data-loss, zero-downtime automated draining operations.",
      sections: [
        {
          heading: "1. Planned vs Unplanned Maintenance: Why GPU Nodes Cannot Live Migrate",
          bodyHtml: `
<p>In traditional CPU cloud environments, underlying hypervisor updates often use Live Migration, moving memory pages to another host in real time with minimal user impact. In an AI GPU cloud, however, that assumption <strong>does not hold</strong>:</p>
<ul>
  <li><strong>Physical Passthrough Constraints (PCIe Passthrough &amp; NVLink):</strong> GPU nodes have exclusive direct access to physical H100/H200/B200 GPUs, NVSwitch topologies, and InfiniBand HCA NICs. Their VRAM state (640GB to 1.4TB) and active RDMA queues cannot be transparently migrated across the network to another physical host.</li>
  <li><strong>Therefore, GPU host maintenance typically involves stopping and restarting on a healthy host (Stop / Start or node replacement).</strong></li>
</ul>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>Maintenance Type</th>
        <th>Trigger Cause</th>
        <th>Notice Window &amp; CloudOps Response Strategy</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Planned Maintenance</strong></td>
        <td>Underlying firmware upgrades, security patches, hypervisor updates, or scheduled data centre power and network servicing.</td>
        <td>Nebius provides advance notice and an adjustable Scheduled Window. CloudOps should proactively <strong>reschedule</strong> to off-peak hours or right after a checkpoint, and perform a Graceful Drain beforehand.</td>
      </tr>
      <tr>
        <td><strong>Unplanned Maintenance</strong></td>
        <td>Sudden hardware failure (such as critical HBM ECC errors, PSU failure, or InfiniBand switch port failure) or urgent zero-day security patching.</td>
        <td>Very short notice, or immediate node loss. You must rely on built-in architectural resilience: regular checkpointing, automated node health checks (Node Problem Detector), and Kubernetes automatic rescheduling.</td>
      </tr>
    </tbody>
  </table>
</div>
`
        },
        {
          heading: "2. Listing, Inspecting & Rescheduling Maintenance Events with Nebius CLI",
          bodyHtml: `
<p>CloudOps should never wait for an outage alert to learn about maintenance. Integrate <code>nebius maintenance</code> into daily checks or automated alerting so you track affected nodes and deadlines proactively:</p>
<pre class="terminal"><span class="t-dim"># 1. List all upcoming or in-progress maintenance events in the project</span>
<span class="t-green">nebius</span> <span class="t-cyan">-p</span> prod-ml-train maintenance v1alpha1 event list <span class="t-cyan">--format</span> table

<span class="t-dim"># 2. Inspect details of a single maintenance event (affected Instance IDs, type, rescheduling deadline)</span>
<span class="t-green">nebius</span> <span class="t-cyan">-p</span> prod-ml-train maintenance v1alpha1 event get \\
  <span class="t-cyan">--id</span> maintenanceevent-e00abc123 <span class="t-cyan">--format</span> yaml

<span class="t-dim"># 3. Reschedule planned maintenance to a team-approved off-peak window (e.g. weekend UTC 02:00)</span>
<span class="t-green">nebius</span> <span class="t-cyan">-p</span> prod-ml-train maintenance v1alpha1 event update \\
  <span class="t-cyan">--id</span> maintenanceevent-e00abc123 \\
  <span class="t-cyan">--scheduled-at</span> "2026-05-10T02:00:00Z"</pre>
<p><strong>Key Checkpoints:</strong> When inspecting event details, always verify two fields: <code>affected_resources</code> (to confirm whether the impacted node runs inference, single-node training, or part of a large distributed training cluster) and <code>reschedulable_until</code> (the hard deadline for rescheduling; once passed, the platform enforces maintenance automatically).</p>
`
        },
        {
          heading: "3. Kubernetes Zero-Downtime Draining SOP (Cordon → Drain → Uncordon)",
          bodyHtml: `
<p>In Nebius Managed Kubernetes (MK8s), when a GPU node is due for maintenance, never reboot or delete the VM directly. Doing so drops active inference requests (502/504 errors) and prevents training jobs from shutting down cleanly. Follow this four-step procedure:</p>
<pre class="terminal"><span class="t-dim"># Step 1: Cordon the node: marks it SchedulingDisabled so no new pods land there, while existing pods keep running</span>
<span class="t-green">kubectl cordon</span> gpu-node-h100-04

<span class="t-dim"># Step 2: Gracefully drain the node: uses the Eviction API to move workloads safely to healthy nodes</span>
<span class="t-green">kubectl drain</span> gpu-node-h100-04 \\
  <span class="t-cyan">--ignore-daemonsets</span> \\
  <span class="t-cyan">--delete-emptydir-data</span> \\
  <span class="t-cyan">--grace-period=120</span>

<span class="t-dim"># Step 3: Perform host maintenance, reboot, or node replacement, then verify GPU and InfiniBand health</span>
<span class="t-dim"># (Confirm nvidia-smi, dcgmi diag -r 1, and node Ready status)</span>
<span class="t-green">kubectl get node</span> gpu-node-h100-04

<span class="t-dim"># Step 4: Uncordon the node so the scheduler can place workloads on this healthy node again</span>
<span class="t-green">kubectl uncordon</span> gpu-node-h100-04</pre>
<p><strong>Why do these two flags almost always appear together in practice and on the exam?</strong></p>
<ul>
  <li><code>--ignore-daemonsets</code>: Every node runs system-level DaemonSets (such as <code>dcgm-exporter</code>, <code>nvidia-device-plugin</code>, CNI networking plugins, and log collectors). By design, a DaemonSet runs one pod per node and cannot be evicted to another node. Without this flag, <code>kubectl drain</code> aborts with an error.</li>
  <li><code>--delete-emptydir-data</code>: Many AI containers use <code>emptyDir</code> volumes (for example, memory-backed <code>/dev/shm</code> for PyTorch shared tensors, or local scratch caches). Because evicting the pod permanently destroys <code>emptyDir</code> contents, Kubernetes refuses to evict by default unless you pass this flag to confirm the local temporary data can be safely discarded.</li>
</ul>
`
        },
        {
          heading: "4. PodDisruptionBudgets (PDB) & Distributed Training Checkpoint Protection",
          bodyHtml: `
<p>When you run <code>kubectl drain</code>, Kubernetes does not bluntly call <code>kubectl delete pod</code>; it uses the <strong>Eviction API</strong>. The Eviction API strictly respects any <strong>PodDisruptionBudget (PDB)</strong> configured in the cluster.</p>
<ul>
  <li><strong>Protecting Inference Services:</strong> Suppose your vLLM inference service runs 4 replicas with a PDB of <code>minAvailable: 3</code> (or <code>maxUnavailable: 1</code>). If maintenance attempts to drain two nodes at once, Kubernetes evicts only the first replica and waits until its replacement starts and passes its Readiness Probe on a healthy node before evicting the second, achieving genuine zero downtime.</li>
  <li><strong>Common Trap (PDB Deadlock):</strong> If a team mistakenly configures a single-replica service (<code>replicas: 1</code>) with <code>minAvailable: 1</code>, or sets <code>maxUnavailable: 0</code>, <code>kubectl drain</code> will block indefinitely. The maintenance window can then time out, resulting in a forced power-off at the host layer.</li>
</ul>
<p><strong>Special Considerations for Distributed Training (Multi-Node Training):</strong> In synchronous distributed training (such as PyTorch FSDP or Megatron-LM), losing even one node breaks the entire NCCL communicator group. Before draining a training node, make sure:</p>
<ol>
  <li>The training framework writes periodic <strong>Checkpoints</strong> at a sensible interval (for example, every 15 to 30 minutes) to shared storage.</li>
  <li>The container's <code>terminationGracePeriodSeconds</code> is long enough (for example, 120 to 300 seconds) so the process can catch <code>SIGTERM</code>, flush a final emergency checkpoint cleanly to Shared Filesystem or Object Storage, and exit gracefully.</li>
</ol>
`
        },
        {
          heading: "5. Impact Matrix: Maintenance & Node Replacement Across Three Storage Tiers",
          bodyHtml: `
<p>Before scheduling maintenance, CloudOps must know how each storage tier behaves when a host stops, reboots, or is replaced, to prevent irreversible data loss:</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>Storage Tier</th>
        <th>Underlying Architecture</th>
        <th>Impact During Host Maintenance / Node Replacement</th>
        <th>Suitable Data Types</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Local NVMe (Ephemeral Local Disk)</strong></td>
        <td>High-speed NVMe SSDs physically attached to the server motherboard (ultra-high IOPS, ultra-low latency).</td>
        <td><strong class="t-red">High Risk: Ephemeral!</strong> If the VM stops and moves to a new physical host, or the node is replaced, all data on Local NVMe is <strong>completely wiped</strong>.</td>
        <td>Read-only dataset caches (scratch space) and re-downloadable temporary files. <strong>Never store checkpoints here alone!</strong></td>
      </tr>
      <tr>
        <td><strong>Network SSD (Network Block Disk)</strong></td>
        <td>Persistent network-attached block storage (such as <code>NETWORK_SSD</code> or <code>NETWORK_SSD_IO_M3</code>).</td>
        <td><strong class="t-gold">Safely Persistent:</strong> Disk lifecycle is independent of the physical host. It detaches during maintenance and reattaches when the new node starts, keeping all data intact (single-node ReadWriteOnce / RWO only).</td>
        <td>OS boot disks, single-node databases, and single-machine development workspaces.</td>
      </tr>
      <tr>
        <td><strong>Shared Filesystem &amp; Object Storage</strong></td>
        <td>Multi-node ReadWriteMany (RWX) shared filesystems and highly durable S3-compatible object storage.</td>
        <td><strong class="t-green">Fully Decoupled, Zero Impact:</strong> Independent of any compute node's lifecycle. Even if an entire fleet of GPU nodes is replaced at once, data remains immediately available to new nodes.</td>
        <td>Model checkpoints, shared training datasets, final model weights (artifacts), centralised logs, and experiment records.</td>
      </tr>
    </tbody>
  </table>
</div>
`
        }
      ],
      examTraps: [
        "Do not assume GPU VMs support smooth Live Migration like standard CPU VMs; because of PCIe passthrough GPUs and InfiniBand hardware bindings, maintenance almost always requires a reboot or node replacement.",
        "Exams frequently test the difference between kubectl cordon and kubectl drain: cordon only blocks new pods without touching running pods; drain both cordons the node and gracefully evicts existing pods via the Eviction API.",
        "Storing model checkpoints solely on Local NVMe is a fatal architectural flaw: an unplanned maintenance event or node replacement will wipe days of training progress instantly."
      ],
      keyTakeaways: [
        "Use nebius maintenance proactively to track upcoming maintenance events and reschedule them to off-peak or post-checkpoint windows before the deadline.",
        "Follow the four-step MK8s maintenance procedure: kubectl cordon → kubectl drain --ignore-daemonsets --delete-emptydir-data → maintenance and health validation → kubectl uncordon.",
        "Configure PodDisruptionBudgets properly (avoiding minAvailable=100% deadlocks) and set sufficient terminationGracePeriodSeconds.",
        "Remember storage durability boundaries: Local NVMe is ephemeral (wiped on replacement), Network SSD reattaches with data intact, and Shared FS / Object Storage are the safe homes for checkpoints."
      ]
    },
    {
      id: "m2_l4",
      num: "2.4",
      title: "GPU & Interconnect Hardware Health Events: NVIDIA Xid Dictionary & DCGM Diagnostics",
      estMinutes: 30,
      vizId: "m2_faults",
      firstPrincipleHook: "When training a large language model synchronously across 512 GPUs, a single uncorrectable HBM bit flip on one GPU or an intermittent InfiniBand fibre link flap can stall the entire cluster. Skilled CloudOps engineers must look past the surface within five minutes and distinguish cleanly between 'a user's PyTorch code bug' and 'a physical hardware fault that requires node isolation and replacement'.",
      sections: [
        {
          heading: "1. HBM ECC Deep Dive: SBE vs DBE & Row Remapping",
          bodyHtml: `
<p>Data centre GPUs (such as NVIDIA H100, H200, and B200) use High Bandwidth Memory (HBM3/HBM3e). Under high heat and dense electrical operation, occasional bit flips are an unavoidable physical reality. To prevent corrupted values from poisoning neural network weights, GPUs include hardware <strong>ECC (Error-Correcting Code)</strong>:</p>
<ul>
  <li><strong>SBE (Single-Bit Error):</strong> A single bit flips in a memory word. ECC hardware <strong>detects and corrects it automatically on the fly</strong> without interrupting compute or corrupting data. Occasional low counts of SBEs are physically normal, but a rapid spike in SBEs on one GPU indicates memory degradation and warrants close monitoring.</li>
  <li><strong>DBE (Double-Bit Error):</strong> Two bits flip simultaneously in the same memory word. ECC hardware can <strong>detect the error, but cannot correct it</strong>. The data can no longer be trusted, so the driver must immediately terminate the affected compute context to prevent NaN gradients or corrupted models.</li>
  <li><strong>Dynamic Page Retirement &amp; Row Remapping:</strong> Modern NVIDIA GPUs (Ampere, Hopper, and Blackwell) use hardware-level <strong>Row Remapping</strong>. When a memory row suffers a DBE or excessive SBEs, the GPU marks that faulty row and permanently maps it to a healthy spare row on the next GPU Reset (or host reboot). However, spare rows are finite: once the spare bank is exhausted (Remapping Failure), the GPU has reached hardware end-of-life and must be replaced.</li>
</ul>
`
        },
        {
          heading: "2. Complete NVIDIA Xid Error Code Triage Matrix",
          bodyHtml: `
<p>When the GPU driver (NVRM) detects an anomaly, it writes an <strong>Xid</strong> error code to the Linux kernel log (<code>dmesg</code>). <strong>Memorising this NCO-201 core Xid triage matrix is the fastest way to separate software debugging from hardware isolation:</strong></p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>Xid Code</th>
        <th>Official Name</th>
        <th>Root Cause (Software vs Hardware)</th>
        <th>CloudOps Action</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Xid 13</strong></td>
        <td>Graphics Engine Exception</td>
        <td><strong class="t-cyan">Usually a user software bug</strong> (illegal CUDA instruction, faulty kernel code, or framework version mismatch).</td>
        <td><strong>Do not RMA hardware immediately!</strong> Ask ML engineers to inspect their CUDA kernels, PyTorch/Triton versions, and input tensor dimensions.</td>
      </tr>
      <tr>
        <td><strong>Xid 31</strong></td>
        <td>GPU Memory Page Fault</td>
        <td><strong class="t-cyan">Usually a user software bug</strong> (out-of-bounds memory access, null pointer dereference, or invalid memory address).</td>
        <td><strong>Do not RMA hardware immediately!</strong> Have developers debug application code using <code>compute-sanitizer</code> or <code>CUDA_LAUNCH_BLOCKING=1</code>.</td>
      </tr>
      <tr>
        <td><strong>Xid 48</strong></td>
        <td>Double Bit ECC Error (DBE)</td>
        <td><strong class="t-red">Hardware HBM memory fault</strong> (uncorrectable double-bit error).</td>
        <td>Immediately cordon the node, collect logs, perform a GPU Reset or reboot to trigger Row Remapping, then validate with <code>dcgmi diag -r 3</code>. Replace the node if it recurs.</td>
      </tr>
      <tr>
        <td><strong>Xid 63</strong></td>
        <td>ECC Page Retirement / Row Remapping Recording Event</td>
        <td><strong class="t-gold">Hardware self-healing notice</strong> (the GPU has marked a faulty row, pending a reboot to take effect).</td>
        <td>Schedule a planned drain and reboot to complete Row Remapping. After reboot, verify status with <code>nvidia-smi -q -d ROW_REMAPPER</code>.</td>
      </tr>
      <tr>
        <td><strong>Xid 64</strong></td>
        <td>ECC Page Retirement / Row Remapping Recording Failure</td>
        <td><strong class="t-red">Fatal hardware fault</strong> (spare memory rows are exhausted or InfoROM write failed).</td>
        <td><strong>Cannot be fixed by rebooting!</strong> Immediately cordon and drain the node, then submit diagnostic evidence to Nebius Support for host replacement.</td>
      </tr>
      <tr>
        <td><strong>Xid 79</strong></td>
        <td>GPU Has Fallen Off the Bus</td>
        <td><strong class="t-red">Severe physical hardware / PCIe / power fault</strong> (the OS has completely lost PCIe communication with the GPU).</td>
        <td><strong>Immediately isolate and retire the node!</strong> Capture <code>dmesg</code> and error evidence first. Do not simply reboot and return it to production; open a Support ticket for replacement.</td>
      </tr>
      <tr>
        <td><strong>Xid 94</strong></td>
        <td>Contained ECC Error</td>
        <td><strong class="t-gold">Hardware DBE (Contained)</strong>: the error was isolated to a single application context without affecting other processes or the system kernel.</td>
        <td>Only the affected container or process is terminated; other healthy GPUs on the same host keep running. Schedule a drain and reboot to complete Row Remapping.</td>
      </tr>
      <tr>
        <td><strong>Xid 95</strong></td>
        <td>Uncontained ECC Error</td>
        <td><strong class="t-red">Hardware DBE (Uncontained)</strong>: the error may have affected global GPU state or cross-process memory.</td>
        <td><strong>The entire GPU is untrusted!</strong> Immediately isolate the node, perform a full GPU Reset or host reboot, and run a DCGM stress test to confirm no persistent fault remains.</td>
      </tr>
    </tbody>
  </table>
</div>
`
        },
        {
          heading: "3. Interconnect Fault Diagnostics: NVLink & InfiniBand Link Flaps",
          bodyHtml: `
<p>In large distributed training jobs, even if all 8 GPU compute cores are healthy, packet errors or intermittent disconnects (Link Flaps) on intra-node <strong>NVLink</strong> or inter-node <strong>InfiniBand</strong> interconnects will sharply slow down AllReduce synchronisation or trigger NCCL Watchdog timeouts.</p>
<pre class="terminal"><span class="t-dim"># 1. Check intra-node NVLink status and transmission error counters (CRC / Replay Errors)</span>
<span class="t-green">nvidia-smi nvlink --status</span>
<span class="t-green">nvidia-smi nvlink -e</span>   <span class="t-dim"># Rising Replay / Recovery Errors point to an NVLink bridge or NVSwitch fault</span>

<span class="t-dim"># 2. Check InfiniBand HCA physical port state and negotiated speed</span>
<span class="t-green">ibstat</span>
<span class="t-dim"># Healthy output shows: State: Active | Physical state: LinkUp | Rate: 400 (NDR InfiniBand)</span>
<span class="t-dim"># Warning signs: State: Down / Initializing, or Rate degraded to 200/100</span>

<span class="t-dim"># 3. Check InfiniBand hardware port error counters (detects dirty optics or degrading cables)</span>
<span class="t-green">perfquery -x</span>
<span class="t-dim"># Watch closely: SymbolErrorCounter, LinkDownedCounter (identifies Link Flaps), PortRcvErrors</span></pre>
<div class="callout">
  <strong>Operational Insight:</strong> If <code>LinkDownedCounter</code> on a single node is greater than 0 and keeps climbing, you have a <strong>Link Flap</strong>. This kind of 'not fully down, but intermittently unstable' gray failure is easy to overlook, yet it causes an entire 128-node training job to hang repeatedly during NCCL collectives.
</div>
`
        },
        {
          heading: "4. Tiered Proactive Hardware Diagnostics with NVIDIA DCGM (dcgmi diag -r 1/2/3)",
          bodyHtml: `
<p><code>nvidia-smi</code> only shows a static snapshot; it cannot verify whether a GPU remains stable under full tensor load and thermal stress. NVIDIA <strong>DCGM (Data Center GPU Manager)</strong> provides three tiers of active diagnostic tests, serving as the gold standard before returning a node to production:</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>Diagnostic Level</th>
        <th>Command</th>
        <th>Estimated Duration</th>
        <th>Test Coverage &amp; When to Use</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Level 1 (Quick)</strong></td>
        <td><code>dcgmi diag -r 1</code></td>
        <td>A few seconds</td>
        <td>Fast deployment check: verifies driver version, NVML connectivity, Persistence Mode, and basic software/hardware setup. Ideal for new node boot scripts (Startup Probes).</td>
      </tr>
      <tr>
        <td><strong>Level 2 (Medium)</strong></td>
        <td><code>dcgmi diag -r 2</code></td>
        <td>~2 minutes</td>
        <td>Includes Level 1, plus <strong>PCIe bandwidth tests</strong>, basic memory checks, and light compute validation. Ideal for initial fault screening or lightweight routine checks.</td>
      </tr>
      <tr>
        <td><strong>Level 3 (Long)</strong></td>
        <td><code>dcgmi diag -r 3</code></td>
        <td>~15 to 30 minutes</td>
        <td>Full stress validation: <strong>FP16/FP64 matrix saturation (Targeted Stress / Power)</strong>, full HBM memory sweep, NVLink bandwidth stress, and thermal verification. <strong>The node must be completely idle (drained)</strong>. Use as the sign-off test after fixing an Xid fault.</td>
      </tr>
    </tbody>
  </table>
</div>
<p>You can also use these commands to inspect hardware health summaries and Row Remapping capacity:</p>
<pre class="terminal"><span class="t-dim"># Query ECC errors and Row Remapper status across all GPUs</span>
<span class="t-green">nvidia-smi -q -d ECC,ROW_REMAPPER</span>

<span class="t-dim"># Enable and query DCGM background health monitoring (PCIe, NVLink, Thermal, Memory)</span>
<span class="t-green">dcgmi health -s a</span>
<span class="t-green">dcgmi health -c</span></pre>
`
        },
        {
          heading: "5. Standard CloudOps GPU Fault Runbook (Isolate → Collect → Reboot/Replace → Escalate)",
          bodyHtml: `
<p>When monitoring fires a critical Xid or hardware fault alert, never panic-reboot immediately. Rebooting clears volatile <code>dmesg</code> logs and destroys the evidence needed for root-cause proof. Strictly follow this four-stage runbook:</p>
<ol>
  <li><strong>Stage 1: Isolate:</strong> Run <code>kubectl cordon &lt;node&gt;</code> to stop new jobs from landing on the node (preventing a 'black-hole node' from repeatedly swallowing and crashing other teams' jobs), then assess impact and run <code>kubectl drain</code>.</li>
  <li><strong>Stage 2: Collect Evidence:</strong> <strong>Before</strong> rebooting or terminating the node, capture critical evidence:
    <pre class="terminal"><span class="t-dim"># Extract NVRM / Xid kernel errors with timestamps</span>
<span class="t-green">dmesg -T | grep -iE "NVRM|Xid|mlx5|oom" &gt; /tmp/kernel_faults.log</span>

<span class="t-dim"># Generate the official NVIDIA diagnostic bundle (required for Support tickets)</span>
<span class="t-green">sudo nvidia-bug-report.sh</span>   <span class="t-dim"># Produces nvidia-bug-report.log.gz</span></pre>
  </li>
  <li><strong>Stage 3: Reboot / Diagnostic / Replace:</strong>
    <ul>
      <li>For a single Xid 48, 63, 94, or 95 event: reboot the node to complete Row Remapping, then run <code>dcgmi diag -r 3</code> while the node is idle. Only run <code>kubectl uncordon</code> if every test passes.</li>
      <li>For Xid 64, Xid 79, a failed <code>dcgmi diag -r 3</code>, or recurring DBEs within a short period: <strong>retire and replace the node immediately</strong>. Never return unhealthy hardware to production.</li>
    </ul>
  </li>
  <li><strong>Stage 4: Escalate to Nebius Support:</strong> Submit a ticket with Tenant/Project ID, Instance ID, UTC incident timestamp, <code>nvidia-bug-report.log.gz</code>, and <code>dcgmi diag</code> output so the platform team can decommission the faulty physical host.</li>
</ol>
`
        }
      ],
      examTraps: [
        "Isolating a node and opening a hardware RMA ticket with Nebius Support upon seeing Xid 13 or Xid 31 is a classic misdiagnosis: both codes are almost always caused by user CUDA code or framework bugs.",
        "Trying to fix Xid 79 (GPU fallen off the bus) or Xid 64 (Row Remapping Failure) with a simple reboot and returning the node to production is dangerous: both are severe hardware faults requiring isolation and node replacement.",
        "Rebooting or deleting a faulty VM before collecting dmesg logs and running nvidia-bug-report.sh permanently destroys essential hardware fault evidence."
      ],
      keyTakeaways: [
        "SBEs (Single-Bit Errors) are corrected automatically by ECC; DBEs (Double-Bit Errors) cannot be corrected, interrupt compute, and require Row Remapping to isolate bad rows.",
        "Memorise core Xid triage: 13/31 (software bugs), 48/94/95 (DBE ECC, distinguishing Contained vs Uncontained), 63 (remapping recorded), 64 (remapping failed, replace node), 79 (GPU fell off bus, replace node).",
        "Use dcgmi diag -r 1/2/3 for tiered diagnostics; any node recovering from a hardware error must pass a Level 3 stress test before returning to production.",
        "Always follow the strict sequence: Isolate → Collect → Reboot/Replace → Escalate."
      ]
    },
    {
      id: "m2_l5",
      num: "2.5",
      title: "Network & Storage Performance Bottleneck Forensics (Performance Diagnostics)",
      estMinutes: 25,
      vizId: null,
      firstPrincipleHook: "When average GPU utilisation across 64 H100s sits at 20%, the problem is almost never that the GPUs are computing too slowly; it is that the GPUs are starving. AI training is an ultra-fast data conveyor belt: slow storage feeding, stalled CPU preprocessing, or congested InfiniBand gradient synchronisation will leave expensive GPUs sitting idle. Systematic diagnostics use objective metrics to eliminate layers one by one and pinpoint the true bottleneck within five minutes.",
      sections: [
        {
          heading: "1. Three-Layer Bottleneck Isolation (Compute vs Storage vs Network)",
          bodyHtml: `
<p>When handling a ticket about slow training or dropping throughput (Tokens/sec), blind guesswork wastes hours of GPU spend. Use the symptom matrix below to jump straight to the right diagnostic layer based on macro metric patterns:</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>Monitoring Symptom</th>
        <th>Most Likely Bottleneck Layer</th>
        <th>First-Response Forensic Tools</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>GPU utilisation shows a <strong>sharp sawtooth pattern (oscillating between 0% and 95%)</strong>, especially slow at the start of every epoch.</td>
        <td><strong>Storage I/O starvation</strong> or <strong>Host CPU DataLoader bottleneck</strong> (GPUs finish a batch and sit waiting for the next batch).</td>
        <td><code>iostat -xz 1</code>, <code>fio</code>, <code>mpstat -P ALL 1</code>; check whether millions of small files were placed on a low-IOPS network disk.</td>
      </tr>
      <tr>
        <td>Single-node 8-GPU training is very fast, but scaling to multiple nodes (e.g. 4 nodes, 32 GPUs) causes a sharp drop in throughput, with GPUs stuck at low utilisation or spinning at 100% waiting.</td>
        <td><strong>Network / InfiniBand / NCCL collective communication bottleneck</strong> (e.g. RDMA disabled and falling back to TCP sockets, cross-switch congestion, or a degraded port).</td>
        <td><code>ibstat</code>, <code>ib_write_bw</code>, <code>all_reduce_perf</code>; enable <code>NCCL_DEBUG=INFO</code> to inspect the active transport protocol.</td>
      </tr>
      <tr>
        <td>Containers restart repeatedly with <code>Exit Code 137 (OOMKilled)</code>, or the training script throws <code>CUDA out of memory</code>.</td>
        <td><strong>Host RAM / <code>/dev/shm</code> exhaustion</strong> or <strong>GPU VRAM limit exceeded</strong>.</td>
        <td><code>dmesg -T | grep -i oom</code>, <code>df -h /dev/shm</code>, <code>kubectl describe pod</code>, and check <code>DCGM_FI_DEV_FB_USED</code>.</td>
      </tr>
    </tbody>
  </table>
</div>
`
        },
        {
          heading: "2. Storage I/O Starvation Forensics (iostat, fio & Disk Latency)",
          bodyHtml: `
<p>AI data loading falls into two extreme access patterns: reading large WebDataset or Parquet shards requires <strong>Sequential Throughput (MB/s)</strong>, whereas reading millions of loose images requires <strong>Random Small-File IOPS (4K Random Read)</strong>. Picking the wrong storage tier (for instance, reading millions of small files randomly straight from standard network storage without caching) causes disk latency to spike immediately.</p>
<p><strong>Step 1: Use <code>iostat -xz 1</code> to observe live disk queuing and latency:</strong></p>
<pre class="terminal"><span class="t-green">iostat -xz 1</span>
<span class="t-dim"># Key columns to read:</span>
<span class="t-dim"># Device   r/s     rMB/s   r_await  w_await  aqu-sz  %util</span>
<span class="t-gold">vda</span>      1250.0   18.5     <span class="t-red">48.20</span>    12.40    <span class="t-red">64.5</span>   <span class="t-red">99.8</span>  <span class="t-dim"># Severe bottleneck: 48ms latency, queue depth 64, 99.8% saturated!</span>
<span class="t-green">nvme0n1</span>  45000.0  3200.0   0.18     0.12     4.2    35.0  <span class="t-dim"># Healthy Local NVMe: latency below 0.2ms</span></pre>
<ul>
  <li><strong><code>r_await</code> / <code>w_await</code> (ms):</strong> Average time from I/O request submission to completion, including queue wait time. For high-performance SSDs, sustained latency above 10 to 20ms indicates severe I/O congestion.</li>
  <li><strong><code>aqu-sz</code> (Average Queue Size):</strong> Average number of queued I/O requests. A persistently high value means backend storage throughput or IOPS has hit its ceiling.</li>
  <li><strong><code>%util</code>:</strong> Percentage of time the device is busy. Approaching 100% alongside spiking <code>await</code> confirms storage saturation.</li>
</ul>
<p><strong>Step 2: Use <code>fio</code> for benchmark testing to confirm whether the disk meets its published specification:</strong></p>
<pre class="terminal"><span class="t-dim"># Benchmark 4K random read IOPS and latency (validates small-file dataset reading)</span>
<span class="t-green">fio</span> --name=randread-4k --filename=/mnt/local-nvme/testfile --size=10G \\
  --rw=randread --bs=4k --direct=1 --ioengine=libaio --iodepth=64 --numjobs=4 --runtime=30 --group_reporting

<span class="t-dim"># Benchmark 1M sequential write throughput (validates large model checkpoint write bandwidth)</span>
<span class="t-green">fio</span> --name=seqwrite-1m --filename=/mnt/shared-fs/ckpt_test --size=20G \\
  --rw=write --bs=1M --direct=1 --ioengine=libaio --iodepth=16 --numjobs=4 --runtime=30 --group_reporting</pre>
<p><strong>Pay close attention to <code>--direct=1</code> (O_DIRECT):</strong> This flag bypasses the Linux Page Cache so you measure genuine underlying disk performance rather than misleading host RAM caching speeds.</p>
`
        },
        {
          heading: "3. InfiniBand & NCCL Communication Degradation Forensics",
          bodyHtml: `
<p>Multi-node GPU scaling efficiency relies heavily on <strong>InfiniBand RDMA (GPUDirect RDMA)</strong>. A minor configuration mistake can cause NCCL to fall back silently to standard Ethernet TCP sockets, slashing interconnect bandwidth from 8 × 400 Gbps down to 10 Gbps and cutting performance by over 95% without raising a fatal error.</p>
<p><strong>Three steps to verify RDMA and NCCL performance accurately:</strong></p>
<pre class="terminal"><span class="t-dim"># 1. Confirm all local InfiniBand interfaces are Active / LinkUp at the expected speed (e.g. NDR 400Gbps)</span>
<span class="t-green">ibstat | grep -E "CA '|State:|Physical state:|Rate:"</span>

<span class="t-dim"># 2. Run a point-to-point RDMA bandwidth benchmark between two nodes (one Server, one Client)</span>
<span class="t-dim"># [Node A - Server]</span>
<span class="t-green">ib_write_bw -d mlx5_0 --report_gbits</span>
<span class="t-dim"># [Node B - Client]</span>
<span class="t-green">ib_write_bw -d mlx5_0 --report_gbits &lt;Node_A_IP&gt;</span>

<span class="t-dim"># 3. Run cross-node AllReduce collective benchmarks via nccl-tests with NCCL_DEBUG=INFO</span>
<span class="t-cyan">NCCL_DEBUG=INFO</span> mpirun -np 16 -N 8 -H nodeA:8,nodeB:8 \\
  /opt/nccl-tests/build/all_reduce_perf -b 8M -e 4G -f 2 -g 1</pre>
<p><strong>How to read <code>NCCL_DEBUG=INFO</code> and <code>all_reduce_perf</code> output:</strong></p>
<ul>
  <li><strong>Critical Red Flag (Check the Transport Layer):</strong> Search the logs for <code>Using network</code>. A healthy run shows <code>NCCL INFO NET/IB : Using [0]mlx5_0:1/IB ... [RO]</code> together with <code>GDRDMA</code> (GPUDirect RDMA). If you see <code>NCCL INFO NET/Socket : Using [0]eth0</code>, InfiniBand is not being used at all. Immediately verify that the container mounts <code>/dev/infiniband</code>, grants <code>IPC_LOCK</code> (<code>ulimit -l unlimited</code>), and sets <code>NCCL_IB_HCA</code> correctly.</li>
  <li><strong>Reading <code>busbw</code> (Bus Bandwidth):</strong> In the <code>all_reduce_perf</code> output table, <code>algbw</code> (algorithm bandwidth) varies with node count, so the true measure of hardware efficiency is <strong><code>busbw</code> (Bus Bandwidth)</strong>. On 8× 400Gbps NDR InfiniBand nodes, large-message (1GB to 4GB) cross-node AllReduce <code>busbw</code> should steadily approach 75% to 90% of theoretical line rate (hundreds of GB/s).</li>
</ul>
`
        },
        {
          heading: "4. Host CPU, Memory Bottlenecks & OOMKilled Forensics",
          bodyHtml: `
<p>Many CloudOps engineers focus only on GPU metrics and overlook the host CPU and memory that feed the GPUs:</p>
<ul>
  <li><strong>DataLoader CPU Bottleneck:</strong> Image decoding, data augmentation, and tokenisation usually run on the CPU. If <code>mpstat -P ALL 1</code> shows CPU <code>%usr</code> pinned above 95% while GPU utilisation stays low, you have too few CPU cores or poorly tuned <code>num_workers</code>. If <code>%iowait</code> is high, investigate the storage layer instead.</li>
  <li><strong>Distinguish Two Completely Different Types of OOM (Out Of Memory):</strong>
    <ul>
      <li><strong>Host RAM OOM (Kubernetes <code>OOMKilled</code> / <code>Exit Code 137</code>):</strong> The container exceeded its Pod Spec <code>resources.limits.memory</code> or host physical RAM, so the Linux Kernel OOM Killer sent <code>SIGKILL</code>. Verify with <code>kubectl describe pod &lt;pod&gt;</code> (look for <code>Last State: Terminated, Reason: OOMKilled</code>) and <code>dmesg -T | grep -i "Killed process"</code>.</li>
      <li><strong>GPU VRAM OOM (<code>torch.cuda.OutOfMemoryError</code>):</strong> The application exits with a Python stack trace. This is unrelated to the Kubernetes memory limit; fix it by reducing batch size, enabling gradient checkpointing, or increasing Tensor Parallelism.</li>
    </ul>
  </li>
  <li><strong>The Hidden Killer: <code>/dev/shm</code> Exhaustion:</strong> Docker and Kubernetes allocate only <strong>64MB</strong> to container <code>/dev/shm</code> (shared memory) by default. PyTorch multi-process DataLoaders and intra-node NCCL communication write heavily to <code>/dev/shm</code>; once full, the job crashes with <code>Bus error (core dumped)</code>. Fix this by mounting a memory-backed <code>emptyDir</code> (<code>medium: Memory</code> with tens of GB allowed) at <code>/dev/shm</code> in the Pod Spec.</li>
</ul>
`
        },
        {
          heading: "5. End-to-End Case Study: Tracing 22% GPU Utilisation to Root Cause",
          bodyHtml: `
<p><strong>Case Background:</strong> A team launches a 4-node (32× H100) LLM pre-training job on Nebius MK8s, but Grafana shows <code>DCGM_FI_DEV_GPU_UTIL</code> stuck at 22%, and training runs three times slower than on a single node.</p>
<ol>
  <li><strong>Layer 1 Check (Compute &amp; Host Resources):</strong> Run <code>kubectl top pod</code> and <code>mpstat 1</code>. CPU usage is only 15%, memory is plentiful, and there are no OOM events. CPU and RAM bottlenecks are ruled out.</li>
  <li><strong>Layer 2 Check (Storage I/O):</strong> Run <code>iostat -xz 1</code> on the nodes. Shared Filesystem reads are steady with <code>await &lt; 2ms</code>, and GPU utilisation is flat-low rather than sawtooth. Storage starvation is ruled out.</li>
  <li><strong>Layer 3 Check (Network &amp; NCCL):</strong> Inspect the training pod logs with <code>NCCL_DEBUG=INFO</code> enabled. The smoking gun appears immediately:
    <pre class="terminal"><span class="t-gold">NCCL WARN</span> Call to ibv_reg_mr failed with error Cannot allocate memory
<span class="t-red">NCCL INFO</span> NET/IB : No device found. Falling back to <span class="t-red">NET/Socket (eth0)</span></pre>
  </li>
  <li><strong>Root Cause &amp; Fix:</strong> The container lacked <code>IPC_LOCK</code> (insufficient locked-memory quota, preventing RDMA from registering memory pages via <code>ibv_reg_mr</code>), causing NCCL to fall back silently to standard TCP. After adding <code>securityContext.capabilities.add: ["IPC_LOCK"]</code> and verifying the <code>rdma/infiniband</code> resource request in the Pod Spec, the job restarts, <code>all_reduce_perf</code> returns to full NDR line rate, and GPU utilisation jumps to 94%.</li>
</ol>
`
        }
      ],
      examTraps: [
        "Forgetting --direct=1 when running fio benchmarks measures Linux Page Cache RAM speed instead of real disk performance, completely hiding storage bottlenecks.",
        "Confusing Kubernetes OOMKilled (Exit Code 137, Host RAM limit exceeded) with PyTorch CUDA OutOfMemoryError (GPU VRAM exhausted): raising the Pod memory limit does not fix GPU VRAM OOM.",
        "Forgetting to mount a sufficiently large memory-backed /dev/shm (medium: Memory) for PyTorch DDP containers causes mysterious SIGBUS / Bus Error crashes as soon as multi-process training starts."
      ],
      keyTakeaways: [
        "Follow the three-layer isolation method (Compute/Host → Storage I/O → Network/NCCL), using the GPU utilisation curve shape to enter at the right layer.",
        "Use iostat -xz 1 to inspect await and %util, and fio --direct=1 to validate 4K random IOPS and large sequential throughput.",
        "Use ibstat, ib_write_bw, all_reduce_perf, and NCCL_DEBUG=INFO to verify GPUDirect RDMA is active and prevent silent fallback to TCP sockets.",
        "Clearly distinguish Host OOMKilled (Exit 137), GPU VRAM OOM, and the 64MB default /dev/shm exhaustion failure."
      ]
    },
    {
      id: "m2_l6",
      num: "2.6",
      title: "Nebius Observability Stack: Metrics, Logs, Alerts & Tracing",
      estMinutes: 25,
      vizId: "obs_viz",
      firstPrincipleHook: "You cannot operate what you cannot observe. When hundreds of GPUs are burning hundreds of dollars per hour, SSHing into nodes to run nvidia-smi manually does not scale. From first principles, observability brings scattered hardware counters, container logs, and cross-service traces onto a single timeline so anomalies surface before they become major outages.",
      sections: [
        {
          heading: "1. Nebius Unified Observability Architecture & Prometheus / Grafana Integration",
          bodyHtml: `
<p>Modern cloud observability rests on three pillars: <strong>Metrics (numeric time-series data answering 'where is something wrong and what is the trend?')</strong>, <strong>Logs (discrete event records answering 'what specific error happened?')</strong>, and <strong>Traces (cross-microservice request paths answering 'which stage is adding inference latency?')</strong>.</p>
<p>In Nebius AI Cloud (especially when deployed with MK8s and the Nebius Solutions Library standard stack), the monitoring pipeline combines these components:</p>
<ul>
  <li><strong>Metric Collection Layer (Exporters):</strong> Each GPU node runs <code>dcgm-exporter</code> (exposing GPU, NVLink, and ECC hardware metrics) and <code>node-exporter</code> (exposing CPU, RAM, disk, and InfiniBand metrics) as DaemonSets, paired with cluster-wide <code>kube-state-metrics</code> (exposing Pod and Node states and scheduling metadata).</li>
  <li><strong>Storage &amp; Query Layer (Prometheus / Nebius Managed Observability):</strong> Periodically scrapes metrics or ingests them via Remote Write, providing standard <strong>PromQL</strong> queries and long-term retention.</li>
  <li><strong>Visualisation &amp; Alerting Layer (Grafana &amp; Alertmanager):</strong> Delivers pre-built GPU cluster dashboards (visualising utilisation, temperature distribution, Xid spikes, and InfiniBand throughput) and routes alerts via Alertmanager to Slack, PagerDuty, or webhooks.</li>
  <li><strong>Logging Pipeline Layer (Fluent Bit / Vector → Centralized Logging):</strong> Collects container <code>stdout/stderr</code> and system logs (<code>kubelet</code>, <code>dmesg</code>) on every node in real time for centralised indexing and retention.</li>
</ul>
`
        },
        {
          heading: "2. Deep Dive into the Six Core DCGM GPU Metrics",
          bodyHtml: `
<p>Both the NCO-201 exam and real-world operations focus heavily on key metrics exposed by <code>dcgm-exporter</code>. Make sure you know the true physical meaning and PromQL usage of these six core metrics:</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>DCGM Metric Name</th>
        <th>Physical Meaning &amp; Interpretation</th>
        <th>CloudOps Insights &amp; PromQL Examples</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><code>DCGM_FI_DEV_GPU_UTIL</code></td>
        <td>Percentage of time during the sampling window that <strong>at least one CUDA kernel was executing</strong> (0% to 100%).</td>
        <td><strong>Common Misconception:</strong> 100% does <strong>not</strong> mean compute is saturated! Even a tiny kernel using 5% of SM cores reports 100%. Cross-check with Tensor Core / SM Active metrics and throughput.</td>
      </tr>
      <tr>
        <td><code>DCGM_FI_DEV_MEM_COPY_UTIL</code></td>
        <td>Percentage of time the HBM memory controller is actively reading or writing (0% to 100%).</td>
        <td>Identifies whether a workload is <strong>Memory-bound (such as LLM Decode inference)</strong> or Compute-bound. If this is high while compute is underused, optimise KV Cache or quantisation precision.</td>
      </tr>
      <tr>
        <td><code>DCGM_FI_DEV_FB_USED</code></td>
        <td>Used GPU Frame Buffer (HBM VRAM) capacity in MiB.</td>
        <td>Pair with <code>DCGM_FI_DEV_FB_FREE</code> to calculate VRAM usage percentage, spot memory leaks, and predict impending CUDA OOM errors.</td>
      </tr>
      <tr>
        <td><code>DCGM_FI_DEV_GPU_TEMP</code></td>
        <td>Current GPU die temperature in degrees Celsius (°C).</td>
        <td>Under normal data centre cooling, H100/H200 GPUs typically run at 50°C to 75°C. Approaching or exceeding 83°C to 85°C triggers <strong>Thermal Throttling</strong>, silently degrading compute speed.</td>
      </tr>
      <tr>
        <td><code>DCGM_FI_DEV_XID_ERRORS</code></td>
        <td>The most recent NVIDIA Xid error code triggered on that GPU (0 when healthy).</td>
        <td><strong>Top-priority hardware alert source!</strong> Use <code>changes(DCGM_FI_DEV_XID_ERRORS[5m]) &gt; 0</code> to catch any new Xid event, then route by code (filter software codes 13/31; escalate 48/64/79/95 immediately).</td>
      </tr>
      <tr>
        <td><code>DCGM_FI_DEV_ECC_DBE_VOL_TOTAL</code></td>
        <td>Total count of <strong>uncorrectable double-bit ECC errors (Volatile DBE)</strong> since the last GPU reboot.</td>
        <td><strong>Zero-tolerance metric:</strong> any value <code>&gt; 0</code> means uncorrectable HBM data corruption occurred on that GPU. Fire an alert immediately and schedule isolation and diagnostics.</td>
      </tr>
    </tbody>
  </table>
</div>
<pre class="terminal"><span class="t-dim"># Practical PromQL 1: Find every GPU and host in the cluster with uncorrectable ECC DBEs</span>
<span class="t-cyan">DCGM_FI_DEV_ECC_DBE_VOL_TOTAL</span> &gt; 0

<span class="t-dim"># Practical PromQL 2: Detect allocated GPUs sitting idle (under 10% utilisation) over the past 15 minutes</span>
avg_over_time(<span class="t-cyan">DCGM_FI_DEV_GPU_UTIL</span>[15m]) &lt; 10 and <span class="t-cyan">DCGM_FI_DEV_FB_USED</span> &gt; 1000</pre>
`
        },
        {
          heading: "3. Centralised Logging & Crash Container Forensics (kubectl logs --previous)",
          bodyHtml: `
<p>In Kubernetes, Pods are ephemeral. Once a container crashes and gets rescheduled onto a different node, local container logs on the original node are rotated and lost quickly. That is why production clusters must ship all container logs to <strong>Centralized Logging</strong> for durable storage and full-text search.</p>
<p>When urgently troubleshooting a <code>CrashLoopBackOff</code> or repeatedly restarting training pod, combine these three forensic commands:</p>
<pre class="terminal"><span class="t-dim"># 1. View logs from the PREVIOUS crashed container instance (essential for CrashLoopBackOff!)</span>
<span class="t-green">kubectl logs</span> train-worker-0 <span class="t-cyan">-c</span> trainer <span class="t-cyan">--previous</span> --tail=200

<span class="t-dim"># 2. Inspect Pod lifecycle events and termination reason (e.g. OOMKilled, ImagePullBackOff, Evicted)</span>
<span class="t-green">kubectl describe pod</span> train-worker-0

<span class="t-dim"># 3. If the Pod cannot even start, SSH to the node and check kubelet and container runtime logs</span>
<span class="t-green">journalctl -u kubelet --since "30 minutes ago" --no-pager</span></pre>
<p><strong>Why is <code>--previous</code> indispensable?</strong> When a Pod is in <code>CrashLoopBackOff</code>, a plain <code>kubectl logs</code> command only prints output from the freshly restarted container, which is often empty or shows only a startup banner. Adding <code>--previous</code> reveals the actual stack trace that killed the previous instance.</p>
`
        },
        {
          heading: "4. Designing Alert Thresholds & Preventing Alert Fatigue",
          bodyHtml: `
<p>A poorly designed alerting system floods on-call engineers with 300 noisy notifications a day until they mute everything and miss a real Xid 79 or full disk outage. This is <strong>Alert Fatigue</strong>. High-quality alerting follows four principles:</p>
<ul>
  <li><strong>Every Critical (Pager) alert must be actionable:</strong> If an engineer does not need to wake up and act immediately, it should not be Critical. Downgrade it to Warning or keep it on a dashboard.</li>
  <li><strong>Use <code>for:</code> duration windows to filter transient spikes:</strong> For example, writing a checkpoint can drop GPU utilisation to 0% for 45 seconds. Setting <code>for: 10m</code> filters out normal operational dips.</li>
  <li><strong>Separate symptom-based alerts from fatal hardware alerts:</strong> For inference services, alert primarily on user-facing symptoms (P99 latency breaches, rising 5xx error rates). For GPU infrastructure, alert immediately on fatal conditions (Xid 64/79/95, DBE &gt; 0, InfiniBand Link Down, PVC disk usage &gt; 85%).</li>
  <li><strong>Use Maintenance Silencing and Alert Grouping:</strong> Create time-bounded Alertmanager Silence rules during planned node maintenance. If an 8-GPU host powers off, group the alerts so the team receives 1 consolidated notification rather than 15 separate alerts for each GPU and host check.</li>
</ul>
`
        },
        {
          heading: "5. Incident Escalation Checklist for Nebius Support",
          bodyHtml: `
<p>Once your forensics confirm the issue sits below the tenant application layer (such as a physical hardware fault, InfiniBand fabric issue, or Control Plane API error), filing a well-prepared ticket with Nebius Support can cut Mean Time to Resolution (MTTR) several-fold. Always gather this <strong>7-item standard escalation checklist</strong> before submitting a ticket:</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>No.</th>
        <th>Required Evidence</th>
        <th>How to Capture &amp; Why It Matters</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>1</strong></td>
        <td><strong>Identity &amp; Resource Identifiers</strong></td>
        <td>Provide exact <code>Tenant ID</code>, <code>Project ID</code>, and affected <code>Resource IDs</code> (e.g. <code>computeinstance-e00...</code>, <code>mk8scluster-e00...</code>), beyond custom hostnames.</td>
      </tr>
      <tr>
        <td><strong>2</strong></td>
        <td><strong>Exact UTC Timestamps</strong></td>
        <td>State the exact <strong>UTC time</strong> when the fault began, persisted, and recurred (never 'about half an hour ago' or local time without a timezone) so backend teams can align telemetry logs.</td>
      </tr>
      <tr>
        <td><strong>3</strong></td>
        <td><strong>API Request ID (for Control Plane issues)</strong></td>
        <td>Full error output and <code>request_id</code> captured via <code>nebius ... --debug</code>.</td>
      </tr>
      <tr>
        <td><strong>4</strong></td>
        <td><strong>Kernel &amp; Hardware Diagnostic Bundle</strong></td>
        <td>Node <code>dmesg -T</code> output (including Xid/NVRM/mlx5 lines) plus the complete <code>nvidia-bug-report.log.gz</code> archive.</td>
      </tr>
      <tr>
        <td><strong>5</strong></td>
        <td><strong>Active Stress &amp; Network Benchmark Output</strong></td>
        <td>Failed <code>dcgmi diag -r 3</code> report, or abnormal outputs from <code>ibstat</code>, <code>ib_write_bw</code>, or <code>all_reduce_perf</code>.</td>
      </tr>
      <tr>
        <td><strong>6</strong></td>
        <td><strong>Mitigation &amp; Isolation Steps Taken</strong></td>
        <td>Document whether you have cordoned/drained the node, whether a reboot was attempted, and whether the fault persisted afterwards.</td>
      </tr>
      <tr>
        <td><strong>7</strong></td>
        <td><strong>Business Impact &amp; Severity</strong></td>
        <td>Quantify the impact clearly (e.g. '64-node production training cluster fully halted' vs 'single dev test node affected') so Support can assign the right SLA priority.</td>
      </tr>
    </tbody>
  </table>
</div>
`
        }
      ],
      examTraps: [
        "Concluding that GPU compute is fully saturated just because DCGM_FI_DEV_GPU_UTIL reads 100% is a classic trap: it only measures the percentage of time any kernel is running, not whether Tensor Cores or memory bandwidth are saturated.",
        "Troubleshooting a CrashLoopBackOff pod with plain kubectl logs instead of kubectl logs --previous misses the real error stack trace that killed the previous container.",
        "Opening a Nebius Support ticket with vague descriptions ('machine is slow / broken') and omitting Resource IDs, UTC timestamps, Request IDs, or nvidia-bug-report.log.gz severely delays resolution."
      ],
      keyTakeaways: [
        "Nebius Observability combines dcgm-exporter, node-exporter, Prometheus/Grafana, and centralised logging to deliver full Metrics, Logs, and Traces visibility.",
        "Know the six core DCGM metrics: GPU_UTIL, MEM_COPY_UTIL, FB_USED, GPU_TEMP, XID_ERRORS, and ECC_DBE_VOL_TOTAL.",
        "Pair kubectl logs --previous with kubectl describe pod to pinpoint the root cause of crashing containers quickly.",
        "Eliminate alert fatigue through actionable severity levels, for: windows, grouping, and maintenance silences, and speed up Support escalations with the 7-item evidence checklist."
      ]
    }
  ]
};
