/**
 * Loaded into the app's server by grade.e2e.ts. The server's clock starts at E2E_NOW, so the
 * checks still pass after SHIFT[4] closes, and nothing but this machine can be reached.
 */
const offset = Date.parse(process.env.E2E_NOW) - Date.now();
const RealDate = Date;
globalThis.Date = class extends RealDate {
  constructor(...args) {
    if (args.length === 0) super(RealDate.now() + offset);
    else super(...args);
  }
  static now() {
    return RealDate.now() + offset;
  }
};
// Next copies Date into the proxy's sandbox by its own properties, so inherited ones get lost.
globalThis.Date.parse = RealDate.parse;
globalThis.Date.UTC = RealDate.UTC;

const net = require("node:net");
const connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const options = Array.isArray(args[0]) ? args[0][0] : args[0];
  const host = typeof options === "object" && options !== null ? options.host : typeof args[1] === "string" ? args[1] : undefined;
  const local = (typeof options === "object" && options?.path) || !host || ["127.0.0.1", "localhost", "::1"].includes(host);
  if (!local) throw new Error(`e2e: blocked a connection to ${host}`);
  return connect.apply(this, args);
};
