import { useEffect, useRef, useState } from 'react';
import { animateMotionValue } from '../../motion/motion';

const NUMBER_PATTERN = /\d+(?:\.\d+)?/g;

export function CountUpValue({ value }: { value: string }) {
  const [displayValue, setDisplayValue] = useState(() => value.replace(NUMBER_PATTERN, '0'));
  const displayValueRef = useRef(displayValue);

  useEffect(() => {
    const numbers = value.match(/\d+/g);
    if (!numbers) {
      displayValueRef.current = value;
      setDisplayValue(value);
    };

    if (!numbers || reducedMotion.matches) {
      finish();
      return;
    }

    const targets = numbers.map(Number);
    const starts = (displayValueRef.current.match(/\d+/g) || []).map(Number);
    return animateMotionValue(0, 1, (progress) => {
      let numberIndex = 0;
      const nextValue = value.replace(NUMBER_PATTERN, (number) => {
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
