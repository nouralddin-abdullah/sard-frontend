import { useState } from "react";
import {
  ArrowDownToLine,
  ArrowLeft,
  Bell,
  BookmarkPlus,
  BookOpen,
  ChevronRight,
  EllipsisVertical,
  Gift,
  Moon,
  Search,
  Share2,
  SquarePen,
  Sun,
  Trash2,
} from "lucide-react";
import { useLocation } from "react-router-dom";
import Button from "../Button";
import Card from "../Card";
import Checkbox from "../Checkbox";
import Chip from "../Chip";
import ChipRow from "../ChipRow";
import IconButton from "../IconButton";
import RadioGroup from "../RadioGroup";
import SearchField from "../SearchField";
import SegmentedControl from "../SegmentedControl";
import Select from "../Select";
import Switch from "../Switch";
import Tabs from "../Tabs";
import TextArea from "../TextArea";
import TextField from "../TextField";
import ThemeControl from "../theme/ThemeControl";
import { GENRES } from "./fixtures";
import Specimen from "./Specimen";
import StyleGuideSection from "./StyleGuideSection";

const VARIANTS = [
  ["primary", "ابدأ القراءة"],
  ["tonal", "متابعة"],
  ["outlined", "أضف إلى قائمة"],
  ["text", "إلغاء"],
  ["link", "أنشئ حسابًا"],
  ["destructive", "حذف"],
  ["destructive-filled", "حذف نهائي"],
];

const NOVEL_TABS = [
  { value: "about", label: "نبذة" },
  { value: "chapters", label: "الفصول", count: 14 },
  { value: "reviews", label: "المراجعات", count: 6 },
  { value: "wiki", label: "موسوعة الرواية", count: 120 },
];

const PANELS = {
  about: "قصة عن أمير يعيش في الظل، وعن مدينة لا تنام.",
  chapters: "قائمة الفصول تظهر هنا.",
  reviews: "مراجعات القرّاء تظهر هنا.",
  wiki: "شخصيات الرواية وأماكنها.",
};

const PROFILE_TABS = [
  { value: "posts", label: "المنشورات" },
  { value: "works", label: "الأعمال", count: 3 },
  { value: "reading-lists", label: "القوائم" },
  { value: "points", label: "المحفظة" },
];

