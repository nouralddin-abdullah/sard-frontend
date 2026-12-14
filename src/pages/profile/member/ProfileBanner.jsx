import { useState } from "react";

/**
 * A profile's banner, or a quiet wash of the surface tones when there is none or it fails (as the app's). Full width on
 * phones, a rounded panel inside the page from 768. Decorative: the name is the page's h1.
 */
const ProfileBanner = ({ src }) => {
  const [failed, setFailed] = useState(null);
  return (
    <div className="relative -mx-4 h-28 overflow-hidden bg-linear-to-b from-surface-container-highest to-surface-container sm:h-36 md:mx-0 md:h-44 md:rounded-card lg:h-52">
      {src && failed !== src && (
        <img
          src={src}
          alt=""
          decoding="async"
          fetchPriority="high"
          onError={() => setFailed(src)}
          className="absolute inset-0 size-full object-cover"
        />
      )}
    </div>
  );
};

export default ProfileBanner;
