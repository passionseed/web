import Link from "next/link";

import styles from "@/components/site/tool.module.css";

interface MentoredLobbyCardProps {
    room: any;
}

/** One lobby the mentor runs, as a row: what it is, its code, and the way in. */
export function MentoredLobbyCard({ room }: MentoredLobbyCardProps) {
    const created = new Date(room.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" });

    return (
        <div className={styles.row}>
            <div className="min-w-0">
                <h2 className={styles.subtitle}>{room.seeds?.title || "Unknown Seed"}</h2>
                <p className={`${styles.quiet} font-normal`}>
                    <span className="capitalize">{room.status}</span> · {room.seed_room_members?.length ?? 0} / {room.max_students || 50} Students · Created {created}
                </p>
                <p className="mt-1">
                    Room Code <code className="ml-1 font-mono text-lg font-semibold tracking-widest">{room.join_code}</code>
                </p>
            </div>
            <Link href={`/seeds/room/${room.join_code}`} className="site-button">
                Enter
            </Link>
        </div>
    );
}
