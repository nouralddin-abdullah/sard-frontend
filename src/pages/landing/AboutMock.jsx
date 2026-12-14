import { Heart, MessageSquare } from "lucide-react";
import Avatar from "../../ui/Avatar";
import Icon from "../../ui/Icon";
import MockFrame from "../writers/mocks/MockFrame";
import { MOCK } from "./content";

/**
 * The hero's illustration: a paragraph of a chapter as the reader shows it, selected with its comments count, and the
 * readers' comments on it (the old hero's floating comments). Drawn from the app's own pieces, so it follows the theme;
 * decoration with a caption (MockFrame).
 */
const AboutMock = () => (
  <MockFrame caption={MOCK.caption}>
    <div className="flex flex-col gap-4 rounded-sheet bg-surface-container p-4 lg:p-6">
      <div className="flex min-w-0 flex-col gap-0.5 border-b border-outline-variant pb-3">
        <p className="truncate text-body-sm text-on-surface-variant">{MOCK.novel}</p>
        <p className="truncate text-title-sm text-on-surface">{MOCK.chapter}</p>
      </div>
      <div className="flex flex-col gap-2">
        <p className="-mx-2 rounded-badge bg-accent-container px-2 py-1 text-body-lg text-on-surface">{MOCK.paragraph}</p>
        <span className="inline-flex h-7 items-center gap-1 self-end rounded-full bg-surface-container-high px-3 text-label-md text-on-surface-variant tabular-nums">
          <Icon icon={MessageSquare} size={14} />
          {MOCK.comments.length}
        </span>
      </div>
      <ul className="flex flex-col gap-2">
        {MOCK.comments.map((comment) => (
          <li key={comment.name} className="flex gap-3 rounded-card bg-surface-container-high p-3">
            <Avatar name={comment.name} size={32} decorative />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <p className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-title-sm text-on-surface">{comment.name}</span>
                <span className="text-body-sm text-on-surface-variant">{comment.time}</span>
              </p>
              <p className="text-body-md text-on-surface">{comment.text}</p>
            </div>
            {comment.likes && (
              <span className="inline-flex shrink-0 items-center gap-1 self-end text-label-md text-on-surface-variant tabular-nums">
                <Icon icon={Heart} size={14} />
                {comment.likes}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  </MockFrame>
);

export default AboutMock;
