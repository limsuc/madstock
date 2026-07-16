"use client";

import { useEffect, useRef } from "react";

export default function MatrixRain() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const glyphs = "01가나다라마바사아자차카타파하株価率円₩$+-%";
    const size = 18;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let drops: number[] = [];
    let frame = 0;
    let lastFrame = 0;
    let running = !document.hidden && !reducedMotion;

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(window.innerWidth * ratio);
      canvas.height = Math.round(window.innerHeight * ratio);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      drops = Array.from({ length: Math.ceil(window.innerWidth / size) }, (_, index) => (index * 19) % 64);
    };

    const paint = () => {
      context.fillStyle = "rgba(2, 7, 4, .11)";
      context.fillRect(0, 0, window.innerWidth, window.innerHeight);
      context.font = `${size}px var(--font-geist-mono), monospace`;
      drops.forEach((drop, index) => {
        context.fillStyle = index % 13 === 0 ? "rgba(210,255,222,.48)" : "rgba(35,255,112,.18)";
        context.fillText(glyphs[(Math.floor(drop) + index * 11) % glyphs.length], index * size, drop * size);
        drops[index] = drop * size > window.innerHeight && index % 17 === 0 ? 0 : drop + .2 + (index % 4) * .035;
      });
    };

    const draw = (timestamp: number) => {
      if (!running) return;
      if (timestamp - lastFrame >= 34) {
        paint();
        lastFrame = timestamp;
      }
      frame = requestAnimationFrame(draw);
    };

    const onVisibilityChange = () => {
      running = !document.hidden && !reducedMotion;
      cancelAnimationFrame(frame);
      if (running) frame = requestAnimationFrame(draw);
    };

    resize();
    paint();
    if (running) frame = requestAnimationFrame(draw);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  return <canvas ref={ref} className="matrix-rain" aria-hidden="true" />;
}
