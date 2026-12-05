"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Prévia animada no topo de um cartão da Home.
 *  - kind "video": vídeos curtos, mudos, um depois do outro; só toca quando o cartão está na tela
 *    (IntersectionObserver) e a pessoa não pediu menos movimento. `preload="none"`: nada é baixado
 *    antes de o cartão aparecer.
 *  - kind "images": imagens que trocam com fade a cada 2,8 s, também só enquanto visível.
 *  - kind "bars": barrinhas de equalizador em CSS (cartão de músicas, sem arquivo nenhum).
 */
export type PreviewProps =
  | { kind: "video"; sources: string[]; posters?: string[]; fit?: "cover" | "contain" }
  | { kind: "images"; sources: string[]; fit?: "cover" | "contain" }
  | { kind: "bars" };

function useInView<T extends Element>() {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(!!e?.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, inView] as const;
}

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function VideoPreview({ sources, posters, fit = "contain" }: { sources: string[]; posters?: string[]; fit?: "cover" | "contain" }) {
  const [box, inView] = useInView<HTMLDivElement>();
  const video = useRef<HTMLVideoElement>(null);
  const [i, setI] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (inView && !reduced()) v.play().catch(() => {});
    else v.pause();
  }, [inView, i]);

  const src = sources[i % sources.length];
  const poster = posters?.[i % sources.length];
  return (
    <div ref={box} className="absolute inset-0">
      {poster && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={poster} alt="" loading="lazy" className={`absolute inset-0 h-full w-full ${fit === "cover" ? "object-cover" : "object-contain"}`} />
      )}
      {inView && (
        <video
          key={src}
          ref={video}
          src={src}
          muted
          playsInline
          autoPlay={!reduced()}
          preload="none"
          onCanPlay={() => setReady(true)}
          onEnded={() => { setReady(false); setI((n) => (n + 1) % sources.length); }}
          loop={sources.length === 1}
          className={`absolute inset-0 h-full w-full transition-opacity duration-500 ${fit === "cover" ? "object-cover" : "object-contain"} ${ready ? "opacity-100" : "opacity-0"}`}
        />
      )}
    </div>
  );
}

function ImagePreview({ sources, fit = "contain" }: { sources: string[]; fit?: "cover" | "contain" }) {
  const [box, inView] = useInView<HTMLDivElement>();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!inView || reduced() || sources.length <= 1) return;
    const id = setInterval(() => setI((n) => (n + 1) % sources.length), 2800);
    return () => clearInterval(id);
  }, [inView, sources.length]);
  return (
    <div ref={box} className="absolute inset-0">
      {sources.map((s, k) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={s}
          src={s}
          alt=""
          loading="lazy"
          className={`absolute inset-0 h-full w-full transition-opacity duration-700 ${fit === "cover" ? "object-cover" : "object-contain p-2"} ${k === i ? "opacity-100" : "opacity-0"}`}
        />
      ))}
    </div>
  );
}

function Bars() {
  const heights = [40, 75, 55, 90, 35, 80, 60, 95, 45, 70, 50, 85];
  return (
    <div className="absolute inset-0 flex items-end justify-center gap-1.5 px-6 pb-3" aria-hidden>
      {heights.map((h, k) => (
        <span
          key={k}
          className="w-2 origin-bottom rounded-t bg-violet-500/60 motion-safe:animate-eq"
          style={{ height: `${h}%`, animationDelay: `${(k * 90) % 700}ms` }}
        />
      ))}
    </div>
  );
}

export function CardPreview(props: PreviewProps) {
  return (
    <div className="relative -mx-7 -mt-7 mb-5 h-40 overflow-hidden border-b border-white/5 bg-black/30" aria-hidden>
      {props.kind === "video" && <VideoPreview {...props} />}
      {props.kind === "images" && <ImagePreview {...props} />}
      {props.kind === "bars" && <Bars />}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/50 to-transparent" />
    </div>
  );
}

/** Três prévias lado a lado (cartão "Collectibles": troféus, spirits e stickers ao mesmo tempo). */
export function CardPreviewTriple({ items }: { items: { label: string; preview: PreviewProps }[] }) {
  return (
    <div className="-mx-7 -mt-7 mb-5 grid h-44 grid-cols-3 divide-x divide-white/5 overflow-hidden border-b border-white/5 bg-black/30">
      {items.map(({ label, preview }) => (
        <div key={label} className="relative overflow-hidden" aria-hidden>
          {preview.kind === "video" && <VideoPreview {...preview} />}
          {preview.kind === "images" && <ImagePreview {...preview} />}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 pb-1.5 pt-6 text-center font-mono text-[10px] uppercase tracking-widest text-slate-300">
            {label}
          </div>
        </div>
      ))}
    </div>
  );
}
