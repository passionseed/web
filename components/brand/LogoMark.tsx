import { staticFile } from "@/lib/media/static-file";

/** The seed mark at header size. The 1001 px PNG beside it is 97 KB; this one is 3 KB and sharp up to 32 px on a phone. */
export function LogoMark({ size = 30, className }: { size?: number; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- a plain address, so browsers keep it between releases
  return <img src={staticFile("/passion-seed-logo-96.webp")} alt="" width={size} height={size} className={className} />;
}
