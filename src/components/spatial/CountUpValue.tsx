import { useEffect, useRef, useState } from 'react';
import { animateMotionValue } from '../../motion/motion';

export function CountUpValue({ value }: { value: string }) {
  const [displayValue, setDisplayValue] = useState(() => value.replace(/\d+/g, '0'));
  const displayValueRef = useRef(displayValue);

  useEffect(() => {
    const numbers = value.match(/\d+/g);
    if (!numbers) {
      displayValueRef.current = value;
      setDisplayValue(value);
      return;
    }

    const targets = numbers.map(Number);
    const starts = (displayValueRef.current.match(/\d+/g) || []).map(Number);
    return animateMotionValue(0, 1, (progress) => {
      let numberIndex = 0;
      const nextValue = value.replace(/\d+/g, () => {
        const index = numberIndex++;
        const start = starts[index] ?? 0;
        return String(Math.round(start + (targets[index] - start) * progress));
      });
      displayValueRef.current = nextValue;
      setDisplayValue(nextValue);
    });
  }, [value]);

  return <>{displayValue}</>;
}
