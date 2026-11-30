"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

import { EL } from "@/components/hackathon/poster/elemental/brand";

/**
 * An unpaid page whose email has already paid on another sign-up: a second
 * copy, made by signing up again in another browser. Paying here would pay
 * twice, and a slip already used there is refused here (2026-11-29: one
 * student was asked to pay again, another paid twice). So the QR stays shut
 * behind "this is someone else", and the way on is the paid page.
 */
export function PaidElsewhere({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  if (open) return <>{children}</>;
  return (
    <section className="space-y-4 rounded-2xl border p-5 sm:p-6" style={{ borderColor: EL.ink }}>
      <div className="space-y-2">
        <p className="text-xl">อีเมลนี้จ่ายแล้ว ในการสมัครอีกหน้าหนึ่ง</p>
        <p className="text-pretty text-base" style={{ color: EL.inkSoft }}>
          หน้านี้เป็นการสมัครซ้ำ ไม่ต้องจ่ายซ้ำ ที่นั่งของคุณอยู่ในหน้าที่จ่ายแล้ว ลิงก์อยู่ในอีเมลที่ได้ตอนสมัคร
        </p>
      </div>
      <Link
        href="/hackathon/join/find"
        className="inline-flex w-full items-center justify-center rounded-full px-6 py-3.5 text-base font-semibold"
        style={{ backgroundColor: EL.flame, color: EL.flameWhite }}
      >
        หาหน้าที่จ่ายแล้ว
      </Link>
      <button type="button" onClick={() => setOpen(true)} className="block w-full text-center text-sm underline underline-offset-4" style={{ color: EL.inkSoft }}>
        คนละคนกัน จ่ายของหน้านี้
      </button>
    </section>
  );
}
