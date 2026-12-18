import { memo, useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  Cloud,
  CloudOff,
  Eye,
  Loader2,
  MessageCircle,
  Redo2,
  Save,
  ShoppingBag,
  Undo2,
  Zap,
} from "lucide-react";

/**
 * The studio's only header. Three fixed zones that never wrap — an app bar
 * that reflows to two rows is the single strongest "this is a web page"
 * tell, so view controls (zoom/grid/guides/rulers) deliberately live on the
 * canvas instead, and the product picker lives in the inspector.
 *
 * Zones: [brand · back · name · history · save state] [sides] [actions]
 */

// No visual tooltip: the bar is 56px tall, so a tip beneath a button can
// only render below the bar — i.e. onto the canvas. These icons are
// conventional and keep an aria-label plus a native title for the shortcut,
// which the browser renders outside the page entirely.
// On phones and tablets every icon also shows its name underneath, so nobody
// has to guess what an unlabelled icon does.
const IconButton = ({ label, shortcut, onClick, disabled, children }) => (
  <button
    type="button"
    aria-label={label}
    title={shortcut ? `${label} (${shortcut})` : label}
    onClick={onClick}
    disabled={disabled}
    className="flex size-8 shrink-0 items-center justify-center rounded-lg text-ink-600 transition-colors duration-150 hover:bg-ink-100 hover:text-ink-900 disabled:pointer-events-none disabled:opacity-30 max-lg:h-11 max-lg:w-12 max-lg:flex-col max-lg:gap-0.5"
  >
    {children}
    <span
      className="hidden text-[10px] font-medium leading-none max-lg:block"
      aria-hidden="true"
    >
      {label}
    </span>
  </button>
);

/**
 * What has really happened to the design, in words:
 * - signed in: saved to My Designs automatically a few seconds after an edit;
 * - guest: kept on this device only, with a nudge to sign in.
 */
function SaveStatus({
  saveStatus,
  isAuthenticated,
  isDirty,
  draftSavedAt,
  onRetrySave,
  onSignIn,
}) {
  const base =
    "ml-1 hidden shrink-0 items-center gap-1.5 text-[11px] text-ink-500 md:flex";
  if (isAuthenticated) {
    if (saveStatus === "saving") {
      return (
        <span aria-live="polite" className={base}>
          <Loader2 size={13} className="animate-spin" aria-hidden="true" />{" "}
          Saving…
        </span>
      );
    }
    if (saveStatus === "error") {
      return (
        <span aria-live="polite" className={`${base} text-danger-600`}>
          <CloudOff size={13} aria-hidden="true" /> Not saved
          <button
            type="button"
            onClick={onRetrySave}
            className="font-semibold underline"
          >
            Retry
          </button>
        </span>
      );
    }
    if (isDirty) {
      return (
        <span aria-live="polite" className={base}>
          <Cloud size={13} aria-hidden="true" /> Unsaved changes
        </span>
      );
    }
    if (saveStatus === "saved") {
      return (
        <span aria-live="polite" className={base}>
          <Check size={13} className="text-sage-500" aria-hidden="true" /> Saved
          to My Designs
        </span>
      );
    }
    return null;
  }

  if (!isDirty && !draftSavedAt) return null;
  return (
    <span aria-live="polite" className={base}>
      {draftSavedAt ? (
        <>
          {/* The words only on very wide screens: on a 1280px laptop they
              pushed Buy now off the edge and ran under the side switch. */}
          <Check size={13} className="text-sage-500" aria-hidden="true" />
          <span className="hidden 2xl:inline">Saved on this device</span>
        </>
      ) : (
        <>
          <Loader2 size={13} className="animate-spin" aria-hidden="true" />
          <span className="hidden 2xl:inline">Saving on this device…</span>
        </>
      )}
      <button
        type="button"
        onClick={onSignIn}
        title="Sign in with your phone to keep this design"
        className="font-semibold text-brand-600 underline"
      >
        Sign in to keep it
      </button>
    </span>
  );
}

