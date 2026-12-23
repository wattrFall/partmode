# Local-first desktop distribution and enterprise roadmap (proposal)

This is a planning document, not a release commitment. The upstream PartMode fork supplies editable CAD geometry and a local-agent command surface. The early Wattr experiment is a loopback-only app, with narrowly scoped typed geometry, local model inference and explicit exact-preview approval. It does not yet provide a production installer, whole-drawing reconstruction, multi-user enterprise server, SSO, shared media or an education platform.

## Order of work

| Phase | Deliverable | Exit gate |
|---|---|---|
| 0. Product proof | Reliable first-run CAD assistant; broad clarification, file attachment, exact editing, save/reopen/export on a supported narrow fixture | Independent macOS and Windows smoke tests; clear model limitations, no invented geometry; documented dependency and license inventory |
| 1. Downloadable local desktop | Signed Mac/Windows packages, local model onboarding, no account required, local data by default | Clean VM install/update/uninstall; offline reopen; no external traffic without explicit enablement; signed/notarized artifacts verified |
| 2. Public distribution | Versioned prereleases and stable channels via GitHub Releases; landing page links verified downloads and source | Download checksums verified, accessibility/security QA, support path, reproducible sample/demo; no announcement before readiness |
| 3. Enterprise private deployment | A customer-controlled server on an explicitly private authenticated network; organization/project permissions, versioning, review and audit | Security review, tenant isolation, OIDC integration, revocation, backup/restore, cross-user authorization tests and pilot sign-off |
| 4. Sharing and external agent integrations | Private attachment sync, revision review, explicit least-privilege agent grants | Sensitive data remains within configured boundary; authenticated media authorization, revocation and audit tests |
| 5. Education | Teacher-created assignments; student submission snapshots and permitted feedback/walkthroughs | Privacy/legal review incl. age-appropriate consent, institution authorization, accessibility, delete/export and independent pilot approval |

Phases are evidence gates, not calendar promises. Avoid parallel product expansion until Phase 0 is usable and independent reviewers have exercised the actual CAD workflow.

## 1. Local desktop: run without a login

- Evaluate minimal desktop packaging (native host or established cross-platform shell) against existing local server and exact geometry engine. Do not assume today's browser dev server is a secure desktop distribution.
- Bundle or install only license-compatible dependencies. First launch checks OS/architecture, available memory, disk, supported kernel and model runner, then presents compatible **local** models with size and license. Downloads are opt-in, cancellable, resumable and verified; no implicit paid model/provider. Do not bundle models whose licenses forbid intended redistribution. Keep account creation, external model keys, telemetry and remote sharing optional/off by default.
- Start the app/runner as scoped local services; listen only on loopback; enforce origin/capability checks and bounded typed commands. Package a documented shutdown/uninstall path, offline failures and retry. Avoid leaving background processes after uninstall. Preserve user-created projects during uninstall unless explicitly requested.
- Test fresh Mac Apple Silicon and supported Intel variants as applicable; test current supported Windows x64 and other architectures only when verified. Mac distribution needs Developer ID signing, hardened runtime, notarization and stapling, with actual Gatekeeper launch test on a fresh device. Windows packages should be digitally signed and timestamped, verified before release; test install/update/uninstall without assuming SmartScreen behavior.
- Store project files in an explicit user-chosen workspace; atomic saves, backups and recovery. A user can inspect/remove local chat history and media; don't silently sync them. Distinguish source pictures, editable CAD, rendered derivatives and audit history.

### First-run acceptance (release blocker)

A first-time user must be able to install, understand and produce a valid editable result without account creation or a terminal:

1. Verify package integrity/signature and launch from a clean supported Mac or Windows machine with standard OS security controls enabled. Show precise disk, memory, local runner and model requirements before any download. Test cancel, interrupted download, resume and insufficient space.
2. Start with the unified dark editor, consistent font and accessible focus, readable setup states and a sample or empty project choice. Prompt the user to choose a compatible model; no external account, API key, remote traffic or hidden paid fallback. If a local model is unavailable, show a concrete recovery action.
3. Demonstrate an actual synthetic sketch or explicit primitive, ask for omitted dimensions, render a validated candidate and require Apply. Save, close, reopen, export and verify the same editable geometry in the supported reader. Deliberately exercise Stop, retry, offline mode and stale revisions.
4. Measure first-run steps and completion time on clean machines (not a developer checkout); verify no clipping at representative desktop and intermediate widths and accessible keyboard navigation. Record screenshot and test evidence. Sign-off requires an independent reviewer who has never installed the app before.
5. Confirm update rollback and uninstall behavior, including preserving projects by default and stopping local service/model processes when appropriate. Document where local files are kept and how users remove their data.

