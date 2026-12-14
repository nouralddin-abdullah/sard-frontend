import { useState } from "react";
import { toast } from "sonner";
import { useCreateReview } from "../../hooks/novel/useCreateReview";
import Button from "../../ui/Button";
import Sheet from "../../ui/Sheet";
import StarRating from "../../ui/StarRating";
import Switch from "../../ui/Switch";
import TextArea from "../../ui/TextArea";
import { formatScore } from "../../ui/format";

// The four criteria the API scores and averages (POST /api/{novelId}; sard-app docs/api-contract.md §2.10).
const CRITERIA = [
  { key: "writingQualityScore", label: "جودة الكتابة" },
  { key: "updatingStabilityScore", label: "استقرار التحديثات" },
  { key: "characterDevelopmentScore", label: "بناء الشخصيات" },
  { key: "worldBuildingScore", label: "بناء العالم القصصي" },
];
const EMPTY = Object.fromEntries(CRITERIA.map(({ key }) => [key, 0]));

// The text is optional; when written, 5 to 2000 characters (the API's rule).
const CONTENT_MIN = 5;
const CONTENT_MAX = 2000;

/**
 * Review a novel (docs/design/page-inventory.md Phase 1B: the old modal on a Sheet, as the app's review sheet): a star
 * input for each of the four criteria the API averages, the average as she goes, her words (optional), «تحتوي على حرق
 * للأحداث», and «نشر المراجعة» once every criterion has its stars. Same props and the same request as before
 * (useCreateReview); her draft stays if she closes it, and is cleared once published.
 */
const ReviewModal = ({ isOpen, onClose, novelTitle, novelId }) => {
  const { mutate: createReview, isPending, error } = useCreateReview();
  const [scores, setScores] = useState(EMPTY);
  const [text, setText] = useState("");
  const [isSpoiler, setIsSpoiler] = useState(false);
  const [failed, setFailed] = useState(false);
  const [opened, setOpened] = useState(Boolean(isOpen));
  if (isOpen && !opened) setOpened(true);
  if (!opened) return null;

  const content = text.trim();
  const tooShort = content.length > 0 && content.length < CONTENT_MIN;
  const tooLong = content.length > CONTENT_MAX;
  const rated = CRITERIA.every(({ key }) => scores[key] > 0);
  const given = Object.values(scores).filter((score) => score > 0);
  const average = given.length ? given.reduce((sum, score) => sum + score, 0) / given.length : 0;
  const dirty = given.length > 0 || content !== "";

  const submit = () => {
    if (!rated || tooShort || tooLong || isPending) return;
    setFailed(false);
    createReview(
      { novelId, payload: { ...scores, isSpoiler, content: content || null } },
      {
        onSuccess: () => {
          setScores(EMPTY);
          setText("");
          setIsSpoiler(false);
          toast.success("تم نشر مراجعتك");
          onClose();
        },
        onError: () => setFailed(true),
      }
    );
  };

  return (
    <Sheet
      open={Boolean(isOpen)}
      onClose={onClose}
      title="قيّم الرواية"
      closeOnBackdrop={!dirty && !isPending}
      dismissible={!isPending}
      footer={
        <>
          <Button variant="text" onClick={onClose} disabled={isPending}>
            إلغاء
          </Button>
          <Button onClick={submit} disabled={!rated || tooShort || tooLong} loading={isPending}>
            نشر المراجعة
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5 pb-2">
        <div>
          {novelTitle && <p className="text-title-sm text-on-surface">{novelTitle}</p>}
          <p className="text-body-md text-on-surface-variant">قيّم كل معيار من 1 إلى 5 نجوم. كلماتك تصل إلى الكاتب والقرّاء.</p>
        </div>

        <div className="flex items-center gap-4 rounded-card bg-surface-container p-4">
          <span className="text-headline-md text-on-surface tabular-nums">{formatScore(average)}</span>
          <span className="flex flex-col gap-1">
            <span className="text-title-sm text-on-surface">التقييم الكلي</span>
            <StarRating value={average} showScore={false} />
          </span>
        </div>

        <div className="flex flex-col divide-y divide-outline-variant">
          {CRITERIA.map(({ key, label }) => (
            <div key={key} className="flex flex-col gap-1 py-2 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-title-sm text-on-surface">{label}</span>
              <StarRating
                value={scores[key]}
                onChange={(value) => setScores((current) => ({ ...current, [key]: value }))}
                label={label}
                className="-ms-2"
              />
            </div>
          ))}
        </div>

        <TextArea
          label="اكتب رأيك (اختياري)"
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={CONTENT_MAX}
          showCount
          dir="auto"
          error={tooShort ? `اكتب ${CONTENT_MIN} أحرف على الأقل، أو اترك النص فارغًا` : undefined}
          helper="نرجو أن يكون رأيك موضوعيًا وبنّاءً."
          disabled={isPending}
        />

        <Switch label="تحتوي على حرق للأحداث" description="تُخفى مراجعتك حتى يختار القارئ عرضها." checked={isSpoiler} onChange={setIsSpoiler} />

        {!rated && <p className="text-body-sm text-on-surface-variant">قيّم المعايير الأربعة لنشر مراجعتك.</p>}
        {failed && (
          <p role="alert" className="rounded-input bg-error-container p-3 text-body-md text-on-error-container">
            {error?.message && /[؀-ۿ]/.test(error.message)
              ? error.message
              : "حدث خطأ أثناء نشر التقييم. يرجى المحاولة مرة أخرى."}
          </p>
        )}
      </div>
    </Sheet>
  );
};

export default ReviewModal;
