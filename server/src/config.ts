export const DEFAULT_MODEL = 'claude-sonnet-5-5';

/** dotenv reads `ANTHROPIC_MODEL=` as "", so blank means unset. */
export function resolveModel(env: { ANTHROPIC_MODEL?: string }): string {
  return env.ANTHROPIC_MODEL?.trim() || DEFAULT_MODEL;
}
