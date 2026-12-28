import { BookOpen, EllipsisVertical, Eye, Flag, Star, Trash2 } from "lucide-react";
import { formatCompact, formatNumber, formatScore } from "../format";
import BadgePicture from "../BadgePicture";
import IconButton from "../IconButton";
import MemberName from "../MemberName";
import Menu from "../Menu";
import MenuItem from "../MenuItem";
import NameBadge from "../NameBadge";
import AuthorLine from "../novel/AuthorLine";
import ChapterRow from "../novel/ChapterRow";
import { COVER_SIZES } from "../novel/cover-sizes";
import CoverGrid from "../novel/CoverGrid";
import NovelCover from "../novel/NovelCover";
import NovelRow from "../novel/NovelRow";
import NovelTile from "../novel/NovelTile";
import PicksMosaic from "../novel/PicksMosaic";
import RankedItem from "../novel/RankedItem";
import Shelf from "../novel/Shelf";
import Stat from "../novel/Stat";
import StatusPill from "../novel/StatusPill";
import { AVATAR_URL, BROKEN_IMAGE, NOVELS } from "./fixtures";
import Specimen from "./Specimen";
import StyleGuideSection from "./StyleGuideSection";

const stats = (novel) => [
  <Stat key="views" icon={Eye} value={formatCompact(novel.views)} label={`${formatCompact(novel.views)} قراءة`} />,
  <Stat key="score" icon={Star} value={formatScore(novel.score)} label={`التقييم ${formatScore(novel.score)}`} />,
  <Stat
    key="chapters"
    icon={BookOpen}
    value={formatNumber(novel.chapters)}
    label={`الفصول: ${formatNumber(novel.chapters)}`}
  />,
];

// From the site's own files (public/app-files), where the server's addresses lead too.
const BADGE_PICTURE = "/app-files/badges/1/reader-2.webp";
const BADGE = { key: "reader", level: 2, name: "القارئ", image: "/app-files/badges/1/reader-2-small.webp" };

const CHAPTERS = [
  { id: 1, title: "الفصل الأول: البداية", date: "منذ 3 أشهر", read: true, views: 1250 },
  { id: 2, title: "الفصل الثاني: مدينة لا تنام", date: "منذ شهرين", read: true, views: 980 },
  {
    id: 3,
    title: "الفصل الثالث: الظل الذي يتبعني في كل مكان أذهب إليه منذ تلك الليلة",
    date: "منذ أسبوع",
    current: true,
  },
  { id: 4, title: "الفصل الرابع: الباب المغلق", date: "منذ 3 أيام", locked: true },
];

