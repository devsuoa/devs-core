import React from "react";
import { TEAM_COLOURS } from "../lib/teamController";

// eslint-disable-next-line react-refresh/only-export-components -- Team enum is shared with callers; move to its own file later
export enum Team {
  Presidents = "Presidents",
  SeniorAdvisor = "Senior Advisor",
  Admin = "Admin",
  Tech = "Tech",
  Industry = "Industry",
  Comps = "Comps",
  Social = "Social",
  Marketing = "Marketing",
}

type MemberIconProps = {
  image?: string | undefined;

  name: string;

  role?: string;

  lead?: boolean;

  className?: string;

  team?: Team;

  eager?: boolean;
};

export const MemberIcon: React.FC<MemberIconProps> = ({
  image,
  name,
  role,
  lead,
  className = "max-w-4xl",
  team,
  eager = false,
}) => {
  return (
    <div className={`p-4 ${className}`}>
      <div className="flex flex-col items-center gap-4">
        <div className="relative">
          {image && (
            <img
              src={image}
              alt={name}
              width={100}
              height={100}
              loading={eager ? "eager" : "lazy"}
              decoding="async"
              style={{ borderColor: team ? TEAM_COLOURS[team] : "white" }}
              className="size-[100px] shrink-0 object-cover rounded-full border-2 hover:scale-103 transition-all duration-300 ease-in-out"
            />
          )}

          {lead && (
            <img
              src="/team/lead_star.png"
              alt="Lead"
              width={20}
              height={20}
              className="absolute -top-1 -right-1 w-5 h-5 pixelated"
            />
          )}
        </div>

        <div className="flex text-center">
          <p className="text-m font-normal text-white font-rethink">{name}</p>
        </div>

        {role && (
          <div className="flex text-center p-0">
            <p className="text-sm font-normal text-white font-rethink">{role}</p>
          </div>
        )}
      </div>
    </div>
  );
};
