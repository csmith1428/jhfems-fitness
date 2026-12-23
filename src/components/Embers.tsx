// Embers drifting up behind the patch, plus a red glow. Positions are
// fixed so the page draws the same on the server and on the phone.
const EMBERS = [6, 14, 23, 31, 40, 47, 55, 62, 70, 77, 84, 91, 18, 66].map(
  (left, i) => ({
    left: `${left}%`,
    size: 3 + (i % 3) * 2,
    duration: `${5 + (i % 4) * 1.5}s`,
    delay: `${i * 0.45}s`,
  })
);

export default function Embers() {
  return (
    <>
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 44%, rgba(216,48,54,0.28), rgba(11,13,15,0) 60%)",
        }}
      />

      {EMBERS.map((ember) => (
        <span
          key={ember.left}
          aria-hidden="true"
          className="ember"
          style={{
            left: ember.left,
            width: ember.size,
            height: ember.size,
            animationDuration: ember.duration,
            animationDelay: ember.delay,
          }}
        />
      ))}
    </>
  );
}
