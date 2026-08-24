import { ValidationError } from "@/core/errors/domain-error";

export type ApiClientProps = {
  id: string;
  name: string;
  description: string | null;
  keyHash: string;
  keyPrefix: string;
  scopes: string[];
  isActive: boolean;
  expiresAt: Date | null;
  revokedAt: Date | null;
  createdById: string | null;
  lastUsedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

/** Representasi publik — sengaja tanpa `keyHash`. */
export type ApiClientJSON = Omit<ApiClientProps, "keyHash">;

export class ApiClient {
  private constructor(private readonly props: ApiClientProps) {}

  static create(props: ApiClientProps): ApiClient {
    if (props.name.trim().length === 0) {
      throw new ValidationError("Nama client wajib diisi");
    }
    if (props.scopes.length === 0) {
      throw new ValidationError("Client harus memiliki minimal satu scope");
    }
    if (props.keyPrefix.trim().length === 0) {
      throw new ValidationError("Prefix key wajib diisi");
    }
    return new ApiClient({ ...props, name: props.name.trim() });
  }

  get id(): string {
    return this.props.id;
  }

  get name(): string {
    return this.props.name;
  }

  get scopes(): string[] {
    return [...this.props.scopes];
  }

  get keyPrefix(): string {
    return this.props.keyPrefix;
  }

  /** Satu-satunya tempat aturan "boleh dipakai" hidup. Middleware memanggil ini. */
  isUsable(now: Date = new Date()): boolean {
    if (!this.props.isActive) return false;
    if (this.props.revokedAt !== null && this.props.revokedAt <= now) return false;
    if (this.props.expiresAt !== null && this.props.expiresAt <= now) return false;
    return true;
  }

  revoke(now: Date = new Date()): ApiClient {
    return new ApiClient({ ...this.props, isActive: false, revokedAt: now, updatedAt: now });
  }

  get isRevoked(): boolean {
    return this.props.revokedAt !== null;
  }

  /**
   * Rotasi: identitas dan scope tetap, hanya materi kunci yang berganti.
   * Sengaja TIDAK menyentuh `isActive`/`revokedAt` — pencabutan adalah keputusan
   * darurat dan tidak boleh terbatalkan hanya karena admin memutar key.
   * Pemanggil bertanggung jawab menolak rotasi pada client yang sudah dicabut.
   */
  withNewKey(input: { keyHash: string; keyPrefix: string; now?: Date }): ApiClient {
    const now = input.now ?? new Date();
    return new ApiClient({
      ...this.props,
      keyHash: input.keyHash,
      keyPrefix: input.keyPrefix,
      lastUsedAt: null,
      updatedAt: now,
    });
  }

  /**
   * Hanya untuk adapter persistensi. Sengaja bernama panjang dan tidak ikut
   * `toJSON()` agar tidak pernah terbawa ke respons HTTP secara tak sengaja.
   */
  get keyHashForPersistence(): string {
    return this.props.keyHash;
  }

  /**
   * Field disebut satu per satu, bukan rest-spread. Rest-spread membuat setiap
   * field baru di `ApiClientProps` otomatis terekspos ke respons HTTP; pada tipe
   * yang memegang kredensial, pemaparan harus disengaja, bukan bawaan.
   */
  toJSON(): ApiClientJSON {
    return {
      id: this.props.id,
      name: this.props.name,
      description: this.props.description,
      keyPrefix: this.props.keyPrefix,
      scopes: [...this.props.scopes],
      isActive: this.props.isActive,
      expiresAt: this.props.expiresAt,
      revokedAt: this.props.revokedAt,
      createdById: this.props.createdById,
      lastUsedAt: this.props.lastUsedAt,
      createdAt: this.props.createdAt,
      updatedAt: this.props.updatedAt,
    };
  }
}
