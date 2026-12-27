import { memo } from "react";
import Anchor from "../../../ui/Anchor";
import { novelDownloadFaq } from "../../../utils/seo";
import { ANDROID_BETA_PATH } from "../../../utils/android-beta";
import { splitAnswer } from "./novel-page";

/**
 * The question people search about every novel («هل يمكن تحميل رواية … pdf؟») and its honest answer, word for word as
 * the SEO worker shows it (novelDownloadFaq in src/utils/seo.js): the question as an h2, the answer with «تطبيق سرد
 * لأندرويد» linked to /android. `free`: no published chapter is locked.
 */
const DownloadFaq = ({ novel, free }) => {
  const faq = novelDownloadFaq(novel, { free });
  const [before, link, after] = splitAnswer(faq);
  return (
    <section aria-labelledby="novel-download" className="rounded-card bg-surface-container p-4 break-words lg:p-5">
      <h2 id="novel-download" className="text-title-md text-on-surface lg:text-title-lg">
        {faq.question}
      </h2>
      <p className="mt-2 text-body-lg text-on-surface-variant">
        {before}
        {link && (
          <Anchor href={ANDROID_BETA_PATH} className="relative text-accent-text hit-target hover:underline">
            {link}
          </Anchor>
        )}
        {after}
      </p>
    </section>
  );
};

// Re-rendered only when its own props change (the page re-renders as each of its answers arrives).
export default memo(DownloadFaq);
