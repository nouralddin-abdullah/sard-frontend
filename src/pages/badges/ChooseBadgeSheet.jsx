import { useRef, useState } from "react";
import { Ban, Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import FormAlert from "../../components/auth/FormAlert";
import { earnedOf, levelWords, shownLevel, wornOf } from "../../components/badges/badge-model";
import { useWearBadge } from "../../hooks/badges/useBadges";
import BadgePicture from "../../ui/BadgePicture";
import Button from "../../ui/Button";
import Icon from "../../ui/Icon";
import Sheet from "../../ui/Sheet";
import { rovingIndex } from "../../ui/keys";
import { cx } from "../../utils/cx";
import NameCard from "./NameCard";

const NONE = null;

/**
 * Choosing what stands beside her name (docs/design/web-design-system.md §11.17): a preview of the name as others see it,
 * then those she has and «بدون شارة» as one choice (a radio group with roving focus), and «حفظ». A refusal is said here and
 * leaves the choice as it is.
 */
const ChooseBadgeSheet = ({ me, badges, worn, open, onClose }) => {
  const { t } = useTranslation();
  const wear = useWearBadge();
  const wornKey = worn?.key ?? NONE;
  const [chosen, setChosen] = useState(wornKey);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setChosen(wornKey);
      wear.reset();
    }
  }
  const tiles = useRef([]);
  const earned = earnedOf(badges);
  const options = [...earned.map((badge) => badge.key), NONE];
  const chosenBadge = earned.find((badge) => badge.key === chosen);
  const isChanged = chosen !== wornKey;

  const onKeyDown = (event, index) => {
    const next = rovingIndex(event, index, options.length);
    if (next === null) return;
    event.preventDefault();
    setChosen(options[next]);
    tiles.current[next]?.focus();
  };

  const save = () => {
    if (!isChanged) onClose();
    else wear.mutate(chosen, { onSuccess: onClose });
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t("badges.choose.title")}
      closeOnBackdrop={!isChanged}
      dismissible={!wear.isPending}
      initialFocus='[role="radio"][aria-checked="true"]'
      footer={
        <Button loading={wear.isPending} keepFocus onClick={save}>
          {t("badges.choose.save")}
        </Button>
      }
    >
      <div className="flex flex-col gap-4 pt-1 pb-2">
        <NameCard me={me} badge={chosenBadge ? wornOf(chosenBadge) : null} below={t("badges.choose.preview")} />
        <div role="radiogroup" aria-label={t("badges.choose.title")} className="grid grid-cols-3 gap-2 max-[17rem]:grid-cols-2 md:grid-cols-4">
          {options.map((key, index) => {
            const badge = earned[index];
            const selected = key === chosen;
            return (
              <button
                key={key ?? "none"}
                ref={(element) => {
                  tiles.current[index] = element;
                }}
                type="button"
                role="radio"
                aria-checked={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => !wear.isPending && setChosen(key)}
                onKeyDown={(event) => onKeyDown(event, index)}
                className={cx(
                  "relative flex min-w-0 flex-col items-center gap-1 rounded-card border-2 px-1 pt-2 pb-3 text-center state-layer",
                  selected ? "border-accent bg-accent-container" : "border-transparent bg-surface-container"
                )}
              >
                {badge ? (
                  <BadgePicture src={shownLevel(badge).image} className="w-full max-w-24" />
                ) : (
                  <span className="flex aspect-square w-full max-w-24 items-center justify-center text-on-surface-variant">
                    <Icon icon={Ban} size={40} />
                  </span>
                )}
                <span className="line-clamp-2 max-w-full text-title-sm break-words text-on-surface">
                  {badge ? badge.name : t("badges.choose.none")}
                  {badge && levelWords(t, badge.level, badge.levels.length) && (
                    <span className="sr-only">{`، ${levelWords(t, badge.level, badge.levels.length)}`}</span>
                  )}
                </span>
                {selected && (
                  <span aria-hidden="true" className="absolute end-1.5 top-1.5 flex size-5 items-center justify-center rounded-full bg-accent text-on-accent">
                    <Icon icon={Check} size={14} strokeWidth={2.5} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <p className="text-body-sm text-on-surface-variant">{t("badges.choose.hint")}</p>
        {wear.isError && <FormAlert>{wear.error.message}</FormAlert>}
      </div>
    </Sheet>
  );
};

export default ChooseBadgeSheet;
