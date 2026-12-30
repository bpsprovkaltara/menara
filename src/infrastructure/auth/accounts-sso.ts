import { createRemoteJWKSet, customFetch as jwksFetch, jwksCache, jwtVerify, type JWKSCacheInput } from "jose";
import { customFetch, type User } from "next-auth";
import type { OIDCConfig } from "next-auth/providers";

/** Hanya literal "true" yang mengaktifkan masuk SSO Accounts. */
export const isAccountsSsoEnabled = () => process.env.ACCOUNTS_SSO_ENABLED === "true";

const issuer = () => `${process.env.ACCOUNTS_URL}/api/auth`;

/** Batas tiap panggilan ke Accounts (discovery, token, JWKS). */
const accountsFetch = (url: RequestInfo | URL, init?: RequestInit) =>
  fetch(url, { ...init, signal: AbortSignal.timeout(4000) });

/** Provider OIDC Accounts sesuai kontrak SSO lintas aplikasi. */
export function accountsProvider(): OIDCConfig<Record<string, unknown>> {
  return {
    id: "accounts",
    name: "Accounts",
    type: "oidc",
    issuer: issuer(),
    clientId: process.env.ACCOUNTS_CLIENT_ID,
    clientSecret: process.env.ACCOUNTS_CLIENT_SECRET,
    [customFetch]: accountsFetch as typeof fetch,
    // Bawaan Auth.js hanya `pkce`.
    checks: ["pkce", "state", "nonce"],
    // Klaim email, name, dan sub sengaja dibuang; callback `signIn` mengisi pengguna dari database.
    profile: () => ({}) as User,
  };
}

// Hanya hasilnya yang dibagi: permintaan yang sedang berjalan terikat batas waktu pemiliknya.
const cachedJwks: JWKSCacheInput = {};

/**
 * Klaim `menara_id` dari ID token yang tanda tangannya sah, atau `null` bila klaimnya tidak ada.
 * Auth.js sudah memeriksa `nonce`, tetapi tidak memeriksa tanda tangan ID token.
 */
export async function verifiedMenaraId(idToken: string): Promise<string | null> {
  const jwks = createRemoteJWKSet(new URL(`${issuer()}/jwks`), { [jwksFetch]: accountsFetch, [jwksCache]: cachedJwks });
  const { payload } = await jwtVerify(idToken, jwks, {
    issuer: issuer(),
    audience: process.env.ACCOUNTS_CLIENT_ID,
    algorithms: ["RS256"],
  });
  return typeof payload.menara_id === "string" && payload.menara_id ? payload.menara_id : null;
}
