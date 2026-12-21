import React, { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export const VakshaIntro: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const groupRef = useRef<SVGGElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const svg = svgRef.current;
    const group = groupRef.current;
    const hint = hintRef.current;
    if (!section || !svg || !group) return;

    const baseW = 1200;
    const baseH = 675;
    const cx = 600;
    const cy = 337.5;

    const ctx = gsap.context(() => {
      const state = { progress: 0 };
      gsap.to(state, {
        progress: 1,
        ease: "none",
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: "+=125%",
          pin: true,
          scrub: 0.45,
          anticipatePin: 1,
        },
        onUpdate: () => {
          const p = state.progress;
          const zoom = Math.pow(1 - p * 0.92, 1.35);
          const vw = Math.max(72, baseW * zoom);
          const vh = Math.max(40.5, baseH * zoom);
          svg.setAttribute("viewBox", `${cx - vw / 2} ${cy - vh / 2} ${vw} ${vh}`);
          const fade = p < 0.60 ? 1 : Math.max(0, 1 - (p - 0.60) / 0.34);
          group.setAttribute("opacity", fade.toFixed(3));
          if (hint) hint.style.opacity = String(Math.max(0, 1 - p * 6));
        },
      });
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={sectionRef} aria-label="VAKSHA intro" className="vaksha-intro">
      <div className="vaksha-intro-glow" />
      <svg
        ref={svgRef}
        viewBox="0 0 1200 675"
        preserveAspectRatio="xMidYMid slice"
        className="vaksha-intro-svg"
        shapeRendering="geometricPrecision"
        textRendering="geometricPrecision"
      >
        <defs>
          <pattern id="vaksha-stripes-terra" width="10" height="10" patternUnits="userSpaceOnUse">
            <rect x="0" y="0" width="4.2" height="10" fill="#b4532a" />
          </pattern>
          <pattern id="vaksha-stripes-teal" width="10" height="10" patternUnits="userSpaceOnUse">
            <rect x="0" y="0" width="4.2" height="10" fill="#0f5c5c" />
          </pattern>
        </defs>
        <g ref={groupRef} opacity="1">
          <circle cx="535" cy="337.5" r="138" fill="url(#vaksha-stripes-terra)" opacity="0.34" />
          <circle cx="665" cy="337.5" r="138" fill="url(#vaksha-stripes-teal)" opacity="0.34" />
          <text
            x="600"
            y="344"
            textAnchor="middle"
            dominantBaseline="central"
            fill="#1c1917"
            fontSize="94"
            fontWeight="800"
            letterSpacing="-1.5"
            fontFamily="Inter, Noto Sans Devanagari, system-ui, sans-serif"
          >
            <tspan>VAK</tspan>
            <tspan dx="6" fill="#0f5c5c">क्षा</tspan>
          </text>
        </g>
      </svg>
      <div ref={hintRef} className="vaksha-intro-hint">Scroll to enter ↓</div>
    </section>
  );
};

export default VakshaIntro;
