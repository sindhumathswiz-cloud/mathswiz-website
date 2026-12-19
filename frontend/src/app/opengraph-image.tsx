import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';

/**
 * The picture shown when a link to the site is shared on WhatsApp, Facebook or X: the home page's navy graph paper,
 * its headline and the exams. Every page uses it unless it sets its own.
 */
export const alt = "Sindhu's Mathswiz Classes: Class 11 and 12 maths for CBSE, JEE, NDA and CUET";
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const EXAMS = ['CBSE boards', 'JEE Main & Advanced', 'NDA', 'CUET'];

export default async function OpenGraphImage() {
  const logo = await readFile(path.join(process.cwd(), 'public', 'logo.png')).then((b) => `data:image/png;base64,${b.toString('base64')}`).catch(() => null);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
          padding: '64px 72px', color: 'white', backgroundColor: '#141833',
          backgroundImage: 'linear-gradient(rgba(255,255,255,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.07) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          {logo && <img src={logo} width={72} height={72} style={{ borderRadius: 16, backgroundColor: 'white' }} alt="" />}
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: 34, letterSpacing: -0.5 }}>Sindhu&apos;s Mathswiz Classes</span>
            <span style={{ fontSize: 20, color: '#fcd34d', letterSpacing: 4, textTransform: 'uppercase', marginTop: 4 }}>Class 11 · Class 12 · Maths</span>
          </div>
        </div>
        <span style={{ fontSize: 24, color: '#cbd5e1', marginTop: 8 }}>sindhusmathswizclasses.com</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: 76, lineHeight: 1.05, letterSpacing: -2 }}>Class 11 &amp; 12 maths,</span>
          <span style={{ fontSize: 76, lineHeight: 1.05, letterSpacing: -2, color: '#fcd34d' }}>taught by Sindhu.</span>
        </div>

        <div style={{ display: 'flex', gap: 14 }}>
          {EXAMS.map((exam) => (
            <span key={exam} style={{ fontSize: 26, padding: '10px 24px', borderRadius: 999, border: '2px solid rgba(255,255,255,0.3)', backgroundColor: 'rgba(255,255,255,0.06)' }}>{exam}</span>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
