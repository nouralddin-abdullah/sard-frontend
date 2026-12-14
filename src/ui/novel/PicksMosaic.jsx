import { cx } from "../../utils/cx";
import Anchor from "../Anchor";
import { COVER_SIZES } from "./cover-sizes";
import NovelCover from "./NovelCover";

/**
 * The home's «مختارات لك» (docs/design/web-design-system.md §11.8), as in the app: groups of five covers, a tall one
 * spanning two rows at the start and a 2×2 of small ones beside it. Groups stack on mobile and sit side by side from lg.
 * `items` are { href, title, coverUrl }; each cover is a link named by its title. `priority`: the first group's tall cover
 * is the page's largest image on the first screen (the home's LCP at every common size), so it loads eagerly with a
 * high fetch priority. From lg the second group's tall cover sits beside it, as large and also on the first screen, so
 * it loads eagerly too (at normal priority: below lg it is under the fold); the others stay lazy.
 */
const PicksMosaic = ({ items, label, priority = false, className }) => {
  const groups = [];
  for (let i = 0; i < items.length; i += 5) groups.push(items.slice(i, i + 5));

  return (
    <div
      role={label ? "group" : undefined}
      aria-label={label}
      className={cx("grid gap-3 lg:grid-cols-2 lg:gap-4", className)}
    >
      {groups.map((group, groupIndex) => (
        <ul key={groupIndex} className="grid grid-cols-4 gap-3">
          {group.map((item, index) => (
            <li key={item.href} className={index === 0 ? "col-span-2 row-span-2" : undefined}>
              <Anchor href={item.href} className="group relative block size-full rounded-cover">
                <NovelCover
                  src={item.coverUrl}
                  title={item.title}
                  alt=""
                  sizes={index === 0 ? COVER_SIZES.picksLarge : COVER_SIZES.picksSmall}
                  priority={priority && groupIndex === 0 && index === 0}
                  loading={priority && groupIndex === 1 && index === 0 ? "eager" : "lazy"}
                  fill={index === 0}
                  className={index === 0 ? undefined : "w-full"}
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-on-surface opacity-0 transition-opacity duration-150 ease-out-cubic group-hover:opacity-8 group-active:opacity-12"
                  />
                </NovelCover>
                <span className="sr-only">{item.title}</span>
              </Anchor>
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
};

export default PicksMosaic;
