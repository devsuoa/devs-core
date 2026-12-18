export type LeadMessage = {
  name: string;
  role?: string;
  image?: string;
  message: string;
};

type LeadMessagesProps = {
  messages: LeadMessage[];
  className?: string;
};

/** Short messages going down the page, alternating left and right, each with the person's head bubble. */
const LeadMessages = ({ messages, className = "" }: LeadMessagesProps) => (
  <ol className={`mx-auto flex max-w-3xl flex-col gap-10 px-6 ${className}`}>
    {messages.map((m, i) => {
      const right = i % 2 === 1;
      return (
        <li
          key={m.name}
          className={`reveal-on-scroll flex items-end gap-4 ${right ? "flex-row-reverse text-right" : ""}`}
        >
          {m.image && (
            <img
              src={m.image}
              alt=""
              className="size-16 md:size-20 shrink-0 rounded-full border-2 border-purple-400 object-cover"
            />
          )}
          <figure
            className={`max-w-md rounded-2xl bg-white/10 px-5 py-4 font-rethink ${right ? "rounded-br-none" : "rounded-bl-none"}`}
          >
            <blockquote className="text-sm md:text-base">{m.message}</blockquote>
            <figcaption className="mt-2 text-xs text-white/70">
              {m.name}
              {m.role && ` · ${m.role}`}
            </figcaption>
          </figure>
        </li>
      );
    })}
  </ol>
);

export default LeadMessages;
