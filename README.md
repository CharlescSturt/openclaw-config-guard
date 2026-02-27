# OpenClaw Config Guard CLI

`openclaw-config-guard` is a lightweight policy checker for `openclaw.json` that catches high-risk misconfiguration before rollout, including unsafe gateway bind/auth settings, permission issues, missing fallbacks, and inline credential hotspots.

## Install

Copy the script to your preferred tools directory:

```bash
cp scripts/openclaw-config-guard.mjs ./openclaw-config-guard.mjs
chmod +x ./openclaw-config-guard.mjs
```

## Usage

```bash
node openclaw-config-guard.mjs --config ~/.openclaw/openclaw.json
```

Strict mode (treat warnings as failure):

```bash
node openclaw-config-guard.mjs --config ~/.openclaw/openclaw.json --strict-warn
```

JSON output:

```bash
node openclaw-config-guard.mjs --config ~/.openclaw/openclaw.json --json
```

Help:

```bash
node openclaw-config-guard.mjs --help
```

## Output format

- Human-readable mode prints one line per check with `[PASS]`, `[WARN]`, or `[FAIL]`.
- Summary line format:
  - `Summary: pass=<n> warn=<n> fail=<n> strictWarn=<bool>`
- JSON mode prints:
  - `checks[]` with `{ level, code, detail }`
  - `summary` with pass/warn/fail totals and `shouldFail`.

## Exit codes

- `0`: no failing checks (`warn` allowed unless `--strict-warn`).
- `1`: one or more failures, or warnings under `--strict-warn`.

## Example output (live run)

From `reports/config-guard-live-20260226-0218.txt`:

```text
[PASS] gateway_bind: bind=loopback
[PASS] config_permissions: permissions 600 are not group/world writable
[WARN] inline_credentials: detected 6 inline credential fields (env.MOONSHOT_API_KEY, env.PERPLEXITY_API_KEY, env.DISCORD_BOT_TOKEN, env.GROQ_API_KEY, models.providers.moonshot.apiKey, models.providers.perplexity.apiKey)

Summary: pass=8 warn=1 fail=0 strictWarn=false
```

## Included files

- `SPEC.md`
- `scripts/openclaw-config-guard.mjs`
- `reports/`
- `checklists/release-packet.md`
