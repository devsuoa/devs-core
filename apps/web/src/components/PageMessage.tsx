import React from "react";
import Header from "./Header";
import Footer from "./Footer";
import { PageTitle } from "./PageTitle";
import BinaryBackground from "./BinaryBackground";

/** A page with just one message on it, e.g. "Loading..." or why it couldn't load. */
export const PageMessage: React.FC<{
  title?: string;
  /** The moving binary background, as on the events pages. */
  background?: boolean;
  error?: boolean;
  children: React.ReactNode;
}> = ({ title, background, error, children }) => (
  <>
    {background && <BinaryBackground />}
    <Header />
    {title && <PageTitle title={title} className="mt-[5vh]" />}
    <div
      className={`flex justify-center ${title ? "items-center min-h-[50vh]" : "mt-[20vh] min-h-[80vh]"}`}
    >
      <p
        role={error ? "alert" : "status"}
        className={`font-pixelify ${error ? "text-red-400" : "text-white"}`}
      >
        {children}
      </p>
    </div>
    <Footer />
  </>
);
