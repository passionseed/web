// Cloudflare spike only: sharp is a native addon and cannot load on Workers.
// next.config.mjs aliases "sharp" here when CF_SPIKE=1; Vercel never sets it.
function sharp() {
  throw new Error("sharp is not available on Cloudflare Workers (cf-spike stub)");
}
module.exports = sharp;
module.exports.default = sharp;
