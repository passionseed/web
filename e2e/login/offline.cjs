// Loaded before Next starts. The app's only allowed TCP peers are the
// stand-in and its own HTTP listener, even for SDKs that don't use fetch.
const { Socket } = require("node:net");
const peers = [process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SITE_URL].map(
  (value) => new URL(value)
);
const connect = Socket.prototype.connect;
Socket.prototype.connect = function (...args) {
  const [options, host] = Array.isArray(args[0]) ? args[0] : args;
  const peer = typeof options === "object" ? options : { host, port: options };
  if (
    !peers.some(
      (url) => url.hostname === "127.0.0.1" && peer.host === url.hostname && String(peer.port) === url.port
    )
  ) {
    throw new Error("Non-test TCP connection blocked");
  }
  return connect.apply(this, args);
};

// Capture transactional mail from the real code-send route in a local outbox.
const original = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.hostname === "fixtures.storage.invalid") {
    return url.pathname.startsWith("/elemental-owners/_emails/")
      ? Response.json({ org: "fixture", element: null })
      : new Response(null, { status: 404 });
  }
  if (url.href === "https://api.resend.com/emails") {
    return original(new URL("/mail", peers[0]), init);
  }
  if (!peers.some((peer) => peer.origin === url.origin)) throw new Error("Non-test fetch blocked");
  return original(input, init);
};
