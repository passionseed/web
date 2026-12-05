"use client";

import { useState } from "react";

import { EL } from "@/components/hackathon/poster/elemental/brand";

import { OwnerLogin } from "./OwnerLogin";
import { OwnerRegister } from "./OwnerRegister";

type Mode = "login" | "register";

/** The logged-out owner page: log in by email, or register if the team never sent a link. */
export function OwnerEntry({ expired, startWith, due }: { expired: boolean; startWith: Mode; due: string }) {
  const [mode, setMode] = useState<Mode>(startWith);
  const tabs: { key: Mode; label: string }[] = [
    { key: "login", label: "เคยลงทะเบียนแล้ว" },
    { key: "register", label: "ลงทะเบียนใหม่" },
  ];
  return (
    <div className="mt-8">
      <div className="grid max-w-[560px] grid-cols-2" role="tablist" aria-label="เข้าสู่ระบบหรือลงทะเบียน">
        {tabs.map((t) => {
          const on = mode === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setMode(t.key)}
              className="min-h-[52px] px-3 text-[18px]"
              style={{
                border: `1px solid ${EL.cream}`,
                background: on ? EL.cream : "transparent",
                color: on ? EL.ink : EL.cream,
                fontWeight: on ? 400 : 300,
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      {mode === "login" ? <OwnerLogin expired={expired} onRegister={() => setMode("register")} /> : <OwnerRegister due={due} />}
    </div>
  );
}