/** Buttons, icon buttons, chips, tabs, segmented controls and every field of the /__ui style guide. */
const DemoControls = () => {
  const { search } = useLocation();
  const [tab, setTab] = useState("chapters");
  const [period, setPeriod] = useState("weekly");
  const [readerTheme, setReaderTheme] = useState("sepia");
  const [filters, setFilters] = useState({ completed: true, new: false });
  const [query, setQuery] = useState("ظل الأمير");
  const [bio, setBio] = useState("أكتب روايات الفانتازيا منذ عشر سنوات.");
  const [terms, setTerms] = useState(true);
  const [sort, setSort] = useState("new");
  const [autoNext, setAutoNext] = useState(false);
  const [notifications, setNotifications] = useState(true);
  const profileTab = new URLSearchParams(search).get("tab") ?? "posts";
  const routeTabs = PROFILE_TABS.map((item) => {
    const params = new URLSearchParams(search);
    if (item.value === "posts") params.delete("tab");
    else params.set("tab", item.value);
    const qs = params.toString();
    return { ...item, href: `/__ui${qs ? `?${qs}` : ""}` };
  });

  return (
    <>
      <StyleGuideSection id="buttons" title="الأزرار">
        <Specimen label="الأنواع (48)">
          {VARIANTS.map(([variant, label]) => (
            <Button key={variant} variant={variant}>
              {label}
            </Button>
          ))}
        </Specimen>
        <Specimen label="مضغوط (40) مع أيقونة">
          <Button size="compact" icon={BookOpen}>
            ابدأ القراءة
          </Button>
          <Button size="compact" variant="tonal" icon={SquarePen}>
            اكتب مراجعة
          </Button>
          <Button size="compact" variant="text" trailingIcon={ChevronRight} mirror>
            عرض الكل
          </Button>
          <Button size="compact" variant="destructive" icon={Trash2}>
            حذف
          </Button>
        </Specimen>
        <Specimen label="جارٍ التحميل (العرض لا يتغيّر) ومعطّل">
          <Button loading icon={BookOpen}>
            ابدأ القراءة
          </Button>
          <Button loading variant="tonal">
            حفظ التغييرات
          </Button>
          <Button disabled>نشر</Button>
          <Button disabled variant="outlined">
            أضف إلى قائمة
          </Button>
          <Button disabled variant="text">
            إلغاء
          </Button>
        </Specimen>
        <Specimen label="رابط بشكل زر، وزر بعرض كامل">
          <Button href="/register" variant="tonal" icon={ArrowLeft} mirror>
            رجوع
          </Button>
          <Button fullWidth className="md:w-auto">
            تسجيل الدخول
          </Button>
        </Specimen>
        <Card className="flex flex-wrap items-center gap-3">
          <p className="w-full text-body-md text-on-surface-variant">داخل بطاقة: المحدَّد بدل الثانوي.</p>
          <Button variant="outlined" icon={BookmarkPlus}>
            أضف إلى قائمة
          </Button>
          <Button>متابعة</Button>
        </Card>
      </StyleGuideSection>

      <StyleGuideSection id="icon-buttons" title="أزرار الأيقونات">
        <Specimen label="عادي، ملوَّن، دائري (44)، مضغوط، صغير">
          <IconButton icon={Bell} label="الإشعارات" />
          <IconButton icon={Search} label="بحث" variant="tonal" />
          <IconButton icon={BookmarkPlus} label="أضف إلى قائمة" variant="circle" />
          <IconButton icon={Gift} label="أهدِ الكاتب" variant="circle" />
          <IconButton icon={Share2} label="مشاركة" variant="circle" />
          <IconButton icon={ArrowDownToLine} label="تنزيل" size="compact" />
          <IconButton icon={EllipsisVertical} label="خيارات" size="sm" />
        </Specimen>
        <Specimen label="رجوع (معكوس)، مضغوط ومُفعَّل، معطّل، رابط">
          <IconButton icon={ArrowLeft} mirror label="رجوع" />
          <IconButton icon={BookmarkPlus} label="محفوظة في قائمة" pressed variant="tonal" />
          <IconButton icon={Share2} label="مشاركة" disabled />
          <IconButton icon={Bell} label="الإشعارات" href="/notifications" />
        </Specimen>
      </StyleGuideSection>

      <StyleGuideSection id="chips" title="الرقائق">
        <Specimen label="رقائق تصفية (زر مضغوط)">
          <Chip selected={filters.completed} onClick={() => setFilters((f) => ({ ...f, completed: !f.completed }))}>
            مكتملة
          </Chip>
          <Chip selected={filters.new} onClick={() => setFilters((f) => ({ ...f, new: !f.new }))}>
            جديدة
          </Chip>
          <Chip icon={BookOpen}>مع أيقونة</Chip>
        </Specimen>
        <Specimen label="رقائق روابط في صف يمرّر على الجوال ويلتف على الحاسوب" layout="block">
          <ChipRow label="التصنيفات">
            {GENRES.map((genre, index) => (
              <Chip key={genre.slug} href={genre.href} selected={index === 0}>
                {genre.name}
              </Chip>
            ))}
          </ChipRow>
        </Specimen>
      </StyleGuideSection>

      <StyleGuideSection id="tabs" title="التبويبات">
        <Specimen label="داخل الصفحة (الأسهم تتنقّل، Enter يختار)" layout="block">
          <Tabs label="أقسام الرواية" items={NOVEL_TABS} value={tab} onChange={setTab}>
            {(value) => <p className="py-4 text-body-lg text-on-surface">{PANELS[value]}</p>}
          </Tabs>
        </Specimen>
        <Specimen label="تبويبات روابط (?tab=)" layout="block">
          <Tabs label="أقسام الملف الشخصي" items={routeTabs} value={profileTab} />
        </Specimen>
      </StyleGuideSection>

      <StyleGuideSection id="segmented" title="التحكم المقسّم">
        <Specimen label="فترة المتصدرين، وسمة القارئ">
          <SegmentedControl
            label="الفترة"
            value={period}
            onChange={setPeriod}
            options={[
              { value: "weekly", label: "أسبوعي" },
              { value: "monthly", label: "شهري" },
              { value: "all", label: "الكل" },
            ]}
          />
          <SegmentedControl
            label="سمة الصفحة"
            value={readerTheme}
            onChange={setReaderTheme}
            options={[
              { value: "light", label: "فاتحة", icon: Sun },
              { value: "sepia", label: "ورقية", icon: BookOpen },
              { value: "dark", label: "داكنة", icon: Moon },
            ]}
          />
          <ThemeControl />
        </Specimen>
      </StyleGuideSection>

      <StyleGuideSection id="fields" title="حقول الإدخال">
        <div className="grid gap-6 md:grid-cols-2">
          <Specimen label="البحث: فارغ، ومع نص (زر المسح)" layout="stack">
            <SearchField onSubmit={() => {}} />
            <SearchField value={query} onChange={setQuery} onSubmit={() => {}} label="بحث في الروايات" />
          </Specimen>
          <Specimen label="حقل نصي: فارغ، ممتلئ مع مساعدة" layout="stack">
            <TextField label="البريد الإلكتروني" type="email" autoComplete="off" />
            <TextField
              label="اسم المستخدم"
              defaultValue="sard_reader"
              helper="أحرف إنجليزية وأرقام فقط."
              autoComplete="off"
            />
          </Specimen>
          <Specimen label="خطأ، كلمة مرور، معطّل" layout="stack">
            <TextField label="البريد الإلكتروني" defaultValue="sard@" error="أدخل بريدًا إلكترونيًا صحيحًا." />
            <TextField label="كلمة المرور" type="password" defaultValue="secret-123" autoComplete="off" />
            <TextField label="الاسم الظاهر" defaultValue="قارئ سرد" disabled />
          </Specimen>
          <Specimen label="نص طويل مع عدّاد، وقائمة اختيار" layout="stack">
            <TextArea
              label="نبذة عنك"
              value={bio}
              onChange={(event) => setBio(event.target.value)}
              maxLength={160}
              showCount
            />
            <Select
              label="التصنيف"
              defaultValue="fantasy"
              options={GENRES.slice(0, 5).map((genre) => ({ value: genre.slug, label: genre.name }))}
            />
          </Specimen>
        </div>
      </StyleGuideSection>

      <StyleGuideSection id="choices" title="الاختيارات">
        <div className="grid gap-6 md:grid-cols-3">
          <Specimen label="مربعات الاختيار" layout="tight">
            <Checkbox
              label="عمري 13 سنة أو أكثر"
              checked={terms}
              onChange={(event) => setTerms(event.target.checked)}
            />
            <Checkbox label="غير محدد" defaultChecked={false} />
            <Checkbox label="جزئي" indeterminate />
            <Checkbox label="معطّل" disabled defaultChecked />
          </Specimen>
          <Specimen label="أزرار الاختيار" layout="stack">
            <RadioGroup
              legend="الترتيب"
              value={sort}
              onChange={setSort}
              options={[
                { value: "new", label: "الأحدث" },
                { value: "top", label: "الأعلى تقييمًا", description: "حسب متوسط المراجعات" },
                { value: "old", label: "الأقدم", disabled: true },
              ]}
            />
          </Specimen>
          <Specimen label="المفاتيح" layout="tight">
            <Switch label="الانتقال التلقائي للفصل التالي" checked={autoNext} onChange={setAutoNext} />
            <Switch
              label="إشعارات الفصول الجديدة"
              description="نخبرك حين ينشر الكاتب فصلًا."
              checked={notifications}
              onChange={setNotifications}
            />
            <Switch label="معطّل" checked disabled />
          </Specimen>
        </div>
      </StyleGuideSection>
    </>
  );
};

export default DemoControls;
