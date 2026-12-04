/** An on and off switch, as used in Settings. */
export default function Switch({ on, label, onFlip }: { on: boolean; label: string; onFlip: () => void }) {
  return (
    <button type="button" role="switch" className="switch" aria-checked={on} aria-label={label} onClick={onFlip}>
      <span />
    </button>
  );
}
