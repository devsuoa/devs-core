import { api } from "./api";

export type Gender = "male" | "female" | "non-binary" | "prefer-not-to-say";
export type University = "UOA" | "AUT" | "Other";

export type SignupPayload = {
  email: string;
  firstName: string;
  lastName: string;
  gender: Gender;
  university: University;
  universityYear: number;
  upi?: string | null;
  studentId: number;
  degrees: {
    degreeId: string;
    majorIds: string[];
  }[];
};

/** Joins DEVS. Throws ApiError; code "already_member" means they're already signed up. */
export function signupMember(p: SignupPayload): Promise<void> {
  return api<void>("/api/members", {
    method: "POST",
    body: {
      email: p.email,
      first_name: p.firstName,
      last_name: p.lastName,
      gender: p.gender,
      university: p.university,
      university_year: p.universityYear,
      upi: p.upi || null,
      student_id: p.studentId,
      degrees: p.degrees.map((d) => ({ degree_id: d.degreeId, major_ids: d.majorIds })),
    },
  });
}
