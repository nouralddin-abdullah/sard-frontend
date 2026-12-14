import { useEffect, useState } from "react";
import { BookOpen, CircleCheck, Heart, Hourglass } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import Button from "../../ui/Button";
import Icon from "../../ui/Icon";
import Sheet from "../../ui/Sheet";
import { formatNumber } from "../../ui/format";

/** Hours, minutes and seconds until the next UTC midnight, when the next early-access chapter becomes free. */
const untilMidnight = () => {
  const now = Date.now();
  const date = new Date(now);
  const next = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1);
  const left = Math.max(0, next - now);
  return {
    hours: Math.floor(left / 3600000),
    minutes: Math.floor((left % 3600000) / 60000),
    seconds: Math.floor((left % 60000) / 1000),
  };
};

const two = (value) => String(value).padStart(2, "0");

/**
 * Subscribe to a novel's early access (docs/design/page-inventory.md Phase 1B: the old dialog on a Sheet, like the
 * app's subscribe sheet): when the next chapter becomes free for everyone, what the subscription gives (the locked
 * chapters now, support for the author), the price, and «اشترك». The same request as before (POST
 * /api/novel/{id}/privilege/subscribe with her token) and the same refreshes after it (chapters, privilege, wallet);
 * it closes two seconds after saying it worked. Same props.
 */
const UnlockPrivilegeModal = ({ isOpen, onClose, privilegeCost, lockedChaptersCount, novelId, onSubscribeSuccess }) => {
  const queryClient = useQueryClient();
  const [timeLeft, setTimeLeft] = useState(untilMidnight);
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [opened, setOpened] = useState(Boolean(isOpen));
  if (isOpen && !opened) setOpened(true);

  useEffect(() => {
    if (!isOpen) return undefined;
    setTimeLeft(untilMidnight());
    const timer = setInterval(() => setTimeLeft(untilMidnight()), 1000);
    return () => clearInterval(timer);
  }, [isOpen]);

  if (!opened) return null;

  const handleSubscribe = async () => {
    if (!novelId) return;
    setIsSubscribing(true);
    setErrorMessage("");
    setSuccessMessage("");
    try {
      const token = Cookies.get(TOKEN_KEY);
      if (!token) {
        setErrorMessage("يجب تسجيل الدخول أولاً");
        return;
      }
      const response = await fetch(`${BASE_URL}/api/novel/${novelId}/privilege/subscribe`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      });
      if (response.ok) {
        setSuccessMessage("تم الاشتراك بنجاح! يمكنك الآن قراءة جميع الفصول المقفلة.");
        // The chapters unlock for her, her subscription shows, and the points left her wallet.
        queryClient.invalidateQueries({ queryKey: ["novel", novelId, "chapters"] });
        queryClient.invalidateQueries({ queryKey: ["novel-privilege", novelId] });
        queryClient.invalidateQueries({ queryKey: ["walletBalance"] });
        setTimeout(() => {
          onSubscribeSuccess?.();
          onClose();
        }, 2000);
      } else {
        const errorData = await response.json().catch(() => ({}));
        setErrorMessage(errorData.message || "فشل الاشتراك. يرجى التحقق من رصيدك والمحاولة مرة أخرى.");
      }
    } catch (error) {
      console.error("Subscribe error:", error);
      setErrorMessage("حدث خطأ أثناء الاشتراك. يرجى المحاولة مرة أخرى.");
    } finally {
      setIsSubscribing(false);
    }
  };

  const cost = Number(privilegeCost) || 0;
  const count = Number(lockedChaptersCount) || 0;

  return (
    <Sheet
      open={Boolean(isOpen)}
      onClose={onClose}
      title="الوصول المبكر"
      size="sm"
      dismissible={!isSubscribing}
      footer={
        <Button onClick={handleSubscribe} loading={isSubscribing} disabled={Boolean(successMessage)} fullWidth>
          {`اشترك مقابل ${formatNumber(cost)} نقطة`}
        </Button>
      }
    >
      <div className="flex flex-col gap-5 pb-2">
        <p className="text-body-lg text-on-surface">لا تنتظر! اشترك مرة واحدة واقرأ الفصول الحصرية فور نشرها، وادعم الكاتب مباشرة.</p>

        <div className="flex items-center gap-3 rounded-card bg-surface-container p-4">
          <Icon icon={Hourglass} size={20} className="text-on-surface-variant" />
          <span className="flex-1 text-body-md text-on-surface-variant">الفصل المجاني التالي خلال</span>
          <bdi
            dir="ltr"
            role="timer"
            aria-label={`${timeLeft.hours} ساعات و${timeLeft.minutes} دقائق`}
            className="text-title-md text-on-surface tabular-nums"
          >
            {`${two(timeLeft.hours)}:${two(timeLeft.minutes)}:${two(timeLeft.seconds)}`}
          </bdi>
        </div>

        <ul className="flex flex-col divide-y divide-outline-variant">
          <li className="flex items-start gap-3 py-3">
            <Icon icon={BookOpen} size={20} className="mt-0.5" />
            <span>
              <span className="block text-title-sm text-on-surface">اقرأ فوراً</span>
              <span className="text-body-md text-on-surface-variant">{`افتح ${formatNumber(count)} فصل إضافي على الفور`}</span>
            </span>
          </li>
          <li className="flex items-start gap-3 py-3">
            <Icon icon={Heart} size={20} className="mt-0.5" />
            <span>
              <span className="block text-title-sm text-on-surface">ادعم الكاتب</span>
              <span className="text-body-md text-on-surface-variant">مساهمتك تساعد الكاتب مباشرة على إنشاء المزيد من المحتوى</span>
            </span>
          </li>
        </ul>

        {errorMessage && (
          <p role="alert" className="rounded-input bg-error-container p-3 text-body-md text-on-error-container">
            {errorMessage}
          </p>
        )}
        {successMessage && (
          <p role="status" className="flex items-center gap-2 rounded-input bg-surface-container p-3 text-body-md text-on-surface">
            <Icon icon={CircleCheck} size={20} />
            {successMessage}
          </p>
        )}
      </div>
    </Sheet>
  );
};

export default UnlockPrivilegeModal;
