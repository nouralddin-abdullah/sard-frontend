import { accountApi, accountState, tokenIssued } from "./account.js";
import { MY_NAME, worn } from "./badges.js";
import { contestApi, contestState } from "./contests.js";
import { discoverApi, discoverState } from "./discover.js";
import { wornFrame } from "./frames.js";
import { OTHER_LIST_ID, memberApi, memberState } from "./member.js";
import { NOVEL, novelApi, novelPath, novelState } from "./novel-page.js";
import { POSTS, profileApi, profileState } from "./profile.js";
import { BOOK, LONG, readerApi, readerPath, readerState } from "./reader.js";

// Every place that names a member, for the tests of what stands beside a name (tests/badges.spec.js) and round a picture
// (tests/frames.spec.js): its address, its fixtures, what opens it (`act`), where on the page it is (`within`) and how many
// members it shows at least. `pictures`, how many of their pictures, where that is another number.

export const LONG_NAME = "عبدالرحمن بن عبدالله السالم الطويل الاسم جدًا جدًا";
const LATIN_NAME = "Alexander Constantine Wellington-Smythe";

/** Gives the first names an answer has long ones, an Arabic and a Latin one by turns. */
export const lengthenNames = (page) =>
  page.addInitScript(
    (names) => {
      let next = 0;
      const given = new Map();
      const walk = (value) => {
        if (Array.isArray(value)) value.forEach(walk);
        else if (value && typeof value === "object") {
          for (const [key, shown] of [["userName", "displayName"], ["senderUserName", "senderDisplayName"], ["ownerUserName", "ownerDisplayName"]]) {
            if (!value[key] || !value[shown]) continue;
            if (!given.has(value[key])) given.set(value[key], names[next++ % names.length]);
            value[shown] = given.get(value[key]);
          }
          Object.values(value).forEach(walk);
        }
        return value;
      };
      const { fetch } = window;
      window.fetch = async (...args) => {
        const response = await fetch(...args);
        const read = response.json.bind(response);
        response.json = async () => walk(await read());
        return response;
      };
    },
    [LONG_NAME, LATIN_NAME]
  );

export const PLACES = {
  "a novel's author, its supporters and its gifts": { path: novelPath(NOVEL), api: (page) => novelApi(page, novelState()), least: 7 },
  reviews: {
    path: novelPath(NOVEL),
    api: (page) => novelApi(page, novelState()),
    act: (page) => page.getByRole("tab", { name: /المراجعات/ }).click(),
    within: '[role="tabpanel"]',
    least: 2,
  },
  "a chapter's comments": {
    path: readerPath(BOOK, LONG),
    api: (page) => readerApi(page, readerState()),
    act: (page) => page.getByRole("button", { name: /تعليق/ }).last().click(),
    within: "dialog[open]",
    least: 3,
  },
  "a post and its comments": { path: `/profile/${MY_NAME}?post=${POSTS[0].id}`, api: (page) => profileApi(page, profileState()), within: "dialog[open]", least: 4 },
  "her posts": { path: `/profile/${MY_NAME}`, api: (page) => profileApi(page, profileState()), within: "main article", least: 10 },
  followers: {
    path: `/profile/${MY_NAME}`,
    api: (page) => profileApi(page, profileState()),
    act: (page) => page.getByRole("button", { name: /المتابِعون/ }).click(),
    within: "dialog[open]",
    least: 20,
  },
  "the search for members": { path: "/search?q=نور", api: (page) => discoverApi(page, discoverState()), act: (page) => page.getByText("أشخاص").first().click(), least: 2 },
  "a novel's supporters": { path: `/novel/${encodeURIComponent(NOVEL.slug)}/supporters`, api: (page) => discoverApi(page, discoverState()), least: 24 },
  "the leaderboard": { path: "/leaderboard", api: (page) => discoverApi(page, discoverState()), least: 10 },
  "blocked members": { path: "/settings", api: (page) => accountApi(page, accountState()), token: () => tokenIssued(60), least: 20 },
  notifications: { path: "/notifications", api: (page) => memberApi(page, memberState()), sentence: true, least: 15 },
  "a reading list's owner": {
    path: `/reading-list/${OTHER_LIST_ID}`,
    api: (page) => {
      const state = memberState();
      Object.assign(state.lists[OTHER_LIST_ID], { badge: worn("reader", 2), frame: wornFrame("cat"), ownerDisplayName: LONG_NAME });
      return memberApi(page, state);
    },
    least: 1,
  },
  "a competition's entries": { path: "/contests/im-special", api: (page) => contestApi(page, contestState({ competition: "endedWinners" })), least: 5, pictures: 0 },
};
