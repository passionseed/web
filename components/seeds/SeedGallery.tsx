"use client";

import { useState, useEffect } from "react";
import { Seed } from "@/types/seeds";
import { MentoredLobbyCard } from "./MentoredLobbyCard";
import { Plus, Sprout } from "lucide-react";
import Link from "next/link";
import { CreateSeedModal } from "./CreateSeedModal";
import { CurrentLobby } from "./CurrentLobby";
import { AdminLobbies } from "./AdminLobbies";
import { useRouter } from "next/navigation";
import styles from "@/components/site/tool.module.css";

interface SeedGalleryProps {
    seeds: Seed[];
    mentoredRooms?: any[];
    isAdmin: boolean;
    isInstructor: boolean;
    currentRoom?: any;
    initialSeedType?: "collaborative" | "pathlab";
}

export function SeedGallery({
    seeds,
    mentoredRooms = [],
    isAdmin,
    isInstructor,
    currentRoom,
    initialSeedType = "collaborative",
}: SeedGalleryProps) {
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [activeTab, setActiveTab] = useState<"mentored" | "catalog">(
        mentoredRooms.length > 0 && initialSeedType !== "pathlab" ? "mentored" : "catalog"
    );
    const [activeSeedType, setActiveSeedType] = useState<"collaborative" | "pathlab">(initialSeedType);
    const router = useRouter();

    // Clear active room when viewing main seeds gallery
    useEffect(() => {
        if (typeof window !== 'undefined') {
            localStorage.removeItem('activeSeedRoom');
        }
    }, []);

    const filteredSeeds = seeds.filter((seed) => {
        if (activeSeedType === "pathlab") {
            return seed.seed_type === "pathlab";
        }
        return seed.seed_type !== "pathlab";
    });

    const seedsByCategory = filteredSeeds.reduce<Record<string, Seed[]>>((groups, seed) => {
        (groups[seed.category?.name || "Uncategorized"] ??= []).push(seed);
        return groups;
    }, {});

    return (
        <div className="space-y-8">
            <CurrentLobby room={currentRoom} />

            {/* Tabs for Instructors and Admins */}
            {(isInstructor || isAdmin) && mentoredRooms.length > 0 && (
                <div className="site-chips">
                    <button type="button" onClick={() => setActiveTab("mentored")} aria-pressed={activeTab === "mentored"} className="site-chip">
                        My Lobbies ({mentoredRooms.length})
                    </button>
                    <button type="button" onClick={() => setActiveTab("catalog")} aria-pressed={activeTab === "catalog"} className="site-chip">
                        Browse Catalog
                    </button>
                </div>
            )}

            {activeTab === "mentored" && mentoredRooms.length > 0 ? (
                <div>
                    <h1 className={styles.title}>My Mentored Lobbies</h1>
                    <div className={`${styles.rows} mt-4`}>
                        {mentoredRooms.map((room) => (
                            <MentoredLobbyCard key={room.id} room={room} />
                        ))}
                    </div>
                </div>
            ) : (
                <div className="space-y-8">
                    <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
                        <div>
                            <h1 className={styles.title}>
                                {activeSeedType === "pathlab" ? "PathLab Explorations" : "Workshop Seeds"}
                            </h1>
                            <p className={styles.lead}>
                                {activeSeedType === "pathlab"
                                    ? "Solo, self-paced paths with intentional decision points"
                                    : "Collaborative workshop experiences with lobbies"}
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                            {activeSeedType === "collaborative" && (
                                <>
                                    <input
                                        placeholder="Enter Code"
                                        aria-label="Enter Code"
                                        className={`${styles.input} !w-40`}
                                        maxLength={6}
                                        autoCapitalize="characters"
                                        autoComplete="off"
                                        onChange={(e) => {
                                            const code = e.target.value.toUpperCase();
                                            if (code.length === 6) {
                                                router.push(`/seeds/room/${code}`);
                                            }
                                        }}
                                    />
                                    <AdminLobbies isAdmin={isAdmin} />
                                </>
                            )}

                            {isAdmin && (
                                <button type="button" onClick={() => setIsCreateModalOpen(true)} className="site-button">
                                    <Plus className="h-5 w-5" aria-hidden />
                                    Create Seed
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="flex gap-2">
                        <button type="button" onClick={() => setActiveSeedType("collaborative")} aria-pressed={activeSeedType === "collaborative"} className="site-chip">
                            Workshops
                        </button>
                        <button type="button" onClick={() => setActiveSeedType("pathlab")} aria-pressed={activeSeedType === "pathlab"} className="site-chip">
                            PathLab
                        </button>
                    </div>

                    {Object.entries(seedsByCategory).map(([categoryName, categorySeeds]) => (
                        <section key={categoryName}>
                            <h2 className={styles.subtitle}>{categoryName}</h2>
                            <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
                                {categorySeeds.map((seed) => (
                                    <li key={seed.id}>
                                        <SeedTile seed={seed} />
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ))}

                    {filteredSeeds.length === 0 && (
                        <div>
                            <h2 className={styles.subtitle}>No Seeds Found</h2>
                            <p className={`${styles.quiet} mt-1`}>
                                {activeSeedType === "pathlab"
                                    ? "No PathLab explorations are available right now."
                                    : "No workshop seeds are available right now."}
                            </p>
                        </div>
                    )}
                </div>
            )}

            <CreateSeedModal
                isOpen={isCreateModalOpen}
                onClose={() => setIsCreateModalOpen(false)}
            />
        </div>
    );
}

/** A seed in the list: its cover picture, then its name. */
function SeedTile({ seed }: { seed: Seed }) {
    const [broken, setBroken] = useState(false);
    const path = seed.path as { total_days?: number } | { total_days?: number }[] | null | undefined;
    const days = (Array.isArray(path) ? path[0] : path)?.total_days;

    return (
        <Link href={`/seeds/${seed.id}`} className="block transition-transform duration-200 active:scale-[0.98]">
            <span className="grid aspect-[4/5] place-items-center overflow-hidden rounded-xl bg-[var(--site-ink-raised)] sm:rounded-2xl">
                {seed.cover_image_url && !broken ? (
                    <img src={seed.cover_image_url} alt="" loading="lazy" className="h-full w-full object-cover" onError={() => setBroken(true)} />
                ) : (
                    <Sprout className="h-8 w-8 text-[var(--site-muted)]" aria-hidden />
                )}
            </span>
            <span className="mt-3 block font-semibold leading-snug">{seed.title}</span>
            {seed.slogan && <span className="mt-1 line-clamp-2 text-sm text-[var(--site-secondary)]">{seed.slogan}</span>}
            {seed.seed_type === "pathlab" && days ? <span className="mt-1 block text-sm text-[var(--site-muted)]">{days} days</span> : null}
        </Link>
    );
}
