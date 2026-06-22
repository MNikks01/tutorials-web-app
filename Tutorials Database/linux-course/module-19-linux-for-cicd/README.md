# Module 19: Linux for CI/CD

> **Module focus:** How CI/CD systems (GitHub Actions, Jenkins) work on Linux runners — runner environments, build agents, Docker-in-Docker, artifact management, and writing deployment scripts that tie everything together.

---

## 1. Introduction

This module explains what actually happens "under the hood" when a CI/CD pipeline runs: GitHub Actions runners and Jenkins agents are Linux machines (often containers themselves) executing the same shell commands, package managers, and tools covered throughout this course. Understanding this demystifies CI/CD — a "pipeline" is just automated execution of Linux commands you could run yourself, with added orchestration, secrets management, and artifact handling.

---

## 2. Why This Topic Matters

- **"Why does this work on my machine but fail in CI?"** — one of the most common DevOps debugging scenarios; usually comes down to differences in the Linux environment (Module 08 package versions, Module 09 shell differences, missing environment variables).
- **CI/CD pipelines are bash scripts (Module 09) with YAML orchestration** — understanding the underlying shell commands makes pipeline configuration far less mysterious.
- **Docker builds in CI** (Module 16) require understanding Docker-in-Docker or rootless Docker considerations specific to CI environments.
- **Deployment scripts** (Module 15's deployment script, SSH from Module 12) are typically triggered FROM CI/CD — this module ties the entire course together into an end-to-end pipeline.
- **Secrets management in CI** connects to Module 13/15/18's security principles applied to build systems.

---

## 3. Theory

### 3.1 CI/CD Runner = Ephemeral Linux Environment

```mermaid
flowchart TB
    A["Pipeline triggered<br/>(git push)"] --> B["CI system provisions<br/>a Linux runner<br/>(VM or container)"]
    B --> C["Runner clones repo<br/>(git clone, Module 12-style)"]
    C --> D["Runner executes pipeline steps<br/>- each step = shell commands<br/>(Module 09)"]
    D --> E["Steps may include:<br/>npm ci, npm test,<br/>docker build, docker push,<br/>ssh deploy"]
    E --> F["Runner is DESTROYED<br/>after pipeline completes<br/>(ephemeral - no state persists)"]
```

Each pipeline run starts from a CLEAN environment — this is WHY "works on my machine" issues surface: your local machine has accumulated state (cached dependencies, global packages, environment variables) that the clean CI runner doesn't have.

### 3.2 GitHub Actions Architecture

```mermaid
flowchart LR
    A["git push"] --> B["GitHub receives push,<br/>checks .github/workflows/*.yml"]
    B --> C["GitHub provisions a runner<br/>(ubuntu-latest = Linux VM)"]
    C --> D["Runner executes 'jobs',<br/>each with 'steps'"]
    D --> E["Each step: either an 'action'<br/>(reusable, e.g., actions/checkout)<br/>or 'run:' (raw shell commands)"]
    E --> F["Logs streamed back to GitHub UI"]
```

### 3.3 Jenkins Architecture: Controller and Agents

```mermaid
flowchart TB
    Controller["Jenkins Controller<br/>(schedules jobs, web UI,<br/>typically a Linux server,<br/>Module 10 - systemd service)"]
    Agent1["Agent 1<br/>(Linux VM/container,<br/>executes build steps)"]
    Agent2["Agent 2<br/>(Linux VM/container)"]
    Controller -->|"SSH (Module 12) or<br/>JNLP connection"| Agent1
    Controller -->|"SSH or JNLP"| Agent2

    Pipeline["Jenkinsfile<br/>(Groovy DSL describing<br/>stages, each running<br/>shell commands)"]
    Pipeline --> Agent1
```

Jenkins agents are often connected via SSH (Module 12) — the controller SSHs into the agent to execute build steps, meaning SSH key management (Module 12) is directly relevant to Jenkins infrastructure.

---

## 4. Internal Working

### 4.1 A CI Job Step-by-Step (Linux Commands Underneath)

```mermaid
sequenceDiagram
    participant GHA as GitHub Actions YAML
    participant Runner as Linux Runner (Ubuntu VM)

    GHA->>Runner: actions/checkout@v4
    Runner->>Runner: git clone --depth=1 <repo> .<br/>(Module 12-style git operations)

    GHA->>Runner: setup-node@v4 (node-version: 18)
    Runner->>Runner: Downloads and installs Node.js 18<br/>(adds to PATH - Module 03 env vars)

    GHA->>Runner: run: npm ci
    Runner->>Runner: npm ci --production=false<br/>(installs from package-lock.json,<br/>Module 08-style dependency resolution)

    GHA->>Runner: run: npm test
    Runner->>Runner: Executes test suite,<br/>exit code 0 = pass, non-zero = fail<br/>(Module 06 exit codes)

    GHA->>Runner: docker build -t myapp .
    Runner->>Runner: Builds image using layers<br/>(Module 16), may use Docker-in-Docker

    GHA->>Runner: run: ssh deploy@server "..."
    Runner->>Runner: SSH using a deploy key<br/>(Module 12) stored as a CI secret
```

### 4.2 Docker-in-Docker (DinD) for CI Builds

```mermaid
flowchart TB
    subgraph Host["CI Runner (itself often a container/VM)"]
        subgraph DinD["Docker-in-Docker approach"]
            DockerDaemon["Nested Docker daemon<br/>(runs INSIDE the runner)"]
            BuildContainer["docker build runs against<br/>this nested daemon"]
        end
        subgraph SocketMount["Docker socket mount approach<br/>(alternative)"]
            HostSocket["/var/run/docker.sock<br/>mounted into runner"]
            Note2["Builds use the HOST's<br/>Docker daemon directly -<br/>faster but less isolated<br/>(Module 16 socket security risk)"]
        end
    end
```

This connects directly to Module 16's warning about mounting the Docker socket — in CI, this tradeoff (DinD's isolation/overhead vs socket-mount's speed/security risk) is a real architectural decision.

### 4.3 Caching Dependencies in CI (extends Module 08 layer caching)

```mermaid
flowchart TD
    A["CI job starts<br/>(fresh runner, no cache)"] --> B{"Cache key matches<br/>previous run?<br/>(based on package-lock.json hash)"}
    B -->|"Hit"| C["Restore node_modules<br/>from cache - skip<br/>npm ci download time"]
    B -->|"Miss"| D["npm ci - full download<br/>and install"]
    D --> E["Save node_modules to cache<br/>with current package-lock.json hash"]
    C --> F["Continue pipeline<br/>(test, build)"]
    E --> F
```

---

## 5. Visual Diagrams

### 5.1 Full CI/CD Pipeline Flow (Node.js App → EC2)

```mermaid
flowchart TD
    A["git push to main"] --> B["GitHub Actions triggered"]
    B --> C["Checkout code"]
    C --> D["Setup Node.js, npm ci"]
    D --> E["Run tests (npm test)"]
    E --> F{"Tests pass?"}
    F -->|No| FAIL["Pipeline fails,<br/>notify team (Slack/email)"]
    F -->|Yes| G["docker build -t myapp:SHA ."]
    G --> H["docker push to registry<br/>(ECR/Docker Hub)"]
    H --> I["SSH to EC2 instances<br/>(using deploy key secret)"]
    I --> J["docker pull myapp:SHA<br/>docker-compose up -d<br/>(or pm2 reload, Module 15)"]
    J --> K["Health check<br/>(curl /health)"]
    K --> L{"Healthy?"}
    L -->|Yes| SUCCESS["Deployment complete"]
    L -->|No| ROLLBACK["Rollback to previous tag"]
```

### 5.2 Secrets Flow in CI/CD

```mermaid
flowchart LR
    A["GitHub Secrets /<br/>Jenkins Credentials Store<br/>(encrypted at rest)"] -->|"injected as<br/>environment variables<br/>at runtime ONLY"| B["Runner environment<br/>(ephemeral, Module 09 env vars)"]
    B --> C["Used in pipeline steps:<br/>SSH private key,<br/>Docker registry password,<br/>AWS credentials"]
    C --> D["NEVER written to logs<br/>(CI systems mask secret values<br/>in log output)"]
    C --> E["NEVER committed to repo<br/>(Module 15 .env lesson)"]
```

---

## 6. Detailed Explanations

### 6.1 GitHub Actions Workflow for a Node.js App

```yaml
# .github/workflows/deploy.yml
name: Build and Deploy

on:
  push:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: '18'
          cache: 'npm'   # caches node_modules based on package-lock.json hash

      - run: npm ci
      - run: npm test

  build-and-deploy:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Build Docker image
        run: docker build -t myapp:${{ github.sha }} .

      - name: Log in to registry
        run: echo "${{ secrets.REGISTRY_PASSWORD }}" | docker login -u myuser --password-stdin myregistry.com

      - name: Push image
        run: |
          docker tag myapp:${{ github.sha }} myregistry.com/myapp:${{ github.sha }}
          docker push myregistry.com/myapp:${{ github.sha }}

      - name: Deploy via SSH
        env:
          SSH_KEY: ${{ secrets.DEPLOY_SSH_KEY }}
        run: |
          mkdir -p ~/.ssh
          echo "$SSH_KEY" > ~/.ssh/deploy_key
          chmod 600 ~/.ssh/deploy_key
          ssh -i ~/.ssh/deploy_key -o StrictHostKeyChecking=no deploy@${{ secrets.SERVER_IP }} << 'EOF'
            docker pull myregistry.com/myapp:${{ github.sha }}
            docker stop myapp || true
            docker rm myapp || true
            docker run -d --name myapp --restart=on-failure -p 3000:3000 myregistry.com/myapp:${{ github.sha }}
          EOF

      - name: Health check
        run: |
          sleep 5
          curl -f http://${{ secrets.SERVER_IP }}:3000/health || exit 1
```

### 6.2 Jenkinsfile (Declarative Pipeline) Equivalent

```groovy
pipeline {
    agent any   // runs on any available Linux agent

    environment {
        REGISTRY_CREDS = credentials('registry-creds')   // injected as env vars
    }

    stages {
        stage('Checkout') {
            steps {
                git branch: 'main', url: 'https://github.com/myorg/myapp.git'
            }
        }
        stage('Test') {
            steps {
                sh 'npm ci'
                sh 'npm test'
            }
        }
        stage('Build') {
            steps {
                sh 'docker build -t myapp:${BUILD_NUMBER} .'
            }
        }
        stage('Deploy') {
            steps {
                sshagent(['deploy-ssh-key']) {
                    sh '''
                        ssh -o StrictHostKeyChecking=no deploy@$SERVER_IP "
                          docker pull myregistry.com/myapp:${BUILD_NUMBER} &&
                          docker-compose up -d
                        "
                    '''
                }
            }
        }
        stage('Health Check') {
            steps {
                sh 'curl -f http://$SERVER_IP:3000/health'
            }
        }
    }

    post {
        failure {
            echo 'Pipeline failed - notifying team'
            // Slack/email notification step
        }
    }
}
```

### 6.3 Debugging "Works Locally, Fails in CI"

```bash
# Common causes and how to investigate:

# 1. Different Node.js version
node --version   # compare local vs CI (check .github/workflows/*.yml for node-version)

# 2. Missing environment variables
# Local: you have a .env file (Module 15) loaded by dotenv
# CI: .env doesn't exist (gitignored!) - app crashes on startup
# Fix: set required env vars as CI secrets/variables

# 3. Case-sensitive filesystem differences
# macOS (default) is case-INSENSITIVE; Linux CI runners are case-SENSITIVE
# import './Utils' vs actual file 'utils.js' - works on Mac, fails in CI

# 4. Different installed global tools
which some-cli-tool   # may be globally installed locally but not in CI

# 5. Timezone/locale differences
date    # CI runners typically run in UTC; date-dependent tests may fail

# 6. Reproduce the CI environment locally with Docker
docker run --rm -v $(pwd):/app -w /app node:18 sh -c "npm ci && npm test"
# This runs in a clean container matching CI's environment - Module 16
```

---

## 7. Command Syntax

```bash
# These are the SAME commands from earlier modules, used in CI context:
git clone / git checkout
npm ci / npm test
docker build / docker push / docker pull
ssh -i KEY user@host "COMMAND"
curl -f URL   # -f makes curl exit non-zero on HTTP errors - critical for CI
```

---

## 8. Command Breakdown

### `npm ci` (vs `npm install`)

| What it does | Clean-installs dependencies EXACTLY as specified in `package-lock.json` |
|---|---|
| **Syntax** | `npm ci` |
| **Difference from `npm install`** | `npm ci` deletes `node_modules` first and installs EXACTLY the locked versions (fails if `package-lock.json` is out of sync with `package.json`); `npm install` may update `package-lock.json` and install slightly different versions |
| **Production use case** | ALWAYS use `npm ci` in CI/CD and production deployments — guarantees reproducible builds matching what was tested |
| **Troubleshooting** | "npm ci" fails with lock file out of sync — run `npm install` locally to update `package-lock.json`, commit it, then CI's `npm ci` will succeed |

### `curl -f`

| What it does | Makes `curl` return a non-zero exit code on HTTP error responses (4xx/5xx) |
|---|---|
| **Syntax** | `curl -f URL` |
| **Why it matters in CI** | Without `-f`, `curl` returns exit code 0 even for a 404/500 response (it successfully made the request and got A response) — a health check step using plain `curl` would ALWAYS "pass" even if the app returns errors. `-f` ("fail") makes the exit code reflect the HTTP status, enabling `set -e` (Module 09) to correctly fail the pipeline on a bad health check |
| **Examples** | `curl -f http://localhost:3000/health \|\| exit 1` |

### `sshagent` / SSH deploy keys in CI

| What it does | Provides SSH private key access to a CI step without writing the key to disk in plaintext logs |
|---|---|
| **Syntax** | (Jenkins) `sshagent(['credential-id']) { sh '...' }`; (GitHub Actions) write key from secret to a file with `chmod 600` |
| **Production use case** | CI/CD systems need SSH access to deploy to servers — a DEDICATED deploy key (Module 12) with restricted permissions (e.g., via `authorized_keys` `command=` restriction limiting what the key can execute) is best practice, NOT a personal SSH key |
| **Security Considerations** | Deploy keys should be scoped to ONE purpose (deployment to specific servers), rotated periodically, and never reused across multiple systems |

---

## 9. Real-World Examples

```bash
# Reproducing a CI failure locally using Docker (Module 16)
docker run --rm -it \
  -v $(pwd):/workspace \
  -w /workspace \
  -e NODE_ENV=test \
  -e DATABASE_URL=mongodb://localhost:27017/test \
  node:18 bash

# Inside the container - same environment as CI
npm ci
npm test
# If this fails the same way as CI, you've reproduced it locally
# without needing to push commits and wait for CI runs

# Debugging a failed deployment step in a pipeline
# (conceptually, what the CI step does, run manually for debugging)
ssh -i ~/.ssh/deploy_key deploy@server.example.com
docker ps -a   # check if the container is running
docker logs myapp --tail 50   # check application errors
journalctl -u docker --since "10 minutes ago"   # check Docker daemon issues (Module 10/11)
```

---

## 10. Production Use Cases

1. **Reproducible builds with `npm ci` and Docker multi-stage builds**: ensures the exact same artifact is tested and deployed.
2. **Caching dependencies** (`actions/setup-node` with `cache: npm`, or Jenkins' workspace caching) to speed up pipeline runs significantly.
3. **Matrix builds**: testing across multiple Node.js versions / OS combinations in parallel — each runs in its own ephemeral Linux environment.
4. **Self-hosted runners**: organizations run their own Linux VMs/containers as CI runners (instead of GitHub-hosted) for access to internal networks, specific hardware, or cost control — these self-hosted runners need the same hardening (Module 13) as any production Linux server.
5. **Deployment via SSH with restricted deploy keys**: the standard pattern connecting CI (Module 19) to production servers (Module 12/15).

---

## 11. Common Mistakes

1. **Using `npm install` instead of `npm ci` in CI** — can lead to different dependency versions being deployed than what was tested.
2. **Not using `-f` with `curl` for health checks** — health check "passes" even when the app returns 500 errors.
3. **Hardcoding secrets in pipeline YAML** instead of using the CI system's secrets store — secrets end up in git history (Module 15 lesson, again).
4. **Forgetting `set -e` (Module 09)** in multi-line `run:`/`sh` blocks — a failing command in the middle of a script doesn't stop the pipeline, masking failures.
5. **Mounting the Docker socket in CI runners** without understanding the security implications (Module 16) — a compromised pipeline step could gain host-level access.
6. **Not testing deployment scripts locally first** — debugging a broken deployment script by repeatedly pushing commits and waiting for CI is extremely slow; reproduce locally with Docker first.
7. **SSH host key checking issues**: `StrictHostKeyChecking=no` is common in CI (since the runner has never connected to the host before) but reduces security — better to pre-populate `known_hosts` with the server's actual host key.

---

## 12. Best Practices

- Always use `npm ci` (or equivalent lockfile-respecting install) in CI.
- Use `set -euo pipefail` (Module 09) at the start of multi-line shell scripts in pipelines.
- Use `curl -f` (or equivalent) for health checks so failures are correctly detected.
- Store all secrets in the CI system's encrypted secrets store, never in YAML/code.
- Use dedicated, scoped deploy keys (Module 12) for CI-to-server SSH access.
- Cache dependencies (`node_modules`, Docker layers) to speed up pipelines.
- Reproduce CI failures locally using Docker with the same base image/Node version as CI — much faster debugging loop.
- Implement automated rollback (or at minimum, a documented manual rollback procedure) triggered by failed health checks.

---

## 13. Security Considerations

- **Secrets masking**: CI systems automatically redact secret values from logs — but be careful with commands that might indirectly expose secrets (e.g., `env` command dumping all variables, or error messages containing connection strings).
- **Pull request pipeline security**: pipelines triggered by PRs from forks should NOT have access to deployment secrets — a malicious PR could otherwise exfiltrate secrets via a modified pipeline step.
- **Self-hosted runner security**: self-hosted runners executing code from PRs are essentially running untrusted code — isolate them (ephemeral containers/VMs per job) to prevent persistence/lateral movement.
- **Dependency supply chain**: `npm ci` installs exactly what's in the lock file, but the lock file itself could reference compromised packages — `npm audit` and dependency scanning (Module 16) should be CI steps.
- **Image scanning as a CI gate**: scan Docker images for vulnerabilities BEFORE pushing to a registry/deploying — fail the pipeline on critical vulnerabilities.

---

## 14. Hands-on Labs

### Lab 1 (Beginner): Reproduce a CI Environment Locally with Docker

**Objective:** Use Docker to run tests in the same environment a CI runner would use, catching "works on my machine" issues locally.

**Steps:**
```bash
mkdir -p ~/cicd-lab && cd ~/cicd-lab
npm init -y
npm install express
npm install --save-dev jest

cat > app.js << 'EOF'
function add(a, b) { return a + b; }
module.exports = { add };
EOF

cat > app.test.js << 'EOF'
const { add } = require('./app');
test('adds numbers', () => {
  expect(add(2, 3)).toBe(5);
});
EOF

# Add test script
npm pkg set scripts.test="jest"

# Run locally
npm test

# Now run in a clean container (simulating CI)
docker run --rm -v $(pwd):/app -w /app node:18 sh -c "npm ci && npm test"
```

**Expected Output:** Tests pass both locally and in the container — establishing the baseline. Try deliberately breaking something that depends on a global tool/environment variable only present locally, and observe it fail in the container but pass locally — demonstrating the value of this reproduction technique.

---

### Lab 2 (Intermediate): Write a GitHub Actions Workflow

**Objective:** Create a working GitHub Actions workflow for the lab app from Lab 1.

**Steps:**
```bash
cd ~/cicd-lab
git init
git add .
mkdir -p .github/workflows

cat > .github/workflows/ci.yml << 'EOF'
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: '18'
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Run tests
        run: npm test

      - name: Show environment info (for learning)
        run: |
          echo "Node version: $(node --version)"
          echo "npm version: $(npm --version)"
          echo "OS: $(uname -a)"
          echo "Working directory: $(pwd)"
          echo "User: $(whoami)"
EOF

git add .github/workflows/ci.yml
git commit -m "Add CI workflow"

# Push to GitHub (requires a GitHub repo set up)
# git remote add origin <your-repo-url>
# git push -u origin main
```

**Expected Output:** After pushing, the GitHub Actions tab shows the workflow running — `npm ci` and `npm test` execute on a fresh Ubuntu runner, and the "Show environment info" step demonstrates that this is a CLEAN Linux environment (different from your local machine) with the exact tool versions specified.

**Troubleshooting:** If the workflow doesn't trigger, verify the file is at `.github/workflows/ci.yml` (exact path) and pushed to the correct branch.

---

### Lab 3 (Advanced): Full Deploy Pipeline Simulation (Local)

**Objective:** Simulate a complete CI/CD deploy pipeline locally using shell scripts, combining build, test, Docker build, and a simulated SSH deploy step.

**Steps:**
```bash
cd ~/cicd-lab

# Add a Dockerfile (Module 16 multi-stage)
cat > Dockerfile << 'EOF'
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --production
COPY . .
EXPOSE 3000
CMD ["node", "-e", "require('http').createServer((req,res)=>res.end('OK')).listen(3000)"]
EOF

# Write a pipeline simulation script (Module 09 patterns)
cat > pipeline.sh << 'EOF'
#!/bin/bash
set -euo pipefail

echo "=== STAGE: Test ==="
npm ci
npm test

echo "=== STAGE: Build Docker Image ==="
IMAGE_TAG="myapp:$(git rev-parse --short HEAD 2>/dev/null || echo 'local')"
docker build -t "$IMAGE_TAG" .

echo "=== STAGE: Deploy (simulated) ==="
docker rm -f myapp-deployed 2>/dev/null || true
docker run -d --name myapp-deployed -p 3000:3000 "$IMAGE_TAG"

echo "=== STAGE: Health Check ==="
sleep 2
if curl -f http://localhost:3000/ > /dev/null 2>&1; then
  echo "Health check PASSED"
else
  echo "Health check FAILED - rolling back"
  docker rm -f myapp-deployed
  exit 1
fi

echo "=== Pipeline completed successfully ==="
EOF

chmod +x pipeline.sh
git init -q 2>/dev/null || true
git add -A && git commit -q -m "lab" 2>/dev/null || true

./pipeline.sh

# Cleanup
docker rm -f myapp-deployed
```

**Expected Output:** All stages run sequentially, with `set -euo pipefail` ensuring any failure stops the pipeline immediately. The health check step uses `curl -f` to properly detect failures. This script is functionally similar to what a GitHub Actions/Jenkins job executes — just without the YAML/Groovy orchestration layer.

**Troubleshooting:** If the health check fails, check `docker logs myapp-deployed` — the same debugging step you'd use in a real CI/CD failure.

---

## 15. Mini Assignments

1. Explain why CI runners are described as "ephemeral" and how this property helps catch bugs that might not appear in a developer's long-running local environment.
2. Write a GitHub Actions step that fails the pipeline if `npm audit` finds any HIGH or CRITICAL severity vulnerabilities.
3. A CI pipeline step does `ssh deploy@server "docker-compose up -d"` and the pipeline reports SUCCESS, but the new code isn't actually running. List two possible explanations and how you'd investigate each.
4. Research: what is the difference between GitHub Actions' `actions/checkout` default behavior (shallow clone) and a full `git clone` — and why might this matter for certain build steps (e.g., generating a changelog from git history)?

---

## 16. Quiz Questions

1. **Why is `npm ci` preferred over `npm install` in CI/CD pipelines?**
   <details><summary>Answer</summary>`npm ci` performs a clean install strictly from `package-lock.json`, deleting `node_modules` first and failing if the lock file is out of sync with `package.json` — guaranteeing the EXACT dependency versions that were tested are what gets deployed. `npm install` may resolve slightly different versions (within semver ranges) and can modify `package-lock.json`, introducing potential inconsistencies between environments.</details>

2. **Why does `curl http://localhost:3000/health` (without `-f`) make a poor health check in a CI/CD pipeline?**
   <details><summary>Answer</summary>By default, `curl` returns exit code 0 (success) as long as it successfully makes an HTTP request and receives ANY response — including a 500 Internal Server Error or 404 Not Found. A pipeline step relying on `curl`'s exit code (combined with `set -e`, Module 09) would NOT detect that the application is actually unhealthy. The `-f` (`--fail`) flag makes `curl` return a non-zero exit code for HTTP error responses (4xx/5xx), correctly signaling failure to the pipeline.</details>

3. **What does it mean for a CI runner to be "ephemeral," and how does this relate to the "works on my machine" problem?**
   <details><summary>Answer</summary>Ephemeral means the runner's environment is freshly created for each pipeline run and destroyed afterward — no state (cached files, globally installed tools, environment variables, leftover processes) persists between runs. "Works on my machine" issues arise because a developer's LOCAL machine has accumulated state over time (globally installed CLI tools, `.env` files with required variables, cached dependencies, OS-specific behaviors like macOS's case-insensitive filesystem) that the CLEAN, ephemeral CI runner doesn't have — so code that implicitly depends on this local state fails in CI.</details>

4. **In the secrets flow diagram, why are secrets injected as environment variables ONLY AT RUNTIME, rather than being baked into the pipeline configuration file?**
   <details><summary>Answer</summary>Pipeline configuration files (`.github/workflows/*.yml`, `Jenkinsfile`) are typically stored in the SAME git repository as the application code — committing secrets there would expose them in git history to anyone with repo access (Module 15's `.env` lesson, applied to CI configs). By referencing secrets via the CI system's encrypted secrets store (`${{ secrets.NAME }}` in GitHub Actions, Jenkins Credentials), the actual secret VALUES are never present in the repository — only injected into the runner's environment at execution time, and CI systems additionally mask these values in log output to prevent accidental exposure.</details>

5. **Why might a Jenkins agent need an SSH key, and what's the security best practice for this key?**
   <details><summary>Answer</summary>Jenkins agents often need SSH access either (a) for the Jenkins controller to connect TO the agent to dispatch build steps, or (b) for the agent (running a pipeline) to SSH INTO target deployment servers to execute deployment commands. Best practice (extending Module 12): use a DEDICATED deploy key (not a personal SSH key) scoped to ONLY the specific deployment task, ideally restricted via `authorized_keys` `command=` directives to only allow specific commands, stored in Jenkins' encrypted Credentials store (not in the Jenkinsfile or on the agent's filesystem in plaintext), and rotated periodically.</details>

---

## 17. Interview Questions

1. **Q: A CI pipeline step `npm test` passes locally but fails in GitHub Actions with "Cannot find module 'X'". Walk through your debugging process.**
   **A:** First, verify whether `X` is in `dependencies` or `devDependencies` in `package.json` vs `package-lock.json` — and crucially, check if the CI workflow runs `npm ci` (which respects the lock file strictly) vs the local environment possibly having `X` installed globally or as a stale leftover from `npm install` with looser resolution. Next, check if `X` was recently added via `npm install X` locally WITHOUT committing the updated `package-lock.json` — a very common cause: the module works locally because it's in `node_modules` and `package.json`, but `package-lock.json` (which `npm ci` strictly follows) is out of date and doesn't include it, OR `npm ci` fails outright with a lock file mismatch error (in which case the actual error would be different — worth checking the FULL CI log, not just the final error). Reproduce locally with `docker run --rm -v $(pwd):/app -w /app node:18 sh -c "npm ci && npm test"` (Module 16/19) — if this fails the same way, you've confirmed it's an environment/lock-file issue, not a CI-platform-specific quirk. Fix: run `npm install` locally to regenerate `package-lock.json` correctly, commit it, and re-run.

2. **Q: Your team wants to add Docker image vulnerability scanning to the CI pipeline, failing the build if critical vulnerabilities are found. How would you implement this, and where in the pipeline should it run?**
   **A:** Add a scanning step (using a tool like Trivy, Grype, or `docker scout`) AFTER the `docker build` step but BEFORE `docker push`/deploy — scanning the image you just built. Example: `trivy image --severity CRITICAL,HIGH --exit-code 1 myapp:${{ github.sha }}` — the `--exit-code 1` makes Trivy return non-zero if vulnerabilities at the specified severity are found, which (combined with the pipeline's default behavior of stopping on non-zero exit codes, similar to `set -e` in bash, Module 09) fails the pipeline BEFORE the potentially-vulnerable image is pushed to a registry or deployed. Placement matters: scanning AFTER build ensures you're scanning the ACTUAL artifact that would be deployed (including all dependencies installed during the build), not just source code. Some teams also run a SEPARATE scheduled scan of already-deployed/pushed images, since new CVEs are discovered for EXISTING packages over time — an image that passed scanning at build time might have a newly-disclosed vulnerability days later, requiring a rebuild/redeploy even without code changes.

3. **Q: Explain the tradeoffs between Docker-in-Docker (DinD) and mounting the host's Docker socket for building images in a CI pipeline.**
   **A:** Docker socket mounting (`-v /var/run/docker.sock:/var/run/docker.sock`) lets the CI runner's `docker build` commands talk to the HOST's (or the CI infrastructure's) Docker daemon directly — it's fast (no nested daemon startup, shares the host's image cache/layers across jobs) but has a significant security implication (Module 16): any pipeline step (including potentially malicious code from a PR) effectively gets root-equivalent access to the host, since it can create arbitrary containers with arbitrary mounts/privileges via the Docker API. Docker-in-Docker (DinD) runs a SEPARATE, NESTED Docker daemon inside the CI runner's container/VM — better isolation (a compromised build can't directly affect the host's Docker daemon or other concurrent jobs), but has overhead (starting a new daemon per job, no shared layer cache between jobs by default, sometimes requires `--privileged` mode for the runner itself, which has its OWN security tradeoffs) and can have networking quirks (containers built inside DinD are on a different network namespace than the outer runner). For CI systems running UNTRUSTED code (public repo PRs), DinD (or better, fully ephemeral VM-per-job approaches like GitHub-hosted runners use) is strongly preferred. For TRUSTED, internal pipelines on dedicated build infrastructure, socket mounting is sometimes used for performance, accepting the security tradeoff because the pipeline code itself is trusted.

4. **Q: How would you set up a deployment pipeline such that a failed deployment automatically rolls back, minimizing downtime?**
   **A:** Structure the pipeline so the deployment step is REVERSIBLE and the health check happens BEFORE declaring success: (1) Tag Docker images with immutable identifiers (git SHA), never overwrite `:latest` in a way that loses the previous version. (2) Deploy the new version ALONGSIDE (not replacing) the old one where possible — e.g., `docker run` the new container on a different port, or in Kubernetes, a rolling update keeps old pods running until new ones pass readiness probes (Module 17). (3) Run a health check (`curl -f /health`, Module 19) against the NEW version specifically before routing traffic to it (or before removing the old version). (4) If the health check FAILS: for the docker/SSH approach, the deploy script (Module 15) catches the failure and either leaves the OLD container running (never stopped it) or explicitly re-deploys the PREVIOUS image tag; for Kubernetes, `kubectl rollout undo` reverts to the previous ReplicaSet automatically if configured with appropriate `progressDeadlineSeconds` and failure thresholds. (5) Alert the team regardless of automatic rollback success — a failed deploy indicates something needs investigation even if users weren't impacted. The KEY principle is: never tear down the working OLD version until the NEW version is VERIFIED healthy.

5. **Q: A junior engineer asks: "Why do we need all this CI/CD pipeline complexity? Can't we just SSH into the server and run `git pull && npm install && pm2 restart` whenever we deploy?"How do you respond, connecting to concepts across this course?**
   **A:** That manual approach CAN work for very small projects, but it has problems this course has covered: (1) **No testing gate** (Module 19) — `npm install && pm2 restart` deploys whatever is in the branch, even if it's broken; CI runs tests FIRST, catching issues before they reach production. (2) **Reproducibility** (Module 08/16) — manual `npm install` (vs `npm ci`) might install slightly different dependency versions than what was tested; Docker images guarantee the EXACT same artifact runs everywhere. (3) **No audit trail** — CI/CD pipelines log every deployment (who, when, what changed); manual SSH deployments have no record unless separately documented. (4) **Zero-downtime** (Module 15) — `pm2 restart` causes brief downtime; `pm2 reload` or container-based rolling deploys (Module 16/17) avoid this, and CI/CD pipelines can encode this correctly once and apply it consistently. (5) **Consistency across multiple servers** — manually SSHing to deploy to 5+ servers is error-prone and slow; a pipeline deploys to all of them identically. (6) **Security** (Module 12/13) — manual deploys often mean MULTIPLE people have SSH access with broad permissions; CI/CD can use a single, scoped deploy key, reducing the access surface. The underlying COMMANDS (`git pull`, `npm ci`, `pm2 reload`, health checks) are exactly what you'd run manually — CI/CD just AUTOMATES, GATES, and STANDARDIZES this process, which matters as soon as more than one person or more than one server is involved.

---

## 18. Advanced Topics

- **Self-hosted runners**: setting up and securing your own Linux VMs/containers as CI runners.
- **Matrix builds**: running the same pipeline across multiple Node.js versions/OSes in parallel.
- **GitOps**: declarative deployment where CI updates a Git repository (e.g., Kubernetes manifests) and a separate agent (ArgoCD/Flux) applies changes — decoupling CI from direct deployment access.
- **Build artifact caching strategies**: Docker layer caching in CI (BuildKit cache exporters), dependency caching across pipeline runs.
- **Infrastructure as Code in CI**: running `terraform plan`/`apply` as pipeline steps, with state locking and approval gates.
- **Canary deployments and feature flags**: gradual rollout strategies beyond simple rolling updates.

---

## 19. Summary

- CI runners are ephemeral Linux environments executing the same shell commands (Module 09), package managers (Module 08), and tools covered throughout this course — "works on my machine" issues stem from environment differences.
- `npm ci` (not `npm install`) ensures reproducible dependency installation in CI.
- `curl -f` is essential for correct health-check-based pipeline gating.
- Secrets flow from encrypted CI stores into runtime environment variables only — never committed to code or pipeline config.
- Docker-in-Docker vs socket-mounting is a real security/performance tradeoff for containerized CI builds (extends Module 16).
- A full CI/CD pipeline is the culmination of this course: git (Module 12) → package management/testing (Module 08/15) → Docker build (Module 16) → deployment via SSH/Kubernetes (Module 12/17) → health checks and rollback (Module 15).

**Connects To:**
- **Production Ops** → deployment automation, rollback strategies, monitoring integration (Module 20).
- **Docker/Kubernetes** → image building, scanning, and deployment as pipeline stages (Modules 16/17).
- **AWS** → CI/CD pipelines deploying to EC2/ECS/EKS, using IAM roles for CI runners (Module 18).

**Previous module:** [Module 18 — Linux for AWS](../module-18-linux-for-aws/README.md) | **Next module:** [Module 20 — Production Server Management](../module-20-production-server-management/README.md)
