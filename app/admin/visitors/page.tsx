import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const regionNames = new Intl.DisplayNames(["pt-BR"], { type: "region" });
const countryName = (code: string | null) => {
  if (!code) return "Local não informado";
  try { return regionNames.of(code) ?? code; } catch { return code; }
};
const flag = (code: string | null) =>
  code ? String.fromCodePoint(...[...code].map(c => 0x1f1e6 + c.charCodeAt(0) - 65)) : "🌐";
const num = (n: number) => n.toLocaleString("pt-BR");
const when = (d: Date) =>
  d.toLocaleString("pt-BR", { timeZone: "America/Fortaleza", day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });

const th = "px-3 py-2 text-left font-mono text-[11px] uppercase tracking-widest text-slate-500";
const td = "px-3 py-2 border-t border-white/5";
const tdNum = `${td} text-right tabular-nums`;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-lg font-semibold">{title}</h2>
      <div className="overflow-x-auto rounded-lg border border-zinc-800">
        <table className="w-full min-w-[420px] text-sm">{children}</table>
      </div>
    </section>
  );
}

export default async function AdminVisitorsPage() {
  const now = Date.now();
  const [totals, active24h, new7d, byCountry, byCity, latest] = await Promise.all([
    db.siteVisitor.aggregate({ _count: { _all: true }, _sum: { visits: true }, _min: { firstSeen: true } }),
    db.siteVisitor.count({ where: { lastSeen: { gte: new Date(now - 24 * 3600_000) } } }),
    db.siteVisitor.count({ where: { firstSeen: { gte: new Date(now - 7 * 24 * 3600_000) } } }),
    db.siteVisitor.groupBy({ by: ["country"], _count: { _all: true }, _sum: { visits: true } }),
    db.siteVisitor.groupBy({ by: ["country", "region", "city"], _count: { _all: true }, _sum: { visits: true } }),
    db.siteVisitor.findMany({ orderBy: { lastSeen: "desc" }, take: 30 }),
  ]);

  const total = totals._count._all;
  const countries = byCountry.sort((a, b) => b._count._all - a._count._all);
  const cities = byCity.filter(c => c.city).sort((a, b) => b._count._all - a._count._all).slice(0, 50);

  const cards = [
    { label: "Visitantes no total", value: total },
    { label: "Visitas no total", value: totals._sum.visits ?? 0 },
    { label: "Ativos nas últimas 24 h", value: active24h },
    { label: "Novos nos últimos 7 dias", value: new7d },
  ];

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 p-6 sm:p-8">
      <header>
        <h1 className="mb-2 text-3xl font-bold">Visitantes</h1>
        <p className="text-sm text-gray-400">
          {totals._min.firstSeen ? `Contando desde ${when(totals._min.firstSeen)}.` : "Ainda não há visitas registradas."}{" "}
          Um visitante é um navegador; uma nova visita conta depois de 30 minutos. O IP não é guardado, e as suas visitas
          logado como admin não entram.
        </p>
      </header>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.map(c => (
          <div key={c.label} className="rounded-lg border border-zinc-800 p-4">
            <p className="text-3xl font-bold tabular-nums text-cyan-300">{num(c.value)}</p>
            <p className="mt-1 text-xs text-gray-400">{c.label}</p>
          </div>
        ))}
      </div>

      <Section title="Por país">
        <thead><tr><th className={th}>País</th><th className={`${th} text-right`}>Visitantes</th><th className={`${th} text-right`}>Visitas</th><th className={`${th} text-right`}>%</th></tr></thead>
        <tbody>
          {countries.map(c => (
            <tr key={c.country ?? "-"}>
              <td className={td}><span className="mr-2">{flag(c.country)}</span>{countryName(c.country)}</td>
              <td className={tdNum}>{num(c._count._all)}</td>
              <td className={tdNum}>{num(c._sum.visits ?? 0)}</td>
              <td className={tdNum}>{total ? ((c._count._all / total) * 100).toFixed(1).replace(".", ",") : "0"}%</td>
            </tr>
          ))}
          {countries.length === 0 && <tr><td className={td} colSpan={4}>Nenhum visitante ainda.</td></tr>}
        </tbody>
      </Section>

      <Section title="Por cidade (50 maiores)">
        <thead><tr><th className={th}>Cidade</th><th className={th}>Estado</th><th className={th}>País</th><th className={`${th} text-right`}>Visitantes</th></tr></thead>
        <tbody>
          {cities.map(c => (
            <tr key={`${c.country}|${c.region}|${c.city}`}>
              <td className={td}>{c.city}</td>
              <td className={td}>{c.region ?? "–"}</td>
              <td className={td}><span className="mr-2">{flag(c.country)}</span>{countryName(c.country)}</td>
              <td className={tdNum}>{num(c._count._all)}</td>
            </tr>
          ))}
          {cities.length === 0 && <tr><td className={td} colSpan={4}>Nenhuma cidade informada ainda (veja a nota sobre a Cloudflare no CONTEXT.md).</td></tr>}
        </tbody>
      </Section>

      <Section title="Últimos 30 visitantes">
        <thead><tr><th className={th}>Última visita</th><th className={th}>Primeira</th><th className={th}>Local</th><th className={`${th} text-right`}>Visitas</th><th className={th}>Site</th></tr></thead>
        <tbody>
          {latest.map(v => (
            <tr key={v.id}>
              <td className={td}>{when(v.lastSeen)}</td>
              <td className={td}>{when(v.firstSeen)}</td>
              <td className={td}><span className="mr-2">{flag(v.country)}</span>{[v.city, v.region, v.country ? countryName(v.country) : null].filter(Boolean).join(", ") || "Local não informado"}</td>
              <td className={tdNum}>{num(v.visits)}</td>
              <td className={td}>{v.site}</td>
            </tr>
          ))}
          {latest.length === 0 && <tr><td className={td} colSpan={5}>Nenhum visitante ainda.</td></tr>}
        </tbody>
      </Section>
    </div>
  );
}
