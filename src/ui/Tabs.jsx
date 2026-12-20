import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { cx } from "../utils/cx";
import Anchor from "./Anchor";
import CountBadge from "./CountBadge";
import { formatNumber } from "./format";
import { rovingIndex } from "./keys";
import { scrollBehavior } from "./useMediaQuery";
import { edgeFade, useScrollEdges } from "./useScrollEdges";

const hasCount = (item) => item.count !== undefined && item.count !== null;
// The count badge is decorative, so a tab with a count is named with it: «الفصول، 14» (the visible label comes first).
const tabName = (item) =>
  hasCount(item) && typeof item.label === "string" ? `${item.label}، ${formatNumber(item.count)}` : undefined;

const TAB =
  "relative inline-flex h-12 shrink-0 items-center gap-2 whitespace-nowrap px-4 text-title-sm state-layer focus-visible:-outline-offset-2";

/**
 * Tabs (docs/design/web-design-system.md §11.6): a row over a hairline; the chosen tab is 800 on-surface with a 3px
 * accent bar as wide as its label that slides to the next choice over 200ms; the others are 500 on-surface-variant.
 * On mobile the row scrolls sideways, fading the edge where more tabs hide. Two kinds:
 *
 * - In-page tabs (the novel page): items without `href`. A tablist with roving focus: the arrows move between tabs
 *   (in RTL the left arrow goes to the next one), Home/End jump, Enter or Space chooses (manual activation).
 *   `children(value)` renders the chosen tab's panel.
 * - Route tabs (the profile's ?tab=): items with `href`. A <nav> of links with aria-current, the same look, so crawlers
 *   and middle-click keep working. `replace` makes following one replace the history entry (switching tabs doesn't
 *   stack up Back presses, as the profile's tabs never did).
 *
 *   <Tabs label="أقسام الرواية" value={tab} onChange={setTab}
 *     items={[{ value: "about", label: "نبذة" }, { value: "chapters", label: "الفصول", count: 14 }]}>
 *     {(value) => …panel…}
 *   </Tabs>
 */
