// Bun.password (bcrypt) menggantikan bcryptjs; hash lama tetap valid.
// bcrypt hanya membaca 72 byte pertama, sedangkan Bun mem-pre-hash input yang
// lebih panjang; potong ke 72 byte supaya hasilnya sama dengan bcryptjs.
const SALT_ROUNDS = 12;
const BCRYPT_MAX_BYTES = 72;

function bcryptInput(password: string): Uint8Array {
  return new TextEncoder().encode(password).subarray(0, BCRYPT_MAX_BYTES);
}

export function hashPassword(password: string, cost = SALT_ROUNDS): Promise<string> {
  return Bun.password.hash(bcryptInput(password), { algorithm: "bcrypt", cost });
}

export function comparePassword(plaintext: string, hashed: string): Promise<boolean> {
  return Bun.password.verify(bcryptInput(plaintext), hashed);
}
