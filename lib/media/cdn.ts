/** Our Backblaze bucket, and the Cloudflare address in front of it. */
const BUCKET = "https://pseed-dev.s3.us-east-005.backblazeb2.com/";
const CDN = "https://cdn.passionseed.org/";

/** Whether an address is a file in our own bucket, so a server may fetch it. */
export function inOurBucket(url: string): boolean {
  return url.startsWith(BUCKET);
}

/**
 * A stored upload's CDN address. The bucket is in the US and bills for direct downloads; Cloudflare
 * keeps a copy near the reader and Backblaze doesn't charge for sending it there. Any other address
 * comes back unchanged. The CDN keeps files for a year, so use this only for pictures that are
 * meant to stay public.
 */
export function cdnImage(url: string): string {
  return inOurBucket(url) ? CDN + url.slice(BUCKET.length) : url;
}
