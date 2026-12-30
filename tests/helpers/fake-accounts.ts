/** Server OIDC Accounts tiruan: discovery, token (client_secret_basic + PKCE S256), dan JWKS. */
import { createHash, randomUUID } from "node:crypto";
import { exportJWK, generateKeyPair, SignJWT, type CryptoKey } from "jose";

export const CLIENT_ID = "menara";
export const CLIENT_SECRET = "rahasia-klien-uji";

type Klaim = Record<string, unknown>;
type Grant = { challenge: string; nonce: string; redirectUri: string; klaim: Klaim; kunci?: CryptoKey };

/** `orang` = akun Google yang dikenal beserta klaimnya, untuk tes yang memakai peramban sungguhan. */
export async function startFakeAccounts(orang: Record<string, Klaim> = {}) {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const jwk = { ...(await exportJWK(publicKey)), kid: "uji", alg: "RS256", use: "sig" };
  const grants = new Map<string, Grant>();
  const idTokens: string[] = [];

  const server = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: handle });
  const origin = `http://127.0.0.1:${server.port}`;
  const issuer = `${origin}/api/auth`;

  /** `macet`: `true` menggantung semua alamat; `rusak`: balas 503 untuk alamat yang berakhiran itu. */
  const keadaan: { macet: boolean | string; rusak: string | null } = { macet: false, rusak: null };

  async function handle(req: Request): Promise<Response> {
    const { pathname } = new URL(req.url);
    const { macet, rusak } = keadaan;
    if (macet === true || (macet && pathname.endsWith(macet))) await new Promise<never>(() => {});
    if (rusak && pathname.endsWith(rusak)) return new Response("service unavailable", { status: 503 });
    if (pathname === "/api/auth/.well-known/openid-configuration") {
      return Response.json({
        issuer,
        authorization_endpoint: `${issuer}/oauth2/authorize`,
        token_endpoint: `${issuer}/oauth2/token`,
        jwks_uri: `${issuer}/jwks`,
        // Tidak pernah dipanggil, tetapi Auth.js menolak discovery tanpanya.
        userinfo_endpoint: `${issuer}/oauth2/userinfo`,
        code_challenge_methods_supported: ["S256"],
        id_token_signing_alg_values_supported: ["RS256"],
      });
    }
    if (pathname === "/api/auth/jwks") return Response.json({ keys: [jwk] });
    if (pathname === "/api/auth/oauth2/token") {
      const form = new URLSearchParams(await req.text());
      const grant = grants.get(form.get("code") ?? "");
      grants.delete(form.get("code") ?? "");
      const basic = `Basic ${btoa(`${CLIENT_ID}:${CLIENT_SECRET}`)}`;
      const challenge = createHash("sha256").update(form.get("code_verifier") ?? "").digest("base64url");
      if (
        !grant ||
        req.headers.get("authorization") !== basic ||
        challenge !== grant.challenge ||
        form.get("redirect_uri") !== grant.redirectUri
      ) {
        return Response.json({ error: "invalid_grant" }, { status: 400 });
      }
      const idToken = await new SignJWT({ nonce: grant.nonce, ...grant.klaim })
        .setProtectedHeader({ alg: "RS256", kid: "uji" })
        .setIssuer((grant.klaim.iss as string) ?? issuer)
        .setAudience((grant.klaim.aud as string) ?? CLIENT_ID)
        .setIssuedAt()
        .setExpirationTime((grant.klaim.exp as number) ?? "12h")
        .sign(grant.kunci ?? privateKey);
      idTokens.push(idToken);
      return Response.json({ access_token: randomUUID(), token_type: "Bearer", expires_in: 3600, id_token: idToken });
    }
    return halaman(req) ?? new Response(null, { status: 404 });
  }

  /** Sisi yang dilihat peramban: halaman masuk, jawaban Google, dan keluar. */
  function halaman(req: Request): Response | null {
    const url = new URL(req.url);
    const ke = (location: string | URL, cookie?: string) =>
      new Response(null, { status: 302, headers: { location: String(location), ...(cookie && { "set-cookie": cookie }) } });
    const akun = new Bun.CookieMap(req.headers.get("cookie") ?? "").get("accounts_uji");
    if (url.pathname === "/api/auth/oauth2/authorize") {
      if (akun && orang[akun]) return ke(approve(url, orang[akun]));
      if (url.searchParams.get("prompt") === "none") return ke(tolak(url, "login_required"));
      const google = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      google.searchParams.set("redirect_uri", `${issuer}/callback/google`);
      google.searchParams.set("state", btoa(url.href));
      return new Response(
        `<!doctype html><title>Accounts uji</title><button onclick="location.assign('${google}')">Masuk dengan Google</button>`,
        { headers: { "content-type": "text/html" } },
      );
    }
    if (url.pathname === "/api/auth/callback/google") {
      const siapa = url.searchParams.get("code") ?? "";
      return ke(atob(url.searchParams.get("state") ?? ""), `accounts_uji=${siapa}; Path=/; HttpOnly; SameSite=Lax`);
    }
    if (url.pathname === "/api/auth/oauth2/end-session") {
      return ke(url.searchParams.get("post_logout_redirect_uri") ?? "/", "accounts_uji=; Path=/; Max-Age=0");
    }
    return null;
  }

  /** Pengguna menyetujui di Accounts: kembalikan URL callback berisi `code` dan `state`. */
  function approve(authorizeUrl: URL, klaim: Klaim, kunci?: CryptoKey): URL {
    const q = authorizeUrl.searchParams;
    const code = randomUUID();
    const redirectUri = q.get("redirect_uri")!;
    grants.set(code, { challenge: q.get("code_challenge")!, nonce: q.get("nonce")!, redirectUri, klaim, kunci });
    const url = new URL(redirectUri);
    url.searchParams.set("code", code);
    url.searchParams.set("state", q.get("state") ?? "");
    return url;
  }

  /** Accounts menolak: kembalikan URL callback berisi `error`. */
  function tolak(authorizeUrl: URL, galat: string): URL {
    const url = new URL(authorizeUrl.searchParams.get("redirect_uri")!);
    url.searchParams.set("error", galat);
    url.searchParams.set("state", authorizeUrl.searchParams.get("state") ?? "");
    return url;
  }

  return { origin, idTokens, keadaan, approve, tolak, stop: () => server.stop(true) };
}
