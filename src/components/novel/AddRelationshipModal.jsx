import { useEffect, useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { fetchEntities } from "../../hooks/entity/useGetEntities";
import { useSearchEntities } from "../../hooks/entity/useSearchEntities";
import RelationshipLabels from "../../pages/novel/wiki-edit/RelationshipLabels";
import { cleanValue, relationshipCandidates } from "../../pages/novel/wiki-edit/entry-edit.js";
import { sameId } from "../../pages/novel/wiki/wiki";
import Avatar from "../../ui/Avatar";
import Button from "../../ui/Button";
import ErrorRetryPanel from "../../ui/ErrorRetryPanel";
import Icon from "../../ui/Icon";
import Sheet from "../../ui/Sheet";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import TextField from "../../ui/TextField";
import { cx } from "../../utils/cx";

// The wiki's entries the picker reads at once (the API's largest page); a bigger wiki is searched on the server.
const PAGE = 100;
const EMPTY = { thisIs: "", otherIs: "" };

/** The picker's list: the wiki's entries (first 100), filtered here; past 100, a search on the server. */
const useCandidates = (novelId, entityId, query, open) => {
  const [debounced, setDebounced] = useState(query);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query), 300);
    return () => clearTimeout(timer);
  }, [query]);
  const list = useQuery({
    queryKey: ["entities", novelId, "picker"],
    queryFn: () => fetchEntities(novelId, { pageNumber: 1, pageSize: PAGE }),
    enabled: open && Boolean(novelId),
  });
  const large = Number(list.data?.totalItemsCount) > PAGE;
  const search = useSearchEntities(novelId, debounced.trim(), null, 1, 20, open && large && debounced.trim() !== "");
  const source = large && query.trim() ? search : list;
  const items = relationshipCandidates(source.data?.items, { entityId, query: large ? "" : query });
  return { items, query: source, pending: source.isPending && source.fetchStatus !== "idle", stale: large && query !== debounced };
};

/**
 * A new relationship of a wiki entry (docs/design/page-inventory.md Phase 5C: the old modal as a Sheet). First the
 * other entry, picked from the wiki's entries (a search that folds Arabic forms; not this entry, not an entry without a
 * real name); an entry already linked with this one is shown but can't be picked: two relationships between the same
 * two entries stop the API from saving either entry's details. Then both sides (RelationshipLabels), both required.
 *
 * `onSave({ target, thisIs, otherIs })` is the page's write (it also asks the other entry whether it links back, which
 * this entry's view can't show when that link has no reverse label); it rejects with the words to show, and the sheet
 * keeps everything. `linkedIds` are the entries this one already has a relationship with, refused as targets while the
 * API can't save two entries linked twice (`refuseLinked`). The sheet empties itself when a new `session` starts
 * (useSheetDraft), so a reopening keeps what she chose and typed; the fields are read-only while the save runs.
 */
