import React, { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import Header from "../components/Header";
import { PageTitle } from "../components/PageTitle";
import Footer from "../components/Footer";
import "../main.css";

import { isFeatureEnabled } from "../lib/featureFlags";

import { Autocomplete, TextField } from "@mui/material";
import { fetchDegrees, fetchMajorsForDegree } from "../lib/degreeData";
import { Gender, University } from "../lib/memberSignup";
import { ApiError } from "../lib/api";
import { DegreeOrMajor } from "../lib/degreeData";

import { SocialLinks } from "../components/SocialLinks";
import { showSiteToast } from "../components/SiteToast";
import { posthog } from "../lib/posthog";
import { emailStatus, filled } from "../lib/analyticsPrivacy";
import { submitSignupForm } from "../lib/signupController";
import { getMemberFlow, setSignupComplete } from "../lib/eventRsvpMemberFlowStorage";
import BinaryBackground from "../components/BinaryBackground";

export type DegreeBlock = {
  degree: DegreeOrMajor | null;
  majors: (DegreeOrMajor | null)[];
};

const MAX_DEGREES = 2;
const MAX_MAJORS = 2;

// Below 1081px the form is one centred column; above it, an 8-column grid.
const FIELD_LARGE = "relative w-full max-[1081px]:max-w-[18rem] min-[1081px]:col-span-4";
const FIELD_MEDIUM = "relative w-full max-[1081px]:max-w-[18rem] min-[1081px]:col-span-2";
const FIELD_LABEL =
  "absolute left-1 pointer-events-none max-[1081px]:-top-6 min-[1081px]:bottom-[0.3rem]";
const INPUT =
  "h-[3rem] w-full outline-none bg-transparent border-1 border-white rounded-[1rem] text-white p-[1rem]";
const CONTAINER =
  "w-[75vw] h-auto max-[1081px]:max-w-[50rem] max-[1081px]:p-10 max-[1081px]:pt-14 min-[1081px]:max-w-[75rem] min-[1081px]:p-20";

const Signup: React.FC = () => {
  const navigate = useNavigate();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [upi, setUpi] = useState<string | null>(null);
  const [studentId, setStudentId] = useState<number | null>(null);

  const [selectedGender, setSelectedGender] = useState<Gender | undefined>(undefined);
  const [selectedUniversity, setSelectedUniversity] = useState<University | "">("");
  const [selectedYear, setSelectedYear] = useState<number | undefined>(undefined);

  const [isOpenUniversity, setIsOpenUniversity] = useState(false);
  const [isOpenYear, setIsOpenYear] = useState(false);

  const [allDegrees, setAllDegrees] = useState<DegreeOrMajor[]>([]);
  const [majorsMap, setMajorsMap] = useState<Record<string, DegreeOrMajor[]>>({});

  const [degreeBlocks, setDegreeBlocks] = useState<DegreeBlock[]>([
    { degree: null, majors: [null] },
  ]);

  const [degreesState, setDegreesState] = useState<"loading" | "error" | "ready">("loading");
  const [submitting, setSubmitting] = useState(false);
  const [login, setLogin] = useState(false);

  const optionsUniversity = [
    { label: "UOA", value: "UOA" },
    { label: "AUT", value: "AUT" },
    { label: "Other", value: "Other" },
  ];

  const optionsYear = [
    { label: "1st", value: 1 },
    { label: "2nd", value: 2 },
    { label: "3rd", value: 3 },
    { label: "4th", value: 4 },
    { label: "5th or more", value: 5 },
  ];

  const muiInputSx = {
    "& .MuiInputBase-root": {
      height: "3rem",
      padding: "0 1rem",
      color: "white",
      fontFamily: "Pixelify Sans, monospace",
      borderRadius: "1rem",
      backgroundColor: "transparent",
    },
    "& .MuiOutlinedInput-notchedOutline": {
      borderColor: "white",
      borderWidth: "1px",
    },
    "& .MuiOutlinedInput-root:hover .MuiOutlinedInput-notchedOutline": {
      borderColor: "white",
    },
    "& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline": {
      borderColor: "white",
    },
    "& .MuiInputLabel-root": {
      display: "none",
    },
    "& .MuiAutocomplete-endAdornment": {
      color: "white",
    },
    "& .MuiSvgIcon-root": {
      color: "white",
    },
    "& .MuiAutocomplete-popupIndicator": {
      color: "white",
      transition: "transform 0.3s ease-in-out",
    },

    "& .MuiAutocomplete-popupIndicatorOpen": {
      transform: "rotate(180deg)",
    },
  };

  const muiPaperSx = {
    backgroundColor: "#1a1a1a",
    color: "white",
    borderRadius: "1rem",
    border: "1px solid rgba(255,255,255,0.15)",
    boxShadow: "none",
    marginTop: "0.5rem",
    overflow: "hidden",
    fontFamily: "Pixelify Sans, monospace",
  };

  const muiListboxSx = {
    padding: "0.5rem",
    "& .MuiAutocomplete-option": {
      color: "white",
      fontFamily: "Pixelify Sans, monospace",
      borderRadius: "0.75rem",
      padding: "0.75rem 1rem",
      "&[aria-selected='true']": {
        backgroundColor: "rgba(110,128,218,0.25)",
      },
      "&.Mui-focused": {
        backgroundColor: "rgba(255,255,255,0.10)",
      },
      "&:hover": {
        backgroundColor: "rgba(255,255,255,0.12)",
      },
    },
  };

  const selectedDegreeIds = degreeBlocks.map((b) => b.degree?.id).filter(Boolean) as string[];
  const degrees = allDegrees.filter((d) => !selectedDegreeIds.includes(d.id));

  useEffect(() => {
    const flow = getMemberFlow();
    if (flow?.phase === "need_signup" && flow.email) {
      setEmail(flow.email);
    }
  }, []);

  useEffect(() => {
    fetchDegrees([])
      .then((all) => {
        setAllDegrees(all);
        setDegreesState("ready");
      })
      .catch(() => {
        setDegreesState("error");
        showSiteToast("Failed to load degrees. Please refresh.", {
          variant: "error",
        });
      });
  }, []);

  const loadMajors = async (degreeId: string, excludeMajorIds: string[] = []) => {
    if (majorsMap[degreeId]) return;
    try {
      const data = await fetchMajorsForDegree(degreeId, excludeMajorIds);
      setMajorsMap((prev) => ({ ...prev, [degreeId]: data }));
    } catch {
      showSiteToast("Could not fetch majors for this degree.", {
        variant: "error",
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    try {
      const formattedDegrees = degreeBlocks
        .filter((b) => b.degree && b.majors.some(Boolean))
        .map((b) => ({
          degreeId: b.degree!.id,
          majorIds: b.majors.filter(Boolean).map((m) => m!.id),
        }));

      if (
        !selectedGender ||
        !selectedUniversity ||
        !selectedYear ||
        !studentId ||
        formattedDegrees.length === 0
      ) {
        if (posthog && posthog.capture) {
          posthog.capture("signup_failed", {
            reason: "Incorrect User Input",
            gender: filled(selectedGender),
            university: filled(selectedUniversity),
            year: filled(selectedYear),
            studentId: filled(studentId),
            formattedDegreesLength: formattedDegrees.length,
            email: emailStatus(email),
          });
        }
        if (!selectedGender) showSiteToast("Please select a gender", { variant: "error" });
        else if (!selectedUniversity)
          showSiteToast("Please select a university", { variant: "error" });
        else if (!selectedYear) showSiteToast("Please select your year", { variant: "error" });
        else if (!studentId) showSiteToast("Please enter your student ID", { variant: "error" });
        else if (formattedDegrees.length === 0)
          showSiteToast("Please select at least one degree and major", {
            variant: "error",
          });
        return;
      }

      setSubmitting(true);
      await submitSignupForm({
        email,
        firstName,
        lastName,
        gender: selectedGender,
        university: selectedUniversity,
        universityYear: selectedYear,
        upi,
        studentId,
        degreeBlocks,
      });

      const flow = getMemberFlow();
      if (flow?.phase === "need_signup" && flow.eventId) {
        setSignupComplete(flow.eventId, email);
        navigate({ pathname: "/events", hash: flow.eventId });
        return;
      }

      setLogin(true);
    } catch (error) {
      const duplicate = error instanceof ApiError && error.code === "already_member";
      if (posthog && posthog.capture) {
        posthog.capture("signup_failed", {
          reason: duplicate ? "Duplicate Signup" : "Unknown Error",
          email: emailStatus(email),
          studentId: filled(studentId),
          invalidFields: error instanceof ApiError ? Object.keys(error.fields ?? {}) : [],
          ...(duplicate ? {} : { error: error instanceof Error ? error.message : String(error) }),
        });
      }
      if (duplicate) {
        showSiteToast("You're already signed up!", { variant: "error" });
      } else {
        console.error(error);
        // API messages (bad input, too many tries) are written for people; anything else isn't.
        showSiteToast(
          error instanceof ApiError ? error.message : "An error occurred. Please try again.",
          { variant: "error" },
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!isFeatureEnabled("join_us_page_is_enabled")) {
    return <Navigate to="/404" replace />;
  }

  return (
    <>
      <BinaryBackground />
      <Header />

      <PageTitle
        title="Become a DEVS Member"
        subtext="Hey 👋 Thank you for your interest in joining DEVS 💻 Join our growing community of tech enthusiasts and connect with like-minded people! Becoming a DEVS member also gives you access to our exciting social, educational, and technical events. Signing up is completely FREE ✨"
        className="max-[1081px]:mx-4! max-[1081px]:mt-0! max-[1081px]:mb-12! min-[1081px]:mx-0! min-[1081px]:my-12! min-[1081px]:px-[13rem]! min-[1081px]:py-0!"
      />

      <div className="w-full flex justify-center items-center mb-[10vh]">
        {!login ? (
          <form
            className={`font-pixelify glow bg-black/40 ${CONTAINER} border-[#6E80DA] ring-4 ring-[#6E80DA]/60 shadow-[0_0_18px_4px_rgba(110,128,218,0.35)] max-[1081px]:flex max-[1081px]:flex-col max-[1081px]:items-center max-[1081px]:gap-10 max-[1081px]:text-[0.8rem] max-[1081px]:border-2 max-[1081px]:rounded-lg min-[1081px]:grid min-[1081px]:grid-cols-8 min-[1081px]:grid-rows-6 min-[1081px]:gap-8 min-[1081px]:pt-10 min-[1081px]:border min-[1081px]:rounded-[1rem]`}
            onSubmit={handleSubmit}
          >
            {/* FIRST NAME */}
            <div className={FIELD_LARGE}>
              <input
                id="signup-first-name"
                required
                maxLength={30}
                value={firstName}
                className={INPUT}
                onChange={(e) => setFirstName(e.target.value)}
              />
              <label htmlFor="signup-first-name" className={FIELD_LABEL}>
                first name <span>*</span>
              </label>
            </div>

            {/* Last Name */}
            <div className={FIELD_LARGE}>
              <input
                id="signup-last-name"
                required
                maxLength={30}
                value={lastName}
                className={INPUT}
                onChange={(e) => setLastName(e.target.value)}
              />
              <label htmlFor="signup-last-name" className={FIELD_LABEL}>
                last name <span>*</span>
              </label>
            </div>

            {/* EMAIL */}
            <div className={FIELD_LARGE}>
              <input
                id="signup-email"
                type="email"
                required
                maxLength={60}
                value={email}
                className={INPUT}
                onChange={(e) => setEmail(e.target.value)}
              />
              <label htmlFor="signup-email" className={FIELD_LABEL}>
                email <span>*</span>
              </label>
            </div>

            {/* Gender */}

            <div className="relative w-full whitespace-nowrap max-[1081px]:max-w-[18rem] max-[1081px]:text-[0.8rem] min-[1081px]:col-span-4 min-[1081px]:mt-3">
              {/* The segmented control container */}
              <div className="flex max-[1081px]:justify-center min-[1081px]:justify-around items-center text-white tracking-widest select-none">
                {/* MALE Segment */}
                <label className="cursor-pointer">
                  <input
                    type="radio"
                    value="male"
                    checked={selectedGender === "male"}
                    onChange={(e) => setSelectedGender(e.target.value as Gender)}
                    className="hidden"
                  />
                  <span
                    className={`underline-offset-8 px-4 py-2 transition-all duration-200 ${
                      selectedGender === "male" ? "underline border-white" : "hover:underline"
                    }`}
                  >
                    MALE
                  </span>
                </label>

                <span className="mx-2">/</span>

                {/* FEMALE Segment */}
                <label className="cursor-pointer">
                  <input
                    type="radio"
                    value="female"
                    checked={selectedGender === "female"}
                    onChange={(e) => setSelectedGender(e.target.value as Gender)}
                    className="hidden"
                  />
                  <span
                    className={`underline-offset-8 px-4 py-2 transition-all duration-200 ${
                      selectedGender === "female" ? "underline border-white" : "hover:underline"
                    }`}
                  >
                    FEMALE
                  </span>
                </label>

                <span className="mx-2">/</span>

                {/* OTHER Segment */}
                <label className="cursor-pointer">
                  <input
                    type="radio"
                    value="prefer-not-to-say"
                    checked={selectedGender === "prefer-not-to-say"}
                    onChange={(e) => setSelectedGender(e.target.value as Gender)}
                    className="hidden"
                  />
                  <span
                    className={`underline-offset-8 px-4 py-2 transition-all duration-200 ${
                      selectedGender === "prefer-not-to-say"
                        ? "underline border-white"
                        : "hover:underline"
                    }`}
                  >
                    OTHER
                  </span>
                </label>
              </div>
            </div>

            {/* UNIVERSITY */}
            <div className={FIELD_LARGE}>
              <div
                tabIndex={0}
                onMouseDown={() => setIsOpenUniversity(!isOpenUniversity)}
                onBlur={() => {
                  setIsOpenUniversity(false);
                }}
                className="h-[3rem] w-full border-1 border-white rounded-[1rem] flex items-center justify-between px-[1rem] text-white cursor-pointer"
              >
                <span>{selectedUniversity || "--Please-select-an-option"}</span>
                <span
                  className={`transition-transform duration-300 ease-in-out ${
                    isOpenUniversity ? "rotate-180" : "rotate-0"
                  }`}
                >
                  ▼
                </span>
              </div>

              {isOpenUniversity && (
                <div className="absolute z-10 w-full mt-2 bg-[#1a1a1a] rounded-[1rem] border border-white/15 p-2">
                  {optionsUniversity.map((option) => (
                    <div
                      key={option.value}
                      className={`px-4 py-3 rounded-[0.75rem] cursor-pointer text-white hover:bg-white/10 ${
                        selectedUniversity === option.value ? "bg-[#6E80DA]/30" : ""
                      }`}
                      onMouseDown={() => {
                        setSelectedUniversity(option.value as University);
                        setIsOpenUniversity(false);
                      }}
                    >
                      {option.label}
                    </div>
                  ))}
                </div>
              )}

              <label className={FIELD_LABEL}>
                university <span>*</span>
              </label>
            </div>

            {/* UPI */}
            <div className={FIELD_MEDIUM}>
              <input
                id="signup-upi"
                maxLength={7}
                value={upi ?? ""}
                className={INPUT}
                onChange={(e) => setUpi(e.target.value || null)}
              />
              <label htmlFor="signup-upi" className={FIELD_LABEL}>
                upi
              </label>
            </div>

            {/* STUDENT ID */}
            <div className={FIELD_MEDIUM}>
              <input
                id="signup-student-id"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={10}
                required
                value={studentId ?? ""}
                className={`${INPUT} font-silkscreen`}
                onChange={(e) => {
                  const digitsOnly = e.target.value.replace(/\D/g, "");
                  setStudentId(digitsOnly ? Number(digitsOnly) : null);
                }}
              />
              <label htmlFor="signup-student-id" className={FIELD_LABEL}>
                student-id <span>*</span>
              </label>
            </div>

            {/* YEAR */}
            <div className={FIELD_MEDIUM}>
              <div
                tabIndex={0}
                onMouseDown={() => setIsOpenYear(!isOpenYear)}
                onBlur={() => {
                  setIsOpenYear(false);
                }}
                className="h-[3rem] w-full border-1 border-white rounded-[1rem] flex items-center justify-between px-[1rem] text-white cursor-pointer"
              >
                <span>
                  {selectedYear
                    ? optionsYear.find((o) => o.value === selectedYear)?.label
                    : "--Year--"}
                </span>
                <span
                  className={`transition-transform duration-300 ease-in-out ${isOpenYear ? "rotate-180" : "rotate-0"}`}
                >
                  ▼
                </span>
              </div>

              {isOpenYear && (
                <div className="absolute z-10 w-full mt-2 bg-[#1a1a1a] rounded-[1rem] border border-white/15 p-2">
                  {optionsYear.map((option) => (
                    <div
                      key={option.value}
                      className={`px-4 py-3 rounded-[0.75rem] cursor-pointer text-white hover:bg-white/10 ${
                        selectedYear === option.value ? "bg-[#6E80DA]/30" : ""
                      }`}
                      onMouseDown={() => {
                        setSelectedYear(option.value);
                        setIsOpenYear(false);
                      }}
                    >
                      {option.label}
                    </div>
                  ))}
                </div>
              )}

              <label className={FIELD_LABEL}>
                year <span>*</span>
              </label>
            </div>

            {/* DEGREE / MAJOR BLOCKS */}
            {degreeBlocks.map((block, dIdx) => (
              <React.Fragment key={dIdx}>
                <div className={FIELD_MEDIUM}>
                  {dIdx > 0 && (
                    <button
                      type="button"
                      className="absolute -left-7 lg:-left-8 top-[1.5rem] -translate-y-1/2 text-white/80 hover:text-red-500 transition text-xl"
                      aria-label="Remove degree"
                      onClick={() => {
                        const copy = degreeBlocks.filter((_, i) => i !== dIdx);
                        setDegreeBlocks(copy);
                      }}
                    >
                      ✕
                    </button>
                  )}
                  <Autocomplete
                    options={degrees}
                    loading={degreesState === "loading"}
                    loadingText="Loading degrees..."
                    noOptionsText={
                      degreesState === "error"
                        ? "Couldn't load degrees. Please refresh."
                        : "No degrees found"
                    }
                    value={block.degree}
                    getOptionLabel={(o) => o.name}
                    onChange={(_, v) => {
                      const copy = [...degreeBlocks];
                      copy[dIdx] = { degree: v, majors: [null] };
                      setDegreeBlocks(copy);

                      if (v) {
                        loadMajors(v.id, []);
                      }
                    }}
                    popupIcon={<span>▼</span>}
                    sx={muiInputSx}
                    slotProps={{
                      paper: { sx: muiPaperSx },
                      listbox: { sx: muiListboxSx },
                    }}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        placeholder="--Please-select-an-option"
                        slotProps={{ htmlInput: { ...params.inputProps, "aria-label": "degree" } }}
                      />
                    )}
                  />
                  <label className={FIELD_LABEL}>
                    degree <span>*</span>
                  </label>
                </div>

                {block.majors.map((m, mIdx) => (
                  <div key={mIdx} className={FIELD_MEDIUM}>
                    <Autocomplete
                      options={
                        block.degree
                          ? [
                              ...(mIdx > 0 ? [{ id: "__none__", name: "None" }] : []),
                              ...(majorsMap[block.degree.id] || []).filter(
                                (m) =>
                                  !block.majors
                                    .map((x) => x?.id)
                                    .filter(Boolean)
                                    .includes(m.id),
                              ),
                            ]
                          : []
                      }
                      loading={!!block.degree && !majorsMap[block.degree.id]}
                      loadingText="Loading majors..."
                      noOptionsText={block.degree ? "No majors found" : "Pick a degree first"}
                      value={m}
                      getOptionLabel={(o) => o.name}
                      onChange={(_, v) => {
                        const copy = [...degreeBlocks];
                        if (v?.id === "__none__") {
                          if (copy[dIdx].majors.length === 1) {
                            // If it's the only major, set it to null instead of removing
                            copy[dIdx].majors[mIdx] = null;
                          } else {
                            copy[dIdx].majors.splice(mIdx, 1);
                          }
                        } else {
                          copy[dIdx].majors[mIdx] = v;
                        }
                        setDegreeBlocks(copy);
                      }}
                      popupIcon={<span>▼</span>}
                      sx={{
                        ...muiInputSx,
                        opacity: block.degree ? 1 : 0.4,
                      }}
                      slotProps={{
                        paper: { sx: muiPaperSx },
                        listbox: { sx: muiListboxSx },
                      }}
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          placeholder="--Please-select-an-option"
                          slotProps={{ htmlInput: { ...params.inputProps, "aria-label": "major" } }}
                        />
                      )}
                    />
                    <label className={FIELD_LABEL}>
                      major <span>*</span>
                    </label>
                  </div>
                ))}

                {block.majors.length < MAX_MAJORS && (
                  <button
                    type="button"
                    className={`${FIELD_MEDIUM} h-[3rem] border-1 border-dashed border-white/60 rounded-[1rem] text-white/80 hover:bg-white/10 transition`}
                    onClick={() => {
                      const copy = [...degreeBlocks];
                      copy[dIdx].majors.push(null);
                      setDegreeBlocks(copy);
                    }}
                  >
                    + add major
                  </button>
                )}
              </React.Fragment>
            ))}

            {degreeBlocks.length < MAX_DEGREES && (
              <button
                type="button"
                className={`${FIELD_MEDIUM} h-[3rem] border-1 border-dashed border-white/60 rounded-[1rem] text-white/80 hover:bg-white/10 transition`}
                onClick={() => setDegreeBlocks([...degreeBlocks, { degree: null, majors: [null] }])}
              >
                + add degree
              </button>
            )}

            {/* SUBMIT */}
            <div className="w-full max-[1081px]:max-w-[18rem] max-[1081px]:flex max-[1081px]:justify-center min-[1081px]:col-span-8">
              <button
                type="submit"
                disabled={submitting}
                className="h-[5rem] px-10 border-2 border-[#6E80DA] rounded-[1rem] text-white text-[2rem] hover:bg-[#6E80DA] transition disabled:opacity-60 disabled:cursor-wait"
              >
                {submitting ? "SENDING..." : "SUBMIT"}
              </button>
            </div>
          </form>
        ) : (
          <div
            role="status"
            className={`grid grid-cols-1 md:grid-cols-2 gap-8 items-center h-full bg-black/40 ${CONTAINER} border-[#6E80DA] ring-[#6E80DA]/60 shadow-[0_0_18px_4px_rgba(110,128,218,0.35)] max-[1081px]:border-2 max-[1081px]:rounded-lg min-[1081px]:border min-[1081px]:rounded-[1rem]`}
          >
            <div className="flex justify-center items-center">
              <img
                src="/branding/deva_wave.png"
                alt="DEVA Waving"
                className="w-24 sm:w-48 md:w-full max-w-[320px] h-auto object-contain opacity-90"
              />
            </div>

            <div className="flex flex-col gap-8 text-white">
              <div className="font-silkscreen text-3xl flex flex-col gap-2 tracking-widest leading-none uppercase">
                <span>YAY!</span>
                <span>YOU'RE SIGNED UP!</span>
              </div>

              <div className="font-rethink text-base md:text-sm opacity-90 max-w-[400px] leading-relaxed">
                <p className="mb-4">
                  Be sure to connect with us on our social media platforms & connect with us on
                  Engage to stay up to date with DEVS' latest updates
                </p>
                <p>See you at the next event!</p>
              </div>

              <div className="flex justify-end">
                <SocialLinks />
              </div>
            </div>
          </div>
        )}
      </div>

      <Footer />
    </>
  );
};

export default Signup;
