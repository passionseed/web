import type { Metadata } from "next";
import { Plus } from "lucide-react";

import { LegalPage } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Terms of Service",
  alternates: { canonical: "/terms" },
};

interface TermSection {
  id: string;
  title: string;
  plainSummary: string;
  keyPoints: { title: string; desc: string }[];
  fullDetails: string[];
}

const SECTIONS: TermSection[] = [
  {
    id: 'agreement',
    title: '1. Agreement & Purpose',
    plainSummary: 'By using Passion Seed, you agree to these terms. We build tools to help students discover their passion and build their future.',
    keyPoints: [
      { title: 'Who we are', desc: 'Passion Seed is operated by PassionSeed Company Limited in Thailand.' },
      { title: 'Our mission', desc: 'Providing interactive learning maps, reflection tools, and collaboration spaces.' },
      { title: 'Acceptance', desc: 'Using our website or platform means you accept these guidelines.' }
    ],
    fullDetails: [
      'By accessing and using Passion Seed ("the Service"), operated by PassionSeed Company Limited ("we," "our," or "us"), you agree to be bound by these Terms of Service.',
      'If you do not agree to these terms, please do not use our Service.',
      'These Terms apply to all visitors, registered users, students, educators, and institutional accounts.'
    ]
  },
  {
    id: 'eligibility',
    title: '2. Accounts & School Safety',
    plainSummary: 'Designed for students, teachers, and schools. We keep account safety simple and straightforward.',
    keyPoints: [
      { title: 'Age & Supervision', desc: 'Users under 13 require parental or school consent to register.' },
      { title: 'Account Security', desc: 'You are responsible for keeping your login credentials confidential.' },
      { title: 'Accurate Info', desc: 'Please keep your profile details truthful and accurate.' }
    ],
    fullDetails: [
      'The Service is intended for educational institutions, teachers, and students.',
      'Users under 13 years of age must have parental consent and school supervision to access interactive community features.',
      'You are responsible for maintaining the confidentiality of your account credentials and for all activities conducted under your account.'
    ]
  },
  {
    id: 'acceptable-use',
    title: '3. Community Rules & Fair Play',
    plainSummary: 'Passion Seed is a positive, supportive learning environment. Harassment, spam, or abusive content is not tolerated.',
    keyPoints: [
      { title: 'Respectful Conduct', desc: 'No abusive, offensive, or inappropriate content in classrooms.' },
      { title: 'System Security', desc: 'No attempts to hack, exploit, or disrupt platform servers.' },
      { title: 'Intellectual Respect', desc: 'Do not upload material that violates copyright laws.' }
    ],
    fullDetails: [
      'You agree to use the Service only for lawful, educational purposes.',
      'Prohibited actions include: illegal acts, transmitting harmful or abusive content, unauthorized system access, violating third-party IP rights, or uploading inappropriate material in school workspaces.',
      'Violations may lead to immediate account suspension or termination.'
    ]
  },
  {
    id: 'content-ownership',
    title: '4. Content & Ownership',
    plainSummary: 'Your work remains yours. You own your reflections and projects; we own the learning tools and platform code.',
    keyPoints: [
      { title: 'Your Creations', desc: 'You retain full ownership of your written reflections, team work, and uploaded artifacts.' },
      { title: 'Platform License', desc: 'You grant us permission to host and render your content for your learning experience.' },
      { title: 'Passion Seed Content', desc: 'Learning maps, UI design, icons, and curated curriculum belong to Passion Seed.' }
    ],
    fullDetails: [
      'All educational materials, learning maps, software design, and platform tools are owned by PassionSeed Company Limited.',
      'You retain ownership of content you create (reflections, portfolio pieces, team submissions). You grant us a non-exclusive license to host, display, and process your content strictly for operating the Service.',
      'All user-generated content must comply with educational community standards.'
    ]
  },
  {
    id: 'privacy',
    title: '5. Data Privacy & Protection',
    plainSummary: 'We safeguard student data with strict privacy controls. Your data is never sold to advertisers.',
    keyPoints: [
      { title: 'Student First', desc: 'Compliant with educational privacy standards.' },
      { title: 'No Data Sales', desc: 'Your personal reflections and learning progress are never sold.' },
      { title: 'Privacy Policy', desc: 'Governed by our comprehensive Privacy Policy.' }
    ],
    fullDetails: [
      'Your privacy is fundamental to our mission. Collection and usage of personal data are detailed in our Privacy Policy.',
      'We commit to protecting student and educator data in accordance with applicable data protection laws.',
      'Information is used solely to provide personalized learning pathways and classroom features.'
    ]
  },
  {
    id: 'subscription',
    title: '6. Subscriptions & Billing',
    plainSummary: 'Transparent plans for schools and individuals. Cancel anytime without surprise fees.',
    keyPoints: [
      { title: 'Clear Pricing', desc: 'Free features stay free; premium school plans are clearly itemized.' },
      { title: 'Cancellation', desc: 'Cancel anytime. You retain access until the end of your paid billing cycle.' },
      { title: 'Refunds', desc: 'Fees are non-refundable unless required by applicable consumer law.' }
    ],
    fullDetails: [
      'We offer individual accounts and institutional subscription plans for schools.',
      'Payments are processed through secure payment partners. Subscriptions renew automatically unless cancelled prior to the billing period.',
      'Upon cancellation, access continues through the end of the current paid subscription period.'
    ]
  },
  {
    id: 'modifications',
    title: '7. Service Updates & Changes',
    plainSummary: 'We continuously improve Passion Seed. If we make major updates to these terms, we will notify you in advance.',
    keyPoints: [
      { title: 'Platform Improvements', desc: 'We regularly roll out new learning features and fixes.' },
      { title: 'Advance Notice', desc: 'Significant policy updates are announced via email or platform banner.' }
    ],
    fullDetails: [
      'We strive to keep the Service reliable, but uptime is not guaranteed without interruption.',
      'We reserve the right to update or modify these Terms at any time. Material changes will be communicated in advance via email or platform notifications.'
    ]
  },
  {
    id: 'liability-law',
    title: '8. Legal Terms & Jurisdiction',
    plainSummary: 'Standard legal protection and governing jurisdiction under the laws of Thailand.',
    keyPoints: [
      { title: 'Limitation of Liability', desc: 'Passion Seed is provided as-is with reasonable care.' },
      { title: 'Governing Law', desc: 'Constructed under the laws of Thailand.' }
    ],
    fullDetails: [
      'To the maximum extent permitted by law, PassionSeed Company Limited is not liable for indirect, incidental, or consequential damages.',
      'These Terms shall be governed by and construed under the laws of Thailand, without regard to conflict of law principles.'
    ]
  }
];

