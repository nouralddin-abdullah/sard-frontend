import { useTranslation } from "react-i18next";
import Chip from "../../../ui/Chip";
import ChipRow from "../../../ui/ChipRow";
import TextField from "../../../ui/TextField";
import { LIMITS } from "./entry-edit.js";

/**
 * The two sides of a relationship, as the entry pages show them: what this entry is to the other one («سيف بالنسبة إلى
 * سالم: ابن») and what the other one is to it («سالم بالنسبة إلى سيف: أب»), each with a row of common words that fill
 * that field. 100 characters at most each (the API's column). `value` { thisIs, otherIs }, `errors` the same keys;
 * `readOnly` while the save runs (what she would type then would not be sent).
 */
const RelationshipLabels = ({ thisName, otherName, value, onChange, errors = {}, firstRef, readOnly = false }) => {
  const { t } = useTranslation();
  const suggestions = t("wikiEditor.relationships.sheet.suggestions", { returnObjects: true });
  const words = Array.isArray(suggestions) ? suggestions : [];

  const field = (key, label, ref) => (
    <div className="flex flex-col gap-2">
      <TextField
        ref={ref}
        label={label}
        value={value[key]}
        maxLength={LIMITS.label}
        required
        readOnly={readOnly}
        error={errors[key]}
        onChange={(event) => onChange({ ...value, [key]: event.target.value })}
      />
      <ChipRow label={t("wikiEditor.relationships.sheet.suggestionsFor", { field: label })}>
        {words.map((word) => (
          <Chip
            key={word}
            selected={value[key].trim() === word}
            disabled={readOnly}
            onClick={() => onChange({ ...value, [key]: word })}
          >
            {word}
          </Chip>
        ))}
      </ChipRow>
    </div>
  );

  return (
    <div className="flex flex-col gap-5">
      {field("thisIs", t("wikiEditor.relationships.sheet.thisIs", { name: thisName, other: otherName }), firstRef)}
      {field("otherIs", t("wikiEditor.relationships.sheet.otherIs", { name: thisName, other: otherName }))}
    </div>
  );
};

export default RelationshipLabels;
