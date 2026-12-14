import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { cx } from "../../utils/cx";
import { useSearchSuggestions } from "../../hooks/search/useSearchSuggestions";
import Anchor from "../Anchor";
import Icon from "../Icon";
import SearchField from "../SearchField";
import Spinner from "../Spinner";
import NovelCover from "../novel/NovelCover";

const MIN_LENGTH = 2;
const DEBOUNCE_MS = 250;

const searchPath = (query) => `/search?q=${encodeURIComponent(query)}`;

/**
 * The header's search (docs/design/web-design-system.md §11.4), from 768: the SearchField (a real form to /search?q=)
 * with today's suggestions under it as a combobox. From two letters, after 250ms, a listbox of novels (48-tall rows
 * with the cover) and a last row «عرض كل النتائج لـ "…"». ArrowDown/ArrowUp move (aria-activedescendant, focus stays in
 * the field), Enter opens the row or searches, Escape closes. A failed request says so (never "no results").
 */
const HeaderSearch = ({ className }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const listId = useId();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const wrapper = useRef(null);

  const trimmed = query.trim();

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(trimmed), DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [trimmed]);

  // A new page closes the list.
  useEffect(() => {
    setOpen(false);
    setActive(-1);
  }, [pathname]);

  const { data, isFetching, isError } = useSearchSuggestions(debounced);
  const suggestions = Array.isArray(data) ? data : [];
  const shown = open && trimmed.length >= MIN_LENGTH && debounced.length >= MIN_LENGTH;
  const settled = debounced === trimmed && !isFetching;

  const options = shown
    ? [
        ...(isError || !settled
          ? []
          : suggestions.map((novel) => ({
              key: novel.id,
              href: `/novel/${novel.slug}`,
              novel,
            }))),
        { key: "all", href: searchPath(trimmed) },
      ]
    : [];
  const optionId = (index) => `${listId}-option-${index}`;

  const close = () => {
    setOpen(false);
    setActive(-1);
  };

  const go = (option) => {
    close();
    if (option.novel) setQuery("");
    navigate(option.href);
  };

  const onKeyDown = (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (trimmed.length < MIN_LENGTH) return;
      event.preventDefault();
      if (!shown) {
        setOpen(true);
        setActive(event.key === "ArrowDown" ? 0 : -1);
        return;
      }
      // -1 is the field itself: moving past either end goes back to it, as in most comboboxes.
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((index) => {
        const next = index + step;
        if (next < -1) return options.length - 1;
        if (next >= options.length) return -1;
        return next;
      });
    } else if (event.key === "Enter" && shown && active >= 0 && options[active]) {
      event.preventDefault();
      go(options[active]);
    } else if (event.key === "Escape" && shown) {
      event.preventDefault();
      close();
    }
  };

  return (
    <div
      ref={wrapper}
      className={cx("relative", className)}
      onBlur={(event) => {
        if (!wrapper.current?.contains(event.relatedTarget)) close();
      }}
    >
      <SearchField
        value={query}
        onChange={(text) => {
          setQuery(text);
          setOpen(text.trim().length >= MIN_LENGTH);
          setActive(-1);
        }}
        onSubmit={(text) => {
          close();
          navigate(text ? searchPath(text) : "/search");
        }}
        onFocus={() => {
          if (trimmed.length >= MIN_LENGTH) setOpen(true);
        }}
        onKeyDown={onKeyDown}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={shown}
        aria-controls={listId}
        aria-activedescendant={shown && active >= 0 ? optionId(active) : undefined}
      />
      <div
        id={listId}
        role="listbox"
        aria-label={t("ui.shell.search.suggestions")}
        hidden={!shown}
        // At least 320 wide (the desktop field can be narrower), from the field's end edge. A press on a row keeps focus
        // in the field (the row's click still navigates).
        onMouseDown={(event) => event.preventDefault()}
        className="absolute end-0 top-full z-40 mt-1 max-h-[min(70dvh,480px)] w-80 min-w-full max-w-[calc(100vw-2rem)] overflow-y-auto rounded-input border border-outline-variant bg-surface-container-low py-2 shadow-floating lg:mt-2"
      >
        {shown && !settled && !isError && (
          <p role="status" className="flex h-12 items-center gap-3 px-4 text-body-md text-on-surface-variant">
            <Spinner size={16} />
            {t("ui.shell.search.loading")}
          </p>
        )}
        {shown && isError && (
          <p role="alert" className="flex min-h-12 items-center px-4 text-body-md text-error">
            {t("search.suggestionsError")}
          </p>
        )}
        {shown && settled && !isError && suggestions.length === 0 && (
          <p role="status" className="flex h-12 items-center px-4 text-body-md text-on-surface-variant">
            {t("ui.shell.search.empty")}
          </p>
        )}
        {options.map((option, index) => (
          <Anchor
            key={option.key}
            id={optionId(index)}
            href={option.href}
            role="option"
            aria-selected={index === active}
            tabIndex={-1}
            onClick={(event) => {
              event.preventDefault();
              go(option);
            }}
            onMouseMove={() => setActive(index)}
            className={cx(
              "relative flex min-h-12 items-center gap-3 px-4 py-1 text-on-surface state-layer",
              index === active && "bg-surface-container-high",
              !option.novel && "text-label-lg"
            )}
          >
            {option.novel ? (
              <>
                <NovelCover
                  src={option.novel.coverImageUrl}
                  title={option.novel.title}
                  alt=""
                  sizes="28px"
                  rounded="rounded-cover-sm"
                  className="w-7 shrink-0"
                />
                <span dir="auto" className="min-w-0 flex-1 truncate text-title-sm">
                  {option.novel.title}
                </span>
              </>
            ) : (
              <>
                <Icon icon={Search} size={20} className="text-on-surface-variant" />
                <span className="min-w-0 flex-1 truncate">{t("ui.shell.search.all", { query: trimmed })}</span>
              </>
            )}
          </Anchor>
        ))}
      </div>
    </div>
  );
};

export default HeaderSearch;
