import "../../locale/wallet";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useGetRechargeHistory } from "../../hooks/wallet/useGetRechargeHistory";
import { useGetTransactionHistory } from "../../hooks/wallet/useGetTransactionHistory";
import { useGetWalletBalance } from "../../hooks/wallet/useGetWalletBalance";
import { useGetWithdrawHistory } from "../../hooks/wallet/useGetWithdrawHistory";
import Tabs from "../../ui/Tabs";
import RechargePointsModal from "./RechargePointsModal";
import WithdrawPointsModal from "./WithdrawPointsModal";
import BalanceCard from "./wallet/BalanceCard";
import RequestList from "./wallet/RequestList";
import TransactionList from "./wallet/TransactionList";
import { apiStatus } from "./wallet/wallet-format";

const HISTORIES = ["transactions", "recharge", "withdraw"];

/**
 * The profile's wallet tab, ?tab=points, the owner's alone (docs/design/page-inventory.md Phase 3C; the app's wallet):
 * the balance card (BalanceCard: the balance as the app writes it, what can be withdrawn, spent and earned, earnings on
 * hold, «شحن النقاط» and «سحب النقاط»), then the history in three in-page tabs: «سجل المعاملات» (every movement of
 * her points, signed), «سجل الشحن» and «سجل السحب» (her requests and their states; a pending withdrawal can be
 * cancelled). Each list pages with «عرض المزيد» and is asked for when its tab is first shown. Top-ups and withdrawals
 * keep the website's flows (RechargePointsModal, WithdrawPointsModal: sheets with steps). Same props as before.
 */
const PointsWallet = () => {
  const { t } = useTranslation();
  const headingId = useId();
  const [history, setHistory] = useState("transactions");
  const [seen, setSeen] = useState({ transactions: true });
  const [rechargeStatus, setRechargeStatus] = useState(null);
  const [withdrawStatus, setWithdrawStatus] = useState(null);
  const [rechargeOpen, setRechargeOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);

  const wallet = useGetWalletBalance();
  const transactions = useGetTransactionHistory({ enabled: Boolean(seen.transactions) });
  const recharges = useGetRechargeHistory({ status: apiStatus(rechargeStatus), enabled: Boolean(seen.recharge) });
  // «ملغى» asks for Rejected too: RequestList tells her own cancels apart.
  const withdrawals = useGetWithdrawHistory({ status: apiStatus(withdrawStatus), enabled: Boolean(seen.withdraw) });

  const showHistory = (value) => {
    setHistory(value);
    setSeen((current) => (current[value] ? current : { ...current, [value]: true }));
  };
  const label = (value) => t(`wallet.tabs.${value}`);

  return (
    <div className="flex flex-col gap-7 pt-4 lg:gap-10">
      <h2 className="sr-only">{t("wallet.heading")}</h2>
      <BalanceCard query={wallet} onRecharge={() => setRechargeOpen(true)} onWithdraw={() => setWithdrawOpen(true)} />

      <section aria-labelledby={headingId} className="flex flex-col gap-3">
        <h2 id={headingId} className="text-title-md text-on-surface lg:text-title-lg">
          {t("wallet.history")}
        </h2>
        <Tabs
          label={t("wallet.history")}
          value={history}
          onChange={showHistory}
          items={HISTORIES.map((value) => ({ value, label: label(value) }))}
        >
          {(value) => (
            <div className="pt-4">
              {value === "transactions" && <TransactionList query={transactions} label={label(value)} />}
              {value === "recharge" && (
                <RequestList kind="recharge" query={recharges} status={rechargeStatus} onStatus={setRechargeStatus} label={label(value)} />
              )}
              {value === "withdraw" && (
                <RequestList kind="withdraw" query={withdrawals} status={withdrawStatus} onStatus={setWithdrawStatus} label={label(value)} />
              )}
            </div>
          )}
        </Tabs>
      </section>

      <RechargePointsModal isOpen={rechargeOpen} onClose={() => setRechargeOpen(false)} />
      <WithdrawPointsModal
        isOpen={withdrawOpen}
        onClose={() => setWithdrawOpen(false)}
        currentBalance={wallet.data?.currentBalance ?? 0}
        withdrawable={wallet.data?.withdrawable}
        pendingEarnings={wallet.data?.pendingEarnings ?? 0}
        nextReleaseAt={wallet.data?.nextReleaseAt ?? null}
      />
    </div>
  );
};

export default PointsWallet;
