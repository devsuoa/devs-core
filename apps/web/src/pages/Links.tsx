import posthog from "posthog-js";
import React from "react";
import { Navigate } from "react-router-dom";
import { useActiveLinks, getFaviconUrl, Link } from "../lib/linksController";
import { SocialLinks } from "../components/SocialLinks";
import { isFeatureEnabled } from "../lib/featureFlags";
import BinaryBackground from "../components/BinaryBackground";
import Footer from "../components/Footer";

const panelClass = "rounded-lg border-2 border-white bg-black/30";

const LinksList: React.FC = () => {
  const { links, loading, error } = useActiveLinks();

  if (loading) {
    return (
      <p role="status" className="font-pixelify text-white text-center">
        Loading...
      </p>
    );
  }

  if (error) {
    return (
      <p role="alert" className="font-pixelify text-red-400 text-center">
        {error}
      </p>
    );
  }

  if (links.length === 0) {
    return (
      <div className={`${panelClass} px-10 py-12`}>
        <p className="font-pixelify text-white text-center text-[1rem]">
          Nothing here at the moment. Check back soon!
        </p>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-4">
      {links.map((link, index) => (
        <li key={link.id}>
          {link.is_spacer ? <Spacer link={link} /> : <LinkCard link={link} position={index + 1} />}
        </li>
      ))}
    </ul>
  );
};

const Spacer: React.FC<{ link: Link }> = ({ link }) => (
  <div className="flex items-center justify-center min-h-8 my-6 px-4 py-4 sm:px-7 sm:py-6">
    {link.title && (
      <span className="font-pixelify text-white/90 text-center text-[1rem]">{link.title}</span>
    )}
  </div>
);

const LinkCard: React.FC<{ link: Link; position: number }> = ({ link, position }) => (
  <a
    href={link.url}
    target="_blank"
    rel="noopener noreferrer"
    onClick={() => {
      posthog.capture(
        "link_clicked",
        {
          link_id: link.id,
          title: link.title,
          url: link.url,
          position,
          has_custom_icon: Boolean(link.custom_icon),
          source: "links_page",
        },
        { send_instantly: true },
      );
    }}
    className={`${panelClass} group flex items-center gap-4 min-h-14 max-w-full px-4 py-4 sm:px-7 sm:py-6 text-white no-underline break-words transition-colors hover:bg-white/10 hover:text-gray-300`}
  >
    {/* Custom icon wins over the site's favicon. The title says what the link is, so the icon is decorative. */}
    <img
      src={link.custom_icon || getFaviconUrl(link.url)}
      alt=""
      className="shrink-0 w-10 h-10 sm:w-[60px] sm:h-[60px] object-contain rounded-[5px]"
    />
    <span className="font-rethink flex-1 min-w-0 text-center text-[1rem] break-words">
      {link.title}
    </span>
    <span aria-hidden="true" className="shrink-0 text-[8px] opacity-50 group-hover:opacity-70">
      →
    </span>
  </a>
);

const Links: React.FC = () => {
  if (!isFeatureEnabled("links_page_is_enabled")) return <Navigate to="/404" replace />;

  return (
    <>
      <BinaryBackground />
      <main className="p-8 lg:p-0">
        <div className="flex items-center flex-col justify-center mt-[10vh] mb-8 gap-4">
          <img
            src="/branding/deva_head.png"
            alt=""
            className="object-cover h-20 sm:h-24 rounded-lg"
          />
          <h1 className="font-silkscreen font-bold text-[2rem] text-white text-center mb-2">
            Developers Society
          </h1>
          <p className="font-rethink text-white text-center text-[1rem]">
            Connecting software enthusiasts with the industry. 👾
          </p>
        </div>

        <SocialLinks className="flex items-center justify-center m-0 mb-16 p-0" />

        <div className="flex items-center justify-center mt-6 mb-16 px-4 sm:mb-24">
          <div className="w-full max-w-[680px] mx-auto">
            <LinksList />
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
};

export default Links;
