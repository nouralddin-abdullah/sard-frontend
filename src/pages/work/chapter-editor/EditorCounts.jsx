import { Trans, useTranslation } from "react-i18next";
import { formatNumber } from "../../../ui/format";
import { cx } from "../../../utils/cx";
import { TEXT_MAX, TEXT_WARNING } from "./chapter-draft";

/**
 * Under the text (the app's editor counts, #77): how many words, then the characters a reader sees against the
 * 100,000 limit; from 90,000 how much room is left, past it how much to cut (in the error colour, with the rule above
 * the text it can't be saved). Then the keys that make paragraphs and line breaks. `id` lets the text point at it.
 */
const EditorCounts = ({ id, counts }) => {
  const { t } = useTranslation();
  const { words, characters } = counts;
  const over = characters - TEXT_MAX;
  const left = TEXT_MAX - characters;
  let room;
  if (over > 0) room = t("studio.editor.charactersOver", { count: over, formatted: formatNumber(over) });
  else if (characters >= TEXT_WARNING) room = t("studio.editor.charactersLeft", { count: left, formatted: formatNumber(left) });
  else room = t("studio.editor.charactersOfLimit", { characters: formatNumber(characters), limit: formatNumber(TEXT_MAX) });

  return (
    <div id={id} className="mt-8 flex flex-col gap-1 border-t border-outline-variant pt-4 text-body-sm text-on-surface-variant">
      <p className="flex flex-wrap gap-x-3 gap-y-1">
        <span data-testid="chapter-words" className="font-bold text-on-surface">
          {t("studio.work.words", { count: words, formatted: formatNumber(words) })}
        </span>
        <span aria-hidden="true">·</span>
        <span data-testid="chapter-characters" className={cx(over > 0 ? "font-bold text-error" : characters >= TEXT_WARNING && "font-bold text-on-surface")}>
          {room}
        </span>
      </p>
      <p>
        {/* The keys are left-to-right runs of their own (dir isolates them), so «و» stays before «Shift+Enter». */}
        <Trans
          i18nKey="studio.editor.keysHint"
          components={[<kbd key="enter" dir="ltr" className="font-sans" />, <kbd key="shift" dir="ltr" className="font-sans" />]}
        />
      </p>
    </div>
  );
};

export default EditorCounts;
