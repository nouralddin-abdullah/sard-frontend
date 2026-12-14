import { Bell, BellOff, BookOpen, EllipsisVertical, Info, ListPlus, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import IconButton from "../../../ui/IconButton";
import Menu from "../../../ui/Menu";
import MenuItem from "../../../ui/MenuItem";
import MenuSeparator from "../../../ui/MenuSeparator";
import { canContinue, continueHref, novelHref } from "./library-items";

/**
 * A library novel's «⋮» (the app's library row menu): «أكمل القراءة» and «صفحة الرواية» as links, «أضف إلى قائمة»
 * (the add-to-list sheet), its new-chapter notifications («إيقاف…» while they are on, «تشغيل…» while muted; the app's
 * switch, as a menu item) and «إزالة من المكتبة» (confirmed first). A popover from 768, an action sheet below.
 */
const LibraryActions = ({ item, onAddToList, onToggleNotifications, onRemove, className }) => {
  const { t } = useTranslation();
  const notifying = item.notifyNewChapters !== false;
  return (
    <Menu
      label={t("library.actions", { title: item.title })}
      trigger={(props) => (
        <IconButton icon={EllipsisVertical} label={t("library.actions", { title: item.title })} className={className} {...props} />
      )}
    >
      {canContinue(item) && (
        <MenuItem icon={BookOpen} href={continueHref(item)}>
          {t("library.continue")}
        </MenuItem>
      )}
      <MenuItem icon={Info} href={novelHref(item)}>
        {t("library.novelPage")}
      </MenuItem>
      <MenuItem icon={ListPlus} onSelect={() => onAddToList(item)}>
        {t("library.addToList")}
      </MenuItem>
      <MenuItem icon={notifying ? BellOff : Bell} onSelect={() => onToggleNotifications(item)}>
        {notifying ? t("library.muteNewChapters") : t("library.unmuteNewChapters")}
      </MenuItem>
      <MenuSeparator />
      <MenuItem icon={Trash2} destructive onSelect={() => onRemove(item)}>
        {t("library.remove")}
      </MenuItem>
    </Menu>
  );
};

export default LibraryActions;