This is a release gate, not a claim that the current local browser prototype ships an installer.

## 2. GitHub Releases and website

Create versioned draft releases; attach signed installers, documented SHA-256 checksums, source link for exact version, license notices, release notes, known limitations and uninstall instructions. Inspect signatures and downloads before publishing. The website (proposed usewattr.com download page) links to authentic versioned assets and source code and offers a real sample workflow with no sign-up requirement. Do not claim support or compliance beyond tested platforms.

Once the public release works on a clean device and users can try it directly, consider a Show HN submission, a clear short product walkthrough, and a feedback channel. Follow HN guidelines, avoid a prelaunch/sign-up-only submission, disclose the actual supported workflow, and don't announce until the team approves the release. No publishing, purchasing signing services, or external messaging authorized by this roadmap.

## 3. Licensing and trust boundary

The inherited repository ships GNU AGPL v3 (see [LICENSE](../LICENSE) and [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md)). Preserve upstream copyright and notices. Users of AGPL-covered code have redistribution and modification rights subject to its terms: do not add a no-fork or no-redistribution restriction; keep corresponding source and build instructions available for distributed binaries, and provide the required source access for remote users of modified AGPL-covered network software. Evaluate exact boundaries and compatible third-party/model licenses before release with qualified counsel; commercial support, hosting or enterprise deployment can be charged for without assuming the right to restrict covered source. This document is not legal advice or a license change.

Maintain an SBOM, documented provenance, vulnerability checks, and separate inventory for model weights, kernels, installers and artwork. Avoid shipping confidential customer data, test credentials, private telemetry, personal images or raw meeting notes in the public repo or release fixtures.

## 4. Enterprise private server, not public internet exposure

Target customer-managed on-prem/private-network service behind its existing firewall/TLS boundary, with no public internet exposure assumed. Use enterprise SSO via OIDC identity integration (evaluate SAML only where needed), organization membership mapped to explicit project roles; identity claims alone do not authorize project access. Separate authn/authz. Project roles: owner, editor, reviewer, viewer; invitation, membership and revocation must be auditable. Test org/project isolation for every API and media route, not just the UI. Do not enable an external provider by default.

Keep versioned canonical documents and source artifacts with atomic commits, durable snapshots, revision IDs, conflict resolution, reviewable changes and recoverable rollback. Multi-user mutation should require revision/hash match or explicit reconciliation; no silent overwrite. Agents must propose typed operations within project-specific capability grants; human approval for mutations by default, no unrestricted shell/code execution, revoke immediately, record author/agent and approved result. Validate backups, retention, encryption/key ownership, network restrictions, user offboarding and restore drills. A proof-of-concept local server does not satisfy these requirements.

## 5. Private shared media and optional external agents

Attach source photos/drawings to explicit project/revision IDs. Private object storage or customer-owned volume, encryption and access checks on every read/write, restricted retention, delete/export, malware/type/size limits, no public URLs. Sync to configured customer boundary only, separate source data and derived geometry, record provenance and avoid model provider retention by default. Explicitly opt in to external agents/provider routing per project; show payload categories and destination, limit tool scopes/rate, require review and log access/approval without capturing secrets. No remote model call or uploads unless policy allows and user opts in.

## 6. Education (later, isolated)

Only after proven enterprise-style access and revision reliability: teacher creates assignment and rubric, student locally designs and submits a deliberate version snapshot, teacher reviews permitted history and comments, student can provide a narrated walkthrough if authorized. The student's unsent local work remains private; do not require surveillance or recording. Separate institutions/classes, teacher/student roles, submission deadlines and revisions; no grade automation without instructor policy. Apply age-appropriate privacy and consent requirements, institution agreements, accessibility and retention/deletion review before accepting real student data.

## Primary references

- [GNU AGPL v3](https://www.gnu.org/licenses/agpl-3.0.html), especially conveyance and network-use source provisions; exact inherited text is in `LICENSE`.
- [Apple Developer: notarizing macOS software before distribution](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution).
- [Microsoft: package signing with SignTool](https://learn.microsoft.com/en-us/windows/msix/package/sign-app-package-using-signtool).
- [GitHub: managing releases](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository).
- [OpenID Connect Core 1.0](https://openid.net/specs/openid-connect-core-1_0.html).
- [Show HN guidelines](https://news.ycombinator.com/showhn.html).

No release, credential, hosting, network exposure, licensing change, SSO setup or announcement is made by this PR.
