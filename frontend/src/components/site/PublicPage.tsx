import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

/**
 * The parts the public inner pages (exams, resources, fees, privacy) share: a banner head, and a close that offers
 * the two next steps. Styles: app/public-site.css (.hm).
 */

export function PageBanner({ title, lead, children }: { title: string; lead: string; children?: React.ReactNode }) {
  return (
    <section className="hm-banner">
      <div className="hm-container hm-banner__inner">
        <h1>{title}</h1>
        <p className="lead">{lead}</p>
        {children}
      </div>
    </section>
  );
}

export function JoinClose({ title = 'Ready to start maths with Sindhu?', lead = 'Create your account, then join your batch with the code Sindhu gives you.' }: { title?: string; lead?: string }) {
  return (
    <section className="hm-pear" aria-labelledby="join-close">
      <div className="hm-pear__paper">
        <div className="hm-pear__inner">
          <div className="hm-container hm-close">
            <div>
              <h2 id="join-close">{title}</h2>
              <p className="lead">{lead}</p>
            </div>
            <div className="hm-close__actions">
              <Link href="/register" className="hm-btn">Join a batch<ArrowRight aria-hidden /></Link>
              <Link href="/#enquire" className="hm-link">Ask Sindhu a question first</Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
