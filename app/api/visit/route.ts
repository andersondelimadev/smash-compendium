import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin-auth";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { VISITOR_ID_RE, geoFromHeaders, getVisitorTotal, isBot, isLocalHost, recordVisit } from "@/lib/visitors";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

async function totalResponse() {
  try {
    return NextResponse.json({ total: await getVisitorTotal() }, { headers: noStore });
  } catch {
    return NextResponse.json({ total: null }, { status: 503, headers: noStore });
  }
}

/** Só lê o total. */
export function GET() {
  return totalResponse();
}

/** Registra a visita (quando é de uma pessoa de verdade) e devolve o total. */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { id?: unknown } | null;
  const id = typeof body?.id === "string" ? body.id : "";
  if (!VISITOR_ID_RE.test(id)) return NextResponse.json({ error: "id inválido" }, { status: 400 });

  const host = (req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "").toLowerCase();
  const skip =
    isBot(req.headers.get("user-agent")) ||
    isLocalHost(host) ||
    (await verifyAdminToken(req.cookies.get(ADMIN_COOKIE)?.value ?? "")); // o próprio admin não conta

  // Freio contra inflar o contador: 20 registros por IP a cada 10 minutos.
  if (!skip && rateLimit(`visit:${clientIp(req.headers)}`, 20, 10 * 60_000).ok) {
    try {
      await recordVisit(id.toLowerCase(), geoFromHeaders(req.headers), host.slice(0, 100));
    } catch {
      /* o contador nunca pode atrapalhar o site */
    }
  }
  return totalResponse();
}
