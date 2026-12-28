import { useState } from "react";
import { Bell, BookOpen, CircleCheck, LibraryBig } from "lucide-react";
import Avatar from "../Avatar";
import Breadcrumbs from "../Breadcrumbs";
import Button from "../Button";
import Card from "../Card";
import CountBadge from "../CountBadge";
import Dot from "../Dot";
import EmptyState from "../EmptyState";
import ErrorRetryPanel from "../ErrorRetryPanel";
import ErrorState from "../ErrorState";
import Icon from "../Icon";
import LoadMore from "../LoadMore";
import Pagination from "../Pagination";
import Pill from "../Pill";
import ProgressBar from "../ProgressBar";
import Skeleton from "../Skeleton";
import SkeletonRegion from "../SkeletonRegion";
import Spinner from "../Spinner";
import StarRating from "../StarRating";
import { AVATAR_URL, AVATAR_URL_2, BROKEN_IMAGE } from "./fixtures";
import Specimen from "./Specimen";
import StyleGuideSection from "./StyleGuideSection";

const FRAME = { key: "cat", name: "قطة المكتبة", stillImage: "/app-files/frames/1/cat-still.webp" };

/** Avatars, badges, loading/empty/error states, paging and rating stars of the /__ui style guide. */
const DemoFeedback = () => {
  const [items, setItems] = useState(10);
  const [loading, setLoading] = useState(false);
  const [rating, setRating] = useState(4);

  const loadMore = () => {
    setLoading(true);
    window.setTimeout(() => {
      setItems((count) => count + 10);
      setLoading(false);
    }, 600);
  };

  return (
    <>
      <StyleGuideSection id="avatars" title="الصور الرمزية والشارات">
        <Specimen label="الأحجام: 24، 32، 40، 48، 64، 96، 128">
          {[24, 32, 40, 48, 64, 96, 128].map((size) => (
            <Avatar key={size} src={size % 64 === 0 ? AVATAR_URL_2 : AVATAR_URL} name="سارة الكاتبة" size={size} />
          ))}
        </Specimen>
        <Specimen label="الحرف الأول (بعد «ال»)، صورة معطوبة، بلا اسم">
          <Avatar name="الشَّبح" size={48} />
          <Avatar name="Mona K." size={48} />
          <Avatar name="سارة" size={48} />
          <Avatar src={BROKEN_IMAGE} name="يوسف" size={48} />
          <Avatar size={48} />
        </Specimen>
        <Specimen label="بإطار: 1.2 من عرض الصورة، فوقها، ولا يأخذ مكانًا">
          {[32, 48, 96].map((size) => (
            <Avatar key={size} name="سارة الكاتبة" size={size} frame={FRAME} isPreview />
          ))}
        </Specimen>
        <Specimen label="عدّاد (معكوس، 99+)، نقطة غير مقروء، شارات">
          <CountBadge count={3} label="3 إشعارات" />
          <CountBadge count={42} label="42 إشعارًا" />
          <CountBadge count={120} label="أكثر من 99 إشعارًا" />
          <CountBadge count={14} tone="neutral" label="14 فصلًا" />
          <span className="relative inline-flex">
            <Icon icon={Bell} size={24} />
            <Dot ring label="لديك إشعارات غير مقروءة" className="absolute -end-0.5 -top-0.5" />
          </span>
          <Pill>مستمرة</Pill>
          <Pill icon={CircleCheck}>مكتملة</Pill>
          <Pill variant="new">جديد</Pill>
          <Pill>الكاتب</Pill>
        </Specimen>
      </StyleGuideSection>

      <StyleGuideSection id="states" title="التحميل والفراغ والخطأ">
        <Specimen label="هياكل التحميل بشكل المحتوى">
          <SkeletonRegion className="flex w-full items-start gap-3">
            <Skeleton variant="cover" className="w-16 shrink-0" />
            <span className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton variant="text" className="text-title-sm" />
              <Skeleton variant="text" lines={2} className="text-body-md" />
            </span>
            <Skeleton variant="avatar" className="size-10 shrink-0" />
          </SkeletonRegion>
        </Specimen>
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <EmptyState
              icon={BookOpen}
              title="لا روايات في هذه القائمة بعد"
              description="أضف روايات من صفحة أي رواية بزر «أضف إلى قائمة»."
              action={
                <Button size="compact" href="/search">
                  اكتشف روايات
                </Button>
              }
            />
          </Card>
          <Card>
            <EmptyState
              icon={LibraryBig}
              title="سجّل الدخول لترى مكتبتك"
              description="تابع ما تقرؤه وقوائمك من أي جهاز."
              action={
                <Button size="compact" href="/login?returnUrl=%2Flibrary">
                  تسجيل الدخول
                </Button>
              }
            />
          </Card>
          <Card>
            <ErrorState onRetry={() => {}} />
          </Card>
          <div className="flex flex-col gap-4">
            <ErrorRetryPanel message="تعذّر تحميل الأكثر رواجًا." onRetry={() => {}} />
            <div className="flex items-center gap-4">
              <Spinner label="جارٍ التحميل…" />
              <Spinner size={16} />
            </div>
            <ProgressBar value={0} label="تقدّم القراءة" />
            <ProgressBar value={40} label="تقدّم القراءة" />
            <ProgressBar value={100} label="تقدّم الرفع" />
          </div>
        </div>
      </StyleGuideSection>

      <StyleGuideSection id="navigation" title="التنقل">
        <Specimen label="مسار التنقل" layout="block">
          <Breadcrumbs
            items={[
              { label: "سرد", href: "/" },
              { label: "روايات فانتازيا", href: "/genre/fantasy" },
              { label: "ظل الأمير" },
            ]}
          />
        </Specimen>
        <Specimen label="ترقيم الصفحات: الأولى، السادسة، الأخيرة (من 12)" layout="stack">
          <Pagination page={1} totalPages={12} />
          <Pagination page={6} totalPages={12} />
          <Pagination page={12} totalPages={12} />
        </Specimen>
        <Specimen
          label={`عرض المزيد (${items} عنصرًا ظاهرًا)، أثناء التحميل، وعند الفشل`}
          layout="stack"
        >
          <LoadMore hasMore onLoadMore={loadMore} loading={loading} loadedCount={items} autoPages={0} />
          <LoadMore hasMore onLoadMore={() => {}} loading autoPages={0} />
          <LoadMore hasMore onLoadMore={() => {}} error={new Error("network")} autoPages={0} />
        </Specimen>
      </StyleGuideSection>

      <StyleGuideSection id="rating" title="التقييم">
        <Specimen label="عرض: 4.5، 3.7، 0، 5 (14 في الصفوف)">
          <StarRating value={4.5} />
          <StarRating value={3.7} />
          <StarRating value={0} />
          <StarRating value={5} size={14} />
        </Specimen>
        <Specimen label={`إدخال (الأسهم تغيّر القيمة): ${rating}`}>
          <StarRating value={rating} onChange={setRating} />
        </Specimen>
      </StyleGuideSection>
    </>
  );
};

export default DemoFeedback;
