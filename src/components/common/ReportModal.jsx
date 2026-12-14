import { useState } from "react";
import { toast } from "sonner";
import AuthRequiredModal from "./AuthRequiredModal";
import { useGetLoggedInUser } from "../../hooks/user/useGetLoggedInUser";
import { REPORT_DETAILS_MAX_LENGTH, REPORT_REASONS, useCreateReport } from "../../hooks/moderation/useCreateReport";
import Button from "../../ui/Button";
import RadioGroup from "../../ui/RadioGroup";
import Sheet from "../../ui/Sheet";
import TextArea from "../../ui/TextArea";

const TITLES = {
  Comment: "الإبلاغ عن تعليق",
  Review: "الإبلاغ عن مراجعة",
  Post: "الإبلاغ عن منشور",
  User: "الإبلاغ عن مستخدم",
  Novel: "الإبلاغ عن رواية",
  ReadingList: "الإبلاغ عن قائمة قراءة",
  GiftMessage: "الإبلاغ عن رسالة هدية",
};

/**
 * The report sheet (docs/design/page-inventory.md §2, Phase 1B: the old dialog on a Sheet): the reasons as radios, the
 * optional details, «إرسال البلاغ». It sends POST /api/reports (useCreateReport) and says how it went with a toast; it
 * doesn't close by the backdrop while a reason is chosen or something is written, nor while it sends.
 */
const ReportDialog = ({ target, open, onClose }) => {
  const [reason, setReason] = useState(null);
  const [details, setDetails] = useState("");
  // A refusal is said in the sheet too: a toast sits under the open sheet's backdrop.
  const [failure, setFailure] = useState(null);
  const { mutateAsync: createReport, isPending } = useCreateReport();
  const dirty = Boolean(reason) || details.trim() !== "";

  const handleSubmit = async (event) => {
    event?.preventDefault();
    if (!reason || isPending) return;
    setFailure(null);
    try {
      const { created } = await createReport({ targetType: target.type, targetId: target.id, reason, details });
      toast.success(created ? "تم إرسال البلاغ، شكراً لك. سيراجعه فريق سرد." : "سبق أن أبلغت عن هذا المحتوى، وبلاغك قيد المراجعة.");
      onClose();
    } catch (error) {
      toast.error(error.message);
      setFailure(error.message);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={TITLES[target.type] || "إبلاغ"}
      closeOnBackdrop={!dirty && !isPending}
      dismissible={!isPending}
      footer={
        <>
          <Button variant="text" onClick={onClose} disabled={isPending}>
            إلغاء
          </Button>
          <Button type="submit" form="report-form" disabled={!reason} loading={isPending}>
            إرسال البلاغ
          </Button>
        </>
      }
    >
      <form id="report-form" onSubmit={handleSubmit} className="flex flex-col gap-4 pb-2">
        <RadioGroup legend="ما سبب البلاغ؟" name="report-reason" value={reason} onChange={setReason} options={REPORT_REASONS} />
        <TextArea
          label="تفاصيل إضافية (اختياري)"
          value={details}
          onChange={(event) => setDetails(event.target.value)}
          maxLength={REPORT_DETAILS_MAX_LENGTH}
          showCount
          rows={3}
          helper="لا يعرف صاحب المحتوى من أبلغ عنه."
        />
        {failure && (
          <p role="alert" className="rounded-input bg-error-container p-3 text-body-md text-on-error-container">
            {failure}
          </p>
        )}
      </form>
    </Sheet>
  );
};

/**
 * Reports a comment, review, post, user, novel, reading list or gift message: target is {type, id} (type as the API
 * names it; a gift message's id is its gift's), or null when closed. Signed-out readers are asked to sign in first.
 * The last target is kept while the sheet closes, so it closes with its animation; each opening starts afresh.
 */
const ReportModal = ({ target, onClose }) => {
  const { data: currentUser } = useGetLoggedInUser();
  const [shown, setShown] = useState({ target: null, opening: 0 });
  if (target && target !== shown.target) setShown({ target, opening: shown.opening + 1 });

  if (!shown.target) return null;
  if (!currentUser?.id) {
    return <AuthRequiredModal isOpen={Boolean(target)} onClose={onClose} action="للإبلاغ عن المحتوى" />;
  }
  return <ReportDialog key={shown.opening} target={shown.target} open={Boolean(target)} onClose={onClose} />;
};

export default ReportModal;
