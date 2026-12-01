import { describe, expect, it } from 'vitest';
import { DEFAULT_MODEL, resolveListen, resolveModel } from './config';

describe('resolveModel', () => {
  it('uses the configured model', () => {
    expect(resolveModel({ ANTHROPIC_MODEL: 'claude-opus-5-5' })).toBe('claude-opus-5-5');
  });

  it.each([undefined, '', '  '])('falls back to the default for %j', (value) => {
    expect(resolveModel({ ANTHROPIC_MODEL: value })).toBe(DEFAULT_MODEL);
  });
});

describe('resolveListen', () => {
  it('binds to localhost on port 3000 by default', () => {
    expect(resolveListen({})).toEqual({ host: '127.0.0.1', port: 3000 });
  });

  it('treats blank HOST and PORT as unset', () => {
    expect(resolveListen({ HOST: ' ', PORT: '' })).toEqual({ host: '127.0.0.1', port: 3000 });
  });

  it('uses the configured HOST and PORT', () => {
    expect(resolveListen({ HOST: '0.0.0.0', PORT: '8080' })).toEqual({ host: '0.0.0.0', port: 8080 });
  });
});
