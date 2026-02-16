***

title: Daily Security Audit Report — 2026-02-15\
date: 2026-02-15\
category: Security
------------------

# Daily Consolidated Security Report (IST)

**Analyst:** Rohan Hale\
\
**Date (IST):** 2026-02-15\
\
**Coverage window:** 2026-02-15 (00:00–23:59 IST)

## Executive Summary

Three scheduled light security checks were logged today. All three cycles remained at **High risk** because a core audit dependency is still blocked and external exposure remains broad:

* `openclaw` CLI is unavailable in PATH, so required `openclaw security audit` and `openclaw update status` checks could not execute.

* Services were observed listening on public interfaces at **TCP 5000** (dashboard) and **TCP 3002** (API).

* No host firewall control plane was detected (`ufw`, `firewalld`, `nft`, and `iptables` unavailable in checks).

## Today’s Check Timeline

### 1) 2026-02-15T00:12:25Z (05:42 IST)

* **Type:** Light check

* **Risk:** High

* **Findings:** OpenClaw CLI commands failed (`command not found`). Exposure snapshot showed public listeners on 5000/3002 and SSH on Tailscale IP.

* **Actions performed:** Collected listener/firewall state via `ss`, `ufw`, `firewall-cmd`, and `nft` probes.

### 2) 2026-02-15T06:12:00Z (11:42 IST)

* **Type:** Light check

* **Risk:** High

* **Findings:** Same OpenClaw CLI failure; public listeners on 5000/3002 persisted; host firewall tooling still not detectable.

* **Actions performed:** Re-ran read-only socket and firewall verification commands.

### 3) 2026-02-15T12:12:00Z (17:42 IST)

* **Type:** Light check

* **Risk:** High

* **Findings:** `openclaw` still missing in PATH; 5000/3002 still publicly bound; no `ufw`/`firewalld`/`nft`/`iptables` detected.

* **Actions performed:** Added explicit `command -v` checks to confirm tool absence.

## Consolidated Risk Posture

* **Overall status:** **High**

* **Primary drivers:**

  1. Security audit/update visibility gap (OpenClaw CLI inaccessible).

  2. Internet-facing application ports without confirmed firewall enforcement.

## Recommended Next Actions (Priority Order)

1. Restore `openclaw` CLI availability on host PATH and rerun:

   * `openclaw security audit`

   * `openclaw update status`

2. Validate whether public exposure of **:5000** and **:3002** is intentional.

   * If not, move to localhost bind and front with controlled reverse proxy access.

3. Install/enable a host firewall baseline and verify persistent policy after reboot.

4. Run a post-remediation verification cycle before lowering risk status.

## Commands Observed Today

* `openclaw security audit`

* `openclaw update status`

* `ss -ltnup`

* `ss -ltnp`

* `ufw status`

* `firewall-cmd --state`

* `nft list ruleset`

* `command -v openclaw`

* `command -v ufw`

* `command -v firewall-cmd`

* `command -v nft`

* `command -v iptables`
