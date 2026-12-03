import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { type ParseError, parse } from "jsonc-parser";

/**
 * e2e 专用配置。不读取 .env。
 *
 * 优先级(高 → 低):
 *   1. 启动时已存在的环境变量(CI Secrets 或临时覆盖)
 *   2. e2e/e2e.local.jsonc 或 e2e/e2e.local.json(本机真实值,已被 git 忽略;二者只能存在一个)
 *   3. 本文件的默认值(可提交,不含密钥)
 *
 * 本地文件按 JSONC 解析:支持 // 与 /* *\/ 注释及尾逗号,纯 JSON 同样有效。
 *
 * 生效方式:加载本模块即把结果写入 process.env 的 E2E_* 变量,供 support/ 与各 playwright 配置读取。
 */

export type E2eLocalConfig = {
  /** 专用测试库地址,库名必须以 _e2e 结尾。 */
  databaseUrl?: string;
  /** 外部 OpenAI 兼容服务地址。未设置则使用 stub。 */
  llmBaseUrl?: string;
  /** 外部服务中的模型名。 */
  llmModel?: string;
  /** true 时外部模型不可用直接失败,而不是降级为 stub。 */
  llmStrict?: boolean;
};

const LOCAL_CONFIG_PATHS = ["e2e.local.jsonc", "e2e.local.json"].map((name) => resolve(import.meta.dirname, name));

const DEFAULTS: E2eLocalConfig = {
  llmStrict: false,
};

function readLocalConfig(): E2eLocalConfig {
  const existing = LOCAL_CONFIG_PATHS.filter((path) => existsSync(path));
  if (existing.length > 1) {
    throw new Error(`e2e 本地配置只能存在一个:${existing.join(" 与 ")}`);
  }
  const [path] = existing;
  if (!path) {
    return {};
  }
  const errors: ParseError[] = [];
  const value = parse(readFileSync(path, "utf8"), errors, { allowTrailingComma: true });
  if (errors.length > 0) {
    throw new Error(`${path} 解析失败(offset ${errors[0].offset})`);
  }
  return value as E2eLocalConfig;
}

export function resolveE2eConfig(): E2eLocalConfig {
  return { ...DEFAULTS, ...readLocalConfig() };
}

function applyE2eConfig(): void {
  const config = resolveE2eConfig();
  const entries: Array<[string, string | undefined]> = [
    ["E2E_DATABASE_URL", config.databaseUrl],
    ["E2E_LLM_BASE_URL", config.llmBaseUrl],
    ["E2E_LLM_MODEL", config.llmModel],
    ["E2E_LLM_STRICT", config.llmStrict ? "1" : undefined],
  ];
  for (const [key, value] of entries) {
    if (value !== undefined && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

applyE2eConfig();
