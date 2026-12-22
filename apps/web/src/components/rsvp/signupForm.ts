import { DegreeOrMajor } from "../../lib/degreeData";
import { Gender, University } from "../../lib/memberSignup";

/** The sign-up details asked for when an RSVP email isn't a DEVS member yet, and their checks. */

export type RSVPSignupDegreeBlock = {
  degree: DegreeOrMajor | null;
  majors: (DegreeOrMajor | null)[];
};

export type RSVPSignupValues = {
  firstName: string;
  lastName: string;
  email: string;
  gender: Gender | undefined;
  university: University | "";
  upi: string | null;
  studentId: number | null;
  year: number | undefined;
  degreeBlocks: RSVPSignupDegreeBlock[];
};

export const EMPTY_SIGNUP_VALUES: RSVPSignupValues = {
  firstName: "",
  lastName: "",
  email: "",
  gender: undefined,
  university: "",
  upi: null,
  studentId: null,
  year: undefined,
  degreeBlocks: [{ degree: null, majors: [null] }],
};

export const MAX_SIGNUP_DEGREES = 2;
export const MAX_SIGNUP_MAJORS = 2;

export const GENDER_OPTIONS: { value: Gender; label: string }[] = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "prefer-not-to-say", label: "Prefer not to say" },
];

export const UNIVERSITY_OPTIONS: { value: University; label: string }[] = [
  { value: "UOA", label: "UOA" },
  { value: "AUT", label: "AUT" },
  { value: "Other", label: "Other" },
];

export const YEAR_OPTIONS: { value: number; label: string }[] = [
  { value: 1, label: "1st" },
  { value: 2, label: "2nd" },
  { value: 3, label: "3rd" },
  { value: 4, label: "4th" },
  { value: 5, label: "5th+" },
];

export function validateSignupValues(values: RSVPSignupValues): string | null {
  if (!values.firstName.trim()) return "Please enter your first name";
  if (!values.lastName.trim()) return "Please enter your last name";
  if (!values.gender) return "Please select a gender";
  if (!values.university) return "Please select a university";
  if (!values.year) return "Please select your year";
  if (!values.studentId) return "Please enter your student ID";
  const formattedDegrees = values.degreeBlocks.filter((b) => b.degree && b.majors.some(Boolean));
  if (formattedDegrees.length === 0) {
    return "Please select at least one degree and major";
  }
  return null;
}
