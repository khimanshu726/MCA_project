import { memo, useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronUp } from "lucide-react";

/**
 * Bottom status bar: canvas facts on the left, live print-readiness on the
 * right.
 *
 * Validation lives here rather than in the inspector on purpose — the
 * inspector only shows product context when *nothing* is selected, but
 * "your text is outside the safe area" matters most while that text IS
 * selected. This is also what replaced the body-copy paragraph that used to
 * sit under the editor, which was the most page-like artifact in the studio.
 */
function StudioStatusBar({
  template,
  validation,
  layerCount: _layerCount,
  isEmpty = false,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const popoverRef = useRef(null);

  const errors = validation?.errors || [];
  const warnings = validation?.warnings || [];
  const issues = [...errors, ...warnings];
  const hasIssues = issues.length > 0;

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    const onPointerDown = (event) => {
      if (!popoverRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [isOpen]);

  useEffect(() => {
    if (!hasIssues) {
      setIsOpen(false);
    }
  }, [hasIssues]);

  const tone =
    errors.length > 0 ? "danger" : warnings.length > 0 ? "gold" : "sage";
  const toneClasses = isEmpty
    ? "text-ink-400"
    : {
        danger: "text-danger-600 hover:bg-danger-100/50",
        gold: "text-gold-500 hover:bg-gold-500/10",
        sage: "text-sage-500",
      }[tone];

  const label = isEmpty
    ? "Add text or artwork to start"
    : errors.length > 0
      ? `${errors.length} ${errors.length === 1 ? "error" : "errors"}`
      : warnings.length > 0
        ? `${warnings.length} ${warnings.length === 1 ? "warning" : "warnings"}`
        : "Ready to print";

  return (
    <div className="flex w-full items-center justify-between text-[11px] text-ink-500">
      {/* Plain words, not print jargon (bleed, layers): what is being made,
          its size, and what the two lines on the canvas mean. */}
      <span className="flex min-w-0 items-center gap-3 truncate">
        <span className="font-medium text-ink-700">
          {[
            template.label,
            template.label?.includes("mm")
              ? null
              : `${template.trim.width} × ${template.trim.height} mm`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="inline-block w-4 border-t-2 border-dashed border-sage-500"
            aria-hidden="true"
          />
          Keep text inside
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="inline-block w-4 border-t-2 border-ink-500"
            aria-hidden="true"
          />
          Cut line
        </span>
      </span>

      <div className="relative" ref={popoverRef}>
        <button
          type="button"
          disabled={!hasIssues}
          onClick={() => setIsOpen((value) => !value)}
          aria-expanded={hasIssues ? isOpen : undefined}
          className={`flex items-center gap-2 rounded-lg px-1.5 py-0.5 font-medium transition-colors ${toneClasses} ${
            hasIssues ? "" : "cursor-default"
          }`}
        >
          {hasIssues ? (
            <AlertTriangle size={12} aria-hidden="true" />
          ) : isEmpty ? null : (
            <CheckCircle2 size={12} aria-hidden="true" />
          )}
          {label}
          {hasIssues ? (
            <ChevronUp
              size={11}
              className={`transition-transform ${isOpen ? "" : "rotate-180"}`}
              aria-hidden="true"
            />
          ) : null}
        </button>

        {isOpen && hasIssues && (
          <div className="absolute bottom-full right-0 mb-2 w-80 rounded-2xl bg-white p-3 shadow-overlay">
            <ul className="flex flex-col gap-2">
              {issues.map((message) => (
                <li
                  key={message}
                  className="flex items-start gap-2 text-xs leading-relaxed text-ink-700"
                >
                  <AlertTriangle
                    size={13}
                    className={`mt-0.5 shrink-0 ${errors.includes(message) ? "text-danger-600" : "text-gold-500"}`}
                    aria-hidden="true"
                  />
                  {message}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

export default memo(StudioStatusBar);
