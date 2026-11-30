import { useEffect, useState } from "react";

const I = ({ d, size = 22, color = "currentColor" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d}
  </svg>
);

export const Icon = {
  camera: (p) => <I {...p} d={<><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>} />,
  list: (p) => <I {...p} d={<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />} />,
  chart: (p) => <I {...p} d={<path d="M4 19V5M4 19h16M8 15l4-4 3 3 5-6" />} />,
  question: (p) => <I {...p} d={<><path d="M4 5h16v11H9l-5 4z" /><path d="M10 9a2 2 0 1 1 2.5 1.9c-.4.1-.5.4-.5.8M12 13.5h.01" /></>} />,
  people: (p) => <I {...p} d={<><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 11a3 3 0 1 0 0-6M21 20c0-2.6-1.6-4.8-4-5.6" /></>} />,
  building: (p) => <I {...p} d={<><path d="M4 21V5l8-3v19M12 9h8v12M8 8h.01M8 12h.01M8 16h.01M16 13h.01M16 17h.01" /></>} />,
  receipt: (p) => <I {...p} d={<><path d="M6 2h12v20l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" /></>} />,
  logout: (p) => <I {...p} d={<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" />} />,
};

export function Nav({ tabs, active, onChange }) {
  return (
    <nav className="nav" aria-label="Ana menü">
      <div className="nav-inner">
        {tabs.map((t) => (
          <button key={t.id} className={active === t.id ? "active" : ""} onClick={() => onChange(t.id)} aria-current={active === t.id ? "page" : undefined}>
            {t.icon({ size: 22 })}
            {t.label}
            {t.badge ? <span className="badge">{t.badge}</span> : null}
          </button>
        ))}
      </div>
    </nav>
  );
}

export function useToast() {
  const [msg, setMsg] = useState(null);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 3500);
    return () => clearTimeout(t);
  }, [msg]);
  const node = msg ? <div className="toast" role="status">{msg}</div> : null;
  return [node, setMsg];
}

export function Header({ eyebrow, title, right }) {
  return (
    <div className="top">
      <div className="stack">
        {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
        <h1>{title}</h1>
      </div>
      {right}
    </div>
  );
}

export function PinInput({ value, onChange, id, label = "6 haneli PIN" }) {
  return (
    <label className="field" htmlFor={id}>
      {label}
      <input
        id={id}
        className="input pin"
        inputMode="numeric"
        autoComplete="current-password"
        type="password"
        maxLength={6}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
      />
    </label>
  );
}
