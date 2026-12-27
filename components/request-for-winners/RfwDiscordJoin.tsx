import { BODY_FONT } from "./parts";

/**
 * The Discord invite, shown only after a student signs up or pays: the URL comes from the server's
 * reply, never from the page (lib/shift/discordInvite.ts). The round's rooms open once staff confirm.
 */
/** `buttonClassName` swaps the Discord colours for the surrounding page's own main button. */
export function RfwDiscordJoin({ url, className = "", buttonClassName }: { url: string; className?: string; buttonClassName?: string }) {
  return (
    <div className={className} style={{ fontFamily: BODY_FONT }}>
      <a
        href={url}
        data-rfw-cta="discord_join"
        target="_blank"
        rel="noopener noreferrer"
        className={buttonClassName ?? "inline-flex min-h-12 items-center rounded-full bg-[#5865f2] px-6 text-base font-semibold text-white"}
      >
        เข้า Discord ของรุ่น
      </a>
      {/* [TH-REVIEW] */}
      <p className="mt-2 text-sm text-[#e8e3d9]">เข้าไว้ก่อนได้เลย ห้องของรุ่นจะเปิดให้หลังเรายืนยันทีมแล้ว</p>
    </div>
  );
}
