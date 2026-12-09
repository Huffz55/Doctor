import { buildClinicVCard } from '@/lib/clinic/vcard';
import { getResolvedClinicConfig } from '@/modules/site-config';

export async function GET(request: Request) {
  const config = await getResolvedClinicConfig();
  let origin: string | undefined;
  try {
    const parsed = new URL(request.url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      origin = parsed.origin;
    }
  } catch {
    origin = undefined;
  }

  const body = buildClinicVCard(config, origin);

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/vcard; charset=utf-8',
      'Content-Disposition': 'attachment; filename="dr-perviz-dadasov.vcf"',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=300',
    },
  });
}