/** Covers, tiles, rows, shelves, grids, chapter rows and novel meta of the /__ui style guide. */
const DemoNovels = () => (
  <>
    <StyleGuideSection id="covers" title="الأغلفة">
      <Specimen label="غلاف، بلا غلاف، غلاف معطوب، وأحجام 48 و 64 و 112">
        <NovelCover src={NOVELS[0].coverUrl} title={NOVELS[0].title} className="w-28" sizes={COVER_SIZES.shelf} />
        <NovelCover src={null} title="رواية بلا غلاف" className="w-28" />
        <NovelCover src={BROKEN_IMAGE} title="غلاف معطوب" className="w-28" />
        <NovelCover src={NOVELS[3].coverUrl} title={NOVELS[3].title} className="w-16" sizes={COVER_SIZES.row} />
        <NovelCover src={NOVELS[4].coverUrl} title={NOVELS[4].title} className="w-12" sizes={COVER_SIZES.ranked} />
      </Specimen>
    </StyleGuideSection>

    <Shelf title="الأكثر رواجًا" href="/search?sort=trending">
      {NOVELS.map((novel) => (
        <NovelTile
          key={novel.id}
          href={novel.href}
          title={novel.title}
          coverUrl={novel.coverUrl}
          meta={novel.author}
          sizes={COVER_SIZES.shelf}
        />
      ))}
    </Shelf>

    <StyleGuideSection id="grid" title="شبكة الأغلفة">
      <CoverGrid label="روايات فانتازيا">
        {NOVELS.slice(0, 8).map((novel) => (
          <NovelTile key={novel.id} href={novel.href} title={novel.title} coverUrl={novel.coverUrl} meta="فانتازيا" />
        ))}
      </CoverGrid>
    </StyleGuideSection>

    <StyleGuideSection id="picks" title="مختارات لك">
      <PicksMosaic label="مختارات لك" items={NOVELS.slice(0, 10)} />
    </StyleGuideSection>

    <StyleGuideSection id="rows" title="صفوف الروايات والترتيب">
      <div className="grid gap-x-10 gap-y-6 lg:grid-cols-2">
        <Specimen label="صف رواية (نتائج البحث) مع قائمة خيارات" layout="block">
          <ul className="divide-y divide-outline-variant">
            {NOVELS.slice(0, 3).map((novel) => (
              <li key={novel.id}>
                <NovelRow
                  href={novel.href}
                  title={novel.title}
                  coverUrl={novel.coverUrl}
                  author={novel.author}
                  synopsis={novel.summary}
                  stats={stats(novel)}
                  actions={
                    <Menu
                      label={`خيارات «${novel.title}»`}
                      trigger={(props) => (
                        <IconButton icon={EllipsisVertical} label={`خيارات «${novel.title}»`} {...props} />
                      )}
                    >
                      <MenuItem icon={Flag}>إبلاغ</MenuItem>
                      <MenuItem icon={Trash2} destructive>
                        إزالة من المكتبة
                      </MenuItem>
                    </Menu>
                  }
                />
              </li>
            ))}
          </ul>
        </Specimen>
        <Specimen label="الترتيب: 1–3 بالوزن، ثم الباقي" layout="block">
          <ol>
            {[1, 2, 3, 4, 12].map((rank, index) => {
              const novel = NOVELS[index + 3];
              return (
                <li key={rank}>
                  <RankedItem
                    rank={rank}
                    href={novel.href}
                    title={novel.title}
                    coverUrl={novel.coverUrl}
                    author={novel.author}
                    stats={stats(novel).slice(0, 2)}
                  />
                </li>
              );
            })}
          </ol>
        </Specimen>
      </div>
    </StyleGuideSection>

    <StyleGuideSection id="chapters" title="الفصول والبيانات">
      <div className="grid gap-x-10 gap-y-6 lg:grid-cols-2">
        <Specimen label="فصل مقروء، الحالي، مقفل" layout="block">
          <ol className="divide-y divide-outline-variant overflow-hidden rounded-card bg-surface-container">
            {CHAPTERS.map((chapter) => (
              <li key={chapter.id}>
                <ChapterRow
                  href={`${NOVELS[0].href}/chapter/${chapter.id}`}
                  title={chapter.title}
                  date={chapter.date}
                  read={chapter.read}
                  current={chapter.current}
                  locked={chapter.locked}
                  views={chapter.views}
                />
              </li>
            ))}
          </ol>
        </Specimen>
        <div className="flex flex-col gap-6">
          <Specimen label="إحصاءات (16 بينها)" layout="stats">
            {stats(NOVELS[1])}
          </Specimen>
          <Specimen label="الكاتب: رابط مع شارة، ونص داخل رابط آخر">
            <AuthorLine name="سارة الكاتبة" username="author1" avatarUrl={AVATAR_URL} badge />
            <AuthorLine name="Mona K." />
          </Specimen>
          <Specimen label="الاسم وشارته: 20 في القوائم، و28 داخل عنوان، والاسم الطويل يُقصّ والشارة تبقى كاملة">
            <MemberName name="سارة الكاتبة" badge={BADGE} className="text-title-sm text-on-surface" />
            <span className="flex w-40">
              <MemberName name="Alexander Constantine Wellington" badge={BADGE} className="text-title-sm text-on-surface" />
            </span>
            <span className="text-headline-sm text-on-surface">
              ليلى نور
              <NameBadge badge={BADGE} size={28} inline />
            </span>
          </Specimen>
          <Specimen label="صورة الشارة: مكتسبة، وغير مكتسبة، وتعذّر تحميلها">
            <BadgePicture src={BADGE_PICTURE} className="w-24" />
            <BadgePicture src={BADGE_PICTURE} earned={false} className="w-24" />
            <BadgePicture src={null} className="w-24" />
          </Specimen>
          <Specimen label="حالة الرواية">
            <StatusPill status="Ongoing" />
            <StatusPill status="Completed" />
            <StatusPill status="Hiatus" />
          </Specimen>
        </div>
      </div>
    </StyleGuideSection>
  </>
);

export default DemoNovels;
