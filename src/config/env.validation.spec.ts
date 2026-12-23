import { NodeEnv, validateEnv } from './env.validation.js';

const validUrl = 'postgresql://user:pass@localhost:5432/db';
const JWT_SECRET = 'a'.repeat(32);

describe('validateEnv', () => {
  it('accepts a valid configuration and converts PORT to a number', () => {
    const env = validateEnv({
      JWT_SECRET,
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
      JWT_SECRET,
      NODE_ENV: 'development',
      DATABASE_URL: validUrl,
    });

    expect(env.PORT).toBe(3000);
  });

  it('treats an empty variable as missing, so defaults apply', () => {
    // Regression: an empty PORT on the hosting platform was read as 0 and
    // failed with a confusing "PORT must not be less than 1".
    const env = validateEnv({
      JWT_SECRET,
      NODE_ENV: 'production',
      DATABASE_URL: validUrl,
      PORT: '',
    });

    expect(env.PORT).toBe(3000);
  });

  it('reports an empty required variable as missing', () => {
    expect(() =>
      validateEnv({ JWT_SECRET, NODE_ENV: 'test', DATABASE_URL: '' }),
    ).toThrow(/DATABASE_URL must be a PostgreSQL connection string/);
  });

  it('rejects a missing or short JWT_SECRET', () => {
    const base = { NODE_ENV: 'test', DATABASE_URL: validUrl };

    expect(() => validateEnv(base)).toThrow(/JWT_SECRET/);
    expect(() => validateEnv({ ...base, JWT_SECRET: 'a'.repeat(31) })).toThrow(
      /JWT_SECRET must be longer than or equal to 32 characters/,
    );
  });

  it('never echoes the JWT_SECRET value in errors', () => {
    const secret = 'top-secret-value';
    expect(() =>
      validateEnv({
        NODE_ENV: 'test',
        DATABASE_URL: validUrl,
        JWT_SECRET: secret,
      }),
    ).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining(secret) }),
    );
  });

  it('rejects a missing NODE_ENV', () => {
    expect(() => validateEnv({ JWT_SECRET, DATABASE_URL: validUrl })).toThrow(
      /NODE_ENV/,
    );
  });

  it('rejects a missing DATABASE_URL', () => {
    expect(() => validateEnv({ JWT_SECRET, NODE_ENV: 'test' })).toThrow(
      /DATABASE_URL/,
    );
  });

  it('rejects a DATABASE_URL that is not PostgreSQL', () => {
    expect(() =>
      validateEnv({ JWT_SECRET, NODE_ENV: 'test', DATABASE_URL: 'mysql://x' }),
    ).toThrow(/PostgreSQL connection string/);
  });

  it('rejects an out-of-range PORT', () => {
    expect(() =>
      validateEnv({
        JWT_SECRET,
        NODE_ENV: 'test',
        DATABASE_URL: validUrl,
        PORT: '70000',
      }),
    ).toThrow(/PORT/);
  });

  it('rejects an unknown NODE_ENV', () => {
    expect(() =>
      validateEnv({ JWT_SECRET, DATABASE_URL: validUrl, NODE_ENV: 'staging' }),
    ).toThrow(/NODE_ENV/);
  });

  it('never includes the DATABASE_URL value in the error', () => {
    const secretUrl = 'mysql://admin:SuperSecret@host/db';

    expect(() =>
      validateEnv({ JWT_SECRET, NODE_ENV: 'test', DATABASE_URL: secretUrl }),
    ).toThrow(
      expect.not.objectContaining({
        message: expect.stringContaining('SuperSecret'),
      }),
    );
  });
});
