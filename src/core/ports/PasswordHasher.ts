/**
 * Port hash kata sandi. Domain dan aplikasi bergantung pada port ini, bukan
 * pada `Bun.password`, agar inti tetap bebas API runtime (TESTING.md §2a).
 */
export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(password: string, hash: string): Promise<boolean>;
}
