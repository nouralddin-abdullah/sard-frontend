import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FileText, Plus, SquarePen, Trash2, Undo2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import AddArticleModal from "../../../components/novel/AddArticleModal";
import { useAddArticle } from "../../../hooks/entity/useAddArticle";
import { useDeleteArticle } from "../../../hooks/entity/useDeleteArticle";
import { useReorderArticles } from "../../../hooks/entity/useReorderArticles";
import { useUpdateArticle } from "../../../hooks/entity/useUpdateArticle";
import Button from "../../../ui/Button";
import ConfirmDialog from "../../../ui/ConfirmDialog";
import Icon from "../../../ui/Icon";
import MenuItem from "../../../ui/MenuItem";
import MenuSeparator from "../../../ui/MenuSeparator";
import { formatNumber } from "../../../ui/format";
import SaveBar from "../../work/studio/SaveBar";
import { mergeOrder, sameOrder } from "../../work/studio/chapter-list.js";
import EditorSection from "./EditorSection";
import ReorderRow from "./ReorderRow";
import { articleExcerpt, nextOrderIndex } from "./entry-edit.js";
import { failureText, withMessage } from "./failure";
import { focusAfterDelete, neighboursOf, readEntry } from "./read-entry";
import useReorderList from "./useReorderList";

/**
 * «المقالات» of the entry editor (docs/design/page-inventory.md Phase 5C): the articles in her order, each opening the
 * article sheet (AddArticleModal) when chosen, with «⋮» to edit or delete it (confirmed, by its title). The order
 * changes by dragging a handle, the handle's arrows, or «لأعلى» / «لأسفل», then waits in a save bar («حفظ الترتيب»,
 * «تراجع»); a list that changed elsewhere meanwhile is read again and her order kept for the articles still there.
 *
 * Writes go through the page's lock (`run`, `busy`): one at a time, one per press. A failed save keeps the sheet open
 * with every word; the page asks before throwing an unsaved article away (and before leaving: `onDirty`).
 */
