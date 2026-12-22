import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { PageTitle } from "./PageTitle";
import Pagination from "./Pagination";
import { PublicEvent } from "../lib/eventsController";
import { getCachedImageUrl } from "../lib/imageCache";

// Resolves every event's image into the cache before a page transition
// starts, so cards never mount with a blank/alt-text image mid-animation.
// Capped so a slow network can't stall pagination indefinitely.
const PREFETCH_TIMEOUT_MS = 1200;
const prefetchEventImages = (events: PublicEvent[]) =>
  Promise.race([
    Promise.all(
      events.map((e) => getCachedImageUrl(e.image_url || "/events/placeholder_event.png")),
    ),
    new Promise((resolve) => setTimeout(resolve, PREFETCH_TIMEOUT_MS)),
  ]);

const MIN_SWIPE = 50;

/** Cards per page: upcoming 2 below lg, else 3; past 3 on phones, 4 to lg, else 6. */
function eventsPerPage(upcoming: boolean, width = window.innerWidth): number {
  if (upcoming) return width < 1024 ? 2 : 3;
  if (width < 640) return 3;
  return width < 1024 ? 4 : 6;
}

const tagsOf = (e: PublicEvent) => (e.tag ? e.tag.split(",").map((t) => t.trim()) : []);

const TagButton: React.FC<{ active: boolean; onClick: () => void; children: React.ReactNode }> = ({
  active,
  onClick,
  children,
}) => (
  <button
    onClick={onClick}
    className={`px-4 py-2 font-silkscreen text-base border transition-colors ${
      active
        ? "bg-purple-500/30 border-purple-400 text-white"
        : "border-white/30 text-white/60 hover:border-white/50 hover:text-white"
    }`}
  >
    {children}
  </button>
);

/**
 * One titled, paged grid of event cards with a tag filter (desktop) and swipe paging (touch), as
 * on the Events page. Used for upcoming and past events there and on the admin event to-do page.
 */
export const EventSection: React.FC<{
  title: string;
  events: PublicEvent[];
  upcoming: boolean;
  renderCard: (event: PublicEvent) => React.ReactNode;
  /** Shows the page this event is on, e.g. for a link to /events#id. */
  jumpToId?: string | null;
  /** Extra classes for the phone-sized title, e.g. space above the first section. */
  mobileTitleClassName?: string;
}> = ({ title, events, upcoming, renderCard, jumpToId, mobileTitleClassName = "" }) => {
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [perPage, setPerPage] = useState(() => eventsPerPage(upcoming));
  const [direction, setDirection] = useState(1);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);

  const tags = useMemo(() => [...new Set(events.flatMap(tagsOf))].filter(Boolean), [events]);
  const filtered = useMemo(
    () => (tagFilter ? events.filter((e) => tagsOf(e).includes(tagFilter)) : events),
    [events, tagFilter],
  );
  const pageOf = (items: PublicEvent[], p: number) => items.slice(p * perPage, (p + 1) * perPage);
  const totalPages = Math.ceil(filtered.length / perPage);

  useEffect(() => {
    const handleResize = () => {
      const next = eventsPerPage(upcoming);
      setPerPage((prev) => {
        if (prev === next) return prev;
        // Keep the page, unless it no longer exists with the new page size.
        setPage((p) => Math.min(p, Math.max(0, Math.ceil(filtered.length / next) - 1)));
        return next;
      });
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [upcoming, filtered.length]);

  useEffect(() => {
    if (!jumpToId) return;
    const index = filtered.findIndex((e) => e.id === jumpToId);
    if (index >= 0) setPage(Math.floor(index / perPage));
    // Only when asked to jump: the filter or page size changing later shouldn't move the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpToId]);

  const changePage = (next: number) => {
    setDirection(next > page ? 1 : -1);
    prefetchEventImages(pageOf(filtered, next)).then(() => setPage(next));
  };

  const filterBy = (tag: string | null) => {
    setTagFilter(tag);
    setPage(0);
  };

  const onTouchEnd = () => {
    if (touchStart === null || touchEnd === null) return;
    const distance = touchStart - touchEnd;
    if (distance > MIN_SWIPE && page < totalPages - 1) changePage(page + 1);
    if (distance < -MIN_SWIPE && page > 0) changePage(page - 1);
  };

  return (
    <>
      {/* Phones and tablets: title only */}
      <div className={`lg:hidden ${mobileTitleClassName}`}>
        <PageTitle title={title} className="scale-110 ml-5" compact />
      </div>

      {/* Desktop: title with the tag filter */}
      <div className="hidden lg:flex mx-auto w-[88.75vw] justify-between">
        <PageTitle title={title} className="pl-0! ml-20! scale-110" />
        <div className="flex items-center gap-3 mr-[4.725vw]">
          <span className="font-silkscreen text-white/60 text-base mr-2">Filter:</span>
          <TagButton active={tagFilter === null} onClick={() => filterBy(null)}>
            All
          </TagButton>
          {tags.map((tag) => (
            <TagButton key={tag} active={tagFilter === tag} onClick={() => filterBy(tag)}>
              {tag}
            </TagButton>
          ))}
        </div>
      </div>

      <section
        className={`transition-all ease-in-out sm:mx-[5vw] md:mx-[6vw] lg:mx-[7.5vw] mb-[3vh] sm:mb-[4vh] md:mb-[5vh] min-h-[20vh] ${
          upcoming ? "duration-500 mx-[1vw]" : "duration-100 mx-[6.5vw]"
        }`}
      >
        {events.length === 0 ? (
          <p className="font-pixelify text-white text-center text-sm sm:text-base">
            No {title.toLowerCase()}.
          </p>
        ) : (
          <>
            <div
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-y-8 sm:gap-y-10 md:gap-y-12 lg:gap-y-15 gap-x-4 sm:gap-x-6 md:gap-x-8 justify-items-center"
              onTouchStart={(e) => {
                setTouchEnd(null);
                setTouchStart(e.targetTouches[0].clientX);
              }}
              onTouchMove={(e) => setTouchEnd(e.targetTouches[0].clientX)}
              onTouchEnd={onTouchEnd}
            >
              <AnimatePresence mode="wait" initial={false}>
                {pageOf(filtered, page).map((event, index) => (
                  <motion.div
                    key={`${event.id}-${page}`}
                    initial={{ opacity: 0, x: direction * 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: direction * -10 }}
                    transition={{ duration: 0.2, delay: index * 0.025, ease: "easeInOut" }}
                  >
                    {renderCard(event)}
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
            {totalPages > 1 && (
              <div className="flex justify-center items-center mt-6 sm:mt-8 md:mt-10 font-silkscreen">
                <Pagination currentPage={page} totalPages={totalPages} onPageChange={changePage} />
              </div>
            )}
          </>
        )}
      </section>
    </>
  );
};
