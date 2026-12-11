import React from "react";
import { Navigate } from "react-router-dom";
import { SocialLinks } from "../components/SocialLinks";
import { isFeatureEnabled } from "../lib/featureFlags";
import BinaryBackground from "../components/BinaryBackground";
import PixelatedButton from "../components/PixelatedButton";

const Landing: React.FC = () => {
  if (!isFeatureEnabled("landing_page_is_enabled")) return <Navigate to="/404" replace />;

  return (
    <>
      <BinaryBackground />
      <main className="relative flex flex-col items-stretch md:flex-row md:items-center md:justify-center h-screen w-screen overflow-hidden">
        <div className="relative z-10 flex flex-1 md:flex-none flex-col items-center justify-center text-center">
          <img
            src="/branding/text_logo.png"
            alt="DEVS"
            className="w-[200px] md:w-[220px] pixelated mb-4 absolute top-10 left-1/2 -translate-x-1/2 md:static md:translate-x-0"
          />

          <div className="w-[320px] md:w-[460px] flex flex-col items-center">
            <h1 className="mb-4 font-silkscreen text-white tracking-[0.1em] uppercase text-[18px] md:text-[24px]">
              University of Auckland
              <br />
              Developers Society
            </h1>

            <nav
              aria-label="Main pages"
              className="flex flex-col items-center gap-6 mt-24 scale-[2] md:flex-row md:justify-center md:gap-10 md:mt-0 md:scale-100 w-full"
            >
              <PixelatedButton
                to="/home"
                alt="Home"
                inactive="/buttons/home/home_inactive.png"
                hover="/buttons/home/home_hover.png"
                clicked="/buttons/home/home_click.png"
              />
              <PixelatedButton
                to="/events"
                alt="Events"
                inactive="/buttons/events/events_inactive.png"
                hover="/buttons/events/events_hover.png"
                clicked="/buttons/events/events_click.png"
              />
              <PixelatedButton
                to="/sponsors"
                alt="Sponsors"
                inactive="/buttons/sponsors/sponsors_inactive.png"
                hover="/buttons/sponsors/sponsors_hover.png"
                clicked="/buttons/sponsors/sponsors_click.png"
              />
            </nav>
          </div>
        </div>

        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex items-center justify-center scale-150 md:scale-100">
          <SocialLinks />
        </div>
      </main>
    </>
  );
};

export default Landing;
