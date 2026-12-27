"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronRight,
  Loader2,
  RotateCcw,
  Search,
  X,
} from "lucide-react";

import styles from "@/components/site/tool.module.css";
import type { CollectedData } from "@/types/onboarding";

interface Props {
  data: CollectedData;
  language: "en" | "th";
  onChange: (updates: Partial<CollectedData>) => void;
  onContinue: () => void;
  onSkip: () => void;
}

interface UniversityResult {
  universityId: string;
  universityName: string;
  universityNameEn: string | null;
}

interface ProgramResult {
  programId: string;
  programName: string;
  programNameEn: string | null;
  facultyName: string | null;
  universityId: string;
}

const COPY = {
  en: {
    universityLabel: "1. Select University",
    universityPlaceholder: "Search universities (e.g. Chula, Kasetsart)",
    universityEmpty: "No universities found matching your search.",
    universityChange: "Change",
    programLabel: "2. Select Program (Optional)",
    programPlaceholder: "Search programs or faculties",
    programEmpty: "No matching programs found for this university.",
    programClear: "Clear program",
    picked: "Selected Target",
    skip: "Skip for now",
    continue: "Continue",
    selectUniversityFirstTitle: "Pick a university first",
    searching: "Searching...",
  },
  th: {
    universityLabel: "1. เลือกมหาวิทยาลัย",
    universityPlaceholder: "ค้นหามหาวิทยาลัย (เช่น จุฬาฯ, มก., มธ.)",
    universityEmpty: "ไม่พบมหาวิทยาลัยที่ตรงกับคำค้น",
    universityChange: "เปลี่ยน",
    programLabel: "2. เลือกสาขา / คณะ (ไม่บังคับ)",
    programPlaceholder: "ค้นหาสาขาหรือคณะ",
    programEmpty: "ยังไม่พบสาขาที่ตรงคำค้นในมหาวิทยาลัยนี้",
    programClear: "ล้างสาขาที่เลือก",
    picked: "เป้าหมายที่เลือกไว้",
    skip: "ข้ามไปก่อน",
    continue: "ไปต่อ",
    selectUniversityFirstTitle: "เลือกมหาวิทยาลัยก่อน",
    searching: "กำลังค้นหา...",
  },
} as const;

