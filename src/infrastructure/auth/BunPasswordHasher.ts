// Bun.password (bcrypt) menggantikan bcryptjs; hash lama tetap valid.
// bcrypt hanya membaca 72 byte pertama, sedangkan Bun mem-pre-hash input yang
// lebih panjang; potong ke 72 byte supaya hasilnya sama dengan bcryptjs.
import type { PasswordHasher } from "@/core/ports/PasswordHasher";

const SALT_ROUNDS = 12;
const BCRYPT_MAX_BYTES = 72;

function bcryptInput(password: string): Uint8Array {
  return new TextEncoder().encode(password).subarray(0, BCRYPT_MAX_BYTES);
}

/** Adapter infrastruktur: satu-satunya tempat `Bun.password` dipakai. */
export class BunPasswordHasher implements PasswordHasher {
  constructor(private readonly cost = SALT_ROUNDS) {}

  hash(password: string): Promise<string> {
    return Bun.password.hash(bcryptInput(password), { algorithm: "bcrypt", cost: this.cost });
  }

  verify(password: string, hash: string): Promise<boolean> {
    return Bun.password.verify(bcryptInput(password), hash);
  }
}
