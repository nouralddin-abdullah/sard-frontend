import { memo, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { orderedParagraphs } from "./reader";
import ReaderParagraph from "./ReaderParagraph";

/**
 * The chapter's text: its paragraphs in the author's order (ReaderParagraph), or, for a chapter saved before
 * paragraphs existed, its old plain text as it was. `activeId`: the paragraph she tapped (its comment marker shows);
 * `openId`: the paragraph whose comments are open (a soft tone behind it).
 */
const ChapterText = memo(({ chapter, activeId, openId, onComment }) => {
  const { t } = useTranslation();
  const paragraphs = useMemo(() => orderedParagraphs(chapter.paragraphs), [chapter.paragraphs]);

  if (paragraphs.length > 0) {
    return (
      <div className="sard-reading">
        {paragraphs.map((paragraph) => (
          <ReaderParagraph
            key={paragraph.id}
            paragraph={paragraph}
            active={paragraph.id === activeId}
            open={paragraph.id === openId}
            onComment={onComment}
          />
        ))}
      </div>
    );
  }
  if (chapter.content) {
    return <div className="sard-reading whitespace-pre-line">{chapter.content}</div>;
  }
  return <p className="py-12 text-center text-body-lg text-on-surface-variant">{t("reader.empty")}</p>;
});

ChapterText.displayName = "ChapterText";

export default ChapterText;
