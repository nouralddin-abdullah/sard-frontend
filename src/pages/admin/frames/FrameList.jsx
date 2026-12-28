import { useId, useState } from "react";
import { CircleCheck, CircleUserRound, Gift, Pause, Pencil, Play, Plus, PowerOff, RotateCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useGetLoggedInUser } from "../../../hooks/user/useGetLoggedInUser";
import Avatar from "../../../ui/Avatar";
import Button from "../../../ui/Button";
import Card from "../../../ui/Card";
import EmptyState from "../../../ui/EmptyState";
import Pill from "../../../ui/Pill";
import { formatNumber } from "../../../ui/format";
import Notice from "../badges/Notice";
import { viewHref } from "../badges/badge-rules";
import { membersWords } from "../badges/words";
import GiveFrameSheet from "./GiveFrameSheet";
import { picturesOf } from "./frame-pictures";

/** One frame: its two pictures (the still one, and the moving one when it is asked for), what it is, and what can be done with it. */
const FrameCard = ({ frame, photo, pathname, isPlaying, onPlay, onGive }) => {
  const { t } = useTranslation();
  const headingId = useId();
  const count = (name, number) => t(`admin.frames.${name}`, { count: number, formatted: formatNumber(number) });
  return (
    <Card as="article" aria-labelledby={headingId} className="flex h-full flex-col gap-4">
      <div className="flex flex-wrap items-start gap-4">
        <span className="flex flex-col items-center gap-2">
          <span className="flex p-2">
            <Avatar src={photo} size={76} decorative isPreview frame={picturesOf(frame)} moving={isPlaying} />
          </span>
          <Button
            variant="text"
            size="compact"
            icon={isPlaying ? Pause : Play}
            aria-pressed={isPlaying}
            aria-label={t("admin.frames.actions.playNamed", { name: frame.name })}
            onClick={onPlay}
            className="-my-1"
          >
            {t("admin.frames.actions.play")}
          </Button>
        </span>
        <div className="flex min-w-0 flex-1 basis-36 flex-col gap-0.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id={headingId} className="text-title-md break-words text-on-surface">
              {frame.name}
            </h2>
            <Pill icon={frame.isOn ? CircleCheck : PowerOff}>{t(frame.isOn ? "admin.frames.state.on" : "admin.frames.state.off")}</Pill>
          </div>
          <p className="text-body-sm text-on-surface-variant">{[frame.shelf, frame.price === null ? t("admin.frames.notForSale") : count("points", frame.price)].join(" · ")}</p>
          <p className="text-body-sm break-words text-on-surface-variant">{frame.line}</p>
          <p className="mt-1 text-body-sm text-on-surface">
            {t("admin.frames.has", { members: membersWords(t, frame.members) })}
            {" · "}
            {count("sold", frame.sold)}
          </p>
        </div>
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-x-1 gap-y-2">
        <Button
          href={viewHref(pathname, { name: "edit", key: frame.key })}
          variant="outlined"
          size="compact"
          icon={Pencil}
          aria-label={t("admin.badges.actions.editNamed", { name: frame.name })}
        >
          {t("admin.badges.actions.edit")}
        </Button>
        <Button variant="text" size="compact" icon={Gift} aria-haspopup="dialog" aria-label={t("admin.frames.actions.giveNamed", { name: frame.name })} onClick={onGive}>
          {t("admin.frames.actions.give")}
        </Button>
      </div>
    </Card>
  );
};

/** Every frame as it is stored, in the shop's order. One moves at a time. */
const FrameList = ({ rules, pathname, onRefresh, isRefreshing }) => {
  const { t } = useTranslation();
  const { data: me } = useGetLoggedInUser();
  const [playing, setPlaying] = useState(null);
  // The frame that is given keeps its words while the sheet closes; each opening starts afresh.
  const [giving, setGiving] = useState({ frame: null, open: false, opening: 0 });

  return (
    <>
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h1 className="text-headline-sm text-on-surface lg:text-headline-md">{t("admin.frames.title")}</h1>
          <div className="flex flex-wrap items-center gap-1">
            <Button variant="text" size="compact" icon={RotateCw} loading={isRefreshing} onClick={onRefresh}>
              {t("admin.badges.refresh")}
            </Button>
            <Button href={viewHref(pathname, { name: "new" })} size="compact" icon={Plus}>
              {t("admin.frames.new")}
            </Button>
          </div>
        </div>
        <p className="max-w-text text-body-md text-on-surface-variant">{t("admin.frames.about")}</p>
      </header>
      {!rules.enabled && <Notice title={t("admin.frames.allOff.title")}>{t("admin.frames.allOff.text")}</Notice>}
      {rules.frames.length === 0 ? (
        <EmptyState icon={CircleUserRound} title={t("admin.frames.empty")} />
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {rules.frames.map((frame) => (
            <li key={frame.key} className="min-w-0">
              <FrameCard
                frame={frame}
                photo={me?.profilePhoto}
                pathname={pathname}
                isPlaying={playing === frame.key}
                onPlay={() => setPlaying((last) => (last === frame.key ? null : frame.key))}
                onGive={() => setGiving((last) => ({ frame, open: true, opening: last.opening + 1 }))}
              />
            </li>
          ))}
        </ul>
      )}
      {giving.frame && (
        <GiveFrameSheet
          key={giving.opening}
          frame={giving.frame}
          open={giving.open}
          onClose={() => setGiving((last) => ({ ...last, open: false }))}
        />
      )}
    </>
  );
};

export default FrameList;
