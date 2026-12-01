import { describe, expect, it } from 'vitest';
import { DEFAULT_MODEL, resolveModel } from './config';

describe('resolveModel', () => {
  it('uses the configured model', () => {
    expect(resolveModel({ ANTHROPIC_MODEL: 'claude-opus-5-5' })).toBe('claude-opus-5-5');
  });

  it.each([undefined, '', '  '])('falls back to the default for %j', (value) => {
    expect(resolveModel({ ANTHROPIC_MODEL: value })).toBe(DEFAULT_MODEL);
  });
});