const AddRelationshipModal = ({
  isOpen,
  session,
  onClose,
  onDone,
  refuseLinked = true,
  novelId,
  currentEntity,
  linkedIds = [],
  onSave,
  saving = false,
  blocked = false,
  onDirtyChange,
}) => {
  const { t } = useTranslation();
  const formId = useId();
  const listLabelId = useId();
  const [query, setQuery] = useState("");
  const [target, setTarget] = useState(null);
  const [labels, setLabels] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const firstLabel = useRef(null);
  const searchInput = useRef(null);
  const [opened, setOpened] = useState(Boolean(isOpen));
  if (isOpen && !opened) setOpened(true);
  const candidates = useCandidates(novelId, currentEntity?.id, query, isOpen);

  // A new session: empty.
  useEffect(() => {
    setQuery("");
    setTarget(null);
    setLabels(EMPTY);
    setErrors({});
    setSubmitError(null);
  }, [session]);

  const dirty = Boolean(target || labels.thisIs.trim() || labels.otherIs.trim());
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  // Once an entry is picked, the first field takes the focus.
  const picked = target?.id;
  useEffect(() => {
    if (picked) firstLabel.current?.focus();
  }, [picked]);

  if (!opened) return null;

  const linked = (id) => refuseLinked && linkedIds.some((other) => sameId(other, id));

  const submit = async (event) => {
    event.preventDefault();
    if (!target) {
      setErrors({ target: t("wikiEditor.relationships.sheet.pickRequired") });
      searchInput.current?.focus();
      return;
    }
    const next = {};
    if (!cleanValue(labels.thisIs)) next.thisIs = t("wikiEditor.relationships.sheet.labelRequired");
    if (!cleanValue(labels.otherIs)) next.otherIs = t("wikiEditor.relationships.sheet.labelRequired");
    setErrors(next);
    if (next.thisIs || next.otherIs) {
      if (next.thisIs) firstLabel.current?.focus();
      return;
    }
    setSubmitError(null);
    try {
      const done = await onSave({ target, thisIs: cleanValue(labels.thisIs), otherIs: cleanValue(labels.otherIs) });
      if (done === undefined) return;
      setTarget(null);
      setLabels(EMPTY);
      onDone?.();
    } catch (error) {
      setSubmitError(error?.userMessage ?? t("wikiEditor.saveFailed"));
    }
  };

  let list;
  if (candidates.pending) {
    list = (
      <SkeletonRegion label={t("wikiEditor.relationships.sheet.loading")} className="flex flex-col gap-3 py-2">
        {[0, 1, 2].map((row) => (
          <span key={row} className="flex items-center gap-3">
            <Skeleton className="size-10 shrink-0 rounded-full" />
            <Skeleton variant="text" className="w-40 text-title-sm" />
          </span>
        ))}
      </SkeletonRegion>
    );
  } else if (candidates.query.isError) {
    list = (
      <ErrorRetryPanel
        error={candidates.query.error}
        message={t("wikiEditor.relationships.sheet.loadFailed")}
        onRetry={() => candidates.query.refetch()}
        retrying={candidates.query.isFetching}
        className="bg-surface-container"
      />
    );
  } else if (candidates.items.length === 0) {
    list = (
      <p className="py-3 text-body-md text-on-surface-variant">
        {query.trim() ? t("wikiEditor.relationships.sheet.noMatches") : t("wikiEditor.relationships.sheet.noEntries")}
      </p>
    );
  } else {
    list = (
      <ul aria-labelledby={listLabelId} className="-mx-2 flex flex-col">
        {candidates.items.map((entry) => {
          const already = linked(entry.id);
          return (
            <li key={entry.id}>
              <button
                type="button"
                disabled={already}
                onClick={() => {
                  setTarget({ id: entry.id, name: entry.name.trim(), imageUrl: entry.imageUrl || null, section: entry.section });
                  setErrors({});
                }}
                className={cx(
                  "relative flex min-h-14 w-full items-center gap-3 rounded-input px-2 py-2 text-start state-layer",
                  already && "cursor-default"
                )}
              >
                <Avatar src={entry.imageUrl || null} name={entry.name} size={40} decorative />
                <span className="flex min-w-0 flex-1 flex-col">
                  <bdi className={cx("truncate text-title-sm", already ? "text-on-surface/38" : "text-on-surface")}>
                    {entry.name.trim()}
                  </bdi>
                  <span className="truncate text-body-sm text-on-surface-variant">
                    {already ? t("wikiEditor.relationships.sheet.linked") : entry.section}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title={t("wikiEditor.relationships.sheet.addTitle")}
      closeOnBackdrop={!dirty && !saving}
      dismissible={!saving}
      initialFocus='input[type="search"]'
      footer={
        <Button type="submit" form={formId} loading={saving} disabled={blocked && !saving}>
          {t("wikiEditor.relationships.sheet.add")}
        </Button>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-5 pt-1">
        {target ? (
          <div className="flex items-center gap-3 rounded-input bg-surface-container-high p-3">
            <Avatar src={target.imageUrl} name={target.name} size={40} decorative />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-body-sm text-on-surface-variant">{t("wikiEditor.relationships.sheet.chosen")}</span>
              <bdi className="truncate text-title-sm text-on-surface">{target.name}</bdi>
            </span>
            <Icon icon={Check} size={20} className="text-on-surface-variant" />
            <Button
              variant="text"
              size="compact"
              disabled={saving}
              onClick={() => {
                setTarget(null);
                requestAnimationFrame(() => searchInput.current?.focus());
              }}
            >
              {t("wikiEditor.relationships.sheet.change")}
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <TextField
              ref={searchInput}
              type="search"
              label={t("wikiEditor.relationships.sheet.search")}
              value={query}
              autoComplete="off"
              enterKeyHint="search"
              error={errors.target}
              onKeyDown={(event) => {
                // Enter searches as she types already; it must not send the form.
                if (event.key === "Enter") event.preventDefault();
              }}
              onChange={(event) => setQuery(event.target.value)}
            />
            <p id={listLabelId} className="flex items-center gap-2 text-title-sm text-on-surface">
              <Icon icon={Search} size={16} className="text-on-surface-variant" />
              {t("wikiEditor.relationships.sheet.entries")}
            </p>
            <div aria-busy={candidates.stale || undefined}>{list}</div>
          </div>
        )}
        {target && (
          <RelationshipLabels
            thisName={currentEntity?.name}
            otherName={target.name}
            value={labels}
            onChange={(next) => {
              setLabels(next);
              setErrors((current) => ({
                ...current,
                thisIs: next.thisIs.trim() ? null : current.thisIs,
                otherIs: next.otherIs.trim() ? null : current.otherIs,
              }));
            }}
            errors={errors}
            firstRef={firstLabel}
            readOnly={saving}
          />
        )}
        {submitError && (
          <p role="alert" className="rounded-input bg-error-container p-3 text-body-md text-on-error-container">
            {submitError}
          </p>
        )}
      </form>
    </Sheet>
  );
};

export default AddRelationshipModal;
