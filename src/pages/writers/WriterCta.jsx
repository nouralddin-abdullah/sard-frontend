import { NotebookPen } from "lucide-react";
import { WRITER_CTA } from "../../content/writer-pages";
import Button from "../../ui/Button";
import { cx } from "../../utils/cx";
import { useWriterCta } from "./useWriterCta";
import { WRITER_LOGIN_PATH } from "./writer-cta";

/**
 * The writer pages' call to action: «ابدأ الكتابة الآن» (the page's one primary button) and an optional tonal
 * `secondary` link ({ href, label }), then one line under them: for a guest that the account is free with a sign-in link
 * for those who have one (both come back to the studio), for a member where the button goes. Full width on phones.
 */
const WriterCta = ({ secondary, center = false, className }) => {
  const cta = useWriterCta();
  return (
    <div className={cx("flex w-full flex-col gap-2", center ? "items-center text-center" : "items-start", className)}>
      <div className={cx("flex w-full flex-col gap-3 sm:w-auto sm:flex-row", center && "sm:justify-center")}>
        <Button href={cta.href} onClick={cta.onClick} icon={NotebookPen} className="w-full sm:w-auto">
          {WRITER_CTA.label}
        </Button>
        {secondary && (
          <Button href={secondary.href} variant="tonal" className="w-full sm:w-auto">
            {secondary.label}
          </Button>
        )}
      </div>
      {cta.guest ? (
        <p className={cx("flex flex-wrap items-center gap-x-1 text-body-sm text-on-surface-variant", center && "justify-center")}>
          <span>{WRITER_CTA.guestNote}</span>
          <Button href={WRITER_LOGIN_PATH} onClick={cta.onClick} variant="link" size="compact">
            {WRITER_CTA.signIn}
          </Button>
        </p>
      ) : (
        <p className="py-3 text-body-sm text-on-surface-variant">يفتح «استوديو الكتابة»: رواياتك ومسوداتها وفصولها.</p>
      )}
    </div>
  );
};

export default WriterCta;
