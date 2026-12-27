declare module "@woff2-driver" {
  type Vector = { size(): number; get(i: number): number; delete(): void };
  export interface Codec {
    woff2Enc(input: Uint8Array, size: number): Vector;
    woff2Dec(input: Uint8Array, size: number): Vector;
  }
  export default function createModule(config: {
    wasmBinary: Uint8Array;
    onRuntimeInitialized(): void;
    onAbort(): void;
  }): Codec;
}