/** Groups are separated by a hairline so related actions read as a set. */
// Phones (<640px) drop the dividers, brand mark and project name: with every
// control at a 44px tap size the bar has no room for them, and a 19px-wide
// name field was unusable anyway. Larger screens keep them.
const Divider = () => (
  <span
    className="mx-1.5 h-5 w-px shrink-0 bg-ink-100 max-sm:hidden"
    aria-hidden="true"
  />
);

function ProjectName({ value, onChange }) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!isEditing) {
      setDraft(value);
    }
  }, [value, isEditing]);

  useEffect(() => {
    if (isEditing) {
      inputRef.current?.select();
    }
  }, [isEditing]);

  const commit = () => {
    const trimmed = draft.trim();
    setIsEditing(false);
    if (trimmed && trimmed !== value) {
      onChange(trimmed.slice(0, 120));
    } else {
      setDraft(value);
    }
  };

  if (isEditing) {
    return (
      <input
        ref={inputRef}
        value={draft}
        aria-label="Project name"
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") commit();
          if (event.key === "Escape") {
            setDraft(value);
            setIsEditing(false);
          }
        }}
        className="w-44 rounded-lg border border-brand-400 bg-white px-2 py-1 text-sm font-medium text-ink-900 outline-none"
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => setIsEditing(true)}
      title="Rename project"
      className="max-w-44 truncate rounded-lg px-2 py-1 text-sm font-medium text-ink-900 transition-colors hover:bg-ink-100 max-sm:hidden 2xl:max-w-60"
    >
      {value}
    </button>
  );
}

