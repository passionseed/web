/** @jest-environment node */

import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import { presignPutOptions } from "@/lib/backblaze";

const client = new S3Client({
  region: "us-west-000",
  endpoint: "https://s3.us-west-000.backblazeb2.example",
  credentials: { accessKeyId: "test-key", secretAccessKey: "test-secret" },
});

const command = () =>
  new PutObjectCommand({ Bucket: "bucket", Key: "submissions/a/b/c.png", ContentType: "image/png" });

const signedHeaders = (url: string) =>
  new URL(url).searchParams.get("X-Amz-SignedHeaders")?.split(";") ?? [];

describe("presigned PUT URLs", () => {
  it("leave Content-Type unsigned by default (the reason for presignPutOptions)", async () => {
    const url = await getSignedUrl(client, command(), { expiresIn: 60 });
    expect(signedHeaders(url)).not.toContain("content-type");
  });

  it("sign Content-Type with presignPutOptions, so B2 refuses any other type", async () => {
    const url = await getSignedUrl(client, command(), presignPutOptions(60));
    expect(signedHeaders(url)).toContain("content-type");
    expect(new URL(url).searchParams.get("X-Amz-Expires")).toBe("60");
  });
});
