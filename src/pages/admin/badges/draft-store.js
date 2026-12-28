import { draftStore } from "../draft-store.js";

// What was typed in a badge's form and not saved yet (pages/admin/draft-store).
export const { readDraft, keepDraft, dropDraft } = draftStore("sard-badge-form", (draft) => Array.isArray(draft.levels));
