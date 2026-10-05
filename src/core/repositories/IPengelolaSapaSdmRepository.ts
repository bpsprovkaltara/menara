export interface IPengelolaSapaSdmRepository {
  listUserIds(): Promise<string[]>;
  isPengelola(userId: string): Promise<boolean>;
  add(userId: string): Promise<void>;
  remove(userId: string): Promise<void>;
}
