import { ImageResponse } from 'next/og';
import { HomeOg, OG_HEADERS, OG_SIZE } from '@/lib/clairmark/og';

export const runtime = 'nodejs';
export const alt = 'Clairmark — auditez la preuve sociale de votre site : score sur 100, preuves citées, actions concrètes.';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function OpengraphImage() {
  return new ImageResponse(<HomeOg />, { ...OG_SIZE, headers: OG_HEADERS });
}
