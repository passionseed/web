/** @jest-environment node */
import { NextRequest } from "next/server";

import { POST } from "./route";
import { b2 } from "@/lib/backblaze";
import { requireUploadAccess } from "@/lib/security/upload-access";

jest.mock("@/lib/consent/requireFeatureConsent", () => ({
  requireFeatureConsent: async () => ({ ok: true, userId: "user-1" }),
}));
jest.mock("@/lib/backblaze", () => ({ b2: { uploadFile: jest.fn() } }));
jest.mock("@/lib/security/upload-access", () => ({ requireUploadAccess: jest.fn() }));

function streamOf(totalBytes: number, chunk = 1024) {
  let sent = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (sent >= totalBytes) return controller.close();
      const size = Math.min(chunk, totalBytes - sent);
      sent += size;
      controller.enqueue(new Uint8Array(size));
    },
  });
}

const post = (declared: number, actual: number) => {
  // Node needs duplex "half" for a streamed request body.
  const init = {
    method: "POST",
    body: streamOf(actual),
    duplex: "half",
    headers: {
      "x-node-id": "node-1",
      "x-file-name": "photo.png",
      "x-file-type": "image/png",
      "x-file-size": String(declared),
    },
  } as ConstructorParameters<typeof NextRequest>[1];
  return POST(new NextRequest("https://example.invalid/api/upload/stream", init));
};

beforeEach(() => {
  jest.mocked(requireUploadAccess).mockResolvedValue({ ok: true, userId: "user-1" } as never);
  jest.mocked(b2.uploadFile).mockResolvedValue({ fileUrl: "u", fileName: "f", fileId: "i" } as never);
});

test("refuses a body bigger than its declared size without uploading", async () => {
  const response = await post(2048, 64 * 1024);
  expect(response.status).toBe(413);
  expect(b2.uploadFile).not.toHaveBeenCalled();
});

test("still uploads a body that matches its declared size", async () => {
  const response = await post(4096, 4096);
  expect(response.status).toBe(200);
  expect(b2.uploadFile).toHaveBeenCalledTimes(1);
});
