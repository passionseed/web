import type { Metadata } from "next";

import { LegalPage } from "@/components/legal/LegalPage";
import styles from "@/components/legal/legal.module.css";

export const metadata: Metadata = {
  title: "Cookie Policy",
  alternates: { canonical: "/cookies" },
};

const BROWSER_HELP = [
  { label: "Chrome Cookie Settings", href: "https://support.google.com/chrome/answer/95647" },
  { label: "Firefox Cookie Settings", href: "https://support.mozilla.org/en-US/kb/clear-cookies-and-site-data-firefox" },
  { label: "Safari Cookie Settings", href: "https://support.apple.com/guide/safari/manage-cookies-sfri11471/mac" },
  {
    label: "Edge Cookie Settings",
    href: "https://support.microsoft.com/en-us/edge/manage-cookies-in-microsoft-edge-view-allow-block-delete-and-use",
  },
];

/** What a cookie is for, on one line each. */
function Rows({ rows }: { rows: [name: string, use: string][] }) {
  return (
    <dl className={styles.rows}>
      {rows.map(([name, use]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{use}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function CookiesPage() {
  return (
    <LegalPage src="cookies" title="Cookie Policy" updated="2025-09-06">
      <section>
        <h2>What Are Cookies?</h2>
        <p>Cookies are small text files that are stored on your device when you visit Passion Seed. They help us provide you with a better experience by remembering your preferences, keeping you logged in, and helping us understand how you use our educational platform.</p>
        <h3>Essential Only</h3>
        <p>We use only necessary cookies for core functionality - no tracking for ads.</p>
        <h3>Your Control</h3>
        <p>You can manage cookie preferences in your browser settings.</p>
        <h3>Education First</h3>
        <p>All cookies serve educational purposes and platform functionality.</p>
      </section>
      <section>
        <h2>Types of Cookies We Use</h2>
        <h3>1. Essential Cookies (Always Active)</h3>
        <p>These cookies are necessary for the website to function and cannot be switched off. They are usually set in response to actions you take.</p>
        <Rows
          rows={[
            ["Authentication", "Keeps you logged in"],
            ["Security", "Prevents unauthorized access"],
            ["Session Management", "Maintains your session state"],
            ["Preferences", "Remembers your settings"],
          ]}
        />
        <h3>2. Functional Cookies (Optional)</h3>
        <p>These cookies enhance functionality and personalization, such as language preferences and region selection.</p>
        <Rows
          rows={[
            ["Language Preference", "Remembers your language choice"],
            ["Dark/Light Mode", "Saves your theme preference"],
            ["Dashboard Layout", "Remembers your layout choices"],
          ]}
        />
        <h3>3. Analytics Cookies (Optional)</h3>
        <p>These cookies help us understand how you interact with our platform to improve the educational experience.</p>
        <Rows
          rows={[
            ["Usage Analytics", "Anonymous usage patterns"],
            ["Performance Monitoring", "Page load times and errors"],
            ["Feature Usage", "Which features are most helpful"],
          ]}
        />
        <p><strong>Note:</strong> All analytics data is anonymized and never tied to individual student identities.</p>
      </section>
      <section>
        <h2>Third-Party Services</h2>
        <p>We use select third-party services that may set cookies to help provide our educational platform:</p>
        <h3>Supabase (Database & Auth)</h3>
        <p>Provides secure authentication and data storage for the platform.</p>
        <h3>Vercel (Hosting)</h3>
        <p>Hosts our platform and may use cookies for performance optimization.</p>
        <p>All third-party services are carefully selected and comply with our privacy standards and educational data protection requirements.</p>
      </section>
      <section>
        <h2>Managing Your Cookie Preferences</h2>
        <h3>Browser Settings</h3>
        <p>You can control cookies through your browser settings:</p>
        <ul>
          <li><strong>Block All Cookies:</strong> Note: This may affect platform functionality</li>
          <li><strong>Delete Existing Cookies:</strong> Clear all stored cookies from your device</li>
          <li><strong>Third-Party Cookies:</strong> Block cookies from external services</li>
          <li><strong>Incognito/Private Mode:</strong> Browse without storing cookies</li>
        </ul>
        <h3>Browser-Specific Instructions</h3>
        <div className={styles.links}>
          {BROWSER_HELP.map((link) => (
            <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer" className="site-link">
              {link.label}
            </a>
          ))}
        </div>
      </section>
      <section>
        <h2>Educational Context</h2>
        <h3>Student Privacy Protection</h3>
        <ul>
          <li>We do not use cookies for advertising or commercial tracking</li>
          <li>Student data is never shared with advertisers or non-educational services</li>
          <li>All cookies serve educational purposes or platform functionality</li>
          <li>Schools and parents can request information about cookies used for their students</li>
        </ul>
        <p>As an educational platform, we take extra care to ensure our use of cookies complies with educational privacy laws such as FERPA and COPPA.</p>
      </section>
      <section>
        <h2>Cookie Retention</h2>
        <p>Different types of cookies are stored for different periods:</p>
        <Rows
          rows={[
            ["Session Cookies", "Deleted when you close your browser"],
            ["Persistent Cookies", "Stored for up to 1 year or until manually deleted"],
          ]}
        />
      </section>
      <section>
        <h2>Changes to This Cookie Policy</h2>
        <p>We may update this Cookie Policy from time to time to reflect changes in our practices or for operational, legal, or regulatory reasons. We will notify users of any material changes through the platform or email.</p>
      </section>
      <section>
        <h2>Contact Us</h2>
        <p>If you have any questions about our use of cookies, please contact us:</p>
        <ul>
          <li><strong>Email:</strong> seedpassion@gmail.com</li>
          <li><strong>Company:</strong> PassionSeed Company Limited</li>
          <li><strong>Address:</strong> 135/4 Patak Street, Karon, Phuket 83100, Thailand</li>
        </ul>
        <p>We&apos;re committed to transparency about our data practices and will respond to your questions promptly.</p>
      </section>
    </LegalPage>
  );
}
