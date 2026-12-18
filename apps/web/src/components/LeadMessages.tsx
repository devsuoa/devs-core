import { Link } from "react-router-dom";

export type LeadMessage = {
  name: string;
  role?: string;
  image?: string;
  message: string;
  /** Optional link under the role, e.g. { to: "/team", label: "View Team" }. */
  link?: { to: string; label: string };
};

type LeadMessagesProps = {
  messages: LeadMessage[];
  className?: string;
};

/** Message cards going down the page, alternating left and right. */
const LeadMessages = ({ messages, className = "" }: LeadMessagesProps) => (
  <ol className={`mx-auto flex max-w-5xl flex-col gap-10 md:gap-14 px-4 md:px-8 ${className}`}>
    {messages.map((m, i) => (
      <li
        key={m.name}
        className={`reveal-on-scroll w-full md:w-[70%] ${i % 2 === 1 ? "md:ml-auto" : "md:mr-auto"}`}
      >
        <article className="lead-card relative overflow-hidden rounded-xl border border-indigo-400/60 p-4 md:p-5 font-rethink text-white">
          <div className="relative flex items-start gap-4 md:gap-6">
            {m.image ? (
              <img
                src={m.image}
                alt=""
                className="size-20 md:size-24 shrink-0 rounded-full border-2 border-indigo-300/80 object-cover shadow-[0_0_18px_rgba(165,180,252,0.45)]"
              />
            ) : (
              <div className="size-20 md:size-24 shrink-0 rounded-full border-2 border-indigo-300/80" />
            )}
            <div className="min-w-0 pt-1">
              <h3 className="text-2xl md:text-4xl leading-tight">{m.name}</h3>
              {m.role && <p className="mt-1 text-base md:text-xl text-white/85">{m.role}</p>}
              {m.link && (
                <Link
                  to={m.link.to}
                  className="mt-1 inline-block text-base md:text-xl text-indigo-200 hover:text-white hover:underline"
                >
                  {m.link.label}
                </Link>
              )}
            </div>
          </div>
          <blockquote className="relative mt-4 md:ml-30 md:mr-8 rounded-md border border-indigo-400/50 bg-black/25 px-5 py-6 md:py-8 text-center text-sm md:text-base">
            {m.message}
          </blockquote>
        </article>
      </li>
    ))}
  </ol>
);

export default LeadMessages;
