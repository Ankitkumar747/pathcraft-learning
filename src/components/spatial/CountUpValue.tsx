import { useEffect, useRef, useState } from 'react';

export function CountUpValue({ value }: { value: string }) {
  const [displayValue, setDisplayValue] = useState(() => value.replace(/\d+/g, '0'));
  const displayValueRef = useRef(displayValue);

  useEffect(() => {
    const numbers = value.match(/\d+/g);
    if (!numbers || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      displayValueRef.current = value;
      setDisplayValue(value);
      return;
    }

    const targets = numbers.map(Number);
    const starts = (displayValueRef.current.match(/\d+/g) || []).map(Number);
    const startTime = performance.now();
    let frame = 0;
    const duration = 560;

    const update = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const easedProgress = 1 - (1 - progress) ** 3;
      let numberIndex = 0;
      const nextValue = value.replace(/\d+/g, () => {
        const index = numberIndex++;
        const start = starts[index] ?? 0;
        return String(Math.round(start + (targets[index] - start) * easedProgress));
      });
      displayValueRef.current = nextValue;
      setDisplayValue(nextValue);
      if (progress < 1) frame = requestAnimationFrame(update);
    };

    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return <>{displayValue}</>;
}
