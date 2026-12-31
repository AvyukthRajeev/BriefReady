import { useEffect, useRef } from 'react';

export function CursorSpotlight() {
  const spotRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    let targetX = window.innerWidth * 0.5;
    let targetY = window.innerHeight * 0.35;

    function updatePosition() {
      if (spotRef.current) {
        spotRef.current.style.transform = `translate3d(${targetX - 260}px, ${targetY - 260}px, 0)`;
      }
    }

    function onPointerMove(e: PointerEvent) {
      targetX = e.clientX;
      targetY = e.clientY;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updatePosition);
    }

    updatePosition();
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[1] hidden overflow-hidden md:block"
    >
      <div
        ref={spotRef}
        className="h-[520px] w-[520px] rounded-full opacity-45 will-change-transform"
        style={{
          background:
            'radial-gradient(circle, rgba(236,72,153,0.16) 0%, rgba(139,92,246,0.1) 38%, rgba(34,211,238,0.04) 60%, transparent 75%)',
        }}
      />
    </div>
  );
}