const Tabs = ({ label, items, value, onChange, replace = false, children, className }) => {
  const baseId = useId();
  const routes = items.some((item) => item.href !== undefined);
  const row = useRef(null);
  const labels = useRef(new Map());
  const tabs = useRef([]);
  const [bar, setBar] = useState(null);
  const fade = edgeFade(useScrollEdges(row));
  const selectedIndex = items.findIndex((item) => item.value === value);

  // The indicator follows the chosen label: measured after layout and again whenever the row resizes (fonts, a new
  // label). The first measurement places it without sliding.
  const measure = useCallback(() => {
    const container = row.current;
    const target = labels.current.get(value);
    if (!container || !target) {
      setBar(null);
      return;
    }
    const box = container.getBoundingClientRect();
    const rect = target.getBoundingClientRect();
    const next = { x: rect.left - box.left - container.clientLeft + container.scrollLeft, width: rect.width };
    setBar((previous) =>
      previous && Math.abs(previous.x - next.x) < 0.5 && Math.abs(previous.width - next.width) < 0.5
        ? previous
        : { ...next, animate: previous !== null }
    );
  }, [value]);

  const measuredFor = useRef(null);
  useLayoutEffect(() => {
    const container = row.current;
    const observes = typeof ResizeObserver === "function";
    // Sizes come from the ResizeObserver, whose first report the browser sends after its own layout and before
    // painting (and again whenever the row or a label changes size): reading them here, during React's commit, forced
    // an extra layout of the whole page each time (about 150 ms at 4x CPU on the novel page, Phase 1B). Only another
    // tab chosen, which changes no size, is measured here at once.
    if (!observes || (measuredFor.current !== null && measuredFor.current !== value)) measure();
    measuredFor.current = value;
    if (!container || !observes) return undefined;
    // flushSync: the indicator is drawn in the frame the observer reports in, not one frame later.
    const observer = new ResizeObserver(() => flushSync(measure));
    observer.observe(container);
    for (const element of labels.current.values()) observer.observe(element);
    return () => observer.disconnect();
  }, [measure, items, value]);

  // The chosen tab is in view when the row scrolls (a route tab chosen by the address, a phone too narrow for all of
  // them): the row moves sideways only, never the page.
  useEffect(() => {
    const container = row.current;
    const tab = tabs.current[selectedIndex];
    if (!container || !tab || container.scrollWidth <= container.clientWidth) return;
    const box = container.getBoundingClientRect();
    const rect = tab.getBoundingClientRect();
    // Clear of the edge fade (24px), with a little room.
    const margin = 32;
    if (rect.left < box.left + margin) container.scrollBy({ left: rect.left - box.left - margin, behavior: "instant" });
    else if (rect.right > box.right - margin) container.scrollBy({ left: rect.right - box.right + margin, behavior: "instant" });
  }, [selectedIndex]);

  const panelId = `${baseId}-panel`;
  const tabId = (item) => `${baseId}-tab-${item.value}`;

  const choose = (item, index) => {
    onChange?.(item.value);
    tabs.current[index]?.scrollIntoView?.({ block: "nearest", inline: "nearest", behavior: scrollBehavior() });
  };

  const onKeyDown = (event, index) => {
    const focused = tabs.current.indexOf(document.activeElement);
    const next = rovingIndex(event, focused === -1 ? index : focused, items.length, { vertical: false });
    if (next === null) return;
    event.preventDefault();
    tabs.current[next]?.focus();
    tabs.current[next]?.scrollIntoView?.({ block: "nearest", inline: "nearest", behavior: scrollBehavior() });
  };

  const renderLabel = (item, selected) => (
    <>
      <span
        ref={(element) => {
          if (element) labels.current.set(item.value, element);
          else labels.current.delete(item.value);
        }}
        className={selected ? "font-extrabold text-on-surface" : "font-medium text-on-surface-variant"}
      >
        {item.label}
        {/* A label that isn't plain text can't go in aria-label (tabName): its count is read from here. */}
        {hasCount(item) && !tabName(item) && <span className="sr-only">، {formatNumber(item.count)}</span>}
      </span>
      {hasCount(item) && <CountBadge count={item.count} tone="neutral" />}
    </>
  );

  const indicator = bar && (
    <span
      aria-hidden="true"
      className={cx(
        "pointer-events-none absolute bottom-0 h-0.75 rounded-t-full bg-accent",
        bar.animate && "transition-[translate,width] duration-200 ease-out-cubic"
      )}
      // Physical: measured from the row's left edge, which is where an absolute child's left: 0 sits in both directions.
      style={{ left: 0, width: `${bar.width}px`, translate: `${bar.x}px 0` }} // design-ok: measured physical offset
    />
  );

  const rowClasses = cx("relative flex overflow-x-auto border-b border-outline-variant scrollbar-none", fade.className);

  if (routes) {
    return (
      <nav aria-label={label} className={cx("min-w-0", className)}>
        <div ref={row} style={fade.style} className={rowClasses}>
          {items.map((item, index) => {
            const selected = index === selectedIndex;
            return (
              <Anchor
                key={item.value}
                ref={(element) => {
                  tabs.current[index] = element;
                }}
                href={item.href}
                replace={replace || undefined}
                aria-label={tabName(item)}
                aria-current={selected ? "page" : undefined}
                className={TAB}
              >
                {renderLabel(item, selected)}
              </Anchor>
            );
          })}
          {indicator}
        </div>
      </nav>
    );
  }

  const selectedItem = items[selectedIndex];
  return (
    <div className={cx("min-w-0", className)}>
      <div ref={row} role="tablist" aria-label={label} style={fade.style} className={rowClasses}>
        {items.map((item, index) => {
          const selected = index === selectedIndex;
          return (
            <button
              key={item.value}
              ref={(element) => {
                tabs.current[index] = element;
              }}
              type="button"
              role="tab"
              id={tabId(item)}
              aria-label={tabName(item)}
              aria-selected={selected}
              aria-controls={selected && children ? panelId : undefined}
              tabIndex={selected || (selectedIndex === -1 && index === 0) ? 0 : -1}
              onClick={() => choose(item, index)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={TAB}
            >
              {renderLabel(item, selected)}
            </button>
          );
        })}
        {indicator}
      </div>
      {children && selectedItem && (
        <div
          role="tabpanel"
          id={panelId}
          aria-labelledby={tabId(selectedItem)}
          tabIndex={0}
          className="focus-visible:outline-offset-4"
        >
          {children(selectedItem.value)}
        </div>
      )}
    </div>
  );
};

export default Tabs;
