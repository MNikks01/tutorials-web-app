# Project 06 — CI/CD Pipeline with GitHub Actions

## Overview

Build a complete CI/CD pipeline for the MERN stack from Project 03/05: every push runs tests, builds multi-stage images, scans for vulnerabilities, and pushes tagged images to a registry — with deployment gated behind branch/tag rules.

**Primary Modules:** 10 (Container Registries), 18 (Docker in CI/CD)

## Requirements

- A GitHub repository containing your MERN stack (Projects 03/05)
- A Docker Hub account (or GitHub Container Registry — `ghcr.io` requires no extra signup)
- `.github/workflows/ci-cd.yml`

## Acceptance Criteria

- [ ] **Test job**: runs on every push and PR — builds the `test` stage of each service's multi-stage Dockerfile and runs the test suite inside it
- [ ] **Build job**: builds the `production` stage of `client` and `api` images, depends on the test job passing
- [ ] **Scan job**: runs Trivy against both built images with `exit-code: 1` on CRITICAL findings — pipeline fails if either image has unresolved critical vulnerabilities
- [ ] **Tagging**: uses `docker/metadata-action` to produce `:<git-sha>`, `:<branch>`, and `:latest` (on default branch only) tags
- [ ] **Push job**: only runs on pushes to `main` (not PRs), and only after test + build + scan all pass
- [ ] **Build cache**: uses `type=gha` cache for both images, with separate scopes per service
- [ ] A status badge in your repo's main README showing pipeline status
- [ ] At least one commit in your history that demonstrates the pipeline **failing** (e.g., a broken test or a vulnerable base image) and a follow-up commit that fixes it — this is your "I can debug CI" portfolio evidence

## Suggested Architecture

```mermaid
graph LR
    Push[git push] --> Test[test job:<br/>build target=test, run tests]
    Test --> Build[build job:<br/>build target=production<br/>for client + api]
    Build --> Scan[scan job:<br/>Trivy CRITICAL gate]
    Scan -->|main only| Push2[push job:<br/>tag + push to registry]
```

## Implementation Guide

1. Confirm your `client` and `api` Dockerfiles each have `test` and `production` stages (extend Project 01/03/05's Dockerfiles if they don't yet)
2. Write the `test` job: matrix over `[client, api]`, `docker/build-push-action` with `target: test`, `load: true`
3. Write the `build` job: matrix over `[client, api]`, `docker/metadata-action` for tags, `docker/build-push-action` with `target: production`, `load: true` (don't push yet), `cache-from`/`cache-to: type=gha,scope=<service>`
4. Write the `scan` job: Trivy against the locally-loaded images from the build job (you'll need to either rebuild with `load: true` in this job too, or pass images via artifacts — research GitHub Actions job artifact passing)
5. Write the `push` job: `if: github.ref == 'refs/heads/main'`, re-run `docker/build-push-action` with `push: true` and the same tags/cache
6. Push to a feature branch, open a PR — confirm test/build/scan run but push does NOT
7. Merge to `main` — confirm all jobs run including push, and verify images appear in your registry with all expected tags
8. **Break it intentionally**: introduce a failing test or downgrade a base image to one with known CVEs, push, watch the pipeline fail, then fix it in a follow-up commit

## Stretch Goals

- Add a `deploy` job (manual `workflow_dispatch` trigger or automatic on tag) that's a placeholder for Project 07's AWS deployment
- Add Dependabot or Renovate for automated dependency/base-image update PRs, and observe how your pipeline reacts to those PRs
- Add a CHANGELOG generated from conventional commits as part of the pipeline
