import { describe, expect, it } from 'vitest';
import { loadAgentEnvironment } from '../src/agent-environment.ts';

const validEnvironment = {
  LIVEKIT_URL: 'ws://localhost:7880',
  LIVEKIT_API_KEY: 'devkey',
  LIVEKIT_API_SECRET: 'secret',
  AGENT_NAME: 'open-lang',
  BACKEND_URL: 'http://localhost:3000',
  AGENT_API_KEY: 'agent-api-key-of-at-least-32-characters',
};

describe('Agent environment', () => {
  it('reads the LiveKit connection settings, the AGENT_NAME the Agent registers with, and how it reaches the backend', () => {
    expect(
      loadAgentEnvironment({ ...validEnvironment, UNRELATED: 'ignored' }),
    ).toEqual(validEnvironment);
  });

  it.each([
    'wss://livekit.example.com',
    // LiveKit Cloud sets the URL of an Agent it hosts, and not as WebSocket.
    'https://livekit.example.com',
    'http://localhost:7880',
  ])('accepts %s as the LiveKit URL', (url) => {
    expect(
      loadAgentEnvironment({ ...validEnvironment, LIVEKIT_URL: url })
        .LIVEKIT_URL,
    ).toBe(url);
  });

  it.each([
    'LIVEKIT_URL',
    'LIVEKIT_API_KEY',
    'LIVEKIT_API_SECRET',
    'AGENT_NAME',
    'BACKEND_URL',
    'AGENT_API_KEY',
  ])('refuses to start, naming %s, when it is missing', (name) => {
    const environment = Object.fromEntries(
      Object.entries(validEnvironment).filter(([key]) => key !== name),
    );

    expect(() => loadAgentEnvironment(environment)).toThrow(
      new RegExp(`Invalid Agent environment:[\\s\\S]*${name}`),
    );
  });

  it('refuses to start when AGENT_NAME is empty', () => {
    expect(() =>
      loadAgentEnvironment({ ...validEnvironment, AGENT_NAME: '' }),
    ).toThrow(/AGENT_NAME/);
  });

  it('refuses a LIVEKIT_URL that is neither a WebSocket nor an HTTP URL', () => {
    expect(() =>
      loadAgentEnvironment({
        ...validEnvironment,
        LIVEKIT_URL: 'ftp://localhost:7880',
      }),
    ).toThrow(/LIVEKIT_URL/);
  });

  it('requires BACKEND_URL and a 32-character AGENT_API_KEY', () => {
    expect(() =>
      loadAgentEnvironment({ ...validEnvironment, BACKEND_URL: 'localhost' }),
    ).toThrow(/BACKEND_URL/);
    expect(() =>
      loadAgentEnvironment({
        ...validEnvironment,
        BACKEND_URL: 'ws://localhost:3000',
      }),
    ).toThrow(/BACKEND_URL/);
    expect(() =>
      loadAgentEnvironment({
        ...validEnvironment,
        AGENT_API_KEY: 'x'.repeat(31),
      }),
    ).toThrow(/AGENT_API_KEY/);
    expect(
      loadAgentEnvironment({
        ...validEnvironment,
        AGENT_API_KEY: 'x'.repeat(32),
      }).AGENT_API_KEY,
    ).toBe('x'.repeat(32));
  });

  it.each(['true', 'false', ''])(
    'reads an AGENT_IGNORE_LOAD of "%s"',
    (value) => {
      expect(
        loadAgentEnvironment({ ...validEnvironment, AGENT_IGNORE_LOAD: value })
          .AGENT_IGNORE_LOAD,
      ).toBe(value);
    },
  );

  it('refuses an AGENT_IGNORE_LOAD that is neither true nor false', () => {
    expect(() =>
      loadAgentEnvironment({ ...validEnvironment, AGENT_IGNORE_LOAD: 'yes' }),
    ).toThrow(/AGENT_IGNORE_LOAD/);
  });
});
