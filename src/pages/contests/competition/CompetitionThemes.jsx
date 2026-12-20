import { useId } from "react";
import { useTranslation } from "react-i18next";
import { formatNumber } from "../../../ui/format";
import Pill from "../../../ui/Pill";

/**
 * «أفكار المسابقة»: the ideas the competition suggests, each a card with its picture (2:3, like a cover, lazy and
 * sized), its number and category, its title (h3) and the idea, then the note that any idea on the theme will do.
 */
const CompetitionThemes = ({ themes, note }) => {
  const { t } = useTranslation();
  const id = useId();
  if (!themes?.length) return null;
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-3 text-title-md text-on-surface lg:text-title-lg">
        {t("contest.themes.title")}
      </h2>
      <ol className="grid gap-3 lg:grid-cols-2 lg:gap-4">
        {themes.map((theme) => (
          <li key={theme.number} className="flex gap-4 rounded-card bg-surface-container p-4 lg:p-5">
            <img
              src={theme.image}
              alt=""
              width={768}
              height={1152}
              loading="lazy"
              decoding="async"
              className="aspect-[2/3] w-24 shrink-0 self-start rounded-cover object-cover image-frame bg-surface-container-highest md:w-28"
            />
            <div className="flex min-w-0 flex-col items-start gap-2">
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-label-md text-on-surface-variant">
                  {t("contest.themes.number", { number: formatNumber(theme.number) })}
                </span>
                <Pill>{theme.category}</Pill>
              </span>
              <h3 className="text-title-md text-on-surface">{theme.title}</h3>
              <p className="text-body-md text-on-surface-variant">{theme.description}</p>
            </div>
          </li>
        ))}
      </ol>
      {note && <p className="mt-4 text-body-sm text-on-surface-variant">{note}</p>}
    </section>
  );
};

export default CompetitionThemes;
