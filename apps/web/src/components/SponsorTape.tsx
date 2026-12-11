import sponsorData from "../data/current_sponsors.json";

const LOGO = "h-10 w-auto object-contain";

export default function SponsorTape() {
  return (
    <div className="relative w-full overflow-hidden py-6 opacity-70 isolate">
      {/* The logos are drawn twice so the loop has no gap. With reduced motion they sit still and wrap. */}
      <div className="flex w-max items-center gap-16 animate-sponsor-scroll max-md:[animation-duration:16s] will-change-transform backface-hidden motion-reduce:animate-none motion-reduce:w-full motion-reduce:flex-wrap motion-reduce:justify-center">
        {sponsorData.map((s) => (
          <img key={`a-${s.name}`} src={s.image} alt={s.name} className={LOGO} />
        ))}
        {sponsorData.map((s) => (
          <img
            key={`b-${s.name}`}
            src={s.image}
            alt=""
            aria-hidden="true"
            className={`${LOGO} motion-reduce:hidden`}
          />
        ))}
      </div>
    </div>
  );
}
