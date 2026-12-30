import { useEffect, useRef } from 'react';

export function Scroll3DModels() {
  const gyroPosRef = useRef<HTMLDivElement | null>(null);
  const gyroRotRef = useRef<HTMLDivElement | null>(null);
  const cubePosRef = useRef<HTMLDivElement | null>(null);
  const cubeRotRef = useRef<HTMLDivElement | null>(null);
  const ringPosRef = useRef<HTMLDivElement | null>(null);
  const ringRotRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let rafId = 0;

    function applyTransforms() {
      const scrollY = window.scrollY;
      const maxScroll = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
        1,
      );
      const p = Math.min(Math.max(scrollY / maxScroll, 0), 1);
      const angle = p * Math.PI * 2;
      const deg = p * 360;

      if (gyroPosRef.current && gyroRotRef.current) {
        const gyroX = Math.cos(angle) * 34;
        const gyroY = -12 + p * 62;
        gyroPosRef.current.style.transform = `translate3d(${gyroX}vw, ${gyroY}vh, 0)`;
        gyroRotRef.current.style.transform = `rotateX(${24 + deg * 0.9}deg) rotateY(${-18 + deg * 1.4}deg)`;
      }

      if (cubePosRef.current && cubeRotRef.current) {
        const cubeX = -Math.cos(angle + 0.6) * 36;
        const cubeY = 18 + Math.sin(angle * 1.1) * 18 + p * 40;
        cubePosRef.current.style.transform = `translate3d(${cubeX}vw, ${cubeY}vh, -80px)`;
        cubeRotRef.current.style.transform = `rotateX(${22 - deg * 1.1}deg) rotateY(${38 + deg * 1.25}deg)`;
      }

      if (ringPosRef.current && ringRotRef.current) {
        const ringX = Math.sin(angle) * 38;
        const ringY = 58 - p * 36;
        ringPosRef.current.style.transform = `translate3d(${ringX}vw, ${ringY}vh, -40px)`;
        ringRotRef.current.style.transform = `rotateX(${64 + deg * 0.7}deg) rotateZ(${deg * 1.6}deg)`;
      }
    }

    function onScroll() {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(applyTransforms);
    }

    applyTransforms();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[1] overflow-hidden opacity-85"
      style={{ perspective: '1100px' }}
    >
      {/* Model 1: 3D Orbital Gyroscope */}
      <div
        ref={gyroPosRef}
        className="absolute top-1/4 left-1/2 -ml-20 -mt-20 h-40 w-40 will-change-transform sm:-ml-24 sm:-mt-24 sm:h-48 sm:w-48"
        style={{ transformStyle: 'preserve-3d' }}
      >
        <div
          ref={gyroRotRef}
          className="relative h-full w-full will-change-transform"
          style={{ transformStyle: 'preserve-3d' }}
        >
          <div className="absolute inset-0 rounded-full border border-pink-400/55 shadow-[0_0_24px_rgba(236,72,153,0.35),inset_0_0_18px_rgba(236,72,153,0.2)]" />
          <div
            className="absolute inset-2 rounded-full border border-fuchsia-400/50 shadow-[0_0_20px_rgba(192,132,252,0.3)]"
            style={{ transform: 'rotateY(65deg)' }}
          />
          <div
            className="absolute inset-4 rounded-full border border-violet-300/45 shadow-[0_0_16px_rgba(167,139,250,0.3)]"
            style={{ transform: 'rotateX(75deg) rotateY(20deg)' }}
          />
          <div className="absolute top-1/2 left-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_35%_35%,#f9a8d4,#be185d_55%,#3b0764_100%)] shadow-[0_0_32px_rgba(236,72,153,0.75)]" />
        </div>
      </div>

      {/* Model 2: 3D Translucent Glass Cube */}
      <div
        ref={cubePosRef}
        className="absolute top-1/3 left-1/2 -ml-14 -mt-14 h-28 w-28 will-change-transform sm:-ml-16 sm:-mt-16 sm:h-32 sm:w-32"
        style={{ transformStyle: 'preserve-3d' }}
      >
        <div
          ref={cubeRotRef}
          className="relative h-full w-full will-change-transform"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {[
            'translateZ(56px)',
            'rotateY(180deg) translateZ(56px)',
            'rotateY(90deg) translateZ(56px)',
            'rotateY(-90deg) translateZ(56px)',
            'rotateX(90deg) translateZ(56px)',
            'rotateX(-90deg) translateZ(56px)',
          ].map((faceTransform, i) => (
            <div
              key={i}
              style={{ transform: faceTransform }}
              className="absolute inset-0 rounded-xl border border-pink-400/40 bg-gradient-to-br from-pink-500/15 via-fuchsia-500/10 to-violet-600/15 shadow-[inset_0_0_20px_rgba(236,72,153,0.16)]"
            />
          ))}
          <div className="absolute top-1/2 left-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-fuchsia-300/80 shadow-[0_0_24px_rgba(244,114,182,0.85)]" />
        </div>
      </div>

      {/* Model 3: 3D Torus Halo */}
      <div
        ref={ringPosRef}
        className="absolute top-1/4 left-1/2 -ml-16 -mt-16 h-32 w-32 will-change-transform sm:-ml-[72px] sm:-mt-[72px] sm:h-36 sm:w-36"
        style={{ transformStyle: 'preserve-3d' }}
      >
        <div
          ref={ringRotRef}
          className="relative h-full w-full will-change-transform"
          style={{ transformStyle: 'preserve-3d' }}
        >
          <div className="absolute inset-0 rounded-full border-[6px] border-pink-500/35 shadow-[0_0_30px_rgba(219,39,119,0.45),inset_0_0_20px_rgba(192,132,252,0.3)]" />
          <div
            className="absolute inset-3 rounded-full border border-dashed border-fuchsia-300/50"
            style={{ transform: 'translateZ(10px)' }}
          />
          <div className="absolute -top-1.5 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-white shadow-[0_0_16px_rgba(255,255,255,0.95)]" />
        </div>
      </div>
    </div>
  );
}
