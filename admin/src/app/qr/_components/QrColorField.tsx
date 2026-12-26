"use client";

import { useId, useState } from "react";
import { Field, TextInput } from "@/components/ui";
import { parseHexInput } from "../_lib/qr";

export default function QrColorField({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const [text, setText] = useState(value);
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    setText(value);
  }

  const hexId = useId();

  return (
    <Field label={label} htmlFor={hexId}>
      <span className="qr-color-input">
        <input
          type="color"
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          aria-label={`${label} picker`}
        />
        <TextInput
          id={hexId}
          value={text}
          disabled={disabled}
          maxLength={7}
          size={7}
          mono
          spellCheck={false}
          onValueChange={(raw) => {
            setText(raw.trim());
            const hex = parseHexInput(raw);
            if (hex) onChange(hex);
          }}
          onBlur={() => setText(value)}
        />
      </span>
    </Field>
  );
}
