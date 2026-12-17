export interface StorageAdapter {
  upload(storagePath: string, buffer: Buffer, contentType: string): Promise<void>;
  download(storagePath: string): Promise<Buffer>;
  remove(storagePaths: string[]): Promise<void>;
  move(fromPath: string, toPath: string): Promise<void>;
}
