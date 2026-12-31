const STARS = [
  { top: '6%', left: '12%', size: 2, delay: '0s', duration: '6s' },
  { top: '14%', left: '78%', size: 1.5, delay: '1.2s', duration: '7s' },
  { top: '22%', left: '34%', size: 2.5, delay: '0.5s', duration: '8s' },
  { top: '29%', left: '91%', size: 1.5, delay: '2.1s', duration: '6.5s' },
  { top: '38%', left: '18%', size: 2, delay: '1.8s', duration: '7.5s' },
  { top: '44%', left: '62%', size: 1.5, delay: '0.9s', duration: '6s' },
  { top: '53%', left: '8%', size: 2.5, delay: '2.6s', duration: '8.5s' },
  { top: '58%', left: '47%', size: 1.5, delay: '1.4s', duration: '7s' },
  { top: '64%', left: '84%', size: 2, delay: '0.3s', duration: '6.8s' },
  { top: '72%', left: '27%', size: 1.5, delay: '2.9s', duration: '7.2s' },
  { top: '79%', left: '69%', size: 2.5, delay: '1.1s', duration: '8.2s' },
  { top: '86%', left: '15%', size: 1.5, delay: '0.7s', duration: '6.4s' },
  { top: '91%', left: '53%', size: 2, delay: '2.3s', duration: '7.6s' },
  { top: '11%', left: '48%', size: 1.5, delay: '1.6s', duration: '6.9s' },
  { top: '35%', left: '72%', size: 2, delay: '0.4s', duration: '7.8s' },
  { top: '49%', left: '31%', size: 1.5, delay: '2.0s', duration: '6.2s' },
  { top: '69%', left: '93%', size: 2, delay: '1.5s', duration: '7.4s' },
  { top: '84%', left: '39%', size: 1.5, delay: '0.8s', duration: '6.7s' },
];

export function Starfield() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {STARS.map((star, idx) => (
        <span
          key={idx}
          style={{
            top: star.top,
            left: star.left,
            width: `${star.size}px`,
            height: `${star.size}px`,
            animationDelay: star.delay,
            animationDuration: star.duration,
          }}
          className="animate-float-star absolute rounded-full bg-[#d4a373]/75 shadow-[0_0_8px_rgba(212,163,115,0.5)] will-change-transform"
        />
      ))}
    </div>
  );
}
