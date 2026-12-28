// Every kept answer that may have her in it: each comes with the badge and the frame she wore when it was read.
const WITH_HER = [
  "user-data",
  "novel",
  "chapterComments",
  "paragraphComments",
  "postComments",
  "commentReplies",
  "novel-reviews",
  "userPosts",
  "post",
  "top-supporters",
  "recent-gifts",
  "global-leaderboard",
  "searchUsers",
  "followers-list",
  "following-list",
  "readingList",
  "competition",
  "competition-novels",
];

/** What she wears now ({ badge } or { frame }, as the server answers it), wherever she is seen: at once in her own profile. */
export const showWorn = (queryClient, worn) => {
  // ["me"] and what is under it (the settings' own reading).
  queryClient.setQueriesData({ queryKey: ["me"] }, (me) => (me ? { ...me, ...worn } : me));
  // The others are read again when she next comes to them, not now.
  for (const key of WITH_HER) queryClient.invalidateQueries({ queryKey: [key], refetchType: "none" });
};
