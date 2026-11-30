"use client";

import { IconEye, IconEyeOff } from "@tabler/icons-react";
import { useState } from "react";

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">;

/** A password box with a button to show what you typed. */
export default function PasswordInput(props: Props) {
  const [show, setShow] = useState(false);
  return (
    <div className="password">
      <input {...props} type={show ? "text" : "password"} className="input" />
      <button
        type="button"
        className="password-eye"
        aria-label={show ? "Hide password" : "Show password"}
        aria-pressed={show}
        onClick={() => setShow(!show)}
      >
        {show ? <IconEyeOff size={18} stroke={1.8} /> : <IconEye size={18} stroke={1.8} />}
      </button>
    </div>
  );
}
