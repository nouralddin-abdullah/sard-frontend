// The cached notifications as a read changes them, before the server answers: the lists (["notifications", unreadOnly],
// infinite queries of { notifications, unreadCount, ... } pages) and the unread count the header's bell and the bottom
// nav show (["notifications", "unread-count"]). The mark-read hooks apply these at once and put the snapshot back when
// the server refuses.

const COUNT_KEY = ["notifications", "unread-count"];

const isList = (key) => key[0] === "notifications" && key[1] !== "unread-count";

/** Everything cached under "notifications", to restore after a refused write. */
export const snapshot = (queryClient) => queryClient.getQueriesData({ queryKey: ["notifications"] });

export const restore = (queryClient, saved) => {
  for (const [key, data] of saved ?? []) queryClient.setQueryData(key, data);
};

const updateLists = (queryClient, update) => {
  for (const [key, data] of queryClient.getQueriesData({ queryKey: ["notifications"] })) {
    if (!isList(key) || !data?.pages) continue;
    queryClient.setQueryData(key, {
      ...data,
      pages: data.pages.map((page) => (page?.notifications ? update(page) : page)),
    });
  }
};

/** Whether the cached lists hold this notification unread. */
const isUnread = (queryClient, id) =>
  queryClient
    .getQueriesData({ queryKey: ["notifications"] })
    .some(
      ([key, data]) =>
        isList(key) && data?.pages?.some((page) => page?.notifications?.some((item) => item.id === id && !item.isRead))
    );

/** One notification read: its row loses the dot, and the bell's count goes down by one (when it was unread). */
export const markOneRead = (queryClient, id) => {
  const wasUnread = isUnread(queryClient, id);
  updateLists(queryClient, (page) => ({
    ...page,
    notifications: page.notifications.map((item) => (item.id === id ? { ...item, isRead: true } : item)),
    unreadCount: wasUnread ? Math.max(0, (Number(page.unreadCount) || 0) - 1) : page.unreadCount,
  }));
  if (wasUnread) {
    queryClient.setQueryData(COUNT_KEY, (count) =>
      count ? { ...count, unreadCount: Math.max(0, (Number(count.unreadCount) || 0) - 1) } : count
    );
  }
};

/** Every notification read: no dots, and a bell without its dot. */
export const markEveryRead = (queryClient) => {
  updateLists(queryClient, (page) => ({
    ...page,
    notifications: page.notifications.map((item) => (item.isRead ? item : { ...item, isRead: true })),
    unreadCount: 0,
  }));
  queryClient.setQueryData(COUNT_KEY, (count) => (count ? { ...count, unreadCount: 0 } : count));
};
