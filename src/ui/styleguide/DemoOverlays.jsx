import { useState } from "react";
import { Ban, Bell, EllipsisVertical, Flag, Share2, SquarePen, Trash2, UserRound } from "lucide-react";
import Button from "../Button";
import ConfirmDialog from "../ConfirmDialog";
import IconButton from "../IconButton";
import Menu from "../Menu";
import MenuItem from "../MenuItem";
import MenuSeparator from "../MenuSeparator";
import Sheet from "../Sheet";
import TextField from "../TextField";
import Specimen from "./Specimen";
import StyleGuideSection from "./StyleGuideSection";

/** Sheets, the confirm dialog, menus and tooltips of the /__ui style guide. */
const DemoOverlays = () => {
  const [formOpen, setFormOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [lastAction, setLastAction] = useState("");

  return (
    <StyleGuideSection id="overlays" title="النوافذ والقوائم">
      <Specimen label="نافذة: لوحة سفلية على الجوال، ونافذة في الوسط من 768">
        <Button variant="tonal" onClick={() => setFormOpen(true)} data-testid="open-form-sheet">
          قائمة جديدة
        </Button>
        <Button variant="tonal" onClick={() => setInfoOpen(true)} data-testid="open-info-sheet">
          عن النقاط
        </Button>
        <Button variant="destructive" icon={Trash2} onClick={() => setConfirmOpen(true)} data-testid="open-confirm">
          حذف التعليق
        </Button>
      </Specimen>

      <Specimen label="قائمة: منبثقة من 768، ولوحة إجراءات على الجوال">
        <Menu
          label="خيارات التعليق"
          trigger={(props) => <IconButton icon={EllipsisVertical} label="خيارات التعليق" {...props} />}
        >
          <MenuItem icon={SquarePen} onSelect={() => setLastAction("تعديل")}>
            تعديل
          </MenuItem>
          <MenuItem icon={Share2} onSelect={() => setLastAction("مشاركة")}>
            مشاركة
          </MenuItem>
          <MenuItem icon={UserRound} href="/profile/author1">
            الملف الشخصي للكاتب
          </MenuItem>
          <MenuSeparator />
          <MenuItem icon={Flag} onSelect={() => setLastAction("إبلاغ")}>
            إبلاغ
          </MenuItem>
          <MenuItem icon={Ban} onSelect={() => setLastAction("حظر")}>
            حظر المستخدم
          </MenuItem>
          <MenuItem icon={Trash2} destructive onSelect={() => setConfirmOpen(true)}>
            حذف
          </MenuItem>
        </Menu>
        <p aria-live="polite" className="text-body-sm text-on-surface-variant" data-testid="menu-result">
          {lastAction ? `آخر اختيار: ${lastAction}` : "لم يُختر شيء بعد"}
        </p>
      </Specimen>

      <Specimen label="تلميح: على الحاسوب عند التمرير أو التركيز بلوحة المفاتيح">
        <IconButton icon={Bell} label="الإشعارات" variant="tonal" />
        <IconButton icon={Share2} label="مشاركة" variant="circle" />
      </Specimen>

      <Sheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title="قائمة قراءة جديدة"
        closeOnBackdrop={false}
        footer={
          <>
            <Button variant="text" onClick={() => setFormOpen(false)}>
              إلغاء
            </Button>
            <Button onClick={() => setFormOpen(false)}>إنشاء</Button>
          </>
        }
      >
        <div className="flex flex-col gap-4 pt-2">
          <TextField label="اسم القائمة" maxLength={40} showCount autoComplete="off" />
          <TextField label="وصف قصير (اختياري)" autoComplete="off" />
        </div>
      </Sheet>

      <Sheet open={infoOpen} onClose={() => setInfoOpen(false)} title="كيف تعمل النقاط؟" size="sm">
        <div className="flex flex-col gap-3 text-body-lg text-on-surface">
          <p>تشتري النقاط من المتجر، ثم تهديها للكتّاب الذين تحب أعمالهم.</p>
          <p className="text-body-md text-on-surface-variant">
            لا تنتهي صلاحية النقاط، ويمكنك متابعة رصيدك من صفحة المحفظة في أي وقت.
          </p>
        </div>
      </Sheet>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          setLastAction("حذف");
        }}
        destructive
        title="حذف التعليق؟"
        message="سيُحذف التعليق وكل الردود عليه نهائيًا."
        confirmLabel="حذف"
      />
    </StyleGuideSection>
  );
};

export default DemoOverlays;
