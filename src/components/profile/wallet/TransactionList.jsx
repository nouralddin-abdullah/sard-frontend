import { CalendarClock, CircleUserRound, Coins, Gift, RotateCw, Sparkles, Wallet } from "lucide-react";
import { useTranslation } from "react-i18next";
import Anchor from "../../../ui/Anchor";
import EmptyState from "../../../ui/EmptyState";
import ErrorState from "../../../ui/ErrorState";
import Icon from "../../../ui/Icon";
import LoadMore from "../../../ui/LoadMore";
import Skeleton from "../../../ui/Skeleton";
import SkeletonRegion from "../../../ui/SkeletonRegion";
import { formatDateTimeInline, formatNumber } from "../../../ui/format";
import { arabicMessage } from "../../../utils/api-error";
import { shortId, signedPoints, transactionKind, wholePoints } from "./wallet-format";

// The icon of each kind of movement (the app's TransactionTile).
const ICONS = {
  giftSent: Gift,
  giftReceived: Gift,
  earlyAccess: Sparkles,
  earlyAccessRevenue: Sparkles,
  withdrawal: Wallet,
  balanceForfeited: Wallet,
  refund: RotateCw,
  playRefund: RotateCw,
  earningReversed: RotateCw,
  earningReturned: RotateCw,
  framePurchase: CircleUserRound,
};

/** Rows shaped like the list while it loads: a round icon, two lines, the amount at the end. */
export const RowsSkeleton = ({ count = 4 }) => (
  <SkeletonRegion className="flex flex-col">
    {Array.from({ length: count }, (_, index) => (
      <span key={index} className="flex items-center gap-3 py-3">
        <Skeleton variant="avatar" className="size-10 shrink-0" />
        <span className="flex flex-1 flex-col gap-1">
          <Skeleton variant="text" className="w-1/2 text-title-sm" />
          <Skeleton variant="text" className="w-2/3 text-body-sm" />
        </span>
        <Skeleton variant="text" className="w-14 text-title-sm" />
      </span>
    ))}
  </SkeletonRegion>
);

/**
 * One movement (the app's TransactionTile): what it was (in Arabic, from its type), the gift and the novel when known
 * (the novel a link to it), the API's Arabic sentence for an older entry without them, the day and time and its
 * reference («#a1b2c3d4», as the old table showed them, for support), and the amount with its sign in front («+100»,
 * «−250», left to right). Monochrome: the sign says credit or debit, never a colour.
 */
const TransactionRow = ({ item, divider }) => {
  const { t } = useTranslation();
  const amount = wholePoints(item.amount);
  const kind = transactionKind(item.type, amount);
  const hasGift = Boolean(item.giftId || item.giftNameAr);
  const structured = hasGift || Boolean(item.novelTitle);
  // Of a frame's «شراء إطار «قطة المكتبة»», which says its kind again, the name alone.
  const said = structured ? null : arabicMessage(item.description);
  const description = kind === "framePurchase" ? (said?.match(/«.+»/)?.[0] ?? said) : said;
  const date = formatDateTimeInline(item.createdAt);
  const reference = shortId(item.id);
  const facts = [
    hasGift &&
      t("wallet.gift", {
        name: item.giftNameAr || t("wallet.giftFallback"),
        count: Number(item.giftCount) || 1,
        formatted: formatNumber(Number(item.giftCount) || 1),
      }),
    item.novelTitle && (
      <bdi key="novel">
        {item.novelSlug ? (
          <Anchor href={`/novel/${encodeURIComponent(item.novelSlug)}`} className="relative text-on-surface hit-target hover:underline">
            {item.novelTitle}
          </Anchor>
        ) : (
          item.novelTitle
        )}
      </bdi>
    ),
    description,
    date,
    reference && (
      <span key="reference">
        <span className="sr-only">{t("wallet.transactionReference")} </span>
        <bdi dir="ltr">{reference}</bdi>
      </span>
    ),
  ].filter(Boolean);

  return (
    <li>
      {divider && <span aria-hidden="true" className="ms-13 block h-px bg-outline-variant" />}
      <div className="flex items-center gap-3 py-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-container-high">
          <Icon icon={ICONS[kind] ?? Coins} size={20} className="text-on-surface-variant" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-title-sm text-on-surface">{t(`wallet.kinds.${kind}`)}</span>
          {facts.length > 0 && (
            <span className="text-body-sm text-on-surface-variant">
              {facts.map((fact, index) => (
                <span key={index}>
                  {index > 0 && " · "}
                  {fact}
                </span>
              ))}
            </span>
          )}
        </span>
        <span className="shrink-0 text-end">
          <bdi dir="ltr" className="text-title-sm text-on-surface tabular-nums">
            {signedPoints(amount)}
          </bdi>
          <span className="sr-only"> {t("wallet.pointsUnit", { count: Math.abs(amount) })}</span>
        </span>
      </div>
    </li>
  );
};

/**
 * Her points' movements, newest first (GET /api/wallet/transactions), 20 at a time with «عرض المزيد»: a skeleton while
 * they load, the failure with a retry (never an empty history for a failure), an empty state.
 */
const TransactionList = ({ query, label }) => {
  const { t } = useTranslation();
  const items = query.data?.pages.flatMap((page) => page.transactions ?? []) ?? [];
  if (query.isPending) return <RowsSkeleton />;
  if (query.isError && items.length === 0) {
    return <ErrorState error={query.error} message={t("wallet.historyFailed")} onRetry={() => query.refetch()} retrying={query.isFetching} />;
  }
  if (items.length === 0) {
    return <EmptyState icon={CalendarClock} title={t("wallet.transactionsEmptyTitle")} description={t("wallet.transactionsEmpty")} />;
  }
  return (
    <>
      <ul aria-label={label} className="flex flex-col">
        {items.map((item, index) => (
          <TransactionRow key={item.id} item={item} divider={index > 0} />
        ))}
      </ul>
      <LoadMore
        className="mt-4"
        hasMore={Boolean(query.hasNextPage)}
        loading={query.isFetchingNextPage}
        error={query.isFetchNextPageError ? query.error : null}
        onLoadMore={() => query.fetchNextPage()}
        pagesLoaded={query.data?.pages.length ?? 1}
        loadedCount={items.length}
      />
    </>
  );
};

export default TransactionList;
