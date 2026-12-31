window.COURSE_MODULES = window.COURSE_MODULES || {};
window.COURSE_MODULES.m3 = {
  id: "m3",
  title: "Module 3: Security, Compliance & Billing",
  weight: "Domain 1 · ~20%",
  summary: "Master Nebius AI Cloud from first principles: resource hierarchy isolation, Group-centric IAM authorisation, keyless automated authentication, KMS and SecretStash cryptographic defences, shared responsibility boundaries, and GPU-era FinOps cost governance with FOCUS billing pipelines.",
  lessons: [
    {
      id: "m3_l1",
      num: "3.1",
      title: "Tenant, Project, Region Resource Hierarchy and Environment Isolation",
      estMinutes: 25,
      vizId: "hier_viz",
      firstPrincipleHook: "If a company mixes its development, testing, and production AI services in one flat space, a single accidental disk deletion or permission mistake can take down production. A resource hierarchy exists to enforce hard security, quota, and fault isolation boundaries between environments while keeping billing and governance unified.",
      sections: [
        {
          heading: "1. Anatomy of the Three-Tier Resource Hierarchy: Tenant, Project, and Resources",
          bodyHtml: `<p>In Nebius AI Cloud, cloud resources are never scattered loosely. Every resource belongs strictly to a three-tier tree structure: <strong>Tenant</strong>, <strong>Project</strong>, and underlying <strong>Cloud Resources</strong>. Understanding this hierarchy is essential before working with IAM permissions, CLI commands, or billing governance.</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>Hierarchy Level</th>
        <th>Core Role</th>
        <th>Scope and Governance Responsibilities</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Tenant</strong></td>
        <td>Top-level organisational and legal entity boundary</td>
        <td>Centralised management of Billing, enterprise Identity Federation (SAML 2.0 SSO), cross-project Audit Logs, IAM Groups, and organisation-wide Access Permits.</td>
      </tr>
      <tr>
        <td><strong>Project</strong></td>
        <td>Primary container for workload and environment isolation</td>
        <td>Direct parent container for all actual resources (Compute VMs, Disks, VPC Subnets, MK8s clusters, Object Storage Buckets, Service Accounts). Each Project is permanently locked to a single Region.</td>
      </tr>
      <tr>
        <td><strong>Resources</strong></td>
        <td>Actual entities consuming compute, storage, or networking</td>
        <td>Examples include <code>gpu-h200-sxm</code> VMs, network disks, Managed Kubernetes clusters, and KMS keys. Every resource belongs to exactly one Project and inherits access policies from both the Tenant and that Project.</td>
      </tr>
    </tbody>
  </table>
</div>
<p>From first principles, this design decouples financial and compliance governance (Tenant) from day-to-day engineering deployment (Project). Finance and security teams keep global visibility over billing and audit trails at the Tenant level, while AI engineering teams provision and manage GPUs independently inside their own Projects without interfering with one another.</p>`
        },
        {
          heading: "2. Permanent One-to-One Binding Between Project and Region",
          bodyHtml: `<p>Nebius AI Cloud enforces a critical architectural rule: <strong>every Project must be assigned to a specific Region at creation time (such as <code>eu-north1</code> or <code>eu-west1</code>), and this binding is permanent. It can never be changed or migrated afterwards.</strong></p>
<p>Why does Nebius lock every Project to a single Region? There are three core reasons:</p>
<ul>
  <li><strong>Data sovereignty and compliance boundaries (Data Residency):</strong> Enforcing a single Region guarantees that training datasets, model weights, and logs created inside that Project do not accidentally cross regional borders, helping meet regulations such as GDPR.</li>
  <li><strong>Low-latency networking and fault-domain isolation:</strong> When a Project is created, the platform automatically provisions a default VPC Network, Private/Public Address Pools, and routing tables within that Region. GPU clusters rely on high-bandwidth, low-latency local fabrics (including InfiniBand), so tying a Project to one Region prevents accidental cross-region connections that would destroy performance.</li>
  <li><strong>Independent quota and capacity boundaries:</strong> GPU quotas are allocated independently per Region. Binding a Project to one Region keeps capacity planning and fault isolation clean and predictable.</li>
</ul>
<div class="callout">
  <strong>Common scenario: What if an empty Project was created in the wrong Region?</strong><br/>
  Suppose you accidentally create a new empty Project in <code>eu-west1</code> when your team actually needs to deploy an H200 GPU cluster in <code>eu-north1</code>. <strong>There is no "change Region" or "migrate Project" feature.</strong> The only correct solution is to delete the empty Project in the wrong Region and create a new Project in the target Region (<code>eu-north1</code>).
</div>`
        },
        {
          heading: "3. Project Deletion Precondition",
          bodyHtml: `<p>To stop an engineer from wiping out a multi-week training run or critical model datasets with a single click, Nebius enforces a strict safeguard: <strong>you cannot delete a non-empty Project.</strong></p>
<p>Before deleting a Project, you must remove every resource inside it, either manually or via Terraform, including but not limited to:</p>
<ul>
  <li>All Compute VM instances (even VMs in the Stopped state still count as existing resources).</li>
  <li>All unattached Block Disks, Disk Snapshots, and Custom Images.</li>
  <li>All Managed Kubernetes clusters, Node Groups, and Soperator components.</li>
  <li>All Object Storage Buckets (every object and object version inside a Bucket must be emptied before the Bucket itself can be deleted).</li>
  <li>All Service Accounts, Static Keys, KMS keys, and custom VPC resources created under that Project.</li>
</ul>
<div class="callout red">
  <strong>Troubleshooting tip:</strong> When the Console or CLI refuses to delete a Project, it is almost always because overlooked "hidden" resources remain inside. The most common culprits are <strong>unattached Boot Disks, old Snapshots, non-empty Object Storage Buckets, or disabled Service Accounts that were never deleted</strong>.
</div>`
        },
        {
          heading: "4. Environment Isolation Best Practices and Targeting by Project ID",
          bodyHtml: `<p>In enterprise production environments, the standard practice is to create separate Projects for each lifecycle stage, such as <code>ai-dev-eu-north1</code>, <code>ai-staging-eu-north1</code>, and <code>ai-prod-eu-north1</code>. This lets you use IAM to give engineers Editor access in Dev while restricting them to read-only Viewer access in Prod, and it makes GPU spend per environment immediately visible in billing reports.</p>
<p>Whether you use the Nebius CLI, the Terraform Provider, or the API, almost every resource creation command requires the target container's <strong>Project ID</strong> (typically formatted as <code>project-e00...</code>). In the Nebius Console, switch to the target Project in the top-left menu, open Project Settings to copy the Project ID, and set it as your default parent container in the CLI configuration:</p>
<div class="terminal"><span class="t-dim"># 1. List all accessible Projects in the current Tenant along with their IDs and Regions</span>
<span class="t-cyan">nebius iam project list</span>

<span class="t-dim"># 2. Set your frequently used Dev Project ID as the default parent-id to avoid passing --parent-id every time</span>
<span class="t-cyan">nebius config set parent-id</span> <span class="t-gold">project-e00xxxxxxxxxxxxxxx</span>

<span class="t-dim"># 3. Verify the active CLI Profile configuration</span>
<span class="t-cyan">nebius config list</span></div>`
        },
        {
          heading: "5. Console Sign-In Methods and SAML 2.0 Enterprise Federation",
          bodyHtml: `<p>Human users access the Nebius Console and obtain CLI credentials through two main authentication paths:</p>
<ul>
  <li><strong>Individual and small-team sign-in:</strong> Direct sign-in using <strong>Google, GitHub, or Microsoft</strong> accounts. This provides fast onboarding for individual learning, proofs of concept (PoCs), or early-stage startups.</li>
  <li><strong>Enterprise Single Sign-On (SAML 2.0 SSO Federation):</strong> Medium and large organisations should not let staff log into corporate cloud accounts with personal emails or external identities. Instead, configure <strong>Identity Federation</strong> at the Tenant level and connect your corporate Identity Provider (IdP, such as Okta, Microsoft Entra ID / Azure AD, or Google Workspace). Joiner/leaver lifecycles, Multi-Factor Authentication (MFA), and password policies then stay centrally controlled in the corporate IdP.</li>
</ul>
<p>Administrators can also create and manage federated users directly through the Nebius CLI and place them into the appropriate IAM Groups:</p>
<div class="terminal"><span class="t-dim"># Create a federated user inside a specific Identity Federation</span>
<span class="t-cyan">nebius iam federation-user create</span> \\
  --parent-id <span class="t-gold">tenant-e00xxxxxxxxxxxxxxx</span> \\
  --federation-id <span class="t-gold">federation-e00xxxxxxxxxxx</span> \\
  --email <span class="t-green">"mlops-eng@company.com"</span></div>`
        }
      ],
      examTraps: [
        "Exam trap: A question describes an engineer who accidentally created an empty Project in the wrong Region and asks how to fix it. Remember that you cannot change or migrate a Project's Region; the only correct answer is to delete the empty Project and create a new one in the correct Region.",
        "Exam trap: If Project deletion fails, the cause is not a waiting or cooldown period. It means resources still exist inside the Project (such as stopped VMs, disks, or non-empty Buckets), and every resource must be deleted first.",
        "Exam trap: Do not confuse Tenant and Project responsibilities. Billing, Audit Logs, and SAML 2.0 Identity Federation live at the Tenant level, whereas Compute, Storage, and MK8s resources live inside Projects."
      ],
      keyTakeaways: [
        "Nebius uses a three-tier Tenant -> Project -> Resources hierarchy to separate financial governance from engineering deployment.",
        "Every Project is permanently bound to a single Region and cannot be migrated later; if the wrong Region is chosen, delete and recreate the Project.",
        "Deleting a Project strictly requires emptying all resources inside it first.",
        "Production setups should isolate Dev, Staging, and Prod into separate Projects and target resources accurately via Project ID (parent-id) in the CLI and Terraform.",
        "The Console supports Google, GitHub, and Microsoft sign-in, while enterprise environments should use SAML 2.0 SSO Federation to govern user lifecycles centrally."
      ]
    },
    {
      id: "m3_l2",
      num: "3.2",
      title: "Nebius IAM Architecture: Groups, Access Permits, and Least Privilege",
      estMinutes: 30,
      vizId: "iam_viz",
      firstPrincipleHook: "In traditional clouds, attaching permissions directly to individual employees feels convenient at first, but three months later, after hiring, role changes, and departures, nobody knows who has access to what. Nebius forbids direct user authorisation at the architectural level, forcing every permission to flow through a Group and an Access Permit so access control is auditable and scalable by default.",
      sections: [
        {
          heading: "1. Why Nebius IAM Enforces 'Permissions Flow Only Through Groups'",
          bodyHtml: `<p>In the Nebius AI Cloud permission model, <strong>you cannot assign a Role directly to an individual User or a single Service Account</strong>. Every identity (whether a human engineer or an automated Service Account) must first belong to one or more <strong>IAM Groups</strong>, and an <strong>Access Permit</strong> then grants a Role to that Group.</p>
<p>This rule is designed to eliminate one of the most persistent security problems in cloud operations: <strong>Permission Drift</strong>.</p>
<ul>
  <li><strong>Decoupling job function from identity:</strong> A Group represents a functional role (such as <code>ml-researchers</code>, <code>prod-sre-admins</code>, or <code>finops-auditors</code>) rather than a specific person.</li>
  <li><strong>Frictionless team changes:</strong> When a new engineer joins, an admin adds them to the right Group and they immediately receive every permission required for their role. When they change teams or leave the company, removing them from the Group revokes all access instantly, with no need to hunt through dozens of individual resource bindings.</li>
  <li><strong>Unified human and machine model:</strong> Service Accounts gain permissions through Groups in the exact same way, giving human and machine identities one consistent audit and governance model.</li>
</ul>`
        },
        {
          heading: "2. The Access Permit Tuple and Core Roles Explained",
          bodyHtml: `<p>The core authorisation object in Nebius is the <strong>Access Permit</strong>. Think of it as a strict three-part formula:</p>
<div class="callout cyan">
  <strong>Access Permit = Group (Who) + Role (What actions) + Resource Scope (Where it applies)</strong>
</div>
<p>Nebius provides clear, layered built-in Roles. For the NCO-201 exam and daily cloud operations, the three foundational tiers are <strong>Viewer</strong>, <strong>Editor</strong>, and <strong>Owner (or Admin-level privilege)</strong>:</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>Role Tier</th>
        <th>Allowed Operations</th>
        <th>Explicitly Forbidden Actions</th>
        <th>Typical Users</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Viewer</strong></td>
        <td>Read-only inspection of resource lists, configurations, status, and monitoring metrics within the target scope (subject to service-specific details).</td>
        <td>Cannot create, modify, or delete any resources; cannot change IAM permissions; typically cannot read plaintext secrets.</td>
        <td>Auditors, FinOps analysts, and developers viewing Prod for troubleshooting and observation only.</td>
      </tr>
      <tr>
        <td><strong>Editor</strong></td>
        <td>Includes all Viewer permissions, plus creating, modifying, starting, stopping, and deleting cloud resources in scope (such as creating GPU VMs, deploying MK8s nodes, and managing disks).</td>
        <td><strong>Cannot modify IAM Access Permits, cannot manage Group permission bindings, cannot delete the parent Project, and cannot change Tenant governance settings.</strong></td>
        <td>ML engineers running day-to-day training and development; CI/CD Service Accounts deploying infrastructure.</td>
      </tr>
      <tr>
        <td><strong>Owner / Admin</strong></td>
        <td>Highest level of control. Includes all Editor permissions, plus managing IAM Access Permits in scope, granting or revoking access, managing quotas, and deleting container resources (such as an emptied Project).</td>
        <td>Membership should be tightly restricted; never assign as the default role for routine automated workloads.</td>
        <td>A very small number of platform architects, CloudOps leads, and security administrators.</td>
      </tr>
    </tbody>
  </table>
</div>
<p>Beyond these three general roles, Nebius also provides fine-grained service-specific roles (such as Object Storage <code>storage.viewer</code> / <code>storage.uploader</code>, dedicated KMS encryption/decryption roles, and Billing read-only roles) to enforce the <strong>Principle of Least Privilege (PoLP)</strong>.</p>`
        },
        {
          heading: "3. Permission Inheritance and Scope Boundaries",
          bodyHtml: `<p>Binding an Access Permit at different nodes in the resource hierarchy produces very different blast radii. Nebius permissions follow strict <strong>Top-Down Inheritance</strong>:</p>
<ul>
  <li><strong>Tenant-level binding:</strong> Granting a Group the <code>editor</code> role at the Tenant level automatically gives its members edit permissions across <strong>all existing and future Projects</strong> in that Tenant. This scope is extremely broad and should be reserved for cross-project platform teams.</li>
  <li><strong>Project-level binding:</strong> The most common day-to-day scope. Granting <code>dev-ml-team</code> the <code>editor</code> role on the <code>ai-dev</code> Project keeps those permissions strictly inside <code>ai-dev</code>; the Group has zero access to <code>ai-prod</code> in the same Tenant (Default Deny).</li>
  <li><strong>Single-resource binding (for example, a single Bucket):</strong> If an inference service only needs to read model weights from <code>model-weights-bucket</code>, bind its Service Account's Group to a read-only role on that specific Bucket rather than Viewer on the whole Project. This minimises the blast radius if credentials are ever compromised.</li>
</ul>
<div class="callout">
  <strong>Key rule: Permissions only inherit downwards. They never escalate upwards and never leak sideways.</strong> A user with Project Owner access on <code>ai-dev</code> cannot view any resource in <code>ai-prod</code> under the same Tenant and cannot modify Tenant-level billing settings.
</div>`
        },
        {
          heading: "4. CLI and Terraform in Practice: Managing IAM as Code",
          bodyHtml: `<p>In production environments, manage Groups and Access Permits through version control and Infrastructure as Code (IaC) to avoid manual configuration drift in the Console. Here is the complete Nebius CLI workflow:</p>
<div class="terminal"><span class="t-dim"># 1. Create a new IAM Group under the Tenant</span>
<span class="t-cyan">nebius iam group create</span> \\
  --parent-id <span class="t-gold">tenant-e00xxxxxxxxxxxxxxx</span> \\
  --name <span class="t-green">"dev-ml-engineers"</span>

<span class="t-dim"># 2. Add a user or Service Account to the Group</span>
<span class="t-cyan">nebius iam group-membership create</span> \\
  --parent-id <span class="t-gold">group-e00xxxxxxxxxxxxxxx</span> \\
  --member-id <span class="t-gold">useraccount-e00xxxxxxxxxx</span>

<span class="t-dim"># 3. Create an Access Permit granting the Group the editor role on the Dev Project</span>
<span class="t-cyan">nebius iam access-permit create</span> \\
  --parent-id <span class="t-gold">group-e00xxxxxxxxxxxxxxx</span> \\
  --resource-id <span class="t-gold">project-e00devxxxxxxxxxxx</span> \\
  --role <span class="t-green">"editor"</span>

<span class="t-dim"># 4. Audit all Access Permits currently held by the Group</span>
<span class="t-cyan">nebius iam access-permit list</span> --parent-id <span class="t-gold">group-e00xxxxxxxxxxxxxxx</span></div>
<p>When using Terraform to manage infrastructure, declare the binding with <code>nebius_iam_v1_access_permit</code> so every permission change goes through Pull Request review:</p>
<div class="terminal"><span class="t-cyan">resource</span> <span class="t-green">"nebius_iam_v1_access_permit"</span> <span class="t-green">"dev_ml_editor"</span> {
  parent_id   = nebius_iam_v1_group.dev_ml_engineers.id
  resource_id = var.dev_project_id
  role        = <span class="t-green">"editor"</span>
}</div>`
        },
        {
          heading: "5. Audit Logs: The Source of Truth in Console Manage",
          bodyHtml: `<p>Strong access control must be paired with reliable traceability. Nebius AI Cloud automatically records all key Control Plane operations and stores them centrally in the Console under <strong>Manage -> Audit Logs</strong> (at the Tenant level).</p>
<p>Every Audit Log entry answers four core security forensic questions:</p>
<ul>
  <li><strong>Who:</strong> Which federated user or Service Account initiated the request?</li>
  <li><strong>When:</strong> The exact UTC timestamp of the API call.</li>
  <li><strong>What:</strong> Which API operation was called (such as creating a VM, modifying an Access Permit, deleting a Bucket, or accessing a KMS key) and whether it succeeded or failed (for example, <code>PermissionDenied</code>).</li>
  <li><strong>Where:</strong> The affected Project ID, Resource ID, and source IP address.</li>
</ul>
<p>When an unexpected resource deletion or unauthorised access attempt occurs, a CloudOps engineer's first step is to open Audit Logs in the Tenant-level Manage section to reconstruct the exact timeline.</p>`
        }
      ],
      examTraps: [
        "Exam trap: An option suggests binding the Editor role directly to a single User or a single Service Account. In Nebius this is invalid; all permissions must be granted through a Group and an Access Permit.",
        "Exam trap: A question asks whether an engineer with the Project Editor role can grant permissions to a colleague. The answer is no: Editor cannot modify IAM Access Permits; only Owner/Admin-level roles can.",
        "Exam trap: Do not misplace Audit Logs. Just like Billing, Audit Logs live in the Console's Tenant-level Manage section, not inside individual VM system logs."
      ],
      keyTakeaways: [
        "Nebius IAM requires all authorisation to flow through Groups; there is no direct Role binding to individual users or Service Accounts.",
        "An Access Permit combines Group, Role, and Resource Scope, and permissions follow strict top-down inheritance.",
        "Viewer is read-only; Editor can manage resources but cannot change IAM permissions; Owner holds full control including IAM management.",
        "Apply least privilege by scoping Access Permits to a Project or even a single Bucket, managed via CLI or Terraform (nebius_iam_v1_access_permit).",
        "Audit Logs in the Tenant-level Manage section record all Control Plane actions and serve as the primary source for compliance and security investigations."
      ]
    },
    {
      id: "m3_l3",
      num: "3.3",
      title: "Automated Authentication: Service Accounts, Keys, and Workload Identity Federation",
      estMinutes: 30,
      vizId: null,
      firstPrincipleHook: "If a training script running inside Kubernetes pulls data using an engineer's personal account, the entire production pipeline will break the day that engineer leaves or enables MFA. Worse, if someone makes an Object Storage Bucket public to avoid setting up authentication, competitors and scrapers can steal millions of dollars of training data in minutes. Machines need dedicated, short-lived, auditable non-human identities.",
      sections: [
        {
          heading: "1. Why Automation Must Use Service Accounts (Never Personal Accounts or Public Buckets)",
          bodyHtml: `<p>In AI CloudOps, applications, CI/CD pipelines, Terraform, and Kubernetes Pods all need programmatic access to Nebius APIs and Object Storage. Two hard security red lines must never be crossed:</p>
<ul>
  <li><strong>Red line 1: Never use personal user accounts in automated scripts.</strong> Personal accounts are tied to an employee's lifecycle and interactive SSO/MFA flows. If leaked, an attacker inherits that employee's broad cross-project permissions, and Audit Logs can no longer distinguish human mistakes from automated job failures.</li>
  <li><strong>Red line 2: Never make an Object Storage Bucket Public just to skip authentication.</strong> Public Buckets are the number-one cause of cloud data leaks. Training datasets, model checkpoints, and customer data must stay Private and be accessed through controlled identities.</li>
</ul>
<p>The correct solution is to create a dedicated <strong>Service Account</strong> for each independent automated service or pipeline. A newly created Service Account has zero permissions by default; you must add it to an IAM Group and grant the minimum required role through an Access Permit on that Group.</p>`
        },
        {
          heading: "2. Authorized Public Keys and Regular Key Rotation",
          bodyHtml: `<p>When an automated process runs outside Nebius (such as a self-hosted CI/CD runner, an on-premises scheduler, or a Terraform execution host) and cannot use OIDC federation, the standard approach is to configure an <strong>Authorized Public Key</strong> for the Service Account.</p>
<p>This uses asymmetric cryptography: the private key stays in the controlled external environment (where it signs a JWT exchanged with Nebius IAM for a short-lived Access Token), while Nebius Cloud stores only the <strong>public key</strong>. Even if cloud-side metadata were exposed, an attacker could not derive the private key from the public key.</p>
<p>You can generate a key pair directly with the Nebius CLI. Always pass <code>--expires-at</code> to enforce an explicit expiry date and drive regular key rotation:</p>
<div class="terminal"><span class="t-dim"># 1. Create a Service Account in the target Project</span>
<span class="t-cyan">nebius iam service-account create</span> \\
  --parent-id <span class="t-gold">project-e00devxxxxxxxxxxx</span> \\
  --name <span class="t-green">"terraform-ci-sa"</span>

<span class="t-dim"># 2. Generate an Authorized Public Key with a 90-day expiry and save the private key to a protected file</span>
<span class="t-cyan">nebius iam auth-public-key generate</span> \\
  --parent-id <span class="t-gold">project-e00devxxxxxxxxxxx</span> \\
  --account-service-account-id <span class="t-gold">serviceaccount-e00xxxxxxxx</span> \\
  --expires-at <span class="t-green">"2026-06-30T00:00:00Z"</span> \\
  --output <span class="t-green">./sa-credentials.json</span></div>
<div class="callout">
  <strong>Security rule:</strong> The generated <code>sa-credentials.json</code> file contains a private key and must never be committed to Git. Store it in your CI/CD platform's encrypted secrets store and perform zero-downtime rotation before expiry by creating a new key, switching workloads over, and revoking the old key.
</div>`
        },
        {
          heading: "3. Static Keys / Access Keys: Built for S3-Compatible Object Storage",
          bodyHtml: `<p>Many AI/ML tools (such as PyTorch DataLoader, Hugging Face, <code>aws s3</code> CLI, <code>rclone</code>, Ray, and Spark) speak the AWS S3 protocol (Signature Version 4) natively and do not support Nebius's native IAM JWT exchange directly.</p>
<p>To bridge this compatibility gap, Nebius provides <strong>Static Keys (also called Access Keys, consisting of an Access Key ID and a Secret Access Key)</strong> bound to a specific Service Account:</p>
<div class="terminal"><span class="t-dim"># Create an S3-compatible Static Key for a dedicated data pipeline Service Account</span>
<span class="t-cyan">nebius iam static-key create</span> \\
  --parent-id <span class="t-gold">project-e00devxxxxxxxxxxx</span> \\
  --account-service-account-id <span class="t-gold">serviceaccount-e00xxxxxxxx</span> \\
  --description <span class="t-green">"S3 access for dataset loader"</span></div>
<p>Keep two strict rules in mind when using Static Keys. First, <strong>the Secret Access Key is displayed only once at creation time</strong>; if lost, it cannot be retrieved and you must generate a new key and revoke the old one. Second, Static Keys are long-lived credentials, so restrict the Service Account's Group to only the specific Bucket and permissions needed, store the key in SecretStash, and never hard-code it in source files.</p>`
        },
        {
          heading: "4. First-Principles Deep Dive: Workload Identity Federation (Federated Credentials)",
          bodyHtml: `<p>No matter how carefully you manage Authorized Public Keys or Static Keys, any long-lived static private key sitting on disk or in environment variables carries the risk of leakage, forgotten rotation, and lateral movement. The gold standard of modern cloud security is to eliminate static keys completely using <strong>Workload Identity Federation (implemented in Nebius via Federated Credentials)</strong>.</p>
<p>Here is how a training Pod running in Managed Kubernetes (MK8s) securely accesses Nebius resources with <strong>zero stored private keys</strong>:</p>
<ol>
  <li><strong>Establish trust (one-time setup):</strong> A CloudOps admin creates a <strong>Federated Credential</strong> on the target Nebius Service Account stating: "I trust tokens issued by this Kubernetes cluster's <strong>OIDC Issuer URL</strong>, provided the token's <code>sub</code> (Subject) matches <code>system:serviceaccount:ml-ns:trainer-sa</code> exactly."</li>
  <li><strong>Issue a short-lived local JWT:</strong> When the Pod starts, Kubernetes Kubelet requests a short-lived, signed <strong>Projected ServiceAccount JWT</strong> from the cluster's OIDC Issuer and mounts it into the Pod in memory (not persisted to disk and rotated automatically).</li>
  <li><strong>Call Nebius STS for Token Exchange:</strong> The SDK or agent inside the Pod reads that short-lived JWT and sends it, together with the target Nebius Service Account ID, to the Nebius Security Token Service (STS / Token Exchange Endpoint).</li>
  <li><strong>Cryptographic verification and policy matching:</strong> Nebius IAM fetches the public keys from the trusted OIDC Issuer's JWKS endpoint, verifies the JWT signature and expiry, and confirms that <code>iss</code>, <code>sub</code>, and <code>aud</code> match the Federated Credential policy.</li>
  <li><strong>Issue a short-lived Access Token (12-hour maximum):</strong> Once verified, Nebius issues a <strong>short-lived Service Account Access Token valid for up to 12 hours</strong>. The Pod uses this temporary token to call Nebius APIs or access authorised resources.</li>
</ol>
<div class="callout cyan">
  <strong>Why is this a major security upgrade?</strong><br/>
  At no point does the Pod store a Nebius private key file or static password. Even if an attacker briefly steals the in-memory Access Token, it expires automatically (maximum 12 hours) and requires zero manual key rotation, removing the long-term risk of static key leaks at the root.
</div>`
        },
        {
          heading: "5. Decision Matrix for the Three Automated Authentication Methods",
          bodyHtml: `<p>In architecture design and NCO-201 exam scenarios, choose the safest authentication method that fits the workload environment and protocol requirements:</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>Authentication Method</th>
        <th>Static Private Key Stored?</th>
        <th>Credential Lifetime</th>
        <th>Best-Fit Use Cases</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Workload Identity Federation (Federated Credentials)</strong></td>
        <td><strong>No (Zero Stored Keys)</strong></td>
        <td>Very short-lived (exchanged Access Token max 12 hours)</td>
        <td><strong>First choice.</strong> Managed Kubernetes (MK8s) Pods and OIDC-capable external CI/CD platforms (such as GitHub Actions and GitLab CI).</td>
      </tr>
      <tr>
        <td><strong>Authorized Public Keys</strong></td>
        <td>Yes (private key local, public key in cloud)</td>
        <td>Controlled by <code>--expires-at</code>; requires regular rotation</td>
        <td>External servers without OIDC, self-hosted CI runners, and automated scripts calling native Nebius APIs, CLI, or Terraform.</td>
      </tr>
      <tr>
        <td><strong>Static Keys (Access Keys)</strong></td>
        <td>Yes (Access Key ID + Secret)</td>
        <td>Long-lived; requires manual rotation and revocation</td>
        <td>Tools and ML frameworks that must access Nebius Object Storage via the standard S3 protocol (SigV4).</td>
      </tr>
    </tbody>
  </table>
</div>`
        }
      ],
      examTraps: [
        "Exam trap: A question asks for the most secure way for a Managed Kubernetes Pod to authenticate to Nebius services. Even if an option mentions storing an Authorized Public Key inside a Kubernetes Secret, the correct answer is always Workload Identity Federation (Federated Credentials) because it stores zero static private keys.",
        "Exam trap: When an S3-compatible tool (such as aws s3 CLI or a PyTorch S3 loader) needs to access Nebius Object Storage, it requires a Service Account Static Key (Access Key), not a personal Console password or an SSH key.",
        "Exam trap: Creating a Service Account and forgetting to add it to an IAM Group causes every API call to return PermissionDenied. Service Accounts start with no permissions and cannot have Roles bound directly."
      ],
      keyTakeaways: [
        "Never use personal accounts for automation and never make Object Storage Buckets Public; always use a dedicated Service Account authorised through an IAM Group.",
        "Authorized Public Keys (nebius iam auth-public-key generate) fit external Nebius API/CLI automation; always set --expires-at and rotate them regularly.",
        "Static Keys (nebius iam static-key) serve S3-compatible tools accessing Object Storage; the Secret is shown only once and permissions should be tightly scoped to the required Bucket.",
        "Workload Identity Federation (Federated Credentials) exchanges a K8s OIDC JWT for a short-lived SA Access Token (max 12 hours) with zero stored private keys, making it the cloud-native first choice."
      ]
    },
    {
      id: "m3_l4",
      num: "3.4",
      title: "Cryptography Basics, KMS, SecretStash (formerly MysteryBox), and Encryption at Rest",
      estMinutes: 30,
      vizId: "sec_viz",
      firstPrincipleHook: "If your trained multi-billion-parameter model weights are gold, IAM is the armed guard at the vault door and encryption is the reinforced safe that only an authorised key can open. You need both: without the guard, anyone can walk in and take the key; without the safe, a stolen physical drive exposes every byte.",
      sections: [
        {
          heading: "1. Cryptography from First Principles: Symmetric vs Asymmetric Encryption",
          bodyHtml: `<p>Every cloud security control and KMS operation builds on the division of labour between two families of cryptographic algorithms:</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>Dimension</th>
        <th>Symmetric Encryption</th>
        <th>Asymmetric Encryption</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Representative Algorithms</strong></td>
        <td><strong>AES-256-GCM</strong> (provides both encryption and integrity verification)</td>
        <td><strong>RSA-4096</strong>, <strong>ECC (Elliptic Curve Cryptography)</strong></td>
      </tr>
      <tr>
        <td><strong>Key Structure</strong></td>
        <td>A single shared secret key used for both encryption and decryption.</td>
        <td>A paired <strong>Public Key</strong> and <strong>Private Key</strong>; the public key can be shared openly while the private key remains strictly secret.</td>
      </tr>
      <tr>
        <td><strong>Speed</strong></td>
        <td>Extremely fast (hardware-accelerated via AES-NI on modern CPUs); ideal for gigabytes to petabytes of data.</td>
        <td>Hundreds to thousands of times slower; unsuitable for encrypting large files or datasets directly.</td>
      </tr>
      <tr>
        <td><strong>Primary Use Cases</strong></td>
        <td>Encryption at rest (disks, Object Storage, databases, AI model weights).</td>
        <td>Secure key exchange, TLS handshakes, SSH login, and Digital Signatures (verifying that software or JWTs have not been tampered with).</td>
      </tr>
    </tbody>
  </table>
</div>
<p>Once you understand this trade-off between speed and key distribution, it is immediately clear why modern cloud platforms combine both approaches through Envelope Encryption.</p>`
        },
        {
          heading: "2. Envelope Encryption: How DEKs and KEKs Work Together",
          bodyHtml: `<p>Suppose you need to encrypt a 500 GB LLM checkpoint. Sending all 500 GB over the network to a KMS server would saturate your bandwidth and create unacceptable API latency. <strong>Envelope Encryption</strong> solves this cleanly:</p>
<ol>
  <li><strong>Generate a local DEK (Data Encryption Key):</strong> The application or storage system locally generates a random symmetric key (AES-256) for this data, called the <strong>DEK</strong>.</li>
  <li><strong>Encrypt the data locally at high speed:</strong> The system uses the DEK locally to encrypt the 500 GB dataset into ciphertext at full throughput.</li>
  <li><strong>Encrypt only the DEK with a KMS KEK:</strong> The system sends only the tiny 32-byte DEK to Nebius KMS, where a master <strong>KEK (Key Encryption Key)</strong> stored inside KMS hardware security modules encrypts it and returns an "Encrypted DEK".</li>
  <li><strong>Store and wipe plaintext:</strong> The system stores the ciphertext alongside the Encrypted DEK and immediately wipes the plaintext DEK from memory.</li>
  <li><strong>Decryption flow:</strong> On read, the system sends the Encrypted DEK to KMS. After verifying the caller's IAM permissions, KMS decrypts it with the KEK and returns the plaintext DEK so the system can decrypt the 500 GB locally at high speed.</li>
</ol>
<div class="callout cyan">
  <strong>Three engineering advantages of Envelope Encryption:</strong> (1) Massive datasets never cross the network to KMS, maximising performance; (2) the master KEK never leaves the protected KMS boundary; (3) during Key Rotation, you only re-encrypt the tiny DEK with the new KEK instead of rewriting terabytes of underlying ciphertext.
</div>`
        },
        {
          heading: "3. Nebius KMS in Practice: Managing Symmetric and Asymmetric Keys",
          bodyHtml: `<p><strong>Nebius Key Management Service (KMS)</strong> lets customers centrally create, rotate, and audit their own Customer-Managed Keys (CMKs). Access to every KMS key is governed by Nebius IAM, and every encrypt or decrypt call is logged in Audit Logs.</p>
<p>With the Nebius CLI, CloudOps engineers can create symmetric keys (for envelope encryption or application data protection) and asymmetric keys (for digital signing and verification):</p>
<div class="terminal"><span class="t-dim"># 1. Create an AES-256-GCM symmetric key (for use as a KEK or application encryption key)</span>
<span class="t-cyan">nebius kms symmetric-key create</span> \\
  --parent-id <span class="t-gold">project-e00prodxxxxxxxxxx</span> \\
  --name <span class="t-green">"model-weights-kek"</span> \\
  --algorithm <span class="t-green">"AES_256_GCM"</span>

<span class="t-dim"># 2. Encrypt a small payload (such as a DEK) using the KMS symmetric key</span>
<span class="t-cyan">nebius kms symmetric-crypto encrypt</span> \\
  --key-id <span class="t-gold">kmskey-e00xxxxxxxxxxxxxx</span> \\
  --plaintext <span class="t-green">"base64-encoded-dek-bytes"</span>

<span class="t-dim"># 3. Create an asymmetric key for digital signing (such as verifying inference containers or model manifests)</span>
<span class="t-cyan">nebius kms asymmetric-key create</span> \\
  --parent-id <span class="t-gold">project-e00prodxxxxxxxxxx</span> \\
  --name <span class="t-green">"artifact-signing-key"</span> \\
  --algorithm <span class="t-green">"RSA_4096_PSS_SHA_256"</span></div>`
        },
        {
          heading: "4. Secrets Management: SecretStash (formerly MysteryBox) and Runtime Injection",
          bodyHtml: `<p>While KMS manages the cryptographic keys that encrypt data, applications also rely on operational <strong>Secrets</strong> such as database passwords, Hugging Face tokens, third-party API keys, TLS certificates, and S3 Static Keys. In Nebius AI Cloud, store these secrets centrally in <strong>SecretStash (formerly MysteryBox)</strong>.</p>
<p>SecretStash encrypts secret payloads under the hood with KMS and provides versioning and fine-grained IAM access control. In Managed Kubernetes environments, the standard enterprise pattern is to pair SecretStash with the <strong>External Secrets Operator (ESO)</strong>:</p>
<ul>
  <li>Deployment YAML manifests and application code contain zero plaintext passwords.</li>
  <li>ESO authenticates to Nebius SecretStash using Workload Identity Federation, fetches secrets dynamically at <strong>Runtime</strong>, syncs them into cluster Secrets, and injects them safely into Pod environment variables or in-memory volume mounts.</li>
  <li>When a secret is rotated to a new version in SecretStash, ESO automatically syncs the update, reducing manual operational risk.</li>
</ul>
<div class="callout red">
  <strong>Three strictly forbidden secrets anti-patterns:</strong>
  <br/>1. <strong>Baking passwords or keys into a Dockerfile / Docker Image:</strong> Even if a later layer deletes the file, image layer history still exposes the plaintext.
  <br/>2. <strong>Committing secrets to Git (even in a Private Repo):</strong> Git history keeps secrets permanently; if a developer laptop or repo access is compromised, every credential is exposed immediately.
  <br/>3. <strong>Sending plaintext credentials via chat or email (Slack, Teams, Email):</strong> Messaging tools lack cryptographic lifecycle controls and revocation auditing, creating a serious compliance violation.
</div>`
        },
        {
          heading: "5. Encryption at Rest vs IAM, and the Local SSD Exception",
          bodyHtml: `<p>Two frequently confused security concepts must be crystal clear for the NCO-201 exam:</p>
<p><strong>First, Encryption at Rest complements IAM; it never replaces IAM.</strong> Encryption at rest protects physical storage media against retired drives, data centre theft, or raw block-level exposure. However, if an attacker steals a Service Account credential that has read permissions and makes a valid API call to Object Storage, the cloud platform will <strong>automatically decrypt and return the plaintext data</strong>. If your IAM permissions are too permissive (such as a Public Bucket or over-granted Editor roles), even AES-256 encryption at rest cannot stop a data breach.</p>
<p><strong>Second, the encryption and durability exception for Local SSD (ephemeral local NVMe).</strong> Nebius's network-backed persistent storage services (Network Block Disks, Shared Filesystems, and Object Storage) enable transparent platform-managed encryption at rest by default. By contrast, <strong>Local SSDs</strong> attached directly to physical GPU hosts are <strong>ephemeral storage</strong> built for maximum I/O throughput (such as training scratch space and local caches). <strong>Local SSDs do not carry the same default platform-managed persistent encryption guarantee</strong>, and their data is wiped when a VM stops or is recreated. If your compliance policy mandates encryption on Local SSD scratch data, the customer must enable client-side OS-level encryption (such as Linux <code>LUKS / dm-crypt</code>).</p>`
        }
      ],
      examTraps: [
        "Exam trap: A scenario claims 'Object Storage already has encryption at rest enabled, so strict IAM restrictions are unnecessary.' This is completely false: encryption at rest does not protect against an authorised account or stolen credentials reading plaintext via the API.",
        "Exam trap: Any option suggesting 'bake the secret into a private Docker Image pushed to a private registry' or 'store a .env file in a private Git repo' is an anti-pattern. The right answer is always SecretStash (formerly MysteryBox) with runtime injection (such as External Secrets Operator).",
        "Exam trap: If asked which storage type is excluded from default platform-managed encryption at rest or requires customer-managed OS-level encryption, the answer is Local SSD (ephemeral local NVMe).",
        "Exam trap: Do not swap DEK and KEK in Envelope Encryption. Remember: the DEK encrypts the data itself, while the KEK (inside KMS) encrypts only the DEK."
      ],
      keyTakeaways: [
        "Symmetric encryption (AES-256-GCM) is fast and built for bulk data; asymmetric encryption (RSA-4096/ECC) is built for digital signatures and key exchange.",
        "Envelope Encryption combines both: a local DEK encrypts the bulk data at high speed, and a KEK inside Nebius KMS encrypts the DEK so the master key never leaves KMS.",
        "SecretStash (formerly MysteryBox) paired with External Secrets Operator delivers runtime secret injection and eliminates plaintext leaks in Docker images, Git, and chat tools.",
        "Encryption at rest and IAM are complementary, not interchangeable; also remember the Local SSD exception, which requires client-side encryption (such as LUKS) if compliance demands it."
      ]
    },
    {
      id: "m3_l5",
      num: "3.5",
      title: "Shared Responsibility Model and Compliance Boundaries in Practice",
      estMinutes: 25,
      vizId: null,
      firstPrincipleHook: "Many teams move workloads to the cloud assuming that paying a cloud bill shifts all security and compliance onto the provider. In reality, cloud security is a clear division of duties: Nebius secures the physical data centres, GPU hardware, and managed control planes, while everything you put inside the cloud (your data, open ports, and admin permissions) remains permanently the customer's responsibility.",
      sections: [
        {
          heading: "1. First Principles of the Shared Responsibility Model: Security OF vs Security IN the Cloud",
          bodyHtml: `<p>The <strong>Shared Responsibility Model</strong> is foundational for every cloud architect and CloudOps engineer. The split is clean and direct:</p>
<ul>
  <li><strong>Security OF the Cloud (Nebius responsibility):</strong> Physical data centre security and access controls, power and liquid cooling facilities, physical servers and NVIDIA GPU hardware, InfiniBand and underlay network switches, virtualisation hypervisor isolation, and the Control Plane of managed services.</li>
  <li><strong>Security IN the Cloud (Customer responsibility):</strong> Customer training datasets and model weights, IAM Groups and Access Permits design, Service Account and SecretStash credential management, application and container vulnerability patching, firewall and network access rules, and client-side encryption configuration.</li>
</ul>
<p>The core dynamic rule is simple: <strong>as you move up the service abstraction stack (from raw Compute VMs -> Managed Kubernetes / Soperator -> Object Storage), Nebius absorbs more underlying operational burden, but data, identity, access control, and application security always remain the customer's responsibility.</strong></p>`
        },
        {
          heading: "2. Cross-Service Responsibility Matrix: VM, MK8s, Soperator, and Object Storage",
          bodyHtml: `<p>The table below maps exact ownership boundaries across Nebius AI Cloud's core services. This is a heavily tested area on NCO-201:</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>Security &amp; Operations Area</th>
        <th>Compute VM (IaaS)</th>
        <th>Managed K8s (MK8s) / Soperator</th>
        <th>Object Storage (Managed)</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Physical data centres, GPU hardware, InfiniBand switches</strong></td>
        <td>Nebius</td>
        <td>Nebius</td>
        <td>Nebius</td>
      </tr>
      <tr>
        <td><strong>Virtualisation layer (Hypervisor) and physical underlay network</strong></td>
        <td>Nebius</td>
        <td>Nebius</td>
        <td>Nebius</td>
      </tr>
      <tr>
        <td><strong>Control Plane (K8s API Server / etcd / Storage engine)</strong></td>
        <td>Not applicable</td>
        <td>Nebius (high availability and patching)</td>
        <td>Nebius</td>
      </tr>
      <tr>
        <td><strong>Guest OS, kernel patches, GPU drivers, and system packages</strong></td>
        <td><strong>Customer (full responsibility)</strong></td>
        <td><strong>Shared:</strong> Nebius provides AI/ML-Ready Node Images; Customer schedules node upgrades and version pinning</td>
        <td>Nebius</td>
      </tr>
      <tr>
        <td><strong>Container Images and AI application code</strong></td>
        <td><strong>Customer</strong></td>
        <td><strong>Customer (including Base Image CVE scanning)</strong></td>
        <td>Not applicable</td>
      </tr>
      <tr>
        <td><strong>VPC network rules, Subnets, Security Groups, public access settings</strong></td>
        <td><strong>Customer</strong></td>
        <td><strong>Customer (including K8s NetworkPolicy and Ingress)</strong></td>
        <td><strong>Customer (Bucket Policy / Private settings)</strong></td>
      </tr>
      <tr>
        <td><strong>IAM Groups, Access Permits, Service Accounts, and Secrets</strong></td>
        <td><strong>Customer</strong></td>
        <td><strong>Customer</strong></td>
        <td><strong>Customer</strong></td>
      </tr>
      <tr>
        <td><strong>Customer data protection, classification, compliance, and backup strategy</strong></td>
        <td><strong>Customer</strong></td>
        <td><strong>Customer</strong></td>
        <td><strong>Customer (including Versioning and Lifecycle)</strong></td>
      </tr>
    </tbody>
  </table>
</div>`
        },
        {
          heading: "3. Practical Details of OS, GPU Driver, and Container Patching",
          bodyHtml: `<p>In day-to-day operations, the most common misunderstanding involves <strong>OS and software patching</strong>:</p>
<ul>
  <li><strong>On Compute VMs:</strong> Even when you launch a VM from an official Nebius Ubuntu AI image, from the moment it boots, OS kernel security updates (<code>apt upgrade</code>), SSH hardening (disabling password login, restricting source IPs), host firewall rules, and CUDA/PyTorch package patches are entirely the customer's responsibility.</li>
  <li><strong>On Managed Kubernetes (MK8s) and Soperator:</strong> Nebius maintains and patches the K8s Control Plane (API Server, Controller Manager, etcd) and regularly publishes updated Node Images with CVE fixes and newer drivers. However, Nebius will not forcibly reboot your GPU nodes mid-training without your consent. <strong>The customer must schedule maintenance windows to roll out Node Group upgrades</strong> and continuously scan and rebuild their own training and inference Docker images.</li>
</ul>`
        },
        {
          heading: "4. Why IAM and Network Misconfigurations Are Always Customer Responsibility",
          bodyHtml: `<p>Nebius gives you strong building blocks: Default Deny, Group isolation, Workload Identity Federation, SecretStash, and Private VPCs. Whether those controls are configured properly is entirely in the customer's hands.</p>
<p>In compliance audits, the following incidents are always classified as <strong>Customer Misconfiguration</strong>:</p>
<ul>
  <li>Exposing SSH port 22 or an unauthenticated Jupyter Notebook directly to the public internet (<code>0.0.0.0/0</code>).</li>
  <li>Adding every engineer to the Tenant Owner group for convenience, violating the Principle of Least Privilege.</li>
  <li>Accidentally setting an Object Storage Bucket to public read, allowing external downloads of proprietary training data.</li>
  <li>Committing a Service Account Static Key to a public GitHub repository, enabling attackers to spin up dozens of H200 GPUs for abuse.</li>
</ul>`
        },
        {
          heading: "5. Incident Escalation Boundaries for Failures and Security Events",
          bodyHtml: `<p>When a large-scale GPU training job suddenly fails, a CloudOps engineer must use the Shared Responsibility boundary within minutes to decide whether to troubleshoot internally or escalate immediately to Nebius Support:</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>Failure Symptom</th>
        <th>Ownership Boundary</th>
        <th>Correct Action</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><code>nvidia-smi</code> reports uncorrectable ECC Double-Bit Errors, NVIDIA Xid hardware fault codes (such as Xid 48 / 79 / 95), or a physical GPU disappears from the PCIe bus.</td>
        <td><strong>Nebius physical hardware layer</strong></td>
        <td>Isolate the affected node (Cordon / Drain), collect diagnostics, and open a Nebius Support ticket immediately for node replacement.</td>
      </tr>
      <tr>
        <td>InfiniBand links between multiple nodes in the same GPU cluster suddenly go Link Down, or widespread packet loss occurs on the underlay network.</td>
        <td><strong>Nebius physical network layer</strong></td>
        <td>Verify no customer firewall change caused it, then escalate immediately to Nebius Support to investigate the IB fabric switch or optical transceiver.</td>
      </tr>
      <tr>
        <td>Managed Kubernetes Control Plane API Server continuously returns 5xx errors or becomes unreachable, with platform status indicating an outage.</td>
        <td><strong>Nebius managed Control Plane</strong></td>
        <td>Check status notifications and escalate immediately to Nebius Support.</td>
      </tr>
      <tr>
        <td>Training Pods restart with <code>OOMKilled</code>, CUDA and PyTorch versions conflict, Ingress returns 403, or IAM returns <code>PermissionDenied</code>.</td>
        <td><strong>Customer application and configuration layer</strong></td>
        <td>Customer team adjusts memory limits, fixes the container image, inspects NetworkPolicy, or adds the missing IAM Access Permit.</td>
      </tr>
    </tbody>
  </table>
</div>`
        }
      ],
      examTraps: [
        "Exam trap: A question asks who is responsible for patching Python library vulnerabilities inside a customer's training Docker image on Managed Kubernetes. The answer is always Customer; Nebius manages only the Control Plane and base Node Images.",
        "Exam trap: If a Compute VM has an OS kernel vulnerability, should you wait for Nebius to log in and patch it automatically? No. Nebius cannot and will not log into customer VMs to modify the Guest OS; patching Compute VM operating systems is the customer's responsibility.",
        "Exam trap: Physical GPU Xid hardware errors or InfiniBand physical link failures belong to Nebius's infrastructure layer. Isolate the node and escalate to Nebius Support rather than trying to reinstall the OS."
      ],
      keyTakeaways: [
        "The Shared Responsibility Model splits Security OF the Cloud (Nebius: data centres, GPU hardware, Hypervisor, managed Control Planes) from Security IN the Cloud (Customer: data, IAM, Secrets, applications, network rules).",
        "Higher-abstraction services (VM -> MK8s/Soperator -> Object Storage) shift more underlay maintenance to Nebius, but data and identity security always remain with the customer.",
        "Customers fully own Guest OS and driver patching on Compute VMs; on MK8s, Nebius publishes updated Node Images while customers schedule node upgrades and patch container images.",
        "Know the escalation boundary: escalate hardware Xid errors, IB physical fabric faults, and managed Control Plane outages to Nebius Support; resolve application OOMs, IAM errors, and firewall misconfigurations internally."
      ]
    },
    {
      id: "m3_l6",
      num: "3.6",
      title: "AI Cloud FinOps: GPU Cost Governance, Quotas, and FOCUS Billing Exports",
      estMinutes: 30,
      vizId: "bill_viz",
      firstPrincipleHook: "Leaving a single 8x H200 GPU node idle over a weekend often costs more than running dozens of standard CPU servers for an entire month. In the AI cloud era, FinOps is not an end-of-month finance reconciliation chore; it is a daily compute and storage discipline for every CloudOps engineer.",
      sections: [
        {
          heading: "1. Anatomy of AI Cloud Costs: Where Does the Money Go?",
          bodyHtml: `<p>Compared with traditional web applications, AI cloud bills are heavily concentrated in a few high-cost drivers. Knowing what drives each charge helps you direct budget toward real training and inference work:</p>
<div class="table-wrap">
  <table class="spec-table">
    <thead>
      <tr>
        <th>Cost Category</th>
        <th>Billing Driver</th>
        <th>Most Common Hidden Waste</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>GPU Compute (largest share)</strong></td>
        <td>Billed by GPU model (such as H100 / H200 / B200), count, and runtime (GPU-hours).</td>
        <td>Forgetting to stop dev/debug VMs; distributed training stuck below 20% GPU utilisation due to data-loading bottlenecks; over-provisioned Presets (such as using an 8-GPU node for a small model).</td>
      </tr>
      <tr>
        <td><strong>High-Performance Block and Shared Storage</strong></td>
        <td>Billed continuously by provisioned capacity (GB/TB-month) and performance tier (IOPS/throughput), <strong>even while the VM is stopped</strong>.</td>
        <td>Orphaned Disks left behind after VM deletion; unpruned Disk Snapshots accumulating indefinitely.</td>
      </tr>
      <tr>
        <td><strong>Object Storage</strong></td>
        <td>Billed by stored data volume and request volume.</td>
        <td>Hundreds of terabytes of intermediate checkpoints, stale experiment logs, and uncleaned object versions piling up permanently.</td>
      </tr>
      <tr>
        <td><strong>Networking and Static IPs</strong></td>
        <td>Reserved static Public IPv4 addresses and outbound network traffic (Egress).</td>
        <td>Idle static Public IPs never released after deleting a VM; unnecessary cross-region data transfers.</td>
      </tr>
    </tbody>
  </table>
</div>`
        },
        {
          heading: "2. Console Manage Section: Global Billing Visibility at the Tenant Level",
          bodyHtml: `<p>In the Nebius Console, <strong>Billing (cost and usage visibility)</strong> sits alongside <strong>Audit Logs</strong> inside the top-level <strong>Manage</strong> section (Tenant level).</p>
<p>This design reflects reality: corporate financial settlement and credit agreements happen at the Tenant level, while actual consumption is spread across several or dozens of Projects across Regions and environments. Inside Manage -> Billing, administrators can:</p>
<ul>
  <li>Track real-time and historical spend trends to catch sudden cost spikes early.</li>
  <li>Drill down by <strong>Project</strong>, <strong>Service (Compute, Storage, MK8s, and others)</strong>, and <strong>SKU</strong> to attribute spend accurately across teams and environments (Showback / Chargeback).</li>
  <li>Manage payment methods, review invoices, and configure automated billing export pipelines.</li>
</ul>`
        },
        {
          heading: "3. The Five-Step Continuous Cost Hygiene Loop",
          bodyHtml: `<p>Mature AI CloudOps teams do not wait for a shock invoice at the end of the month. They institutionalise this five-step weekly <strong>Cost Hygiene Loop</strong>:</p>
<ol>
  <li><strong>Review:</strong> Check Tenant Billing reports and GPU utilisation dashboards weekly to spot high-spend Projects and unexpected growth.</li>
  <li><strong>Stop idle dev VMs:</strong> Always stop interactive development, Jupyter experiment, and debugging GPU VMs outside working hours. Stopping a VM immediately halts expensive GPU compute charges (leaving only the much smaller disk storage fee).</li>
  <li><strong>Delete orphaned resources:</strong> Regularly scan for and delete unused orphaned Block Disks, expired Snapshots, obsolete custom images, and unattached static Public IPs.</li>
  <li><strong>Right-size Presets:</strong> Use observed GPU utilisation, peak VRAM usage, and CPU/RAM metrics to downsize over-provisioned nodes to the right Preset (for example, moving an inference workload using only 35 GB VRAM from 8x GPU to 1x GPU, or shifting data preprocessing off GPU nodes onto CPU-only nodes).</li>
  <li><strong>Lifecycle Policies (Object Storage):</strong> Configure automated Lifecycle Rules on Buckets holding large datasets and checkpoints, such as expiring temporary checkpoints after 30 days, aborting incomplete Multipart Uploads, and pruning old object versions so storage spend stays capped automatically.</li>
</ol>
<div class="callout">
  <strong>Critical operational reminder:</strong> Stopping a GPU VM stops GPU and vCPU billing, but any attached <strong>Network Disk continues to be billed normally</strong>. When an environment is no longer needed, delete both the VM and its associated disks.
</div>`
        },
        {
          heading: "4. Quotas: Per-Region Capacity and Budget Guardrails",
          bodyHtml: `<p>In Nebius AI Cloud, <strong>Quotas</strong> define the maximum amount of a resource your account can provision within a scope (for example, maximum H200 GPUs, vCPUs, terabytes of network disk, or VPCs).</p>
<p>Two quota properties are essential for the NCO-201 exam:</p>
<ul>
  <li><strong>Quotas are tracked independently per Region (Per-Region):</strong> Having a quota of 64 H200 GPUs approved in <code>eu-north1</code> does not grant you 64 GPUs in <code>eu-west1</code>. Each Region's quota is allocated and enforced separately.</li>
  <li><strong>Dual purpose: safety guardrail and capacity planning.</strong> Default quotas are not meant to slow teams down; they act as a <strong>Cost Guardrail</strong> that stops a buggy Terraform loop or stolen credential from spinning up hundreds of flagship GPUs overnight.</li>
</ul>
<p>Whenever a team plans a large distributed training run that exceeds default limits, submit a <strong>Quota Increase Request in advance on the Nebius Console Quotas page for the target Region</strong>, specifying the resource type, count, and use case. Wait for capacity confirmation and approval before launch day to avoid hitting <code>Insufficient Quota</code> blockers at the last minute.</p>`
        },
        {
          heading: "5. Enterprise FinOps Automation: FOCUS Billing Exports and Least-Privilege Read-Only Access",
          bodyHtml: `<p>When an enterprise runs multiple AI projects or operates across multiple clouds, logging into the Console manually to check spend does not scale. Nebius supports automated, scheduled exports of detailed billing and usage records in the open-source <strong>FOCUS (FinOps Open Cost and Usage Specification)</strong> format directly to a designated <strong>Nebius Object Storage Bucket</strong>.</p>
<p>The main value of FOCUS is standardised column names and semantics across cloud providers (such as <code>BilledCost</code>, <code>EffectiveCost</code>, <code>ChargeCategory</code>, <code>ResourceId</code>, and <code>SubAccountId</code>). Finance and FinOps teams can feed Nebius billing data straight into existing BI dashboards (such as Looker, Power BI, or Grafana) or open-source FinOps pipelines without maintaining custom vendor parsers.</p>
<p>When designing a FOCUS export pipeline, follow least-privilege security strictly:</p>
<ul>
  <li><strong>Dedicated isolated Bucket:</strong> Create a separate Private Bucket (for example, <code>finops-focus-billing-exports</code>) exclusively for billing reports, completely isolated from model training datasets.</li>
  <li><strong>Dedicated read-only Service Account:</strong> Create a dedicated Service Account for the BI tool or FinOps ETL pipeline, add it to a <code>finops-readers</code> Group, and grant that Group <strong>read-only access (Object Storage Viewer) strictly on that billing export scope</strong>. Never grant compute access or Tenant-level edit privileges.</li>
</ul>
<div class="terminal"><span class="t-dim"># Conceptual workflow: configure least-privilege read-only access for a FinOps analytics pipeline</span>
<span class="t-dim"># 1. Create a dedicated Service Account and finops-billing-readers Group</span>
<span class="t-cyan">nebius iam service-account create</span> --parent-id <span class="t-gold">project-e00finopsxxxxxxx</span> --name <span class="t-green">"focus-bi-reader-sa"</span>
<span class="t-cyan">nebius iam group create</span> --parent-id <span class="t-gold">tenant-e00xxxxxxxxxxxxxxx</span> --name <span class="t-green">"finops-billing-readers"</span>

<span class="t-dim"># 2. Add the SA to the Group and grant a read-only Access Permit strictly to the billing export scope</span>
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
        "Exam trap: Assuming that stopping a GPU VM drops costs to zero. Stopping a VM halts GPU and vCPU compute billing, but attached Network Disks and reserved static Public IPs continue to incur charges.",
        "Exam trap: Assuming Quotas are shared across Regions within a Tenant. Nebius Quotas are strictly Per-Region; increasing a quota in one Region has no effect on any other Region.",
        "Exam trap: When asked how to feed billing data into a finance team's BI tool automatically, the correct answer is to enable FOCUS billing exports to a private Object Storage Bucket and create a dedicated read-only Service Account (authorised via a Group) scoped only to that Bucket. Never hand out a Tenant Owner account or make the Bucket Public."
      ],
      keyTakeaways: [
        "GPU compute dominates AI cloud spend, while orphaned disks, stale snapshots, idle static IPs, and uncleaned checkpoints cause persistent hidden waste.",
        "Both Billing and Audit Logs live in the Console's Tenant-level Manage section, enabling cross-project chargeback and anomaly monitoring.",
        "Follow the five-step Cost Hygiene Loop: Review -> Stop idle dev VMs -> Delete orphaned resources -> Right-size Presets -> Object Storage Lifecycle Policies.",
        "Quotas are enforced per Region, acting both as a cost guardrail against runaway spend and a capacity requirement to request ahead of large training runs.",
        "Exporting billing data automatically in FOCUS format to a private Object Storage Bucket with a least-privilege read-only Service Account is the standard enterprise FinOps pattern."
      ]
    }
  ]
};
