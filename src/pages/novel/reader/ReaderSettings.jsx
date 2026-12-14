import { useEffect, useId, useRef } from "react";
import { CircleAlert, Minus, Plus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import Icon from "../../../ui/Icon";
import IconButton from "../../../ui/IconButton";
import Sheet from "../../../ui/Sheet";
import Switch from "../../../ui/Switch";
import { anchor, preloadFloating } from "../../../ui/floating";
import { rovingIndex } from "../../../ui/keys";
import useMediaQuery, { WIDE, supportsPopover } from "../../../ui/useMediaQuery";
import { cx } from "../../../utils/cx";
import { MIN_CONTRAST, contrastRatio, customTokens, isLightPage, shownRatio } from "./reader-colors";
import { FONTS, LINE_HEIGHT, SIZE, THEMES, normalizeHex } from "./reader-settings";

const FONT_CLASS = { naskh: "font-reading", tajawal: "font-sans", amiri: "font-amiri" };

/** A row of choices with one tab stop and the arrows (in RTL the left arrow goes to the next one), like SegmentedControl. */
const useRoving = (count, selectedIndex, choose) => {
  const items = useRef([]);
  const onKeyDown = (event, index) => {
    const next = rovingIndex(event, index, count);
    if (next === null) return;
    event.preventDefault();
    choose(next);
    items.current[next]?.focus();
  };
  const tabIndexOf = (index) => (index === selectedIndex || (selectedIndex === -1 && index === 0) ? 0 : -1);
  const refOf = (index) => (element) => {
    items.current[index] = element;
  };
  return { onKeyDown, tabIndexOf, refOf };
};

/**
 * «الخلفية»: the four page themes as discs, each showing «ع» in its own ink on its own page (the theme's tokens: the
 * disc carries data-reader-theme), the chosen one ringed in the accent. Until she picks one the page follows the site,
 * and the disc of the theme on screen shows as chosen.
 */
const ThemeChoices = ({ theme, custom, onChange }) => {
  const { t } = useTranslation();
  const selectedIndex = THEMES.indexOf(theme);
  const roving = useRoving(THEMES.length, selectedIndex, (index) => onChange(THEMES[index]));
  return (
    <div role="radiogroup" aria-label={t("reader.settings.theme")} className="grid grid-cols-4 gap-2">
      {THEMES.map((value, index) => {
        const selected = index === selectedIndex;
        return (
          <button
            key={value}
            ref={roving.refOf(index)}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={roving.tabIndexOf(index)}
            onClick={() => onChange(value)}
            onKeyDown={(event) => roving.onKeyDown(event, index)}
            className="relative flex min-h-12 flex-col items-center gap-1 rounded-input py-1 text-label-md text-on-surface state-layer"
          >
            {/* The ring sits outside the disc, on the sheet's own colours; the disc wears its theme's. */}
            <span className={cx("rounded-full p-0.5", selected ? "ring-2 ring-accent" : "ring-0")}>
              <span
                data-reader-theme={value}
                style={value === "custom" ? customTokens(custom) : undefined}
                className="flex size-10 items-center justify-center rounded-full font-reading text-title-md image-frame relative"
              >
                ع
              </span>
            </span>
            {t(`reader.settings.themes.${value}`)}
          </button>
        );
      })}
    </div>
  );
};

/** One custom colour: the system colour picker and its #hex, which she can type too (applied once it is valid). */
const ColourField = ({ label, codeLabel, value, onChange }) => {
  const id = useId();
  return (
    <div className="flex items-center gap-3">
      <label htmlFor={id} className="min-w-0 flex-1 text-body-md text-on-surface">
        {label}
      </label>
      <input
        id={id}
        type="color"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="size-12 shrink-0 cursor-pointer rounded-input border border-outline-strong bg-transparent p-1"
      />
      <input
        type="text"
        dir="ltr"
        inputMode="text"
        spellCheck={false}
        aria-label={codeLabel}
        defaultValue={value}
        key={value}
        maxLength={7}
        onBlur={(event) => {
          const hex = normalizeHex(event.target.value);
          if (hex) onChange(hex);
          else event.target.value = value;
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
        className="h-12 w-24 shrink-0 rounded-input bg-surface-container-high px-3 text-center font-sans text-body-md text-on-surface tabular-nums focus-visible:inset-ring focus-visible:inset-ring-outline-strong focus-visible:outline-hidden"
      />
    </div>
  );
};

/** The «مخصص» colours, with a warning while the text would be hard to read (under 4.5:1, D5). */
const CustomColours = ({ custom, onChange }) => {
  const { t } = useTranslation();
  const ratio = contrastRatio(custom.page, custom.ink);
  const weak = ratio < MIN_CONTRAST;
  return (
    <div className="flex flex-col gap-3 rounded-card bg-surface-container p-4">
      <ColourField
        label={t("reader.settings.pageColour")}
        codeLabel={t("reader.settings.pageColourCode")}
        value={custom.page}
        onChange={(page) => onChange({ custom: { page } })}
      />
      <ColourField
        label={t("reader.settings.inkColour")}
        codeLabel={t("reader.settings.inkColourCode")}
        value={custom.ink}
        onChange={(ink) => onChange({ custom: { ink } })}
      />
      <p aria-live="polite" className={cx("flex gap-2 text-body-sm", weak ? "text-error" : "text-on-surface-variant")}>
        {weak && <Icon icon={CircleAlert} size={16} className="mt-0.5" />}
        <span>
          {weak
            ? t("reader.settings.contrastWeak", { ratio: shownRatio(ratio).toFixed(1) })
            : t("reader.settings.contrastOk", { ratio: shownRatio(ratio).toFixed(1) })}
        </span>
      </p>
    </div>
  );
};

/** «الخط»: the three reading fonts as pills sharing the row, each name set in its own face; the chosen one inverted. */
const FontChoices = ({ font, onChange }) => {
  const { t } = useTranslation();
  const selectedIndex = FONTS.indexOf(font);
  const roving = useRoving(FONTS.length, selectedIndex, (index) => onChange(FONTS[index]));
  return (
    <div role="radiogroup" aria-label={t("reader.settings.font")} className="grid grid-cols-3 gap-2">
      {FONTS.map((value, index) => {
        const selected = index === selectedIndex;
        return (
          <button
            key={value}
            ref={roving.refOf(index)}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={roving.tabIndexOf(index)}
            onClick={() => onChange(value)}
            onKeyDown={(event) => roving.onKeyDown(event, index)}
            className={cx(
              "relative flex h-12 items-center justify-center rounded-full border text-title-sm state-layer",
              FONT_CLASS[value],
              selected ? "border-transparent bg-primary text-on-primary" : "border-outline text-on-surface"
            )}
          >
            {t(`reader.settings.fonts.${value}`)}
          </button>
        );
      })}
    </div>
  );
};

/** A −/+ row (the app's SettingStepper): the value between, steps of `step`, the buttons off at the ends. */
const Stepper = ({ label, value, min, max, step, format, onChange, decreaseLabel, increaseLabel }) => {
  const id = useId();
  const round = (number) => Math.round(number * 10) / 10;
  return (
    <div role="group" aria-labelledby={id} className="flex min-h-12 items-center gap-2">
      <span id={id} className="min-w-0 flex-1 text-body-lg text-on-surface">
        {label}
      </span>
      <IconButton icon={Minus} variant="tonal" label={decreaseLabel} disabled={value <= min} onClick={() => onChange(round(value - step))} />
      <output aria-live="polite" className="w-12 text-center text-title-sm text-on-surface tabular-nums">
        {format(value)}
      </output>
      <IconButton icon={Plus} variant="tonal" label={increaseLabel} disabled={value >= max} onClick={() => onChange(round(value + step))} />
    </div>
  );
};

const Section = ({ title, children }) => (
  <section className="flex flex-col gap-3">
    <h3 className="text-title-sm text-on-surface">{title}</h3>
    {children}
  </section>
);

/** Everything the settings change, in the app's order: the page colour, the font, size and spacing, then the switches. */
const SettingsBody = ({ settings, theme, onChange }) => {
  const { t } = useTranslation();
  // The theme on screen counts as chosen until she picks one (null follows the site).
  const shownTheme = settings.theme ?? theme;
  return (
    <div className="flex flex-col gap-6">
      <Section title={t("reader.settings.theme")}>
        <ThemeChoices theme={shownTheme} custom={settings.custom} onChange={(value) => onChange({ theme: value })} />
        {shownTheme === "custom" && <CustomColours custom={settings.custom} onChange={onChange} />}
      </Section>
      <Section title={t("reader.settings.font")}>
        <FontChoices font={settings.font} onChange={(font) => onChange({ font })} />
        <div className="flex flex-col">
          <Stepper
            label={t("reader.settings.size")}
            value={settings.size}
            min={SIZE.min}
            max={SIZE.max}
            step={SIZE.step}
            format={(value) => String(value)}
            onChange={(size) => onChange({ size })}
            decreaseLabel={t("reader.settings.smaller")}
            increaseLabel={t("reader.settings.larger")}
          />
          <Stepper
            label={t("reader.settings.lineHeight")}
            value={settings.lineHeight}
            min={LINE_HEIGHT.min}
            max={LINE_HEIGHT.max}
            step={LINE_HEIGHT.step}
            format={(value) => value.toFixed(1)}
            onChange={(lineHeight) => onChange({ lineHeight })}
            decreaseLabel={t("reader.settings.tighter")}
            increaseLabel={t("reader.settings.looser")}
          />
        </div>
      </Section>
      <div className="flex flex-col">
        <Switch
          label={t("reader.settings.autoNext")}
          description={t("reader.settings.autoNextHint")}
          checked={settings.autoNext}
          onChange={(autoNext) => onChange({ autoNext })}
        />
        <Switch
          label={t("reader.settings.focusMode")}
          description={t("reader.settings.focusModeHint")}
          checked={settings.focusMode}
          onChange={(focusMode) => onChange({ focusMode })}
        />
      </div>
    </div>
  );
};

/**
 * From 768 the settings are a popover anchored to their button (docs/design/web-design-system.md §12 «Reader»):
 * non-modal, so the page shows each change at once; light dismiss, Escape and × close it, and focus goes back to the
 * button.
 */
const SettingsPopover = ({ open, onClose, anchorRef, panelTheme, children }) => {
  const { t } = useTranslation();
  const titleId = useId();
  const panel = useRef(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const element = panel.current;
    if (!element) return undefined;
    let stop = null;
    const onToggle = (event) => {
      if (event.newState === "open") {
        stop?.();
        stop = anchorRef.current ? anchor(anchorRef.current, element, { placement: "bottom-end" }) : null;
        element.querySelector('[role="radio"][tabindex="0"]')?.focus();
      } else {
        stop?.();
        stop = null;
        onCloseRef.current();
        // Light dismiss or Escape: back to the button that opened it (the browser does it for popovertarget only).
        if (!element.contains(document.activeElement) && document.activeElement === document.body) anchorRef.current?.focus();
      }
    };
    element.addEventListener("toggle", onToggle);
    return () => {
      element.removeEventListener("toggle", onToggle);
      stop?.();
    };
  }, [anchorRef]);

  useEffect(() => {
    const element = panel.current;
    if (!element) return;
    const shown = element.matches(":popover-open");
    if (open && !shown) element.showPopover();
    else if (!open && shown) element.hidePopover();
  }, [open]);

  return (
    <div
      ref={panel}
      popover="auto"
      role="dialog"
      aria-labelledby={titleId}
      data-reader-theme={panelTheme || undefined}
      className={cx(
        "inset-auto m-0 max-h-[calc(100dvh-88px)] w-90 overflow-y-auto overscroll-contain rounded-card border border-outline-variant bg-surface-container-low p-4 text-on-surface shadow-floating",
        "-translate-y-1 opacity-0 transition-[opacity,translate,display,overlay] transition-discrete duration-200 ease-out-cubic",
        "open:data-placed:translate-y-0 open:data-placed:opacity-100"
      )}
    >
      <div className="mb-4 flex items-center gap-2">
        <h2 id={titleId} className="min-w-0 flex-1 text-title-md text-on-surface">
          {t("reader.settings.title")}
        </h2>
        <IconButton
          icon={X}
          size="compact"
          label={t("ui.close")}
          onClick={() => {
            panel.current?.hidePopover();
            anchorRef.current?.focus();
          }}
        />
      </div>
      {children}
    </div>
  );
};

/**
 * The reading settings (docs/design/web-design-system.md §6 and §12): a short sheet on phones (half the screen at most,
 * the page in view above it with no scrim, so a new size or line height is seen as it is set; its body scrolls), a
 * popover anchored to «إعدادات القراءة» from 768. Every change applies to the page at once and is saved.
 */
const ReaderSettings = ({ open, onClose, anchorRef, settings, theme, onChange }) => {
  const { t } = useTranslation();
  const wide = useMediaQuery(WIDE) && supportsPopover;
  useEffect(() => {
    if (wide) preloadFloating();
  }, [wide]);
  const body = <SettingsBody settings={settings} theme={theme} onChange={onChange} />;
  // Her custom colours dress the settings too, unless they are hard to read: the settings that fix them must stay
  // legible, so then they take the built-in light or dark page.
  const custom = settings.custom;
  const panelTheme =
    theme === "custom" && contrastRatio(custom.page, custom.ink) < MIN_CONTRAST ? (isLightPage(custom.page) ? "light" : "dark") : null;
  if (wide) {
    return (
      <SettingsPopover open={open} onClose={onClose} anchorRef={anchorRef} panelTheme={panelTheme}>
        {body}
      </SettingsPopover>
    );
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t("reader.settings.title")}
      scrim="clear"
      readerTheme={panelTheme}
      className="sard-reader-settings"
      initialFocus='[role="radio"][tabindex="0"]'
    >
      <div className="pb-2">{body}</div>
    </Sheet>
  );
};

export default ReaderSettings;
