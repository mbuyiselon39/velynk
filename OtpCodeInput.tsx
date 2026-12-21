// From Uiverse.io by reshades - https://uiverse.io/reshades/tiny-monkey-43
// MIT License, Copyright (c) reshades (Lunar)
// Adapted for Velynk's six-digit TOTP codes and scoped styles.
import { useRef, type ClipboardEvent, type KeyboardEvent } from 'react';

interface OtpCodeInputProps {
  value: string[];
  onChange: (value: string[]) => void;
  disabled?: boolean;
}

export default function OtpCodeInput({ value, onChange, disabled = false }: OtpCodeInputProps) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);

  const updateDigit = (index: number, raw: string) => {
    const digits = raw.replace(/\D/g, '');
    if (!digits) {
      const next = Array.from({ length: 6 }, (_, slot) => value[slot] || '');
      next[index] = '';
      onChange(next);
      return;
    }
    const next = Array.from({ length: 6 }, (_, slot) => value[slot] || '');
    const incoming = digits.slice(-6);
    incoming.split('').forEach((digit, offset) => {
      if (index + offset < 6) next[index + offset] = digit;
    });
    onChange(next);
    refs.current[Math.min(index + incoming.length, 5)]?.focus();
  };

  const handlePaste = (event: ClipboardEvent<HTMLDivElement>) => {
    event.preventDefault();
    const digits = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    onChange(Array.from({ length: 6 }, (_, index) => digits[index] || ''));
    refs.current[Math.min(digits.length, 5)]?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>, index: number) => {
    if (event.key === 'Backspace' && !value[index] && index > 0) refs.current[index - 1]?.focus();
    if (event.key === 'ArrowLeft' && index > 0) refs.current[index - 1]?.focus();
    if (event.key === 'ArrowRight' && index < 5) refs.current[index + 1]?.focus();
  };

  return (
    <div className="vl-otp-form" onPaste={handlePaste} aria-label="Six digit authenticator code">
      <div className="vl-otp-content">
        <p className="vl-otp-title">Enter your OTP code</p>
        <div className="vl-otp-inputs">
          {Array.from({ length: 6 }, (_, index) => (
            <input
              key={index}
              ref={(node) => { refs.current[index] = node; }}
              className="vl-otp-input"
              type="text"
              inputMode="numeric"
              autoComplete={index === 0 ? 'one-time-code' : 'off'}
              pattern="[0-9]*"
              maxLength={1}
              value={value[index] || ''}
              disabled={disabled}
              aria-label={`Digit ${index + 1} of 6`}
              onChange={(event) => updateDigit(index, event.target.value)}
              onKeyDown={(event) => handleKeyDown(event, index)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
