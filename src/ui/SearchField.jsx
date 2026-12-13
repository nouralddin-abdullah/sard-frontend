import { useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import Icon from "./Icon";
import IconButton from "./IconButton";

/**
 * The search field (docs/design/web-design-system.md §11.4): a real <form role="search" action="/search"> with
 * <input type="search" name="q">, so it works without JS; with JS it goes to the results without a reload (or calls
 * `onSubmit(query)`). A 40-tall surface-container-high pill in a 48 touch row (40 from lg), the search icon at the start,
 * and a clear button in a slot that is always kept, so the text never jumps. Focus draws a 1px outline-strong ring
 * inside the pill instead of an outline. Controlled (`value` + `onChange(text)`) or not (`defaultValue`).
 */
const SearchField = ({
  value,
  defaultValue = "",
  onChange,
  onSubmit,
  placeholder,
  label,
  action = "/search",
  name = "q",
  className,
  inputRef,
  ...props
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [own, setOwn] = useState(defaultValue);
  const input = useRef(null);
  const text = value ?? own;

  const change = (next) => {
    if (value === undefined) setOwn(next);
    onChange?.(next);
  };

  const submit = (event) => {
    event.preventDefault();
    const query = text.trim();
    if (onSubmit) onSubmit(query);
    else navigate(query ? `${action}?${name}=${encodeURIComponent(query)}` : action);
  };

  return (
    <form role="search" action={action} onSubmit={submit} className={className}>
      {/* The label is the 48 touch row around the 40 pill, so a tap just above or below it still focuses the field. */}
      <label className="flex h-12 cursor-text items-center lg:h-10">
        <span className="relative flex h-10 w-full items-center gap-2 rounded-full bg-surface-container-high ps-4 pe-1 focus-within:inset-ring focus-within:inset-ring-outline-strong">
          <Icon icon={Search} size={20} className="text-on-surface-variant" />
          <input
            ref={(element) => {
              input.current = element;
              if (typeof inputRef === "function") inputRef(element);
              else if (inputRef) inputRef.current = element;
            }}
            type="search"
            name={name}
            enterKeyHint="search"
            autoComplete="off"
            value={text}
            onChange={(event) => change(event.target.value)}
            placeholder={placeholder ?? t("ui.search.placeholder")}
            aria-label={label ?? placeholder ?? t("ui.search.placeholder")}
            className="h-full min-w-0 flex-1 bg-transparent text-body-md text-on-surface outline-hidden placeholder:text-on-surface-variant [&::-webkit-search-cancel-button]:appearance-none"
            {...props}
          />
          <IconButton
            icon={X}
            size="sm"
            label={t("ui.search.clear")}
            onClick={() => {
              change("");
              input.current?.focus();
            }}
            className={text ? undefined : "invisible"}
          />
        </span>
      </label>
    </form>
  );
};

export default SearchField;
