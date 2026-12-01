export const DEFAULT_MODEL = 'claude-sonnet-5-5';

/** dotenv reads `NAME=` as "", so blank means unset. */
function envOr(value: string | undefined, fallback: string): string {
  return value?.trim() || fallback;
}

export function resolveModel(env: { ANTHROPIC_MODEL?: string }): string {
  return envOr(env.ANTHROPIC_MODEL, DEFAULT_MODEL);
}

/** Localhost only by default; Docker sets HOST=0.0.0.0 inside the container. */
export function resolveListen(env: { HOST?: string; PORT?: string }): { host: string; port: number } {
  return { host: envOr(env.HOST, '127.0.0.1'), port: Number(envOr(env.PORT, '3000')) };
}
