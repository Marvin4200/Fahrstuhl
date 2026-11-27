export const dynamic = 'force-dynamic';

export function GET() {
  return Response.json({ status: 'ok', service: 'bonk-dashboard', time: new Date().toISOString() });
}
