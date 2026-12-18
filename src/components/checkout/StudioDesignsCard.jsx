import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";

function SidePreview({ file, label }) {
  const [url, setUrl] = useState("");

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  return (
    <figure className="m-0 flex flex-col items-center gap-1">
      <span className="flex h-16 w-20 items-center justify-center overflow-hidden rounded-lg border border-ink-100 bg-ink-50">
        {url ? <img src={url} alt="" className="max-h-full max-w-full object-contain" /> : null}
      </span>
      <figcaption className="text-xs text-ink-500">{label}</figcaption>
    </figure>
  );
}

/** Every studio design that will be printed for this order, with each side. */
function StudioDesignsCard({ designs, onRemove, disabled }) {
  if (designs.length === 0) return null;

  return (
    <div className="rounded-2xl border border-ink-100 bg-white p-4 sm:p-5">
      <h3 className="font-display text-lg text-ink-900">Your designs ({designs.length})</h3>
      <p className="mb-3 mt-0.5 text-xs text-ink-500">We print exactly these. They are sent with your order.</p>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {designs.map((design) => {
          const siblings = designs.filter((other) => other.productId === design.productId);
          const isOneOfSeveral = siblings.length > 1;
          const name = isOneOfSeveral
            ? `${design.productName}, design ${siblings.indexOf(design) + 1}`
            : design.productName;
          return (
            <li key={design.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-ink-100 p-3">
              <div className="flex gap-2">
                {design.files.map(({ side, file }) => (
                  <SidePreview key={side} file={file} label={side} />
                ))}
              </div>
              <div className="min-w-0 flex-1 basis-40">
                <p className="text-sm font-medium text-ink-900">{name}</p>
                {isOneOfSeveral ? <p className="text-xs text-ink-500">{design.quantity} of this design</p> : null}
              </div>
              <button
                type="button"
                onClick={() => onRemove(design)}
                disabled={disabled}
                aria-label={`Remove the design for ${name}`}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border-0 bg-transparent px-2 text-sm font-semibold text-ink-600 hover:text-danger-600 disabled:opacity-50"
              >
                <Trash2 size={15} aria-hidden="true" /> Remove
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default StudioDesignsCard;
