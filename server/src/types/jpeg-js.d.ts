declare module 'jpeg-js' {
  export interface RawImageData {
    width: number;
    height: number;
    data: Uint8Array;
  }
  export function encode(imageData: RawImageData, quality?: number): { data: Uint8Array; width: number; height: number };
  export function decode(data: Uint8Array, options?: { useTArray?: boolean }): RawImageData;
}
