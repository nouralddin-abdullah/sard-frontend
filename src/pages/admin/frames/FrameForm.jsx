import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import FormAlert from "../../../components/auth/FormAlert";
import { useFocusFirstInvalid } from "../../../components/auth/useFocusFirstInvalid";
import { useReadFrame, useSaveFrame, useUploadFramePicture } from "../../../hooks/frames/useAdminFrames";
import { useGetLoggedInUser } from "../../../hooks/user/useGetLoggedInUser";
import Avatar from "../../../ui/Avatar";
import Button from "../../../ui/Button";
import Card from "../../../ui/Card";
import ChoiceChips from "../../../ui/ChoiceChips";
import Switch from "../../../ui/Switch";
import TextField from "../../../ui/TextField";
import PictureUpload from "../PictureUpload";
import Notice from "../badges/Notice";
import SignedOutAlert from "../badges/SignedOutAlert";
import { isSignedOut, isUnsure } from "../badges/badge-rules";
import { isolated } from "../badges/words";
import { picturesOf } from "./frame-pictures";
import {
  LIMITS,
  PICTURE_ACCEPT,
  changedParts,
  draftOf,
  dropDraft,
  emptyDraft,
  frameOf,
  keepDraft,
  pictureProblem,
  problemsOf,
  readDraft,
  refusalOf,
  shelvesOf,
} from "./frame-rules";

const NO_REFUSAL = { fields: {}, message: null };

/** One of the two pictures, over a grey circle where the member's is. */
const FramePictureField = ({ moving, url, photo, ...props }) => {
  const { t } = useTranslation();
  const upload = useUploadFramePicture();
  const label = t(moving ? "admin.frames.picture.moving" : "admin.frames.picture.still");
  const problemOf = (file, size) => {
    const wrong = pictureProblem(file, size, moving);
    if (!wrong) return null;
    const { name, ...values } = wrong;
    return t(`admin.frames.problems.${name}`, values);
  };
  // Only the server can tell whether a file moves.
  const refuse = ({ moves }) => (moves === moving ? null : t(moving ? "admin.frames.problems.isStill" : "admin.frames.problems.isMoving"));
  return (
    <PictureUpload
      label={label}
      actionLabel={(action) => `${label}: ${action}`}
      helper={t(moving ? "admin.frames.picture.movingHint" : "admin.frames.picture.stillHint")}
      picture={
        <span className="flex p-1.5">
          <Avatar src={photo} size={64} decorative isPreview frame={url ? { stillImage: url } : null} />
        </span>
      }
      hasPicture={Boolean(url)}
      accept={PICTURE_ACCEPT}
      upload={upload}
      problemOf={problemOf}
      refuse={refuse}
      {...props}
    />
  );
};

/** The frame round a picture as members will see it: large and moving, and still in a list; on dark and on light. */
const FramePreview = ({ draft, photo }) => {
  const { t } = useTranslation();
  const frame = picturesOf(draft);
  if (!frame) return null;
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {["dark", "light"].map((theme) => (
        <figure key={theme} data-theme={theme} className="m-0 flex min-w-0 flex-col gap-3 rounded-input bg-surface p-3 text-on-surface">
          <figcaption className="text-label-md text-on-surface-variant">
            {t(theme === "dark" ? "admin.badges.picture.previewDark" : "admin.badges.picture.previewLight")}
          </figcaption>
          <span className="flex flex-wrap items-center gap-6 p-3">
            <Avatar src={photo} size={128} decorative isPreview frame={frame} moving />
            <Avatar src={photo} size={40} decorative isPreview frame={frame} />
          </span>
        </figure>
      ))}
    </div>
  );
};

/**
 * A frame's form: a new one, or one that is there (`frame`). What is wrong is under its field, by the page's own rules and
 * then by the server's own words. What is typed is kept for this tab until it is saved, a session that ended included.
 *
 * The server takes a frame whole, so it is read again before it is saved: what somebody else changed meanwhile is said, by
 * name, and only a second «حفظ» puts this form in its place.
 */
