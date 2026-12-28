import type { Metadata } from "next";

import { LegalPage } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Privacy Policy",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <LegalPage src="privacy" title="Privacy Policy" updated="2025-09-06">
      <section>
        <h2>Our Commitment to Your Privacy</h2>
        <p>At PassionSeed Company Limited ("we," "our," or "us"), we are committed to protecting the privacy and security of our users, especially students. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use Passion Seed ("the Service").</p>
      </section>
      <section>
        <h2>Student Privacy First</h2>
        <p>We comply with educational privacy laws and prioritize student data protection above all else.</p>
      </section>
      <section>
        <h2>Secure by Design</h2>
        <p>We implement industry-standard security measures to protect your personal information.</p>
      </section>
      <section>
        <h2>1. Information We Collect</h2>
        <h3>Personal Information</h3>
        <p>We may collect the following types of personal information:</p>
        <ul>
          <li><strong>Account Information:</strong> Name, email address, school affiliation, role (student/teacher/admin)</li>
          <li><strong>Profile Information:</strong> Optional profile picture, bio, learning preferences</li>
          <li><strong>Educational Content:</strong> Learning progress, completed assignments, reflections, and assessments</li>
          <li><strong>Communication Data:</strong> Messages within the platform, feedback, and support requests</li>
        </ul>
        <h3>Technical Information</h3>
        <ul>
          <li>Device information (type, operating system, browser)</li>
          <li>IP address and general location information</li>
          <li>Usage data (pages visited, time spent, features used)</li>
          <li>Performance and error logs</li>
        </ul>
        <h3>Educational Records</h3>
        <ul>
          <li>Learning map progress and completion status</li>
          <li>Assessment scores and feedback</li>
          <li>Reflection entries and goal-setting data</li>
          <li>Team project contributions and collaboration data</li>
        </ul>
      </section>
      <section>
        <h2>2. How We Use Your Information</h2>
        <p>We use the collected information for the following purposes:</p>
        <ul>
          <li><strong>Educational Services:</strong> Provide personalized learning experiences and track academic progress</li>
          <li><strong>Platform Operation:</strong> Maintain, improve, and secure the Service</li>
          <li><strong>Communication:</strong> Send important updates, notifications, and support responses</li>
          <li><strong>Analytics:</strong> Understand usage patterns to improve educational outcomes (anonymized data only)</li>
          <li><strong>Compliance:</strong> Meet legal and regulatory requirements</li>
        </ul>
        <p><strong>Student Data:</strong> We never use student personal information for advertising or commercial purposes unrelated to education.</p>
      </section>
      <section>
        <h2>3. Information Sharing and Disclosure</h2>
        <p>We do not sell, trade, or rent your personal information. We may share information only in these limited circumstances:</p>
        <h3>Within Educational Context:</h3>
        <ul>
          <li>Teachers can view their students' progress and work</li>
          <li>School administrators can access classroom and student data for their institution</li>
          <li>Team members can see shared project work and collaboration</li>
        </ul>
        <h3>Service Providers:</h3>
        <ul>
          <li>Trusted third-party services that help us operate the platform (hosting, analytics, support)</li>
          <li>All service providers must comply with strict data protection agreements</li>
        </ul>
        <h3>Legal Requirements:</h3>
        <ul>
          <li>When required by law, court order, or government request</li>
          <li>To protect the safety and security of our users and platform</li>
        </ul>
      </section>
      <section>
        <h2>4. Data Retention</h2>
        <p>We retain your information only as long as necessary for educational purposes:</p>
        <ul>
          <li><strong>Student Records:</strong> Retained during enrollment and for a reasonable period after graduation or transfer</li>
          <li><strong>Account Data:</strong> Deleted within 30 days of account closure request</li>
          <li><strong>Technical Data:</strong> Anonymized after 12 months for platform improvement</li>
          <li><strong>Legal Compliance:</strong> Some data may be retained longer if required by law</li>
        </ul>
      </section>
      <section>
        <h2>5. Data Security</h2>
        <p>We implement comprehensive security measures to protect your information:</p>
        <ul>
          <li><strong>Encryption:</strong> All data is encrypted in transit and at rest</li>
          <li><strong>Access Controls:</strong> Strict authentication and authorization protocols</li>
          <li><strong>Regular Audits:</strong> Security assessments and vulnerability testing</li>
          <li><strong>Staff Training:</strong> All employees receive data protection training</li>
          <li><strong>Incident Response:</strong> Procedures for handling any security incidents</li>
        </ul>
      </section>
      <section>
        <h2>6. Your Rights and Choices</h2>
        <p>You have the following rights regarding your personal information:</p>
        <ul>
          <li><strong>Access:</strong> Request a copy of your personal information</li>
          <li><strong>Correction:</strong> Update or correct inaccurate information</li>
          <li><strong>Deletion:</strong> Request deletion of your personal information (subject to educational record requirements)</li>
          <li><strong>Data Portability:</strong> Request your data in a machine-readable format</li>
          <li><strong>Opt-Out:</strong> Unsubscribe from non-essential communications</li>
        </ul>
        <p>For students under 18, these requests may require parental consent or school authorization.</p>
      </section>
      <section>
        <h2>7. Children's Privacy (COPPA Compliance)</h2>
        <p>We take special care to protect children's privacy:</p>
        <ul>
          <li>We do not knowingly collect personal information from children under 13 without school consent</li>
          <li>Schools act as agents for parents in providing consent for educational services</li>
          <li>Children's data is never used for non-educational purposes</li>
          <li>Parents can request access to their child's information through the school</li>
        </ul>
      </section>
      <section>
        <h2>8. International Data Transfers</h2>
        <p>Your information may be transferred to and processed in countries other than your country of residence. We ensure that such transfers comply with applicable privacy laws and that your information receives adequate protection.</p>
      </section>
      <section>
        <h2>9. Changes to This Privacy Policy</h2>
        <p>We may update this Privacy Policy from time to time. Material changes will be communicated to users and schools in advance. Your continued use of the Service after changes become effective constitutes acceptance of the revised policy.</p>
      </section>
      <section>
        <h2>10. Contact Us</h2>
        <p>If you have any questions about this Privacy Policy or our data practices, please contact us:</p>
        <ul>
          <li><strong>Email:</strong> seedpassion@gmail.com</li>
          <li><strong>Company:</strong> PassionSeed Company Limited</li>
          <li><strong>Address:</strong> 135/4 Patak Street, Karon, Phuket 83100, Thailand</li>
          <li><strong>Data Protection Officer:</strong> Available upon request</li>
        </ul>
        <p>We are committed to resolving any privacy concerns you may have and will respond to your inquiries within 30 days.</p>
      </section>
    </LegalPage>
  );
}
