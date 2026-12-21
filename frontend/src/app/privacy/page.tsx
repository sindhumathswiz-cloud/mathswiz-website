import { pageMetadata } from '@/lib/site-meta';
import { pairItems } from '@/lib/site-text';
import { pageText } from '@/lib/site-text-server';
import { PageBanner } from '@/components/site/PublicPage';

export const metadata = pageMetadata('/privacy');
// The wording comes from the website editor on every visit, so a published change shows at once.
export const dynamic = 'force-dynamic';

// Wording: lib/site-text.ts (kept as it was before the redesign until someone edits it).
export default async function PrivacyPage() {
  const text = await pageText('privacy');
  return (
    <div data-theme="hum" className="hm">
      <PageBanner title={text.title} lead={text.lead} />
      <section className="hm-section hm-section--tight">
        <div className="hm-container">
          <ul className="hm-rows hm-rows--roomy">
            {pairItems(text.sections).map((s) => (
              <li key={s.title} className="hm-row"><h2 className="hm-row__title">{s.title}</h2><p>{s.text}</p></li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
