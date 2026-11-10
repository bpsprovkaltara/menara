export interface AbkNameMappingInput {
  satkerId: string;
  namaSumber: string;
  pegawaiId: string;
  alasan: string;
}
export interface AbkNameMappingRow extends AbkNameMappingInput {
  id: string;
  namaNormal: string;
  satker: { id: string; name: string; kodeBps: string | null };
  pegawai: { id: string; namaLengkap: string };
}
export interface AbkMappingOptions {
  satker: Array<{ id: string; name: string; kodeBps: string | null }>;
  pegawai: Array<{ id: string; namaLengkap: string; nipMasked: string; unitKerjaId: string }>;
}
export interface AbkMappingTransaction {
  find(id: string): Promise<AbkNameMappingRow | null>;
  findKey(satkerId: string, namaNormal: string): Promise<{ id: string } | null>;
  validTarget(satkerId: string, pegawaiId: string): Promise<boolean>;
  save(id: string | null, data: AbkNameMappingInput & { namaNormal: string }): Promise<AbkNameMappingRow>;
  remove(id: string): Promise<void>;
  audit(input: { id: string; actorId: string; alasan: string; before: AbkNameMappingRow | null; after: AbkNameMappingRow | null }): Promise<void>;
}
export interface IAbkNameMappingStore {
  list(): Promise<AbkNameMappingRow[]>;
  options(): Promise<AbkMappingOptions>;
  transaction<T>(work: (tx: AbkMappingTransaction) => Promise<T>): Promise<T>;
}
