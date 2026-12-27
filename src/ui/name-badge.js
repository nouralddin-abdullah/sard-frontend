/**
 * What a member's badge is called where only its picture is seen: «شارة القارئ، المستوى 2». The first level isn't said: the
 * badge may have only that one, and then it has no levels. `badge` is the one that comes with every name in the API's
 * answers ({ key, level, name, image }); without one it is "".
 */
export const badgeLabel = (t, badge) => {
  if (!badge?.name) return "";
  return badge.level > 1 ? t("ui.badge.withLevel", { name: badge.name, level: badge.level }) : t("ui.badge.label", { name: badge.name });
};
