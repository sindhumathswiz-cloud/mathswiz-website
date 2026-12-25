import Link from 'next/link';
import { CheckCircle2, Minus } from 'lucide-react';
import { pageMetadata } from '@/lib/site-meta';
import { lines, pairItems } from '@/lib/site-text';
import { pageText } from '@/lib/site-text-server';
import { PageBanner } from '@/components/site/PublicPage';

export const metadata = pageMetadata('/pricing');
// The wording comes from the website editor on every visit, so a published change shows at once.
export const dynamic = 'force-dynamic';

// The two ways to learn, side by side: a batch (fees on request, the website free with it) and the website alone.
// Wording: lib/site-text.ts. The roles are written out because the table turns into a grid on phones, which drops them.
export default async function PricingPage() {
  const text = await pageText('pricing');
  const rows = [
    ...lines(text.batchOnly).map((name) => ({ name, website: false })),
    ...lines(text.both).map((name) => ({ name, website: true })),
  ];
  return (
    <div data-theme="hum" className="hm">
      <PageBanner title={text.title} lead={text.lead}>
        <Link href="/free-preview" className="hm-btn">{text.previewButton}</Link>
      </PageBanner>

      <section className="hm-section hm-section--tight">
        <div className="hm-container">
          <table role="table" className="hm-compare">
            <thead role="rowgroup">
              <tr role="row">
                <td role="cell" className="hm-compare__corner" />
                <th role="columnheader" scope="col" className="hm-compare__batch">
                  <span className="hm-compare__name">{text.batchName}</span>
                  <span className="hm-compare__price">{text.batchPrice}</span>
                  <span className="hm-compare__per">{text.batchPer}</span>
                  <Link href="/#enquire" className="hm-btn">{text.batchButton}</Link>
                </th>
                <th role="columnheader" scope="col">
                  <span className="hm-compare__name">{text.websiteName}</span>
                  <span className="hm-compare__price">{text.monthlyPrice} <small>{text.monthlyPer}</small></span>
                  <span className="hm-compare__per">or {text.yearlyPrice} {text.yearlyPer}</span>
                  <Link href="/register?for=website" className="hm-btn">{text.websiteButton}</Link>
                </th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {rows.map(({ name, website }) => (
                <tr role="row" key={name}>
                  <th role="rowheader" scope="row">{name}</th>
                  <td role="cell" className="hm-compare__batch"><span><CheckCircle2 aria-hidden />Included</span></td>
                  <td role="cell"><span>{website ? <><CheckCircle2 aria-hidden />Included</> : <><Minus aria-hidden />Not included</>}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="hm-section hm-section--band hm-section--tight">
        <div className="hm-container">
          <ul className="hm-rows">
            {pairItems(text.notes).map((note) => (
              <li key={note.title} className="hm-row">
                <h2 className="hm-row__title">{note.title}</h2>
                <p>{note.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