const FrameForm = ({ frames, frame, pathname, isSignedOut: isOut }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: me } = useGetLoggedInUser();
  const read = useReadFrame();
  const save = useSaveFrame();
  const form = useRef(null);
  const isNew = frame === null;
  const ownKey = frame?.key ?? null;

  const [kept] = useState(() => readDraft(ownKey));
  const [base, setBase] = useState(kept?.base ?? frame);
  const [empty] = useState(() => emptyDraft(frames));
  const first = useMemo(() => (base ? draftOf(base) : empty), [base, empty]);
  const [draft, setDraft] = useState(kept?.draft ?? first);
  const [isRestored, setIsRestored] = useState(Boolean(kept));
  const [attempt, setAttempt] = useState(0);
  const [refusal, setRefusal] = useState(NO_REFUSAL);
  const [uploads, setUploads] = useState(0);
  const saved = useRef(false);
  const isSaving = read.isPending || save.isPending;

  const isPristine = JSON.stringify(draft) === JSON.stringify(first);
  useEffect(() => {
    if (saved.current) return;
    if (isPristine) dropDraft(ownKey);
    else keepDraft(ownKey, base, draft);
  }, [draft, isPristine, ownKey, base]);

  const startFrom = (from) => {
    setBase(from);
    setDraft(from ? draftOf(from) : empty);
    setIsRestored(false);
    setAttempt(0);
    setRefusal(NO_REFUSAL);
  };
  // Nothing typed yet, and the frame has changed: the form is of the newer one.
  if (frame && base && isPristine && !isSaving && changedParts(base, frame).length > 0) startFrom(frame);

  const isTried = attempt > 0;
  const problems = isTried ? problemsOf(draft, { isNew }) : null;
  useFocusFirstInvalid(form, attempt);
  const said = (field) => (problems?.[field] ? t(`admin.frames.problems.${problems[field]}`) : refusal.fields[field]);

  const change = (values) => {
    setDraft((last) => ({ ...last, ...values }));
    setRefusal(NO_REFUSAL);
  };
  const text = (name) => ({
    label: t(`admin.frames.form.${name}`),
    value: draft[name],
    onChange: (event) => change({ [name]: event.target.value }),
    error: said(name),
    maxLength: LIMITS[name],
    disabled: isSaving,
    autoComplete: "off",
  });
  const picture = (name) => ({
    url: draft[`${name}Url`],
    photo: me?.profilePhoto,
    error: said(name),
    disabled: isSaving,
    onChange: (url) => change({ [name]: url, [`${name}Url`]: url }),
    onBusy: (step) => setUploads((last) => last + step),
  });

  const submit = async (event) => {
    event.preventDefault();
    if (uploads > 0 || isSaving) return;
    setAttempt((last) => last + 1);
    setRefusal(NO_REFUSAL);
    if (problemsOf(draft, { isNew })) return;
    const whole = frameOf(draft);
    // Only a save can have been done though its answer never came: a reading that failed has changed nothing.
    let isSent = false;
    try {
      const stored = isNew ? null : await read.mutateAsync(ownKey);
      const parts = stored ? changedParts(base, stored) : [];
      // What is stored as it is typed here needs no word: her own save, whose answer never came.
      if (parts.length > 0 && changedParts(whole, stored).length > 0) {
        setBase(stored);
        const what = parts.map((part) => t(`admin.frames.parts.${part}`)).join("، ");
        setRefusal({ ...NO_REFUSAL, message: t("admin.frames.form.changed", { parts: what }) });
        return;
      }
      isSent = true;
      await save.mutateAsync({ frame: whole, isNew });
      saved.current = true;
      dropDraft(ownKey);
      toast.success(t("admin.frames.form.saved", { name: isolated(whole.name) }));
      navigate(pathname);
    } catch (error) {
      if (isSignedOut(error)) setRefusal({ ...NO_REFUSAL, isSignedOut: true });
      else if (isSent && isUnsure(error)) setRefusal({ ...NO_REFUSAL, message: t("admin.badges.unsure") });
      else setRefusal(refusalOf(error));
      setAttempt((last) => last + 1);
    }
  };

  const shelves = shelvesOf(frames);
  return (
    <>
      <h1 className="text-headline-sm break-words text-on-surface lg:text-headline-md">
        {frame ? t("admin.badges.form.editTitle", { name: frame.name }) : t("admin.frames.new")}
      </h1>
      <form ref={form} noValidate onSubmit={submit} className="flex flex-col gap-5">
        {isRestored && (
          <Notice
            action={
              <Button variant="link" size="compact" onClick={() => startFrom(frame)}>
                {t("admin.badges.form.discard")}
              </Button>
            }
          >
            {t("admin.badges.form.restored")}
          </Notice>
        )}
        <Card className="flex flex-col gap-5">
          <TextField helper={t("admin.frames.form.nameHint")} {...text("name")} />
          {isNew ? (
            <TextField helper={t("admin.frames.form.keyHint")} dir="ltr" autoCapitalize="none" spellCheck={false} {...text("key")} />
          ) : (
            <p className="text-body-sm text-on-surface-variant">{t("admin.badges.form.keyFixed", { key: isolated(frame.key) })}</p>
          )}
          <TextField showCount helper={t("admin.frames.form.lineHint")} {...text("line")} />
          <div className="flex flex-col gap-3">
            <TextField helper={t("admin.frames.form.shelfHint")} {...text("shelf")} />
            {shelves.length > 0 && (
              <ChoiceChips
                label={t("admin.frames.form.shelves")}
                value={draft.shelf.trim()}
                onChange={(shelf) => !isSaving && change({ shelf })}
                options={shelves.map((value) => ({ value, label: value }))}
              />
            )}
          </div>
          <TextField inputMode="numeric" helper={t("admin.frames.form.orderHint")} {...text("order")} />
        </Card>
        <Card className="flex flex-col gap-4">
          <Switch
            label={t("admin.frames.form.isSold")}
            description={t("admin.frames.form.isSoldHint")}
            checked={draft.isSold}
            disabled={isSaving}
            onChange={(isSold) => change({ isSold })}
          />
          {draft.isSold && <TextField inputMode="numeric" helper={t("admin.frames.form.priceHint")} {...text("price")} maxLength={9} />}
          <Switch
            label={t("admin.frames.form.isOn")}
            description={t("admin.frames.form.isOnHint")}
            checked={draft.isOn}
            disabled={isSaving}
            onChange={(isOn) => change({ isOn })}
          />
        </Card>
        <Card className="flex flex-col gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <FramePictureField moving {...picture("image")} />
            <FramePictureField moving={false} {...picture("stillImage")} />
          </div>
          <FramePreview draft={draft} photo={me?.profilePhoto} />
        </Card>

        {problems && <FormAlert>{t("admin.badges.form.wrong")}</FormAlert>}
        {refusal.message && <FormAlert>{refusal.message}</FormAlert>}
        {(isOut || refusal.isSignedOut) && <SignedOutAlert>{t("admin.badges.signedOut.form")}</SignedOutAlert>}
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button variant="text" href={pathname} onClick={() => dropDraft(ownKey)} className="order-last sm:order-none">
            {t("admin.badges.form.cancel")}
          </Button>
          <Button type="submit" loading={isSaving || uploads > 0} keepFocus>
            {t("admin.badges.form.save")}
          </Button>
        </div>
      </form>
    </>
  );
};

export default FrameForm;
