import React from "react";
import { Link } from "react-router-dom";
import BinaryBackground from "../components/BinaryBackground";
const logo = "/branding/text_logo.png";
const errorDeva = "/branding/deva_not_found.png";

const PageNotFound: React.FC = () => {
  return (
    <>
      <BinaryBackground />
      <div className="flex h-screen w-screen flex-col items-center justify-between gap-4 p-8 md:flex-row md:justify-center md:gap-0 md:px-16 md:py-12">
        <div className="flex w-full flex-col items-center gap-8 md:max-w-[55%] md:items-start">
          <img
            src={logo}
            alt="Developers Society"
            className="w-[100px] pixelated md:w-full md:max-w-[15vw]"
          />

          <div className="w-full md:max-w-[85%]">
            {/* On phones the mascot sits above the text, facing the other way. */}
            <img
              src={errorDeva}
              alt=""
              className="h-auto w-[140px] scale-x-[-1] pixelated md:hidden"
            />
            <h1 className="m-0 font-silkscreen text-[2rem] leading-tight md:text-[2.5rem]">
              Error 404 <br /> Page Not Found
            </h1>
            <div className="mt-2 font-pixelify text-xs md:mt-4 md:text-base">
              <p className="m-0">The page you are looking for does not exist.</p>
              <p className="mt-4">
                <Link to="/" className="text-white hover:underline">
                  Return to home page
                </Link>
              </p>
            </div>
          </div>
        </div>

        <img
          src={errorDeva}
          alt=""
          className="hidden h-auto w-[20vw] self-end pixelated md:block"
        />
        {/* Keeps the text block centred between top and bottom on phones. */}
        <div className="md:hidden" />
      </div>
    </>
  );
};

export default PageNotFound;
