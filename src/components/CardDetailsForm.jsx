import { useId, useState } from "react";
import { Check } from "lucide-react";
import { CARD_ADD_ONS, CARD_LANGUAGES, getCardDetails, setCardDetails } from "../utils/cardDetails";

const EMPTY = { names: "", date: "", venue: "", language: "", addOns: [], notes: "" };

const inputClass =
  "w-full rounded-xl border border-ink-200 bg-white px-3 py-2.5 text-[0.95rem] text-ink-900 outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20";

/**
 * "Your card details" on a wedding or event card: the names, date, venue and
 * language to print, saved as the customer types and sent with the order. The
 * shop turns them into the WhatsApp proof, so nothing here is final until the
 * customer approves that proof.
 */
function CardDetailsForm({ product }) {
  const id = useId();
  const [details, setDetails] = useState(() => ({ ...EMPTY, ...(getCardDetails(product.id) || {}) }));
  const hasAny = Boolean(details.names || details.date || details.venue || details.language || details.notes);

  const update = (patch) => {
    const next = { ...details, ...patch };
    setDetails(next);
    setCardDetails(product.id, next);
  };

  const toggleAddOn = (addOn) =>
    update({
      addOns: details.addOns.includes(addOn)
        ? details.addOns.filter((entry) => entry !== addOn)
        : [...details.addOns, addOn],
    });

  return (
    <fieldset className="card-details m-0 flex flex-col gap-3 rounded-2xl border border-ink-100 bg-white p-4">
      <legend className="sr-only">Your card details</legend>
      <div className="flex items-baseline justify-between gap-2">
        <p className="m-0 text-base font-semibold text-ink-950">Your card details</p>
        {hasAny ? (
          <span className="flex items-center gap-1 text-xs font-medium text-[#178f47]" aria-live="polite">
            <Check size={13} aria-hidden="true" /> Saved for your proof
          </span>
        ) : (
          <span className="text-xs text-ink-500">You can also send them on WhatsApp</span>
        )}
      </div>

      <label className="flex flex-col gap-1 text-sm font-medium text-ink-700" htmlFor={`${id}-names`}>
        Names on the card
        <input
          id={`${id}-names`}
          className={inputClass}
          value={details.names}
          onChange={(event) => update({ names: event.target.value })}
          placeholder="e.g. Aarav & Diya"
          maxLength={120}
          autoComplete="off"
        />
      </label>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium text-ink-700" htmlFor={`${id}-date`}>
          Date of the function
          <input
            id={`${id}-date`}
            type="date"
            className={inputClass}
            value={details.date}
            onChange={(event) => update({ date: event.target.value })}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-ink-700" htmlFor={`${id}-language`}>
          Card language
          <select
            id={`${id}-language`}
            className={inputClass}
            value={details.language}
            onChange={(event) => update({ language: event.target.value })}
          >
            <option value="">Choose…</option>
            {CARD_LANGUAGES.map((language) => (
              <option key={language} value={language}>
                {language}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="flex flex-col gap-1 text-sm font-medium text-ink-700" htmlFor={`${id}-venue`}>
        Venue
        <input
          id={`${id}-venue`}
          className={inputClass}
          value={details.venue}
          onChange={(event) => update({ venue: event.target.value })}
          placeholder="e.g. Hotel Sunrise, Purnia"
          maxLength={200}
          autoComplete="off"
        />
      </label>

      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-ink-700">Add-ons (priced with your proof)</span>
        {CARD_ADD_ONS.map((addOn) => (
          <label key={addOn} className="flex items-center gap-2 text-sm text-ink-700">
            <input
              type="checkbox"
              className="size-4 accent-[#b8461d]"
              checked={details.addOns.includes(addOn)}
              onChange={() => toggleAddOn(addOn)}
            />
            {addOn}
          </label>
        ))}
      </div>

      <label className="flex flex-col gap-1 text-sm font-medium text-ink-700" htmlFor={`${id}-notes`}>
        Anything else (family names, timings, a blessing line)
        <textarea
          id={`${id}-notes`}
          className={inputClass}
          rows={2}
          style={{ minHeight: 0 }}
          value={details.notes}
          onChange={(event) => update({ notes: event.target.value })}
          maxLength={300}
        />
      </label>
    </fieldset>
  );
}

export default CardDetailsForm;
