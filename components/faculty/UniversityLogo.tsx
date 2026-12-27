import Image from "next/image";

import styles from "./faculty.module.css";

/** A university's seal, or its first two letters when there is no file. */
export function UniversityLogo({
  logoUrl,
  name,
  big = false,
}: {
  logoUrl: string | null;
  name: string | null;
  big?: boolean;
}) {
  return (
    <span className={`${styles.logo} ${big ? styles.logoBig : ""}`}>
      {logoUrl ? (
        <Image src={logoUrl} alt={`ตรา${name ?? "มหาวิทยาลัย"}`} fill sizes={big ? "88px" : "52px"} />
      ) : (
        <span aria-hidden="true">{name?.replace("มหาวิทยาลัย", "").trim().slice(0, 2) || "CS"}</span>
      )}
    </span>
  );
}
