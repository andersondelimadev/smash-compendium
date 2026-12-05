"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Faixa de prévia no topo de um cartão da Home: itens (vídeos e/ou imagens) deslizam de lado,
 * sem parar. A lista é repetida 2x e a animação anda metade do caminho, então o laço não tem emenda.
 *  - Vídeo: só existe (e só baixa) quando o item está visível na tela; `preload="none"` + capa antes.
 *  - Quem pediu "reduzir movimento" no sistema vê a faixa parada.
 */
export type PreviewItem = { src: string; poster?: string; video?: boolean };

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function Tile({ item, contain, w }: { item: PreviewItem; contain: boolean; w: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !item.video) return;
    const io = new IntersectionObserver(([e]) => setInView(!!e?.isIntersecting), { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, [item.video]);
  const fit = contain ? "object-contain p-2" : "object-cover";
  const still = item.video ? item.poster : item.src;
  return (
    <div ref={ref} className="relative h-full shrink-0 overflow-hidden" style={{ width: w }}>
      {still && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={still} alt="" loading="lazy" draggable={false} className={`absolute inset-0 h-full w-full ${fit}`} />
      )}
      {item.video && inView && !reduced() && (
        <video
          src={item.src}
          muted loop playsInline autoPlay preload="none"
          onCanPlay={() => setReady(true)}
          className={`absolute inset-0 h-full w-full transition-opacity duration-500 ${fit} ${ready ? "opacity-100" : "opacity-0"}`}
        />
      )}
    </div>
  );
}

export function CardPreview({ items, contain = false, tileWidth = 176, secondsPerItem = 4 }: {
  items: PreviewItem[]; contain?: boolean; tileWidth?: number; secondsPerItem?: number;
}) {
  if (items.length === 0) return <div className="-mx-7 -mt-7 mb-5 h-40 border-b border-white/5 bg-black/30" />;
  const loop = [...items, ...items];
  return (
    <div className="relative -mx-7 -mt-7 mb-5 h-40 overflow-hidden border-b border-white/5 bg-black/30" aria-hidden>
      <div
        className="flex h-full w-max motion-safe:animate-marquee"
        style={{ animationDuration: `${items.length * secondsPerItem}s` }}
      >
        {loop.map((it, k) => <Tile key={k} item={it} contain={contain} w={tileWidth} />)}
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/40 to-transparent" />
    </div>
  );
}

/** Faixa grande do topo da Home: ocupa toda a coluna, com as pontas desvanecendo. */
export function HeroStrip({ items, tileWidth = 220, secondsPerItem = 5 }: { items: PreviewItem[]; tileWidth?: number; secondsPerItem?: number }) {
  if (items.length === 0) return null;
  const loop = [...items, ...items];
  return (
    <div
      className="relative h-72 w-full overflow-hidden border border-amber-500/20 bg-slate-900/60 md:h-96"
      style={{
        WebkitMaskImage: "linear-gradient(90deg, transparent, #000 10%, #000 90%, transparent)",
        maskImage: "linear-gradient(90deg, transparent, #000 10%, #000 90%, transparent)",
      }}
      aria-hidden
    >
      <div className="flex h-full w-max motion-safe:animate-marquee" style={{ animationDuration: `${items.length * secondsPerItem}s` }}>
        {loop.map((it, k) => <Tile key={k} item={it} contain={false} w={tileWidth} />)}
      </div>
    </div>
  );
}
