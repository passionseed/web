// Jest resolves "@jest/globals" internally at runtime, but the package is not
// hoisted to the root node_modules, so tsc cannot see it. Re-export the
// @types/jest globals it provides under that module name.
declare module "@jest/globals" {
  export const describe: typeof globalThis.describe;
  export const test: typeof globalThis.test;
  export const it: typeof globalThis.it;
  export const expect: typeof globalThis.expect;
  export const beforeAll: typeof globalThis.beforeAll;
  export const beforeEach: typeof globalThis.beforeEach;
  export const afterAll: typeof globalThis.afterAll;
  export const afterEach: typeof globalThis.afterEach;
  export const jest: typeof globalThis.jest;
}
