import { NotebookPen, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "../../ui/Button";
import EmptyState from "../../ui/EmptyState";

/** A studio without novels: «ابدأ روايتك الأولى», what a novel needs, and «رواية جديدة» (the app's empty studio). */
const WorkEmptyState = () => {
  const { t } = useTranslation();
  return (
    <EmptyState
      icon={NotebookPen}
      titleAs="h2"
      title={t("studio.dashboard.emptyTitle")}
      description={t("studio.dashboard.emptyMessage")}
      action={
        <Button href="/novel/create" size="compact" icon={Plus}>
          {t("studio.dashboard.newNovel")}
        </Button>
      }
    />
  );
};

export default WorkEmptyState;
