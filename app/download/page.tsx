import type { Metadata } from "next";
import QRCode from "react-qr-code";

import { Wordmark } from "@/components/brand/Wordmark";
import { SiteChrome } from "@/components/site/SiteChrome";

const ANDROID_APK_URL = "https://f005.backblazeb2.com/file/pseed-dev/build/build-1780369443141.apk";
const IOS_TESTFLIGHT_URL = "https://testflight.apple.com/join/EtPfnhJW";

export const metadata: Metadata = {
  title: "Get PassionSeed",
  alternates: { canonical: "/download" },
};

const STORES = [
  {
    label: "iOS TestFlight",
    href: IOS_TESTFLIGHT_URL,
    note: "Please install Apple's TestFlight app from the App Store first.",
  },
  {
    label: "Android APK",
    href: ANDROID_APK_URL,
    note: "You may need to enable \"Install from unknown sources\" in your settings.",
    download: "passionseed-app.apk",
  },
];

/** The app, one row per phone. The QR code is for someone reading on a computer. */
export default function DownloadPage() {
  return (
    <SiteChrome src="download">
      <main lang="en" className="site-wrap py-16" style={{ maxWidth: 760 }}>
        <h1 className="site-display">
          Get <Wordmark />
        </h1>
        <ul className="mt-10 border-t" style={{ borderColor: "var(--site-hair)" }}>
          {STORES.map((store) => (
            <li
              key={store.href}
              className="flex items-center justify-between gap-8 border-b py-8"
              style={{ borderColor: "var(--site-hair)" }}
            >
              <div>
                <a
                  href={store.href}
                  className="site-button"
                  {...(store.download ? { download: store.download } : { target: "_blank", rel: "noopener noreferrer" })}
                >
                  {store.label}
                </a>
                <p className="mt-4 text-base" style={{ color: "var(--site-secondary)" }}>
                  {store.note}
                </p>
              </div>
              <div className="hidden shrink-0 rounded-xl bg-white p-3 sm:block">
                <QRCode value={store.href} size={128} title={`${store.label} QR code`} />
              </div>
            </li>
          ))}
        </ul>
      </main>
    </SiteChrome>
  );
}
