import React from "react";
import { DegreeOrMajor, fetchMajorsForDegree } from "../../lib/degreeData";
import {
  GENDER_OPTIONS,
  MAX_SIGNUP_DEGREES,
  MAX_SIGNUP_MAJORS,
  RSVPSignupValues,
  UNIVERSITY_OPTIONS,
  YEAR_OPTIONS,
} from "./signupForm";

const SignupChoiceGroup: React.FC<{
  label: string;
  required?: boolean;
  rightAction?: React.ReactNode;
  children: React.ReactNode;
}> = ({ label, required, rightAction, children }) => (
  <div className="mb-4">
    <div className="flex items-center justify-between mb-2">
      <label className="font-rethink block">
        {label}
        {required ? <span className="text-red-400">*</span> : null}
      </label>
      {rightAction}
    </div>
    {children}
  </div>
);

const SignupOptionGrid: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="flex flex-wrap gap-2">{children}</div>
);

const SignupOption: React.FC<{
  name: string;
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  label: string;
}> = ({ name, checked, onChange, disabled, label }) => (
  <label
    className={`font-rethink text-xs tracking-wide flex items-center gap-2 rounded-md border-2 px-3 py-2 transition cursor-pointer ${
      checked
        ? "border-white bg-white/12 text-white"
        : "border-white/40 bg-transparent text-white/85 hover:border-white/70"
    } ${disabled ? "pointer-events-none opacity-60" : ""}`}
  >
    <input
      type="radio"
      name={name}
      checked={checked}
      onChange={onChange}
      disabled={disabled}
      className="sr-only"
    />
    <span
      aria-hidden="true"
      className={`inline-flex h-4 w-4 items-center justify-center border-2 rounded-full ${
        checked ? "border-white bg-white text-black" : "border-white/60 bg-transparent"
      }`}
    >
      {checked ? "•" : ""}
    </span>
    <span>{label}</span>
  </label>
);

