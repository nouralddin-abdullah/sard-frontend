import { useId } from "react";
import { useTranslation } from "react-i18next";
import Card from "../../../ui/Card";

/**
 * «السمات»: the entry's attributes as a definition list in a card (wiki.js attributeRows): the name in
 * on-surface-variant, the value in on-surface; a list's items each on its own line. Name and value side by side, like an
 * infobox (the name's column 112 wide on a phone, 176 from sm). Values are the author's text, isolated (<bdi>) so a
 * Latin word or a number keeps its place.
 */
const EntryAttributes = ({ rows }) => {
  const { t } = useTranslation();
  const headingId = useId();
  return (
    <Card as="section" aria-labelledby={headingId}>
      <h2 id={headingId} className="mb-2 text-title-md text-on-surface lg:text-title-lg">
        {t("wiki.entry.attributes")}
      </h2>
      <dl className="divide-y divide-outline-variant">
        {rows.map((row, index) => (
          <div
            key={`${index}-${row.label}`}
            className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)] gap-x-4 py-3 last:pb-0 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)]"
          >
            <dt className="break-words pt-0.5 text-body-md text-on-surface-variant">
              <bdi>{row.label}</bdi>
            </dt>
            <dd className="min-w-0 break-words text-body-lg text-on-surface">
              {row.values.length > 1 ? (
                <ul className="flex flex-col gap-1">
                  {row.values.map((value, item) => (
                    <li key={item}>
                      <bdi>{value}</bdi>
                    </li>
                  ))}
                </ul>
              ) : (
                <bdi>{row.values[0]}</bdi>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
};

export default EntryAttributes;