export default function TermsPage() {
  return (
    <LegalPage src="terms" title="Terms of Service" updated="2026-08-12">
      <section>
        <p>Below is a plain-English summary of how Passion Seed works, what we promise, and how we protect your space.</p>
        <h2 className="mt-8">The 3-Point Guarantee</h2>
        <ul>
          <li><strong>You Own Your Work.</strong> Your projects, reflections, and creations stay 100% yours.</li>
          <li><strong>Data Safety First.</strong> We never sell your data or trade student profiles to advertisers.</li>
          <li><strong>Safe Learning Space.</strong> We keep classrooms constructive, respectful, and secure.</li>
        </ul>
      </section>
      {SECTIONS.map((section) => (
        <section key={section.id} id={section.id}>
          <h2>{section.title}</h2>
          <p>{section.plainSummary}</p>
          <ul>
            {section.keyPoints.map((point) => (
              <li key={point.title}>
                <strong>{point.title}:</strong> {point.desc}
              </li>
            ))}
          </ul>
          <div className="site-answers mt-3">
            <details>
              <summary>
                Full Legal Text
                <Plus aria-hidden="true" />
              </summary>
              {section.fullDetails.map((detail) => (
                <p key={detail}>{detail}</p>
              ))}
            </details>
          </div>
        </section>
      ))}
      <section>
        <h2>Questions about our Terms?</h2>
        <p>We are committed to clear and transparent communication. If you have any questions, feel free to contact our team.</p>
        <ul>
          <li><strong>Email:</strong> seedpassion@gmail.com</li>
          <li><strong>Company:</strong> PassionSeed Company Limited</li>
          <li><strong>Location:</strong> Phuket, Thailand</li>
        </ul>
      </section>
    </LegalPage>
  );
}
