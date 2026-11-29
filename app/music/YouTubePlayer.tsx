"use client";

import { useEffect, useRef } from "react";

/**
 * Player oficial do YouTube, sempre VISÍVEL (os termos exigem pelo menos 200x200).
 * Usa a IFrame API para saber quando o vídeo falha (removido, bloqueado) e a página poder tocar a prévia.
 */
type YT = { Player: new (el: HTMLElement, opts: object) => { destroy(): void } };
declare global { interface Window { YT?: YT; onYouTubeIframeAPIReady?: () => void } }

let apiPromise: Promise<YT> | null = null;
function loadApi(): Promise<YT> {
  // o script só é baixado na primeira vez que alguém toca um vídeo
  return (apiPromise ??= new Promise<YT>((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!);
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => { apiPromise = null; script.remove(); reject(new Error("YouTube indisponível")); };
    document.head.appendChild(script);
  }));
}

export default function YouTubePlayer({ videoId, onError, onEnded }: { videoId: string; onError: () => void; onEnded: () => void }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const handlers = useRef({ onError, onEnded });
  handlers.current = { onError, onEnded };

  useEffect(() => {
    let player: { destroy(): void } | null = null;
    let cancelled = false;
    loadApi().then(yt => {
      if (cancelled || !boxRef.current) return;
      // a API troca este elemento pelo iframe, por isso ele é criado fora do React
      const target = document.createElement("div");
      boxRef.current.replaceChildren(target);
      player = new yt.Player(target, {
        videoId, width: "100%", height: "100%",
        playerVars: { autoplay: 1, playsinline: 1, rel: 0 },
        events: {
          onError: () => handlers.current.onError(),
          onStateChange: (e: { data: number }) => { if (e.data === 0) handlers.current.onEnded(); },
        },
      });
    }).catch(() => { if (!cancelled) handlers.current.onError(); });
    return () => { cancelled = true; player?.destroy(); };
  }, [videoId]);

  return <div ref={boxRef} className="w-full h-full bg-black" />;
}
