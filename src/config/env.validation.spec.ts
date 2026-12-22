import { NodeEnv, validateEnv } from './env.validation.js';

const validUrl = 'postgresql://user:pass@localhost:5432/db';

describe('validateEnv', () => {
  it('accepts a valid configuration and converts PORT to a number', () => {
    const env = validateEnv({
      NODE_ENV: 'production',
      PORT: '8080',
      DATABASE_URL: validUrl,
    });

    expect(env.NODE_ENV).toBe(NodeEnv.Production);
    expect(env.PORT).toBe(8080);
    expect(env.DATABASE_URL).toBe(validUrl);
  });

  it('applies the default PORT', () => {
    const env = validateEnv({
      NODE_ENV: 'development',
      DATABASE_URL: validUrl,
    });

    expect(env.PORT).toBe(3000);
  });

  it('treats an empty variable as missing, so defaults apply', () => {
    // Regression: an empty PORT on the hosting platform was read as 0 and
    // failed with a confusing "PORT must not be less than 1".
    const env = validateEnv({
      NODE_ENV: 'production',
      DATABASE_URL: validUrl,
      PORT: '',
    });

    expect(env.PORT).toBe(3000);
  });

  it('reports an empty required variable as missing', () => {
    expect(() => validateEnv({ NODE_ENV: 'test', DATABASE_URL: '' })).toThrow(
      /DATABASE_URL must be a PostgreSQL connection string/,
    );
  });

  it('rejects a missing NODE_ENV', () => {
    expect(() => validateEnv({ DATABASE_URL: validUrl })).toThrow(/NODE_ENV/);
  });

  it('rejects a missing DATABASE_URL', () => {
    expect(() => validateEnv({ NODE_ENV: 'test' })).toThrow(/DATABASE_URL/);
  });

  it('rejects a DATABASE_URL that is not PostgreSQL', () => {
    expect(() =>
      validateEnv({ NODE_ENV: 'test', DATABASE_URL: 'mysql://x' }),
    ).toThrow(/PostgreSQL connection string/);
  });

  it('rejects an out-of-range PORT', () => {
    expect(() =>
      validateEnv({ NODE_ENV: 'test', DATABASE_URL: validUrl, PORT: '70000' }),
    ).toThrow(/PORT/);
  });

  it('rejects an unknown NODE_ENV', () => {
    expect(() =>
      validateEnv({ DATABASE_URL: validUrl, NODE_ENV: 'staging' }),
    ).toThrow(/NODE_ENV/);
  });

  it('never includes the DATABASE_URL value in the error', () => {
    const secretUrl = 'mysql://admin:SuperSecret@host/db';

    expect(() =>
      validateEnv({ NODE_ENV: 'test', DATABASE_URL: secretUrl }),
    ).toThrow(
      expect.not.objectContaining({
        message: expect.stringContaining('SuperSecret'),
      }),
    );
  });
});
