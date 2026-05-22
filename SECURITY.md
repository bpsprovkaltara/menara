# Security policy

## Supported versions

| Version | Supported |
|---|---|
| 0.1.x | ✅ Current |

## Reporting a vulnerability

**Do not open a public GitHub issue for security vulnerabilities.**

Instead, report vulnerabilities by emailing the maintainers directly:

> [!TODO] Need input from team: provide a security contact email address (e.g., `security@bpskaltara.go.id` or a private mailing list).

Include the following in your report:

1. **Description** — what the vulnerability is and which component is affected
2. **Reproduction steps** — step-by-step instructions to trigger the issue
3. **Impact assessment** — what an attacker could achieve (data exposure, privilege escalation, etc.)
4. **Environment** — Node.js version, OS, any relevant configuration

### Response timeline

| Stage | Target |
|---|---|
| Acknowledgment | 48 hours |
| Initial assessment | 5 business days |
| Fix released | 14 business days for critical, 30 for medium/low |

## Security measures in place

### Authentication

- NextAuth.js v5 with JWT strategy (no database sessions)
- Credentials provider with bcrypt password hashing (12 salt rounds)
- Session validation in middleware for all `/api/v1/*` and `/dashboard/*` routes

### Authorization

- Three admin roles: `SUPER_ADMIN`, `HR_ADMIN`, `HR_VIEWER`
- Write operations require `SUPER_ADMIN` or `HR_ADMIN`
- Delete operations on unit-kerja require `SUPER_ADMIN`
- `HR_VIEWER` has read-only access

### Service-to-service auth

- Internal API (`/api/internal/*`) uses a shared `X-Internal-Api-Key` header
- Key validated in middleware before route handlers execute

### Input validation

- All API inputs validated with Zod schemas before reaching business logic
- Request body parsing wrapped in `.catch()` to prevent JSON parse crashes

### Data protection

- Soft deletes on `User`, `UnitKerja`, `Pegawai`, `DokumenKepegawaian` — data is never hard-deleted
- Environment variables excluded from version control via `.gitignore`

## Known security considerations

1. **`.env` file committed** — the repository contains a `.env` file with placeholder secrets. While gitignored by pattern (`env*`), if this file was previously committed, rotate all secrets.
2. **NEXTAUTH_SECRET** — the default value is a placeholder. Must be rotated in production.
3. **INTERNAL_API_KEY** — plaintext comparison. Consider using timing-safe comparison (`crypto.timingSafeEqual`).
4. **No rate limiting** — API endpoints currently lack rate limiting. Consider adding it before production.
5. **No CORS configuration** — the Next.js config has no explicit CORS policy. Internal API endpoints should restrict allowed origins.