const ArticlesSection = ({ novelId, entityId, articles, run, busy, onDirty, refetch }) => {
  const { t } = useTranslation();
  const hintId = useId();
  const queryClient = useQueryClient();
  const addButton = useRef(null);
  const deleteTarget = useRef(null);
  const addArticle = useAddArticle();
  const updateArticle = useUpdateArticle();
  const deleteArticle = useDeleteArticle();
  const reorderArticles = useReorderArticles();

  const byId = useMemo(() => new Map(articles.map((article) => [article.id, article])), [articles]);
  const serverOrder = useMemo(() => articles.map((article) => article.id), [articles]);
  const [localOrder, setLocalOrder] = useState(null);
  const order = mergeOrder(localOrder, serverOrder);
  const orderDirty = localOrder !== null && !sameOrder(order, serverOrder);
  const savingOrder = busy === "article-order";
  const titleOf = useCallback(
    (article) => article?.title?.trim() || t("wikiEditor.articles.untitled"),
    [t]
  );

  // The article sheet: one draft at a time, kept (and the sheet mounted) until it is saved or thrown away.
  const [draft, setDraft] = useState(null); // { key, article }
  const [sheetOpen, setSheetOpen] = useState(false);
  const [draftDirty, setDraftDirty] = useState(false);
  const [askDiscard, setAskDiscard] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);

  useEffect(() => onDirty("articleOrder", orderDirty), [onDirty, orderDirty]);
  useEffect(() => onDirty("article", Boolean(draft) && draftDirty), [onDirty, draft, draftDirty]);

  const reorder = useReorderList({
    order,
    onOrderChange: setLocalOrder,
    moved: (id, position, total) =>
      t("wikiEditor.articles.moved", { title: titleOf(byId.get(id)), position: formatNumber(position), total: formatNumber(total) }),
  });

  const openDraft = (article) => {
    if (draft && draftDirty) {
      // Her unsaved article comes back first; another one opens once it is saved or thrown away.
      setSheetOpen(true);
      return;
    }
    setDraft({ key: `${article?.id ?? "new"}-${Date.now()}`, article });
    setDraftDirty(false);
    setSheetOpen(true);
  };

  // The sheet stays mounted (closed) until another article opens, so it closes with its animation and gives the focus back.
  const closeSheet = () => {
    setSheetOpen(false);
    if (draftDirty) setAskDiscard(true);
  };

  /** The article a save just added, from the entry read again (the ids it didn't have before); null when unknown. */
  const findCreated = async ({ before, title, html }, since) => {
    try {
      const fresh = await readEntry(queryClient, novelId, entityId, { since });
      const added = (fresh?.articles ?? []).filter((article) => !before.includes(article.id));
      const match = added.length === 1 ? added[0] : added.find((article) => article.title === title && article.content === html);
      return match ? { id: match.id } : null;
    } catch {
      return null;
    }
  };

  const saveArticle = ({ title, html, changes }, { asNew = false } = {}) =>
    run("article", async () => {
      let target = asNew ? null : (draft?.article ?? null);
      // A new article saved before, whose id the page couldn't learn then: found first, so this save updates it.
      if (!target && !asNew && draft?.created) {
        target = await findCreated(draft.created);
        if (!target) throw withMessage(new Error("unconfirmed"), t("wikiEditor.articles.sheet.unconfirmed"));
      }
      const before = articles.map((article) => article.id);
      const startedAt = Date.now();
      try {
        if (target?.id) {
          await updateArticle.mutateAsync({ novelId, entityId, articleId: target.id, data: changes });
        } else {
          await addArticle.mutateAsync({
            novelId,
            entityId,
            data: { title, content: html, orderIndex: nextOrderIndex(articles) },
          });
        }
      } catch (error) {
        const fallback = t(target?.id ? "wikiEditor.articles.sheet.saveFailed" : "wikiEditor.articles.sheet.addFailed");
        throw withMessage(error, error?.code === "ArticleNotFound" ? t("wikiEditor.articles.sheet.gone") : failureText(t, error, fallback));
      }
      // A new article becomes the draft's article, so a later save (what she typed meanwhile) updates it.
      const saved = target?.id ? target : await findCreated({ before, title, html }, startedAt);
      setDraft((current) =>
        current
          ? {
              ...current,
              article: saved ? { id: saved.id, title, content: html } : current.article,
              created: saved ? null : { before, title, html },
            }
          : current
      );
      toast.success(t(target?.id ? "wikiEditor.articles.sheet.saved" : "wikiEditor.articles.sheet.added"));
      return true;
    });

  const confirmDelete = () =>
    run("article-delete", async () => {
      const article = pendingDelete;
      if (!article) return;
      try {
        await deleteArticle.mutateAsync({ novelId, entityId, articleId: article.id });
      } catch (error) {
        // Already gone (deleted elsewhere): read the entry again, as a delete would have.
        if (error?.code === "ArticleNotFound") {
          await refetch();
          if (deleteTarget.current) deleteTarget.current.gone = true;
          setPendingDelete(null);
          toast.info(t("wikiEditor.articles.alreadyDeleted"));
          return;
        }
        toast.error(failureText(t, error, t("wikiEditor.articles.deleteFailed")));
        return;
      }
      setLocalOrder((current) => (current ? current.filter((id) => id !== article.id) : current));
      if (deleteTarget.current) deleteTarget.current.gone = true;
      setPendingDelete(null);
      toast.success(t("wikiEditor.articles.deleted"));
    });

  const saveOrder = () =>
    run("article-order", async () => {
      const sent = order;
      try {
        await reorderArticles.mutateAsync({ novelId, entityId, orderedArticleIds: sent });
      } catch (error) {
        if (error?.code === "OperationFailed") {
          // An article was added or deleted elsewhere: read them again; her order stays for those still there.
          await refetch();
          toast.info(t("wikiEditor.articles.orderStale"));
          return;
        }
        toast.error(failureText(t, error, t("wikiEditor.articles.orderFailed")));
        return;
      }
      setLocalOrder(null);
      toast.success(t("wikiEditor.articles.orderSaved"));
    });

  const ordered = order.map((id) => byId.get(id)).filter(Boolean);
  const pendingTitle = pendingDelete ? titleOf(pendingDelete) : "";
  const askDelete = (article) => {
    deleteTarget.current = neighboursOf(
      ordered.map((item) => item.id),
      article.id
    );
    setPendingDelete(article);
  };

  return (
    <EditorSection
      id="articles"
      title={t("wikiEditor.articles.title")}
      description={t("wikiEditor.articles.description")}
      unsaved={orderDirty}
      action={
        <Button ref={addButton} variant="tonal" size="compact" icon={Plus} onClick={() => openDraft(null)} className="w-full sm:w-auto">
          {t("wikiEditor.articles.add")}
        </Button>
      }
    >
      {ordered.length === 0 ? (
        <p className="flex items-center gap-3 rounded-card bg-surface-container p-4 text-body-md text-on-surface-variant lg:p-5">
          <Icon icon={FileText} size={20} />
          {t("wikiEditor.articles.empty")}
        </p>
      ) : (
        <>
          {ordered.length > 1 && (
            <p id={hintId} className="text-body-sm text-on-surface-variant">
              {t("wikiEditor.articles.reorderHint")}
            </p>
          )}
          <ol
            ref={reorder.listRef}
            aria-label={t("wikiEditor.articles.list")}
            className="flex flex-col divide-y divide-outline-variant rounded-card bg-surface-container"
          >
            {ordered.map((article, index) => {
              const title = titleOf(article);
              return (
                <ReorderRow
                  key={article.id}
                  id={article.id}
                  index={index}
                  count={ordered.length}
                  reorder={reorder}
                  hintId={hintId}
                  disabled={savingOrder}
                  dragging={reorder.drag.dragging === index}
                  style={reorder.drag.styleOf(index)}
                  names={{
                    handle: t("wikiEditor.articles.handle", { title }),
                    up: t("wikiEditor.articles.upLabel", { title }),
                    down: t("wikiEditor.articles.downLabel", { title }),
                    actions: t("wikiEditor.articles.actions", { title }),
                  }}
                  menu={
                    <>
                      <MenuItem icon={SquarePen} onSelect={() => openDraft(article)}>
                        {t("wikiEditor.articles.edit")}
                      </MenuItem>
                      <MenuSeparator />
                      <MenuItem icon={Trash2} destructive onSelect={() => askDelete(article)}>
                        {t("wikiEditor.articles.delete")}
                      </MenuItem>
                    </>
                  }
                >
                  <button
                    type="button"
                    data-row-focus={article.id}
                    onClick={() => openDraft(article)}
                    aria-label={t("wikiEditor.articles.open", { title })}
                    className="line-clamp-2 text-start text-title-sm text-on-surface before:absolute before:inset-0"
                  >
                    <span dir="auto">{title}</span>
                  </button>
                  <p className="line-clamp-2 break-words text-body-sm text-on-surface-variant">{articleExcerpt(article.content)}</p>
                </ReorderRow>
              );
            })}
          </ol>
          {orderDirty && (
            <SaveBar note={t("wikiEditor.articles.orderChanged")}>
              <Button loading={savingOrder} disabled={Boolean(busy) && !savingOrder} onClick={saveOrder} className="w-full sm:w-auto">
                {t("wikiEditor.articles.saveOrder")}
              </Button>
              <Button variant="text" icon={Undo2} mirror onClick={() => setLocalOrder(null)} disabled={savingOrder} className="w-full sm:w-auto">
                {t("wikiEditor.undo")}
              </Button>
            </SaveBar>
          )}
        </>
      )}
      <p aria-live="polite" className="sr-only">
        {reorder.announcement}
      </p>

      {draft && (
        <AddArticleModal
          key={draft.key}
          open={sheetOpen}
          onClose={closeSheet}
          onDone={() => setSheetOpen(false)}
          article={draft.article}
          onSave={saveArticle}
          saving={busy === "article"}
          blocked={Boolean(busy)}
          onDirtyChange={setDraftDirty}
        />
      )}
      <ConfirmDialog
        open={askDiscard}
        onClose={() => {
          setAskDiscard(false);
          setSheetOpen(true);
        }}
        onConfirm={() => {
          setAskDiscard(false);
          setDraft(null);
          setDraftDirty(false);
        }}
        destructive
        title={t("wikiEditor.articles.sheet.discardTitle")}
        message={t("wikiEditor.articles.sheet.discardMessage")}
        confirmLabel={t("wikiEditor.articles.sheet.discard")}
        cancelLabel={t("wikiEditor.articles.sheet.keep")}
      />
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
        destructive
        loading={busy === "article-delete"}
        returnFocusTo={focusAfterDelete(deleteTarget, () => addButton.current)}
        title={t("wikiEditor.articles.deleteTitle", { title: pendingTitle })}
        message={t("wikiEditor.articles.deleteMessage")}
        confirmLabel={t("wikiEditor.articles.deleteConfirm")}
      />
    </EditorSection>
  );
};

export default ArticlesSection;
