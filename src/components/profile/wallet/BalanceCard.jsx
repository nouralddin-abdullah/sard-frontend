import { ArrowDownToLine, CreditCard, Hourglass } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useFramesSwitch } from "../../../hooks/app/useAppConfig";
import Button from "../../../ui/Button";
import Card from "../../../ui/Card";
import ErrorRetryPanel from "../../../ui/ErrorRetryPanel";
import Icon from "../../../ui/Icon";
import Skeleton from "../../../ui/Skeleton";
import SkeletonRegion from "../../../ui/SkeletonRegion";
import { formatDate, formatNumber } from "../../../ui/format";
import { balancePoints, wholePoints } from "./wallet-format";

/** A figure under the balance: its number over its label. */
const Fact = ({ label, value, unit }) => (
  <div className="flex flex-col">
    <dt className="order-2 text-label-md text-on-surface-variant">{label}</dt>
    <dd className="order-1 flex items-baseline gap-1">
      <bdi dir="ltr" className="text-title-md text-on-surface tabular-nums">
        {value}
      </bdi>
      <span className="text-body-sm text-on-surface-variant">{unit}</span>
    </dd>
  </div>
);

/**
 * The wallet's balance (docs/design/page-inventory.md Phase 3C; the app's balance card): «رصيدك» and the balance in
 * large type, written as the app's balancePoints (Western digits; below zero with a true minus sign «−150», left to
 * right, and a line that says why and what it blocks), what points are for (frames too, while there are any), then what can be withdrawn now, what was
 * spent and what was earned, earnings still on hold with the next release date, and the two actions: «شحن النقاط»
 * and «سحب النقاط». A skeleton while it loads; its failure in the card with a retry.
 */
const BalanceCard = ({ query, onRecharge, onWithdraw }) => {
  const { t } = useTranslation();
  const frames = useFramesSwitch();
  const wallet = query.data;
  const unit = (count) => t("wallet.pointsUnit", { count: Math.abs(wholePoints(count)) });

  let content;
  if (wallet) {
    const balance = wholePoints(wallet.currentBalance);
    const withdrawable = typeof wallet.withdrawable === "number" ? wholePoints(wallet.withdrawable) : null;
    const spent = wholePoints(wallet.totalSpent);
    const earned = wholePoints(wallet.totalEarned);
    const pending = wholePoints(wallet.pendingEarnings);
    const release = formatDate(wallet.nextReleaseAt);
    content = (
      <>
        <div className="flex flex-col gap-1">
          <p className="text-label-md text-on-surface-variant">{t("wallet.balance")}</p>
          <p className="flex flex-wrap items-baseline gap-2">
            <bdi dir="ltr" data-balance="" className="text-display-sm text-on-surface tabular-nums">
              {balancePoints(balance)}
            </bdi>
            <span className="text-title-sm text-on-surface-variant">{unit(balance)}</span>
          </p>
          <p className="text-body-sm text-on-surface-variant">{t(frames.on ? "wallet.explainFrames" : "wallet.explain")}</p>
          {balance < 0 && <p className="mt-1 text-body-sm text-on-surface">{t("wallet.negative")}</p>}
        </div>
        <dl className="flex flex-wrap gap-x-8 gap-y-3">
          {withdrawable !== null && <Fact label={t("wallet.withdrawable")} value={formatNumber(withdrawable)} unit={unit(withdrawable)} />}
          <Fact label={t("wallet.spent")} value={formatNumber(spent)} unit={unit(spent)} />
          {earned !== 0 && <Fact label={t("wallet.earned")} value={balancePoints(earned)} unit={unit(earned)} />}
        </dl>
        {pending > 0 && (
          <p className="flex items-start gap-2 text-body-sm text-on-surface">
            <Icon icon={Hourglass} size={16} className="mt-0.5 text-on-surface-variant" />
            <span>
              {t("wallet.pendingEarnings")}: <bdi>{formatNumber(pending)}</bdi> {unit(pending)}
              {release && <>. {t("wallet.nextRelease", { date: release })}</>}
            </span>
          </p>
        )}
      </>
    );
  } else if (query.isError) {
    content = (
      <ErrorRetryPanel
        error={query.error}
        message={t("wallet.loadFailed")}
        onRetry={() => query.refetch()}
        retrying={query.isFetching}
        className="bg-surface-container-high"
      />
    );
  } else {
    content = (
      <SkeletonRegion className="flex flex-col gap-2">
        <Skeleton variant="text" className="w-16 text-label-md" />
        <Skeleton variant="text" className="w-40 text-display-sm" />
        <Skeleton variant="text" className="w-4/5 text-body-sm" />
        <span className="mt-2 flex gap-8">
          <Skeleton className="h-10 w-20 rounded-badge" />
          <Skeleton className="h-10 w-20 rounded-badge" />
        </span>
      </SkeletonRegion>
    );
  }

  return (
    <Card className="flex flex-col gap-5 lg:p-6">
      {content}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button icon={CreditCard} onClick={onRecharge} aria-haspopup="dialog">
          {t("wallet.recharge")}
        </Button>
        <Button variant="outlined" icon={ArrowDownToLine} onClick={onWithdraw} aria-haspopup="dialog" disabled={!wallet}>
          {t("wallet.withdraw")}
        </Button>
      </div>
    </Card>
  );
};

export default BalanceCard;
