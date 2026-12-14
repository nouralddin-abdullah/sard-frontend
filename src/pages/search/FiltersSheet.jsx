import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "../../ui/Button";
import ChoiceChips from "../../ui/ChoiceChips";
import Chip from "../../ui/Chip";
import Sheet from "../../ui/Sheet";
import { translateGenre } from "../../utils/translate-genre";
import { CHAPTER_RANGES, NO_FILTERS, SORTS, activeCount, toggle } from "./search-filters";

/** One part of the sheet: its title (h3, under the sheet's h2) and its chips, named by it. */
const Group = ({ title, children }) => {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h3 id={id} className="text-title-sm text-on-surface">
        {title}
      </h3>
      {children(id)}
    </section>
  );
};

// Wrapped chips 16 apart between rows, so their 48 touch targets never overlap.
const WRAP = "flex flex-wrap gap-x-2 gap-y-4";

/**
 * «تصفية وترتيب» (the app's filter sheet): the sort as one choice, «مكتملة فقط», the chapter ranges and the genres as
 * filter chips. A bottom sheet on phones, a dialog from 768. The choices are a draft: «عرض النتائج» applies them,
 * closing it any other way leaves the list as it was; «إعادة الضبط» clears the draft. Mounted afresh for each opening
 * (its `key`), so the draft starts from what the list shows.
 */
const FiltersSheet = ({ open, onClose, value, onApply, genres }) => {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(value);
  const update = (patch) => setDraft((current) => ({ ...current, ...patch }));

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t("discover.filters.title")}
      // The draft is unsaved input: a stray click outside doesn't throw it away (§11.9).
      closeOnBackdrop={false}
      footer={
        <>
          <Button variant="text" onClick={() => setDraft(NO_FILTERS)} disabled={activeCount(draft) === 0}>
            {t("discover.filters.reset")}
          </Button>
          <Button variant="primary" onClick={() => onApply(draft)}>
            {t("discover.filters.apply")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-6 pt-2 pb-4">
        <Group title={t("discover.filters.sort")}>
          {(id) => (
            <ChoiceChips
              labelledBy={id}
              options={SORTS.map((sort) => ({ value: sort, label: t(`discover.sort.${sort}`) }))}
              value={draft.sort}
              onChange={(sort) => update({ sort })}
            />
          )}
        </Group>
        <Group title={t("discover.filters.status")}>
          {(id) => (
            <div role="group" aria-labelledby={id} className={WRAP}>
              <Chip selected={draft.completed} onClick={() => update({ completed: !draft.completed })}>
                {t("discover.filters.completedOnly")}
              </Chip>
            </div>
          )}
        </Group>
        <Group title={t("discover.filters.chapters")}>
          {(id) => (
            <div role="group" aria-labelledby={id} className={WRAP}>
              {CHAPTER_RANGES.map((range) => (
                <Chip
                  key={range}
                  selected={draft.chapterRanges.includes(range)}
                  onClick={() => update({ chapterRanges: toggle(draft.chapterRanges, range) })}
                >
                  {t(`discover.chapterRanges.${range}`)}
                </Chip>
              ))}
            </div>
          )}
        </Group>
        <Group title={t("discover.filters.genres")}>
          {(id) => (
            <div role="group" aria-labelledby={id} className={WRAP}>
              {genres.map((genre) => (
                <Chip
                  key={genre.id ?? genre.slug}
                  selected={draft.genres.includes(genre.name)}
                  onClick={() => update({ genres: toggle(draft.genres, genre.name) })}
                >
                  {translateGenre(genre.name)}
                </Chip>
              ))}
            </div>
          )}
        </Group>
      </div>
    </Sheet>
  );
};

export default FiltersSheet;
