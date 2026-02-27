#!/usr/bin/env node

import fs from "fs";
import os from "os";
import path from "path";

function expandHome(input) {
  if (!input) return input;
  return input.startsWith("~") ? path.join(os.homedir(), input.slice(1)) : input;
}

function parseArgs(argv) {
  const args = {
    config: path.join(os.homedir(), ".openclaw", "openclaw.json"),
    strictWarn: false,
    json: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--config") {
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        throw new Error("Missing value for --config");
      }
      args.config = expandHome(next);
      i += 1;
    } else if (arg === "--strict-warn") {
      args.strictWarn = true;
    } else if (arg === "--json") {
      args.json = true;
    } else if (arg === "-h" || arg === "--help") {
      console.log(
        "Usage: node openclaw-config-guard.mjs [--config ~/.openclaw/openclaw.json] [--strict-warn] [--json]",
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown arg: ${arg}`);
    }
  }

  return args;
}

const checks = [];
function push(level, code, detail) {
  checks.push({ level, code, detail });
  if (!globalThis.__jsonOutput) {
    const prefix = level === "pass" ? "PASS" : level === "warn" ? "WARN" : "FAIL";
    console.log(`[${prefix}] ${code}: ${detail}`);
  }
}

function isPublicBind(bind) {
  if (!bind) return false;
  const v = String(bind).toLowerCase();
  return v === "0.0.0.0" || v === "all" || v === "public";
}

function collectInlineCredentialFindings(cfg) {
  const hits = [];
  const env = cfg?.env || {};
  for (const [k, v] of Object.entries(env)) {
    if (typeof v !== "string" || !v.trim()) continue;
    if (/(TOKEN|API_KEY|SECRET|PASSWORD|KEY)$/i.test(k)) {
      hits.push(`env.${k}`);
    }
  }

  const providers = cfg?.models?.providers || {};
  for (const [provider, settings] of Object.entries(providers)) {
    if (!settings || typeof settings !== "object") continue;
    const apiKey = settings.apiKey;
    if (typeof apiKey === "string" && apiKey.trim()) {
      hits.push(`models.providers.${provider}.apiKey`);
    }
  }
  return hits;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  globalThis.__jsonOutput = args.json;

  const configPath = args.config;
  if (!fs.existsSync(configPath)) {
    push("fail", "config_missing", `config not found: ${configPath}`);
    finalize(args);
    return;
  }

  const backupPath = `${configPath}.bak`;
  if (fs.existsSync(backupPath)) {
    push("pass", "backup_present", `backup file found: ${backupPath}`);
  } else {
    push("warn", "backup_missing", `backup file not found: ${backupPath}`);
  }

  let cfg;
  try {
    cfg = JSON.parse(fs.readFileSync(configPath, "utf8"));
    push("pass", "config_parse", "config is valid JSON");
  } catch (err) {
    push("fail", "config_parse", `invalid JSON: ${err.message}`);
    finalize(args);
    return;
  }

  const gateway = cfg.gateway || {};
  const bind = gateway.bind;
  if (!bind) {
    push("fail", "gateway_bind_missing", "gateway.bind is missing");
  } else if (isPublicBind(bind)) {
    push("fail", "gateway_bind_public", `unsafe bind detected: ${bind}`);
  } else {
    push("pass", "gateway_bind", `bind=${bind}`);
  }

  if (gateway?.controlUi?.allowInsecureAuth === true) {
    push("fail", "control_ui_insecure_auth", "gateway.controlUi.allowInsecureAuth=true");
  } else {
    push("pass", "control_ui_insecure_auth", "insecure control UI auth not enabled");
  }

  const tokenRefPresent = Boolean(gateway.token || gateway.tokenEnv || gateway?.auth?.token || gateway?.auth?.tokenEnv);
  if (!tokenRefPresent) {
    push("warn", "gateway_token_reference", "no explicit gateway token/tokenEnv reference found");
  } else {
    push("pass", "gateway_token_reference", "gateway token reference detected");
  }

  const trustedProxies = gateway.trustedProxies;
  if (!Array.isArray(trustedProxies) || trustedProxies.length === 0) {
    push("warn", "trusted_proxies", "gateway.trustedProxies is empty");
  } else {
    push("pass", "trusted_proxies", `trusted proxies configured: ${trustedProxies.length}`);
  }

  const mode = fs.statSync(configPath).mode & 0o777;
  if ((mode & 0o022) !== 0) {
    push("fail", "config_permissions", `unsafe permissions ${mode.toString(8)} (group/world writable)`);
  } else {
    push("pass", "config_permissions", `permissions ${mode.toString(8)} are not group/world writable`);
  }

  const fallbacks = cfg?.agents?.defaults?.model?.fallbacks || [];
  if (!Array.isArray(fallbacks) || fallbacks.length < 1) {
    push("warn", "model_fallbacks", "no model fallbacks configured");
  } else {
    push("pass", "model_fallbacks", `fallbacks configured: ${fallbacks.length}`);
  }

  const inlineCreds = collectInlineCredentialFindings(cfg);
  if (inlineCreds.length > 0) {
    push(
      "warn",
      "inline_credentials",
      `detected ${inlineCreds.length} inline credential fields (${inlineCreds.slice(0, 6).join(", ")}${inlineCreds.length > 6 ? ", ..." : ""})`,
    );
  } else {
    push("pass", "inline_credentials", "no inline credential fields detected in checked locations");
  }

  finalize(args);
}

function finalize(args) {
  const failCount = checks.filter((c) => c.level === "fail").length;
  const warnCount = checks.filter((c) => c.level === "warn").length;
  const passCount = checks.filter((c) => c.level === "pass").length;
  const summary = {
    pass: passCount,
    warn: warnCount,
    fail: failCount,
    strictWarn: args.strictWarn,
    shouldFail: failCount > 0 || (args.strictWarn && warnCount > 0),
  };

  if (args.json) {
    process.stdout.write(JSON.stringify({ checks, summary }, null, 2));
  } else {
    console.log(`\nSummary: pass=${passCount} warn=${warnCount} fail=${failCount} strictWarn=${args.strictWarn}`);
  }

  process.exit(summary.shouldFail ? 1 : 0);
}

try {
  main();
} catch (err) {
  console.error(`[FAIL] config_guard_exception: ${err.message}`);
  process.exit(1);
}
