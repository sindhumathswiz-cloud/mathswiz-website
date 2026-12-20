import { pageMetadata } from '@/lib/site-meta';
import { DEFAULT_CONTACT } from '@/lib/site-contact';
import { PageBanner } from '@/components/site/PublicPage';

export const metadata = pageMetadata('/privacy');

// The policy's wording is kept exactly as it was before the redesign.
const sections = [
  { title: 'We do not sell personal learning data', text: 'Information is used to provide accounts, learning progress, teacher support and relevant communication.' },
  { title: 'Information we use', text: 'Account contact details, enrolment context, learning activity, test attempts and progress records needed to provide the service.' },
  { title: 'Why we use it', text: 'To operate the platform, personalise practice, show progress, help teachers support learners, and respond to account requests.' },
  { title: 'Who can see it', text: 'Students see their own learning. Authorised teachers and school administrators see information needed to support their classes. Parents receive the updates made available for their child.' },
  { title: 'Your choices', text: `For account, correction, access or deletion questions, contact Sindhu’s Mathswiz Classes at ${DEFAULT_CONTACT.email}.` },
];

export default function PrivacyPage() {
  return (
    <div data-theme="hum" className="hm">
      <PageBanner title="Privacy" lead="This summary explains the information Mathswiz uses to operate the learning platform and how students, parents and teachers can ask for support." />
      <section className="hm-section hm-section--tight">
        <div className="hm-container">
          <ul className="hm-rows hm-rows--roomy">
            {sections.map((s) => (
              <li key={s.title} className="hm-row"><h2 className="hm-row__title">{s.title}</h2><p>{s.text}</p></li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
