/** Same shape as /me: the one panel with its title, lines and button, then plain rows. */
const BAR = "ei-skeleton animate-pulse rounded-md bg-white/[0.07]";

export default function Loading() {
  return (
    <div className="min-h-screen bg-[#080811]" role="status" aria-label="กำลังโหลด" aria-live="polite">
      <span className="sr-only">กำลังโหลด</span>
      <div className="mx-auto max-w-[760px] px-4 pt-[84px] md:pt-28">
        <div className="grid gap-4 rounded-[20px] bg-[#14141c] px-5 py-6 md:p-10">
          <div className={`${BAR} h-9 w-full max-w-sm`} />
          <div className={`${BAR} h-5 w-40`} />
          <div className={`${BAR} h-5 w-full max-w-xs`} />
          <div className={`${BAR} mt-3 h-[52px] w-full rounded-full md:w-44`} />
        </div>
        <div className="mt-10 grid gap-3">
          <div className={`${BAR} h-6 w-32`} />
          <div className={`${BAR} h-5 w-56`} />
        </div>
      </div>
    </div>
  );
}
