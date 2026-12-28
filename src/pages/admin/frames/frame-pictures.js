/** A stored frame, or a form's draft of one, as an Avatar takes it: with one picture still missing, the other in its place. */
export const picturesOf = ({ imageUrl, stillImageUrl }) =>
  imageUrl || stillImageUrl ? { image: imageUrl || null, stillImage: stillImageUrl || imageUrl } : null;