export function TcasTargetPicker({
  data,
  language,
  onChange,
  onContinue,
  onSkip,
}: Props) {
  const copy = COPY[language];
  const [universityQuery, setUniversityQuery] = useState(
    data.target_university_name ?? ""
  );
  const [programQuery, setProgramQuery] = useState(
    data.target_program_name ?? ""
  );
  const [isChangingUniversity, setIsChangingUniversity] = useState(
    !data.target_university_id
  );
  const [universities, setUniversities] = useState<UniversityResult[]>([]);
  const [programs, setPrograms] = useState<ProgramResult[]>([]);
  const [isLoadingUniversities, setIsLoadingUniversities] = useState(false);
  const [isLoadingPrograms, setIsLoadingPrograms] = useState(false);

  useEffect(() => {
    if (!data.target_university_id) {
      setIsChangingUniversity(true);
    }
  }, [data.target_university_id]);

  useEffect(() => {
    let isCancelled = false;
    const timer = window.setTimeout(async () => {
      setIsLoadingUniversities(true);
      try {
        const response = await fetch(
          `/api/onboarding/tcas?kind=universities&q=${encodeURIComponent(
            universityQuery
          )}`
        );
        if (!response.ok) {
          throw new Error("University search failed");
        }

        const json = (await response.json()) as { items?: UniversityResult[] };
        if (!isCancelled) {
          setUniversities(json.items ?? []);
        }
      } catch {
        if (!isCancelled) {
          setUniversities([]);
        }
      } finally {
        if (!isCancelled) {
          setIsLoadingUniversities(false);
        }
      }
    }, 200);

    return () => {
      isCancelled = true;
      window.clearTimeout(timer);
    };
  }, [universityQuery]);

  useEffect(() => {
    if (!data.target_university_id) {
      setPrograms([]);
      setIsLoadingPrograms(false);
      return;
    }

    let isCancelled = false;
    const timer = window.setTimeout(async () => {
      setIsLoadingPrograms(true);
      try {
        const response = await fetch(
          `/api/onboarding/tcas?kind=programs&universityId=${encodeURIComponent(
            data.target_university_id ?? ""
          )}&q=${encodeURIComponent(programQuery)}`
        );
        if (!response.ok) {
          throw new Error("Program search failed");
        }

        const json = (await response.json()) as { items?: ProgramResult[] };
        if (!isCancelled) {
          setPrograms(json.items ?? []);
        }
      } catch {
        if (!isCancelled) {
          setPrograms([]);
        }
      } finally {
        if (!isCancelled) {
          setIsLoadingPrograms(false);
        }
      }
    }, 200);

    return () => {
      isCancelled = true;
      window.clearTimeout(timer);
    };
  }, [data.target_university_id, programQuery]);

  const selectedSummary = useMemo(() => {
    if (!data.target_university_name) {
      return null;
    }

    if (!data.target_program_name) {
      return data.target_university_name;
    }

    return `${data.target_university_name} • ${data.target_program_name}`;
  }, [data.target_program_name, data.target_university_name]);

  const handleUniversitySelect = (item: UniversityResult) => {
    const uniName =
      language === "th"
        ? item.universityName
        : item.universityNameEn ?? item.universityName;

    onChange({
      target_university_id: item.universityId,
      target_university_name: uniName,
      target_program_id: undefined,
      target_program_name: undefined,
    });
    setUniversityQuery(uniName);
    setProgramQuery("");
    setIsChangingUniversity(false);
  };

  const handleProgramSelect = (item: ProgramResult) => {
    const programName =
      language === "th"
        ? item.programName
        : item.programNameEn ?? item.programName;
    const fullProgramLabel = item.facultyName
      ? `${programName} (${item.facultyName})`
      : programName;

    onChange({
      target_program_id: item.programId,
      target_program_name: fullProgramLabel,
    });
  };

  const handleClearProgram = () => {
    onChange({
      target_program_id: undefined,
      target_program_name: undefined,
    });
    setProgramQuery("");
  };

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      {/* 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5">
        {/* Column 1: University */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold">
              {copy.universityLabel}
            </span>
            {data.target_university_id && !isChangingUniversity && (
              <button
                type="button"
                onClick={() => {
                  setIsChangingUniversity(true);
                  setUniversityQuery("");
                }}
                className="site-link text-sm"
              >
                <RotateCcw className="h-3 w-3" />
                {copy.universityChange}
              </button>
            )}
          </div>

          {data.target_university_id && !isChangingUniversity ? (
            <div className="flex min-h-14 items-center justify-between gap-3 rounded-2xl bg-[var(--site-ink-raised)] px-4 py-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="min-w-0">
                  <p className="font-semibold">
                    {data.target_university_name}
                  </p>
                  <p className="text-sm text-[var(--site-muted)]">
                    {language === "th" ? "เลือกแล้ว" : "Selected"}
                  </p>
                </div>
              </div>
              <Check className="h-4 w-4 shrink-0 text-[var(--site-accent)]" />
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 z-10 -translate-y-1/2 h-4 w-4 text-[var(--site-muted)] pointer-events-none" />
                <input
                  type="text"
                  value={universityQuery}
                  onChange={(event) => setUniversityQuery(event.target.value)}
                  placeholder={copy.universityPlaceholder}
                  autoFocus={isChangingUniversity}
                  className={`${styles.input} !pl-11 !pr-12`}
                />
                {universityQuery ? (
                  <button
                    type="button"
                    onClick={() => setUniversityQuery("")}
                    aria-label={language === "th" ? "ล้าง" : "Clear"}
                    className="absolute right-0.5 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center text-[var(--site-secondary)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                ) : null}
              </div>

              <div className="flex max-h-72 flex-col gap-1.5 overflow-y-auto overscroll-contain">
                {isLoadingUniversities && (
                  <div className="flex items-center justify-center gap-2 py-4 text-sm text-[var(--site-secondary)]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--site-accent)]" />
                    {copy.searching}
                  </div>
                )}

                {!isLoadingUniversities &&
                  universities.map((item) => {
                    const selected =
                      data.target_university_id === item.universityId;
                    const uniDisplayName =
                      language === "th"
                        ? item.universityName
                        : item.universityNameEn ?? item.universityName;

                    return (
                      <button
                        key={item.universityId}
                        type="button"
                        onClick={() => handleUniversitySelect(item)}
                        aria-pressed={selected}
                        className={`${styles.choice} shrink-0 justify-between rounded-xl`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-medium">
                            {uniDisplayName}
                          </p>
                          {language === "en" &&
                          item.universityNameEn &&
                          item.universityNameEn !== item.universityName ? (
                            <p className="text-sm opacity-75">
                              {item.universityName}
                            </p>
                          ) : null}
                        </div>
                        <ChevronRight className="shrink-0" />
                      </button>
                    );
                  })}

                {!isLoadingUniversities && universities.length === 0 ? (
                  <p className="py-3 text-[0.9375rem] text-[var(--site-muted)]">
                    {copy.universityEmpty}
                  </p>
                ) : null}
              </div>
            </div>
          )}
        </div>

        {/* Column 2: Program */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold">
              {copy.programLabel}
            </span>
            {data.target_program_id && (
              <button
                type="button"
                onClick={handleClearProgram}
                className="site-link text-sm"
              >
                {copy.programClear}
              </button>
            )}
          </div>

          {!data.target_university_id ? (
            <p className={styles.quiet}>{copy.selectUniversityFirstTitle}</p>
          ) : (
            <div className="flex flex-col gap-2">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 z-10 -translate-y-1/2 h-4 w-4 text-[var(--site-muted)] pointer-events-none" />
                <input
                  type="text"
                  value={programQuery}
                  onChange={(event) => setProgramQuery(event.target.value)}
                  placeholder={copy.programPlaceholder}
                  className={`${styles.input} !pl-11 !pr-12`}
                />
                {programQuery ? (
                  <button
                    type="button"
                    onClick={() => setProgramQuery("")}
                    aria-label={language === "th" ? "ล้าง" : "Clear"}
                    className="absolute right-0.5 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center text-[var(--site-secondary)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                ) : null}
              </div>

              <div className="flex max-h-72 flex-col gap-1.5 overflow-y-auto overscroll-contain">
                {isLoadingPrograms && (
                  <div className="flex items-center justify-center gap-2 py-4 text-sm text-[var(--site-secondary)]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--site-accent)]" />
                    {copy.searching}
                  </div>
                )}

                {!isLoadingPrograms &&
                  programs.map((item) => {
                    const selected = data.target_program_id === item.programId;
                    const programName =
                      language === "th"
                        ? item.programName
                        : item.programNameEn ?? item.programName;

                    return (
                      <button
                        key={item.programId}
                        type="button"
                        onClick={() => handleProgramSelect(item)}
                        aria-pressed={selected}
                        className={`${styles.choice} shrink-0 justify-between rounded-xl`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-medium">
                            {programName}
                          </p>
                          {item.facultyName ? (
                            <p className="text-sm opacity-75">
                              {item.facultyName}
                            </p>
                          ) : null}
                        </div>
                        {selected ? (
                          <Check className="shrink-0" />
                        ) : (
                          <ChevronRight className="shrink-0" />
                        )}
                      </button>
                    );
                  })}

                {!isLoadingPrograms && programs.length === 0 ? (
                  <p className="py-3 text-[0.9375rem] text-[var(--site-muted)]">
                    {copy.programEmpty}
                  </p>
                ) : null}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Selected Target Badge */}
      {selectedSummary && (
        <p className="border-t border-[var(--site-hair)] pt-4">
          <span className={`${styles.quiet} block`}>{copy.picked}</span>
          {selectedSummary}
        </p>
      )}

      {/* Action Footer */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <button
          type="button"
          onClick={onSkip}
          className="site-link"
        >
          {copy.skip}
        </button>
        <button
          type="button"
          onClick={onContinue}
          className="site-button"
        >
          {copy.continue}
        </button>
      </div>
    </div>
  );
}

