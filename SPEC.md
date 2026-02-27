# SPEC - Config Guard CLI (v1)

Gap ID: `GAP-20260226-002`  
Date: 2026-02-26  
Owner: Charles

## Problem
Operators can edit OpenClaw config quickly, but there is no single guard tool that consistently checks high-risk misconfiguration patterns before change rollout.

## v1 scope
1. Read and validate a target `openclaw.json`.
2. Run policy checks for common high-risk config patterns.
3. Return clear pass/warn/fail output and non-zero exit on hard failures.
4. Support strict mode for CI/pre-commit usage (`warn` treated as fail).

## Non-goals (v1)
1. Automatic config patching.
2. Secret rotation and key management automation.
3. Multi-profile orchestration in a single run.

## Functional requirements
1. Guard checks must include:
- JSON parse validity
- unsafe public bind detection
- insecure control UI auth flag detection
- config file permission safety
- token/trusted-proxy visibility checks
- fallback model presence checks
- inline credential hotspot detection in `env` and provider API key fields
- backup file presence check (`openclaw.json.bak`)

2. CLI behavior:
- default: fail only on hard policy failures
- strict mode: fail on warnings and failures

## Acceptance criteria
1. Script runs against live Charles config and produces report output.
2. At least one warning/fail class is observed on real config to prove detection behavior.
3. Artifact is linked in North Star tracker as active evidence.

## Release criteria
1. README usage is complete.
2. Release checklist exists.
3. Initial run log and output report are captured.