/** Sign-up details for an RSVP email that isn't a member yet. Checked by validateSignupValues. */
export const SignupFields: React.FC<{
  signupValues: RSVPSignupValues;
  setSignupValues: React.Dispatch<React.SetStateAction<RSVPSignupValues>>;
  allDegrees: DegreeOrMajor[];
  majorsMap: Record<string, DegreeOrMajor[]>;
  setMajorsMap: React.Dispatch<React.SetStateAction<Record<string, DegreeOrMajor[]>>>;
  loading: boolean;
}> = ({ signupValues, setSignupValues, allDegrees, majorsMap, setMajorsMap, loading }) => (
  <div className="mt-2 mb-6 border-t-2 border-white/20 pt-6 text-left lg:mt-0 lg:border-t-0 lg:pt-0">
    <SignupChoiceGroup label="First name" required>
      <input
        type="text"
        className="pixel-input font-rethink w-full"
        value={signupValues.firstName}
        onChange={(e) =>
          setSignupValues((prev) => ({
            ...prev,
            firstName: e.target.value,
          }))
        }
        maxLength={30}
        disabled={loading}
      />
    </SignupChoiceGroup>

    <SignupChoiceGroup label="Last name" required>
      <input
        type="text"
        className="pixel-input font-rethink w-full"
        value={signupValues.lastName}
        onChange={(e) =>
          setSignupValues((prev) => ({
            ...prev,
            lastName: e.target.value,
          }))
        }
        maxLength={30}
        disabled={loading}
      />
    </SignupChoiceGroup>

    <SignupChoiceGroup label="Gender" required>
      <SignupOptionGrid>
        {GENDER_OPTIONS.map((option) => (
          <SignupOption
            key={option.value}
            name="signup-gender"
            checked={signupValues.gender === option.value}
            onChange={() =>
              setSignupValues((prev) => ({
                ...prev,
                gender: option.value,
              }))
            }
            disabled={loading}
            label={option.label}
          />
        ))}
      </SignupOptionGrid>
    </SignupChoiceGroup>

    <SignupChoiceGroup label="University" required>
      <SignupOptionGrid>
        {UNIVERSITY_OPTIONS.map((option) => (
          <SignupOption
            key={option.value}
            name="signup-university"
            checked={signupValues.university === option.value}
            onChange={() =>
              setSignupValues((prev) => ({
                ...prev,
                university: option.value,
              }))
            }
            disabled={loading}
            label={option.label}
          />
        ))}
      </SignupOptionGrid>
    </SignupChoiceGroup>

    <SignupChoiceGroup label="Year of study" required>
      <SignupOptionGrid>
        {YEAR_OPTIONS.map((option) => (
          <SignupOption
            key={option.value}
            name="signup-year"
            checked={signupValues.year === option.value}
            onChange={() =>
              setSignupValues((prev) => ({
                ...prev,
                year: option.value,
              }))
            }
            disabled={loading}
            label={option.label}
          />
        ))}
      </SignupOptionGrid>
    </SignupChoiceGroup>

    <SignupChoiceGroup label="Student ID" required>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        maxLength={12}
        className="pixel-input font-rethink w-full"
        value={signupValues.studentId !== null ? String(signupValues.studentId) : ""}
        onChange={(e) => {
          const digitsOnly = e.target.value.replace(/\D/g, "");
          setSignupValues((prev) => ({
            ...prev,
            studentId: digitsOnly ? Number(digitsOnly) : null,
          }));
        }}
        disabled={loading}
      />
    </SignupChoiceGroup>

    <SignupChoiceGroup label="UPI">
      <input
        type="text"
        className="pixel-input font-rethink w-full"
        value={signupValues.upi ?? ""}
        onChange={(e) =>
          setSignupValues((prev) => ({
            ...prev,
            upi: e.target.value || null,
          }))
        }
        maxLength={7}
        disabled={loading}
      />
    </SignupChoiceGroup>

    {signupValues.degreeBlocks.map((block, dIdx) => {
      const usedDegreeIds = signupValues.degreeBlocks
        .map((b, i) => (i === dIdx ? null : b.degree?.id))
        .filter(Boolean) as string[];
      const availableDegrees = allDegrees.filter((d) => !usedDegreeIds.includes(d.id));
      const blockMajors = block.degree ? (majorsMap[block.degree.id] ?? []) : [];

      return (
        <div key={dIdx} className="mb-4">
          <SignupChoiceGroup
            label={`Degree${signupValues.degreeBlocks.length > 1 ? ` ${dIdx + 1}` : ""}`}
            required
            rightAction={
              dIdx > 0 ? (
                <button
                  type="button"
                  disabled={loading}
                  className="font-rethink text-xs text-white/60 hover:text-red-400 transition"
                  onClick={() =>
                    setSignupValues((prev) => ({
                      ...prev,
                      degreeBlocks: prev.degreeBlocks.filter((_, i) => i !== dIdx),
                    }))
                  }
                >
                  Remove
                </button>
              ) : null
            }
          >
            <select
              className="pixel-input font-rethink w-full"
              value={block.degree?.id ?? ""}
              disabled={loading}
              onChange={(e) => {
                const id = e.target.value;
                const next = availableDegrees.find((d) => d.id === id) ?? null;
                setSignupValues((prev) => {
                  const copy = [...prev.degreeBlocks];
                  copy[dIdx] = { degree: next, majors: [null] };
                  return { ...prev, degreeBlocks: copy };
                });
                if (next && !majorsMap[next.id]) {
                  fetchMajorsForDegree(next.id, [])
                    .then((majors) =>
                      setMajorsMap((prev) => ({
                        ...prev,
                        [next.id]: majors,
                      })),
                    )
                    .catch(() => {});
                }
              }}
            >
              <option value="">Select a degree</option>
              {block.degree && !availableDegrees.some((d) => d.id === block.degree!.id) && (
                <option value={block.degree.id}>{block.degree.name}</option>
              )}
              {availableDegrees.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </SignupChoiceGroup>

          {block.majors.map((m, mIdx) => {
            const otherSelected = block.majors
              .map((x, i) => (i === mIdx ? null : x?.id))
              .filter(Boolean) as string[];
            const availableMajors = blockMajors.filter((mm) => !otherSelected.includes(mm.id));
            return (
              <SignupChoiceGroup
                key={mIdx}
                label={`Major${block.majors.length > 1 ? ` ${mIdx + 1}` : ""}`}
                required={mIdx === 0}
                rightAction={
                  mIdx > 0 ? (
                    <button
                      type="button"
                      disabled={loading}
                      className="font-rethink text-xs text-white/60 hover:text-red-400 transition"
                      onClick={() =>
                        setSignupValues((prev) => {
                          const copy = [...prev.degreeBlocks];
                          copy[dIdx] = {
                            ...copy[dIdx],
                            majors: copy[dIdx].majors.filter((_, i) => i !== mIdx),
                          };
                          return { ...prev, degreeBlocks: copy };
                        })
                      }
                    >
                      Remove
                    </button>
                  ) : null
                }
              >
                <select
                  className="pixel-input font-rethink w-full"
                  value={m?.id ?? ""}
                  disabled={loading || !block.degree}
                  onChange={(e) => {
                    const id = e.target.value;
                    const next = availableMajors.find((mm) => mm.id === id) ?? null;
                    setSignupValues((prev) => {
                      const copy = [...prev.degreeBlocks];
                      const majors = [...copy[dIdx].majors];
                      majors[mIdx] = next;
                      copy[dIdx] = { ...copy[dIdx], majors };
                      return { ...prev, degreeBlocks: copy };
                    });
                  }}
                >
                  <option value="">
                    {block.degree ? "Select a major" : "Select a degree first"}
                  </option>
                  {availableMajors.map((mm) => (
                    <option key={mm.id} value={mm.id}>
                      {mm.name}
                    </option>
                  ))}
                </select>
              </SignupChoiceGroup>
            );
          })}

          {block.degree && block.majors.length < MAX_SIGNUP_MAJORS && (
            <button
              type="button"
              disabled={loading}
              className="pixel-button text-xs px-3 py-2"
              onClick={() =>
                setSignupValues((prev) => {
                  const copy = [...prev.degreeBlocks];
                  copy[dIdx] = {
                    ...copy[dIdx],
                    majors: [...copy[dIdx].majors, null],
                  };
                  return { ...prev, degreeBlocks: copy };
                })
              }
            >
              Add major
            </button>
          )}
        </div>
      );
    })}

    {signupValues.degreeBlocks.length < MAX_SIGNUP_DEGREES && (
      <button
        type="button"
        disabled={loading}
        className="pixel-button text-xs px-3 py-2"
        onClick={() =>
          setSignupValues((prev) => ({
            ...prev,
            degreeBlocks: [...prev.degreeBlocks, { degree: null, majors: [null] }],
          }))
        }
      >
        Add another degree
      </button>
    )}
  </div>
);
