import { useRef, useState } from "react";
import { ArrowDownToLine, Ban, CircleCheck, CircleX, CreditCard, Hourglass, ReceiptText, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useCancelWithdrawal } from "../../../hooks/wallet/useCancelWithdrawal";
import Button from "../../../ui/Button";
import ChoiceChips from "../../../ui/ChoiceChips";
import ConfirmDialog from "../../../ui/ConfirmDialog";
import EmptyState from "../../../ui/EmptyState";
import ErrorState from "../../../ui/ErrorState";
import Icon from "../../../ui/Icon";
import LoadMore from "../../../ui/LoadMore";
import Pill from "../../../ui/Pill";
import { formatDateTimeInline, formatNumber } from "../../../ui/format";
import { RowsSkeleton } from "./TransactionList";
import { formatMoney, matchesFilter, requestFilters, requestState, shortId } from "./wallet-format";

// The state pills (DS §11.11, Phase 3C): neutral, each with its icon. Pending is an hourglass; done is a check (success
// is an icon and text, never green); refused and cancelled are statuses, not errors.
const STATE_ICONS = { pending: Hourglass, approved: CircleCheck, rejected: CircleX, cancelled: Ban };

/** A request's state as a pill: «قيد المراجعة» (hourglass), «مقبول», «مرفوض», «ملغى», or the API's own word. */
const StatePill = ({ request }) => {
  const { t } = useTranslation();
  const state = requestState(request);
  if (state === "unknown") return <Pill>{request?.status}</Pill>;
  return <Pill icon={STATE_ICONS[state]}>{t(`wallet.states.${state}`)}</Pill>;
};

/**
 * One request: what it was («طلب شحن», «طلب سحب») and how many points, the method, the day and time and its reference
 * («#a1b2c3d4»), as the old table showed them, for support; the money (what she paid for a top-up, what she receives
 * from a withdrawal, in the API's pounds), the reason of a refusal, and its state; a pending withdrawal can be cancelled.
 * The row takes focus (tabIndex -1) after a cancel, when its button is gone.
 */
const RequestRow = ({ request, kind, divider, onCancel, cancelling }) => {
  const { t } = useTranslation();
  const state = requestState(request);
  const points = Number(request.pointsRequested) || 0;
  const method = request.paymentMethod ?? request.withdrawalMethod;
  const money = kind === "recharge" ? request.totalAmountEGP : request.netAmountEGP;
  const facts = [
    method && (t(`wallet.methods.${method}`, { defaultValue: "" }) || method),
    formatDateTimeInline(request.requestedAt),
    t("wallet.money.EGP", { amount: formatMoney(money) }),
  ].filter(Boolean);
  // The member's own cancel has its own state; the API's other reasons are said.
  const reason = state === "rejected" ? request.rejectionReason?.trim() : null;

  return (
    <li data-request={request.id} tabIndex={-1} className="rounded-input">
      {divider && <span aria-hidden="true" className="ms-13 block h-px bg-outline-variant" />}
      <div className="flex items-start gap-3 py-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-container-high">
          <Icon icon={kind === "recharge" ? CreditCard : ArrowDownToLine} size={20} className="text-on-surface-variant" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <span className="text-title-sm text-on-surface">
              {t(`wallet.request.${kind}`)} · <bdi>{formatNumber(points)}</bdi> {t("wallet.pointsUnit", { count: points })}
            </span>
            <StatePill request={request} />
          </div>
          <span className="text-body-sm text-on-surface-variant">{facts.join(" · ")}</span>
          <span className="text-body-sm text-on-surface-variant">
            {t("wallet.request.reference")} <bdi dir="ltr">{shortId(request.id)}</bdi>
          </span>
          {reason && <span className="text-body-sm text-on-surface">{t("wallet.request.reason", { reason })}</span>}
          {kind === "withdraw" && state === "pending" && (
            <div>
              <Button variant="destructive" size="compact" icon={X} disabled={cancelling} onClick={() => onCancel(request)} className="-ms-3">
                {t("wallet.request.cancel")}
              </Button>
            </div>
          )}
        </div>
      </div>
    </li>
  );
};

/**
 * Her top-up or withdrawal requests (GET /api/wallet/recharge or withdraw), newest first, 10 at a time with «عرض المزيد»,
 * filtered by state (الكل، قيد المراجعة، مقبول، مرفوض، and for withdrawals ملغى: the ones she cancelled, which the API
 * keeps as Rejected with cancelledByOwner, so the two are told apart here; `query` asks for the filter's API status). A
 * pending withdrawal can be cancelled (#27: DELETE /api/wallet/withdraw/{id}, confirmed: «إلغاء طلب السحب؟»); the API's
 * Arabic message says a refusal. Once cancelled, the button that opened the confirm is gone: focus goes to the request's
 * row (now «ملغى»), or the next one when the filter took it away, or the history's tab. A skeleton while they load,
 * the failure with a retry, an empty state. `status` and `onStatus` hold the filter.
 */
