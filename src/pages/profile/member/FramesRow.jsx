import { ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useFramesSwitch } from "../../../hooks/app/useAppConfig";
import { useFrameShop } from "../../../hooks/frames/useFrames";
import Anchor from "../../../ui/Anchor";
import Avatar from "../../../ui/Avatar";
import Icon from "../../../ui/Icon";
import { formatNumber } from "../../../ui/format";

/**
 * «غيّر إطارك» on her own profile (docs/design/web-design-system.md §11.18): the way to the frames' shop, with the first
 * three she isn't wearing round her own picture. Nothing while the app config doesn't say there are frames; as tall before
 * the shop has answered as after.
 */
const FramesRow = ({ user, name, photo }) => {
  const { t } = useTranslation();
  const { on } = useFramesSwitch();
  const { data: shop } = useFrameShop({ enabled: on });
  if (!on || (shop && shop.frames.length === 0)) return null;
  const others = shop?.frames.filter((frame) => frame.key !== shop.worn).slice(0, 3) ?? [null, null, null];
  const count = shop?.frames.filter((frame) => frame.onSale).length ?? 0;

  return (
    <section className="relative flex items-center gap-3 rounded-card bg-surface-container px-4 py-3 state-layer">
      <span aria-hidden="true" className="flex shrink-0 py-1">
        {others.map((frame, index) => (
          <span key={frame?.key ?? index} className={index > 0 ? "-ms-2" : undefined}>
            <Avatar src={photo} name={name} size={40} decorative frame={frame} />
          </span>
        ))}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        {/* The whole row is this link. */}
        <Anchor
          href="/frames"
          className="text-title-sm text-on-surface outline-hidden before:absolute before:inset-0 before:rounded-card focus-visible:before:outline-2 focus-visible:before:-outline-offset-2 focus-visible:before:outline-accent"
        >
          {t(user.frame ? "frames.change" : "frames.pick")}
        </Anchor>
        <span className="truncate text-body-sm text-on-surface-variant">{t("frames.inShop", { count, formatted: formatNumber(count) })}</span>
      </span>
      <Icon icon={ChevronRight} size={20} mirror className="text-on-surface-variant" />
    </section>
  );
};

export default FramesRow;
