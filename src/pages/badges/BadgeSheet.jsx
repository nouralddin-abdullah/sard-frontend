import { useEffect, useRef } from "react";
import { CircleCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import BadgeHead from "../../components/badges/BadgeHead";
import { isEarned, levelWords, progressWords, shownLevel } from "../../components/badges/badge-model";
import FormAlert from "../../components/auth/FormAlert";
import { useWearBadge } from "../../hooks/badges/useBadges";
import Button from "../../ui/Button";
import Icon from "../../ui/Icon";
import ProgressBar from "../../ui/ProgressBar";
import Sheet from "../../ui/Sheet";
import { formatDate } from "../../ui/format";
import LevelChain from "./LevelChain";

/** How far the next level is, in words and as a bar. */
const Way = ({ next, leveled }) => {
  const { t } = useTranslation();
  const words = progressWords(t, next);
  return (
    <div className="flex flex-col gap-2">
      <p className="flex flex-wrap justify-between gap-x-3 text-body-sm text-on-surface-variant">
        {leveled && <span className="text-on-surface">{t("badges.level", { level: next.level })}</span>}
        <span>{words}</span>
      </p>
      <ProgressBar value={next.have} max={next.needed} label={t(leveled ? "badges.one.nextLevel" : "badges.one.way")} valueText={words} />
    </div>
  );
};

/**
 * One badge of hers, large (docs/design/web-design-system.md §11.17): what it was earned for and when, or how to earn it;
 * the chain of its levels (none for a badge of one) and how far the next is; and, once she has it, «اعرضها بجانب اسمي»,
 * or a quiet line saying that it is there.
 */
const BadgeSheet = ({ badge, isWorn, open, onClose }) => {
  const { t } = useTranslation();
  const wear = useWearBadge();
  const line = useRef(null);
  const earned = isEarned(badge);
  const level = shownLevel(badge);
  const leveled = badge.levels.length > 1;

  // The button gives way to the line that says so, and focus goes with it.
  const justWorn = useRef(false);
  useEffect(() => {
    if (!isWorn || !justWorn.current) return;
    justWorn.current = false;
    line.current?.focus();
  }, [isWorn]);

  // Opened again, it says nothing of what failed the last time.
  const { reset } = wear;
  useEffect(() => {
    if (open) reset();
  }, [open, reset]);

  const putOn = () => {
    justWorn.current = true;
    wear.mutate(badge.key, {
      onError: () => {
        justWorn.current = false;
      },
    });
  };

  let footer = null;
  if (earned && isWorn) {
    footer = (
      <p
        ref={line}
        role="status"
        tabIndex={-1}
        className="flex min-h-12 items-center justify-center gap-2 text-body-lg text-on-surface-variant outline-hidden"
      >
        <Icon icon={CircleCheck} size={20} />
        {t("badges.worn.isWorn")}
      </p>
    );
  } else if (earned) {
    footer = (
      <Button loading={wear.isPending} keepFocus onClick={putOn}>
        {t("badges.worn.wear")}
      </Button>
    );
  }

  const lines = earned
    ? [{ text: level.did }, { text: formatDate(level.earnedAt), quiet: true, small: true }]
    : [{ text: badge.next?.hint || level.hint }, { text: badge.description, quiet: true, small: true }];

  return (
    <Sheet open={open} onClose={onClose} size="sm" title={<span className="sr-only">{badge.name}</span>} footer={footer} bodyClassName="-mt-12">
      <div className="flex flex-col gap-5 pb-2">
        <BadgeHead
          image={level.image}
          name={badge.name}
          earned={earned}
          level={earned ? levelWords(t, badge.level, badge.levels.length) : t("badges.notYet")}
          lines={lines}
        />
        {(leveled || badge.next) && (
          <div className="flex flex-col gap-4 rounded-card bg-surface-container p-4">
            {leveled && <LevelChain badge={badge} />}
            {badge.next && <Way next={badge.next} leveled={leveled} />}
          </div>
        )}
        {wear.isError && <FormAlert>{wear.error.message}</FormAlert>}
      </div>
    </Sheet>
  );
};

export default BadgeSheet;
