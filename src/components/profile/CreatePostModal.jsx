import { useEffect, useId, useRef, useState } from "react";
import { ArrowLeft, BookOpen, ImagePlus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { usePostLimits } from "../../hooks/app/useAppConfig";
import { useGetReadingHistory } from "../../hooks/novel/useGetReadingHistory";
import { useCreatePost } from "../../hooks/post/useCreatePost";
import { useGetMyReadingLists } from "../../hooks/reading-list/useGetMyReadingLists";
import { useGetLoggedInUser } from "../../hooks/user/useGetLoggedInUser";
import { useGetMyWorks } from "../../hooks/work/useGetMyWorks";
import Avatar from "../../ui/Avatar";
import Button from "../../ui/Button";
import ChoiceChips from "../../ui/ChoiceChips";
import EmptyState from "../../ui/EmptyState";
import ErrorRetryPanel from "../../ui/ErrorRetryPanel";
import Icon from "../../ui/Icon";
import IconButton from "../../ui/IconButton";
import Sheet from "../../ui/Sheet";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import NovelCover from "../../ui/novel/NovelCover";
import { cx } from "../../utils/cx";
import { countCharacters } from "../../utils/text-length";

// A size in megabytes as the API writes it: 5 (5,242,880 bytes), or 1.5.
const megabytes = (bytes) => Math.round((bytes / (1024 * 1024)) * 10) / 10;

// The picture refusals, in the API's words (PostImageType, PostImageTooLarge), checked before uploading.
const IMAGE_TYPE_MESSAGE = "صيغة الصورة غير مدعومة: اختر صورة JPEG أو PNG أو WebP.";
const imageTooLargeMessage = (maxBytes) => `الصورة كبيرة: الحد الأقصى ${megabytes(maxBytes)} ميغابايت.`;

const SOURCES = ["my-novels", "library", "reading-lists"];

/** The novels of one source, as { id, title, coverImageUrl, listName } (the API names them differently in each). */
const novelsOf = (source, { works, library, lists }) => {
  if (source === "my-novels") {
    return (works?.pages ?? []).flatMap((page) =>
      (page.items ?? []).map((work) => ({ id: work.id, title: work.title, coverImageUrl: work.coverImage || work.coverImageUrl }))
    );
  }
  if (source === "library") {
    return (library?.items ?? []).map((item) => ({ id: item.novelId, title: item.title, coverImageUrl: item.coverImageUrl }));
  }
  if (source === "reading-lists") {
    // A list carries its first novels as previewNovels (novelId, title, coverImageUrl).
    const seen = new Set();
    return (lists?.items ?? []).flatMap((list) =>
      (list.previewNovels ?? [])
        .filter((novel) => !seen.has(novel.novelId) && seen.add(novel.novelId))
        .map((novel) => ({ id: novel.novelId, title: novel.title, coverImageUrl: novel.coverImageUrl, listName: list.name }))
    );
  }
  return [];
};

/**
 * Writing a post (#43; docs/design/page-inventory.md Phase 3B: CreatePostModal as a sheet, as the app's composer): a
 * bottom sheet on phones, a dialog from 768, titled «ماذا يدور في ذهنك؟». The words (counted as the API counts them:
 * trimmed, user-perceived characters, against posts.contentMaxLength from GET /api/app/config), a picture (JPEG, PNG or
 * WebP up to posts.imageMaxBytes, refused here before uploading) and a novel (from her works, her library or her
 * reading lists: «إرفاق رواية» swaps the sheet's body for the picker, «رجوع» brings the post back). A post needs words, a
 * picture or a novel. Problems are said under the toolbar (role="alert"); the API's refusal also in a toast, and the
 * post stays as it was. What she wrote stays while the sheet is closed, until it is published; the backdrop doesn't
 * close it once something is written. Same props as before.
 */
const CreatePostModal = ({ isOpen, onClose }) => {
  const { t } = useTranslation();
  const formId = useId();
  const [content, setContent] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [novel, setNovel] = useState(null);
  const [picking, setPicking] = useState(false);
  const [source, setSource] = useState("my-novels");
  // A refused picture, or the API's refusal of the post: shown under the toolbar until the post changes.
  const [error, setError] = useState(null);
  const backRef = useRef(null);
  const attachNovelRef = useRef(null);
  const wasPicking = useRef(picking);

  // The swap takes away the button she pressed: focus goes to «رجوع» in the picker, and back to «إرفاق رواية» after.
  useEffect(() => {
    if (wasPicking.current === picking) return;
    wasPicking.current = picking;
    (picking ? backRef : attachNovelRef).current?.focus();
  }, [picking]);

  const { data: me } = useGetLoggedInUser();
  const { mutateAsync: createPost, isPending: isSubmitting } = useCreatePost();
  // Set before the post is sent: a second press (a double click, Enter twice) can come before «نشر» shows it is busy,
  // and must not publish it twice. Cleared by a refusal, and by the next opening.
  const sending = useRef(false);
  useEffect(() => {
    if (isOpen) sending.current = false;
  }, [isOpen]);
  // The limits the API checks posts against (#43), from /api/app/config.
  const limits = usePostLimits(isOpen);

  // The picker's novels, asked for only when that source is shown.
  const works = useGetMyWorks({ pageSize: 100, enabled: Boolean(isOpen) && picking && source === "my-novels" });
  const library = useGetReadingHistory(1, 100, { enabled: Boolean(isOpen) && picking && source === "library" });
  const lists = useGetMyReadingLists(1, 100, { enabled: Boolean(isOpen) && picking && source === "reading-lists" });
  const sourceQuery = { "my-novels": works, library, "reading-lists": lists }[source];
  const novels = novelsOf(source, { works: works.data, library: library.data, lists: lists.data });

  // The picture's preview lives as long as the chosen file.
  useEffect(() => {
    if (!imageFile) {
      setImagePreview(null);
      return undefined;
    }
    const url = URL.createObjectURL(imageFile);
    setImagePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  // Counted as the API counts it: trimmed, in user-perceived characters (an emoji or a letter with its tashkeel is one).
  const trimmedContent = content.trim();
  const contentLength = countCharacters(trimmedContent);
  const contentTooLong = contentLength > limits.contentMaxLength;
  // A post needs text, a picture or a novel (the API answers PostContentRequired otherwise).
  const hasSomething = trimmedContent.length > 0 || Boolean(imageFile) || Boolean(novel);
  const canSubmit = hasSomething && !contentTooLong && !isSubmitting;

  const handleImage = (event) => {
    const file = event.target.files?.[0];
    // Cleared, so that the same file can be picked again after a refusal or a removal.
    event.target.value = "";
    if (!file) return;
    // Said next to the picker only: toasts would pile up over the buttons on a phone. An empty file is no picture.
    if (!limits.imageTypes.includes(file.type) || file.size === 0) {
      setError(IMAGE_TYPE_MESSAGE);
      return;
    }
    if (file.size > limits.imageMaxBytes) {
      setError(imageTooLargeMessage(limits.imageMaxBytes));
      return;
    }
    setError(null);
    setImageFile(file);
  };

  const chooseNovel = (choice) => {
    setNovel(choice);
    setPicking(false);
    setError(null);
  };

  const submit = async (event) => {
    event?.preventDefault();
    if (!canSubmit || sending.current) return;
    sending.current = true;
    try {
      await createPost({ content: trimmedContent, image: imageFile, novelId: novel?.id ?? null });
      setContent("");
      setImageFile(null);
      setNovel(null);
      setError(null);
      toast.success(t("profile.composer.published"));
      onClose();
    } catch (submitError) {
      // The API's Arabic message (PostContentTooLong, PostImageTooLarge, UploadFailed...), and the post stays as it was.
      sending.current = false;
      setError(submitError.message);
      toast.error(submitError.message);
    }
  };

  const name = me?.displayName?.trim() || me?.userName || "";
  const dirty = Boolean(content.trim() || imageFile || novel);

  const picker = (
    <div className="flex flex-col gap-3 pb-2">
      <div>
        <Button ref={backRef} variant="text" size="compact" icon={ArrowLeft} mirror onClick={() => setPicking(false)} className="-ms-3">
          {t("profile.composer.back")}
        </Button>
      </div>
      <ChoiceChips
        label={t("profile.composer.source")}
        value={source}
        onChange={setSource}
        options={SOURCES.map((value) => ({ value, label: t(`profile.composer.sources.${value}`) }))}
      />
      {sourceQuery.isPending ? (
        <SkeletonRegion className="flex flex-col gap-3 py-2">
          {[0, 1, 2].map((row) => (
            <span key={row} className="flex items-center gap-3">
              <Skeleton variant="cover" className="w-10 shrink-0" />
              <Skeleton variant="text" className="w-1/2 text-title-sm" />
            </span>
          ))}
        </SkeletonRegion>
      ) : sourceQuery.isError && novels.length === 0 ? (
        <ErrorRetryPanel
          error={sourceQuery.error}
          message={t("profile.composer.novelsFailed")}
          onRetry={() => sourceQuery.refetch()}
          retrying={sourceQuery.isFetching}
        />
      ) : novels.length === 0 ? (
        <EmptyState icon={BookOpen} title={t("profile.composer.noNovels")} className="py-6" />
      ) : (
        <ul aria-label={t("profile.composer.chooseNovel")} className="-mx-4 flex flex-col md:-mx-6">
          {novels.map((choice) => (
            <li key={`${choice.id}-${choice.listName ?? ""}`}>
              <button
                type="button"
                onClick={() => chooseNovel(choice)}
                className="relative flex min-h-16 w-full items-center gap-3 px-4 py-2 text-start state-layer md:px-6"
              >
                <NovelCover src={choice.coverImageUrl} title={choice.title} alt="" sizes="40px" rounded="rounded-cover-sm" className="w-10 shrink-0" />
                <span className="flex min-w-0 flex-col">
                  <span className="line-clamp-2 text-title-sm text-on-surface">{choice.title}</span>
                  {choice.listName && (
                    <span className="truncate text-body-sm text-on-surface-variant">
                      {t("profile.composer.inList", { name: choice.listName })}
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  const editor = (
    <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-3 pb-2">
      <p className="-mt-1 text-body-sm text-on-surface-variant">{t("profile.composer.subtitle")}</p>
      <div className="flex gap-3">
        <Avatar src={me?.profilePhoto} name={name} size={40} decorative frame={me?.frame} />
        <textarea
          value={content}
          onChange={(event) => {
            setContent(event.target.value);
            setError(null);
          }}
          dir="auto"
          rows={6}
          placeholder={t("profile.composer.placeholder")}
          aria-label={t("profile.composer.text")}
          aria-invalid={contentTooLong}
          aria-describedby="post-content-count"
          className={cx(
            "field-sizing-content min-h-40 max-h-[50dvh] min-w-0 flex-1 resize-none rounded-input bg-field px-4 py-3 text-body-lg text-on-surface outline-hidden placeholder:text-on-surface-variant focus-visible:inset-ring focus-visible:inset-ring-outline-strong",
            contentTooLong && "inset-ring inset-ring-error"
          )}
        />
      </div>

      {imagePreview && (
        <span className="relative block overflow-hidden rounded-input image-frame">
          <img src={imagePreview} alt={t("profile.composer.imagePreview")} className="block max-h-80 w-full object-cover" />
          <span className="absolute end-2 top-2">
            <IconButton
              icon={X}
              variant="tonal"
              size="compact"
              label={t("profile.composer.removeImage")}
              onClick={() => {
                setImageFile(null);
                setError(null);
              }}
            />
          </span>
        </span>
      )}

      {novel && (
        <div className="flex items-center gap-3 rounded-card bg-surface-container-high p-3">
          <NovelCover src={novel.coverImageUrl} title={novel.title} alt="" sizes="48px" className="w-12 shrink-0" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-label-md text-on-surface-variant">{t("profile.composer.novel")}</span>
            <span className="line-clamp-2 text-title-sm text-on-surface">{novel.title}</span>
          </span>
          <IconButton
            icon={X}
            size="compact"
            label={t("profile.composer.removeNovel")}
            onClick={() => {
              setNovel(null);
              setError(null);
            }}
          />
        </div>
      )}

      {/* The toolbar: the picture and the novel at the start, the count at the end (on the left, in RTL). */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          {/* The types the API takes (JPEG, PNG, WebP); a picture over the size limit is refused before uploading. */}
          <label
            title={t("profile.composer.imageHint", { size: megabytes(limits.imageMaxBytes) })}
            className="relative inline-flex size-12 cursor-pointer items-center justify-center rounded-full text-on-surface state-layer has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-accent lg:size-10"
          >
            <Icon icon={ImagePlus} size={24} />
            <input
              type="file"
              accept={limits.imageTypes.join(",")}
              aria-label={t("profile.composer.attachImage")}
              onChange={handleImage}
              className="sr-only"
            />
          </label>
          <IconButton
            ref={attachNovelRef}
            icon={BookOpen}
            label={t("profile.composer.attachNovel")}
            onClick={() => setPicking(true)}
          />
        </div>
        <span
          id="post-content-count"
          dir="ltr"
          aria-label={t("profile.composer.count", { count: contentLength, max: limits.contentMaxLength })}
          className={cx("shrink-0 text-body-sm tabular-nums", contentTooLong ? "text-error" : "text-on-surface-variant")}
        >
          {contentLength}/{limits.contentMaxLength}
        </span>
      </div>

      {(contentTooLong || error) && (
        <div role="alert" className="flex flex-col gap-1 text-body-sm text-error">
          {contentTooLong && <p>{t("profile.composer.tooLong", { max: limits.contentMaxLength })}</p>}
          {error && <p>{error}</p>}
        </div>
      )}
    </form>
  );

  return (
    <Sheet
      open={Boolean(isOpen)}
      onClose={onClose}
      title={picking ? t("profile.composer.chooseNovel") : t("profile.composer.title")}
      closeOnBackdrop={!dirty && !isSubmitting}
      dismissible={!isSubmitting}
      initialFocus="textarea"
      footer={
        !picking && (
          <Button type="submit" form={formId} disabled={!canSubmit} loading={isSubmitting}>
            {t("profile.composer.publish")}
          </Button>
        )
      }
    >
      {picking ? picker : editor}
    </Sheet>
  );
};

export default CreatePostModal;
