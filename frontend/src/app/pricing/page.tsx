import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import { pageMetadata } from '@/lib/site-meta';
import { PageBanner } from '@/components/site/PublicPage';

export const metadata = pageMetadata('/pricing');

const included = [
  'Complete Class 11 or Class 12 maths learning paths',
  'Chapter practice, mistake notebook and revision lists',
  'All timed tests and detailed test reports',
  'Teacher-guided feedback and progress insight',
];

export default function PricingPage() {
  return (
    <div data-theme="hum" className="hm">
      <PageBanner title="Fees" lead="One plan gives a Class 11 or Class 12 student full access to that year's maths content, practice and tests.">
        <Link href="/free-preview" className="hm-btn">Try the free preview first</Link>
      </PageBanner>

      <section className="hm-section hm-section--tight">
        <div className="hm-container">
          <div className="hm-plans">
            <article className="hm-plan">
              <h2 className="hm-plan__name">Monthly</h2>
              <p className="hm-plan__price">₹999 <small>a month</small></p>
              <p>Full maths access for Class 11 or Class 12, paid month by month.</p>
              <Link href="/register" className="hm-btn">Choose monthly</Link>
            </article>
            <article className="hm-plan hm-plan--pear">
              <span className="hm-sticker">2 months free</span>
              <h2 className="hm-plan__name">Yearly</h2>
              <p className="hm-plan__price">₹9,999 <small>a year</small></p>
              <p>A full year of maths for Class 11 or Class 12, for less than ten monthly payments.</p>
              <Link href="/register" className="hm-btn">Choose yearly</Link>
            </article>
          </div>
        </div>
      </section>

      <section className="hm-section hm-section--band">
        <div className="hm-container hm-rowsplit">
          <div className="hm-head">
            <h2>Every plan includes</h2>
            <p className="lead">Fees are paid by UPI. Paid access starts once Sindhu confirms the payment.</p>
          </div>
          <ul className="hm-checks">
            {included.map((item) => <li key={item}><CheckCircle2 aria-hidden />{item}</li>)}
          </ul>
        </div>
      </section>
    </div>
  );
}
