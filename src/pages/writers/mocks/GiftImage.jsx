// The gift pictures the site serves (public/gifts, the same files the API's gift catalogue points to).
const FILES = { rose: "/gifts/rose.png", book: "/gifts/book.png", crown: "/gifts/crown.png" };

/** A gift's picture in an illustration: 40 square, lazy, decorative (its name is written next to it). */
const GiftImage = ({ gift }) => (
  <img
    src={FILES[gift]}
    alt=""
    width={40}
    height={40}
    loading="lazy"
    decoding="async"
    draggable={false}
    className="size-10 shrink-0 object-contain"
  />
);

export default GiftImage;
