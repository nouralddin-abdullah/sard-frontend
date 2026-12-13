import { cx } from "../../utils/cx";
import Anchor from "../Anchor";
import NovelCover from "./NovelCover";

const LARGE = "(min-width:1024px) 300px, 50vw";
const SMALL = "(min-width:1024px) 140px, 25vw";

/**
 * The home's «مختارات لك» (docs/design/web-design-system.md §11.8), as in the app: groups of five covers, a tall one
 * spanning two rows at the start and a 2×2 of small ones beside it. Groups stack on mobile and sit side by side from lg.
 * `items` are { href, title, coverUrl }; each cover is a link named by its title.
 */
const PicksMosaic = ({ items, label, className }) => {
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
                  sizes={index === 0 ? LARGE : SMALL}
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
