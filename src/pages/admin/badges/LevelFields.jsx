import { useId } from "react";
import { Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import FormAlert from "../../../components/auth/FormAlert";
import Button from "../../../ui/Button";
import Card from "../../../ui/Card";
import Checkbox from "../../../ui/Checkbox";
import TextField from "../../../ui/TextField";
import { formatNumber } from "../../../ui/format";
import LevelPreview from "./LevelPreview";
import PictureField from "./PictureField";
import { LIMITS, asksForAll, canAskForAll, numberTyped } from "./badge-rules";
import { membersWords } from "./words";

/**
 * One level of the form: what it asks for, its words, and its two pictures with how they look. `stored` is the level as it
 * is now, null for a new one; `said(field)` is what is wrong with a field; `refusal`, what the server said of the level.
 */
const LevelFields = ({ draft, index, stored, unit, said, refusal, disabled, onChange, onRemove, onBusy }) => {
  const { t } = useTranslation();
  const headingId = useId();
  const level = draft.levels[index];
  const number = index + 1;
  const isLast = index === draft.levels.length - 1;
  const isHeld = (stored?.members ?? 0) > 0;
  const isCounted = draft.counter !== null;
  const isAll = asksForAll(draft, index);
  const field = (name) => ({
    value: level[name],
    onChange: (event) => onChange({ [name]: event.target.value }),
    error: said(name),
    disabled,
    autoComplete: "off",
  });

  // What another number than the one that is stored does.
  const needed = numberTyped(level.needed);
  const before = stored?.needed > 0 ? stored.needed : null;
  let neededHint = t("admin.badges.form.neededHint");
  if (before && needed && needed < before) neededHint = t("admin.badges.form.neededLower", { before: formatNumber(before) });
  else if (before && needed && needed > before) neededHint = t("admin.badges.form.neededHigher", { before: formatNumber(before) });

  return (
    <Card role="group" aria-labelledby={headingId} className="flex min-w-0 flex-col gap-5">
      <div>
        <h3 id={headingId} className="text-title-md text-on-surface">
          {t("admin.badges.level", { level: number })}
        </h3>
        {stored && (
          <p className="text-body-sm text-on-surface-variant">{t("admin.badges.form.holders", { members: membersWords(t, stored.members) })}</p>
        )}
      </div>
      {refusal && <FormAlert>{refusal}</FormAlert>}
      {isCounted && (
        <>
          {isLast && canAskForAll(draft.counter) && (
            <Checkbox
              label={t("admin.badges.form.allGenres")}
              description={t("admin.badges.form.allGenresHint")}
              checked={level.all}
              disabled={disabled}
              onChange={(event) => onChange({ all: event.target.checked })}
            />
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {!isAll && <TextField label={t("admin.badges.form.needed")} inputMode="numeric" helper={neededHint} {...field("needed")} />}
            <TextField
              label={t("admin.badges.form.unit")}
              helper={!level.unit && unit ? t("admin.badges.form.unitShared", { unit }) : t("admin.badges.form.unitHint")}
              maxLength={LIMITS.unit}
              {...field("unit")}
            />
          </div>
        </>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label={t("admin.badges.form.did")} helper={t("admin.badges.form.didHint")} maxLength={LIMITS.did} {...field("did")} />
        <TextField label={t("admin.badges.form.hint")} helper={t("admin.badges.form.hintHint")} maxLength={LIMITS.hint} {...field("hint")} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <PictureField
          label={t("admin.badges.picture.large")}
          helper={t("admin.badges.picture.largeHint")}
          level={number}
          url={level.imageUrl}
          error={said("image")}
          disabled={disabled}
          onBusy={onBusy}
          onChange={(url) => onChange({ image: url, imageUrl: url })}
        />
        <PictureField
          label={t("admin.badges.picture.small")}
          helper={t("admin.badges.picture.smallHint")}
          level={number}
          url={level.smallImageUrl}
          error={said("smallImage")}
          disabled={disabled}
          onBusy={onBusy}
          onChange={(url) => onChange({ smallImage: url, smallImageUrl: url })}
        />
      </div>
      {(level.imageUrl || level.smallImageUrl) && <LevelPreview image={level.imageUrl} smallImage={level.smallImageUrl} />}
      {/* Only the last: the levels are told apart by their place, so one taken out between two would change what the next are. */}
      {isLast && number > 1 && (
        <div className="flex flex-wrap items-center gap-x-3">
          <Button variant="destructive" size="compact" icon={Trash2} disabled={disabled || isHeld} onClick={onRemove} className="-ms-3">
            {t("admin.badges.form.removeLevel", { level: number })}
          </Button>
          {isHeld && <p className="text-body-sm text-on-surface-variant">{t("admin.badges.form.levelHeld")}</p>}
        </div>
      )}
    </Card>
  );
};

export default LevelFields;