const RequestList = ({ kind, query, status, onStatus, label }) => {
  const { t } = useTranslation();
  const wrapper = useRef(null);
  // The request she just cancelled and its place in the list, for focus once the confirm closes.
  const cancelled = useRef(null);
  const [cancelling, setCancelling] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const cancel = useCancelWithdrawal();
  const loaded = query.data?.pages.flatMap((page) => page.requests ?? []) ?? [];
  const requests = loaded.filter((request) => matchesFilter(request, status));

  const confirmCancel = async () => {
    if (!cancelling) return;
    try {
      // Resolves once the history and the balance are asked for again (useCancelWithdrawal), so the row has its new
      // state when the confirm closes.
      await cancel.mutateAsync(cancelling.id);
      cancelled.current = { id: cancelling.id, index: requests.findIndex((request) => request.id === cancelling.id) };
      toast.success(t("wallet.request.cancelled"));
    } catch (error) {
      toast.error(error.message);
    } finally {
      setConfirmOpen(false);
    }
  };

  const focusAfterCancel = () => {
    const target = cancelled.current;
    cancelled.current = null;
    if (!target) return null;
    const rows = [...(wrapper.current?.querySelectorAll("li[data-request]") ?? [])];
    const panel = wrapper.current?.closest('[role="tabpanel"]');
    const tab = panel ? document.getElementById(panel.getAttribute("aria-labelledby")) : null;
    return rows.find((row) => row.dataset.request === target.id) ?? rows[Math.min(Math.max(target.index, 0), rows.length - 1)] ?? tab;
  };

  let body;
  const more = (
    <LoadMore
      className="mt-4"
      hasMore={Boolean(query.hasNextPage)}
      loading={query.isFetchingNextPage}
      error={query.isFetchNextPageError ? query.error : null}
      onLoadMore={() => query.fetchNextPage()}
      pagesLoaded={query.data?.pages.length ?? 1}
      loadedCount={requests.length}
    />
  );
  if (query.isPending) body = <RowsSkeleton />;
  else if (query.isError && loaded.length === 0) {
    body = <ErrorState error={query.error} message={t("wallet.historyFailed")} onRetry={() => query.refetch()} retrying={query.isFetching} />;
  } else if (requests.length === 0 && query.hasNextPage) {
    // None of this filter among the pages so far (a «مرفوض» page of her own cancels): the next pages may have some.
    body = more;
  } else if (requests.length === 0) {
    body = status ? (
      <EmptyState icon={ReceiptText} title={t("wallet.filteredEmptyTitle")} description={t("wallet.filteredEmpty")} />
    ) : (
      <EmptyState icon={ReceiptText} title={t(`wallet.${kind}EmptyTitle`)} description={t(`wallet.${kind}Empty`)} />
    );
  } else {
    body = (
      <>
        <ul aria-label={label} className="flex flex-col">
          {requests.map((request, index) => (
            <RequestRow
              key={request.id}
              request={request}
              kind={kind}
              divider={index > 0}
              cancelling={cancel.isPending}
              onCancel={(target) => {
                setCancelling(target);
                setConfirmOpen(true);
              }}
            />
          ))}
        </ul>
        {more}
      </>
    );
  }

  const cancelPoints = Number(cancelling?.pointsRequested) || 0;
  return (
    <div ref={wrapper} className="flex flex-col gap-3">
      <ChoiceChips
        label={t("wallet.filter")}
        value={status ?? "all"}
        onChange={(value) => onStatus(value === "all" ? null : value)}
        layout="scroll"
        options={requestFilters(kind).map((value) => ({ value, label: t(`wallet.filters.${value}`) }))}
      />
      <div>{body}</div>
      {kind === "withdraw" && (
        <ConfirmDialog
          open={confirmOpen}
          onClose={() => setConfirmOpen(false)}
          onConfirm={confirmCancel}
          destructive
          loading={cancel.isPending}
          title={t("wallet.request.cancelTitle")}
          message={
            cancelling
              ? t("wallet.request.cancelMessage", {
                  points: formatNumber(cancelPoints),
                  unit: t("wallet.pointsUnit", { count: cancelPoints }),
                })
              : null
          }
          confirmLabel={t("wallet.request.cancel")}
          cancelLabel={t("wallet.request.keep")}
          returnFocusTo={focusAfterCancel}
        />
      )}
    </div>
  );
};

export default RequestList;
