import { ImageResponse } from 'next/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Rolesift: openings from the source, ranked for you';

export default function Image() {
  const bar = (width: number) => <div style={{ width, height: 14, borderRadius: 7, background: '#ffffff' }} />;
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: 96, background: '#f4f5f2', color: '#111714' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 24, fontSize: 44 }}>
        <div style={{ width: 96, height: 96, borderRadius: 24, background: '#0b6b4f', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          {bar(54)}{bar(33)}{bar(12)}
        </div>
        Rolesift
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', marginTop: 56, fontSize: 82, letterSpacing: -3 }}>
        <span>Openings from the source,</span>
        <span style={{ color: '#0b6b4f' }}>ranked for you.</span>
      </div>
      <div style={{ marginTop: 32, fontSize: 32, color: '#5a6660' }}>Engineering roles read from company job boards and scored against your skills.</div>
    </div>,
    size,
  );
}
