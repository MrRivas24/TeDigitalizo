# Security rules

- Secrets only in environment variables or the platform's secret store.
  Never hardcoded, never committed, never printed in logs or output.
  Keep a `.env.example` with variable names and no real values.
- Validate every input on the server, at the boundary. Never trust the client.
- Parameterized queries or the ORM's safe API. Never build SQL by string concatenation.
- Encode or escape output to prevent XSS. Avoid raw HTML injection.
- Passwords hashed with a modern algorithm (argon2id or bcrypt). Never store or log them in plain text.
- Authorization checked server-side on every protected action (least privilege).
- Cookies: HttpOnly, Secure, SameSite. Restrictive CORS. Security headers.
- New dependencies: popular, maintained, no known vulnerabilities; adding one needs user approval.
- Never log personal data, tokens or secrets.
- Never disable a security control to make something work or pass.
