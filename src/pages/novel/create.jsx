import "../../locale/studio";
import { useEffect, useMemo, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import ProtectedRoute from "../../components/auth/protected-route";
import PageMeta from "../../components/common/PageMeta";
import { useGetGenresList } from "../../hooks/genre/useGetGenreList";
import { useCreateWork } from "../../hooks/work/useCreateWork";
import Button from "../../ui/Button";
import Container from "../../ui/Container";
import PageHeader from "../../ui/PageHeader";
import { errorMessage } from "../../ui/error-message";
import { STUDIO_PATH } from "../../ui/layout/nav";
import { coverErrorKey } from "../../utils/cover-image";
import NovelForm from "../work/studio/NovelForm";
import { createFields, emptyValues, fieldIds, novelIssues, serverFieldErrors } from "../work/studio/novel-form.js";
import useCoverState from "../work/studio/useCoverState";
import useLeaveGuard from "../work/studio/useLeaveGuard";
import useNovelForm from "../work/studio/useNovelForm";
import useSingleFlight from "../work/studio/useSingleFlight";

const IDS = fieldIds("create");

// The new novel's page in the studio, where she lands once it is created: its code, asked for ahead of time (the same
// chunk as its route's), so the form isn't left on screen while it downloads.
const prefetchWorkPage = () => import("../work/edit").catch(() => {});

/**
 * A new novel (POST /api/myworks; docs/design/page-inventory.md Phase 5A): its h1 «أنشئ قصتك القادمة», then the novel
 * form: the cover (required: every novel is stored with one), the title, the summary and one to four genres, and
 * «إنشاء الرواية» in the save bar. The rules are checked before anything is sent; the API's refusals go under their
 * fields (a cover it can't use, a title it refuses), else in the banner above the button. Created, she lands on its
 * page in the studio, at its chapters, to write the first one; the form stays locked from then on (React Router waits
 * for that page's code before it changes the screen, and a second press must not make a second novel), and the new
 * novel's page takes the form's place in the history (Back goes to where she came from, not to an empty form). Leaving
 * with anything written asks first.
 */
const CreateNovelForm = () => {
  const { t } = useTranslation();
  const formRef = useRef(null);
  const { data: genres = [] } = useGetGenresList();
  const create = useCreateWork();
  const [submit, submitting] = useSingleFlight();
  const [cover, setCover] = useCoverState();
  const [alert, setAlert] = useState(null);
  // Created: nothing more is sent from this form, even while the new novel's page is still on its way.
  const created = useRef(false);
  const [done, setDone] = useState(false);
  const form = useNovelForm(emptyValues(), { coverRequired: true, hasCover: Boolean(cover), ids: IDS });
  const ready = Object.keys(novelIssues(form.values, { coverRequired: true, hasCover: Boolean(cover) })).length === 0;

  // Once the form could be sent, the new novel's page starts downloading.
  useEffect(() => {
    if (ready) prefetchWorkPage();
  }, [ready]);

  const dirty = useMemo(
    () =>
      Boolean(cover) ||
      form.values.title.trim() !== "" ||
      form.values.summary.trim() !== "" ||
      form.values.genreIds.length > 0,
    [cover, form.values]
  );
  const leave = useLeaveGuard(dirty);

  const onSubmit = (event) => {
    event.preventDefault();
    if (created.current) return;
    setAlert(null);
    if (!form.check()) return;
    prefetchWorkPage();
    submit(async () => {
      if (created.current) return;
      const data = new FormData();
      for (const [name, value] of createFields(form.values)) data.append(name, value);
      data.append("CoverImageUrl", cover.file);
      try {
        const response = await create.mutateAsync(data);
        created.current = true;
        setDone(true);
        toast.success(t("studio.create.created"));
        const workId = response?.novelId || response?.NovelId;
        leave.replaceWith(workId ? `/dashboard/works/${workId}/edit` : STUDIO_PATH, {
          state: workId ? { focusTab: "chapters" } : undefined,
        });
      } catch (error) {
        const coverKey = coverErrorKey(error?.code);
        const fields = serverFieldErrors(error?.details?.validationErrors);
        if (coverKey) fields.cover = t(coverKey);
        else if (error?.code === "InvalidGenres" && errorMessage(error)) fields.genres = errorMessage(error);
        if (!form.showServerErrors(fields)) setAlert(errorMessage(error) ?? t("studio.create.failed"));
      }
    });
  };

  return (
    <Container width="content" className="flex flex-col gap-6 pt-6 lg:gap-8 lg:pt-8">
      <PageHeader
        title={t("workPage.create.hero.title")}
        description={t("studio.create.description")}
        breadcrumbs={[
          { label: t("ui.shell.studio"), href: STUDIO_PATH },
          { label: t("studio.create.breadcrumb") },
        ]}
      />
      <NovelForm
        idPrefix="create"
        formRef={formRef}
        values={form.values}
        onChange={form.change}
        errors={form.errors}
        cover={cover}
        onCover={(next) => {
          setCover(next);
          form.clearError("cover");
        }}
        genres={genres}
        genresFull={form.genresFull}
        disabled={done}
        alert={alert}
        note={t("studio.create.publicNote")}
        onSubmit={onSubmit}
        actions={
          <Button type="submit" icon={Plus} loading={submitting || done} className="w-full sm:w-auto">
            {t("studio.create.submit")}
          </Button>
        }
      />
      {leave.dialog}
    </Container>
  );
};

const CreateNovel = () => {
  const { t } = useTranslation();
  return (
    <>
      <PageMeta title={t("studio.create.metaTitle")} robots="noindex" />
      <ProtectedRoute>
        <CreateNovelForm />
      </ProtectedRoute>
    </>
  );
};

export default CreateNovel;
