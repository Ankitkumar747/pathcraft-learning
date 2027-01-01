import { useEffect, useRef, useState } from 'react';

const NUMBER_PATTERN = /\d+(?:\.\d+)?/g;

export function CountUpValue({ value }: { value: string }) {
  const [displayValue, setDisplayValue] = useState(() => value.replace(NUMBER_PATTERN, '0'));
  const displayValueRef = useRef(displayValue);

  useEffect(() => {
    const numbers = value.match(NUMBER_PATTERN);
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    const finish = () => {
      cancelAnimationFrame(frame);
      displayValueRef.current = value;
      setDisplayValue(value);
    };

    if (!numbers || reducedMotion.matches) {
      finish();
      return;
    }

    const targets = numbers.map(Number);
    const starts = (displayValueRef.current.match(NUMBER_PATTERN) || []).map(Number);
    const startTime = performance.now();
    const duration = 560;
    const update = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const easedProgress = 1 - (1 - progress) ** 3;
      let numberIndex = 0;
      const nextValue = value.replace(NUMBER_PATTERN, (number) => {
        const index = numberIndex++;
        const start = starts[index] ?? 0;
        const decimals = number.split('.')[1]?.length ?? 0;
        return (start + (targets[index] - start) * easedProgress).toFixed(decimals);
      });
      displayValueRef.current = nextValue;
      setDisplayValue(nextValue);
      if (progress < 1) frame = requestAnimationFrame(update);
      else finish();
    };
    const handleMotionPreference = () => {
      if (reducedMotion.matches) finish();
    };
    reducedMotion.addEventListener('change', handleMotionPreference);
    frame = requestAnimationFrame(update);
    return () => {
      cancelAnimationFrame(frame);
      reducedMotion.removeEventListener('change', handleMotionPreference);
    };
  }, [value]);

  return <>{displayValue}</>;
}
