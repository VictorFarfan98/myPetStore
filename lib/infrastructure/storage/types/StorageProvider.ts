export interface StorageProvider {
  upload(path: string, file: File, contentType: string): Promise<void>;
}
