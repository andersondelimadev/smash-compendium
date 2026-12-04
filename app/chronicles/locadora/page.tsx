import { getAllLocadoraCatalog, sanitizeYoutubeId } from "@/lib/locadora/games";
import { parseTomMadeira } from "@/lib/locadora/qualidade";
import LocadoraCliente from "@/components/locadora/LocadoraCliente";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Locadora 3D — Nintendo Chronicle",
  description:
    "Protótipo interativo em 3D da locadora do SmashCompendium para os 21 consoles da coleção.",
};

interface Props {
  searchParams?: { demo?: string | string[]; madeira?: string | string[] };
}

export default function LocadoraPage({ searchParams }: Props) {
  const catalog = getAllLocadoraCatalog();
  // ?demo=<id> força vídeo do YouTube apenas em desenvolvimento
  const demoYoutubeId =
    process.env.NODE_ENV !== "production"
      ? sanitizeYoutubeId(searchParams?.demo)
      : null;
  const initialTomMadeira = parseTomMadeira(searchParams?.madeira);

  return (
    <LocadoraCliente
      catalog={catalog}
      demoYoutubeId={demoYoutubeId}
      initialTomMadeira={initialTomMadeira}
    />
  );
}
