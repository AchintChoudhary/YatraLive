/**
 * Responsive H3 heading with tight letter tracking, smooth color transitions,
 * and a per-letter fade-in, slide-up, and blur-reduction reveal animation.
 */
export default function H3({
  children,
  className = '',
  staggerMs = 28,
  baseDelayMs = 0,
}) {
  const text = typeof children === 'string' ? children : String(children ?? '');
  const words = text.split(' ');
  let charIndex = 0;

  return (
    <h3
      className={`text-xl sm:text-2xl lg:text-[28px] font-bold tracking-tight leading-snug text-[#1A1A1A] transition-colors duration-300 ease-out ${className}`}
    >
      <span className="sr-only">{text}</span>
      {words.map((word, wordIdx) => {
        const letters = Array.from(word);
        const wordEl = (
          <span key={`w-${wordIdx}`} className="inline-block whitespace-nowrap" aria-hidden="true">
            {letters.map((char, letterIdx) => {
              const delay = baseDelayMs + charIndex * staggerMs;
              charIndex += 1;
              return (
                <span
                  key={`c-${wordIdx}-${letterIdx}`}
                  className="inline-block animate-letter-reveal"
                  style={{ animationDelay: `${delay}ms` }}
                >
                  {char}
                </span>
              );
            })}
          </span>
        );

        const hasSpace = wordIdx < words.length - 1;
        if (hasSpace) {
          charIndex += 1;
        }

        return (
          <span key={`wg-${wordIdx}`}>
            {wordEl}
            {hasSpace ? ' ' : null}
          </span>
        );
      })}
    </h3>
  );
}
