import { memo } from "react";
import {
  ImagePlus,
  LayoutTemplate,
  MessageCircle,
  Type,
  X,
} from "lucide-react";
import { whatsappUrl } from "../../../config/business";

/**
 * Shown over an empty canvas: the three ways to start, in plain words, so a
 * new visitor never faces a blank box and a ruler wondering what to do.
 */
function StartHereCard({
  template,
  productName,
  hasDesigns,
  onChooseDesign,
  onUpload,
  onAddText,
  onDismiss,
}) {
  const choices = [
    hasDesigns && {
      id: "design",
      title: "Choose a ready-made design",
      hint: "Then just change the name and details",
      Icon: LayoutTemplate,
      onClick: onChooseDesign,
      primary: true,
    },
    {
      id: "upload",
      title: "Upload your photo or logo",
      hint: "JPG or PNG from your phone or computer",
      Icon: ImagePlus,
      onClick: onUpload,
    },
    {
      id: "text",
      title: "Start with your own text",
      hint: "Type a name, a message or a phone number",
      Icon: Type,
      onClick: onAddText,
    },
  ].filter(Boolean);

  return (
    <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center p-4">
      <div
        className="pointer-events-auto relative w-full max-w-md rounded-2xl bg-white p-5 shadow-overlay motion-safe:animate-[studio-fade-in_200ms_ease-out]"
        role="dialog"
        aria-label="Start your design"
      >
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Close"
          className="absolute right-3 top-3 flex size-8 items-center justify-center rounded-full text-ink-400 hover:bg-ink-100 hover:text-ink-900"
        >
          <X size={15} aria-hidden="true" />
        </button>
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">
          Start here
        </p>
        <h2 className="mt-1 pr-8 font-display text-xl text-ink-900">
          {/* "Invitation (5 × 7 in)" → "Design your invitation" */}
          Design your{" "}
          {template.label.replace(/\s*\(.*\)\s*$/, "").toLowerCase()}
        </h2>
        <div className="mt-4 flex flex-col gap-2">
          {choices.map(({ id, title, hint, Icon, onClick, primary }) => (
            <button
              key={id}
              type="button"
              onClick={onClick}
              className={`flex items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors ${
                primary
                  ? "bg-brand-500 text-white hover:bg-brand-600"
                  : "bg-ink-50 text-ink-900 hover:bg-ink-100"
              }`}
            >
              <span
                className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${primary ? "bg-white/20" : "bg-white"}`}
              >
                <Icon size={18} aria-hidden="true" />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-semibold">{title}</span>
                <span
                  className={`text-xs ${primary ? "text-white/85" : "text-ink-500"}`}
                >
                  {hint}
                </span>
              </span>
            </button>
          ))}
        </div>
        <p className="mt-4 text-xs leading-relaxed text-ink-500">
          Keep your text inside the dashed line so nothing gets trimmed. Not
          sure where to begin?{" "}
          <a
            href={whatsappUrl(
              `Hi Elite Impressions, can you help me design my ${productName}?`,
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-[#178f47] underline"
          >
            <MessageCircle size={12} aria-hidden="true" /> WhatsApp us and
            we&rsquo;ll design it for you
          </a>
          .
        </p>
      </div>
    </div>
  );
}

export default memo(StartHereCard);
