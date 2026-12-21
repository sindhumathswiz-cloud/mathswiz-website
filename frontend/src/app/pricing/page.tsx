import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import { pageMetadata } from '@/lib/site-meta';
import { lines } from '@/lib/site-text';
import { pageText } from '@/lib/site-text-server';
import { PageBanner } from '@/components/site/PublicPage';

export const metadata = pageMetadata('/pricing');
// The wording comes from the website editor on every visit, so a published change shows at once.
export const dynamic = 'force-dynamic';

// Wording: lib/site-text.ts.
export default async function PricingPage() {
  const text = await pageText('pricing');
  return (
    <div data-theme="hum" className="hm">
      <PageBanner title={text.title} lead={text.lead}>
        <Link href="/free-preview" className="hm-btn">{text.previewButton}</Link>
      </PageBanner>

      <section className="hm-section hm-section--tight">
        <div className="hm-container">
          <div className="hm-plans">
            <article className="hm-plan">
              <h2 className="hm-plan__name">{text.monthlyName}</h2>
              <p className="hm-plan__price">{text.monthlyPrice} <small>{text.monthlyPer}</small></p>
              <p>{text.monthlyText}</p>
              <Link href="/register" className="hm-btn">{text.monthlyButton}</Link>
            </article>
            <article className="hm-plan hm-plan--pear">
              {text.yearlyBadge && <span className="hm-sticker">{text.yearlyBadge}</span>}
              <h2 className="hm-plan__name">{text.yearlyName}</h2>
              <p className="hm-plan__price">{text.yearlyPrice} <small>{text.yearlyPer}</small></p>
              <p>{text.yearlyText}</p>
              <Link href="/register" className="hm-btn">{text.yearlyButton}</Link>
            </article>
          </div>
        </div>
      </section>

      <section className="hm-section hm-section--band">
        <div className="hm-container hm-rowsplit">
          <div className="hm-head">
            <h2>{text.includedTitle}</h2>
            <p className="lead">{text.includedLead}</p>
          </div>
          <ul className="hm-checks">
            {lines(text.included).map((item) => <li key={item}><CheckCircle2 aria-hidden />{item}</li>)}
          </ul>
        </div>
      </section>
    </div>
  );
}
