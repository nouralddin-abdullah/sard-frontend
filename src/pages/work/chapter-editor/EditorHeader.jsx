import { CalendarClock, CalendarX2, Copy, EllipsisVertical, Eye, EyeOff, PenLine, RotateCcw, Send, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import Breadcrumbs from "../../../ui/Breadcrumbs";
import Button from "../../../ui/Button";
import IconButton from "../../../ui/IconButton";
import Menu from "../../../ui/Menu";
import MenuItem from "../../../ui/MenuItem";
import MenuSeparator from "../../../ui/MenuSeparator";
import Pill from "../../../ui/Pill";
import { formatDayTime } from "../../../ui/format";
import { STUDIO_PATH } from "../../../ui/layout/nav";
import SaveState from "./SaveState";

const STATUS_ICON = { draft: PenLine, scheduled: CalendarClock, published: Eye };

/**
 * The editor's header (docs/design/page-inventory.md Phase 5B; the app's editor bar): the trail back to the studio
 * and the novel, the page's h1 for screen readers (the title field is the visible heading of the page), the chapter's
 * state (a draft, scheduled with its time, or published) and where her words are, then the actions. One action
 * publishes or saves (primary): «نشر» for a chapter readers don't have yet («نشر الآن» when scheduled), «حفظ التعديلات»
 * for a published one; a draft also has «حفظ المسودة» («حفظ» when scheduled, which keeps its time). «⋮» holds the
 * schedule, unpublishing, going back to the saved copy, copying the text and deleting. Below 640 the actions take the
 * row under the state, full width.
 *
 * `kind` is "draft", "scheduled" or "published"; `saveState` SaveState's; `on.*` the actions; `busy` the intent
 * running ("save", "publish", ...), whose button spins; `moreRef` gets the «⋮» button, `primaryRef` the primary one
 * (focus comes back to them after a dialog).
 */
const EditorHeader = ({
  workTitle,
  workHref,
  chapterLabel,
  isNew,
  kind,
  publishAt,
  saveState,
  busy,
  canRevert,
  on,
  moreRef,
  primaryRef,
}) => {
  const { t } = useTranslation();
  const due = kind === "scheduled" && publishAt && Date.parse(publishAt) <= Date.now();
  const secondary = kind === "published" ? null : kind === "scheduled" ? t("studio.editor.save") : t("studio.editor.saveDraft");
  const primary =
    kind === "published"
      ? { label: t("studio.editor.saveChanges"), intent: "save", run: on.save }
      : { label: kind === "scheduled" ? t("studio.editor.publishNow") : t("studio.editor.publish"), intent: "publish", run: on.publish, icon: Send };

  return (
    <header className="flex flex-col gap-4 pt-6 lg:pt-8">
      <Breadcrumbs
        items={[
          { label: t("ui.shell.studio"), href: STUDIO_PATH },
          { label: workTitle, href: workHref },
          { label: chapterLabel },
        ]}
      />
      <h1 className="sr-only">{isNew ? t("studio.editor.headingNew") : t("studio.editor.heading")}</h1>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
          <Pill icon={STATUS_ICON[kind]}>{t(`studio.editor.status.${kind}`)}</Pill>
          {kind === "scheduled" && publishAt && (
            <span className="text-body-sm text-on-surface-variant">
              {due ? (
                t("studio.editor.publishesSoon")
              ) : (
                <time dateTime={publishAt}>{t("studio.editor.publishesOn", { when: formatDayTime(publishAt) })}</time>
              )}
            </span>
          )}
          <SaveState state={saveState} />
        </div>
        <div className="flex items-center gap-2">
          <Menu
            label={t("studio.editor.more")}
            trigger={(props) => (
              <IconButton
                icon={EllipsisVertical}
                label={t("studio.editor.more")}
                {...props}
                ref={(element) => {
                  props.ref.current = element;
                  if (moreRef) moreRef.current = element;
                }}
              />
            )}
          >
            {kind === "draft" && (
              <MenuItem icon={CalendarClock} onSelect={on.schedule}>
                {t("studio.editor.schedule")}
              </MenuItem>
            )}
            {kind === "scheduled" && (
              <>
                <MenuItem icon={CalendarClock} onSelect={on.schedule}>
                  {t("studio.editor.changeSchedule")}
                </MenuItem>
                <MenuItem icon={CalendarX2} onSelect={on.unschedule}>
                  {t("studio.editor.removeSchedule")}
                </MenuItem>
              </>
            )}
            {kind === "published" && (
              <MenuItem icon={EyeOff} onSelect={on.unpublish}>
                {t("studio.editor.unpublish")}
              </MenuItem>
            )}
            {canRevert && (
              <MenuItem icon={RotateCcw} mirror onSelect={on.revert}>
                {t("studio.editor.revert")}
              </MenuItem>
            )}
            <MenuItem icon={Copy} onSelect={on.copy}>
              {t("studio.editor.copyText")}
            </MenuItem>
            {!isNew && (
              <>
                <MenuSeparator />
                <MenuItem icon={Trash2} destructive onSelect={on.remove}>
                  {t("studio.chapters.delete")}
                </MenuItem>
              </>
            )}
          </Menu>
          {secondary && (
            <Button variant="tonal" size="compact" loading={busy === "save"} onClick={on.save} className="flex-1 sm:flex-none">
              {secondary}
            </Button>
          )}
          <Button
            ref={primaryRef}
            size="compact"
            icon={primary.icon}
            loading={busy === primary.intent}
            onClick={primary.run}
            className="flex-1 sm:flex-none"
          >
            {primary.label}
          </Button>
        </div>
      </div>
    </header>
  );
};

export default EditorHeader;
