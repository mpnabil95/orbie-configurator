/**
 * Minimal ambient declarations for Node built-ins used only by Vitest
 * (node environment) tests. Avoids adding @types/node (WP-1 Q3: no new
 * dependencies) and avoids modifying tsconfig.json.
 */
declare module 'node:fs' {
  export function readFileSync(path: string): Uint8Array;
  export function readFileSync(path: string, encoding: string): string;
}

declare module 'node:path' {
  export function resolve(...paths: string[]): string;
  export function join(...paths: string[]): string;
}

declare module 'node:crypto' {
  export interface Hash {
    update(data: Uint8Array): Hash;
    digest(encoding: 'hex'): string;
  }
  export function createHash(algorithm: string): Hash;
}

declare const process: {
  cwd(): string;
};