function StudioAppBar({
  projectName,
  onProjectNameChange,
  onBack,
  sides,
  activeSideId,
  onSideChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  isDirty,
  isPersisting,
  isExporting,
  onPreview,
  onSave,
  onAddToCart,
  onBuyNow,
  saveStatus,
  isAuthenticated,
  draftSavedAt,
  onSignIn,
  helpUrl,
}) {
  return (
    <div className="relative flex w-full items-center">
      {/* Group 1 — navigation */}
      <IconButton label="Back" onClick={onBack}>
        <ChevronLeft size={17} aria-hidden="true" />
      </IconButton>

      <span
        className="ml-1 mr-2 flex shrink-0 items-center gap-2 max-sm:hidden"
        aria-hidden="true"
      >
        <span className="size-6 shrink-0 rounded-lg bg-gradient-to-br from-brand-400 to-brand-600 shadow-panel" />
        <span className="hidden font-display text-sm text-ink-900 xl:inline">
          Elite Impressions
        </span>
      </span>

      <Divider />

      {/* Group 2 — project */}
      <ProjectName value={projectName} onChange={onProjectNameChange} />
      <SaveStatus
        saveStatus={saveStatus}
        isAuthenticated={isAuthenticated}
        isDirty={isDirty}
        draftSavedAt={draftSavedAt}
        onRetrySave={onSave}
        onSignIn={onSignIn}
      />

      {/* Group 3 — artboard identity, dead centre */}
      {sides.length > 1 && (
        <div
          role="tablist"
          aria-label="Product sides"
          // Only on wide screens; narrower ones get the switch on the canvas.
          className="absolute left-1/2 hidden -translate-x-1/2 rounded-lg bg-ink-100 p-0.5 xl:flex"
        >
          {sides.map((side) => (
            <button
              key={side.id}
              type="button"
              role="tab"
              aria-selected={activeSideId === side.id}
              onClick={() => onSideChange(side.id)}
              className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors duration-150 ${
                activeSideId === side.id
                  ? "bg-white text-ink-900 shadow-panel"
                  : "text-ink-500 hover:text-ink-900"
              }`}
            >
              {side.label}
            </button>
          ))}
        </div>
      )}

      <div className="ml-auto flex items-center">
        {/* Help, always in reach: the studio is where people get stuck. */}
        {helpUrl ? (
          <a
            href={helpUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Need help? Chat with us on WhatsApp"
            title="Need help? WhatsApp us"
            className="mr-1 flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-[#178f47] transition-colors duration-150 hover:bg-[#178f47]/10 max-lg:mr-0 max-lg:h-11 max-lg:w-12 max-lg:flex-col max-lg:justify-center max-lg:gap-0.5 max-lg:px-0 max-lg:text-[10px]"
          >
            <MessageCircle size={15} aria-hidden="true" />
            <span className="leading-none lg:hidden">Help</span>
            <span className="hidden leading-none xl:inline">Need help?</span>
          </a>
        ) : null}
        <Divider />

        {/* Group 4 — history */}
        <IconButton
          label="Undo"
          shortcut="⌘Z"
          onClick={onUndo}
          disabled={!canUndo}
        >
          <Undo2 size={15} aria-hidden="true" />
        </IconButton>
        <IconButton
          label="Redo"
          shortcut="⌘⇧Z"
          onClick={onRedo}
          disabled={!canRedo}
        >
          <Redo2 size={15} aria-hidden="true" />
        </IconButton>

        <Divider />

        {/* Group 5 — output. Three tiers: tertiary / secondary / primary. */}
        <button
          type="button"
          onClick={onSave}
          disabled={isPersisting}
          aria-label="Save"
          className="flex h-8 shrink-0 items-center gap-2 rounded-lg px-2.5 text-xs font-medium text-ink-500 transition-colors duration-150 hover:bg-ink-100 hover:text-ink-900 disabled:opacity-50 max-lg:h-11 max-lg:w-12 max-lg:flex-col max-lg:justify-center max-lg:gap-0.5 max-lg:px-0 max-lg:text-[10px]"
        >
          {isPersisting ? (
            <Loader2 size={14} className="animate-spin" aria-hidden="true" />
          ) : (
            <Save size={14} className="lg:hidden" aria-hidden="true" />
          )}
          <span className="leading-none">Save</span>
        </button>
        <button
          type="button"
          onClick={onPreview}
          aria-label="Preview"
          className="ml-1 flex h-8 shrink-0 items-center gap-2 rounded-lg bg-ink-100 px-3 text-xs font-medium text-ink-800 transition-colors duration-150 hover:bg-ink-200 max-lg:ml-0 max-lg:h-11 max-lg:w-14 max-lg:flex-col max-lg:justify-center max-lg:gap-0.5 max-lg:px-0 max-lg:text-[10px]"
        >
          <Eye size={14} aria-hidden="true" />
          <span className="leading-none">Preview</span>
        </button>
        {/* Below desktop width, Add to cart and Buy now live in the buy bar
            at the bottom (with the price), so the top bar never overflows. */}
        <button
          type="button"
          onClick={onAddToCart}
          disabled={isExporting}
          aria-label={isExporting ? "Preparing your design" : "Add to cart"}
          className="ml-2 flex h-8 shrink-0 items-center gap-2 rounded-lg bg-ink-100 px-3 text-xs font-semibold text-ink-800 transition-colors duration-150 hover:bg-ink-200 disabled:opacity-60 max-lg:hidden"
        >
          {isExporting ? (
            <Loader2 size={13} className="animate-spin" aria-hidden="true" />
          ) : (
            <ShoppingBag size={13} aria-hidden="true" />
          )}
          <span>{isExporting ? "Preparing…" : "Add to cart"}</span>
        </button>
        <button
          type="button"
          onClick={onBuyNow}
          disabled={isExporting}
          className="ml-1 flex h-8 shrink-0 items-center gap-2 rounded-lg bg-brand-500 px-4 text-xs font-semibold text-white shadow-panel transition-all duration-150 hover:bg-brand-600 hover:shadow-raised disabled:opacity-60 disabled:shadow-none max-lg:hidden"
        >
          {isExporting ? (
            <Loader2 size={13} className="animate-spin" aria-hidden="true" />
          ) : (
            <Zap size={13} aria-hidden="true" />
          )}
          Buy now
        </button>
      </div>
    </div>
  );
}

export default memo(StudioAppBar);
