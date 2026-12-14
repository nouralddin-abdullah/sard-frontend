import { useId } from "react";
import { useTranslation } from "react-i18next";
import { ChevronRight, FileText, Mail } from "lucide-react";
import { SUPPORT_EMAIL, helpArticlePath } from "../../content/help-articles";
import Anchor from "../../ui/Anchor";
import Button from "../../ui/Button";
import Card from "../../ui/Card";
import Icon from "../../ui/Icon";
import { cx } from "../../utils/cx";

/**
 * One help article as a list row: a real link to /help/article/<id> (48 tall at least), the title, the topic under it
 * when `withTopic` (search results), and a mirrored chevron (it opens another page).
 */
export const ArticleRow = ({ article, withTopic = false }) => (
  <Anchor
    href={helpArticlePath(article.id)}
    className="relative flex min-h-12 items-center gap-3 rounded-input px-2 py-2 state-layer"
  >
    <Icon icon={FileText} size={20} className="text-on-surface-variant" />
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="text-title-sm text-on-surface">{article.title}</span>
      {withTopic && <span className="text-body-sm text-on-surface-variant">{article.topic.title}</span>}
    </span>
    <Icon icon={ChevronRight} size={20} mirror className="text-on-surface-variant" />
  </Anchor>
);

/** Articles as rows with dividers, inside a card (or the card the caller draws). */
export const ArticleList = ({ articles, withTopic = false, className }) => (
  <ul className={cx("flex flex-col divide-y divide-outline-variant", className)}>
    {articles.map((article) => (
      <li key={article.id} className="py-1 first:pt-0 last:pb-0">
        <ArticleRow article={article} withTopic={withTopic} />
      </li>
    ))}
  </ul>
);

/**
 * «لم تجد ما تبحث عنه؟»: where to ask what the articles don't answer, Sard's support address (the privacy policy's
 * contact). A real mailto link, and the address in plain text for those without a mail app.
 */
export const HelpContact = ({ className }) => {
  const { t } = useTranslation();
  const titleId = useId();
  return (
    <Card
      as="section"
      aria-labelledby={titleId}
      padded={false}
      className={cx("flex flex-col items-center gap-3 px-5 py-8 text-center lg:px-8 lg:py-10", className)}
    >
      <span className="flex size-12 items-center justify-center rounded-full bg-surface-container-high">
        <Icon icon={Mail} size={24} className="text-on-surface" />
      </span>
      <h2 id={titleId} className="text-title-lg text-on-surface lg:text-headline-sm">
        {t("info.help.contact.title")}
      </h2>
      <p className="max-w-text text-body-lg text-on-surface-variant">{t("info.help.contact.text")}</p>
      <Button href={`mailto:${SUPPORT_EMAIL}`} icon={Mail} className="mt-2">
        {t("info.help.contact.button")}
      </Button>
      <p className="text-body-sm text-on-surface-variant">
        <bdi dir="ltr">{SUPPORT_EMAIL}</bdi>
      </p>
    </Card>
  );
};
