import "../../locale/badges";
import "../../locale/frames";
import "../../locale/profile";
import "../../locale/comments";
import "../../locale/readingLists";
import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { House, UserRoundX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import PageMeta from "../../components/common/PageMeta";
import AboutMe from "../../components/profile/AboutMe";
import Library from "../../components/profile/Library";
import MyNovels from "../../components/profile/MyNovels";
import useBlockActions from "../../components/profile/useBlockActions";
import { useGetLoggedInUser } from "../../hooks/user/useGetLoggedInUser";
import { useGetUserByUsername } from "../../hooks/user/useGetUserByUsername";
import { useGetUserWorks } from "../../hooks/work/useGetUserWorks";
import Button from "../../ui/Button";
import Container from "../../ui/Container";
import EmptyState from "../../ui/EmptyState";
import ErrorState from "../../ui/ErrorState";
import Tabs from "../../ui/Tabs";
import ProfileBanner from "./member/ProfileBanner";
import ProfileHeader from "./member/ProfileHeader";
import ProfileSkeleton from "./member/ProfileSkeleton";
import {
  WORKS_PAGE_SIZE,
  currentTab,
  displayNameOf,
  freshUrl,
  profileMeta,
  profilePath,
  profileView,
  tabHref,
  tabsFor,
} from "./member/profile-state";

// What opens on demand loads on demand: the wallet (the owner's tab), the follow lists, a shared post.
const PointsWallet = lazy(() => import("../../components/profile/PointsWallet"));
const FollowersModal = lazy(() => import("../../components/profile/FollowersModal"));
const PostSheet = lazy(() => import("./member/PostSheet"));

/**
 * A member's profile, /profile/:username (docs/design/page-inventory.md Phase 3B and 3C): the header (ProfileHeader:
 * banner, avatar, the h1, @username, bio, links, joined, counts, follow / block or «تعديل الملف»), then the route tabs
 * ?tab=about-me (posts) | my-works | reading-lists | points (the owner's wallet), unchanged URLs as real links, and the
 * chosen tab. ?post={id} opens that post in a sheet over the profile (PostSheet). A skeleton while the profile loads;
 * «المستخدم غير موجود» for a name nobody has (404, also a member who blocked her); a failure with a retry.
 *
 * Her own profile is her my-profile (no second request, as before); anyone else's is GET /api/User/{name}. An old user
 * name (she renamed herself, or an email address was replaced by a handle) still finds the member: the address moves to
 * the current name without a reload, keeping the tab, so links, the canonical and shares use it. The head tags are the
 * old page's (profileMeta; tests/seo-meta/golden.json): «روايات …» for an author, noindex, follow for a member without
 * a public novel and for a profile that doesn't exist.
 */
const ProfilePage = () => {
  const { t } = useTranslation();
  const { username } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const me = useGetLoggedInUser();
  const loggedInUser = me.data?.id ? me.data : null;
  // Only fetch the user by name when it isn't her own profile.
  const own = Boolean(loggedInUser) && loggedInUser.userName?.toLowerCase() === username?.toLowerCase();
  const fetched = useGetUserByUsername(own ? null : username);
  const user = own ? loggedInUser : fetched.data;
  const pending = own ? me.isLoading : fetched.isPending;
  const imageVersion = own ? me.dataUpdatedAt : fetched.dataUpdatedAt;

  // An old name found the member under the current one: move the address there, keeping the tab and the post.
  const currentUserName = fetched.data?.userName;
  useEffect(() => {
    if (!currentUserName || !username || currentUserName.toLowerCase() === username.toLowerCase()) return;
    queryClient.setQueryData(["user-data", currentUserName], fetched.data);
    navigate(`${profilePath(currentUserName)}${location.search}${location.hash}`, { replace: true });
  }, [currentUserName, username, fetched.data, queryClient, navigate, location.search, location.hash]);

  // Whether the member is an author (the head tags), from the works tab's own first page, asked once.
  const { data: publicWorks } = useGetUserWorks({ userId: user?.id, pageSize: WORKS_PAGE_SIZE, enabled: !own && Boolean(user?.id) });
  const publicNovelCount = publicWorks?.pages?.[0]?.totalItemsCount;
  const meta = profileMeta({ user, username, pending, publicNovelCount, publicNovels: publicWorks?.pages?.[0]?.items });
  const name = displayNameOf(user, username);

  // The follow lists (a sheet), opened from the counts.
  const [follows, setFollows] = useState(null);
  const [followsOpen, setFollowsOpen] = useState(false);
  const openFollows = useCallback((tab) => {
    setFollows(tab);
    setFollowsOpen(true);
  }, []);

  // Unblocking from a tab that says what the block hides.
  const block = useBlockActions(user?.id);

  // A shared post: ?post={id}. Closing it takes the parameter off the address (the tab stays).
  const postId = searchParams.get("post");
  const [shownPost, setShownPost] = useState(postId);
  if (postId && postId !== shownPost) setShownPost(postId);
  const closePost = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("post");
    setSearchParams(next, { replace: true });
  };

  const view = profileView({ user, pending, error: own ? me.error : fetched.error });
  const tab = currentTab(searchParams.get("tab"), own);
  const signedIn = Boolean(loggedInUser);
  const blocked = !own && Boolean(user?.isBlockedByMe);

  let content;
  if (view === "loading") {
    content = <ProfileSkeleton />;
  } else if (view === "missing") {
    content = (
      <div className="pt-6">
        <EmptyState
          icon={UserRoundX}
          titleAs="h1"
          title={t("profile.missing.title")}
          description={t("profile.missing.message")}
          action={
            <Button href="/" size="compact" icon={House}>
              {t("profile.missing.home")}
            </Button>
          }
        />
      </div>
    );
  } else if (view === "failed") {
    content = (
      <div className="flex flex-col gap-3 pt-2">
        <h1 className="text-headline-sm text-on-surface lg:text-headline-md">{t("profile.failed.title")}</h1>
        <ErrorState
          error={fetched.error}
          message={t("profile.failed.message")}
          onRetry={() => fetched.refetch()}
          retrying={fetched.isFetching}
        />
      </div>
    );
  } else {
    const tabProps = { name, blocked, onUnblock: () => block.apply(false), unblocking: block.pending };
    content = (
      <>
        <ProfileBanner src={freshUrl(user.profileBanner, imageVersion)} />
        {/* On desktop the profile is a start column beside the tabs, so the posts keep a reading width. */}
        <div className="lg:grid lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start lg:gap-10 xl:grid-cols-[20rem_minmax(0,1fr)]">
          <ProfileHeader
            user={user}
            own={own}
            signedIn={signedIn}
            name={name}
            imageVersion={imageVersion}
            onOpenFollows={openFollows}
          />
          <div className="min-w-0">
            <Tabs
              label={t("profile.tabs.label")}
              value={tab}
              replace
              items={tabsFor(own).map((value) => ({ value, label: t(`profile.tabs.${value}`), href: tabHref(user.userName, value) }))}
              className="mt-6"
            />
            {tab === "about-me" && <AboutMe userData={user} isOwnProfile={own} {...tabProps} />}
            {tab === "my-works" && <MyNovels userId={user.id} isOwnProfile={own} name={name} />}
            {tab === "reading-lists" && <Library username={user.userName} own={own} {...tabProps} />}
            {tab === "points" && own && (
              <Suspense fallback={null}>
                <PointsWallet />
              </Suspense>
            )}
          </div>
        </div>
        {follows && (
          <Suspense fallback={null}>
            <FollowersModal
              isOpen={followsOpen}
              onClose={() => setFollowsOpen(false)}
              userId={user.id}
              initialTab={follows}
              name={name}
              own={own}
              counts={{ followers: Number(user.totalFollowers) || 0, following: Number(user.totalFollowing) || 0 }}
            />
          </Suspense>
        )}
      </>
    );
  }

  return (
    <>
      {/* Set once the profile is known (as the old page did): never a passing title or robots while it loads. */}
      {view !== "loading" && (
        <PageMeta
          title={meta.title}
          description={meta.description}
          path={meta.path}
          robots={meta.robots}
          type="profile"
          jsonLd={meta.jsonLd}
        />
      )}
      <Container width="page" className="pt-0 md:pt-6 lg:pt-8">
        {content}
      </Container>
      {shownPost && (
        <Suspense fallback={null}>
          <PostSheet postId={shownPost} open={Boolean(postId)} onClose={closePost} />
        </Suspense>
      )}
    </>
  );
};

export default ProfilePage;
