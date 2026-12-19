const BAR_COUNT = 64;

/**
 * A quiet, animated waveform used as the one large graphic in the dark
 * "voice only" section. Deterministic heights keep server and client markup
 * identical.
 */
export default function WaveArt() {
  const bars = Array.from({ length: BAR_COUNT }, (_, index) => {
    const envelope = Math.sin((index / (BAR_COUNT - 1)) * Math.PI);
    const wave =
      0.55 +
      0.25 * Math.sin(index * 0.58) +
      0.18 * Math.sin(index * 0.21 + 1.3);
    const height = Math.max(8, Math.round(envelope * wave * 100));
    return { height, index };
  });

  return (
    <div className="waveArt" aria-hidden="true">
      {bars.map((bar) => (
        <span
          key={bar.index}
          style={
            {
              "--h": bar.height,
              "--i": bar.index,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
