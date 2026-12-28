import Image from "next/image";
import { Download } from "lucide-react";

import { ShiftSection } from "@/components/shift/ShiftSub";
import { SCHOOL_POSTER_IMAGES } from "@/lib/content/shift-school";

import styles from "./shiftSchool.module.css";

/**
 * The poster set as real images, for readers who skim: a teacher can save
 * one into a LINE group, a parent can keep the data-and-safety card. The
 * strip scroll-snaps on phones; every image has its own save link.
 */
export function SchoolPosters() {
  return (
    <ShiftSection id="posters" title={SCHOOL_POSTER_IMAGES.heading}>
      <ol className={styles.posters}>
        {SCHOOL_POSTER_IMAGES.images.map((image, index) => (
          <li key={image.src}>
            <a href={image.src} target="_blank" rel="noopener noreferrer">
              <Image
                src={image.src}
                alt={image.alt}
                width={1080}
                height={1350}
                sizes="(min-width: 1100px) 300px, (min-width: 640px) 40vw, 78vw"
              />
            </a>
            <a href={image.src} download={`shift-school-${index + 1}.png`} className="site-link">
              <Download size={16} aria-hidden="true" />
              {SCHOOL_POSTER_IMAGES.save} {index + 1}/{SCHOOL_POSTER_IMAGES.images.length}
            </a>
          </li>
        ))}
      </ol>
    </ShiftSection>
  );
}
