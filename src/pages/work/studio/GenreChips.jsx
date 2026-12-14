import { useId } from "react";
import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import Chip from "../../../ui/Chip";
import FieldMessage from "../../../ui/FieldMessage";
import { formatNumber } from "../../../ui/format";
import { translateGenre } from "../../../utils/translate-genre";
import { GENRES_MAX } from "./novel-form.js";

/**
 * The novel's genres as filter chips (the app's ChoiceChips, docs/design/web-design-system.md §11.6): one to four, the
 * count beside the heading («2 من 4»). A chosen chip is inverted with a check; pressing a fifth doesn't pick it and says
 * why under the chips (`full`). A fieldset with its legend, so the chips are read as one question; the first chip is
 * the focus target when the form finds no genre (`firstId`).
 */
const GenreChips = ({ firstId, genres, value, onToggle, error, full = false, disabled = false }) => {
  const { t } = useTranslation();
  const messageId = useId();
  const message = error ?? (full ? t("studio.form.errors.genresFull") : null);

  return (
    <fieldset aria-describedby={messageId} className="flex min-w-0 flex-col gap-3" disabled={disabled}>
      <legend className="contents">
        <span className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="text-title-sm text-on-surface">{t("studio.form.genresTitle")}</span>
          <span className="text-body-sm text-on-surface-variant">
            <bdi>
              {t("studio.form.genresChosen", { count: formatNumber(value.length), max: formatNumber(GENRES_MAX) })}
            </bdi>
          </span>
        </span>
      </legend>
      <div className="flex flex-wrap gap-x-2 gap-y-4 pt-1">
        {genres.map((genre, index) => {
          const selected = value.includes(genre.id);
          return (
            <Chip
              key={genre.id}
              id={index === 0 ? firstId : undefined}
              selected={selected}
              icon={selected ? Check : undefined}
              aria-invalid={index === 0 && error ? "true" : undefined}
              onClick={() => onToggle(genre.id)}
            >
              {translateGenre(genre.name)}
            </Chip>
          );
        })}
      </div>
      <FieldMessage id={messageId} error={message} helper={t("studio.form.genresRule")} />
    </fieldset>
  );
};

export default GenreChips;
